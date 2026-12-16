/* Pulse tutorial library: every animated exercise.
   Coordinates: metres, the figure faces +x, y is up, the floor is y = 0.
   A pose sets the hip point (hx, hy), the trunk angle t (90 = upright, 0 = face down, 180 = face up),
   the ankles of the near leg A (ax, ay) and far leg B (bx, by), foot angles fA/fB, and the arms:
     arms 'ang': upper arm u and forearm f, absolute angles (-90 = hanging down, 0 = forward)
     arms 'tgt': the wrist goes to (wx, wy), the elbow bends toward ex.elbow
     arms 'rel': angles measured from the trunk: el (0 = along the body, 90 = straight out in front,
                 180 = overhead) and az (0 = in the body's plane, 90 = out to the side); fel/faz for the forearm
     arms 'hips': hands on hips
   Second-arm / second-leg values end in 2 (u2, wx2, el2, lw2 ...) and copy the first side when left out.
   lw opens a leg out to the side, aw opens the hands out, hz shifts both hands sideways (twists),
   jump lifts the whole body, hd tilts the head from the line of the trunk.
   props: db (a dumbbell in each hand), db1 (one, near hand), gob (one held in both hands), kb (kettlebell),
   bar (barbell), lat (pulldown bar), cable/rope/band lines; boxes: benches, boxes and walls; rods: bars. */
(()=>{
const D={hx:-.02,hy:.98,t:90,sx:0,sy:0,hd:0,ax:.02,ay:.08,bx:-.04,by:.08,fA:-18,fB:-18,lw:0,
  u:-92,f:-90,wx:.02,wy:.95,el:2,az:6,fel:2,faz:6,aw:0,hz:0,jump:0};
const PAIR=['u','f','wx','wy','el','az','fel','faz','lw'];
// build a move: poses by name, then the loop as [pose, seconds from the previous key, step shown, phase label]
function mv(o){
  const base=o.base||{},P={};
  for(const k in o.poses){
    const src=o.poses[k],s=Object.assign({},D,base,src);
    if(!('fel' in src)&&!('fel' in base))s.fel=s.el;
    if(!('faz' in src)&&!('faz' in base))s.faz=s.az;
    for(const q of PAIR){const q2=q+'2';s[q2]=q2 in src?src[q2]:q2 in base?base[q2]:s[q]}
    P[k]=s;
  }
  for(const x of o.seq)if(!P[x[0]])throw new Error('pose '+x[0]+' missing in '+o.name);
  let t=0;o.keys=o.seq.map((x,i)=>{if(i)t+=x[1];return[t,P[x[0]],x[2]]});
  o.phases=o.seq.map(x=>x[3]);
  o.kneeA=o.kneeA||[1,0];o.kneeB=o.kneeB||o.kneeA;o.elbow=o.elbow||[-1,0];o.elbow2=o.elbow2||o.elbow;
  o.arms=o.arms||'ang';o.arms2=o.arms2||o.arms;o.work=o.work||[];
  delete o.poses;delete o.seq;delete o.base;return o;
}
const STAND={hx:-.02,hy:.98,t:90};

/* ---------------- squats ---------------- */
const squatSteps=['Feet shoulder-width apart, toes turned out a little.','Push your hips back and bend your knees, chest up.','Sink until your thighs are parallel to the floor.','Drive through your heels to stand up tall.'];
const squatSeq=[['up',0,1,'Lower down'],['down',2,2,'Hold at the bottom'],['down',.5,3,'Drive up'],['up',1.1,0,'Stand tall'],['up',.7,0,'Stand tall']];
const M={};
M.squat=mv({palm:'down',name:'Squat',muscles:'Quads, glutes, core',tempo:'2s down · 1s up',work:['L'],depth:true,
  steps:squatSteps,tip:'Keep your knees in line with your toes, and your heels on the floor the whole time.',
  base:{ax:.02,bx:-.04},poses:{up:{...STAND,u:-95,f:-88},down:{hx:-.25,hy:.55,t:55,u:0,f:4}},seq:squatSeq});
M.goblet=mv({name:'Goblet squat',muscles:'Quads, glutes, core',tempo:'2s down · 1s up',work:['L','K'],props:['gob'],depth:true,
  steps:['Hold one dumbbell upright against your chest, feet shoulder-width apart.','Push your hips back and bend your knees, elbows inside your knees.','Sink until your thighs are parallel to the floor.','Drive through your heels to stand up tall.'],
  tip:'Keep the weight close to your chest and your chest up.',arms:'tgt',elbow:[0,-1],
  poses:{up:{...STAND,wx:.17,wy:1.3},down:{hx:-.25,hy:.55,t:58,wx:.27,wy:.82}},seq:squatSeq});
M.dbsquat=mv({name:'Dumbbell squat',muscles:'Quads, glutes',tempo:'2s down · 1s up',work:['L'],props:['db'],depth:true,
  steps:['Hold a dumbbell in each hand at your sides.','Push your hips back and bend your knees, chest up.','Sink until your thighs are parallel to the floor.','Drive through your heels to stand up tall.'],
  tip:'Let your arms hang straight and keep your heels down.',
  poses:{up:{...STAND,u:-90,f:-90},down:{hx:-.24,hy:.56,t:62,u:-90,f:-90}},seq:squatSeq});
M.backsquat=mv({palm:'chest',name:'Barbell back squat',muscles:'Quads, glutes, lower back',tempo:'2s down · 1s up',work:['L','K'],props:['bar'],depth:true,
  steps:['Bar across your upper back, hands just outside your shoulders.','Brace your core, push your hips back and bend your knees.','Sink until your thighs are parallel to the floor.','Drive up through your heels, chest up.'],
  tip:'Keep the bar over the middle of your feet the whole way.',arms:'tgt',elbow:[-1,-1],
  poses:{up:{...STAND,wx:-.1,wy:1.56},down:{hx:-.26,hy:.56,t:52,wx:.07,wy:1.0}},seq:squatSeq});
M.frontsquat=mv({palm:'up',name:'Front squat',muscles:'Quads, glutes, core',tempo:'2s down · 1s up',work:['L','K'],props:['bar'],depth:true,
  steps:['Bar resting on the front of your shoulders, elbows high.','Brace and sit straight down between your heels.','Sink until your thighs are parallel to the floor.','Drive up, keeping your elbows high.'],
  tip:'Keep your torso tall so the bar doesn’t roll forward.',arms:'tgt',elbow:[1,.4],
  poses:{up:{...STAND,wx:.1,wy:1.53},down:{hx:-.2,hy:.56,t:70,wx:.3,wy:1.06}},seq:squatSeq});
M.sumo=mv({name:'Sumo squat',muscles:'Inner thighs, glutes, quads',tempo:'2s down · 1s up',work:['L'],props:['gob'],
  steps:['Feet wide, toes pointing out, a weight held at your chest.','Sit straight down, pushing your knees out.','Go as low as you can with a tall chest.','Squeeze your glutes to stand up.'],
  tip:'Your knees should track out over your toes.',arms:'tgt',elbow:[0,-1],
  poses:{up:{hx:-.02,hy:.94,t:90,lw:.2,wx:.17,wy:1.25},down:{hx:-.1,hy:.6,t:80,lw:.24,wx:.2,wy:.95}},seq:squatSeq});
M.jumpsquat=mv({name:'Jump squat',muscles:'Quads, glutes, calves',tempo:'Fast and controlled',work:['L'],
  steps:['Feet shoulder-width apart, arms by your sides.','Squat down with your arms swinging back.','Explode up and jump as high as you can.','Land softly and sink straight into the next squat.'],
  tip:'Land on the balls of your feet with soft knees.',
  poses:{up:{...STAND,u:-95,f:-88},down:{hx:-.24,hy:.58,t:55,u:-130,f:-120},air:{...STAND,jump:.2,fA:-60,fB:-60,u:60,f:70}},
  seq:[['up',0,1,'Squat down'],['down',.9,2,'Jump'],['air',.3,3,'Land softly'],['up',.35,0,'Reset'],['up',.6,0,'Reset']]});
M.wallsit=mv({palm:'down',name:'Wall sit',muscles:'Quads, glutes',tempo:'Hold',work:['L'],boxes:[{c:[-.5,.85,0],s:[.08,1.7,1.3]}],
  steps:['Back flat against a wall, feet out in front of you.','Slide down until your knees are bent at 90 degrees.','Hold, breathing steadily.','Push through your heels to slide back up when done.'],
  tip:'Keep your knees over your ankles, not past your toes.',kneeA:[1,1],
  poses:{a:{hx:-.32,hy:.53,t:90,ax:.16,bx:.12,u:-40,f:-10,hd:0},b:{hx:-.32,hy:.525,t:90,ax:.16,bx:.12,u:-40,f:-10,hd:-3}},
  seq:[['a',0,1,'Hold'],['b',1.5,2,'Hold'],['a',1.5,2,'Hold']]});

/* ---------------- lunges and single leg ---------------- */
const lungeSteps=['Step one foot forward, feet hip-width apart.','Lower straight down, bending both knees.','Back knee hovers just above the floor.','Push through your front heel to rise.'];
const lungeSeq=[['up',0,1,'Lower down'],['down',1.7,2,'Hold at the bottom'],['down',.3,3,'Push up'],['up',1,0,'Reset'],['up',.5,0,'Reset']];
M.lunge=mv({name:'Lunge',muscles:'Quads, glutes, hamstrings',tempo:'2s down · 1s up',work:['L'],arms:'hips',kneeB:[0,-1],
  steps:lungeSteps,tip:'Keep your torso upright and your front knee over your ankle, not past your toes.',
  base:{ax:.32,ay:.08,bx:-.5,by:.13,fA:-18,fB:-50},poses:{up:{hx:-.06,hy:.9,t:88},down:{hx:-.11,hy:.5,t:88}},seq:lungeSeq});
M.dblunge=mv({name:'Dumbbell lunge',muscles:'Quads, glutes, hamstrings',tempo:'2s down · 1s up',work:['L'],props:['db'],kneeB:[0,-1],
  steps:['Hold a dumbbell in each hand, step one foot forward.','Lower straight down, bending both knees.','Back knee hovers just above the floor.','Push through your front heel to rise.'],
  tip:'Let the weights hang straight down and keep your chest up.',
  base:{ax:.32,ay:.08,bx:-.5,by:.13,fA:-18,fB:-50,u:-90,f:-90},poses:{up:{hx:-.06,hy:.9,t:88},down:{hx:-.11,hy:.5,t:88}},seq:lungeSeq});
M.revlunge=mv({name:'Reverse lunge',muscles:'Quads, glutes',tempo:'2s down · 1s up',work:['L'],arms:'hips',kneeB:[0,-1],
  steps:['Stand tall, feet hip-width apart.','Step one foot back and lower both knees.','Back knee hovers just above the floor.','Push through your front heel to step back up.'],
  tip:'Most of your weight stays on the front leg.',
  poses:{st:{...STAND,ax:.04,bx:-.02},down:{hx:-.1,hy:.5,t:88,ax:.3,bx:-.52,by:.13,fB:-50},mid:{hx:-.04,hy:.88,t:88,ax:.04,bx:-.3,by:.2,fB:-40}},
  seq:[['st',0,1,'Step back'],['mid',.6,1,'Lower down'],['down',.9,2,'Hold'],['down',.3,3,'Step forward'],['mid',.8,3,'Stand tall'],['st',.5,0,'Stand tall'],['st',.5,0,'Stand tall']]});
M.bulgarian=mv({name:'Bulgarian split squat',muscles:'Quads, glutes',tempo:'2s down · 1s up',work:['L'],arms:'hips',kneeB:[0,-1],
  boxes:[{c:[-.72,.21,-.1],s:[.4,.42,.5]}],
  steps:['Back foot on a bench, front foot a big step ahead.','Lower straight down on the front leg.','Go until your front thigh is parallel to the floor.','Drive through your front heel to stand up.'],
  tip:'Keep your front knee in line with your toes.',
  base:{ax:.34,ay:.08,bx:-.62,by:.48,fA:-18,fB:190},poses:{up:{hx:-.06,hy:.88,t:85},down:{hx:-.14,hy:.52,t:80}},seq:lungeSeq});
M.stepup=mv({name:'Step-up',muscles:'Quads, glutes',tempo:'1s up · 2s down',work:['L'],boxes:[{c:[.34,.17,0],s:[.5,.34,.7]}],
  steps:['Stand facing a box or step, one foot on top.','Press through the top foot to step up.','Stand tall on the box.','Step back down slowly.'],
  tip:'Push through the heel of the foot on the box, don’t bounce off the back foot.',arms:'hips',
  poses:{a:{hx:-.12,hy:.97,t:88,ax:.3,ay:.42,bx:-.1,by:.08},b:{hx:.24,hy:1.3,t:90,ax:.3,ay:.42,bx:.24,by:.42},m:{hx:.12,hy:1.18,t:86,ax:.3,ay:.42,bx:-.05,by:.3,fB:-50}},
  seq:[['a',0,1,'Step up'],['m',.6,1,'Step up'],['b',.5,2,'Stand tall'],['b',.4,3,'Step down'],['m',.7,3,'Step down'],['a',.6,0,'Reset'],['a',.4,0,'Reset']]});
M.boxjump=mv({name:'Box jump',muscles:'Quads, glutes, calves',tempo:'Explosive',work:['L'],boxes:[{c:[.55,.25,0],s:[.5,.5,.7]}],
  steps:['Stand a short step from a sturdy box.','Swing your arms back and dip into a quarter squat.','Jump and land softly on the box with both feet.','Stand tall, then step back down.'],
  tip:'Land with soft knees in a squat, not with straight legs.',
  poses:{st:{...STAND,ax:.02,bx:-.04},dip:{hx:-.2,hy:.7,t:60,u:-130,f:-120},air:{hx:.2,hy:1.25,t:80,ax:.4,ay:.75,bx:.34,by:.75,fA:-40,fB:-40,u:60,f:70},
    land:{hx:.32,hy:1.05,t:65,ax:.55,ay:.58,bx:.49,by:.58,u:0,f:0},top:{hx:.5,hy:1.48,t:90,ax:.55,ay:.58,bx:.49,by:.58}},
  seq:[['st',0,1,'Dip'],['dip',.7,2,'Jump'],['air',.3,2,'Land'],['land',.3,3,'Stand up'],['top',.6,3,'Step down'],['st',.9,0,'Reset'],['st',.5,0,'Reset']]});
M.calf=mv({name:'Calf raise',muscles:'Calves',tempo:'1s up · 1s hold · 2s down',work:['L'],
  steps:['Stand tall, feet hip-width apart.','Rise up onto the balls of your feet.','Pause at the top.','Lower your heels slowly.'],
  tip:'Go all the way up and all the way down for the full stretch.',
  poses:{d:{...STAND,ax:.02,bx:-.04},u:{hx:-.02,hy:1.05,t:90,ax:.0,ay:.15,bx:-.06,by:.15,fA:-55,fB:-55}},
  seq:[['d',0,1,'Rise up'],['u',1,2,'Hold'],['u',1,3,'Lower slowly'],['d',1.8,0,'Reset'],['d',.4,0,'Reset']]});
M.legpress=mv({name:'Leg press',muscles:'Quads, glutes',tempo:'2s down · 1s up',work:['L'],props:['plate'],kneeA:[0,1],
  boxes:[{c:[-.3,.42,0],s:[.5,.12,.6]},{c:[-.58,.71,0],s:[.1,.8,.6],r:35}],
  steps:['Sit back against the pad, feet flat on the platform.','Lower the platform by bending your knees.','Stop when your knees reach about 90 degrees.','Press the platform away without locking your knees.'],
  tip:'Keep your lower back pressed into the pad.',
  base:{t:125,fA:40,fB:40,u:-70,f:-60},poses:{out:{hx:-.32,hy:.55,ax:.38,ay:1.02,bx:.36,by:1.0},in:{hx:-.32,hy:.55,ax:.12,ay:.88,bx:.1,by:.86}},
  seq:[['out',0,1,'Lower'],['in',1.8,2,'Hold'],['in',.3,3,'Press'],['out',1,0,'Reset'],['out',.5,0,'Reset']]});
M.legext=mv({name:'Leg extension',muscles:'Quads',tempo:'1s up · 2s down',work:['L'],props:['pad'],kneeA:[1,1],
  boxes:[{c:[-.16,.25,0],s:[.6,.5,.55]},{c:[-.44,.82,0],s:[.1,.62,.55]}],
  steps:['Sit with your knees at the edge of the seat, pad on your shins.','Straighten your legs to lift the pad.','Squeeze your thighs at the top.','Lower slowly.'],
  tip:'Move only at the knees; keep your back against the pad.',
  base:{hx:-.2,hy:.6,t:95,u:-80,f:-40},poses:{d:{ax:.3,ay:.16,bx:.28,by:.16,fA:-60,fB:-60},u:{ax:.7,ay:.64,bx:.68,by:.62,fA:20,fB:20}},
  seq:[['d',0,1,'Lift'],['u',1,2,'Squeeze'],['u',.6,3,'Lower slowly'],['d',1.8,0,'Reset'],['d',.4,0,'Reset']]});
M.legcurl=mv({name:'Leg curl',muscles:'Hamstrings',tempo:'1s up · 2s down',work:['L'],props:['pad'],kneeA:[-1,-1],arms:'tgt',elbow:[0,-1],
  boxes:[{c:[-.2,.27,0],s:[1.5,.55,.45]}],
  steps:['Lie face down, pad just above your heels.','Curl your heels toward your glutes.','Squeeze your hamstrings at the top.','Lower slowly.'],
  tip:'Keep your hips pressed down into the bench.',
  base:{hx:-.1,hy:.66,t:0,hd:12,wx:.52,wy:.45},poses:{d:{ax:-1.0,ay:.68,bx:-1.0,by:.68,fA:190,fB:190},u:{ax:-.42,ay:1.08,bx:-.44,by:1.06,fA:120,fB:120}},
  seq:[['d',0,1,'Curl'],['u',1,2,'Squeeze'],['u',.5,3,'Lower slowly'],['d',1.8,0,'Reset'],['d',.4,0,'Reset']]});

/* ---------------- hinges and bridges ---------------- */
const bridgeSteps=['Lie on your back, knees bent, feet flat on the floor.','Squeeze your glutes and lift your hips.','Hold a straight line from knees to shoulders.','Lower slowly with control.'];
const bridgeSeq=[['d',0,1,'Lift'],['u',1.3,2,'Squeeze at the top'],['u',1.2,3,'Lower slowly'],['d',1.3,0,'Rest'],['d',.6,0,'Rest']];
M.bridge=mv({palm:'flat',name:'Glute bridge',muscles:'Glutes, hamstrings, lower back',tempo:'1s up · 1s squeeze · 1s down',work:['L','K'],kneeA:[0,1],sh:true,
  steps:bridgeSteps,tip:'Push through your heels and don’t arch your lower back at the top.',
  base:{ax:.3,ay:.08,bx:.26,by:.08,sx:-.62,sy:.1,el:2,az:8},arms:'rel',
  poses:{d:{hx:-.08,hy:.12,hd:-2},u:{hx:-.12,hy:.42,hd:-32}},seq:bridgeSeq});
M.slbridge=mv({palm:'flat',name:'Single-leg glute bridge',muscles:'Glutes, hamstrings',tempo:'1s up · 1s squeeze · 1s down',work:['L','K'],kneeA:[0,1],sh:true,arms:'rel',
  steps:['Lie on your back, one foot flat, the other leg straight up off the floor.','Push through the planted heel to lift your hips.','Hold, hips level.','Lower slowly.'],
  tip:'Keep your hips level; don’t let one side drop.',
  base:{ax:.3,ay:.08,sx:-.62,sy:.1,el:2,az:8},poses:{d:{hx:-.08,hy:.12,hd:-2,bx:.6,by:.5,fB:30},u:{hx:-.12,hy:.42,hd:-32,bx:.56,by:.8,fB:30}},seq:bridgeSeq});
M.hipthrust=mv({palm:'down',name:'Hip thrust',muscles:'Glutes, hamstrings',tempo:'1s up · 1s squeeze · 2s down',work:['L'],kneeA:[0,1],sh:true,props:['bar'],arms:'tgt',elbow:[0,1],
  boxes:[{c:[-.82,.21,0],s:[.4,.42,1.1]}],
  steps:['Upper back on a bench, bar across your hips, feet flat.','Drive your hips up by squeezing your glutes.','Pause with your body flat from shoulders to knees.','Lower your hips slowly.'],
  tip:'Tuck your chin and look forward, not up at the ceiling.',
  base:{ax:.3,ay:.08,bx:.26,by:.08,sx:-.62,sy:.47},poses:{d:{hx:-.24,hy:.2,hd:30,wx:-.2,wy:.36},u:{hx:-.12,hy:.5,hd:8,wx:-.1,wy:.64}},seq:bridgeSeq});
const hingeSeq=[['up',0,1,'Hinge down'],['down',1.8,2,'Feel the stretch'],['down',.4,3,'Drive up'],['up',1.1,0,'Stand tall'],['up',.5,0,'Stand tall']];
M.rdl=mv({palm:'rear',name:'Romanian deadlift',muscles:'Hamstrings, glutes, lower back',tempo:'2s down · 1s up',work:['L','K'],props:['bar'],
  steps:['Stand tall holding the weight in front of your thighs.','Push your hips back, sliding the weight down your legs.','Stop when you feel a stretch in your hamstrings.','Drive your hips forward to stand up.'],
  tip:'Keep your back flat and the weight close to your legs.',
  poses:{up:{...STAND,u:-90,f:-90},down:{hx:-.22,hy:.92,t:30,u:-90,f:-90}},seq:hingeSeq});
M.deadlift=mv({palm:'rear',name:'Deadlift',muscles:'Glutes, hamstrings, back',tempo:'1s up · 2s down',work:['L','K'],props:['bar'],
  steps:['Feet hip-width apart, bar over the middle of your feet.','Hinge and bend your knees to grip the bar, back flat.','Push the floor away and stand up tall.','Lower the bar along your legs to the floor.'],
  tip:'Brace your core and keep the bar touching your legs.',
  poses:{down:{hx:-.3,hy:.55,t:28,u:-90,f:-90},up:{...STAND,u:-90,f:-90}},
  seq:[['down',0,2,'Lift'],['up',1.2,3,'Stand tall'],['up',.5,3,'Lower'],['down',1.8,1,'Reset'],['down',.6,2,'Reset']]});
M.goodmorning=mv({palm:'chest',name:'Good morning',muscles:'Hamstrings, lower back',tempo:'2s down · 1s up',work:['L','K'],props:['bar'],arms:'tgt',elbow:[-1,-1],
  steps:['Bar across your upper back, feet hip-width apart.','Push your hips back and lean forward with a flat back.','Stop when your chest is nearly level with the floor.','Squeeze your glutes to stand up.'],
  tip:'Keep a soft bend in your knees and your back flat.',
  poses:{up:{...STAND,wx:-.1,wy:1.56},down:{hx:-.2,hy:.92,t:20,wx:.3,wy:1.21}},seq:hingeSeq});
M.kbswing=mv({palm:'rear',name:'Kettlebell swing',muscles:'Glutes, hamstrings, core',tempo:'Fast, powerful',work:['L','K'],props:['kb'],
  steps:['Feet wider than hips, kettlebell held in both hands.','Hinge and swing the bell back between your legs.','Snap your hips forward to swing it to chest height.','Let it fall back and hinge into the next rep.'],
  tip:'The power comes from your hips, not your arms.',
  poses:{back:{hx:-.24,hy:.86,t:32,u:-115,f:-118,lw:.06},up:{...STAND,u:-2,f:0,lw:.06}},
  seq:[['back',0,2,'Snap the hips'],['up',.55,3,'Float'],['up',.15,3,'Swing back'],['back',.55,1,'Hinge'],['back',.1,2,'Hinge']]});

/* ---------------- push ---------------- */
const pushSeq=[['top',0,1,'Lower down'],['bot',1.8,2,'Hold at the bottom'],['bot',.3,3,'Press up'],['top',.9,0,'Lock out'],['top',.5,0,'Lock out']];
const pushSteps=['Hands under your shoulders, body in one straight line.','Lower your chest, elbows at about 45° to your body.','Stop just above the floor.','Press back up, keeping your core tight.'];
M.pushup=mv({name:'Push-up',muscles:'Chest, triceps, shoulders, core',tempo:'2s down · 1s up',work:['C','A','K'],arms:'tgt',elbow:[-1,.7],kneeA:[0,1],
  steps:pushSteps,tip:'Squeeze your glutes so your hips don’t sag or pike up.',
  base:{ax:-.95,ay:.12,bx:-.97,by:.12,fA:-60,fB:-60,wx:.47,wy:.02},poses:{top:{hx:-.072,hy:.394,t:17.3},bot:{hx:-.031,hy:.17,t:3.1}},seq:pushSeq});
M.kneepush=mv({name:'Knee push-up',muscles:'Chest, triceps, shoulders',tempo:'2s down · 1s up',work:['C','A'],arms:'tgt',elbow:[-1,.7],kneeA:[0,-1],
  steps:['Knees on the floor, hands under your shoulders.','Lower your chest with your body straight from knees to head.','Stop just above the floor.','Press back up.'],
  tip:'Keep your hips in line; don’t bend at the waist.',
  base:{ax:-.78,ay:.4,bx:-.8,by:.38,fA:150,fB:150,wx:.47,wy:.02},poses:{top:{hx:-.03,hy:.31,t:27},bot:{hx:-.05,hy:.13,t:7.6}},seq:pushSeq});
M.inclinepush=mv({palm:'flat',name:'Incline push-up',muscles:'Chest, triceps, shoulders',tempo:'2s down · 1s up',work:['C','A'],arms:'tgt',elbow:[-1,.7],
  boxes:[{c:[.6,.21,0],s:[.4,.42,1.0]}],
  steps:['Hands on a bench or wall, body straight.','Lower your chest to the edge.','Pause just above it.','Press back up.'],
  tip:'The higher your hands, the easier it is.',
  base:{ax:-.62,ay:.08,bx:-.64,by:.08,fA:-50,fB:-50,wx:.56,wy:.45},poses:{top:{hx:.115,hy:.678,t:39},bot:{hx:.11,hy:.39,t:24.7}},seq:pushSeq});
M.pikepush=mv({palm:'flat',name:'Pike push-up',yaw:.3,muscles:'Shoulders, triceps',tempo:'2s down · 1s up',work:['A'],arms:'tgt',elbow:[-1,.3],
  steps:['Hands and feet on the floor, hips high in an upside-down V.','Bend your elbows to lower the top of your head toward the floor.','Stop just above the floor.','Press back up.'],
  tip:'Keep your hips high so your shoulders do the work.',
  base:{ax:-.55,ay:.08,bx:-.57,by:.08,fA:-30,fB:-30,wx:.42,wy:.02},poses:{top:{hx:-.12,hy:.95,t:-50,hd:0},bot:{hx:-.08,hy:.74,t:-48,hd:0}},seq:pushSeq});
const benchBox=[{c:[-.2,.21,0],s:[1.3,.42,.36]}];
const pressSeq=[['top',0,1,'Lower'],['bot',1.8,2,'Touch'],['bot',.3,3,'Press'],['top',.9,0,'Lock out'],['top',.5,0,'Lock out']];
M.bench=mv({palm:'feet',name:'Bench press',muscles:'Chest, triceps, shoulders',tempo:'2s down · 1s up',work:['C','A'],props:['bar'],arms:'tgt',elbow:[.3,-1],kneeA:[0,1],boxes:benchBox,
  steps:['Lie on the bench, eyes under the bar, feet flat.','Lower the bar to the middle of your chest.','Touch lightly, elbows at about 45°.','Press the bar back up over your shoulders.'],
  tip:'Keep your shoulder blades squeezed together and your feet planted.',
  base:{hx:.14,hy:.52,t:180,ax:.58,ay:.08,bx:.56,by:.08,fA:-18,fB:-18},poses:{top:{wx:-.38,wy:1.08},bot:{wx:-.33,wy:.68}},seq:pressSeq});
M.dbbench=mv({palm:'feet',name:'Dumbbell bench press',muscles:'Chest, triceps, shoulders',tempo:'2s down · 1s up',work:['C','A'],props:['db'],arms:'rel',kneeA:[0,1],boxes:benchBox,
  steps:['Lie on the bench, a dumbbell in each hand over your chest.','Lower the weights to the sides of your chest.','Elbows about 45° from your body.','Press them back up until your arms are straight.'],
  tip:'Lower under control; don’t let the weights drift toward your face.',
  base:{hx:.14,hy:.52,t:180,ax:.58,ay:.08,bx:.56,by:.08},poses:{top:{el:90,az:8,fel:90,faz:8},bot:{el:85,az:80,fel:90,faz:0}},seq:pressSeq});
M.fly=mv({palm:'in',name:'Dumbbell chest fly',muscles:'Chest, front shoulders',tempo:'2s down · 1s up',work:['C'],props:['db'],arms:'rel',kneeA:[0,1],boxes:benchBox,
  steps:['Lie on the bench, dumbbells above your chest, palms facing.','Open your arms wide in an arc, elbows slightly bent.','Stop when you feel a stretch across your chest.','Squeeze your chest to bring them back together.'],
  tip:'Keep the same slight bend in your elbows the whole time.',
  base:{hx:.14,hy:.52,t:180,ax:.58,ay:.08,bx:.56,by:.08},poses:{top:{el:90,az:8,fel:90,faz:4},bot:{el:90,az:78,fel:90,faz:62}},seq:pressSeq});
M.ohp=mv({palm:'chest',name:'Overhead press',muscles:'Shoulders, triceps',tempo:'1s up · 2s down',work:['A','K'],props:['bar'],
  steps:['Bar at your collarbones, hands just outside your shoulders.','Brace your core and squeeze your glutes.','Press the bar straight up overhead.','Lower it back to your collarbones.'],
  tip:'Move your head back slightly to let the bar pass, then push it through.',
  poses:{d:{...STAND,u:-62,f:85},u:{...STAND,u:86,f:89}},
  seq:[['d',0,1,'Brace'],['d',.4,2,'Press'],['u',1,3,'Lower'],['d',1.8,0,'Reset'],['d',.3,0,'Reset']]});
M.dbpress=mv({palm:'chest',name:'Dumbbell shoulder press',muscles:'Shoulders, triceps',tempo:'1s up · 2s down',work:['A'],props:['db'],arms:'rel',
  steps:['Dumbbells at shoulder height, palms forward.','Brace your core.','Press the weights overhead until your arms are straight.','Lower them back to shoulder height.'],
  tip:'Don’t arch your lower back; keep your ribs down.',
  poses:{d:{...STAND,el:4,az:88,fel:178,faz:0},u:{...STAND,el:4,az:168,fel:178,faz:0}},
  seq:[['d',0,1,'Brace'],['d',.4,2,'Press'],['u',1,3,'Lower'],['d',1.8,0,'Reset'],['d',.3,0,'Reset']]});
M.lateral=mv({palm:'down',name:'Lateral raise',muscles:'Side shoulders',tempo:'1s up · 2s down',work:['A'],props:['db'],arms:'rel',
  steps:['Stand tall, a dumbbell in each hand at your sides.','Raise your arms out to the sides, elbows slightly bent.','Stop at shoulder height.','Lower slowly.'],
  tip:'Lead with your elbows and don’t shrug your shoulders.',
  poses:{d:{...STAND,el:2,az:8,fel:8,faz:8},u:{...STAND,el:4,az:86,fel:14,faz:86}},
  seq:[['d',0,1,'Raise'],['u',1,2,'Hold'],['u',.3,3,'Lower slowly'],['d',1.8,0,'Reset'],['d',.4,0,'Reset']]});
M.frontraise=mv({palm:'down',name:'Front raise',muscles:'Front shoulders',tempo:'1s up · 2s down',work:['A'],props:['db'],arms:'rel',
  steps:['Stand tall, dumbbells in front of your thighs.','Raise your arms straight in front of you.','Stop at shoulder height.','Lower slowly.'],
  tip:'Keep your torso still; don’t swing the weights.',
  poses:{d:{...STAND,el:4,az:6},u:{...STAND,el:90,az:6}},
  seq:[['d',0,1,'Raise'],['u',1,2,'Hold'],['u',.3,3,'Lower slowly'],['d',1.8,0,'Reset'],['d',.4,0,'Reset']]});
M.dips=mv({palm:'flat',name:'Tricep dip',muscles:'Triceps, chest, shoulders',tempo:'2s down · 1s up',work:['A'],arms:'tgt',elbow:[-1,0],kneeA:[0,1],
  boxes:[{c:[-.38,.21,0],s:[.4,.42,.9]}],
  steps:['Hands on the edge of a bench behind you, legs out in front.','Bend your elbows to lower your hips toward the floor.','Stop when your upper arms are level with the floor.','Press back up until your arms are straight.'],
  tip:'Keep your back close to the bench and your elbows pointing back.',
  base:{ax:.6,ay:.08,bx:.58,by:.08,wx:-.27,wy:.45},poses:{top:{hx:-.15,hy:.48,t:95},bot:{hx:-.12,hy:.2,t:95}},seq:pushSeq});
M.ohext=mv({name:'Overhead tricep extension',muscles:'Triceps',tempo:'2s down · 1s up',work:['A'],props:['gob'],arms:'rel',
  steps:['Hold one dumbbell overhead with both hands.','Bend your elbows to lower it behind your head.','Feel the stretch in the back of your arms.','Straighten your arms to lift it back up.'],
  tip:'Keep your elbows pointing forward, close to your head.',
  poses:{u:{...STAND,el:170,az:10,fel:172,faz:4},d:{...STAND,el:168,az:12,fel:330,faz:4}},seq:[['u',0,1,'Lower'],['d',1.6,2,'Stretch'],['d',.3,3,'Extend'],['u',.9,0,'Reset'],['u',.4,0,'Reset']]});
M.skull=mv({palm:'feet',name:'Skull crusher',muscles:'Triceps',tempo:'2s down · 1s up',work:['A'],props:['bar'],arms:'rel',kneeA:[0,1],boxes:benchBox,
  steps:['Lie on a bench holding the bar above your chest.','Bend only your elbows to lower the bar toward your forehead.','Stop just above your head.','Straighten your arms to lift it back up.'],
  tip:'Keep your upper arms still; only your forearms move.',
  base:{hx:.14,hy:.52,t:180,ax:.58,ay:.08,bx:.56,by:.08},poses:{top:{el:100,az:6,fel:100,faz:4},bot:{el:110,az:6,fel:205,faz:4}},seq:pressSeq});
M.pushdown=mv({name:'Tricep pushdown',muscles:'Triceps',tempo:'1s down · 2s up',work:['A'],props:['rope'],anchor:[.5,2.05],arms:'tgt',elbow:[-1,-.2],
  boxes:[{c:[.58,1.05,0],s:[.12,2.1,.16]}],
  steps:['Face the cable, rope at chest height, elbows at your sides.','Push the rope down until your arms are straight.','Squeeze your triceps at the bottom.','Let your forearms come back up slowly.'],
  tip:'Pin your elbows to your sides; only your forearms move.',
  poses:{u:{...STAND,t:84,wx:.28,wy:1.28},d:{...STAND,t:84,wx:.2,wy:.92}},
  seq:[['u',0,1,'Push down'],['d',.8,2,'Squeeze'],['d',.3,3,'Up slowly'],['u',1.6,0,'Reset'],['u',.3,0,'Reset']]});

/* ---------------- pull ---------------- */
const rowSeq=[['d',0,1,'Row'],['u',.9,2,'Squeeze'],['u',.4,3,'Lower slowly'],['d',1.5,0,'Reset'],['d',.3,0,'Reset']];
M.row=mv({palm:'rear',name:'Bent-over row',muscles:'Upper back, lats, biceps',tempo:'1s up · 2s down',work:['K','A'],props:['bar'],arms:'tgt',elbow:[-1,1],
  steps:['Hinge forward with a flat back, weight hanging from straight arms.','Pull the weight toward your belly button.','Squeeze your shoulder blades together.','Lower slowly until your arms are straight.'],
  tip:'Keep your back flat and your neck in line with it.',
  base:{hx:-.2,hy:.9,t:30},poses:{d:{wx:.29,wy:.63},u:{wx:.04,wy:.95}},seq:rowSeq});
M.dbrow=mv({palm2:'flat',name:'Single-arm dumbbell row',muscles:'Lats, upper back, biceps',tempo:'1s up · 2s down',work:['K','A'],props:['db1'],arms:'tgt',elbow:[-1,1],elbow2:[0,-1],
  boxes:[{c:[.38,.3,-.2],s:[.5,.6,.35]}],
  steps:['One hand on a bench, the dumbbell hanging from the other.','Pull the dumbbell up toward your hip.','Squeeze your back at the top.','Lower it slowly until your arm is straight.'],
  tip:'Pull with your elbow, not your hand, and don’t twist your torso.',
  base:{hx:-.2,hy:.9,t:25,wx2:.36,wy2:.64},poses:{d:{wx:.3,wy:.6},u:{wx:.02,wy:.95}},seq:rowSeq});
const pullRod=[{c:[.06,2.25],l:1.3}];
M.pullup=mv({palm:'chest',name:'Pull-up',muscles:'Lats, upper back, biceps',tempo:'1s up · 2s down',work:['K','A'],rods:pullRod,arms:'tgt',elbow:[.3,-1],kneeA:[1,0],
  steps:['Hang from the bar, hands a little wider than your shoulders.','Pull your chest up toward the bar.','Get your chin over the bar.','Lower yourself all the way down slowly.'],
  tip:'Start each rep by pulling your shoulder blades down.',
  base:{t:90,wx:.06,wy:2.22,aw:.2,fA:-50,fB:-50},poses:{d:{hx:-.02,hy:1.1,ax:-.15,ay:.26,bx:-.2,by:.28},u:{hx:-.03,hy:1.5,ax:-.17,ay:.64,bx:-.22,by:.66}},seq:rowSeq});
M.chinup=({...M.pullup,palm:'rear',name:'Chin-up',muscles:'Biceps, lats',tip:'Palms face you; keep your elbows close in.',steps:['Hang from the bar, palms facing you, hands shoulder-width.','Pull your chest up toward the bar.','Get your chin over the bar.','Lower yourself all the way down slowly.'],
  keys:M.pullup.keys.map(k=>[k[0],{...k[1],aw:0},k[2]])});
M.latpull=mv({palm:'chest',name:'Lat pulldown',muscles:'Lats, upper back, biceps',tempo:'1s down · 2s up',work:['K','A'],props:['lat'],anchor:[.15,2.3],arms:'tgt',elbow:[0,-1],kneeA:[1,1],
  boxes:[{c:[-.08,.25,0],s:[.5,.5,.5]},{c:[.25,1.2,0],s:[.1,2.4,.1]}],
  steps:['Sit with your thighs under the pads, wide grip on the bar.','Pull the bar down to your upper chest.','Squeeze your shoulder blades down and back.','Let the bar rise slowly until your arms are straight.'],
  tip:'Lean back only slightly and keep your chest up.',
  base:{hx:-.1,hy:.6,t:100,ax:.36,ay:.08,bx:.34,by:.08,aw:.24},poses:{d:{wx:.1,wy:2.0},u:{wx:.08,wy:1.3}},seq:rowSeq});
M.cablerow=mv({name:'Seated cable row',muscles:'Upper back, lats, biceps',tempo:'1s in · 2s out',work:['K','A'],props:['cable'],anchor:[.85,.35],arms:'tgt',elbow:[-1,0],kneeA:[0,1],
  boxes:[{c:[.88,.3,0],s:[.1,.6,.5]}],
  steps:['Sit tall, feet on the platform, arms straight holding the handle.','Pull the handle to your belly.','Squeeze your shoulder blades together.','Let your arms straighten slowly.'],
  tip:'Keep your torso still; don’t rock back to move the weight.',
  base:{hx:-.36,hy:.2,ax:.46,ay:.22,bx:.44,by:.22,fA:60,fB:60},poses:{d:{t:84,wx:.22,wy:.7},u:{t:94,wx:-.16,wy:.66}},seq:rowSeq});
M.facepull=mv({name:'Face pull',muscles:'Rear shoulders, upper back',tempo:'1s in · 2s out',work:['A','K'],props:['rope'],anchor:[.85,1.6],arms:'tgt',elbow:[-.4,.7],
  boxes:[{c:[.92,1.05,0],s:[.1,2.1,.16]}],
  steps:['Rope at face height, arms straight in front of you.','Pull the rope toward your face, elbows high.','Pull the ends apart beside your ears.','Return slowly.'],
  tip:'Keep your elbows at shoulder height or higher.',
  poses:{d:{...STAND,wx:.5,wy:1.5,aw:0},u:{...STAND,wx:.14,wy:1.62,aw:.22}},seq:rowSeq});
M.pullapart=mv({palm:'down',name:'Band pull-apart',muscles:'Rear shoulders, upper back',tempo:'1s out · 2s in',work:['A','K'],props:['bandh'],arms:'rel',
  steps:['Hold a band in front of you at shoulder height, arms straight.','Pull the band apart by moving your hands out to the sides.','Squeeze your shoulder blades together.','Return slowly.'],
  tip:'Keep your arms straight and your shoulders down.',
  poses:{d:{...STAND,el:88,az:8},u:{...STAND,el:88,az:80}},seq:rowSeq});
M.revfly=mv({name:'Reverse fly',muscles:'Rear shoulders, upper back',tempo:'1s up · 2s down',work:['A','K'],props:['db'],arms:'rel',
  steps:['Hinge forward with a flat back, dumbbells hanging below your chest.','Raise your arms out to the sides, elbows slightly bent.','Squeeze your shoulder blades at the top.','Lower slowly.'],
  tip:'Use light weights and lead with your elbows.',
  base:{hx:-.2,hy:.9,t:30},poses:{d:{el:62,az:6},u:{el:62,az:80}},seq:rowSeq});
const curlSeq=[['d',0,1,'Curl'],['u',1,2,'Squeeze'],['u',.3,3,'Lower slowly'],['d',1.8,0,'Reset'],['d',.3,0,'Reset']];
const curlSteps=['Stand tall, weights at your sides, palms forward.','Curl the weights up, elbows pinned to your sides.','Squeeze your biceps at the top.','Lower slowly until your arms are straight.'];
M.curl=mv({palm:'curl',name:'Bicep curl',muscles:'Biceps, forearms',tempo:'1s up · 2s down',work:['A'],props:['db'],arms:'rel',steps:curlSteps,
  tip:'Don’t swing; keep your elbows still.',poses:{d:{...STAND,el:2,az:7,fel:6},u:{...STAND,el:8,az:7,fel:150}},seq:curlSeq});
M.bbcurl={...M.curl,name:'Barbell curl',props:['bar']};
M.bandcurl={...M.curl,name:'Band curl',props:['bandf']};

/* ---------------- core ---------------- */
M.plank=mv({palm:'flat',name:'Plank',muscles:'Core, shoulders',tempo:'Hold',work:['K'],arms:'tgt',elbow:[0,-1],
  steps:['Forearms on the floor, elbows under your shoulders.','Step your feet back so your body is in one straight line.','Brace your core and squeeze your glutes.','Hold, breathing steadily.'],
  tip:'Don’t let your hips sag or rise; look at the floor.',
  base:{t:11,ax:-1.15,ay:.08,bx:-1.17,by:.08,fA:-65,fB:-65,wx:.6,wy:.05},poses:{a:{hx:-.25,hy:.25},b:{hx:-.25,hy:.255}},
  seq:[['a',0,2,'Hold'],['b',1.5,3,'Breathe'],['a',1.5,2,'Hold']]});
const supine={hx:-.05,hy:.12,t:180};
M.crunch=mv({palm:'down',name:'Crunch',muscles:'Abs',tempo:'1s up · 2s down',work:['K'],arms:'rel',kneeA:[0,1],
  steps:['Lie on your back, knees bent, feet flat.','Reach toward your knees as you curl your shoulders off the floor.','Squeeze your abs at the top.','Lower slowly.'],
  tip:'Curl up, don’t pull on your neck.',
  base:{ax:.45,ay:.08,bx:.43,by:.08,el:30,az:6},poses:{d:{...supine,hd:0},u:{...supine,t:152,hd:-10}},
  seq:[['d',0,1,'Curl up'],['u',1,2,'Squeeze'],['u',.4,3,'Lower slowly'],['d',1.6,0,'Reset'],['d',.3,0,'Reset']]});
M.situp=mv({palm:'down',name:'Sit-up',muscles:'Abs, hip flexors',tempo:'1s up · 2s down',work:['K'],arms:'rel',kneeA:[0,1],
  steps:['Lie on your back, knees bent, feet anchored.','Curl your whole torso up toward your knees.','Sit up tall.','Roll back down slowly.'],
  tip:'Exhale on the way up and control the way down.',
  base:{ax:.45,ay:.08,bx:.43,by:.08,el:35,az:6},poses:{d:{...supine},u:{...supine,t:100,hd:-6}},
  seq:[['d',0,1,'Sit up'],['u',1.2,2,'Sit tall'],['u',.3,3,'Roll down'],['d',1.8,0,'Reset'],['d',.3,0,'Reset']]});
M.twist=mv({name:'Russian twist',muscles:'Obliques, abs',tempo:'Steady',work:['K'],arms:'rel',kneeA:[0,1],
  steps:['Sit leaning back, knees bent, feet lifted.','Hold your hands together in front of your chest.','Rotate to bring your hands beside one hip.','Twist to the other side.'],
  tip:'Rotate from your ribs, not just your arms.',
  base:{hx:-.1,hy:.12,t:132,ax:.42,ay:.32,bx:.4,by:.3,fA:-10,fB:-10,el:80,az:0,fel:80,faz:0},poses:{c:{},l:{hz:-.32},r:{hz:.32}},
  seq:[['c',0,1,'Twist'],['l',.6,2,'Twist'],['c',.5,3,'Twist'],['r',.5,3,'Twist'],['c',.5,1,'Twist']]});
M.bicycle=mv({name:'Bicycle crunch',muscles:'Obliques, abs',tempo:'Steady',work:['K'],arms:'rel',kneeA:[0,1],
  steps:['Lie on your back, hands lightly behind your head.','Bring one knee in as you twist toward it.','Straighten that leg as the other knee comes in.','Keep alternating sides.'],
  tip:'Move slowly and twist through your shoulders.',
  base:{hx:-.05,hy:.12,t:160,hd:-6,el:150,az:70,fel:230,faz:60},poses:{a:{ax:.12,ay:.5,bx:.78,by:.32,hz:.12},b:{ax:.78,ay:.32,bx:.12,by:.5,hz:-.12}},
  seq:[['a',0,1,'Switch'],['a',.3,2,'Switch'],['b',.6,1,'Switch'],['b',.3,2,'Switch'],['a',.6,1,'Switch']]});
M.legraise=mv({palm:'flat',name:'Leg raise',muscles:'Lower abs, hip flexors',tempo:'1s up · 2s down',work:['K'],arms:'rel',kneeA:[0,1],
  steps:['Lie on your back, legs straight, arms by your sides.','Lift your legs together until they point at the ceiling.','Pause at the top.','Lower slowly, stopping just above the floor.'],
  tip:'Press your lower back into the floor the whole time.',
  base:{...supine,el:2,az:8},poses:{d:{ax:.84,ay:.18,bx:.82,by:.18,fA:0,fB:0},u:{ax:.04,ay:1.0,bx:.02,by:1.0,fA:90,fB:90}},
  seq:[['d',0,1,'Lift'],['u',1.2,2,'Pause'],['u',.3,3,'Lower slowly'],['d',1.8,0,'Reset'],['d',.3,0,'Reset']]});
M.flutter=mv({palm:'flat',name:'Flutter kicks',muscles:'Lower abs, hip flexors',tempo:'Quick',work:['K'],arms:'rel',
  steps:['Lie on your back, legs straight and lifted a little.','Kick one leg up as the other goes down.','Keep the kicks small and quick.','Keep your lower back on the floor.'],
  tip:'Smaller kicks with a flat back beat big sloppy ones.',
  base:{...supine,el:2,az:8,fA:0,fB:0},poses:{a:{ax:.82,ay:.42,bx:.86,by:.22},b:{ax:.86,ay:.22,bx:.82,by:.42}},
  seq:[['a',0,1,'Kick'],['b',.35,2,'Kick'],['a',.35,1,'Kick']]});
M.climber=mv({name:'Mountain climber',muscles:'Core, shoulders, hip flexors',tempo:'Quick',work:['K','L'],arms:'tgt',elbow:[-1,.3],kneeA:[1,-1],
  steps:['Start in a high plank, hands under your shoulders.','Drive one knee toward your chest.','Switch legs quickly, like running.','Keep your hips level.'],
  tip:'Keep your shoulders over your hands.',
  base:{hx:-.072,hy:.42,t:17.3,wx:.47,wy:.02,fA:-60,fB:-60},poses:{a:{ax:-.12,ay:.22,bx:-.97,by:.12},b:{ax:-.97,ay:.12,bx:-.12,by:.22}},
  seq:[['a',0,1,'Switch'],['b',.35,2,'Switch'],['a',.35,1,'Switch']]});
M.burpee=mv({name:'Burpee',muscles:'Full body',tempo:'Steady',work:['L','C','K'],arms:'tgt',elbow:[-1,.5],
  steps:['Squat down and put your hands on the floor.','Jump your feet back into a plank.','Jump your feet back in toward your hands.','Jump up, reaching overhead.'],
  tip:'Land softly and keep your core tight in the plank.',
  poses:{st:{...STAND,wx:.02,wy:.97},sq:{hx:-.22,hy:.5,t:62,wx:.42,wy:.03},pl:{hx:-.072,hy:.394,t:17.3,ax:-.95,ay:.12,bx:-.97,by:.12,fA:-60,fB:-60,wx:.47,wy:.02},
    air:{...STAND,jump:.18,fA:-55,fB:-55,wx:.08,wy:2.25}},
  seq:[['st',0,0,'Squat'],['sq',.6,1,'Jump back'],['pl',.4,1,'Jump in'],['pl',.25,2,'Jump in'],['sq',.4,3,'Jump up'],['air',.4,3,'Land'],['st',.35,0,'Land'],['st',.4,0,'Land']]});
M.jacks=mv({palm:'down',name:'Jumping jacks',muscles:'Full body, cardio',tempo:'Quick',work:['L','A'],arms:'rel',
  steps:['Stand with your feet together, arms by your sides.','Jump your feet out wide as your arms swing overhead.','Jump back to the start.','Keep a steady rhythm.'],
  tip:'Stay light on the balls of your feet.',
  poses:{a:{...STAND,el:2,az:8,fA:-30,fB:-30,ax:-.01,bx:-.01},m:{...STAND,jump:.07,el:2,az:90,lw:.12,fA:-50,fB:-50,ax:-.01,bx:-.01},b:{...STAND,el:2,az:168,lw:.25,ax:-.01,bx:-.01}},
  seq:[['a',0,1,'Jump out'],['m',.18,1,'Jump out'],['b',.18,2,'Jump in'],['m',.18,2,'Jump in'],['a',.18,3,'Again'],['a',.06,3,'Again']]});
M.highknees=mv({name:'High knees',muscles:'Hip flexors, legs, cardio',tempo:'Quick',work:['L'],
  steps:['Stand tall, feet hip-width apart.','Drive one knee up to hip height.','Switch legs quickly, like running in place.','Pump your arms.'],
  tip:'Land on the balls of your feet.',
  poses:{a:{...STAND,ax:.2,ay:.5,bx:-.04,by:.1,fA:-40,u:-120,f:-70,u2:-40,f2:30},b:{...STAND,ax:.02,ay:.1,bx:.18,by:.5,fB:-40,u:-40,f:30,u2:-120,f2:-70}},
  seq:[['a',0,1,'Switch'],['b',.3,2,'Switch'],['a',.3,1,'Switch']]});
const fours={hx:-.25,hy:.6,t:0,ax:-.7,ay:.1,bx:-.72,by:.1,fA:190,fB:190,wx:.31,wy:.04,el:90,az:4};
M.birddog=mv({palm:'down',name:'Bird dog',muscles:'Core, lower back, glutes',tempo:'Slow',work:['K','L'],arms:'rel',arms2:'rel',kneeA:[0,-1],
  steps:['On hands and knees, hands under shoulders, knees under hips.','Reach one arm forward and the opposite leg back.','Hold with your back flat.','Return and switch sides.'],
  tip:'Keep your hips square to the floor; don’t rotate.',
  poses:{a:{...fours},b:{...fours,ax:-1.16,ay:.64,fA:180,el2:178,az2:4}},
  seq:[['a',0,1,'Reach'],['b',1,2,'Hold'],['b',.8,3,'Return'],['a',.9,0,'Reset'],['a',.3,0,'Reset']]});
M.deadbug=mv({name:'Dead bug',muscles:'Deep core',tempo:'Slow',work:['K'],arms:'rel',kneeA:[-1,1],
  steps:['Lie on your back, arms up, knees bent over your hips.','Lower one arm overhead and straighten the opposite leg.','Stop just above the floor.','Return and switch sides.'],
  tip:'Press your lower back into the floor the whole time.',
  base:{...supine,el:90,az:5,fA:0,fB:0},poses:{a:{ax:.46,ay:.56,bx:.44,by:.56},b:{ax:.9,ay:.16,bx:.44,by:.56,el2:176}},
  seq:[['a',0,1,'Extend'],['b',1.2,2,'Hold'],['b',.4,3,'Return'],['a',1,0,'Reset'],['a',.3,0,'Reset']]});
M.superman=mv({palm:'down',name:'Superman',muscles:'Lower back, glutes',tempo:'1s up · 2s hold · 1s down',work:['K','L'],arms:'rel',
  steps:['Lie face down, arms stretched out in front.','Lift your arms, chest and legs off the floor.','Hold, squeezing your glutes and back.','Lower slowly.'],
  tip:'Look at the floor to keep your neck long.',
  base:{hx:-.05,hy:.12,fA:180,fB:180},poses:{d:{t:0,ax:-.96,ay:.11,bx:-.98,by:.11,el:176,az:8},u:{t:12,ax:-.94,ay:.3,bx:-.96,by:.3,el:168,az:8,hd:6}},
  seq:[['d',0,1,'Lift'],['u',.9,2,'Hold'],['u',1.6,3,'Lower'],['d',.9,0,'Rest'],['d',.4,0,'Rest']]});
M.donkey=mv({name:'Donkey kick',muscles:'Glutes',tempo:'1s up · 1s down',work:['L'],arms:'tgt',kneeA:[0,-1],
  steps:['On hands and knees, back flat.','Keeping the knee bent, lift one foot toward the ceiling.','Squeeze your glute at the top.','Lower without touching the floor, then repeat.'],
  tip:'Don’t arch your lower back; the movement is from your hip.',
  poses:{d:{...fours},u:{...fours,ax:-.7,ay:1.08,fA:100}},
  seq:[['d',0,1,'Kick'],['u',.8,2,'Squeeze'],['u',.3,3,'Lower'],['d',.8,0,'Reset'],['d',.2,0,'Reset']]});
M.hydrant=mv({name:'Fire hydrant',muscles:'Outer glutes',tempo:'1s up · 1s down',work:['L'],arms:'tgt',kneeA:[0,-1],
  steps:['On hands and knees, back flat.','Keeping the knee bent, lift one leg out to the side.','Lift until your thigh is level with your hip.','Lower slowly.'],
  tip:'Keep your hips level; don’t lean away from the lifted leg.',
  sideKnee:true,poses:{d:{...fours,lw:0},u:{...fours,ax:-.5,ay:.5,lw:.42,lw2:0}},
  seq:[['d',0,1,'Lift'],['u',.8,2,'Hold'],['u',.3,3,'Lower'],['d',.8,0,'Reset'],['d',.2,0,'Reset']]});

/* ---------------- mobility and stretches ---------------- */
M.catcow=mv({name:'Cat-cow',muscles:'Spine, core',tempo:'Slow, with your breath',work:['K'],arms:'tgt',kneeA:[0,-1],
  steps:['On hands and knees, back flat.','Breathe in, drop your belly and lift your head (cow).','Breathe out, round your back and tuck your chin (cat).','Move slowly between the two.'],
  tip:'Move one vertebra at a time with your breath.',
  poses:{f:{...fours},cow:{...fours,hy:.57,t:-4,hd:34},cat:{...fours,hy:.64,t:6,hd:-40}},
  seq:[['f',0,1,'Cow'],['cow',1.2,1,'Cat'],['f',1,2,'Cat'],['cat',1.2,2,'Cow'],['f',1,1,'Cow']]});
M.child=mv({palm:'flat',name:'Child’s pose',muscles:'Back, hips, shoulders',tempo:'Hold',work:['K'],arms:'rel',kneeA:[1,0],
  steps:['Kneel and sit back on your heels.','Fold forward, resting your chest on your thighs.','Stretch your arms out in front on the floor.','Breathe slowly and relax.'],
  tip:'Let your forehead rest on the floor if you can.',
  poses:{a:{...fours,el:178},b:{hx:-.5,hy:.3,t:-4,ax:-.62,ay:.08,bx:-.64,by:.08,fA:185,fB:185,el:178,az:6,hd:-10}},
  seq:[['a',0,0,'Sit back'],['b',1.6,1,'Rest'],['b',2,2,'Breathe'],['a',1.4,3,'Reset'],['a',.4,0,'Reset']]});
M.dog=mv({palm:'flat',name:'Downward dog',yaw:.3,muscles:'Hamstrings, calves, shoulders',tempo:'Hold',work:['L','A'],arms:'tgt',elbow:[-1,.3],
  steps:['Start on hands and knees.','Lift your hips up and back into an upside-down V.','Press your heels toward the floor.','Hold and breathe.'],
  tip:'A slight bend in your knees is fine; keep your back long.',
  poses:{a:{...fours,wx:.42},b:{hx:-.12,hy:1.0,t:-55,ax:-.6,ay:.08,bx:-.62,by:.08,fA:-10,fB:-10,wx:.5,wy:.03}},
  seq:[['a',0,0,'Lift your hips'],['b',1.5,1,'Heels down'],['b',2,2,'Hold'],['a',1.3,3,'Reset'],['a',.4,0,'Reset']]});
M.cobra=mv({palm:'flat',name:'Cobra stretch',muscles:'Abs, hip flexors, spine',tempo:'Hold',work:['K'],arms:'tgt',elbow:[-1,.2],
  steps:['Lie face down, hands under your shoulders.','Press your chest up, keeping your hips on the floor.','Hold, shoulders down away from your ears.','Lower slowly.'],
  tip:'Only go as high as feels comfortable for your lower back.',
  base:{hx:-.05,hy:.12,ax:-.96,ay:.1,bx:-.98,by:.1,fA:185,fB:185,wx:.38,wy:.04},poses:{d:{t:2},u:{t:32,hd:10}},
  seq:[['d',0,1,'Press up'],['u',1.2,2,'Hold'],['u',1.8,3,'Lower'],['d',1.2,0,'Rest'],['d',.4,0,'Rest']]});
M.hipflexor=mv({name:'Hip flexor stretch',muscles:'Hip flexors, quads',tempo:'Hold',work:['L'],arms:'hips',kneeB:[0,-1],
  steps:['Kneel on one knee, the other foot flat in front.','Tuck your hips under and squeeze the glute of the back leg.','Shift your hips gently forward.','Hold, then switch sides.'],
  tip:'Keep your torso upright; don’t arch your lower back.',
  base:{ax:.4,ay:.08,bx:-.76,by:.12,fB:185},poses:{a:{hx:-.12,hy:.52,t:90},b:{hx:.0,hy:.48,t:92}},
  seq:[['a',0,1,'Shift forward'],['b',1.2,2,'Hold'],['b',1.8,3,'Ease back'],['a',1.2,0,'Reset'],['a',.4,0,'Reset']]});
M.hamstretch=mv({name:'Standing hamstring stretch',yaw:.35,muscles:'Hamstrings, lower back',tempo:'Hold',work:['L'],
  steps:['Stand tall, feet hip-width apart.','Hinge at your hips and fold forward.','Let your hands reach toward your toes.','Hold, then roll up slowly.'],
  tip:'Keep a soft bend in your knees if your back rounds a lot.',
  poses:{up:{...STAND,u:-92,f:-90},down:{hx:-.16,hy:.94,t:-70,u:-92,f:-92,hd:0}},
  seq:[['up',0,1,'Fold'],['down',1.6,2,'Hold'],['down',2,3,'Roll up'],['up',1.6,0,'Reset'],['up',.4,0,'Reset']]});
M.quadstretch=mv({name:'Standing quad stretch',muscles:'Quads, hip flexors',tempo:'Hold',work:['L'],arms:'tgt',arms2:'ang',elbow:[-1,0],kneeA:[1,-1],
  steps:['Stand tall on one leg.','Bend the other knee and hold your ankle behind you.','Pull your heel toward your glute, knees together.','Hold, then switch sides.'],
  tip:'Hold onto a wall for balance if you need to.',
  poses:{a:{...STAND,ax:.02,ay:.08,bx:-.03,wx:.04,wy:.95,u2:-80,f2:-80},b:{...STAND,ax:-.26,ay:.78,fA:120,bx:-.03,wx:-.25,wy:.8,u2:-45,f2:-30}},
  seq:[['a',0,1,'Hold your ankle'],['b',1,2,'Hold'],['b',2.2,3,'Release'],['a',1,0,'Reset'],['a',.4,0,'Reset']]});
M.circles=mv({palm:'down',name:'Arm circles',muscles:'Shoulders',tempo:'Steady',work:['A'],arms:'rel',
  steps:['Stand tall, arms out to the sides at shoulder height.','Draw small circles with your hands.','Gradually make the circles bigger.','Reverse direction halfway.'],
  tip:'Keep your arms straight and your shoulders relaxed.',
  poses:{a:{...STAND,el:15,az:88},b:{...STAND,el:0,az:102},c:{...STAND,el:-15,az:88},d:{...STAND,el:0,az:74}},
  seq:[['a',0,1,'Circle'],['b',.3,1,'Circle'],['c',.3,2,'Circle'],['d',.3,2,'Circle'],['a',.3,1,'Circle']]});
M.legswing=mv({name:'Leg swings',muscles:'Hips, hamstrings',tempo:'Steady',work:['L'],arms:'hips',kneeA:[1,0],
  steps:['Stand tall on one leg, holding a wall if needed.','Swing the other leg forward.','Let it swing back behind you.','Keep the swing smooth and relaxed.'],
  tip:'Let the swing grow gradually; don’t force it.',
  poses:{f:{...STAND,ax:.55,ay:.45,fA:0},b:{...STAND,ax:-.48,ay:.32,fA:-60}},
  seq:[['f',0,1,'Swing back'],['b',.7,2,'Swing forward'],['f',.7,1,'Swing back']]});

/* which animation an exercise name uses, most specific first, and which weight to show */
const MATCH=[
 [/pistol|sissy|hack squat|cossack|tricep.*kickback|kickback.*tricep|side plank|lateral (band )?walk|monster walk|farmer|shrug|hollow|pec deck|upright row|lateral lunge|side lunge|curtsy/,null],
 [/bulgarian|rear.?foot elevated/,'bulgarian'],[/reverse lunge|step.?back lunge/,'revlunge'],[/(dumbbell|db|kettlebell).*lunge|lunge.*(dumbbell|db)/,'dblunge'],[/lunge|split squat/,'lunge'],
 [/\b(run|running|jog|jogging|walk|walking|sprints?|cycling|bike|swim|swimming|rowing machine|erg|elliptical|stairs?|stair climber|hike|hiking|skipping|jump rope|treadmill)\b/,null],
 [/box jump/,'boxjump'],[/step.?up/,'stepup'],[/jump squat|squat jump/,'jumpsquat'],[/wall sit/,'wallsit'],[/sumo/,'sumo'],
 [/front squat/,'frontsquat'],[/goblet|kettlebell squat/,'goblet'],[/(barbell|back) squat|smith/,'backsquat'],[/(dumbbell|db) squat/,'dbsquat'],[/squat/,'squat'],
 [/single.?leg (glute |hip )?bridge/,'slbridge'],[/hip thrust/,'hipthrust'],[/bridge/,'bridge'],
 [/leg swing/,'legswing'],[/arm circle/,'circles'],
 [/romanian|\brdl\b|stiff.?leg/,'rdl'],[/good morning/,'goodmorning'],[/kettlebell swing|\bswings?\b/,'kbswing'],[/deadlift/,'deadlift'],
 [/calf/,'calf'],[/leg press/,'legpress'],[/leg extension/,'legext'],[/leg curl|hamstring curl/,'legcurl'],
 [/knee push|kneeling push/,'kneepush'],[/incline push|wall push/,'inclinepush'],[/pike/,'pikepush'],[/push[\s-]?ups?\b|press[\s-]?ups?\b|pushups?\b/,'pushup'],
 [/(dumbbell|db).*(bench|chest press|floor press|incline press|decline press)|(chest|floor) press|(incline|decline).*(dumbbell|db) press/,'dbbench'],[/bench press|(incline|decline) press/,'bench'],
 [/reverse fl|rear delt fl/,'revfly'],[/\bfly\b|\bflyes?\b|\bflies\b/,'fly'],
 [/(dumbbell|db|seated|arnold).*(shoulder|overhead) press|shoulder press|arnold/,'dbpress'],[/overhead press|military press|\bohp\b|push press/,'ohp'],
 [/lateral raise|side raise/,'lateral'],[/front raise/,'frontraise'],[/\bdips?\b/,'dips'],[/skull/,'skull'],[/tricep(s)? extension|overhead extension/,'ohext'],[/pushdown|push.?down/,'pushdown'],
 [/(single|one).?arm.*\brows?\b|(dumbbell|db) rows?\b/,'dbrow'],[/(seated|cable) (cable )?rows?\b/,'cablerow'],[/\brows?\b/,'row'],
 [/chin.?ups?\b/,'chinup'],[/pull.?ups?\b/,'pullup'],[/pulldown|pull.?down/,'latpull'],[/face pull/,'facepull'],[/pull.?apart/,'pullapart'],
 [/barbell curl|ez.?bar curl/,'bbcurl'],[/band.*curl/,'bandcurl'],[/\bcurls?\b/,'curl'],
 [/plank/,'plank'],[/sit.?ups?\b/,'situp'],[/bicycle/,'bicycle'],[/crunch/,'crunch'],[/russian twist|twist/,'twist'],[/leg raise|leg lift/,'legraise'],[/flutter/,'flutter'],
 [/mountain climber/,'climber'],[/burpee/,'burpee'],[/jumping jack|star jump/,'jacks'],[/high knee/,'highknees'],
 [/bird.?dog/,'birddog'],[/dead.?bug/,'deadbug'],[/superman/,'superman'],[/donkey|glute kickback|kickback/,'donkey'],[/fire hydrant/,'hydrant'],
 [/cat.?cow|cat.?camel/,'catcow'],[/child/,'child'],[/downward|down dog/,'dog'],[/cobra|upward dog/,'cobra'],[/hip flexor|kneeling lunge stretch/,'hipflexor'],
 [/hamstring stretch|toe touch|forward fold/,'hamstretch'],[/quad stretch/,'quadstretch']
];
// the weight in the name wins over the move's default
const PROP=[[/kettlebell/,'kb'],[/dumbbell|\bdb\b/,'db'],[/barbell|\bbar\b/,'bar'],[/band/,'band']];
function find(name){
  const n=String(name||'').toLowerCase();
  for(const [r,k] of MATCH)if(r.test(n))return k?{key:k,ex:M[k]}:null;
  return null;
}
function propsFor(ex,name){
  const n=String(name||'').toLowerCase(),p=ex.props||[];
  const want=(PROP.find(x=>x[0].test(n))||[])[1];
  if(!want)return p;
  // swap a carried weight for the one named, keeping moves that hold one weight in both hands
  const carry=['db','bar','kb'];
  if(!p.some(x=>carry.includes(x)))return p;
  if(want==='band')return ['bandf'];
  if(p.includes('gob')||p.includes('db1')){return want==='kb'&&p.includes('gob')?['kb']:p}
  return p.map(x=>carry.includes(x)?want:x);
}
window.PulseMoves={M,find,propsFor,names:Object.values(M).map(e=>e.name)};
})();
