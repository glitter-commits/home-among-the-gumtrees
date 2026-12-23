// One soundscape per open scene. Build the graph only on user activation.
export function bushAudio(button) {
  let ctx, master, surf, bush, timer, enabled = false, place = 'ridge';
  function mix() {
    if (!ctx) return;
    const fade = (node, value) => node.gain.setTargetAtTime(value, ctx.currentTime, .35);
    fade(surf, place === 'bay' ? 1 : 0);
    fade(bush, place === 'inside' ? .09 : place === 'bay' ? .32 : 1);
  }
  function layer(bus, frequency, q, volume, rate, depth) {
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = volume;
    const swell = ctx.createOscillator(), amount = ctx.createGain();
    swell.frequency.value = rate;
    amount.gain.value = depth;
    swell.connect(amount).connect(gain.gain);
    swell.start();
    filter.connect(gain).connect(bus);
    return filter;
  }
  function call() {
    if (!enabled) return;
    // Alternating fluted magpie phrases and a falling kookaburra chuckle.
    const laugh = Math.random() < .45;
    const notes = laugh ? [570,620,650,620,560,495,430,390] : [720,1040,815,1200,895];
    const pitch = .94 + Math.random() * .12;
    notes.forEach((hz, i) => {
      const t = ctx.currentTime + i * (laugh ? .145 : .32);
      const voice = ctx.createOscillator(), env = ctx.createGain();
      voice.type = laugh ? 'triangle' : 'sine';
      voice.frequency.setValueAtTime(hz * pitch * .83, t);
      voice.frequency.exponentialRampToValueAtTime(hz * pitch, t + .045);
      voice.frequency.exponentialRampToValueAtTime(hz * pitch * (laugh ? .56 : .91), t + (laugh ? .13 : .26));
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(.042, t + .03);
      env.gain.exponentialRampToValueAtTime(.0001, t + (laugh ? .14 : .31));
      voice.connect(env).connect(bush);
      voice.start(t);
      voice.stop(t + .33);
    });
    timer = setTimeout(call, 10000 + Math.random() * 14000);
  }
  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    bush = ctx.createGain();
    surf = ctx.createGain();
    surf.gain.value = 0;
    bush.connect(master);
    surf.connect(master);
    const noise = ctx.createBufferSource();
    noise.buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
    const samples = noise.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noise.loop = true;
    noise.connect(layer(bush, 520, .65, .23, .11, .12)); // wind
    noise.connect(layer(layer(bush, 4800, 7, .11, .23, .08), 5100, 6, .7, 38, .55));
    noise.connect(layer(surf, 310, .62, .48, .135, .33));
    noise.connect(layer(surf, 1650, .8, .12, .132, .105));
    noise.start();
    mix();
  }
  button.onclick = async () => {
    try {
      if (!ctx) init();
      await ctx.resume();
      enabled = !enabled;
      master.gain.setTargetAtTime(enabled ? .68 : 0, ctx.currentTime, .045);
      clearTimeout(timer);
      if (enabled) timer = setTimeout(call, 1800);
      button.textContent = enabled ? 'Mute ambience' : 'Ambience off';
      button.setAttribute('aria-pressed', String(enabled));
    } catch {
      button.textContent = 'Audio unavailable';
      button.disabled = true;
    }
  };
  return {
    setPlace(id) { place = id; mix(); },
    close() { enabled = false; clearTimeout(timer); void ctx?.close(); }
  };
}
