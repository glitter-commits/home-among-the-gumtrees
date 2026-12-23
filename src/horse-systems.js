const clamp = (n, min = 0, max = 100) => Math.max(min, Math.min(max, n));

export const BOND_LEVELS = Object.freeze([
  { level: 1, min: 0, gaits: [0, 1], jump: false, tack: ['stock-bridle', 'olive-blanket'], label: 'Curious' },
  { level: 2, min: 40, gaits: [0, 1, 2], jump: true, tack: ['stock-bridle', 'olive-blanket', 'wattle-bridle'], label: 'Settled' },
  { level: 3, min: 65, gaits: [0, 1, 2, 3], jump: true, tack: ['stock-bridle', 'olive-blanket', 'wattle-bridle', 'creek-blanket'], label: 'Trusting' },
  { level: 4, min: 85, gaits: [0, 1, 2, 3], jump: true, tack: ['stock-bridle', 'olive-blanket', 'wattle-bridle', 'creek-blanket', 'ridge-gear'], label: 'Bonded' }
]);

export const TACK_CATALOG = Object.freeze({
  'stock-bridle': { id: 'stock-bridle', kind: 'bridle', name: 'Stock bridle', bond: 1 },
  'wattle-bridle': { id: 'wattle-bridle', kind: 'bridle', name: 'Wattle bridle', bond: 2 },
  'olive-blanket': { id: 'olive-blanket', kind: 'blanket', name: 'Olive saddle blanket', bond: 1 },
  'creek-blanket': { id: 'creek-blanket', kind: 'blanket', name: 'Creek weave blanket', bond: 3 },
  'ridge-gear': { id: 'ridge-gear', kind: 'gear', name: 'Bushland trail gear', bond: 4, ribbons: 1 }
});

export const TRAIL_COURSES = Object.freeze([
  { id: 'ridge-circuit', name: 'Gumtree Ridge circuit', gold: 78, silver: 108, bronze: 148 },
  { id: 'paddock-loop', name: 'Wattle paddock loop', gold: 42, silver: 58, bronze: 80 }
]);

export function bondFromTrust(trust) {
  let current = BOND_LEVELS[0];
  for (const level of BOND_LEVELS) if (trust >= level.min) current = level;
  return current;
}

export function gaitUnlocked(trust, gait) {
  return bondFromTrust(trust).gaits.includes(gait);
}

export function jumpUnlocked(trust) {
  return bondFromTrust(trust).jump;
}

export function unlockedTack(trust, ribbons = 0) {
  const bond = bondFromTrust(trust);
  return Object.values(TACK_CATALOG).filter(item => bond.level >= item.bond && ribbons >= (item.ribbons || 0));
}

export function ribbonForTime(courseId, seconds) {
  const course = TRAIL_COURSES.find(c => c.id === courseId) || TRAIL_COURSES[0];
  if (seconds <= course.gold) return 'gold';
  if (seconds <= course.silver) return 'silver';
  if (seconds <= course.bronze) return 'bronze';
  return 'finish';
}

export function defaultHorseGear() {
  return {
    bond: 2,
    spur: 0,
    spurWindow: 0,
    sliding: 0,
    spook: 0,
    hitched: false,
    whistle: 0,
    courseId: 'ridge-circuit',
    courseTime: 0,
    courseActive: false,
    ribbon: '',
    ribbonsEarned: 0,
    scenicLogged: false,
    saddlebag: { treats: 3, brush: 1, hoofPick: 1, field: ['gum-leaf'] },
    equipped: { bridle: 'stock-bridle', blanket: 'olive-blanket', gear: null },
    hoofCooldown: 0,
    paddockCooldown: 0,
    brushCooldown: 0,
    treatCooldown: 0,
    calmCooldown: 0,
    refusal: false,
    dust: 0
  };
}

export function syncBond(ride) {
  ride.bond = bondFromTrust(ride.trust).level;
  return ride.bond;
}

export function tickCare(ride, dt) {
  ride.hoofCooldown = Math.max(0, (ride.hoofCooldown || 0) - dt);
  ride.paddockCooldown = Math.max(0, (ride.paddockCooldown || 0) - dt);
  ride.brushCooldown = Math.max(0, (ride.brushCooldown || 0) - dt);
  ride.treatCooldown = Math.max(0, (ride.treatCooldown || 0) - dt);
  ride.calmCooldown = Math.max(0, (ride.calmCooldown || 0) - dt);
}

export function tickHorseSystems(ride, dt) {
  tickCare(ride, dt);
  ride.spurWindow = Math.max(0, (ride.spurWindow || 0) - dt);
  ride.sliding = Math.max(0, (ride.sliding || 0) - dt);
  ride.dust = Math.max(0, (ride.dust || 0) - dt);
  ride.whistle = Math.max(0, (ride.whistle || 0) - dt);
  if (ride.courseActive && !ride.complete) ride.courseTime += dt;
  if (ride.spook > 0) {
    ride.spook = Math.max(0, ride.spook - dt * 0.18);
    ride.comfort = clamp(ride.comfort - 4 * dt);
  }
  syncBond(ride);
}

export function applySpur(ride, gaitFrequency) {
  const period = 1 / Math.max(0.8, gaitFrequency || 1.4);
  const centered = ride.spurWindow > 0 && ride.spurWindow < period * 0.42;
  ride.spurWindow = period;
  if (centered) {
    ride.spur = 1;
    ride.stamina = clamp(ride.stamina + 1.6);
    ride.trust = clamp(ride.trust + 0.4);
    syncBond(ride);
    return { ok: true, text: 'Matched the stride. Stamina holds steadier.' };
  }
  ride.spur = 0.35;
  ride.stamina = clamp(ride.stamina - 0.6);
  return { ok: true, text: 'A late spur. Wait for the next hoofbeat.' };
}

export function calmHorse(ride) {
  if ((ride.calmCooldown || 0) > 0) return { ok: false, text: 'Give your horse a breath before calming again.' };
  ride.calmCooldown = 4;
  ride.spook = Math.max(0, (ride.spook || 0) - 0.72);
  ride.comfort = clamp(ride.comfort + 10);
  ride.trust = clamp(ride.trust + 3);
  ride.refusal = false;
  ride.help = '';
  syncBond(ride);
  return { ok: true, text: 'Soft voice, steady hands. The horse settles.' };
}

export function careAction(ride, action) {
  if (ride.air || ride.speed > 0.15) return { ok: false, text: 'Stop and dismount first.' };
  switch (action) {
    case 'groom':
    case 'brush': {
      if ((ride.brushCooldown || ride.careCooldown || 0) > 0) return { ok: false, text: 'Your horse is already brushed.' };
      if (ride.saddlebag && ride.saddlebag.brush < 1) return { ok: false, text: 'The brush is not in the saddlebags.' };
      const before = bondFromTrust(ride.trust);
      const gain = Math.min(10, 100 - ride.trust);
      const recovery = Math.min(8, 100 - ride.stamina);
      ride.stamina += recovery;
      ride.brushCooldown = 12;
      ride.careCooldown = 15;
      ride.trust = clamp(ride.trust + 10);
      ride.comfort = clamp(ride.comfort + 15);
      ride.refusal = false;
      syncBond(ride);
      const after = bondFromTrust(ride.trust);
      const reward = after.level > before.level ? ' · ' + after.label + ' bond reached' : '';
      return { ok: true, text: 'Brushed · Trust +' + gain.toFixed(0) + ' · Stamina +' + recovery.toFixed(0) + reward };
    }
    case 'hoof': {
      if ((ride.hoofCooldown || 0) > 0) return { ok: false, text: 'Those hooves were just picked.' };
      if (ride.saddlebag && ride.saddlebag.hoofPick < 1) return { ok: false, text: 'Pack the hoof pick first.' };
      ride.hoofCooldown = 18;
      ride.comfort = clamp(ride.comfort + 12);
      ride.trust = clamp(ride.trust + 6);
      ride.stamina = clamp(ride.stamina + 4);
      syncBond(ride);
      return { ok: true, text: 'Hooves picked clean. Comfort +12.' };
    }
    case 'feed':
    case 'treat': {
      if ((ride.treatCooldown || ride.feedCooldown || 0) > 0) return { ok: false, text: 'Let your horse finish its feed.' };
      if (ride.saddlebag && ride.saddlebag.treats < 1) return { ok: false, text: 'No treats left in the saddlebags.' };
      if (ride.saddlebag) ride.saddlebag.treats -= 1;
      ride.treatCooldown = 20;
      ride.feedCooldown = 35;
      ride.stamina = clamp(ride.stamina + 18);
      ride.trust = clamp(ride.trust + 4);
      ride.refusal = false;
      syncBond(ride);
      return { ok: true, text: 'A quiet treat. Stamina +18.' };
    }
    case 'paddock': {
      if ((ride.paddockCooldown || 0) > 0) return { ok: false, text: 'The paddock is already tended.' };
      ride.paddockCooldown = 28;
      ride.comfort = clamp(ride.comfort + 8);
      ride.trust = clamp(ride.trust + 5);
      ride.stamina = clamp(ride.stamina + 10);
      if (ride.saddlebag) ride.saddlebag.treats = Math.min(5, ride.saddlebag.treats + 1);
      syncBond(ride);
      return { ok: true, text: 'Paddock tended. Fresh water, hay, and a spare treat packed.' };
    }
    case 'tack': {
      ride.saddled = !ride.saddled;
      return { ok: true, text: ride.saddled ? 'Tack secured. Ready to mount.' : 'Tack removed. Give your horse a rest.' };
    }
    case 'calm':
      return calmHorse(ride);
    default: {
      const _never = action;
      return { ok: false, text: 'Unknown care action.' + (_never ? '' : '') };
    }
  }
}

export function equipTack(ride, itemId) {
  const item = TACK_CATALOG[itemId];
  if (!item) return { ok: false, text: 'That tack is not in the tack room.' };
  const unlocked = unlockedTack(ride.trust, ride.ribbonsEarned || 0).some(t => t.id === itemId);
  if (!unlocked) return { ok: false, text: item.name + ' unlocks with a stronger bond or a trail ribbon.' };
  ride.equipped = ride.equipped || { bridle: 'stock-bridle', blanket: 'olive-blanket', gear: null };
  if (item.kind === 'bridle') ride.equipped.bridle = itemId;
  else if (item.kind === 'blanket') ride.equipped.blanket = itemId;
  else if (item.kind === 'gear') ride.equipped.gear = itemId;
  else {
    const _never = item.kind;
    return { ok: false, text: 'Unknown tack kind.' + (_never ? '' : '') };
  }
  ride.saddled = true;
  ride.comfort = clamp(ride.comfort + 3);
  return { ok: true, text: item.name + ' fitted.' };
}

export function startCourse(ride, courseId = 'ridge-circuit') {
  ride.courseId = courseId;
  ride.courseTime = 0;
  ride.courseActive = true;
  ride.ribbon = '';
  ride.checkpoint = 0;
  ride.complete = false;
  return { ok: true, text: 'Trail course started. Ride the gold markers.' };
}

export function finishCourse(ride) {
  if (!ride.complete) return { ok: false, ribbon: '', text: 'The circuit is not finished yet.' };
  const ribbon = ribbonForTime(ride.courseId || 'ridge-circuit', ride.courseTime || 0);
  ride.courseActive = false;
  ride.ribbon = ribbon;
  if (ribbon === 'gold' || ribbon === 'silver' || ribbon === 'bronze') ride.ribbonsEarned = (ride.ribbonsEarned || 0) + 1;
  const label = ribbon === 'finish' ? 'Trail finished' : ribbon[0].toUpperCase() + ribbon.slice(1) + ' ribbon';
  return { ok: true, ribbon, text: label + ' · ' + (ride.courseTime || 0).toFixed(1) + 's' };
}
