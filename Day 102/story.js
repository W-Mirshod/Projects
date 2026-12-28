// the film: 16 seconds, 8 bars, and it ends where it starts
export const LOOP = 16;
export const wrap = (t) => ((t % LOOP) + LOOP) % LOOP;
export const ease = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
// smooth way through a list of [time, number, number...]
export const through = (list, t) => { let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const a = list[i], b = list[i + 1], p = list[i - 1] ?? a, n = list[i + 2] ?? b, h = b[0] - a[0], k = Math.min(1, Math.max(0, (t - a[0]) / h)), k2 = k * k, k3 = k2 * k; return a.slice(1).map((x, j) => { j++; const m0 = p === a ? 0 : (b[j] - p[j]) / (b[0] - p[0]) * h, m1 = n === b ? 0 : (n[j] - a[j]) / (n[0] - a[0]) * h; return (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * b[j] + (k3 - k2) * m1; }); };

// the life of a planet, one moment at a time
export function world(t) {
  const swell = mix(0.31, 0.62, ease(1.9, 2.7, t)) + 0.38 * ease(2.5, 4.7, t);
  return {
    ball: swell,
    heat: 1.12 - 0.30 * ease(2.3, 3.5, t) - 0.42 * ease(3.4, 6.2, t) - 0.40 * ease(6.4, 9.0, t),
    relief: ease(2.8, 6.0, t),
    air: ease(4.6, 9.4, t),
    sea: ease(5.7, 8.5, t) ** 0.7,
    cover: ease(4.8, 9.0, t),
    life: 1.7 * ease(7.3, 12.8, t),
  };
}
// the four parts of the shell story: how far the crack has run, how wide it stands, how far the pieces flew
export const crack = (t) => t < 8 ? 0.25 + 3.4 * (1 - Math.exp(-t * 1.5)) : 0;
export const gape = (t) => t < 8 ? 0.012 * ease(0, 0.12, t) + 0.055 * ease(0.2, 1.95, t) : 0;
export const burst = (t) => t < 2 || t > 8 ? 0 : 0.75 * (1 - Math.exp(-(t - 2) * 5)) + 0.75 * (t - 2);
export const ember = (t) => { const s = t > 8 ? t - 16 : t; return 0.55 + 0.25 * Math.sin(s * Math.PI) ** 2 + (s > 0 ? 0.9 * Math.exp(-s * 5) + 0.8 * ease(0.5, 2, s) : 0); };
export const words = [[0, 2.0, 'What if a planet', 'grew from a seed?']];
export const place = (t) => through([[0, 0.02], [2, 0.7], [2.8, 1], [5.2, 1.85], [5.8, 2], [7.4, 2.85], [7.9, 3], [9.9, 3.85], [10.3, 4], [12.0, 4.85], [12.4, 5], [15.2, 5.9], [16, 6.02]], wrap(t))[0];
export const power = (t) => 0.25 + 0.75 * Math.max(Math.exp(-t * 3), t < 2 ? ease(0.6, 2, t) : Math.exp(-(t - 2) * 0.9), 0.8 * ease(11.4, 12, t) * (1 - ease(13, 15, t)));
