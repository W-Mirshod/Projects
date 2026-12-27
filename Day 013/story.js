// When things happen in the 12.8 second loop, for the page and for the video. 112.5 beats a minute, 6 bars.
export const LOOP = 12.8, BEAT = 8 / 15, STREET = 64, TAU = Math.PI * 2;
export const DIVE = 6.4; // the moment the camera goes through the puddle: bar 4, beat 1
const clamp = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const bell = (t, at, w) => { const d = Math.abs(t - at), x = Math.min(d, LOOP - d) / w; return Math.exp(-x * x); };

// a clock that can slow down: add up a speed over the loop, then stretch it to end exactly on "whole"
function clock(speed, whole) {
  const n = 3072, sum = [0]; for (let i = 0; i < n; i++) sum.push(sum[i] + speed(((i + 0.5) / n) * LOOP));
  return (t) => { const k = Math.floor(t / LOOP), x = ((t / LOOP) - k) * n, i = Math.min(n - 1, Math.floor(x)); return (k + (sum[i] + (sum[i + 1] - sum[i]) * (x - i)) / sum[n]) * whole; };
}
// how far down the street the camera is, in meters: it floats at the water, then shoots out
export const along = clock((t) => 1 - 0.66 * bell(t, DIVE - 0.1, 0.85) + 0.55 * bell(t, DIVE + 1.75, 0.8), STREET);
// the time the rain lives in: almost stopped at the water, 0 to 1 in a loop
export const rainRate = (t) => 1 - 0.93 * bell(t, DIVE - 0.02, 0.62);
export const rain = clock(rainRate, 1);
export const rainNow = (t) => (rain(t + 0.004) - rain(t - 0.004)) / 0.008 * LOOP;

// @show dive
// down to the puddle, through it, and up
// into the street that was its reflection
export function height(t) {
  const d = t - 6.4, side = d < 0 ? 1 : -1;
  const low = 1 - Math.exp(-d * d * 0.55);
  const climb = Math.sin(Math.PI * t / 6.4) ** 2;
  return side * low * (0.85 + 2.2 * climb)
    - 0.16 * d * Math.exp(-d * d * 2.);
}
export function roll(t) {
  const k = clamp((t - 4.55) / 3.7);
  return Math.PI * k * k * k * (k * (6 * k - 15) + 10);
}
// @end

// how bright each part of each sign is
export function power(kind, t, at) {
  const step = Math.floor(t / BEAT + 1e-4), kick = 1 + 0.16 * Math.exp(-((t % BEAT) / 0.13)), [a, b, c] = at;
  if (kind === 'pose') { const every = c || 1, n = Math.floor(t / (BEAT * every) + 1e-4), inside = t - n * BEAT * every; return Math.floor(n % b) === a ? 1.12 * (0.55 + 0.45 * smooth(0, 0.05, inside)) : 0.34 * Math.exp(-inside / 0.07) * (((n - 1 + b) % b) === a ? 1 : 0); }
  if (kind === 'chase') { const x = ((t / BEAT * (c || 2) - a) % b + b) % b; return 0.28 + 1.0 * Math.exp(-x * 1.1); }
  if (kind === 'gate') { const x = ((t / BEAT * 2 - a) % 5 + 5) % 5, d = t - DIVE; return (0.62 + 0.75 * Math.exp(-x * 1.25)) * (1 + 1.1 * (d > 0 ? Math.exp(-d * 2.2) : 0)) * (1 - 0.5 * bell(t, DIVE - 0.28, 0.22)); }
  if (kind === 'sick') { const f = Math.sin(step * 12.9898 + a * 78.2) * 43758.5; return (f - Math.floor(f)) < 0.22 ? (Math.floor(t * 30) % 3 ? 0.9 : 0.25) : kick; }
  return kick;
}
// which chapter of the code is at work, as a place in the list
export const place = (t) => { const at = [[0, 0], [2.1, 1], [4.2, 2], [7.4, 3], [9.4, 4], [11.2, 5], [LOOP, 6]]; for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return at[i - 1][1] + (t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]); return 0; };
