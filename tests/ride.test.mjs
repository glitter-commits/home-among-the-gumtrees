import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {sharedDracoLoader} from '../dist/vendor/loaders/gums-loaders.js';
import {skinArabian} from '../dist/arabian-rig.js';
import {landscape} from '../dist/ride-landscape.js';
import {GAITS,newRide,stepRide,CHECKPOINTS,LOGS,footPhase} from '../dist/ride-physics.js';
import {newGame,start,rideHorse} from '../dist/simulation.js';
for(let i=0;i<4;i++){const ride=newRide();ride.x=-50;ride.z=-20;ride.gait=i;for(let t=0;t<150;t++)stepRide(ride,{forward:true},.025);assert.ok(Math.abs(ride.speed-GAITS[i].speed)<.05||i===3&&ride.speed>8);for(let t=0;t<150;t++)stepRide(ride,{brake:true},.025);assert.ok(ride.speed<.1);for(let f=0;f<4;f++)assert.ok(Number.isFinite(footPhase(i,f,.5).z));}
let r=newRide();r.x=-50;r.z=-20;r.speed=5;r.gait=2;stepRide(r,{forward:true,jump:true},.025);assert.ok(r.air&&r.vertical>0);for(let i=0;i<80;i++)stepRide(r,{forward:true},.025);assert.equal(r.air,false);assert.equal(r.vertical,0);assert.equal(r.jumps,1);
r=newRide();for(const cp of CHECKPOINTS){r.x=cp.x;r.z=cp.z;stepRide(r,{},.025);}assert.equal(r.complete,true);
let s=newGame();start(s);let before=s.actionsLeft;assert.ok(rideHorse(s).ok);assert.equal(s.actionsLeft,before-1);assert.ok(s.memories.some(m=>m.title.includes('Gumtree Ridge')));assert.equal(rideHorse(s).ok,false);
globalThis.self=globalThis;globalThis.createImageBitmap=async blob=>{assert.ok((await blob.arrayBuffer()).byteLength>8);return {width:1,height:1,close(){}}};
const bytes=fs.readFileSync(new URL('../public/assets/arabian-horse.glb',import.meta.url)),loader=new GLTFLoader();loader.setDRACOLoader(sharedDracoLoader());const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');let mesh;gltf.scene.traverse(o=>{if(o.isMesh)mesh=o;});const scene=new T.Scene(),horse=skinArabian(mesh,scene);let sk;horse.root.traverse(o=>{if(o.isSkinnedMesh)sk=o;});assert.equal(sk.skeleton.bones.length,16);const weights=sk.geometry.attributes.skinWeight;for(let i=0;i<weights.count;i+=51)assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-5);for(let gait=0;gait<4;gait++)for(let phase=0;phase<1;phase+=.1){horse.update(gait,phase,GAITS[gait].speed,false,.2,true);horse.root.updateMatrixWorld(true);sk.skeleton.update();assert.ok(sk.skeleton.boneMatrices.every(Number.isFinite));}assert.equal(landscape(scene).gates.length,CHECKPOINTS.length);console.log('PASS: four gaits, braking, jump and land, checkpoint circuit, family memory, Arabian 16-bone rig and terrain.');
