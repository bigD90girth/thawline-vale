// Procedural sound only: wind that rises with the region, a soft chime when
// ice gives way, a bell for tasks, water and runners under the vehicles.
// Nothing loads, nothing is sampled; it all starts on the first key or click.

let ctx = null, master = null, windGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Looping filtered noise is the wind; its gain follows the region.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = 480; filter.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0.05;
  src.connect(filter).connect(windGain).connect(master);
  src.start();
}

export function setWind(strength) {
  if (!ctx || !windGain) return;
  windGain.gain.setTargetAtTime(muted ? 0 : 0.03 + strength * 0.055, ctx.currentTime, 0.8);
}

function tone(freq, dur, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  thaw() { tone(880 + Math.random() * 440, 0.35, "sine", 0.05, 1560); },
  task() { tone(659, 0.7, "triangle", 0.18); tone(988, 0.9, "triangle", 0.16, null, 0.12); tone(1319, 1.2, "sine", 0.12, null, 0.24); },
  bell() { tone(523, 1.8, "sine", 0.22); tone(784, 1.4, "sine", 0.10); tone(1047, 1.0, "sine", 0.06); },
  splash() { tone(320, 0.28, "sine", 0.10, 140); },
  mount() { tone(392, 0.18, "triangle", 0.12); tone(587, 0.24, "triangle", 0.12, null, 0.09); },
  denied() { tone(196, 0.25, "square", 0.05, 147); },
  wolf() { tone(440, 0.5, "sawtooth", 0.035, 660); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 1.1, "triangle", 0.16, null, i * 0.16)); },
  step(snow) { tone(snow ? 140 : 190, 0.07, "sine", 0.028, 90); },
};

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
