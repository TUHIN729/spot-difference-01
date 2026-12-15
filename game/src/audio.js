// Tiny WebAudio synth: no audio files, everything is oscillator bleeps.
// The context is created lazily on the first user gesture (browser policy).
let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, at, dur, type = 'sine', gain = 0.16) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sound = {
  get muted() { return muted; },
  toggleMute() { muted = !muted; return muted; },
  unlock() { ensureContext(); },
  // Rising chime arpeggio; pitch climbs a little with the streak.
  found(streak = 1) {
    const base = 660 * Math.pow(1.059, Math.min(streak - 1, 7));
    tone(base, 0, 0.16, 'sine', 0.18);
    tone(base * 1.25, 0.07, 0.16, 'sine', 0.18);
    tone(base * 1.5, 0.14, 0.26, 'triangle', 0.2);
  },
  wrong() {
    tone(160, 0, 0.22, 'sawtooth', 0.09);
    tone(118, 0.05, 0.26, 'sawtooth', 0.09);
  },
  hint() { tone(1180, 0, 0.14, 'triangle', 0.12); tone(1560, 0.1, 0.2, 'triangle', 0.12); },
  tick() { tone(980, 0, 0.06, 'square', 0.05); },
  win() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.18));
  },
  lose() {
    [392, 370, 349, 311].forEach((f, i) => tone(f, i * 0.2, 0.34, 'triangle', 0.15));
  },
};
