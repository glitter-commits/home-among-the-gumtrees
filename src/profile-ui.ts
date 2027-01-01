// ---------------------------------------------------------------------------
// Profile runtime + Field Journal / Mirror.
// Listens to the world's window events (see MERGE-NOTES), feeds the profile
// engine, publishes window.gumsTuning for the horse and atmosphere, greets the
// player through residents, and draws the journal. Kept in localStorage only.
// Top-level names carry a `pu` prefix: the standalone build shares one scope.
// ---------------------------------------------------------------------------
import { AXES, AXIS_POLES, RESIDENTS, TIER_NAMES, axes, archetype, horseTemperament, loadProfile, meet, observeInterior, observeLandmark, observePhase, observeResult, observeRide, observeRideEvent, observeZone, reputation, resetProfile, rumours, saveProfile, tick, tier, tuning, type Meeting, type Profile, type RideEvent, type RideSample } from './profile.ts';

let puState: Profile;
let puDirty = false, puLastSave = 0, puLastRide = 0, puLastTune = '', puBubbleTimer: ReturnType<typeof setTimeout> | undefined, puResetArmed = 0;
let puDialog: HTMLDialogElement | null = null;
const puEsc = (v: unknown) => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const puWorldOpen = () => !!document.querySelector('.world3d, .riding-screen');
const puOn = (type: string, fn: (d: any) => void) => window.addEventListener('gums:' + type, e => { try { fn((e as CustomEvent).detail || {}); } catch { /* a bad event never breaks the game */ } });
const PU_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><ellipse cx="12" cy="10" rx="6.5" ry="7.5"/><path d="M8.5 10.5c1.2-3 5.8-3 7 0M12 17.5V21M8.5 21h7"/></svg>';

/** Start the profile: call once from main.ts after the page is built. */
export function initProfile() {
  puState = loadProfile();
  (window as any).gumsProfileApi = {
    residents: RESIDENTS.map(r => ({ id: r.id, name: r.name, role: r.role, spot: r.spot })),
    open: openFieldJournal
  };
  puPublish(true);
  puOn('zone', d => { if (typeof d.zone === 'string') { observeZone(puState, d.zone, typeof d.outer === 'boolean' ? d.outer : undefined); puDirty = true; } });
  puOn('time', d => { if (typeof d.phase === 'string') observePhase(puState, d.phase); });
  puOn('interior', d => {
    const room = typeof d.room === 'string' ? d.room : null; observeInterior(puState, room); puDirty = true;
    const m = room ? meet(puState, room) : null; if (m) setTimeout(() => puGreet(m), 1400);
  });
  puOn('landmark', d => {
    const id = String(d.id || ''); if (!id) return;
    if (id === 'library-mirror') { openFieldJournal(); return; }
    if (id.startsWith('resident:')) { const m = meet(puState, id); if (m) puGreet(m); puDirty = true; return; }
    const r = observeLandmark(puState, id, d.kind === 'near' ? 'near' : 'touch', !!d.remote); puDirty = true;
    if (r && d.kind !== 'near') { const m = meet(puState, r.id); if (m) puGreet(m); }
  });
  puOn('ride', (d: RideSample) => {
    const now = performance.now(), dt = puLastRide ? Math.min(1, (now - puLastRide) / 1000) : 0.25; puLastRide = now;
    observeRide(puState, d, dt); puDirty = true;
  });
  puOn('ride-event', d => { if (['jump', 'land', 'pat', 'feed', 'stamina-empty'].includes(d.type)) { observeRideEvent(puState, d.type as RideEvent); puDirty = true; } });
  setInterval(puSecond, 1000);
  addEventListener('pagehide', () => puSave(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) puSave(true); });
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'j' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const t = e.target as HTMLElement; if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t?.tagName)) return;
    if (puDialog?.open) puDialog.close(); else if (!document.querySelector('dialog[open]')) openFieldJournal();
  });
  puMountToggles();
}
/** Feed a family-simulation result in (main.ts feedback()). */
export function noteResult(r: { ok: boolean; cue?: string; landmark?: string }) {
  if (!puState || !r?.ok) return; observeResult(puState, r.cue, r.landmark); puDirty = true;
  if (r.landmark) { const m = meet(puState, r.landmark); if (m && (m.first || m.favour)) puGreet(m); }
}

function puSecond() {
  if (document.hidden) return;
  const inWorld = puWorldOpen();
  if (inWorld) { tick(puState, 1); puDirty = true; }
  document.body.classList.toggle('pf-world', inWorld);
  puPublish(false); puAmbience(inWorld);
  if (puDirty && performance.now() - puLastSave > 10_000) puSave(false);
}
function puSave(force: boolean) { if (!puState || (!puDirty && !force)) return; saveProfile(puState); puDirty = false; puLastSave = performance.now(); }
function puPublish(force: boolean) {
  const t = tuning(puState), key = JSON.stringify(t); (window as any).gumsTuning = t;
  if (force || key !== puLastTune) { puLastTune = key; window.dispatchEvent(new CustomEvent('gums:tuning', { detail: t })); }
}

// ---------------------------------------------------------------- resident speech
function puGreet(m: Meeting) {
  let el = document.querySelector<HTMLElement>('.pf-bubble');
  if (!el) { el = document.createElement('aside'); el.className = 'pf-bubble'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.append(el); }
  el.innerHTML = `<p class="pf-who"><strong>${puEsc(m.resident.name)}</strong><span>${puEsc(m.resident.role)} · ${TIER_NAMES[m.tier]}</span></p><p class="pf-line">${puEsc(m.line)}</p>`
    + (m.remark ? `<p class="pf-remark">${puEsc(m.remark)}</p>` : '') + (m.memory && !m.first ? `<p class="pf-memory">${puEsc(m.memory)}</p>` : '')
    + (m.favour ? `<p class="pf-favour">✦ ${puEsc(m.favour.title)}. ${puEsc(m.favour.text)}</p>` : '');
  el.classList.add('show'); clearTimeout(puBubbleTimer); puBubbleTimer = setTimeout(() => el!.classList.remove('show'), m.favour ? 9000 : 6500);
  puDirty = true;
}

// ---------------------------------------------------------------- HUD toggles
function puMountToggles() {
  const nav = document.querySelector('.topbar nav'), anchor = document.getElementById('journal-btn');
  if (nav && !document.getElementById('field-journal-btn')) {
    const b = document.createElement('button'); b.className = 'nav-button'; b.id = 'field-journal-btn'; b.setAttribute('aria-label', 'Field journal (J)');
    b.innerHTML = `${PU_ICON}<span>Field journal</span>`; b.addEventListener('click', openFieldJournal);
    if (anchor) anchor.after(b); else nav.prepend(b);
  }
  if (!document.querySelector('.pf-toggle')) {
    const t = document.createElement('button'); t.className = 'pf-toggle'; t.type = 'button'; t.setAttribute('aria-label', 'Field journal (J)'); t.title = 'Field journal (J)';
    t.innerHTML = PU_ICON; t.addEventListener('click', openFieldJournal); document.body.append(t);
  }
}

// ---------------------------------------------------------------- Field Journal / Mirror
export function openFieldJournal() {
  if (!puState) return;
  if (!puDialog) {
    puDialog = document.createElement('dialog'); puDialog.className = 'pf-journal'; puDialog.setAttribute('aria-labelledby', 'pf-title'); document.body.append(puDialog);
    puDialog.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('button'); if (e.target === puDialog) { puDialog!.close(); return; } if (!b) return;
      if (b.dataset.pf === 'close') puDialog!.close();
      else if (b.dataset.pf === 'pause') { puState.paused = !puState.paused; puDirty = true; puSave(true); puPublish(true); puRender(); }
      else if (b.dataset.pf === 'reset') {
        if (Date.now() - puResetArmed > 4000) { puResetArmed = Date.now(); b.textContent = 'Tap again to erase the journal'; b.classList.add('armed'); return; }
        puResetArmed = 0; puState = resetProfile(); puDirty = true; puSave(true); puPublish(true); puRender();
      }
    });
  }
  puRender(); if (!puDialog.open) puDialog.showModal();
}
function puAxisRow(a: typeof AXES[number], v: number) {
  const [pos, neg] = AXIS_POLES[a], pct = Math.round(Math.abs(v) * 100), lean = pct < 8 ? 'Balanced' : `${v > 0 ? pos : neg} ${pct}%`;
  const left = v < 0 ? 50 - pct / 2 : 50, width = pct / 2;
  return `<li class="pf-axis"><span class="pf-pole">${puEsc(neg)}</span><span class="pf-track" role="img" aria-label="${puEsc(neg)} to ${puEsc(pos)}: ${puEsc(lean)}"><i style="left:${left}%;width:${width}%" class="${v < 0 ? 'neg' : 'pos'}"></i></span><span class="pf-pole">${puEsc(pos)}</span><small>${puEsc(lean)}</small></li>`;
}
function puRender() {
  if (!puDialog) return;
  const p = puState, ax = axes(p), arc = archetype(p), horse = horseTemperament(p), rep = reputation(p), talk = rumours(p), t = tuning(p);
  const hrs = (s: number) => s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`;
  const residents = [...RESIDENTS].sort((a, b) => (p.residents[b.id]?.meetings ? 1 : 0) - (p.residents[a.id]?.meetings ? 1 : 0) || p.residents[b.id].affinity - p.residents[a.id].affinity).map(r => {
    const s = p.residents[r.id], met = s.meetings > 0, aff = Math.round(s.affinity), favs = r.favours.filter(f => s.favours.includes(f.id)), next = r.favours.find(f => !s.favours.includes(f.id));
    const where = r.spot.location === 'world' ? (r.id === 'june' ? 'by the paddock' : 'at the market stall') : ({ market: 'in the general store', library: 'in the library', kitchen: 'in the cottage kitchen', cafe: 'at the Vintage Outpost café' } as Record<string, string>)[r.spot.location] || '';
    return `<li class="pf-resident ${met ? '' : 'unmet'}"><div><strong>${puEsc(r.name)}</strong><span>${puEsc(r.role)}</span></div>`
      + (met ? `<div class="pf-aff" aria-label="Affinity ${aff}"><i style="width:${Math.max(2, (aff + 100) / 2)}%"></i></div><p class="pf-tier">${TIER_NAMES[tier(aff)]} · ${aff > 0 ? '+' : ''}${aff}</p><p class="pf-said">“${puEsc(s.lastLine.replace(/^“|”$/g, ''))}”</p>`
        + (favs.length ? `<p class="pf-favs">${favs.map(f => `✦ ${puEsc(f.title)}`).join(' · ')}</p>` : '') + (next ? `<p class="pf-next">Next: ${puEsc(next.title.toLowerCase())} at ${next.at} affinity</p>` : '')
        : `<p class="pf-next">Not met yet. Usually ${puEsc(where)}.</p>`) + '</li>';
  }).join('');
  const bond = Math.round(p.horse.bond), traits: string[] = [];
  if (t.horse.accel > 1.02) traits.push('eager burst off the mark'); if (t.horse.jump > 1.02) traits.push('bold over jumps');
  if (t.horse.smooth > 1.02) traits.push('extra-smooth gaits'); if (t.horse.earAttention > .03) traits.push('ears turned to you'); if (t.horse.trailAssist > .03) traits.push('holds the track when your hands go soft');
  puDialog.innerHTML = `<div class="pf-inner">
    <header class="pf-head"><p class="eyebrow">FIELD JOURNAL · THE LIBRARY MIRROR</p><h2 id="pf-title">${puEsc(arc.title)}</h2><p class="pf-reflection">${puEsc(arc.reflection)}</p><button class="pf-x" data-pf="close" aria-label="Close field journal">×</button></header>
    ${p.paused ? '<p class="pf-paused">Observations are paused. The town remembers what it already knows.</p>' : ''}
    <section><h3>How you move through the valley</h3><ul class="pf-axes">${AXES.map(a => puAxisRow(a, ax[a])).join('')}</ul>
      <p class="pf-stats"><span>${hrs(p.stats.rideSeconds)} in the saddle</span><span>${p.stats.jumps} ${p.stats.jumps===1?'jump':'jumps'}</span><span>${hrs(p.stats.nightSeconds)} riding after dark</span><span>${p.stats.pauses} ${p.stats.pauses===1?'pause':'pauses'} for the view</span><span>${p.zonesSeen.length} of 4 regions found</span></p></section>
    <section class="pf-horse"><h3>Your Arabian</h3><p><strong>${puEsc(horse.name)}</strong> · bond ${bond}%</p><div class="pf-aff bond"><i style="width:${bond}%"></i></div><p>${puEsc(horse.text)}</p>${traits.length ? `<p class="pf-next">She has learned: ${puEsc(traits.join(', '))}.</p>` : ''}</section>
    <section><h3>Town reputation <small>${puEsc(rep.label)}</small></h3><ul class="pf-residents">${residents}</ul></section>
    ${talk.length ? `<section><h3>Overheard in town</h3><ul class="pf-rumours">${talk.map(x => `<li>${puEsc(x)}</li>`).join('')}</ul></section>` : ''}
    <footer class="pf-foot"><p>Kept only in this browser. Nothing leaves your device. Press J to open or close.</p><div><button class="secondary" data-pf="pause">${p.paused ? 'Resume observations' : 'Pause observations'}</button><button class="secondary danger" data-pf="reset">Erase the journal</button></div></footer>
  </div>`;
}

// ---------------------------------------------------------------- ambient soundscape
// A soft bed under the world screens, only when the player has countryside sounds on.
let puAudio: AudioContext | undefined, puBeds: { wind: GainNode; hearth: GainNode; master: GainNode } | undefined, puNextBird = 0;
function puNoise(ctx: AudioContext, brown: boolean) {
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = brown ? (last + 0.02 * w) / 1.02 : w; d[i] = brown ? last * 3.5 : w; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; return src;
}
function puAmbience(inWorld: boolean) {
  const soundOn = document.getElementById('sound-btn')?.getAttribute('aria-pressed') === 'true';
  const want = inWorld && soundOn && !puState.paused;
  if (!want) { if (puBeds && puAudio) puBeds.master.gain.setTargetAtTime(0, puAudio.currentTime, .6); return; }
  try {
    if (!puAudio) {
      puAudio = new AudioContext(); const ctx = puAudio, master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      const wind = ctx.createGain(), windSrc = puNoise(ctx, false), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .7;
      const lfo = ctx.createOscillator(), lfoGain = ctx.createGain(); lfo.frequency.value = .09; lfoGain.gain.value = 160; lfo.connect(lfoGain).connect(bp.frequency); lfo.start();
      windSrc.connect(bp).connect(wind).connect(master); windSrc.start();
      const hearth = ctx.createGain(), hSrc = puNoise(ctx, true), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; hSrc.connect(lp).connect(hearth).connect(master); hSrc.start();
      puBeds = { wind, hearth, master };
    }
    const ctx = puAudio, a = (window as any).gumsTuning?.atmosphere?.ambience || { birds: .5, wind: .3, hearth: .2 }, inside = puState.room !== null;
    void ctx.resume();
    puBeds!.master.gain.setTargetAtTime(.5, ctx.currentTime, 1.2);
    puBeds!.wind.gain.setTargetAtTime(inside ? .004 : .012 * a.wind + (puState.outer ? .006 : 0), ctx.currentTime, 2);
    puBeds!.hearth.gain.setTargetAtTime(inside ? .02 * (0.4 + a.hearth) : .006 * a.hearth, ctx.currentTime, 2);
    if (!inside && ctx.currentTime > puNextBird) {
      puNextBird = ctx.currentTime + 2 + (1 - a.birds) * 9 + Math.random() * 4;
      const night = puState.phase === 'night', now = ctx.currentTime;
      for (let i = 0; i < (night ? 1 : 2 + Math.round(Math.random() * 2)); i++) {
        const o = ctx.createOscillator(), g = ctx.createGain(), f = night ? 380 : 2200 + Math.random() * 1400, at = now + i * .14;
        o.type = 'sine'; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * (night ? .8 : 1.35), at + .1);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(night ? .012 : .009, at + .015); g.gain.exponentialRampToValueAtTime(.0001, at + (night ? .5 : .13));
        o.connect(g).connect(puBeds!.master); o.start(at); o.stop(at + .6);
      }
    }
  } catch { /* audio is optional */ }
}
