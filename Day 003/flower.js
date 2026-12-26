// The scene: a flower made of a formula, that opens, blows away and grows again. Plain WebGL 2, no libraries.
import * as src from './shaders.js';
import { LOOP, HALF, life, hit, near } from './story.js';

const TAU = Math.PI * 2, SUN = ((v) => v.map((x) => x / Math.hypot(...v)))([0.50, 0.66, -0.46]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => v.map((x) => x / Math.hypot(...v)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// the view from the sun, for shadows: flat, 3.6 to each side
const LIT = (() => { const r = unit(cross([0, 1, 0], SUN)), u = cross(SUN, r), k = 1 / 3.6, z = -1 / 6; return new Float32Array([r[0] * k, u[0] * k, SUN[0] * z, 0, r[1] * k, u[1] * k, SUN[1] * z, 0, r[2] * k, u[2] * k, SUN[2] * z, 0, 0, 0, 0, 1]); })();

// where the camera is at a moment; turn and lift come from the finger
export function camera(t, turn = 0, lift = 0, wide = false) {
  const a = (TAU * t) / LOOP, s = t % HALF, push = 0.75 * Math.exp(-s * 1.5) * (1 - Math.exp(-s * 26)), an = 0.16 + 0.30 * Math.sin(a + 0.5) + turn, far = (wide ? 6.7 : 7.7) - 0.45 * Math.sin((TAU * s) / HALF - 0.6) + push - (wide ? 0.4 : 2.1) * near(s), side = wide ? 1.8 : 0;
  const shake = Math.exp(-s * 7) * 0.05; // on a wide screen the flower stands on the right, beside the code
  return { eye: [far * Math.sin(an) + shake * Math.sin(s * 71), 1.35 + 0.35 * Math.sin(a * 2 + 1) + 0.5 * near(s) + lift + shake * Math.cos(s * 57), far * Math.cos(an)], look: [0.04 - side * Math.cos(an), wide ? -0.1 : 0.3 - 0.2 * far, side * Math.sin(an)] };
}

// grid: how fine each petal is; grains and dust: how many points
export function createFlower(gl, { grid = [16, 20], grains = 60000, dust = 2500, shadow = 1024 } = {}) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This browser cannot draw in high colour.');
  gl.getExtension('OES_texture_float_linear');
  const program = (vert, frag) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); const at = {};
    return { p, at: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  };
  const P = { petal: program(src.petalVert, src.petalFrag), grain: program(src.grainVert, src.grainFrag), stem: program(src.stemVert, src.stemFrag), dust: program(src.dustVert, src.dustFrag), world: program(src.quadVert, src.worldFrag), mix: program(src.quadVert, src.mixFrag), bright: program(src.quadVert, src.brightFrag), blur: program(src.quadVert, src.blurFrag), last: program(src.quadVert, src.lastFrag) };
  // a small block of random numbers that tiles in every direction; everything cloudy or speckled comes from it
  const N = gl.createTexture(), bytes = new Uint8Array(4096); let seed = 7; for (let i = 0; i < 4096; i++) { seed = (seed * 48271) % 2147483647; bytes[i] = seed >> 12; }
  gl.bindTexture(gl.TEXTURE_3D, N); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 16, 16, 16, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  // one sheet of triangles, bent into every petal and round the stem
  const sheet = (w, h) => { const out = new Uint16Array(w * h * 6); let k = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = y * (w + 1) + x, b = a + w + 1; out.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; } const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, out, gl.STATIC_DRAW); return { v, n: out.length, size: [w, h] }; };
  const leaf = sheet(...grid), tube = sheet(14, 40), empty = gl.createVertexArray();
  // what the sun sees
  const Z = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, Z); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadow, shadow);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const seen = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, seen); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, Z, 0); gl.drawBuffers([gl.NONE]);

  let W = 0, H = 0, own = [], T = {}, both = [];
  const texture = (w, h) => {
    const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    own.push(() => gl.deleteTexture(x)); return x;
  };
  const target = (x) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); own.push(() => gl.deleteFramebuffer(f)); return f; };
  function resize(w, h) {
    if (w === W && h === H) return; own.forEach((f) => f()); own = []; T = {}; W = w; H = h;
    T.front = texture(W, H); T.front.to = target(T.front); T.all = texture(W, H); T.all.to = target(T.all); const x = W >> 1, y = H >> 1; T.back = texture(x, y); T.back.to = target(T.back);
    T.smooth = gl.createFramebuffer(); own.push(((f) => () => gl.deleteFramebuffer(f))(T.smooth)); gl.bindFramebuffer(gl.FRAMEBUFFER, T.smooth);
    for (const [at, format] of [[gl.COLOR_ATTACHMENT0, gl.RGBA16F], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]]) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); own.push(() => gl.deleteRenderbuffer(r)); }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('This browser cannot draw in high colour.');
    T.glow = []; for (let i = 1; i < 7; i++) { const x = Math.max(4, W >> i), y = Math.max(4, H >> i), p = texture(x, y), q = texture(x, y); T.glow.push({ x, y, p, q, P: target(p), Q: target(q) }); }
  }
  // use a program with these textures and numbers
  const use = (g, textures, numbers) => {
    gl.useProgram(g.p); let unit = 0;
    for (const [n, x] of Object.entries(textures)) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(n === 'N' ? gl.TEXTURE_3D : gl.TEXTURE_2D, x); gl.uniform1i(g.at(n), unit++); }
    for (const [n, v] of Object.entries(numbers)) if (typeof v === 'number') gl.uniform1f(g.at(n), v); else if (v.length === 16) gl.uniformMatrix4fv(g.at(n), false, v); else gl[`uniform${v.length}fv`](g.at(n), v);
  };
  const paint = (g, to, w, h, textures, numbers = {}) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); use(g, textures, numbers); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  return {
    // the evening flower and the night flower, from pair() in story.js
    setFlowers(two) { both = two; },
    // draw one moment; w and h in pixels
    draw(t, { w, h, turn = 0, lift = 0 }) {
      resize(w, h); const wide = w > h, cam = camera(t, turn, lift, wide), all = { t, res: [w, h], eye: cam.eye, look: cam.look, fov: wide ? 0.50 : 0.56, sun: SUN, lit: LIT }, px = (h / 1920) * (wide ? 1.35 : 1);
      const lives = both.map((f, i) => ({ ...life(t, i), f })), now = lives[t < HALF ? 0 : 1], lamp = now.f.colour[3], s = t % HALF, beat = (s % 0.8) / 0.8;
      const flowers = lives.filter((l) => l.here).map(({ f, open, leave, arrive, s: age }) => ({ n: f.shape[0], moving: leave > 0 || arrive < 1, set: { open, leave, arrive, seed: f.seed, night: f.night, shape: f.shape, heart: f.colour[0], petal: f.colour[1], edge: f.colour[2], lamp: f.colour[3].map((x) => x * (1 + 2.2 * Math.exp(-Math.max(0, age) * 2.2) * (age > 0 ? 1 : 0.2) + 0.7 * hit(age))) } }));
      const solid = (dark) => {
        for (const f of flowers) { use(P.petal, { N, Z: dark ? null : Z }, { ...all, ...f.set, grid: leaf.size, dark, beat: beat * 1.5 - 0.1 }); gl.bindVertexArray(leaf.v); gl.drawElementsInstanced(gl.TRIANGLES, leaf.n, gl.UNSIGNED_SHORT, 0, f.n + 7); }
        use(P.stem, { N }, { ...all, grid: tube.size, dark, world: now.f.night, lamp }); gl.bindVertexArray(tube.v); gl.drawElements(gl.TRIANGLES, tube.n, gl.UNSIGNED_SHORT, 0);
      };
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, seen); gl.viewport(0, 0, shadow, shadow); gl.clear(gl.DEPTH_BUFFER_BIT); solid(1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.smooth); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); solid(0); gl.bindVertexArray(empty);
      for (const f of flowers) { use(P.grain, { N, Z }, { ...all, ...f.set, px: px * Math.min(3, (420000 / grains) ** 0.42), count: grains }); gl.drawArrays(gl.POINTS, 0, f.moving ? grains : Math.round(grains * 0.03)); }
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P.dust, { N }, { ...all, px: px * Math.min(1.6, (9000 / dust) ** 0.2), since: s, count: dust, world: now.f.night, lamp }); gl.drawArrays(gl.POINTS, 0, dust); gl.disable(gl.BLEND); gl.depthMask(true);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.smooth); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.front.to); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST);
      // where the flower is on the screen, for the ring and the glare
      const f = unit(cam.look.map((x, i) => x - cam.eye[i])), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), on = (p, far) => { const v = far ? p : p.map((x, i) => x - cam.eye[i]), z = dot(v, f); return [dot(v, r) / z / all.fov, dot(v, u) / z / all.fov]; };
      const g = on([0.40 + 0.02 * Math.sin(t), 0.16, -1], true), night = now.f.night, same = both[0].night === both[1].night;
      paint(P.world, T.back.to, W >> 1, H >> 1, { N }, { ...all, now: night, ring: same ? 9 : 4.4 * (1 - Math.exp(-s * 1.9)) + s, mid: on([0, 0.3, 0]), glare: [Math.min(g[0], (w / h) * 1.1), Math.min(g[1], 1.1)], lamp });
      paint(P.mix, T.all.to, W, H, { F: T.front, B: T.back }); let from = null;
      T.glow.forEach((g, i) => {
        if (i) paint(P.blur, g.P, g.x, g.y, { F: from }, { d: [0, 0] }); else paint(P.bright, g.P, g.x, g.y, { F: T.all });
        paint(P.blur, g.Q, g.x, g.y, { F: g.p }, { d: [1 / g.x, 0] }); paint(P.blur, g.P, g.x, g.y, { F: g.q }, { d: [0, 1 / g.y] }); from = g.p;
      });
      paint(P.last, null, W, H, { F: T.all, b1: T.glow[1].p, b2: T.glow[2].p, b3: T.glow[3].p, b4: T.glow[4].p, b5: T.glow[5].p }, { t, flash: Math.exp(-s * 5.5) * (1 - Math.exp(-s * 40)) });
    },
  };
}
