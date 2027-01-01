import {defaultHorseGear,tickHorseSystems,careAction,syncBond} from './horse-systems.js';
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
function ridgeRise(x,z){const outward=Math.max(Math.abs(x)-54,-24-z,z-66,0);if(outward<=0)return 0;const t=C(outward/36,0,1),ease=t*t*(3-2*t);const ridge=16+9.2*Math.sin(x*.03+.4)+6.6*Math.cos(z*.026)+4.4*Math.sin((x-z)*.04)+3.1*Math.sin(x*.07+z*.055);return ease*Math.max(8.5,ridge);}
export function groundHeight(x,z){const d=trackDistance(x,z),fade=C(d/10,0,1);const n=.95*Math.sin(x*.046)+.55*Math.sin(z*.064)+.4*Math.sin((x+z)*.09);const roll=(2.4*Math.sin(x*.028+.4)*Math.cos(z*.024)+1.45*Math.sin((x-z)*.018)+.9*Math.sin(x*.062+z*.048))*fade*fade;return n*(.35+.65*fade)+.32*Math.sin(x*.15+z*.05)*C(d/8,0,1)+roll+ridgeRise(x,z);}
// Rise over run along a heading, sampled over one horse length so small bumps do not jitter the result.
export function gradeAlong(x,z,heading,length=1.6,height=groundHeight){const s=Math.sin(heading)*length*.5,c=Math.cos(heading)*length*.5;return (height(x+s,z+c)-height(x-s,z-c))/length;}
// Tuning lives here so the feel can be adjusted without hunting through the integrator.
export const RIDE_TUNING=Object.freeze({
 drive:3.1,driveFade:.28,
 coast:1.35,coastDrag:.085,
 brake:6.4,
 slopePull:.5,
 steepGrade:.06,steepCap:.12,
 jumpLift:4.7,jumpSpeedLift:.04,
 rise:9.8,fall:12.2,
 landingKeep:.94,
 leanShare:.62,leanMax:.30
});
export function newRide(){return {x:0,z:14,heading:0,speed:0,grade:0,lean:0,accel:0,landingImpact:0,stamina:100,gait:0,vertical:0,vy:0,air:false,airTime:0,landing:0,turn:0,jumpBuffer:0,checkpoint:0,complete:false,travel:0,jumps:0,attempted:false,stumble:0,hitLog:-1,trust:55,comfort:85,saddled:true,careCooldown:0,feedCooldown:0,help:'',...defaultHorseGear()};}
export function careHorse(ride,action){
 return careAction(ride,action);
}
export function stepRide(ride,input,dt,world=null){
 dt=C(dt,0,.20);if(dt===0)return ride;
 if(input.jump)ride.jumpBuffer=.16;
 ride.careCooldown=Math.max(0,ride.careCooldown-dt);ride.feedCooldown=Math.max(0,ride.feedCooldown-dt);
 tickHorseSystems(ride,dt);
 if(ride.hitched){ride.speed=0;ride.turn=0;return ride;}
 const steps=Math.ceil(dt/.0125),h=dt/steps;
 for(let k=0;k<steps;k++)advance(ride,input,h,world);
 syncBond(ride);
 return ride;
}
function advance(ride,input,dt,world){
 const height=world?.height??groundHeight,[minX,maxX,minZ,maxZ]=world?.bounds??[-76,80,-45,86],course=world?.course!==false;
 const oldx=ride.x,oldz=ride.z,previousSpeed=ride.speed;
 ride.jumpBuffer=Math.max(0,ride.jumpBuffer-dt);ride.landing=Math.max(0,ride.landing-dt*2.8);
 if(ride.stamina<3)ride.recovering=true;
 if(ride.stamina>=24)ride.recovering=false;
 if(ride.stamina<7)ride.windDown=true;
 if(ride.stamina>=30)ride.windDown=false;
 let gait=Math.min(ride.gait,ride.recovering?1:ride.windDown?2:3);
 if(ride.stamina<7&&gait===3)gait=2;if(ride.stamina<3&&gait===2)gait=1;
 const K=RIDE_TUNING,forward=!!input.forward,brake=!!input.brake;
 const sliding=brake&&!ride.air&&ride.speed>6.1;
 if(sliding){ride.sliding=.55;ride.dust=.7;}
 const grade=ride.air?ride.grade:gradeAlong(ride.x,ride.z,ride.heading,1.6,height);ride.grade=grade;
 const pull=-9.8*grade*K.slopePull,cap=GAITS[gait].speed*(1-C((grade-K.steepGrade)*2.5,0,K.steepCap));
 const target=brake?0:forward?cap:0;
 if(!ride.air){
  if(sliding){ride.speed=Math.max(0,ride.speed-11.8*dt);}
  else if(target>ride.speed){const drive=Math.max(.35,K.drive*(ride.temper?.accel??1)*(1-K.driveFade*ride.speed/GAITS[3].speed)+pull);ride.speed=Math.min(target,ride.speed+drive*dt);}
  else{const slow=Math.max(.4,(brake?K.brake:K.coast+K.coastDrag*ride.speed)-pull);ride.speed=Math.max(target,ride.speed-slow*dt);}
 }
 else ride.speed=Math.max(0,ride.speed-(brake?.7:.07)*dt);
 if((ride.spook||0)>.55&&forward)ride.speed=Math.min(ride.speed,GAITS[1].speed);
 if(ride.speed<.025&&target===0)ride.speed=0;
 ride.accel=(ride.speed-previousSpeed)/dt;
 const desired=C(input.steer??0,-1,1)*(ride.speed>.1?(1.5/(1+ride.speed*.17)):.62)*(ride.air?.18:1);
 ride.turn+=(desired-ride.turn)*(1-Math.exp(-dt*7));ride.heading+=ride.turn*dt;
 const lean=ride.air?0:-C(Math.atan(ride.speed*ride.turn/9.8)*K.leanShare,-K.leanMax,K.leanMax);ride.lean+=(lean-ride.lean)*(1-Math.exp(-dt*(ride.air?3:6)));
 if(ride.jumpBuffer>0&&!ride.air&&ride.landing<.22&&ride.speed>3.4&&ride.stamina>=8){ride.air=true;ride.airTime=0;ride.vy=(K.jumpLift+C(ride.speed-5,-1.5,6)*K.jumpSpeedLift)*Math.sqrt(C(ride.temper?.jump??1,.8,1.25));ride.stamina-=8;ride.jumps++;ride.jumpBuffer=0;ride.landingImpact=0;}
 if(ride.air){const g=ride.vy>0?K.rise:K.fall;ride.airTime+=dt;ride.vertical+=ride.vy*dt-.5*g*dt*dt;ride.vy-=g*dt;if(ride.vertical<=0&&ride.vy<0){ride.landingImpact=C(-ride.vy/6,0,1.2);ride.speed*=1-(1-K.landingKeep)*ride.landingImpact;ride.air=false;ride.vertical=0;ride.vy=0;ride.landing=1;ride.airTime=0;}}
 const nx=C(ride.x+Math.sin(ride.heading)*ride.speed*dt,minX,maxX),nz=C(ride.z+Math.cos(ride.heading)*ride.speed*dt,minZ,maxZ);
 if(world?.blocked?.(nx,nz)&&!ride.air){ride.speed=Math.min(ride.speed,.4);ride.turn*=.5;ride.help=world.blockedText||'';return;}
 ride.x=nx;ride.z=nz;
 if(nx<=minX||nx>=maxX||nz<=minZ||nz>=maxZ){ride.speed=0;ride.turn=0;}
 for(let i=0;course&&i<LOGS.length;i++){const o=LOGS[i],localX=(nx-o.x)*Math.cos(o.angle)-(nz-o.z)*Math.sin(o.angle),localZ=(nx-o.x)*Math.sin(o.angle)+(nz-o.z)*Math.cos(o.angle);
  if(Math.abs(localX)<o.radius&&Math.abs(localZ)<.40&&ride.vertical<.52){ride.x=oldx;ride.z=oldz;ride.speed=Math.min(ride.speed,.1);if(ride.hitLog!==i){ride.stumble=.85;ride.hitLog=i;ride.trust=C(ride.trust-2,0,100);ride.refusal=true;ride.help='Horse refused the log. Calm or groom, then approach steadily and jump.';}}
  if(Math.hypot(nx-o.x,nz-o.z)>3.5&&ride.hitLog===i)ride.hitLog=-1;
 }
 ride.stumble=Math.max(0,ride.stumble-dt);
 ride.travel+=Math.hypot(ride.x-oldx,ride.z-oldz);
 const exertion=ride.speed>8.1?8.5:ride.speed>4.85?1.8:0,spurSave=ride.spur>.8?.62:ride.spur>.2?.88:1,drain=exertion*(1+(100-ride.comfort)*.004)*spurSave*(1+C(grade,0,.15)*4);
 ride.stamina=C(ride.stamina+(ride.speed<.1?6:exertion>0?-drain:3.2)*dt,0,100);
 ride.spur=Math.max(0,(ride.spur||0)-dt*1.4);
 if(ride.speed>8.1)ride.comfort=C(ride.comfort-.40*dt,0,100);else if(ride.speed<.1)ride.comfort=C(ride.comfort+.5*dt,0,100);
 if(course&&!ride.complete){const cp=CHECKPOINTS[ride.checkpoint];if(Math.hypot(ride.x-cp.x,ride.z-cp.z)<7){ride.checkpoint++;ride.trust=C(ride.trust+1,0,100);if(ride.checkpoint===CHECKPOINTS.length)ride.complete=true;}}
}
export function footPhase(gait,index,phase){
 const offsets=[[0,.5,.25,.75],[0,.5,.5,0],[.48,.76,.76,0],[.42,.56,.84,0]][gait];
 const stance=[.72,.55,.49,.42][gait];const p=((phase+offsets[index])%1+1)%1;
 if(p<stance)return {z:.5-p/stance,lift:0};
 const swing=(p-stance)/(1-stance);return {z:-.5+swing,lift:Math.sin(swing*Math.PI)};
}
