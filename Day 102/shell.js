// cuts the shell of the seed into pieces, with thick broken edges
const unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
const mid = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
export function cutShell(n = 40, pieces = 18) {
  const middles = Array.from({ length: pieces }, (_, i) => { const y = 1 - 2 * (i + 0.5) / pieces, a = i * 2.39996 + 0.5 * Math.sin(i * 7.1), s = Math.sqrt(1 - y * y); return unit([s * Math.cos(a), y, s * Math.sin(a)]); });
  // a crack is where two middles are equally near; the wobble makes it look broken, not cut
  const wobble = (d) => [0, 1, 2].map((i) => { const [x, y, z] = [d[i], d[(i + 1) % 3], d[(i + 2) % 3]]; return x + 0.085 * Math.sin(y * 7.3 + i * 2 + 2 * z) + 0.045 * Math.sin(y * 17 + z * 13 + i) + 0.022 * Math.sin(z * 37 + x * 29 + i * 3) + 0.010 * Math.sin(y * 71 + x * 63); });
  const near = (d) => { const w = wobble(d); return middles.map((m) => (w[0] - m[0]) ** 2 + 0.42 * (w[1] - m[1]) ** 2 + (w[2] - m[2]) ** 2); };
  const out = [], point = (d, outer, id, gap, wall) => out.push(...d, outer, id, gap, wall, 0);
  const face = (id, p, gap) => { for (let i = 1; i < p.length - 1; i++) for (const o of [1, 0]) for (const k of o ? [0, i, i + 1] : [0, i + 1, i]) point(p[k], o, id, gap[k], 0); };
  const wall = (id, a, b) => { for (const [d, o] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) point(d, o, id, 0, 1); };
  const between = (a, b, i, j) => { let lo = 0, hi = 1; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2, f = near(unit(mid(a, b, m))); if (f[i] < f[j]) lo = m; else hi = m; } return unit(mid(a, b, lo)); };
  const sides = [(x, y) => [1, y, -x], (x, y) => [-1, y, x], (x, y) => [x, 1, -y], (x, y) => [x, -1, y], (x, y) => [x, y, 1], (x, y) => [-x, y, -1]];
  for (const s of sides) {
    const grid = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const g = (k) => Math.tan((k / n * 2 - 1) * Math.PI / 4), d = unit(s(g(i), g(j))), f = near(d), id = f.indexOf(Math.min(...f)), next = Math.min(...f.filter((_, k) => k !== id)); grid.push({ d, id, gap: (Math.sqrt(next) - Math.sqrt(f[id])) / 2 }); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; for (const three of [[a, a + 1, a + n + 2], [a, a + n + 2, a + n + 1]]) {
      const q = three.map((k) => grid[k]), kinds = new Set(q.map((x) => x.id)); if (kinds.size === 1) { face(q[0].id, q.map((x) => x.d), q.map((x) => x.gap)); continue; }
      const heart = unit(q.reduce((m, x) => m.map((v, k) => v + x.d[k]), [0, 0, 0])), cut = [0, 1, 2].map((k) => { const x = q[k], y = q[(k + 1) % 3]; return x.id === y.id ? null : between(x.d, y.d, x.id, y.id); });
      if (kinds.size === 2) { const k = [0, 1, 2].find((k) => q[k].id !== q[(k + 1) % 3].id && q[k].id !== q[(k + 2) % 3].id), x = q[k], y = q[(k + 1) % 3], z = q[(k + 2) % 3], b = cut[k], c = cut[(k + 2) % 3]; face(x.id, [x.d, b, c], [x.gap, 0, 0]); face(y.id, [b, y.d, z.d, c], [0, y.gap, z.gap, 0]); wall(x.id, b, c); wall(y.id, b, c); }
      else for (let k = 0; k < 3; k++) { const b = cut[k], c = cut[(k + 2) % 3]; face(q[k].id, [q[k].d, b, heart, c], [q[k].gap, 0, 0, 0]); wall(q[k].id, b, heart); wall(q[k].id, heart, c); }
    } }
  }
  return { points: new Float32Array(out), count: out.length / 8, middles };
}
