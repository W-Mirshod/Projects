// The space station and the small satellites, put together from boxes, drums and dishes. In meters.
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
// every corner: place, direction, spot on the face in meters, what it is made of, and how much it turns with the wings
function kit() {
  const out = []; let part = 0;
  const put = (p, n, u, m) => out.push(...p, ...n, ...u, m, part);
  const quad = (a, b, c, d, n, w, h, m) => { put(a, n, [0, 0], m); put(b, n, [w, 0], m); put(c, n, [w, h], m); put(a, n, [0, 0], m); put(c, n, [w, h], m); put(d, n, [0, h], m); };
  const box = (c, s, m, ax = [1, 0, 0], ay = [0, 1, 0]) => {
    const az = cross(ax, ay), at = (i, j, k) => [0, 1, 2].map((q) => c[q] + ax[q] * s[0] / 2 * i + ay[q] * s[1] / 2 * j + az[q] * s[2] / 2 * k);
    for (const g of [1, -1]) {
      quad(at(g, -1, -1), at(g, 1, -1), at(g, 1, 1), at(g, -1, 1), ax.map((x) => x * g), s[1], s[2], m);
      quad(at(-1, g, -1), at(1, g, -1), at(1, g, 1), at(-1, g, 1), ay.map((x) => x * g), s[0], s[2], m);
      quad(at(-1, -1, g), at(1, -1, g), at(1, 1, g), at(-1, 1, g), az.map((x) => x * g), s[0], s[1], m);
    }
  };
  const beam = (a, b, w, m) => { const d = b.map((x, i) => x - a[i]), l = Math.hypot(...d), ax = unit(d), ay = unit(cross(Math.abs(ax[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], ax)); box(a.map((x, i) => (x + b[i]) / 2), [l, w, w], m, ax, ay); };
  // a drum along a line, with a radius for each ring: also cones, domes and dishes
  const drum = (a, dir, rings, m, sides = 24) => {
    const z = unit(dir), x = unit(cross(Math.abs(z[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], z)), y = cross(z, x);
    for (let r = 0; r < rings.length - 1; r++) { const [h0, r0] = rings[r], [h1, r1] = rings[r + 1], tilt = [h1 - h0, r0 - r1], tl = Math.hypot(...tilt) || 1;
      for (let i = 0; i < sides; i++) { const pt = (k, h, q) => { const g = k / sides * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); return [[0, 1, 2].map((j) => a[j] + z[j] * h + (x[j] * c + y[j] * s) * q), [0, 1, 2].map((j) => ((x[j] * c + y[j] * s) * tilt[0] + z[j] * tilt[1]) / tl), [g * Math.max(r0, r1), h]]; };
        const A = pt(i, h0, r0), B = pt(i + 1, h0, r0), C = pt(i + 1, h1, r1), E = pt(i, h1, r1); for (const q of [A, B, C, A, C, E]) put(q[0], q[1], q[2], m); } }
  };
  return { box, beam, drum, out, turn: (n) => { part = n; } };
}
export const SKIN = 0, CELL = 1, FRAME = 2, WHITE = 3, GOLD = 4, DARK = 5, GLASS = 6;
const can = (l, r, k = 0.35) => [[0, 0], [0, r * 0.62], [k, r], [l - k, r], [l, r * 0.62], [l, 0]];

export function station() { // x: along the long truss, y: the way it flies, z: away from the Earth
  const { box, beam, drum, out, turn } = kit();
  // the truss: four long rails, ladders and braces
  const w = 2.1, half = 48, step = 3;
  for (const j of [-1, 1]) for (const k of [-1, 1]) beam([-half, j * w, 5 + k * w], [half, j * w, 5 + k * w], 0.24, FRAME);
  for (let x = -half, i = 0; x <= half; x += step, i++) {
    for (const j of [-1, 1]) { beam([x, j * w, 5 - w], [x, j * w, 5 + w], 0.16, FRAME); beam([x, -w, 5 + j * w], [x, w, 5 + j * w], 0.16, FRAME); if (x < half) { beam([x, j * w, 5 + (i % 2 ? w : -w)], [x + step, j * w, 5 + (i % 2 ? -w : w)], 0.12, FRAME); beam([x, i % 2 ? w : -w, 5 + j * w], [x + step, i % 2 ? -w : w, 5 + j * w], 0.12, FRAME); } }
    if (i % 3 === 1 && x < half - 2) box([x + 1.5, 0, 5], [2.0, 2.6, 2.4], i % 2 ? WHITE : GOLD);
  }
  // eight pairs of wings that follow the sun, turning round the truss
  for (const x of [-46, -31.5, 31.5, 46]) { turn(0); drum([x, 0, 5], [Math.sign(x), 0, 0], [[-1.6, 0], [-1.6, 2.5], [1.6, 2.5], [1.6, 0]], WHITE, 20); turn(1);
    for (const g of [-1, 1]) { beam([x, g * 1.5, 0], [x, g * 38, 0], 0.42, FRAME); for (const q of [-1, 1]) box([x + q * 3.15, g * 21.5, 0], [5.1, 32.5, 0.06], CELL); box([x, g * 4.6, 0], [11.6, 0.7, 0.5], WHITE); box([x, g * 38.1, 0], [11.6, 0.5, 0.35], WHITE); } }
  turn(0);
  // the big white radiators
  for (const x of [-15, 15]) for (let q = -1; q <= 1; q++) for (let k = 0; k < 7; k++) box([x + q * 3.7, -4.6 - k * 2.75, 5.4 + (k % 2 ? 0.22 : -0.22)], [3.35, 2.6, 0.10], WHITE);
  for (const x of [-38.5, 38.5]) for (let k = 0; k < 6; k++) box([x, 0, 1.2 - k * 2.0], [3.2, 0.10, 1.86], WHITE);
  // where people live: a row of drums under the truss
  const row = [[-26, 8.4, 2.05], [-17.2, 12.4, 2.15], [-4.4, 5.6, 2.2], [1.6, 8.6, 2.2], [10.6, 7.2, 2.2]];
  for (const [y, l, r] of row) { drum([0, y, 0], [0, 1, 0], can(l, r), SKIN); drum([0, y + l - 0.2, 0], [0, 1, 0], [[0, 1.2], [0.7, 1.2]], DARK, 18); drum([0, y + l * 0.33, 0], [0, 1, 0], [[0, r + 0.09], [0.22, r + 0.09]], WHITE); drum([0, y + l * 0.7, 0], [0, 1, 0], [[0, r + 0.09], [0.22, r + 0.09]], WHITE); }
  for (const [at, dir, l, r] of [[[2, 14.4, 0], [1, 0, 0], 11, 2.2], [[-2, 14.4, 0], [-1, 0, 0], 7, 2.2], [[2.2, -1.4, 0], [1, 0, 0], 6.4, 2.1], [[-2.2, -1.4, 0], [-1, 0, 0], 6.6, 2.1], [[0, 5, -2], [0, 0, -1], 5.4, 2.0], [[0, -22, -2], [0, 0, -1], 7.6, 1.5], [[0, -8, 2], [0, 0, 1], 4.0, 1.4], [[-9, 14.4, 0], [0, 0, 1], 0.1, 0.1]]) { drum(at, dir, can(l, r), SKIN); const e = at.map((v, i) => v + dir[i] * l); drum(e, dir, [[-0.2, 1.1], [0.5, 1.1], [0.5, 0]], DARK, 18); }
  // visiting ships
  drum([0, 5, -7.6], [0, 0, -1], [[0, 0.8], [0.7, 1.4], [2.6, 1.95], [2.8, 2.0], [6.2, 2.0], [6.2, 0]], WHITE); drum([0, -22, -9.8], [0, 0, -1], [[0, 0.6], [1.6, 1.1], [3.4, 1.35], [6.4, 1.35], [6.8, 1.0], [6.8, 0]], GOLD);
  for (const g of [-1, 1]) box([g * 4.6, -22, -14.8], [6, 1.6, 0.06], CELL);
  drum([0, 17.8, 0], [0, 1, 0], [[0, 0.9], [0.8, 1.5], [2.9, 2.0], [6.4, 2.0], [6.4, 0]], WHITE);
  for (const g of [-1, 1]) { beam([g * 2, -20, 0], [g * 13.5, -20, 0], 0.22, FRAME); box([g * 8.4, -20, 0], [9.6, 3.0, 0.06], CELL); }
  // the robot arm, dishes and small boxes
  beam([4, 2, 7.6], [9, 6, 14], 0.42, WHITE); beam([9, 6, 14], [16, 3, 9.6], 0.42, WHITE); drum([4, 2, 7], [0, 0, 1], [[0, 0.6], [0.9, 0.6], [0.9, 0]], WHITE, 14); drum([8.7, 5.7, 13.4], [0, 0, 1], [[0, 0], [0, 0.55], [1.1, 0.55], [1.1, 0]], WHITE, 14);
  for (const [x, y] of [[-7, 1], [21, -1]]) { beam([x, y, 7], [x, y, 10.4], 0.14, FRAME); drum([x, y, 10.4], [0.4, 0.3, 1], [[0, 0.1], [0.25, 0.8], [0.6, 1.3]], WHITE, 20); }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, y = -25 + i * 1.65; box([2.25 * Math.cos(a), y, 2.25 * Math.sin(a)], [0.7, 0.8, 0.7], i % 3 ? WHITE : GOLD, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0]); }
  return new Float32Array(out);
}
export function small(kind) { // one long side is 1. z looks down at the Earth, x carries the wings
  const { box, beam, drum, out } = kit();
  if (kind === 0) { box([-0.17, 0, 0], [0.22, 0.13, 0.035], WHITE); box([0.24, 0, 0.02], [0.56, 0.20, 0.008], CELL); return new Float32Array(out); }
  box([0, 0, 0], [0.17, 0.15, 0.20], GOLD); beam([-0.5, 0, 0], [0.5, 0, 0], 0.012, FRAME);
  for (const g of [-1, 1]) for (let i = 0; i < 3; i++) box([g * (0.185 + i * 0.13), 0, 0], [0.12, kind === 1 ? 0.17 : 0.15, 0.006], CELL);
  if (kind === 1) { box([0, 0, 0.115], [0.15, 0.13, 0.02], WHITE); for (let i = 0; i < 9; i++) drum([(i % 3 - 1) * 0.045, (Math.floor(i / 3) - 1) * 0.04, 0.12], [0, 0, 1], [[0, 0.015], [0.07, 0.007], [0.07, 0]], GOLD, 6); }
  else for (const g of [-1, 1]) { beam([0, g * 0.07, 0.06], [0, g * 0.15, 0.10], 0.012, FRAME); drum([0, g * 0.16, 0.09], [0, g * 0.25, 1], [[0, 0.004], [0.012, 0.055], [0.04, 0.095]], WHITE, 14); }
  return new Float32Array(out);
}
