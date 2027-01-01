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
const spring=()=>({x:0,v:0});
// Under-damped spring for secondary motion (neck, tail, ears). Substepped so it behaves the same at 30 and 144 Hz.
export function springTo(sp,target,omega,zeta,dt){const n=Math.max(1,Math.ceil(dt/(1/120))),h=dt/n;for(let i=0;i<n;i++){sp.v+=(-2*zeta*omega*sp.v-omega*omega*(sp.x-target))*h;sp.x+=sp.v*h;}return sp.x;}
// Continuous gait weights [idle, walk, trot, canter, gallop] from ground speed: drives amplitudes so nothing pops at a gait change.
const WEIGHT_SPEEDS=[0,GAITS[0].speed,GAITS[1].speed,GAITS[2].speed,GAITS[3].speed];
export function gaitWeights(speed){const w=[0,0,0,0,0],s=clamp(speed,0,WEIGHT_SPEEDS[4]);for(let i=0;i<4;i++){const a=WEIGHT_SPEEDS[i],b=WEIGHT_SPEEDS[i+1];if(s<=b){const t=(s-a)/(b-a),u=t*t*(3-2*t);w[i]=1-u;w[i+1]=u;return w;}}w[4]=1;return w;}
export function createMotion(){return {phase:0,gait:0,previousGait:0,blend:1,feet:REST_FEET.map(()=>({contact:false,x:0,z:0,fromX:0,fromZ:0,toX:0,toZ:0,initialized:false})),contacts:[],lastAir:false,body:0,pitch:0,roll:0,lastSpeed:0,lead:'left',
 time:0,seed:7919,neck:spring(),neckYaw:spring(),head:spring(),tailLift:spring(),tailSway:spring(),ears:[0,1].map(i=>({pitch:spring(),roll:spring(),timer:1.2+i*1.7,flick:0})),swish:0,swishTimer:3,graze:0,grazeTimer:9};}
function rand(m){m.seed=(m.seed*1664525+1013904223)>>>0;return m.seed/4294967296;}
function local(ride,x,z){const s=Math.sin(ride.heading),c=Math.cos(ride.heading);return [ride.x+c*x+s*z,ride.z-s*x+c*z];}
export function advanceMotion(m,ride,dt,height=groundHeight){
 dt=clamp(dt,0,.20);const moving=ride.speed>.12,active=clamp(ride.speed/1.4,0,1),gait=gaitAtSpeed(ride.speed,m.gait);
 if(gait!==m.gait){m.previousGait=m.gait;m.gait=gait;m.blend=0;}m.blend=Math.min(1,m.blend+dt*3.4);
 const eb=m.blend*m.blend*(3-2*m.blend),a=GAIT_PROFILES[m.previousGait],b=GAIT_PROFILES[gait],cadence=lerp(a.cadence,b.cadence,eb)*clamp(ride.speed/lerp(GAITS[m.previousGait].speed,GAITS[gait].speed,eb),.15,1.45);
 m.time+=dt;const w=gaitWeights(ride.speed),gb=w[1]*0+w[2]*1+w[3]*2+w[4]*3,trotW=w[2],idle=moving||ride.air?0:1;
 if(moving&&!ride.air)m.phase+=dt*cadence;
 const phase=m.phase,stance=lerp(a.stance,b.stance,eb),lift=lerp(a.lift,b.lift,eb),forward=local(ride,0,1),back=local(ride,0,-1),left=local(ride,-.4,0),right=local(ride,.4,0),slope=Math.atan2(height(...forward)-height(...back),2),rollSlope=Math.atan2(height(...right)-height(...left),.8);
 const accel=clamp((ride.speed-m.lastSpeed)/Math.max(dt,.001),-8,8);m.lastSpeed=ride.speed;
 // Grounded body compression creates reach for planted hooves.
 const calm=1/clamp(ride.temper?.smooth??1,.8,1.3),amp=active*(.012+gb*.015)*calm,bob=-.105-active*(gb*.034)+amp*((1-trotW)*Math.sin(phase*2*Math.PI)+trotW*Math.sin(phase*4*Math.PI))+idle*.006*Math.sin(m.time*1.75);
 const jumpPitch=ride.air?clamp(-ride.vy*.052,-.24,.22):0,land=ride.landing??0;
 const e=1-Math.exp(-dt*12);m.body=lerp(m.body,ride.air?-.045:bob-.10*land,e);m.pitch=lerp(m.pitch,ride.air?jumpPitch:-slope-.012*accel+Math.sin(phase*6.283)*active*(.013+gb*.024),e);
 // Banking: physics supplies the lean into the turn (from angular velocity and speed); terrain cross-slope adds to it.
 const bank=ride.lean??-((ride.turn??0)*ride.speed)*.015;m.roll=lerp(m.roll,clamp(rollSlope*.6+bank+idle*.012*Math.sin(m.time*.41),-.32,.32),e);
 m.contacts=[];
 const feet=m.feet.map((f,i)=>{
   const [rx,rz]=REST_FEET[i],rest=local(ride,rx,rz),offset=b.offsets[m.lead==='right'&&gait>=2?i^1:i],offA=a.offsets[i],d=wrap(offset-offA+.5)-.5,p=wrap(phase+offA+d*m.blend),onGround=p<stance;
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
 const landed=m.lastAir&&!ride.air?Math.max(.35,ride.landingImpact??.6):0;
 const sec=secondary(m,ride,dt,w,phase,idle,accel,slope);
 // Footfall impacts: weight grows with the gait, so canter and gallop strides read through dust and camera.
 const impact=w[2]*.25+w[3]*.7+w[4]*1;
 m.lastAir=ride.air;return {feet,phase,gait,blend:m.blend,ease:eb,weights:w,body:m.body,pitch:m.pitch,roll:m.roll,cadence,contacts:m.contacts.slice(),impact,landed,active,lead:m.lead,idle,...sec};
}




// Secondary motion: head-neck nod (strong at walk/canter/gallop, quiet at trot), tail carriage and sway, ear flicks.
function secondary(m,ride,dt,w,phase,idle,accel,slope){
 const P=phase*2*Math.PI,turn=ride.turn??0,speedN=clamp(ride.speed/GAITS[3].speed,0,1),nod=w[1]*.07+w[3]*.10+w[4]*.13+w[2]*.015;
 if(idle){m.grazeTimer-=dt;if(m.grazeTimer<=0){m.graze=m.graze>0?0:1;m.grazeTimer=m.graze?2.5+rand(m)*2.5:7+rand(m)*8;}}else{m.graze=0;m.grazeTimer=Math.max(m.grazeTimer,4);}
 const neckTarget=(ride.air?-.16:0)+nod*Math.sin(P-.6)+w[4]*.12+w[3]*.05+clamp(-slope*1.4,-.12,.16)+clamp(accel*.018,-.10,.08)+m.graze*.32+idle*.015*Math.sin(m.time*1.75+.8);
 const neck=springTo(m.neck,neckTarget,9,.55,dt),neckYaw=springTo(m.neckYaw,clamp(turn*.20,-.22,.22)+m.graze*.05*Math.sin(m.time*.7),7,.7,dt);
 const head=springTo(m.head,-neck*.62+nod*.35*Math.sin(P-1.4)+m.graze*.18,12,.6,dt);
 // Arabians carry the tail high; it lifts further with speed and over a jump, and swings out of a turn.
 if(idle||ride.speed<2){m.swishTimer-=dt;if(m.swishTimer<=0){m.swish=(rand(m)>.5?1:-1)*(.5+rand(m)*.4);m.swishTimer=2+rand(m)*5;}}m.swish*=Math.exp(-dt*3.5);
 const tailLift=springTo(m.tailLift,.04+speedN*.34+(ride.air?.18:0)+w[2]*.04*Math.sin(P*2),6,.45,dt);
 const tailSway=springTo(m.tailSway,clamp(-turn*.42,-.45,.45)+.05*(w[1]+w[2]+w[3]+w[4])*Math.sin(P+.4)+m.swish*.38,5,.32,dt);
 const ears=m.ears.map((ear,i)=>{const side=i?1:-1;ear.timer-=dt;if(ear.timer<=0){ear.timer=((idle?1.2:2.6)+rand(m)*(idle?3.5:6))*(1-(ride.temper?.earAttention??0));ear.pitch.v+=(rand(m)>.4?-1:1)*(7+rand(m)*5);ear.roll.v+=side*(3+rand(m)*3);}
  // Alert and forward when moving, pinned slightly at full gallop, the inside ear turning into the turn.
  const pitch=springTo(ear.pitch,(idle?-.05:.12)-w[4]*.22+clamp(turn*side*.25,-.2,.2)-(i===0?(ride.temper?.earAttention??0)*1.2:0),16,.38,dt),roll=springTo(ear.roll,idle?.10:.03,14,.4,dt);
  return {pitch:clamp(pitch,-.7,.5),roll:clamp(roll,-.4,.5)};});
 return {neck,neckYaw,head,tailLift,tailSway,ears};
}

// ---- Camera feel helpers (pure, so they can be tested without a browser) ----
// Critically damped spring towards a target; exact for any frame time, so the chase camera feels the same at 30 or 144 Hz.
export function smoothDamp(s,target,omega,dt){const e=Math.exp(-omega*dt);for(const k of ['x','y','z']){const x=s[k]-target[k],temp=(s.v[k]+omega*x)*dt;s.v[k]=(s.v[k]-omega*temp)*e;s[k]=target[k]+(x+temp)*e;}return s;}
export const springPoint=(x=0,y=0,z=0)=>({x,y,z,v:{x:0,y:0,z:0}});
// Obstacles are world boxes {minX,maxX,minY,maxY,minZ,maxZ}; a coarse grid keeps per-frame checks to a handful of boxes.
export function obstacleGrid(boxes,cell=4){const cells=new Map(),key=(i,j)=>i*4096+j;for(const b of boxes){for(let i=Math.floor(b.minX/cell);i<=Math.floor(b.maxX/cell);i++)for(let j=Math.floor(b.minZ/cell);j<=Math.floor(b.maxZ/cell);j++){const k=key(i,j);let list=cells.get(k);if(!list)cells.set(k,list=[]);list.push(b);}}return {cell,cells,key,count:boxes.length};}
// Fraction (0-1) of the way from a pivot to the wanted camera position that is free of obstacles, keeping `radius` clearance.
const inside=(b,p,r)=>p.x>b.minX-r&&p.x<b.maxX+r&&p.z>b.minZ-r&&p.z<b.maxZ+r&&p.y>b.minY-r&&p.y<b.maxY+r;
// A prop the rider is standing inside (a gate post brushing the horse) is ignored rather than collapsing the camera.
export function clearPath(grid,from,to,radius=.35,step=.2){
 if(!grid?.count)return 1;const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,len=Math.hypot(dx,dy,dz);if(len<1e-4)return 1;const n=Math.ceil(len/step);
 for(let s=1;s<=n;s++){const t=s/n,x=from.x+dx*t,y=from.y+dy*t,z=from.z+dz*t,c=grid.cell;
  for(let i=Math.floor((x-radius)/c);i<=Math.floor((x+radius)/c);i++)for(let j=Math.floor((z-radius)/c);j<=Math.floor((z+radius)/c);j++){const list=grid.cells.get(grid.key(i,j));if(!list)continue;
   for(const b of list)if(!inside(b,from,radius)&&x>b.minX-radius&&x<b.maxX+radius&&z>b.minZ-radius&&z<b.maxZ+radius&&y>b.minY-radius&&y<b.maxY+radius)return Math.max(0,(s-1)/n);}
 }
 return 1;
}
