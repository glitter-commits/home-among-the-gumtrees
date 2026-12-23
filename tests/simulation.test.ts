import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame,start,perform,moment,choose,nextSeason,growFamily,improveHome,validState,MAX_YEARS,save,load,updateFamily,visitTown,TOWN_DESTINATIONS,rideHorse,recordRideMemory,type DestinationId } from '../src/simulation.ts';
test('new stories start with a daughter and earlier stories retain their progress',()=>{
  const fresh=newGame();assert.equal(fresh.children[0].gender,'girl');assert.equal(fresh.children[0].name,'Lily');
  const earlier=newGame();start(earlier);perform(earlier,'garden');earlier.year=4;earlier.children[0].name='Charlie';delete earlier.children[0].gender;
  const before=structuredClone(earlier);const migrated=updateFamily(earlier);
  assert.equal(migrated.children[0].gender,'girl');assert.equal(migrated.children[0].name,'Charlie');
  assert.equal(migrated.year,before.year);assert.equal(migrated.money,before.money);assert.deepEqual(migrated.memories,before.memories);assert.equal(migrated.actionsLeft,before.actionsLeft);
});
test('a family choice is applied once and an activity consumes a season slot',()=>{
  const s=newGame();start(s);const initial=s.memories.length;
  assert.equal(perform(s,'garden').ok,true);assert.equal(s.actionsLeft,2);
  assert.equal(perform(s,'garden').ok,false);assert.equal(s.actionsLeft,2);
  assert.equal(nextSeason(s).ok,false);
  assert.ok(moment(s));assert.equal(choose(s,0).ok,true);assert.equal(choose(s,0).ok,false);
  assert.equal(s.memories.length,initial+2);assert.equal(nextSeason(s).ok,true);assert.equal(s.season,1);
});
test('the complete 35-year story reaches an ending and all children age correctly',()=>{
  const s=newGame();start(s);growFamily(s,'Robin');
  for(let i=0;i<MAX_YEARS*4;i++){
    assert.equal(perform(s,'rest').ok,true,`activity ${i}`);
    assert.equal(choose(s,i%2).ok,true,`choice ${i}`);
    assert.equal(nextSeason(s).ok,true,`season ${i}`);
    assert.ok(s.energy>=0&&s.energy<=100);assert.ok(s.love>=0&&s.love<=100);
  }
  assert.equal(s.year,35);assert.equal(s.children[0].age,37);assert.equal(s.children[1].age,35);
  assert.equal(moment(s),null);assert.equal(nextSeason(s).ok,false);assert.equal(perform(s,'work').ok,false);
  assert.equal(improveHome(s).ok,false);assert.equal(growFamily(s,'End').ok,false);
  assert.ok(s.memories.some(m=>m.title==='The first school morning'));
  assert.ok(s.memories.some(m=>m.title==='A road of their own'));
  assert.equal(s.memories.at(-1)?.title,'A home full of a lifetime');assert.ok(validState(s));
});
test('home improvements spend savings once and stop after three',()=>{
  const s=newGame();start(s);assert.equal(improveHome(s).ok,true);assert.equal(s.money,900);
  assert.equal(improveHome(s).ok,true);assert.equal(s.money,400);assert.equal(improveHome(s).ok,false);
  perform(s,'work');choose(s,1);nextSeason(s);perform(s,'work');assert.equal(improveHome(s).ok,true);
  assert.equal(s.improvements,3);assert.equal(improveHome(s).ok,false);assert.ok(s.money>=0);
});
test('families cap at three children and never add a child after year 20',()=>{
  const s=newGame();start(s);assert.equal(growFamily(s,'Wren').ok,true);assert.equal(growFamily(s,'Banksia').ok,true);
  assert.equal(growFamily(s,'Fourth').ok,false);const other=newGame();start(other);other.year=20;
  assert.equal(growFamily(other,'Late').ok,false);
});
test('activities create different interests and recovery prevents energy lock',()=>{
  const s=newGame();start(s);s.energy=0;assert.equal(perform(s,'explore').ok,false);assert.equal(perform(s,'rest').ok,true);
  assert.equal(s.energy,28);const before=s.children[0].interests.courage;
  assert.equal(perform(s,'explore').ok,true);assert.ok(s.children[0].interests.courage>before);
});
test('save validation rejects damaged files and a serialized story restores exactly',()=>{
  let saved='';Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem(_k:string,v:string){saved=v;},getItem(){return saved;}}});
  const s=newGame();start(s);perform(s,'together');choose(s,0);assert.equal(save(s),true);assert.deepEqual(load(),s);
  assert.equal(validState({version:1}),false);assert.equal(validState({...s,season:9}),false);assert.equal(validState({...s,children:[{}]}),false);
  saved='{bad json';assert.deepEqual(load(),newGame());
});

test('town outings charge one seasonal slot, preserve other mechanics and make unique memories',()=>{
  for (const place of TOWN_DESTINATIONS) {
    const s=newGame();start(s);const before=structuredClone(s);
    assert.equal(visitTown(s,place.id).ok,true);
    assert.equal(s.actionsLeft,2);assert.deepEqual(s.performed,['explore']);
    assert.equal(s.energy,before.energy-place.energy);assert.equal(s.money,before.money-place.cost);
    assert.equal(s.memories.length,before.memories.length+1);
    assert.ok(s.children[0].interests[place.interest]>before.children[0].interests[place.interest]);
    assert.equal(visitTown(s,'creek').ok,false);assert.equal(perform(s,'explore').ok,false);
    assert.equal(perform(s,'garden').ok,true);assert.equal(choose(s,0).ok,true);assert.equal(nextSeason(s).ok,true);
    assert.equal(visitTown(s,place.id).ok,true);assert.ok(validState(s));
  }
});
test('unaffordable, exhausted, unknown and inactive town visits do not mutate state',()=>{
  const s=newGame();assert.equal(visitTown(s,'creek').ok,false);start(s);
  s.money=0;let before=structuredClone(s);assert.equal(visitTown(s,'market').ok,false);assert.deepEqual(s,before);
  s.energy=9;before=structuredClone(s);assert.equal(visitTown(s,'lookout').ok,false);assert.deepEqual(s,before);
  assert.equal(visitTown(s,'invalid' as DestinationId).ok,false);assert.deepEqual(s,before);
  s.year=35;assert.equal(visitTown(s,'library').ok,false);
});
test('scenic rides and trail ribbons write Memory Book entries without breaking the outing rules',()=>{
  const s=newGame();start(s);
  assert.equal(recordRideMemory(s,'A scenic ride along Gumtree Ridge','Hoofprints on the dirt and a quiet ride worth keeping.').ok,true);
  assert.equal(s.memories.at(-1)?.title,'A scenic ride along Gumtree Ridge');
  assert.equal(rideHorse(s).ok,true);
  assert.equal(recordRideMemory(s,'Gold ribbon on Gumtree Ridge','A clean circuit kept as a family keepsake.').ok,true);
  assert.ok(validState(s));
  const idle=newGame();
  assert.equal(recordRideMemory(idle,'Practice','No story yet.').ok,false);
});

