// The houses, the glass tubes, the water, the rain and the haze, in GLSL for WebGL 2.
// Lines between "@show" and "@end" are also what the page shows at the bottom.
import { height } from './story.js';
import { bend } from './neon.js';

const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
const VIEW = `
uniform vec3 eye, R, U, F; uniform vec2 lens, shift; uniform float mir;
const float NEAR = .008, FAR = 190.;
vec4 project(vec3 p) { p.y *= mir; p -= eye; float z = dot(p, F); return vec4(vec2(dot(p, R), dot(p, U)) * lens + shift * z, z * (FAR + NEAR) / (FAR - NEAR) - 2. * FAR * NEAR / (FAR - NEAR), z); }
`;
// every second stretch of street is the mirror image of the one before
const CELL = `
const float STREET = 64.;
vec3 cell(vec3 p) { float k = floor(p.z / STREET); return vec3(mod(k, 2.) > .5 ? -p.x : p.x, p.y, p.z - k * STREET); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 hash3(float n) { return fract(sin(vec3(n, n + 1.7, n + 3.1)) * vec3(43758.5453, 22578.1459, 19642.3490)); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float cloud(vec2 p) { return noise(p) * .5 + noise(p * 2.13 + 7.1) * .27 + noise(p * 4.31 + 3.7) * .15 + noise(p * 8.7 + 1.3) * .08; }
`;
const LIGHTS = `
const int COUNT = 26;
uniform vec4 lampAt[COUNT]; uniform vec3 lampCol[COUNT];
`;

export const boxVert = HEAD + VIEW + CELL + `
layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aHalf; layout(location = 2) in vec4 aCol;
uniform float base, odd;
out vec3 at, own, half3; flat out vec3 nor, col; flat out float mat, seed;
void main() {
  int f = gl_VertexID / 6, v = gl_VertexID % 6; vec2 q = vec2(v == 1 || v == 2 || v == 4, v == 2 || v == 4 || v == 5) * 2. - 1.; float s = f < 3 ? 1. : -1.; int a = f % 3;
  vec3 c = a == 0 ? vec3(s, q) : a == 1 ? vec3(q.y, s, q.x) : vec3(q, s); nor = a == 0 ? vec3(s, 0, 0) : a == 1 ? vec3(0, s, 0) : vec3(0, 0, s);
  own = c * aHalf.xyz; half3 = aHalf.xyz; vec3 p = aAt.xyz + own; if (odd > .5) { p.x = -p.x; nor.x = -nor.x; } p.z += base;
  at = p; col = aCol.rgb; mat = aAt.w; seed = aHalf.w; gl_Position = project(p);
}`;
export const boxFrag = HEAD + CELL + LIGHTS + `
in vec3 at, own, half3; flat in vec3 nor, col; flat in float mat, seed;
uniform vec3 seen, air, sky, F; uniform float beat, wave; out vec4 o;
// a lit room behind a flat window: follow the look into a box and see which side it hits
vec3 room(vec2 p, vec2 size, vec3 v, float id, vec3 lamp) {
  vec3 q = vec3(p, 0.), d = vec3(v.xy, max(v.z, .02)), s = vec3(size * vec2(1., 1.15), 1.9), k = min(min((sign(d.x) * s.x - q.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), (sign(d.y) * s.y - q.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y)), s.z / d.z) * vec3(1); vec3 h = q + d * k.x;
  float back = step(s.z - .01, h.z); vec2 w = h.xy / s.xy; vec3 r = hash3(id);
  float shade = .35 + .65 * exp(-length(h - vec3(0., s.y * .8, .9)) * .75); vec3 c = mix(vec3(.75, .68, .6), vec3(.45, .55, .6), r.x) * shade;
  if (back > .5) { float shelf = step(.55, fract(w.y * 2.3 + r.y)) * step(abs(w.x + r.z - .5), .45); c *= mix(1., .25 + .5 * hash(floor(vec2(w.x * 9., w.y * 2.3 + r.y)) + id), shelf); c *= 1. - .8 * smoothstep(.16, .13, length((w - vec2(r.y - .5, -.35)) * vec2(1., .55))) * step(.6, r.z); }
  return c * lamp + lamp * lamp * 1.4 * smoothstep(.22, .05, length((h - vec3(0., s.y * .95, .9)).xz)) * step(s.y * .9, h.y);
}
void main() {
  vec3 c = cell(at), v = normalize(at - seen), n = nor, base = col, glow = vec3(0); float d = length(at - seen), wet = .35, rough = .5, near = smoothstep(26., 6., d);
  vec2 p = abs(nor.x) > .5 ? vec2(c.z, at.y) : abs(nor.y) > .5 ? c.xz : vec2(c.x, at.y), h = abs(nor.x) > .5 ? half3.zy : abs(nor.y) > .5 ? half3.xz : half3.xy, l = abs(nor.x) > .5 ? own.zy : abs(nor.y) > .5 ? own.xz : own.xy;
  float edge = min(h.x - abs(l.x), h.y - abs(l.y)); vec3 V = abs(nor.x) > .5 ? vec3(v.z, v.y, abs(v.x)) : vec3(v.x, v.y, abs(v.z));
  int m = int(mat + .5);
  if (m == 0) { // plaster and tile, with streaks where rain has run for years
    float streak = noise(vec2(p.x * 5., p.y * .22)) * noise(vec2(p.x * 17., p.y * .5 + 4.)), grime = cloud(p * .7); base *= (.55 + .75 * grime) * (1. - .75 * streak);
    if (seed > .45) { vec2 t = p / vec2(.21, .105); t.x += .5 * mod(floor(t.y), 2.); vec2 e = abs(fract(t) - .5); base *= mix(1., mix(.45, .85 + .3 * hash(floor(t)), smoothstep(.5, .43, max(e.x, e.y * 1.0))), near); rough = .3; } else base *= mix(1., smoothstep(.0, .03, abs(fract(p.y / 1.52) - .5) * 1.), .6 * near);
    float bump = noise(p * 14.) - .5; n = normalize(n + .22 * near * vec3(bump, noise(p * 14. + 9.) - .5, bump)); wet = .5;
  } else if (m == 1) { base = mix(vec3(.05, .055, .06), base * .25, .4) * (.7 + .5 * noise(p * 9.)); rough = .22; wet = .9; }
  else if (m == 2) {
    float on = fract(seed * 91.7), tone = fract(seed * 37.3), blind = step(.62, fract(seed * 13.1)); vec3 lamp = tone < .6 ? vec3(1., .62, .30) : tone < .86 ? vec3(.75, .9, 1.) * .85 : tone < .93 ? vec3(1., .3, .35) : vec3(.35, .95, .8); base = vec3(.012); rough = .1; wet = 1.;
    if (on < .60) { vec3 r = room(l, h, V, seed * 571., lamp * (.35 + .9 * fract(seed * 7.7))); float slat = smoothstep(.2, .5, abs(fract(l.y * 14.) - .5)); r = mix(r, lamp * (.10 + .34 * slat) * (.7 + .3 * l.y / h.y), blind * step(-h.y + 1.6 * h.y * fract(seed * 3.3), l.y)); float cloth = smoothstep(.02, .0, h.x * (.35 + .4 * fract(seed * 5.1)) - abs(l.x)); r = mix(r, lamp * (.22 + .12 * sin(l.x * 60.)), cloth * (1. - blind) * .85); glow = r * 1.15; }
    glow *= .85 + .3 * noise(p * vec2(40., 9.));
  } else if (m == 3) { // a shop, deep, with shelves
    vec3 r = room(l * vec2(.62, 1.), vec2(h.x * .62, h.y), V, seed * 97., col * 1.5); vec2 g = vec2(l.x * 3.2, l.y * 2.2); float goods = hash(floor(g) + seed * 50.); r += col * .55 * goods * smoothstep(.5, .2, abs(fract(g.x) - .5)) * smoothstep(.5, .3, abs(fract(g.y) - .5)) * smoothstep(-1., .4, sin(l.x * 1.3 + seed * 20.)) * (.5 + hash3(goods * 90.)); float post = smoothstep(.028, .05, abs(fract(l.x / 1.05 + .5) - .5) * 1.05) * smoothstep(.03, .05, abs(l.y - h.y * .42)) * smoothstep(-h.y, -h.y + .06, l.y - .32); glow = r * .56 * (1. - .5 * smoothstep(.6, .85, noise(p * vec2(9., 2.)))) * (.55 + .45 * smoothstep(-h.y, h.y * .8, l.y)) * mix(1., post, .92); base = vec3(.02); rough = .08; wet = 1.;
  } else if (m == 4) { vec2 q = l; float r = length(q), fan = smoothstep(.2, .19, r); base *= .7 + .4 * noise(p * 20.); base = mix(base, vec3(.02) + .12 * step(.5, fract(r * 26.)), fan * step(.5, abs(nor.x))); base *= .6 + .4 * smoothstep(0., .02, edge); }
  else if (m == 5) { base *= .8 + .3 * noise(p * 7.); base = mix(vec3(.10), base, smoothstep(.0, .035, edge)); rough = .18; wet = .8; }
  else if (m == 6) { float tubes = .72 + .28 * cos(l.y * 9.); vec3 g = col * (.60 + .4 * smoothstep(0., .2, edge)) * tubes; glow = abs(nor.y) > .5 ? vec3(0) : mix(g, vec3(dot(g, vec3(.4))), .22) * 1.55 * (.9 + .2 * noise(p * 3.)) * (abs(nor.z) > .5 || abs(nor.x) < .5 ? 1. : .5); base = vec3(.1); rough = .15; wet = .7; }
  else if (m == 7) { base *= .55 + .45 * step(.5, fract(l.x * 1.6)); base *= .7 + .5 * noise(p * 6.); rough = .35; }
  else if (m == 8) { // a wall of small lights showing slow waves
    vec2 g = p / .085, k = (floor(g) + .5) * .085; vec2 u = k - vec2(nor.x * at.x > 0. ? 0. : 0., 0.); float w = 0.; for (int i = 0; i < 4; i++) { float a = float(i); w += sin(u.x * (1.3 + a * .7) + u.y * (.9 + .5 * a) * (mod(a, 2.) * 2. - 1.) + wave * (1. + mod(a, 3.)) + a * 1.9); }
    float dotted = mix(.42, smoothstep(.48, .22, length(fract(g) - .5)), near), band = smoothstep(.15, .95, abs(sin(w * 1.1))); vec3 a = mix(col, vec3(1., .42, .22), .5 + .5 * sin(w + u.y * .8)); glow = a * band * dotted * 2.1 + col * .05; base = vec3(.02); if (edge < .06) { glow = vec3(0); base = vec3(.05); } if (abs(nor.y) > .5) glow = vec3(0);
  } else if (m == 9) { base = col * .25; if (nor.x * at.x < 0. || nor.z < 0.) { vec2 g = vec2(l.x * 7.5, l.y * 4.2), i = floor(g), f = fract(g) - .5; float shelf = step(-.35, l.y) * smoothstep(0., .05, edge - .05), can = smoothstep(.30, .24, abs(f.x)) * smoothstep(.42, .36, abs(f.y + .05)); vec3 a = .25 + .75 * hash3(hash(i + floor(seed * 90.)) * 60.); glow = shelf * mix(vec3(.7, .85, 1.) * .34, a * a * .75 * (.9 - .8 * abs(f.x)), can) * (nor.z < 0. ? .0 : 1.) + col * .8 * smoothstep(.03, .02, abs(l.y + .5)) * step(.05, edge); } rough = .2; }
  else { base = vec3(.10, .11, .115) * (.55 + .45 * smoothstep(-.6, .6, sin(l.y * 42.))) * (.6 + .6 * cloud(p * 1.4)); rough = .3; wet = .7; }

  // light from every sign near by
  vec3 sum = vec3(0), shine = vec3(0); float gloss = mix(12., 160., 1. - rough);
  for (int i = 0; i < COUNT; i++) {
    vec3 to = lampAt[i].xyz - at; float q = dot(to, to), k = 1. / (q + .35); to *= inversesqrt(q); float w = max(0., dot(n, to) * .8 + .2);
    sum += lampCol[i] * k * w; vec3 r = normalize(to - v); shine += lampCol[i] * k * pow(max(0., dot(n, r)), gloss) * gloss * .055 * step(0., dot(nor, to));
  }
  float down = smoothstep(-.5, 3., at.y), rim = pow(1. - abs(dot(n, v)), 4.); vec3 fill = mix(air * 1.6, sky * 1.4, .5 + .5 * n.y) * (.35 + .65 * down);
  vec3 lit = base * (sum * 2.1 + fill) + shine * wet + glow + rim * wet * (air * 1.1 + sum * .05);
  if (m == 0) lit *= 1. - .45 * smoothstep(.5, .0, at.y);
  o = vec4(lit, d);
}`;

export const tubeVert = HEAD + VIEW + `
layout(location = 0) in vec4 aA; layout(location = 1) in vec4 aB; layout(location = 2) in vec4 aCol;
uniform float base, odd, level[64], px, flipName; uniform vec3 seen;
out vec2 q; out vec3 at; flat out vec3 col; flat out float on, len, rad, thin;
void main() {
  vec3 a = aA.xyz, b = aB.xyz; if (odd > .5) { a.x = -a.x; b.x = -b.x; } if (aCol.w > .5 && flipName > .5) { a.x = -a.x; b.x = -b.x; } a.z += base; b.z += base;
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec3 d = b - a; len = length(d); d /= max(len, 1e-5); vec3 m = mix(a, b, k.x), e = m - seen; float far = length(e), r = aB.w, least = px * far * .75; thin = min(1., r / least); r = max(r, least);
  vec3 s = cross(d, e / far); s /= max(length(s), 1e-3); vec3 p = m + d * (k.x * 2. - 1.) * r + s * (k.y * 2. - 1.) * r; q = vec2(mix(-r, len + r, k.x), (k.y * 2. - 1.) * r); rad = r; at = p; col = aCol.rgb; on = aA.w < -.5 ? -1. : level[int(aA.w + .5)]; gl_Position = project(p);
}`;
export const tubeFrag = HEAD + LIGHTS + `
in vec2 q; in vec3 at; flat in vec3 col; flat in float on, len, rad, thin; uniform vec3 seen, air; out vec4 o;
void main() {
  float x = length(vec2(q.x - clamp(q.x, 0., len), q.y)) / rad; if (x > 1.) discard; float d = length(at - seen);
  // @show glass
  // a bent glass tube: white hot gas inside,
  // color where the glass is seen edge on
  float deep = sqrt(1. - x * x);
  vec3 gas = mix(col, vec3(1, .93, .86),
    .30 * smoothstep(.55, 1., deep));
  vec3 light = gas * (.45 + deep) * on * 2.0;
  vec3 off = vec3(.10) * (.3 + pow(x, 3.));
  // @end
  if (on < -.5) { vec3 s = vec3(0); for (int i = 0; i < COUNT; i++) { vec3 to = lampAt[i].xyz - at; s += lampCol[i] / (dot(to, to) + .4); } o = vec4(col * (s * 1.2 + air) * (.35 + .65 * deep), d); return; }
  o = vec4((light + off) * mix(.35, 1., thin), d);
}`;

export const quadVert = `#version 300 es
out vec2 uv; void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0, 1); }`;

export const roadVert = HEAD + VIEW + `
uniform vec2 span; out vec3 at; void main() { vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); at = vec3((k.x * 2. - 1.) * 9., 0., mix(span.x, span.y, k.y)); gl_Position = project(at); }`;
export const roadFrag = HEAD + VIEW + CELL + LIGHTS + `
in vec3 at; uniform vec3 seen, air, sky; uniform sampler2D M; uniform float t, calm, low; out vec4 o;
// how much water lies here: 1 is a puddle, 0 is asphalt
float pool(vec2 p) {
  vec2 q = vec2(-p.x, p.y - STREET); float seam = smoothstep(STREET - 5., STREET, p.y), n = mix(cloud(p * .42 + 3.), cloud(q * .42 + 3.), seam);
  float mid = smoothstep(17., 25., p.y) * smoothstep(60., 53., p.y); return smoothstep(.47, .56, n + .10 * (1. - smoothstep(.6, 3.4, abs(p.x))) + .42 * mid * smoothstep(4.0, 2.6, abs(p.x)));
}
// @show rings
// every raindrop leaves a ring that grows
vec2 rings(vec2 p, float size, float n) {
  vec2 g = p / size, id = floor(g);
  vec2 f = fract(g) - .5;
  float when = hash(id + n) + t * (13. + n);
  float age = fract(when);
  f += .3 * (.5 - vec2(hash(id + n + 3.),
    hash(id + n + 8.)));
  float r = length(f), w = r - age * .34;
  float wave = sin(w * 70.) * exp(-w * w * 700.);
  return f / (r + .01) * wave
    * (1. - age) * smoothstep(.0, .06, age);
}
// @end
vec3 mirror(vec3 v, vec2 slope, float lod, float d) {
  // @show mirror
  // the puddle: bend the look with the ripple,
  // then find that point in the upside-down city
  vec3 n = normalize(vec3(slope.x, 1., slope.y));
  vec3 r = reflect(v, n); r.y = abs(r.y) + .004;
  vec3 hit = at + r * d;
  vec3 p = vec3(hit.x, -hit.y, hit.z) - eye;
  vec2 s = vec2(dot(p, R), dot(p, U)) * lens
    / max(dot(p, F), .05) + shift;
  return textureLod(M, s * .5 + .5, lod).rgb;
  // @end
}
void main() {
  vec3 c = cell(at), v = normalize(at - seen); float d = length(at - seen), flip = c.x * at.x < 0. ? -1. : 1., near = smoothstep(22., 3., d), h = max(abs(seen.y), .001), water = pool(c.xz);
  vec2 s = vec2(0); if (d < 26.) { s += rings(c.xz, .5, 0.) + rings(c.xz + .23, .34, 1.) * .8 + rings(c.xz + .11, .8, 2.) * 1.1; s *= .075 * smoothstep(26., 8., d); }
  s += (vec2(noise(c.xz * 1.7 + t * 40.), noise(c.xz * 1.7 + 30. - t * 40.)) - .5) * .012; s.x *= flip; s *= calm;
  float grain = noise(c.xz * 60.) , tar = cloud(c.xz * 2.3); vec2 rough = mix(vec2(noise(c.xz * 23.), noise(c.xz * 23. + 40.)), vec2(noise(c.xz * 110.), noise(c.xz * 110. + 40.)), .75 * smoothstep(9., 2., d)) - .5;
  vec2 m = gl_FragCoord.xy; vec3 e0 = eye - at; vec4 pr = project(at); vec2 suv = pr.xy / pr.w * .5 + .5; float far = clamp(textureLod(M, suv, 3.).a - d, 1., 40.);
  vec3 deep = mirror(v, s, 0., far), wide = vec3(0); for (int i = 0; i < 7; i++) { float k = (float(i) - 3.) / 3.; wide += mirror(v, rough * .10 + vec2(.018 * sin(float(i) * 2.4), k * .17), 2.2 + 1.2 * abs(k), far) * (1. - .55 * abs(k)); } wide /= 5.0;
  float down = max(0., -v.y), fres = .03 + .97 * pow(1. - down, 4.2); fres = mix(fres, 1., exp(-h * 7.)); float still = mix(.42 + .58 * fres, 1., .25);
  vec3 sum = vec3(0), shine = vec3(0); for (int i = 0; i < COUNT; i++) { vec3 to = lampAt[i].xyz - at; float q = dot(to, to), k = 1. / (q + .4); to *= inversesqrt(q); sum += lampCol[i] * k * max(0., to.y); vec3 r = normalize(to - v); shine += lampCol[i] * k * pow(max(0., dot(normalize(vec3(rough.x * .5, 1., rough.y * .5)), r)), 40.); }
  // paving: long slabs, a gutter down the middle, a painted edge
  vec2 g = vec2(c.x / 1.2, c.z / .8); g.y += .5 * mod(floor(g.x), 2.); vec2 e = abs(fract(g) - .5); float joint = smoothstep(.5, .475, max(e.x * 1.0, e.y)); vec3 stone = vec3(.050, .054, .060) * (.55 + .8 * tar) * (.7 + .5 * grain) * mix(1., .35 + .65 * joint, near) * (.8 + .4 * hash(floor(g)));
  vec3 dry = stone * (sum * 2.4 + air * 1.2) + wide * (.34 + .66 * fres) * (.6 + .8 * tar) * mix(1., .4 + .6 * joint, near) + shine * .35;
  vec3 pud = deep * mix(.40 + .60 * fres, 1., exp(-h * 5.)) + stone * sum * .35 * (1. - fres) + air * .03;
  float lip = smoothstep(.0, .35, water) * smoothstep(1., .5, water); o = vec4(mix(dry, pud, water) + lip * wide * .12, d);
}`;

// haze: how much of each lamp's light the wet air sends toward the eye, along the whole line of sight
export const hazeFrag = HEAD + LIGHTS + `
in vec2 uv; uniform sampler2D A; uniform vec3 seen, R, U, F, air, sky; uniform vec2 lens, shift; uniform float mir, thick; out vec4 o;
void main() {
  vec4 c = texture(A, uv); vec3 v = normalize(F + R * (uv.x * 2. - 1. - shift.x) / lens.x + U * (uv.y * 2. - 1. - shift.y) / lens.y); v.y *= mir;
  float end = c.a > 0. ? min(c.a, 120.) : 120., start = 0.; if (mir < 0.) { start = seen.y < 0. && v.y > 0. ? -seen.y / v.y : 0.; start = min(start, end); }
  if (c.a <= 0.) c.rgb = mix(air * 1.3, sky, smoothstep(.0, .6, v.y));
  vec3 sum = vec3(0);
  for (int i = 0; i < COUNT; i++) {
    // @show haze
    // wet air glows around every sign: add up
    // its light along the whole line of sight
    vec3 to = lampAt[i].xyz - seen;
    float along = dot(to, v);
    float h = sqrt(max(dot(to, to) - along * along,
      .0) + .05);
    float got = atan((end - along) / h)
      - atan((start - along) / h);
    sum += lampCol[i] * got / h;
    // @end
  }
  float far = end - start, k = exp(-far * thick), hi = smoothstep(-2., 26., seen.y + v.y * end); o = vec4(c.rgb * k + mix(air, sky, hi * .6) * (1. - k) * 1.25 + sum * .0052, c.a > 0. ? c.a : 120.);
}`;

export const rainVert = HEAD + VIEW + CELL + LIGHTS + `
uniform vec3 seen; uniform float t, rate, px, ahead, many, sharp; uniform vec2 face; out vec2 q; flat out vec3 col; flat out float soft;
const float DEEP = 128. / 9., TALL = 13.;
void main() {
  // @show rain
  // each drop falls in its own column of air
  float id = float(gl_InstanceID);
  vec3 r = hash3(id * .731);
  float turns = 7. + floor(r.y * 3.);
  float fall = fract(r.x * 7.3 + t * turns);
  vec3 p = vec3(r.x * 9. - 4.5,
    TALL * (1. - fall), r.z * DEEP);
  // @end
  float near = ahead - .5, k = floor((near - p.z) / DEEP) + 1.; p.z += k * DEEP; if (gl_InstanceID % 3 > 0) p.z += DEEP * float(gl_InstanceID % 3);
  // the street repeats as its own mirror image, and so does the rain
  float odd = mod(floor(p.z / DEEP * 2.), 2.); float n = floor(p.z / 64.); if (mod(n, 2.) > .5) p.x = -p.x;
  p.x += .035 * (p.y - 4.) * face.x; vec3 e = p - seen; e.y *= 1.; float d = length(e), len = .015 + .30 * rate * (.7 + .5 * r.z), w = .0022 + .0008 * r.y, least = px * d * .62; float a = min(1., w / least); w = max(w, least);
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec3 s = normalize(cross(vec3(0, 1, 0), e + 1e-4)); q = c; soft = 1.;
  p += s * c.x * w * (1. + 2.5 * smoothstep(1.4, .3, d)) + vec3(.035 * face.x, 1, 0) * c.y * len * .5;
  vec3 sum = vec3(0), v = e / d; for (int i = 0; i < COUNT; i++) { vec3 to = lampAt[i].xyz - p; float z = dot(to, to); sum += lampCol[i] / (z + .8) * (.6 + 5. * pow(max(0., dot(to / sqrt(z), v)), 5.)); }
  col = (sum * 1.7 + .03) * a * smoothstep(.12, .7, d) * smoothstep(36., 14., d) * mix(1.9, .52, rate) * step(id, many); gl_Position = project(p); if (p.y < 0.) gl_Position = vec4(2, 2, 2, 1);
}`;
export const rainFrag = HEAD + `in vec2 q; flat in vec3 col; flat in float soft; out vec4 o; void main() { float a = (1. - q.x * q.x) * (1. - q.y * q.y); o = vec4(col * a, 0); }`;

// water thrown up where a drop lands: a few beads on short arcs
export const splashVert = HEAD + VIEW + CELL + LIGHTS + `
uniform vec3 seen; uniform float t, px, ahead; out vec2 q; flat out vec3 col;
const float DEEP = 128. / 9.;
void main() {
  int g = gl_InstanceID / 6; vec3 r = hash3(float(g) * 1.317 + 5.), b = hash3(float(gl_InstanceID) * .917 + 2.); float turns = 11. + floor(r.y * 4.), k = r.z + t * turns, n = floor(k), a = fract(k), wrap = mod(n, turns); vec3 m = hash3(float(g) * 2.13 + wrap * 7.7);
  vec3 p = vec3(m.x * 8. - 4., 0., m.y * DEEP); p.z += (floor((ahead - .3 - p.z) / DEEP) + 1.) * DEEP; float z = floor(p.z / 64.); float w = b.x * 6.283; p += vec3(cos(w), 0, sin(w)) * a * (.05 + .10 * b.y); p.y = (.10 + .20 * b.z) * 4. * a * (1. - a) * .8; if (mod(z, 2.) > .5) p.x = -p.x;
  vec3 e = p - seen; float d = length(e), s = max(.0035 + .003 * b.y, px * d * .7); vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; q = c; vec3 R1 = normalize(cross(vec3(0, 1, 0), e + 1e-4)); p += (R1 * c.x + cross(e / d, R1) * c.y) * s;
  vec3 sum = vec3(0), v = e / d; for (int i = 0; i < COUNT; i++) { vec3 to = lampAt[i].xyz - p; float z2 = dot(to, to); sum += lampCol[i] / (z2 + .8) * (.5 + 3. * pow(max(0., dot(to / sqrt(z2), v)), 4.)); }
  col = sum * 1.7 * min(1., (.005 / s)) * smoothstep(1., .6, a) * smoothstep(.1, .5, d) * smoothstep(20., 8., d); gl_Position = project(p);
}`;
export const splashFrag = HEAD + `in vec2 q; flat in vec3 col; out vec4 o; void main() { float r = dot(q, q); if (r > 1.) discard; o = vec4(col * (1. - r) * (1. + 1.5 * smoothstep(.5, .0, length(q - vec2(.3, .3)))), 0); }`;

const PASS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D F; uniform vec2 d;
`;
export const brightFrag = PASS + `void main() { vec3 c = min(texture(F, uv).rgb, vec3(14.)); float m = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(.55, 1.6, m), 1); }`;
export const blurFrag = PASS + `void main() { vec3 s = texture(F, uv).rgb * .227; for (int i = 1; i < 5; i++) { float w = i == 1 ? .1946 : i == 2 ? .1216 : i == 3 ? .054 : .0162; s += (texture(F, uv + d * float(i)).rgb + texture(F, uv - d * float(i)).rgb) * w; } o = vec4(s, 1); }`;
export const lastFrag = HEAD + CELL + `
in vec2 uv; out vec4 o; uniform sampler2D F, b1, b2, b3, b4, b5; uniform vec2 res; uniform float t, dip, bang, grain, seedy;
float curve(float x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 film(vec3 x) { float m = max(x.r, max(x.g, x.b)) + 1e-5, k = curve(m); vec3 own = vec3(curve(x.r), curve(x.g), curve(x.b)); vec3 c = mix(own, x / m * k, .62); return mix(c, vec3(1), .55 * smoothstep(3., 14., m)); }
void main() {
  vec2 p = uv, q = (uv - .5) * vec2(res.x / res.y, 1.);
  // the moment the lens is in the water, and the drops that stay on it for a while
  float w = dip * .008; p += w * vec2(sin(q.y * 21. + t * 9.) + sin(q.x * 13. - t * 7.), cos(q.x * 17. + t * 8.) + sin(q.y * 11. + t * 6.));
  float bead = 0.; vec2 push = vec2(0); if (bang > .003) for (int k = 0; k < 2; k++) { vec2 g = q * (k == 0 ? 7. : 15.); g.y += bang * (k == 0 ? -.5 : -.2); vec2 i = floor(g), f = fract(g) - .5; vec3 r = hash3(hash(i + float(k) * 17.) * 91.); f -= (r.xy - .5) * .55; f.y *= .85; float s = (.10 + .20 * r.z) * smoothstep(0., .5, bang) * step(.45, r.x), x = length(f) / max(s, 1e-3); if (x < 1.) { push -= f / s * (.045 + .05 * x * x) ; bead = max(bead, smoothstep(1., .8, x)); } }
  p += push * bead;
  vec2 r = (p - .5) * .0016; vec3 c = vec3(textureLod(F, p + r, 0.).r, textureLod(F, p, 0.).g, textureLod(F, p - r, 0.).b); c = min(c, vec3(18.));
  vec3 glow = texture(b1, p).rgb * .16 + texture(b2, p).rgb * .17 + texture(b3, p).rgb * .17 + texture(b4, p).rgb * vec3(.19, .16, .15) + texture(b5, p).rgb * vec3(.20, .14, .14);
  c = c * .92 + glow * (1. + .5 * bead); c = film(c * 1.12); c = pow(max(c - .0035, 0.), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .48);
  c *= 1. - .20 * smoothstep(.35, .95, length(q * vec2(1.25, .8))); c += (hash(gl_FragCoord.xy + seedy * 61.) - .5) * grain; o = vec4(c, 1);
}`;

const lines = (text, name) => { const all = text.split('\n'), a = all.findIndex((l) => l.trim() === `// @show ${name}`), part = all.slice(a + 1, all.findIndex((l, i) => i > a && l.trim() === '// @end')), pad = Math.min(...part.filter((l) => l.trim()).map((l) => l.search(/\S/))); return part.map((l) => l.slice(pad)); };
const DIVE = `// @show dive
// down to the puddle, through it, and up
// into the street that was its reflection
${height.toString()}
// @end`, BEND = `// @show bend
// bend a glass tube smoothly through points
${bend.toString()}
// @end`;
export const chapters = [['glass', tubeFrag], ['mirror', roadFrag], ['dive', DIVE], ['rings', roadFrag], ['rain', rainVert], ['haze', hazeFrag]].map(([name, text]) => ({ name, lines: lines(text, name) }));
