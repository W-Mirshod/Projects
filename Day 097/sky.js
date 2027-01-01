// The scene: the Earth and everything above it. Plain WebGL 2, no libraries.
import * as src from './shaders.js';
import { station, small } from './models.js';
import { HOME, HITS, SPIN, LAYERS, BACK, film, full, minutes, view, orbits, where, risen, landed, smooth } from './story.js';

const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const slerp = (a, b, k) => { const w = Math.acos(Math.min(1, Math.max(-1, dot(a, b)))); if (w < 1e-4) return a; return a.map((x, i) => (x * Math.sin((1 - k) * w) + b[i] * Math.sin(k * w)) / Math.sin(w)); };
const METERS = 6371000;
export const TINTS = [[1, 1, 1], [1.0, 0.63, 0.24], [0.30, 0.86, 1.0], [0.52, 1.0, 0.52], [1.0, 0.36, 0.44]];
export const SUN = unit([Math.cos(-2.79) * 0.95, Math.sin(-2.79) * 0.95, 0.24]);

export function createScene(gl, { pictures, weather = 4096, shade = 2048 }) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This browser cannot draw in high color.');
  let seed = 97; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const program = (vert, frag) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); const at = {}; return { p, at: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  };
  const P = Object.fromEntries([['weather'], ['earth'], ['trail', src.trailVert, src.trailFrag], ['model', src.modelVert, src.modelFrag], ['shade', src.shadeVert, src.shadeFrag], ['stand', src.standVert, src.standFrag], ['bright'], ['blur'], ['last']].map(([n, v, f]) => [n, program(v || src.quadVert, f || src[n + 'Frag'])]));
  const empty = gl.createVertexArray();
  const N = gl.createTexture(), S = 32, bytes = new Uint8Array(S ** 3); for (let i = 0; i < bytes.length; i++) { random(); bytes[i] = seed >> 12; }
  gl.bindTexture(gl.TEXTURE_3D, N); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, S, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  const how = (levels, round) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, round ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  const texture = (w, h, levels = 1, round) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, w, h); how(levels, round); return x; };
  const photo = (image) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); how(2, true); return x; };
  const target = (x, w, h, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); let z = null; if (depth) { z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); } return { x, f, z, w, h }; };
  const LISTS = new Set(['raised', 'bubble', 'glass', 'tail', 'gain', 'wide']);
  const use = (g, textures, numbers) => {
    gl.useProgram(g.p); let u = 0;
    for (const [n, x] of Object.entries(textures)) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(n === 'N' ? gl.TEXTURE_3D : gl.TEXTURE_2D, x); gl.uniform1i(g.at(n), u++); }
    for (const [n, v] of Object.entries(numbers)) if (typeof v === 'number') gl.uniform1f(g.at(n), v); else if (n === 'tints') gl.uniform3fv(g.at(n), v); else if (LISTS.has(n)) gl.uniform1fv(g.at(n), v); else gl[`uniform${v.length}fv`](g.at(n), v);
  };
  const paint = (g, to, w, h, textures, numbers = {}) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); use(g, textures, numbers); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const buffer = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const wire = (b, first, sizes, each, from = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); const all = sizes.reduce((a, x) => a + x) * 4; let o = from * all; sizes.forEach((n, i) => { gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, all, o); o += n * 4; if (each) gl.vertexAttribDivisor(first + i, 1); }); };

  // once: the weather, the orbits and the shapes
  const day = photo(pictures.day), night = photo(pictures.night), levels = Math.log2(weather) + 1, wx = texture(weather, weather / 2, levels, true);
  gl.disable(gl.BLEND); paint(P.weather, target(wx).f, weather, weather / 2, {}, { seed: 3.7 }); gl.bindTexture(gl.TEXTURE_2D, wx); gl.generateMipmap(gl.TEXTURE_2D);
  const data = orbits(), all = data.length / 8, B = buffer(data), strand = (from) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); wire(B, 0, [4, 4], true, from); return v; };
  const first = [0, 0]; for (const l of LAYERS.slice(1)) first.push(first.at(-1) + l.many);
  const trails = [[strand(0), first[3], 7], [strand(first[3]), all - first[3], 26]]; // few steps for the short trails, many for the long ones
  const fleet = [[0, first[3], small(0)], [first[3], LAYERS[3].many, small(1)], [first[4], LAYERS[4].many, small(2)]].map(([from, many, shape]) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); wire(B, 0, [4, 4], true, from); wire(buffer(shape), 2, [3, 3, 2, 1, 1]); return { v, many, n: shape.length / 10 }; });
  const ship = station(), dock = gl.createVertexArray(); gl.bindVertexArray(dock); wire(buffer(ship), 0, [3, 3, 2, 2]);
  const shadow = target(texture(shade, shade), shade, shade, true), la = unit(cross(SUN, [0, 0, 1])), lb = cross(SUN, la);

  let W = 0, H = 0, own = [], T = {};
  const pool = (w, h, depth) => { const p = target(texture(w, h), w, h, depth); own.push(() => { gl.deleteTexture(p.x); gl.deleteFramebuffer(p.f); if (p.z) gl.deleteRenderbuffer(p.z); }); return p; };
  function resize(w, h) {
    if (w === W && h === H) return; own.forEach((f) => f()); own = []; W = w; H = h; T = { all: pool(W, H, true), glow: [] };
    for (let i = 1; i < 7; i++) T.glow.push([pool(Math.max(4, W >> i), Math.max(4, H >> i)), pool(Math.max(4, W >> i), Math.max(4, H >> i))]);
  }
  return {
    // draw one moment. turn and lift: the visitor's finger. only: how much of each layer to show. late: more minutes in orbit
    draw(t, { w, h, turn = 0, lift = 0, only, late = 0, cam: own_, dir0 }) {
      resize(w, h); const s = film(t), time = minutes(s) + late, wide = w > h, cam = { ...view(s), ...own_ };
      // the camera starts beside the station and ends far out, looking at the middle of the Earth
      const home = where(HOME, time), zen = unit(home), fly = unit(cross(cross(zen, where(HOME, time + 0.01).map((x, i) => x - home[i])), zen)), right = cross(fly, zen);
      const sw = 0.30 * (s - 1.1) / 2.2 + turn, d0 = dir0 || [0.80 * Math.cos(sw) + 0.44 * Math.sin(sw), 0.80 * Math.sin(sw) - 0.44 * Math.cos(sw), 0.42 - 0.03 * s + lift], near = unit([0, 1, 2].map((i) => right[i] * d0[0] + fly[i] * d0[1] + zen[i] * d0[2]));
      const cl = Math.max(-1.4, Math.min(1.4, cam.lat + lift * cam.turn)), lon = cam.lon + turn * cam.turn, far_ = [Math.cos(cl) * Math.cos(lon), Math.cos(cl) * Math.sin(lon), Math.sin(cl)];
      const dir = unit(slerp(near, far_, cam.turn)), ahead = dir.map((x) => -x), upish = unit(mix(zen, [0, 0, 1], cam.turn)), side = unit(cross(ahead, upish)), up = cross(side, ahead);
      const far = cam.far * (wide ? 1.05 : 1), eye = [0, 1, 2].map((i) => home[i] * (1 - cam.aim) + dir[i] * far), above = dot(eye, eye) - 1;
      const lx = Math.tan(cam.fov / 2) * (wide ? w / h / 1.15 : 1), lens = [lx, lx * h / w], shift = wide ? [0.34, 0] : [-0.02, 0.345], ang = 2 * lx / w;
      const base = { eye, side, up, ahead, lens, shift, ang }, rise = risen(s).map((x, k) => (only ? x * only[k] : x)), hit = landed(t), tints = TINTS.flat();
      const bubble = LAYERS.map((l, k) => 1 + [0, 0.085, 0.2, 3.17, 5.61][k] * (1 - (1 - smooth(HITS[k] - 0.28, HITS[k] + 0.75, s)) ** 3)), glass = hit.map((x, k) => (k ? (0.9 * x + 0.012) * smooth(HITS[k] - 0.28, HITS[k] - 0.05, s) * (rise[k] > 0 ? 1 : 0) : 0));

      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      paint(P.earth, T.all.f, W, H, { N, day, night, weather: wx }, { ...base, above, sun: SUN, spun: SPIN * time, bubble, glass, tints, hit: hit[0] });
      // the lights and their trails add up
      const flare = full(t), tame = 1 - 0.62 * smooth(0.35, 0.95, Math.log10(far)); const orbit = { ...base, time, raised: rise, sun: SUN, tints, res: [w, h] }, rush = smooth(2.4, 5, s);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const ink = (steps) => use(P.trail, {}, { ...orbit, steps, tail: [0, 0.07 + 0.05 * rush, 0.13, 0.75, 0.42], wide: [0, 1.9, 2.1, 2.7, 2.5].map((x) => x * (wide ? 1.3 : 1)), gain: [0, 1.0 * tame, 1.1 * tame, 2.0, 1.8].map((x, k) => x * (1 + 1.3 * hit[k] + 1.1 * flare)) });
      trails.forEach(([v, many, steps], k) => { if (s < HITS[k ? 3 : 1] - 0.3) return; ink(steps); gl.bindVertexArray(v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, steps * 2 + 2, many); });
      // and the satellites themselves, drawn larger than they are
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); const u = h / 1920;
      if (s > HITS[1] - 0.3) fleet.forEach((f, k) => { if (k && s < HITS[k + 2] - 0.3) return; if (!k && far > 4) return; use(P.model, {}, { ...orbit, span: [0.0062, 0.15, 0.19][k], small_: [5, 7, 7][k] * u, large: [70, 150, 190][k] * u, sunlight: [3.4, 3.25, 3.0], shineTop: [0, 0, 1] }); gl.bindVertexArray(f.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, f.n, f.many); });
      // the space station, at its real size
      if (far < 0.004) {
        const stand = { sx: right, sy: fly, sz: zen, sun: SUN, la, lb }; gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.f); gl.viewport(0, 0, shade, shade); gl.clearColor(-999, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); use(P.shade, {}, stand); gl.bindVertexArray(dock); gl.drawArrays(gl.TRIANGLES, 0, ship.length / 10);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.all.f); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); const noon = Math.max(0, dot(zen, SUN));
        use(P.stand, { S: shadow.x }, { ...base, ...stand, from: dir.map((x, i) => x * far * METERS - up[i] * 9), below: [0.42 * noon, 0.62 * noon, 0.92 * noon], sunlight: [3.5, 3.3, 3.0], shineTop: zen, fade: 1 }); gl.drawArrays(gl.TRIANGLES, 0, ship.length / 10);
      }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      let prev = T.all;
      T.glow.forEach(([a, b], i) => { if (i) paint(P.blur, a.f, a.w, a.h, { F: prev.x }, { d: [0, 0] }); else paint(P.bright, a.f, a.w, a.h, { F: T.all.x }); paint(P.blur, b.f, b.w, b.h, { F: a.x }, { d: [1 / a.w, 0] }); paint(P.blur, a.f, a.w, a.h, { F: b.x }, { d: [0, 1 / a.h] }); prev = a; });
      paint(P.last, null, W, H, { F: T.all.x, b1: T.glow[1][0].x, b2: T.glow[2][0].x, b3: T.glow[3][0].x, b4: T.glow[4][0].x, b5: T.glow[5][0].x }, { t, kick: Math.max(flare, ...hit), res: [w, h] });
    },
  };
}
