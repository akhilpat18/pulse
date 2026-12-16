/* Pulse motion tracking for "Start exercise".
   MediaPipe Pose (BlazePose lite) finds 33 body points in each camera frame, on the device:
   frames are never uploaded. From those points it draws a skeleton over the mirror, counts reps
   and, when a set ends, scores range of motion, tempo and a few form checks per exercise.
   Measures are mostly vertical distances scaled by the person's own limb lengths, so they hold up
   whether the phone sees you from the front or the side. */
(function(){
'use strict';
const VER='0.10.35';
const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+VER;
const MODEL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const VIS=.55; // a point counts as seen above this visibility

/* ---------- geometry ---------- */
const d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const seen=(...p)=>p.every(q=>q&&q.v>VIS);
const ang=(a,b,c)=>{const u={x:a.x-b.x,y:a.y-b.y},w={x:c.x-b.x,y:c.y-b.y};
  const m=Math.hypot(u.x,u.y)*Math.hypot(w.x,w.y);if(!m)return null;
  return Math.acos(Math.max(-1,Math.min(1,(u.x*w.x+u.y*w.y)/m)))*180/Math.PI};
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,v:Math.min(a.v,b.v)});
const avg=a=>{a=a.filter(x=>x!=null&&isFinite(x));return a.length?a.reduce((s,x)=>s+x,0)/a.length:null};
const SIDES=[{sh:11,el:13,wr:15,hp:23,kn:25,an:27},{sh:12,el:14,wr:16,hp:24,kn:26,an:28}];

/* body sizes: the longest each segment has looked, i.e. when it lay flat to the camera */
function newCal(){return{arm:[0,0],up:[0,0],leg:[0,0],th:[0,0],torso:0}}
function grow(c,k,i,v){if(v==null)return;if(i==null){c[k]=c[k]?Math.max(c[k],v):v}else c[k][i]=c[k][i]?Math.max(c[k][i],v):v}

/* one frame of pose points (pixels, visibility) -> the measures the profiles use */
function measure(p,cal,t){
  const f={t,ok:false,armV:[null,null],elb:[null,null],hip:[null,null],drift:[null,null],legH:null,torsoV:null,line:null,sag:0,horiz:false,front:false,kneeIn:null,lean:null,wdiff:null,thighV:null};
  if(!p)return f;
  SIDES.forEach((s,i)=>{const sh=p[s.sh],el=p[s.el],wr=p[s.wr],hp=p[s.hp],kn=p[s.kn],an=p[s.an];
    if(seen(sh,el,wr)){grow(cal,'arm',i,d2(sh,el)+d2(el,wr));grow(cal,'up',i,d2(sh,el))}
    if(seen(hp,kn,an)){grow(cal,'leg',i,d2(hp,kn)+d2(kn,an));grow(cal,'th',i,d2(hp,kn))}
    if(seen(sh,wr)&&cal.arm[i])f.armV[i]=(wr.y-sh.y)/cal.arm[i];
    if(seen(sh,el,wr))f.elb[i]=ang(sh,el,wr);
    if(seen(sh,hp,kn))f.hip[i]=ang(sh,hp,kn);
    if(seen(sh,el)&&cal.up[i])f.drift[i]=(el.y-sh.y)/cal.up[i];
  });
  const L=SIDES[0],R=SIDES[1];
  const shs=seen(p[L.sh],p[R.sh]),hps=seen(p[L.hp],p[R.hp]);
  const sm=shs?mid(p[L.sh],p[R.sh]):(seen(p[L.sh])?p[L.sh]:seen(p[R.sh])?p[R.sh]:null);
  const hm=hps?mid(p[L.hp],p[R.hp]):(seen(p[L.hp])?p[L.hp]:seen(p[R.hp])?p[R.hp]:null);
  if(sm&&hm){grow(cal,'torso',null,d2(sm,hm));
    f.torsoV=cal.torso?(hm.y-sm.y)/cal.torso:null;
    f.lean=Math.abs(Math.atan2(sm.x-hm.x,hm.y-sm.y))*180/Math.PI;
    if(shs&&cal.torso)f.front=d2(p[L.sh],p[R.sh])/cal.torso>.42}
  const legs=[0,1].map(i=>{const s=SIDES[i];return seen(p[s.hp],p[s.an])&&cal.leg[i]?(p[s.an].y-p[s.hp].y)/cal.leg[i]:null});
  f.legH=avg(legs);
  f.thighV=avg([0,1].map(i=>{const s=SIDES[i];return seen(p[s.hp],p[s.kn])&&cal.th[i]?(p[s.kn].y-p[s.hp].y)/cal.th[i]:null}));
  // body line, for planks and push-ups: shoulder - hip - ankle (or knee when the ankles are hidden)
  const end=[L.an,R.an].filter(i=>seen(p[i])).map(i=>p[i]),kne=[L.kn,R.kn].filter(i=>seen(p[i])).map(i=>p[i]);
  const foot=end.length?end.reduce(mid):kne.length?kne.reduce(mid):null;
  if(sm&&hm&&foot){f.line=ang(sm,hm,foot);
    f.horiz=Math.abs(foot.x-sm.x)>Math.abs(foot.y-sm.y)*1.3;
    // which side of the shoulder->foot line the hip is on: +1 below (sagging), -1 above (piking)
    const cr=(foot.x-sm.x)*(hm.y-sm.y)-(foot.y-sm.y)*(hm.x-sm.x);f.sag=Math.sign(cr)*Math.sign(foot.x-sm.x||1)}
  if(seen(p[L.kn],p[R.kn],p[L.an],p[R.an])){const ka=d2(p[L.an],p[R.an]);if(ka>1)f.kneeIn=d2(p[L.kn],p[R.kn])/ka}
  if(seen(p[L.sh],p[L.wr],p[R.wr])&&(cal.arm[0]||cal.arm[1]))f.wdiff=Math.abs(p[L.wr].y-p[R.wr].y)/Math.max(cal.arm[0],cal.arm[1]);
  f.ok=!!(sm&&hm);
  return f;
}

/* ---------- exercise profiles ----------
   sig: the number that moves with each rep. dir 'down': the hard end of the rep is the low value.
   enter/exit: thresholds with a gap between them, so a wobble is not counted as a rep.
   full/part: how far the hard end should reach. top: how far back the easy end should go. */
const armsDown=f=>f.armV, armsUp=f=>f.armV.map(v=>v==null?null:-v);
const P={
  squat:{name:'squat',sig:f=>f.legH,dir:'down',enter:.82,exit:.9,full:.62,part:.76,top:.9,
    good:'Great depth',deep:'Sit a little deeper: aim for your thighs to reach parallel with the floor.',lock:'Stand all the way up between reps.',
    checks:[{at:'work',bad:f=>f.front&&f.kneeIn!=null&&f.kneeIn<.78,msg:'Your knees caved in at the bottom. Push them out over your toes.'},
            {at:'work',bad:f=>!f.front&&f.lean!=null&&f.lean>52,msg:'You leaned forward a lot. Keep your chest up and sit back into your heels.'}]},
  lunge:{name:'lunge',sig:f=>f.legH,dir:'down',enter:.82,exit:.9,full:.64,part:.77,top:.9,
    good:'Deep lunges',deep:'Drop the back knee lower, to just above the floor.',lock:'Come all the way up between lunges.',
    checks:[{at:'work',bad:f=>f.lean!=null&&f.lean>28,msg:'Your torso tipped forward. Keep it tall, like your head is pulled to the ceiling.'}]},
  pushup:{name:'pushup',sig:f=>avg(f.armV),dir:'down',enter:.75,exit:.85,full:.56,part:.7,top:.86,
    good:'Full-depth push-ups',deep:'Lower further: bring your chest close to the floor.',lock:'Straighten your arms fully at the top.',
    checks:[{at:'all',bad:f=>f.horiz&&f.line!=null&&f.line<158&&f.sag>0,msg:'Your hips sagged. Squeeze your glutes and brace your stomach.'},
            {at:'all',bad:f=>f.horiz&&f.line!=null&&f.line<158&&f.sag<0,msg:'Your hips were too high. Lower them into one straight line.'}]},
  dip:{name:'dip',sig:f=>avg(f.armV),dir:'down',enter:.75,exit:.85,full:.56,part:.7,top:.86,
    good:'Deep dips',deep:'Lower until your elbows are bent to about 90 degrees.',lock:'Press all the way up to straight arms.',checks:[]},
  press:{name:'press',side:armsDown,dir:'down',enter:-.72,exit:-.58,full:-.86,part:-.78,top:-.55,
    good:'Full lockout',deep:'Press all the way up until your arms are straight overhead.',lock:'Bring the weight back down to shoulder height each rep.',
    checks:[{at:'work',bad:f=>f.wdiff!=null&&f.wdiff>.16,msg:'One arm finished higher than the other. Press both evenly.'},
            {at:'all',bad:f=>!f.front&&f.lean!=null&&f.lean>18,msg:'You leaned back. Brace your core and squeeze your glutes as you press.'}]},
  curl:{name:'curl',side:armsDown,dir:'down',enter:.62,exit:.8,full:.36,part:.55,top:.84,
    good:'Full curls',deep:'Curl higher, until your hands come up close to your shoulders.',lock:'Lower all the way until your arms are straight.',
    checks:[{at:'work',bad:(f,i)=>f.drift[i]!=null&&f.drift[i]<.82,msg:'Your elbows drifted forward. Keep them pinned to your sides.'}],
    set:[{bad:r=>r.leanRange>16,msg:'Your body swung to lift the weight. Go a little lighter or slow down.'}]},
  raise:{name:'raise',side:armsDown,dir:'down',enter:.5,exit:.74,full:.14,part:.32,top:.8,
    good:'Arms right to shoulder height',deep:'Raise a little higher, up to shoulder height.',lock:'Lower all the way back down each rep.',
    checks:[{at:'work',bad:(f,i)=>f.armV[i]!=null&&f.armV[i]<-.3,msg:'Stop at shoulder height. Going higher shifts the work to your traps.'}]},
  jacks:{name:'jacks',sig:f=>avg(f.armV),dir:'down',enter:0,exit:.55,full:-.6,part:-.25,top:.7,fast:true,
    good:'Arms all the way overhead',deep:'Reach your arms all the way overhead each jump.',lock:'Bring your arms all the way down each time.',checks:[]},
  pull:{name:'pull',sig:f=>avg(armsUp(f)),dir:'down',enter:.62,exit:.8,full:.36,part:.55,top:.84,
    good:'Strong full pulls',deep:'Pull higher: get your chin up to your hands.',lock:'Lower all the way to straight arms between reps.',checks:[]},
  row:{name:'row',side:f=>f.elb,dir:'down',enter:125,exit:145,full:95,part:115,top:150,
    good:'Full squeeze on every row',deep:'Pull further back, until your elbows pass your body.',lock:'Let your arms straighten fully between rows.',checks:[]},
  hinge:{name:'hinge',sig:f=>f.torsoV,dir:'down',enter:.85,exit:.9,full:.68,part:.8,top:.93,fast:true,
    good:'Good hip hinge',deep:'Push your hips further back to get a deeper hinge.',lock:'Finish each rep standing tall and squeeze your glutes at the top.',
    checks:[]},
  bridge:{name:'bridge',sig:f=>avg(f.hip),dir:'up',enter:155,exit:145,full:168,part:160,
    good:'Full hip extension',deep:'Drive your hips higher, to a straight line from shoulders to knees.',checks:[]},
  plank:{name:'plank',hold:f=>{if(f.line==null)return null;if(!f.horiz)return'view';return f.line>=163?'good':f.sag>0?'sag':'pike'},
    msg:{view:'Turn side-on to the camera so I can check your body line.',sag:'Your hips dropped. Squeeze your glutes and pull your belly button in.',pike:'Your hips crept up. Lower them into one straight line.'},good:'Straight body line'},
  splank:{name:'splank',hold:f=>f.line==null?null:f.line>=160?'good':'sag',msg:{sag:'Your hips dropped. Lift them into a straight line from head to feet.'},good:'Straight side line'},
  wallsit:{name:'wallsit',hold:f=>f.thighV==null?null:f.thighV<.38?'good':'high',msg:{high:'Slide lower, until your thighs are parallel to the floor.'},good:'Thighs parallel'},
  hold:{name:'hold',hold:f=>f.ok?'good':null,msg:{},good:'Steady hold'},
  generic:{name:'generic'}
};
// hinge moves where bent knees would turn it into a squat
const STIFF=/rdl|romanian|stiff|good ?morning/i;
const PICK=[
  [/side plank/i,'splank'],[/plank|hollow/i,'plank'],[/wall ?sit/i,'wallsit'],[/dead ?hang|\bhang\b|l-?sit/i,'hold'],
  [/calf|leg raise|knee raise|leg curl|hamstring curl|leg extension|crunch|sit-?up|burpee|climber|high knee|butt kick|skater|run|jog|sprint|walk(?!ing lunge)|bike|row(ing)? machine|erg|jump rope|skip/i,'generic'],
  [/jumping jack|star jump/i,'jacks'],
  [/pull-?up|chin-?up|pull-?down|pulldown/i,'pull'],
  [/\bdips?\b/i,'dip'],
  [/push-?up|press-?up/i,'pushup'],
  [/lateral raise|front raise|side raise|\by-?raise|\braise/i,'raise'],
  [/curl/i,'curl'],
  [/thruster|wall ball/i,'squat'],
  [/overhead|shoulder press|military|arnold|push press|press overhead|\bohp\b/i,'press'],
  [/row|face pull|pull-?apart/i,'row'],
  [/deadlift|rdl|romanian|good ?morning|swing|hinge/i,'hinge'],
  [/bridge|hip thrust/i,'bridge'],
  [/lunge|split squat|step-?up/i,'lunge'],
  [/squat|sit to stand|chair stand/i,'squat']
];
function profileFor(name){name=String(name||'');for(const[re,k]of PICK)if(re.test(name))return Object.assign({key:k},P[k]);return Object.assign({key:'generic'},P.generic)}

/* ---------- rep finding ---------- */
// S: [{t,v,i}] (i = frame index). Returns reps with start/end time, the hard-end value and where it happened.
function seg(S,p){
  const k=p.dir==='up'?-1:1,e=k*p.enter,x=k*p.exit,reps=[];
  let down=false,w=Infinity,wi=-1,t0=null,i0=0,topMax=-Infinity,lastTop=S.length?S[0]:null;
  for(const s of S){const u=k*s.v;
    if(!down){topMax=Math.max(topMax,u);if(u>=x)lastTop=s;
      if(u<e){down=true;w=u;wi=s.i;t0=lastTop?lastTop.t:s.t;i0=lastTop?lastTop.i:s.i}}
    else{if(u<w){w=u;wi=s.i}
      if(u>x){reps.push({t0,t1:s.t,i0,i1:s.i,wi,work:w*k,before:topMax*k});down=false;topMax=u;lastTop=s}}}
  return reps;
}
const series=(F,fn)=>{const S=[];F.forEach((f,i)=>{if(!f.ok)return;const v=fn(f);if(v!=null&&isFinite(v))S.push({t:f.t,v,i})});return smooth(S)};
// light smoothing: 3-point median, then a short moving average
function smooth(S){if(S.length<3)return S;const m=S.map((s,i)=>{if(!i||i===S.length-1)return s.v;const a=[S[i-1].v,s.v,S[i+1].v].sort((x,y)=>x-y);return a[1]});
  return S.map((s,i)=>({t:s.t,i:s.i,v:(m[Math.max(0,i-1)]+m[i]+m[Math.min(m.length-1,i+1)])/3}))}
const pct=(a,q)=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.max(0,Math.round(q*(b.length-1))))]};

// reps for a profile; arm moves are counted per arm, then joined (together = one rep, alternating = each)
function repsFor(F,p,name){
  if(p.sig){const S=series(F,p.sig);return{reps:seg(S,p),side:null,S}}
  const per=[0,1].map(i=>{const S=series(F,f=>p.side(f)[i]);return{S,reps:seg(S,p)}});
  const[a,b]=per;
  if(!a.reps.length||!b.reps.length){const w=a.reps.length>=b.reps.length?0:1;return{reps:per[w].reps.map(r=>Object.assign(r,{arm:w})),side:w,S:per[w].S}}
  const alt=/alternat|single|one[- ]arm|each|1[- ]arm/i.test(name);
  const near=a.reps.filter(r=>b.reps.some(q=>Math.abs(q.t1-r.t1)<500)).length;
  if(!alt&&near>=Math.min(a.reps.length,b.reps.length)*.5){const w=a.reps.length>=b.reps.length?0:1;return{reps:per[w].reps.map(r=>Object.assign(r,{arm:w})),side:w,S:per[w].S}}
  const all=[...a.reps.map(r=>Object.assign(r,{arm:0})),...b.reps.map(r=>Object.assign(r,{arm:1}))].sort((x,y)=>x.t1-y.t1);
  return{reps:all,side:'both',S:a.S.length>=b.S.length?a.S:b.S};
}
// no profile, or the profile saw nothing: take whichever measure moved most and count around its middle
function adaptive(F){
  const cands=[f=>f.legH,f=>avg(f.armV),f=>f.torsoV,f=>avg(f.elb)/150,f=>avg(f.hip)/150];
  let best=null;
  for(const fn of cands){const S=series(F,fn);if(S.length<12)continue;const v=S.map(s=>s.v),lo=pct(v,.05),hi=pct(v,.95),r=hi-lo;
    if(r>.22&&(!best||r>best.r))best={S,lo,r}}
  if(!best)return[];
  return seg(best.S,{dir:'down',enter:best.lo+best.r*.38,exit:best.lo+best.r*.62});
}

/* ---------- the verdict for one set ---------- */
function analyze(F,p,ex){
  ex=ex||{};
  const n=F.length,okN=F.filter(f=>f.ok).length,dur=n>1?(F[n-1].t-F[0].t)/1000:0;
  const seenPct=n?okN/n:0;
  const out={kind:p.hold?'hold':'reps',reps:0,score:null,good:[],tips:[],seen:seenPct,secs:dur,profile:p.key||p.name};
  if(n<8||seenPct<.2){out.none=true;out.tips.push(n<8?'That set was too short to track.':'I couldn’t see you for most of that set. Prop the phone up a few steps away so your whole body is in the frame.');return out}
  if(seenPct<.6)out.tips.push(`I lost sight of you ${Math.round((1-seenPct)*100)}% of the time. Step back so your whole body stays in the frame.`);

  if(p.hold){
    const res=F.map(f=>f.ok?p.hold(f):null).filter(Boolean),good=res.filter(r=>r==='good').length;
    const share=res.length?good/res.length:0;out.holdPct=Math.round(share*100);
    const bad={};res.forEach(r=>{if(r!=='good')bad[r]=(bad[r]||0)+1});
    const worst=Object.entries(bad).sort((a,b)=>b[1]-a[1])[0];
    if(share>=.8)out.good.push(`${p.good} for ${out.holdPct}% of the hold.`);
    if(worst&&worst[1]>res.length*.2&&p.msg[worst[0]])out.tips.unshift(p.msg[worst[0]]);
    out.score=Math.round(Math.max(40,Math.min(100,40+60*share)));
    out.summary=`hold of ${Math.round(dur)} s, in good position ${out.holdPct}% of the time${worst?`, main fault: ${worst[0]}`:''}`;
    return finish(out);
  }

  let R=[],sideInfo=null,usedProfile=!!(p.sig||p.side);
  if(usedProfile){const r=repsFor(F,p,ex.name||'');R=r.reps;sideInfo=r.side}
  if(!R.length){R=adaptive(F);usedProfile=false}
  // drop "reps" that took too long to be one (someone resting mid-set)
  R=R.filter(r=>r.t1-r.t0<15000);
  out.reps=R.length;
  if(!R.length){out.tips.push('I couldn’t spot any full reps. Make sure the moving part of your body stays in view.');out.score=null;return finish(out)}

  // time per rep: from the end of one rep to the end of the next (a long pause at the top is capped)
  const durs=R.map((r,j)=>Math.min(8,j?(r.t1-R[j-1].t1)/1000:(r.t1-r.t0)/1000*1.5)),avgD=avg(durs);out.avgRep=+avgD.toFixed(1);
  let penalty=0;
  if(usedProfile){
    const k=p.dir==='up'?-1:1,full=R.filter(r=>k*r.work<=k*p.full).length,part=R.filter(r=>k*r.work>k*p.full&&k*r.work<=k*p.part).length,shallow=R.length-full-part;
    out.full=full;out.partial=part;out.shallow=shallow;
    penalty+=28*shallow/R.length+12*part/R.length;
    if(full>=R.length*.8)out.good.push(`${p.good} on ${full} of ${R.length} reps.`);
    else if(full+part>=R.length*.5&&part+shallow>0)out.tips.push(p.deep+(full?` (${full} of ${R.length} reps were full range.)`:''));
    else out.tips.push(p.deep);
    if(p.top!=null){const noLock=R.filter(r=>k*r.before<k*p.top).length;
      if(noLock>R.length*.35){out.tips.push(p.lock);penalty+=10*noLock/R.length}}
    // range dropping off towards the end of the set
    if(R.length>=6){const a=avg(R.slice(0,3).map(r=>k*r.work)),b=avg(R.slice(-3).map(r=>k*r.work)),span=Math.abs(k*p.top-k*p.full)||1;
      if(b-a>span*.25){out.tips.push('Your range of motion shrank over the last few reps. That’s fatigue: stop a rep earlier rather than cut reps short.');out.fade=true;penalty+=6}}
    // per-exercise checks, around the hard end of each rep (work) or across the whole rep (all)
    for(const c of p.checks||[]){
      const flagged=R.filter(r=>{const arm=r.arm!=null?r.arm:0;
        const idx=c.at==='work'?[r.wi-2,r.wi-1,r.wi,r.wi+1,r.wi+2]:Array.from({length:r.i1-r.i0+1},(_,j)=>r.i0+j);
        const fs=idx.map(i=>F[i]).filter(f=>f&&f.ok);if(!fs.length)return false;
        return fs.filter(f=>c.bad(f,arm)).length>fs.length*(c.at==='work'?.5:.4)}).length;
      if(flagged&&flagged>=Math.max(1,R.length*.3)){out.tips.push(c.msg);penalty+=12*flagged/R.length}
    }
    const leans=F.filter(f=>f.ok&&f.lean!=null).map(f=>f.lean);
    const setStats={leanRange:leans.length?pct(leans,.95)-pct(leans,.05):0};
    for(const c of p.set||[])if(c.bad(setStats)){out.tips.push(c.msg);penalty+=8}
    if(STIFF.test(ex.name||'')){const bent=R.filter(r=>{const f=F[r.wi];return f&&f.legH!=null&&f.legH<.8}).length;
      if(bent>R.length*.4){out.tips.push('Keep it a hinge: push your hips back and keep your knees only softly bent.');penalty+=8}}
  }
  // tempo
  if(!p.fast&&avgD<1.1){out.tips.push(`You were moving fast (${avgD.toFixed(1)} s a rep). Take about 2 seconds on the way down to keep the muscle working.`);penalty+=10}
  else if(!p.fast&&avgD>=1.4&&avgD<=5)out.good.push(`Nice controlled tempo, about ${avgD.toFixed(1)} s a rep.`);
  const sd=Math.sqrt(avg(durs.map(d=>(d-avgD)**2))||0);
  if(R.length>=5&&sd/avgD>.5){out.tips.push('Your rhythm was uneven. Try to make every rep the same speed.');penalty+=5}
  if(seenPct<.6)penalty+=8;
  if(!usedProfile){out.good.push(`Counted ${R.length} reps from your movement.`);penalty+=0}
  if(!out.tips.length&&usedProfile)out.good.push('Clean form throughout. Keep it up.');
  out.score=Math.round(Math.max(35,Math.min(100,100-penalty)));
  const tgt=ex.target;
  out.summary=`${R.length} reps${tgt?` (target ${tgt})`:''}, ${avgD.toFixed(1)} s per rep`+
    (usedProfile?`, full range on ${out.full}/${R.length}, partial ${out.partial}, short ${out.shallow}`:'')+
    `, body visible ${Math.round(seenPct*100)}% of the set`+(out.tips.length?`. Issues: ${out.tips.join(' ').replace(/\.$/,'')}`:'. No form issues found');
  return finish(out);
}
function finish(o){o.good=[...new Set(o.good)];o.tips=[...new Set(o.tips)];return o}

/* ---------- camera loop ---------- */
const BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];
let lm=null,loading=null,on=false,raf=0,lastRun=0,lastTs=0,frames=[],rec=false,cal=newCal(),prof=profileFor(''),exName='',status='off',lastSeen=0,liveReps=0,liveAt=0,lastPose=0,errMsg='';
function load(){
  if(lm)return Promise.resolve(lm);
  if(!loading)loading=(async()=>{
    const v=await import(CDN+'/vision_bundle.mjs');
    const fs=await v.FilesetResolver.forVisionTasks(CDN+'/wasm');
    const mk=d=>v.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MODEL,delegate:d},runningMode:'VIDEO',numPoses:1,
      minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5});
    try{lm=await mk('GPU')}catch(e){lm=await mk('CPU')}
    return lm})().catch(e=>{loading=null;throw e});
  return loading;
}
function accent(){try{return getComputedStyle(document.documentElement).getPropertyValue('--ac').trim()||'#ff5a36'}catch(e){return'#ff5a36'}}
function draw(cv,p,W,H){
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const g=cv.getContext('2d');g.clearRect(0,0,W,H);if(!p)return;
  const s=Math.max(2,W/220),ac=accent();
  g.lineCap='round';g.lineWidth=s*1.6;g.strokeStyle='rgba(255,255,255,.9)';g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=s*2;
  for(const[a,b]of BONES){const A=p[a],B=p[b];if(!seen(A,B))continue;g.beginPath();g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);g.stroke()}
  g.shadowBlur=0;g.fillStyle=ac;
  for(const i of[11,12,13,14,15,16,23,24,25,26,27,28]){const q=p[i];if(!seen(q))continue;g.beginPath();g.arc(q.x,q.y,s*2.2,0,7);g.fill()}
}
function loop(){
  if(!on)return;raf=requestAnimationFrame(loop);
  const v=document.getElementById('exvid'),cv=document.getElementById('expose');
  if(!lm||!v||v.readyState<2||!v.videoWidth)return;
  const now=performance.now();if(now-lastRun<60)return;lastRun=now;
  const ts=Math.max(now,lastTs+1);lastTs=ts;
  let res;try{res=lm.detectForVideo(v,ts)}catch(e){return}
  const W=v.videoWidth,H=v.videoHeight,raw=res&&res.landmarks&&res.landmarks[0];
  const p=raw?raw.map(q=>({x:q.x*W,y:q.y*H,v:q.visibility==null?1:q.visibility})):null;
  if(cv)draw(cv,p,W,H);
  const f=measure(p,cal,Date.now());
  if(f.ok)lastSeen=Date.now();
  if(p)lastPose=Date.now();
  if(rec){frames.push(f);if(frames.length>5400)frames.shift()}
}
const API={
  supported:()=>!!(window.WebAssembly&&window.requestAnimationFrame),
  /* camera is on: load the model and start following the person */
  start(name){exName=name||'';prof=profileFor(exName);cal=newCal();on=true;status='loading';errMsg='';
    cancelAnimationFrame(raf);
    load().then(()=>{if(!on)return;status='ready';loop()}).catch(e=>{status='error';errMsg=String(e&&e.message||e)});
  },
  stop(){on=false;rec=false;cancelAnimationFrame(raf);frames=[];status='off';
    const cv=document.getElementById('expose');if(cv)cv.getContext('2d').clearRect(0,0,cv.width,cv.height)},
  begin(){frames=[];rec=true;liveReps=0;liveAt=0},
  end(ex){rec=false;const r=analyze(frames,prof,Object.assign({name:exName},ex||{}));frames=[];return r},
  /* for the live badge: what the tracker is doing and the reps so far (recounted twice a second) */
  live(){
    if(status==='loading'||status==='error'||status==='off')return{status,reps:0,err:errMsg};
    const now=Date.now();
    if(rec&&now-liveAt>500){liveAt=now;
      if(prof.hold)liveReps=0;
      else{let R=(prof.sig||prof.side)?repsFor(frames,prof,exName).reps:[];if(!R.length&&frames.length>30)R=adaptive(frames);liveReps=R.length}}
    const lost=now-lastSeen>1200;
    return{status:lost?(now-lastPose>1200?'nobody':'partial'):'tracking',reps:liveReps,hold:!!prof.hold,recording:rec};
  },
  profileFor,analyze,measure,newCal,
  get profile(){return prof}
};
window.PulsePose=API;
})();
