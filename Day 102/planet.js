// draws one moment of the film with plain WebGL 2
import * as S from './shaders.js';
import { LOOP, wrap, ease, through, world, crack, gape, burst, ember } from './story.js';
import { cutShell } from './shell.js';

const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); }, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, ball3 = (i) => { const y = hash(i + 0.1) * 2 - 1, a = hash(i + 0.6) * 6.2832, s = Math.sqrt(1 - y * y); return [s * Math.cos(a), y, s * Math.sin(a)]; };
const yaw = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; }, times = (m, v) => [0, 1, 2].map((i) => m[i] * v[0] + m[3 + i] * v[1] + m[6 + i] * v[2]);
const SUN = unit([-0.62, 0.52, 0.58]);

// the next seed: it leaves the planet and the camera follows it home to frame one
const SMALL = 0.055, AWAY = [-1.6, 1.3, 2.2];
export const nextSeed = (t) => through([[12.2, -0.42, 0.52, 0.72], [13.2, -0.66, 0.78, 1.35], [14.2, -1.08, 1.06, 1.95], [15.1, -1.42, 1.23, 2.16], [16, ...AWAY], [17, -1.72, 1.33, 2.2]], t);
const nearSeed = (s) => { const a = 0.42 + 0.10 * s, far = 2.12 - 0.09 * s; return { eye: [Math.sin(a) * far, 0.30 + 0.03 * s, Math.cos(a) * far], to: [0.02, -0.02, 0] }; };
const spinSeed = (s) => s * 0.16;
const PATH = [[2, ...nearSeed(2).eye], [2.9, 1.25, 0.42, 2.45], [4.0, 1.15, 0.50, 2.45], [5.0, 0.85, 0.40, 1.70], [6.0, 0.45, 0.20, 1.45], [7.0, 0.02, 0.0, 1.42], [8.0, -0.34, 0.02, 1.36], [9.0, -0.42, 0.26, 1.32], [10.0, -0.36, 0.50, 1.48], [11.0, -0.10, 0.62, 2.35], [12.0, 0.15, 0.62, 3.05], [13.2, 0.0, 0.74, 3.55], [14.5, -1.2, 1.40, 3.85], [16, -1.5, 1.6, 3.9]];
const LOOKS = [[2, 0.02, -0.02, 0], [2.9, 0, 0, 0], [4.0, 0, 0.02, 0], [5.0, 0.10, 0.12, 0.45], [6.0, -0.10, 0.06, 0.90], [7.0, -0.36, -0.07, 0.87], [8.0, -0.58, 0.05, 0.75], [9.0, -0.59, 0.38, 0.68], [10.0, -0.43, 0.52, 0.60], [11.0, -0.12, 0.14, 0.1], [12.0, 0, 0, 0], [16, 0, 0, 0]];
export function camera(t) {
  if (t <= 2) return { ...nearSeed(t), zoom: 0.72 };
  const eye = through(PATH, t), to = through(LOOKS, t), zoom = through([[2, 0.72], [4, 0.84], [6, 1.0], [9, 1.0], [12, 0.78], [16, 0.72]], t)[0];
  // close to the ground, up is away from the planet
  const up = unit(mix([0, 1, 0], unit(eye), ease(4.4, 6, t) * (1 - ease(9.6, 11.6, t))));
  if (t < 12.6) return { eye, to, zoom, up };
  // the distance to the seed shrinks by the same share each moment
  const p = nextSeed(t), home = nearSeed(t - 16), k = ease(13.0, 15.7, t), a = sub(eye, p), b = home.eye.map((x) => x * SMALL), far = len(a) ** (1 - k) * len(b) ** k, at = add(p, unit(mix(unit(a), unit(b), k)), far);
  const f = unit(mix(unit(sub(to, at)), unit(sub(add(p, home.to, SMALL), at)), ease(13.0, 14.6, t))); return { eye: at, to: add(at, f), zoom };
}

export function createPlanet(gl, { side = 512, gas = 256, mesh = 40, seeds = 1500, shift = 14 } = {}) {
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float pictures');
  const program = (v, f) => { const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return { p, at: {}, u(n) { return this.at[n] ??= gl.getUniformLocation(p, n); } }; };
  const P = { land: program(S.quad, S.bakeLand), sky: program(S.quad, S.bakeSky), gas: program(S.quad, S.bakeGas), shard: program(S.shardV, S.shardF), planet: program(S.quad, S.planet), stroke: program(S.strokeV, S.strokeF), copy: program(S.quad, S.copy), down: program(S.quad, S.down), upward: program(S.quad, S.upward), lens: program(S.quad, S.lens) };
  const blank = gl.createVertexArray();
  const settle = (kind, tex, small) => { gl.bindTexture(kind, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, small], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(kind, k, v); };
  // land, sky and gas are worked out once, on the six sides of a cube
  const cube = (n) => { const tex = gl.createTexture(); settle(gl.TEXTURE_CUBE_MAP, tex, gl.LINEAR_MIPMAP_LINEAR); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.log2(n) + 1, gl.RGBA16F, n, n); return { tex, n }; };
  const maps = { land: cube(side), sky: cube(side), gas: cube(gas) }, desk = gl.createFramebuffer();
  function bake(which, move) {
    const { tex, n } = maps[which], p = P[which]; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(p.p); gl.bindVertexArray(blank); gl.bindFramebuffer(gl.FRAMEBUFFER, desk); gl.viewport(0, 0, n, n); gl.uniform1f(p.u('side'), n); gl.uniform3fv(p.u('shift'), move); if (which === 'gas') gl.uniform3fv(p.u('lamp'), unit([-0.72, 0.50, -0.50]));
    for (let i = 0; i < 6; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, tex, 0); gl.uniform1i(p.u('face'), i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  }
  const plant = (n) => { const move = [hash(n) * 60, hash(n + 0.3) * 60, hash(n + 0.7) * 60]; bake('land', move); bake('sky', move); };
  bake('gas', [0, 0, 0]); plant(shift);

  const pile = (sizes, each) => { const vao = gl.createVertexArray(), buf = gl.createBuffer(), all = sizes.reduce((a, b) => a + b); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, all * 4, o * 4); if (each) gl.vertexAttribDivisor(i, 1); o += n; }); return { vao, buf, all }; };
  const strokes = pile([4, 4, 4], true), shell = pile([4, 4], false), cut = cutShell(mesh); gl.bufferData(gl.ARRAY_BUFFER, cut.points, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const target = (w, h, deep) => { const tex = gl.createTexture(), fb = gl.createFramebuffer(); settle(gl.TEXTURE_2D, tex, gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); let rb = null; if (deep) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); } return { tex, fb, w, h, rb }; };
  let room = null, W = 0, H = 0;
  const fit = (w, h) => { if (W === w && H === h) return; if (room) for (const r of [room.shards, room.scene, room.light, ...room.glare]) { gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.fb); if (r.rb) gl.deleteRenderbuffer(r.rb); } W = w; H = h; const glare = []; for (let i = 1; i < 7; i++) glare.push(target(Math.max(2, w >> i), Math.max(2, h >> i))); room = { shards: target(w, h, true), scene: target(w, h), light: target(w, h), glare }; };
  const to = (r, clear) => { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.fb : null); gl.viewport(0, 0, r ? r.w : W, r ? r.h : H); if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(clear); } };
  const bind = (i, r, kind = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(kind, r.tex); };
  const numbers = (p, list) => { for (const n in list) gl.uniform1f(p.u(n), list[n]); };

  // view: the middle of the free part of the picture and its size, in pixels from the lower left corner. own: the visitor's planet
  function draw(time, { w, h, view = [w / 2, h / 2, w, h], turn = 0, lift = 0, own = null, jitter = [0, 0], seed = 0 }) {
    const t = own ? own.t : wrap(time); fit(w, h);
    const s = t > 8 ? t - LOOP : t, shot = own?.camera ?? camera(t), now = world(t), spin = yaw(own ? own.turn : 0.10 * (t - 9) + turn);
    let eye = shot.eye; if (!own && (turn || lift) && (t < 4 || (t > 11.5 && t < 13))) { eye = add(shot.to, times(yaw(turn), sub(eye, shot.to))); }
    const f = unit(sub(shot.to, eye)), r = unit(cross(f, shot.up ?? [0, 1, 0])), u = cross(r, f), look = new Float32Array([...r, ...u, ...f]), zoom = shot.zoom, mid = [view[0] + jitter[0], view[1] + jitter[1], view[2], view[3]];
    const see = (p) => { gl.uniform3fv(p.u('eye'), eye); gl.uniform3fv(p.u('sun'), SUN); gl.uniformMatrix3fv(p.u('look'), false, look); gl.uniform4fv(p.u('view'), mid); gl.uniform2fv(p.u('size'), [w, h]); gl.uniform1f(p.u('zoom'), zoom); };
    const early = !own && t < 6, late = !own && t > 12.3, seedAt = late ? nextSeed(t) : [0, 0, 0], big = late ? SMALL * ease(12.3, 13.2, t) : 1;

    // the shell, whole or in pieces
    gl.disable(gl.BLEND); to(room.shards, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); bind(1, maps.sky, gl.TEXTURE_CUBE_MAP); bind(2, maps.gas, gl.TEXTURE_CUBE_MAP); let p = P.shard;
    if (early || late) { gl.enable(gl.DEPTH_TEST); gl.useProgram(p.p); see(p); gl.uniform1i(p.u('sky'), 1); gl.uniform1i(p.u('gas'), 2); const push = [], roll = [], b = early ? burst(t) : 0, g = early ? gape(t) : 0;
      cut.middles.forEach((m, i) => { const q = hash(i + 0.45), way = unit([m[0] * 1.2, m[1] + 0.12, m[2] * 1.2]), far = g * (0.7 + 0.6 * q) + b * (0.75 + 0.9 * q); push.push(...way.map((x) => x * far), 0); roll.push(...m, g * (q - 0.5) * 2.2 + b * (0.5 + 1.1 * hash(i + 0.8)) * (q > 0.5 ? 1 : -1)); }); while (push.length < 96) { push.push(0); roll.push(0); }
      gl.uniform4fv(p.u('push'), new Float32Array(push)); gl.uniform4fv(p.u('spin'), new Float32Array(roll)); gl.uniform3fv(p.u('seedAt'), seedAt); gl.uniformMatrix3fv(p.u('seedTurn'), false, new Float32Array(yaw(spinSeed(early ? t : s)))); numbers(p, { seedSize: big, ember: ember(t), crack: early ? crack(t) : 0, core: early ? 0.5 * ease(0, 0.2, t) + 1.1 * ease(0.4, 2, t) + 1.6 * ease(1.95, 2.1, t) * (1 - ease(2.4, 5, t)) : 0 });
      gl.bindVertexArray(shell.vao); gl.drawArrays(gl.TRIANGLES, 0, cut.count); gl.disable(gl.DEPTH_TEST); }

    // the planet and all that surrounds it
    to(room.scene); gl.bindVertexArray(blank); p = P.planet; gl.useProgram(p.p); see(p); bind(0, room.shards); bind(3, maps.land, gl.TEXTURE_CUBE_MAP); gl.uniform1i(p.u('shards'), 0); gl.uniform1i(p.u('sky'), 1); gl.uniform1i(p.u('gas'), 2); gl.uniform1i(p.u('land'), 3); gl.uniformMatrix3fv(p.u('turn'), false, new Float32Array(spin)); numbers(p, { ...now, clock: own ? own.clock : t, seed }); gl.drawArrays(gl.TRIANGLES, 0, 3);

    // sparks, dust and flying seeds: kept apart so that they can test what stands in front
    to(room.light, gl.COLOR_BUFFER_BIT); bind(0, room.scene); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const list = [], stroke = (a, b, wide, halo, c, tail) => list.push(...a, wide, ...b, halo, ...c, tail);
    if (early && t > 1.95) for (let i = 0; i < 900; i++) { const q = hash(i + 0.2), way = ball3(i), run = (x) => add([0, 0, 0], way, 0.3 + (0.6 + 2.6 * q * q) * (1 - Math.exp(-x * (2.2 + q))) + 0.12 * x), age = t - 2, m = 5 * Math.exp(-age * (1.1 + 2 * hash(i + 0.9))) * ease(0, 0.05, age); if (m < 0.02) continue; stroke(run(Math.max(0, age - 0.05)), run(age), 0.0035 + 0.006 * hash(i + 0.4), 0.6, [m, m * 0.42, m * 0.10], 0.2); }
    if (!own || own.seeds) { const from = own ? own.seeds : 11.9; for (let i = 0; i < seeds; i++) { const lot = hash(i + 0.33), born = from + 3.1 * lot * lot, age = t - born; if (age <= 0) continue; let base = ball3(i * 1.7 + 3); base = times(spin, base); const a = fly(base, age, hash(i + 0.7)), z = fly(base, Math.max(0, age - 0.045), hash(i + 0.7)), m = 1.6 * ease(0, 0.4, age) * (1 - ease(15.0, 15.7, t)) * (0.35 + hash(i + 0.15)); if (m > 0.01) stroke(z, a, 0.0042 + 0.0045 * hash(i + 0.5), 0.9, [m * 1.25, m * 0.80, m * 0.26], 0.15); } }
    if (late) { const m = 1 - ease(14.2, 15.2, t); if (m > 0) stroke(seedAt, seedAt, 0.030, 1.6, [m * 1.5, m * 0.75, m * 0.22], 1); }
    // slow motes near the seed: they give the depth
    { const k = early ? 1 - ease(1.9, 2.3, t) : late ? ease(14.8, 15.8, t) : 0, scale = late ? SMALL : 1; if (k > 0) for (let i = 0; i < 260; i++) { const a = [(hash(i) - 0.5) * 5, ((hash(i + 0.2) + s * 0.012 * (0.4 + hash(i + 0.9))) % 1 - 0.5) * 4, (hash(i + 0.4) - 0.5) * 4.4], m = k * (0.10 + 0.5 * hash(i + 0.6) ** 3); const at = add(seedAt, a, scale); stroke(at, at, (0.0035 + 0.006 * hash(i + 0.8)) * scale, 0, [m, m * 0.62, m * 0.34], 1); } }
    if (list.length) { p = P.stroke; gl.useProgram(p.p); see(p); gl.uniform1i(p.u('scene'), 0); gl.bindVertexArray(strokes.vao); gl.bindBuffer(gl.ARRAY_BUFFER, strokes.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / 12); }

    // glare: smaller and smaller copies, then back up again
    gl.bindVertexArray(blank); const g = room.glare; to(room.scene); gl.colorMask(true, true, true, false); gl.useProgram(P.copy.p); gl.uniform1i(P.copy.u('scene'), 0); bind(0, room.light); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
    p = P.down; gl.useProgram(p.p); gl.uniform1i(p.u('scene'), 0);
    for (let i = 0; i < g.length; i++) { const from = i ? g[i - 1] : room.scene; to(g[i]); bind(0, from); gl.uniform2fv(p.u('size'), [1 / from.w, 1 / from.h]); gl.uniform1f(p.u('first'), i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    p = P.upward; gl.useProgram(p.p); gl.uniform1i(p.u('scene'), 0); gl.enable(gl.BLEND);
    for (let i = g.length - 1; i > 0; i--) { to(g[i - 1]); bind(0, g[i]); gl.uniform2fv(p.u('size'), [1 / g[i].w, 1 / g[i].h]); gl.uniform1f(p.u('gain'), 0.85); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); to(null); p = P.lens; gl.useProgram(p.p); see(p); bind(0, room.scene); bind(1, g[0]); gl.uniform1i(p.u('scene'), 0); gl.uniform1i(p.u('glare'), 1);
    const c = sub(late ? seedAt : [0, 0, 0], eye), z = Math.max(0.05, dot(c, f)), at = [(mid[0] + dot(c, r) / z / zoom * mid[3]) / w, (mid[1] + dot(c, u) / z / zoom * mid[3]) / h];
    gl.uniform2fv(p.u('heart'), at); numbers(p, { rays: early ? 0.5 * Math.exp(-t * 5) + 0.9 * ease(0.2, 2, t) * (1 - ease(2.4, 4.4, t)) : 0, flash: early ? 0.05 * Math.exp(-t * 9) + (t > 1.97 ? 0.25 * Math.exp(-(t - 1.97) * 6) : 0) : 0, shine: 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { draw, plant };
}

// every seed rides the wind upward
export function fly(from, age, lot) {
  const gust = 0.1 * age + 0.13 * age * age;
  const up = 1.03 + gust * (.6 + .8 * lot);
  const swirl =
    Math.sin(age * 1.7 + lot * 6.3);
  const side = cross(from, [0.2, 1, 0.1]);
  const away = age * 0.16 + 0.05 * swirl;
  const at = from.map((x) => x * up);
  return add(at, unit(side), away);
}
