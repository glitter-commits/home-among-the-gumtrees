export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export type Interest = 'creativity' | 'curiosity' | 'kindness' | 'courage';
export type ActionId = 'together' | 'garden' | 'explore' | 'work' | 'rest';
export const TOWN_DESTINATIONS = [
  {id:'creek', name:'Wattle Creek', description:'Look for wrens and yabbies along the old footbridge.', benefit:'+ courage · + closeness', cost:0, energy:10, interest:'courage'},
  {id:'library', name:'Town library', description:'Browse the shelves and bring a story home.', benefit:'+ curiosity · + creativity', cost:0, energy:6, interest:'curiosity'},
  {id:'market', name:'General store', description:'Pick up local produce and share a treat.', benefit:'+ kindness · + closeness', cost:35, energy:8, interest:'kindness'},
  {id:'lookout', name:'Gumtree lookout', description:'Follow the bush track and watch the hills change colour.', benefit:'+ courage · + creativity', cost:0, energy:14, interest:'creativity'}
] as const;
export type DestinationId = typeof TOWN_DESTINATIONS[number]['id'];
export type Child = { id: string; name: string; age: number; gender?: 'girl' | 'boy' | 'nonbinary'; bond: number; interests: Record<Interest, number> };
export type Memory = { id: number; year: number; season: number; title: string; text: string; kind: string };
export type State = {
  discoveries?: string[]; version: 1; started: boolean; year: number; season: number; actionsLeft: number;
  money: number; love: number; energy: number; garden: number; improvements: number;
  names: { you: string; partner: string; surname: string; town: string };
  children: Child[]; memories: Memory[]; performed: ActionId[]; resolved: string[];
};
export type Choice = { label: string; hint: string; interest: Interest; text: string };
export type Moment = { id: string; eyebrow: string; title: string; text: string; choices: Choice[] };
export type Stat = 'love' | 'energy' | 'money' | 'garden';
export type Effects = Partial<Record<Stat, number>>;
/** A short audio/visual signature the interface can play for a result. */
export type Cue = 'chime' | 'coin' | 'water' | 'pan' | 'page' | 'hoof' | 'leaf' | 'soft';
export type Result = { ok: boolean; title: string; text: string; interest?: Interest; effects?: Effects; cue?: Cue; landmark?: LandmarkId };
export const MAX_YEARS = 35;
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const snapshot = (s: State): Record<Stat, number> => ({ love: s.love, energy: s.energy, money: s.money, garden: s.garden });
/** Attach the visible stat changes and a feedback cue to a successful result. */
function settle(s: State, before: Record<Stat, number>, r: Result, cue: Cue): Result {
  const effects: Effects = {};
  for (const k of ['love', 'energy', 'money', 'garden'] as Stat[]) { const d = s[k] - before[k]; if (d) effects[k] = d; }
  return { ...r, effects, cue };
}
export const cleanName = (s: string, fallback: string) => s.trim().replace(/[<>\u0000-\u001f]/g, '').slice(0, 24) || fallback;
export function makeChild(name: string, age = 0, id = 'child-1', gender?: Child['gender']): Child {
  return { id, name: cleanName(name, 'Charlie'), age, ...(gender ? {gender} : {}), bond: 65, interests: { creativity: 10, curiosity: 10, kindness: 10, courage: 10 } };
}
export function newGame(): State {
  return { version: 1, started: false, year: 0, season: 0, actionsLeft: 3, money: 1250, love: 72, energy: 85, garden: 12, improvements: 0,
    names: { you: 'Ruby', partner: 'Alex', surname: 'Taylor', town: 'Wattle Creek' }, children: [makeChild('Lily', 2, 'child-1', 'girl')], memories: [], performed: [], resolved: [] };
}
export function updateFamily(s: State): State {
  // Keep existing progress and chosen names when opening an earlier save.
  if (s.children[0].gender === undefined) s.children[0].gender = 'girl';
  return s;
}
export function remember(s: State, title: string, text: string, kind = 'heart') {
  s.memories.push({ id: s.memories.length + 1, year: s.year, season: s.season, title, text, kind });
}
export function start(s: State) {
  if (s.started) return;
  s.started = true;
  remember(s, 'The place we called home', `A weatherboard cottage in ${s.names.town}. A key in the door, boxes on the verandah, and a whole life ahead of us.`, 'home');
}
export function perform(s: State, id: ActionId): Result {
  if (!s.started || s.year >= MAX_YEARS) return { ok: false, title: 'A lifetime of little things', text: 'Start a story to make new memories.' };
  if (s.actionsLeft < 1) return { ok: false, title: 'A season well spent', text: 'Turn the season to see what happens next.' };
  if (s.performed.includes(id)) return { ok: false, title: 'Already enjoyed this season', text: 'Try something different, or turn the season.' };
  if (id !== 'rest' && s.energy < 12) return { ok: false, title: 'Time to put your feet up', text: 'Choose a quiet afternoon to restore your energy.' };
  const before = snapshot(s);
  s.actionsLeft--; s.performed.push(id);
  const child = s.children[(s.year + s.season) % Math.max(1, s.children.length)];
  let result: Result;
  if (id === 'together') {
    s.love = clamp(s.love + 8); s.energy = clamp(s.energy - 8);
    s.children.forEach(c => { c.bond = clamp(c.bond + 6); c.interests.kindness = clamp(c.interests.kindness + 4); });
    const lines = [
      `Flour on the bench. An uneven batch of scones. ${s.names.partner} says they're perfect, and everyone reaches for another.`,
      `The power goes out in a summer storm. You tell stories by torchlight until the rain becomes part of the story.`,
      `A picnic rug under the gum tree. Nothing on the calendar. ${child ? child.name + ' asks if you can stay a little longer.' : 'You stay until the light turns gold.'}`,
      `${s.names.partner} puts the kettle on. You sit close on the verandah and listen to the rain on the tin roof.`
    ];
    result = { ok: true, title: ['Sunday scones', 'Stories by torchlight', 'Just a little longer', 'Two mugs on the verandah'][s.season], text: lines[s.season], interest: 'kindness' };
  } else if (id === 'garden') {
    s.garden = clamp(s.garden + 13); s.energy = clamp(s.energy - 12); s.love = clamp(s.love + 3);
    if (child) { child.interests.curiosity = clamp(child.interests.curiosity + 5); child.bond = clamp(child.bond + 3); }
    const harvest = s.garden >= 50 ? 65 : 0; s.money += harvest;
    result = { ok: true, title: s.garden >= 50 ? 'Something we grew ourselves' : 'Putting down roots', text: `${child ? child.name + ' helps you' : 'You'} tend the veggie patch. ${s.garden >= 50 ? 'There are enough tomatoes to share with the neighbours. The garden saves you $65.' : 'The seedlings are still small. You can already picture what this place will become.'}`, interest: 'curiosity' };
  } else if (id === 'explore') {
    s.energy = clamp(s.energy - 10); s.love = clamp(s.love + 5);
    s.children.forEach(c => { c.interests.courage = clamp(c.interests.courage + 6); c.interests.creativity = clamp(c.interests.creativity + 3); c.bond = clamp(c.bond + 4); });
    result = { ok: true, title: ['The long way home', 'Down by the creek', 'The town show', 'A little local magic'][s.season], text: [
      'You follow the creek past the old footbridge. Someone spots a blue wren. For once, nobody is in a hurry.',
      'Bare feet, warm stones, and the sound of running water. The afternoon slips by while you look for yabbies.',
      'You go to the country show together. There are wonky prize pumpkins, fairy floss, and a new story for the drive home.',
      'The town hall is full of handmade things and familiar faces. You come home with a library book and a new friend.'
    ][s.season], interest: 'courage' };
  } else if (id === 'work') {
    s.money += 220; s.energy = clamp(s.energy - 18); s.love = clamp(s.love - 2);
    result = { ok: true, title: 'A little breathing room', text: 'An extra shift brings in $220. The rainy-day jar is a little fuller. Tonight, the couch feels especially comfortable.' };
  } else {
    s.energy = clamp(s.energy + 28); s.love = clamp(s.love + 2);
    if (child) child.interests.creativity = clamp(child.interests.creativity + 4);
    result = { ok: true, title: 'The art of doing very little', text: 'A book, a blanket, the soft rustle of gum leaves. Somewhere in the house, someone is humming. You let the afternoon be enough.', interest: 'creativity' };
  }
  remember(s, result.title, result.text, id === 'work' ? 'jar' : id === 'garden' ? 'leaf' : 'heart');
  return settle(s, before, result, ({ together: 'chime', garden: 'leaf', explore: 'leaf', work: 'coin', rest: 'soft' } as const)[id]);
}
export function visitTown(s: State, id: DestinationId): Result {
  const place = TOWN_DESTINATIONS.find(p => p.id === id);
  if (!place) return {ok:false,title:'Unknown destination',text:'Choose somewhere on the town map.'};
  if (!s.started || s.year >= MAX_YEARS) return {ok:false,title:'Not this chapter',text:'Begin a story before visiting town.'};
  if (s.actionsLeft < 1 || s.performed.includes('explore')) return {ok:false,title:'An outing already enjoyed',text:'Visit again next season.'};
  if (s.energy < place.energy) return {ok:false,title:'A little rest first',text:'You need '+place.energy+' energy for this outing.'};
  if (s.money < place.cost) return {ok:false,title:'A little saving first',text:'Choose a free outing or save $'+place.cost+'.'};
  const child=s.children[(s.year+s.season)%s.children.length];
  const before=snapshot(s);
  s.actionsLeft--;s.performed.push('explore');s.energy=clamp(s.energy-place.energy);s.money-=place.cost;
  s.love=clamp(s.love+(id==='market'?7:5));
  const tales:Record<DestinationId,string[]> = {
    creek:['A blue wren darts under the footbridge. '+child.name+' follows its song.', 'You splash in the shallows and turn over stones to find tiny yabbies.', 'Gum leaves drift past the footbridge; you collect the prettiest ones.', 'After the rain, the creek is full and loud. You watch it from the bridge.'],
    library:['You choose a stack of books about Australian birds.', 'The library is cool on a hot day. '+child.name+' finds a favourite story.', 'You browse old local photographs and wonder who lived there before you.', 'Rain streaks the windows. Everyone finds a book to take home.'],
    market:['The grocer sets aside strawberries and a paper bag of warm scones.', 'You bring home peaches, icy drinks and something sweet to share.', 'The shelves are full of apples and jars of local honey.', 'You choose bread and soup ingredients for a cosy dinner together.'],
    lookout:['Golden wattle lights up the path to the ridge.', 'You find a shady seat and watch the distant hills shimmer.', 'The sky turns apricot as you sketch the shape of the gums.', 'Low clouds settle over the valley; you listen to the wind in the trees.']
  };
  for (const c of s.children) {
    c.bond=clamp(c.bond+(id==='market'?5:4));
    c.interests[place.interest]=clamp(c.interests[place.interest]+7);
    if(id==='library'||id==='lookout') c.interests[id==='library'?'creativity':'courage']=clamp(c.interests[id==='library'?'creativity':'courage']+3);
  }
  const title='An afternoon at '+(id==='creek'?'the creek':id==='library'?'the library':id==='market'?'the general store':'the lookout');
  const text=tales[id][s.season];
  remember(s,title,text,id==='library'?'book':id==='creek'||id==='lookout'?'leaf':'heart');
  return settle(s,before,{ok:true,title,text,interest:place.interest},({creek:'water',library:'page',market:'coin',lookout:'leaf'} as const)[id]);
}
export function moment(s: State): Moment | null {
  if (!s.started || s.year >= MAX_YEARS) return null;
  const id = `${s.year}:${s.season}`;
  if (s.resolved.includes(id)) return null;
  const c = s.children.find(child => child.age < 19) || s.children[0];
  if (!c) return null;
  const age = c.age;
  let title: string, text: string, choices: Choice[];
  if (s.season === 0 && [5, 12, 18, 25, 30, 35].includes(age)) {
    const t: Record<number, [string, string]> = {
      5: ['The first school morning', `${c.name} stands by the front gate, bag almost bigger than they are. A small hand reaches for yours.`],
      12: ['A bigger world', `${c.name} is starting high school. They have a hundred questions, though they only ask one: “Will I find my people?”`],
      18: ['A road of their own', `${c.name} has finished school. The future is wide open. They ask what you think they should do next.`],
      25: ['Coming home different', `${c.name} comes back for Sunday lunch, full of plans and stories from a life that is now their own.`],
      30: ['The next chapter', `${c.name} talks about the kind of home they want to build. You recognise something familiar in their hopes.`],
      35: ['The little things come back', `${c.name} brings scones to share. “I learned from you,” they say. You both remember the flour on the bench.`]
    };
    [title, text] = t[age];
    choices = [
      { label: '“You can always come to us.”', hint: 'Kindness · a secure place to return', interest: 'kindness', text: `${c.name} knows there will always be a light on here. Some kinds of confidence begin with belonging.` },
      { label: '“Go see what you can discover.”', hint: 'Courage · room to find their own way', interest: 'courage', text: `You give ${c.name} room to choose. They look nervous, and excited. Both things can be true.` }
    ];
  } else {
    const stories = [
      { title: age < 6 ? 'A very important discovery' : 'A spark of an idea', text: `${c.name} ${age < 6 ? 'has found a tiny beetle and built it a home from leaves.' : 'has filled the kitchen table with a project, a hundred questions, and no room for dinner.'}`, choices: [
        { label: 'Get curious together', hint: 'Curiosity · follow the questions', interest: 'curiosity' as Interest, text: `One question becomes ten. You don't have all the answers, so you and ${c.name} find them together.` },
        { label: 'Make something from the idea', hint: 'Creativity · let the imagination lead', interest: 'creativity' as Interest, text: `${c.name} makes something wonderfully imperfect. You find a place for it where everyone can see.` }
      ] },
      { title: age < 10 ? 'A small brave thing' : 'A chance to try', text: `${c.name} wants to ${age < 10 ? 'join the other kids down by the creek, but hangs back by the gate.' : 'try something new at the town festival. “What if I’m terrible?” they ask.'}`, choices: [
        { label: 'Offer to try it together', hint: 'Courage · a hand for the first step', interest: 'courage' as Interest, text: `You take the first step together. ${c.name} takes the next one alone. You make sure they see you cheering.` },
        { label: 'Listen, and let them decide', hint: 'Kindness · trust their own pace', interest: 'kindness' as Interest, text: `You sit with ${c.name} for a while. Being listened to helps more than another pep talk.` }
      ] },
      { title: 'The empty place next door', text: `Your neighbour has been unwell. ${c.name} notices their garden has gone quiet and asks if you should do something.`, choices: [
        { label: 'Take over a home-cooked meal', hint: 'Kindness · show up for someone', interest: 'kindness' as Interest, text: `You leave a meal on the verandah and stay for a chat. ${c.name} sees that caring can be a very ordinary thing.` },
        { label: 'Make them a little surprise', hint: 'Creativity · a gift made with care', interest: 'creativity' as Interest, text: `${c.name} makes a little gift. Your neighbour keeps it by the window for years.` }
      ] },
      { title: 'A rainy-day question', text: `Rain taps on the roof. ${c.name} asks ${age < 12 ? 'why the creek gets so muddy, and where all that water goes.' : 'how you knew what you wanted to do with your life.'}`, choices: [
        { label: age < 12 ? 'Look it up together' : 'Share what you learned along the way', hint: 'Curiosity · keep asking questions', interest: 'curiosity' as Interest, text: `The conversation wanders. ${c.name} asks a question you have never considered. You learn something too.` },
        { label: age < 12 ? 'Make up a story about the creek' : 'Tell them it is okay to try different paths', hint: 'Creativity · imagine other possibilities', interest: 'creativity' as Interest, text: `By the time the rain stops, you have imagined a dozen possible worlds. ${c.name} likes that none of them has to be the final answer.` }
      ] }
    ];
    const story = stories[s.season]; ({ title, text, choices } = story);
  }
  return { id, eyebrow: `A moment with ${c.name}`, title, text, choices };
}
export function choose(s: State, index: number): Result {
  const m = moment(s); const choice = m?.choices[index];
  if (!m || !choice) return { ok: false, title: 'A moment already kept', text: 'There will be more moments next season.' };
  const c = s.children.find(child => child.age < 19) || s.children[0];
  const before = snapshot(s);
  if (c) { c.interests[choice.interest] = clamp(c.interests[choice.interest] + 9); c.bond = clamp(c.bond + 4); }
  s.love = clamp(s.love + 3); s.resolved.push(m.id);
  remember(s, m.title, choice.text, 'star');
  return settle(s, before, { ok: true, title: m.title, text: choice.text, interest: choice.interest }, 'chime');
}
export function nextSeason(s: State): Result {
  if (!s.started || s.year >= MAX_YEARS) return { ok: false, title: 'Our story', text: 'A lifetime of little things, kept close.' };
  if (moment(s)) return { ok: false, title: 'Someone has something to share', text: 'Open this season’s family moment before turning the season.' };
  if (s.actionsLeft === 3) return { ok: false, title: 'There is still time for something', text: 'Choose at least one activity before turning the season.' };
  s.season++;
  if (s.season === 4) {
    s.season = 0; s.year++;
    s.children.forEach(c => {
      c.age++;
      if ([5, 12, 18, 21, 30].includes(c.age)) remember(s, `${c.name} turns ${c.age}`, `Another candle. Another year of watching ${c.name} become themselves.`, 'cake');
    });
    if ([5, 10, 20, 30].includes(s.year)) remember(s, `${s.year} years, still us`, `${s.year} years since you and ${s.names.partner} unpacked those boxes. There is more of your life in this house than you could ever pack away.`, 'heart');
  }
  s.money += 40; s.energy = clamp(s.energy + 24); s.love = clamp(s.love - 2); s.garden = clamp(s.garden - 3);
  s.actionsLeft = 3; s.performed = []; s.resolved = s.resolved.filter(x => !x.startsWith(TOUCH_PREFIX));
  if (s.year >= MAX_YEARS) { remember(s, 'A home full of a lifetime', 'Thirty-five years. The house holds every version of your family. The life you made is in the little things.', 'home'); return { ok: true, title: 'Look at the life we made', text: 'Thirty-five years of ordinary, extraordinary moments. Open your memory book to look back.' }; }
  return { ok: true, title: `${SEASONS[s.season]} comes to ${s.names.town}`, text: `A new season, a little more life. Your regular household budget adds $40 to savings after living costs.` };
}
export function growFamily(s: State, name: string): Result {
  if (!s.started || s.year >= 20 || s.children.length >= 3) return { ok: false, title: 'Our family', text: s.year >= 20 ? 'This chapter is about watching your family grow into their own lives.' : 'Our little house is full for now.' };
  const c = makeChild(name, 0, `child-${s.children.length + 1}`); s.children.push(c); s.love = clamp(s.love + 7);
  remember(s, `Welcome home, ${c.name}`, `A new little person joins the ${s.names.surname} family. Somehow the house feels bigger, and smaller, all at once.`, 'heart');
  return { ok: true, title: `Welcome home, ${c.name}`, text: 'A birth or an adoption: every family has its own beginning. Your newest family member will grow with each passing year.' };
}
export function improveHome(s: State): Result {
  const cost = [350, 500, 700][s.improvements];
  if (s.improvements >= 3) return { ok: false, title: 'Home, made ours', text: 'The verandah, veggie beds, and fairy lights are all here.' };
  if (!s.started || s.year >= MAX_YEARS) return { ok: false, title: 'A home for your story', text: 'Begin a new story to make this place your own.' };
  if (s.money < cost) return { ok: false, title: 'A dream for the rainy-day jar', text: `Save $${cost} to make this little home improvement.` };
  const before = snapshot(s);
  s.money -= cost; s.improvements++; s.love = clamp(s.love + 5);
  const titles = ['A place to sit together', 'Room for things to grow', 'A little light at the end of the day'];
  const lines = ['You put a picnic table in the garden. It will see homework, birthday cakes, and long, unhurried lunches.', 'New raised beds fill the garden. A small patch of the world, cared for by all of you.', 'Fairy lights stretch along the verandah. You sit outside after dark, and nobody wants to go in.'];
  remember(s, titles[s.improvements - 1], lines[s.improvements - 1], 'home');
  return settle(s, before, { ok: true, title: titles[s.improvements - 1], text: lines[s.improvements - 1] }, 'chime');
}
export function personality(c: Child): string {
  const strongest = (Object.entries(c.interests) as [Interest, number][]).sort((a,b)=>b[1]-a[1])[0];
  if (strongest[1] <= 12) return 'A world of possibility';
  return { creativity: 'A bright imagination', curiosity: 'A wonderfully curious mind', kindness: 'A heart for other people', courage: 'An adventurous spirit' }[strongest[0]];
}
export function lifePath(c: Child): string {
  const strongest = (Object.entries(c.interests) as [Interest, number][]).sort((a,b)=>b[1]-a[1])[0][0];
  if(c.age < 18) return c.age < 5 ? 'Little explorer' : c.age < 12 ? 'Finding their feet' : 'Finding their own voice';
  return { creativity: 'Making a life in the arts', curiosity: 'Following a life of discovery', kindness: 'Building a life around caring', courage: 'Exploring a world of possibilities' }[strongest];
}
const SAVE_KEY = 'gums-family-v1';
export function save(s: State): boolean { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch { return false; } }
export function validState(v: unknown): v is State {
  if (!v || typeof v !== 'object') return false;
  const s = v as State;
  return s.version === 1 && typeof s.started === 'boolean' && Number.isInteger(s.year) && s.year >= 0 && s.year <= MAX_YEARS
    && (s.discoveries === undefined || (Array.isArray(s.discoveries) && s.discoveries.every(id => typeof id === "string")))
    && Number.isInteger(s.season) && s.season >= 0 && s.season < 4 && Number.isInteger(s.actionsLeft) && s.actionsLeft >= 0 && s.actionsLeft <= 3
    && [s.money, s.love, s.energy, s.garden, s.improvements].every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0)
    && !!s.names && Object.values(s.names).every(n => typeof n === 'string' && n.length <= 24) && ['you','partner','surname','town'].every(k => typeof s.names[k as keyof State['names']] === 'string')
    && Array.isArray(s.children) && s.children.length >= 1 && s.children.length <= 3 && s.children.every(c => typeof c.id === 'string' && typeof c.name === 'string' && c.name.length <= 24 && (c.gender === undefined || ['girl', 'boy', 'nonbinary'].includes(c.gender)) && Number.isInteger(c.age) && c.age >= 0 && c.age < 100 && typeof c.bond === 'number' && !!c.interests && ['creativity','curiosity','kindness','courage'].every(k => Number.isFinite(c.interests[k as Interest])))
    && Array.isArray(s.memories) && s.memories.every(m => typeof m.title === 'string' && typeof m.text === 'string' && Number.isInteger(m.year) && Number.isInteger(m.season))
    && Array.isArray(s.performed) && s.performed.every(a => ['together','garden','explore','work','rest'].includes(a)) && Array.isArray(s.resolved) && s.resolved.every(x => typeof x === 'string');
}
export function load(): State { try { const v: unknown = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return validState(v) ? updateFamily(v) : newGame(); } catch { return newGame(); } }
export function rideHorse(s: State): Result {
  if (!s.started || s.year>=MAX_YEARS) return {ok:false,title:'Practice ride',text:'Begin a story to keep a riding memory.'};
  if(s.actionsLeft<1||s.performed.includes('explore')) return {ok:false,title:'Practice ride',text:'You have already enjoyed an outing this season.'};
  if(s.energy<15) return {ok:false,title:'Practice ride',text:'You need 15 family energy to record an outing.'};
  const before=snapshot(s);
  s.actionsLeft--;s.performed.push('explore');s.energy=clamp(s.energy-15);s.love=clamp(s.love+6);
  for(const c of s.children){c.bond=clamp(c.bond+4);c.interests.courage=clamp(c.interests.courage+7);}
  const title='A ride along Gumtree Ridge',text='The sound of hooves on the old trail, gum leaves overhead, and the golden light on the paddocks. A day worth remembering.';
  remember(s,title,text,'leaf');return settle(s,before,{ok:true,title,text,interest:'courage'},'hoof');
}
export function recordRideMemory(s: State, title: string, text: string): Result {
  if (!s.started || s.year >= MAX_YEARS) return { ok: false, title: 'Practice ride', text: 'Begin a story to keep a riding memory.' };
  remember(s, title, text, 'leaf');
  return { ok: true, title, text, interest: 'courage' };
}

// ---------------------------------------------------------------------------
// Landmarks: small, free, once-a-season interactions around the places in the
// 3D world (the well, the market stall, the kitchen bench and the shop
// counter). They never use a season slot and never change the save schema:
// the once-a-season marker lives in `resolved` and is cleared each new season.
// ---------------------------------------------------------------------------
export type LandmarkId = 'well' | 'market_stall' | 'kitchen' | 'shop';
const TOUCH_PREFIX = 'touch:';
export const LANDMARKS = [
  {id:'well', name:'The old well', location:'home', verb:'Draw water', description:'Carry a bucket to the veggie patch.', effect:'+ garden · − a little energy', energy:3, cue:'water'},
  {id:'market_stall', name:'Market stall', location:'market', verb:'Chat at the stall', description:'Hear what is fresh this season.', effect:'+ closeness', energy:0, cue:'coin'},
  {id:'kitchen', name:'Kitchen bench', location:'kitchen', verb:'Make sandwiches', description:'Build a stack of sandwiches for later.', effect:'+ energy · + bond', energy:0, cue:'pan'},
  {id:'shop', name:'Shop counter', location:'market', verb:'Ask at the counter', description:'Check prices for the next home project.', effect:'A plan for your savings', energy:0, cue:'chime'}
] as const;
const touchKey = (s: State, id: LandmarkId) => `${TOUCH_PREFIX}${id}:${s.year}:${s.season}`;
export function landmarkTouched(s: State, id: LandmarkId): boolean { return s.resolved.includes(touchKey(s, id)); }
export function nextImprovementCost(s: State): number | null { return s.improvements >= 3 ? null : [350, 500, 700][s.improvements]; }
export function touchLandmark(s: State, id: LandmarkId): Result {
  const spot = LANDMARKS.find(l => l.id === id);
  if (!spot) return { ok: false, title: 'Nothing here', text: 'Choose a landmark on the map.' };
  if (!s.started || s.year >= MAX_YEARS) return { ok: false, title: spot.name, text: 'Begin a story to visit the landmarks.' };
  if (landmarkTouched(s, id)) return { ok: false, title: spot.name, text: 'You have already been here this season. Come back next season.' };
  if (s.energy < spot.energy) return { ok: false, title: spot.name, text: `You need ${spot.energy} energy. A quiet afternoon will help.` };
  const before = snapshot(s);
  const child = s.children[(s.year + s.season) % s.children.length];
  const firstTime = !s.memories.some(m => m.title === FIRST_VISIT[id][0]);
  let title: string, text: string;
  if (id === 'well') {
    const dry = s.season === 1; const wasReady = s.garden >= 50;
    s.garden = clamp(s.garden + (dry ? 8 : 5)); s.energy = clamp(s.energy - spot.energy);
    title = dry ? 'Water for a thirsty garden' : 'A bucket from the well';
    const toHarvest = 50 - s.garden;
    text = `${child.name} helps you wind the handle and carry the bucket to the veggie patch. ` +
      (s.garden >= 50 ? (wasReady ? 'The beds are full and green.' : 'The patch is ready. Tend the garden this season to bring in a harvest.') : `${toHarvest} more garden care until the first harvest.`);
  } else if (id === 'market_stall') {
    s.love = clamp(s.love + 2);
    const produce = ['strawberries and new peas', 'peaches and sweet corn', 'apples and pumpkins', 'oranges and leeks'][s.season];
    const place = TOWN_DESTINATIONS.find(p => p.id === 'market')!;
    title = 'News from the stall';
    text = `The stallholder has ${produce} today and asks after ${child.name}. ` +
      (s.money >= place.cost ? `A general store outing costs $${place.cost}. You can afford it.` : `Save $${place.cost - s.money} more for a general store outing.`);
  } else if (id === 'kitchen') {
    s.energy = clamp(s.energy + 6); child.bond = clamp(child.bond + 2);
    title = 'Sandwiches on the bench';
    text = `Bread, butter and whatever is in the fridge. ${child.name} insists on cutting them into triangles. Lunch is sorted for later.`;
  } else {
    const cost = nextImprovementCost(s);
    s.love = clamp(s.love + 1);
    const names = ['the garden table', 'bigger veggie beds', 'verandah fairy lights'];
    title = 'Asking at the counter';
    text = cost === null ? 'The shopkeeper laughs. “Your place has everything already.” You buy a packet of seeds anyway.'
      : s.money >= cost ? `Supplies for ${names[s.improvements]} cost $${cost}. You have enough. Open Make it ours to build it.`
      : `Supplies for ${names[s.improvements]} cost $${cost}. You need $${cost - s.money} more.`;
  }
  s.resolved.push(touchKey(s, id));
  if (firstTime) remember(s, FIRST_VISIT[id][0], FIRST_VISIT[id][1], id === 'well' ? 'leaf' : id === 'kitchen' ? 'heart' : 'jar');
  return settle(s, before, { ok: true, title, text, landmark: id }, spot.cue);
}
const FIRST_VISIT: Record<LandmarkId, [string, string]> = {
  well: ['The old well still works', 'The handle squeaks and the rope is new, but the water is cold and clear. The garden will be glad of it.'],
  market_stall: ['A friendly face at the stall', 'The stallholder remembers everyone’s name by the second visit. It already feels like your town.'],
  kitchen: ['Our first kitchen sandwiches', 'Crumbs everywhere and nobody minds. The kitchen starts to feel like the heart of the house.'],
  shop: ['A tab at the general store', 'The shopkeeper writes your surname in the ledger. Now you are locals.']
};

// ---------------------------------------------------------------------------
// Objective cues: one clear next step for the HUD, the 2D panel and the 3D
// world. `location` matches the 3D location ids in world3d.js.
// ---------------------------------------------------------------------------
export type Objective = {
  kind: 'begin' | 'activity' | 'visit' | 'landmark' | 'moment' | 'home' | 'season' | 'complete';
  title: string; text: string; activity?: ActionId; destination?: DestinationId; landmark?: LandmarkId; location?: string;
};
export function objective(s: State): Objective {
  if (!s.started) return { kind: 'begin', title: 'Begin your story', text: 'Open the door to the cottage and start your first season.' };
  if (s.year >= MAX_YEARS) return { kind: 'complete', title: 'Look back together', text: 'Open the memory book to see the life you made.' };
  const m = moment(s); const name = (s.children.find(c => c.age < 19) || s.children[0]).name;
  const can = (id: ActionId) => !s.performed.includes(id) && (id === 'rest' || s.energy >= 12);
  if (s.actionsLeft === 3) {
    if (s.energy < 24) return { kind: 'activity', activity: 'rest', location: 'lounge', title: 'Put your feet up', text: `Energy is ${s.energy}%. A quiet afternoon restores 28.` };
    if (s.garden < 50 && s.garden >= 37 && !landmarkTouched(s, 'well')) return { kind: 'landmark', landmark: 'well', location: 'home', title: 'Draw water at the well', text: `The garden is ${s.garden}% grown. Water from the well brings the first harvest closer, and it is free.` };
    if (s.garden >= 50 && can('garden')) return { kind: 'activity', activity: 'garden', location: 'home', title: 'Bring in the harvest', text: 'The veggie patch is ready. Tending it this season saves $65.' };
    if (s.love < 55) return { kind: 'activity', activity: 'together', location: 'kitchen', title: 'Cook together', text: `Closeness is ${s.love}%. Time together in the kitchen adds 8.` };
    const cost = nextImprovementCost(s);
    if (cost !== null && s.money >= cost) return { kind: 'home', location: 'market', title: 'Make the cottage yours', text: `You have saved the $${cost} for the next home improvement.` };
    if (s.money >= 35 && s.energy >= 8) return { kind: 'visit', destination: 'market', location: 'market', title: 'Visit the general store', text: `Share a treat with ${name}. Costs $35 and adds closeness and kindness.` };
    return { kind: 'activity', activity: 'garden', location: 'home', title: 'Start in the garden', text: 'Grow something side by side. It builds curiosity and, later, a harvest.' };
  }
  if (m) return { kind: 'moment', title: m.eyebrow, text: `${name} has something to share before the season turns.` };
  if (s.actionsLeft === 0) return { kind: 'season', title: SEASONS[s.season] === 'Winter' ? 'Welcome a new year' : `On to ${SEASONS[(s.season + 1) % 4]}`, text: 'Every moment this season is spent. Turn the season.' };
  return { kind: 'season', title: 'Turn the season, or stay a while', text: `${s.actionsLeft} ${s.actionsLeft === 1 ? 'moment' : 'moments'} left. You can turn the season whenever you are ready.` };
}
