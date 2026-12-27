// The street: 64 meters of buildings, pipes, shops and signs, worked out once from a few random numbers.
import { STREET, DIVE, along } from './story.js';
import { GLYPHS, LETTERS, PICTURES, arc, bend } from './neon.js';

// what a box is made of
export const WALL = 0, METAL = 1, WINDOW = 2, SHOP = 3, COOLER = 4, BOARD = 5, LIGHTBOX = 6, CLOTH = 7, SCREEN = 8, VENDING = 9, SHUTTER = 10;

const GATE = along(DIVE) + 5.2;
export function buildStreet(look, name = '') {
  let seed = 1313; const rnd = (a = 1, b) => { seed = (seed * 48271) % 2147483647; const x = seed / 2147483647; return b === undefined ? x * a : a + (b - a) * x; }, pick = (l) => l[Math.floor(rnd() * l.length)];
  const boxes = [], tubes = [], groups = [], lamps = [], C = look.neon;
  const box = (x, y, z, hx, hy, hz, mat, color = [1, 1, 1], slant = 0) => boxes.push(x, y, z, mat, hx, hy, hz, rnd(), ...color, slant);
  const group = (...g) => { const k = groups.findIndex((o) => JSON.stringify(o) === JSON.stringify(g)); return k < 0 ? groups.push(g) - 1 : k; };
  // one bent tube, as short straight pieces; g below 0 is a cable, not a light
  const tube = (points, r, color, g = -1, own = 0) => { for (let i = 1; i < points.length; i++) tubes.push(...points[i - 1], g, ...points[i], r, ...color, own); };
  const lamp = (x, y, z, color, bright, g) => lamps.push({ at: [x, y, z], color: color.map((c) => c * bright), g });
  const steady = () => group('on', 0, 1, 0);

  // lines drawn flat (x to the right, y up) and put on a board that faces the camera or the street
  const hang = (lines, x, y, z, k, color, g, face = 0, r = 0.022, own = 0) => { for (const l of lines) tube(l.map(([a, b]) => face ? [x, y + b * k, z - face * a * k] : [x + a * k, y + b * k, z]), r, color, g, own); };
  const stand = (x, y, z, up = 0.4) => { box(x, y, z + 0.07, 0.012, 0.012, 0.06, METAL); };

  // a tall sign that sticks out over the street
  function blade(side, z, y, h, w, color, kind) {
    const wall = side * 4.1, x = wall - side * (w / 2 + 0.28), n = Math.max(2, Math.round((h - 0.3) / (w * 0.98))), step = (h - 0.36) / n, k = Math.min(w * 0.60, step * 0.74), g = kind === 'sick' ? group('sick', lamps.length, 1, 0) : steady(), light = kind === 'light';
    box(x, y, z, w / 2, h / 2, 0.11, light ? LIGHTBOX : BOARD, light ? color : look.board);
    for (const q of [-1, 1]) box(wall - side * 0.14, y + q * h * 0.36, z, 0.16, 0.03, 0.03, METAL);
    if (light) { box(x, y + h / 2 + 0.03, z, w / 2 + 0.04, 0.035, 0.15, METAL); box(x, y - h / 2 - 0.03, z, w / 2 + 0.04, 0.035, 0.15, METAL); }
    for (let i = 0; i < n; i++) { const l = pick(GLYPHS), top = y + h / 2 - 0.18 - step * (i + 0.5) - k / 2; hang(l, x - k / 2, top, z - 0.17, k, light ? [0.02, 0.015, 0.02] : color, light ? -1 : g, 0, light ? 0.034 * w : 0.024 + 0.012 * (w > 1)); }
    if (!light) { const a = w / 2 - 0.07, b = h / 2 - 0.07, c = 0.12; hang([[...arc(a - c, b - c, c, 0, 90, 3), ...arc(-a + c, b - c, c, 90, 180, 3), ...arc(-a + c, -b + c, c, 180, 270, 3), ...arc(a - c, -b + c, c, 270, 360, 3), [a, b - c]]], x, y, z - 0.15, 1, pick(C), g, 0, 0.014); }
    for (let i = 0, m = h > 3 ? 2 : 1; i < m; i++) lamp(x - side * 0.1, y + (m > 1 ? (i - 0.5) * h * 0.5 : 0), z - 0.55, color, (light ? 1.1 : 1.0) * h * 0.55 / m, g);
  }
  // a picture whose parts take turns
  function picture(what, x, y, z, k, colors, bright, r = 0.03) {
    let total = 0; for (const [kind, a, n, c, lines] of PICTURES[what]) { const g = group(kind, a, n, what === 'crane' ? 1 : 1); hang(lines, x, y, z, k, colors[c], g, 0, r); total++; if (kind === 'pose' || a === 0) if (total < 7) { const mid = lines.flat(), cx = mid.reduce((s, p) => s + p[0], 0) / mid.length, cy = mid.reduce((s, p) => s + p[1], 0) / mid.length; if (lines.flat().length > 14) lamp(x + cx * k, y + cy * k, z - 0.5, colors[c], bright * (kind === 'pose' ? 1.1 : 0.8), g); } }
  }

  // --- the houses, side by side
  for (const side of [-1, 1]) {
    let z = 0; const cuts = side < 0 ? [7, 6, 8.5, 5.5, 7, 9, 6, 8, 7] : [5.5, 8, 6.5, 7.5, 9, 5.5, 8, 6.5, 7.5];
    cuts.forEach((wide, n) => {
      const mid = z + wide / 2, back = 4.1 + pick([0, 0, 0.35, 0.7]), high = rnd(15, 34), tone = pick(look.walls).map((c) => c * rnd(0.75, 1.2)), X = (d) => side * (back - d), floor = 3.05;
      box(side * (back + 3), high / 2, mid, 3, high / 2, wide / 2 - 0.02, WALL, tone);
      if (rnd() < 0.6) box(side * (back + 4.5), high + 6, mid, 2.8, 7, wide / 2 - 0.9, WALL, tone.map((c) => c * 0.8));
      // the shop at the bottom
      const kind = pick([SHOP, SHOP, SHOP, SHUTTER]), glow = pick(look.shops);
      box(X(0.02), 1.42, mid, 0.05, 1.32, wide / 2 - 0.55, kind, glow); box(X(0.12), 2.86, mid, 0.22, 0.14, wide / 2 - 0.2, METAL, tone);
      for (const q of [-1, 1]) box(X(0.08), 1.45, mid + q * (wide / 2 - 0.35), 0.16, 1.45, 0.16, WALL, tone.map((c) => c * 0.8));
      if (kind === SHOP) { lamp(X(0.9), 1.5, mid, glow, 0.75, steady()); for (let i = 1; i < 3; i++) box(X(0.08), 1.42, mid - wide / 2 + 0.55 + i * (wide - 1.1) / 3, 0.05, 1.32, 0.035, METAL); }
      if (rnd() < 0.62) { const c = pick(look.cloth), out = rnd(0.45, 0.7); box(X(out), 2.72 - out * 0.28, mid, out, 0.05, wide / 2 - 0.6, CLOTH, c, side * 0.0); for (let i = 0; i < 3; i++) box(X(out * 2), 2.5, mid + (i - 1) * wide * 0.3, 0.012, 0.18, 0.012, METAL); }
      // floors with windows, sills, coolers, balconies
      const m = Math.floor((wide - 0.8) / 1.75), gap = (wide - 0.6) / m;
      for (let f = 0; f * floor + 4.6 < high; f++) {
        const y = f * floor + 4.55, balcony = rnd() < 0.24; if (rnd() < 0.5) box(X(0.05), y - 1.35, mid, 0.1, 0.07, wide / 2 - 0.05, WALL, tone.map((c) => c * 1.2));
        for (let i = 0; i < m; i++) {
          const w = mid - wide / 2 + 0.3 + gap * (i + 0.5), a = gap * 0.36; box(X(0.015), y, w, 0.03, 0.78, a, WINDOW, tone);
          box(X(0.08), y - 0.83, w, 0.13, 0.045, a + 0.09, WALL, tone.map((c) => c * 1.3)); box(X(0.05), y + 0.82, w, 0.08, 0.04, a + 0.06, METAL); for (const q of [-1, 1]) box(X(0.04), y, w + q * (a + 0.03), 0.07, 0.8, 0.03, METAL); box(X(0.045), y, w, 0.035, 0.78, 0.018, METAL);
          if (!balcony && rnd() < 0.36 && f < 6) { box(X(0.38), y - 1.12, w, 0.24, 0.24, 0.36, COOLER, [0.34, 0.36, 0.36]); box(X(0.3), y - 1.40, w, 0.3, 0.02, 0.3, METAL); }
          if (rnd() < 0.10) box(X(0.32), y + 0.95, w, 0.34, 0.025, a + 0.1, CLOTH, pick(look.cloth));
        }
        if (balcony && f < 6) { box(X(0.45), y - 1.02, mid, 0.45, 0.06, wide / 2 - 0.4, WALL, tone); box(X(0.88), y - 0.12, mid, 0.02, 0.025, wide / 2 - 0.4, METAL); for (let q = -wide / 2 + 0.4; q < wide / 2 - 0.4; q += 0.21) box(X(0.88), y - 0.55, mid + q, 0.01, 0.42, 0.01, METAL); }
      }
      // pipes, boxes of wires, dishes on the roof
      for (let i = 0; i < 2; i++) { const p = mid + (rnd() < 0.5 ? -1 : 1) * (wide / 2 - rnd(0.12, 0.3)), r = rnd(0.035, 0.075); tube([[X(0.13), 0.1, p], [X(0.13), high * 0.5, p], [X(0.13), high, p]], r, look.pipe); }
      if (rnd() < 0.7) box(X(0.16), rnd(3.3, 3.7), mid + rnd(-1, 1), 0.14, 0.3, 0.22, METAL, tone);
      z += wide;
    });
    // things that stand at the walls
    for (const at of side < 0 ? [5.2, 18.4, 36.5, 57] : [11.5, 27, 47.5]) { box(side * 3.68, 0.98, at, 0.38, 0.96, 0.5, VENDING, pick([C[0], C[1], C[3]]).map((c) => c * 0.5 + 0.35)); box(side * 3.68, 0.98, at + 1.08, 0.38, 0.96, 0.5, VENDING, pick([C[1], C[2]]).map((c) => c * 0.5 + 0.35)); lamp(side * 2.9, 1.1, at + 0.5, [0.75, 0.85, 0.9], 0.35, steady()); }
    for (let i = 0; i < 9; i++) { const at = rnd(1, 63), h = rnd(0.18, 0.3); if (at > 21 && at < 38) continue; for (let j = 0, m = 1 + Math.floor(rnd(3)); j < m; j++) box(side * (3.6 + rnd(0.2)), h * (2 * j + 1), at + rnd(-0.05, 0.05), 0.3, h - 0.01, 0.33, CLOTH, pick(look.cloth)); }
  }
  // cables over the street
  for (let i = 0; i < 26; i++) { const a = rnd(0.5, 63.5), b = Math.min(63.8, Math.max(0.2, a + rnd(-5, 5))), y = rnd(5.6, 13), y2 = y + rnd(-1.5, 1.5), sag = rnd(0.25, 0.9); tube(Array.from({ length: 13 }, (_, j) => { const u = j / 12; return [-4.2 + 8.4 * u, y + (y2 - y) * u - 4 * sag * u * (1 - u), a + (b - a) * u]; }), rnd(0.010, 0.022), look.cable); }
  // a bridge between two houses, high up
  for (const at of [26.5, 57.5]) { box(0, 14.5, at, 4.6, 1.3, 1.1, WALL, look.walls[0]); for (let i = -4; i < 4; i++) box(i + 0.5, 14.6, at - 1.1, 0.42, 0.7, 0.03, WINDOW); for (const q of [13.1, 15.9]) box(0, q, at, 4.6, 0.09, 1.25, METAL); }

  // --- the signs
  const [hot, cool, warm, soft] = C;
  picture('crane', -0.1, 5.3, 11.2, 1.16, [hot, soft, warm], 2.4, 0.044); tube([[-4.2, 5.28, 11.32], [4.2, 5.28, 11.32]], 0.03, look.pipe); tube([[-4.2, 8.6, 11.36], [4.2, 8.6, 11.36]], 0.022, look.pipe);
  for (const q of [-1, 0, 1]) tube([[-0.5 + q * 1.3, 4.9, 11.34], [-0.5 + q * 1.3, 8.6, 11.34]], 0.012, look.pipe);
  blade(-1, 7.2, 6.0, 4.4, 1.15, hot); blade(1, 9.6, 5.4, 3.6, 1.05, cool); blade(-1, 12.6, 3.95, 1.7, 0.9, warm, 'light'); blade(1, 13.8, 8.8, 3.8, 1.2, warm, 'light'); blade(-1, 20.5, 6.6, 5.0, 1.25, cool); blade(1, 18.6, 4.3, 2.2, 0.95, hot);
  blade(-1, 24.6, 4.2, 1.9, 0.95, soft, 'light'); blade(1, 25.2, 6.6, 4.6, 1.25, warm, 'sick'); blade(-1, 31.2, 5.2, 3.6, 1.15, hot, 'light'); blade(1, 33.2, 5.5, 4.4, 1.1, cool); blade(-1, 36.6, 7.4, 4.2, 1.2, warm);
  blade(1, 40.8, 7.6, 4.0, 1.2, hot); blade(-1, 45.5, 7.9, 4.6, 1.2, cool, 'light'); blade(1, 52.5, 5.6, 4.6, 1.2, warm); blade(-1, 54.5, 5.0, 3.2, 1.1, hot); blade(1, 58.6, 4.5, 2.4, 1.0, cool, 'light'); blade(-1, 61.2, 6.5, 4.2, 1.15, soft, 'sick');
  blade(1, 62.6, 7.4, 3.6, 1.1, hot); blade(1, 4.2, 7.6, 3.8, 1.15, cool, 'light'); blade(-1, 2.6, 4.2, 2.2, 0.95, warm);
  picture('bowl', -2.45, 4.0, 17.2, 0.95, [warm, soft, soft], 0.8, 0.026); box(-3.4, 3.5, 17.3, 0.8, 0.03, 0.03, METAL);
  picture('fish', 2.0, 4.9, 22.6, 0.95, [hot, soft, cool], 0.8, 0.026); box(3.2, 3.6, 22.7, 1.0, 0.03, 0.03, METAL);
  picture('umbrella', -2.5, 4.3, 28.4, 0.95, [soft, hot, cool], 0.8, 0.026); box(-3.4, 4.6, 28.5, 0.9, 0.03, 0.03, METAL);
  picture('planet', 2.35, 7.2, 29.6, 1.1, [warm, cool, soft], 0.9, 0.028); box(3.4, 7.2, 29.7, 0.9, 0.03, 0.03, METAL);
  picture('bowl', 2.4, 4.4, 56.4, 0.95, [hot, soft, soft], 0.8, 0.026); picture('fish', -2.1, 7.6, 58.2, 0.95, [warm, soft, cool], 0.8, 0.026);
  // screens made of points of light
  box(-4.02, 8.2, 41.5, 0.12, 3.4, 2.5, SCREEN, cool); lamp(-3.0, 8, 41.5, cool, 1.1, steady()); box(3.98, 9.2, 5.6, 0.14, 2.4, 2.2, SCREEN, hot); lamp(3.0, 9, 5.6, hot, 0.7, steady());
  // arrows that run into a shop
  for (const [x, y, z, d, c] of [[-3.0, 3.25, 10.2, -1, cool], [3.0, 3.3, 30.8, 1, warm], [-3.0, 3.3, 50.6, -1, cool]]) for (let i = 0; i < 5; i++) hang([[[0, 0.2], [0.2 * d, 0], [0, -0.2]]], x + d * (i * 0.24 - 0.6), y, z, 1, c, group('chase', i, 5, 2), 0, 0.02);
  // the board over the street that takes a visitor's name
  const word = name.toUpperCase().slice(0, 12).split('').map((c) => LETTERS[c] || []), ink = word.length ? word : [GLYPHS[1], GLYPHS[3], GLYPHS[9], GLYPHS[2], GLYPHS[6]], k = Math.min(1.0, 5.4 / (ink.length * 0.98)), W = ink.length * k * 0.98;
  box(0, 10.4, 21.6, Math.max(2.6, W / 2 + 0.35), k / 2 + 0.38, 0.09, BOARD, look.board); for (const q of [-1, 1]) tube([[q * 2.3, 11, 21.6], [q * 3.2, 14.5, 21.6]], 0.02, look.cable);
  ink.forEach((l, i) => hang(l.map((p) => p.map(([a, b]) => [a * (word.length ? 0.68 : 0.72), b])), (i - ink.length / 2) * k * 0.98 + 0.13 * k, 10.4 - k / 2, 21.44, k, warm, steady(), 0, 0.034, 1)); lamp(-1.3, 10.3, 20.9, warm, 0.9, steady()); lamp(1.3, 10.3, 20.9, warm, 0.9, steady());

  // --- five arches. each is half a ring; the wet street draws the other half
  for (let i = 0; i < 5; i++) {
    const z = GATE + i * 2.7, g = group('gate', i, 5, 0), c = look.gate[i], r = 3.28;
    tube(arc(0, 0, r + 0.17, 0, 180, 60).map(([x, y]) => [x, y, z + 0.1]), 0.11, look.frame); tube(arc(0, 0, r, 0, 180, 72).map(([x, y]) => [x, y, z - 0.04]), 0.052, c, g); tube(arc(0, 0, r - 0.20, 0, 180, 72).map(([x, y]) => [x, y, z - 0.02]), 0.02, look.gate2[i], g);
    for (const q of [-1, 1]) lamp(q * 2.1, 2.1, z - 0.3, c, 1.5, g);
  }
  return { boxes: new Float32Array(boxes), tubes: new Float32Array(tubes), groups, lamps };
}
