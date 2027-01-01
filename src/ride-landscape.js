import * as T from './vendor/three.module.js';
import {V,mat,shape,ell,box,rod,icoG} from './horse-rig.js';
import {TRAIL,CHECKPOINTS,LOGS,groundHeight,trackDistance} from './ride-physics.js';
import {loadGltfSilent,fitModel,enableShadows,playClips,relightBushlandModel} from './glb-loader.js';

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
 const horizon=new T.Color(0xe7d3b0);let sky=createSky({top:0x7896b0,horizon,ground:0x9a9672,sun:0xffd9a2});
 // Reuse the riding screen's own sky mesh (other riding code may hold a reference to it) and just swap in the new shader.
 if(oldSky){oldSky.material.dispose();oldSky.material=sky.material;sky.geometry.dispose();sky=oldSky;sky.frustumCulled=false;sky.renderOrder=-100;}else scene.add(sky);if(scene.fog)scene.fog.color.copy(horizon);else scene.fog=new T.FogExp2(horizon.getHex(),.008);scene.background=horizon.clone();
 if(sun){sun.shadow.radius=3;sun.shadow.normalBias=.03;const dir=sky.material.uniforms.uSunDir.value;sky.onBeforeRender=()=>{dir.copy(sun.position).sub(sun.target.position).normalize();};
  const rim=new T.DirectionalLight(0xffb47a,1.05);rim.position.set(36,9,30);rim.name='rim-light';const fill=new T.DirectionalLight(0xb7c8e6,.3);fill.position.set(-20,14,40);fill.name='fill-light';scene.add(rim,fill);}
 return sky;
}
export function landscape(scene){
 rideAtmosphere(scene);const blobs=[];
 const ground=new T.PlaneGeometry(190,190,145,145);ground.rotateX(-Math.PI/2);ground.translate(0,0,20);
 const p=ground.attributes.position,cs=[],a=new T.Color(),grass=new T.Color(0x566d40),path=new T.Color(0xae8d66),dry=new T.Color(0x86844c);
 for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i),d=trackDistance(x,z);p.setY(i,groundHeight(x,z));a.copy(grass).lerp(dry,.5+.32*Math.sin(x*.14+z*.13)).lerp(path,1-T.MathUtils.smoothstep(d,2.2,4.8));cs.push(a.r,a.g,a.b);}
 ground.setAttribute('color',new T.Float32BufferAttribute(cs,3));ground.computeVertexNormals();const pixels=new Uint8Array(128*128*4);let ns=3492;for(let i=0;i<128*128;i++){ns=(1664525*ns+1013904223)>>>0;const x=i%128,y=i>>7,n=ns/4294967296,m=.84,v=Math.max(55,Math.min(255,Math.round(255*(m+n*.24))));pixels[i*4]=v;pixels[i*4+1]=v;pixels[i*4+2]=v;pixels[i*4+3]=255;}const texture=new T.DataTexture(pixels,128,128);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(39,39);texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;shape(scene,ground,new T.MeshStandardMaterial({vertexColors:true,map:texture,roughness:1}),V());
 let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const dummy=new T.Object3D(),trunks=new T.InstancedMesh(new T.CylinderGeometry(.11,.26,1,9),mat(0xc1b7a0),155),crowns=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),mat(0x718359),155*5),branches=new T.InstancedMesh(new T.CylinderGeometry(.04,.095,1,7),mat(0xb0a78f),155*3);
 let i=0,j=0,k=0;for(let attempt=0;attempt<1300&&i<155;attempt++){const x=-83+rnd()*166,z=-47+rnd()*137;if(trackDistance(x,z)<7||Math.hypot(x,z-14)<11)continue;const y=groundHeight(x,z),h=5.8+rnd()*5.4;dummy.position.set(x,y+h*.5,z);dummy.rotation.set(0,0,(rnd()-.5)*.075);dummy.scale.set(1,h,1);dummy.updateMatrix();trunks.setMatrixAt(i++,dummy.matrix);blobs.push([x,z,3.4+h*.18,3.4+h*.18]);
 for(let l=0;l<5;l++){const t=rnd()*Math.PI*2,rad=l===0?0:1.4+rnd()*1.3;dummy.position.set(x+Math.cos(t)*rad,y+h-.5+rnd()*1.2,z+Math.sin(t)*rad);dummy.rotation.set(rnd(),rnd()*6,rnd());dummy.scale.set(1.7+rnd()*1.6,1+rnd()*.7,1.7+rnd()*1.5);dummy.updateMatrix();crowns.setMatrixAt(j,dummy.matrix);crowns.setColorAt(j++,new T.Color().setHSL(.19+rnd()*.08,.25+rnd()*.16,.33+rnd()*.18));}
 for(let l=0;l<3;l++){const t=rnd()*6.28,start=V(x,y+h*.56,z),end=V(x+Math.cos(t)*2.1,y+h*.9,z+Math.sin(t)*2.1),v=end.clone().sub(start);dummy.position.copy(start).add(end).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(V(0,1,0),v.clone().normalize());dummy.scale.set(1,v.length(),1);dummy.updateMatrix();branches.setMatrixAt(k++,dummy.matrix);}}
 for(const [m,count] of [[trunks,i],[crowns,j],[branches,k]]){m.count=count;m.castShadow=true;m.receiveShadow=true;scene.add(m);}
 applyWindSway(crowns.material,{base:-1,scale:.5,amp:.07,speed:.8});
 const blade=new T.BufferGeometry();blade.setAttribute('position',new T.Float32BufferAttribute([-.07,0,0,.07,0,0,.035,.34,.04,0,0,-.07,0,0,.07,-.04,.39,.03,-.10,0,-.04,.02,0,.02,-.12,.27,.05],3));blade.computeVertexNormals();const grassmat=mat(0xa2a65b);grassmat.side=T.DoubleSide;applyWindSway(grassmat,{base:0,scale:2.6,amp:.09,speed:1.3});const gr=new T.InstancedMesh(blade,grassmat,6500);i=0;for(let n=0;n<28000&&i<6500;n++){const x=-75+rnd()*150,z=-41+rnd()*125;if(trackDistance(x,z)<3.5)continue;const h=.55+rnd()*.8;dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set((rnd()-.5)*.5,rnd()*6,(rnd()-.5)*.7);dummy.scale.set(1,h,1);dummy.updateMatrix();gr.setMatrixAt(i,dummy.matrix);gr.setColorAt(i++,new T.Color().setHSL(.12+rnd()*.14,.28,.35+rnd()*.22));}gr.count=i;scene.add(gr);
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
 return {gates,hitch,paddock:{x:-16,z:10}};
}

export const RIDE_SCENERY=Object.freeze([
 ['low_poly_environment.glb',-28,42,16,.2],
 ['free_quick_terrain_test.glb',6,78,62,0],
 ['hand_painted_forest.glb',-32,38,26,.35],
 ['stylized_enchanted_forest_diorama.glb',30,46,22,-.2],
 ['sagano_bamboo_forest.glb',-34,18,28,.12],
 ['stylized_nature_diorama.glb',26,22,16,.4],
 ['3d_environment_and_props.glb',-18,8,9,Math.PI],
 ['stylized_mushrooms.glb',9,20,3.2,.3],
 ['little_house_game_ready.glb',-12,18,8.2,.4],
 ['seaside_fishermen_diorama.glb',42,-8,22,Math.PI]
]);
export const RIDE_LAZY_SCENERY=Object.freeze([
 ['rock_terrain.glb',8,88,46,.08]
]);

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

export async function dressRidge(scene,{lazyRock=true}={}){
 const mixers=[];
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
