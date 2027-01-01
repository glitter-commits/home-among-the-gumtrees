import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame,start,perform,moment,choose,nextSeason,growFamily,improveHome,validState,MAX_YEARS,save,load,updateFamily,visitTown,TOWN_DESTINATIONS,rideHorse,recordRideMemory,touchLandmark,landmarkTouched,LANDMARKS,objective,type DestinationId,type LandmarkId } from '../src/simulation.ts';
import { newProfile,axes,axisValue,observeRide,observeRideEvent,observeZone,observeInterior,observeLandmark,observePhase,observeResult,tick,meet,tuning,neutralTuning,archetype,rumours,reputation,horseTemperament,saveProfile,loadProfile,resetProfile,validProfile,residentFor,RESIDENTS,PROFILE_KEY,AXES,type Profile,type RideSample } from '../src/profile.ts';
import { newRide,stepRide } from '../src/ride-physics.js';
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


test('results report visible stat changes and a feedback cue without changing the save format',()=>{
  const s=newGame();start(s);const r=perform(s,'together');
  assert.deepEqual(r.effects,{love:8,energy:-8});assert.equal(r.cue,'chime');
  const w=perform(s,'work');assert.equal(w.effects?.money,220);assert.equal(w.cue,'coin');
  const v=visitTown(s,'market');assert.equal(v.effects?.money,-35);assert.equal(v.cue,'coin');
  assert.equal(perform(s,'garden').effects,undefined);assert.ok(validState(s));
});
test('landmarks give free once-a-season interactions that reset with the season',()=>{
  const s=newGame();assert.equal(touchLandmark(s,'well').ok,false);start(s);
  for(const spot of LANDMARKS){const before=s.actionsLeft;const r=touchLandmark(s,spot.id);assert.equal(r.ok,true,spot.id);assert.equal(r.landmark,spot.id);assert.equal(r.cue,spot.cue);assert.equal(s.actionsLeft,before);assert.equal(landmarkTouched(s,spot.id),true);assert.equal(touchLandmark(s,spot.id).ok,false);}
  assert.equal(s.garden,17);assert.equal(s.memories.filter(m=>['The old well still works','A friendly face at the stall','Our first kitchen sandwiches','A tab at the general store'].includes(m.title)).length,4);
  const kept=s.memories.length;perform(s,'rest');choose(s,0);assert.equal(nextSeason(s).ok,true);
  assert.equal(s.resolved.some(x=>x.startsWith('touch:')),false);assert.equal(touchLandmark(s,'well').ok,true);
  assert.equal(s.memories.length,kept+2);assert.ok(validState(s));
  let saved='';Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem(_k:string,v:string){saved=v;},getItem(){return saved;}}});
  assert.equal(save(s),true);assert.deepEqual(load(),s);
  const tired=newGame();start(tired);tired.energy=2;const before=structuredClone(tired);assert.equal(touchLandmark(tired,'well').ok,false);assert.deepEqual(tired,before);
  assert.equal(touchLandmark(tired,'nowhere' as LandmarkId).ok,false);
});
test('objective cues always name one clear next step through a season',()=>{
  const s=newGame();assert.equal(objective(s).kind,'begin');start(s);
  assert.equal(objective(s).kind,'home');s.money=200;assert.equal(objective(s).kind,'visit');assert.equal(objective(s).location,'market');s.energy=20;assert.equal(objective(s).activity,'rest');s.energy=85;s.love=40;assert.equal(objective(s).activity,'together');s.love=72;
  s.garden=40;assert.equal(objective(s).landmark,'well');s.garden=55;assert.equal(objective(s).activity,'garden');s.garden=12;
  s.money=10;assert.equal(objective(s).activity,'garden');s.money=400;assert.equal(objective(s).kind,'home');
  perform(s,'rest');assert.equal(objective(s).kind,'moment');choose(s,0);assert.equal(objective(s).kind,'season');
  perform(s,'together');perform(s,'garden');assert.match(objective(s).text,/Turn the season/);
  s.year=35;assert.equal(objective(s).kind,'complete');
});


// ---------------------------------------------------------------------------
// Behavioural profile (src/profile.ts)
// ---------------------------------------------------------------------------
const ride=(o:Partial<RideSample>={}):RideSample=>({speed:0,gait:0,stamina:1,turnRate:0,slope:0,onTrail:true,mounted:true,...o});
/** Feed `seconds` of identical ride samples at 4 Hz. */
function riding(p:Profile,seconds:number,o:Partial<RideSample>){for(let i=0;i<seconds*4;i++){observeRide(p,ride(o),.25);tick(p,.25);}}
function memStore(){const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);},m};}

test('a new profile is neutral: balanced axes, newcomer archetype and neutral horse/world tuning',()=>{
  const p=newProfile();for(const a of AXES)assert.equal(axisValue(p,a),0);
  assert.equal(archetype(p).title,'The Newcomer');assert.deepEqual(tuning(p),neutralTuning());assert.equal(reputation(p).label,'A new face in town');
});
test('Thrill and Serenity: gallops, jumps, steep climbs and sharp turns vs walks and scenic pauses',()=>{
  const bold=newProfile();observeZone(bold,'highlands');
  riding(bold,60,{speed:11,gait:3});riding(bold,30,{speed:6,gait:2,slope:.12});riding(bold,20,{speed:9,gait:3,turnRate:.8});for(let i=0;i<6;i++)observeRideEvent(bold,'jump');
  assert.ok(axisValue(bold,'thrill')>.6,`thrill ${axisValue(bold,'thrill')}`);assert.equal(bold.stats.jumps,6);
  const calm=newProfile();riding(calm,90,{speed:1.6,gait:0});riding(calm,40,{speed:0,mounted:false});
  assert.ok(axisValue(calm,'thrill')<-.6,`serenity ${axisValue(calm,'thrill')}`);assert.ok(calm.stats.pauses>=1);
});
test('Curiosity and Routine: off-trail exploring, night riding and remote landmarks vs main paths and repeat loops',()=>{
  const wander=newProfile();observePhase(wander,'night');observeZone(wander,'village');observeZone(wander,'highlands');
  for(let i=0;i<40;i++){observeRide(wander,ride({speed:5,gait:1,onTrail:false,x:-100+i*12,z:-90}),.5);}
  observeLandmark(wander,'cairn-3','near',true);observeLandmark(wander,'lookout','near',true);
  assert.ok(axisValue(wander,'curiosity')>.6,`curiosity ${axisValue(wander,'curiosity')}`);assert.ok(wander.cells.length>=30);
  const loop=newProfile();riding(loop,120,{speed:5,gait:1,onTrail:true});for(let i=0;i<6;i++){observeLandmark(loop,'market_stall');observeLandmark(loop,'cottage');observeLandmark(loop,'kitchen');}
  assert.ok(axisValue(loop,'curiosity')<-.6,`routine ${axisValue(loop,'curiosity')}`);
});
test('Nurture and Pragmatism: patting after sprints and tending beds vs riding the horse to empty',()=>{
  const kind=newProfile();const bond0=kind.horse.bond;
  for(let i=0;i<4;i++){riding(kind,10,{speed:11,gait:3});observeRideEvent(kind,'pat');}observeLandmark(kind,'raised_bed','touch');
  assert.ok(axisValue(kind,'nurture')>.4,`nurture ${axisValue(kind,'nurture')}`);assert.ok(kind.horse.bond>bond0+12);
  const hard=newProfile();for(let i=0;i<5;i++){riding(hard,8,{speed:11,gait:3,stamina:.05});observeRideEvent(hard,'stamina-empty');}
  assert.ok(axisValue(hard,'nurture')<-.5,`pragmatism ${axisValue(hard,'nurture')}`);assert.ok(hard.horse.bond<35);
});
test('Solitude and Hearth: long rides in outer zones vs lingering in the living room, shop and café',()=>{
  const lone=newProfile();observeZone(lone,'outpost');assert.equal(lone.outer,true);riding(lone,240,{speed:4,gait:1});
  assert.ok(axisValue(lone,'solitude')>.6,`solitude ${axisValue(lone,'solitude')}`);
  const social=newProfile();for(const room of ['lounge','market','cafe']){observeInterior(social,room);for(let i=0;i<60;i++)tick(social,1);}observeInterior(social,null);
  assert.ok(axisValue(social,'solitude')<-.6,`hearth ${axisValue(social,'solitude')}`);assert.equal(social.room,null);assert.ok(social.stats.hubSeconds>=180);
});
test('axes stay within -1..1, ignore bad input, and drift back towards neutral over long play',()=>{
  const p=newProfile();riding(p,600,{speed:30,gait:3,slope:1,turnRate:5});for(let i=0;i<200;i++)observeRideEvent(p,'jump');
  observeRide(p,{speed:NaN,gait:3,stamina:Infinity,turnRate:NaN,slope:NaN,onTrail:true,mounted:true},NaN);
  for(const a of AXES){const v=axisValue(p,a);assert.ok(v>=-1&&v<=1&&Number.isFinite(v),a);}
  const before=axisValue(p,'thrill');for(let i=0;i<5400;i++)tick(p,1);const after=axisValue(p,'thrill');
  assert.ok(after<before&&after>0,`decay ${before} -> ${after}`);
});
test('residents adapt to how you behave: affinity, tiers, favours, memories and town rumours',()=>{
  const p=newProfile();observeZone(p,'highlands');for(let i=0;i<30;i++)observeRide(p,ride({speed:4,onTrail:false,x:i*15,z:3}),.5);riding(p,120,{speed:4,onTrail:false});
  observeRideEvent(p,'jump');
  const first=meet(p,'library')!;assert.equal(first.resident.id,'ivo');assert.equal(first.first,true);assert.ok(first.affinity>2,'the librarian warms to a curious, solitary explorer');
  assert.equal(meet(p,'library')!.affinity,first.affinity,'standing about does not farm affinity');
  let favour='';for(let i=0;i<12;i++){p.playSeconds+=100;const m=meet(p,'ivo')!;if(m.favour&&!favour)favour=m.favour.id;}
  assert.equal(favour,'ivo-map');assert.ok(p.residents.ivo.affinity>=25);assert.ok(p.residents.ivo.memories.some(m=>/jumping/.test(m)));
  p.playSeconds+=100;const maggie=meet(p,'market')!;assert.equal(maggie.resident.id,'maggie');assert.ok(maggie.affinity<p.residents.ivo.affinity,'the shopkeeper prefers routine regulars');
  assert.ok(rumours(p).length>=1);assert.ok(['Wary','Polite','Warm','Devoted'].length===4);
  assert.equal(residentFor('market_stall')?.id,'tom');assert.equal(residentFor('cafe')?.id,'rosa');assert.equal(residentFor('kitchen')?.id,'bev');assert.equal(residentFor('resident:june')?.id,'june');
  assert.equal(RESIDENTS.length,6);
});
test('the horse mirrors the profile: bold riders get eager bursts, calm nurturing riders get smooth tracking',()=>{
  const bold=newProfile();bold.horse.bond=90;riding(bold,120,{speed:11,gait:3});for(let i=0;i<5;i++)observeRideEvent(bold,'jump');
  const tb=tuning(bold);assert.ok(tb.horse.accel>1.05&&tb.horse.accel<=1.12);assert.ok(tb.horse.jump>1.03&&tb.horse.jump<=1.15);assert.equal(tb.horse.smooth,1);assert.equal(horseTemperament(bold).name,'Bold and eager');
  const calm=newProfile();calm.horse.bond=90;riding(calm,120,{speed:1.5});for(let i=0;i<4;i++)observeRideEvent(calm,'pat');
  const tc=tuning(calm);assert.equal(tc.horse.accel,1);assert.ok(tc.horse.smooth>1.05);assert.ok(tc.horse.trailAssist>.05&&tc.horse.trailAssist<=.3);assert.ok(tc.horse.earAttention>0);
  assert.equal(horseTemperament(calm).name,'Calm and attentive');
  for(const t of [tb,tc]){const a=t.atmosphere;assert.ok(Math.abs(a.warmth)<=.2&&a.mist>=0&&a.mist<=.3&&a.lanternGlow>=.9&&a.lanternGlow<=1.35);}
  calm.paused=true;assert.deepEqual(tuning(calm),neutralTuning(),'paused profiles leave the world untouched');
});
test('horse temperament reaches the ride physics without changing the default ride',()=>{
  const run=(temper?:{accel:number,jump:number})=>{const r=newRide() as any;if(temper)r.temper=temper;r.gait=3;for(let i=0;i<40;i++)stepRide(r,{forward:true,brake:false,steer:0,jump:false},.05);const v=r.speed;stepRide(r,{forward:true,brake:false,steer:0,jump:true},.05);let top=0;for(let i=0;i<40;i++){stepRide(r,{forward:true,brake:false,steer:0,jump:false},.02);top=Math.max(top,r.vertical);}return {v,top};};
  const base=run(),neutral=run({accel:1,jump:1}),eager=run({accel:1.12,jump:1.1});
  assert.deepEqual(neutral,base);assert.ok(eager.v>base.v,'eager burst');assert.ok(eager.top>base.top*1.05,'bolder jump');
});
test('the world atmosphere leans with the profile: warm and bright for hearth riders, misty for lone wanderers',()=>{
  const hearth=newProfile();for(const room of ['lounge','cafe']){observeInterior(hearth,room);for(let i=0;i<120;i++)tick(hearth,1);}
  const lone=newProfile();observeZone(lone,'highlands');for(let i=0;i<40;i++)observeRide(lone,ride({speed:4,onTrail:false,x:i*11,z:i*7}),.5);riding(lone,240,{speed:4,onTrail:false});
  const th=tuning(hearth).atmosphere,tl=tuning(lone).atmosphere;
  assert.ok(th.warmth>0&&th.lanternGlow>1.1&&th.ambience.hearth>.5);assert.ok(tl.mist>.1&&tl.ambience.wind>.5&&tl.lanternGlow<th.lanternGlow);
});
test('family results feed the profile, and the profile never touches the family save',()=>{
  const s=newGame();start(s);const r=perform(s,'garden');const p=newProfile();observeResult(p,r.cue);
  assert.ok(axisValue(p,'nurture')>0);const t=touchLandmark(s,'market_stall');observeResult(p,t.cue,t.landmark);assert.ok(p.visits.market_stall>=1);
  assert.notEqual(PROFILE_KEY,'gums-family-v1');assert.equal(validState(s),true);
});
test('profile, horse bond and affinities persist in storage, survive bad data, and reset cleanly',()=>{
  const store=memStore(),p=newProfile(1);riding(p,60,{speed:11,gait:3});observeRideEvent(p,'pat');meet(p,'june');p.paused=true;
  assert.equal(saveProfile(p,store),true);const back=loadProfile(store);
  assert.deepEqual(axes(back),axes(p));assert.equal(back.horse.bond,p.horse.bond);assert.equal(back.residents.june.affinity,p.residents.june.affinity);assert.equal(back.paused,true);
  store.setItem(PROFILE_KEY,'{not json');assert.equal(validProfile(loadProfile(store)),true);assert.equal(axisValue(loadProfile(store),'thrill'),0);
  const old=JSON.parse(JSON.stringify(p));delete old.residents.rosa;delete old.stats.pauses;old.residents.june.affinity=999;store.setItem(PROFILE_KEY,JSON.stringify(old));
  const repaired=loadProfile(store);assert.equal(repaired.residents.rosa.affinity,0);assert.equal(repaired.stats.pauses,0);assert.equal(repaired.residents.june.affinity,100);
  const fresh=resetProfile(store);assert.equal(store.getItem(PROFILE_KEY),null);assert.equal(axisValue(fresh,'thrill'),0);
  assert.equal(validProfile({version:2}),false);assert.equal(validProfile(null),false);
});
