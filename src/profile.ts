// ---------------------------------------------------------------------------
// Behavioural profile: a quiet telemetry engine that reads how the player
// rides, wanders and spends time, and turns it into four slow-moving axes.
// Residents of the town remember what they see; the Arabian and the world's
// atmosphere lean gently towards the player's temperament.
//
// Pure logic only (no DOM). Persistence goes through a Storage-like object so
// the tests can run in Node. Everything stays on this device.
//
// NOTE for the standalone build: modules are concatenated into one script, so
// every top-level name here is unique (helpers carry a `pf` prefix).
// ---------------------------------------------------------------------------

export type Axis = 'thrill' | 'curiosity' | 'nurture' | 'solitude';
export const AXES: readonly Axis[] = ['thrill', 'curiosity', 'nurture', 'solitude'];
/** Positive pole first, negative pole second. */
export const AXIS_POLES: Record<Axis, [string, string]> = {
  thrill: ['Thrill', 'Serenity'], curiosity: ['Curiosity', 'Routine'], nurture: ['Nurture', 'Pragmatism'], solitude: ['Solitude', 'Hearth']
};
export type Phase = 'dawn' | 'day' | 'golden' | 'dusk' | 'night';
export type RideSample = { speed: number; gait: number; stamina: number; turnRate: number; slope: number; onTrail: boolean; mounted: boolean; x?: number; z?: number };
export type RideEvent = 'jump' | 'land' | 'pat' | 'feed' | 'stamina-empty';
export type Resident = {
  id: string; name: string; role: string; hubs: string[]; likes: Partial<Record<Axis, number>>;
  /** Where the 3D world stands them: location 'world' (open-world x/z) or a room id (room x/z), plus clothes. */
  spot: { location: string; x: number; z: number; shirt: number; hair: number };
  greet: [string, string, string, string]; // wary, polite, warm, devoted
  notices: Partial<Record<string, string>>; // pole id -> line, e.g. 'thrill+' or 'curiosity-'
  favours: { at: number; id: string; title: string; text: string }[];
};
export type ResidentState = { affinity: number; meetings: number; lastMet: number; lastPhase: string; memories: string[]; favours: string[]; lastLine: string };
export type Notable = { kind: string; text: string; at: number; zone: string; phase: Phase };
export type Profile = {
  version: 1; paused: boolean; created: number; updated: number; playSeconds: number;
  ev: Record<Axis, [number, number]>; // evidence for the positive and negative pole
  zone: string; outer: boolean; room: string | null; phase: Phase;
  zonesSeen: string[]; landmarksSeen: string[]; cells: string[]; visits: Record<string, number>;
  stats: { rideSeconds: number; gallopSeconds: number; walkSeconds: number; jumps: number; pats: number; empties: number; nightSeconds: number; offTrailSeconds: number; outerSeconds: number; hubSeconds: number; pauses: number };
  horse: { bond: number; lastSprint: number };
  residents: Record<string, ResidentState>;
  notables: Notable[];
  // Transient trackers (persisted so a reload mid-ride does not double count).
  still: number; soloRun: number; lastGallop: number;
};
export type Tuning = {
  horse: { accel: number; jump: number; smooth: number; earAttention: number; trailAssist: number };
  atmosphere: { warmth: number; mist: number; lanternGlow: number; ambience: { birds: number; wind: number; hearth: number } };
};
type StoreLike = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };

export const PROFILE_KEY = 'gums-profile-v1';
/** Evidence fades with a half-life of about 45 minutes of play, so the profile can change with the player. */
const PF_HALF_LIFE = 45 * 60;
/** Smoothing: the evidence needed before an axis leans far from neutral. */
const PF_PRIOR = 24;
const PF_OUTER_ZONES = ['highlands', 'outpost', 'ridge', 'river', 'wild'];
/** Social hubs: room_living (lounge), room_shop (market) and the Vintage Outpost café. */
const PF_HUB_ROOMS = ['living', 'lounge', 'shop', 'market', 'cafeteria', 'cafe'];
const pfClamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const pfNum = (n: unknown, d = 0) => typeof n === 'number' && Number.isFinite(n) ? n : d;

// ---------------------------------------------------------------- residents
export const RESIDENTS: Resident[] = [
  { id: 'maggie', name: 'Maggie Doyle', role: 'Shopkeeper, general store', hubs: ['shop', 'market', 'room_shop'], likes: { curiosity: -0.8, nurture: -0.3 },
    spot: { location: 'market', x: 3.4, z: 1.7, shirt: 0x6f8fa8, hair: 0x9a9a9a },
    greet: ['“Mm. Need something?”', '“Morning. Usual spot for the flour.”', '“There you are, right on time. I set a loaf aside.”', '“My most reliable customer. Kettle’s on out the back.”'],
    notices: { 'curiosity-': 'You come in same time each week. I like that in a person.', 'curiosity+': 'Heard you were out past the ridge again. Bring your own tea next time, I can’t restock that fast.', 'nurture-': 'Straight to the point, you are. Saves us both time.', 'thrill+': 'Saw dust on the road this morning. Was that you at full tilt?' },
    favours: [{ at: 25, id: 'maggie-loaf', title: 'A loaf set aside', text: 'Maggie keeps the last loaf under the counter for you.' }, { at: 55, id: 'maggie-tab', title: 'A tab at the counter', text: 'Maggie lets you settle up next season. “You always do.”' }, { at: 80, id: 'maggie-story', title: 'The store in the ’74 flood', text: 'She tells you how the whole town slept on these shelves when the creek broke its banks.' }] },
  { id: 'ivo', name: 'Ivo Hartley', role: 'Librarian and herbalist', hubs: ['library', 'room_library', 'library-mirror'], likes: { curiosity: 0.9, solitude: 0.5 },
    spot: { location: 'library', x: 2.6, z: 1.8, shirt: 0x5c6b4e, hair: 0x3a2e26 },
    greet: ['He nods without looking up.', '“Ah. Returning something?”', '“Come, I’ve pressed a new specimen. You’ll want to see the veins.”', '“My fellow wanderer. Sit. Tell me what you found out there.”'],
    notices: { 'curiosity+': 'Most folk keep to the road. You don’t. The hills reward that.', 'solitude+': 'You ride alone a great deal. So did the botanist who mapped this valley.', 'curiosity-': 'Same shelf again? There are three thousand others.', 'thrill+': 'Slow down out there. You can’t press a flower at a gallop.' },
    favours: [{ at: 25, id: 'ivo-map', title: 'A hand-drawn map', text: 'Ivo sketches the old drovers’ track past the cairns.' }, { at: 55, id: 'ivo-herbs', title: 'A sachet for the horse', text: 'Dried lemon myrtle. “Calms a nervous Arabian. Or a nervous rider.”' }, { at: 80, id: 'ivo-journal', title: 'The botanist’s journal', text: 'He lends you the 1890s field journal no one else may borrow.' }] },
  { id: 'june', name: 'June Okafor', role: 'Stablehand', hubs: ['stable', 'ride', 'paddock'], likes: { nurture: 0.9, thrill: 0.2 },
    spot: { location: 'world', x: -6.2, z: 11.6, shirt: 0xa0784e, hair: 0x1f1a17 },
    greet: ['“Your horse came back lathered.” She doesn’t smile.', '“G’day. How’s the Arabian going?”', '“She was looking for you this morning. Ears right up.”', '“That horse would follow you anywhere. You’ve earned it.”'],
    notices: { 'nurture+': 'You always give her a rub after a hard run. She remembers.', 'nurture-': 'You rode her flat to empty again. Horses keep score, you know.', 'thrill+': 'Bold rider. She likes a bit of dash, just bring her home cool.', 'thrill-': 'Easy hands, easy horse. Nice to see.' },
    favours: [{ at: 25, id: 'june-brush', title: 'A soft body brush', text: 'June gives you her favourite brush. Grooming builds a little more trust.' }, { at: 55, id: 'june-trail', title: 'Trail manners', text: 'June schools the Arabian to hold the track on her own when your hands go soft.' }, { at: 80, id: 'june-jump', title: 'Jumping lessons', text: 'An evening in the round yard. Your Arabian takes off more boldly.' }] },
  { id: 'tom', name: 'Tom Baxter', role: 'Market stallholder', hubs: ['market_stall'], likes: { solitude: -0.8, curiosity: -0.3 },
    spot: { location: 'world', x: 13.4, z: 5.4, shirt: 0xb4563f, hair: 0x6b4a2e },
    greet: ['“Stall’s open, if you’re buying.”', '“Peaches are good this week.”', '“Oi! Saved you the ripe ones. How’s the family?”', '“Here’s my favourite neighbour! Pull up a crate and stay a while.”'],
    notices: { 'solitude-': 'Always about town, you. Half the gossip starts with your name, the nice half.', 'solitude+': 'Don’t see you much. Out in the hills again?', 'curiosity-': 'Like clockwork, you are. Stall, cottage, kitchen, stall.', 'nurture+': 'Saw you helping with the veggie beds. Good soil, good people.' },
    favours: [{ at: 25, id: 'tom-ripe', title: 'The ripe ones', text: 'Tom keeps the best fruit aside for you.' }, { at: 55, id: 'tom-gossip', title: 'First with the news', text: 'Tom tells you the town gossip before anyone else hears it.' }, { at: 80, id: 'tom-crate', title: 'A crate with your name', text: 'There is a crate by the stall with your name painted on it.' }] },
  { id: 'rosa', name: 'Rosa Marchetti', role: 'Café owner, Vintage Outpost', hubs: ['cafe', 'cafeteria', 'outpost', 'stage__cafeteria__vintage_80'], likes: { solitude: -0.6, thrill: 0.5 },
    spot: { location: 'cafe', x: 2.6, z: 4.4, shirt: 0xd16b8a, hair: 0x2a1c1a },
    greet: ['“Table for one?”', '“Ciao. Coffee, or something cold?”', '“Sit, sit! Tell me everything, the dramatic version.”', '“My best storyteller! Your milkshake’s already on the bench.”'],
    notices: { 'thrill+': 'They say you jumped the creek at full gallop. Is it true? Don’t tell me, I prefer the legend.', 'thrill-': 'You have the calmest face in the valley. What’s your secret?', 'solitude-': 'You’re always here when the jukebox is good. A woman notices.', 'solitude+': 'You vanish for days. The outpost misses your stories.' },
    favours: [{ at: 25, id: 'rosa-shake', title: 'The usual', text: 'Rosa starts your order when she sees you at the door.' }, { at: 55, id: 'rosa-lights', title: 'Lights on for you', text: 'Rosa leaves the outpost’s neon on a little later when you ride out.' }, { at: 80, id: 'rosa-wall', title: 'On the wall', text: 'Your photo goes up beside the jukebox, with your horse.' }] },
  { id: 'bev', name: 'Aunty Bev Nguyen', role: 'Neighbour, always in the kitchen', hubs: ['kitchen', 'room_kitchen', 'raised_bed'], likes: { nurture: 0.7, solitude: -0.5 },
    spot: { location: 'kitchen', x: -2.4, z: 1.8, shirt: 0x8a6fa0, hair: 0xb8b0a6 },
    greet: ['“Oh. Didn’t hear you come in.”', '“Kettle’s just boiled, love.”', '“Sit down, I’ve made too many scones again. On purpose.”', '“There’s my favourite. Come here, let me look at you.”'],
    notices: { 'nurture+': 'Your tomatoes are coming along beautifully. Patience shows.', 'nurture-': 'You’re always rushing. Sit. Eat something.', 'solitude-': 'This kitchen’s never empty with you around. I love it.', 'solitude+': 'You’ve been away a lot. The kettle missed you.' },
    favours: [{ at: 25, id: 'bev-scones', title: 'A tin of scones', text: 'Bev leaves a tin on the bench whenever she bakes.' }, { at: 55, id: 'bev-seeds', title: 'Heirloom seeds', text: 'Her mother’s tomato seeds, wrapped in newspaper.' }, { at: 80, id: 'bev-recipe', title: 'The recipe', text: 'Bev finally writes down the scone recipe. Only for you.' }] }
];
export const residentById = (id: string) => RESIDENTS.find(r => r.id === id);
/** Which resident (if any) belongs to a landmark, room or location id. */
export function residentFor(place: string): Resident | undefined {
  const p = place.replace(/^resident:/, '');
  return residentById(p) || RESIDENTS.find(r => r.hubs.includes(p));
}

// ---------------------------------------------------------------- state
function pfBlankResident(): ResidentState { return { affinity: 0, meetings: 0, lastMet: -1e9, lastPhase: '', memories: [], favours: [], lastLine: '' }; }
export function newProfile(now = 0): Profile {
  const ev = {} as Record<Axis, [number, number]>; for (const a of AXES) ev[a] = [0, 0];
  const residents: Record<string, ResidentState> = {}; for (const r of RESIDENTS) residents[r.id] = pfBlankResident();
  return { version: 1, paused: false, created: now, updated: now, playSeconds: 0, ev, zone: 'village', outer: false, room: null, phase: 'day',
    zonesSeen: [], landmarksSeen: [], cells: [], visits: {},
    stats: { rideSeconds: 0, gallopSeconds: 0, walkSeconds: 0, jumps: 0, pats: 0, empties: 0, nightSeconds: 0, offTrailSeconds: 0, outerSeconds: 0, hubSeconds: 0, pauses: 0 },
    horse: { bond: 35, lastSprint: -1e9 }, residents, notables: [], still: 0, soloRun: 0, lastGallop: -1e9 };
}
/** Axis value in -1..1 from the evidence for each pole. */
export function axisValue(p: Profile, a: Axis): number { const [pos, neg] = p.ev[a]; return pfClamp((pos - neg) / (pos + neg + PF_PRIOR), -1, 1); }
export function axes(p: Profile): Record<Axis, number> { const o = {} as Record<Axis, number>; for (const a of AXES) o[a] = axisValue(p, a); return o; }
/** Add evidence: amount > 0 feeds the positive pole, < 0 the negative pole. */
export function nudge(p: Profile, a: Axis, amount: number) { if (p.paused || !Number.isFinite(amount) || !amount) return; p.ev[a][amount > 0 ? 0 : 1] += Math.abs(amount); }
function pfDecay(p: Profile, dt: number) { const k = Math.pow(0.5, dt / PF_HALF_LIFE); for (const a of AXES) { p.ev[a][0] *= k; p.ev[a][1] *= k; } }
function pfNote(p: Profile, kind: string, text: string) {
  const last = p.notables[p.notables.length - 1];
  if (last && last.kind === kind && p.playSeconds - last.at < 90) return; // one memory per moment, not per frame
  p.notables.push({ kind, text, at: p.playSeconds, zone: p.zone, phase: p.phase }); if (p.notables.length > 16) p.notables.shift();
}
const PF_ZONE_NAMES: Record<string, string> = { village: 'the village', river: 'the river crossing', highlands: 'the Pine Highlands', outpost: 'the Vintage Outpost', ridge: 'Gumtree Ridge' };
const pfWhere = (p: Profile) => PF_ZONE_NAMES[p.zone] || p.zone;

// ---------------------------------------------------------------- observers
/** Advance the clock while the player is in the world (any screen). Applies decay and place-based evidence. */
export function tick(p: Profile, dt: number) {
  dt = pfClamp(pfNum(dt), 0, 2); if (!dt || p.paused) return;
  p.playSeconds += dt; p.updated = Date.now?.() ?? 0; pfDecay(p, dt);
  const hub = p.room !== null && PF_HUB_ROOMS.includes(p.room);
  if (hub) { nudge(p, 'solitude', -0.7 * dt); p.stats.hubSeconds += dt; p.soloRun = 0; }
  else if (p.zone === 'village' && !p.outer) nudge(p, 'solitude', -0.15 * dt);
}
/** A ride sample, roughly 4 times a second, from the riding screen or the open world. */
export function observeRide(p: Profile, s: RideSample, dt: number) {
  dt = pfClamp(pfNum(dt), 0, 1); if (!dt || p.paused) return;
  const speed = Math.max(0, pfNum(s.speed)), turn = Math.abs(pfNum(s.turnRate)), slope = pfNum(s.slope), stamina = pfClamp(pfNum(s.stamina, 1), 0, 1);
  const moving = speed > 0.4, gallop = s.mounted && (s.gait >= 3 || speed > 8.1), walk = moving && speed < 2.3;
  if (s.mounted) { p.stats.rideSeconds += dt; p.horse.bond = pfClamp(p.horse.bond + 0.004 * dt, 0, 100); }
  // Thrill <-> Serenity
  if (gallop) { nudge(p, 'thrill', 1 * dt); p.stats.gallopSeconds += dt; p.lastGallop = p.playSeconds; p.horse.lastSprint = p.playSeconds; pfNote(p, 'gallop', `galloping flat out through ${pfWhere(p)}`); }
  if (s.mounted && slope > 0.08 && speed > 3) { nudge(p, 'thrill', 1.2 * dt); pfNote(p, 'climb', `climbing hard in ${pfWhere(p)}`); }
  if (s.mounted && turn * speed > 4.2) nudge(p, 'thrill', 1.5 * dt);
  if (walk) { nudge(p, 'thrill', -0.6 * dt); p.stats.walkSeconds += dt; }
  if (!moving && p.room === null) { p.still += dt; if (p.still > 5) { nudge(p, 'thrill', -0.8 * dt); if (p.still - dt <= 5) { p.stats.pauses++; pfNote(p, 'pause', `stopping to take in the view at ${pfWhere(p)}`); } } }
  else p.still = 0;
  // Curiosity <-> Routine
  if (moving) {
    if (s.onTrail) nudge(p, 'curiosity', -0.35 * dt);
    else { nudge(p, 'curiosity', 0.5 * dt); p.stats.offTrailSeconds += dt; }
    if (p.phase === 'night' || p.phase === 'dusk') { nudge(p, 'curiosity', 0.6 * dt); p.stats.nightSeconds += dt; pfNote(p, 'night', `riding out by lantern light near ${pfWhere(p)}`); }
    if (typeof s.x === 'number' && typeof s.z === 'number' && !s.onTrail) {
      const cell = `${p.zone}:${Math.floor(s.x / 10)}:${Math.floor(s.z / 10)}`;
      if (!p.cells.includes(cell)) { p.cells.push(cell); if (p.cells.length > 400) p.cells.shift(); nudge(p, 'curiosity', 1.5); }
    }
  }
  // Nurture <-> Pragmatism
  if (s.mounted && moving && stamina < 0.5 && speed < 4.9) nudge(p, 'nurture', 0.4 * dt);
  if (gallop && stamina < 0.15) nudge(p, 'nurture', -1 * dt);
  if (s.mounted && s.onTrail && s.gait === 2 && p.still === 0) nudge(p, 'nurture', -0.3 * dt);
  // Solitude <-> Hearth
  if (p.outer) { nudge(p, 'solitude', 0.5 * dt); p.stats.outerSeconds += dt; p.soloRun += dt; if (p.soloRun > 120) nudge(p, 'solitude', 0.3 * dt); if (p.soloRun > 300 && p.soloRun - dt <= 300) pfNote(p, 'solo', `riding alone for a long while out in ${pfWhere(p)}`); }
}
export function observeRideEvent(p: Profile, type: RideEvent) {
  if (p.paused) return;
  if (type === 'jump') { nudge(p, 'thrill', 4); p.stats.jumps++; pfNote(p, 'jump', `jumping your Arabian near ${pfWhere(p)}`); }
  else if (type === 'pat' || type === 'feed') {
    const afterSprint = p.playSeconds - p.horse.lastSprint < 60;
    nudge(p, 'nurture', afterSprint ? 9 : 5); p.stats.pats++; p.horse.bond = pfClamp(p.horse.bond + (afterSprint ? 4 : 2.5), 0, 100);
    pfNote(p, 'pat', afterSprint ? 'cooling your horse down gently after a hard run' : 'brushing and patting your horse');
  } else if (type === 'stamina-empty') { nudge(p, 'nurture', -6); p.stats.empties++; p.horse.bond = pfClamp(p.horse.bond - 3, 0, 100); pfNote(p, 'empty', 'riding your horse to exhaustion'); }
}
export function observeZone(p: Profile, zone: string, outer?: boolean) {
  if (!zone) return;
  const changed = zone !== p.zone; p.zone = zone; p.outer = outer ?? PF_OUTER_ZONES.includes(zone);
  if (!p.outer) p.soloRun = 0;
  if (!p.zonesSeen.includes(zone)) { p.zonesSeen.push(zone); if (p.zonesSeen.length > 1) { nudge(p, 'curiosity', 8); pfNote(p, 'zone', `finding your way to ${pfWhere(p)} for the first time`); } }
  return changed;
}
export function observePhase(p: Profile, phase: string) { if (['dawn', 'day', 'golden', 'dusk', 'night'].includes(phase)) p.phase = phase as Phase; }
export function observeInterior(p: Profile, room: string | null) {
  p.room = room ? room.replace(/^room_/, '').replace('stage__cafeteria__vintage_80', 'cafeteria') : null;
  if (p.room) observeLandmark(p, p.room, 'touch');
}
/** Arriving at or using a landmark. Returns the resident met there, if any. */
export function observeLandmark(p: Profile, id: string, kind: 'near' | 'touch' = 'touch', remote = false): Resident | undefined {
  if (!id || p.paused) return undefined;
  const key = id.replace(/^room_/, '');
  const visits = (p.visits[key] = (p.visits[key] || 0) + 1);
  if (!p.landmarksSeen.includes(key)) {
    p.landmarksSeen.push(key); if (p.landmarksSeen.length > 200) p.landmarksSeen.shift();
    if (p.landmarksSeen.length > 1) nudge(p, 'curiosity', remote ? 10 : 4);
    if (remote) pfNote(p, 'remote', `turning up at ${key.replace(/[-_]/g, ' ')}, out where few people go`);
  } else if (['market_stall', 'cottage', 'kitchen', 'home', 'shop', 'market'].includes(key) && visits > 2) nudge(p, 'curiosity', -2);
  if (key === 'market_stall') nudge(p, 'curiosity', -2);
  if (key === 'raised_bed' && kind === 'touch') { nudge(p, 'nurture', 5); pfNote(p, 'garden', 'tending the raised beds'); }
  if (PF_HUB_ROOMS.includes(key)) nudge(p, 'solitude', -2);
  return residentFor(key);
}
/** Gameplay results from the family simulation (via the result's cue), so the homestead loop counts too. */
export function observeResult(p: Profile, cue: string | undefined, landmark?: string) {
  if (p.paused) return;
  const map: Record<string, Partial<Record<Axis, number>>> = {
    chime: { solitude: -3, nurture: 2 }, coin: { curiosity: -2, nurture: -3 }, leaf: { nurture: 2, curiosity: 1 }, page: { curiosity: 4, solitude: 1 },
    pan: { solitude: -2, nurture: 2 }, water: { nurture: 3 }, soft: { thrill: -3 }, hoof: { thrill: 2 }
  };
  for (const [a, v] of Object.entries(map[cue || ''] || {})) nudge(p, a as Axis, v as number);
  if (landmark) observeLandmark(p, landmark, 'touch');
}

// ---------------------------------------------------------------- residents
export function taste(r: Resident, ax: Record<Axis, number>): number {
  let sum = 0, weight = 0; for (const a of AXES) { const w = r.likes[a] || 0; sum += w * ax[a]; weight += Math.abs(w); }
  return weight ? pfClamp(sum / weight, -1, 1) : 0;
}
export function tier(affinity: number): 0 | 1 | 2 | 3 { return affinity < -15 ? 0 : affinity < 25 ? 1 : affinity < 60 ? 2 : 3; }
export const TIER_NAMES = ['Wary', 'Polite', 'Warm', 'Devoted'];
/** The pole the player shows most clearly, as 'axis+' or 'axis-'. */
export function dominantPoles(p: Profile, n = 2): string[] {
  const ax = axes(p);
  return AXES.map(a => ({ k: `${a}${ax[a] >= 0 ? '+' : '-'}`, v: Math.abs(ax[a]) })).filter(x => x.v > 0.08).sort((a, b) => b.v - a.v).slice(0, n).map(x => x.k);
}
export type Meeting = { resident: Resident; line: string; remark: string; memory: string; favour?: Resident['favours'][number]; affinity: number; tier: number; first: boolean };
/** Meet a resident. Affinity moves at most once every 90 seconds of play, so standing nearby can't farm it. */
export function meet(p: Profile, id: string): Meeting | null {
  const r = residentFor(id); if (!r) return null;
  const st = (p.residents[r.id] ??= pfBlankResident());
  const ax = axes(p), t = taste(r, ax), first = st.meetings === 0, fresh = p.playSeconds - st.lastMet >= 90 || first;
  if (fresh && !p.paused) {
    let delta = 2 + 6 * t;
    // The shopkeeper rewards punctual regulars: same part of the day as last time.
    if (r.id === 'maggie' && st.lastPhase === p.phase) delta += 3;
    // The stablehand judges horse care directly.
    if (r.id === 'june') delta += (p.horse.bond - 50) / 25;
    // Residents remember one thing they saw (or heard about) since the last meeting.
    const pick = p.notables.filter(n => n.at >= st.lastMet && !st.memories.includes(n.text)).pop();
    if (pick) { st.memories.push(pick.text); if (st.memories.length > 6) st.memories.shift(); }
    st.affinity = pfClamp(st.affinity + delta, -100, 100); st.meetings++; st.lastMet = p.playSeconds; st.lastPhase = p.phase;
  }
  const poles = dominantPoles(p, 3), remark = poles.map(k => r.notices[k]).find(Boolean) || '';
  const memory = st.memories.length ? `Word got round about you ${st.memories[st.memories.length - 1]}.` : '';
  const tr = tier(st.affinity), line = r.greet[tr];
  let favour: Resident['favours'][number] | undefined;
  for (const f of r.favours) if (st.affinity >= f.at && !st.favours.includes(f.id)) { st.favours.push(f.id); favour = f; break; }
  st.lastLine = remark || line;
  return { resident: r, line, remark, memory, favour, affinity: Math.round(st.affinity), tier: tr, first };
}
export function hasFavour(p: Profile, id: string) { return Object.values(p.residents).some(r => r.favours.includes(id)); }
export function reputation(p: Profile): { score: number; label: string } {
  const list = Object.values(p.residents).filter(r => r.meetings > 0);
  const score = list.length ? list.reduce((a, r) => a + r.affinity, 0) / list.length : 0;
  return { score: Math.round(score), label: !list.length ? 'A new face in town' : score < -15 ? 'Talked about, not always kindly' : score < 20 ? 'Known by sight' : score < 50 ? 'A familiar, welcome face' : 'One of the town’s own' };
}
/** Overheard town talk reflecting the player's reputation, attributed to residents who've met them. */
export function rumours(p: Profile, n = 3): string[] {
  const poles = dominantPoles(p, 3), out: string[] = [];
  const lines: Record<string, string> = {
    'thrill+': 'they say you take the Highland ridges at a flat gallop', 'thrill-': 'they say you ride so gently the birds don’t even scatter',
    'curiosity+': 'they say you know paths the old drovers forgot', 'curiosity-': 'they say you can set a clock by your rounds',
    'nurture+': 'they say your Arabian would walk through fire for you', 'nurture-': 'they say you ride to get somewhere, never just to ride',
    'solitude+': 'they say you’re happiest where the lantern light runs out', 'solitude-': 'they say no gathering is complete until you turn up'
  };
  const met = RESIDENTS.filter(r => (p.residents[r.id]?.meetings || 0) > 0).sort((a, b) => (p.residents[b.id].affinity) - (p.residents[a.id].affinity));
  poles.forEach((k, i) => { const who = met[i % Math.max(1, met.length)]; if (lines[k] && who) out.push(`${who.name.split(' ')[0]} to a friend: “…${lines[k]}.”`); });
  return out.slice(0, n);
}

// ---------------------------------------------------------------- horse & atmosphere
export function horseTemperament(p: Profile): { name: string; text: string } {
  const ax = axes(p), b = p.horse.bond;
  if (b < 25) return { name: 'Unsettled', text: 'She flicks an ear back at you, not sure yet what you want from her.' };
  if (ax.thrill > 0.3) return { name: 'Bold and eager', text: 'She leans into the bit at the trailhead, ready to fly the moment you ask.' };
  if (ax.thrill < -0.25 || ax.nurture > 0.3) return { name: 'Calm and attentive', text: 'One ear always turned back to you. She settles into a soft, even rhythm.' };
  return { name: 'Steady', text: 'A sensible partner who matches whatever mood you bring.' };
}
const PF_NEUTRAL: Tuning = { horse: { accel: 1, jump: 1, smooth: 1, earAttention: 0, trailAssist: 0 }, atmosphere: { warmth: 0, mist: 0, lanternGlow: 1, ambience: { birds: 0.5, wind: 0.3, hearth: 0.2 } } };
export const neutralTuning = (): Tuning => structuredClone(PF_NEUTRAL);
/** Small, bounded adjustments for the horse and the world. Neutral when the profile is paused or empty. */
export function tuning(p: Profile): Tuning {
  if (p.paused) return neutralTuning();
  const ax = axes(p), bf = 0.4 + 0.6 * pfClamp(p.horse.bond / 100, 0, 1);
  const bold = Math.max(0, ax.thrill), calm = Math.max(0, (-ax.thrill + ax.nurture) / 2);
  const r2 = (n: number) => Math.round(n * 1000) / 1000;
  return {
    horse: {
      accel: r2(1 + 0.12 * bold * bf), jump: r2(1 + 0.1 * bold * bf + (hasFavour(p, 'june-jump') ? 0.03 : 0)),
      smooth: r2(1 + 0.15 * calm * bf), earAttention: r2(pfClamp(0.25 * Math.max(0, ax.nurture) * bf + 0.1 * calm, 0, 0.3)),
      trailAssist: r2(pfClamp(0.3 * calm * bf + (hasFavour(p, 'june-trail') ? 0.05 : 0), 0, 0.3))
    },
    atmosphere: {
      warmth: r2(pfClamp(0.18 * (-ax.solitude + ax.nurture) / 2 + 0.06 * bold, -0.2, 0.2)),
      mist: r2(pfClamp(0.3 * Math.max(0, 0.6 * ax.solitude + 0.4 * ax.curiosity - 0.3 * bold), 0, 0.3)),
      lanternGlow: r2(pfClamp(1 + 0.25 * Math.max(0, -ax.solitude) + 0.1 * Math.max(0, ax.nurture) + (hasFavour(p, 'rosa-lights') ? 0.05 : 0), 0.9, 1.35)),
      ambience: { birds: r2(pfClamp(0.5 + 0.4 * -ax.thrill, 0, 1)), wind: r2(pfClamp(0.3 + 0.5 * ax.solitude, 0, 1)), hearth: r2(pfClamp(0.2 + 0.6 * -ax.solitude, 0, 1)) }
    }
  };
}

// ---------------------------------------------------------------- archetype & reflections
const PF_NOUN: Record<string, string> = { 'thrill+': 'Storm Rider', 'thrill-': 'Quiet Drover', 'curiosity+': 'Wayfinder', 'curiosity-': 'Keeper of Paths', 'nurture+': 'Gentle Hand', 'nurture-': 'Straight Arrow', 'solitude+': 'Lone Lantern', 'solitude-': 'Heart of the Town' };
const PF_ADJ: Record<string, string> = { 'thrill+': 'Restless', 'thrill-': 'Unhurried', 'curiosity+': 'Wandering', 'curiosity-': 'Steadfast', 'nurture+': 'Tender', 'nurture-': 'Practical', 'solitude+': 'Solitary', 'solitude-': 'Neighbourly' };
const PF_REFLECT: Record<string, string> = {
  'thrill+': 'You ride as if the horizon owes you something, and the wind always pays.',
  'thrill-': 'You let the land set the pace. Even the gums seem to slow down when you pass.',
  'curiosity+': 'Every fork in the track is a question you can’t leave unanswered.',
  'curiosity-': 'You wear your paths smooth with returning. There is comfort in a known gate.',
  'nurture+': 'Your hands go soft after the hard miles. Something in the valley trusts you for it.',
  'nurture-': 'You measure a day by what it gets done. The ledger is always balanced by dusk.',
  'solitude+': 'You go where the lantern light thins out, and the silence there knows your name.',
  'solitude-': 'You gather people the way a fire gathers chairs.'
};
export function archetype(p: Profile): { title: string; reflection: string; poles: string[] } {
  const poles = dominantPoles(p, 2);
  if (!poles.length) return { title: 'The Newcomer', reflection: 'The town is still learning your shape. Ride, wander, linger. The page will fill.', poles };
  const title = poles.length > 1 ? `The ${PF_ADJ[poles[1]]} ${PF_NOUN[poles[0]]}` : `The ${PF_NOUN[poles[0]]}`;
  return { title, reflection: poles.map(k => PF_REFLECT[k]).join(' '), poles };
}

// ---------------------------------------------------------------- persistence
export function validProfile(v: unknown): v is Profile {
  if (!v || typeof v !== 'object') return false;
  const p = v as Profile;
  return p.version === 1 && typeof p.paused === 'boolean' && !!p.ev && AXES.every(a => Array.isArray(p.ev[a]) && p.ev[a].length === 2 && p.ev[a].every(n => Number.isFinite(n) && n >= 0))
    && !!p.horse && Number.isFinite(p.horse.bond) && !!p.residents && typeof p.residents === 'object' && !!p.stats && Array.isArray(p.notables) && Array.isArray(p.zonesSeen) && Array.isArray(p.landmarksSeen) && Array.isArray(p.cells);
}
/** Fill in anything a newer version added, and clamp values from an edited save. */
function pfRepair(p: Profile): Profile {
  const base = newProfile(p.created);
  p.stats = { ...base.stats, ...p.stats }; p.visits ||= {};
  for (const r of RESIDENTS) { const s = p.residents[r.id]; p.residents[r.id] = s && typeof s === 'object' ? { ...pfBlankResident(), ...s, affinity: pfClamp(pfNum(s.affinity), -100, 100) } : pfBlankResident(); }
  p.horse.bond = pfClamp(p.horse.bond, 0, 100); p.notables = p.notables.slice(-16);
  p.phase = (['dawn', 'day', 'golden', 'dusk', 'night'].includes(p.phase) ? p.phase : 'day');
  return p;
}
const pfStore = (s?: StoreLike): StoreLike | undefined => { try { return s ?? (globalThis as any).localStorage; } catch { return undefined; } };
export function loadProfile(store?: StoreLike): Profile {
  try { const v: unknown = JSON.parse(pfStore(store)?.getItem(PROFILE_KEY) || 'null'); return validProfile(v) ? pfRepair(v) : newProfile(Date.now()); } catch { return newProfile(Date.now()); }
}
export function saveProfile(p: Profile, store?: StoreLike): boolean { try { pfStore(store)?.setItem(PROFILE_KEY, JSON.stringify(p)); return true; } catch { return false; } }
export function resetProfile(store?: StoreLike): Profile { try { pfStore(store)?.removeItem(PROFILE_KEY); } catch { /* nothing stored */ } return newProfile(Date.now()); }
