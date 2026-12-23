import assert from 'node:assert/strict';
import { newRide, stepRide, careHorse, GAITS } from '../dist/ride-physics.js';
import { tickCare } from '../dist/horse-systems.js';
import { createMotion, advanceMotion } from '../dist/ride-motion.js';
import { sites } from '../dist/field-guide.js';
import { newGame, save, load } from '../dist/simulation.js';

const horse = newRide();
horse.stamina = 50;
assert.match(careHorse(horse,'brush').text, /Trusting/);
assert.equal(horse.stamina,58);
assert.equal(careHorse(horse,'brush').ok,false);
tickCare(horse,16);
assert.equal(horse.brushCooldown,0);
assert.equal(horse.courseTime,0);

for (const threshold of [2.35,4.85]) {
  const motion = createMotion();
  horse.speed = threshold - .001;
  for(let i=0;i<30;i++)advanceMotion(motion,horse,1/60);
  const before = advanceMotion(motion,horse,1/60);
  horse.speed += .002;
  const after = advanceMotion(motion,horse,1/60);
  assert.equal(after.gait,before.gait+1);
  assert.ok(Math.abs(after.cadence-before.cadence)<.03);
}
Object.assign(horse,{x:-50,z:-30,gait:2,stamina:2,speed:4.1});
for(let i=0;i<50;i++)stepRide(horse,{forward:true},.1);
assert.equal(horse.speed,GAITS[1].speed);
assert.equal(horse.gait,2);
for(let i=0;i<40;i++)stepRide(horse,{forward:true},.1);
assert.equal(horse.speed,GAITS[2].speed);

const ids = sites.map(s=>s.id);
assert.equal(new Set(ids).size,6);
let stored;
globalThis.localStorage = {setItem(_,v){stored=v;},getItem(){return stored;}};
const state=newGame();
save(state);
assert.equal(load().discoveries,undefined);
state.discoveries=ids;
save(state);
assert.deepEqual(load().discoveries,ids);
console.log('PASS: care recovery, gait continuity, fatigue limits and field journal saves.');
