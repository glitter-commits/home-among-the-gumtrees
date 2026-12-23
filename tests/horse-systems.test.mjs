import assert from 'node:assert/strict';
import {newRide,stepRide,careHorse} from '../dist/ride-physics.js';
import {bondFromTrust,gaitUnlocked,jumpUnlocked,unlockedTack,ribbonForTime,applySpur,startCourse,finishCourse,equipTack} from '../dist/horse-systems.js';

assert.equal(bondFromTrust(20).level,1);
assert.equal(bondFromTrust(55).level,2);
assert.equal(gaitUnlocked(55,2),true);
assert.equal(gaitUnlocked(55,3),false);
assert.equal(jumpUnlocked(30),false);
assert.equal(jumpUnlocked(55),true);
assert.ok(unlockedTack(55,0).some(t=>t.id==='wattle-bridle'));
assert.ok(!unlockedTack(55,0).some(t=>t.id==='ridge-gear'));

const ride=newRide();
assert.equal(ride.bond,2);
assert.ok(careHorse(ride,'hoof').ok);
assert.ok(careHorse(ride,'paddock').ok);
assert.ok(careHorse(ride,'treat').ok);
assert.equal(ride.saddlebag.treats,3);
assert.ok(applySpur(ride,1.7).ok);
assert.ok(equipTack(ride,'wattle-bridle').ok);
assert.equal(ride.equipped.bridle,'wattle-bridle');

const course=newRide();
startCourse(course);
course.complete=true;
course.courseTime=70;
const finished=finishCourse(course);
assert.equal(finished.ribbon,'gold');
assert.equal(ribbonForTime('ridge-circuit',120),'bronze');

const slide=newRide();
slide.x=-50;slide.z=-20;slide.speed=8.2;slide.gait=2;
stepRide(slide,{brake:true},.05);
assert.ok(slide.sliding>0);
assert.ok(slide.speed<8.2);

console.log('PASS: bond unlocks, care kit, tack, trail ribbons, spur timing and sliding stops.');
