// Everything the graphics chip runs. The panel shows the chapters below; they are the same lines that draw the scene.
export const chapters = [
{ name: 'Sand', lines: String.raw`// a grain of sand: a ball cut by 12 planes
float grain(vec3 p, float id, out vec3 n) {
  float sum = 0.; n = vec3(0);
  for (int k = 0; k < 12; k++) {
    vec3 cut = side(k, id);
    float far = max(dot(p, cut), 0.);
    float f = pow(far, 19.);
    sum += f * far;
    n += f * cut;
  }
  n = normalize(n);
  return pow(sum, 1. / 20.);
}` },
{ name: 'Melt', lines: String.raw`// hot things shine: Planck's law, in °F
vec3 glow(float fahrenheit) {
  float k = (fahrenheit - 32.) / 1.8 + 273.;
  vec3 wave = vec3(.61, .55, .465);
  vec3 c = exp(-14388. / (wave * k));
  // silicon melts at 2,577 °F
  return c / exp(-14388. / (.61 * 1687.));
}` },
{ name: 'Pull', lines: String.raw`// pull it slowly, and it grows as one crystal
float radius(float s) {
  float neck = .06 + .02 * sin(s * 9.);
  float wide = smoothstep(.45, 1.35, s);
  float skin = .006 * sin(s * 84.);
  return mix(neck, R + skin, wide * wide);
}
// four faint lines run down its side
float ridge(float a) {
  return .02 * pow(abs(cos(2. * a)), 60.);
}` },
{ name: 'Slice', lines: String.raw`// a wire cuts it into discs, thin as a card
float k = id - MIDDLE;
float apart = open * k * (GAP + .01 * abs(k));
float spin = open * sin(k * .42 - t * 2.) * .55;
p.y *= mix(1., .3, open);
p.xy *= turn(spin * (1. - face));
p.y += apart;
// polished until it is flatter than any lake
rough = mix(.35, .004, polish);` },
{ name: 'Print', lines: String.raw`// lines thinner than light can see: a rainbow
vec3 rainbow(float path, float pitch) {
  vec3 c = vec3(0);
  for (float m = 1.; m < 6.; m++)
    c += spectrum(abs(path) * pitch / m) / m;
  return c;
}
// the light stays, the disc steps under it
vec2 cell = floor(q / PITCH + .5);
float order = texelFetch(O, ivec2(cell) + 4, 0).r;
float done = step(order * 255., count + .5);` },
{ name: 'Build', lines: String.raw`// one flash of light, one more layer
float s = t - START - layer * BEAT;
float up = 1. - exp(-9. * s) * cos(13. * s);
size.y *= step(0., s) * up;
// edges stay hot for a moment
float hot = exp(-3.2 * max(s - late, 0.));
color += BLUE * hot * edge;
// copper roads carry the ones and zeros
float bit = step(.55, hash(floor(road - t * 3.)));
color += COPPER * bit * wire;` },
];
const [sand, melt, pull, slice, print, build] = chapters.map((c) => c.lines.join ? c.lines.join('\n') : c.lines);
for (const c of chapters) c.lines = c.lines.split('\n');
const lines = (text, a, b) => text.split('\n').slice(a, b).join('\n');

const head = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
#define R 1.3
const float TAU = 6.2831853; const vec3 BLUE = vec3(.10, .42, 1.6), COPPER = vec3(1.9, .62, .16);
uniform float t, fov, room; uniform vec2 res, shift; uniform vec3 eye, look, sun; uniform float shade; uniform vec3 mid; uniform float span;
float hash(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
vec3 hash3(float n) { return fract(sin(vec3(n, n + 1.7, n + 5.3) * vec3(12.9898, 78.233, 37.719)) * 43758.5453); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void frame(out vec3 f, out vec3 r, out vec3 u) { f = normalize(look - eye); r = normalize(cross(f, vec3(0, 1, 0))); u = cross(r, f); }
void sunframe(out vec3 r, out vec3 u) { r = normalize(cross(sun, vec3(.01, 1, .02))); u = cross(r, sun); }
`;
const vert = head + `
invariant gl_Position;
vec4 see(vec3 p) { // from the camera, or from the sun when the shadows are drawn
  vec3 f, r, u;
  if (shade > .5) { sunframe(r, u); p -= mid; return vec4(dot(p, r) / span, dot(p, u) / span, -dot(p, sun) / (span * 2.5), 1); }
  frame(f, r, u); p -= eye; float z = dot(p, f);
  return vec4(dot(p, r) * res.y / res.x / fov + shift.x * z, dot(p, u) / fov + shift.y * z, z * 1.0002 - .1, z);
}
`;
// what every surface can see: the beach, the furnace, the amber clean room, or the morning over the chip
const light = head + `
uniform sampler3D N; uniform sampler2DShadow Z;
out vec4 o;
float noise(vec3 p) { return texture(N, p / 16.).r; }
float cloud(vec3 p) { return .5 * noise(p) + .25 * noise(p * 2.03 + 3.1) + .125 * noise(p * 4.1 + 7.7) + .0625 * noise(p * 8.3); }
${melt}
vec3 spectrum(float w) { // a wave in micrometers, as a color
  vec3 x = (w - vec3(.61, .545, .455)) / vec3(.052, .046, .034); return exp(-x * x * .9) * vec3(1., .85, 1.1) + vec3(.35, 0, .5) * exp(-pow((w - .415) / .025, 2.));
}
vec3 env(vec3 d, float rough) {
  float s = .02 + rough;
  if (room < .5) { // sunrise on the beach
    float h = d.y, a = max(dot(d, sun), 0.); vec3 c = mix(vec3(.95, .40, .16), vec3(.42, .36, .38), smoothstep(-.02, .26, h)); c = mix(c, vec3(.06, .20, .34), smoothstep(.14, .62, h));
    c += vec3(.85, .34, .10) * pow(a, 9.) + vec3(5., 2.6, .95) * pow(a, 110. / (1. + 40. * rough)) / (1. + 20. * rough) + (rough < .1 ? vec3(60, 38, 18) * smoothstep(.9985, .9993, a) : vec3(0));
    return mix(c, vec3(.36, .18, .085) * (.7 + .5 * a), smoothstep(s, -s * 2., h));
  }
  if (room < 1.5) { // the furnace
    vec3 c = vec3(.012, .016, .022) + vec3(1.7, .42, .06) * smoothstep(-.12, -.95, d.y) * .5;
    float a = atan(d.x, d.z); c += vec3(1.0, .30, .05) * exp(-pow(d.y / .30, 2.)) * .05;
    float slit = smoothstep(.10 + s, .06 - s * .5, abs(abs(a - .9) - .22)) * smoothstep(-.1, .1, d.y) * smoothstep(.95, .6, d.y);
    float back = smoothstep(.55 + s, .3, abs(a + 1.15)) * smoothstep(-.15, .1, d.y) * smoothstep(.95, .3, d.y); return c + vec3(.50, .80, 1.12) * (slit * 2.6 + back * 1.0) / (1. + 2. * rough);
  }
  if (room < 2.5) { // the clean room, amber so the light-sensitive layer stays asleep
    vec3 c = mix(vec3(.030, .016, .008), vec3(.10, .050, .018), smoothstep(-.6, .7, d.y));
    if (d.y > .02 && room < 2.3) { vec2 p = d.xz / d.y; float w = .03 + rough * 1.5; float x = abs(fract(p.x * .55 + .5) - .5), l = smoothstep(.17 + w, .17 - w, x) * smoothstep(3.6 + w, 3.4 - w, abs(p.y)) * (.75 + .25 * smoothstep(.02, .06, abs(fract(p.y * .8) - .5))); c += vec3(1.35, .70, .22) * l * smoothstep(.02, .2, d.y); }
    if (room > 2.3) { vec3 q = mix(vec3(.02, .045, .065), vec3(.26, .46, .54), smoothstep(-.7, .9, d.y)); float A = atan(d.x, d.z), y = d.y; q += vec3(1.5, 1.9, 2.1) * smoothstep(.30 + s, .30 - s, abs(A - .15)) * smoothstep(.36 + s, .36 - s, abs(y - .42)) + vec3(.5, 1.1, 1.5) * smoothstep(.10 + s, .10 - s, abs(abs(A - .15) - .75)) * smoothstep(.75 + s, .75 - s, abs(y)) + vec3(2.2, 1.0, .35) * smoothstep(.07 + s, .07 - s, abs(A + 2.1)) * smoothstep(.8 + s, .8 - s, abs(y)); vec2 g = d.xz / max(abs(y), .05); return q + vec3(1.5, 1.75, 1.85) * smoothstep(.30 + s, .30 - s, abs(abs(g.x - .1) - .62)) * smoothstep(1.7 + s, 1.7 - s, abs(g.y)) * smoothstep(.15, .4, abs(y)) * (y > 0. ? 1. : 0.); }
    float a = atan(d.x, d.z); float side = smoothstep(.34 + s, .30 - s, abs(a + 1.75)) * smoothstep(.62 + s, .55 - s, abs(d.y - .1));
    return c + vec3(.30, .80, 1.25) * side * 1.5;
  }
  float a = max(dot(d, sun), 0.); vec3 c = mix(vec3(1.25, .86, .62), vec3(.22, .47, .66), smoothstep(-.05, .6, d.y)); // morning over the chip
  c += vec3(2.4, 1.3, .6) * pow(a, 14.) + vec3(14, 9, 5) * pow(a, 260. / (1. + 60. * rough)) / (1. + 16. * rough);
  return mix(c, vec3(.24, .22, .27), smoothstep(s, -s * 2., d.y));
}
float lit(vec3 p, vec3 n) { // is the sun hidden from here
  vec3 r, u; sunframe(r, u); p += n * .03 - mid; vec3 q = vec3(dot(p, r) / span, dot(p, u) / span, -dot(p, sun) / (span * 2.5)) * .5 + .5; if (any(greaterThan(abs(q - .5), vec3(.499)))) return 1.;
  float a = 0., w = TAU * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); for (int i = 0; i < 8; i++) { float k = float(i); a += texture(Z, vec3(q.xy + vec2(cos(k * 2.4 + w), sin(k * 2.4 + w)) * sqrt(k + .5) * .00075, q.z - .0012)); } return a / 8.;
}
vec3 ray() { vec3 f, r, u; frame(f, r, u); vec2 p = (gl_FragCoord.xy / res * 2. - 1. - shift) * fov; return normalize(f + r * p.x * res.x / res.y + u * p.y); }
float deep(vec3 p) { return dot(p - eye, normalize(look - eye)); }
`;
const planes = `
vec3 side(int k, float id) { // one of the 12 planes that cut a grain
  float i = float(k), y = 1. - (i + .5) / 6., a = i * 2.39996 + id * 7.; vec3 d = vec3(sqrt(1. - y * y) * vec2(cos(a), sin(a)), y).xzy + (hash3(id * 3.1 + i) - .5) * .75;
  return normalize(d) / (.74 + .36 * hash(id * 1.7 + i * 5.1));
}
${sand}
`;
const flat = `#version 300 es
precision mediump float; out vec4 o; void main() { o = vec4(1); }`;
export const shadowFrag = flat;
export const quadVert = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }`;

// ---------- the beach ----------
export const beachFrag = light + `
void main() { // sky, sea with the sun on it, and sand too far to count
  vec3 d = ray(), c = env(d, .02); float z = 400.;
  if (d.y < -.001) {
    float k = (eye.y + 1.2) / -d.y; vec3 p = eye + d * k; z = min(k, 400.);
    vec2 g = p.xz * vec2(.55, .16); vec3 sea = mix(vec3(.10, .24, .30), vec3(1.0, .52, .28), pow(1. + d.y, 24.)); float road = exp(-pow((d.x - sun.x * -d.z / -sun.z) * 5., 2.));
    for (int i = 0; i < 3; i++) { vec2 q = (vec2(d.x / -d.z, log(-d.y)) * (vec2(34, 9) + float(i) * vec2(9, 3))) + float(i) * 17.3; q.y += t * .25; vec2 id = floor(q); vec3 h = hash3(id.x * 3.7 + id.y * 91.3 + float(i)); float blink = pow(.5 + .5 * sin(t * TAU / 16. * floor(4. + 12. * h.z) + h.x * 40.), 5.); vec2 e = fract(q) - .3 - .4 * h.xy; sea += vec3(3.4, 1.9, .85) * blink * step(.45, h.y) * road * smoothstep(.30, .24, length(e * vec2(1., 1.2))); }
    c = mix(sea, vec3(.62, .36, .19) * (.75 + .3 * cloud(p * 1.3)), smoothstep(74., 62., k));
  }
  o = vec4(c, z);
}`;
export const grainVert = vert + `
layout(location = 0) in vec3 v; layout(location = 1) in vec4 at; uniform vec4 hero; uniform vec2 spin; uniform float only;
out vec3 x, w; flat out vec4 g;
${planes}
void main() {
  bool me = gl_InstanceID == 0 && only > .5; vec4 a = me ? hero : at; float id = me ? 3.0 : hash(at.x * 1.3 + at.z * 2.7) * 90. + 5.; vec3 n; x = v / grain(v, id, n);
  if (me) x *= vec3(1, 1.18, 1); vec3 p = x; if (me) { p.xz *= turn(spin.x); p.yz *= turn(spin.y); }
  w = a.xyz + p * a.w; g = vec4(a.w, id, me ? 1. : 0., hash(id * 9.1)); gl_Position = see(w);
}`;
export const grainFrag = light + `
in vec3 x, w; flat in vec4 g; uniform vec2 spin; uniform float hot; uniform vec4 hero;
${planes}
vec3 back(vec3 d) { if (g.z > .5) { d.yz *= turn(-spin.y); d.xz *= turn(-spin.x); } return d; }
vec3 forth(vec3 d) { if (g.z > .5) { d.xz *= turn(spin.x); d.yz *= turn(spin.y); } return d; }
void main() {
  vec3 q = x; if (g.z > .5) q.y /= 1.18; vec3 n = vec3(0), cuts[12]; for (int j = 0; j < 12; j++) { cuts[j] = side(j, g.y); n += pow(max(dot(q, cuts[j]), 0.), 19.) * cuts[j]; } n = normalize(n); if (g.z > .5) n = normalize(n / vec3(1, 1.18, 1));
  float near = smoothstep(26., 8., deep(w)), k = g.z > .5 ? 5. : 7.; vec3 e = vec3(noise(q * k + g.y), noise(q * k + g.y + 31.), noise(q * k + g.y + 57.)) - .5, e2 = vec3(noise(q * k * 4.7 + g.y), noise(q * k * 4.7 + g.y + 31.), noise(q * k * 4.7 + g.y + 57.)) - .5;
  float worn = g.z > .5 ? .06 : .26; vec3 m = normalize(n + (e * worn + e2 * worn * .7) * near), V = normalize(w - eye), L = sun, M = forth(m);
  float kind = g.w, sh = lit(w, forth(n)), low = g.z > .5 ? 1. : smoothstep(-1.1, .35, forth(n).y * .5 + q.y * .9); vec3 tint = kind < .34 ? vec3(1., .80, .50) : kind < .55 ? vec3(1., .93, .82) : kind < .70 ? vec3(.98, .62, .40) : kind < .82 ? vec3(.86, .62, .52) : kind < .92 ? vec3(.93, .87, .78) : kind < .97 ? vec3(.30, .20, .16) : vec3(.42, .52, .36);
  if (g.z > .5) tint = vec3(1., .95, .88);
  // light goes in, turns, bounces inside the cut faces and comes out
  vec3 dir = back(V), body = vec3(0); int many = g.z > .5 ? 3 : 1, deep1 = g.z > .5 ? 3 : 2; float seed = fract(52.9829189 * fract(dot(gl_FragCoord.xy + t * 335., vec2(.06711056, .00583715))));
  for (int s1 = 0; s1 < many; s1++) { vec3 m1 = g.z > .5 ? normalize(m + (hash3(seed * 9.1 + float(s1) * 3.7) - .5) * .34) : m, a = refract(dir, m1, 1. / 1.54), pos = q; float path = 0., left = 1.;
  for (int i = 0; i < deep1; i++) {
    float far = 9.; vec3 b = vec3(0); for (int j = 0; j < 12; j++) { vec3 c = cuts[j]; float s = dot(a, c); if (s > .001) { float h = (1. - dot(pos, c)) / s; if (h > .001 && h < far) { far = h; b = c; } } } if (far > 8.) break;
    path += far; pos += a * far * .995; b = normalize(g.z > .5 ? b + (vec3(noise(pos * 4. + 9.), noise(pos * 4. + 40.), noise(pos * 4. + 70.)) - .5) * .03 : b); vec3 out1 = refract(a, -b, 1.54); float r = length(out1) < .1 ? 1. : .08 + .6 * pow(1. - abs(dot(a, b)), 4.);
    if (r < 1.) { vec3 D = forth(out1), E = env(D, .22); if (D.y < .02) E *= mix(vec3(.75, .5, .33), vec3(1), .3); body += left * (1. - r) * E * exp(-(1.05 - tint) * path * 1.5); } left *= r; a = reflect(a, -b);
  }
  body += left * tint * vec3(.45, .26, .14); }
  body /= float(many); float haze = g.z > .5 ? .16 + .5 * smoothstep(.42, .70, cloud(q * 2.6 + 5.)) : kind < .55 ? .20 : .80;
  float through = pow(max(dot(V, L), 0.), 3.), wrap = max(dot(M, L) * .6 + .4, 0.); vec3 sky = vec3(.20, .27, .36) * (.5 + .5 * M.y) + vec3(.24, .12, .055) * (.5 - .5 * M.y), sunny = vec3(2.7, 1.45, .68);
  vec3 milk = tint * tint * (sky * 1.1 + sunny * (wrap * .62 + through * (kind < .9 ? .55 : .05)) * mix(.22, 1., sh));
  vec3 c = mix(body * mix(.55, 1., sh) * tint, milk, haze); float F = .045 + .7 * pow(1. - max(dot(-V, M), 0.), 5.); c += env(reflect(V, M), .12) * F * mix(.35, 1., sh);
  float bit = pow(max(dot(normalize(M + (hash3(floor(dot(floor(q * 13.), vec3(1, 57, 113)))) - .5) * .9), normalize(L - V)), 0.), 160.); c += vec3(9, 6.5, 4) * bit * near * sh * .8;
  c *= mix(.22, 1., low);
  // the first grain gets hot from the inside
  float warm = g.z > .5 ? 1. : 0.; if (warm > .5) { float H = hot * (.86 + .28 * cloud(q * 2.4 + vec3(0, -t * .8, 0))) ; c = mix(c, c * .25, smoothstep(1300., 2300., hot)) + glow(H) * (1.25 - .55 * max(dot(-V, M), 0.)) * 1.1; }
  else if (hero.w > 0.) { vec3 l = hero.xyz - w; float r2 = dot(l, l); c += tint * glow(hot) * max(dot(M, normalize(l)) * .7 + .3, 0.) / (1. + r2 * .5) * 1.1; }
  float fog = smoothstep(20., 64., deep(w)); c = mix(c, vec3(.80, .36, .15), fog * .5); o = vec4(c, deep(w));
}`;
export const chipVert = vert + `
layout(location = 0) in vec3 v; layout(location = 1) in vec3 n; uniform vec4 chip; uniform vec3 tip; out vec3 x, w; flat out vec3 N0;
vec3 lean(vec3 p) { p.xz *= turn(tip.x); p.yz *= turn(tip.y); p.xy *= turn(tip.z); return p; }
void main() { x = v * vec3(chip.w, .32, chip.w); w = chip.xyz + lean(x); N0 = n; gl_Position = see(w); }`;
const dieLook = `
uniform sampler2D C; uniform highp sampler2D O;
${lines(print, 1, 7)}
vec3 thin(vec2 q, vec3 V, vec3 X, vec3 Y, vec3 n, float far) { // the finished pattern: metal that splits light, block by block. q from -1 to 1
  vec4 b = textureLod(C, q * .5 + .5, clamp(log2(far * 512.), 0., 7.)); vec3 a = mix(Y, X, step(.5, b.b)); float pitch = 1.1 + 3.2 * b.g, clear = smoothstep(.02, .004, far);
  vec3 L1 = normalize(sun), c = env(reflect(V, n), .06) * mix(vec3(.30, .27, .29), vec3(.62, .50, .40), b.r) * .8;
  float s1 = dot(L1 - V, a); c += rainbow(s1, pitch) * (room < .5 ? vec3(1.25, 1.0, .82) : vec3(1.2)) * b.a * 1.0; c += rainbow(dot(vec3(-.5, .8, .3) - V, a), pitch * 1.3) * (room < .5 ? .22 : .5) * b.a;
  return mix(c * .35, c, .25 + .75 * smoothstep(0., .1, b.a));
}`;
export const chipFrag = light + dieLook + `
in vec3 x, w; flat in vec3 N0; uniform vec4 chip; uniform vec3 tip; uniform vec4 hero;
vec3 lean(vec3 p) { p.xz *= turn(tip.x); p.yz *= turn(tip.y); p.xy *= turn(tip.z); return p; }
void main() {
  vec3 V = normalize(w - eye), n = lean(N0), c; float sh = lit(w, n), z = deep(w);
  if (N0.y > .5) { vec2 q = x.xz / chip.w; float far = z * fov * 2. / res.y / chip.w; c = thin(q * 1.03, V, lean(vec3(1, 0, 0)), lean(vec3(0, 0, 1)), n, far) * mix(.25, 1., sh); c += vec3(1.8, 1.2, .8) * smoothstep(.985, 1., max(abs(q.x), abs(q.y))) * .5; }
  else { c = env(reflect(V, normalize(n + (noise(x * 9.) - .5) * .5)), .2) * .35 + vec3(.05, .04, .045); }
  o = vec4(c, z);
}`;

// ---------- the crystal ----------
export const furnaceFrag = light + `
uniform float tall; uniform vec3 flames;
${pull.replace(/R \+/, 'R +')}
void main() { // liquid silicon in its bowl, with the crystal standing in it
  vec3 d = ray(), c = vec3(.012, .010, .010); float z = 60.; const float B = 3.9;
  float k = -eye.y / d.y; vec3 p = eye + d * k; float r = length(p.xz);
  if (k > 0. && r < B) {
    z = k; float a = atan(p.z, p.x), R0 = tall > .3 ? radius(tall) : .06, edge = r - R0;
    float w = cloud(vec3(p.xz * 1.1, t * .5)) - .47, w2 = cloud(vec3(p.xz * 2.7 + 5., t * .8)); vec2 out2 = p.xz / max(r, .01);
    float ring = sin(edge * 15. - t * 9.) * exp(-edge * 1.6) * .05; vec3 n = normalize(vec3((cloud(vec3(p.xz * 1.1 + vec2(.3, 0), t * .5)) - .47 - w) * .5, 1., (cloud(vec3(p.xz * 1.1 + vec2(0, .3), t * .5)) - .47 - w) * .5) - vec3(out2.x, 0, out2.y) * (ring - .75 * exp(-edge * 9.)));
    vec3 q = reflect(d, n); float F = .30 + .7 * pow(1. - max(dot(-d, n), 0.), 5.); vec3 e = env(q, .06);
    // the crystal, seen again in the liquid
    float A = dot(q.xz, q.xz), b = dot(p.xz, q.xz), y = 0., h = 0., Rr = R0; if (tall > .3) for (int i = 0; i < 6; i++) { float D = b * b - A * (dot(p.xz, p.xz) - Rr * Rr); if (D <= 0.) { h = 0.; break; } h = (-b - sqrt(D)) / A; y = q.y * h; if (h < 0. || y > tall) { h = 0.; break; } Rr = mix(Rr, radius(tall - y), .7); }
    if (h > 0.) { vec3 m = vec3((p.xz + q.xz * h) / Rr, 0.).xzy; e = mix(e, glow(2570. - 340. * y) * 1.05 + env(reflect(q, m), .2) * .5, smoothstep(tall, tall - .8, y)); }
    float skin = smoothstep(.36, .66, w2); c = glow(2560. + 230. * w - 50. * skin + 240. * exp(-edge * 5.)) * .62 + e * F * 1.1; c += glow(2900.) * exp(-edge * 16.) * .35;
    c *= 1. - .25 * smoothstep(B - .5, B, r); c += glow(2700.) * smoothstep(B - .12, B, r) * .8;
  } else { // the glowing wall behind
    float A = dot(d.xz, d.xz), b = dot(eye.xz, d.xz), C2 = dot(eye.xz, eye.xz) - B * B, D = b * b - A * C2; if (D > 0.) { float h = (-b + sqrt(D)) / A; vec3 q = eye + d * h; if (h > 0. && q.y > 0. && q.y < 1.25) { z = h; c = glow(2560. - 330. * q.y + 120. * noise(vec3(atan(q.z, q.x) * 9., q.y * 2., 1.))) * .62; c *= 1. - .5 * smoothstep(1.05, 1.25, q.y); } else if (h > 0. && q.y >= 1.25) c += vec3(.34, .085, .018) * exp(-(q.y - 1.25) * .62) + vec3(.02, .035, .05) * smoothstep(1., 5., q.y); }
  }
  o = vec4(c, z);
}`;
export const discVert = vert + `
layout(location = 0) in vec2 v; // the angle, and a place on the outline from 0 to 5
uniform float tall, open, face, mode, thick, polish, turned, count2; uniform vec3 lean3; uniform float cutR;
out vec3 x, w, m; flat out float top, num; out float s0;
const float MIDDLE = 35., GAP = .52;
${pull}
vec3 rot(vec3 p) { p.yz *= turn(lean3.x); p.xy *= turn(lean3.y); p.xz *= turn(lean3.z); return p; }
void main() {
  float id = float(gl_InstanceID), a = v.x * TAU, e = v.y < 2.5 ? 0. : 1.; vec3 p, n; top = v.y < 1.5 ? 1. : v.y > 3.5 ? -1. : 0.; num = id;
  float s = id * thick; s0 = mode < .5 ? min(s + e * thick, tall) : 0.;
  float r = mode < .5 ? radius(s0) + ridge(a) * smoothstep(.6, 1.4, s0) : mode < 1.5 ? R + ridge(a) : cutR; if (v.y < .5 || v.y > 4.5) r = 0.;
  if (mode > 1.5 || open > .3) r *= 1. - .035 * exp(-pow((a - 4.71) * 26., 2.)); // the notch, so machines know which way is up
  p = vec3(cos(a) * r, 0, sin(a) * r); n = top > 0. ? vec3(0, 1, 0) : top < 0. ? vec3(0, -1, 0) : vec3(cos(a), 0, sin(a));
  if (mode < .5) { p.y = tall - s0; if (top == 0.) { float g = (radius(s0 + .0375) - radius(s0 - .0375)) / .075; n = normalize(vec3(n.x, g, n.z)); } p.xz *= turn(turned); n.xz *= turn(turned); if (s >= tall) p = vec3(0, -9, 0); }
  else if (mode < 1.5) {
    p.y = thick * (.5 - e);
    ${lines(slice, 1, 7).split('\n').join('\n    ')}
    n.xy *= turn(spin * (1. - face)); p.y += thick * k * (1. - open) + sign(k) * face * 5. * step(.5, abs(k)); p = rot(p); n = rot(n);
  } else p.y = thick * (.5 - e);
  m = n; x = vec3(cos(a) * r, 0, sin(a) * r); w = p + (mode > 1.5 ? mid : vec3(0)); gl_Position = see(w);
}`;
export const discFrag = light + dieLook + `
in vec3 x, w, m; flat in float top, num; in float s0; uniform float mode, count, polish, tall, open, flashing, PITCH, face; uniform vec2 stage; uniform vec3 lean3;
const vec3 grey = vec3(.62, .66, .72);
vec3 panels(vec3 g, float rough) { // tall soft lamps round the polishing room, cool on one side and warm on the other
  float u = g.x * 1.5 + g.y * .9 + g.z * .35, e = .05 + rough; vec3 c = mix(vec3(.03, .09, .13), vec3(.10, .26, .33), smoothstep(-1., 1., g.y));
  for (float i = -2.; i < 3.; i++) { float x = u - i * .80 - .1 + .02 * sin(g.y * 3.); vec3 lamp = i < -.5 ? vec3(2.0, 1.02, .52) : i < .5 ? vec3(1.9, 2.0, 2.05) : vec3(.55, 1.35, 1.75); c += lamp * smoothstep(.24 + e, .24 - e, abs(x)) * (.22 + 1.0 * smoothstep(-.30, .26, x)) * (.75 + .35 * sin(g.y * 2.2 + i)); }
  return c;
}
void main() {
  vec3 V = normalize(w - eye), n = normalize(m), c; float rough; if (dot(n, V) > 0.) n = -n;
  float F = .42 + .58 * pow(1. - max(dot(-V, n), 0.), 5.), z = deep(w);
  if (mode < .5) { // just grown: warm below, metal above
    n = normalize(n + vec3(0, .035, 0) * sin(s0 * 92. + noise(vec3(x.xz * 2., s0 * 3.)) * 2.) + (vec3(noise(x * 7. + s0 * 7.), 0, noise(x * 7. + 40. + s0 * 7.)) - vec3(.5, 0, .5)) * .10);
    float high = tall - s0, f = 2577. - 400. * high - 40. * high * high; c = env(reflect(V, n), .13) * grey * F * 1.3 + glow(f) * (1.0 + .5 * pow(1. - max(dot(-V, n), 0.), 2.)) * .95;
    c += glow(2900.) * exp(-high * 13.) * .5 + glow(2560.) * grey * .28 * exp(-high * .7) * max(-n.y + .6, 0.);
  } else {
    ${lines(slice, 8, 9)}
    if (top == 0.) { c = env(reflect(V, normalize(n + (noise(vec3(atan(x.z, x.x) * 30., num, 0)) - .5) * .12 * open)), .16) * grey * F * 1.25; }
    else {
      n = normalize(n + (vec3(noise(x * vec3(2, 1, 60) + num), 0, noise(x * vec3(2, 1, 60) + 9. + num)) - vec3(.5, 0, .5)) * .35 * rough); vec3 g = reflect(V, n); vec3 seen = env(g, rough); if (mode < 1.5) { g += w * vec3(.24, .16, .24); seen = seen * .35 + panels(g, rough); } c = seen * mix(grey, vec3(.86, .88, .92), polish) * mix(F, 1., .55 * polish);
      if (mode > 1.5) {
        vec2 q = x.xz;
        ${lines(print, 8, 11).split('\n').join('\n        ')}
        done *= step(.5 / 255., order); vec2 in1 = (q / PITCH - cell) * 2.12; float inside = step(max(abs(in1.x), abs(in1.y)), 1.);
        float far = z * fov * 2. / res.y / PITCH * 2.; vec3 print = thin(in1, V, vec3(1, 0, 0), vec3(0, 0, 1), n, far); c = mix(c, print + c * .22, done * inside);
        float now = 1. - step(.5, abs(order * 255. - count)); vec4 b = textureLod(C, in1 * .5 + .5, clamp(log2(far * 512.), 0., 6.));
        float d0 = max(abs(in1.x), abs(in1.y)); c += BLUE * now * done * (inside * (2.5 + 9. * b.a) * flashing + 1.3 * exp(-max(d0 - 1., 0.) * 2.2) * (1. - inside) * flashing);
        c += BLUE * .10 * flashing / (.25 + dot(in1, in1) * .02) * (1. - inside) * step(dot(q - cell * PITCH, q), 1e3) * 0.;
      }
    }
    if (mode < 1.5) c *= mix(.30 + .7 * smoothstep(0., .3, open), 1., top == 0. ? 1. : 0.);
  }
  o = vec4(min(c, 9.), z);
}`;
// round things made on a lathe: the seed holder, the lenses, their rings
export const latheVert = vert + `
layout(location = 0) in vec2 v; uniform float kind, high, big; out vec3 w, m, x;
vec2 line(float u) { // the outline: radius and height
  if (kind < .5) return vec2(big * (u < .02 ? 0. : 1.), high * u); // a rod
  if (kind < 1.5) { float a = (u - .5) * 3.14159; return vec2(big * pow(max(cos(a), 0.), .62), high * sin(a)); } // a lens
  float a = u * TAU; vec2 e = vec2(cos(a), sin(a)); e = sign(e) * pow(abs(e), vec2(.35)); return vec2(big + .16 * e.x, high * e.y); // a ring
}
void main() { float a = v.x * TAU, u = v.y; vec2 p = line(u), q = line(min(u + .004, 1.)) - line(max(u - .004, 0.)); vec2 n = normalize(vec2(q.y, -q.x) + 1e-5); if (kind > 1.5) n = normalize(vec2(cos(u * TAU), sin(u * TAU)) * vec2(1.)); x = vec3(cos(a) * p.x, p.y, sin(a) * p.x); m = vec3(cos(a) * n.x, n.y, sin(a) * n.x); w = x + mid; gl_Position = see(w); }`;
export const latheFrag = light + `
in vec3 w, m, x; uniform float kind, flashing;
void main() {
  vec3 V = normalize(w - eye), n = normalize(m); if (dot(n, V) > 0.) n = -n; float F = .05 + .95 * pow(1. - max(dot(-V, n), 0.), 4.);
  if (kind > .5 && kind < 1.5) { vec3 c = env(reflect(V, n), .02) * F + BLUE * (.10 + 1.1 * flashing) * (.12 + pow(1. - abs(dot(V, n)), 2.)) + env(refract(V, n, .72), .05) * vec3(.10, .15, .20); o = vec4(c * .85, .55); return; }
  vec3 c = env(reflect(V, n), .12) * vec3(.42, .43, .46) * (.5 + F); c += BLUE * flashing * .5 * exp(-abs(length(w.xz)) * .4) * max(-n.y, 0.); if (kind < .5) c += glow(2300.) * exp(-(w.y - mid.y) * 2.5) * .3 * step(room, 1.5); o = vec4(min(c, 1.6), deep(w));
}`;
export const labFrag = light + `
uniform vec2 stage; uniform float flashing;
void main() { // the dark machine under and behind the disc
  vec3 d = ray(), c = env(d, .12) * .33; float z = 40.;
  if (room > 1.5 && d.y < 0.) { float k = (eye.y + .12) / -d.y; vec3 p = eye + d * k; if (k < 40.) { z = k; vec2 g = abs(fract((p.xz - stage) * .5) - .5); float seam = smoothstep(.012, .004, min(g.x, g.y)), r = length(p.xz - stage); vec3 n = normalize(vec3((noise(vec3(p.x * 3., p.z * 90., 0)) - .5) * .10, 1, (noise(vec3(p.x * 3., p.z * 90., 9)) - .5) * .02)); c = env(reflect(d, n), .22) * vec3(.24, .22, .22) * (1. - .8 * seam) * (room > 2.3 ? .45 : 1.); c *= .35 + .65 * smoothstep(2.95, 3.9, r); c += BLUE * flashing * .35 / (1. + dot(p.xz, p.xz) * .6); c *= exp(-k * .03); } }
  o = vec4(c, z);
}`;
// the glass with the city drawn on it, and the light that carries it down
export const beamFrag = light + `
uniform sampler2D C, D; uniform float flashing, half1; uniform vec3 pose;
const float MASK = 5.3, LENS = 3.1; const float WIDE = 1.15;
float across(float y) { return y > LENS ? mix(.86, WIDE, (y - LENS) / (MASK - LENS)) : mix(half1, .86, pow(y / LENS, 1.)); }
void main() {
  vec3 d = ray(); float far = textureLod(D, gl_FragCoord.xy / res, 0.).a, sum = 0.; vec3 c = vec3(0);
  float a = (MASK - eye.y) / d.y, b = -eye.y / d.y, n0 = max(min(a, b), 0.), n1 = min(max(a, b), far); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + t * 60. * 5.588, vec2(.06711056, .00583715))));
  // only look where the light can be
  float A = dot(d.xz, d.xz), B = dot(eye.xz, d.xz), C2 = dot(eye.xz, eye.xz) - 2.8, D2 = B * B - A * C2; if (D2 > 0.) { n0 = max(n0, (-B - sqrt(D2)) / A); n1 = min(n1, (-B + sqrt(D2)) / A); } else n1 = 0.;
  if (n1 > n0) { float h = (n1 - n0) / 44.; for (int i = 0; i < 44; i++) { vec3 p = eye + d * (n0 + h * (float(i) + j)); float w = across(p.y); vec2 q = p.xz / w * (p.y > LENS ? 1. : -1.); if (max(abs(q.x), abs(q.y)) < 1.) { vec4 m = textureLod(C, q * .5 + .5, 2.6); sum += h * (.10 + 2.6 * m.a * m.r * m.r + 1.2 * step(.8, m.r)) / (w * w) * smoothstep(0., .25, abs(p.y - LENS) + .1) * (.6 + .8 * noise(p * 2.5 + vec3(0, t, 0))); } } c += BLUE * sum * (.10 + .75 * flashing); }
  // the glass plate
  if (a > 0. && a < far) { vec3 p = eye + d * a; vec2 q = p.xz / WIDE; float e = max(abs(q.x), abs(q.y)); vec4 m = texture(C, q * .5 + .5); if (e < 1.) c += BLUE * (m.a * (.35 + m.r) + .04) * (.8 + 2.2 * flashing) + env(reflect(d, vec3(0, -1, 0)), .03) * .10; else if (e < 1.12) c += env(reflect(d, normalize(vec3(q.x, -2, q.y))), .1) * .5 + vec3(.02); }
  o = vec4(c, 0);
}`;
export const wireVert = vert + `
uniform float sweep, count2; uniform vec3 lean3; out float e; out vec3 w;
vec3 rot(vec3 p) { p.yz *= turn(lean3.x); p.xy *= turn(lean3.y); p.xz *= turn(lean3.z); return p; }
void main() { // the wires of the saw
  float i = float(gl_InstanceID) - 11.5; w = rot(vec3(0, i * .26, sweep)); vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; e = c.y; vec3 a = rot(vec3(-3.6, i * .26, sweep)), b = rot(vec3(3.6, i * .26, sweep)); vec4 p = see(c.x < 0. ? a : b); vec4 q = see(c.x < 0. ? a + rot(vec3(.1, 0, 0)) : b + rot(vec3(.1, 0, 0))); vec2 d = normalize((q.xy / q.w - p.xy / p.w) * res); p.xy += vec2(-d.y, d.x) / res * c.y * max(1.1, .007 / fov / p.w * res.y) * p.w; gl_Position = p;
}`;
export const wireFrag = light + `
in float e; in vec3 w; uniform float flashing; void main() { o = vec4(vec3(1.5, 1.25, .95) * (1. - e * e) * flashing, deep(w)); }`;

// ---------- the city ----------
export const townFrag = light + dieLook + `
uniform vec4 flashes;
void main() { // the ground of silicon, and the same chip again and again to the horizon
  vec3 d = ray(), c = env(d, .03); float z = 300.;
  if (d.y < 0.) { float k = -eye.y / d.y; vec3 p = eye + d * k; z = min(k, 300.); vec2 cell = floor(p.xz / 21.6 + .5), q = (p.xz - cell * 21.6) / 10.; float e = max(abs(q.x), abs(q.y)), sh = lit(p, vec3(0, 1, 0)); float far = k * fov * 2. / res.y / 10. / max(-d.y, .15);
    vec4 b = textureLod(C, q * .5 + .5, clamp(log2(far * 512.), 0., 7.)); vec3 g = env(reflect(d, vec3(0, 1, 0)), .10) * vec3(.30, .30, .36);
    float f1 = max(fwidth(p.x), fwidth(p.z)), grid = smoothstep(.02 + f1, .0, abs(fract(p.x * 4.) - .5) * .25) * .5 + smoothstep(.02 + f1, .0, abs(fract(p.z * 4.) - .5) * .25) * .5; g += vec3(.20, .13, .09) * grid * smoothstep(.1, .02, f1) * step(e, .97); g += thin(q, d, vec3(1, 0, 0), vec3(0, 0, 1), vec3(0, 1, 0), far) * .35 * step(e, 1.);
    if (e > 1.) g = vec3(.05, .045, .055) + env(reflect(d, vec3(0, 1, 0)), .2) * .25;
    g *= mix(.35, 1., sh); if (e < 1.) { float line = b.a; g += BLUE * (flashes.x * (.3 + 1.6 * smoothstep(.0, .3, .3 - b.r) * line) + flashes.y * line * step(b.r, .42) * 1.7 + flashes.z * line * step(.42, b.r) * step(b.r, .8) * 1.7 + flashes.w * step(.8, b.r) * 2.5) * smoothstep(90., 30., k); }
    c = mix(g, env(normalize(vec3(d.x, .02, d.z)), .3) * .9, 1. - exp(-pow(k / 95., 2.))); }
  o = vec4(c, z);
}`;
export const houseVert = vert + `
layout(location = 0) in vec3 v; layout(location = 1) in vec3 n; layout(location = 2) in vec4 a; layout(location = 3) in vec4 b; uniform float START, still; uniform vec2 cell;
out vec3 w, q; flat out vec3 m, half3; flat out vec4 g; const float BEAT = .5;
void main() {
  float layer = a.w, late = .22 * hash(a.x * 3.1 + a.z * 7.7); vec3 size = b.xyz;
  ${lines(build, 1, 4).replace('BEAT;', 'BEAT - late;').split('\n').join('\n  ')}
  if (still > .5) { size.y = b.y; s = 9.; } float ground = a.y * (still > .5 ? 1. : clamp(up * step(0., s), 0., 1.2));
  vec3 p = v; p.y = p.y * .5 + .5; w = vec3(a.x + cell.x, ground, a.z + cell.y) + p * vec3(size.x, size.y, size.z); if (size.y <= 0.) w = vec3(0, -50, 0); q = v * vec3(size.x, size.y * .5, size.z); half3 = vec3(size.x, size.y * .5, size.z); m = n; g = vec4(layer, b.w, s, hash(a.x * 5.3 + a.z * 1.9 + a.y)); gl_Position = see(w);
}`;
export const houseFrag = light + dieLook + `
in vec3 w, q; flat in vec3 m, half3; flat in vec4 g; uniform float still;
void main() {
  float z = deep(w), px = z * fov * 2. / res.y, layer = g.x, tone = g.y; vec3 V = normalize(w - eye), e3 = half3 - abs(q), n = m; float bev = min(.022, min(half3.x, half3.z) * .3); vec3 k3 = smoothstep(bev + px, 0., e3) * (1. - abs(m)); n = normalize(m + k3 * sign(q) * .8 * smoothstep(.06, .01, px)); float edge = max(k3.x, max(k3.y, k3.z));
  float sh = lit(w, m), F = .06 + .94 * pow(1. - max(dot(-V, n), 0.), 5.), low = smoothstep(-.1, 1.1, w.y + .15), late = 0.; vec3 L = sun, r = reflect(V, n), color, base;
  vec3 sunny = vec3(3.3, 2.35, 1.6) * max(dot(n, L), 0.) * sh, sky = mix(vec3(.55, .42, .36), vec3(.42, .56, .68), .5 + .5 * n.y) * mix(.35, 1., low);
  if (layer < .5) { base = vec3(1., .70, .32); color = env(r, .15) * base * mix(.4, 1., sh) + base * sunny * .25; }
  else if (layer > 3.5) { base = vec3(1., .50, .27); color = env(r, .14) * base * mix(.45, 1.1, sh) + base * sunny * .22;
    float road = (half3.x > half3.z ? w.x : w.z) * 1.6 + g.w * 31., wire = m.y > .5 && max(half3.x, half3.z) > .4 ? 1.6 * smoothstep(.12, .03, px) : 0.;
    ${lines(build, 8, 10).split('\n').join('\n    ')}
  } else { // glass and silicon: pearl in the sun, colors of thin films on the roofs
    float film = tone * 1.3 + .25 * dot(V, n) + g.w * .22; vec3 pearl = .74 + .26 * cos(TAU * (film + vec3(.0, .33, .60))); base = mix(vec3(.80, .74, .72), pearl, .62) * (layer < 1.5 ? .62 : .80); color = base * (sunny * .42 + sky * .55) + env(r, layer > 2.5 ? .03 : .10) * mix(F, 1., .22) * mix(.45, 1., sh) * mix(vec3(1), pearl, .5);
    if (m.y < .5) { vec2 u = abs(m.x) > .5 ? q.zy : q.xy; vec2 c2 = vec2(u.x * 11., (w.y) * 13.), f = fract(c2), fw = vec2(11., 13.) * px * 1.5; float win = smoothstep(.12 - fw.x, .12 + fw.x, f.x) * smoothstep(.88 + fw.x, .88 - fw.x, f.x) * smoothstep(.25 - fw.y, .25 + fw.y, f.y) * smoothstep(.85 + fw.y, .85 - fw.y, f.y); win = mix(win, .45, smoothstep(.25, .9, fw.y)); float on = step(.72, hash(dot(floor(c2), vec2(1, 71)) + g.w * 91.)); color = mix(color, color * .32 + env(r, .02) * .28, win * .8); color += vec3(2.3, 1.15, .42) * win * on * smoothstep(.9, .2, fw.y) * .55; }
    else { vec3 a = g.w < .5 ? vec3(1, 0, 0) : vec3(0, 0, 1); color += rainbow(dot(L - V, a), 1.2 + 2.6 * tone) * .75 * mix(.3, 1., sh); }
  }
  float s = still > .5 ? 9. : g.z * (layer > 3.5 ? 2.5 : 1.);
  ${lines(build, 5, 7)}
  color += BLUE * hot * .5 * (m.y > .5 ? 1. : .25 + .75 * smoothstep(half3.y * .2, half3.y, q.y));
  color = mix(color, env(normalize(vec3(V.x, .02, V.z)), .3) * .9, 1. - exp(-pow(z / 95., 2.))); o = vec4(color, z);
}`;

// ---------- the picture ----------
const post = `#version 300 es
precision highp float; uniform vec2 res; uniform float t; out vec4 o; const float TAU = 6.2831853;
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
// corners are darker: look at how deep the neighbors are
export const cornerFrag = post + `
uniform sampler2D F; uniform float fov, wide;
void main() {
  vec2 uv = gl_FragCoord.xy / res; float z = textureLod(F, uv, 0.).a, a = dither(gl_FragCoord.xy + t * 331.) * TAU, sum = 0.; float r = clamp(wide / (z * fov * 2.), .002, .12);
  for (int i = 0; i < 14; i++) { float k = (float(i) + .5) / 14.; vec2 d = vec2(cos(a + k * 11.), sin(a + k * 11.)) * r * k * vec2(res.y / res.x, 1.); float p = textureLod(F, uv + d, 0.).a, q = textureLod(F, uv - d, 0.).a; float v = (z - p) + (z - q); sum += clamp(v / (wide * k * .9), 0., 1.) * smoothstep(wide * 4., wide, max(z - p, z - q)); }
  o = vec4(max(1. - sum / 14. * 1.25, 0.), z, 0, 1);
}`;
export const cornerSoft = post + `
uniform sampler2D F; uniform vec2 d;
void main() { vec2 uv = gl_FragCoord.xy / res, c = textureLod(F, uv, 0.).rg; float s = c.r, w = 1.; for (int i = 1; i < 4; i++) for (float k = -1.; k < 2.; k += 2.) { vec2 e = textureLod(F, uv + d * k * float(i), 0.).rg; float a = exp(-abs(e.g - c.g) / (.04 * c.g) * 1.); s += e.r * a; w += a; } o = vec4(s / w, c.g, 0, 1); }`;
export const lensFrag = post + `
uniform sampler2D F, A, B; uniform float focus, wide, dark; // things out of focus melt into soft discs
float coc(float z) { return clamp(wide * abs(z - focus) / z, 0., .035); }
vec3 at(vec2 uv) { vec3 c = textureLod(F, uv, 0.).rgb; return min(c, 40.); }
void main() {
  vec2 uv = gl_FragCoord.xy / res; float z = textureLod(F, uv, 0.).a, c0 = coc(z), a = dither(gl_FragCoord.xy + t * 173.) * TAU; vec3 sum = at(uv) * mix(1., textureLod(A, uv, 0.).r, dark); float w = 1.;
  float big = max(c0, coc(textureLod(F, uv + vec2(0, -.012), 0.).a)); big = max(big, coc(textureLod(F, uv + vec2(.012, 0), 0.).a)); big = max(big, max(coc(textureLod(F, uv - vec2(.012, 0), 0.).a), coc(textureLod(F, uv + vec2(0, .012), 0.).a)));
  if (big * res.y > .7) for (int i = 0; i < 40; i++) { float r = sqrt((float(i) + .5) / 40.) * big; vec2 e = uv + vec2(cos(float(i) * 2.39996 + a), sin(float(i) * 2.39996 + a)) * r * vec2(res.y / res.x, 1.); float ze = textureLod(F, e, 0.).a, ce = coc(ze); if (ze > z) ce = min(ce, c0 * 1.5); float k = smoothstep(r - 1.5 / res.y, r + 1.5 / res.y, ce + .5 / res.y); vec3 s = at(e) * mix(1., textureLod(A, e, 0.).r, dark); sum += s * k; w += k; }
  o = vec4(sum / w + textureLod(B, uv, 0.).rgb, 1);
}`;
export const brightFrag = post + `
uniform sampler2D F; void main() { vec3 c = min(texture(F, gl_FragCoord.xy / res).rgb, 30.); float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(.85, 2.6, l), 1); }`;
export const blurFrag = post + `
uniform sampler2D F; uniform vec2 d; void main() { vec2 uv = gl_FragCoord.xy / res; vec3 c = texture(F, uv).rgb * .227; if (d.x + d.y > 0.) { c += (texture(F, uv + d * 1.385).rgb + texture(F, uv - d * 1.385).rgb) * .3162 + (texture(F, uv + d * 3.231).rgb + texture(F, uv - d * 3.231).rgb) * .0703; o = vec4(c, 1); } else o = vec4(c / .227, 1); }`;
export const lastFrag = post + `
uniform sampler2D F, b0, b1, b2, b3, b4, b5; uniform float white, bloom, warm;
void main() {
  vec2 uv = gl_FragCoord.xy / res; vec3 c = texture(F, uv).rgb; vec3 g = texture(b0, uv).rgb * .20 + texture(b1, uv).rgb * .22 + texture(b2, uv).rgb * .22 + texture(b3, uv).rgb * .18 + texture(b4, uv).rgb * .14 + texture(b5, uv).rgb * .12;
  c += g * bloom; c = c * (1. + white * 5.) + mix(vec3(1.0, .93, .84), vec3(1.0, .55, .18), warm) * white * white * 3.2;
  c *= 1. - .30 * smoothstep(.35, 1.05, length((uv - vec2(.5, .6)) * vec2(1., 1.1)));
  c *= .82; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.10); c = mix(c, c * c * (3. - 2. * c), .22);
  o = vec4(c + (dither(gl_FragCoord.xy + 7.) - .5) / 255., 1);
}`;
