// Draws one moment of the street. Plain WebGL 2, no libraries.
import * as src from './shaders.js';
import { buildStreet } from './street.js';
import { LOOP, STREET, TAU, DIVE, along, height, roll, rain, rainRate, power, smooth } from './story.js';

// the colors of the street
const L = { neon: [[1.0, 0.045, 0.16], [0.03, 0.50, 1.0], [1.0, 0.33, 0.10], [0.62, 0.84, 1.0]], gate: [[1.0, 0.62, 0.22], [1.0, 0.40, 0.12], [1.0, 0.20, 0.08], [1.0, 0.07, 0.09], [1.0, 0.035, 0.17]], gate2: [[0.07, 0.5, 1.0], [0.07, 0.5, 1.0], [0.07, 0.5, 1.0], [0.07, 0.5, 1.0], [0.07, 0.5, 1.0]], air: [0.011, 0.018, 0.046], sky: [0.006, 0.010, 0.026], walls: [[0.15, 0.17, 0.22], [0.19, 0.15, 0.18], [0.10, 0.13, 0.19], [0.20, 0.19, 0.21]], shops: [[1.0, 0.62, 0.34], [0.75, 0.88, 1.0], [1.0, 0.34, 0.38]], cloth: [[0.30, 0.04, 0.09], [0.05, 0.10, 0.24], [0.24, 0.20, 0.22]], board: [0.02, 0.016, 0.034], pipe: [0.13, 0.12, 0.15], cable: [0.02, 0.02, 0.026], frame: [0.05, 0.05, 0.06], thick: 0.022 };
const unit = (v) => v.map((x) => x / Math.hypot(...v));

// where the camera is at a moment. below the water its height is negative
export function camera(t, turn = 0, lift = 0) {
  const y = height(t), a = roll(t), side = y < 0 ? -1 : 1, w = TAU * t / LOOP, still = smooth(0.25, 1.6, Math.abs(y));
  const s = Math.cos(a); // 1 before the dive, -1 after it: the street has changed sides
  const x = s * (0.34 * Math.sin(w * 2 + 0.6)) * still, yaw = s * (0.05 * Math.sin(w * 2 + 2.1)) * still + s * turn, up = side * (0.015 + 0.10 * still * Math.sin(Math.PI * Math.min(1, Math.abs(y) / 3.2)) * -0.55) + side * lift;
  const F = unit([Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)]), r0 = unit([F[2], 0, -F[0]]);
  const U0 = [-F[0] * F[1] / Math.hypot(F[0], F[2]), Math.hypot(F[0], F[2]), -F[2] * F[1] / Math.hypot(F[0], F[2])];
  const bank = a + s * 0.05 * Math.sin(w * 2 + 1.2) * still, c = Math.cos(bank), n = Math.sin(bank);
  return { eye: [x, y, along(t)], F, R: r0.map((v, i) => v * c + U0[i] * n), U: U0.map((v, i) => v * c - r0[i] * n) };
}

export function createStreet(gl, { drops = 5000, half = 0.5, lamps = 26, name = '' } = {}) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This browser cannot draw in high color.');
  gl.getExtension('OES_texture_float_linear');
  const program = (vert, frag) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, text.replace('COUNT = 26', `COUNT = ${lamps}`)); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); const at = {};
    return { p, at: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  };
  const P = Object.fromEntries([['box', src.boxVert], ['tube', src.tubeVert], ['road', src.roadVert], ['rain', src.rainVert], ['splash', src.splashVert], ['haze'], ['bright'], ['blur'], ['last']].map(([n, v]) => [n, program(v || src.quadVert, src[n + 'Frag'])]));
  const empty = gl.createVertexArray(), COUNT = lamps;
  let world, boxes, tubes, named = false;
  const load = (data) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } return { v, b, n: data.length / 12 }; };
  function write(word) { for (const x of [boxes, tubes]) if (x) { gl.deleteVertexArray(x.v); gl.deleteBuffer(x.b); } named = !!word; world = buildStreet(L, word); boxes = load(world.boxes); tubes = load(world.tubes); }
  write(name);

  const texture = (w, h, mips = 1) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, mips, gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return x; };
  let W = 0, H = 0, own = [], T = {};
  const pool = (w, h, { depth = null, mips = 1 } = {}) => { const x = texture(w, h, mips), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); own.push(() => { gl.deleteTexture(x); gl.deleteFramebuffer(f); }); return { x, f, w, h }; };
  const deep = (w, h) => { const z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); own.push(() => gl.deleteRenderbuffer(z)); return z; };
  function resize(w, h) {
    if (w === W && h === H) return; own.forEach((f) => f()); own = []; W = w; H = h; const a = Math.round(w * half), b = Math.round(h * half), z = deep(w, h), y = deep(a, b);
    T = { all: pool(w, h, { depth: z }), air: pool(w, h, { depth: z }), up: pool(a, b, { depth: y }), mirror: pool(a, b, { depth: y, mips: 6 }), glow: [] };
    for (let i = 1; i < 7; i++) T.glow.push([pool(Math.max(4, W >> i), Math.max(4, H >> i)), pool(Math.max(4, W >> i), Math.max(4, H >> i))]);
  }
  const use = (g, textures, numbers) => {
    gl.useProgram(g.p); let n = 0;
    for (const [k, x] of Object.entries(textures)) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(g.at(k), n++); }
    for (const [k, v] of Object.entries(numbers)) if (typeof v === 'number') gl.uniform1f(g.at(k), v); else if (k === 'lampAt') gl.uniform4fv(g.at(k), v); else if (k === 'lampCol') gl.uniform3fv(g.at(k), v); else if (v.length > 4) gl.uniform1fv(g.at(k), v); else gl[`uniform${v.length}fv`](g.at(k), v);
  };
  const paint = (g, to, w, h, textures, numbers = {}) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); use(g, textures, numbers); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  return {
    write,
    // draw one moment; w and h in pixels; turn and lift come from the finger; jitter moves the picture by parts of a pixel
    draw(t, { w, h, turn = 0, lift = 0, jitter = [0, 0], mid = 0.36, fov = 1.0, grain = 0.03 }) {
      resize(w, h); const cam = camera(t, turn, lift), below = cam.eye[1] < 0, eye = [...cam.eye], flipY = (v) => below ? [v[0], -v[1], v[2]] : v;
      // under the water the city is the same city upside down, so draw it from above with the view turned over
      eye[1] = Math.max(0.02, Math.abs(eye[1])); const R = flipY(cam.R), U = flipY(cam.U), F = flipY(cam.F), narrow = Math.min(w / h, 1), l = 1.24 / fov * Math.max(1, 0.62 / (w / h) * 0.9), lens = w > h ? [1.25 * h / w, 1.25] : [l, l * w / h], shift = [w > h ? 0.30 + jitter[0] / w : jitter[0] / w, (w > h ? 0 : mid) + jitter[1] / h];
      const levels = new Float32Array(64); world.groups.forEach(([kind, ...at], i) => { levels[i] = power(kind, t, at); });
      // the lamps that matter most from here
      const near = [], c0 = Math.floor((eye[2] - 8) / STREET); for (let c = c0; c < c0 + 3; c++) for (const p of world.lamps) { const z = p.at[2] + c * STREET, d = z - eye[2]; if (d < -7 || d > 62) continue; const e = smooth(-7, -3, d) * (1 - smooth(44, 62, d)) * levels[p.g]; near.push({ at: [c % 2 ? -p.at[0] : p.at[0], p.at[1], z, 1], color: p.color.map((v) => v * e), s: Math.max(...p.color) * smooth(-7, -3, d) / (6 + Math.max(0, d)) }); }
      near.sort((a, b) => b.s - a.s); const cut = near[COUNT]?.s ?? 0, lampAt = new Float32Array(COUNT * 4), lampCol = new Float32Array(COUNT * 3); near.slice(0, COUNT).forEach((p, i) => { const f = smooth(cut, cut * 1.25 + 1e-6, p.s); lampAt.set(p.at, i * 4); lampCol.set(p.color.map((v) => v * f), i * 3); });
      const all = { eye, seen: eye, R, U, F, lens, shift, mir: 1, air: L.air, sky: L.sky, lampAt, lampCol, thick: L.thick, px: 1 / (lens[1] * h / 2) }, tau = rain(t), s = Math.cos(roll(t));
      const solid = (to, a, b, m) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, a, b); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, -1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        // the light on a wall must be worked out as seen by the mirrored eye
        const from = { ...all, mir: m, seen: [eye[0], eye[1] * m, eye[2]], wave: TAU * t / LOOP, px: 1 / (lens[1] * b / 2) }, first = Math.floor((eye[2] - 1) / STREET);
        for (const [g, x, v, kind] of [[P.box, boxes, 36, gl.TRIANGLES], [P.tube, tubes, 4, gl.TRIANGLE_STRIP]]) { use(g, {}, g === P.tube ? { ...from, level: levels } : from); gl.bindVertexArray(x.v); for (let c = first; c < first + 3; c++) { if (c * STREET - eye[2] > 110) continue; const odd = Math.abs(c % 2); gl.uniform1f(g.at('base'), c * STREET); gl.uniform1f(g.at('odd'), odd); if (g === P.tube) gl.uniform1f(g.at('flipName'), named ? +(odd !== +below) : 0); gl.drawArraysInstanced(kind, 0, v, x.n); } }
      };
      const a = Math.round(w * half), b = Math.round(h * half);
      solid(T.up.f, a, b, -1); gl.disable(gl.DEPTH_TEST);
      paint(P.haze, T.mirror.f, a, b, { A: T.up.x }, { ...all, mir: -1, seen: [eye[0], -eye[1], eye[2]] }); gl.bindTexture(gl.TEXTURE_2D, T.mirror.x); gl.generateMipmap(gl.TEXTURE_2D);
      solid(T.all.f, w, h, 1); use(P.road, { M: T.mirror.x }, { ...all, span: [eye[2] - 4, eye[2] + 120], t: tau, calm: smooth(0.0, 0.5, eye[1]) * 0.93 + 0.07 }); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.DEPTH_TEST);
      paint(P.haze, T.air.f, w, h, { A: T.all.x }, all);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(empty);
      use(P.rain, {}, { ...all, t: tau, rate: rainRate(t), ahead: eye[2], many: 1e9, face: [0.6, 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drops);
      use(P.splash, {}, { ...all, t: tau, ahead: eye[2] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(drops * 0.5)); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      let from = T.air;
      T.glow.forEach(([p, q], i) => { if (i) paint(P.blur, p.f, p.w, p.h, { F: from.x }, { d: [0, 0] }); else paint(P.bright, p.f, p.w, p.h, { F: T.air.x }); paint(P.blur, q.f, q.w, q.h, { F: p.x }, { d: [1 / p.w, 0] }); paint(P.blur, p.f, p.w, p.h, { F: q.x }, { d: [0, 1 / p.h] }); from = p; });
      const d = t - DIVE; paint(P.last, null, W, H, { F: T.air.x, b1: T.glow[1][0].x, b2: T.glow[2][0].x, b3: T.glow[3][0].x, b4: T.glow[4][0].x, b5: T.glow[5][0].x }, { res: [w, h], t, dip: Math.exp(-((d / 0.10) ** 2)), bang: d > 0 ? Math.exp(-d * 1.5) * (1 - smooth(1.6, 2.4, d)) : 0, grain, seedy: Math.round(t * 30) % 97 });
    },
  };
}
