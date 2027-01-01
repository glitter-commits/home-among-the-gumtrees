import * as T from './vendor/three.module.js';
import {V,mat,shape,ell,box,rod,icoG} from './horse-rig.js';
import {TRAIL,CHECKPOINTS,LOGS,groundHeight,trackDistance} from './ride-physics.js';
import {loadGltfSilent,fitModel,enableShadows,playClips,relightBushlandModel} from './glb-loader.js';
import {applyGroundDetail,eucalyptTrunkGeometry,eucalyptLeafGeometry,eucalyptMaterials,rockGeometry,logGeometry,shrubGeometry,grassTuftGeometry,scatterAround,kitParts} from './bush-scenery.js';

// ---------------------------------------------------------------------------
// Shared atmosphere helpers. world3d.js imports these too, so both 3D scenes
// share one sky, one wind clock and one contact-shadow texture.
// Nothing here touches the DOM, so Node tests can import this module.
// ---------------------------------------------------------------------------
const REDUCED_MOTION=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
export const windTime={value:0};
export function tickWind(now=globalThis.performance?.now?.()??0){windTime.value=REDUCED_MOTION?0:now/1000;}
function extendCacheKey(material,tag){const key=material.customProgramCacheKey.bind(material);material.customProgramCacheKey=()=>key()+'|'+tag;}
/** Vertex sway for foliage. Displacement grows with the square of local height above `base`. */
export function applyWindSway(material,{base=0,scale=1,amp=.05,speed=1}={}){
 if(!material||material.userData.sway)return material;
 const u={uSwayBase:{value:base},uSwayScale:{value:scale},uSwayAmp:{value:REDUCED_MOTION?0:amp},uSwaySpeed:{value:speed}};material.userData.sway=u;
 const previous=material.onBeforeCompile;
 material.onBeforeCompile=(shader,renderer)=>{previous?.call(material,shader,renderer);Object.assign(shader.uniforms,u,{uWindTime:windTime});
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uWindTime,uSwayBase,uSwayScale,uSwayAmp,uSwaySpeed;').replace('#include <begin_vertex>',`#include <begin_vertex>
 {vec3 swayOrigin=(modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
 #ifdef USE_INSTANCING
  swayOrigin=(modelMatrix*vec4(instanceMatrix[3].xyz,1.0)).xyz;
 #endif
  float swayH=max(position.y-uSwayBase,0.0)*uSwayScale;swayH*=swayH;
  float swayPhase=swayOrigin.x*.23+swayOrigin.z*.19,swayT=uWindTime*uSwaySpeed;
  transformed.x+=(sin(swayT*1.6+swayPhase)*.65+sin(swayT*3.1+swayPhase*1.7)*.2)*swayH*uSwayAmp;
  transformed.z+=cos(swayT*1.2+swayPhase*1.3)*.45*swayH*uSwayAmp;}`);};
 extendCacheKey(material,'sway');material.onBeforeRender=()=>tickWind();return material;
}
/** Animated ripple normals for water surfaces (world-space, so ripples stay put as the camera moves). */
export function applyWaterShimmer(material,{scale=2.2,amp=.32,speed=1}={}){
 if(!material||material.userData.water)return material;
 const u={uWaterScale:{value:scale},uWaterAmp:{value:amp},uWaterSpeed:{value:REDUCED_MOTION?0:speed}};material.userData.water=u;
 const previous=material.onBeforeCompile;
 material.onBeforeCompile=(shader,renderer)=>{previous?.call(material,shader,renderer);Object.assign(shader.uniforms,u,{uWindTime:windTime});
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWaterWorld;').replace('#include <project_vertex>','#include <project_vertex>\nvWaterWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWaterWorld;uniform float uWindTime,uWaterScale,uWaterAmp,uWaterSpeed;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {vec2 wp=vWaterWorld.xz*uWaterScale;float wt=uWindTime*uWaterSpeed;
  float wdx=cos(wp.x+wt*1.1)*.5+cos((wp.x+wp.y)*1.9-wt*1.7)*.3+cos(wp.x*3.7+wp.y*.6+wt*2.6)*.2;
  float wdz=cos(wp.y*1.3-wt*.9)*.5+cos((wp.y-wp.x)*2.3+wt*1.4)*.3+cos(wp.y*4.1-wt*2.2)*.2;
  normal=normalize(normal+(viewMatrix*vec4(-wdx*uWaterAmp,0.0,-wdz*uWaterAmp,0.0)).xyz);}`);};
 extendCacheKey(material,'water');material.onBeforeRender=()=>tickWind();return material;
}
function radialTexture(white){const n=64,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),a=white?Math.pow(Math.max(0,1-r),2.2):Math.pow(T.MathUtils.smoothstep(1-r,0,1),1.5),i=(y*n+x)*4,c=white?255:0;d[i]=d[i+1]=d[i+2]=c;d[i+3]=Math.round(a*255);}const t=new T.DataTexture(d,n,n);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
let blobTexture=null,haloTexture=null;
export function contactShadowTexture(){return blobTexture??=radialTexture(false);}
export function haloTextureMap(){return haloTexture??=radialTexture(true);}
export function contactShadowMaterial(opacity=.5){return new T.MeshBasicMaterial({color:0x000000,map:contactShadowTexture(),transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false});}
/** A soft ambient-occlusion blob draped over the ground so props never look like they float. */
export function contactShadow(parent,x,z,width,depth,{rotation=0,opacity=.5,height=()=>0,lift=.02,segments=6}={}){
 const g=new T.PlaneGeometry(1,1,segments,segments);g.rotateX(-Math.PI/2);const p=g.attributes.position,c=Math.cos(rotation),s=Math.sin(rotation);
 for(let i=0;i<p.count;i++){const lx=p.getX(i)*width,lz=p.getZ(i)*depth,wx=x+lx*c+lz*s,wz=z-lx*s+lz*c;p.setXYZ(i,wx,height(wx,wz)+lift,wz);}
 g.computeBoundingSphere();const m=new T.Mesh(g,contactShadowMaterial(opacity));m.renderOrder=1;m.name='contact-shadow';parent.add(m);return m;
}
/** Procedural gradient sky dome drawn at infinity. Its horizon colour should match the scene fog colour. */
export function createSky({top=0x7d9db4,horizon=0xe9d6b4,ground=0x8f8b6e,sun=0xffd7a0,sunDir=new T.Vector3(-.6,.45,-.6)}={}){
 const uniforms={uTop:{value:new T.Color(top)},uHorizon:{value:new T.Color(horizon)},uGround:{value:new T.Color(ground)},uSunColor:{value:new T.Color(sun)},uSunDir:{value:sunDir.clone().normalize()},uSunSize:{value:.9992},uGlow:{value:.7},uStars:{value:0}};
 const material=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vDir;\nvoid main(){vDir=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0);gl_Position=p.xyww;gl_Position.z=p.w*.99999;}',
  fragmentShader:`varying vec3 vDir;uniform vec3 uTop,uHorizon,uGround,uSunColor,uSunDir;uniform float uSunSize,uGlow,uStars;
float starHash(vec3 p){p=fract(p*.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 d=normalize(vDir);float h=d.y;
 vec3 col=mix(uHorizon,uTop,pow(smoothstep(0.0,.62,h),.75));col=mix(col,uGround,1.0-smoothstep(-.2,0.0,h));
 float sd=max(dot(d,normalize(uSunDir)),0.0);col+=uSunColor*(pow(sd,7.0)*.32+pow(sd,60.0)*.45)*uGlow;
 col+=uSunColor*smoothstep(uSunSize,uSunSize+.0005,sd)*1.6*step(-.02,h);
 if(uStars>0.0){float s=step(.9978,starHash(floor(d*260.0)));col+=vec3(s*uStars*smoothstep(.04,.3,h));}
 gl_FragColor=vec4(col,1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`});
 const geometry=new T.SphereGeometry(1,32,16);geometry.boundingBox=new T.Box3(); // empty box: never counted as a solid obstacle
 const sky=new T.Mesh(geometry,material);sky.frustumCulled=false;sky.renderOrder=-100;sky.name='sky-dome';sky.raycast=()=>{};return sky;
}
/**
 * Riding-scene atmosphere: swaps the flat gradient for the shared sky dome,
 * matches fog to its horizon, softens sun shadows and adds a warm rim light.
 * Works on whatever lights the riding screen created and is a no-op for bare test scenes.
 */
function rideAtmosphere(scene){
 let oldSky=null,sun=null;for(const o of scene.children){if(o.isMesh&&o.material?.isShaderMaterial&&o.material.uniforms?.horizon)oldSky=o;if(o.isDirectionalLight&&o.castShadow)sun=o;}
 const horizon=new T.Color(0xf0c992);let sky=createSky({top:0x4e7eae,horizon,ground:0x7d7454,sun:0xffc888,sunDir:new T.Vector3(-.55,.38,-.62)});
 // Reuse the riding screen's own sky mesh (other riding code may hold a reference to it) and just swap in the new shader.
 if(oldSky){oldSky.material.dispose();oldSky.material=sky.material;sky.geometry.dispose();sky=oldSky;sky.frustumCulled=false;sky.renderOrder=-100;}else scene.add(sky);if(scene.fog)scene.fog.color.copy(horizon);else scene.fog=new T.FogExp2(horizon.getHex(),.008);scene.background=horizon.clone();
 if(sun){sun.shadow.radius=3.4;sun.shadow.normalBias=.08;sun.shadow.bias=-.00018;sun.shadow.intensity=.5;const dir=sky.material.uniforms.uSunDir.value;sky.onBeforeRender=()=>{dir.copy(sun.position).sub(sun.target.position).normalize();};
  const rim=new T.DirectionalLight(0xffb47a,1.15);rim.position.set(36,9,30);rim.name='rim-light';const fill=new T.DirectionalLight(0xc5d4ee,.55);fill.position.set(-20,14,40);fill.name='fill-light';scene.add(rim,fill);}
 if(scene.fog)scene.fog.density=.0052;
 return sky;
}
export function landscape(scene){
 rideAtmosphere(scene);const blobs=[];
 const ground=new T.PlaneGeometry(320,320,168,168);ground.rotateX(-Math.PI/2);ground.translate(0,0,20);
 const p=ground.attributes.position,cs=[],a=new T.Color(),grass=new T.Color(0x6d7840),path=new T.Color(0x9a4524),dry=new T.Color(0xa89858),litter=new T.Color(0x6a5438),hill=new T.Color(0x748044),rock=new T.Color(0x8d7d68);
 for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i),d=trackDistance(x,z),y=groundHeight(x,z);p.setY(i,y);const patch=.5+.5*Math.sin(x*.11+z*.09)*Math.cos(z*.07-x*.05);const slope=Math.abs(groundHeight(x+1.2,z)-groundHeight(x-1.2,z))+Math.abs(groundHeight(x,z+1.2)-groundHeight(x,z-1.2));a.copy(grass).lerp(dry,.34+.42*Math.sin(x*.12+z*.11)).lerp(litter,patch>.58?.78:patch>.42?.34:0).lerp(hill,T.MathUtils.smoothstep(y,1.6,7)).lerp(rock,T.MathUtils.smoothstep(slope,.7,2.4)).lerp(path,1-T.MathUtils.smoothstep(d,1.05,2.7));cs.push(a.r,a.g,a.b);}
 ground.setAttribute('color',new T.Float32BufferAttribute(cs,3));ground.computeVertexNormals();
 const groundMat=applyGroundDetail(new T.MeshStandardMaterial({vertexColors:true,roughness:1}),{scale:.22});
 const groundMesh=shape(scene,ground,groundMat,V());groundMesh.castShadow=false;groundMesh.receiveShadow=true;groundMesh.name='ride-ground';
 let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const dummy=new T.Object3D(),gum=eucalyptMaterials();applyWindSway(gum.leaf,{base:-1.8,scale:.42,amp:.06,speed:.85});
 const trunks=new T.InstancedMesh(eucalyptTrunkGeometry(),gum.trunk,210),crowns=new T.InstancedMesh(eucalyptLeafGeometry(),gum.leaf,210);
 let i=0;for(let attempt=0;attempt<2600&&i<210;attempt++){const x=-120+rnd()*240,z=-80+rnd()*220;if(trackDistance(x,z)<6.4||Math.hypot(x,z-14)<10)continue;const y=groundHeight(x,z),h=9.2+rnd()*6.4,s=1.12+rnd()*.42,crown=1.28+rnd()*.32;dummy.position.set(x,y,z);dummy.rotation.set((rnd()-.5)*.06,rnd()*6,(rnd()-.5)*.05);dummy.scale.set(s*1.35,h,s*1.35);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);dummy.position.set(x,y+h*.58,z);dummy.scale.setScalar(crown*s);dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);crowns.setColorAt(i,new T.Color().setHSL(.24+rnd()*.04,.18,.72+rnd()*.08));blobs.push([x,z,3.1+h*.08,3.1+h*.08]);i++;}
 trunks.count=crowns.count=i;trunks.castShadow=true;trunks.receiveShadow=true;crowns.castShadow=false;crowns.receiveShadow=false;scene.add(trunks,crowns);
 const grassmat=mat(0x8f9a52);grassmat.side=T.DoubleSide;applyWindSway(grassmat,{base:0,scale:2.2,amp:.09,speed:1.3});const gr=new T.InstancedMesh(grassTuftGeometry(),grassmat,4200);gr.name='ridge-grass';i=0;for(let n=0;n<20000&&i<4200;n++){const x=-78+rnd()*156,z=-44+rnd()*132;if(trackDistance(x,z)<2.8)continue;const h=.7+rnd()*.9;dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set((rnd()-.5)*.5,rnd()*6,(rnd()-.5)*.7);dummy.scale.set(1.15,h,1.15);dummy.updateMatrix();gr.setMatrixAt(i,dummy.matrix);gr.setColorAt(i++,new T.Color().setHSL(.16+rnd()*.1,.32,.38+rnd()*.16));}gr.count=i;scene.add(gr);
 const rockMat=mat(0x8b8478),logMat=mat(0x6d5840),shrubMat=applyWindSway(mat(0x6f7d52),{base:0,scale:1.4,amp:.05,speed:1.1});
 const rocks=scatterAround(86,rnd,(x,z)=>trackDistance(x,z)>4.2&&Math.hypot(x,z-14)>8,{x0:-86,z0:-48,w:172,d:150});
 const logs=scatterAround(34,rnd,(x,z)=>trackDistance(x,z)>5&&Math.hypot(x,z-14)>9,{x0:-80,z0:-44,w:160,d:140});
 const shrubs=scatterAround(110,rnd,(x,z)=>trackDistance(x,z)>4.4&&Math.hypot(x,z-14)>8,{x0:-84,z0:-46,w:168,d:146});
 rocks.push([-9.5,24,1.3,.4],[8.2,27,1.1,1.2],[-14,33,1.6,.8],[12,36,1.2,2.1],[-6,41,.9,.3]);
 logs.push([-11,29,1,.7],[10.5,31,1.1,2.4]);
 shrubs.push([-7.5,22,1.2,.2],[7.4,23,1.1,1.5],[-12,38,1.3,.9],[13,40,1,.4]);
 const rockMesh=new T.InstancedMesh(rockGeometry(),rockMat,rocks.length),logMesh=new T.InstancedMesh(logGeometry(),logMat,logs.length),shrubMesh=new T.InstancedMesh(shrubGeometry(),shrubMat,shrubs.length);rockMesh.name='ridge-rocks';shrubMesh.name='ridge-shrubs';
 rocks.forEach(([x,z,s,yaw],n)=>{dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set(0,yaw,0);dummy.scale.setScalar(s);dummy.updateMatrix();rockMesh.setMatrixAt(n,dummy.matrix);blobs.push([x,z,1.6*s,1.4*s]);});
 logs.forEach(([x,z,s,yaw],n)=>{dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set(0,yaw,0);dummy.scale.set(s,1,s);dummy.updateMatrix();logMesh.setMatrixAt(n,dummy.matrix);});
 shrubs.forEach(([x,z,s,yaw],n)=>{dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set(0,yaw,0);dummy.scale.setScalar(.8+s*.5);dummy.updateMatrix();shrubMesh.setMatrixAt(n,dummy.matrix);shrubMesh.setColorAt(n,new T.Color().setHSL(.23+rnd()*.05,.28,.32+rnd()*.1));});
 for(const m of [rockMesh,logMesh,shrubMesh]){m.castShadow=true;m.receiveShadow=true;scene.add(m);}
 const wood=mat(0x70553a),bark=mat(0x705f47),cream=mat(0xe5d9ad),roof=mat(0x655a45);
 for(const o of LOGS){const g=new T.Group();g.position.set(o.x,groundHeight(o.x,o.z),o.z);g.rotation.y=o.angle;scene.add(g);const log=shape(g,new T.CylinderGeometry(.19,.25,o.radius*2,12),bark,V(0,.49,0));log.rotation.z=Math.PI/2;for(const s of [-1,1])box(g,wood,s*1.85,.23,0,.22,.45,.65);blobs.push([o.x,o.z,o.radius*2+.9,1.3,o.angle]);}
 const gates=CHECKPOINTS.map((c,i)=>{const g=new T.Group(),y=groundHeight(c.x,c.z);g.position.set(c.x,y,c.z);const prev=i?CHECKPOINTS[i-1]:{x:0,z:14};g.rotation.y=Math.atan2(c.x-prev.x,c.z-prev.z);scene.add(g);const material=mat(0xdacb92);for(const s of [-1,1]){blobs.push([c.x+Math.cos(g.rotation.y)*s*3.3,c.z-Math.sin(g.rotation.y)*s*3.3,.7,.7]);box(g,wood,s*3.3,.9,0,.16,1.8,.16);box(g,material,s*3.3,1.8,0,.35,.14,.35);}const ring=shape(g,new T.TorusGeometry(.45,.045,8,28),new T.MeshBasicMaterial({color:0xffdd8a}),V(0,2.4,0));ring.visible=false;return {g,ring,material};});
 const stable=new T.Group();stable.position.set(-7,groundHeight(-7,12),12);scene.add(stable);box(stable,cream,0,1.3,0,4.5,2.6,5);box(stable,wood,2.27,1.0,0,.06,2,1.7);const r=shape(stable,new T.CylinderGeometry(3.1,3.1,5.5,3),roof,V(0,2.47,0));r.rotation.x=Math.PI/2;r.rotation.z=Math.PI/6;r.scale.set(1,1,.46);blobs.push([-7,12,6.4,7]);
 for(let i=0;i<10;i++){const x=-12+i*2,z=8;blobs.push([x,z,.5,.5]);box(scene,wood,x,groundHeight(x,z)+.65,z,.11,1.3,.11);if(i)for(const yy of [.42,.91])rod(scene,wood,V(x-2,groundHeight(x-2,z)+yy,z),V(x,groundHeight(x,z)+yy,z),.045);}
 const hitch=[];
 for(const [hx,hz] of [[-4.2,11.2],[3.6,12.4],[-10.5,16.8]]){
  const post=new T.Group();post.position.set(hx,groundHeight(hx,hz),hz);scene.add(post);
  box(post,wood,0,.72,0,.14,1.44,.14);box(post,cream,0,1.38,0,.42,.08,.08);
  hitch.push({x:hx,z:hz});
 }
 const paddock=new T.Group();paddock.position.set(-16,groundHeight(-16,10),10);scene.add(paddock);
 box(paddock,mat(0x6d7a4a),0,.04,0,7.2,.08,5.4);
 const trough=box(paddock,wood,1.8,.28,1.4,1.4,.36,.55);
 trough.receiveShadow=true;
 scene.add(groundBlobs(blobs));
 scene.userData.ridgeScatter={rocks,logs,shrubs,grass:gr};
 return {gates,hitch,paddock:{x:-16,z:10}};
}

export const RIDE_SCENERY=Object.freeze([
 ['stylized_nature_diorama.glb',26,22,16,.4],
 ['3d_environment_and_props.glb',-18,8,9,Math.PI],
 ['stylized_mushrooms.glb',9,20,3.2,.3],
 ['little_house_game_ready.glb',-12,18,8.2,.4],
 ['seaside_fishermen_diorama.glb',42,-8,22,Math.PI]
]);
export const RIDE_LAZY_SCENERY=Object.freeze([]);

async function placeRideModel(scene,def,mixers){
 const [name,x,z,width,rotation]=def;
 const gltf=await loadGltfSilent(name);
 if(!gltf)return false;
 const y=groundHeight(x,z);
 const model=gltf.scene.clone(true);
 if(!fitModel(model,x,z,width,rotation||0,y-(name==='rock_terrain.glb'||name==='free_quick_terrain_test.glb'?1.4:0)))return false;
 enableShadows(model,name==='rock_terrain.glb'?8:48);
 relightBushlandModel(model,{distant:name==='rock_terrain.glb'||name==='free_quick_terrain_test.glb'||name==='little_house_game_ready.glb',coast:name==='seaside_fishermen_diorama.glb'});
 scene.add(model);
 if(name!=='little_house_game_ready.glb'){const mixer=playClips(gltf,model);if(mixer)mixers.push(mixer);}
 return true;
}

function placeKit(scene,kit,items,partNames,scaleMul){
 const dummy=new T.Object3D();
 partNames.forEach((name,idx)=>{
  const part=kit[name],mine=items.filter((_,n)=>n%partNames.length===idx);if(!part||!mine.length)return;
  const mesh=new T.InstancedMesh(part.geometry,part.material,mine.length);mesh.castShadow=true;mesh.receiveShadow=true;mesh.name='kaykit-'+name;
  mine.forEach(([x,z,s,yaw],n)=>{dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set(0,yaw,0);dummy.scale.setScalar((.55+s*.55)*scaleMul);dummy.updateMatrix();mesh.setMatrixAt(n,dummy.matrix);});
  scene.add(mesh);
 });
}

export async function dressRidge(scene,{lazyRock=true}={}){
 const mixers=[];
 const kitGltf=await loadGltfSilent('kaykit_bushland.glb');
 if(kitGltf){
  const kit=kitParts(kitGltf.scene),scatter=scene.userData.ridgeScatter||{};
  for(const name of ['ridge-rocks','ridge-shrubs']){const old=scene.getObjectByName(name);if(old)old.visible=false;}
  placeKit(scene,kit,scatter.rocks||[],['rock_a','rock_b','rock_c'],2.35);
  placeKit(scene,kit,scatter.shrubs||[],['bush_a','bush_b'],1.25);
  const tufts=scene.getObjectByName('ridge-grass');if(tufts)tufts.visible=true;
  const grassItems=[];let seed=91;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let n=0;n<280;n++){const x=-78+rnd()*156,z=-44+rnd()*132;if(trackDistance(x,z)<2.6)continue;grassItems.push([x,z,.7+rnd()*.7,rnd()*6]);}
  placeKit(scene,kit,grassItems,['grass_a','grass_b'],0.9);
  scene.traverse(o=>{if((o.name||'').startsWith('kaykit-grass'))o.castShadow=false;});
 }
 await Promise.all(RIDE_SCENERY.map(def=>placeRideModel(scene,def,mixers)));
 if(lazyRock){
  const start=()=>{for(const def of RIDE_LAZY_SCENERY)placeRideModel(scene,def,mixers);};
  if(typeof requestIdleCallback==='function')requestIdleCallback(start,{timeout:1200});
  else setTimeout(start,180);
 }
 return mixers;
}



/** One instanced draw call of soft contact shadows, each tilted to the local ground normal. */
function groundBlobs(list){
 const plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);const blobs=new T.InstancedMesh(plane,contactShadowMaterial(.42),list.length),o=new T.Object3D(),up=V(0,1,0),n=V(),q=new T.Quaternion(),e=.35;
 list.forEach(([x,z,w,d,angle=0],idx)=>{n.set(groundHeight(x-e,z)-groundHeight(x+e,z),2*e,groundHeight(x,z-e)-groundHeight(x,z+e)).normalize();o.position.set(x,groundHeight(x,z)+.045,z);q.setFromUnitVectors(up,n);o.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(up,angle));o.scale.set(w,1,d);o.updateMatrix();blobs.setMatrixAt(idx,o.matrix);});
 blobs.renderOrder=1;blobs.name='contact-shadows';return blobs;
}

// ---------------------------------------------------------------------------
// Open-world weather and wayfinding effects (used by the town explorer).
// Each is one draw call, animated on the GPU, and follows the camera where it
// needs to so it costs the same anywhere in the world.
// ---------------------------------------------------------------------------
/** Light rain: streaks that wrap around the camera in a 50 m box. Set opacity 0..1. */
export function createRain(count=2400,box=50,height=24){
 const pos=new Float32Array(count*6),end=new Float32Array(count*2);let s=7;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 for(let i=0;i<count;i++){const x=rnd()*box,y=rnd()*height,z=rnd()*box;pos.set([x,y,z,x,y,z],i*6);end[i*2+1]=1;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('tail',new T.BufferAttribute(end,1));
 const uniforms={uTime:windTime,uCenter:{value:new T.Vector3()},uOpacity:{value:0},uBox:{value:box},uHeight:{value:height},uColor:{value:new T.Color(0xc8d4dc)}};
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`attribute float tail;uniform float uTime,uBox,uHeight;uniform vec3 uCenter;varying float vTail;
void main(){vec3 p=position;p.x=uCenter.x+mod(p.x-uCenter.x+uBox*.5,uBox)-uBox*.5;p.z=uCenter.z+mod(p.z-uCenter.z+uBox*.5,uBox)-uBox*.5;
 p.y=uCenter.y-6.0+mod(p.y-uTime*13.0,uHeight);p+=vec3(.12,.55,.05)*tail;vTail=tail;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
  fragmentShader:'uniform float uOpacity;uniform vec3 uColor;varying float vTail;\nvoid main(){float a=uOpacity*mix(.42,.04,vTail);if(a<.004)discard;gl_FragColor=vec4(uColor,a);}'});
 const lines=new T.LineSegments(g,material);lines.frustumCulled=false;lines.renderOrder=4;lines.name='rain';lines.raycast=()=>{};
 return {object:lines,update(center,opacity){uniforms.uCenter.value.copy(center);uniforms.uOpacity.value=opacity;lines.visible=opacity>.01;}};
}
/** Soft camera-facing billboards (mist banks, smoke puffs) as one instanced draw. offset = x,y,z,size; seed drifts each one. */
function softBillboards(count,{color=0xffffff,alpha=.3,near=5,rise=0,life=0}={}){
 const base=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry();g.index=base.index;g.setAttribute('position',base.getAttribute('position'));g.setAttribute('uv',base.getAttribute('uv'));g.instanceCount=count;
 const offset=new T.InstancedBufferAttribute(new Float32Array(count*4),4),seed=new T.InstancedBufferAttribute(new Float32Array(count),1);for(let i=0;i<count;i++)seed.array[i]=(Math.sin(i*91.7)*43758.5453)%1;
 offset.setUsage(T.DynamicDrawUsage);g.setAttribute('offset',offset);g.setAttribute('seed',seed);
 const uniforms={uTime:windTime,uOpacity:{value:0},uColor:{value:new T.Color(color)},uWarm:{value:new T.Color(0xffb35c)},uWarmth:{value:0},uNear:{value:near},uRise:{value:rise},uLife:{value:life},uAlpha:{value:alpha}};
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 offset;attribute float seed;uniform float uTime,uRise,uLife,uNear;varying vec2 vUv;varying float vFade,vT;
void main(){vUv=uv;float t=uLife>0.0?fract(uTime/uLife+abs(seed)):0.0;vT=t;vec3 c=offset.xyz;float size=offset.w*(uLife>0.0?(.45+1.3*t):1.0);
 c.y+=uRise*t;c.x+=sin(uTime*.21+seed*17.0)*(uLife>0.0?2.6*t:1.5)+t*t*uRise*.35;c.z+=cos(uTime*.17+seed*11.0)*(uLife>0.0?1.2*t:1.5);
 vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vec3 p=c+(right*position.x+up*position.y)*size;vec4 mv=viewMatrix*vec4(p,1.0);vFade=smoothstep(uNear*.4,uNear,-mv.z)*(uLife>0.0?smoothstep(0.0,.12,t)*(1.0-smoothstep(.55,1.0,t)):1.0);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float uOpacity,uAlpha,uWarmth;uniform vec3 uColor,uWarm;varying vec2 vUv;varying float vFade,vT;
void main(){vec2 d=vUv-.5;float r=length(d)*2.0;float a=pow(max(0.0,1.0-r),1.6)*(.75+.25*sin(atan(d.y,d.x)*3.0+vT*6.0));a*=uOpacity*uAlpha*vFade;if(a<.003)discard;
 vec3 col=mix(uColor,uWarm,uWarmth*(1.0-vT));gl_FragColor=vec4(col,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`});
 const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;mesh.renderOrder=5;mesh.raycast=()=>{};
 return {mesh,offset,uniforms};
}
/** Valley mist: banks of soft fog that hug the ground around the camera. update() re-seats them every so often. */
export function createMist(count=70,radius=70){
 const b=softBillboards(count,{color:0xe4e8ec,alpha:.32,near:9}),slots=[];let s=11;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 for(let i=0;i<count;i++)slots.push([rnd()*radius*2-radius,rnd()*radius*2-radius,9+rnd()*16,.6+rnd()*3.2]);
 b.mesh.name='valley-mist';
 return {object:b.mesh,uniforms:b.uniforms,update(cx,cz,height,opacity,color){
  b.uniforms.uOpacity.value=opacity;b.mesh.visible=opacity>.01;if(color)b.uniforms.uColor.value.copy(color);if(!b.mesh.visible)return;
  const a=b.offset.array,span=radius*2;slots.forEach(([ox,oz,size,lift],i)=>{const x=cx+((ox-cx)%span+span*1.5)%span-radius,z=cz+((oz-cz)%span+span*1.5)%span-radius;a.set([x,height(x,z)+lift,z,size],i*4);});b.offset.needsUpdate=true;}};
}
/** A rising smoke plume (chimney smoke or a lantern beacon). Warmth tints the base, as if lit by a lantern below. */
export function createSmoke(count=26,{height=22,life=9,size=2.4,color=0xd9d6d0}={}){
 const b=softBillboards(count,{color,alpha:.42,near:3,rise:height,life});for(let i=0;i<count;i++)b.offset.array.set([0,0,0,size*(.7+.6*((i*.618)%1))],i*4);
 b.mesh.name='smoke';b.mesh.frustumCulled=false;
 return {object:b.mesh,uniforms:b.uniforms,place(x,y,z){const a=b.offset.array;for(let i=0;i<count;i++){a[i*4]=x+((i*.37)%1-.5)*.5;a[i*4+1]=y;a[i*4+2]=z+((i*.71)%1-.5)*.5;}b.offset.needsUpdate=true;},set(opacity,warmth=0){b.uniforms.uOpacity.value=opacity;b.uniforms.uWarmth.value=warmth;b.mesh.visible=opacity>.01;}};
}

/** Lightweight pooled hoof dust: one Points draw call, per-particle fade through vertex alpha. */
export function createHoofDust(scene,{max=240,onTrack=(x,z)=>trackDistance(x,z)<3.4}={}){
 const pos=new Float32Array(max*3),col=new Float32Array(max*4),geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',new T.BufferAttribute(col,4).setUsage(T.DynamicDrawUsage));geo.setDrawRange(0,0);
 const size=32,px=new Uint8Array(size*size*4);for(let i=0;i<size*size;i++){const x=(i%size+.5)/size*2-1,y=((i/size|0)+.5)/size*2-1,a=Math.max(0,1-Math.hypot(x,y));px[i*4]=px[i*4+1]=px[i*4+2]=255;px[i*4+3]=Math.round(255*a*a*(3-2*a));}
 const map=new T.DataTexture(px,size,size);map.needsUpdate=true;
 const points=new T.Points(geo,new T.PointsMaterial({size:3.4,map,vertexColors:true,transparent:true,depthWrite:false,sizeAttenuation:true}));points.frustumCulled=false;points.renderOrder=2;scene.add(points);
 const P=[],tan=new T.Color(0xc2a77c),grass=new T.Color(0x9c9a6c);
 function spawn(x,y,z,count,strength,heading){if(P.length>=max)return;const dusty=onTrack(x,z),c=dusty?tan:grass;if(!dusty)count=Math.ceil(count*.45);
  for(let i=0;i<count&&P.length<max;i++){const a=Math.random()*Math.PI*2,h=(.25+Math.random()*.75)*strength,back=-(.4+Math.random()*.8)*strength;
   P.push({x:x+Math.cos(a)*.08,y:y+.03,z:z+Math.sin(a)*.08,vx:Math.cos(a)*h+Math.sin(heading)*back,vy:(.35+Math.random()*.8)*strength,vz:Math.sin(a)*h+Math.cos(heading)*back,life:0,max:.95+Math.random()*.9,r:c.r,g:c.g,b:c.b,alpha:dusty?.95:.62});}}
 function update(dt){const drag=Math.exp(-dt*2.6);let n=0;
  for(let i=P.length-1;i>=0;i--){const q=P[i];q.life+=dt;if(q.life>=q.max){P[i]=P[P.length-1];P.pop();continue;}q.vx*=drag;q.vz*=drag;q.vy=q.vy*drag-.9*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;}
  for(const q of P){const t=q.life/q.max,fade=Math.min(1,t*6)*(1-t)*(1-t);pos[n*3]=q.x;pos[n*3+1]=q.y;pos[n*3+2]=q.z;col[n*4]=q.r;col[n*4+1]=q.g;col[n*4+2]=q.b;col[n*4+3]=q.alpha*fade;n++;}
  geo.setDrawRange(0,n);if(n){geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;}}
 return {points,spawn,update};
}
