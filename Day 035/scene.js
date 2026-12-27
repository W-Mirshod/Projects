// The scene: from a grain of sand to a chip, and round again. Plain WebGL 2, no libraries.
import * as src from './shaders.js';
import { ball, box, beach, dune, plan, dies } from './shapes.js';
import { CITY, MELT, SLICE, PRINT, camera, heat, rise, pulled, printed, flash, white, smooth, clamp, mix, FLASHES } from './story.js';

const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const SUN = { sand: unit([0.07, 0.17, -0.98]), pull: [0, 1, 0], cut: [0, 1, 0], light: unit([-0.5, 0.75, -0.42]), town: unit([-0.62, 0.42, -0.66]) };
const ROOM = { sand: 0, pull: 1, cut: 2.4, light: 2, town: 3 };
const PITCH = 0.62, WAFER = 3;

export function createScene(gl, quality = {}) {
  const Q = { grains: 2600, ball: 2, hero: 3, boxes: 2400, near: 260, shadow: 1024, round: 72, samples: 4, corners: 2, ...quality };
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This browser cannot draw in high color.');
  const program = (vert, frag) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('This browser cannot draw the scene.'); const at = {};
    return { p, at: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  };
  const quad = src.quadVert, P = {}, make = { beach: [quad, 'beachFrag'], grain: ['grainVert', 'grainFrag'], grainS: ['grainVert', 'shadowFrag'], chip: ['chipVert', 'chipFrag'], chipS: ['chipVert', 'shadowFrag'], furnace: [quad, 'furnaceFrag'], disc: ['discVert', 'discFrag'], lathe: ['latheVert', 'latheFrag'], lab: [quad, 'labFrag'], beam: [quad, 'beamFrag'], wire: ['wireVert', 'wireFrag'], town: [quad, 'townFrag'], house: ['houseVert', 'houseFrag'], houseS: ['houseVert', 'shadowFrag'], corner: [quad, 'cornerFrag'], cornerSoft: [quad, 'cornerSoft'], lens: [quad, 'lensFrag'], bright: [quad, 'brightFrag'], blur: [quad, 'blurFrag'], last: [quad, 'lastFrag'] };
  for (const [k, [v, f]] of Object.entries(make)) P[k] = program(src[v] ?? v, src[f]);

  const tex = (target, set, smooth, wrap) => { const x = gl.createTexture(); gl.bindTexture(target, x); set(); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, smooth[0]); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, smooth[1]); for (const k of target === gl.TEXTURE_3D ? [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R] : [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(target, k, wrap); return x; };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  // a small block of random numbers that tiles in every direction
  const bytes = new Uint8Array(4096); let n = 7; for (let i = 0; i < 4096; i++) { n = (n * 48271) % 2147483647; bytes[i] = n >> 12; }
  const N = tex(gl.TEXTURE_3D, () => gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 16, 16, 16, 0, gl.RED, gl.UNSIGNED_BYTE, bytes), [gl.LINEAR, gl.LINEAR], gl.REPEAT);
  const none = tex(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)), [gl.NEAREST, gl.NEAREST], gl.CLAMP_TO_EDGE);
  const order = new Uint8Array(81), squares = dies(PITCH, WAFER - 0.06).slice(0, FLASHES.length); squares.forEach(([i, j], k) => { order[(j + 4) * 9 + i + 4] = k + 1; });
  const O = tex(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 9, 9, 0, gl.RED, gl.UNSIGNED_BYTE, order), [gl.NEAREST, gl.NEAREST], gl.CLAMP_TO_EDGE);
  const C = tex(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(512 * 512 * 4)), [gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR], gl.CLAMP_TO_EDGE);

  // lists of points
  const buffer = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const shape = (...parts) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); let at = 0; for (const [b, sizes, each] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, b); const all = sizes.reduce((a, c) => a + c) * 4; let o = 0; for (const s of sizes) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, s, gl.FLOAT, false, all, o); gl.vertexAttribDivisor(at++, each); o += s * 4; } } return v; };
  // the corners of a ball are shared by its triangles, so each one is worked out once
  const list = (data) => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const mesh = (faces, ...parts) => { const v = shape(...parts); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces); return v; };
  const strips = (rows, round) => { const out = []; for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < round; i++) { const a = i / round, b = (i + 1) / round, p = rows[j], q = rows[j + 1]; out.push(a, p, b, p, b, q, a, p, b, q, a, q); } return new Float32Array(out); };
  const sand = beach(Q.grains), cube = buffer(box()), [large, faces] = ball(Q.hero), town = buffer(new Float32Array(8));
  const rim = strips([0, 1, 2, 3, 4, 5], Q.round), turnedShape = strips(Array.from({ length: 25 }, (_, i) => i / 24), Q.round);
  const S = { hero: [mesh(list(faces), [buffer(large), [3], 0], [buffer(new Float32Array(4)), [4], 1]), faces.length, 1, 1], cube: [shape([cube, [3, 3], 0]), 36, 1], town: [shape([cube, [3, 3], 0], [town, [4, 4], 1]), 36, 0], disc: [shape([buffer(rim), [2], 0]), rim.length / 2, 1], lathe: [shape([buffer(turnedShape), [2], 0]), turnedShape.length / 2, 1], none: [gl.createVertexArray(), 0, 0] };

  // the beach in rows, so that rows behind the camera are left out and rows far away use a simpler ball
  const balls = [ball(Q.ball), ball(Math.min(Q.ball, 2))].map(([p, f]) => [buffer(p), list(f), f.length]), rows = [];
  for (let i = 0; i < sand.length; ) { const top = sand[i + 2]; let j = i; while (j < sand.length && sand[j + 2] > top - 2.5) j += 4; const b = buffer(sand.slice(i, j)); rows.push([top, ...balls.map(([v, l, n]) => [mesh(l, [v, [3], 0], [b, [4], 1]), n, (j - i) / 4, 1])]); i = j; }

  let W = 0, H = 0, own = [], T = {};
  const target = (w, h, format = gl.RGBA16F) => {
    const p = gl.createTexture(), to = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, p); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p, 0); own.push(() => { gl.deleteTexture(p); gl.deleteFramebuffer(to); }); return { p, to, x: w, y: h };
  };
  const Z = gl.createTexture(), ZF = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, Z); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, Q.shadow, Q.shadow);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, ZF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, Z, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  function resize(w, h) {
    if (w === W && h === H) return; own.forEach((f) => f()); own = []; W = w; H = h; T = { all: target(W, H), soft: target(W, H) }; const c = Q.corners; T.c1 = target(Math.ceil(W / c), Math.ceil(H / c)); T.c2 = target(T.c1.x, T.c1.y); T.beam = target(Math.ceil(W / c), Math.ceil(H / c));
    T.many = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.many); own.push(() => gl.deleteFramebuffer(T.many));
    for (const [at, format] of [[gl.COLOR_ATTACHMENT0, gl.RGBA16F], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]]) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Q.samples, format, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); own.push(() => gl.deleteRenderbuffer(r)); }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('This browser cannot draw in high color.');
    T.glow = []; for (let i = 1; i < 7; i++) { const x = Math.max(4, W >> i), y = Math.max(4, H >> i); T.glow.push([target(x, y), target(x, y)]); }
  }
  // use a program with these textures and numbers
  const use = (g, textures, numbers) => {
    gl.useProgram(g.p); let u = 0; for (const [k, x] of Object.entries(textures)) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(k === 'N' ? gl.TEXTURE_3D : gl.TEXTURE_2D, x); gl.uniform1i(g.at(k), u++); }
    for (const [k, v] of Object.entries(numbers)) if (typeof v === 'number') gl.uniform1f(g.at(k), v); else gl[`uniform${v.length}fv`](g.at(k), v);
  };
  const paint = (g, to, w, h, textures, numbers = {}) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); use(g, textures, { ...numbers, res: [w, h] }); gl.bindVertexArray(S.none[0]); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const put = ([v, count, times, faces], many = times) => { gl.bindVertexArray(v); if (faces) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, many); else gl.drawArraysInstanced(gl.TRIANGLES, 0, count, many); };
  let ready = false;

  return {
    // print another plan, or the one that was drawn by hand
    print(seed, mask) { const p = plan(seed, mask); gl.bindTexture(gl.TEXTURE_2D, C); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, p.map); gl.generateMipmap(gl.TEXTURE_2D); gl.bindBuffer(gl.ARRAY_BUFFER, town); gl.bufferData(gl.ARRAY_BUFFER, p.boxes, gl.STATIC_DRAW); S.town[2] = p.boxes.length / 8; ready = true; },
    // draw one moment; w and h in pixels
    draw(t, { w, h, turn = 0, lift = 0, shift = [0, 0.36], fov = 0.56, dt = 0, count = printed(t), blink = flash(t) }) {
      if (!ready) this.print(35); resize(w, h);
      const [where, at] = camera(t); let eye = at.slice(0, 3); const look = at.slice(3); { // the finger turns the view round the point it looks at
        const d = eye.map((x, i) => x - look[i]), a = turn, c = Math.cos(a), s = Math.sin(a), k = Math.hypot(...d); eye = [look[0] + d[0] * c + d[2] * s, look[1] + d[1] + lift * k * 0.12, look[2] - d[0] * s + d[2] * c]; }
      const far = Math.hypot(...eye.map((x, i) => x - look[i])), sun = SUN[where], all = { t, res: [w, h], shift, fov, eye, look, sun, room: ROOM[where], shade: 0, mid: [0, 0, 0], span: 10 }, base = { N, Z };
      const shadow = (draw, mid, span) => { Object.assign(all, { mid, span }); gl.bindFramebuffer(gl.FRAMEBUFFER, ZF); gl.viewport(0, 0, Q.shadow, Q.shadow); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); draw({ ...all, shade: 1 }); gl.disable(gl.DEPTH_TEST); };
      const begin = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, T.many); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); }, solid = () => gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); let focus = far, wide = 0.012, corner = 0.6, dark = 0.8, bloom = 1, beam = none;

      if (where === 'sand') {
        const hot = heat(t), up = rise(t), s0 = 1.02, hero = [0, dune(0, 0) + 0.50 + up, 0, s0], spin = t > MELT ? [0.6, 0.35] : [t * 0.55 * smooth(0, 2, t) + 0.6, 0.35 + 0.3 * smooth(0.2, 2.4, t)], chip = [0.2, dune(0, 13) + 1.05, 12.4, 4.2], tip = [0.35, 0.10, -0.05];
        const things = (set, S1) => { use(P['chip' + S1], S1 ? {} : { ...base, C, O }, { ...set, chip, tip }); put(S.cube); const g = { ...set, hero, spin, hot, only: 0 }; use(P['grain' + S1], S1 ? {} : base, g); for (const [z, fine, plain] of rows) if (z < eye[2] + 3.5 && !(set.shade && z < set.mid[2] - set.span * 1.4)) put(eye[2] - z < 15 ? fine : plain); use(P['grain' + S1], S1 ? {} : base, { ...g, only: 1 }); put(S.hero); };
        shadow((set) => things(set, 'S'), [0, 0, look[2] > 5 ? 9 : 1], look[2] > 5 ? 15 : 9); begin(); paint(P.beach, T.many, W, H, base, all); solid();
        gl.colorMask(false, false, false, false); things(all, 'S'); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); things(all, ''); gl.depthFunc(gl.LESS); // first how far, then the colors, so hidden grains cost nothing
        focus = t > 8 ? far * 0.97 : far - 0.6; wide = t > 8 && t < 15 ? 0.022 : 0.034; corner = 0.5; dark = 0.75; bloom = 0.75;
      } else if (where === 'pull') {
        const tall = pulled(t); begin(); paint(P.furnace, T.many, W, H, base, { ...all, tall }); solid();
        use(P.disc, { ...base, C, O }, { ...all, mode: 0, tall, open: 0, face: 0, thick: 0.075, polish: 0, turned: t * 1.6, lean3: [0, 0, 0], count: 0, flashing: 0, stage: [0, 0], PITCH, cutR: 1 }); put(S.disc, Math.ceil(tall / 0.075));
        use(P.lathe, base, { ...all, kind: 0, high: 12, big: 0.05, mid: [0, tall - 0.5, 0], flashing: 0 }); put(S.lathe); use(P.lathe, base, { ...all, kind: 0, high: 12, big: 0.17, mid: [0, tall + 0.55, 0], flashing: 0 }); put(S.lathe); wide = 0.010; bloom = 1.15;
      } else if (where === 'cut') {
        const open = smooth(SLICE + 0.48, SLICE + 1.0, t), face = smooth(SLICE + 1.1, PRINT - 0.05, t), polish = smooth(SLICE + 0.9, SLICE + 1.5, t), a = mix(0, 1, face), lean3 = [mix(-0.25, 1.5708, a), mix(-0.62, 0, a), 0];
        begin(); paint(P.lab, T.many, W, H, base, { ...all, stage: [0, 0], flashing: 0 }); solid();
        use(P.disc, { ...base, C, O }, { ...all, mode: 1, tall: 0, open, face, thick: 0.075, polish, turned: 0, lean3, count: 0, flashing: 0, stage: [0, 0], PITCH, cutR: 1 }); put(S.disc, 71);
        const sweep = mix(1.9, -2.2, clamp((t - SLICE) / 0.5)); if (t < SLICE + 0.6) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ZERO); gl.depthMask(false); use(P.wire, base, { ...all, sweep, lean3, flashing: 1 }); gl.bindVertexArray(S.none[0]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 24); gl.disable(gl.BLEND); gl.depthMask(true); }
        wide = 0.03 * (1 - face); corner = 0.35;
      } else if (where === 'light') {
        // the disc glides so that the next square is under the light
        const k = Math.min(squares.length - 1, Math.max(0, count - 1)), k2 = Math.min(squares.length - 1, k + 1), now = FLASHES[k], next = FLASHES[k2], go = next > now ? smooth(now + (next - now) * 0.35, next - (next - now) * 0.08, t) : 0, stage = [0, 1].map((i) => -mix(squares[k][i], squares[k2][i], go) * PITCH);
        begin(); paint(P.lab, T.many, W, H, base, { ...all, stage, flashing: blink }); solid();
        use(P.disc, { ...base, C, O }, { ...all, mid: [stage[0], 0, stage[1]], mode: 2, tall: 0, open: 1, face: 0, thick: 0.05, polish: 1, turned: 0, lean3: [0, 0, 0], count, flashing: blink, stage, PITCH, cutR: WAFER }); put(S.disc, 1);
        for (const y of [2.62, 3.1, 3.58]) { use(P.lathe, base, { ...all, kind: 2, high: 0.12, big: 1.12, mid: [0, y, 0], flashing: blink }); put(S.lathe); }
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); for (const [y, big, high] of [[2.62, 1.0, 0.16], [3.1, 1.02, 0.24], [3.58, 1.0, 0.18]]) { use(P.lathe, base, { ...all, kind: 1, high, big, mid: [0, y, 0], flashing: blink }); put(S.lathe); } gl.disable(gl.BLEND); gl.depthMask(true);
        wide = 0.014; focus = mix(far, far, 1); corner = 0.4;
      } else {
        const f = (l) => { const s = t - CITY - l * 0.5; return s < -0.12 ? 0 : s < 0 ? 1 + s / 0.12 : Math.exp(-s * 6) * 0.6; }, flashes = [f(0), f(1), f(2), f(3)];
        const things = (set, S1, x, z, still, many) => { use(P['house' + S1], S1 ? {} : { ...base, C, O }, { ...set, START: CITY, cell: [x, z], still }); put(S.town, Math.min(S.town[2], many)); };
        shadow((set) => things(set, 'S', 0, 0, 0, Q.boxes), [0, 0, 0], 15.5); begin(); paint(P.town, T.many, W, H, { ...base, C, O }, { ...all, flashes }); solid(); things(all, '', 0, 0, 0, Q.boxes); for (let i = -1; i < 2; i++) for (let j = -2; j < 1; j++) if (i || j) things(all, '', i * 21.6, j * 21.6, 1, Q.near);
        wide = 0.012; corner = 0.7; dark = 0.85; bloom = 0.8;
      }
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.all.to); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      if (where === 'light') { paint(P.beam, T.beam.to, T.beam.x, T.beam.y, { ...base, C, D: T.all.p }, { ...all, flashing: blink, half1: PITCH / 2.12 }); beam = T.beam.p; }
      paint(P.corner, T.c1.to, T.c1.x, T.c1.y, { F: T.all.p }, { t, fov, wide: corner }); paint(P.cornerSoft, T.c2.to, T.c2.x, T.c2.y, { F: T.c1.p }, { d: [1 / T.c1.x, 0] }); paint(P.cornerSoft, T.c1.to, T.c1.x, T.c1.y, { F: T.c2.p }, { d: [0, 1 / T.c1.y] });
      paint(P.lens, T.soft.to, W, H, { F: T.all.p, A: T.c1.p, B: beam }, { t, focus, wide, dark });
      let from = T.soft.p; T.glow.forEach(([a, b], i) => { paint(i ? P.blur : P.bright, a.to, a.x, a.y, { F: from }, i ? { d: [0, 0] } : {}); paint(P.blur, b.to, b.x, b.y, { F: a.p }, { d: [1 / a.x, 0] }); paint(P.blur, a.to, a.x, a.y, { F: b.p }, { d: [0, 1 / a.y] }); from = a.p; });
      paint(P.last, null, W, H, { F: T.soft.p, ...Object.fromEntries(T.glow.map(([a], i) => [`b${i}`, a.p])) }, { t, white: white(t), bloom, warm: t > 2 && t < 3.5 ? 1 : 0 });
    },
  };
}
