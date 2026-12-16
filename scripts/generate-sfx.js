#!/usr/bin/env node
// Generates the arcade sound effects (mono 16-bit WAV) used by SoundProvider.
// Run: node scripts/generate-sfx.js
const fs = require('fs');
const path = require('path');

const RATE = 22050;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

const NOTE = (name) => {
  const map = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const match = /^([A-G])(#?)(\d)$/.exec(name);
  const semis = map[match[1]] + (match[2] ? 1 : 0) + (Number(match[3]) - 4) * 12;
  return 440 * 2 ** (semis / 12);
};

function buffer(seconds) {
  return new Float32Array(Math.ceil(seconds * RATE));
}

const waves = {
  sine: (p) => Math.sin(2 * Math.PI * p),
  triangle: (p) => 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5),
  square: (p) => ((p % 1) < 0.5 ? 1 : -1) * 0.6,
};

// Adds one tone to the buffer. env: attack / decay (exponential) in seconds.
function tone(buf, { start = 0, length, freq, endFreq = freq, wave = 'sine', gain = 0.5, attack = 0.004, decay = length, vibrato = 0 }) {
  const from = Math.floor(start * RATE);
  const count = Math.floor(length * RATE);
  let phase = 0;
  for (let i = 0; i < count && from + i < buf.length; i += 1) {
    const t = i / RATE;
    const progress = i / count;
    const f = freq + (endFreq - freq) * progress + (vibrato ? Math.sin(2 * Math.PI * 6 * t) * vibrato : 0);
    phase += f / RATE;
    const env = Math.min(1, t / attack) * Math.exp(-t / Math.max(0.01, decay / 4)) * (1 - progress) ** 0.3;
    buf[from + i] += waves[wave](phase) * gain * env;
  }
}

function noise(buf, { start = 0, length, gain = 0.3, attack = 0.002, sweepFrom = 0.05, sweepTo = 0.6, swell = false }) {
  const from = Math.floor(start * RATE);
  const count = Math.floor(length * RATE);
  let low = 0;
  let seed = 12345;
  for (let i = 0; i < count && from + i < buf.length; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const white = (seed / 0x7fffffff) * 2 - 1;
    const progress = i / count;
    const cutoff = sweepFrom + (sweepTo - sweepFrom) * progress;
    low += cutoff * (white - low);
    const t = i / RATE;
    const env = swell ? Math.sin(Math.PI * progress) : Math.min(1, t / attack) * (1 - progress) ** 2;
    buf[from + i] += low * gain * env;
  }
}

function write(name, buf, rate = RATE) {
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const scale = peak > 0 ? 0.89 / peak : 1;
  const data = Buffer.alloc(buf.length * 2);
  buf.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * scale)) * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  fs.writeFileSync(path.join(OUT, name), Buffer.concat([header, data]));
  return name;
}

const SOUNDS = {
  // Countdown tick: short wood block.
  'sfx_tick.wav': () => {
    const b = buffer(0.12);
    tone(b, { length: 0.09, freq: 1250, endFreq: 1100, wave: 'sine', gain: 0.7, decay: 0.05 });
    noise(b, { length: 0.02, gain: 0.25, sweepFrom: 0.5, sweepTo: 0.5 });
    return b;
  },
  // "GO!": two bright rising notes.
  'sfx_go.wav': () => {
    const b = buffer(0.42);
    tone(b, { length: 0.11, freq: NOTE('C6'), wave: 'triangle', gain: 0.5, decay: 0.12 });
    tone(b, { start: 0.1, length: 0.3, freq: NOTE('G6'), wave: 'triangle', gain: 0.55, decay: 0.3 });
    tone(b, { start: 0.1, length: 0.3, freq: NOTE('C7'), wave: 'sine', gain: 0.2, decay: 0.25 });
    return b;
  },
  // Perfect hit: sparkling arpeggio.
  'sfx_perfect.wav': () => {
    const b = buffer(0.34);
    ['E6', 'G#6', 'B6', 'E7'].forEach((n, i) => {
      tone(b, { start: i * 0.045, length: 0.2, freq: NOTE(n), wave: 'sine', gain: 0.38, decay: 0.16 });
      tone(b, { start: i * 0.045, length: 0.12, freq: NOTE(n) * 2, wave: 'sine', gain: 0.08, decay: 0.08 });
    });
    return b;
  },
  // Good hit: soft pluck.
  'sfx_good.wav': () => {
    const b = buffer(0.2);
    tone(b, { length: 0.18, freq: NOTE('A5'), wave: 'triangle', gain: 0.55, decay: 0.12 });
    tone(b, { length: 0.1, freq: NOTE('E6'), wave: 'sine', gain: 0.15, decay: 0.07 });
    return b;
  },
  // Combo: quick rising triad.
  'sfx_combo.wav': () => {
    const b = buffer(0.36);
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => tone(b, { start: i * 0.055, length: 0.16, freq: NOTE(n), wave: 'square', gain: 0.22, decay: 0.12 }));
    tone(b, { start: 0.165, length: 0.19, freq: NOTE('C7'), wave: 'sine', gain: 0.12, decay: 0.18 });
    return b;
  },
  // Level up (memory): ascending scale and a held note.
  'sfx_levelup.wav': () => {
    const b = buffer(0.62);
    ['C5', 'D5', 'E5', 'G5'].forEach((n, i) => tone(b, { start: i * 0.07, length: 0.12, freq: NOTE(n), wave: 'triangle', gain: 0.45, decay: 0.1 }));
    tone(b, { start: 0.28, length: 0.34, freq: NOTE('C6'), wave: 'triangle', gain: 0.5, decay: 0.34, vibrato: 4 });
    tone(b, { start: 0.28, length: 0.34, freq: NOTE('E6'), wave: 'sine', gain: 0.18, decay: 0.3 });
    return b;
  },
  // Result fanfare (good run).
  'sfx_fanfare.wav': () => {
    const b = buffer(1.05);
    ['G4', 'C5', 'E5', 'G5'].forEach((n, i) => tone(b, { start: i * 0.1, length: 0.14, freq: NOTE(n), wave: 'square', gain: 0.22, decay: 0.12 }));
    ['C5', 'E5', 'G5', 'C6'].forEach((n) => tone(b, { start: 0.42, length: 0.6, freq: NOTE(n), wave: 'triangle', gain: 0.28, decay: 0.6, vibrato: 3 }));
    noise(b, { start: 0.42, length: 0.08, gain: 0.12, sweepFrom: 0.4, sweepTo: 0.2 });
    return b;
  },
  // Weak result: gentle falling notes.
  'sfx_lose.wav': () => {
    const b = buffer(0.7);
    ['G4', 'E4', 'C4'].forEach((n, i) => tone(b, { start: i * 0.16, length: 0.24, freq: NOTE(n), endFreq: NOTE(n) * 0.98, wave: 'triangle', gain: 0.45, decay: 0.22 }));
    return b;
  },
  // A result star popping in.
  'sfx_star.wav': () => {
    const b = buffer(0.32);
    tone(b, { length: 0.3, freq: 1760, endFreq: 1900, wave: 'sine', gain: 0.45, decay: 0.24 });
    tone(b, { length: 0.22, freq: 2640, wave: 'sine', gain: 0.2, decay: 0.16 });
    tone(b, { length: 0.05, freq: 880, endFreq: 1760, wave: 'triangle', gain: 0.2, decay: 0.05 });
    return b;
  },
  // Club Radio: the station powering up.
  'sfx_charge.wav': () => {
    const b = buffer(0.95);
    tone(b, { length: 0.9, freq: 110, endFreq: 660, wave: 'triangle', gain: 0.4, attack: 0.25, decay: 4, vibrato: 10 });
    tone(b, { length: 0.9, freq: 220, endFreq: 1320, wave: 'sine', gain: 0.18, attack: 0.4, decay: 4 });
    noise(b, { length: 0.95, gain: 0.35, sweepFrom: 0.02, sweepTo: 0.5, swell: true });
    return b;
  },
  // Club Radio: one card passing the needle.
  'sfx_reel.wav': () => {
    const b = buffer(0.07);
    tone(b, { length: 0.05, freq: 980, endFreq: 720, wave: 'triangle', gain: 0.5, attack: 0.001, decay: 0.04 });
    return b;
  },
  // Club Radio: a rare prize. Harp run into a shining chord.
  'sfx_jackpot.wav': () => {
    const b = buffer(1.9);
    ['C5', 'E5', 'G5', 'B5', 'D6', 'G6'].forEach((n, i) => tone(b, { start: i * 0.06, length: 0.35, freq: NOTE(n), wave: 'triangle', gain: 0.32, decay: 0.3 }));
    ['C5', 'G5', 'C6', 'E6', 'G6'].forEach((n) => tone(b, { start: 0.4, length: 1.45, freq: NOTE(n), wave: 'triangle', gain: 0.22, attack: 0.02, decay: 2.2, vibrato: 3 }));
    ['E7', 'G7', 'C7', 'E7', 'G7'].forEach((n, i) => tone(b, { start: 0.55 + i * 0.13, length: 0.3, freq: NOTE(n), wave: 'sine', gain: 0.13, decay: 0.28 }));
    noise(b, { start: 0.38, length: 0.5, gain: 0.16, sweepFrom: 0.6, sweepTo: 0.3 });
    return b;
  },
  // Transition swoosh.
  'sfx_whoosh.wav': () => {
    const b = buffer(0.3);
    noise(b, { length: 0.3, gain: 0.6, sweepFrom: 0.03, sweepTo: 0.45, swell: true });
    return b;
  },
};

if (require.main === module) {
  fs.mkdirSync(OUT, { recursive: true });
  Object.entries(SOUNDS).forEach(([name, make]) => console.log('wrote', write(name, make())));
}

module.exports = { SOUNDS, write };
