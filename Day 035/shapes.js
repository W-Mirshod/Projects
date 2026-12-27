// The lists of points: a ball, a box, the beach, and the plan of the chip.
import { clamp } from './story.js';
const dice = (seed) => { let n = (seed * 7919 + 13) % 2147483647; return () => (n = (n * 48271) % 2147483647) / 2147483647; };

// a ball made of triangles, cut finer each time
export function ball(fine) {
  const g = (1 + 5 ** 0.5) / 2, unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  let p = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let i = 0; i < fine; i++) {
    const seen = new Map(), half = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!seen.has(k)) { seen.set(k, p.length); p.push(unit(p[a].map((x, j) => x + p[b][j]))); } return seen.get(k); };
    f = f.flatMap(([a, b, c]) => { const x = half(a, b), y = half(b, c), z = half(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  }
  return [new Float32Array(p.flat()), new Uint16Array(f.flat())];
}
// a box from -1 to 1: corner and side
export function box() {
  const out = [];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3, at = (u, v) => { const p = [0, 0, 0]; p[a] = s; p[b] = u * s; p[c] = v; return p; }, n = [0, 0, 0]; n[a] = s;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) out.push(...at(u, v), ...n);
  }
  return new Float32Array(out);
}
// low waves of sand
export const dune = (x, z) => 0.35 * Math.sin(x * 0.16 + z * 0.1 + 1) + 0.3 * Math.sin(z * 0.21 - x * 0.07 + 2.6) - 0.5 * clamp((z - 1.2) / 5) ** 2 * (3 - 2 * clamp((z - 1.2) / 5)) + 0.012 * Math.max(0, -z - 6) * (1 + 0.35 * Math.sin(x * 0.09 + 0.6));
// every grain near the camera: x, y, z and size
export function beach(count) {
  const r = dice(5), out = [], step = 0.8;
  for (let deep = 0; deep < 3; deep++) for (let j = 0; ; j++) {
    const z = 23 - j * step * 0.87, wide = 5 + Math.max(0, 11 - z) * 0.52 + (z > 4 ? 9 : 0); if (z < (deep ? -16 : -58)) break;
    for (let x = -wide + (j % 2) * step / 2; x < wide; x += step) {
      const X = x + (r() - 0.5) * 0.5, Z = z + (r() - 0.5) * 0.5, size = 0.35 + 0.30 * r() ** 1.6 + (r() < 0.05 ? 0.2 : 0);
      if (!deep && Math.hypot(X, Z) < 0.85) continue; if (deep === 0 && r() < 0.14) continue;
      out.push([X, dune(X, Z) + 0.15 - deep * 0.5 + (r() - 0.5) * 0.28 - (Math.hypot(X, Z) < 2 ? 0.25 : 0), Z, size]);
    }
  }
  out.sort((a, b) => b[2] - a[2]); // near ones first, so far ones cost less
  return new Float32Array(out.slice(0, count).flat());
}

// the plan of the chip: cut the square in two, again and again, and give each piece a job
export function plan(seed = 35, mask = null) {
  const r = dice(seed), S = 10, blocks = [], boxes = [], px = 512, map = new Uint8Array(px * px * 4);
  const cut = (x, z, w, d, n) => {
    const long = Math.max(w, d);
    if (long < 1.45 || (n > 3 && r() < 0.18 && long < 5)) return blocks.push({ x, z, w, d, n });
    const k = 0.32 + 0.36 * r(), gap = n < 2 ? 0.34 : n < 4 ? 0.2 : 0.12;
    if (w > d) { const a = w * k; cut(x, z, a - gap / 2, d, n + 1); cut(x + a + gap / 2, z, w - a - gap / 2, d, n + 1); }
    else { const a = d * k; cut(x, z, w, a - gap / 2, n + 1); cut(x, z + a + gap / 2, w, d - a - gap / 2, n + 1); }
  };
  cut(-S + 0.75, -S + 0.75, 2 * S - 1.5, 2 * S - 1.5, 0);
  // layer: 0 pads, 1 memory, 2 logic, 3 towers, 4 copper
  const put = (x, y, z, w, h, d, layer, tone) => boxes.push([x, y, z, layer, w / 2, h, d / 2, tone]);
  const paint = (x, z, w, d, c) => { const at = (v) => clamp(Math.round((v / S * 0.5 + 0.5) * px), 0, px); for (let j = at(z); j < at(z + d); j++) for (let i = at(x); i < at(x + w); i++) map.set(c, (j * px + i) * 4); };
  const open = (x, z) => { if (!mask) return 1; const i = Math.floor((x / S * 0.5 + 0.5) * 12), j = Math.floor((z / S * 0.5 + 0.5) * 12); return mask[j * 12 + i] ? 1.7 : 0; };
  for (const b of blocks) {
    const { x, z, w, d } = b, area = w * d, mid = Math.hypot(x + w / 2 - 1, z + d / 2 + 0.5), job = mask ? r() * 0.62 : area > 6 ? 0.1 : r();
    if (job < 0.3) { // memory: the same small cell, over and over
      const a = 0.2 + 0.1 * Math.floor(r() * 3), h = 0.18 + 0.25 * r(), turn = r() < 0.5, u = turn ? a : a * 2.4, v = turn ? a * 2.4 : a, nx = Math.max(1, Math.floor(w / u)), nz = Math.max(1, Math.floor(d / v)), tone = r();
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const X = x + (i + 0.5) * w / nx, Z = z + (j + 0.5) * d / nz, k = open(X, Z); if (k) put(X, 0, Z, w / nx - 0.05, h * (k > 1 ? 2.6 : 1), d / nz - 0.05, 1, tone * 0.33); }
      paint(x, z, w, d, [40 + tone * 60, 30 + 170 * r(), turn ? 0 : 255, 255]);
    } else if (job < 0.78 || mask) { // logic: every house its own height
      const a = 0.24 + 0.18 * r(), nx = Math.max(1, Math.round(w / a)), nz = Math.max(1, Math.round(d / a)), up = (0.5 + 1.6 * Math.exp(-mid * mid / 30)) * (0.7 + 0.6 * r());
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const X = x + (i + 0.5) * w / nx, Z = z + (j + 0.5) * d / nz, k = open(X, Z); if (k && r() > 0.06) put(X, 0, Z, (w / nx - 0.05) * (0.7 + 0.3 * r()), k * up * (0.35 + 1.1 * r() ** 2.2), (d / nz - 0.05) * (0.7 + 0.3 * r()), 2, 0.34 + 0.32 * r()); }
      paint(x, z, w, d, [120 + 60 * r(), 30 + 200 * r(), r() < 0.5 ? 0 : 255, 200]);
    } else { // a tower with steps
      let W = w * 0.92, D = d * 0.92, y = 0; const top = (2.0 + 2.6 * r()) * (0.45 + 0.75 * Math.exp(-mid * mid / 40)), n = 3 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { const h = top / n * (0.7 + 0.6 * r()); put(x + w / 2, y, z + d / 2, W, h, D, 3, 0.67 + 0.3 * r()); y += h; W *= 0.7 + 0.2 * r(); D *= 0.7 + 0.2 * r(); }
      put(x + w / 2, y, z + d / 2, 0.05, 0.5 + 0.5 * r(), 0.05, 3, 0.99);
      paint(x, z, w, d, [230, 30 + 200 * r(), 120, 140]);
    }
  }
  // gold pads round the edge
  for (let i = 0; i < 34; i++) { const a = -S + 0.9 + i * (2 * S - 1.8) / 33; for (const [x, z] of [[a, -S + 0.33], [a, S - 0.33], [-S + 0.33, a], [S - 0.33, a]]) { put(x, 0, z, 0.36, 0.09, 0.36, 0, 0.5); paint(x - 0.2, z - 0.2, 0.4, 0.4, [10, 128, 60, 80]); } }
  // copper roads over the roofs, one way and then the other
  for (let i = 0; i < 260; i++) { const b = blocks[Math.floor(r() * blocks.length)], side = r() < 0.5, l = 2 + 7 * r() ** 2, y = side ? 0.62 + 0.12 * Math.floor(r() * 2) : 0.95 + 0.12 * Math.floor(r() * 2); if (mask && (r() < 0.6 || !open(b.x, b.z) || l > 3.4)) continue;
    let X = clamp(b.x - 0.08 + (side ? l / 2 : 0), -9 + l / 2 * side, 9 - l / 2 * side), Z = clamp(b.z - 0.08 + (side ? 0 : l / 2), -9 + l / 2 * !side, 9 - l / 2 * !side); const n = 1 + Math.floor(3 * r());
    for (let k = 0; k < n; k++) { const o = k * 0.11; if (side) put(X, y, Z + o, l, 0.05, 0.055, 4, r()); else put(X + o, y, Z, 0.055, 0.05, l, 4, r()); for (const e of [-1, 1]) put(X + (side ? e * (l / 2 - 0.03) : o), 0, Z + (side ? o : e * (l / 2 - 0.03)), 0.055, y, 0.055, 4, 0.3); }
  }
  boxes.sort((a, b) => b[4] * b[6] * (b[5] + 0.3) - a[4] * a[6] * (a[5] + 0.3)); // big ones first: far chips and phones draw fewer
  return { boxes: new Float32Array(boxes.flat()), map, px };
}
// which squares of the disc get printed, row by row, back and forth
export function dies(pitch, R) {
  const out = []; for (let j = -4; j <= 4; j++) { const row = []; for (let i = -4; i <= 4; i++) if (Math.hypot((Math.abs(i) + 0.5) * pitch, (Math.abs(j) + 0.5) * pitch) < R) row.push([i, j]); out.push(...((j & 1) ? row.reverse() : row)); }
  return out;
}
