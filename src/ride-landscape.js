import * as T from './vendor/three.module.js';
import {V,mat,shape,ell,box,rod,icoG} from './horse-rig.js';
import {TRAIL,CHECKPOINTS,LOGS,groundHeight,trackDistance} from './ride-physics.js';
import {loadGltfSilent,fitModel,enableShadows,playClips,relightBushlandModel} from './glb-loader.js';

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
export function landscape(scene){
 const ground=new T.PlaneGeometry(190,190,145,145);ground.rotateX(-Math.PI/2);ground.translate(0,0,20);
 const p=ground.attributes.position,cs=[],a=new T.Color(),grass=new T.Color(0x566d40),path=new T.Color(0xae8d66),dry=new T.Color(0x86844c);
 for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i),d=trackDistance(x,z);p.setY(i,groundHeight(x,z));a.copy(grass).lerp(dry,.5+.32*Math.sin(x*.14+z*.13)).lerp(path,1-T.MathUtils.smoothstep(d,2.2,4.8));cs.push(a.r,a.g,a.b);}
 ground.setAttribute('color',new T.Float32BufferAttribute(cs,3));ground.computeVertexNormals();const pixels=new Uint8Array(128*128*4);let ns=3492;for(let i=0;i<128*128;i++){ns=(1664525*ns+1013904223)>>>0;const x=i%128,y=i>>7,n=ns/4294967296,m=.84,v=Math.max(55,Math.min(255,Math.round(255*(m+n*.24))));pixels[i*4]=v;pixels[i*4+1]=v;pixels[i*4+2]=v;pixels[i*4+3]=255;}const texture=new T.DataTexture(pixels,128,128);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(39,39);texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;shape(scene,ground,new T.MeshStandardMaterial({vertexColors:true,map:texture,roughness:1}),V());
 let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const dummy=new T.Object3D(),trunks=new T.InstancedMesh(new T.CylinderGeometry(.11,.26,1,9),mat(0xc1b7a0),155),crowns=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),mat(0x718359),155*5),branches=new T.InstancedMesh(new T.CylinderGeometry(.04,.095,1,7),mat(0xb0a78f),155*3);
 let i=0,j=0,k=0;for(let attempt=0;attempt<1300&&i<155;attempt++){const x=-83+rnd()*166,z=-47+rnd()*137;if(trackDistance(x,z)<7||Math.hypot(x,z-14)<11)continue;const y=groundHeight(x,z),h=5.8+rnd()*5.4;dummy.position.set(x,y+h*.5,z);dummy.rotation.set(0,0,(rnd()-.5)*.075);dummy.scale.set(1,h,1);dummy.updateMatrix();trunks.setMatrixAt(i++,dummy.matrix);
 for(let l=0;l<5;l++){const t=rnd()*Math.PI*2,rad=l===0?0:1.4+rnd()*1.3;dummy.position.set(x+Math.cos(t)*rad,y+h-.5+rnd()*1.2,z+Math.sin(t)*rad);dummy.rotation.set(rnd(),rnd()*6,rnd());dummy.scale.set(1.7+rnd()*1.6,1+rnd()*.7,1.7+rnd()*1.5);dummy.updateMatrix();crowns.setMatrixAt(j,dummy.matrix);crowns.setColorAt(j++,new T.Color().setHSL(.19+rnd()*.08,.25+rnd()*.16,.33+rnd()*.18));}
 for(let l=0;l<3;l++){const t=rnd()*6.28,start=V(x,y+h*.56,z),end=V(x+Math.cos(t)*2.1,y+h*.9,z+Math.sin(t)*2.1),v=end.clone().sub(start);dummy.position.copy(start).add(end).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(V(0,1,0),v.clone().normalize());dummy.scale.set(1,v.length(),1);dummy.updateMatrix();branches.setMatrixAt(k++,dummy.matrix);}}
 for(const [m,count] of [[trunks,i],[crowns,j],[branches,k]]){m.count=count;m.castShadow=true;m.receiveShadow=true;scene.add(m);}
 const blade=new T.BufferGeometry();blade.setAttribute('position',new T.Float32BufferAttribute([-.07,0,0,.07,0,0,.035,.34,.04,0,0,-.07,0,0,.07,-.04,.39,.03,-.10,0,-.04,.02,0,.02,-.12,.27,.05],3));blade.computeVertexNormals();const grassmat=mat(0xa2a65b);grassmat.side=T.DoubleSide;const gr=new T.InstancedMesh(blade,grassmat,6500);i=0;for(let n=0;n<28000&&i<6500;n++){const x=-75+rnd()*150,z=-41+rnd()*125;if(trackDistance(x,z)<3.5)continue;const h=.55+rnd()*.8;dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set((rnd()-.5)*.5,rnd()*6,(rnd()-.5)*.7);dummy.scale.set(1,h,1);dummy.updateMatrix();gr.setMatrixAt(i,dummy.matrix);gr.setColorAt(i++,new T.Color().setHSL(.12+rnd()*.14,.28,.35+rnd()*.22));}gr.count=i;scene.add(gr);
 const wood=mat(0x70553a),bark=mat(0x705f47),cream=mat(0xe5d9ad),roof=mat(0x8d7356);
 for(const o of LOGS){const g=new T.Group();g.position.set(o.x,groundHeight(o.x,o.z),o.z);g.rotation.y=o.angle;scene.add(g);const log=shape(g,new T.CylinderGeometry(.19,.25,o.radius*2,12),bark,V(0,.49,0));log.rotation.z=Math.PI/2;for(const s of [-1,1])box(g,wood,s*1.85,.23,0,.22,.45,.65);}
 const gates=CHECKPOINTS.map((c,i)=>{const g=new T.Group(),y=groundHeight(c.x,c.z);g.position.set(c.x,y,c.z);const prev=i?CHECKPOINTS[i-1]:{x:0,z:14};g.rotation.y=Math.atan2(c.x-prev.x,c.z-prev.z);scene.add(g);const material=mat(0xdacb92);for(const s of [-1,1]){box(g,wood,s*3.3,.9,0,.16,1.8,.16);box(g,material,s*3.3,1.8,0,.35,.14,.35);}const ring=shape(g,new T.TorusGeometry(.45,.045,8,28),new T.MeshBasicMaterial({color:0xffdd8a}),V(0,2.4,0));ring.visible=false;return {g,ring,material};});
 const stable=new T.Group();stable.position.set(-7,groundHeight(-7,12),12);scene.add(stable);box(stable,cream,0,1.3,0,4.5,2.6,5);box(stable,wood,2.27,1.0,0,.06,2,1.7);const r=shape(stable,new T.CylinderGeometry(3.1,3.1,5.5,3),roof,V(0,2.47,0));r.rotation.x=Math.PI/2;r.rotation.z=Math.PI/6;r.scale.set(1,1,.46);
 for(let i=0;i<10;i++){const x=-12+i*2,z=8;box(scene,wood,x,groundHeight(x,z)+.65,z,.11,1.3,.11);if(i)for(const yy of [.42,.91])rod(scene,wood,V(x-2,groundHeight(x-2,z)+yy,z),V(x,groundHeight(x,z)+yy,z),.045);}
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
 return {gates,hitch,paddock:{x:-16,z:10}};
}


