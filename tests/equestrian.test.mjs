import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {sharedDracoLoader} from '../dist/vendor/loaders/gums-loaders.js';
import {skinArabian} from '../dist/arabian-rig.js';
import {createRider} from '../dist/horse-rig.js';
import {newRide,stepRide,careHorse,groundHeight,GAITS} from '../dist/ride-physics.js';
import {createMotion,advanceMotion,gaitAtSpeed} from '../dist/ride-motion.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async blob=>{assert.ok((await blob.arrayBuffer()).byteLength>8);return {width:1,height:1,close(){}};};
const b=fs.readFileSync(new URL('../public/assets/arabian-horse.glb',import.meta.url)),loader=new GLTFLoader();loader.setDRACOLoader(sharedDracoLoader());const gltf=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');let mesh;gltf.scene.traverse(o=>{if(o.isMesh)mesh=o;});
const scene=new T.Scene(),horse=skinArabian(mesh,scene),rider=createRider(scene);let sk;horse.root.traverse(o=>{if(o.isSkinnedMesh)sk=o;});
for(let gait=0;gait<4;gait++){
 const r=newRide();r.x=-64;r.z=-38;r.gait=gait;r.speed=GAITS[gait].speed;const m=createMotion();m.gait=gait;m.previousGait=gait;
 let previous=null,locked=0,total=0,maxError=0,errors=[],footfalls=0;
 for(let i=0;i<240;i++){stepRide(r,{forward:true},1/120);const p=advanceMotion(m,r,1/120);footfalls+=p.contacts.length;horse.root.position.set(r.x,groundHeight(r.x,r.z)+r.vertical,r.z);horse.root.rotation.y=r.heading;const actual=horse.update(p.gait,p.phase,r.speed,r.air,0,true,{motion:p,saddled:true});
 for(let j=0;j<4;j++){const foot=p.feet[j];assert.ok([foot.x,foot.y,foot.z,...foot.normal].every(Number.isFinite));assert.ok(foot.y>=groundHeight(foot.x,foot.z)+.054);if(foot.contact&&previous?.[j].contact){total++;if(Math.hypot(foot.x-previous[j].x,foot.z-previous[j].z)<1e-7)locked++;}
 if(foot.contact){const err=actual[j].actual.distanceTo(actual[j].target);errors.push(err);maxError=Math.max(maxError,err);}
 }
 previous=p.feet;horse.root.updateMatrixWorld(true);sk.skeleton.update();assert.ok(sk.skeleton.boneMatrices.every(Number.isFinite));rider.r.position.copy(horse.saddlePoint());rider.pose(1,p.phase,r.speed,p.gait,0,{stirrups:horse.stirrupPoints(),roll:p.roll});horse.updateReins(rider.hands(),true);}
 errors.sort((a,b)=>a-b);console.log(GAITS[gait].name,'anchor lock',Math.round(locked/total*100)+'%', 'median error',errors[Math.floor(errors.length*.5)].toFixed(3),'p95',errors[Math.floor(errors.length*.95)].toFixed(3),'maximum',maxError.toFixed(3),'contacts',footfalls);assert.ok(locked/total>.70);assert.ok(errors[Math.floor(errors.length*.95)]<.30);assert.ok(footfalls>3);
}
let r=newRide();r.speed=5;r.gait=2;stepRide(r,{forward:true,jump:true},.025);assert.ok(r.air);let peak=0;for(let i=0;i<100;i++){stepRide(r,{forward:true},.0125);peak=Math.max(peak,r.vertical);}assert.ok(peak>.95&&peak<1.25);assert.equal(r.jumps,1);assert.ok(!r.air);
r=newRide();assert.ok(careHorse(r,'groom').ok);assert.ok(!careHorse(r,'groom').ok);assert.equal(r.trust,65);r.stamina=50;assert.ok(careHorse(r,'feed').ok);assert.equal(r.stamina,68);assert.ok(careHorse(r,'tack').ok&&!r.saddled);assert.ok(careHorse(r,'tack').ok&&r.saddled);
function run(dt){const s=newRide();s.x=-50;s.z=-20;s.gait=2;for(let i=0;i<4/dt;i++)stepRide(s,{forward:true,steer:.2},dt);return s;}
const low=run(1/30),high=run(1/120);assert.ok(Math.hypot(low.x-high.x,low.z-high.z)<.3);assert.equal(gaitAtSpeed(7,1),2);assert.equal(gaitAtSpeed(4.5,2),2);
console.log('PASS v0.5 planted target continuity, actual IK, rider/rein finite transforms, gait hysteresis, jump height, care cooldowns, and frame-rate consistency.');
