// everything you see: a seed, a planet and the light between them
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp samplerCube;
`;
const NOISE = `
uvec3 mixed(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 rand(ivec3 p){ return vec3(mixed(uvec3(p))) * (1. / 4294967295.); }
// smooth noise and its slope
vec4 slope(vec3 x){ ivec3 p = ivec3(floor(x)); vec3 w = fract(x), u = w * w * w * (w * (w * 6. - 15.) + 10.), du = 30. * w * w * (w * (w - 2.) + 1.);
  vec3 ga = rand(p) * 2. - 1., gb = rand(p + ivec3(1, 0, 0)) * 2. - 1., gc = rand(p + ivec3(0, 1, 0)) * 2. - 1., gd = rand(p + ivec3(1, 1, 0)) * 2. - 1., ge = rand(p + ivec3(0, 0, 1)) * 2. - 1., gf = rand(p + ivec3(1, 0, 1)) * 2. - 1., gg = rand(p + ivec3(0, 1, 1)) * 2. - 1., gh = rand(p + 1) * 2. - 1.;
  float a = dot(ga, w), b = dot(gb, w - vec3(1, 0, 0)), c = dot(gc, w - vec3(0, 1, 0)), d = dot(gd, w - vec3(1, 1, 0)), e = dot(ge, w - vec3(0, 0, 1)), f = dot(gf, w - vec3(1, 0, 1)), g = dot(gg, w - vec3(0, 1, 1)), h = dot(gh, w - 1.);
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
  return vec4(a + u.x * k1 + u.y * k2 + u.z * k3 + u.x * u.y * k4 + u.y * u.z * k5 + u.z * u.x * k6 + u.x * u.y * u.z * k7,
    ga + u.x * (gb - ga) + u.y * (gc - ga) + u.z * (ge - ga) + u.x * u.y * (ga - gb - gc + gd) + u.y * u.z * (ga - gc - ge + gg) + u.z * u.x * (ga - gb - ge + gf) + (-ga + gb + gc - gd + ge - gf - gg + gh) * u.x * u.y * u.z + du * (vec3(k1, k2, k3) + u.yzx * vec3(k4, k5, k6) + u.zxy * vec3(k6, k4, k5) + u.yzx * u.zxy * k7)); }
float noise(vec3 p){ return slope(p).x; }
const mat3 ROLL = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
float fbm(vec3 p, int n){ float s = 0., a = .5; for (int i = 0; i < n; i++) { s += a * noise(p); a *= .5; p = ROLL * p * 2.03; } return s; }
// distance to the nearest point and to the edge between two cells
vec3 cells(vec3 x){ ivec3 p = ivec3(floor(x)); vec3 f = fract(x); float a = 9., b = 9., id = 0.; for (int k = -1; k < 2; k++) for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { ivec3 g = ivec3(i, j, k); vec3 o = rand(p + g), r = vec3(g) + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = o.x; } else b = min(b, d); } return vec3(sqrt(a), sqrt(b), id); }
`;
export const quad = HEAD + `void main(){ gl_Position = vec4(vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1), 0, 1); }`;
const FACE = `uniform float side; uniform int face; uniform vec3 shift; layout(location = 0) out vec4 a;
vec3 way(){ vec2 q = gl_FragCoord.xy / side * 2. - 1.; return normalize(face == 0 ? vec3(1, -q.y, -q.x) : face == 1 ? vec3(-1, -q.y, q.x) : face == 2 ? vec3(q.x, 1, q.y) : face == 3 ? vec3(q.x, -1, -q.y) : face == 4 ? vec3(q.x, -q.y, 1) : vec3(-q.x, -q.y, -1)); }
`;

// the lines of these parts are shown in the panel
export const LAND = `// where the land rises
float land(vec3 d) {
  vec3 q = d * 1.3 + shift;
  vec3 warp = vec3(fbm(q + 7.1, 3),
    fbm(q + 3.7, 3), fbm(q + 9.2, 3));
  float base = fbm(q + warp * 1.4, 5);
  float ridge = 0., a = 1.;
  vec3 p = d * 2.6 + shift + warp, wear = vec3(0);
  for (int i = 0; i < 9; i++) {
    vec4 n = slope(p);
    wear += n.yzw * a * .5; // steep: worn down
    ridge += a * (.62 - abs(n.x) * 1.9)
      / (1. + dot(wear, wear) * 1.5);
    a *= .5;
    p = ROLL * p * 2.03;
  }
  float coast = base * 2.4 - .02;
  float high = .22 + .78 * smoothstep(.0, .45, coast);
  return coast * .30 + (ridge - .25) * high * .72;
}`;
export const bakeLand = HEAD + NOISE + FACE + LAND + `
void main(){ vec3 d = way(); float h = land(d), low = h > 0. ? h : h * 1.5;
  // life starts at the coasts and in the valleys, and sends out runners
  float vein = abs(fbm(d * 5. + shift * 2., 5)), far = 1. - max(0., dot(d, normalize(vec3(.35, .25, .9)))); float reach = far * .42 + vein * .85 + max(0., h) * .30 + .05;
  vec3 w = d + .10 * vec3(noise(d * 6. + 1.), noise(d * 6. + 5.), noise(d * 6. + 9.)) + .02 * vec3(noise(d * 31. + 1.), noise(d * 31. + 5.), noise(d * 31. + 9.));
  vec3 c = cells(w * 3.4 + shift), f = cells(w * 11. + shift); float crack = min((c.y - c.x) * 1.0, (f.y - f.x) * .55 + .05);
  vec3 t = cells(d * min(200., side * .11) + .4 * vec3(noise(d * 120.), noise(d * 120. + 4.), noise(d * 120. + 8.))); float crown = sqrt(max(0., 1. - t.x * t.x * 1.7)) * (.55 + .45 * t.z);
  a = vec4(low, reach, crack, crown); }`;
export const bakeSky = HEAD + NOISE + FACE + `
void main(){ vec3 d = way(), q = d;
  for (int i = 0; i < 9; i++) { vec3 c = normalize(rand(ivec3(i, 3, 7) + ivec3(shift * 10.)) * 2. - 1.); float x = dot(q, c), g = (i % 2 == 0 ? 1. : -1.) * 3.6 * exp(-(1. - x) * (34. + 40. * float(i % 3))); q = q * cos(g) + cross(c, q) * sin(g) + c * x * (1. - cos(g)); }
  vec3 p = q * vec3(2.1, 3.6, 2.1) + shift * 3.; vec3 w = vec3(fbm(p, 3), fbm(p + 4., 3), fbm(p + 8., 3)); float big = fbm(p + w * 1.1, 7) + .18 * noise(d * 1.7 + shift);
  float puff = 1. - cells(q * 24. + w * 3.).x; puff = puff * .6 + .4 * (1. - cells(q * 61. + w * 5.).x);
  // the shell: long ribs that wander, small pits between them
  float turn = atan(d.z, d.x), s = length(d.xz), wob = noise(d * vec3(3.2, 1.1, 3.2) + 2.) * 1.5 + noise(d * vec3(8., 3., 8.)) * .45; float rib = abs(sin((turn * 9. + wob * 2.6) * 1.)); rib = pow(rib, .62);
  vec3 pit = cells(d * vec3(15., 8., 15.) + w); float shell = rib * smoothstep(.02, .55, s) * .75 + .25 * smoothstep(0., .55, pit.x) + .16 * fbm(d * 19., 5);
  a = vec4(big, puff, shell, fbm(d * 4.3 + shift + 5., 5)); }`;
export const bakeGas = HEAD + NOISE + FACE + `
uniform vec3 lamp;
float thick(vec3 p){ return fbm(p + .8 * vec3(noise(p * .9 + 3.), noise(p * .9 + 7.), noise(p * .9 + 1.)), 7); }
void main(){ vec3 d = way(), sum = vec3(0); float clear = 1., near = dot(d, lamp);
  for (int i = 0; i < 24; i++) { vec3 p = d * (1.1 + float(i) * .062) * 1.7 + 11.3; float f = thick(p), g = smoothstep(.0, .36, f + .14 * near - .03); if (g > .003) { float lit = clamp((f - fbm(p + lamp * .16, 6)) * 3.4 + .30, 0., 1.5); lit *= lit; vec3 c = mix(vec3(.003, .012, .017), vec3(.030, .160, .175), lit); c = mix(c, mix(vec3(.030, .010, .008), vec3(.95, .34, .12), lit), smoothstep(.45, 1.15, near + noise(p * .8) * .9)); float o = g * .24; sum += c * o * clear; clear *= 1. - o; } }
  sum += clear * mix(vec3(.003, .012, .019), vec3(.095, .040, .022), pow(max(0., near * .5 + .5), 7.)); a = vec4(sum * 1.15, 1); }`;

const EYE = `uniform vec3 eye, sun; uniform mat3 look; uniform vec4 view; uniform vec2 size; uniform float zoom;
`;
const RADIUS = `// the shape of the seed
float hull(vec3 d) {
  float up = d.y, s = length(d.xz);
  float r = 1.
    / length(vec2(s / .43, up / .60));
  r += .10 * exp(-s * s * 26.)
    * step(0., up);
  float rib = textureLod(sky, d, 0.).z;
  return r * (.955 + .062 * rib);
}`;
export const SHELL = RADIUS;
const POSE = `uniform vec4 push[24], spin[24]; uniform vec3 seedAt; uniform mat3 seedTurn; uniform float seedSize;
vec3 about(vec3 v, vec3 k, float a){ return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
`;
export const shardV = HEAD + EYE + POSE + `uniform samplerCube sky;
layout(location = 0) in vec4 at; layout(location = 1) in vec4 more; out vec3 world, dir, local; out vec4 info; flat out int id;
` + RADIUS + `
void main(){ id = int(more.x + .5); dir = at.xyz; info = vec4(at.w, more.yzw); float thin = mix(.80, 1., at.w); vec3 p = at.xyz * hull(at.xyz) * thin; vec4 m = push[id], s = spin[id]; vec3 pivot = s.xyz * .46; vec3 q = about(p - pivot, normalize(s.xyz + vec3(s.z, s.x, -s.y) * 1.7), s.w) + pivot + m.xyz; local = p;
  world = seedAt + seedTurn * q * seedSize; vec3 v = (world - eye) * look; float f = view.w / zoom; vec2 c = view.xy * v.z + v.xy * f; gl_Position = vec4(c / size * 2. - v.z, v.z * .999 - .02, v.z); }`;
export const shardF = HEAD + EYE + POSE + `uniform samplerCube sky, gas; uniform float ember, core, crack; in vec3 world, dir, local; in vec4 info; flat in int id; out vec4 color;
` + RADIUS + `
void main(){ vec3 d = normalize(dir), n; vec4 s = spin[id]; vec3 k = normalize(s.xyz + vec3(s.z, s.x, -s.y) * 1.7); vec3 v = normalize(world - eye); float far = length(world - eye);
  vec3 a = normalize(cross(d, abs(d.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), b = cross(d, a); float e = .006; vec3 p0 = d * hull(d), da = normalize(d + a * e), db = normalize(d + b * e); n = normalize(cross(db * hull(db) - p0, da * hull(da) - p0)); if (dot(n, d) < 0.) n = -n;
  bool wall = info.z > .5, inside = !wall && info.x < .5; if (inside) n = -normalize(mix(n, d, .6)); if (wall) { n = normalize(cross(dFdx(world), dFdy(world))); if (dot(n, v) > 0.) n = -n; vec3 w = normalize(seedTurn * about(normalize(d - s.xyz * dot(d, s.xyz) + .001), k, s.w)); if (dot(w, v) > 0.) w = -w; n = normalize(mix(n, w, .85)); } else n = normalize(seedTurn * about(n, k, s.w));
  float rib = textureLod(sky, d, 0.).z, grain = textureLod(sky, d.zxy, 0.).z; vec3 base = mix(vec3(.016, .008, .007), vec3(.21, .080, .034), smoothstep(.25, 1.05, rib)); base *= .75 + .5 * grain; if (inside) base = vec3(.42, .22, .10) * (.6 + .6 * grain); if (wall) base = vec3(.50, .27, .12) * (.45 + .8 * fract(grain * 5. + info.x * 3.));
  float l = max(0., dot(n, sun)), fr = pow(1. - max(0., -dot(n, v)), 5.); vec3 r = reflect(v, n), h = normalize(sun - v); float gloss = inside || wall ? 14. : 70.;
  vec3 c = base * (l * vec3(3.6, 2.9, 2.2) + textureLod(gas, n, 5.).rgb * 2.6) + pow(max(0., dot(n, h)), gloss) * l * vec3(2.6, 2.0, 1.5) * (inside || wall ? .15 : 1.) + textureLod(gas, r, 3.).rgb * (.05 + .9 * fr) * (inside || wall ? .3 : 1.6);
  // the fire inside: it lights the back of each piece, the broken edges, and shines through where the shell is thin
  vec3 hot = vec3(1., .36, .07); float dist = length(world - seedAt) / seedSize; float fall = core / (.25 + dist * dist * 2.2); if (inside) c += base * hot * fall * 7. * max(0., .35 + .65 * dot(n, normalize(seedAt - world))); if (wall) c += base * hot * fall * 5. + hot * core * .9 * (1. - info.x) * exp(-dist * 1.2);
  if (!inside && !wall) { float groove = smoothstep(.60, .22, rib); groove *= smoothstep(.10, .40, length(d.xz)) * (.35 + 1.3 * smoothstep(.2, .8, grain)); c += ember * (vec3(.75, .10, .012) * groove * 1.1 + vec3(1., .46, .12) * pow(groove, 4.) * 2.2); float run = smoothstep(0., .5, crack - acos(clamp(dot(d, normalize(vec3(.35, .55, .75))), -1., 1.))); c += vec3(1., .42, .09) * run * (6. * exp(-info.y * 130.) + .75 * exp(-info.y * 24.)); }
  color = vec4(c, far); }`;

export const GROW = `// how high the ground stands right now
float ground(vec3 d, float lod) {
  vec4 a = textureLod(land, d, lod);
  float up = relief * a.r;
  float here =
    smoothstep(0., .10, life - a.g);
  here *= smoothstep(.0, .03, a.r);
  here *= smoothstep(.62, .40,
    a.r + abs(d.y) * .22);
  return up * PEAK + here * a.a * TREE;
}`;
export const FIRE = `// the crust cools, high ground first
vec3 fire(vec4 a, float heat) {
  float thin = heat * 1.25 - .10
    - a.r * .55;
  float open =
    smoothstep(thin * .55, 0., a.b);
  float t = open * smoothstep(0., .25, thin)
    + smoothstep(.75, 1.2, heat) * .30;
  return vec3(1., .20 * t, .02 * t * t)
    * t * t * 3.4;
}`;
export const SEA = `// rain fills the low ground
float tide = mix(-.70, 0., sea);
float deep = max(0., tide - a.r);
vec3 water = mix(vec3(.03, .42, .40),
  vec3(.004, .060, .16),
  1. - exp(-deep * 9.));
water = mix(water, vec3(.004, .018, .055),
  1. - exp(-deep * 2.2));`;
export const AIR = `// the air scatters blue
for (int i = 0; i < 9; i++) {
  vec3 p = o + v
    * (t0 + (float(i) + jit) * dt);
  float up = length(p) - 1.;
  float d = exp(-max(up, 0.) * 30.) * dt;
  float day = smoothstep(-.22, .30,
    dot(p, sun) / length(p));
  vec3 dim = exp(-SCATTER * thick * 2.);
  glow += SCATTER * dim * d * day;
  thick += d;
}`;
export const planet = HEAD + EYE + `uniform samplerCube land, sky, gas; uniform sampler2D shards; uniform mat3 turn; uniform float ball, relief, heat, sea, cover, life, air, clock, seed, dust; out vec4 color;
const float PEAK = .085, TREE = .0050;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
` + NOISE.slice(0, NOISE.indexOf('float noise')) + GROW + FIRE + `
vec3 bg(vec3 v){ vec3 c = textureLod(gas, v, 0.).rgb; vec3 q = v * 90., f = fract(q) - .5; float h = hash(floor(q).xy + floor(q).z * 17.3); c += step(.985, h) * smoothstep(.10, .0, length(f)) * (h - .98) * 60. * vec3(1., .9, .75); return c; }
float cloud(vec3 d, float lod){ float a = clock * .035 , c = cos(a), s = sin(a); d = vec3(d.x * c - d.z * s, d.y, d.x * s + d.z * c); vec4 k = textureLod(sky, d, lod); return k.r + (k.g - .5) * .20 + mix(-.50, .012, cover) ; }
void main(){ vec2 uv = (gl_FragCoord.xy - view.xy) / view.w * zoom; vec3 v0 = normalize(look * vec3(uv, 1.)); float jit = hash(gl_FragCoord.xy + seed * 61.7);
  vec4 piece = texelFetch(shards, ivec2(gl_FragCoord.xy), 0); float stop = piece.a > 0. ? piece.a : 1e6;
  vec3 c = bg(v0); float dist = 1e6;
  if (ball > .001) {
    vec3 o = eye * turn / ball, v = v0 * turn, L = sun * turn; float top = 1.17, b = dot(o, v), q = b * b - dot(o, o) + top * top;
    if (q > 0. && -b + sqrt(q) > 0.) { q = sqrt(q); float t0 = max(0., -b - q), t1 = -b + q, end = min(t1, stop / ball), pix = zoom / view.w; bool hit = false; vec3 p, d; float t = t0, tide = mix(-.70, 0., sea) * relief, r2 = 1. + PEAK * relief * 1.0 + TREE;
      // walk along the ray until it meets the ground or the sea
      float q2 = b * b - dot(o, o) + r2 * r2; if (q2 > 0.) { q2 = sqrt(q2); t = max(0., -b - q2); float tb = -b + q2, g = 0., last = t, up = 0.;
        for (int i = 0; i < 64; i++) { p = o + v * t; float r = length(p); d = p / r; float lod = log2(max(1., pix * t * 700.)); up = max(ground(d, lod), tide * PEAK); g = r - 1. - up; if (g < .0003 + pix * t * .35) { hit = true; break; } last = t; t += max(g * .62, .0006); if (t > tb) break; }
        if (hit) { float lo = last, hi = t; for (int i = 0; i < 4; i++) { float m = (lo + hi) * .5; p = o + v * m; float r = length(p); if (r - 1. - max(ground(p / r, 0.), tide * PEAK) < .0002) hi = m; else lo = m; } t = hi; p = o + v * t; d = normalize(p); } }
      if (hit && t * ball < stop) { end = t; dist = t * ball; float foot = max(.0011, pix * t * 1.1), lod = log2(max(1., pix * t * 700.)); vec4 a = textureLod(land, d, lod), k = textureLod(sky, d, lod);
        vec3 x = normalize(cross(d, vec3(.13, 1., .07))), y = cross(d, x); float h0 = ground(d, lod), hx = ground(normalize(d + x * foot), lod), hy = ground(normalize(d + y * foot), lod); vec3 n = normalize(d - (x * (hx - h0) + y * (hy - h0)) / foot);
        // small stones and folds, only where the camera is near
        float close = 1. - smoothstep(.0002, .0012, pix * t); if (close > 0.) { vec4 z1 = slope(d * 260.), z2 = slope(d * 610.), z3 = slope(d * 1370.); vec3 z = z1.yzw * .30 + z2.yzw * .34 + z3.yzw * .30; n = normalize(n - (z - d * dot(z, d)) * close * .55 * smoothstep(-.004, .0, a.r * relief - tide)); }
        float wet = smoothstep(-.004, .004, tide * PEAK - relief * a.r * PEAK) * smoothstep(.0, .08, sea), sunny = smoothstep(-.10, .22, dot(d, L)), flat_ = clamp(dot(n, d), 0., 1.);
        ` + SEA.replace('float tide = mix(-.70, 0., sea);\n', '') + `
        // shade of the mountains and of the clouds
        float sh = 1., st = .006; for (int i = 0; i < 9; i++) { vec3 w = p + L * st; float r = length(w); sh = min(sh, .5 + (r - 1. - ground(w / r, lod + 1.)) / st * 9.); st *= 1.55; } sh = smoothstep(0., 1., sh);
        float veil = smoothstep(.0, .22, cloud(normalize(d + L * .05), 2.)); float key = max(0., dot(n, L)) * sh * (1. - .72 * veil) * sunny;
        float cave = clamp(.62 + (a.r - textureLod(land, d, 5.5).r) * 1.5, .25, 1.15);
        // rock, sand, snow
        float young = 1. - smoothstep(-.05, .30, life - a.g * .5); vec3 rock = mix(vec3(.12, .080, .062), vec3(.40, .27, .18), smoothstep(-.35, .45, k.a + a.r * .4)); rock = mix(rock, vec3(.050, .042, .042), young * .80); rock *= .75 + .5 * smoothstep(-.1, .4, k.b * .6);
        rock = mix(rock, vec3(.040, .038, .044), smoothstep(.02, -.10, a.r) * .85); vec3 ground_ = mix(rock, vec3(.58, .44, .27), smoothstep(.036, .004, a.r - tide) * smoothstep(-.03, .0, a.r - tide) * smoothstep(.1, .3, sea) * smoothstep(.12, .0, heat));
        float here = smoothstep(0., .10, life - a.g) * smoothstep(.0, .03, a.r) * smoothstep(.62, .40, a.r + abs(d.y) * .22); float edge = exp(-abs(life - a.g - .03) * 26.) * step(.0, a.r) * smoothstep(.02, .2, life) * smoothstep(1.5, 1.2, life);
        vec3 leaf = mix(vec3(.030, .15, .040), vec3(.12, .36, .045), smoothstep(-.25, .25, k.a)); float bloom = smoothstep(.13, .26, k.a + .06 * (a.a - .5)) ; leaf = mix(leaf, vec3(.86, .20, .13), bloom * .85); leaf = mix(leaf, vec3(.70, .44, .06), smoothstep(-.12, -.24, k.a) * .7); leaf = mix(vec3(dot(leaf, vec3(.3, .6, .1))), leaf, .88) * (.17 + .62 * a.a) * (.62 + .75 * smoothstep(-.5, .6, k.b - k.a * 1.5));
        ground_ = mix(ground_, vec3(.14, .23, .055), smoothstep(-.04, .05, life - a.g) * smoothstep(.0, .05, a.r) * (1. - smoothstep(.45, .65, a.r)) * .85); ground_ = mix(ground_, leaf, here);
        float snow = smoothstep(.60, .74, a.r + abs(d.y) * abs(d.y) * .42 + k.a * .16) * smoothstep(.55, .85, flat_) * smoothstep(.55, .95, sea); ground_ = mix(ground_, vec3(.72, .77, .84), snow);
        vec3 skylight = mix(vec3(.10, .060, .040), vec3(.13, .24, .38), air) * (.35 + .65 * sunny); vec3 warm = vec3(3.5, 3.0, 2.45);
        vec3 col = ground_ * (key * warm + skylight * cave * (.5 + .5 * dot(n, d)));
        // the sea: waves, the sun on them, the sky in them
        if (wet > 0.) { float cs = clock * .9; vec3 wv = slope(d * 300. + cs * .5).yzw * 1.2 + slope(d * 760. - cs * .8).yzw * 1.3 + slope(d * 60. + cs * .1).yzw * .5; float fade = 1. / (1. + pix * t * 900.); vec3 m = normalize(d + (wv * .020 + (textureLod(sky, d.yzx * 1., lod).b - .4) * .02) * fade); float fr = .02 + .98 * pow(1. - max(0., -dot(m, v)), 5.); vec3 h = normalize(L - v); float sharp = mix(110., 420., fade), sp = min(3., pow(max(0., dot(m, h)), sharp) * sharp * .010);
          float ice = smoothstep(.80, .84, abs(d.y) + k.a * .10) * smoothstep(.75, 1., sea); float foam = exp(-deep * 120.) * smoothstep(.25, .75, .5 + .5 * sin(deep * 330. - clock * 2.5 + k.a * 22.)) * step(.3, sea);
          vec3 w = water * (max(0., dot(d, L)) * warm * (1. - .72 * veil) * .85 + skylight) + mix(skylight * .8, skylight * 2.4, air) * fr * .8 + warm * sp * sunny * (1. - veil) * .55; w = mix(w, vec3(.80, .88, .92) * (key * warm + skylight), max(ice * .9, foam * .55)); col = mix(col, w, wet); }
        col += (fire(a, heat) * (1. - wet) + vec3(1.5, .62, .30) * exp(-deep * 26.) * wet * smoothstep(.0, .25, heat) * .8) * (.75 + .25 * sin(clock * 3. + k.a * 30.)); col += vec3(.55, 1.0, .18) * edge * .9 * (1. - wet) * (1. - snow);
        c = col; }
      else if (piece.a > 0.) c = piece.rgb;
      // clouds: a thin layer with a top and a bottom
      float r1 = 1.048, r0 = 1.026, qa = b * b - dot(o, o) + r1 * r1; vec4 fog = vec4(0, 0, 0, 1);
      if (qa > 0. && cover > .01) { qa = sqrt(qa); float a0 = max(0., -b - qa), a1 = min(end, -b + qa), qb = b * b - dot(o, o) + r0 * r0; float lo = length(o); if (qb > 0.) { qb = sqrt(qb); if (lo > r0 && -b - qb > 0.) a1 = min(a1, max(a0, -b - qb) + .02); } a1 = min(a1, a0 + .42);
        if (a1 > a0) { float ds = (a1 - a0) / 12., brim = 1. - smoothstep(.982, 1.008, b < 0. ? sqrt(max(0., dot(o, o) - b * b)) : 0.); for (int i = 0; i < 12; i++) { vec3 w = o + v * (a0 + (float(i) + jit) * ds); float r = length(w); vec3 e = w / r; float y = (r - r0) / (r1 - r0), lod = log2(max(1., pix * a0 * 700.)); float f = cloud(e, lod) - .30 * y * y - .10 * (1. - smoothstep(0., .25, y)); if (f < 0.) continue; float den = smoothstep(0., .16, f) * smoothstep(.06, .30, abs(dot(e, v))) * brim, o1 = 1. - exp(-den * ds * 380.); float lit = exp(-max(0., cloud(normalize(e + L * .022), lod + .5) + .02) * 5.5 * (1.25 - y)); float day = smoothstep(-.12, .25, dot(e, L)); vec3 q3 = mix(vec3(.30, .24, .22), vec3(1.), smoothstep(.3, .9, air)) * (vec3(3.5, 3.0, 2.45) * lit * day * .62) + mix(vec3(.10, .05, .03), vec3(.16, .25, .38), air) * (.35 + .65 * day) + vec3(1., .28, .05) * heat * .35 * (1. - y); fog.rgb += q3 * o1 * fog.a; fog.a *= 1. - o1; if (fog.a < .02) break; } } }
      c = c * fog.a + fog.rgb;
      { vec3 SCATTER = mix(vec3(9., 4.2, 1.8), vec3(2.6, 6.4, 14.5), smoothstep(.2, .9, air)), glow = vec3(0); float thick = 0., dt = max(0., end - t0) / 9.; vec3 sun = L;
        ` + AIR + `
        float mu = dot(v, L), ph = .75 * (1. + mu * mu) * .8 + .5 * pow(max(0., mu), 8.); float on = smoothstep(0., .35, air) ; c = c * mix(vec3(1), exp(-SCATTER * thick * .45), on) + glow * ph * .62 * on * mix(.40, 1., smoothstep(.55, 1., air)); }
    } else if (piece.a > 0.) c = piece.rgb;
  } else if (piece.a > 0.) c = piece.rgb;
  if (piece.a > 0.) dist = min(dist, piece.a); color = vec4(max(c, 0.), min(dist, 6e4)); }`;

export const strokeV = HEAD + EYE + `layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in vec4 c; out vec2 q; out vec3 tint; out float deep; flat out vec3 fat; flat out vec2 pa, pb;
void main(){ vec3 u = (a.xyz - eye) * look, v = (b.xyz - eye) * look; float s = view.w / zoom; if (v.z < .05 || u.z < .05) { gl_Position = vec4(9, 9, 9, 1); return; } pa = view.xy + u.xy / u.z * s; pb = view.xy + v.xy / v.z * s; float w = a.w * s / v.z, keep = max(w, .8); fat = vec3(keep, min(1., w * w / (.64)), b.w); vec2 d = pb - pa; float l = length(d); d = l > .01 ? d / l : vec2(1, 0); vec2 n = vec2(-d.y, d.x), at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float grow = keep * 4.5; vec2 p = (at.x < 0. ? pa : pb) + d * at.x * grow + n * at.y * grow; q = p; tint = c.rgb; deep = v.z; gl_Position = vec4(p / size * 2. - 1., 0, 1); }`;
export const strokeF = HEAD + `uniform sampler2D scene; in vec2 q; in vec3 tint; in float deep; flat in vec3 fat; flat in vec2 pa, pb; out vec4 color;
void main(){ if (texelFetch(scene, ivec2(gl_FragCoord.xy), 0).a < deep) discard; vec2 d = pb - pa; float k = clamp(dot(q - pa, d) / max(dot(d, d), 1e-4), 0., 1.), r = length(q - pa - d * k) / fat.x; float body = exp(-r * r * 1.6), halo = .055 * exp(-r * .9) * smoothstep(4.5, 3., r); color = vec4(tint * (body + halo * fat.z) * fat.y * mix(1., k * k, step(1.5, length(d) / fat.x)), 0.); }`;
export const copy = HEAD + `uniform sampler2D scene; out vec4 color; void main(){ color = texelFetch(scene, ivec2(gl_FragCoord.xy), 0); }`;
export const down = HEAD + `uniform sampler2D scene; uniform vec2 size; uniform float first; out vec4 color;
void main(){ vec2 p = gl_FragCoord.xy * 2. * size; vec3 s = vec3(0); for (int i = 0; i < 4; i++) { vec3 c = texture(scene, p + (vec2(i & 1, i >> 1) * 2. - 1.) * size).rgb; if (first > .5) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(.9, 2.6, m); c = min(c, 24.); } s += c; } color = vec4(s * .25, 1); }`;
export const upward = HEAD + `uniform sampler2D scene; uniform vec2 size; uniform float gain; out vec4 color;
void main(){ vec2 p = gl_FragCoord.xy * .5 * size; vec3 s = vec3(0); for (int i = 0; i < 9; i++) { vec2 o = vec2(i % 3, i / 3) - 1.; float w = (2. - abs(o.x)) * (2. - abs(o.y)) / 16.; s += texture(scene, p + o * size).rgb * w; } color = vec4(s * gain, 1); }`;
export const RAYS = `// light breaks out through the cracks
vec3 beam = vec3(0);
for (int i = 0; i < 28; i++) {
  float k = (float(i) + jit) / 28.;
  vec2 at = mix(p, heart, k * .85);
  beam += texture(glare, at).rgb * (1. - k);
}`;
export const lens = HEAD + `uniform sampler2D scene, glare; uniform vec4 view; uniform vec2 size, heart; uniform float rays, flash, shine; out vec4 color;
vec3 film(vec3 x){ x *= .46; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){ vec2 p = gl_FragCoord.xy / size, q = (gl_FragCoord.xy - view.xy) / view.w; vec3 c = texelFetch(scene, ivec2(gl_FragCoord.xy), 0).rgb, g = texture(glare, p).rgb; c += g * .06;
  if (rays > .002) { float jit = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
` + RAYS + `
    c += beam * rays * .013; }
  c += flash * vec3(1., .62, .30); c *= 1. - .42 * smoothstep(.25, .85, length(q * vec2(1.05, .9))); c = film(c * shine); c = pow(c, vec3(1. / 2.2)); c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, 1.06); color = vec4(c, 1); }`;
