export const GAITS=Object.freeze([
 {name:'Walk',speed:1.8,frequency:1.35,step:.62,energy:0},
 {name:'Trot',speed:4.1,frequency:1.85,step:1.02,energy:0},
 {name:'Canter',speed:7.3,frequency:1.7,step:1.7,energy:1.8},
 {name:'Gallop',speed:11.6,frequency:2.25,step:2.2,energy:8.5}
]);
// An open, original Australian bush circuit. Metres; x,z.
export const TRAIL=Object.freeze([[0,14],[0,31],[12,52],[30,64],[53,47],[57,18],[34,-9],[9,-14],[-19,3],[-29,25],[-13,39],[0,14]]);
export const CHECKPOINTS=Object.freeze([{x:0,z:31,name:'The paddock'},{x:12,z:52,name:'Gum grove'},{x:30,z:64,name:'Golden ridge'},{x:53,z:47,name:'Creek crossing'},{x:57,z:18,name:'The open field'},{x:34,z:-9,name:'Bush trail'},{x:9,z:-14,name:'The old gate'},{x:-19,z:3,name:'Home stretch'},{x:-29,z:25,name:'Wattle paddock'},{x:0,z:14,name:'Back at the stables'}]);
export const LOGS=Object.freeze([{x:17,z:57,angle:.89,radius:2.4},{x:44,z:53,angle:2.2,radius:2.4},{x:47,z:5,angle:2.42,radius:2.4}]);
const C=(n,min,max)=>Math.max(min,Math.min(max,n));
export function distanceToSegment(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=C(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}
export function trackDistance(x,z){return Math.min(...TRAIL.slice(1).map((b,i)=>distanceToSegment(x,z,TRAIL[i],b)));}
export function groundHeight(x,z){const d=trackDistance(x,z);const n=.78*Math.sin(x*.05)+.45*Math.sin(z*.071)+.34*Math.sin((x+z)*.10);return n*(.4+.6*C(d/14,0,1))+.20*Math.sin(x*.17+z*.05)*C(d/10,0,1);}
export function newRide(){return {x:0,z:14,heading:0,speed:0,stamina:100,gait:0,vertical:0,vy:0,air:false,airTime:0,landing:0,turn:0,jumpBuffer:0,checkpoint:0,complete:false,travel:0,jumps:0,attempted:false,stumble:0,hitLog:-1,trust:55,comfort:85,saddled:true,careCooldown:0,feedCooldown:0,help:''};}
export function careHorse(ride,action){
 if(ride.air||ride.speed>.15)return {ok:false,text:'Stop and dismount first.'};
 if(action==='groom'){if(ride.careCooldown>0)return {ok:false,text:'Your horse is already groomed.'};ride.careCooldown=15;ride.trust=C(ride.trust+10,0,100);ride.comfort=C(ride.comfort+15,0,100);return {ok:true,text:'Brushed and relaxed. Trust +10.'};}
 if(action==='feed'){if(ride.feedCooldown>0)return {ok:false,text:'Let your horse finish its feed.'};ride.feedCooldown=35;ride.stamina=C(ride.stamina+18,0,100);ride.trust=C(ride.trust+4,0,100);return {ok:true,text:'A small feed and a break. Stamina +18.'};}
 if(action==='tack'){ride.saddled=!ride.saddled;return {ok:true,text:ride.saddled?'Tack secured. Ready to mount.':'Tack removed. Give your horse a rest.'};}
 return {ok:false,text:'Unknown care action.'};
}
export function stepRide(ride,input,dt){
 dt=C(dt,0,.20);if(dt===0)return ride;
 if(input.jump)ride.jumpBuffer=.16;
 ride.careCooldown=Math.max(0,ride.careCooldown-dt);ride.feedCooldown=Math.max(0,ride.feedCooldown-dt);
 const steps=Math.ceil(dt/.0125),h=dt/steps;
 for(let k=0;k<steps;k++)advance(ride,input,h);
 return ride;
}
function advance(ride,input,dt){
 const oldx=ride.x,oldz=ride.z,previousSpeed=ride.speed;
 ride.jumpBuffer=Math.max(0,ride.jumpBuffer-dt);ride.landing=Math.max(0,ride.landing-dt*2.8);
 let gait=ride.gait;if(ride.stamina<7&&gait===3)gait=2;if(ride.stamina<3&&gait===2)gait=1;
 const cap=GAITS[gait].speed,forward=!!input.forward,brake=!!input.brake;
 const target=brake?0:forward?cap:0,accel=target>ride.speed?2.75:brake?6.4:1.75;
 if(!ride.air)ride.speed+=C(target-ride.speed,-accel*dt,accel*dt);
 else ride.speed=Math.max(0,ride.speed-(brake?.7:.07)*dt);
 if(ride.speed<.025&&target===0)ride.speed=0;
 const desired=C(input.steer??0,-1,1)*(ride.speed>.1?(1.5/(1+ride.speed*.17)):.62)*(ride.air?.18:1);
 ride.turn+=(desired-ride.turn)*(1-Math.exp(-dt*7));ride.heading+=ride.turn*dt;
 if(ride.jumpBuffer>0&&!ride.air&&ride.landing<.22&&ride.speed>3.4&&ride.stamina>=8){ride.air=true;ride.airTime=0;ride.vy=4.7;ride.stamina-=8;ride.jumps++;ride.jumpBuffer=0;}
 if(ride.air){ride.airTime+=dt;ride.vertical+=ride.vy*dt-.5*9.8*dt*dt;ride.vy-=9.8*dt;if(ride.vertical<=0&&ride.vy<0){ride.air=false;ride.vertical=0;ride.vy=0;ride.landing=1;ride.airTime=0;}}
 const nx=C(ride.x+Math.sin(ride.heading)*ride.speed*dt,-76,80),nz=C(ride.z+Math.cos(ride.heading)*ride.speed*dt,-45,86);
 ride.x=nx;ride.z=nz;
 if(nx<=-76||nx>=80||nz<=-45||nz>=86){ride.speed=0;ride.turn=0;}
 for(let i=0;i<LOGS.length;i++){const o=LOGS[i],localX=(nx-o.x)*Math.cos(o.angle)-(nz-o.z)*Math.sin(o.angle),localZ=(nx-o.x)*Math.sin(o.angle)+(nz-o.z)*Math.cos(o.angle);
  if(Math.abs(localX)<o.radius&&Math.abs(localZ)<.40&&ride.vertical<.52){ride.x=oldx;ride.z=oldz;ride.speed=Math.min(ride.speed,.1);if(ride.hitLog!==i){ride.stumble=.85;ride.hitLog=i;ride.trust=C(ride.trust-2,0,100);ride.help='Horse refused the log. Approach steadily and jump before reaching it.';}}
  if(Math.hypot(nx-o.x,nz-o.z)>3.5&&ride.hitLog===i)ride.hitLog=-1;
 }
 ride.stumble=Math.max(0,ride.stumble-dt);
 ride.travel+=Math.hypot(ride.x-oldx,ride.z-oldz);
 const exertion=ride.speed>8.1?8.5:ride.speed>4.85?1.8:0,drain=exertion*(1+(100-ride.comfort)*.004);
 ride.stamina=C(ride.stamina+(ride.speed<.1?6:exertion>0?-drain:3.2)*dt,0,100);
 if(ride.speed>8.1)ride.comfort=C(ride.comfort-.40*dt,0,100);else if(ride.speed<.1)ride.comfort=C(ride.comfort+.5*dt,0,100);
 if(!ride.complete){const cp=CHECKPOINTS[ride.checkpoint];if(Math.hypot(ride.x-cp.x,ride.z-cp.z)<7){ride.checkpoint++;ride.trust=C(ride.trust+1,0,100);if(ride.checkpoint===CHECKPOINTS.length)ride.complete=true;}}
}
export function footPhase(gait,index,phase){
 const offsets=[[0,.5,.25,.75],[0,.5,.5,0],[.48,.76,.76,0],[.42,.56,.84,0]][gait];
 const stance=[.72,.55,.49,.42][gait];const p=((phase+offsets[index])%1+1)%1;
 if(p<stance)return {z:.5-p/stance,lift:0};
 const swing=(p-stance)/(1-stance);return {z:-.5+swing,lift:Math.sin(swing*Math.PI)};
}




