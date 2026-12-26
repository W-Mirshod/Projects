// The scene: a whale made of a formula, swimming through a sea of clouds. Plain WebGL 2, no libraries.
import * as src from './shaders.js';

export const LOOP = 13;
const TAU = Math.PI * 2, PARTS = [[0, 1, 1], [1, .52, .2], [2, .38, .2], [3, .38, .2]]; // body, tail, two fins: number, and how fine each mesh is
const height = (a) => -2.3 + 7.7 * (0.03 + 0.97 * (0.5 + 0.5 * Math.sin(a))) ** 0.62;
const path = (s) => { const a = (TAU * s) / LOOP; return [3.5 * s, height(a), 1.2 * Math.sin(a + 1)]; };
const spine = (k, t) => { const p = path(t + ((0.42 - k) * 10) / 3.5); p[1] += 0.95 * k * k * Math.sin((TAU * t * 4) / LOOP - k * 4.2); return p; };

// where the camera is at a moment; turn and lift come from the finger
export function camera(t, turn = 0, lift = 0, wide = false) {
  const a = (TAU * t) / LOOP, x = 3.5 * t, y = height(a), an = 0.8 + 0.3 * Math.sin(a + 0.9) + turn, far = (wide ? 10.6 : 9.6) + 1.3 * Math.sin(a + 2.6), side = wide ? 2.5 : 0; // on a wide screen the whale swims on the right, beside the code
  return { eye: [x + far * Math.sin(an), 3.25 + 0.75 * Math.sin(a + 0.1) + lift, far * Math.cos(an)], look: [x + 0.55 - side * Math.cos(an), 1.5 + 0.66 * (y - 1.5) - (wide ? 0.75 : 2.15), 0.2 + side * Math.sin(an)] };
}

// size: { grid, sparks, steps, clouds } sets how fine everything is; the page lowers it on slower phones
export function createWhale(gl, { grid = [260, 220], sparks = 60000 } = {}) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This browser cannot draw in high colour.');
  gl.getExtension('OES_texture_float_linear');
  const program = (vert, frag) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); const at = {};
    return { p, at: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  };
  const P = { body: program(src.bodyVert, src.bodyFrag), sparks: program(src.sparkVert, src.sparkFrag), name: program(src.nameVert, src.sparkFrag), clouds: program(src.quadVert, src.cloudFrag), bright: program(src.quadVert, src.brightFrag), blur: program(src.quadVert, src.blurFrag), last: program(src.quadVert, src.lastFrag) };
  // a small block of random numbers that tiles in every direction; everything cloudy or speckled comes from it
  const N = gl.createTexture(), bytes = new Uint8Array(4096); let seed = 7; for (let i = 0; i < 4096; i++) { seed = (seed * 48271) % 2147483647; bytes[i] = seed >> 12; }
  gl.bindTexture(gl.TEXTURE_3D, N); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 16, 16, 16, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  const empty = gl.createVertexArray(), letters = gl.createVertexArray(), spots = gl.createBuffer(); let count = 0;
  gl.bindVertexArray(letters); gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(empty);

  let W = 0, H = 0, cw = 0, ch = 0, own = [], T = {};
  const texture = (w, h) => {
    const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    own.push(() => gl.deleteTexture(x)); return x;
  };
  const target = (...tx) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); tx.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(tx.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); own.push(() => gl.deleteFramebuffer(f)); return f; };
  const buffer = (format, w, h, n) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, format, w, h); own.push(() => gl.deleteRenderbuffer(r)); return r; };
  const attach = (at, r) => gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r);
  function resize(w, h, part) {
    const a = Math.max(8, Math.round(w * part)), b = Math.max(8, Math.round(h * part)); if (w === W && h === H && a === cw && b === ch) return;
    own.forEach((f) => f()); own = []; T = {}; W = w; H = h; cw = a; ch = b;
    T.front = texture(cw, ch); T.back = texture(cw, ch); T.air = target(T.front, T.back);
    T.whale = texture(W, H); T.far = texture(W, H); T.points = texture(W, H);
    T.solid = target(T.whale, T.far); T.only = [target(T.whale), target(T.far)]; T.light = target(T.points); attach(gl.DEPTH_ATTACHMENT, buffer(gl.DEPTH_COMPONENT24, W, H));
    T.smooth = gl.createFramebuffer(); own.push(((f) => () => gl.deleteFramebuffer(f))(T.smooth)); gl.bindFramebuffer(gl.FRAMEBUFFER, T.smooth);
    for (const i of [0, 1]) attach(gl.COLOR_ATTACHMENT0 + i, buffer(gl.RGBA16F, W, H, 4)); attach(gl.DEPTH_ATTACHMENT, buffer(gl.DEPTH_COMPONENT24, W, H, 4)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    T.glow = []; for (let i = 1; i < 7; i++) { const x = Math.max(4, W >> i), y = Math.max(4, H >> i), p = texture(x, y), q = texture(x, y); T.glow.push({ x, y, p, q, P: target(p), Q: target(q) }); }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('This browser cannot draw in high colour.');
  }
  // use a program with these textures and numbers
  const use = (g, textures, numbers) => {
    gl.useProgram(g.p); let unit = 0;
    for (const [n, x] of Object.entries(textures)) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(n === 'N' ? gl.TEXTURE_3D : gl.TEXTURE_2D, x); gl.uniform1i(g.at(n), unit++); }
    for (const [n, v] of Object.entries(numbers)) if (typeof v === 'number') gl.uniform1f(g.at(n), v); else gl[`uniform${v.length}fv`](g.at(n), v);
  };
  const paint = (g, to, w, h, textures, numbers = {}) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); use(g, textures, numbers); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  return {
    // the letters of the name as points, from -0.5 to 0.5 across
    setName(points) { count = points.length / 2; gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW); },
    // draw one moment; w and h in pixels, clouds is the share of those pixels that the clouds get
    draw(t, { w, h, clouds = 0.5, steps = 110, turn = 0, lift = 0, show = 0, box = [0, 0.7, 1.4, 0.2] }) {
      resize(w, h, clouds); const cam = camera(t, turn, lift, w > h), all = { t, res: [w, h], eye: cam.eye, look: cam.look, fov: w > h ? 0.68 : 0.98 }, px = (h / 1920) * (w > h ? 1.5 : 1);
      gl.bindVertexArray(empty); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      // the whale, with smooth edges
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.smooth); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); use(P.body, { N }, all);
      for (const [n, a, b] of PARTS) { const g = [Math.round(grid[0] * a), Math.round(grid[1] * b)]; gl.uniform2fv(P.body.at('grid'), g); gl.uniform1f(P.body.at('part'), n); gl.drawArrays(gl.TRIANGLES, 0, g[0] * g[1] * 6); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.smooth);
      for (const i of [0, 1]) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.only[i]); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.light); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      // sparks and the name are light, so they add up
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.light); gl.clear(gl.COLOR_BUFFER_BIT); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      use(P.sparks, { N }, { ...all, px, gain: 0.5 * Math.min(4, 110000 / sparks) ** 0.6 }); gl.drawArrays(gl.POINTS, 0, sparks);
      if (count && show > 0) { gl.bindVertexArray(letters); use(P.name, { N }, { t, px, show, box, gain: 1 }); gl.drawArrays(gl.POINTS, 0, count); gl.bindVertexArray(empty); }
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      const S = new Float32Array(21); for (let i = 0; i < 7; i++) S.set(spine(i / 6, t), i * 3);
      gl.useProgram(P.clouds.p); gl.uniform3fv(P.clouds.at('S'), S);
      paint(P.clouds, T.air, cw, ch, { N, Z: T.far }, { ...all, steps, fine: clouds < 0.95 ? 0 : 1, jit: [(t * 37) % 17, (t * 91) % 13] });
      const four = { F: T.front, B: T.back, P: T.points, W: T.whale }; let from = null;
      T.glow.forEach((g, i) => {
        if (i) paint(P.blur, g.P, g.x, g.y, { F: from }, { d: [0, 0] }); else paint(P.bright, g.P, g.x, g.y, four);
        paint(P.blur, g.Q, g.x, g.y, { F: g.p }, { d: [1 / g.x, 0] }); paint(P.blur, g.P, g.x, g.y, { F: g.q }, { d: [0, 1 / g.y] }); from = g.p;
      });
      paint(P.last, null, W, H, { ...four, b1: T.glow[1].p, b2: T.glow[2].p, b3: T.glow[3].p, b4: T.glow[4].p, b5: T.glow[5].p }, { t, soft: clouds < 0.95 ? [1 / cw, 1 / ch] : [0, 0] });
    },
  };
}
