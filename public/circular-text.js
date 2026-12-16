/* CircularText, a vanilla port of the React Bits <CircularText /> component (MIT, reactbits.dev),
   for pages without React. Same props and behaviour: spinning ring of letters, hover modes,
   drag-to-fling with inertia, hover tilt, perspective tilt, optional inner ring and centre content.
   The motion springs are replaced by small built-in springs.

   const ring = CircularText(element, { text:'33333333', onHover:'goBonkers', spinDuration:20, size:300, ... , center: node|html })
   ring.update({ text:'22222222' })   change any prop, keeping the current spin
   ring.destroy()
   ring.angle                          current rotation, pass back as { angle } to continue after a rebuild */
(()=>{
const HOVER_SPEED={slowDown:.5,speedUp:4,pause:0,goBonkers:20};
const MAX_FLING=1440;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const DEF={text:'',spinDuration:20,onHover:'speedUp',direction:'clockwise',size:200,fontSize:24,fontWeight:900,letterSpacing:0,
  color:'',startAngle:0,fill:true,repeat:1,ring:false,ringColor:'',tilt:0,hoverTilt:0,draggable:false,center:null,className:'',angle:0};
// a critically-damped-ish spring like motion's useSpring(stiffness, damping), mass 1
function spring(v,k,c){const s={x:v,v:0,to:v,k,c,set(t){s.to=t},get:()=>s.x,
  step(dt){let n=Math.ceil(dt/(1/240));const h=dt/n;while(n--){s.v+=(s.k*(s.to-s.x)-s.c*s.v)*h;s.x+=s.v*h}
    if(Math.abs(s.to-s.x)<1e-4&&Math.abs(s.v)<1e-4){s.x=s.to;s.v=0}}};return s}

window.CircularText=function(root,opts){
  let o=Object.assign({},DEF,opts);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('circular-text');
  root.innerHTML='<div class="circular-text__tilt"><div class="circular-text__plane"><span class="circular-text__line"></span><div class="circular-text__ring" role="img"></div></div><div class="circular-text__center"></div></div>';
  const tiltEl=root.firstChild,plane=tiltEl.firstChild,line=plane.firstChild,ringEl=plane.lastChild,center=tiltEl.lastChild;
  const st={dragging:false,hovering:false,fling:0,cruise:0,angle:null,travel:0,samples:[]};
  let rotation=o.angle||0,advances=null,glyphEls=[],raf=0,last=0,visible=true;
  const speed=spring(1,60,18),scale=spring(1,300,20),tx=spring(0,150,18),ty=spring(0,150,18);

  function layout(){
    const glyphs=Array.from(o.text||''),copies=Math.max(1,Math.round(o.repeat)||1),letters=[];
    for(let c=0;c<copies;c++)letters.push(...glyphs);
    ringEl.setAttribute('aria-label',o.text||'');
    ringEl.innerHTML=letters.map(l=>`<span class="circular-text__letter"><span>${l.replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]))}</span></span>`).join('');
    glyphEls=[...ringEl.children];
    const place=()=>{
      let angles=[];const count=glyphs.length;
      if(count&&o.fill)angles=letters.map((_,i)=>o.startAngle+360/letters.length*i);
      else if(count){
        const known=advances&&advances.length===count?advances:null;
        const toDeg=180/(Math.PI*Math.max(o.size/2-o.fontSize*.6,1));
        const arcs=glyphs.map((g,i)=>Math.max(0,(known?known[i]:o.fontSize*(g===' '?.3:.6))+o.letterSpacing*o.fontSize)*toDeg);
        const span=arcs.reduce((a,b)=>a+b,0),fit=span>0?Math.min(1,360/(span*copies)):1;
        for(let c=0;c<copies;c++){let cur=o.startAngle+360/copies*c-arcs[0]*fit/2;
          for(let i=0;i<count;i++){const a=arcs[i]*fit;angles.push(cur+a/2);cur+=a}}
      }
      glyphEls.forEach((el,i)=>{el.style.transform=`rotate(${angles[i]||0}deg)`});
    };
    place();
    if(!o.fill){ // measure the real letter widths, as the React version does
      const measure=()=>{advances=glyphs.map((_,i)=>glyphEls[i]?glyphEls[i].firstChild.offsetWidth:0);place()};
      measure();document.fonts&&document.fonts.ready.then(measure).catch(()=>{});
    }
  }
  function style(){
    root.className=('circular-text '+(o.className||'')).trim();
    Object.assign(root.style,{width:o.size+'px',height:o.size+'px',fontSize:o.fontSize+'px',fontWeight:o.fontWeight,color:o.color||'',
      perspective:o.size*2.5+'px',cursor:o.draggable?(st.dragging?'grabbing':'grab'):'',touchAction:o.draggable?'none':'',userSelect:o.draggable?'none':'',webkitUserSelect:o.draggable?'none':''});
    plane.style.transform=o.tilt?`rotateX(${o.tilt}deg)`:'';
    line.style.borderWidth=Math.max(1,o.fontSize/16)+'px';line.style.borderColor=o.ringColor||'';line.style.opacity=o.ring?1:0;
    if(o.center==null||o.center===false){center.style.display='none';center.innerHTML=''}
    else{center.style.display='';if(typeof o.center==='string')center.innerHTML=o.center;else if(o.center!==center.firstChild){center.innerHTML='';center.appendChild(o.center)}}
    st.cruise=o.spinDuration>0&&!reduce?360/o.spinDuration*(o.direction==='counterclockwise'?-1:1):0;
    if(!o.hoverTilt||reduce){tx.set(0);ty.set(0)}
  }
  function paint(){
    ringEl.style.transform=`rotate(${rotation}deg)`;
    tiltEl.style.transform=`rotateX(${tx.get()}deg) rotateY(${ty.get()}deg) scale(${scale.get()})`;
  }
  function tick(now){
    raf=0;if(!root.isConnected){destroy();return}
    const dt=last?Math.min(now-last,100)/1000:0;last=now;
    speed.step(dt);scale.step(dt);tx.step(dt);ty.step(dt);
    if(!st.dragging&&!reduce){
      st.fling*=Math.exp(-dt/.7);if(Math.abs(st.fling)<1)st.fling=0;
      const vel=st.cruise*speed.get()+st.fling;if(vel)rotation=(rotation+vel*dt)%360;
    }
    paint();
    if(visible)raf=requestAnimationFrame(tick);else last=0;
  }
  const run=()=>{if(!raf&&visible){last=0;raf=requestAnimationFrame(tick)}};
  // only spin while on screen
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;run()});io.observe(root);

  const applyScale=()=>{const b=st.hovering&&o.onHover==='goBonkers'&&!reduce;scale.set((b?.8:1)*(st.dragging?.96:1))};
  const pointerAngle=e=>{const r=root.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    return Math.hypot(dx,dy)<r.width*.06?null:Math.atan2(dy,dx)*180/Math.PI};
  const enter=()=>{st.hovering=true;if(o.onHover&&!reduce)speed.set(HOVER_SPEED[o.onHover]??1);applyScale()};
  const leave=()=>{st.hovering=false;speed.set(1);tx.set(0);ty.set(0);applyScale()};
  const move=e=>{
    if(st.dragging){const a=pointerAngle(e);if(a!==null){if(st.angle!==null){let d=a-st.angle;if(d>180)d-=360;if(d<-180)d+=360;
        st.travel+=d;rotation=(rotation+d)%360;st.samples.push([e.timeStamp,st.travel]);
        while(st.samples.length>2&&e.timeStamp-st.samples[0][0]>100)st.samples.shift()}st.angle=a}}
    if(!o.hoverTilt||reduce||e.pointerType==='touch')return;
    const r=root.getBoundingClientRect(),nx=clamp((e.clientX-r.left)/r.width*2-1,-1,1),ny=clamp((e.clientY-r.top)/r.height*2-1,-1,1);
    tx.set(-ny*o.hoverTilt);ty.set(nx*o.hoverTilt);
  };
  const down=e=>{if(!o.draggable||(e.pointerType==='mouse'&&e.button!==0))return;
    Object.assign(st,{dragging:true,fling:0,angle:pointerAngle(e),travel:0,samples:[[e.timeStamp,0]]});
    root.setPointerCapture&&root.setPointerCapture(e.pointerId);root.style.cursor='grabbing';applyScale()};
  const up=e=>{if(!st.dragging)return;st.dragging=false;root.style.cursor=o.draggable?'grab':'';applyScale();
    const [t0,s0]=st.samples[0],tl=st.samples[st.samples.length-1][0],el=e.timeStamp-t0;
    const v=el>0&&e.timeStamp-tl<80?(st.travel-s0)/el*1000:0;
    st.fling=reduce?0:clamp(v,-MAX_FLING,MAX_FLING)-st.cruise*speed.get()};
  const on=[['pointerenter',enter],['pointerleave',leave],['pointermove',move],['pointerdown',down],['pointerup',up],['pointercancel',up]];
  on.forEach(([n,f])=>root.addEventListener(n,f));

  function destroy(){cancelAnimationFrame(raf);raf=0;io.disconnect();on.forEach(([n,f])=>root.removeEventListener(n,f))}
  style();layout();paint();
  requestAnimationFrame(()=>root.setAttribute('data-settled',''));
  run();
  const api={
    update(n){const relayout=['text','repeat','fill','startAngle','size','fontSize','letterSpacing','fontWeight'].some(k=>k in n&&n[k]!==o[k]);
      o=Object.assign(o,n);if(relayout)advances=null;style();if(relayout)layout();paint();run()},
    destroy,
    get angle(){return rotation},
    get center(){return center}
  };
  return api;
};
})();
