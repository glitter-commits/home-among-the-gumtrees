// v0.6 riding feel: slope response, banking, jump arc, gait weights, secondary motion and chase-camera helpers.
import assert from 'node:assert/strict';
import {newRide,stepRide,gradeAlong,GAITS} from '../dist/ride-physics.js';
import {createMotion,advanceMotion,gaitWeights,smoothDamp,springPoint,obstacleGrid,clearPath} from '../dist/ride-motion.js';
// Slope: find the steepest climb and descent on the map, then race from a standstill at a canter for 1.5 s.
let up=null,down=null;for(let x=-70;x<75;x+=3)for(let z=-40;z<80;z+=3){const g=gradeAlong(x,z,0);if(!up||g>up.g)up={x,z,g};if(!down||g<down.g)down={x,z,g};}
const sprint=p=>{const r=newRide();r.x=p.x;r.z=p.z;r.gait=2;for(let i=0;i<60;i++)stepRide(r,{forward:true},.025);return r;};
const climb=sprint(up),descend=sprint(down);assert.ok(up.g>.06&&down.g<-.06);assert.ok(descend.speed>climb.speed+.4,`downhill ${descend.speed} vs uphill ${climb.speed}`);
assert.ok(climb.stamina<descend.stamina||climb.speed<4.85,'climbing costs more stamina');
// Banking: leaning into the turn, proportional to speed, limited, and gone on a straight line.
const lean=(speed,steer)=>{const r=newRide();r.x=-50;r.z=-20;r.gait=3;r.speed=speed;for(let i=0;i<80;i++){stepRide(r,{forward:true,steer},.025);}return r.lean;};
const fast=lean(11.6,1),slow=lean(1.8,1),right=lean(11.6,-1);assert.ok(fast<-.08&&fast>=-.30);assert.ok(Math.abs(slow)<Math.abs(fast));assert.ok(right>.08);assert.ok(Math.abs(lean(11.6,0))<1e-6);
// Jump: apex still under the log-clearing range at gallop, quicker down than up, and a landing impact is reported.
let r=newRide();r.speed=11;r.gait=3;stepRide(r,{forward:true,jump:true},.0125);let t=0,apex=0,apexT=0;while(r.air&&t<3){stepRide(r,{forward:true},.0125);t+=.0125;if(r.vertical>apex){apex=r.vertical;apexT=t;}}
assert.ok(apex>.95&&apex<1.35,'apex '+apex);assert.ok(t-apexT<apexT,'descent faster than ascent');assert.ok(r.landingImpact>.5);assert.ok(r.speed<11);
// Gait weights are continuous and always sum to one.
let previous=gaitWeights(0);for(let s=0;s<=12;s+=.05){const w=gaitWeights(s);assert.ok(Math.abs(w.reduce((a,b)=>a+b)-1)<1e-9);assert.ok(w.every((v,i)=>Math.abs(v-previous[i])<.1));previous=w;}
// Secondary motion stays finite and bounded through gait changes, turns, a jump and idling; ears flick on their own.
const ride=newRide(),m=createMotion();let earMoves=0,lastEar=0,tailMax=0,landed=0;
for(let i=0;i<1600;i++){const phase=i<400?0:i<1200?1:2;const input=phase===1?{forward:true,steer:Math.sin(i*.01)}:{};if(i===400)ride.gait=3;if(i===700)input.jump=true;stepRide(ride,input,1/60);const p=advanceMotion(m,ride,1/60);
 for(const v of [p.neck,p.neckYaw,p.head,p.tailLift,p.tailSway,p.roll,p.pitch,...p.ears.flatMap(e=>[e.pitch,e.roll])])assert.ok(Number.isFinite(v)&&Math.abs(v)<1.2);
 if(Math.abs(p.ears[0].pitch-lastEar)>.02)earMoves++;lastEar=p.ears[0].pitch;tailMax=Math.max(tailMax,p.tailLift);if(p.landed)landed++;}
assert.ok(earMoves>10,'ear flicks '+earMoves);assert.ok(tailMax>.25,'tail carried higher at speed');assert.equal(landed,1);
// Camera helpers: frame-rate independent spring, blocked and clear sight lines, prop around the rider ignored.
const a=springPoint(),b=springPoint(),goal={x:5,y:2,z:-3};for(let i=0;i<30;i++)smoothDamp(a,goal,4,1/30);for(let i=0;i<120;i++)smoothDamp(b,goal,4,1/120);assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.02);
const grid=obstacleGrid([{minX:-.3,maxX:.3,minY:0,maxY:8,minZ:-4.3,maxZ:-3.7},{minX:-1,maxX:1,minY:0,maxY:3,minZ:-1,maxZ:1}]);
const pivot={x:0,y:1.5,z:0};assert.ok(clearPath(grid,pivot,{x:0,y:3,z:-7})<.6);assert.equal(clearPath(grid,pivot,{x:6,y:3,z:-7}),1);assert.equal(clearPath(obstacleGrid([]),pivot,{x:0,y:3,z:-7}),1);
console.log('PASS v0.6 slope response (uphill',climb.speed.toFixed(2),'m/s vs downhill',descend.speed.toFixed(2)+'), banking',fast.toFixed(3),'rad, gallop jump apex',apex.toFixed(2),'m, gait weights, secondary motion, chase-camera spring and collision.');
