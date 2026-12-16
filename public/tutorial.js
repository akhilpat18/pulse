/* Pulse: animated 3D exercise tutorials.
   Loaded only when someone taps Watch tutorial on an exercise that has an animation.
   window.PulseTutorial.match(name) -> key or null; window.PulseTutorial.open(name) opens the player.
   3D anatomy: BodyParts3D (c) The Database Center for Life Science (CC BY 4.0),
   via open-anatomy-3d (CC BY 4.0), rigged and simplified for Pulse (anatomy.glb). */
(()=>{
const MODEL='/anatomy.glb';
const L={shin:.46,thigh:.46,torso:.56,neck:.06,head:.1,ua:.3,fa:.28,foot:.15};
const R=d=>d*Math.PI/180;
const at=(p,a,l)=>({x:p.x+Math.cos(R(a))*l,y:p.y+Math.sin(R(a))*l});
const toward=(p,t,l)=>{const d=Math.hypot(t.x-p.x,t.y-p.y)||1;return{x:p.x+(t.x-p.x)/d*l,y:p.y+(t.y-p.y)/d*l}};
// two-bone reach: the middle joint (knee or elbow) bends toward the hint direction
function ik(s,t,a,b,h){
  let d=Math.hypot(t.x-s.x,t.y-s.y);const base=Math.atan2(t.y-s.y,t.x-s.x);
  d=Math.min(Math.max(d,Math.abs(a-b)+1e-4),a+b-1e-4);
  const k=Math.acos((a*a+d*d-b*b)/(2*a*d));
  const c=[base+k,base-k].map(g=>({x:s.x+Math.cos(g)*a,y:s.y+Math.sin(g)*a}));
  const m={x:(s.x+t.x)/2,y:(s.y+t.y)/2},sc=p=>(p.x-m.x)*h[0]+(p.y-m.y)*h[1];
  const j=sc(c[0])>=sc(c[1])?c[0]:c[1];
  return[j,toward(j,t,b)];
}
/* the exercises themselves live in tutorial-moves.js (window.PulseMoves) */
const MV=()=>window.PulseMoves;
const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
function pose(ex,time){
  const K=ex.keys,T=K[K.length-1][0],t=time%T;
  let i=0;while(i<K.length-2&&t>=K[i+1][0])i++;
  const a=K[i],b=K[i+1],k=ease(Math.min(1,(t-a[0])/((b[0]-a[0])||1))),p={};
  for(const n in a[1])p[n]=a[1][n]+(b[1][n]-a[1][n])*k;
  return{p,seg:i,loop:t/T};
}
/* the side-view skeleton for one moment. Points carry x, y and two sideways offsets:
   z (away from the body's middle, mirrored for each side) and w (the same way for both sides) */
function figure(ex,p){
  const j=p.jump||0,hip={x:p.hx,y:p.hy+j};
  const sh=ex.sh?toward(hip,{x:p.sx,y:p.sy},L.torso):at(hip,p.t,L.torso);
  const tA=Math.atan2(sh.y-hip.y,sh.x-hip.x)*180/Math.PI;
  const head=at(sh,tA+p.hd,L.neck+L.head);
  const leg=(x,y,f,hint,lw)=>{const [k,a]=ik(hip,{x,y:y+j},L.thigh,L.shin,hint),t=at(a,f,L.foot);
    k.z=lw*(ex.sideKnee?1:.55);a.z=lw;t.z=lw;return[hip,k,a,t]};
  const d={x:(sh.x-hip.x)/L.torso,y:(sh.y-hip.y)/L.torso},n={x:d.y,y:-d.x}; // trunk line and the way the chest faces
  const dir=(el,az)=>{const c=Math.cos(R(el)),s=Math.sin(R(el)),ca=Math.cos(R(az));
    return{x:(-d.x*c+n.x*s)*ca,y:(-d.y*c+n.y*s)*ca,z:Math.sin(R(az))}};
  const arm=two=>{
    const g=k=>p[k+(two?'2':'')],mode=two?ex.arms2:ex.arms,s={x:sh.x,y:sh.y};
    if(mode==='ang'){const e=at(s,g('u'),L.ua);return[s,e,at(e,g('f'),L.fa)]}
    if(mode==='rel'){const u=dir(g('el'),g('az')),f=dir(g('fel'),g('faz'));
      const e={x:s.x+u.x*L.ua,y:s.y+u.y*L.ua,z:u.z*L.ua,w:p.hz*.5};
      return[s,e,{x:e.x+f.x*L.fa,y:e.y+f.y*L.fa,z:e.z+f.z*L.fa,w:p.hz}]}
    if(mode==='hips'){const [e,w]=ik(s,{x:hip.x+.07,y:hip.y+.02},L.ua,L.fa,[-1,0]);e.z=.04;w.z=-.03;return[s,e,w]}
    const [e,w]=ik(s,{x:g('wx'),y:g('wy')},L.ua,L.fa,two?ex.elbow2:ex.elbow);
    e.z=p.aw*.5;w.z=p.aw;e.w=p.hz*.5;w.w=p.hz;return[s,e,w];
  };
  return{hip,sh,head,legA:leg(p.ax,p.ay,p.fA,ex.kneeA,p.lw),legB:leg(p.bx,p.by,p.fB,ex.kneeB,p.lw2),armA:arm(false),armB:arm(true)};
}
/* which animation an exercise name uses; null keeps the YouTube link (cardio and moves without one) */
const match=n=>{const m=MV();const r=m&&m.find(n);return r?r.key:null};
const variants=new Map();
function exFor(name){
  const r=MV().find(name);if(!r)return null;
  const props=MV().propsFor(r.ex,name),id=r.key+'|'+props.join();
  if(!variants.has(id))variants.set(id,Object.assign(Object.create(r.ex),{props,id}));
  return variants.get(id);
}

/* the window, built on first open */
let root=null,isOpen=false,raf=0,lastFocus=null,started=false;
const $=id=>root.querySelector('#tut-'+id);
function build(){
  const st=document.createElement('style');st.textContent='\n.tut{position:fixed;inset:0;z-index:9999;background:color-mix(in srgb,#000 62%,transparent);display:flex;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));overscroll-behavior:contain}\n.tut[hidden]{display:none}\n.tut-card{--stage:color-mix(in srgb,var(--bg) 70%,var(--pan));width:min(1180px,100%);max-height:100%;overflow:auto;background:var(--pan);border:1px solid var(--line);border-radius:24px;padding:14px;color:var(--tx);box-shadow:0 30px 80px #0008}\n.tut-top{display:flex;align-items:center;gap:12px;margin:2px 4px 12px}\n.tut-top h2{flex:1;font-size:clamp(18px,2.6vw,24px)}\n.tut-x{flex:none;width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:var(--pan2);color:var(--tx);font-size:22px;line-height:1;cursor:pointer;display:grid;place-items:center}\n.tut .player{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);gap:16px}\n.tut .tl{container-type:inline-size;display:flex;flex-direction:column}\n.tut .stage{position:relative;border-radius:18px;overflow:hidden;background:radial-gradient(120% 90% at 50% 0%,color-mix(in srgb,var(--ac) 12%,var(--stage)),var(--stage));width:100%;height:min(78cqw,max(280px,calc(100svh - 190px)));flex:1 0 auto}\n.tut canvas{display:block;width:100%;height:100%}\n.tut .phase{position:absolute;left:12px;top:12px;background:color-mix(in srgb,var(--pan) 80%,transparent);backdrop-filter:blur(6px);border:1px solid var(--line);border-radius:999px;padding:6px 14px;font-weight:700;font-size:.95rem}\n.tut .reps{position:absolute;right:14px;top:10px;font:700 1.6rem/1 Unbounded,system-ui,sans-serif;text-align:right}\n.tut .reps small{display:block;font:500 .72rem Figtree,system-ui,sans-serif;color:var(--dim);margin-top:4px}\n.tut .bar{position:absolute;left:0;right:0;bottom:0;height:4px;background:color-mix(in srgb,var(--tx) 10%,transparent)}\n.tut .bar i{display:block;height:100%;width:0;background:var(--ac)}\n.tut .hint{position:absolute;left:12px;bottom:12px;font-size:.8rem;color:var(--dim);background:color-mix(in srgb,var(--pan) 70%,transparent);border-radius:999px;padding:3px 10px;pointer-events:none}\n.tut .fail{position:absolute;inset:0;display:grid;place-items:center;padding:20px;text-align:center;color:var(--dim);margin:0}\n.tut .ctl{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}\n.tut .tb{font:inherit;font-weight:700;border-radius:999px;padding:10px 18px;min-height:44px;cursor:pointer;border:1px solid var(--line);background:var(--pan2);color:var(--tx);text-decoration:none;display:inline-flex;align-items:center}\n.tut .tb.on{background:var(--ac);border-color:var(--ac);color:#fff}\n.tut .tb[aria-pressed=true]{border-color:var(--tx)}\n.tut .info{display:flex;flex-direction:column;gap:12px;padding:4px}\n.tut .meta{display:flex;flex-wrap:wrap;gap:6px}\n.tut .meta span{background:var(--pan2);border-radius:999px;padding:4px 12px;font-size:.85rem;color:var(--dim)}\n.tut .meta b{color:var(--tx);font-weight:600}\n.tut ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}\n.tut ol li{display:flex;gap:12px;align-items:flex-start;padding:10px 12px;border-radius:14px;border:1px solid transparent;color:var(--dim);transition:background .25s,color .25s}\n.tut ol li b{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--pan2);font-size:.85rem;color:var(--tx)}\n.tut ol li.on{background:color-mix(in srgb,var(--ac) 12%,var(--pan));border-color:color-mix(in srgb,var(--ac) 40%,transparent);color:var(--tx)}\n.tut ol li.on b{background:var(--ac);color:#fff}\n.tut .tip{border-left:3px solid var(--ice);padding:2px 0 2px 12px;color:var(--dim);font-size:.95rem;margin:0}\n.tut .tip b{color:var(--tx)}\n.tut .credit{color:var(--dim);font-size:.72rem;margin:4px 0 0;opacity:.8}\n@media(max-width:700px){\n .tut{padding:0;align-items:stretch}\n .tut-card{border-radius:0;border:0;max-height:none;height:100%;padding:10px 12px max(12px,env(safe-area-inset-bottom))}\n .tut-top{margin:0 0 8px}\n .tut .player{grid-template-columns:minmax(0,1fr);gap:10px}.tut .tl{display:contents}\n .tut .stage{order:1;height:clamp(230px,40svh,420px);flex:none}.tut .info{order:2;padding:0;gap:8px}.tut .ctl{order:3;margin-top:0}\n .tut .info{display:contents}.tut ol{order:2}.tut .tip{order:3;font-size:.88rem}.tut .meta{order:5}.tut .credit{order:6}\n .tut ol li{padding:6px 10px;font-size:.93rem;gap:10px}.tut ol{gap:2px}}\n@media(prefers-reduced-motion:reduce){.tut ol li{transition:none}}\n';document.head.appendChild(st);
  root=document.createElement('div');root.className='tut';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
  root.setAttribute('aria-labelledby','tut-name');root.setAttribute('data-lenis-prevent','');root.innerHTML='<div class="tut-card">\n  <div class="tut-top"><h2 id="tut-name">Tutorial</h2><button class="tut-x" id="tut-x" aria-label="Close tutorial">✕</button></div>\n  <section class="player">\n    <div class="tl">\n      <div class="stage" id="tut-stage">\n        <canvas id="tut-cv" role="img" aria-label="3D animated figure performing the exercise"></canvas>\n        <div class="phase" id="tut-phase" aria-live="polite"></div>\n        <div class="reps"><span id="tut-reps">0</span><small>reps</small></div>\n        <span class="hint">Drag to turn · double-tap to reset</span>\n        <div class="bar"><i id="tut-prog"></i></div>\n      </div>\n      <div class="ctl">\n        <button class="tb on" id="tut-play">Pause</button>\n        <button class="tb" id="tut-slow" aria-pressed="false">Slow motion</button>\n        <button class="tb" id="tut-voice" aria-pressed="false">Voice guide</button>\n        <a class="tb" id="tut-yt" target="_blank" rel="noopener">Video on YouTube</a>\n      </div>\n    </div>\n    <div class="info">\n      <div class="meta" id="tut-meta"></div>\n      <ol id="tut-steps"></ol>\n      <p class="tip" id="tut-tip"></p>\n      <p class="credit">3D anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0), via open-anatomy-3d (CC BY 4.0), rigged and simplified for Pulse.</p>\n    </div>\n  </section>\n</div>';
  document.body.appendChild(root);
  root.addEventListener('click',e=>{if(e.target===root)close()});
  $('x').onclick=close;
  document.addEventListener('keydown',e=>{if(isOpen&&e.key==='Escape')close()});
}
function script(u){return new Promise(res=>{const s=document.createElement('script');const t=setTimeout(()=>{s.remove();res(false)},20000);
  s.src=u;s.async=true;s.onload=()=>{clearTimeout(t);res(true)};s.onerror=()=>{clearTimeout(t);s.remove();res(false)};document.head.appendChild(s)})}
async function first(urls,test){if(test())return true;for(const u of urls)if(await script(u)&&test())return true;return false}
async function libs(){
  const ok=await first(['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js','https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js','https://unpkg.com/three@0.128.0/build/three.min.js'],()=>window.THREE&&THREE.REVISION==='128');
  return ok&&first(['https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js','https://unpkg.com/three@0.128.0/examples/js/loaders/GLTFLoader.js'],()=>window.THREE&&THREE.GLTFLoader);
}

let draw=()=>{},resize=()=>{},repaint=()=>{},setView=()=>{},cv,T;
function scene3d(){
  cv=$('cv');T=window.THREE;
  const probe=document.createElement('i');probe.hidden=true;root.appendChild(probe);
  const col=v=>{probe.style.color=`var(${v})`;return getComputedStyle(probe).color};
  const R3=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  R3.shadowMap.enabled=true;R3.shadowMap.type=T.PCFSoftShadowMap;R3.outputEncoding=T.sRGBEncoding;
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,4/3,.05,50);
  const look=new T.Vector3(-.1,.7,0);let yaw=.62,pitch=.18,dist=3.3;
  // frame the whole movement: the box the figure fills over one loop of the exercise
  let box=null;
  const boxOf=ex=>{if(ex._box&&(ex._meas||!rig))return ex._box;const TT=ex.keys[ex.keys.length-1][0];let a=[1e9,1e9,-1e9,-1e9];
    const grow=(x,y)=>{a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)};
    for(let i=0;i<=48;i++){const f=figure(ex,pose(ex,TT*i/48).p);
      for(const q of [f.hip,f.sh,f.head,...f.legA,...f.legB,...f.armA,...f.armB])grow(q.x,q.y)}
    for(const s of ex.boxes||[]){grow(s.c[0]-s.s[0]/2,s.c[1]-s.s[1]/2);grow(s.c[0]+s.s[0]/2,s.c[1]+s.s[1]/2)}
    for(const r of ex.rods||[])grow(r.c[0],r.c[1]);
    ex._box=[a[0]-.2,Math.min(a[1],0)-.06,a[2]+.2,a[3]+.1,-.3,.3];
    // then measure the real 3D body through the loop (its head, hands and feet reach past the outline)
    if(rig){ex._meas=1;for(let i=0;i<=32;i++)draw(ex,figure(ex,pose(ex,TT*i/32).p),true)}
    return ex._box};
  const fit=()=>{if(!box)return;const [x0,y0,x1,y1,z0,z1]=box,dz=Math.max(.6,z1-z0),tn=Math.tan(cam.fov*Math.PI/360);
    look.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
    const w=(x1-x0)*Math.abs(Math.cos(yaw))+dz*Math.abs(Math.sin(yaw)),h=(y1-y0)*Math.cos(pitch)+Math.max(x1-x0,dz)*Math.sin(pitch)*.5;
    dist=Math.max(h/2/tn,w/2/tn/cam.aspect)*1.06+dz*.35};
  const place=()=>{fit();cam.position.set(look.x+Math.sin(yaw)*Math.cos(pitch)*dist,look.y+Math.sin(pitch)*dist,look.z+Math.cos(yaw)*Math.cos(pitch)*dist);cam.lookAt(look)};
  scene.add(new T.HemisphereLight(0xffffff,0x2a3242,.5));
  const sun=new T.DirectionalLight(0xffffff,1.15);sun.position.set(1.4,3.2,2.2);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:1.6,bottom:-1.6,near:.5,far:8});sun.shadow.mapSize.set(1024,1024);sun.shadow.radius=4;scene.add(sun);
  const rim=new T.DirectionalLight(0xffb3c0,.35);rim.position.set(-2,1.5,-2);scene.add(rim);
  const floorMat=new T.MeshStandardMaterial({color:col('--line'),roughness:1,transparent:true,opacity:.55});
  const floor=new T.Mesh(new T.CircleGeometry(1.25,72),floorMat);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const ringMat=new T.MeshBasicMaterial({color:col('--line')});
  const ring=new T.Mesh(new T.RingGeometry(1.23,1.26,72),ringMat);ring.rotation.x=-Math.PI/2;ring.position.y=.002;scene.add(ring);
  /* ---- anatomical look: each vertex of the body carries its fibre direction and how much
     tendon or bone it is (baked into the model), the shader draws fibres and pale tendons ---- */
  const GLSL=`
varying vec3 vRest;varying vec4 vLook;varying float vGrp;uniform vec4 uHot;uniform float uGlow;float gH;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 anatomy(out float h,out float hot){
 vec3 p=vRest;float fl=length(vLook.xyz);vec3 d=fl>.2?vLook.xyz/fl:vec3(0,1,0);float pale=clamp(vLook.w,0.,1.);
 vec3 q=p-d*dot(p,d)*.94;                       // squash along the fibre so noise turns into long strands
 float k=fwidth(dot(q,vec3(380.)));float aa=clamp(k*.45,0.,1.);
 float s1=mix(vnoise(q*380.),.5,aa),s2=vnoise(q*120.+3.),lo=vnoise(p*22.);
 float fib=s1*.65+s2*.35;
 vec3 red=mix(vec3(.28,.025,.02),vec3(.80,.17,.11),clamp(fib*.85+lo*.3-.1,0.,1.));
 vec3 cream=mix(vec3(.78,.67,.55),vec3(.97,.93,.86),clamp(s2*.6+lo*.4,0.,1.));
 if(fl>.2)cream*=.9+.1*s1;                       // tendons keep a faint grain, bone stays smooth
 h=(1.-pale)*fl*fib*.0009+pale*s2*.0002;
 float g=vGrp;
 hot=(uHot.x*step(abs(g-1.),.4)+uHot.y*step(abs(g-2.),.4)+uHot.z*step(abs(g-3.),.4)+uHot.w*step(abs(g-4.),.4))*(1.-pale);
 return mix(red,cream,pale);
}
vec3 perturbA(vec3 sp,vec3 sn,vec2 d){vec3 sx=dFdx(sp),sy=dFdy(sp);vec3 r1=cross(sy,sn),r2=cross(sn,sx);
 float det=dot(sx,r1)*(gl_FrontFacing?1.:-1.);vec3 gr=sign(det)*(d.x*r1+d.y*r2);return normalize(abs(det)*sn-gr);}
`;
  const hotU={value:new T.Vector4()},glowU={value:0};
  const muscle=new T.MeshPhysicalMaterial({roughness:.45,clearcoat:.45,clearcoatRoughness:.35,skinning:true});
  muscle.extensions={derivatives:true};
  muscle.onBeforeCompile=sh=>{
    sh.uniforms.uHot=hotU;sh.uniforms.uGlow=glowU;
    sh.vertexShader='attribute vec4 _look;attribute float _grp;varying vec3 vRest;varying vec4 vLook;varying float vGrp;\n'+
      sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;vLook=_look;vGrp=_grp;');
    sh.fragmentShader=GLSL+sh.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\nfloat hotM;diffuseColor.rgb=anatomy(gH,hotM);totalEmissiveRadiance+=vec3(1.,.28,.16)*hotM*uGlow;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=perturbA(-vViewPosition,normal,vec2(dFdx(gH),dFdy(gH))*1.4);');
  };
  const guide=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-.65,.55,0),new T.Vector3(.6,.55,0)]),new T.LineDashedMaterial({color:col('--ice'),dashSize:.05,gapSize:.04,transparent:true,opacity:.7}));
  guide.computeLineDistances();scene.add(guide);
  const stage=$('stage'),load=document.createElement('p');load.className='fail';load.textContent='Loading the 3D figure…';stage.appendChild(load);

  /* ---- a rigged human body, posed each frame to follow the exercise ---- */
  let rig=null,pending=null;
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
  const v1=V(),v2=V(),q1=Q(),q2=Q(),q3=Q();
  function aim(bone,child,target){ // turn bone so that its child points at target (world space)
    bone.getWorldPosition(v1);child.getWorldPosition(v2);
    const cur=v2.sub(v1).normalize(),want=target.clone().sub(v1);if(want.lengthSq()<1e-8)return;want.normalize();
    q1.setFromUnitVectors(cur,want);bone.getWorldQuaternion(q2);q1.multiply(q2);
    bone.parent.getWorldQuaternion(q3);bone.quaternion.copy(q3.invert().multiply(q1));bone.updateMatrixWorld(true);
  }
  new T.GLTFLoader().load(MODEL,g=>{
    const root=g.scene;
    root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;o.material=muscle}});
    root.rotation.y=Math.PI/2; // face +x, the way the exercises are written
    scene.add(root);root.updateMatrixWorld(true);
    const B=n=>root.getObjectByName('mixamorig'+n)||root.getObjectByName('mixamorig:'+n);
    const b={};for(const n of ['Hips','Spine','Spine1','Spine2','Neck','Head','HeadTop_End'])b[n]=B(n);
    for(const s of ['Left','Right'])for(const n of ['UpLeg','Leg','Foot','ToeBase','Toe_End','Shoulder','Arm','ForeArm','Hand','HandMiddle1'])b[s+n]=B(s+n);
    // scale so the legs match the exercise figure's legs
    const wp=o=>o.getWorldPosition(V());
    const legLen=wp(b.LeftUpLeg).distanceTo(wp(b.LeftLeg))+wp(b.LeftLeg).distanceTo(wp(b.LeftFoot));
    root.scale.multiplyScalar(.92/legLen);root.updateMatrixWorld(true);
    const hip0=wp(b.Hips),leg0=wp(b.RightUpLeg),arm0=wp(b.RightArm);
    rig={root,b,rest:new Map(),hipUp:hip0.y-(wp(b.LeftUpLeg).y+leg0.y)/2,legW:Math.abs(leg0.z),armW:Math.abs(arm0.z)};
    root.traverse(o=>{if(o.isBone)rig.rest.set(o,o.quaternion.clone())});
    // the model stands in the anatomical pose, palms forward (+x): keep each arm bone's front in its own frame
    rig.front={};const FW=new T.Vector3(1,0,0);
    for(const sd of ['Left','Right'])for(const n of ['Arm','ForeArm','Hand']){const q=b[sd+n].getWorldQuaternion(Q()).invert();rig.front[sd+n]=FW.clone().applyQuaternion(q)}
    load.remove();if(pending)draw(...pending);
  },x=>{if(x.total)load.textContent=`Loading the 3D figure… ${Math.round(x.loaded/x.total*100)}%`},
  ()=>{load.textContent='The 3D figure couldn’t load. Check your connection and reload.'});

  /* ---- equipment: weights follow the hands, benches and bars stay put ---- */
  const steel=new T.MeshStandardMaterial({color:0xb7bec9,metalness:.8,roughness:.3});
  const iron=new T.MeshStandardMaterial({color:0x2b3039,metalness:.5,roughness:.42});
  const padM=new T.MeshStandardMaterial({color:0x3a3f4b,roughness:.75});
  const bandM=new T.MeshStandardMaterial({color:col('--ac'),roughness:.6});
  const cyl=(r,h,m,s=20)=>new T.Mesh(new T.CylinderGeometry(r,r,h,s),m);
  const along=(o,ax)=>{const g=new T.Group();if(ax==='z')o.rotation.x=Math.PI/2;g.add(o);return g};
  const dumb=ax=>{const o=new T.Group();o.add(cyl(.016,.15,steel));for(const s of[-1,1]){const p=cyl(.05,.075,iron,24);p.position.y=s*.11;o.add(p)}return along(o,ax)};
  const barbell=len=>{const o=new T.Group();o.add(cyl(.014,len,steel));
    if(len>1.4)for(const s of[-1,1])for(const [r,y] of [[.225,.6],[.18,.65]]){const p=cyl(r,.045,iron,36);p.position.y=s*y;o.add(p)}
    else for(const s of[-1,1]){const p=cyl(.022,.12,padM);p.position.y=s*(len/2-.06);o.add(p)}
    return along(o,'z')};
  const bell=()=>{const o=new T.Group(),b=new T.Mesh(new T.SphereGeometry(.095,24,16),iron);b.position.y=-.13;o.add(b);
    const h=new T.Mesh(new T.TorusGeometry(.055,.012,8,24,Math.PI),iron);h.position.y=-.06;o.add(h);return o};
  const UP=new T.Vector3(0,1,0);
  const seg=(m,a,b)=>{const d=b.clone().sub(a),l=d.length()||1e-4;m.position.copy(a).addScaledVector(d,.5);m.scale.set(1,l,1);m.quaternion.setFromUnitVectors(UP,d.divideScalar(l))};
  const mid=(a,b)=>a.clone().add(b).multiplyScalar(.5);
  let props=null;const pbox=new T.Box3();
  function mkProps(ex){
    const g=new T.Group(),dyn=[];g.userData.dyn=dyn;
    const add=(o,f)=>{o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});g.add(o);if(f)dyn.push(H=>f(o,H));return o};
    for(const s of ex.boxes||[]){const m=new T.Mesh(new T.BoxGeometry(...s.s),padM);m.position.set(...s.c);if(s.r)m.rotation.z=R(s.r);add(m)}
    for(const r of ex.rods||[]){const m=cyl(.02,r.l,steel);m.rotation.x=Math.PI/2;m.position.set(r.c[0],r.c[1],0);add(m)}
    const anc=ex.anchor?new T.Vector3(ex.anchor[0],ex.anchor[1],0):null;
    const cord=(m=steel,r=.006)=>cyl(r,1,m,8);
    for(const p of ex.props||[]){
      if(p==='db'){add(dumb('z'),(o,H)=>o.position.copy(H.gR));add(dumb('z'),(o,H)=>o.position.copy(H.gL))}
      else if(p==='db1')add(dumb('z'),(o,H)=>o.position.copy(H.gR));
      else if(p==='gob')add(dumb('y'),(o,H)=>o.position.copy(H.m).add(new T.Vector3(.02,-.02,0)));
      else if(p==='kb')add(bell(),(o,H)=>o.position.copy(H.m));
      else if(p==='bar')add(barbell(1.7),(o,H)=>o.position.set(H.m.x,H.m.y,0));
      else if(p==='lat'){add(barbell(1.1),(o,H)=>o.position.set(H.m.x,H.m.y,0));add(cord(),(o,H)=>seg(o,new T.Vector3(H.m.x,H.m.y,0),anc))}
      else if(p==='cable'){add(barbell(.36),(o,H)=>o.position.set(H.m.x,H.m.y,0));add(cord(),(o,H)=>seg(o,new T.Vector3(H.m.x,H.m.y,0),anc))}
      else if(p==='rope'){const k=new T.Vector3();add(cord(padM,.012),(o,H)=>{k.set(H.m.x+.06*Math.sign(anc.x-H.m.x),H.m.y+.02,0);seg(o,anc,k)});
        add(cord(padM,.012),(o,H)=>seg(o,k,H.gR));add(cord(padM,.012),(o,H)=>seg(o,k,H.gL))}
      else if(p==='bandh')add(cord(bandM,.011),(o,H)=>seg(o,H.gR,H.gL));
      else if(p==='bandf'){add(cord(bandM,.009),(o,H)=>seg(o,H.gR,H.fR));add(cord(bandM,.009),(o,H)=>seg(o,H.gL,H.fL))}
      else if(p==='plate')add(new T.Mesh(new T.BoxGeometry(.05,.5,.6),padM),(o,H)=>{const fm=mid(H.fR,H.fL),d=fm.clone().sub(H.hip);d.z=0;d.normalize();
        o.position.copy(fm).addScaledVector(d,.07);o.position.z=0;o.rotation.z=Math.atan2(d.y,d.x)})
      else if(p==='pad')add(along(cyl(.05,.46,padM),'z'),(o,H)=>{o.position.copy(mid(H.sR,H.sL));o.position.z=0});
    }
    scene.add(g);return g;
  }
  const P3=(p,z=0)=>new T.Vector3(p.x,p.y,z);
  draw=(ex,f,measure)=>{
    guide.visible=!!ex.depth;box=boxOf(ex);
    if(rig&&(!props||props.userData.ex!==ex)){if(props)scene.remove(props);props=mkProps(ex);props.userData.ex=ex}
    if(!rig){pending=[ex,f];place();R3.render(scene,cam);return}
    const {b,rest}=rig;
    for(const [o,q] of rest)o.quaternion.copy(q);
    // pelvis: place it on the hip point, tilted along the trunk
    const td=new T.Vector3(f.sh.x-f.hip.x,f.sh.y-f.hip.y,0).normalize();
    const hp=P3(f.hip).addScaledVector(td,rig.hipUp);
    b.Hips.position.copy(b.Hips.parent.worldToLocal(hp));b.Hips.updateMatrixWorld(true);
    aim(b.Hips,b.Spine,P3(f.sh));
    aim(b.Spine,b.Spine1,P3(f.sh));aim(b.Spine1,b.Spine2,P3(f.sh));
    const neckTop=P3(f.sh).addScaledVector(new T.Vector3(f.head.x-f.sh.x,f.head.y-f.sh.y,0),.6);
    aim(b.Spine2,b.Neck,neckTop);aim(b.Neck,b.Head,P3(f.head));
    aim(b.Head,b.HeadTop_End,P3(f.head).add(new T.Vector3(f.head.x-f.sh.x,f.head.y-f.sh.y,0)));
    // legs: near side (A) is the figure's right, toward the camera
    // sideways place of a point: its side's base width plus its own offsets
    const Z=(p,sg,base)=>new T.Vector3(p.x,p.y,sg*(base+(p.z||0))+(p.w||0));
    const leg=(s,L,sg)=>{const w=rig.legW;aim(b[s+'UpLeg'],b[s+'Leg'],Z(L[1],sg,w));aim(b[s+'Leg'],b[s+'Foot'],Z(L[2],sg,w));aim(b[s+'Foot'],b[s+'ToeBase'],Z(L[3],sg,w))};
    leg('Right',f.legA,1);leg('Left',f.legB,-1);
    // which way each palm faces: set per exercise (ex.palm / ex.palm2), else flat on the floor when the hand is down there, else facing in
    const td2=new T.Vector3(f.sh.x-f.hip.x,f.sh.y-f.hip.y,0).normalize(),chest=new T.Vector3(td2.y,-td2.x,0);
    const palmDir=(mode,sg,E,W,S)=>{
      switch(mode){
        case 'down':case 'flat':return new T.Vector3(0,-1,0);
        case 'up':return new T.Vector3(0,1,0);
        case 'chest':return chest.clone();
        case 'rear':return chest.clone().negate();
        case 'feet':return td2.clone().negate();
        case 'head':return td2.clone();
        case 'out':return new T.Vector3(0,0,sg);
        case 'curl':{ // palm turned up toward the shoulder, as in a curl
          const fa=W.clone().sub(E).normalize(),u=S.clone().sub(E);u.addScaledVector(fa,-u.dot(fa));return u.add(chest.clone().multiplyScalar(.12)).normalize()}
        default:return new T.Vector3(0,0,-sg).add(chest.clone().multiplyScalar(.15)).normalize(); // 'in': toward the body's midline
      }};
    // roll a bone about its own length so that its local direction loc points as close to want as it can
    const rollTo=(bone,child,loc,want,frac=1)=>{
      bone.getWorldPosition(v1);child.getWorldPosition(v2);const ax=v2.sub(v1).normalize();
      bone.getWorldQuaternion(q2);const a=loc.clone().applyQuaternion(q2),c=want.clone();
      a.addScaledVector(ax,-a.dot(ax));c.addScaledVector(ax,-c.dot(ax));if(a.lengthSq()<1e-6||c.lengthSq()<1e-6)return;
      a.normalize();c.normalize();let g=Math.acos(Math.min(1,Math.max(-1,a.dot(c))));if(a.clone().cross(c).dot(ax)<0)g=-g;
      q1.setFromAxisAngle(ax,g*frac).multiply(q2);bone.parent.getWorldQuaternion(q3);bone.quaternion.copy(q3.invert().multiply(q1));bone.updateMatrixWorld(true)};
    const arm=(s,A,sg,mode)=>{const w=rig.armW,E=Z(A[1],sg,w),W=Z(A[2],sg,w),fr=rig.front;
      const S=b[s+'Arm'].getWorldPosition(V());
      if(!mode)mode=W.y<.14?'flat':'in';
      const P=palmDir(mode,sg,E,W,S),flat=mode==='flat'||(mode==='down'&&W.y<.14);
      aim(b[s+'Arm'],b[s+'ForeArm'],E);
      // upper arm: its front faces the way the forearm bends, or the palm when the elbow is straight
      const fd=W.clone().sub(E).normalize(),ud=E.clone().sub(S).normalize(),bend=fd.clone().addScaledVector(ud,-fd.dot(ud));
      rollTo(b[s+'Arm'],b[s+'ForeArm'],fr[s+'Arm'],bend.multiplyScalar(2).add(P.clone().multiplyScalar(.3)));
      aim(b[s+'ForeArm'],b[s+'Hand'],W);
      rollTo(b[s+'ForeArm'],b[s+'Hand'],fr[s+'ForeArm'],P,.6); // the forearm takes part of the turn, the wrist the rest
      aim(b[s+'Hand'],b[s+'HandMiddle1'],flat?W.clone().add(new T.Vector3(.1,0,0)):W.clone().add(W.clone().sub(E)));
      rollTo(b[s+'Hand'],b[s+'HandMiddle1'],fr[s+'Hand'],P)};
    arm('Right',f.armA,1,ex.palm);arm('Left',f.armB,-1,ex.palm2||ex.palm);
    // working muscles glow gently with each rep: legs, chest, arms and shoulders, core and back
    const w=ex.work;hotU.value.set(w.includes('L')?1:0,w.includes('C')?1:0,w.includes('A')?1:0,w.includes('K')?1:0);
    glowU.value=.18+.1*Math.sin(performance.now()/300);
    if(props&&props.userData.dyn.length){
      const g=s=>{const a=b[s+'Hand'].getWorldPosition(V()),m=b[s+'HandMiddle1'].getWorldPosition(V());return a.lerp(m,.55)};
      const H={gR:g('Right'),gL:g('Left'),fR:b.RightFoot.getWorldPosition(V()),fL:b.LeftFoot.getWorldPosition(V()),
        sR:b.RightLeg.getWorldPosition(V()).lerp(b.RightFoot.getWorldPosition(V()),.85),sL:b.LeftLeg.getWorldPosition(V()).lerp(b.LeftFoot.getWorldPosition(V()),.85),hip:b.Hips.getWorldPosition(V())};
      H.m=mid(H.gR,H.gL);for(const u of props.userData.dyn)u(H);
    }
    if(measure){const bx=ex._box;const grow=(x,y,z,mx,my0,my1)=>{bx[0]=Math.min(bx[0],x-mx);bx[2]=Math.max(bx[2],x+mx);bx[1]=Math.min(bx[1],y-my0);bx[3]=Math.max(bx[3],y+my1);bx[4]=Math.min(bx[4],z);bx[5]=Math.max(bx[5],z)};
      for(const k of ['HeadTop_End','Head','LeftToe_End','RightToe_End','LeftFoot','RightFoot','LeftHandMiddle1','RightHandMiddle1','LeftHand','RightHand','LeftForeArm','RightForeArm','LeftLeg','RightLeg','Hips']){const o=b[k];if(!o)continue;o.getWorldPosition(v1);grow(v1.x,v1.y,v1.z,.12,.05,.09)}
      if(props){props.updateMatrixWorld(true);pbox.setFromObject(props);if(!pbox.isEmpty()){grow(pbox.min.x,pbox.min.y,pbox.min.z,.04,.02,0);grow(pbox.max.x,pbox.max.y,pbox.max.z,.04,0,.04)}}
      return}
    place();R3.render(scene,cam);
  };
  repaint=()=>{place();R3.render(scene,cam)};
  setView=(y,p)=>{yaw=y;pitch=p};
  resize=()=>{const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;R3.setPixelRatio(Math.min(devicePixelRatio||1,2));R3.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};
  // drag to turn the figure
  let drag=null;
  cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw,pitch};cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointermove',e=>{if(!drag)return;yaw=drag.yaw-(e.clientX-drag.x)*.01;pitch=Math.min(.75,Math.max(.03,drag.pitch+(e.clientY-drag.y)*.006));repaint()});
  const end=()=>{drag=null};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
  cv.addEventListener('dblclick',()=>{yaw=cur&&cur.yaw||.62;pitch=.18;repaint()});
  // the theme can change while open: refresh floor colours
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{floorMat.color.set(col('--line'));ringMat.color.set(col('--line'));repaint()});
  cv.style.touchAction='none';cv.style.cursor='grab';
}

/* ---------- player ---------- */
let cur=null,clock=0,last=0,playing=true,slow=false,voice=false,reps=0,lastLoop=0,shownSeg=-1;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function pick(ex){
  cur=ex;clock=0;reps=0;lastLoop=0;shownSeg=-1;setView(ex.yaw||.62,.18);
  $('name').textContent=ex.name+' tutorial';
  $('meta').innerHTML=`<span>Works <b>${ex.muscles}</b></span><span>Tempo <b>${ex.tempo}</b></span>`;
  $('steps').innerHTML=ex.steps.map((s,i)=>`<li><b>${i+1}</b><span>${s}</span></li>`).join('');
  $('tip').innerHTML=`<b>Form tip:</b> ${ex.tip}`;
  $('reps').textContent='0';
  frame(true);
}
function say(t){if(!voice||!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.rate=1.05;speechSynthesis.speak(u)}catch(e){}}
function frame(force){
  const ex=cur,{p,seg,loop}=pose(ex,clock),f=figure(ex,p);
  draw(ex,f);
  if(loop<lastLoop){reps++;$('reps').textContent=reps}
  lastLoop=loop;
  $('prog').style.width=(loop*100).toFixed(1)+'%';
  const step=ex.keys[seg][2];
  if(step!==shownSeg||force){
    if(step!==shownSeg&&!force)say(ex.phases[seg]);
    shownSeg=step;
    $('steps').querySelectorAll('li').forEach((li,i)=>li.classList.toggle('on',i===step));
    $('phase').textContent=ex.phases[seg];
  }else $('phase').textContent=ex.phases[seg];
}
function tick(now){
  if(!isOpen)return;raf=requestAnimationFrame(tick);
  const dt=Math.min(.05,last?(now-last)/1000:0);last=now;
  if(!playing)return;
  clock+=dt*(slow?.5:1);frame(false);
}
const wire=()=>{$('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play';$('play').classList.toggle('on',playing)};
$('slow').onclick=()=>{slow=!slow;$('slow').setAttribute('aria-pressed',slow)};
$('voice').onclick=()=>{voice=!voice;$('voice').setAttribute('aria-pressed',voice);if(voice&&cur)say(cur.steps[0]);else try{speechSynthesis.cancel()}catch(e){}}};
let ro=null;
async function open(name){
  const k=MV()&&exFor(name);if(!k)return false;
  if(!root)build();
  lastFocus=document.activeElement;root.hidden=false;isOpen=true;document.documentElement.style.overflow='hidden';
  $('yt').href='https://www.youtube.com/results?search_query='+encodeURIComponent(name+' exercise proper form tutorial');
  $('x').focus();
  // show the steps straight away, the 3D figure follows once loaded
  cur=k;const ex=k;$('name').textContent=ex.name+' tutorial';
  $('meta').innerHTML=`<span>Works <b>${ex.muscles}</b></span><span>Tempo <b>${ex.tempo}</b></span>`;
  $('steps').innerHTML=ex.steps.map((s,i)=>`<li${i?'':' class="on"'}><b>${i+1}</b><span>${s}</span></li>`).join('');
  $('tip').innerHTML=`<b>Form tip:</b> ${ex.tip}`;$('phase').textContent=ex.phases[0];
  if(!started){
    started=true;
    const msg=document.createElement('p');msg.className='fail';msg.id='tut-wait';msg.textContent='Loading the 3D figure…';$('stage').appendChild(msg);
    if(!await libs()){msg.textContent='The 3D figure couldn’t load. Check your connection, or watch the video on YouTube.';started=false;return true}
    msg.remove();scene3d();wire();
    ro=new ResizeObserver(()=>{resize();if(isOpen)frame(true)});ro.observe(cv);
  }
  if(!isOpen)return true;
  resize();pick(k);playing=!reduce;$('play').textContent=playing?'Pause':'Play';$('play').classList.toggle('on',playing);
  if(reduce){clock=k.keys[1][0];frame(true)}
  last=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);
  return true;
}
function close(){
  if(!root||!isOpen)return;isOpen=false;root.hidden=true;cancelAnimationFrame(raf);document.documentElement.style.overflow='';
  try{speechSynthesis.cancel()}catch(e){}
  if(lastFocus&&lastFocus.focus)lastFocus.focus();
}
window.PulseTutorial={match,open,close};
})();
