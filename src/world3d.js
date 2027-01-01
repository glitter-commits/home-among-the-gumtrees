import * as T from './vendor/three.module.js';
import { OrbitControls } from './vendor/controls/OrbitControls.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';
import { createGltfLoader } from './glb-loader.js'; // Draco decoder, specular-glossiness materials, loading-bar progress
import { createSky,applyWindSway,applyWaterShimmer,contactShadow,contactShadowMaterial,haloTextureMap,windTime,tickWind,createRain,createMist,createSmoke,createHoofDust } from './ride-landscape.js';
import { applyGroundDetail,eucalyptTrunkGeometry,eucalyptLeafGeometry,eucalyptMaterials,eucalyptLodGeometry,shrubGeometry,logGeometry,grassTuftGeometry,kitParts } from './bush-scenery.js';
import * as OW from './open-world.js';
import { loadHorse } from './arabian-rig.js';
import { createRider } from './horse-rig.js';
import { newRide,stepRide,GAITS,careHorse } from './ride-physics.js';
import { createMotion,advanceMotion } from './ride-motion.js';
import { fieldGuide } from './field-guide.js';
import { gaitUnlocked, jumpUnlocked, tickCare, syncBond, applySpur, calmHorse } from './horse-systems.js';

// The town explorer is one continuous open world (layout and maths in open-world.js).
// LOCATIONS keeps its old shape: each place's activity, plus the models it uses. Interiors
// (scope 'room') stream in when the player walks up to their door.
const { LOCATIONS,ZONES,TIMES } = OW;
const SEASON_NAMES=['Spring','Summer','Autumn','Winter'];
const COLORS=[{grass:0x7a844c,sky:0xc8d9bc,light:0xffe1b0,leaf:0x8a9670},{grass:0x8f8a52,sky:0xefcf9f,light:0xffdca0,leaf:0x9a9460},{grass:0x8a7a4c,sky:0xe8bda0,light:0xffca97,leaf:0xa08a58},{grass:0x6a7860,sky:0xb2c6cb,light:0xe0e9f0,leaf:0x748672}];
// Interior presets. key is window light; lamp tints the practical lights placed on each room's glowing fittings.
const INTERIORS={
 kitchen:{bg:0xb39a7f,hemiSky:0xfff0d8,hemiGround:0x6b5442,hemiI:1.35,key:0xfff0d2,keyI:2.7,keyPos:[-9,15,9],rim:0xffc990,rimI:.85,fill:0xd6e4ff,fillI:.35,fog:.011,exposure:1.1,lamp:0xffcf8f,lampI:5,glow:1.6,window:0x9cc8ff},
 lounge:{bg:0x9a8c78,hemiSky:0xffe7cc,hemiGround:0x5f4c3e,hemiI:1.2,key:0xffd9a8,keyI:2.4,keyPos:[-12,10,6],rim:0xffb070,rimI:1.1,fill:0xc4d2f0,fillI:.3,fog:.012,exposure:1.12,lamp:0xffbe78,lampI:6,glow:2,window:0xa9c8f0},
 library:{bg:0x6f6858,hemiSky:0xf1e6cf,hemiGround:0x4a3e32,hemiI:1.05,key:0xe9efff,keyI:1.9,keyPos:[10,14,7],rim:0xffc27e,rimI:.95,fill:0xb7c4dc,fillI:.3,fog:.013,exposure:1.14,lamp:0xffc77a,lampI:7,glow:2.4,window:0x9fb8e0},
 cafe:{bg:0x5f4c5a,hemiSky:0xffe3e8,hemiGround:0x3b3040,hemiI:1.2,key:0xfff1dc,keyI:2.2,keyPos:[-8,16,10],rim:0xff6fae,rimI:1.25,fill:0x5fd0c6,fillI:.55,fog:.012,exposure:1.12,lamp:0xffd2a0,lampI:6,glow:2.2,window:0xa0d8ff},
 market:{bg:0xa08f74,hemiSky:0xfff0dc,hemiGround:0x5e5040,hemiI:1.3,key:0xfff3dc,keyI:2.5,keyPos:[-10,14,8],rim:0xffc27e,rimI:.9,fill:0xcfe0f4,fillI:.35,fog:.011,exposure:1.1,lamp:0xffcc88,lampI:5.5,glow:1.8,window:0xa6cdf5}
};
const TIME_KEY='gums-3d-time';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const mat=(color,roughness=.93)=>new T.MeshStandardMaterial({color,roughness});
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function mesh(g,m,x,y,z,parent){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;}
function box(parent,x,y,z,w,h,d,color){return mesh(new T.BoxGeometry(w,h,d),typeof color==='number'?mat(color):color,x,y,z,parent);}
function sphere(parent,x,y,z,r,color,detail=1){return mesh(new T.IcosahedronGeometry(r,detail),mat(color),x,y,z,parent);}
function person(parent,shirt,hair,scale=1,skin=0xe9b78c){
 const g=new T.Group();g.scale.setScalar(scale);parent.add(g);
 const hips=box(g,0,.55,0,.4,.26,.33,0x505b62);hips.castShadow=true;
 const body=mesh(new T.CapsuleGeometry(.22,.32,3,10),mat(shirt),0,.91,0,g);body.castShadow=true;
 const head=sphere(g,0,1.43,0,.23,skin,2);head.castShadow=true;
 const h=sphere(g,0,1.52,-.045,.231,hair,2);h.scale.set(1,.75,.96);
 const armL=mesh(new T.CapsuleGeometry(.068,.36,2,8),mat(shirt),-.28,.91,0,g);
 const armR=mesh(new T.CapsuleGeometry(.068,.36,2,8),mat(shirt),.28,.91,0,g);
 const legs=[mesh(new T.CapsuleGeometry(.083,.36,2,8),mat(0x52616b),-.115,.29,0,g),mesh(new T.CapsuleGeometry(.083,.36,2,8),mat(0x52616b),.115,.29,0,g)];
 box(g,-.115,.075,.065,.18,.12,.27,0x353d36);box(g,.115,.075,.065,.18,.12,.27,0x353d36);
 for(const eye of [-.075,.075])sphere(g,eye,1.44,.204,.025,0x3b4238,0);
 const shadow=new T.Mesh(new T.PlaneGeometry(.95,.95).rotateX(-Math.PI/2),contactShadowMaterial(.5));shadow.position.y=.015;shadow.renderOrder=1;g.add(shadow);
 return {g,legs,arms:[armL,armR]};
}
function dispose(root){const geos=new Set(),mats=new Set(),tex=new Set();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){mats.add(m);for(const val of Object.values(m))if(val?.isTexture)tex.add(val);}});geos.forEach(g=>g.dispose());tex.forEach(t=>{t.dispose();if(t.source?.data?.close)t.source.data.close();});mats.forEach(m=>m.dispose());}
function ring(parent,x,y,z,color=0xf7d39b,r=.6){const o=new T.Mesh(new T.RingGeometry(r*.87,r*1.13,40),new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.renderOrder=2;parent.add(o);return o;}
// Drifting motes: pollen by day, fireflies at dusk and night. One draw call, animated entirely on the GPU.
function motes(parent,cx,cz,count,radius,height){
 const pos=[],seed=[];let s=cx*13.1+cz*7.7+count;const rnd=()=>{s=Math.sin(s*12.9898+78.233)*43758.5453;return s-Math.floor(s);};
 for(let i=0;i<count;i++){const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*radius,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;pos.push(x,height(x,z)+.35+rnd()*1.9,z);seed.push(rnd());}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('seed',new T.Float32BufferAttribute(seed,1));
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:windTime,uOpacity:{value:0},uSize:{value:60},uColor:{value:new T.Color(0xffd98a)}},
  vertexShader:'attribute float seed;uniform float uTime,uSize;varying float vPulse;\nvoid main(){vec3 p=position;p.x+=sin(uTime*.55+seed*6.3)*.42;p.y+=sin(uTime*.8+seed*12.1)*.28;p.z+=cos(uTime*.47+seed*9.2)*.42;vec4 mv=modelViewMatrix*vec4(p,1.0);vPulse=.45+.55*sin(uTime*(1.2+seed)+seed*40.0);gl_PointSize=uSize*(.7+.3*seed)/max(-mv.z,.5);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform float uOpacity;uniform vec3 uColor;varying float vPulse;\nvoid main(){float d=length(gl_PointCoord-.5);float a=(1.0-smoothstep(0.0,.5,d))*vPulse*uOpacity;if(a<.003)discard;gl_FragColor=vec4(uColor*a,a);}'});
 const points=new T.Points(g,material);points.frustumCulled=false;points.renderOrder=2;parent.add(points);return points;
}
// Glowing fittings (lantern glass, cottage windows, room lamps) share the material name "glow" in the Starborn models.
function glowClusters(model,cell){
 const buckets=new Map(),p=new T.Vector3();model.updateMatrixWorld(true);
 model.traverse(o=>{if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material],g=o.geometry,pos=g.attributes.position,idx=g.index;
  const groups=g.groups.length?g.groups:[{start:0,count:idx?idx.count:pos.count,materialIndex:0}];
  for(const gr of groups){if(mats[gr.materialIndex??0]?.name!=='glow')continue;const step=Math.max(1,Math.floor(gr.count/1500));
   for(let i=gr.start;i<gr.start+gr.count;i+=step){p.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(o.matrixWorld);const k=Math.floor(p.x/cell)+','+Math.floor(p.y/cell)+','+Math.floor(p.z/cell);let b=buckets.get(k);if(!b)buckets.set(k,b={sum:v(0,0,0),n:0,box:new T.Box3()});b.sum.add(p);b.n++;b.box.expandByPoint(p);}}});
 return [...buckets.values()].sort((a,b)=>b.n-a.n).map(b=>({pos:b.sum.divideScalar(b.n),size:b.box.getSize(v(0,0,0)).length(),n:b.n}));
}
// Interior floor: the old diorama base (plank floor and rug).
function roomFloor(group){const base=box(group,0,-.18,0,22,.34,22,0x996f52);base.receiveShadow=true;base.name='room-floor';
 for(let i=0;i<22;i++)box(group,-10.5+i,.0,0,.018,.015,22,0x8c6b53);
 box(group,0,.02,6.1,12,.025,3.3,0xbba67e);box(group,0,.037,6.1,6.5,.025,2.6,0x637d70);for(let i=0;i<6;i++)box(group,-2.65+i*1.05,.055,6.1,.035,.012,2.45,0xd0c19b);
 // a lit doormat marks the way back outside
 box(group,0,.03,9.6,2.2,.03,1.1,0x6c5a46);return base;}
// A plain procedural building shell with a real door, windows that glow at night and a sign.
function buildShell(parent,s,windowMats,glowMats){
 const g=new T.Group();g.position.set(s.x,OW.heightAt(s.x,s.z),s.z);g.rotation.y=s.facing;parent.add(g);
 const wall=mat(s.wall,.9),trim=mat(s.trim,.8),roof=mat(s.roof,.85);
 const body=box(g,0,s.h/2,0,s.w,s.h,s.d,wall);body.castShadow=body.receiveShadow=true;
 box(g,0,.12,0,s.w+.3,.24,s.d+.3,trim).receiveShadow=true;
 if(s.id==='diner'){const r=box(g,0,s.h+.18,0,s.w+.6,.36,s.d+.6,roof);r.castShadow=true;const neon=new T.MeshStandardMaterial({color:0x2c6f6a,emissive:new T.Color(0x5fe0d2),emissiveIntensity:1,name:'glow'});neon.userData.baseEmissive=1;glowMats.add(neon);box(g,0,s.h-.05,s.d/2+.02,s.w,.09,.05,neon);}
 else{const prism=new T.CylinderGeometry(1,1,s.w+.5,3,1);prism.rotateZ(Math.PI/2);const r=mesh(prism,roof,0,s.h+s.d*.18,0,g);r.scale.set(1,s.d*.36,s.d*.62);r.rotation.x=Math.PI;r.castShadow=true;}
 const door=box(g,0,1.12,s.d/2+.04,1.3,2.2,.1,0x4a3528);door.name='door';box(g,0,2.32,s.d/2+.06,1.6,.16,.14,trim);box(g,-.72,1.15,s.d/2+.06,.12,2.3,.14,trim);box(g,.72,1.15,s.d/2+.06,.12,2.3,.14,trim);
 const win=new T.MeshStandardMaterial({color:0x2a3340,roughness:.3,emissive:new T.Color(0x6d86a8),emissiveIntensity:1,name:'window'});win.userData.baseWindow=win.emissive.clone();windowMats.add(win);
 for(const x of [-s.w*.3,s.w*.3]){box(g,x,1.65,s.d/2+.03,1.5,1.1,.06,win);box(g,x,1.04,s.d/2+.08,1.7,.1,.16,trim);}
 for(const side of [-1,1])box(g,side*(s.w/2+.03),1.7,0,.06,1,1.6,win);
 const lamp=new T.MeshStandardMaterial({color:0xffe6b0,emissive:new T.Color(0xffc66e),emissiveIntensity:1.4,name:'glow'});lamp.userData.baseEmissive=1.4;glowMats.add(lamp);
 const bulb=mesh(new T.SphereGeometry(.13,12,8),lamp,.95,2.45,s.d/2+.2,g);
 if(s.sign&&typeof document!=='undefined'){const c=document.createElement('canvas');c.width=512;c.height=96;const x=c.getContext('2d');x.fillStyle='#'+s.trim.toString(16).padStart(6,'0');x.fillRect(0,0,512,96);x.fillStyle='#f6ecd2';x.font='600 52px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.fillText(s.sign,256,50);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;mesh(new T.PlaneGeometry(3.2,.6),new T.MeshStandardMaterial({map:tex,roughness:.8}),0,2.85,s.d/2+.09,g);}
 g.updateMatrixWorld(true);return {group:g,glow:bulb.getWorldPosition(v(0,0,0)),top:s.h};
}
// A ridge cairn: stacked flat stones, merged into one geometry and instanced across the highlands.
function cairnGeometry(){const parts=[];/*non-indexed parts*/let y=0;for(const [r,h] of [[.62,.34],[.5,.3],[.4,.28],[.3,.24],[.19,.2]]){const g=strip(new T.IcosahedronGeometry(1,0));g.scale(r,h*.55,r*.9);g.rotateY(y*3.1);g.translate((y%2?.05:-.04),y+h*.4,0);parts.push(g);y+=h*.82;}const m=mergeGeometries(parts);parts.forEach(p=>p.dispose());return m;}
function coloured(geometry,color){const c=new T.Color(color),n=geometry.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);geometry.setAttribute('color',new T.BufferAttribute(a,3));return geometry;}
function strip(g){for(const k of Object.keys(g.attributes))if(!['position','normal','color'].includes(k))g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();const out=g.index?g.toNonIndexed():g;if(out!==g)g.dispose();return out;} // non-indexed so parts always merge

export async function open3D({getState,saveFind,onAction,onClose,getObjective}){
 const host=document.createElement('section');host.className='world3d';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label','Explore town in 3D');
 host.innerHTML=`<div class="world3d-top"><div class="world3d-brand"><span class="world3d-leaf">✳</span><div><strong id="w3-town"></strong><small id="w3-season"></small></div></div><div class="world3d-stats" id="w3-stats"></div><button class="world3d-close" id="w3-close" aria-label="Return to family game">Back to family <span>×</span></button></div>
 <nav class="world3d-nav" aria-label="Travel to a place">${LOCATIONS.map(p=>`<button data-location="${p.id}" aria-pressed="false"><small>${p.category}</small>${p.name}</button>`).join('')}</nav>
 <div class="world3d-stage" id="w3-stage"><div id="w3-canvas"></div><div class="world3d-location"><span id="w3-kicker">WANDER & DISCOVER</span><h2 id="w3-title"></h2><p id="w3-description"></p></div><div class="world3d-hint">Click ground to walk · Drag to look · Scroll to zoom<br>WASD / arrows · Shift to jog · E to interact · T time of day<br>Horse: G groom · P hooves · F feed · Y paddock · T tack · H whistle/hitch · Q calm<br>On horseback: W/S pace · A/D steer · 1–4 gaits · Space jump · Shift spur</div><div class="world3d-loading" id="w3-load" role="status">Loading your town…</div>
 <div class="world3d-pad" aria-label="Movement controls"><button data-move="up" aria-label="Walk forward">↑</button><div><button data-move="left" aria-label="Walk left">←</button><button data-move="down" aria-label="Walk back">↓</button><button data-move="right" aria-label="Walk right">→</button></div></div>
 <div class="world3d-action"><div><small id="w3-ready">NEARBY</small><strong id="w3-action-name"></strong><p id="w3-action-note"></p></div><button id="w3-interact">Walk over</button></div></div><div class="world3d-footer"><span id="w3-memory" role="status" aria-live="polite">Wander freely. Only choosing an activity spends seasonal time.</span><div style="display:flex;gap:14px;align-items:center"><button id="w3-time" aria-label="Change time of day"></button><button id="w3-credits">Asset credits</button></div></div>`;
 document.body.append(host);
 const $=id=>host.querySelector('#'+id);
 const stage=$('w3-canvas');
 let renderer;
 try {renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});}
 catch(err){host.remove();throw new Error('WebGL could not start. The original 2D game remains available.');}
 const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.body.classList.add('exploring-3d');
 const coarse=matchMedia('(pointer: coarse)').matches,basePixelRatio=Math.min(window.devicePixelRatio||1,coarse?1.4:1.65);let qualityScale=1,slowFrames=0,quickFrames=0;
 renderer.setPixelRatio(basePixelRatio);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 stage.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','Interactive 3D world');
 const scene=new T.Scene();const camera=new T.PerspectiveCamera(50,1,.1,420);camera.position.set(-4,9,16);
 const hoofDust=createHoofDust(scene,{onTrack:(x,z)=>OW.roadDistance(x,z)<1.6});
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.1;controls.enablePan=false;
 const motion=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // Lighting rig: sky/ground hemisphere, shadowed key (sun, moon or window), warm rim from behind, cool fill.
 const sky=createSky();scene.add(sky);scene.fog=new T.FogExp2(0xc8d9bc,.005);
 const ambient=new T.HemisphereLight(0xfff1d6,0x6d6a58,1.85);scene.add(ambient);
 const sun=new T.DirectionalLight(0xffe3ae,3);sun.castShadow=true;const sm=coarse?1024:2048;sun.shadow.mapSize.set(sm,sm);Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:210});sun.shadow.bias=-.00022;sun.shadow.normalBias=.11;sun.shadow.intensity=.4;scene.add(sun,sun.target);
 const rim=new T.DirectionalLight(0xffa35c,1.5);scene.add(rim);const fill=new T.DirectionalLight(0xa7bde6,.35);scene.add(fill);
 const lamps=[0,1,2].map(()=>{const l=new T.PointLight(0xffc06a,0,9,2);l.position.set(0,-200,0);scene.add(l);return l;});
 const loader=createGltfLoader(); // compressed .glb (KHR_draco_mesh_compression); decoder is embedded in the portable build
 const raycaster=new T.Raycaster(),pointer=new T.Vector2();
 const world=new T.Group();world.name='open-world';scene.add(world);
 const terrainMat=applyGroundDetail(new T.MeshStandardMaterial({vertexColors:true,roughness:.97}),{scale:.2});
 const glowMats=new Set(),windowMats=new Set(),worldHalos=[],worldLampSpots=[],colliders=[],walkGrids=[],props=[],hotRings=new Map();
 const keys=new Set(),chunks=new Map(),modelCache=new Map();
 const guide=fieldGuide(host.querySelector('.world3d-top'),getState(),saveFind||(()=>{}), (x,z)=>{target={x,z};});
 let closed=false,frame=0,stamp=performance.now(),ready=false,mode='outside',room=null,player=null,npcs=[],target=null,transition=null,fade=0,exposure=1.1;
 // ---------- profile hooks (read by src/profile-ui.ts): plain window events, every one optional ----------
 function pfEmit(type,detail){try{window.dispatchEvent(new CustomEvent('gums:'+type,{detail}));}catch{}}
 function pfTune(){return globalThis.gumsTuning||null;}
 const pf={acc:0,phase:'',near:new Set(),jumps:-1,empty:false,last:null,residents:[],spots:null};
 function pfSpotList(){return pf.spots??=[...OW.cairnSites().map((c,i)=>({id:'cairn-'+i,x:c.x,z:c.z,r:5,remote:c.kind==='ridge'})),...LOCATIONS.filter(l=>!l.interior).map(l=>{const [x,z]=OW.placeSpot(l);return {id:l.id==='creek'?'arched_bridge':l.id,x,z,r:7,remote:l.zone!=='village'};}),...OW.LANDMARK_SPOTS.filter(l=>!l.room).map(l=>({id:l.id,x:l.x,z:l.z,r:3,remote:false})),{id:'paddock',x:OW.HORSE_HOME.x,z:OW.HORSE_HOME.z,r:5,remote:false}];}
 function pfSample(dt){
  pf.acc+=dt;if(pf.acc<.25)return;const step=pf.acc;pf.acc=0;
  const ph=OW.timeAt(hour).id;if(ph!==pf.phase){pf.phase=ph;pfEmit('time',{phase:ph});}
  const g=player.g.position,r=horse.ride,riding=horse.state==='mounted';pf.last??=g.clone();
  const speed=riding?r.speed:Math.min(12,Math.hypot(g.x-pf.last.x,g.z-pf.last.z)/step);pf.last.copy(g);
  pfEmit('ride',{speed,gait:riding?r.gait:0,stamina:r.stamina/100,turnRate:riding?r.turn:0,slope:riding?r.grade:0,onTrail:OW.roadDistance(g.x,g.z)<2,mounted:riding,x:g.x,z:g.z});
  if(pf.jumps>=0&&r.jumps>pf.jumps)pfEmit('ride-event',{type:'jump'});pf.jumps=r.jumps;
  const empty=riding&&r.stamina<3;if(empty&&!pf.empty)pfEmit('ride-event',{type:'stamina-empty'});pf.empty=empty;
  for(const sp of pfSpotList()){const d=Math.hypot(g.x-sp.x,g.z-sp.z);if(d<sp.r&&!pf.near.has(sp.id)){pf.near.add(sp.id);pfEmit('landmark',{id:sp.id,kind:'near',remote:sp.remote});}else if(d>sp.r*2)pf.near.delete(sp.id);}
  for(const n of pf.residents){if(n.room!=='world')continue;const d=Math.hypot(g.x-n.x,g.z-n.z);if(d<2.6&&!pf.near.has(n.key)){pf.near.add(n.key);pfEmit('landmark',{id:n.key,kind:'near'});}else if(d>6)pf.near.delete(n.key);}
 }
 // Steady auto-trail tracking for calm riders: a gentle pull along the nearest road when the reins are soft.
 function pfTrailSteer(r,steer,fwd){const a=pfTune()?.horse?.trailAssist||0;if(!a||!fwd||Math.abs(steer)>.05)return 0;let best=null,bd=6;for(const road of OW.ROADS){const P=road.pts;for(let i=1;i<P.length;i++){const d=OW.segmentDistance(r.x,r.z,P[i-1],P[i])-road.w;if(d<bd){bd=d;best=[P[i-1],P[i]];}}}if(!best)return 0;
  const wrap=a=>((a+Math.PI*3)%(Math.PI*2))-Math.PI;let h=Math.atan2(best[1][0]-best[0][0],best[1][1]-best[0][1]);if(Math.abs(wrap(h-r.heading))>Math.PI/2)h+=Math.PI;const diff=wrap(h-r.heading);return Math.abs(diff)>1.1?0:clamp(diff*2,-1,1)*a;}
 function pfPat(){if(!horse.obj)return false;const r=horse.ride,p=player.g.position,close=horse.state==='foot'?Math.hypot(p.x-r.x,p.z-r.z)<3:horse.state==='mounted'&&r.speed<.3;if(!close)return false;const res=careHorse(r,'groom');$('w3-memory').textContent=res.ok?'You give the Arabian a long rub down her neck. She leans into your hand.':res.text;if(res.ok)pfEmit('ride-event',{type:'pat'});return true;}
 function pfNameTag(name){const c=document.createElement('canvas');c.width=256;c.height=56;const x=c.getContext('2d');x.font='600 26px "DM Sans",Arial,sans-serif';const w=Math.min(250,x.measureText(name).width+28);x.fillStyle='rgba(24,30,32,.72)';x.beginPath();x.roundRect?.((256-w)/2,6,w,44,22);x.fill();x.fillStyle='#f3ead6';x.textAlign='center';x.textBaseline='middle';x.fillText(name,128,29);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const sp=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sp.scale.set(2.1,.46,1);sp.position.y=2.2;return sp;}
 function pfPlaceResidents(loc,parent,height,blockers){for(const r of globalThis.gumsProfileApi?.residents||[]){if(r.spot.location!==loc)continue;const {x,z}=r.spot,a=person(parent,r.spot.shirt,r.spot.hair,1);a.g.position.set(x,height(x,z),z);a.g.rotation.y=loc==='world'?Math.atan2(-x,-z):Math.atan2(-x,7.8-z);a.g.add(pfNameTag(r.name.split(' ').slice(0,-1).join(' ')||r.name));
  pf.residents.push({key:'resident:'+r.id,x,z,room:loc});if(loc==='world')colliders.push({circle:true,x,z,r:.35});else blockers?.push({x,z,rx:.35,rz:.35});}}
 function pfAddMirror(r){const g=new T.Group(),frame=new T.MeshStandardMaterial({color:0x5a3d28,roughness:.55}),glass=new T.MeshStandardMaterial({color:0xd5dee2,metalness:.85,roughness:.07,emissive:new T.Color(0x2a3a4a),emissiveIntensity:.35});
  const f=new T.Mesh(new T.BoxGeometry(.12,2.1,1.05),frame);f.position.y=1.15;const m=new T.Mesh(new T.PlaneGeometry(.86,1.86),glass);m.position.set(.065,1.15,0);m.rotation.y=Math.PI/2;const foot=new T.Mesh(new T.BoxGeometry(.5,.08,1.1),frame);foot.position.y=.04;
  for(const o of [f,m,foot]){o.castShadow=true;o.receiveShadow=true;g.add(o);}g.position.set(-3.1,0,2.0);r.group.add(g);r.blockers.push({x:-3.1,z:2.0,rx:.3,rz:.6});r.mirror={x:-2.3,z:2.0};}

 let season=getState().season,col=COLORS[season],hour=6,hourTarget=null,weather={clear:1,mist:0,rain:0},weatherLabel='Clear',zone=null,nearest=null,travelled=0,lastPos=v(0,0,0),objectiveId=null;
 try{const saved=TIMES.find(t=>t.id===localStorage.getItem(TIME_KEY));hour=(saved??TIMES[2]).hour;}catch{hour=TIMES[2].hour;}
 const tmpColor=new T.Color(),tmpColor2=new T.Color(),warmWindow=new T.Color(0xffc477),nightWindow=new T.Color(0x1c2a4a),grey=new T.Color(0x9aa2a8);
 // ---------- terrain chunks with three LOD levels, skirts, and per-chunk instanced scatter ----------
 const pal={dry:new T.Color(),lush:new T.Color(),pine:new T.Color(0x5b6a48),rock:new T.Color(0x8e8b82),bank:new T.Color(0x8a7a5e),road:new T.Color(0x9a5530),outback:new T.Color(0xb69a68)};
 function setPalette(){const g=new T.Color(col.grass);pal.grass=g;pal.dry.copy(g).offsetHSL(.02,-.08,.06);pal.lush.copy(g).offsetHSL(-.01,.05,-.07);}
 setPalette();
 function terrainGeometry(ix,iz,segments){
  const {ox,oz,n,step,heights}=OW.chunkGrid(ix,iz,segments),count=n*n,skirt=4*(n-1),pos=new Float32Array((count+skirt)*3),nor=new Float32Array((count+skirt)*3),colr=new Float32Array((count+skirt)*3),c=new T.Color();
  const H=(i,j)=>i>=0&&j>=0&&i<n&&j<n?heights[j*n+i]:OW.heightAt(ox+i*step,oz+j*step);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,x=ox+i*step,z=oz+j*step,y=heights[k],dx=(H(i+1,j)-H(i-1,j))/(2*step),dz=(H(i,j+1)-H(i,j-1))/(2*step),l=Math.hypot(dx,1,dz);
   pos.set([x,y,z],k*3);nor.set([-dx/l,1/l,-dz/l],k*3);const p=OW.groundPaint(x,z,Math.hypot(dx,dz),y);
   c.copy(pal.grass).lerp(p.noise>0?pal.dry:pal.lush,Math.min(1,Math.abs(p.noise)*1.05)).lerp(pal.pine,p.pine*.34).lerp(pal.outback,Math.min(1,p.dry*.85+.18)).lerp(pal.rock,Math.min(1,p.rock+.22*p.pine)).lerp(pal.bank,p.bank).lerp(new T.Color(0x5a422c),(p.litter||0)*.62).lerp(pal.road,Math.min(1,p.road*1.08));c.toArray(colr,k*3);}
  const border=[];for(let i=0;i<n-1;i++)border.push(i);for(let j=0;j<n-1;j++)border.push(j*n+n-1);for(let i=n-1;i>0;i--)border.push((n-1)*n+i);for(let j=n-1;j>0;j--)border.push(j*n);
  border.forEach((b,s)=>{const k=count+s;pos.set([pos[b*3],pos[b*3+1]-3,pos[b*3+2]],k*3);nor.set(nor.subarray(b*3,b*3+3),k*3);colr.set(colr.subarray(b*3,b*3+3),k*3);});
  const idx=[];for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i,b=a+1,d=a+n,e=d+1;idx.push(a,d,b,b,d,e);}
  border.forEach((b,s)=>{const nb=border[(s+1)%border.length],k=count+s,nk=count+(s+1)%border.length;idx.push(b,k,nb,nb,k,nk,b,nb,k,nb,nk,k);}); // both windings: skirts hide LOD cracks from any angle
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(colr,3));g.setIndex(idx);g.computeBoundingSphere();return g;
 }
 // Shared scatter resources, filled once the tree, rock and lantern models load.
 const scatterRes={pine:null,rock:null,lantern:null,kit:null};
 const gumParts=eucalyptMaterials();applyWindSway(gumParts.leaf,{base:-.2,scale:.7,amp:.07,speed:.85});
 const gumTrunk=eucalyptTrunkGeometry(),gumCrown=eucalyptLeafGeometry(),gumTrunkMat=gumParts.trunk,gumCrownMat=gumParts.leaf;
 const loMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});
 const pineLo=mergeGeometries([coloured(strip(new T.ConeGeometry(1.9,7,7).translate(0,5.2,0)),0x45583c),coloured(strip(new T.CylinderGeometry(.18,.26,2,5).translate(0,1,0)),0x6a5240)]);
 const gumLo=eucalyptLodGeometry();
 const shrubGeo=shrubGeometry(),logGeo=logGeometry(),shrubMat=applyWindSway(mat(0x6d7a50),{base:0,scale:1.3,amp:.05,speed:1.05}),logMat=mat(0x6a543c);
 const rockLo=coloured(strip(new T.IcosahedronGeometry(1,0).scale(1.4,.7,1.2).translate(0,.3,0)),0x8a877e);
 const tuftGeo=grassTuftGeometry(),tuftMat=applyWindSway(mat(0xffffff),{base:0,scale:2.4,amp:.06,speed:1.4});
 tuftMat.side=T.DoubleSide;
 const blobGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),blobMat=contactShadowMaterial(.36);
 const dummy=new T.Object3D();
 function instanced(geometry,material,items,place,{cast=false,receive=true,colors=null}={}){
  if(!items.length)return new T.Object3D();
  if(!geometry.boundingSphere)geometry.computeBoundingSphere();
  const m=new T.InstancedMesh(geometry,material,items.length);m.count=items.length;items.forEach((it,i)=>{place(it,dummy);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(colors)m.setColorAt(i,tmpColor.set(colors(it,i)));});m.castShadow=cast;m.receiveShadow=receive;m.computeBoundingSphere();return m;
 }
 const placeTree=([x,y,z,s,yaw],o)=>{o.position.set(x,y-.12,z);o.rotation.set(0,yaw,0);o.scale.setScalar(s);};
 function buildScatter(c,band){
  const data=c.data??=OW.chunkScatter(c.ix,c.iz),g=new T.Group();
  if(band==='hi'){
   if(scatterRes.pine)for(const part of scatterRes.pine)g.add(instanced(part.geometry,part.material,data.pine,placeTree,{cast:true}));
   g.add(instanced(gumTrunk,gumTrunkMat,data.gum,([x,y,z,s,yaw],o)=>{o.position.set(x,y-.08,z);o.rotation.set(0,yaw,0);o.scale.set(s*1.4,8.1*s,s*1.4);},{cast:true}));
   const crowns=instanced(gumCrown,gumCrownMat,data.gum,([x,y,z,s,yaw],o)=>{o.position.set(x,y+4.7*s,z);o.rotation.set(0,yaw,0);o.scale.setScalar(1.42*s);},{cast:false,receive:false,colors:(it,i)=>i%3===0?0xe4edd0:i%3===1?0xd2dcba:0xf0f4e2});g.add(crowns);
   if(scatterRes.kit){
    for(const [i,name] of ['rock_a','rock_b','rock_c'].entries()){const part=scatterRes.kit[name],items=data.rock.filter((_,n)=>n%3===i);if(part&&items.length)g.add(instanced(part.geometry,part.material,items,([x,y,z,s,yaw],o)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,0);o.scale.setScalar(.85+s*.55);},{cast:true}));}
    for(const [i,name] of ['bush_a','bush_b'].entries()){const part=scatterRes.kit[name],items=(data.shrub||[]).filter((_,n)=>n%2===i);if(part&&items.length)g.add(instanced(part.geometry,part.material,items,([x,y,z,s,yaw],o)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,0);o.scale.setScalar(.9+s*.4);},{cast:true}));}
   }else{
    if(scatterRes.rock)for(const part of scatterRes.rock)g.add(instanced(part.geometry,part.material,data.rock,([x,y,z,s,yaw],o)=>{o.position.set(x,y-.15*s,z);o.rotation.set(0,yaw,0);o.scale.setScalar(s);},{cast:true}));
    g.add(instanced(shrubGeo,shrubMat,data.shrub||[],([x,y,z,s,yaw],o)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,0);o.scale.setScalar(s);},{cast:true}));
   }
   g.add(instanced(logGeo,logMat,data.log||[],([x,y,z,s,yaw],o)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,0);o.scale.setScalar(s);},{cast:true}));
   const blobs=[...data.pine.map(t=>[t,3.3]),...data.gum.map(t=>[t,3.8]),...data.rock.map(t=>[t,3.4])];
   const b=instanced(blobGeo,blobMat,blobs,([[x,y,z,s],w],o)=>{o.position.set(x,y+.05,z);o.rotation.set(0,0,0);o.scale.set(w*s,1,w*s);},{receive:false});b.renderOrder=1;g.add(b);
  }else if(band==='lo'){
   g.add(instanced(pineLo,loMat,data.pine,placeTree));g.add(instanced(gumLo,loMat,data.gum,placeTree));g.add(instanced(rockLo,loMat,data.rock,([x,y,z,s,yaw],o)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,0);o.scale.setScalar(s);}));
  }else if(scatterRes.kit){
   const tuftItems=data.grass.filter((_,n)=>n%3!==0);g.add(instanced(tuftGeo,tuftMat,tuftItems,([x,y,z,s,yaw],o)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,(s-1.1)*.3);o.scale.set(s*1.3,s*1.6,s*1.3);},{cast:false,colors:(t,i)=>i%4===0?0xd6c281:col.grass}));
   for(const [i,name] of ['grass_a','grass_b'].entries()){const part=scatterRes.kit[name],items=data.grass.filter((_,n)=>n%6===i);if(part&&items.length)g.add(instanced(part.geometry,part.material,items,([x,y,z,s,yaw],o)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,0);o.scale.setScalar(.85+s*.45);},{cast:false}));}
  }else g.add(instanced(tuftGeo,tuftMat,data.grass,([x,y,z,s,yaw],o)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,(s-1.1)*.3);o.scale.set(s*1.3,s*1.6,s*1.3);},{colors:(t,i)=>i%4===0?0xd6c281:col.grass}));
  g.name='scatter-'+band;world.add(g);return g;
 }
 function chunkRecord(ix,iz){const k=OW.chunkKey(ix,iz);let c=chunks.get(k);if(!c){c={ix,iz,key:k,lods:[null,null,null],level:-1,bands:{hi:null,lo:null,grass:null},data:null};chunks.set(k,c);}return c;}
 function dropChunk(c){for(const m of c.lods)if(m){world.remove(m);m.geometry.dispose();}for(const b of Object.values(c.bands))if(b){world.remove(b);b.traverse(o=>{if(o.isInstancedMesh)o.dispose();});}chunks.delete(c.key);}
 const focus=v(0,0,0);let streamBudget=0,chunkStats={near:0,mid:0,far:0,instances:0};
 // Called every few frames: picks each chunk's LOD from its distance to the player, builds what is missing within a time budget, drops far chunks.
 function updateChunks(budgetMs){
  const t0=performance.now(),[cx,cz]=OW.chunkOf(focus.x,focus.z),R=Math.ceil(OW.STREAM.build/OW.WORLD.chunk)+1,todo=[];
  for(let iz=Math.max(0,cz-R);iz<=Math.min(OW.CHUNKS_PER_SIDE-1,cz+R);iz++)for(let ix=Math.max(0,cx-R);ix<=Math.min(OW.CHUNKS_PER_SIDE-1,cx+R);ix++){const d=OW.chunkDistance(ix,iz,focus.x,focus.z);if(d<=OW.STREAM.build)todo.push([d,ix,iz]);}
  todo.sort((a,b)=>a[0]-b[0]);const stats={near:0,mid:0,far:0,instances:0};
  for(const [d,ix,iz] of todo){const c=chunkRecord(ix,iz),level=OW.lodFor(d);
   if(level>=0&&!c.lods[level]&&performance.now()-t0<budgetMs){const m=new T.Mesh(terrainGeometry(ix,iz,OW.LOD_BANDS[level].segments),terrainMat);m.receiveShadow=true;m.castShadow=false;m.name='terrain';m.userData.chunk=c.key;world.add(m);c.lods[level]=m;}
   let shown=c.lods[level]?level:c.lods.findIndex(Boolean);c.lods.forEach((m,i)=>{if(m)m.visible=i===shown;});c.level=shown;if(shown>=0)stats[['near','mid','far'][shown]]++;
   const want={hi:d<OW.STREAM.scatterNear,lo:d>=OW.STREAM.scatterNear-6&&d<OW.STREAM.scatterMid,grass:d<OW.STREAM.grass};
   for(const band of ['hi','lo','grass']){if(want[band]&&!c.bands[band]&&performance.now()-t0<budgetMs)c.bands[band]=buildScatter(c,band);if(c.bands[band])c.bands[band].visible=want[band]&&!(band==='lo'&&want.hi&&c.bands.hi);}
   if(c.bands.hi?.visible)c.bands.hi.children.forEach(m=>stats.instances+=m.count||0);if(c.bands.lo?.visible)c.bands.lo.children.forEach(m=>stats.instances+=m.count||0);}
  for(const c of [...chunks.values()])if(OW.chunkDistance(c.ix,c.iz,focus.x,focus.z)>OW.STREAM.drop)dropChunk(c);
  for(const p of props)p.object.visible=Math.hypot(p.x-focus.x,p.z-focus.z)<p.cull;
  chunkStats=stats;return todo.every(([d,ix,iz])=>{const c=chunks.get(OW.chunkKey(ix,iz));const l=OW.lodFor(d);return c&&c.lods[l];});
 }
 // ---------- river, bridge deck and walking ----------
 function buildRiver(){
  const pts=OW.RIVER.pts,left=[],right=[],w=OW.RIVER.half*1.5;
  for(let i=1;i<pts.length;i++){const [a,b]=[pts[i-1],pts[i]],L=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.ceil(L/5);for(let s=i===1?0:1;s<=steps;s++){const t=s/steps,x=lerp(a[0],b[0],t),z=lerp(a[1],b[1],t),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L,y=OW.riverY(z)-.25;left.push(x+nx*w,y,z+nz*w);right.push(x-nx*w,y,z-nz*w);}}
  const n=left.length/3,pos=new Float32Array(n*6),idx=[];for(let i=0;i<n;i++){pos.set(left.slice(i*3,i*3+3),i*6);pos.set(right.slice(i*3,i*3+3),i*6+3);if(i<n-1){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({color:0x5d8f99,roughness:.12,metalness:.15,transparent:true,opacity:.9});applyWaterShimmer(m,{scale:1.4,amp:.36});
  const water=new T.Mesh(g,m);water.receiveShadow=true;water.name='river';world.add(water);return water;
 }
 function buildWalkGrid(model,bounds){
  const nx=26,nz=10,grid={minX:bounds.min.x,maxX:bounds.max.x,minZ:bounds.min.z,maxZ:bounds.max.z,nx,nz,h:new Float32Array(nx*nz).fill(NaN)},ray=new T.Raycaster(),down=v(0,-1,0),n=new T.Vector3();
  model.updateMatrixWorld(true);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=lerp(grid.minX,grid.maxX,(i+.5)/nx),z=lerp(grid.minZ,grid.maxZ,(j+.5)/nz);ray.set(v(x,bounds.max.y+1,z),down);
   for(const hit of ray.intersectObject(model,true)){if(!hit.face)continue;n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);if(n.y>.6&&hit.point.y<bounds.min.y+(bounds.max.y-bounds.min.y)*.8){grid.h[i*nz+j]=hit.point.y;break;}}}
  walkGrids.push(grid);
 }
 function walkHeight(x,z){let best=-Infinity;for(const g of walkGrids){if(x<g.minX||x>g.maxX||z<g.minZ||z>g.maxZ)continue;const i=clamp(Math.floor((x-g.minX)/(g.maxX-g.minX)*g.nx),0,g.nx-1),j=clamp(Math.floor((z-g.minZ)/(g.maxZ-g.minZ)*g.nz),0,g.nz-1),h=g.h[i*g.nz+j];if(Number.isFinite(h))best=Math.max(best,h);}return best;}
 const groundAt=(x,z)=>Math.max(OW.heightAt(x,z),walkHeight(x,z));
 function blockedOutside(x,z,pad=.3){
  if(Math.abs(x)>OW.WORLD.walk||Math.abs(z)>OW.WORLD.walk||Math.hypot(x,z)>OW.WORLD.walk*1.12)return 'The bush gets too thick out here.';
  if(OW.inWater(x,z)&&!Number.isFinite(walkHeight(x,z)))return 'The creek is too deep here. Use the bridge.';
  for(const c of colliders)if(c.circle?Math.hypot(x-c.x,z-c.z)<c.r+pad:Math.abs(x-c.x)<c.hx+pad&&Math.abs(z-c.z)<c.hz+pad)return c.text||'';
  if(OW.slopeAt(x,z)>1.15&&!Number.isFinite(walkHeight(x,z)))return 'Too steep to climb here.';
  return null;
 }
 // ---------- models: cache, placement and processing ----------
 function loadModel(name){let p=modelCache.get(name);if(!p){p=new Promise(resolve=>loader.load(globalThis.GUMS_ASSET_URLS?.[name]||'./assets/'+name,g=>resolve(g.scene),undefined,()=>resolve(null)));modelCache.set(name,p);}return p;}
 function processModel(model,name){
  let hasGlow=false;model.traverse(o=>{if(!o.isMesh)return;o.geometry.computeBoundingBox();const gb=o.geometry.boundingBox,gh=Math.max(gb.max.y-gb.min.y,1e-4);
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(m.name==='glow'){m.userData.baseEmissive??=(m.emissiveIntensity||1);glowMats.add(m);hasGlow=true;}
    else if(m.name==='window'){m.userData.baseWindow??=m.emissive.clone();windowMats.add(m);}
    else if(m.name==='water')applyWaterShimmer(m,{scale:7,amp:.28,speed:.8});
    if(name==='tree_pine.glb')applyWindSway(m,{base:gb.min.y+gh*.22,scale:1/(gh*.78),amp:gh*.035,speed:.9});
    else if(m.name==='foliage'&&(name==='raised_bed.glb'||name==='rock_cluster.glb'))applyWindSway(m,{base:gb.min.y,scale:1/gh,amp:gh*.018,speed:1.3});}});
  return hasGlow;
 }
 function addGlow(model,width,parent,halos,spots,interior){
  const clusters=glowClusters(model,clamp(width*.15,.35,1.6)).slice(0,interior?4:6),total=clusters.reduce((a,c)=>a+c.n,0)||1;
  for(const c of clusters){const s=new T.Sprite(new T.SpriteMaterial({map:haloTextureMap(),color:0xffc06a,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:0}));s.position.copy(c.pos);s.scale.setScalar(clamp(c.size*2.2,.6,interior?1.6:2.8));s.userData.weight=clamp(.55+c.n/total,.55,1);s.renderOrder=3;parent.add(s);halos.push(s);spots.push(c);}
 }
 // Normalise a GLB into instancing parts: geometry baked into a unit pose (base at y=0) of the given width or height.
 function templateParts(scene,{width=0,height=0}){
  const root=scene.clone(true);root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(root),size=b.getSize(v(0,0,0)),c=b.getCenter(v(0,0,0));
  const k=height?height/size.y:width/Math.max(size.x,size.z),fix=new T.Matrix4().makeScale(k,k,k).multiply(new T.Matrix4().makeTranslation(-c.x,-b.min.y,-c.z)),parts=[];
  root.traverse(o=>{if(o.isMesh)parts.push({geometry:o.geometry.clone().applyMatrix4(fix.clone().multiply(o.matrixWorld)),material:o.material});});return parts;
 }
 async function placeModel([name,lx,lz,width,rotation,snap],loc,parent,{interior=false,halos=worldHalos,spots=worldLampSpots,blockers=null}={}){
  const src=await loadModel(name);if(closed)return null;
  const [x,z]=interior?[lx,lz]:OW.worldPos(loc,lx,lz);
  if(!src){const fb=box(parent,x,(interior?0:OW.heightAt(x,z))+.65,z,Math.min(width,3),1.2,Math.min(width,3),0xc2a181);fb.castShadow=true;return null;}
  const model=src.clone(true);model.rotation.y=rotation;model.updateMatrixWorld(true);
  const original=new T.Box3().setFromObject(model),size=original.getSize(v(0,0,0));if(!Number.isFinite(size.x)||Math.max(size.x,size.z)<.0001)return null;
  model.scale.setScalar(width/Math.max(size.x,size.z));model.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(model),center=bounds.getCenter(v(0,0,0)),fit=bounds.getSize(v(0,0,0)),minX=x-fit.x/2,maxX=x+fit.x/2,minZ=z-fit.z/2,maxZ=z+fit.z/2,height=interior?()=>0:OW.heightAt;
  // Snap to the terrain: rest on the lowest point under the footprint (sinking slightly) so no edge floats; a span rests on both banks.
  let base=Infinity;
  if(snap==='ends'){const alongX=fit.x>fit.z;for(const end of [0,1])for(let k=0;k<=4;k++){const a=lerp(.08,.92,k/4),px=alongX?lerp(minX,maxX,end?.97:.03):lerp(minX,maxX,a),pz=alongX?lerp(minZ,maxZ,a):lerp(minZ,maxZ,end?.97:.03);base=Math.min(base,height(px,pz));}base-=.02;}
  else{for(let i=0;i<=4;i++)for(let j=0;j<=4;j++)base=Math.min(base,height(lerp(minX,maxX,i/4),lerp(minZ,maxZ,j/4)));base-=Math.min(.06,fit.y*.012);}
  model.position.set(x-center.x,base-bounds.min.y,z-center.z);
  let count=0;model.traverse(o=>{if(o.isMesh)count++;});model.traverse(o=>{if(o.isMesh){o.castShadow=count<100;o.receiveShadow=true;}});
  const hasGlow=processModel(model,name);parent.add(model);model.updateMatrixWorld(true);
  const isRoom=/^(room_|stage_|free_quick)/.test(name);
  if(!isRoom)contactShadow(parent,x,z,fit.x*(name==='tree_pine.glb'?.75:1.08),fit.z*(name==='tree_pine.glb'?.75:1.08),{height,opacity:snap==='ends'?.32:name==='tree_pine.glb'?.4:.55,lift:.025});
  if(snap==='ends')buildWalkGrid(model,new T.Box3().setFromObject(model));
  if(hasGlow)addGlow(model,width,parent,halos,spots,interior);
  if(interior){if(width>=3.3&&z>-10)blockers?.push({x,z,rx:Math.min(width*.45,4.5),rz:Math.min(width*.36,3.6)});}
  else{
   if(name==='free_quick_terrain_test.glb')colliders.push({circle:true,x,z,r:width*.36,text:'The granite summit is too sheer to climb.'});
   else if(name==='rock_cluster.glb'&&width>5)colliders.push({circle:true,x,z,r:width*.28,text:'The granite is too rough to climb.'});
   else if(snap!=='ends'&&!/lantern_post/.test(name)&&width>=1.2)colliders.push({x,z,hx:fit.x*.46,hz:fit.z*.46});
   props.push({object:model,x,z,cull:name==='free_quick_terrain_test.glb'?999:OW.STREAM.props*clamp(width/4,.35,1.4),name,bounds:new T.Box3().setFromObject(model)});
  }
  return model;
 }
 // ---------- interiors, streamed in as the player nears each door ----------
 const rooms=new Map();
 function roomFor(id){let r=rooms.get(id);if(r)return r;const loc=OW.locationById(id),group=new T.Group();group.visible=false;group.name='room-'+id;scene.add(group);
  r={id,loc,group,halos:[],spots:[],blockers:[],ready:false,promise:null,hotRing:null,exitRing:null,motes:null};rooms.set(id,r);
  pfPlaceResidents(id,group,()=>0,r.blockers);if(id==='library')pfAddMirror(r); // profile hook
  return r;}
 function streamRoom(id){const r=roomFor(id);if(r.promise)return r.promise;
  roomFloor(r.group);r.hotRing=ring(r.group,r.loc.hot[0],r.loc.id==='cafe'?.06:.3,r.loc.hot[1]);r.exitRing=ring(r.group,0,.07,9.6,0xbfe0ff,.7);
  for(const l of OW.LANDMARK_SPOTS)if(l.room===id)r.landmark={...l,ring:ring(r.group,l.hot[0],.08,l.hot[1],0x9fd6c4,.45)};
  r.motes=motes(r.group,0,1.5,24,4.5,()=>0);
  r.promise=Promise.all(OW.roomModels(r.loc).map(m=>placeModel(m,r.loc,r.group,{interior:true,halos:r.halos,spots:r.spots,blockers:r.blockers}))).then(()=>{r.ready=true;return r;});return r.promise;}
 // ---------- the player, family, horse ----------
 const playerRoot=new T.Group();scene.add(playerRoot);
 player=person(playerRoot,0xb77780,0x493b34,1);player.g.position.set(OW.SPAWN.x,OW.heightAt(OW.SPAWN.x,OW.SPAWN.z),OW.SPAWN.z);player.g.rotation.y=OW.SPAWN.heading;let heading=OW.SPAWN.heading;
 const horse={obj:null,rider:null,ride:newRide(),motion:createMotion(),state:'foot',t:0,from:v(0,0,0),gait:1,steer:0,phase:0,loading:false,spookClock:8};
 Object.assign(horse.ride,{x:OW.HORSE_HOME.x,z:OW.HORSE_HOME.z,heading:OW.HORSE_HOME.heading,gait:1});
 const hitchPosts=[[OW.HORSE_HOME.x+2.4,OW.HORSE_HOME.z-1.6],[OW.HORSE_HOME.x-2.8,OW.HORSE_HOME.z+1.8]].map(([x,z])=>{
  const post=new T.Group();post.position.set(x,groundAt(x,z),z);world.add(post);
  box(post,0x70553a,0,.72,0,.14,1.44,.14);box(post,0xe5d9ad,0,1.38,0,.42,.08,.08);
  colliders.push({circle:true,x,z,r:.35});return {x,z};
 });
 const nearHitch=()=>{const p=horse.state==='foot'?player.g.position:horse.ride;return hitchPosts.some(h=>Math.hypot(p.x-h.x,p.z-h.z)<2.6);};
 async function ensureHorse(){if(horse.obj||horse.loading)return;horse.loading=true;try{const h=await loadHorse(world);if(closed){return;}horse.obj=h;horse.rider=createRider(world);horse.rider.r.visible=false;h.root.traverse(o=>{if(o.isMesh)o.castShadow=true;});
  contactShadow(world,OW.HORSE_HOME.x,OW.HORSE_HOME.z,3.4,2.2,{height:OW.heightAt,opacity:.3});}catch(err){horse.loading=false;console.error(err);$('w3-memory').textContent='The textured Arabian could not load.';}}
 const rideWorld={...OW.RIDE_WORLD,blocked:(x,z)=>!!blockedOutside(x,z,.9),blockedText:'Steer around that.'};
 // ---------- wayfinding: cairns, road lanterns, chimney and beacon smoke ----------
 const rain=createRain(),mist=createMist();scene.add(rain.object,mist.object);
 const chimneys=[];const beacon=createSmoke(30,{height:30,life:11,size:2.8,color:0xe8e2d8});scene.add(beacon.object);beacon.set(0);
 const beaconLamp=new T.Sprite(new T.SpriteMaterial({map:haloTextureMap(),color:0xffb35c,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:0}));beaconLamp.scale.setScalar(2.2);world.add(beaconLamp);
 function buildWayfinding(){
  const sites=OW.cairnSites(),stone=new T.MeshStandardMaterial({color:0x9c968a,roughness:.95,flatShading:true});
  const cairns=instanced(cairnGeometry(),stone,sites,(s,o)=>{o.position.set(s.x,s.y-.05,s.z);o.rotation.set(0,s.x*.37,0);o.scale.setScalar(s.kind==='ridge'?1.6:1.15);},{cast:true});cairns.name='cairns';world.add(cairns);
  const blobs=instanced(blobGeo,blobMat,sites,(s,o)=>{o.position.set(s.x,s.y+.05,s.z);o.rotation.set(0,0,0);o.scale.set(2.4,1,2.4);},{receive:false});blobs.renderOrder=1;world.add(blobs);
  for(const s of sites)colliders.push({circle:true,x:s.x,z:s.z,r:.9});
 }
 function buildLanterns(){
  if(!scatterRes.lantern)return;const sites=OW.lanternSites();
  for(const part of scatterRes.lantern){const m=instanced(part.geometry,part.material,sites,(s,o)=>{o.position.set(s.x,s.y-.04,s.z);o.rotation.set(0,s.yaw,0);o.scale.setScalar(1);},{cast:true});m.name='road-lanterns';world.add(m);}
  const glowLocal=scatterRes.lanternGlow;for(const s of sites){colliders.push({circle:true,x:s.x,z:s.z,r:.35});if(!glowLocal)continue;const p=glowLocal.clone().applyAxisAngle(v(0,1,0),s.yaw).add(v(s.x,s.y,s.z));const h=new T.Sprite(new T.SpriteMaterial({map:haloTextureMap(),color:0xffc06a,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:0}));h.position.copy(p);h.scale.setScalar(1.6);h.userData.weight=1;h.renderOrder=3;world.add(h);worldHalos.push(h);worldLampSpots.push({pos:p,n:30});}
 }
 // ---------- lighting: time of day blended with the local weather ----------
 const outdoorExtras=[sky,rain.object,mist.object,beacon.object];
 function applyLighting(){
  const time=OW.timeAt(hour),night=time.night,atm=OW.weatherAtmosphere(weather),interior=room&&mode==='inside'?INTERIORS[room.id]:null;
  let lampColor,lampI,haloI,glowI,motesI;
  if(interior){
   const bg=new T.Color(interior.bg).multiplyScalar(1-.45*night);scene.background=bg;scene.fog.color.copy(bg);scene.fog.density=interior.fog;
   ambient.color.set(interior.hemiSky);ambient.groundColor.set(interior.hemiGround);ambient.intensity=interior.hemiI*(1-.3*night);
   sun.position.set(...interior.keyPos);sun.target.position.set(0,0,0);sun.color.set(interior.key).lerp(tmpColor.set(0x9fb4e0),night);sun.intensity=interior.keyI*(1-.78*night);sun.shadow.radius=3;
   rim.position.set(9,7,-20);rim.color.set(interior.rim);rim.intensity=interior.rimI;fill.position.set(18,10,22);fill.color.set(interior.fill);fill.intensity=interior.fillI;
   exposure=interior.exposure;lampColor=interior.lamp;lampI=interior.lampI*(.45+.9*night);haloI=.22+.6*night;glowI=interior.glow*(1+night);motesI=.22*(1-night);
   for(const m of windowMats){m.emissive.copy(tmpColor.set(interior.window)).lerp(nightWindow,night*.85);m.emissiveIntensity=lerp(1,.6,night);}
  }else{
   const cloud=atm.cloud,horizon=new T.Color(time.horizon).lerp(tmpColor.set(col.sky),.18*(1-night)).lerp(tmpColor2.copy(grey).multiplyScalar(lerp(1,.35,night)),cloud*.65);
   scene.background=horizon;scene.fog.color.copy(horizon);scene.fog.density=time.fog*atm.fog*1.18;
   const u=sky.material.uniforms;u.uTop.value.set(time.top).lerp(tmpColor.copy(grey).multiplyScalar(lerp(.95,.3,night)),cloud*.75);u.uHorizon.value.copy(horizon);u.uGround.value.set(time.ground);u.uSunColor.value.set(time.sun);u.uStars.value=time.stars*(1-cloud);u.uGlow.value=(night>.9?.25:.7)*(1-cloud*.85);u.uSunSize.value=night>.9?.99955:.9992;
   const dir=v(Math.cos(time.az)*Math.cos(time.el),Math.sin(time.el),Math.sin(time.az)*Math.cos(time.el));u.uSunDir.value.copy(dir);
   const p=player.g.position;sun.position.copy(dir).multiplyScalar(70).add(p);sun.target.position.copy(p);sun.color.set(time.sun).lerp(tmpColor.set(col.light),.22*(1-night));sun.intensity=time.sunI*atm.sun;sun.shadow.radius=Math.max(2.8,time.radius*(1+cloud));sun.shadow.intensity=.42;
   ambient.color.set(time.hemiSky);ambient.groundColor.set(time.hemiGround);ambient.intensity=time.hemiI*(1.28+.15*cloud);
   rim.position.copy(dir).multiplyScalar(-40).setY(14).add(p);rim.color.set(time.rim);rim.intensity=time.rimI*(1-cloud*.6);fill.position.set(p.x+30,p.y+20,p.z+40);fill.color.set(time.fill);fill.intensity=time.fillI;
   exposure=time.exposure*atm.exposure;lampColor=0xffc06a;lampI=1.5+7.5*Math.max(night,cloud*.4);haloI=Math.max(time.halo,cloud*.35);glowI=time.glow+cloud*1.2;motesI=time.flies*(1-weather.rain);
   for(const m of windowMats){m.emissive.copy(m.userData.baseWindow).lerp(warmWindow,Math.max(night,cloud*.5));m.emissiveIntensity=1+night*1.6;}
   terrainMat.roughness=lerp(.97,.7,atm.wet);terrainMat.color.setScalar(lerp(1,.8,atm.wet));
   mist.uniforms.uColor.value.copy(horizon).lerp(tmpColor.set(0xffffff),.35);
   beacon.uniforms.uColor.value.set(night>.5?0x8d8a94:0xe8e2d8);for(const c of chimneys)c.uniforms.uColor.value.set(night>.5?0x7f7d88:0xd9d6d0);
  }
  sun.target.updateMatrixWorld();
  const pfA=pfTune()?.atmosphere;if(pfA){if(pfA.warmth)sun.color.lerp(tmpColor.set(pfA.warmth>0?0xffb070:0xa9c4ff),Math.abs(pfA.warmth));if(!interior)scene.fog.density*=1+(pfA.mist||0);glowI*=pfA.lanternGlow||1;lampI*=pfA.lanternGlow||1;} // profile hook: atmospheric resonance
  for(const m of glowMats)m.emissiveIntensity=m.userData.baseEmissive*glowI;
  const halos=interior?room.halos:worldHalos;for(const h of halos){h.material.opacity=Math.min(1,haloI*h.userData.weight);h.visible=h.material.opacity>.01;h.material.color.set(lampColor);}
  for(const l of lamps){l.color.set(lampColor);l.userData.intensity=lampI;}
  if(interior)room.motes.material.uniforms.uOpacity.value=motesI;else for(const m of moteSets){m.material.uniforms.uOpacity.value=motesI;m.material.uniforms.uColor.value.set(night>.5?0xffd56a:0xfff1c4);}
  if(!interior){beaconLamp.material.opacity=objectiveId?.25+.75*night:0;beacon.set(objectiveId?.55:0,night);for(const c of chimneys)c.set(.38,night*.6);}
  $('w3-time').textContent=(night>.5?'☾ ':'☀ ')+time.label+(interior?'':' · '+weatherLabel);
  return time;
 }
 function placeLamps(){
  const spots=mode==='inside'?room.spots:worldLampSpots,p=player.g.position,chosen=[];
  for(const c of [...spots].sort((a,b)=>a.pos.distanceToSquared(p)-b.pos.distanceToSquared(p))){if(chosen.length>=lamps.length)break;if(chosen.every(o=>o.pos.distanceTo(c.pos)>2.2))chosen.push(c);}
  lamps.forEach((l,i)=>{const c=chosen[i];l.intensity=c?l.userData.intensity??0:0;if(c)l.position.copy(c.pos).add(v(0,.15,0));l.distance=mode==='inside'?7.5:9;});
 }
 const moteSets=[];
 // ---------- HUD ----------
 function updateHud(){const s=getState();$('w3-town').textContent=s.names.town;$('w3-season').textContent=SEASON_NAMES[s.season]+' · Year '+Math.min(s.year+1,35);$('w3-stats').innerHTML=`<span>♥ <b>${s.love}%</b></span><span>⚡ <b>${s.energy}%</b></span><span>\$${s.money.toLocaleString('en-AU')}</span><span>${s.actionsLeft}/3 moments</span>`;}
 function banner(kicker,title,text){$('w3-kicker').textContent=kicker;$('w3-title').textContent=title;$('w3-description').textContent=text;}
 function reason(loc){const s=getState();if(!s.started)return 'Begin your family story first.';if(s.year>=35)return 'Your family story is complete.';if(s.actionsLeft<1)return 'No activities left this season.';if(s.performed.includes(loc.type==='visit'?'explore':loc.value))return 'Already enjoyed this season.';if(loc.value==='market'&&s.money<35)return 'You need $35 for this outing.';if(loc.type==='visit'&&s.energy<({creek:10,library:6,market:8,lookout:14}[loc.value]??12))return 'Not enough energy for this outing.';if(loc.type==='action'&&loc.value!=='rest'&&s.energy<12)return 'Rest before another activity.';return '';}
 // Everything the player can walk up to and use with E, in world (outside) or room (inside) coordinates.
 function interactables(){
  const list=[],p=player.g.position;
  if(mode==='inside'){list.push({kind:'activity',loc:room.loc,x:room.loc.hot[0],z:room.loc.hot[1],r:1.15});if(room.landmark)list.push({kind:'landmark',spot:room.landmark,x:room.landmark.hot[0],z:room.landmark.hot[1],r:1});list.push({kind:'exit',x:0,z:9.6,r:1});if(room.mirror)list.push({kind:'mirror',x:room.mirror.x,z:room.mirror.z,r:1.2});}
  else{
   for(const loc of LOCATIONS)if(!loc.interior){const [x,z]=OW.placeSpot(loc);list.push({kind:'activity',loc,x,z,r:1.4});}
   for(const l of OW.LANDMARK_SPOTS)if(!l.room)list.push({kind:'landmark',spot:l,x:l.x,z:l.z,r:1.3});
   for(const d of doors)list.push({kind:'door',door:d,x:d.x,z:d.z,r:1.25});
   if(horse.obj&&horse.state==='foot')list.push({kind:'horse',x:horse.ride.x,z:horse.ride.z,r:2.6});
  }
  for(const it of list)it.d=Math.hypot(p.x-it.x,p.z-it.z);
  // A whistled horse can stand beside a garden marker; mounting should win once she is in reach.
  return list.sort((a,b)=>(a.kind==='horse'&&a.d<a.r?-1:0)-(b.kind==='horse'&&b.d<b.r?-1:0)||a.d-b.d);
 }
 const doors=OW.DOORS.map(d=>({...d}));
 function updateInteraction(){
  const near=interactables()[0],within=near&&near.d<near.r,show=near&&near.d<18;nearest=show?near:null;
  const btn=$('w3-interact'),name=$('w3-action-name'),note=$('w3-action-note'),readyEl=$('w3-ready');btn.disabled=!ready||!!transition;
  if(horse.state==='mounted'){const g=GAITS[horse.ride.gait];name.textContent=`${horse.ride.speed>.2?g.name:'Standing'} · ${Math.round(horse.ride.speed*3.6)} km/h`;readyEl.textContent='ON HORSEBACK';note.textContent=near?.kind==='door'&&near.d<8?'Ride up to the door to step inside.':horse.ride.speed>.6?'Slow to a halt to dismount.':'Press E to dismount.';btn.textContent='Dismount';btn.disabled=horse.ride.speed>.6;return;}
  if(!show){readyEl.textContent=(zone?.name||'THE BUSH').toUpperCase();name.textContent='Explore freely';note.textContent='Follow the roads, smoke and cairns. Doors open as you walk up.';btn.textContent='Explore';btn.disabled=true;return;}
  readyEl.textContent=within?'READY':'NEARBY';
  if(near.kind==='activity'){const why=reason(near.loc);name.textContent=near.loc.action;note.textContent=why||(within?'Spend one seasonal activity here.':'Walk to the glowing marker.');btn.textContent=within?'Do activity':'Walk over';if(within&&why)btn.disabled=true;}
  else if(near.kind==='landmark'){name.textContent=near.spot.label;note.textContent='Free, once each season.';btn.textContent=within?'Do it':'Walk over';}
  else if(near.kind==='door'){name.textContent=near.door.label;note.textContent=rooms.get(near.door.room)?.ready?'Walk through the door to step inside.':'Getting the room ready…';btn.textContent=within?'Go inside':'Walk over';}
  else if(near.kind==='horse'){name.textContent='Ride the Arabian';note.textContent='Ride anywhere: the roads, the river crossing or up to a door. G gives her a rub.';btn.textContent=within?'Mount':'Walk over';}
  else if(near.kind==='mirror'){name.textContent='The library mirror';note.textContent='Your Field Journal: what the valley has noticed about you (J).';btn.textContent=within?'Look closer':'Walk over';}
  else if(near.kind==='exit'){name.textContent='Step outside';note.textContent='Back out into the open air.';btn.textContent=within?'Step outside':'Walk over';}
 }
 // ---------- camera ----------
 const followTarget=v(0,0,0);
 function outsideControls(){controls.minDistance=4.5;controls.maxDistance=horse.state==='mounted'?40:34;controls.minPolarAngle=.2;controls.maxPolarAngle=1.48;}
 function insideControls(){controls.minDistance=13;controls.maxDistance=36;controls.minPolarAngle=.36;controls.maxPolarAngle=1.24;}
 function followPose(dist=horse.state==='mounted'?14:11,up=.30){const p=player.g.position,t=v(p.x,p.y+(horse.state==='mounted'?2.2:1.4),p.z),back=v(-Math.sin(heading),0,-Math.cos(heading));return {pos:t.clone().addScaledVector(back,dist*Math.cos(up)).setY(t.y+dist*Math.sin(up)),target:t};}
 function roomPose(entry){return entry?{pos:v(1.2,2.4,13.5),target:v(0,1.6,2.5)}:{pos:v(14,13,19),target:v(0,1.5,-.8)};}
 function setPose(pose){camera.position.copy(pose.pos);controls.target.copy(pose.target);followTarget.copy(pose.target);controls.update();}
 // Fade out (with a short camera push), run the swap, then ease the camera into the new view while fading in.
 function fadeThrough(action,push){if(closed)return;if(transition&&transition.phase==='out'){transition.action=action;return;}
  if(motion){action();fade=1;controls.enabled=true;return;}
  transition={phase:'out',t:0,dur:.38,fromPos:camera.position.clone(),fromTarget:controls.target.clone(),toPos:push?camera.position.clone().lerp(push,.3):camera.position.clone(),toTarget:push??controls.target.clone(),startFade:fade,action};controls.enabled=false;}
 function reveal(from,to,dur=1.2){if(motion){setPose(to);fade=1;transition=null;controls.enabled=true;return;}setPose(from);transition={phase:'in',t:0,dur,fromPos:from.pos,fromTarget:from.target,toPos:to.pos,toTarget:to.target};controls.enabled=false;}
 function stepTransition(dt){
  if(!transition)return;transition.t=Math.min(1,transition.t+dt/transition.dur);const k=ease(transition.t);
  camera.position.lerpVectors(transition.fromPos,transition.toPos,k);controls.target.lerpVectors(transition.fromTarget,transition.toTarget,k);followTarget.copy(controls.target);
  if(transition.phase==='out')fade=transition.startFade*(1-k);else fade=ease(Math.min(1,transition.t/.6));
  if(transition.t>=1){const done=transition;transition=null;if(done.phase==='out')done.action();else{fade=1;controls.enabled=true;}}
 }
 // ---------- spaces ----------
 let outsideReturn=null;
 function enterRoom(id,door){
  const r=roomFor(id);streamRoom(id);if(!r.ready){$('w3-memory').textContent='Opening the '+r.loc.name.toLowerCase()+'…';r.promise.then(()=>{if(!closed&&mode==='outside')enterRoom(id,door);});return;}
  if(horse.state!=='foot')dismount(true,door);
  const p=player.g.position;fadeThrough(()=>{
   outsideReturn=door?{x:door.x+Math.sin(door.facing)*1.6,z:door.z+Math.cos(door.facing)*1.6,heading:door.facing}:{x:p.x,z:p.z,heading};
   mode='inside';room=r;pfEmit('interior',{room:id});world.visible=false;for(const o of outdoorExtras)o.visible=false;r.group.visible=true;sun.shadow.camera.left=sun.shadow.camera.bottom=-15;sun.shadow.camera.right=sun.shadow.camera.top=15;sun.shadow.camera.far=80;sun.shadow.camera.updateProjectionMatrix();
   player.g.position.set(0,0,7.8);heading=Math.PI;player.g.rotation.y=heading;target=null;insideControls();
   banner(r.loc.category.toUpperCase()+' · INSIDE',r.loc.name,r.loc.sub);markNav(r.loc.id);applyLighting();placeLamps();reveal(roomPose(true),roomPose(false),1.6);updateInteraction();
  },door?v(door.x,p.y+1.2,door.z):null);
 }
 function leaveRoom(then){
  fadeThrough(()=>{
   const r=room;r.group.visible=false;mode='outside';room=null;pfEmit('interior',{room:null});world.visible=true;for(const o of outdoorExtras)o.visible=true;Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,far:180});sun.shadow.camera.updateProjectionMatrix();
   const back=outsideReturn??OW.SPAWN;player.g.position.set(back.x,groundAt(back.x,back.z),back.z);heading=back.heading;player.g.rotation.y=heading;target=null;outsideControls();
   focus.copy(player.g.position);updateChunks(50);zone=null;applyLighting();placeLamps();
   if(then)then();else{const to=followPose();reveal({pos:to.pos.clone().add(v(0,2.5,0)),target:to.target},to,1.1);}updateInteraction();
  });
 }
 function travelTo(loc){
  if(!loc||!ready)return;
  const go=()=>{
   if(loc.interior){const d=doors.find(x=>x.id===loc.door);placePlayerOutside(d.x+Math.sin(d.facing)*2.2,d.z+Math.cos(d.facing)*2.2,d.facing+Math.PI);enterRoomNow(loc.id,d);}
   else{const [x,z]=OW.placeSpot(loc);placePlayerOutside(x+1.8,z+2.6,Math.atan2(-1.8,-2.6));const to=followPose();reveal({pos:to.pos.clone().add(v(0,12,0)),target:to.target},to,1.4);updateInteraction();}
  };
  if(mode==='inside')leaveRoom(go);else fadeThrough(go,null);
 }
 function placePlayerOutside(x,z,h){if(horse.state!=='foot')dismount(true);if(horse.obj){const hx=x+Math.cos(h)*2.6,hz=z-Math.sin(h)*2.6;if(!blockedOutside(hx,hz,.6))Object.assign(horse.ride,{x:hx,z:hz,heading:h,speed:0});}player.g.position.set(x,groundAt(x,z),z);heading=h;player.g.rotation.y=h;target=null;focus.copy(player.g.position);updateChunks(80);zone=null;lastPos.copy(player.g.position);}
 function enterRoomNow(id,door){const r=roomFor(id);streamRoom(id);r.promise.then(()=>{if(closed)return;transition=null;fade=0;outsideReturn={x:door.x+Math.sin(door.facing)*1.6,z:door.z+Math.cos(door.facing)*1.6,heading:door.facing};
  mode='inside';room=r;pfEmit('interior',{room:id});world.visible=false;for(const o of outdoorExtras)o.visible=false;r.group.visible=true;player.g.position.set(0,0,7.8);heading=Math.PI;player.g.rotation.y=heading;insideControls();banner(r.loc.category.toUpperCase()+' · INSIDE',r.loc.name,r.loc.sub);markNav(id);applyLighting();placeLamps();reveal(roomPose(true),roomPose(false),1.6);updateInteraction();});}
 function markNav(id){host.querySelectorAll('[data-location]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.location===id)));}
 // ---------- horse ----------
 function worldCare(action){
  if(!horse.obj)return false;
  const r=horse.ride,p=player.g.position,near=horse.state==='foot'&&Math.hypot(p.x-r.x,p.z-r.z)<3.2;
  if(action==='paddock'){const d=Math.hypot((horse.state==='foot'?p.x:r.x)-OW.HORSE_HOME.x,(horse.state==='foot'?p.z:r.z)-OW.HORSE_HOME.z);if(d>8&&!near){$('w3-memory').textContent='Walk to the paddock or stand beside your horse.';return true;}}
  else if(action!=='calm'&&action!=='spur'&&!near){if(action==='groom')return false;$('w3-memory').textContent='Dismount and stand beside your horse first.';return true;}
  if(action==='spur'){if(horse.state!=='mounted')return false;$('w3-memory').textContent=applySpur(r,GAITS[r.gait].frequency).text;return true;}
  if(action==='calm'){const res=calmHorse(r);$('w3-memory').textContent=res.text;return true;}
  const res=careHorse(r,action);$('w3-memory').textContent=res.text;if(res.ok&&(action==='groom'||action==='feed'))pfEmit('ride-event',{type:action==='groom'?'pat':'feed'});
  return true;
 }
 function mount(){if(!horse.obj||horse.state!=='foot')return;if(horse.ride.hitched){$('w3-memory').textContent='Unhitch before mounting.';return;}if(!horse.ride.saddled){$('w3-memory').textContent='Secure the tack before mounting.';return;}horse.state='mounting';horse.t=0;horse.from.copy(player.g.position);target=null;$('w3-memory').textContent='Settling into the saddle…';}
 function dismount(instant=false,door=null){if(!horse.obj||horse.state==='foot')return;if(!instant&&(horse.ride.speed>.6||horse.ride.air)){$('w3-memory').textContent='Come to a stop before dismounting.';return;}
  horse.ride.speed=0;const side=horse.obj.root.localToWorld(v(-1.1,0,-.1));
  if(door){const nx=Math.sin(door.facing),nz=Math.cos(door.facing),tx=door.x+nx*3.2-nz*2.2,tz=door.z+nz*3.2+nx*2.2;Object.assign(horse.ride,{x:tx,z:tz,heading:door.facing+Math.PI/2});side.set(door.x+nx*1.4,0,door.z+nz*1.4);}
  if(instant){horse.state='foot';horse.rider.r.visible=false;player.g.visible=true;player.g.position.set(side.x,groundAt(side.x,side.z),side.z);heading=horse.ride.heading;outsideControls();}
  else{horse.state='dismounting';horse.t=0;}
 }
 function stepHorse(dt,now){
  if(!horse.obj)return;const r=horse.ride,h=horse.obj,riding=horse.state==='mounted';
  let steer=0;
  if(riding){steer=(keys.has('left')?1:0)-(keys.has('right')?1:0);const fwd=keys.has('up'),brake=keys.has('down');if(!jumpUnlocked(r.trust))horse.jump=false;r.gait=horse.gait;r.temper=pfTune()?.horse;steer+=pfTrailSteer(r,steer,fwd);stepRide(r,{forward:fwd,brake,steer,jump:horse.jump},dt,rideWorld);horse.jump=false;
   if(r.help&&r.speed<.5&&fwd)$('w3-memory').textContent=r.help;r.help='';
   horse.spookClock-=dt;if(horse.spookClock<=0){horse.spookClock=11+Math.random()*9;if(r.speed>3.2&&Math.random()<.55){r.spook=Math.min(1,(r.spook||0)+.7);$('w3-memory').textContent='A sudden rustle in the scrub. Press Q to calm your horse.';}}}
  else{r.speed=0;tickCare(r,dt);r.stamina=Math.min(100,r.stamina+3*dt);syncBond(r);
   if(r.whistle>0){const p=player.g.position,dx=p.x-r.x,dz=p.z-r.z,d=Math.hypot(dx,dz);if(d>1.6){r.x+=dx/d*3.1*dt;r.z+=dz/d*3.1*dt;r.heading=Math.atan2(dx,dz);r.speed=3.1;}else{r.speed=0;r.whistle=0;}}}
  const pose=advanceMotion(horse.motion,r,dt,groundAt);horse.phase=pose.phase;
  if(riding&&!r.air&&r.speed>3.2){for(const i of pose.contacts){const f=pose.feet[i];hoofDust.spawn(f.x,f.y,f.z,Math.round(2+(pose.impact||.2)*4+(pose.gait>=1?3:0)),.85+pose.gait*.18,r.heading);}}
  hoofDust.update(dt);
  const gy=groundAt(r.x,r.z);h.root.position.set(r.x,gy+r.vertical,r.z);h.root.rotation.y=r.heading;h.update(pose.gait,pose.phase,r.speed,r.air,steer,riding,{motion:pose,saddled:r.saddled});h.root.updateMatrixWorld(true);
  const saddle=h.saddlePoint?.()??h.root.localToWorld(v(0,h.saddleY,-.13)),rider=horse.rider;
  if(horse.state==='mounting'||horse.state==='dismounting'){horse.t+=dt;const t=clamp(horse.t/1.1,0,1),up=horse.state==='mounting',u=smooth(up?t:1-t,.1,.95),side=h.root.localToWorld(v(-.78,.9,-.1));side.y=groundAt(side.x,side.z)+.9;
   rider.r.visible=true;player.g.visible=false;rider.r.position.copy(side).lerp(saddle,u);rider.r.position.y+=Math.sin(Math.PI*u)*.17;rider.r.rotation.y=r.heading;rider.pose(u,pose.phase,0,0,-.25*Math.sin(Math.PI*u),{mountProgress:u,stirrups:h.stirrupPoints?.()});
   if(t>=1){if(up){horse.state='mounted';outsideControls();$('w3-memory').textContent='In the saddle. W to move off, 1–4 to change gait, Space to jump.';}else{horse.state='foot';rider.r.visible=false;player.g.visible=true;side.y=groundAt(side.x,side.z);player.g.position.copy(side);heading=r.heading;$('w3-memory').textContent='Back on your feet.';}}}
  else if(riding){rider.r.position.copy(saddle);rider.r.rotation.y=r.heading;rider.pose(1,pose.phase,r.speed,pose.gait,r.air?-.28:pose.gait>=2?-.12*pose.active:0,{stirrups:h.stirrupPoints?.(),posted:0,roll:pose.roll,steer});player.g.position.set(r.x,gy,r.z);heading=r.heading;}
  h.updateReins?.(riding?rider.hands():null,riding,steer);
  if(riding){const fov=50+7*smooth(r.speed,6,11.6);if(Math.abs(camera.fov-fov)>.05){camera.fov=lerp(camera.fov,motion?50:fov,.08);camera.updateProjectionMatrix();}}
  else if(camera.fov!==50){camera.fov=lerp(camera.fov,50,.1);if(Math.abs(camera.fov-50)<.05)camera.fov=50;camera.updateProjectionMatrix();}
 }
 // ---------- interaction ----------
 function doInteract(){
  if(!ready||transition)return;
  if(horse.state==='mounted'){dismount();return;}if(horse.state!=='foot')return;
  const near=interactables()[0];if(!near||near.d>18)return;
  if(near.d>near.r){target={x:near.x,z:near.z};return;}
  if(near.kind==='activity'){const msg=reason(near.loc);if(msg){$('w3-memory').textContent=msg;return;}const r=onAction(near.loc.type,near.loc.value);$('w3-memory').textContent=r.ok?r.title+' — '+r.text:r.text;updateHud();if(r.ok&&!near.loc.interior)pfEmit('landmark',{id:near.loc.id==='home'?'raised_bed':near.loc.id==='creek'?'arched_bridge':near.loc.id,kind:'touch'});}
  else if(near.kind==='landmark'){const r=onAction('touch',near.spot.id);$('w3-memory').textContent=r?.ok?r.title+' — '+r.text:(r?.text||'Nothing to do here right now.');updateHud();}
  else if(near.kind==='door')enterRoom(near.door.room,near.door);
  else if(near.kind==='horse')mount();
  else if(near.kind==='exit')leaveRoom();
  else if(near.kind==='mirror')pfEmit('landmark',{id:'library-mirror',kind:'touch'});
  updateInteraction();
 }
 function cycleTime(){const now=OW.timeAt(hour),i=TIMES.findIndex(t=>t.id===now.to),next=TIMES[(i<0?0:i)%TIMES.length];hourTarget=next.hour;try{localStorage.setItem(TIME_KEY,next.id);}catch{}$('w3-memory').textContent='Time of day: '+next.label+'.';}
 function checkObjective(){const o=getObjective?.();const id=o?.location&&OW.locationById(o.location)?o.location:null;if(id===objectiveId)return;objectiveId=id;
  if(id){const loc=OW.locationById(id),[x,z]=OW.placeSpot(loc),nx=loc.interior?Math.sin(OW.doorById(loc.door).facing)*2.4:0,nz=loc.interior?Math.cos(OW.doorById(loc.door).facing)*2.4:0,bx=x+nx+1.6,bz=z+nz,by=OW.heightAt(bx,bz);beacon.place(bx,by+.6,bz);beaconLamp.position.set(bx,by+.7,bz);}}
 // ---------- input ----------
 function resize(){const r=stage.getBoundingClientRect();if(r.width<1||r.height<1)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
 const observer=new ResizeObserver(resize);observer.observe(stage);resize();
 let startPoint=null;renderer.domElement.addEventListener('pointerdown',e=>startPoint=[e.clientX,e.clientY]);
 renderer.domElement.addEventListener('pointerup',e=>{if(!startPoint||Math.hypot(startPoint[0]-e.clientX,startPoint[1]-e.clientY)>7){startPoint=null;return;}startPoint=null;if(transition||!ready||horse.state!=='foot')return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);
  let hit=null;if(mode==='inside'){const floor=room.group.getObjectByName('room-floor');hit=raycaster.intersectObject(floor,false)[0]?.point??raycaster.ray.intersectPlane(new T.Plane(v(0,1,0),0),v(0,0,0));}
  else{const near=[];for(const c of chunks.values())if(c.level===0||c.level===1){const m=c.lods[c.level];if(m?.visible)near.push(m);}hit=raycaster.intersectObjects(near,false)[0]?.point;}
  if(hit){const it=interactables().find(i=>Math.hypot(hit.x-i.x,hit.z-i.z)<1.4);target=it?{x:it.x,z:it.z}:{x:hit.x,z:hit.z};}});
 const keymap={w:'up',arrowup:'up',a:'left',arrowleft:'left',s:'down',arrowdown:'down',d:'right',arrowright:'right'};
 const keydown=e=>{if(document.querySelector('dialog[open]'))return;const k=e.key.toLowerCase();if(k==='escape'){e.preventDefault();close();return;}
  if(k==='e'){if(!e.repeat)doInteract();e.preventDefault();return;}
  if(k==='g'&&!e.repeat&&!e.ctrlKey&&!e.metaKey){if(worldCare('groom')||pfPat()){e.preventDefault();return;}}
  if(k==='p'&&!e.repeat){worldCare('hoof');e.preventDefault();return;}
  if(k==='f'&&!e.repeat){worldCare('feed');e.preventDefault();return;}
  if(k==='y'&&!e.repeat){worldCare('paddock');e.preventDefault();return;}
  if(k==='t'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(horse.state==='foot'&&horse.obj&&Math.hypot(player.g.position.x-horse.ride.x,player.g.position.z-horse.ride.z)<3.2){worldCare('tack');}else cycleTime();e.preventDefault();return;}
  if(k==='q'&&!e.repeat){worldCare('calm');e.preventDefault();return;}
  if(k==='h'&&!e.repeat&&horse.state==='foot'){if(nearHitch()&&horse.obj&&Math.hypot(player.g.position.x-horse.ride.x,player.g.position.z-horse.ride.z)<3.4){horse.ride.hitched=!horse.ride.hitched;horse.ride.speed=0;horse.ride.whistle=0;$('w3-memory').textContent=horse.ride.hitched?'Hitched at the post.':'Unhitched and ready.';}else{horse.ride.whistle=6;horse.ride.hitched=false;$('w3-memory').textContent='You whistle. The Arabian trots over.';}e.preventDefault();return;}
  if(k==='shift'&&horse.state==='mounted'){worldCare('spur');e.preventDefault();return;}
  if(k==='shift'){keys.add('jog');return;}
  if(horse.state==='mounted'&&/^[1-4]$/.test(k)){const g=Number(k)-1;if(!gaitUnlocked(horse.ride.trust,g)){$('w3-memory').textContent=GAITS[g].name+' unlocks at a higher bond. Care for your horse to build trust.';}else{horse.gait=g;$('w3-memory').textContent=GAITS[g].name+'.';}e.preventDefault();return;}
  if(k===' '&&horse.state!=='foot'){if(horse.state==='mounted')horse.jump=true;e.preventDefault();return;} // Space never clicks a focused HUD button while on (or getting on) the horse
  if(keymap[k]){keys.add(keymap[k]);target=null;e.preventDefault();}};
 const keyup=e=>{const k=e.key.toLowerCase();if(k===' '&&horse.state!=='foot')e.preventDefault();if(k==='shift')keys.delete('jog');if(keymap[k])keys.delete(keymap[k]);};
 const blur=()=>keys.clear();window.addEventListener('keydown',keydown,true);window.addEventListener('keyup',keyup,true);window.addEventListener('blur',blur);
 host.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-move]');if(b){b.setPointerCapture(e.pointerId);keys.add(b.dataset.move);target=null;e.preventDefault();}});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(event,e=>{const b=e.target.closest('[data-move]');if(b)keys.delete(b.dataset.move);});
 host.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.location)travelTo(OW.locationById(b.dataset.location));else if(b.id==='w3-interact')doInteract();else if(b.id==='w3-close')close();else if(b.id==='w3-time')cycleTime();else if(b.id==='w3-credits'){const credits=document.createElement('dialog');credits.className='world3d-credits';credits.innerHTML='<h2>Asset credits</h2><p>Starborn HD cottage, rooms and props: Ruby, reused with permission.</p><p><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> models (scaled and placed in our scenes):</p><ul><li><a href="https://sketchfab.com/3d-models/stage-cafeteria-vintage-80-7c3a976cc97547d2a651b2f1ce270e67" target="_blank" rel="noopener">Stage Cafeteria Vintage 80</a> by heyisah78.</li><li><a href="https://sketchfab.com/3d-models/free-quick-terrain-test-b0ad92e85bf242d9bf24009a40b4e4d2" target="_blank" rel="noopener">Quick Terrain Test</a> by Kris Teper.</li><li><a href="https://sketchfab.com/3d-models/sandwich-assembly-2ee0a6ea4b7547ad9ced7ec5aade37c9" target="_blank" rel="noopener">Sandwich Assembly</a> by charalamboscharalambous8.</li></ul><p>KayKit Forest Nature Pack rocks, grass and bushes by <a href="https://kaylousberg.com" target="_blank" rel="noopener">Kay Lousberg</a>, CC0. Recoloured for Australian bush tones. Gum trees, hills and ground maps are original.</p><p>Three.js — MIT licence.</p><button>Close</button>';host.append(credits);credits.querySelector('button').onclick=()=>credits.close();credits.onclose=()=>credits.remove();credits.showModal();}});
 function close(){if(closed)return;closed=true;cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('keydown',keydown,true);window.removeEventListener('keyup',keyup,true);window.removeEventListener('blur',blur);controls.dispose();
  for(const c of [...chunks.values()])dropChunk(c);dispose(scene);for(const p of modelCache.values())p.then(s=>s&&dispose(s));for(const part of [...(scatterRes.pine||[]),...(scatterRes.rock||[]),...(scatterRes.lantern||[])])part.geometry.dispose();
  renderer.dispose();renderer.forceContextLoss();guide.close();host.remove();document.body.style.overflow=oldOverflow;document.body.classList.remove('exploring-3d');window.dispatchEvent(new CustomEvent('gums:compass',{detail:null}));onClose?.();}
 // ---------- build the world ----------
 async function build(){
  $('w3-load').textContent='Shaping the valley…';
  const [pine,rock,lantern,kit]=await Promise.all(['tree_pine.glb','rock_cluster.glb','lantern_post.glb','kaykit_bushland.glb'].map(loadModel));if(closed)return;
  if(kit)scatterRes.kit=kitParts(kit);
  // Instanced copies get their own materials, with sway tuned to the baked (normalised) geometry.
  const sway=(parts,fn)=>parts.forEach(p=>{const one=m=>{const c=m.clone();fn(c,p.geometry);return c;};p.material=Array.isArray(p.material)?p.material.map(one):one(p.material);});
  if(pine){scatterRes.pine=templateParts(pine,{height:9});for(const part of scatterRes.pine){const mats=Array.isArray(part.material)?part.material:[part.material];for(const m of mats){if(m?.color)m.color.offsetHSL(.01,-.04,.1);if(m)m.roughness=Math.min(1,(m.roughness??.9)+.04);}}sway(scatterRes.pine,m=>applyWindSway(m,{base:9*.22,scale:1/(9*.78),amp:.3,speed:.9}));}
  if(rock){scatterRes.rock=templateParts(rock,{width:3});sway(scatterRes.rock,(m,g)=>{if(m.name==='foliage'){g.computeBoundingBox();const h=Math.max(.1,g.boundingBox.max.y);applyWindSway(m,{base:0,scale:1/h,amp:h*.018,speed:1.3});}});}
  if(lantern){processModel(lantern,'lantern_post.glb');scatterRes.lantern=templateParts(lantern,{width:.65});const t=new T.Group();for(const p of scatterRes.lantern)t.add(new T.Mesh(p.geometry,p.material));scatterRes.lanternGlow=glowClusters(t,.4)[0]?.pos.clone()??null;}
  buildRiver();buildWayfinding();buildLanterns();
  const shells={};for(const s of OW.SHELLS){shells[s.id]=buildShell(world,s,windowMats,glowMats);colliders.push({x:s.x,z:s.z,hx:s.w/2+.1,hz:s.d/2+.1});worldLampSpots.push({pos:shells[s.id].glow,n:20});}
  const diner=OW.SHELLS.find(s=>s.id==='diner');const dsmoke=createSmoke(16,{height:11,life:7,size:1.3});dsmoke.place(diner.x+3,OW.heightAt(diner.x,diner.z)+diner.h+.6,diner.z+1.5);world.add(dsmoke.object);chimneys.push(dsmoke);
  focus.copy(player.g.position);$('w3-load').textContent='Planting the highlands…';
  for(let i=0;i<40&&!updateChunks(400);i++){await new Promise(r=>setTimeout(r,0));if(closed)return;}
  $('w3-load').textContent='Building the village…';
  const placed=[];for(const loc of LOCATIONS)for(const m of OW.outdoorModels(loc))placed.push(placeModel(m,loc,world).then(model=>({model,loc,m})));
  const results=await Promise.all(placed);if(closed)return;
  // The cottage's doors come from its real footprint: front door on the south face, kitchen door on the east side.
  const cottage=results.find(r=>r.m[0]==='cottage.glb')?.model;
  if(cottage){const b=new T.Box3().setFromObject(cottage),c=b.getCenter(v(0,0,0));const front=doors.find(d=>d.id==='cottage-front'),side=doors.find(d=>d.id==='cottage-side');front.x=c.x;front.z=b.max.z+.7;side.x=b.max.x+.7;side.z=c.z+.4;
   const cs=createSmoke(16,{height:11,life:7,size:1.3});cs.place(b.min.x+(b.max.x-b.min.x)*.3,b.max.y+.3,c.z-1);world.add(cs.object);chimneys.push(cs);}
  for(const d of doors){const y=OW.heightAt(d.x,d.z);hotRings.set(d.id,ring(world,d.x,y+.06,d.z,0xbfe0ff,.7));}
  for(const loc of LOCATIONS)if(!loc.interior){const [x,z]=OW.placeSpot(loc);hotRings.set(loc.id,ring(world,x,groundAt(x,z)+.07,z));}
  for(const l of OW.LANDMARK_SPOTS)if(!l.room)hotRings.set(l.id,ring(world,l.x,OW.heightAt(l.x,l.z)+.07,l.z,0x9fd6c4,.45));
  for(const [x,z,r,n] of [[-24,-9.7,3.2,36],[96,-8,7,70],[-96,-90,6,48],[11,4,3.5,26],[64,124,4,24],[168,36,8,40]]){const m=motes(world,x,z,n,r,OW.heightAt);m.material.uniforms.uSize.value=60*renderer.getPixelRatio();moteSets.push(m);}
  const sea=new T.Mesh(new T.PlaneGeometry(90,120),new T.MeshStandardMaterial({color:0x3f6f7c,roughness:.22,metalness:.18,transparent:true,opacity:.92}));sea.rotation.x=-Math.PI/2;sea.position.set(214, -.15, 36);sea.receiveShadow=true;sea.name='cove-sea';applyWaterShimmer(sea.material,{scale:1.6,amp:.28});world.add(sea);
  guide.enter(world,'world',OW.heightAt);
  // Family members wait around the village plaza.
  const s=getState(),chars=[{shirt:0x6a9c96,hair:0x554b38,scale:1.08},...s.children.map((c,i)=>({shirt:[0xd9b5c1,0xb6b5e0,0x8ebcaf][i],hair:0x6b5443,scale:c.age<4?.50:c.age<12?.67:c.age<18?.83:1}))];
  chars.forEach((c,i)=>{const a=person(world,c.shirt,c.hair,c.scale),x=-6+1.5*i,z=4.2+(i%2)*.8;a.g.position.set(x,OW.heightAt(x,z),z);a.g.rotation.y=2.6;a.phase=i*1.65;npcs.push(a);colliders.push({circle:true,x,z,r:.35});});
  pfPlaceResidents('world',world,(x,z)=>OW.heightAt(x,z)); // profile hook
  ensureHorse();
  ready=true;$('w3-load').hidden=true;$('w3-memory').textContent='The whole valley is open. Walk or ride anywhere; doors open as you reach them.';
  checkObjective();applyLighting();placeLamps();outsideControls();
  const to=followPose();reveal({pos:to.pos.clone().add(v(10,18,10)),target:to.target},to,1.8);updateInteraction();
 }
 // ---------- frame loop ----------
 let accChunks=0,accLight=0,accUi=0,accLamps=0,accWeather=0,accObjective=0,accCompass=0,prevNearDoor=null;
 const camOffset=v(0,0,0);
 function tick(now){if(closed)return;frame=requestAnimationFrame(tick);const dt=Math.min(.05,Math.max(0,(now-stamp)/1000));stamp=now;tickWind(now);adaptQuality(dt);stepTransition(dt);
  if(ready&&player){
   const g=player.g;
   if(horse.state==='foot'){
    let moveX=0,moveZ=0;const forward=v(0,0,0);camera.getWorldDirection(forward);forward.y=0;forward.normalize();const right=v(-forward.z,0,forward.x);
    if(!transition){if(keys.has('up')){moveX+=forward.x;moveZ+=forward.z;}if(keys.has('down')){moveX-=forward.x;moveZ-=forward.z;}if(keys.has('right')){moveX+=right.x;moveZ+=right.z;}if(keys.has('left')){moveX-=right.x;moveZ-=right.z;}
     if(target&&!(keys.has('up')||keys.has('down')||keys.has('left')||keys.has('right'))){moveX=target.x-g.position.x;moveZ=target.z-g.position.z;if(Math.hypot(moveX,moveZ)<.13){target=null;moveX=moveZ=0;}}}
    const mag=Math.hypot(moveX,moveZ),speed=keys.has('jog')||(target&&Math.hypot(moveX,moveZ)>12)?6.4:3.8;
    if(mag>.001){const step=Math.min(mag,speed*dt),dx=moveX/mag*step,dz=moveZ/mag*step;
     if(mode==='inside'){const x=clamp(g.position.x+dx,-10,10),z=clamp(g.position.z+dz,-10,10.2),b=(px,pz)=>room.blockers.some(o=>Math.abs(px-o.x)<o.rx&&Math.abs(pz-o.z)<o.rz);if(!b(x,g.position.z))g.position.x=x;if(!b(g.position.x,z))g.position.z=z;}
     else{const x=g.position.x+dx,z=g.position.z+dz;let why=blockedOutside(x,g.position.z);if(!why)g.position.x=x;const why2=blockedOutside(g.position.x,z);if(!why2)g.position.z=z;if((why||why2)&&target&&(why||why2)){if(Math.hypot(target.x-g.position.x,target.z-g.position.z)<2.5)target=null;}if((why&&why2)&&now-(g.userData.warned||0)>2500&&(why||why2)){$('w3-memory').textContent=why||why2;g.userData.warned=now;}}
     heading=Math.atan2(moveX,moveZ);g.rotation.y=heading;const swing=motion?0:Math.sin(now*(speed>4?.019:.013))*.45;player.legs[0].rotation.x=swing;player.legs[1].rotation.x=-swing;player.arms[0].rotation.x=-swing;player.arms[1].rotation.x=swing;}
    else for(const l of [...player.legs,...player.arms])l.rotation.x=lerp(l.rotation.x,0,.2);
    const groundY=mode==='inside'?(room.id!=='cafe'&&Math.abs(g.position.x)<5&&g.position.z<4.2&&g.position.z>2.0?.26:0):groundAt(g.position.x,g.position.z);g.position.y=lerp(g.position.y,groundY,.35);
   }
    if(mode==='outside'){
    stepHorse(dt,now);pfSample(dt);guide.update(player.g.position,camera);
    travelled+=Math.min(5,Math.hypot(g.position.x-lastPos.x,g.position.z-lastPos.z));lastPos.copy(g.position);
    // Doors open as you reach them: walking (or riding) into the doorstep steps inside.
    if(!transition){for(const d of doors){const dd=Math.hypot(g.position.x-d.x,g.position.z-d.z);if(dd<1.05&&prevNearDoor!==d.id&&(horse.state==='foot'?(keys.size||target):horse.ride.speed>.2)){prevNearDoor=d.id;enterRoom(d.room,d);break;}if(prevNearDoor===d.id&&dd>2)prevNearDoor=null;}}
    if(!motion){for(const n of npcs)n.g.rotation.y=2.6+Math.sin(now*.0007+n.phase)*.25;for(const r of hotRings.values())r.scale.setScalar(1+Math.sin(now*.003)*.08);}
    accChunks+=dt;if(accChunks>.2){accChunks=0;focus.copy(g.position);updateChunks(5);}
    accWeather+=dt;if(accWeather>.25){const tgt=OW.weatherAt(g.position.x,g.position.z,hour),k=1-Math.exp(-accWeather/3.2);for(const key of ['clear','mist','rain'])weather[key]=lerp(weather[key],tgt[key],k);weatherLabel=OW.WEATHER_LABELS[weather.mist>.42&&weather.mist>=weather.rain?'mist':weather.rain>.42?'rain':'clear'];accWeather=0;
     const zn=OW.zoneAt(g.position.x,g.position.z);if(zn!==zone){zone=zn;pfEmit('zone',{zone:zn?zn.id:'wild',outer:zn?.id!=='village'});if(zn)banner('OPEN WORLD · '+(OW.ZONES.indexOf(zn)+1)+' OF '+OW.ZONES.length,zn.name,zn.sub);else banner('OPEN WORLD','The bush','Open country between the valley’s places.');markNav(null);guide.setPlace?.(zn?.id==='cove'?'bay':zn?.id==='river'?'creek':zn?.id==='highlands'?'lookout':'ridge');}}
    rain.update(camera.position,motion?weather.rain*.5:weather.rain*.9);
    const pfMist=Math.min(1,weather.mist*.95+(pfTune()?.atmosphere?.mist||0)*.5);if(pfMist>.02)mist.update(g.position.x,g.position.z,OW.heightAt,pfMist);else mist.update(0,0,OW.heightAt,0);
    accObjective+=dt;if(accObjective>1.5){accObjective=0;checkObjective();}
    accCompass+=dt;if(accCompass>.15){accCompass=0;const f=v(0,0,0);camera.getWorldDirection(f);window.dispatchEvent(new CustomEvent('gums:compass',{detail:{heading:((Math.atan2(f.x,-f.z)%(Math.PI*2))+Math.PI*2)%(Math.PI*2),marks:OW.compassMarks(g.position.x,g.position.z,objectiveId),zone:zone?.name??'The bush',host}}));}
   }else{
    const near=Math.hypot(g.position.x,g.position.z-9.6)<.8;if(near&&!transition&&(keys.size||target)&&!g.userData.inExit){g.userData.inExit=true;leaveRoom();}if(!near)g.userData.inExit=false;
    if(accCompass>=0){accCompass=-1;window.dispatchEvent(new CustomEvent('gums:compass',{detail:{hidden:true,host}}));}
   }
   if(mode==='outside'&&accCompass<0)accCompass=0;
   // Stream interiors when the player is near a door, so stepping inside is instant.
   if(mode==='outside')for(const d of doors)if(!rooms.get(d.room)?.promise&&Math.hypot(g.position.x-d.x,g.position.z-d.z)<34)streamRoom(d.room);
   // Clock: runs slowly, and travelling moves it on, so the light shifts as you cross the valley.
   if(hourTarget!==null){const diff=((hourTarget-hour)%24+24)%24;const step=Math.min(diff,dt*8);hour=(hour+step)%24;if(diff<.01)hourTarget=null;}
   else hour=OW.advanceClock(hour,dt,mode==='outside'?travelled:0);travelled=0;
   accLight+=dt;if(accLight>.1){accLight=0;applyLighting();}
   accLamps+=dt;if(accLamps>.5){accLamps=0;placeLamps();}
   accUi+=dt;if(accUi>.15){accUi=0;updateInteraction();}
   // Follow camera: the orbit target eases after the player and the camera keeps its offset.
   if(!transition){const p=g.position,want=v(p.x,p.y+(horse.state==='mounted'?2.2:mode==='inside'?1.5:1.4),p.z);if(mode==='inside'){want.set(p.x*.35,1.5,lerp(-.8,p.z,.25));}
    camOffset.copy(camera.position).sub(controls.target);followTarget.lerp(want,1-Math.exp(-dt*(mode==='inside'?3:7)));controls.target.copy(followTarget);camera.position.copy(followTarget).add(camOffset);
    if(mode==='outside'){const floor=OW.heightAt(camera.position.x,camera.position.z)+1.1;if(camera.position.y<floor)camera.position.y=floor;}}
  }
  renderer.toneMappingExposure=exposure*fade;controls.update();renderer.render(scene,camera);
 }
 function adaptQuality(dt){if(dt>1/40){slowFrames++;quickFrames=0;}else if(dt<1/58){quickFrames++;slowFrames=0;}
  let changed=false;if(slowFrames>20&&qualityScale>.6){qualityScale=Math.max(.6,qualityScale-.15);slowFrames=0;changed=true;}else if(quickFrames>240&&qualityScale<1){qualityScale=Math.min(1,qualityScale+.1);quickFrames=0;changed=true;}
  if(changed){renderer.setPixelRatio(basePixelRatio*qualityScale);resize();for(const m of moteSets)m.material.uniforms.uSize.value=60*renderer.getPixelRatio();}}
 updateHud();banner('OPEN WORLD','Village Square','Cottage, well, market stall and the general store');applyLighting();setPose(followPose(30,.9));frame=requestAnimationFrame(tick);$('w3-close').focus();
 build().catch(err=>{console.error(err);$('w3-load').textContent='Part of the world could not load. Placeholder scenery shown.';ready=true;});
 return {close,
  travel:id=>travelTo(OW.locationById(id)),
  teleport:(x,z,h=0)=>{if(mode==='inside')return;placePlayerOutside(x,z,h);setPose(followPose());},
  setHour:h=>{hour=((h%24)+24)%24;hourTarget=null;applyLighting();},
  mount,dismount,
  stats:()=>({...renderer.info.render,pixelRatio:renderer.getPixelRatio(),ready,mode,room:room?.id??null,zone:zone?.id??null,hour:+hour.toFixed(2),time:OW.timeAt(hour).id,weather:weatherLabel,weatherMix:{...weather},chunks:{...chunkStats,loaded:chunks.size},horse:horse.obj?horse.state:'loading',horsePos:[+horse.ride.x.toFixed(2),+horse.ride.z.toFixed(2)],whistle:horse.ride.whistle,player:[+player.g.position.x.toFixed(2),+player.g.position.y.toFixed(2),+player.g.position.z.toFixed(2)],transition:transition?.phase??null,objective:objectiveId,roomsStreamed:[...rooms.values()].filter(r=>r.ready).map(r=>r.id),bridgeDeck:walkHeight(96,-8),creekBed:OW.heightAt(96,-8)})};
}
export { LOCATIONS };

export {openRiding,RIDE_ASSETS} from './riding.js';
