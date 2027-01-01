// When things happen in the 16 second loop, and where every satellite is.
// One unit is the radius of the Earth, 3,959 miles. Time in orbit is counted in minutes.
export const LOOP = 16, MILE = 1 / 3959;
const clamp = (x) => Math.min(1, Math.max(0, x)), D = Math.PI / 180;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// the hits: a new layer lands on each one
export const HITS = [0, 2.667, 5.333, 8, 10.667], FULL = 13.333, BACK = 14.0;

// @show film
// the last two seconds run backwards,
// so the end is also the start
export function film(t) {
  t = t % LOOP;
  if (t < BACK) return t;
  const k = (t - BACK) / (LOOP - BACK);
  return BACK * (1 - ease(k));
}
// @end

const ease = (k) => k * k * k * (k * (6 * k - 15) + 10);
// a smooth line through a list of [second, value], never overshooting
function through(list, t) {
  let i = 0; while (i < list.length - 2 && t >= list[i + 1][0]) i++;
  const slope = (j) => { if (j === 0 || j === list.length - 1) return 0; const a = (list[j][1] - list[j - 1][1]) / (list[j][0] - list[j - 1][0]), b = (list[j + 1][1] - list[j][1]) / (list[j + 1][0] - list[j][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = list[i + 1][0] - list[i][0], u = clamp((t - list[i][0]) / h), a = list[i][1], d = list[i + 1][1] - a, m = slope(i) * h, n = slope(i + 1) * h;
  return a + u * m + u * u * (3 * d - 2 * m - n) + u * u * u * (m + n - 2 * d);
}
// minutes that have passed in orbit
const CLOCK = [[0, 0], [2.2, 0.5], [5.333, 9], [8, 22], [10.667, 40], [14.2, 72]];
export const minutes = (s) => through(CLOCK, s);

// the camera: how far from what it looks at, in Earth radii (as a power of ten)
const FAR = [[0, -4.63], [1.5, -4.56], [2.15, -4.0], [2.75, -0.95], [3.6, -0.36], [4.7, 0.06], [5.7, 0.33], [7.8, 0.45], [8.7, 0.72], [10.2, 0.84], [11.1, 0.99], [14, 1.02]];
const AIM = [[0, 0], [3.3, 0], [5.9, 1], [14, 1]]; // 0: at the station, 1: at the middle of the Earth
const LAT = [[0, 0], [5.0, 24], [8, 17], [10.5, 8.5], [14, 7.5]], LON = [[0, -100], [5.0, -92], [8, -82], [10.667, -72], [14, -58]], WIDE = [[0, 50], [2.6, 58], [5, 48], [8, 50], [14, 47]];
export const view = (s) => ({ far: 10 ** through(FAR, s), aim: through(AIM, s), lat: through(LAT, s) * D, lon: through(LON, s) * D, fov: through(WIDE, s) * D, turn: smooth(2.3, 5.0, s) });

// @show layers
export const LAYERS = [
  // satellites, miles up
  { many: 1, up: [250, 250] },
  { many: 11157, up: [300, 350] },
  { many: 5048, up: [350, 1240] },
  { many: 195, up: [5000, 14400] },
  { many: 600, up: [22236, 24800] },
]; // working satellites, December 2026
// @end

// every orbit: [size, tilt, twist, start], and [stretch, layer, chance, minutes late]
export function orbits() {
  let seed = 97; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, out = [];
  const add = (km, tilt, node, at, layer, e = 0) => out.push((6371 + km) / 6371, tilt * D, node * D, at * D, e, layer, rnd(), 0);
  // whole walls of satellites: planes spread round the Earth, each with its own string of lights
  const wall = (many, km, tilt, planes, layer, slack = 0.3, wide = 360) => { for (let i = 0; i < many; i++) { const p = i % planes, n = Math.floor(i / planes), each = Math.ceil(many / planes); add(km + (rnd() - 0.5) * 10, tilt + (rnd() - 0.5) * 0.12, p / planes * wide + (rnd() - 0.5) * slack, n / each * 360 + p / planes * 360 * 7 / each + (rnd() - 0.5) * slack * 3, layer); } };
  wall(4400, 482, 53.05, 72, 1); wall(3300, 535, 43, 72, 1); wall(2150, 555, 53.2, 72, 1); wall(620, 562, 70, 36, 1); wall(687, 548, 97.6, 10, 1);
  wall(683, 1200, 87.9, 12, 2, 0.3, 180); wall(451, 630, 51.9, 34, 2); wall(275, 1060, 89, 18, 2, 1, 180); wall(267, 1145, 86.5, 14, 2, 1, 180); wall(80, 780, 86.4, 6, 2, 0.2, 180); wall(36, 1414, 52, 8, 2);
  while (out.length / 8 < 11157 + 5048) { const sun = rnd() < 0.74; add(560 + 300 * rnd() ** 1.6, sun ? 97.4 + 1.2 * rnd() : [45, 53, 65, 74, 82, 35][Math.floor(rnd() * 6)] + rnd() * 2, sun ? [22, 157, 337, 202, 270][Math.floor(rnd() * 5)] + (rnd() - 0.5) * 40 : rnd() * 360, rnd() * 360, 2); }
  wall(40, 20200, 55, 6, 3, 3); wall(32, 23222, 56, 3, 3, 2); wall(27, 19100, 64.8, 3, 3, 2); wall(28, 21528, 55, 3, 3, 2); wall(30, 8062, 0.05, 1, 3, 4);
  while (out.length / 8 < 11157 + 5048 + 195) add(8200 + 9000 * rnd(), rnd() < 0.5 ? 70 : 56, rnd() * 360, rnd() * 360, 3);
  for (let i = 0; i < 554; i++) add(35786 + (rnd() - 0.5) * 60, rnd() < 0.72 ? 0.05 * rnd() : 7 * rnd(), 60 + 60 * rnd(), rnd() * 360, 4);
  for (let i = 0; i < 46; i++) add(20180, 63.4, i * 360 / 46 * 7, rnd() * 360, 4, 0.72); // long loops far over the north
  return new Float32Array(out);
}
// the space station is on this one
export const HOME = { size: (6371 + 408) / 6371, tilt: 51.6 * D, node: -109 * D, at: 35.4 * D };
export const TURN = 0.07446; // how fast something circles right at the ground: radians a minute
export const SPIN = 2 * Math.PI / 1436.07; // and the Earth itself
export function where(o, min) { // the same sum as in the shader
  const a = o.at + TURN / o.size ** 1.5 * min, x = Math.cos(a), y = Math.sin(a) * Math.cos(o.tilt), z = Math.sin(a) * Math.sin(o.tilt), c = Math.cos(o.node), s = Math.sin(o.node);
  return [o.size * (x * c - y * s), o.size * (x * s + y * c), o.size * z];
}
// how far each layer has risen, 0 to 1, and how hard it has just landed
export const risen = (s) => HITS.map((h, k) => (k ? smooth(h - 0.28, h + 0.9, s) : 1));
export const landed = (t) => HITS.map((h) => (t >= h && t < BACK ? Math.exp(-(t - h) * 2.6) * smooth(BACK, BACK - 0.3, t) : 0));
export const full = (t) => (t < BACK + 0.6 && t > FULL - 0.02 ? smooth(FULL - 0.02, FULL + 0.05, t) * Math.exp(-Math.max(0, t - FULL) * 3) * smooth(BACK + 0.6, BACK, t) : 0);

// the number of satellites on screen
export function count(t) {
  const s = film(t); let n = 1; for (let k = 1; k < 5; k++) n += LAYERS[k].many * smooth(HITS[k] - 0.1, HITS[k] + 0.75, s); return Math.round(n);
}

// which piece of the code is at work, as a place in the list
export const SHOWN = [['story.js', 'layers'], ['shaders.js', 'fly'], ['shaders.js', 'rise'], ['shaders.js', 'glass'], ['shaders.js', 'light'], ['story.js', 'film']];
export const pieces = (texts) => SHOWN.map(([file, name]) => { const all = texts[file].split('\n'), a = all.findIndex((l) => l.trim() === `// @show ${name}`), b = all.findIndex((l, i) => i > a && l.trim() === '// @end'), part = all.slice(a + 1, b), cut = Math.min(...part.filter((l) => l.trim()).map((l) => l.search(/\S/))); return part.map((l) => l.slice(cut)); });
export const place = (t) => { const at = [[0, 0], [2.6, 1], [5.27, 2], [7.95, 3], [10.6, 4], [13.8, 5], [LOOP, 6]]; for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return at[i - 1][1] + (t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]); return 0; };
// the words: from, to, big, small
export const WORDS = [
  [0.0, 2.5, 'Everything above you', 'the space station, 250 miles up'],
  [2.72, 5.17, '+ 11,157 for internet', 'one network, 300 to 350 miles up'],
  [5.38, 7.84, '+ 5,048 for all the rest', 'weather, maps, calls, under 1,240 miles'],
  [8.05, 10.5, '+ 195, with GPS', 'most about 12,500 miles up'],
  [10.72, 13.2, '+ 600 far, far out', 'most stay over one spot, 22,236 miles up'],
  [13.38, 14.5, '17,001 working satellites', 'one light for each'],
];
