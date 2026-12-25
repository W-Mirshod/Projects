// All sound is made here from sine waves and noise, so there is no music to license.
import fs from 'node:fs';
import { T, typed, whenLine, NOTE, NOTES, GO, DONE, BACK } from './story.mjs';
const SR = 48000, N = SR * T, TAU = Math.PI * 2;
export function writeSound(b, file) {
  const L = new Float64Array(N), R = new Float64Array(N); let seed = 1; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, span = (a, z) => a + (z - a) * r();
  // sounds wrap round the end, so their tails carry over the loop
  const add = (t0, len, pan, f) => { const a = Math.round(t0 * SR), n = Math.round(len * SR), l = Math.cos(((pan + 1) * Math.PI) / 4), q = Math.sin(((pan + 1) * Math.PI) / 4); for (let i = 0; i < n; i++) { const v = f(i / SR, i / n), k = (((a + i) % N) + N) % N; L[k] += v * l; R[k] += v * q; } };
  const hz = (m) => 440 * 2 ** ((m - 69) / 12), scale = [0, 2, 4, 7, 9], note = (d) => 62 + scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
  const pluck = (t0, d, vol, pan = 0) => { const f = hz(note(d)); add(t0, 2.4, pan, (t) => vol * Math.min(1, t / 0.004) * (Math.exp(-t * 2.8) * Math.sin(TAU * f * t) + 0.4 * Math.exp(-t * 6) * Math.sin(TAU * 2 * f * t) + 0.16 * Math.exp(-t * 15) * Math.sin(TAU * 5.4 * f * t))); };
  const tap = (t0, vol) => { const f = span(1500, 2300), pan = span(-0.25, 0.25); let lp = 0; add(t0, 0.04, pan, (t) => { lp += 0.4 * (r() * 2 - 1 - lp); return vol * Math.exp(-t * 150) * (2.2 * lp + 0.5 * Math.sin(TAU * f * t)); }); };
  const rush = (t0, len, vol, up) => { let lp = 0, bp = 0; add(t0, len, 0, (t, u) => { const c = up ? 0.03 + 0.25 * u : 0.28 - 0.25 * u; lp += c * (r() * 2 - 1 - lp); bp += 0.02 * (lp - bp); return vol * Math.sin(Math.PI * u) ** 1.5 * (lp - bp); }); };
  // the first flower, close up, then the camera moves back
  [0, 4, 7].forEach((d, i) => pluck(0.03 + i * 0.12, d, 0.15, i * 0.3 - 0.3)); rush(GO, 2.4, 0.8, false);
  // two taps for each line of code, a rush and a note for each flower
  for (let i = Math.ceil(b.OPEN); i < b.COUNT; i++) for (let k = 0; k < 2; k++) tap(whenLine(i + k / 2, b) + span(0, 0.012), k ? 0.035 : 0.07);
  const tune = [0, 2, 5, 7, 6, 4, 5, 7, 9, 8, 10, 12];
  b.plants.slice(1).forEach((p, i) => { const t0 = whenLine(p.block.from, b); rush(t0, 0.9, 0.35, true); pluck(t0 + 0.75, tune[i % tune.length], 0.17, Math.max(-0.7, Math.min(0.7, p.at[0] * 0.6))); if (i % 2) pluck(t0 + 0.85, tune[i % tune.length] - 3, 0.09, -p.at[0] * 0.4); });
  // all open and glowing, a line typed below, names typed on the vase, then the letters fall back
  [0, 2, 4, 7, 9].forEach((d, i) => pluck(DONE + 0.1 + i * 0.07, d + 3, 0.17, i * 0.2 - 0.4)); [...NOTE].forEach((_, i) => tap(NOTES[0] + (i / NOTE.length) * (NOTES[1] - NOTES[0]), 0.13)); typed.forEach(([t]) => tap(t, 0.2)); typed.filter(([, x], i) => typed[i + 1]?.[0] - typed[i][0] > 0.3 || i === typed.length - 1).forEach(([t], i) => { const d = [7, 9, 5][i]; pluck(t, d, 0.13); pluck(t + 0.06, d + 2, 0.1, 0.3); });
  rush(BACK, 1.4, 0.9, true); for (let i = 0; i < 10; i++) pluck(BACK + 0.15 + i * 0.085, 11 - i, 0.06, 0.5 - i * 0.1);
  // a soft chord underneath, changing every four seconds
  [[0, 2, 4], [-2, 0, 3], [-3, 1, 3], [-1, 1, 4]].forEach((c, k) => c.forEach((d, i) => { const f = hz(note(d) - 12); add(k * 4 - 0.4, 4.8, i * 0.5 - 0.5, (t, u) => 0.036 * Math.min(1, u * 8, (1 - u) * 8) * (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.004 * t) + 0.18 * Math.sin(TAU * 2 * f * t))); }));
  [0, 4, 8, 12].forEach((t0, k) => { const f = hz([38, 35, 33, 36][k]); add(t0, 3.9, 0, (t, u) => 0.09 * Math.min(1, t * 30) * (1 - u) * (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * 2 * f * t))); });
  const D = Math.round(0.3 * SR), echo = [Float64Array.from(R), Float64Array.from(L)]; [L, R].forEach((to, k) => { for (let i = 0; i < N; i++) to[(i + D) % N] += 0.2 * echo[k][i]; });
  let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const soft = (x) => Math.round((Math.tanh((x / peak) * 1.9) / Math.tanh(1.9)) * 18600), w = Buffer.alloc(44 + N * 4);
  w.write('RIFF', 0); w.writeUInt32LE(36 + N * 4, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(2, 22); w.writeUInt32LE(SR, 24); w.writeUInt32LE(SR * 4, 28); w.writeUInt16LE(4, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { w.writeInt16LE(soft(L[i]), 44 + i * 4); w.writeInt16LE(soft(R[i]), 46 + i * 4); }
  fs.writeFileSync(file, w);
}
