import {GAITS,groundHeight} from './ride-physics.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,wrap=x=>((x%1)+1)%1;
export const GAIT_PROFILES=Object.freeze([
 {offsets:[0,.5,.25,.75],stance:.67,cadence:1.45,lift:.12},
 {offsets:[0,.5,.5,0],stance:.46,cadence:1.78,lift:.20},
 {offsets:[.48,.76,.76,0],stance:.35,cadence:2.05,lift:.26},
 {offsets:[.42,.56,.84,0],stance:.25,cadence:2.45,lift:.34}
]);
export const REST_FEET=Object.freeze([[-.216,.55],[.216,.55],[-.304,-.623],[.304,-.623]]);
export const groundNormal=(x,z,height=groundHeight)=>{const e=.15,nx=(height(x-e,z)-height(x+e,z))/(2*e),nz=(height(x,z-e)-height(x,z+e))/(2*e),l=Math.hypot(nx,1,nz);return [nx/l,1/l,nz/l];};
export function gaitAtSpeed(speed,last=0){const up=[2.35,4.85,8.15],down=[1.95,4.35,7.65];while(last<3&&speed>up[last])last++;while(last>0&&speed<down[last-1])last--;return last;}
export function createMotion(){return {phase:0,gait:0,previousGait:0,blend:1,feet:REST_FEET.map(()=>({contact:false,x:0,z:0,fromX:0,fromZ:0,toX:0,toZ:0,initialized:false})),contacts:[],lastAir:false,body:0,pitch:0,roll:0,lastSpeed:0,lead:'left'};}
function local(ride,x,z){const s=Math.sin(ride.heading),c=Math.cos(ride.heading);return [ride.x+c*x+s*z,ride.z-s*x+c*z];}
export function advanceMotion(m,ride,dt,height=groundHeight){
 dt=clamp(dt,0,.20);const moving=ride.speed>.12,active=clamp(ride.speed/1.4,0,1),gait=gaitAtSpeed(ride.speed,m.gait);
 if(gait!==m.gait){m.previousGait=m.gait;m.gait=gait;m.blend=0;}m.blend=Math.min(1,m.blend+dt*3.4);
 const blend=m.blend*m.blend*(3-2*m.blend);
 const a=GAIT_PROFILES[m.previousGait],b=GAIT_PROFILES[gait],cadence=lerp(a.cadence,b.cadence,blend)
   *clamp(ride.speed/lerp(GAITS[m.previousGait].speed,GAITS[gait].speed,blend),.15,1.45);
 if(moving&&!ride.air)m.phase+=dt*cadence;
 const phase=m.phase,stance=lerp(a.stance,b.stance,blend),lift=lerp(a.lift,b.lift,blend),forward=local(ride,0,1),back=local(ride,0,-1),left=local(ride,-.4,0),right=local(ride,.4,0),slope=Math.atan2(height(...forward)-height(...back),2),rollSlope=Math.atan2(height(...right)-height(...left),.8);
 const accel=clamp((ride.speed-m.lastSpeed)/Math.max(dt,.001),-8,8);m.lastSpeed=ride.speed;
 // Grounded body compression creates reach for planted hooves.
 const bounce=i=>-.034*i+Math.sin(phase*2*Math.PI*(i===1?2:1))*(.012+i*.015);
 const bob=-.105+active*lerp(bounce(m.previousGait),bounce(gait),blend);
 const jumpPitch=ride.air?clamp(-ride.vy*.052,-.24,.22):0,land=ride.landing??0;
 const e=1-Math.exp(-dt*12);m.body=lerp(m.body,ride.air?-.045:bob-.10*land,e);m.pitch=lerp(m.pitch,ride.air?jumpPitch:-slope-.012*accel+Math.sin(phase*6.283)*active*(.013+gait*.024),e);m.roll=lerp(m.roll,clamp(rollSlope-((ride.turn??0)*ride.speed)*.015,-.18,.18),e);
 m.contacts=[];
 const feet=m.feet.map((f,i)=>{
   const [rx,rz]=REST_FEET[i],rest=local(ride,rx,rz),offset=b.offsets[m.lead==='right'&&gait>=2?i^1:i],offA=a.offsets[i],d=wrap(offset-offA+.5)-.5,p=wrap(phase+offA+d*blend),onGround=p<stance;
   if(ride.air){f.initialized=false;f.contact=false;const fore=i<2,airT=clamp(ride.airTime??0,0,1),tuck=Math.sin(Math.PI*clamp(airT/.95,0,1));const pos=local(ride,rx,rz+(fore?.30:-.25)*tuck);return {x:pos[0],y:height(ride.x,ride.z)+ride.vertical+.055+.38*tuck,z:pos[1],contact:false,normal:[0,1,0]};}
   if(!moving){f.x=rest[0];f.z=rest[1];f.contact=true;f.initialized=true;return {x:f.x,y:height(f.x,f.z)+.055,z:f.z,contact:true,normal:groundNormal(f.x,f.z,height)};}
   const stepReach=clamp(ride.speed*stance/Math.max(cadence,.6)*.5,.10,.62);
   if(!f.initialized){const pos=local(ride,rx,rz+stepReach*(1-2*Math.min(1,p/stance)));f.x=pos[0];f.z=pos[1];f.contact=onGround;f.fromX=f.x;f.fromZ=f.z;const lead=local(ride,rx,rz+ride.speed*(1-p)/Math.max(cadence,.6)+stepReach);f.toX=onGround?f.x:lead[0];f.toZ=onGround?f.z:lead[1];f.initialized=true;}
   // Enter stance once: lock world X/Z until the swing begins.
   if(onGround&&!f.contact){f.x=f.toX;f.z=f.toZ;f.contact=true;m.contacts.push(i);}
   if(!onGround&&f.contact){f.fromX=f.x;f.fromZ=f.z;const travel=ride.speed*(1-stance)/Math.max(cadence,.6),target=local(ride,rx,rz+travel+stepReach);f.toX=target[0];f.toZ=target[1];f.contact=false;}
   let dy=0;
   if(!onGround){const t=clamp((p-stance)/(1-stance),0,1),u=t*t*(3-2*t);f.x=lerp(f.fromX,f.toX,u);f.z=lerp(f.fromZ,f.toZ,u);dy=Math.sin(t*Math.PI)*lift*active;}
   // If a very sharp turn would dislocate a planted leg, replant at the reachable boundary.
   const dx=f.x-rest[0],dz=f.z-rest[1],dist=Math.hypot(dx,dz);if(dist>.77){f.x=rest[0]+dx*.77/dist;f.z=rest[1]+dz*.77/dist;}
   return {x:f.x,y:height(f.x,f.z)+.055+dy,z:f.z,contact:f.contact,normal:groundNormal(f.x,f.z,height)};
 });
 m.lastAir=ride.air;return {feet,phase,gait,blend:m.blend,body:m.body,pitch:m.pitch,roll:m.roll,cadence,contacts:m.contacts.slice(),active,lead:m.lead};
}



