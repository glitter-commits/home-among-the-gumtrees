import {fieldGuide} from './field-guide.js';
import * as T from './vendor/three.module.js';
import {V,C,dispose,createRider} from './horse-rig.js';
import {loadHorse,HORSE_ASSET} from './arabian-rig.js';
import {landscape,dressRidge,RIDE_SCENERY,RIDE_LAZY_SCENERY} from './ride-landscape.js';
import {newRide,stepRide,careHorse,GAITS,CHECKPOINTS,TRAIL,groundHeight} from './ride-physics.js';
import {createMotion,advanceMotion,smoothDamp,springPoint,obstacleGrid,clearPath} from './ride-motion.js';
import {trackDistance} from './ride-physics.js';
import {createHoofAudio} from './horse-audio.js';
import {bondFromTrust,gaitUnlocked,jumpUnlocked,unlockedTack,equipTack,startCourse,finishCourse,applySpur,calmHorse,syncBond,tickCare} from './horse-systems.js';

export const RIDE_ASSETS=[HORSE_ASSET,...RIDE_SCENERY.map(d=>d[0]),...RIDE_LAZY_SCENERY.map(d=>d[0])];

export async function openRiding({getState,saveFind,onComplete,onMilestone,onClose}){
 function pfEmit(type,detail){try{window.dispatchEvent(new CustomEvent('gums:'+type,{detail}));}catch{}}
 const pf={acc:0,jumps:-1,empty:false,fog:0,sunColor:null,sun:null};
 function pfSample(dt,g){pf.acc+=dt;if(pf.acc<.25)return;pf.acc=0;const on=mode==='mounted',x=on?ride.x:foot.x,z=on?ride.z:foot.z;
  pfEmit('ride',{speed:on?ride.speed:(held.has('forward')?2.3:0),gait:on?g:0,stamina:ride.stamina/100,turnRate:on?ride.turn:0,slope:on?ride.grade:0,onTrail:trackDistance(x,z)<3.4,mounted:on,x,z});
  if(pf.jumps>=0&&ride.jumps>pf.jumps)pfEmit('ride-event',{type:'jump'});pf.jumps=ride.jumps;const empty=on&&ride.stamina<3;if(empty&&!pf.empty)pfEmit('ride-event',{type:'stamina-empty'});pf.empty=empty;}
 function pfTrailSteer(steer,fwd){const a=globalThis.gumsTuning?.horse?.trailAssist||0;if(!a||!fwd||Math.abs(steer)>.05||trackDistance(ride.x,ride.z)>8)return 0;let bi=0,bd=Infinity;TRAIL.forEach(([x,z],i)=>{const d=Math.hypot(x-ride.x,z-ride.z);if(d<bd){bd=d;bi=i;}});
  const n=TRAIL[Math.min(TRAIL.length-1,bi+2)],wrap=v=>((v+Math.PI*3)%(Math.PI*2))-Math.PI,diff=wrap(Math.atan2(n[0]-ride.x,n[1]-ride.z)-ride.heading);return Math.abs(diff)>1.1?0:C(diff*2,-1,1)*a;}
 function pfAtmosphere(){if(!scene?.fog||!pf.sun)return;const a=globalThis.gumsTuning?.atmosphere;scene.fog.density=pf.fog*(1+(a?.mist||0));pf.sun.color.copy(pf.sunColor);if(a?.warmth)pf.sun.color.lerp(new T.Color(a.warmth>0?0xffb070:0xa9c4ff),Math.abs(a.warmth));}
 const screen=document.createElement('section');
 screen.className='riding-screen';
 screen.setAttribute('aria-label','Gumtree Ridge horse riding');
 screen.innerHTML=`<div class="ride-view"></div>
 <header class="ride-top"><div><small>WATTLE CREEK RIDING TRAILS</small><h2>Gumtree Ridge</h2></div>
 <div class="ride-top-actions"><button data-command="sound" aria-pressed="false">Hoof sounds</button><button data-command="motion" aria-pressed="false">Steady camera</button><button data-command="camera">Camera / C</button><button data-command="close">Return home</button></div></header>
 <aside class="ride-info">
  <div class="ride-horse-name"><small>YOUR HORSE</small><strong>Arabian</strong></div>
  <div class="ride-speed"><strong id="ride-speed">0</strong> <span>km/h</span></div>
  <div id="ride-gait">On foot</div>
  <div class="ride-stamina">
   <span>Stamina <b id="energy-note"></b></span><progress id="ride-stamina" max="100" value="100"></progress>
   <span>Trust</span><progress id="ride-trust" max="100" value="55"></progress>
   <span>Bond <b id="ride-bond">2 · Settled</b></span><progress id="ride-bond-meter" max="4" value="2"></progress>
   <span>Comfort</span><progress id="ride-comfort" max="100" value="85"></progress>
  </div>
  <p id="ride-next">Approach the horse and press E to mount.</p>
  <p id="ride-unlocks">Bond unlocks: Walk, Trot, Canter, Jump</p>
  <canvas width="180" height="145" class="ride-map"></canvas>
  <small id="ride-cp">0 / 10 trail markers</small>
  <small id="ride-course">Course ready · no ribbon yet</small>
 </aside>
 <aside class="ride-kit">
  <button class="kit-toggle" aria-expanded="false">Saddlebags ▾</button>
  <strong>Saddlebags & tack</strong>
  <p id="ride-bag">Treats 3 · Brush · Hoof pick</p>
  <div class="ride-tack" id="ride-tack"></div>
  <button data-command="course">Replay trail course</button>
 </aside>
 <div class="ride-status" role="status">Preparing your horse...</div>
 <footer class="ride-controls">
  <div class="ride-gaits">${GAITS.map((g,i)=>'<button data-gait="'+i+'"><small>'+(i+1)+'</small> '+g.name+'</button>').join('')}</div>
  <div class="ride-action">
   <button data-command="mount">Mount / E</button>
   <button data-command="groom">Brush / G</button>
   <button data-command="hoof">Hoof pick / P</button>
   <button data-command="feed">Treat / F</button>
   <button data-command="paddock">Paddock / Y</button>
   <button data-command="tack">Tack / T</button>
   <button data-command="calm">Calm / Q</button>
   <button data-command="whistle">Whistle / H</button>
   <button data-command="hitch">Hitch</button>
   <button data-command="spur">Spur / Shift</button>
   <button data-command="post" aria-pressed="true">Rising trot / R</button>
   <button data-command="jump">Jump / Space</button>
  </div>
  <div class="ride-touch"><button data-hold="left">Left</button><button data-hold="forward">Ride</button><button data-hold="brake">Brake</button><button data-hold="right">Right</button></div>
  <p>W / S accelerate &amp; brake · A / D steer · 1–4 gaits · Shift spur · E mount · G/P/F/Y care · Q calm · H whistle · Space jump · C camera</p>
 </footer>`;
 document.body.append(screen);
 const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const view=screen.querySelector('.ride-view'),status=screen.querySelector('.ride-status');
 let renderer,closed=false,frame=0,observer,scene,slowFrames=0,quickFrames=0,qualityScale=1;
 const held=new Set(),ride=newRide(),motion=createMotion();
 let posting=true,steady=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let horse,rider,mode='foot',mountTime=0,phase=0,walkPhase=0,camMode=0,jump=false,completed=false,noticeTime=0,last=performance.now(),gait=0;
 const foot=V(-1.5,0,14),mountFrom=V();
 let footHeading=0,hitchPosts=[],paddock={x:-16,z:10},spookClock=8,prints=[],dust=[],courseArmed=false;
 const guide=fieldGuide(screen.querySelector('.ride-top-actions'),getState(),saveFind);
 const kit=screen.querySelector('.kit-toggle');
 kit.onclick=()=>{
   const open=kit.getAttribute('aria-expanded')!=='true';
   kit.setAttribute('aria-expanded',String(open));
   kit.textContent=open?'Close bag ▴':'Saddlebags ▾';
 };
 const energy=screen.querySelector('#energy-note');
 let cameraSpeed=0;
 const hoofAudio=createHoofAudio();
 const camera=new T.PerspectiveCamera(58,1,.1,220);
 screen.querySelector('[data-command=motion]').setAttribute('aria-pressed',String(steady));
 if(steady)screen.querySelector('[data-command=motion]').textContent='Steady camera on';
 const show=(s,seconds=3)=>{status.textContent=s;noticeTime=seconds;};
 function close(){if(closed)return;closed=true;window.removeEventListener('gums:tuning',pfAtmosphere);cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);if(scene)dispose(scene);renderer?.dispose();guide.close();hoofAudio.close();screen.remove();document.body.style.overflow=oldOverflow;onClose?.();}
 function nearHorse(){return Math.hypot(foot.x-ride.x,foot.z-ride.z)<3;}
 function nearHitch(){return hitchPosts.some(p=>Math.hypot((mode==='foot'?foot.x:ride.x)-p.x,(mode==='foot'?foot.z:ride.z)-p.z)<2.6);}
 function nearPaddock(){return Math.hypot((mode==='foot'?foot.x:ride.x)-paddock.x,(mode==='foot'?foot.z:ride.z)-paddock.z)<5.2;}
 function refreshTack(){
  const host=screen.querySelector('#ride-tack');
  const items=unlockedTack(ride.trust,ride.ribbonsEarned||0);
  host.innerHTML=items.map(item=>`<button data-tack="${item.id}" class="${ride.equipped?.[item.kind==='gear'?'gear':item.kind]===item.id?'selected':''}">${item.name}</button>`).join('');
  const bag=ride.saddlebag||{treats:0,brush:0,hoofPick:0,field:[]};
  screen.querySelector('#ride-bag').textContent=`Treats ${bag.treats} · Brush ${bag.brush?'packed':'missing'} · Hoof pick ${bag.hoofPick?'packed':'missing'} · ${(bag.field||[]).join(', ')||'no field finds'}`;
 }
 function command(c){
  if(c==='close'){close();return;}
  if(c==='sound'){void hoofAudio.setEnabled(!hoofAudio.enabled).then(ok=>{const b=screen.querySelector('[data-command=sound]');b.setAttribute('aria-pressed',String(ok));b.textContent=ok?'Hoof sounds on':'Hoof sounds';if(!ok)show('Hoof sounds stay muted until this browser allows audio.');});return;}
  if(!horse)return;
  if(c==='camera'){camMode=(camMode+1)%4;return;}
  if(c==='motion'){steady=!steady;const b=screen.querySelector('[data-command=motion]');b.setAttribute('aria-pressed',String(steady));b.textContent=steady?'Steady camera on':'Steady camera';return;}
  if(c==='post'){posting=!posting;const b=screen.querySelector('[data-command=post]');b.setAttribute('aria-pressed',String(posting));b.textContent=posting?'Rising trot / R':'Seated trot / R';return;}
  if(c==='jump'){if(mode==='mounted'){if(!jumpUnlocked(ride.trust)){show('Bond level 2 unlocks jumping. Brush and ride gently first.');return;}jump=true;}return;}
  if(c==='spur'){if(mode==='mounted')show(applySpur(ride,GAITS[ride.gait].frequency).text);return;}
  if(c==='calm'){show(calmHorse(ride).text);return;}
  if(c==='whistle'){if(mode!=='foot'){show('Dismount before whistling your horse over.');return;}ride.whistle=6;ride.hitched=false;show('You whistle. The Arabian trots over.');return;}
  if(c==='hitch'){if(!nearHitch()){show('Lead the horse to a hitching post.');return;}ride.hitched=!ride.hitched;ride.speed=0;show(ride.hitched?'Hitched at the post.':'Unhitched and ready.');return;}
  if(c==='course'){completed=false;courseArmed=false;Object.assign(ride,{checkpoint:0,complete:false,travel:ride.travel});show(startCourse(ride).text);return;}
  if(['groom','feed','tack','hoof','paddock','brush','treat'].includes(c)){
   if(c==='paddock'&&!nearPaddock()&&!nearHorse()){show('Walk to the paddock or stand beside your horse.');return;}
   if(mode==='foot'&&(nearHorse()||c==='paddock'&&nearPaddock())){show(careHorse(ride,c==='brush'?'groom':c).text);refreshTack();}
   else show('Dismount and stand beside your horse first.');
   return;
  }
  if(c==='mount'){
   if(ride.hitched){show('Unhitch before mounting.');return;}
   if(mode==='foot'){if(!ride.saddled){show('Secure the tack before mounting.');return;}if(Math.hypot(foot.x-ride.x,foot.z-ride.z)>2.7){show('Walk closer to your horse.');return;}mode='mounting';mountTime=0;mountFrom.copy(rider.r.position);show('Settling into the saddle…',1.2);}
   else if(mode==='mounted'){if(ride.speed>.6||ride.air){show('Come to a full stop before dismounting.');return;}mode='dismounting';mountTime=0;mountFrom.copy(rider.r.position);}
  }
 }
 function setGait(i){
  if(!gaitUnlocked(ride.trust,i)){show(GAITS[i].name+' unlocks at a higher bond. Care for your horse to build trust.');return;}
  gait=i;ride.gait=i;screen.querySelectorAll('[data-gait]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.gait)===i));
 }
 const keyMap={w:'forward',arrowup:'forward',s:'brake',arrowdown:'brake',a:'left',arrowleft:'left',d:'right',arrowright:'right'};
 function down(e){const k=e.key.toLowerCase();if(closed||e.ctrlKey||e.metaKey)return;if(keyMap[k]||[' ','e','g','f','t','r','c','q','h','p','y','shift','escape','1','2','3','4'].includes(k))e.preventDefault();if(keyMap[k])held.add(keyMap[k]);if(e.repeat)return;if(k==='e')command('mount');if(k==='g')command('groom');if(k==='f')command('feed');if(k==='t')command('tack');if(k==='r')command('post');if(k==='c')command('camera');if(k===' ')command('jump');if(k==='q')command('calm');if(k==='h')command(nearHitch()?'hitch':'whistle');if(k==='p')command('hoof');if(k==='y')command('paddock');if(k==='shift')command('spur');if(k==='escape')command('close');if(/[1-4]/.test(k)&&k.length===1)setGait(+k-1);}
 function up(e){held.delete(keyMap[e.key.toLowerCase()]);}
 function blur(){held.clear();}
 screen.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.command)command(b.dataset.command);if(b.dataset.gait!=null)setGait(+b.dataset.gait);if(b.dataset.tack){show(equipTack(ride,b.dataset.tack).text);refreshTack();}});
 for(const b of screen.querySelectorAll('[data-hold]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(b.dataset.hold);});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>held.delete(b.dataset.hold));}
 try{
  renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;renderer.outputColorSpace=T.SRGBColorSpace;
  view.append(renderer.domElement);
  scene=new T.Scene();scene.background=new T.Color(0xc7d3cc);scene.fog=new T.FogExp2(0xc7d3cc,.0072);
  const sky=new T.Mesh(new T.SphereGeometry(175,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color(0x809dad)},horizon:{value:new T.Color(0xe2d9be)}},vertexShader:'varying vec3 vDirection; void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 vDirection;uniform vec3 top;uniform vec3 horizon;void main(){float h=normalize(vDirection).y;gl_FragColor=vec4(mix(horizon,top,smoothstep(-0.06,0.5,h)),1.0); #include <colorspace_fragment> }'.replace(' #include','\n#include').replace('fragment> }','fragment>\n}')}));
  sky.renderOrder=-100;scene.add(sky);
  scene.add(new T.HemisphereLight(0xf3e6c8,0x6f7650,2.15));
  const sun=new T.DirectionalLight(0xffe0ae,2.85);sun.position.set(-31,39,-34);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:125});sun.shadow.bias=-.0004;scene.add(sun,sun.target);
  const fill=new T.DirectionalLight(0xd9c49a,1.25);fill.position.set(26,20,22);scene.add(fill);
  const ridgeFill=new T.DirectionalLight(0xffd7a1,0.95);ridgeFill.position.set(8,18,70);scene.add(ridgeFill);
  const {gates,hitch,paddock:paddockSpot}=landscape(scene);guide.enter(scene,'ridge',groundHeight);hitchPosts=hitch||[];paddock=paddockSpot||paddock;
  rider=createRider(scene);horse=await loadHorse(scene);if(closed){dispose(scene);return;}
  const ridgeMixers=await dressRidge(scene,{lazyRock:true});if(closed){dispose(scene);return;}
  const hoofDust=createDust(scene),skip=new Set([sky,horse.root,rider.r,hoofDust.points]);let obstacles=collectObstacles(scene,skip),sceneChildren=scene.children.length,obstacleCheck=0;
  pf.fog=scene.fog.density;pf.sun=sun;pf.sunColor=sun.color.clone();pfAtmosphere();window.addEventListener('gums:tuning',pfAtmosphere);pfEmit('interior',{room:null});pfEmit('zone',{zone:'ridge',outer:true});
  show('Ready to ride. Walk to the Arabian and press E.',4);setGait(0);refreshTack();
  const printMat=new T.MeshBasicMaterial({color:0x5a4632,transparent:true,opacity:.38,depthWrite:false});
  const printGeo=new T.CircleGeometry(.16,10);
  for(let i=0;i<48;i++){const mark=new T.Mesh(printGeo,printMat.clone());mark.rotation.x=-Math.PI/2;mark.visible=false;scene.add(mark);prints.push(mark);}
  let printAt=0,lastPrint=V();
  const dustMat=new T.MeshBasicMaterial({color:0xcbb892,transparent:true,opacity:.35,depthWrite:false});
  for(let i=0;i<10;i++){const puff=new T.Mesh(new T.SphereGeometry(.28,8,6),dustMat.clone());puff.visible=false;scene.add(puff);dust.push({mesh:puff,life:0});}
  const resize=()=>{const w=view.clientWidth,h=view.clientHeight;if(!h||!w)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);};
  observer=new ResizeObserver(resize);observer.observe(view);resize();
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  const map=screen.querySelector('.ride-map').getContext('2d'),speedText=screen.querySelector('#ride-speed'),gaitText=screen.querySelector('#ride-gait'),nextText=screen.querySelector('#ride-next'),cpText=screen.querySelector('#ride-cp'),progress=screen.querySelector('#ride-stamina'),trust=screen.querySelector('#ride-trust'),comfort=screen.querySelector('#ride-comfort'),bondMeter=screen.querySelector('#ride-bond-meter'),bondLabel=screen.querySelector('#ride-bond'),unlocks=screen.querySelector('#ride-unlocks'),courseText=screen.querySelector('#ride-course');
  const target=V(),look=V(),smoothLook=V(0,2,14),pivot=V(),springPos=V(),camSpring=springPoint(-4,4,8),lookSpring=springPoint(0,2,14);let camPull=1,trauma=0,fov=58;
  function minimap(){map.clearRect(0,0,180,145);const X=x=>21+(x+35)*1.42,Z=z=>126-(z+18)*1.38;map.strokeStyle='#c8b78b';map.lineWidth=2.5;map.beginPath();TRAIL.forEach(([x,z],i)=>i?map.lineTo(X(x),Z(z)):map.moveTo(X(x),Z(z)));map.stroke();CHECKPOINTS.forEach((p,i)=>{map.fillStyle=i<ride.checkpoint?'#90b780':i===ride.checkpoint?'#f9d583':'#777c65';map.beginPath();map.arc(X(p.x),Z(p.z),i===ride.checkpoint?4:2.5,0,Math.PI*2);map.fill();});map.fillStyle='#fff';map.beginPath();map.arc(X(ride.x),Z(ride.z),4,0,Math.PI*2);map.fill();}
  function dropPrint(){if(Math.hypot(ride.x-lastPrint.x,ride.z-lastPrint.z)<.85)return;const mark=prints[printAt++%prints.length];mark.visible=true;mark.position.set(ride.x,groundHeight(ride.x,ride.z)+.03,ride.z);mark.material.opacity=.34;lastPrint.set(ride.x,0,ride.z);}
  function puffDust(){const slot=dust.find(d=>d.life<=0)||dust[0];slot.life=.55;slot.mesh.visible=true;slot.mesh.position.set(ride.x,groundHeight(ride.x,ride.z)+.2,ride.z);slot.mesh.scale.setScalar(1);}
  function loop(now){
   if(closed)return;const dt=C((now-last)/1000,0,.20);last=now;for(const mixer of ridgeMixers)mixer.update(dt);
   if(dt>.075){slowFrames++;quickFrames=0;}else if(dt<.025){quickFrames++;slowFrames=0;}
   if(slowFrames>12&&qualityScale>.65){qualityScale=Math.max(.65,qualityScale-.12);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35)*qualityScale);slowFrames=0;}
   else if(quickFrames>180&&qualityScale<1){qualityScale=Math.min(1,qualityScale+.10);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35)*qualityScale);quickFrames=0;}
   let steer=(held.has('left')?1:0)-(held.has('right')?1:0),moving=held.has('forward'),brake=held.has('brake');
   if(mode==='mounted'){
    if(!courseArmed&&ride.speed>.4){courseArmed=true;ride.courseActive=true;ride.courseTime=0;}
    ride.temper=globalThis.gumsTuning?.horse;steer+=pfTrailSteer(steer,moving);
    stepRide(ride,{forward:moving,brake,steer,jump},dt);jump=false;
    if(ride.stumble>.65)show(ride.help||'Steady the horse before jumping.');
    if(ride.refusal)show('Horse refused the log. Press Q to calm or G to groom, then try again.',4);
    if(ride.sliding>.4)puffDust();
    if(ride.speed>.4)dropPrint();
    spookClock-=dt;if(spookClock<=0){spookClock=11+Math.random()*9;if(ride.speed>3.2&&Math.random()<.55){ride.spook=Math.min(1,(ride.spook||0)+.7);show('A sudden rustle in the scrub. Press Q to calm your horse.',4);}}
   }else{tickCare(ride,dt);ride.careCooldown=Math.max(0,ride.careCooldown-dt);ride.feedCooldown=Math.max(0,ride.feedCooldown-dt);ride.stamina=Math.min(100,ride.stamina+2*dt);syncBond(ride);}
   if(ride.whistle>0&&mode==='foot'){const dx=foot.x-ride.x,dz=foot.z-ride.z,d=Math.hypot(dx,dz);if(d>1.6){ride.x+=dx/d*3.1*dt;ride.z+=dz/d*3.1*dt;ride.heading=Math.atan2(dx,dz);ride.speed=3.1;}else{ride.speed=0;ride.whistle=0;}}
   if(ride.speed<4.7&&Math.abs(steer)>.4)motion.lead=steer>0?'right':'left';
   const pose=advanceMotion(motion,ride,dt);phase=pose.phase;const motionGait=pose.gait;
   if(mode==='mounted'&&!ride.air&&ride.speed>.3){for(const i of pose.contacts){void hoofAudio.beat(motionGait,ride.sliding>.2);const f=pose.feet[i];if((pose.impact||0)>.2){hoofDust.spawn(f.x,f.y,f.z,Math.round(1+pose.impact*4),.55+pose.impact*.7,ride.heading);trauma=Math.min(1,trauma+pose.impact*(motionGait>=3?.11:.07));}}}
   if(pose.landed){void hoofAudio.beat(motionGait,false);for(const f of pose.feet)hoofDust.spawn(f.x,f.y,f.z,9,1.1+pose.landed*.5,ride.heading);trauma=Math.min(1,trauma+.22+pose.landed*.35);}
   hoofDust.update(dt);pfSample(dt,motionGait);
   horse.root.position.set(ride.x,groundHeight(ride.x,ride.z)+ride.vertical,ride.z);horse.root.rotation.y=ride.heading;horse.update(motionGait,phase,ride.speed,ride.air,steer,mode==='mounted',{motion:pose,saddled:ride.saddled});horse.root.updateMatrixWorld(true);
   const saddle=horse.saddlePoint?.()??horse.root.localToWorld(V(0,horse.saddleY,-.13)),off=horse.root.localToWorld(V(-1.12,0,-.12));off.y=groundHeight(off.x,off.z)+.91;
   if(mode==='foot'){footHeading+=steer*2*dt;const v=moving?2.3:brake?-1.25:0;foot.x+=Math.sin(footHeading)*v*dt;foot.z+=Math.cos(footHeading)*v*dt;foot.x=C(foot.x,-76,80);foot.z=C(foot.z,-45,86);foot.y=groundHeight(foot.x,foot.z)+.91;rider.r.position.copy(foot);rider.r.rotation.y=footHeading;walkPhase+=Math.abs(v)*dt;rider.pose(0,walkPhase,Math.abs(v),0);}
   else if(mode==='mounting'||mode==='dismounting'){
    mountTime+=dt;const t=C(mountTime/1.55,0,1),up=mode==='mounting',stage=up?t:1-t,u=T.MathUtils.smoothstep(stage,.14,.95),side=horse.root.localToWorld(V(-.78,.90,-.10));
    side.y=groundHeight(side.x,side.z)+.90;
    if(up&&t<.22){rider.r.position.copy(mountFrom).lerp(side,T.MathUtils.smoothstep(t,0,.22));}
    else{rider.r.position.copy(side).lerp(saddle,u);rider.r.position.y+=Math.sin(Math.PI*u)*.17;}
    rider.r.rotation.y=ride.heading;rider.pose(u,phase,0,0,-.25*Math.sin(Math.PI*u),{mountProgress:u,stirrups:horse.stirrupPoints?.()});
    if(t>=1){mode=up?'mounted':'foot';if(!up){foot.copy(side);footHeading=ride.heading;}show(up?'You are in the saddle. Follow the gold marker.':'Back on the ground.');}
   }
   else {const post=posting&&motionGait===1&&!ride.air?Math.max(0,Math.sin(phase*Math.PI*2))*.13*pose.active:0;rider.r.position.copy(saddle);rider.r.position.y+=post;rider.r.rotation.y=ride.heading;const lean=ride.air?-.28:motionGait>=2?-.12*pose.active:0;rider.pose(1,phase,ride.speed,motionGait,lean,{stirrups:horse.stirrupPoints?.(),posted:post,roll:pose.roll,steer});}
   horse.updateReins?.(mode==='mounted'?rider.hands():null,mode==='mounted',steer);
   if(ride.complete&&!completed){
    completed=true;ride.courseActive=false;
    const result=finishCourse(ride);
    const r=onComplete?.();
    onMilestone?.({kind:'ribbon',ribbon:result.ribbon,title:result.ribbon&&result.ribbon!=='finish'?`${result.ribbon[0].toUpperCase()+result.ribbon.slice(1)} ribbon on Gumtree Ridge`:'A scenic ride along Gumtree Ridge',text:result.text+' The evening light sat on the paddocks, and the ride is kept in the family memory book.'});
    if(!ride.scenicLogged){ride.scenicLogged=true;onMilestone?.({kind:'scenic',title:'A scenic ride along Gumtree Ridge',text:'Hoofprints on the dirt, salt-gold light through the gums, and a quiet ride worth keeping.'});}
    show((r?.ok?'Trail completed! A new family memory is saved. ':'Trail completed! ')+(result.text||'Enjoy another ride.'),12);
    refreshTack();
   }
   gates.forEach((g,i)=>{g.ring.visible=i===ride.checkpoint;g.ring.rotation.y=now*.001;g.material.color.set(i<ride.checkpoint?0x89ae78:i===ride.checkpoint?0xffd578:0xdacb92);});
   for(const slot of dust){if(slot.life>0){slot.life-=dt;slot.mesh.scale.addScalar(dt*1.8);slot.mesh.material.opacity=Math.max(0,slot.life*.5);if(slot.life<=0)slot.mesh.visible=false;}}
   cameraSpeed+=(ride.speed-cameraSpeed)*(1-Math.exp(-dt*3));
   const heading=mode==='foot'?footHeading:ride.heading,focus=mode==='foot'?rider.r.position:horse.root.position;const first=camMode===3&&mode==='mounted',speedN=mode==='mounted'?C(ride.speed/GAITS[3].speed,0,1):0,dist=(camMode===0?5.9:camMode===1?8.7:camMode===2?3.3:2.9)+(first?0:speedN*1.7),hte=(camMode===1?4.6:camMode===2?2.6:3.15)-speedN*.35,lookAhead=2.3+ride.speed*.19,offset=(camMode===1?3.0:camMode===2?2.1:1.30)*(1-speedN*.35);
   rider.r.visible=!first;
   if((obstacleCheck-=dt)<=0){obstacleCheck=1;if(scene.children.length!==sceneChildren){sceneChildren=scene.children.length;obstacles=collectObstacles(scene,skip);}}
   if(first){target.copy(saddle).add(V(Math.sin(heading)*.16,.77,Math.cos(heading)*.16));look.set(target.x+Math.sin(heading)*12,target.y-.45,target.z+Math.cos(heading)*12);}
   else {target.set(focus.x-Math.sin(heading)*dist+Math.cos(heading)*offset,focus.y+hte,focus.z-Math.cos(heading)*dist-Math.sin(heading)*offset);target.y=Math.max(target.y,groundHeight(target.x,target.z)+1.15);look.set(focus.x+Math.sin(heading)*lookAhead,focus.y+1.3,focus.z+Math.cos(heading)*lookAhead);
    pivot.set(focus.x,focus.y+1.55,focus.z);const room=clearPath(obstacles,pivot,target,.4);camPull=room<camPull?room:camPull+(room-camPull)*(1-Math.exp(-dt*2.2));
    target.sub(pivot).multiplyScalar(Math.max(camPull,Math.min(1,1.5/Math.max(.01,target.distanceTo(pivot))))).add(pivot);}
   if(!first){smoothDamp(camSpring,target,steady?2.6:3.6+speedN*2.4,dt);
    springPos.set(camSpring.x,camSpring.y,camSpring.z);const safe=clearPath(obstacles,pivot,springPos,.3);if(safe<1){springPos.sub(pivot).multiplyScalar(Math.max(safe,.2)).add(pivot);camSpring.x=springPos.x;camSpring.y=springPos.y;camSpring.z=springPos.z;camSpring.v.x*=.3;camSpring.v.y*=.3;camSpring.v.z*=.3;}
    camSpring.y=Math.max(camSpring.y,groundHeight(camSpring.x,camSpring.z)+.9);camera.position.set(camSpring.x,camSpring.y,camSpring.z);}
   else {camera.position.lerp(target,1-Math.exp(-dt*12));camSpring.x=camera.position.x;camSpring.y=camera.position.y;camSpring.z=camera.position.z;camSpring.v.x=camSpring.v.y=camSpring.v.z=0;}
   smoothDamp(lookSpring,look,steady?4:first?14:7.5,dt);smoothLook.set(lookSpring.x,lookSpring.y,lookSpring.z);
   trauma=Math.max(0,trauma-dt*1.7);const shake=steady?0:trauma*trauma,st=now*.001;
   if(shake>0){camera.position.x+=shake*.07*(Math.sin(st*37.1)+Math.sin(st*23.7+1.3)*.6);camera.position.y+=shake*.09*(Math.sin(st*41.3+.4)+Math.sin(st*29.9)*.5);}
   camera.lookAt(smoothLook);if(shake>0)camera.rotateZ(shake*.014*Math.sin(st*31.7+2.1));
   const fovTarget=58+(steady?3:8)*T.MathUtils.smoothstep(speedN,.55,1)-(first?4:0);fov+=(fovTarget-fov)*(1-Math.exp(-dt*2.5));if(Math.abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix();}
   guide.update(focus,camera);
   sun.target.position.set(focus.x,0,focus.z);sun.position.set(focus.x-31,39,focus.z-34);sun.target.updateMatrixWorld();
   fill.position.set(focus.x+26,20,focus.z+22);ridgeFill.position.set(focus.x+8,18,focus.z+56);
   const bond=bondFromTrust(ride.trust);
   speedText.textContent=Math.round(3.6*ride.speed);gaitText.textContent=mode==='mounted'?(ride.speed<.1?'Halted':GAITS[motionGait].name+(motionGait===1?(posting?' - rising':' - seated'):motionGait>=2?' - '+pose.lead+' lead':'')):mode==='foot'?'On foot':'Mounting';
   const cue=ride.recovering?' · Recovering':ride.stamina<25&&ride.speed>4.85?' · Ease off':ride.stamina<99.5&&ride.speed<=4.85?' · Restoring':'';
   energy.textContent=Math.round(ride.stamina)+'%'+cue;
   progress.style.accentColor=ride.stamina<25?'#ffad71':'';
   progress.value=ride.stamina;trust.value=ride.trust;comfort.value=ride.comfort;bondMeter.value=bond.level;bondLabel.textContent=bond.level+' · '+bond.label;
   unlocks.textContent='Bond unlocks: '+bond.gaits.map(i=>GAITS[i].name).join(', ')+(bond.jump?', Jump':'');
   cpText.textContent=ride.checkpoint+' / '+CHECKPOINTS.length+' trail markers';
   courseText.textContent=(ride.courseActive?'Course '+ride.courseTime.toFixed(1)+'s':'Course ready')+(ride.ribbon?' · '+ride.ribbon+' ribbon':' · no ribbon yet');
   nextText.textContent=ride.refusal?'Calm or groom after the refusal':ride.complete?'Circuit complete — free ride':mode==='foot'?'Approach the horse and press E':('Next: '+CHECKPOINTS[Math.min(ride.checkpoint,CHECKPOINTS.length-1)].name);
   if(noticeTime>0){noticeTime-=dt;if(noticeTime<=0)status.textContent='';}
   minimap();renderer.render(scene,camera);frame=requestAnimationFrame(loop);
  }
  camera.position.set(-4,4,8);frame=requestAnimationFrame(loop);
 }catch(e){close();throw e;}
 return {close};
}


// Lightweight pooled hoof dust: one Points draw call, per-particle fade through vertex alpha.
function createDust(scene,max=240){
 const pos=new Float32Array(max*3),col=new Float32Array(max*4),geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',new T.BufferAttribute(col,4).setUsage(T.DynamicDrawUsage));geo.setDrawRange(0,0);
 const size=32,px=new Uint8Array(size*size*4);for(let i=0;i<size*size;i++){const x=(i%size+.5)/size*2-1,y=((i/size|0)+.5)/size*2-1,a=Math.max(0,1-Math.hypot(x,y));px[i*4]=px[i*4+1]=px[i*4+2]=255;px[i*4+3]=Math.round(255*a*a*(3-2*a));}
 const map=new T.DataTexture(px,size,size);map.needsUpdate=true;
 const points=new T.Points(geo,new T.PointsMaterial({size:.62,map,vertexColors:true,transparent:true,depthWrite:false,sizeAttenuation:true}));points.frustumCulled=false;points.renderOrder=2;scene.add(points);
 const P=[],tan=new T.Color(0xc2a77c),grass=new T.Color(0x9c9a6c);
 function spawn(x,y,z,count,strength,heading){if(P.length>=max)return;const onTrack=trackDistance(x,z)<3.4,c=onTrack?tan:grass;if(!onTrack)count=Math.ceil(count*.45);
  for(let i=0;i<count&&P.length<max;i++){const a=Math.random()*Math.PI*2,h=(.25+Math.random()*.75)*strength,back=-(.4+Math.random()*.8)*strength;
   P.push({x:x+Math.cos(a)*.08,y:y+.03,z:z+Math.sin(a)*.08,vx:Math.cos(a)*h+Math.sin(heading)*back,vy:(.35+Math.random()*.8)*strength,vz:Math.sin(a)*h+Math.cos(heading)*back,life:0,max:.55+Math.random()*.6,r:c.r,g:c.g,b:c.b,alpha:onTrack?.5:.3});}}
 function update(dt){const drag=Math.exp(-dt*2.6);let n=0;
  for(let i=P.length-1;i>=0;i--){const q=P[i];q.life+=dt;if(q.life>=q.max){P[i]=P[P.length-1];P.pop();continue;}q.vx*=drag;q.vz*=drag;q.vy=q.vy*drag-.9*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;}
  for(const q of P){const t=q.life/q.max,fade=Math.min(1,t*6)*(1-t)*(1-t);pos[n*3]=q.x;pos[n*3+1]=q.y;pos[n*3+2]=q.z;col[n*4]=q.r;col[n*4+1]=q.g;col[n*4+2]=q.b;col[n*4+3]=q.alpha*fade;n++;}
  geo.setDrawRange(0,n);if(n){geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;}}
 return {points,spawn,update};
}
function collectObstacles(scene,skip){
 const boxes=[],box=new T.Box3(),m=new T.Matrix4();scene.updateMatrixWorld(true);
 const add=b=>{const sx=b.max.x-b.min.x,sz=b.max.z-b.min.z,sy=b.max.y-b.min.y;if(sy<.6||sx>30||sz>30||!Number.isFinite(sx))return;boxes.push({minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z});};
 (function walk(o){if(!o.visible||skip.has(o))return;if(o.isMesh&&!o.isSkinnedMesh&&o.geometry){const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
   if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);add(box.copy(g.boundingBox).applyMatrix4(m));}
   else add(box.copy(g.boundingBox).applyMatrix4(o.matrixWorld));}
  for(const c of o.children)walk(c);})(scene);
 return obstacleGrid(boxes);
}
