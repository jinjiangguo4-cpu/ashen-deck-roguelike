// audio.js — synthesized sound effects with WebAudio. No audio files:
// short oscillator envelopes for card plays, hits, blocks and UI clicks.
// Sound starts only after the first user gesture (browser policy) and can
// be muted with the speaker button or the M key.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

/** Play a named effect: click, card, hit, block, burn, coin, heal, power,
 * hurt, win, lose. Unknown names are silent. */
export function sfx(name) {
  switch (name) {
    case 'click': tone(660, 0.06, 'triangle', 0.06); break;
    case 'card': noiseBurst(0.09, 0.07); tone(420, 0.1, 'triangle', 0.05, 640); break;
    case 'hit': noiseBurst(0.14, 0.16); tone(150, 0.16, 'sawtooth', 0.1, 60); break;
    case 'block': tone(240, 0.12, 'square', 0.05, 180); tone(480, 0.08, 'triangle', 0.05); break;
    case 'burn': noiseBurst(0.3, 0.08); tone(300, 0.3, 'sawtooth', 0.03, 90); break;
    case 'coin': tone(990, 0.09, 'square', 0.05); tone(1320, 0.14, 'square', 0.05, null, 0.07); break;
    case 'heal': tone(523, 0.18, 'sine', 0.08); tone(784, 0.24, 'sine', 0.08, null, 0.1); break;
    case 'power': tone(392, 0.2, 'triangle', 0.09); tone(587, 0.26, 'triangle', 0.09, null, 0.09); break;
    case 'hurt': tone(220, 0.2, 'sawtooth', 0.1, 110); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.13)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)); break;
    default: break;
  }
}
