// Every picture on this page is worked out here, on the graphics chip. There are no images, models or videos.
// Lines between "@show" and "@end" are also what the page shows at the bottom.
import { traits } from './story.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
#define TAU 6.2831853
const float LOOP = 12.8;
uniform float t, fov; uniform vec2 res; uniform vec3 eye, look, sun; uniform sampler3D N;
mat3 cam(vec3 e, vec3 l) { vec3 f = normalize(l - e), r = normalize(cross(f, vec3(0, 1, 0))); return mat3(r, cross(r, f), f); }
vec4 lens(vec3 p) { vec3 v = (p - eye) * cam(eye, look); float n = .4, f = 40.; return vec4(v.xy / fov * vec2(res.y / res.x, 1.), (f + n) / (f - n) * v.z - 2. * f * n / (f - n), v.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(N, (i + f + .5) / 16., 0.).r; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
uint mixer(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float rnd(uint i, uint k) { return float(mixer(i * 23u + k) >> 8) / 16777216.; }
`;

// One flower: how it is built, and what the wind does to it.
const FLOWER = `
uniform float open, leave, arrive, seed, night; uniform vec4 shape; uniform vec3 heart, petal, edge, lamp;
const float SEPALS = 7.;
// @show petal
// petal number i: u runs up, v runs across
vec3 grow(float i, float u, float v) {
  float g = i / shape.x;
  // each one turns by the golden angle
  float a = i * 2.39996;
  // the outer petals open first
  float o = open * 1.35 - .35 * (1. - g);
  // @end
  uint id = uint(i) + uint(seed); float r1 = rnd(id, 31u), r2 = rnd(id, 32u), r3 = rnd(id, 33u); bool leaf = i >= shape.x;
  o = clamp(o, 0., 1.15); if (leaf) { g = 1.; a = (i - shape.x) * TAU / SEPALS + .3; o = .75 + .35 * open; }
  a += (r3 - .5) * .32;
  // the outline of its top: round or pointed, with a small notch
  if (!leaf) u *= 1. - (mix(.42, .66, shape.z) * pow(abs(v), mix(2.7, 1.25, shape.z)) + (.09 * r1 * exp(-v * v * 30.) + .028 * sin(v * 7. + r2 * 20.) + .014 * sin(v * 19. + r1 * 40.)) * (1. - .7 * shape.z));
  // @show petal
  float size = mix(.55, 2.15, pow(g, .8));
  float shut = .10 + .10 * g;
  float lean = mix(shut, .14 + 1.22 * g, o);
  float bend = mix(-.60, .46 * g - .30, o);
  // @end
  size *= .90 + .20 * r1; lean += .13 * (r2 - .5) + (g > .8 ? .10 * (r1 - .5) : 0.); bend += .30 * (r3 - .5) * o; if (leaf) { size = 1.35 + .5 * r1; lean = 1.05 + .75 * o * (.8 + .4 * r2); bend = .5; }
  float w = clamp(u, 0., 1.), wide = size * mix(.42, .52, g) * shape.w * (.16 + .84 * pow(w, .62)) * (1. - .22 * w * w); if (leaf) wide = size * .17 * sqrt(w + .02) * (1.02 - w);
  // @show petal
  // walk up its bent rib, six short steps
  vec2 q = vec2(.08 + .14 * g, 0.);
  for (float k = .5; k < 6.; k++) {
    float th = lean + bend * (u * k / 6. - .25);
    q += vec2(sin(th), cos(th)) * size * u / 6.;
  }
  // @end
  float th = lean + bend * (u - .25), cup = mix(1.05, .46 - .26 * g, clamp(o, 0., 1.)), ph = v * cup * 1.25, R = wide / (cup * 1.25);
  vec3 up = vec3(-cos(th), sin(th), 0.), p = vec3(q, 0.) + up * R * (1. - cos(ph));
  float frill = shape.y * wide * smoothstep(.35, 1., u) * (sin(v * 4. + r1 * 20.) + .65 * sin(v * 9. + r2 * 30.) + .30 * sin(v * 21. + r3 * 40.)) * (.45 + .55 * abs(v)); if (leaf) frill = 0.;
  p += up * (frill - .10 * size * shape.z * smoothstep(.7, 1., u) * o) ; p.z = R * sin(ph) + (r2 - .5) * .35 * size * u * u * o;
  float c = cos(a), d = sin(a); return vec3(p.x * c - p.z * d, p.y - (leaf ? .06 : 0.), p.x * d + p.z * c);
}
mat3 nod() { float x = .64 + .025 * sin(TAU * t * 2. / LOOP), z = .05 * sin(TAU * t / LOOP + 1.), a = cos(x), b = sin(x), c = cos(z), d = sin(z); return mat3(c, d, 0, -d, c, 0, 0, 0, 1) * mat3(1, 0, 0, 0, a, b, 0, -b, a); }
vec3 swirl(vec3 p) { return vec3(noise(p + vec3(0, 3, 7)) - noise(p + vec3(5, 1, 0)), noise(p + vec3(9, 2, 1)) - noise(p + vec3(1, 8, 3)), noise(p + vec3(4, 4, 9)) - noise(p + vec3(2, 9, 6))); }
// when this grain goes: 0 is not yet, 1 is far away
float turn(vec3 p, float r) {
  float late = .55 * noise(p * .9 + 3.) + .30 * (.5 - p.x * .17 - p.y * .08) + .26 * r, back = .34 * length(p) / 2.2 + .22 * noise(p * 1.3) + .30 * r;
  return max(clamp((leave * 1.75 - late) / .75, 0., 1.), clamp(((1. - arrive) * 1.7 - back) / .85, 0., 1.));
}
vec3 fly(vec3 p, float b, vec3 r) {
  if (b <= 0.) return p;
  if (arrive < 1.) { // on the way in, a spiral that tightens
    float f = b * b, a = f * (3.2 + 1.4 * r.x); vec3 q = p + swirl(p * .6 + vec3(0, t * .4, 0)) * f * 1.6 + (r - .5) * f * vec3(3.4, 2.4, 3.4); q.xz *= 1. + 1.1 * f; q.y -= f * (1.3 + 2.4 * r.y);
    return vec3(q.x * cos(a) - q.z * sin(a), q.y, q.x * sin(a) + q.z * cos(a));
  }
  // @show wind
  // the wind takes it, one grain at a time
  vec3 gust = vec3(1.05, .50, .12);
  for (int k = 0; k < 5; k++) {
    vec3 curl = swirl(p*.55 - vec3(t*.25, 0, 0));
    p += (curl * 2.1 + gust + r - .5) * b*b * .55;
  }
  // @end
  return p;
}
`;

const LIGHT = `
uniform sampler2DShadow Z; uniform mat4 lit;
float shade(vec3 p, vec3 n) { vec3 q = (lit * vec4(p + n * .055, 1.)).xyz * .5 + .5; float s = 0.; for (int k = 0; k < 4; k++) s += texture(Z, vec3(q.xy + (vec2(k & 1, k >> 1) - .5) * .0032, q.z - .0040)); return s * .25; }
vec3 paint(float u, float v, float g, float vein) {
  vec3 c = mix(heart, petal, smoothstep(.02, .48, u)); c = mix(c, edge, smoothstep(.50, 1., u) * (.45 + .45 * g)); c = mix(c, mix(edge, vec3(1), .45), smoothstep(.93, 1., max(u, abs(v) * .985)) * .40);
  c = mix(c, c * vec3(1., .25, .9) + vec3(.34, .0, .16) * (.4 + u), night * smoothstep(.25, .95, g) * smoothstep(.10, .80, u) * .9); // violet on the outside at night
  return c * (.80 + .36 * vein);
}
vec3 light(vec3 p, vec3 n, vec3 al, float thin, float ao, vec3 V, float s) {
  vec3 day = mix(vec3(2.5, 1.52, .80), vec3(.34, .60, 1.05), night), sky = mix(vec3(.20, .17, .22), vec3(.018, .055, .12), night), low = mix(vec3(.20, .13, .06), vec3(.01, .05, .07), night);
  // @show light
  // sunlight on the front of the petal
  vec3 c = al * day * max(dot(n, sun), 0.) * s;
  // and glowing through it, from behind
  float through = max(dot(-n, sun), 0.) * thin;
  c += al * sqrt(al) * day * through * s * 1.25;
  // a lamp in the heart of the flower
  vec3 to = HEART - p;
  c += al * lamp / (1. + 9. * dot(to, to));
  // @end
  c += al * mix(low, sky, .5 + .5 * n.y) * ao * 1.5 + al * al * day * .10 * ao;
  float rim = pow(1. - max(dot(n, V), 0.), 3.), gloss = max(dot(n, normalize(sun + V)), 0.);
  return c + (edge * day * rim * .16 * thin + day * pow(gloss, 26.) * .085 * s) * ao;
}`.replace('HEART', '(nod() * vec3(0, .55, 0))');

export const petalVert = HEAD + FLOWER + `
uniform vec2 grid; uniform mat4 lit; uniform float dark; out vec3 wp, nn, rest; out vec4 kv; out vec3 su;
void main() {
  int w = int(grid.x) + 1; float i = float(gl_InstanceID), v = float(gl_VertexID % w) / grid.x * 2. - 1., u = float(gl_VertexID / w) / grid.y; u = 1. - (1. - u) * (1. - u * .35); float e = .012;
  vec3 p = grow(i, u, v), A = (grow(i, u > .5 ? u - e : u + e, v) - p) * (u > .5 ? -1. : 1.), B = (grow(i, u, v > 0. ? v - e : v + e) - p) * (v > 0. ? -1. : 1.);
  mat3 m = nod(); nn = m * normalize(cross(B, A)); rest = p; p = m * p; float b = turn(rest, .5); wp = fly(p, b * .8, vec3(.5));
  float g = min(i / shape.x, 1.); kv = vec4(u, v, i >= shape.x ? 2. : g, i); uint id = uint(i) + uint(seed); su = vec3(u * mix(.55, 2.15, pow(g, .8)), v * mix(.3, 1.1, g) * shape.w, b);
  gl_Position = dark > .5 ? lit * vec4(wp, 1.) : lens(wp);
}`;
export const petalFrag = HEAD + FLOWER + LIGHT + `
in vec3 wp, nn, rest; in vec4 kv; in vec3 su; out vec4 o; uniform float dark, beat;
void main() {
  float u = kv.x, v = kv.y, g = min(kv.z, 1.), i = kv.w; bool leaf = kv.z > 1.5;
  float grain = noise(rest * 46.) * .65 + noise(rest * 21.) * .35, b = turn(rest, grain * 1.3 - .15); if (b > .10) discard;
  if (dark > .5) { o = vec4(1); return; }
  vec3 V = normalize(eye - wp), n = normalize(nn), geo = n; if (dot(geo, V) < 0.) { n = -n; geo = -geo; }
  float side = v * 17. * (1. + .35 * u), vein = noise(vec3(side + i * 3., u * 2.2, i * 3.)) * .6 + noise(vec3(side * 2.7, u * 4., i * 7.)) * .4, fine = noise(vec3(side * 7., u * 14., i));
  // drops of dew
  vec2 q = su.xy * vec2(6.2, 5.2) + i * 3.7, cell = floor(q); float h0 = hash(cell + i), dew = 0.; vec2 off = vec2(0);
  if (h0 > .80 && !leaf) { vec2 at = cell + .5 + .42 * (vec2(hash(cell + 3.1), hash(cell + 8.7)) - .5) - q; float r = .10 + .17 * fract(h0 * 71.), L = length(at) / r; if (L < 1.) { dew = smoothstep(1., .90, L); off = -at / r; } }
  // small bumps from the veins and the drops, by how the surface moves on the screen
  float high = leaf ? 0. : vein * .0070; vec3 dx = dFdx(wp), dy = dFdy(wp), r1 = cross(dy, geo), r2 = cross(geo, dx); float det = dot(dx, r1); vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2); n = normalize(abs(det) * n - slope);
  float s = shade(wp, geo * (dot(geo, sun) > 0. ? 1. : -1.)), ao = mix(.08, 1., smoothstep(.05, .85, u)) * mix(.55, 1., g); if (leaf) ao = .6;
  if (night > .5) ao *= mix(.35, 1., smoothstep(.1, 1., u));
  vec3 al = leaf ? mix(vec3(.10, .22, .05), vec3(.30, .40, .10), u) * (.75 + .5 * noise(vec3(v * 3., u * 5., i))) * (.8 + .5 * smoothstep(.12, .0, abs(v))) : paint(u, v, g, vein); 
  vec3 c = light(wp, n, al, leaf ? .5 : 1., ao, V, s); 
  float bent = v * 2.6 + .5 + .30 * (noise(vec3(v * 6. + i, u * 7., i)) - .5) + i * .37, wide = fwidth(bent) * .7 + .006, near = abs(fract(bent) - .5), twig = bent * 2. + .25 + .5 * (1. - u) * sign(fract(bent) - .5), far = abs(fract(twig) - .5) * .5, rib = exp(-near * near / (wide * wide)) * (.45 + .55 * hash(vec2(floor(bent), i))) + .12 * exp(-near * near * 60.) + .28 * exp(-far * far / (wide * wide * .5)) * smoothstep(.45, .75, u);
  // @show glow
  // at night its veins carry the light
  float line = rib * smoothstep(.02, .3, u);
  float wave = exp(-pow((u - beat) * 4., 2.));
  float heart = exp(-u * 2.6) * .16;
  line *= .13 + .6 * wave;
  c += lamp * night * (line + heart);
  float rim = smoothstep(.965, 1., u);
  c += edge * night * rim * .9;
  // @end
  if (leaf) c = light(wp, n, al, .5, ao, V, s);
  if (dew > 0.) { vec3 T = normalize(cross(geo, vec3(.3, .9, .2))), B = cross(geo, T), m = normalize(geo * sqrt(max(1. - dot(off, off), .02)) + (T * off.x + B * off.y)); vec3 day = mix(vec3(2.5, 1.52, .80), vec3(.34, .60, 1.05), night);
    vec3 d = c * (.55 + 1.0 * smoothstep(-.5, .9, dot(-m, sun) + .3)) + day * (pow(max(dot(m, normalize(sun + V)), 0.), 160.) * 6. + pow(max(dot(m, normalize(vec3(-.4, .8, .5) + V)), 0.), 220.) * 1.1) * (.35 + .65 * s) + day * .05 * pow(1. - max(dot(m, V), 0.), 2.); c = mix(c, d, dew); }
  c += mix(edge, vec3(1., .7, .35), .5) * smoothstep(.0, .10, b) * 1.6; // the edge of what is leaving shines
  o = vec4(c, 1.);
}`;

// The same petals again as loose grains, for when they come and go. The heart of the flower is made of them too.
export const grainVert = HEAD + FLOWER + LIGHT + `
uniform float px, count, late; out vec4 col;
void main() {
  uint id = uint(gl_VertexID) * 7u + 11u; vec3 r = vec3(rnd(id, 1u), rnd(id, 2u), rnd(id, 3u)); float r4 = rnd(id, 4u), size = 1.5 + 1.6 * r4 * r4; vec3 p, n, al; float ao = 1., b;
  if (gl_VertexID < int(count * .03)) { // stamens
    float k = floor(r.x * 190.), L = .30 + .42 * rnd(uint(k), 9u), q = (.05 + .26 * sqrt(fract(k * .618))) * (.55 + .55 * open), a = k * 2.39996; bool tip = r.y > .72; float y = tip ? 1. : r.y / .72;
    p = vec3(cos(a) * q * (1. + y * y * .55), .10 + L * y, sin(a) * q * (1. + y * y * .55)); if (tip) p += (vec3(r.z, r4, rnd(id, 5u)) - .5) * vec3(.05, .09, .05); n = normalize(vec3(p.x, .6, p.z)); al = tip ? vec3(1., .72, .22) : vec3(.95, .55, .20); al = mix(al, lamp * .5, night * .6); ao = .5 + .5 * y; b = turn(p, r.z); size *= tip ? 1.35 : 1.; vec3 a0 = nod() * p; p = fly(a0, b, r);
  } else {
    float i = floor(shape.x * pow(r.x, .62)), u = sqrt(r.y), v = r.z * 2. - 1.; vec3 q = grow(i, u, v); vec3 w = vec3(r4, fract(r.x * 917.), fract(r.y * 531.)); b = turn(q, r4);
    if (b <= .055 || b >= 1.) { gl_Position = vec4(9, 9, 9, 1); gl_PointSize = 0.; col = vec4(0); return; }
    float e = .03; n = normalize(nod() * cross(grow(i, u, v + (v > 0. ? -e : e)) - q, grow(i, u - e, v) - q)); al = paint(u, v, i / shape.x, .55); p = fly(nod() * q, b, w); r = w;
  }
  vec3 V = normalize(eye - p); if (dot(n, V) < 0.) n = -n; vec3 c = light(p, n, al, 1., ao, V, b > 0. ? 1. : shade(p, n * .5));
  float star = pow(fract(r.z * 77.7), 22.); c = mix(c, al * mix(vec3(2.2, 1.35, .85), lamp * .5 + .35, night) * (.42 + 9. * star), smoothstep(.02, .45, b));
  gl_Position = lens(p); float z = gl_Position.w; size *= mix(1., .85 + 2. * star, b) * mix(1., .0, smoothstep(.72, 1., b)); size *= px * 8.4 / z; col = vec4(c, 1.); if (size < 1.3) { if (size < .3) gl_Position = vec4(9, 9, 9, 1); size = 1.3; } gl_PointSize = size;
}`;
export const grainFrag = `#version 300 es
precision highp float; in vec4 col; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2. - 1.; if (dot(q, q) > 1.) discard; o = col; }`;

export const stemVert = HEAD + `
uniform vec2 grid; uniform mat4 lit; uniform float dark; out vec3 wp, nn; out vec2 k;
vec3 line(float y) { float s = y * y; return vec3(.10 * sin(y * 4.) * y + .05 * sin(TAU * t * 2. / LOOP) * (1. - y), -y * 9., -.05 - 2.2 * (1. - exp(-y * 3.)) * .25 - s * .4); }
void main() { int w = int(grid.x) + 1; float a = float(gl_VertexID % w) / grid.x * TAU, y = float(gl_VertexID / w) / grid.y; y *= y; vec3 c = line(y); float r = .085 + .10 * exp(-y * 60.); nn = vec3(cos(a), 0, sin(a)); wp = c + nn * r; k = vec2(a, y); gl_Position = dark > .5 ? lit * vec4(wp, 1.) : lens(wp); }`;
export const stemFrag = HEAD + `
in vec3 wp, nn; in vec2 k; out vec4 o; uniform float dark, world; uniform vec3 lamp;
void main() { if (dark > .5) { o = vec4(1); return; } vec3 V = normalize(eye - wp), n = normalize(nn); float m = noise(vec3(k.x * 4., k.y * 60., 1.)) * .6 + noise(vec3(k.x * 9., k.y * 9., 4.)) * .4, rim = pow(1. - max(dot(n, V), 0.), 2.5);
  vec3 al = vec3(.10, .20, .05) * (.5 + m), day = mix(vec3(2.5, 1.52, .80), vec3(.34, .60, 1.05), world); vec3 c = al * day * (max(dot(n, sun), 0.) + .22) + day * rim * .16 * (.4 + m) + lamp * al * exp(-k.y * 30.) * .5; o = vec4(c * smoothstep(1., .2, k.y), 1.); }`;

// Gold dust: a burst when it opens, and slow motes in the air all the time.
export const dustVert = HEAD + `
uniform float px, since, count, world; uniform vec3 lamp; out vec4 col;
void main() {
  uint id = uint(gl_VertexID) * 5u + 3u; float r0 = rnd(id, 0u), r1 = rnd(id, 1u), r2 = rnd(id, 2u), r3 = rnd(id, 3u), r4 = rnd(id, 4u), light, size, soft = 0.; vec3 p;
  if (gl_VertexID < int(count * .72)) {
    // @show burst
    // every petal opens with a burst of dust
    float speed = 1.2 + 7. * r3 * r3;
    float slow = 1. - exp(-since * 2.4);
    float far = speed * slow / 2.4;
    float fall = .16 * since * since;
    // @end
    float a = r0 * TAU, h = r1 * 1.25 - .25; vec3 d = vec3(cos(a) * sqrt(1. - h * h), h, sin(a) * sqrt(1. - h * h)); d = normalize(d + vec3(0, .25, .35));
    p = vec3(0, .35, .30) + d * (.25 + far * 1.15) - vec3(0, fall, 0) + .12 * sin(p.yzx * 2. + vec3(r2, r4, r0) * 30. + since * 1.5) * since;
    light = smoothstep(0., .04, since) * exp(-since * (.75 + 1.5 * r2)) * (.35 + .65 * sin(since * (9. + 20. * r4) + r2 * 30.)) * (2.2 + 16. * pow(r4, 6.)); size = 2.2 + 4.5 * pow(r1, 5.); light = max(light, 0.);
  } else {
    p = vec3(r0 * 11. - 5.5, r1 * 8. - 4., r2 * 8. - 3.2) + .55 * sin(TAU * (t * floor(1. + 2. * r3) / LOOP + vec3(r4, r2, r0))); float pulse = .5 + .5 * sin(TAU * (t * floor(2. + 5. * r4) / LOOP + r3)); light = (.10 + .9 * pulse * pulse) * (.3 + 1.4 * pow(r3, 5.)); size = 1.7 + 2.5 * r3 * r3;
  }
  gl_Position = lens(p); float z = gl_Position.w; float blurry = clamp(abs(1. / max(z, .5) - 1. / 7.6) * 34., 0., 26.); size *= px * 7.6 / max(z, .5); float full = size + blurry * px * 1.6; light *= size * size / (full * full) * (1. + .16 * blurry); if (z < 1.2) light = 0.;
  if (full < 1.5) { light *= full * full / 2.25; full = 1.5; } gl_PointSize = full; col = vec4(mix(vec3(1.7, 1.05, .42), lamp * .9 + vec3(.1, .2, .25), world) * light, clamp(blurry * .12, 0., 1.));
}`;
export const dustFrag = `#version 300 es
precision highp float; in vec4 col; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; o = vec4(col.rgb * mix(exp(-r * 3.), smoothstep(1., .75, r) * (.7 + .5 * r), col.a), 0.); }`;

export const quadVert = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;

// The world behind: a garden far out of focus, once in evening sun and once at night. A ring of light swaps them.
export const worldFrag = HEAD + `
in vec2 uv; out vec4 o; uniform float now, ring; uniform vec2 mid, glare; uniform vec3 lamp;
vec3 garden(vec2 p, float n) {
  float d = length(p - glare), h = p.y + .30 * (noise(vec3(p * 1.3, n * 5.)) - .5);
  vec3 day = mix(vec3(.004, .030, .022), vec3(.10, .115, .035), smoothstep(-.65, 1., h)), dusk = mix(vec3(.001, .009, .016), vec3(.006, .038, .075), smoothstep(-.70, 1., h));
  vec3 c = mix(day, dusk, n); float tree = noise(vec3(p * vec2(2.3, 1.1) + 3., .3 + n * 4.)) * .55 + noise(vec3(p * vec2(5.2, 2.4), .7 + n * 3.)) * .30 + noise(vec3(p * vec2(11., 5.), .2)) * .15; c *= mix(.22, 1.5, smoothstep(.30, .70, tree));
  vec3 beam = mix(vec3(1.55, .68, .17), vec3(.20, .62, .95), n); c += beam * (exp(-d * 2.3) * mix(.62, .42, n) + exp(-d * d * 16.) * mix(1.1, .55, n));
  float a = atan(p.y - glare.y, p.x - glare.x); vec2 A = vec2(cos(a), sin(a)); float at = TAU * t / LOOP; float ray = noise(vec3(A * 3.4 + 20., .7 * sin(at) + 2.)) * .6 + noise(vec3(A * 8. + 9., .9 * cos(at) + 2.)) * .4; c += beam * pow(ray, 3.) * exp(-d * 1.1) * .62;
  for (int l = 0; l < 3; l++) { // lights out of focus
    float z = 1.9 + float(l) * 1.7, f = float(l); vec2 q = p * z + vec2(sin(at + f * 2.) * .22 + f * 3.1, cos(at + f) * .16 + f * 7. + n * 40.), i = floor(q);
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 k = i + vec2(x, y); float h1 = hash(k + f * 31.); if (h1 < .66) continue; vec2 e = k + .5 + .7 * (vec2(hash(k + 3.), hash(k + 8.)) - .5) - q; float r = .20 + .26 * fract(h1 * 57.), L = length(e), disc = smoothstep(r, r - .07, L) * (.62 + .55 * smoothstep(r * .45, r * .92, L));
      vec3 tint = mix(mix(vec3(1.3, .42, .07), vec3(.85, .85, .22), hash(k + 5.)), mix(vec3(.04, .62, .72), vec3(.12, .36, 1.), hash(k + 5.)), n); c += tint * disc * .26 * fract(h1 * 13.) * smoothstep(-1.1, .3, p.y + .35) * (.65 + .35 * sin(at * floor(1. + 3. * hash(k)) + h1 * 60.)); } }
  if (n > .5) { vec2 g = p * 95., i = floor(g); float s = hash(i + 7.); c += step(.985, s) * smoothstep(.45, 0., length(fract(g) - .5)) * vec3(.6, .85, 1.) * smoothstep(.15, 1., p.y) * .8 * fract(s * 911.); }
  return c;
}
void main() {
  vec2 p = (uv - .5) * vec2(res.x / res.y, 1.) * 2., m = p - mid; float d = length(m), inside = smoothstep(ring + .02, ring - .10, d + .05 * (noise(vec3(normalize(m) * 4., t)) - .5));
  float edge = exp(-pow((d - ring) / .035, 2.)) * smoothstep(3.4, .5, ring) * smoothstep(0., .15, ring); p -= normalize(m) * edge * .10;
  vec3 c = inside > .999 ? garden(p, now) : inside < .001 ? garden(p, 1. - now) : mix(garden(p, 1. - now), garden(p, now), inside);
  o = vec4(c * .66 + edge * mix(vec3(1.6, .85, .30), lamp * .6 + .1, now) * .9, 1.);
}`;

const POST = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D F, B, b1, b2, b3, b4, b5; uniform float t, flash; uniform vec2 d;
`;
export const mixFrag = POST + 'void main() { vec4 f = texture(F, uv); o = vec4(texture(B, uv).rgb * (1. - clamp(f.a, 0., 1.)) + f.rgb, 1.); }';
export const brightFrag = POST + 'void main() { vec3 c = texture(F, uv).rgb; float l = max(c.r, max(c.g, c.b)); o = vec4(min(c, 14.) * smoothstep(.55, 1.7, l), 1.); }';
export const blurFrag = POST + `void main() {
  vec4 c = texture(F, uv) * .1964; float w[4] = float[4](.1747, .1210, .0656, .0405);
  for (int i = 0; i < 4; i++) { float k = float(i) * 2. + 1.4; c += (texture(F, uv + d * k) + texture(F, uv - d * k)) * w[i]; } o = c; }`;
// put it all together, like a camera would: glare, darker corners, film colour, a little grain
export const lastFrag = POST + `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec3 c = texture(F, uv).rgb, g = texture(b1, uv).rgb * .13 + texture(b2, uv).rgb * .13 + texture(b3, uv).rgb * .13 + texture(b4, uv).rgb * .13 + texture(b5, uv).rgb * .13;
  vec2 q = uv - .5; c = (c + g * (.45 + 1.4 * flash)) * (1. - .75 * dot(q, q)) * (1. + .30 * flash); c = pow(film(c * .80), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .55);
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 61.) - .5) * .020, 1.);
}`;

// The lines for the panel at the bottom of the page, taken from the code above and from story.js.
const lines = (text, name) => { const out = []; let on = false; for (const l of text.split('\n')) { const m = l.match(/@(show \w+|end)/); if (m) on = m[1] === 'show ' + name; else if (on) out.push(l); } const cut = Math.min(...out.map((l) => l.search(/\S/))); return out.map((l) => l.slice(cut)); };
export const chapters = [['petal', FLOWER], ['light', LIGHT], ['wind', FLOWER], ['name', traits.toString()], ['glow', petalFrag], ['burst', dustVert]].map(([name, text]) => ({ name, lines: lines(text.replace('(nod() * vec3(0, .55, 0))', 'HEART'), name) }));
