// When things happen in the 12.8 second loop, for the page and for the video, and what a name grows.
export const LOOP = 12.8, HALF = LOOP / 2; // two flowers, one for each half
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// colours: heart, petal, edge, and the lamp inside
const COLOURS = [
  [[1, .42, .08], [.92, .07, .075], [1, .36, .27], [1.9, .80, .22]], // coral
  [[.20, .75, 1], [.012, .085, .62], [.10, .42, 1], [.16, 1.3, 2.1]], // ice blue
  [[1, .55, .25], [.85, .04, .17], [1, .36, .48], [1.9, .55, .50]], // rose
  [[1, .22, .02], [1, .38, .02], [1, .72, .16], [1.9, .85, .20]], // gold
  [[1, .70, .22], [.95, .52, .38], [.95, .82, .74], [1.7, 1, .50]], // cream
  [[.30, .02, .03], [.72, .02, .035], [1, .20, .13], [2, .45, .20]], // crimson
  [[.80, 1, .25], [.015, .34, .26], [.28, .85, .58], [.40, 1.8, 1.0]], // jade
];

// everything about a flower comes from the letters of its name
export function traits(name, night) {
  // @show name
  // a name decides what kind of flower grows
  let n = 7;
  for (const letter of name.toLowerCase())
    n = (n * 31 + letter.codePointAt(0)) % 9973;
  const pick = (k) => ((n * k) % 97) / 97;
  const petals = 46 + Math.round(44 * pick(13));
  const frill = 0.04 + 0.13 * pick(29);
  const point = pick(41) ** 2;
  const wide = 0.95 + 0.3 * pick(53);
  // @end
  return { colour: COLOURS[n % COLOURS.length], shape: [petals, frill, point, wide], seed: n, night };
}
// with no name yet: a coral one in the evening sun, then an ice blue one at night
export const pair = (name) => name ? [traits(name, 0), traits(name, 1)]
  : [{ colour: COLOURS[0], shape: [78, 0.15, 0.06, 1.12], seed: 5, night: 0 }, { colour: COLOURS[1], shape: [64, 0.09, 0.45, 1.12], seed: 40, night: 1 }];

// the beats that the flower breathes to
const BEATS = [0.6, 1.0, 1.6, 2.2, 2.7, 3.2, 3.6];
export const hit = (s) => BEATS.reduce((sum, b) => sum + (s < b ? 0 : Math.exp(-7 * (s - b)) * (1 - Math.exp(-60 * (s - b)))), 0);

// one flower's life; s is the time since it opened
const spring = (s) => 1 - Math.exp(-3.1 * s) * (Math.cos(3.7 * s) + 0.35 * Math.sin(3.7 * s));
export function life(t, half) {
  let s = (t - half * HALF + LOOP) % LOOP; if (s > LOOP - 1.75) s -= LOOP;
  return { s, here: s < 7.3, open: s < 0 ? 0.13 + 0.05 * smooth(-0.5, 0, s) - 0.05 * smooth(-0.14, 0, s) : 0.13 + 0.85 * spring(s) + 0.012 * s + 0.022 * hit(s), leave: clamp((s - 4.05) / 2.6) ** 1.35, arrive: s < 0 ? clamp((s + 1.75) / 1.6) : 1 };
}
// how near the camera goes to the heart of the flower while it is open: 0 to 1
export const near = (s) => smooth(0.4, 3.5, s) * (1 - smooth(3.7, 5.1, s));
// which chapter of the code is at work, as a place in the list: 0 to 6
export const place = (t) => { const at = [[0, 0], [2.7, 1], [4.2, 2], [6.4, 3], [9, 4], [10.7, 5], [LOOP, 6]]; for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return at[i - 1][1] + (t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]); return 0; };
