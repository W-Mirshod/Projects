// When things happen in the 16 second loop, for the page, the video and the music. 120 beats a minute.
export const LOOP = 16, BEAT = 0.5;
export const MELT = 2.5, SLICE = 6, PRINT = 8, CITY = 11, CHIP = 14.25;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const mix = (a, b, k) => a + (b - a) * k;

export const STEPS = [[0, 'Sand'], [MELT, 'Melt'], [SLICE, 'Slice'], [PRINT, 'Print'], [CITY, 'Build']];
// one short line for each step
export const WORDS = [[0, 2.3, 'Every chip starts as sand'], [2.75, 4.2, 'Out goes the oxygen'], [4.25, 5.9, 'Silicon grows as one crystal'], [6.1, 7.85, 'Slice it into mirrors'], [8.1, 10.75, 'Print it with light'], [11.1, 13.5, 'Layer on layer'], [14.5, 15.75, 'Now sand can do math']];

// the grain: how hot it is in °F, and how far it has risen
export const heat = (t) => t > 8 ? 70 : 70 + 3400 * smooth(0.9, 2.55, t) ** 1.4;
export const rise = (t) => t > 8 ? 0 : 2.0 * smooth(0.1, 2.3, t);
// how much crystal has been pulled out of the melt
export const pulled = (t) => 0.25 + 5.3 * (0.35 * clamp((t - 2.9) / 3.2) + 0.65 * smooth(2.9, 6.3, t));
// the disc steps under the light: slow, faster, very fast
export const FLASHES = [8, 8.5, 9, 9.25, 9.5, 9.75, ...Array.from({ length: 8 }, (_, i) => 10 + i / 16), ...Array.from({ length: 31 }, (_, i) => 10.5 + i / 62)];
export const printed = (t) => { let n = 0; while (n < FLASHES.length && FLASHES[n] <= t + 1e-6) n++; return n; };
export const flash = (t) => { const n = printed(t); return n ? Math.exp(-(t - FLASHES[n - 1]) * (t < 10 ? 9 : 4)) : 0; };

// the camera: time, then eye and the point it looks at, with a smooth line through them
const line = (keys, t) => {
  const n = keys.length; let i = 0; while (i < n - 2 && keys[i + 1][0] <= t) i++;
  const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(n - 1, i + 2)], h = c[0] - b[0], k = clamp((t - b[0]) / h);
  return b.slice(1).map((x, j) => { j++; const m = c[0] === a[0] ? 0 : h * (c[j] - a[j]) / (c[0] - a[0]), o = d[0] === b[0] ? 0 : h * (d[j] - b[j]) / (d[0] - b[0]); return x * (1 + 2 * k) * (1 - k) ** 2 + m * k * (1 - k) ** 2 + c[j] * k * k * (3 - 2 * k) + o * k * k * (k - 1); });
};
const SAND = [[-1.75, -5, 17, 27, 0, 0.4, 13], [-1.1, -2.6, 9.5, 20.5, 0.2, 0.3, 9], [-0.45, 0.5, 3.6, 10.2, 0.1, 0.9, 2], [0, 1.0, 1.75, 6.6, 0, 1.25, 0], [1.2, 0.5, 1.6, 5.9, 0, 2.05, 0], [2.1, 0.15, 2.2, 4.4, 0, 2.95, 0], [2.6, 0, 3.0, 2.0, 0, 3.08, 0]];
const PULL = [[2.5, 1.0, 1.5, 3.2, 0, 0.1, 0], [3.3, 2.2, 1.9, 5.6, 0, 0.6, 0], [4.6, 1.2, 2.5, 8.8, 0, 1.9, 0], [6.1, -0.9, 3.0, 11.2, 0, 2.75, 0]];
const CUT = [[6, 3.4, 1.0, 9.6, 0, 0, 0], [6.6, 2.2, 0.9, 9.0, 0, 0, 0], [7.3, 0.6, 0.35, 7.4, 0, 0, 0], [8, 0, 0, 6.2, 0, 0, 0]];
const LIGHT = [[8, 6.2, 3.4, 10.6, 0, 2.5, 0], [9.2, 4.4, 3.0, 10.4, 0, 2.2, 0], [10.3, 2.0, 3.0, 8.2, 0, 1.2, 0], [11, 0.2, 1.5, 1.6, 0, 0, 0]];
const TOWN = [[11, 2.0, 2.6, 10.2, -1.5, 1.2, 0], [12, -1.5, 4.4, 14, -0.5, 1.2, 0], [13, -5.5, 9.0, 19, 0, 0.6, 0], [13.7, -6.5, 17, 25, 0, 0, 0], [14.3, -6, 33, 36, 0, 0, 0]];
export function camera(t) { // which place, and from where
  if (t >= CHIP) return ['sand', line(SAND, t - LOOP)];
  if (t < MELT) return ['sand', line(SAND, t)];
  if (t < SLICE) return ['pull', line(PULL, t)];
  if (t < PRINT) return ['cut', line(CUT, t)];
  if (t < CITY) return ['light', line(LIGHT, t)];
  return ['town', line(TOWN, t)];
}
// a white moment where one place turns into the next
export const white = (t) => Math.max(smooth(2.3, 2.5, t) * (t < 2.5) + (t >= 2.5) * Math.exp(-(t - 2.5) * 5), (t >= 6) * Math.exp(-(t - 6) * 14) * 0.2, smooth(7.75, 8, t) * (t < 8) * 0.45 + (t >= 8) * Math.exp(-(t - 8) * 10) * 0.45, smooth(10.75, 11, t) * (t < 11) + (t >= 11) * Math.exp(-(t - 11) * 13), (smooth(14.0, 14.25, t) * (t < 14.25) + (t >= 14.25) * Math.exp(-(t - 14.25) * 9)) * 0.7) ;
// which chapter of the code is at work, as a place in the list
const TIMES = [0, 2.5, 4.25, 6, 8, 11, LOOP];
export const place = (t) => { let i = TIMES.length - 2; while (TIMES[i] > t) i--; return i + (t - TIMES[i]) / (TIMES[i + 1] - TIMES[i]); };
