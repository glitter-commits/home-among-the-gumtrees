import {fieldGuide} from './field-guide.js';
import * as T from './vendor/three.module.js';
import { OrbitControls } from './vendor/controls/OrbitControls.js';
import { loadGltfSilent, fitModel, playClips, enableShadows, relightBushlandModel, PUBLIC_STAGED_ASSETS } from './glb-loader.js';

const LOCATIONS = [
 {id:'home',name:'Homestead',category:'Family',sub:'Your cottage and veggie patch',action:'Tend the garden',type:'action',value:'garden',hot:[4.5,3.2],models:[['cottage.glb',-2.5,-2,8.0,0],['raised_bed.glb',4.8,-.6,2.8,0],['well.glb',-6,-5.7,1.5,0],['lantern_post.glb',7,-6,.6,0],['little_house_game_ready.glb',-7.6,1.6,6.8,.55],['3d_environment_and_props.glb',7.4,-5.8,5.4,Math.PI],['stylized_mushrooms.glb',-8.4,-5.2,2.6,0],['stylized_nature_diorama.glb',1.2,-12.8,11.5,0,true]]},
 {id:'kitchen',name:'Kitchen',category:'Family',sub:'Sunday scones and shared meals',action:'Cook together',type:'action',value:'together',hot:[0,3.45],interior:true,models:[['room_kitchen.glb',0,-1.7,11.2,0],['sandwich_assembly.glb',6,2.0,2.3,.9]]},
 {id:'lounge',name:'Living room',category:'Family',sub:'A quiet afternoon at home',action:'Put your feet up',type:'action',value:'rest',hot:[0,3.45],interior:true,models:[['room_living.glb',0,-1.4,11.4,0]]},
 {id:'market',name:'General store',category:'Town',sub:'Fresh produce and familiar faces',action:'Shop for local treats · $35',type:'visit',value:'market',hot:[1.9,3.6],models:[['room_shop.glb',-2.6,-2.5,8.0,0],['market_stall.glb',4.4,0,3.0,0],['crate.glb',5.8,1.8,1.0,0],['barrel.glb',-6,2.0,1.0,0]]},
 {id:'library',name:'Library',category:'Town',sub:'A whole world between the pages',action:'Borrow a book',type:'visit',value:'library',hot:[0,3.45],interior:true,models:[['room_library.glb',0,-1.6,11.3,0]]},
 {id:'cafe',name:'Country café',category:'Town',sub:'Lunch, milestones and a cup of tea',action:'Share a family meal',type:'action',value:'together',hot:[0,5.9],interior:true,models:[['stage__cafeteria__vintage_80.glb',0,-1.8,11.5,0],['sandwich_assembly.glb',5,2.2,2.2,0]]},
 {id:'creek',name:'The creek',category:'Outdoors',sub:'Follow the water beneath the old footbridge',action:'Explore the creek',type:'visit',value:'creek',hot:[-2.5,4.8],models:[['arched_bridge.glb',0,-.9,5.8,Math.PI/2],['rock_cluster.glb',-5,0.3,3.2,0],['tree_pine.glb',5,-5,3.8,0],['hand_painted_forest.glb',0,-13.2,15.5,0,true],['stylized_mushrooms.glb',7.4,2.2,2.1,.6]]},
 {id:'lookout',name:'Gumtree lookout',category:'Outdoors',sub:'The bush track above Wattle Creek',action:'Take in the view',type:'visit',value:'lookout',hot:[0,1.0],models:[['rock_cluster.glb',-5,-4.7,4.0,0],['free_quick_terrain_test.glb',0,-19,19,0],['lantern_post.glb',4,1.6,.75,0],['low_poly_environment.glb',-7.6,-7.4,8.4,.2],['sagano_bamboo_forest.glb',7.8,-12.4,13.5,.15,true],['stylized_enchanted_forest_diorama.glb',-8.2,-12.6,11.2,-.25,true]]},
 {id:'bay',name:'Wattle Cove',category:'Outdoors',sub:'Salt air, fishermen and the evening tide',action:'Walk the cove shore',type:'visit',value:'creek',hot:[1.4,4.2],coast:true,models:[['seaside_fishermen_diorama.glb',-3.7,-8,11.5,Math.PI],['rock_cluster.glb',-7.2,1.4,3.0,0],['lantern_post.glb',6.4,-5.4,.7,0],['low_poly_environment.glb',8.4,-9.2,6.2,Math.PI,true]]}
];
const SEASON_NAMES=['Spring','Summer','Autumn','Winter'];
const COLORS=[{grass:0x799769,sky:0xc8d9bc,fog:0xc8d9bc,light:0xffe1b0,leaf:0x82976e},{grass:0x949765,sky:0xefcf9f,fog:0xefcf9f,light:0xffdca0,leaf:0x929c57},{grass:0x8e8555,sky:0xe8bda0,fog:0xe8bda0,light:0xffca97,leaf:0xa48e59},{grass:0x657d70,sky:0xb2c6cb,fog:0xb2c6cb,light:0xe0e9f0,leaf:0x6d8b77}];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lerp=T.MathUtils.lerp;
const clamp=T.MathUtils.clamp;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const mat=(color,roughness=.93)=>new T.MeshStandardMaterial({color,roughness});
function mesh(g,m,x,y,z,parent){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;}
function box(parent,x,y,z,w,h,d,color){return mesh(new T.BoxGeometry(w,h,d),mat(color),x,y,z,parent);}
function cylinder(parent,x,y,z,r1,r2,h,color,count=10){return mesh(new T.CylinderGeometry(r1,r2,h,count),mat(color),x,y,z,parent);}
function sphere(parent,x,y,z,r,color,detail=1){return mesh(new T.IcosahedronGeometry(r,detail),mat(color),x,y,z,parent);}
function gum(parent,x,z,size,leaf){
 const tree=new T.Group();tree.position.set(x,0,z);tree.scale.setScalar(size);parent.add(tree);
 const trunk=cylinder(tree,0,1.65,0,.17,.24,3.3,0xc0b8a1,8);trunk.castShadow=true;
 const b=cylinder(tree,.53,2.8,0,.07,.11,1.55,0xb5ad98,8);b.rotation.z=-.84;
 const b2=cylinder(tree,-.35,2.55,-.25,.06,.1,1.35,0xbeb39e,8);b2.rotation.z=.65;
 for(const [px,py,pz,r] of [[-.64,3.25,.04,.87],[.65,3.5,0,1.02],[0,4.0,-.23,1.04],[.05,3.45,.7,.76],[-.7,3.85,-.6,.72]]){const a=sphere(tree,px,py,pz,r,leaf);a.scale.set(1.2,.62,.95);a.castShadow=true;}
}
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
 return {g,legs,arms:[armL,armR]};
}
function dispose(root){const geos=new Set(),mats=new Set(),tex=new Set();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){mats.add(m);for(const val of Object.values(m))if(val?.isTexture)tex.add(val);}});geos.forEach(g=>g.dispose());tex.forEach(t=>{t.dispose();if(t.source?.data?.close)t.source.data.close();});mats.forEach(m=>m.dispose());}
function pathMesh(parent,points,width,color){const group=new T.Group();parent.add(group);for(let i=1;i<points.length;i++){const [a,b]=[points[i-1],points[i]];const dx=b[0]-a[0],dz=b[1]-a[1];const o=box(group,(a[0]+b[0])/2,.015,(a[1]+b[1])/2,width,.03,Math.hypot(dx,dz)+width*.15,color);o.rotation.y=Math.atan2(dx,dz)}return group;}
function ring(parent,x,z,color=0xf7d39b){const ring=new T.Mesh(new T.RingGeometry(.52,.68,40),new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.93}));ring.rotation.x=-Math.PI/2;ring.position.set(x,.052,z);parent.add(ring);return ring;}
function floorDecoration(group,loc,col){
 const interior=loc.interior;const base=box(group,0,-.18,0,22,.34,22,interior?0x996f52:col.grass);base.receiveShadow=true;
 // A soft landscaped edge, quiet paths and hand-placed native greenery.
 if(!interior){
   for(let i=0;i<20;i++){const a=i/20*Math.PI*2,r=12.3+(i%3)*1.1;if(loc.coast && (Math.sin(a)<-.12||Math.sin(a)>.65))continue;gum(group,Math.cos(a)*r,Math.sin(a)*r,.9+(i%4)*.19,col.leaf)}
   for(let i=0;i<9;i++){const a=i/9*Math.PI*2;if(loc.coast && Math.sin(a)<.1)continue;const hill=sphere(group,Math.cos(a)*19,-1.5,Math.sin(a)*19,5.7,0x73866d,1);hill.scale.set(1.65,.47,1.4)}
   pathMesh(group,[[-9,7],[0,7],[7,5],[9,5]],1.5,0xc6af88);
   pathMesh(group,[[0,7],[0,-9]],1.6,0xc6af88);
   for(let i=0;i<50;i++){const x=Math.sin(i*17.531)*10.4,z=Math.cos(i*11.81)*10.4;if(loc.coast&&z<1)continue;if(Math.abs(x)<1.6||z>5.5&&z<8.5)continue;const o=cylinder(group,x,.085,z,.02,.105,.17,i%4===0?0xd6c281:0x75916a,5);o.rotation.z=Math.sin(i)*.3;}
   if(loc.id==='creek'){
      const water=box(group,0,.012,-.7,22,.045,2.8,0x5d8f99);water.material.roughness=.28;water.material.metalness=.13;
      for(let i=0;i<22;i++){const r=box(group,-10+i*.94,.045,-.65+Math.cos(i*1.4)*.85,.68,.012,.045,0x9dc2c0);r.rotation.y=.11;}
   }
   if(loc.coast){
      for(let i=0;i<13;i++)box(group,6,.13,-2.8-i*.37,1.6,.17,.34,0x966c4b);
      for(const x of [5.2,6.8])for(const z of [-3,-5,-7])box(group,x,.36,z,.16,.84,.16,0x684832);
      const tide=box(group,0,.01,-83,300,.05,160,0x3f6f7c);tide.material.roughness=.22;tide.material.metalness=.18;
      // Shallow water and shelves of rock soften the edges of the foreshore.
      box(group,0,-.52,0,160,.06,160,0x325d69);
      for(let i=0;i<18;i++){
        const x=-9+i*.48,z=-3.8-Math.sin(i*.53)*.57;
        const shelf=sphere(group,x,.02,z,.47+(i%4)*.11,i%2?0x564e49:0x716459,0);
        shelf.scale.set(1.3,.55,1);
      }
      for(let i=0;i<45;i++){
        const x=Math.sin(i*23.5)*21,z=-6-(i*13%28);
        box(group,x,.05,z,.45+(i%6)*.36,.01,.055,0x729a99);
      }
      const sand=box(group,0,.008,-1,22,.03,5,0xc2b089);
      for(let i=0;i<32;i++){const foam=box(group,-10+(i%16)*1.3,.05,-3.6-Math.floor(i/16)*2.8+Math.sin(i)*.25,.9,.012,.08,0xd5e4de);foam.rotation.y=.08;}
   }
   if(loc.id==='home')for(let i=0;i<14;i++){box(group,-10+i*1.45,.45,-9.5,.12,.9,.12,0xc9c3a7);if(i<13)box(group,-9.3+i*1.45,.56,-9.5,1.35,.10,.12,0xc9c3a7)}
   if(loc.id==='lookout'){const bench=box(group,2.2,.53,-1.4,2.5,.16,.65,0x8c6d55);for(const x of [1.25,3.1])box(group,x,.25,-1.4,.13,.5,.45,0x55675d);box(group,2.2,.93,-1.68,2.5,.57,.11,0x91735b);}
 }else{
   for(let i=0;i<22;i++)box(group,-10.5+i,.0,0,.018,.015,22,0x8c6b53);
   box(group,0,.02,6.1,12,.025,3.3,0xbba67e);
   const rug=box(group,0,.037,6.1,6.5,.025,2.6,0x637d70);
   for(let i=0;i<6;i++)box(group,-2.65+i*1.05,.055,6.1,.035,.012,2.45,0xd0c19b);
 }
}
export async function open3D({getState,saveFind,onAction,onClose}){
 const host=document.createElement('section');host.className='world3d';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label','Explore town in 3D');
 host.innerHTML=`<div class="world3d-top"><div class="world3d-brand"><span class="world3d-leaf">✳</span><div><strong id="w3-town"></strong><small id="w3-season"></small></div></div><div class="world3d-stats" id="w3-stats"></div><button class="world3d-close" id="w3-close" aria-label="Return to family game">Back to family <span>×</span></button></div>
 <nav class="world3d-nav" aria-label="Town locations">${LOCATIONS.map(p=>`<button data-location="${p.id}" aria-pressed="false"><small>${p.category}</small>${p.name}</button>`).join('')}</nav>
 <div class="world3d-stage" id="w3-stage"><div id="w3-canvas"></div><div class="world3d-location"><span>WANDER & DISCOVER</span><h2 id="w3-title"></h2><p id="w3-description"></p></div><div class="world3d-hint">Click ground to walk · Drag to orbit · Scroll to zoom<br>WASD / arrows · E to interact</div><div class="world3d-loading" id="w3-load" role="status">Loading your town…</div>
 <div class="world3d-pad" aria-label="Movement controls"><button data-move="up" aria-label="Walk up">↑</button><div><button data-move="left" aria-label="Walk left">←</button><button data-move="down" aria-label="Walk down">↓</button><button data-move="right" aria-label="Walk right">→</button></div></div>
 <div class="world3d-action"><div><small id="w3-ready">NEARBY ACTIVITY</small><strong id="w3-action-name"></strong><p id="w3-action-note"></p></div><button id="w3-interact">Walk over</button></div></div><div class="world3d-footer"><span id="w3-memory" role="status" aria-live="polite">Wander freely. Only choosing an activity spends seasonal time.</span><button id="w3-credits">Asset credits</button></div>`;
 document.body.append(host);
 const $=id=>host.querySelector('#'+id);
 const stage=$('w3-canvas');
 let renderer;
 try {renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});}
 catch(err){host.remove();throw new Error('WebGL could not start. The original 2D game remains available.');}
 const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.body.classList.add('exploring-3d');
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
 stage.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','Interactive 3D world');
 const scene=new T.Scene();const camera=new T.PerspectiveCamera(43,1,.1,180);camera.position.set(19,15,23);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.08;controls.enablePan=false;
 controls.minDistance=15;controls.maxDistance=42;controls.minPolarAngle=.36;controls.maxPolarAngle=1.24;controls.target.set(0,1.8,0);controls.update();
 const ambient=new T.HemisphereLight(0xfff3dc,0x596b6d,2.15);scene.add(ambient);
 const sun=new T.DirectionalLight(0xffe3ae,3);sun.position.set(-8,20,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-16;sun.shadow.camera.right=16;sun.shadow.camera.top=16;sun.shadow.camera.bottom=-16;sun.shadow.bias=-.00035;scene.add(sun);
 const raycaster=new T.Raycaster(),plane=new T.Plane(v(0,1,0),0),pointer=new T.Vector2();
 const keys=new Set();let group=null,player=null,npcs=[],hotspot=null,target=null,location=LOCATIONS[0],frame=0,stamp=performance.now(),generation=0,closed=false,blockers=[],loaded=0,failed=0,loading=false,mixers=[];
 const motion=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function updateHud(){const s=getState();$('w3-town').textContent=s.names.town;$('w3-season').textContent=SEASON_NAMES[s.season]+' · Year '+Math.min(s.year+1,35);$('w3-stats').innerHTML=`<span>♥ <b>${s.love}%</b></span><span>⚡ <b>${s.energy}%</b></span><span>\$${s.money.toLocaleString('en-AU')}</span><span>${s.actionsLeft}/3 moments</span>`;}
 function reason(){const s=getState();if(!s.started)return 'Begin your family story first.';if(s.year>=35)return 'Your family story is complete.';if(s.actionsLeft<1)return 'No activities left this season.';if(s.performed.includes(location.type==='visit'?'explore':location.value))return 'Already enjoyed this season.';if(location.value==='market'&&s.money<35)return 'You need $35 for this outing.';if(location.type==='visit'&&s.energy<({creek:10,library:6,market:8,lookout:14}[location.value]??12))return 'Not enough energy for this outing.';if(location.type==='action'&&location.value!=='rest'&&s.energy<12)return 'Rest before another activity.';return '';}
 function updateInteraction(){if(!player)return;const distance=player.g.position.distanceTo(v(location.hot[0],0,location.hot[1]));const close=distance<1.15;const why=reason();$('w3-action-name').textContent=location.action;$('w3-ready').textContent=close?'READY TO INTERACT':'NEARBY ACTIVITY';$('w3-action-note').textContent=why||(close?'Spend one seasonal activity here.':'Walk to the glowing marker to interact.');$('w3-interact').textContent=close?'Do activity':'Walk over';$('w3-interact').disabled=loading||!!why&&close;}
 function addAsset(def,token){
   const [name,x,z,width,rotation,decor]=def;
   return loadGltfSilent(name).then(gltf=>{
     if(closed||token!==generation){if(gltf)dispose(gltf.scene);return false;}
     if(!gltf){failed++;const fallback=box(group,x,.65,z,Math.min(width,3),1.2,Math.min(width,3),0xc2a181);fallback.castShadow=true;return false;}
     const model=gltf.scene.clone(true);
     if(!fitModel(model,x,z,width,rotation||0,name==='seaside_fishermen_diorama.glb'?-2.2:0)){dispose(model);failed++;return false;}
     enableShadows(model);
     relightBushlandModel(model,{coast:!!location.coast});
     group.add(model);loaded++;
     if(name!=='little_house_game_ready.glb'){const mixer=playClips(gltf,model);if(mixer)mixers.push(mixer);}
     // Decorative bushland and coastal dioramas stay off the walkable collision set.
     if(!decor&&width>=3.3&&z>-10&&location.id!=='creek'&&!location.coast)blockers.push({x,z,rx:Math.min(width*.45,4.5),rz:Math.min(width*.36,3.6)});
     return true;
   });
 }
 const guide=fieldGuide(host.querySelector('.world3d-top'),getState(),saveFind,walk);
 function makeScene(p){
   generation++;const token=generation;location=p;loading=true;loaded=0;failed=0;target=null;blockers=[];mixers=[];
   $('w3-load').hidden=false;$('w3-load').textContent='Loading '+p.name.toLowerCase()+'…';
   $('w3-title').textContent=p.name;$('w3-description').textContent=p.sub;host.querySelectorAll('[data-location]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.location===p.id)));
   if(group){scene.remove(group);dispose(group);}group=new T.Group();scene.add(group);
   const col=COLORS[getState().season];
   const dusk=p.coast?0x3d4a52:0x4a5348;
   scene.background=new T.Color(p.interior?0x9b9c8d:dusk);scene.fog=new T.FogExp2(p.interior?0x9b9c8d:(p.coast?0x4a5c64:0x5a6454),p.interior?.021:.016);sun.color.set(p.interior?col.light:0xffc48a);sun.intensity=p.interior?3:2.15;ambient.intensity=p.interior?2.15:1.55;
   floorDecoration(group,p,col);
   player=person(group,0xb77780,0x493b34,1);player.g.position.set(0,0,8);player.g.rotation.y=Math.PI;
   const s=getState();npcs=[];const chars=[{shirt:0x6a9c96,hair:0x554b38,scale:1.08,name:s.names.partner},...s.children.map((c,i)=>({shirt:[0xd9b5c1,0xb6b5e0,0x8ebcaf][i],hair:0x6b5443,scale:c.age<4?.50:c.age<12?.67:c.age<18?.83:1,name:c.name}))];
   chars.forEach((c,i)=>{const avatar=person(group,c.shirt,c.hair,c.scale);avatar.g.position.set(-4+1.4*i,0,7.3+(i%2)*.7);avatar.g.rotation.y=.3;avatar.phase=i*1.65;npcs.push(avatar);});
   hotspot=ring(group,p.hot[0],p.hot[1]);if(p.interior&&p.id!=='cafe')hotspot.position.y=.28;const light=new T.PointLight(0xffd6a0,12,4);light.position.set(p.hot[0],.45,p.hot[1]);group.add(light);
   if(!p.interior){for(const [lx,lz] of [[7,-6],[-6.2,3.4],[4.2,1.4],[p.hot[0],p.hot[1]]]){const lantern=new T.PointLight(0xffc27a,9,11);lantern.position.set(lx,2.15,lz);group.add(lantern);}}
   if(p.coast)camera.position.set(9,16,27);
   else camera.position.set(p.interior?16:19,p.interior?15:17,p.interior?21:23);
   controls.target.set(0,1.5,-.8);controls.update();
   guide.enter(group,p.interior?'inside':p.id);
   const models=[...p.models];
   if(p.id==='home'){
     if(s.improvements>=1){const table=box(group,-5.1,.77,4.2,2.2,.15,1.2,0x9b7753);table.castShadow=true;for(const x of [-5.85,-4.35])for(const z of [3.8,4.6])box(group,x,.36,z,.15,.72,.15,0x7d6044);for(const z of [3.25,5.15])box(group,-5.1,.42,z,2.2,.15,.42,0xa68a66);}
     if(s.improvements>=2)models.push(['raised_bed.glb',6.7,-3.3,2.8,0]);
     if(s.improvements>=3){for(let i=0;i<11;i++){const x=-6+i*.65;const bulb=sphere(group,x,3.1+Math.sin(i/10*Math.PI)*-.25,2.1,.07,0xffe0a0,1);bulb.material.emissive=new T.Color(0xffd081);bulb.material.emissiveIntensity=1.6;}}
   }
   Promise.all(models.map(a=>addAsset(a,token))).then(()=>{if(token!==generation||closed)return;loading=false;$('w3-load').hidden=true;if(failed)$('w3-memory').textContent=failed+' model(s) unavailable; placeholder scenery shown.';else $('w3-memory').textContent='All '+loaded+' scene models loaded. Wander freely or choose an activity.';updateInteraction();});
   updateHud();updateInteraction();
 }
 function blocked(x,z){
   if(location.coast&&z < -2.9&&(Math.abs(x-6)>.75||z < -7.35))return true;
   if(location.id==='creek'&&Math.abs(z+.7)<1.42&&Math.abs(x)>.95)return true;return blockers.some(b=>Math.abs(x-b.x)<b.rx&&Math.abs(z-b.z)<b.rz);}
 function walk(x,z){target={x:clamp(x,-10,10),z:clamp(z,-10,10)};}
 function doInteract(){if(!player||loading)return;const near=player.g.position.distanceTo(v(location.hot[0],0,location.hot[1]))<1.15;
   if(!near){walk(...location.hot);return;}
   const msg=reason();if(msg){$('w3-memory').textContent=msg;return;}
   const r=onAction(location.type,location.value);$('w3-memory').textContent=r.ok?r.title+' — '+r.text:r.text;updateHud();updateInteraction();
 }
 function resize(){const r=stage.getBoundingClientRect();if(r.width<1||r.height<1)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
 const observer=new ResizeObserver(resize);observer.observe(stage);resize();
 let startPoint=null;renderer.domElement.addEventListener('pointerdown',e=>startPoint=[e.clientX,e.clientY]);
 renderer.domElement.addEventListener('pointerup',e=>{if(!startPoint||Math.hypot(startPoint[0]-e.clientX,startPoint[1]-e.clientY)>7){startPoint=null;return;}startPoint=null;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.ray.intersectPlane(plane,v(0,0,0));if(hit){if(Math.hypot(hit.x-location.hot[0],hit.z-location.hot[1])<1.4)walk(...location.hot);else walk(hit.x,hit.z);}});
 const keymap={w:'up',arrowup:'up',a:'left',arrowleft:'left',s:'down',arrowdown:'down',d:'right',arrowright:'right'};
 const keydown=e=>{if(host.querySelector('dialog[open]'))return;const k=e.key.toLowerCase();if(k==='escape'){e.preventDefault();close();return;}if(k==='e'){if(!e.repeat)doInteract();e.preventDefault();return;}if(keymap[k]){keys.add(keymap[k]);target=null;e.preventDefault();}};
 const keyup=e=>{const k=e.key.toLowerCase();if(keymap[k])keys.delete(keymap[k]);};
 const blur=()=>keys.clear();window.addEventListener('keydown',keydown,true);window.addEventListener('keyup',keyup,true);window.addEventListener('blur',blur);
 host.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-move]');if(b){b.setPointerCapture(e.pointerId);keys.add(b.dataset.move);target=null;e.preventDefault();}});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(event,e=>{const b=e.target.closest('[data-move]');if(b)keys.delete(b.dataset.move);});
 host.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.location)makeScene(LOCATIONS.find(p=>p.id===b.dataset.location));else if(b.id==='w3-interact')doInteract();else if(b.id==='w3-close')close();else if(b.id==='w3-credits'){const credits=document.createElement('dialog');credits.className='world3d-credits';credits.innerHTML='<h2>Asset credits</h2><p>Starborn HD cottage, rooms and props: Ruby, reused with permission.</p><p><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> models (scaled and placed in our scenes):</p><ul><li><a href="https://sketchfab.com/3d-models/stage-cafeteria-vintage-80-7c3a976cc97547d2a651b2f1ce270e67" target="_blank" rel="noopener">Stage Cafeteria Vintage 80</a> by heyisah78.</li><li><a href="https://sketchfab.com/3d-models/free-quick-terrain-test-b0ad92e85bf242d9bf24009a40b4e4d2" target="_blank" rel="noopener">Quick Terrain Test</a> by Kris Teper.</li><li><a href="https://sketchfab.com/3d-models/sandwich-assembly-2ee0a6ea4b7547ad9ced7ec5aade37c9" target="_blank" rel="noopener">Sandwich Assembly</a> by charalamboscharalambous8.</li></ul><p>Three.js — MIT licence.</p><button>Close</button>';host.append(credits);credits.querySelector('button').onclick=()=>credits.close();credits.onclose=()=>credits.remove();credits.showModal();}});
 function close(){if(closed)return;closed=true;guide.close();generation++;cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('keydown',keydown,true);window.removeEventListener('keyup',keyup,true);window.removeEventListener('blur',blur);controls.dispose();scene.remove(group);if(group)dispose(group);renderer.dispose();renderer.forceContextLoss();host.remove();document.body.style.overflow=oldOverflow;document.body.classList.remove('exploring-3d');onClose?.();}
 let prevNear=false;
 function tick(now){if(closed)return;frame=requestAnimationFrame(tick);const dt=Math.min(.05,Math.max(0,(now-stamp)/1000));stamp=now;
   if(player){let moveX=0,moveZ=0;const g=player.g;
     const forward=v(0,0,0);camera.getWorldDirection(forward);forward.y=0;forward.normalize();const right=v(-forward.z,0,forward.x);
     if(keys.has('up')){moveX+=forward.x;moveZ+=forward.z;}if(keys.has('down')){moveX-=forward.x;moveZ-=forward.z;}if(keys.has('right')){moveX+=right.x;moveZ+=right.z;}if(keys.has('left')){moveX-=right.x;moveZ-=right.z;}
     if(target&&!keys.size){moveX=target.x-g.position.x;moveZ=target.z-g.position.z;if(Math.hypot(moveX,moveZ)<.13){target=null;moveX=moveZ=0;}}
     const mag=Math.hypot(moveX,moveZ);if(mag>.001){const dx=moveX/mag*Math.min(mag,3.8*dt),dz=moveZ/mag*Math.min(mag,3.8*dt);const x=clamp(g.position.x+dx,-10,10),z=clamp(g.position.z+dz,-10,10);if(!blocked(x,g.position.z))g.position.x=x;if(!blocked(g.position.x,z))g.position.z=z;g.rotation.y=Math.atan2(moveX,moveZ);const swing=motion?0:Math.sin(now*.013)*.45;player.legs[0].rotation.x=swing;player.legs[1].rotation.x=-swing;player.arms[0].rotation.x=-swing;player.arms[1].rotation.x=swing;}else for(const l of [...player.legs,...player.arms])l.rotation.x=lerp(l.rotation.x,0,.2);
     if(!motion){for(const n of npcs){n.g.rotation.y=.3+Math.sin(now*.0007+n.phase)*.18;}hotspot.scale.setScalar(1+Math.sin(now*.003)*.1);}
     for(const mixer of mixers)mixer.update(dt);
     g.position.y=lerp(g.position.y,location.interior&&location.id!=='cafe'&&Math.abs(g.position.x)<5&&g.position.z<4.2&&g.position.z>2.0?.26:0,.22);const near=g.position.distanceTo(v(location.hot[0],0,location.hot[1]))<1.15;if(near!==prevNear){prevNear=near;updateInteraction();}
     guide.update(g.position,camera);
   }controls.update();renderer.render(scene,camera);
 }
 makeScene(LOCATIONS[0]);frame=requestAnimationFrame(tick);$('w3-close').focus();return {close};
}
export { LOCATIONS, PUBLIC_STAGED_ASSETS };

export {openRiding,RIDE_ASSETS} from './riding.js';
