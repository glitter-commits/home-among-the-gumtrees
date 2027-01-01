import * as T from './vendor/three.module.js';
import {loadGltfSilent} from './glb-loader.js';
import {V,mat,ell,rod,segment,TAU,C} from './horse-rig.js';
import {footPhase,GAITS} from './ride-physics.js';
export const HORSE_ASSET='arabian-horse.glb';
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
function earMaterial(source,earAngles){
 const material=(Array.isArray(source)?source[0]:source).clone();
 material.onBeforeCompile=shader=>{shader.uniforms.earAngles=earAngles;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float earMask;\nuniform vec4 earAngles;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
   if(abs(earMask)>0.001){float side=sign(earMask),w=abs(earMask);vec2 a=(side<0.0?earAngles.xy:earAngles.zw)*w;vec3 pivot=vec3(side*0.075,1.955,0.9);vec3 q=transformed-pivot;
    float c=cos(a.x),s=sin(a.x);q=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);float r=-side*a.y;c=cos(r);s=sin(r);q=vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.z);transformed=pivot+q;}`);};
 material.customProgramCacheKey=()=>'gums-arabian-ears';return material;
}
export function skinArabian(mesh,scene){
 const root=new T.Group();scene.add(root);const body=new T.Bone();body.name='Body';const bones=[body],legs=[];
 const add=(parent,name,x,y,z)=>{const b=new T.Bone();b.name=name;parent.add(b);b.position.set(x,y,z);bones.push(b);return b;};
 const neck=add(body,'Neck',0,1.27,.5),head=add(neck,'Head',0,.53,.26),tail=add(body,'Tail',0,1.39,-.72);
 for(let i=0;i<4;i++){const s=i%2?1:-1,fore=i<2,hip=V(s*(fore?.18:.21),fore?1.19:1.22,fore?.48:-.48),knee=V(s*(fore?.185:.23),fore?.47:.51,fore?.50:-.68),foot=V(s*(fore?.216:.304),.055,fore?.55:-.623);
  const upper=add(body,'Upper '+i,hip.x,hip.y,hip.z),k=knee.clone().sub(hip),lower=add(upper,'Lower '+i,k.x,k.y,k.z),f=foot.clone().sub(knee),hoof=add(lower,'Hoof '+i,f.x,f.y,f.z);
  legs.push({hip,knee,foot,upper,lower,hoof,upperIdx:bones.indexOf(upper),lowerIdx:bones.indexOf(lower),hoofIdx:bones.indexOf(hoof),fore});
 }
 const g=mesh.geometry.clone(),p=g.attributes.position,idx=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4);
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),l=legs[(z>0?0:2)+(x>0?1:0)];let arr=[[0,1]];
  if(z<-.79&&y>.68){const t=smooth(.76,1.02,-z);arr=[[0,1-t],[3,t]];}
  else if(z>.25&&y>1.27){const n=smooth(1.27,1.62,y)*smooth(.28,.53,z),h=smooth(.70,.92,z)*smooth(1.40,1.64,y);arr=[[0,1-n],[1,n*(1-h)],[2,n*h]];}
  else if(y<1.29&&Math.abs(z)>.21&&Math.abs(z)<.85){const amount=(1-smooth(.92,1.29,y))*smooth(.20,.39,Math.abs(z))*smooth(.015,.10,Math.abs(x)),low=1-smooth(l.knee.y-.12,l.knee.y+.12,y),hoof=1-smooth(.075,.20,y);arr=[[0,1-amount],[l.upperIdx,amount*(1-low)],[l.lowerIdx,amount*low*(1-hoof)],[l.hoofIdx,amount*low*hoof]];}
  const sum=arr.reduce((s,v)=>s+v[1],0)||1;for(let j=0;j<arr.length;j++){idx[i*4+j]=arr[j][0];weights[i*4+j]=arr[j][1]/sum;}
 }
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 // The skeleton stays at 16 bones; ear flicks are a small vertex rotation about each ear base, driven by uniforms.
 const earMask=new Float32Array(p.count);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);earMask[i]=Math.sign(x)*smooth(1.955,2.03,y)*smooth(.025,.055,Math.abs(x))*smooth(.80,.86,z);}
 g.setAttribute('earMask',new T.Float32BufferAttribute(earMask,1));
 const earAngles={value:new T.Vector4()},material=earMaterial(mesh.material,earAngles);
 const sk=new T.SkinnedMesh(g,material);sk.add(body);root.add(sk);root.updateMatrixWorld(true);sk.bind(new T.Skeleton(bones));sk.castShadow=true;sk.receiveShadow=true;sk.frustumCulled=false;
 const saddle=new T.Group();body.add(saddle);saddle.position.set(0,1.43,-.13);const leather=mat(0x452c24,.7),blanket=mat(0x5d6755),metal=mat(0xa6a79b,.4,.6);
 ell(saddle,blanket,0,.01,0,.31,.065,.36);ell(saddle,leather,0,.08,0,.24,.075,.29);ell(saddle,leather,0,.13,-.24,.21,.075,.12);
 for(const s of [-1,1]){rod(saddle,leather,V(s*.24,0,0),V(s*.34,-.55,.04),.022);ell(saddle,metal,s*.34,-.56,.07,.03,.045,.09);}
 // Bridles and reins follow the animated head and the rider's actual hand positions.
 const tack=new T.Group();root.add(tack);const reins=[-1,1].map(s=>Array.from({length:10},()=>rod(tack,leather,V(),V(0,.02,0),.010)));
 const bitRings=[-1,1].map(s=>ell(tack,metal,0,0,0,.032,.032,.018));
 const q0=new T.Quaternion(),q1=new T.Quaternion(),q2=new T.Quaternion(),axis=V(0,1,0);
 function solveLeg(l,target,normal,swing){
  const d=target.clone().sub(l.hip),u=l.knee.clone().sub(l.hip),v=l.foot.clone().sub(l.knee),a=u.length(),b=v.length(),dist=C(d.length(),Math.abs(a-b)+.002,a+b-.003),dir=d.normalize();
  const pole=V(0,0,l.fore?1:-1);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<.00001)pole.set(1,0,0);pole.normalize();
  const along=(a*a+dist*dist-b*b)/(2*dist),bend=Math.sqrt(Math.max(0,a*a-along*along)),knee=l.hip.clone().addScaledVector(dir,along).addScaledVector(pole,bend),end=l.hip.clone().addScaledVector(dir,dist);
  l.upper.quaternion.setFromUnitVectors(u.normalize(),knee.clone().sub(l.hip).normalize());
  const lowerDir=end.clone().sub(knee).normalize().applyQuaternion(q0.copy(l.upper.quaternion).invert());
  l.lower.quaternion.setFromUnitVectors(v.normalize(),lowerDir);
  body.getWorldQuaternion(q0);l.upper.getWorldQuaternion(q1);l.lower.getWorldQuaternion(q2);
  const desired=new T.Quaternion().setFromUnitVectors(axis,V(...normal).normalize());
  if(swing)desired.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),.23));
  l.hoof.quaternion.copy(q2.invert().multiply(desired));
  return target.distanceTo(end);
 }
 let lastPose=null;
 function update(gait,phase,speed,air,steer,ridden,options={}){
  const m=options.motion,p=phase*TAU,active=C(speed/1.5,0,1),bob=m?.body??(-.045+active*Math.sin(p*(gait===1?2:1))*(.016+gait*.02));
  body.position.y=bob;body.rotation.set(m?.pitch??(air?-.12:0),0,m?.roll??(-steer*.025));
  if(m?.neck!=null){// Spring-driven secondary motion from ride-motion.js.
   neck.rotation.set(m.neck,m.neckYaw,0);head.rotation.set(m.head,m.neckYaw*.4,0);tail.rotation.set(m.tailLift,m.tailSway*.35,m.tailSway);
   const e=m.ears;earAngles.value.set(e[0].pitch,e[0].roll,e[1].pitch,e[1].roll);
  }else{neck.rotation.set(active*Math.sin(p)*(.035+gait*.015)+(air?-.10:0),steer*.08,0);head.rotation.set(-neck.rotation.x*.65,0,0);tail.rotation.set(active*.08*Math.sin(p+.4),0,.065*Math.sin(p*.7)+steer*.10);}
  saddle.visible=options.saddled!==false;tack.visible=saddle.visible;
  root.updateMatrixWorld(true);
  const solved=[];
  for(let i=0;i<4;i++){
   const l=legs[i],f=footPhase(gait,i,phase),mfoot=m?.feet[i];let world,normal=[0,1,0],contact=!air;
   if(mfoot){world=V(mfoot.x,mfoot.y,mfoot.z);normal=mfoot.normal;contact=mfoot.contact;}
   else {const target=l.foot.clone().add(V(0,air?.30:f.lift*(.12+gait*.045)*active,air?(i<2?.26:-.28):f.z*GAITS[gait].step*.50*active));world=root.localToWorld(target);}
   const pos=body.worldToLocal(world.clone());const error=solveLeg(l,pos,normal,!contact);root.updateMatrixWorld(true);solved.push({target:world,actual:l.hoof.getWorldPosition(V()),contact,error});
  }
  lastPose=solved;return solved;
 }
 function saddlePoint(){return body.localToWorld(V(0,1.57,-.13));}
 function stirrupPoints(){return [-1,1].map(s=>body.localToWorld(V(s*.34,.87,-.09)));}
 function updateReins(hands,ridden=true,steer=0){
  root.updateMatrixWorld(true);
  for(let i=0;i<2;i++){const s=i?1:-1,start=root.worldToLocal(head.localToWorld(V(s*.12,-.13,.38))),end=hands?.[i]?root.worldToLocal(hands[i].clone()):root.worldToLocal(body.localToWorld(V(s*.24,1.65,-.05)));bitRings[i].position.copy(start);const sag=ridden?.055+.035*Math.abs(steer):.20;let prev=start;
   for(let j=0;j<10;j++){const t=(j+1)/10,next=start.clone().lerp(end,t);next.y-=Math.sin(t*Math.PI)*sag;segment(reins[i][j],prev,next);prev=next;}
  }
 }
 update(0,0,0,false,0,false);updateReins(null,false);return {root,body,update,updateReins,saddlePoint,stirrupPoints,saddleY:1.57,get lastPose(){return lastPose;}};
}
export async function loadHorse(scene){
 try{
  const gltf=await loadGltfSilent(HORSE_ASSET);
  if(!gltf)throw Error('Arabian horse model missing');
  let mesh;gltf.scene.traverse(o=>{if(o.isMesh&&!mesh)mesh=o;});
  if(!mesh?.geometry)throw Error('No horse mesh');
  const horse=skinArabian(mesh,scene);horse.source='Custom-rigged Arabian';return horse;
 }catch(e){
  console.error('The textured Arabian could not load',e);
  throw e instanceof Error?e:new Error('The textured Arabian could not load');
 }
}

