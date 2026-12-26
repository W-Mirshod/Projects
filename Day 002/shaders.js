// Every picture on this page is worked out here, on the graphics chip. There are no images, models or videos.
// Lines between "@show" and "@end" are also what the page shows at the bottom.

const HEAD = `#version 300 es
precision highp float; precision highp sampler3D;
#define TAU 6.2831853
const float LOOP = 13., SPEED = 3.5, LEN = 10.;
const vec3 SUN = normalize(vec3(-.42, .055, -1.));
uniform float t, fov; uniform vec2 res; uniform vec3 eye, look; uniform sampler3D N;
mat3 cam(vec3 e, vec3 l) { vec3 f = normalize(l - e), r = normalize(cross(f, vec3(0, 1, 0))); return mat3(r, cross(r, f), f); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(N, (i + f + .5) / 16., 0.).r; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

const SPINE = `
// @show swim
// the whale's path: up, over, back down
vec3 path(float s) {
  float a = TAU * s / LOOP;
  float up = .03 + .97 * (.5 + .5 * sin(a));
  float y = -2.3 + 7.7 * pow(up, .62);
  return vec3(SPEED * s, y, 1.2 * sin(a + 1.));
}
// its spine: k is 0 at the nose, 1 at the tail
vec3 spine(float k, float t) {
  vec3 p = path(t + (.42 - k) * LEN / SPEED);
  float beat = TAU * t * 4. / LOOP - k * 4.2;
  p.y += .95 * k * k * sin(beat);
  return p;
}
// @end
`;

// The body as a formula: 14 measurements of the back, belly and sides of a humpback, joined by a smooth curve.
const SKIN = `
const float TOP[14] = float[14](-.004, .013, .026, .043, .063, .076, .079, .073, .062, .048, .034, .023, .015, .010);
const float LOW[14] = float[14](.014, .046, .074, .102, .121, .121, .106, .083, .061, .044, .031, .022, .015, .010);
const float WID[14] = float[14](.012, .040, .058, .076, .094, .101, .096, .080, .060, .042, .027, .016, .010, .007);
float bump(float x, float c, float w) { x = (x - c) / w; return exp(-x * x); }
float curve(float a, float b, float c, float d, float f) { return b + .5 * f * (c - a + f * (2. * a - 5. * b + 4. * c - d + f * (3. * (b - c) + d - a))); }
vec3 girth(float k) {
  float x = clamp(k, 0., 1.); x = min(x < .16 ? x / .16 * 3. : 3. + (x - .16) / .84 * 10., 12.999);
  int i = int(x), a = max(i - 1, 0), d = min(i + 2, 13); float f = fract(x);
  return vec3(curve(TOP[a], TOP[i], TOP[i + 1], TOP[d], f), curve(LOW[a], LOW[i], LOW[i + 1], LOW[d], f), curve(WID[a], WID[i], WID[i + 1], WID[d], f)) * sqrt(smoothstep(-.004, .014, k));
}
// part 0 is the body, 1 the tail, 2 and 3 the fins; k runs along the part and a runs around it
vec3 skin(float part, float k, float a, out float at) {
  float c = cos(a), s = sin(a);
  if (part < .5) {
    vec3 g = girth(k); at = k;
    float jaw = smoothstep(.24, .10, k), w = g.z * (s > 0. ? mix(1., .80 + .2 * (1. - s), jaw) : 1.);
    vec3 o = vec3(w * sign(c) * pow(abs(c), .92), (s > 0. ? g.x : g.y) * s, 0.);
    float throat = smoothstep(.60, .44, k) * smoothstep(.012, .05, k) * smoothstep(-.10, -.42, s);
    o *= 1. - .040 * throat * pow(.5 - .5 * cos(a * 52.), 1.6);
    float my = .02 + .10 * smoothstep(.05, .21, k), m = exp(-pow((s + my * 2.2) / .075, 2.)) * smoothstep(.215, .19, k); o *= 1. - .045 * m;
    o.y += .032 * bump(k, .665, .026) * pow(max(s, 0.), 10.) + .012 * bump(k, .70, .05) * pow(max(s, 0.), 6.);
    return o;
  }
  if (part < 1.5) {
    float w = k * 2. - 1., side = sign(w); w = abs(w);
    float front = .050 - .150 * pow(w, 1.35) + .030 * w, back = -.050 - .085 * w * w + .040 * bump(w, 0., .085) + .006 * sin(w * 60.) * w * (1. - w);
    float m = .5 * (front + back), h = .5 * (front - back) * sqrt(max(1. - pow(w, 7.), 0.)); at = .985;
    return vec3(side * w * .178, .0115 * (1. - .82 * w) * s * (c > 0. ? 1. : .8 + .2 * (1. + c)) + .018 * sin(w * 2.6), m + h * c);
  }
  float side = part < 2.5 ? -1. : 1., w = k; at = .292;
  float h = .0285 * (1. - .42 * w) * sqrt(max(1. - pow(w, 6.), 0.)) * smoothstep(-.25, .10, w), knobs = .0050 * (.5 + .5 * sin(w * 30.)) * smoothstep(.05, .2, w) * max(c, 0.);
  float an = -.50 + .30 * sin(TAU * t * 2. / LOOP + .6) * w * 1.2 - .55 * w * w, R = .305 * w;
  return vec3(side * (.066 + R * cos(an)), -.055 + R * sin(an) + .0125 * (1. - .7 * w) * s, -.17 * w * w - .01 * w + h * c + knobs);
}
void frame(float k, out vec3 P, out vec3 S, out vec3 U, out vec3 T) {
  float e = .012; P = spine(k, t); T = normalize(spine(k - e, t) - spine(k + e, t));
  S = normalize(cross(T, vec3(0, 1, 0))); U = cross(S, T);
  float roll = .24 * sin(TAU * t / LOOP + 2.); vec3 q = S * cos(roll) + U * sin(roll); U = U * cos(roll) - S * sin(roll); S = q;
}
vec3 world(float part, float k, float a) { float at; vec3 o = skin(part, k, a, at), P, S, U, T; frame(at, P, S, U, T); return P + LEN * (S * o.x + U * o.y + T * o.z); }
vec4 lens(vec3 v) { float n = .3, f = 60.; return vec4(v.xy / fov * vec2(res.y / res.x, 1.), (f + n) / (f - n) * v.z - 2. * f * n / (f - n), v.z); }
uint mixer(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float rnd(uint i, uint k) { return float(mixer(i * 23u + k) >> 8) / 16777216.; }
`;

export const bodyVert = HEAD + SPINE + SKIN + `
uniform vec2 grid; uniform float part; out vec3 wp, nn; out vec4 kv;
void main() {
  int q = gl_VertexID / 6, c = gl_VertexID % 6; ivec2 g = ivec2(grid), i = ivec2(q % g.x, q / g.x);
  ivec2 o[6] = ivec2[6](ivec2(0, 0), ivec2(1, 0), ivec2(0, 1), ivec2(0, 1), ivec2(1, 0), ivec2(1, 1));
  vec2 u = vec2(i + o[c]) / grid; float k = u.x, a = u.y * TAU; if (part < .5) k = k * k * .35 + k * .65;
  float e = .0016; wp = world(part, k, a); float ks = k > .5 ? -e : e;
  vec3 A = world(part, k + ks, a) - wp, B = world(part, k, a + .012) - wp; nn = normalize(cross(A, B)) * sign(ks);
  float at; vec3 l = skin(part, k, a, at); kv = vec4(k, a, part, l.y);
  gl_Position = lens((wp - eye) * cam(eye, look));
}`;

export const bodyFrag = HEAD + `
in vec3 wp, nn; in vec4 kv; layout(location = 0) out vec4 o; layout(location = 1) out vec4 z;
vec3 spots(vec2 p) { // lights set at random in a grid
  vec2 i = floor(p); vec3 b = vec3(0);
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = i + vec2(x, y); float h = hash(c), r = length(c + .2 + .6 * vec2(hash(c + 7.1), hash(c + 3.7)) - p);
    if (h > .45) { float s = .07 + .17 * fract(h * 37.); b.x += smoothstep(s, s * .45, r) * (.4 + fract(h * 91.)); b.y += exp(-r * r * 14.) * .35; } }
  return b;
}
void main() {
  vec3 V = normalize(eye - wp), n = normalize(nn); if (dot(n, V) < 0.) n = -n;
  float k = kv.x, a = kv.y, s = sin(a), part = kv.z; bool body = part < .5;
  vec3 q = vec3(k * 46., cos(a) * 3., s * 3.) + part * 9.; float m = noise(q) * .6 + noise(q * 2.7) * .4, fine = noise(q * vec3(9., 12., 12.));
  n = normalize(n + (vec3(noise(q * 7.), noise(q * 7. + 5.), noise(q * 7. + 9.)) - .5) * .16);
  float belly = body ? smoothstep(-.02, -.38, s + .35 * (m - .5)) * smoothstep(.74, .50, k + .2 * (m - .5)) : 0.; if (part > 1.5) belly = smoothstep(.35, -.3, s + (m - .5));
  vec3 al = mix(vec3(.018, .040, .070), vec3(.36, .47, .55), belly) * (.55 + .9 * m) * (.85 + .3 * fine), L = normalize(vec3(-.42, .12, -1.)), H = normalize(L + V);
  float fr = pow(1. - max(dot(n, V), 0.), 4.), shine = max(dot(n, H), 0.);
  vec3 c = al * (vec3(3.9, 1.38, .48) * max(dot(n, L), 0.) + mix(vec3(.10, .13, .20), vec3(.10, .24, .42), .5 + .5 * n.y) * .95);
  c += vec3(1., .5, .22) * pow(shine, 60.) * 1.6 + vec3(1., .45, .2) * pow(shine, 9.) * .10;
  c += mix(vec3(.75, .32, .15), vec3(.07, .22, .42), smoothstep(-.25, .45, reflect(-V, n).y)) * fr * .85;
  float turns = body ? 1.25 : .4, late = body ? 0. : .55, glow = 0.;
  // @show light
  // light runs under the skin, nose to tail
  float beat = k * turns - t * 4. / LOOP + late;
  float wave = .5 + .5 * sin(TAU * beat);
  wave = pow(wave, 3.);
  // @end
  if (body) {
    float ends = smoothstep(.02, .06, k) * smoothstep(1., .85, k);
    // @show light
    // hundreds of small lamps on its back
    vec3 lamp = spots(vec2(k * 62., a * 9.5));
    float back = smoothstep(-.35, .15, s) * ends;
    glow += (lamp.x * 3.2 + lamp.y * .9) * back
          * (.25 + 1.9 * wave);
    // and a thin line in every throat groove
    float line = .5 + .5 * cos(a * 52.);
    line = pow(line, 14.);
    // @end
    line *= smoothstep(-.10, -.42, s) * smoothstep(.60, .42, k) * smoothstep(.015, .05, k); glow += line * (.35 + 2.4 * wave);
    glow += exp(-pow((s - .10 + .12 * sin(k * 9.)) / .05, 2.)) * smoothstep(.22, .30, k) * (.25 + 2.2 * wave);
    float ey = length(vec2((k - .205) * 1.9, (s + .235) * .13)), pupil = smoothstep(.0085, .0068, ey); c = mix(c, vec3(.002, .004, .008), pupil); glow *= 1. - pupil;
    glow += exp(-pow((ey - .0092) / .0010, 2.)) * .9 + 9. * smoothstep(.0024, .0012, length(vec2((k - .2035) * 1.9, (s + .216) * .13)));
    glow += exp(-pow((s + (.02 + .10 * smoothstep(.05, .21, k)) * 2.2) / .030, 2.)) * smoothstep(.205, .18, k) * smoothstep(0., .02, k) * (.3 + wave);
  } else {
    float e = part < 1.5 ? abs(k * 2. - 1.) : k, vein = pow(.5 + .5 * cos(a * 14. + e * 5.), 16.); vec3 lamp = spots(vec2(e * 24. + part * 31., a * 4.));
    glow = (lamp.x * 2.2 + lamp.y * .6 + vein * .7) * (.3 + 1.7 * wave) + pow(abs(cos(a)), 30.) * (.35 + 1.5 * wave);
  }
  c += mix(vec3(.05, .72, 1.), vec3(.75, 1., 1.), clamp(glow * .16, 0., .85)) * glow * .85 + vec3(.02, .20, .30) * (.3 + wave) * (.25 + fr);
  o = vec4(c, 1.); z = vec4(length(wp - eye), 0, 0, 1);
}`;

// Sparks that are born on the skin and stay behind in the air.
export const sparkVert = HEAD + SPINE + SKIN + `
uniform float px; out vec4 col;
void main() {
  uint id = uint(gl_VertexID); float part = rnd(id, 0u); part = part < .62 ? 0. : part < .82 ? 1. : part < .91 ? 2. : 3.;
  float life = fract(rnd(id, 3u) + t * 3. / LOOP), b = life * life, at; vec3 o = skin(part, rnd(id, 1u), rnd(id, 2u) * TAU, at), P, S, U, T; frame(at, P, S, U, T);
  vec3 p = P + LEN * (S * o.x + U * o.y + T * o.z), out1 = normalize(p - P + .001), dr = vec3(rnd(id, 4u), rnd(id, 5u), rnd(id, 6u)) - .5; float far = pow(rnd(id, 7u), 3.);
  p += -T * b * (1.5 + 5. * far) + out1 * (.03 + life * (.25 + 1.5 * far)) + dr * b * 2.2 + vec3(0, -.5 * b, 0) + .25 * sin(p.yzx * 1.7 + dr * 9.) * life;
  vec3 v = (p - eye) * cam(eye, look); gl_Position = v.z < .4 ? vec4(9, 9, 9, 1) : lens(v);
  float tw = .55 + .45 * sin(TAU * (t * float(3 + int(rnd(id, 8u) * 6.)) / LOOP + rnd(id, 9u)));
  float light = pow(1. - life, 1.5) * smoothstep(0., .05, life) * tw * (.35 + 2.8 * pow(rnd(id, 10u), 7.)), size = px * (1.3 + 3.4 * pow(rnd(id, 11u), 6.)) * 9. / max(v.z, 1.);
  if (size < 1.4) { light *= size * size / 1.96; size = 1.4; }
  gl_PointSize = size * 1.45; col = vec4(mix(vec3(.10, .62, 1.), vec3(.55, .93, 1.), rnd(id, 10u) * .8) * light, 1.);
}`;

// The same kind of sparks, drawn into the letters of a name.
export const nameVert = HEAD + `
layout(location = 0) in vec2 spot; uniform float px, show; uniform vec4 box; out vec4 col;
float r(float k) { return hash(vec2(float(gl_VertexID % 4099), k + float(gl_VertexID / 4099))); }
void main() {
  // @show name
  // the sparks it left behind write a name
  float wait = .30 * r(1.) + .25 * (spot.x + .5);
  float go = smoothstep(0., .42, show - wait);
  vec2 from = vec2(r(2.) * 2.4 - 1.2, -r(3.));
  float an = (1. - go) * (2.5 * r(4.) - 1.) * 3.;
  float swing = .22 * (1. - go);
  vec2 p = mix(from, box.xy + spot * box.zw, go);
  p += vec2(sin(an), 1. - cos(an)) * swing;
  // @end
  float gone = smoothstep(1.02 + .5 * r(5.), 1.5 + .5 * r(5.), show); p += gone * vec2(.5 * (noise(vec3(spot * 9., show * 2.)) - .5) + .12 * (r(6.) - .3), .05 + .32 * r(7.) * r(6.)) + .0022 * vec2(sin(t * 2. + r(8.) * 40.), cos(t * 1.7 + r(9.) * 40.));
  gl_Position = vec4(p, .9999, 1.); float star = pow(r(10.), 14.), tw = .65 + .35 * sin(TAU * (t * floor(3. + 9. * r(11.)) / LOOP + r(12.)));
  float light = smoothstep(0., .10, show - wait * .5) * (1. - gone) * tw * (.42 + .75 * go + 4. * star); gl_PointSize = px * (2.6 + 6. * star);
  col = vec4(mix(vec3(.35, .80, 1.), vec3(1., .97, .90), .35 + .65 * r(13.)) * light, 1.);
}`;
export const sparkFrag = `#version 300 es
precision highp float; in vec4 col; out vec4 o; uniform float gain;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; o = vec4(col.rgb * gain * exp(-r * 2.6), 1.); }`;

// A sea of clouds. Every pixel walks through the air and adds up the mist it meets. One tile of noise is as long as the flight, so the loop has no seam.
export const cloudFrag = HEAD + `
in vec2 uv; layout(location = 0) out vec4 front; layout(location = 1) out vec4 back;
uniform sampler2D Z; uniform float steps, fine; uniform vec2 jit; uniform vec3 S[7];
const int NINE[9] = int[9](0, 5, 2, 7, 3, 8, 4, 1, 6);
const float F = 16. / 45.5, HIGH = 1.55;
const vec3 DUSK = vec3(.009, .026, .070), SUNSET = vec3(1.02, .315, .085), WHALE = vec3(.02, .60, .95);
float cloud(vec3 p, int oct) {
  if (p.y > HIGH) return 0.;
  vec3 q = p * F; float h = noise(vec3(q.x, 0., q.z * .5) + 3.3); h = h * .7 + .3 * noise(vec3(q.x, q.z, 0.) + 7.7);
  float d = 0., a = .56; q = q * vec3(2., 2.3, 2.) + vec3(0, .7, 0);
  for (int i = 0; i < oct; i++) { float v = noise(q); d += a * (1. - abs(2. * v - 1.) * 1.25); a *= .47; q = q * 2. + vec3(0, 5.1 + float(i), 1.7); }
  return smoothstep(0., .42, (-1.9 + 4.3 * smoothstep(.22, .80, h) - p.y) * .62 + (d - .62) * 1.25);
}
vec3 sky(vec3 d, float disc) {
  float y = max(d.y, 0.), s = max(dot(d, SUN), 0.);
  vec3 c = mix(vec3(.050, .135, .235), vec3(.003, .012, .036), pow(smoothstep(0., .62, y), .62));
  c = mix(vec3(.78, .235, .070), c, smoothstep(-.02, .17, y + .05 * (1. - s)));
  return c + vec3(1., .42, .16) * pow(s, 5.) * .35 * exp(-y * 6.) + disc * (vec3(1., .55, .25) * pow(s, 60.) * .9 + vec3(1., .8, .5) * smoothstep(.99965, .9998, s) * 12.);
}
float star(vec3 d) { vec3 p = d * 210., i = floor(p); float h = hash(i.xy + i.z * 17.13); return step(.9935, h) * smoothstep(.36, 0., length(fract(p) - .5)) * (.3 + 1.6 * fract(h * 917.)) * smoothstep(.12, .45, d.y); }
void main() {
  vec3 dir = normalize(cam(eye, look) * vec3((uv * 2. - 1.) * vec2(res.x / res.y, 1.) * fov, 1.));
  float split = 60., best = 1e9; for (int i = 0; i < 7; i++) { vec3 w = S[i] - eye; float a = dot(w, dir), b = length(w - a * dir); if (b < best) { best = b; split = a; } }
  vec4 zz = texture(Z, uv); if (zz.a > .5) split = zz.x / zz.a; // how far away the whale is
  vec3 color = vec3(0), near = vec3(0), air = sky(normalize(vec3(dir.x, .015, dir.z)), 0.) * .8; float left = 1., nearLeft = 1.; bool passed = false;
  float far = 95., s = dir.y < 0. ? max(.05, (HIGH - eye.y) / dir.y) : .05; if (dir.y >= 0. && eye.y > HIGH) s = far;
  ivec2 px = ivec2(gl_FragCoord.xy) % 3; // nine different starts in every 3 x 3 points, evened out later by mist()
  float j = fine > .5 ? hash(gl_FragCoord.xy + jit) : (float(NINE[px.x + px.y * 3]) + .5) / 9., rough = 240. / steps; s += .05 * s * j + .055 * j; vec3 l = normalize(vec3(SUN.x, .34, SUN.z));
  // @show clouds
  // clouds: walk the ray and add up the mist
  for (float i = 0.; i < steps; i++) {
    if (s > far || left < .01) break;
    // @end
    if (!passed && s > split) { near = color; nearLeft = left; passed = true; }
    vec3 p = eye + dir * s; int detail = s < 20. ? 7 : s < 36. ? 6 : 4; float ds = max(.055, .014 * s) * (left < .5 ? 1.6 : 1.) * rough; if (dir.y > 0. && p.y > HIGH) break;
    // @show clouds
    float d = cloud(p, detail);
    if (d > .004) {
      // @end
      float deep = cloud(p + l * .22, s < 14. ? 5 : 3) * .35 + cloud(p + l * .65, 4) * .6 + cloud(p + l * 1.5, 3) * 1.1;
      float open = exp(-(cloud(p + vec3(0, .35, 0), 4) * .6 + cloud(p + vec3(0, 1., 0), 3)) * 1.5), low = .35 + .9 * pow(max(dot(dir, SUN), 0.), 3.);
      // @show clouds
      vec3 c = DUSK * (.25 + 1.6 * open);
      c += SUNSET * exp(-deep * 2.6) * low;
      // the whale lights the clouds from inside
      float g = 0.;
      for (int k = 0; k < 7; k++) {
        vec3 w = S[k] - p;
        g += 1. / (1.1 + dot(w, w) * .85);
      }
      c += WHALE * g * (.08 + .46 * open);
      float a = 1. - exp(-d * ds * 5.5);
      // @end
      c = mix(c, air, 1. - exp(-.00036 * s * s));
      // @show clouds
      color += c * a * left;
      left *= 1. - a;
    }
    s += ds;
  }
  // @end
  if (!passed) { near = color; nearLeft = left; }
  front = vec4(near, nearLeft); back = vec4(color - near + left * (sky(dir, 1.) + star(dir) * (.45 + .55 * fine) * vec3(.8, .92, 1.)), left);
}`;

export const quadVert = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
const POST = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D F, B, P, W, b1, b2, b3, b4, b5; uniform float t; uniform vec2 res, d, soft;
`;
export const brightFrag = POST + `void main() { vec4 f = texture(F, uv), w = texture(W, uv); vec3 c = f.rgb + texture(B, uv).rgb * (1. - w.a) + w.rgb * f.a; o = vec4(max(c - .8, 0.) * .8 + texture(P, uv).rgb * mix(.15, 1., f.a), 1.); }`;
export const blurFrag = POST + `void main() {
  vec4 c = texture(F, uv) * .1964; float w[4] = float[4](.1747, .1210, .0656, .0405);
  for (int i = 0; i < 4; i++) { float k = float(i) * 2. + 1.4; c += (texture(F, uv + d * k) + texture(F, uv - d * k)) * w[i]; } o = c; }`;
// put it all together, like a camera would: glare, darker corners, film colour, a little grain
export const lastFrag = POST + `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
// the clouds are drawn with fewer points on slower phones, then smoothed
vec4 mist(sampler2D m) { if (soft.x == 0.) return texture(m, uv); vec4 c = vec4(0); for (int i = 0; i < 9; i++) c += texture(m, uv + (vec2(i % 3, i / 3) - 1.) * soft); return c / 9.; }
void main() {
  vec4 f = mist(F), w = texture(W, uv); vec3 c = f.rgb + mist(B).rgb * (1. - w.a) + w.rgb * mix(.10, 1., f.a) + texture(P, uv).rgb * mix(.12, 1., f.a);
  vec3 g = texture(b1, uv).rgb * .10 + texture(b2, uv).rgb * .09 + texture(b3, uv).rgb * .09 + texture(b4, uv).rgb * .10 + texture(b5, uv).rgb * .10;
  vec2 q = uv - .5; c = (c * .92 + g * .62) * (1. - .55 * dot(q, q)); c = pow(film(c * 1.12), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .35);
  o = vec4(c + (hash(gl_FragCoord.xy + fract(t) * 61.) - .5) * .022, 1.);
}`;

// The lines for the panel at the bottom of the page, taken from the shaders above.
const lines = (text, name) => { const out = []; let on = false; for (const l of text.split('\n')) { const m = l.match(/@(show \w+|end)/); if (m) on = m[1] === 'show ' + name; else if (on) out.push(l); } const cut = Math.min(...out.map((l) => l.search(/\S/))); return out.map((l) => l.slice(cut)); };
export const chapters = [['swim', bodyVert], ['light', bodyFrag], ['clouds', cloudFrag], ['name', nameVert]].map(([name, text]) => ({ name, lines: lines(text, name) }));
