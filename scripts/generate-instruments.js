#!/usr/bin/env node
// Synthesises the four arcade instrument samples (44.1 kHz mono WAV):
//   guitar – a strummed E-major chord on a lightly overdriven electric guitar
//   bass   – a finger-plucked electric bass note
//   drums  – a kit hit: kick + snare + closed hi-hat
//   keys   – a C-major piano chord (inharmonic string partials, hammer thump)
// Guitar and bass use the Karplus–Strong plucked-string model, so they decay
// like real strings instead of sounding like plain beeps.
// Run: node scripts/generate-instruments.js
const fs = require('fs');
const path = require('path');
const { write } = require('./generate-sfx');

const RATE = 44100;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const buffer = (seconds) => new Float32Array(Math.ceil(seconds * RATE));

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0x100000000) * 2 - 1;
  };
}

// RBJ biquad filter, applied in place.
function biquad(buf, type, freq, q = 0.707, from = 0, to = buf.length) {
  const w = (2 * Math.PI * freq) / RATE;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0; let b1; let b2;
  if (type === 'lowpass') { b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = b0; }
  else if (type === 'highpass') { b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = b0; }
  else { b0 = alpha; b1 = 0; b2 = -alpha; } // bandpass (0 dB peak)
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
  for (let i = from; i < to; i += 1) {
    const x = buf[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    buf[i] = y;
  }
  return buf;
}

function fadeOut(buf, seconds) {
  const count = Math.floor(seconds * RATE);
  for (let i = 0; i < count; i += 1) buf[buf.length - 1 - i] *= i / count;
  return buf;
}

// Karplus–Strong string. pick: 0..1 position of the pluck along the string
// (closer to the bridge = brighter); damping: loop low-pass blend.
function pluckString(out, { start = 0, freq, gain = 1, sustain = 0.996, damping = 0.5, pick = 0.18, softness = 0.4, seed = 1 }) {
  const period = RATE / freq;
  const n = Math.max(2, Math.floor(period));
  const frac = period - n; // first-order all-pass keeps the pitch in tune
  const allpass = (1 - frac) / (1 + frac);
  const random = rng(seed);
  const line = new Float32Array(n);
  let smooth = 0;
  for (let i = 0; i < n; i += 1) {
    smooth += (1 - softness) * (random() - smooth);
    line[i] = smooth;
  }
  // Comb at the pluck position removes the harmonics with a node there.
  const offset = Math.max(1, Math.round(pick * n));
  const excitation = line.map((v, i) => v - (i >= offset ? line[i - offset] : 0) * 0.9);
  line.set(excitation);
  const from = Math.floor(start * RATE);
  let index = 0;
  let previous = 0;
  let apIn = 0;
  let apOut = 0;
  for (let i = from; i < out.length; i += 1) {
    const value = line[index];
    out[i] += value * gain;
    const filtered = sustain * ((1 - damping) * value + damping * previous);
    previous = value;
    const tuned = allpass * filtered + apIn - allpass * apOut;
    apIn = filtered;
    apOut = tuned;
    line[index] = tuned;
    index = (index + 1) % n;
  }
}

const INSTRUMENTS = {
  'sfx_note_guitar.wav': () => {
    const b = buffer(1.5);
    // Open E major, strummed down: E2 B2 E3 G#3 B3 E4.
    [40, 47, 52, 56, 59, 64].forEach((note, i) => pluckString(b, {
      start: 0.004 + i * 0.012, freq: midi(note), gain: 0.85 - i * 0.05,
      sustain: 0.9975, damping: 0.42, pick: 0.13, softness: 0.25, seed: 11 + i,
    }));
    biquad(b, 'highpass', 85);
    // Light overdrive and a guitar-cabinet roll-off.
    let peak = 0;
    b.forEach((v) => { peak = Math.max(peak, Math.abs(v)); });
    for (let i = 0; i < b.length; i += 1) b[i] = Math.tanh((b[i] / peak) * 2.4) / Math.tanh(2.4);
    biquad(b, 'lowpass', 4200, 0.8);
    return fadeOut(b, 0.25);
  },
  'sfx_note_bass.wav': () => {
    const b = buffer(1.1);
    // A1 fingered, with a quick ghosted octave so phone speakers still carry it.
    pluckString(b, { freq: midi(45), gain: 1, sustain: 0.9985, damping: 0.62, pick: 0.25, softness: 0.75, seed: 7 });
    pluckString(b, { freq: midi(57), gain: 0.18, sustain: 0.997, damping: 0.6, pick: 0.25, softness: 0.7, seed: 8 });
    biquad(b, 'lowpass', 1500, 0.9);
    biquad(b, 'highpass', 38);
    for (let i = 0; i < b.length; i += 1) b[i] = Math.tanh(b[i] * 1.6);
    return fadeOut(b, 0.2);
  },
  'sfx_note_drums.wav': () => {
    const b = buffer(0.7);
    const random = rng(99);
    // Kick: pitch-dropping sine body plus a beater click.
    let phase = 0;
    for (let i = 0; i < b.length; i += 1) {
      const t = i / RATE;
      const f = 48 + 92 * Math.exp(-t / 0.035);
      phase += f / RATE;
      b[i] += Math.sin(2 * Math.PI * phase) * Math.exp(-t / 0.22) * 1.0;
    }
    const click = buffer(0.7);
    for (let i = 0; i < 0.004 * RATE; i += 1) click[i] = random() * (1 - i / (0.004 * RATE));
    biquad(click, 'highpass', 2500);
    // Snare: two drum-head modes plus filtered wire rattle.
    const snare = buffer(0.7);
    for (let i = 0; i < snare.length; i += 1) {
      const t = i / RATE;
      snare[i] = (Math.sin(2 * Math.PI * 185 * t) * 0.6 + Math.sin(2 * Math.PI * 330 * t) * 0.35) * Math.exp(-t / 0.05);
    }
    const wires = buffer(0.7);
    for (let i = 0; i < wires.length; i += 1) wires[i] = random() * Math.exp(-(i / RATE) / 0.11);
    biquad(wires, 'highpass', 1800);
    biquad(wires, 'lowpass', 9000);
    // Closed hi-hat.
    const hat = buffer(0.7);
    for (let i = 0; i < hat.length; i += 1) hat[i] = random() * Math.exp(-(i / RATE) / 0.03);
    biquad(hat, 'highpass', 7000);
    for (let i = 0; i < b.length; i += 1) b[i] = b[i] * 0.95 + click[i] * 0.5 + snare[i] * 0.55 + wires[i] * 0.75 + hat[i] * 0.3;
    return fadeOut(b, 0.1);
  },
  'sfx_note_keys.wav': () => {
    const b = buffer(1.7);
    // C major voiced C4 E4 G4 C5, each note three slightly detuned strings.
    [60, 64, 67, 72].forEach((note, ni) => {
      const f0 = midi(note);
      const inharmonicity = 0.00035;
      [-0.9, 0, 0.8].forEach((cents) => {
        const f = f0 * 2 ** (cents / 1200);
        for (let k = 1; k <= 14; k += 1) {
          const fk = f * k * Math.sqrt(1 + inharmonicity * k * k);
          if (fk > RATE / 2.2) break;
          const amp = (1 / k ** 1.25) * (k === 1 ? 1 : 0.8) * (ni === 3 ? 0.7 : 1);
          const fast = 0.25 / (1 + 0.35 * (k - 1));
          const slow = 1.9 / (1 + 0.25 * (k - 1));
          for (let i = 0; i < b.length; i += 1) {
            const t = i / RATE;
            const env = Math.min(1, t / 0.002) * (0.65 * Math.exp(-t / fast) + 0.35 * Math.exp(-t / slow));
            b[i] += Math.sin(2 * Math.PI * fk * t + k) * amp * env * 0.33;
          }
        }
      });
    });
    // Hammer thump.
    const random = rng(5);
    const thump = buffer(1.7);
    for (let i = 0; i < 0.012 * RATE; i += 1) thump[i] = random() * Math.exp(-(i / RATE) / 0.004);
    biquad(thump, 'lowpass', 1200);
    for (let i = 0; i < b.length; i += 1) b[i] += thump[i] * 0.6;
    biquad(b, 'lowpass', 7000);
    return fadeOut(b, 0.3);
  },
};

if (require.main === module) {
  fs.mkdirSync(OUT, { recursive: true });
  Object.entries(INSTRUMENTS).forEach(([name, make]) => console.log('wrote', write(name, make(), RATE)));
}

module.exports = { INSTRUMENTS, pluckString, RATE };
