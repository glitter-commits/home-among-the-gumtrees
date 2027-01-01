import * as T from './vendor/three.module.js';
import { GAITS, footPhase } from './ride-physics.js';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Y=V(0,1,0), C=T.MathUtils.clamp, L=T.MathUtils.lerp;
export const color=hex=>new T.Color(hex), TAU=Math.PI*2;
export const mat=(c,r=.87,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
export function shape(parent,geom,material,pos,scale){const o=new T.Mesh(geom,material);o.position.copy(pos);if(scale)o.scale.copy(scale);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
export const sphereG=new T.SphereGeometry(1,24,16),icoG=new T.IcosahedronGeometry(1,1);
export function ell(parent,m,x,y,z,sx,sy,sz,rx=0){const o=shape(parent,sphereG,m,V(x,y,z),V(sx,sy,sz));o.rotation.x=rx;return o;}
export function box(parent,m,x,y,z,w,h,d){return shape(parent,new T.BoxGeometry(w,h,d),m,V(x,y,z));}
export function limb(parent,m,top=.09,bottom=.065){return shape(parent,new T.CylinderGeometry(top,bottom,1,12),m,V());}
export function segment(o,a,b){o.position.copy(a).add(b).multiplyScalar(.5);const dir=b.clone().sub(a);o.scale.y=Math.max(.001,dir.length());o.quaternion.setFromUnitVectors(Y,dir.normalize());}
export function rod(parent,m,a,b,r=.05){const o=limb(parent,m,r,r);segment(o,a,b);return o;}
export function dispose(root){const gs=new Set(),ms=new Set(),ts=new Set();root.traverse(o=>{if(o.geometry&&o.geometry!==sphereG&&o.geometry!==icoG)gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){ms.add(m);for(const val of Object.values(m))if(val?.isTexture)ts.add(val);}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());}
export function createHorse(scene,coat=0x935637){
 const root=new T.Group();scene.add(root);const anatomy=new T.Group();root.add(anatomy);
 const skin=mat(coat,.77),shade=mat(0x75442d,.82),highlight=mat(0xb4784c,.75),mane=mat(0x342b26,.92),muzzle=mat(0x53443d,.65),hoof=mat(0x3b332e,.78),white=mat(0xd9cbb3,.9),leather=mat(0x412b23,.64),metal=mat(0xacab96,.38,.72),blanket=mat(0x6f6c4e,.93);
 ell(anatomy,skin,0,1.22,-.1,.38,.37,.94);ell(anatomy,skin,0,1.29,.53,.39,.43,.53);ell(anatomy,skin,0,1.25,-.72,.43,.43,.55);ell(anatomy,shade,0,1.02,-.12,.32,.22,.72);ell(anatomy,highlight,0,1.55,.43,.27,.12,.28);
 const neck=new T.Group();neck.position.set(0,1.38,.57);anatomy.add(neck);
 ell(neck,skin,0,.32,.23,.245,.5,.29,-.6);ell(neck,skin,0,.60,.41,.19,.39,.22,-.55);ell(neck,mane,0,.57,.16,.075,.41,.12,-.6);
 for(let i=0;i<6;i++)ell(neck,mane,-.08,.28+i*.1,.11+i*.048,.10,.18,.085,-.52);
 const head=new T.Group();head.position.set(0,.83,.54);neck.add(head);
 ell(head,skin,0,.03,.16,.205,.24,.36,.50);ell(head,skin,0,-.135,.35,.155,.235,.23,.42);ell(head,muzzle,0,-.26,.45,.157,.15,.19,.25);ell(head,highlight,0,.13,.27,.13,.16,.16,.42);ell(head,white,0,.04,.36,.046,.19,.06,.42);
 for(const sign of [-1,1]){ell(head,mane,sign*.125,.25,-.04,.063,.18,.067,-.12);const ear=ell(head,skin,sign*.13,.29,-.02,.05,.15,.052,-.06);ear.rotation.z=sign*-.14;ell(head,muzzle,sign*.13,.29,.018,.025,.10,.023,-.06);ell(head,mat(0x1c1818,.24),sign*.183,.07,.17,.028,.044,.043);ell(head,mat(0xf4dfbb,.4),sign*.204,.088,.183,.009,.012,.009);ell(head,mat(0x25201e,.8),sign*.12,-.21,.58,.038,.029,.012);}
 ell(head,mane,0,.21,.11,.12,.17,.11,.35);const bridle=shape(head,new T.TorusGeometry(.165,.018,8,32),leather,V(0,-.20,.45));bridle.rotation.x=Math.PI/7;
 for(const sign of [-1,1]){rod(head,leather,V(sign*.16,.13,.03),V(sign*.13,-.20,.43),.016);const bit=shape(head,new T.TorusGeometry(.036,.009,6,16),metal,V(sign*.153,-.20,.45));bit.rotation.y=Math.PI/2;}
 const tail=new T.Group();tail.position.set(0,1.37,-1.10);anatomy.add(tail);ell(tail,mane,0,-.24,-.12,.10,.32,.12,.33);ell(tail,mane,0,-.57,-.20,.105,.33,.11,.18);ell(tail,mane,0,-.77,-.22,.13,.23,.08,.14);
 ell(anatomy,blanket,0,1.57,-.15,.44,.075,.44);ell(anatomy,leather,0,1.66,-.15,.28,.085,.38);ell(anatomy,leather,0,1.70,-.40,.27,.12,.14);ell(anatomy,leather,0,1.71,.13,.19,.10,.105);
 for(const sign of [-1,1]){ell(anatomy,leather,sign*.31,1.38,-.1,.035,.26,.26);rod(anatomy,leather,V(sign*.33,1.54,-.10),V(sign*.44,.91,-.08),.025);const stirrup=shape(anatomy,new T.TorusGeometry(.095,.021,8,20),metal,V(sign*.44,.88,-.08));stirrup.scale.y=.75;stirrup.rotation.y=Math.PI/2;}
 const legs=[];for(let i=0;i<4;i++){const fore=i<2,sign=i%2===0?-1:1,px=sign*(fore?.26:.28),pz=fore?.66:-.76;legs.push({fore,px,pz,upper:limb(root,skin,fore?.14:.19,.093),shin:limb(root,shade,.087,.047),joint:ell(root,skin,0,0,0,.105,.1,.10),fetlock:ell(root,white,0,0,0,.068,.12,.075),foot:ell(root,hoof,0,0,0,.078,.073,.128)});}
 const reinL=limb(root,leather,.012,.012),reinR=limb(root,leather,.012,.012);
 function update(gait,phase,speed,air,steer,ridden,options={}){const m=options.motion,p=phase*TAU,active=C(speed/1.2,0,1);const bob=air?.025:active*(gait===0?.022:gait===1?.067:gait===2?.085:.102)*Math.sin(p*(gait===1?2:1));anatomy.position.y=bob;anatomy.rotation.x=air?-.08:active*Math.sin(p)*(.008+gait*.010);anatomy.rotation.z=m?.roll??-steer*.035;neck.rotation.x=.04+(m?.neck??Math.sin(p)*active*(.018+gait*.016));neck.rotation.y=m?.neckYaw??0;head.rotation.x=m?.head??Math.sin(p+.5)*.018*active;tail.rotation.x=.13+(m?.tailLift??active*.15);tail.rotation.z=m?.tailSway??Math.sin(p*.71)*(.07+gait*.025);
  for(let i=0;i<legs.length;i++){const l=legs[i],f=footPhase(gait,i,phase);const stride=GAITS[gait].step*.70*active,footZ=l.pz+f.z*stride,ground=.095+(air?.38+.11*Math.sin(p+i):f.lift*(.12+gait*.045)*active);const hip=V(l.px,(l.fore?1.13:1.14)+bob,l.pz),end=V(l.px,ground,footZ),upperLen=l.fore?.57:.61,lowerLen=.55,dz=end.z-hip.z,dy=end.y-hip.y,d=Math.min(Math.hypot(dz,dy),upperLen+lowerLen-.002);const ang=Math.atan2(dz,-dy),bend=Math.acos(C((upperLen*upperLen+d*d-lowerLen*lowerLen)/(2*upperLen*d||1),-1,1)),ka=ang+(l.fore?1:-1)*bend,knee=V(l.px,hip.y-Math.cos(ka)*upperLen,hip.z+Math.sin(ka)*upperLen);segment(l.upper,hip,knee);segment(l.shin,knee,end);l.joint.position.copy(knee);l.fetlock.position.copy(end).add(V(0,.09,0));l.foot.position.copy(end).add(V(0,-.03,.035));l.foot.rotation.x=air?.3:-f.lift*.20;}
  root.updateMatrixWorld(true);segment(reinL,root.worldToLocal(head.localToWorld(V(-.153,-.20,.45))),V(-.26,ridden?2.00:1.74,.03));segment(reinR,root.worldToLocal(head.localToWorld(V(.153,-.20,.45))),V(.26,ridden?2.00:1.74,.03));
 }
 update(0,0,0,false,0,false);return {root,anatomy,update,neck,head};
}
export function createRider(scene){const r=new T.Group();scene.add(r);const jacket=mat(0x586951,.8),pants=mat(0x484c52,.86),boots=mat(0x332723,.72),skin=mat(0xd5a47b,.86),hair=mat(0x493327,.78),helm=mat(0x363e40,.5),trim=mat(0xa79870,.9),torso=new T.Group();r.add(torso);
 ell(torso,jacket,0,.33,0,.205,.30,.155);ell(torso,jacket,0,.1,0,.185,.13,.143);ell(torso,trim,0,.55,.02,.15,.055,.13);ell(torso,skin,0,.75,.03,.118,.148,.112);ell(torso,hair,0,.77,-.06,.116,.14,.095);ell(torso,helm,0,.84,.015,.139,.096,.134);ell(torso,helm,0,.79,.123,.115,.022,.066);ell(torso,hair,0,.62,-.115,.075,.17,.075);
 for(const sign of [-1,1])ell(torso,mat(0x30261c,.3),sign*.041,.777,.123,.013,.016,.007);
 const limbs=[];for(const sign of [-1,1])limbs.push({sign,thigh:limb(r,pants,.079,.063),calf:limb(r,pants,.060,.05),boot:ell(r,boots,0,0,0,.063,.065,.13),upperArm:limb(r,jacket,.06,.052),forearm:limb(r,jacket,.052,.044),hand:ell(r,skin,0,0,0,.046,.055,.053)});
 function pose(seated,phase,speed,gait,lean=0,options={}){
  const active=C(speed/2,0,1),p=phase*TAU,posted=options.posted??0;
  torso.rotation.x=L(0,-.05-gait*.035,seated)+lean;torso.rotation.z=(Math.sin(p)*.017+(options.roll??0)*.8)*seated;
  r.updateMatrixWorld(true);
  for(let i=0;i<limbs.length;i++){const l=limbs[i],sign=l.sign,w=p+(sign<0?0:Math.PI),swing=Math.sin(w)*active*(1-seated),hip=V(sign*.12,.03,0);
   const ankle=options.stirrups?.[i]&&seated>.95?r.worldToLocal(options.stirrups[i].clone()):V(sign*L(.12,.43,seated),L(-.83,-.67,seated),L(.28*swing,-.06,seated));
   if(options.mountProgress!=null&&options.stirrups?.[i]){const t=options.mountProgress,stirrup=r.worldToLocal(options.stirrups[i].clone());if(i===0){ankle.lerp(stirrup,T.MathUtils.smoothstep(t,.12,.50));}else{ankle.lerp(stirrup,T.MathUtils.smoothstep(t,.35,.95));ankle.y+=Math.sin(TAU*.5*t)*.44;ankle.z-=Math.sin(TAU*.5*t)*.15;}}const knee=hip.clone().lerp(ankle,.48).add(V(sign*.09*seated,0,.19*seated+.10*swing));segment(l.thigh,hip,knee);segment(l.calf,knee,ankle);l.boot.position.copy(ankle).add(V(0,-.035,.057));
   const shoulder=r.worldToLocal(torso.localToWorld(V(sign*.185,.49,0))),elbow=V(sign*.20,L(.21,.32,seated),L(-.09*swing,.11,seated)),hand=V(sign*.22,L(.05,.29-posted*.32,seated),L(-.12*swing,.39+(gait>=2?.10:0),seated));
   hand.z+=seated*(options.steer??0)*sign*.065;segment(l.upperArm,shoulder,elbow);segment(l.forearm,elbow,hand);l.hand.position.copy(hand);
  }
 }
 function hands(){r.updateMatrixWorld(true);return limbs.map(l=>l.hand.getWorldPosition(V()));}
 return {r,pose,hands};
}


