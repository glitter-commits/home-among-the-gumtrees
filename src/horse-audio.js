const GAIT_TONE = [92, 118, 146, 172];
const GAIT_DECAY = [0.11, 0.09, 0.075, 0.06];

export function createHoofAudio() {
  let audio = null;
  let enabled = false;

  async function ensure() {
    if (!enabled) return null;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') await audio.resume();
      return audio;
    } catch {
      enabled = false;
      return null;
    }
  }

  return {
    get enabled() { return enabled; },
    async setEnabled(next) {
      enabled = !!next;
      if (!enabled) {
        try { await audio?.suspend(); } catch { /* Audio may already be closed. */ }
        return false;
      }
      return !!(await ensure());
    },
    async beat(gait = 0, sliding = false) {
      const ctx = await ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.13), ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.17));
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      src.buffer = noise;
      filter.type = 'lowpass';
      filter.frequency.value = (sliding ? 380 : 500) + Math.random() * 280 + gait * 40;
      gain.gain.value = sliding ? 0.16 : 0.12;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      const osc = ctx.createOscillator();
      const tone = ctx.createGain();
      const freq = GAIT_TONE[Math.max(0, Math.min(3, gait))] || 92;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(36, freq * 0.42), t + GAIT_DECAY[gait] || 0.08);
      tone.gain.setValueAtTime(sliding ? 0.08 : 0.06, t);
      tone.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(tone);
      tone.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    },
    async close() {
      enabled = false;
      try { await audio?.close(); } catch { /* Ignore close races. */ }
      audio = null;
    }
  };
}
