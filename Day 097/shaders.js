// The Earth, its air, the satellites and the space station, in GLSL for WebGL 2.
// One unit is the radius of the Earth. Lines between "@show" and "@end" are also what the page shows at the bottom.
const HEAD = `#version 300 es
precision highp float; precision highp sampler3D;
`;
export const quadVert = HEAD + 'out vec2 uv; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; uv = p; gl_Position = vec4(p * 2. - 1., 0, 1); }';
const CAM = `
uniform vec3 eye, side, up, ahead; uniform vec2 lens, shift; uniform float ang;
vec4 look(vec3 rel, float near, float far) { // a spot, seen from the camera, to a place on the screen
  float z = dot(rel, ahead); return vec4((vec2(dot(rel, side), dot(rel, up)) / lens + shift * z), (z * (far + near) - 2. * far * near) / (far - near), z);
}
// is the Earth in the way?
float seen(vec3 p) { vec3 d = p - eye; float k = clamp(-dot(eye, d) / dot(d, d), 0., 1.); return smoothstep(.994, 1.002, length(eye + d * k)); }
`;
const NOISE = `
uniform sampler3D N;
float puff(vec3 p) { return texture(N, p / 32.).r; }
float fbm(vec3 p) { return (puff(p) * 8. + puff(p * 2.03 + 5.) * 4. + puff(p * 4.1 + 9.) * 2. + puff(p * 8.3)) / 15.; }
`;

// 1. the weather of the whole planet, worked out once
export const weatherFrag = HEAD + `
in vec2 uv; out vec4 o; uniform float seed;
vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx) * 2. - 1.; }
float n3(vec3 p) { vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); float r[8]; for (int k = 0; k < 8; k++) { vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2); r[k] = dot(h3(i + c), f - c); } return mix(mix(mix(r[0], r[1], u.x), mix(r[2], r[3], u.x), u.y), mix(mix(r[4], r[5], u.x), mix(r[6], r[7], u.x), u.y), u.z); }
float fb(vec3 p, int n) { float s = 0., a = .5; for (int i = 0; i < n; i++) { s += a * n3(p); p = p * 2.03 + 17.3; a *= .53; } return s; }
void main() {
  float lon = (uv.x - .5) * 6.2831853, lat = (.5 - uv.y) * 3.14159265; vec3 q = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat));
  // storms turn the air round them: one way in the north, the other in the south
  float eyeWall = 0.; for (int i = 0; i < 11; i++) { float a = float[11](-68., -38., -150., 5., -20., 60., 130., 170., -110., 90., -52.)[i] * .0174533, b = float[11](21., 44., 38., 56., -42., -50., 18., 48., -50., -44., 47.)[i] * .0174533, w = float[11](.085, .20, .22, .16, .22, .24, .09, .20, .24, .22, .15)[i];
    vec3 c = vec3(cos(b) * cos(a), cos(b) * sin(a), sin(b)); float d = acos(clamp(dot(q, c), -1., 1.)), tw = sign(b) * 4.6 * exp(-d / w * 1.5) * smoothstep(w * 3.2, 0., d); float cs = cos(tw), sn = sin(tw); q = q * cs + cross(c, q) * sn + c * dot(c, q) * (1. - cs); eyeWall += (w < .1 ? .55 : .20) * exp(-pow(d / w - .32, 2.) * 5.) - (w < .1 ? .9 : 0.) * exp(-pow(d / .010, 2.)); }
  vec3 s = q * vec3(1., 1., 1.7); vec3 wp = vec3(fb(s * 2.3 + 3.1, 5), fb(s * 2.3 + 9.7, 5), fb(s * 2.3 + 21.4, 5));
  float big = fb(s * 2.1 + wp * 1.1 + seed, 9), mid = fb(s * 6.5 + wp * 2.4 + 40., 8), fine = fb(q * 34. + wp * 5. + 70., 7), cell = 1. - abs(fb(q * 21. + wp * 3. + 90., 6)) * 3.2;
  float L = lat * 57.29578, wet = .36 * exp(-pow((L - 6.) / 8., 2.)) + .34 * exp(-pow((L - 52.) / 15., 2.)) + .46 * exp(-pow((L + 54.) / 15., 2.)) - .20 * exp(-pow((L - 27.) / 11., 2.)) - .16 * exp(-pow((L + 22.) / 10., 2.));
  float d = big * 1.35 + mid * .75 + fine * .42 + cell * .055 + wet * .62 + eyeWall * .55 - .045;
  o = vec4(smoothstep(-.02, .52, d), 0, 0, 1);
}`;

// 2. the planet, the air and the glass shells
export const earthFrag = HEAD + CAM + NOISE + `
in vec2 uv; out vec4 o; uniform sampler2D day, night, weather; uniform vec3 sun; uniform float spun, above, bubble[5], glass[5], hit; uniform vec3 tints[5];
const float PI = 3.14159265;
vec2 spot(vec3 n) { float c = cos(spun), s = sin(spun); vec3 q = vec3(n.x * c + n.y * s, n.y * c - n.x * s, n.z); return vec2(atan(q.y, q.x) / (2. * PI) + .5, .5 - asin(clamp(q.z, -1., 1.)) / PI); }
float cloud(vec3 n, float lod, float px) {
  float c = textureLod(weather, spot(n), lod).r; float near = smoothstep(.0011, .00012, px);
  if (near > 0.) { float s = sin(spun), k = cos(spun); vec3 q = vec3(n.x * k + n.y * s, n.y * k - n.x * s, n.z); float f = fbm(q * 420.) - .5, g = fbm(q * 2300. + 3.) - .5; c = max(c, smoothstep(.00042, .00010, px) * smoothstep(.47, .74, fbm(q * 190. + 11.) + (fbm(q * 900.) - .5) * .30) * (.35 + .5 * smoothstep(.44, .56, fbm(q * 37.)))); c = clamp(c + near * near * (f * .9 + g * .55 * smoothstep(.0006, .0001, px)) * smoothstep(.02, .35, c) , 0., 1.); }
  return smoothstep(.10, .82, c);
}
// how much air is there, and how much sunlight still gets to it?
const float THICK = .0030; const vec3 BLUE = vec3(.17, .42, 1.);
void main() {
  vec2 c = (uv * 2. - 1. - shift) * lens; vec3 rd = normalize(ahead + side * c.x + up * c.y);
  float b = dot(eye, rd), h = b * b - above; // above: how far the camera is outside the ground, squared
  float ground = h > 0. && b < 0. ? -b - sqrt(h) : -1.; vec3 col = vec3(0);
  float miss = length(eye - rd * b); // how close the line of sight passes the middle of the Earth
  vec3 back = mix(vec3(.0045, .0085, .019), vec3(.009, .020, .042), .5 + .5 * dot(rd, normalize(sun + up * .3)));
  if (ground > 0.) {
    vec3 n = normalize(eye + rd * ground); float px = ground * ang, flat_ = max(dot(n, -rd), .04), lod = log2(max(px / sqrt(flat_) * 4096. / (2. * PI), 1.));
    vec2 q = spot(n); vec3 land = pow(textureLod(day, q, lod).rgb, vec3(2.1)); vec2 m = textureLod(night, q, lod).rg; float water = smoothstep(.3, .7, m.y);
    land = mix(land * vec3(1.18, 1.10, .98) * 1.35, mix(vec3(.004, .017, .042), land * vec3(.30, .72, .85), .42), water);
    float close = smoothstep(.0016, .0002, px); if (close > 0.) { float k = cos(spun), s = sin(spun); vec3 e = vec3(n.x * k + n.y * s, n.y * k - n.x * s, n.z); float a = fbm(e * 310.), b2 = fbm(e * 1500. + 7.); land *= 1. + close * mix((a - .5) * 1.5 + (b2 - .5) * 1.3, (a - .5) * .5, water); }
    float mu = dot(n, sun); vec3 st = sun - n * mu; float cl = cloud(n, lod, px), shade = cloud(normalize(n + st * .0045), lod + .6, px), ahead_ = cloud(normalize(n + st * max(.0022, px * 1.5)), lod, px);
    vec3 beam = exp(-vec3(.12, .27, .62) * .55 / (max(mu, 0.) + .10)) * smoothstep(-.02, .16, mu) * (max(mu, 0.) * .9 + .1) * 4.2;
    vec3 sky = vec3(.10, .19, .36) * smoothstep(-.12, .5, mu);
    vec3 hv = normalize(sun - rd); float nh = max(dot(n, hv), 0.), spec = pow(nh, 60.) * 1.1 + pow(nh, 420.) * 5.; float fres = .03 + .97 * pow(1. - flat_, 5.);
    vec3 surf = land * (beam * (1. - .72 * shade) + sky) + water * beam * spec * (.05 + fres) * (1. - shade * .8) * vec3(1., .92, .80);
    float relief = clamp(1. + (cl - ahead_) * 1.5, .45, 1.6);
    vec3 white = vec3(.86, .89, .93) * (beam * .62 * relief * (.72 + .28 * smoothstep(1., .4, shade)) + sky * .9);
    col = mix(surf, white, cl * .96);
    float dark = smoothstep(.06, -.14, mu); col += vec3(1., .60, .27) * pow(m.x, 1.3) * 11. * dark * (1. - .75 * cl) * smoothstep(.0, .35, flat_);
    col += dark * mix(land * .035, vec3(.010, .015, .026), cl);
  } else col = back;
  // the air: short steps through a thin glowing skin
  float top = 1. + THICK * 7., ht = b * b - (above + 1. - top * top);
  if (ht > 0.) {
    float a0 = max(-b - sqrt(ht), 0.), a1 = ground > 0. ? ground : -b + sqrt(ht);
    if (a1 > a0) {
      float deep = 0.; vec3 lit = vec3(0); const int S = 14; float mid = ground > 0. ? a1 : clamp(-b, a0, a1);
      for (int i = 0; i < S; i++) { float u = (float(i) + .5) / float(S), v0 = float(i) / float(S), v1 = float(i + 1) / float(S);
        // most steps go where the air is thickest
        float s, ds; if (ground > 0.) { s = a1 - (a1 - a0) * (1. - u) * (1. - u); ds = (a1 - a0) * ((1. - v0) * (1. - v0) - (1. - v1) * (1. - v1)); } else { float w = u * 2. - 1., w0 = v0 * 2. - 1., w1 = v1 * 2. - 1.; float r = w < 0. ? mid - a0 : a1 - mid; s = mid + r * w * abs(w); ds = r * abs(w1 * abs(w1) - w0 * abs(w0)); }
        vec3 p = eye + rd * s; float r = length(p), den = exp(-(r - 1.) / THICK) * ds / THICK; float mu = dot(p, sun) / r;
        vec3 low = exp(-BLUE * vec3(.8, 1., 1.) * .22 * exp(-(r - 1.) / THICK) / (max(mu, -.02) + .06)) * smoothstep(-.12 - sqrt(max(r - 1., 0.)) * .8, .10, mu);
        deep += den * .5; lit += exp(-BLUE * .085 * deep) * low * den; deep += den * .5; }
      float mus = dot(rd, sun), ph = .75 * (1. + mus * mus); float hug = pow(max((1. - .76 * .76) / pow(1. + .76 * .76 - 1.52 * mus, 1.5), 0.), 1.) * .06;
      col = col * exp(-BLUE * vec3(.6, .8, 1.) * .10 * min(deep, 14.)) + lit * (BLUE * vec3(.72, .95, 1.) * .115 * ph + vec3(.05) * hug);
    }
  }
  // shells of glass: they grow with each new layer, ring, and fade
  for (int i = 1; i < 5; i++) {
    if (glass[i] < .0005) continue;
    // @show glass
    // a shell of glass, as high as the layer.
    // miss: how near the line of sight passes
    // the middle of the Earth
    float r = bubble[i];
    float inside = r * r - miss * miss;
    if (inside < 0.) continue;
    float q = sqrt(inside) / r;
    float rim = .10 * pow(1. - q, 2.);
    rim += pow(1. - q, 6.); // bright edge
    // @end
    float w = 0., n0 = -b - q * r, n1 = -b + q * r; rim *= smoothstep(0., .10, q);
    if (n0 > 0. && (ground < 0. || n0 < ground)) w += rim; if (n1 > 0. && ground < 0.) w += rim * .8;
    col += tints[i] * glass[i] * (w * 1.4 + (w > 0. ? .006 : 0.));
  }
  // a soft light round the planet, so that space is never flat black
  if (ground < 0.) col += smoothstep(.35, -.35, b / length(eye)) *( vec3(.020, .055, .13) * exp(-(miss - 1.) * 2.6) * (.55 + .45 * dot(normalize(eye - rd * b), sun)) + vec3(.004, .010, .022) * exp(-(miss - 1.) * .5));
  o = vec4(col, 1);
}`;

// 3. every satellite: where it is, its light and its trail
const FLY = `
layout(location = 0) in vec4 orbit; layout(location = 1) in vec4 more;
uniform float time, raised[5]; uniform vec3 sun, tints[5];
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 oval(float a, float e) { // a long loop: slow far out, fast near the Earth
  a = mod(a + 3.14159265, 6.2831853) - 3.14159265; float E = a + e * sin(a); for (int i = 0; i < 6; i++) E -= (E - e * sin(E) - a) / (1. - e * cos(E));
  return vec3(sin(E) * sqrt(1. - e * e), -(cos(E) - e), 0);
}
// @show fly
// where is this satellite now?
vec3 fly(vec4 orbit, float time) {
  float size = orbit.x; // in Earth radii
  // twice as far out means much slower
  float speed = TURN / pow(size, 1.5);
  float a = orbit.w + speed * time;
  vec3 p = vec3(cos(a), sin(a), 0);
  if (more.x > 0.) p = oval(a, more.x);
  p.yz *= spin(-orbit.y); // tilt the orbit
  p.xy *= spin(-orbit.z); // and twist it
  return p * size;
}
// @end
// @show rise
// each new layer climbs up from the ground
float climb(int layer, float chance) {
  float go = raised[layer] * 1.7 - chance * .7;
  go = clamp(go, 0., 1.);
  return 1. - pow(1. - go, 3.);
}
// @end
vec3 place(float t, out float on) {
  int l = int(more.y); vec3 p = fly(orbit, t); on = climb(l, more.z); float r = length(p); p *= mix(1.002, r, on) / r; on = smoothstep(.0, .25, on); return p;
}
`.replace('TURN /', '.07446 /');
export const trailVert = HEAD + CAM + FLY + `
uniform float steps, tail[5], gain[5], wide[5]; uniform vec2 res; out vec2 v; out vec3 tint; 
void main() {
  int l = int(more.y); float j = float(gl_VertexID >> 1), g = float(gl_VertexID & 1) * 2. - 1., k = j / steps, on, off;
  float back = tail[l] * pow(orbit.x, 1.5) / .07446 * (more.x > 0. ? .55 : .75 + .5 * more.z), d = back / steps;
  vec3 a = place(time - back * k, on), b = place(time - back * k - d, off); vec4 A = look(a - eye, .001, 60.), B = look(b - eye, .001, 60.);
  vec2 s = (A.xy / max(A.w, 1e-4) - B.xy / max(B.w, 1e-4)) * res; s = length(s) < 1e-3 ? vec2(1, 0) : normalize(s); vec2 n = vec2(-s.y, s.x);
  float dist = max(A.w, 1e-4), px = wide[l] * res.y / 1920. * (1. + 1.6 * smoothstep(.6, .05, dist)); // half width in pixels
  vec2 head = s * px * (j == 0. ? 1. : 0.);
  gl_Position = vec4(A.xy + (n * g * px + head) * 2. / res * A.w, 0., A.w); if (A.w < .004 || B.w < .004) gl_Position = vec4(2, 2, 2, 1);
  v = vec2(g, k); float dim = min(1., pow(2.2 / dist, .55)); tint = tints[l] * gain[l] * dim * on * seen(a) * (more.x > 0. ? .8 : 1.) * (.45 + 1.1 * fract(more.z * 7.3)); 
}`;
export const trailFrag = HEAD + `
in vec2 v; in vec3 tint; out vec4 o;
void main() {
  // @show light
  // one satellite: a bright head, a long tail
  float x = v.x;      // across the trail
  float back = v.y;   // 0 now, 1 a while ago
  float soft = exp(-x * x * 5.);
  float head = 1.2 * exp(-back * 8.);
  float tail = .30 * pow(1. - back, 2.);
  vec3 light = tint * soft * (head + tail);
  // @end
  o = vec4(light, 1);
}`;
const METAL = `
uniform vec3 sunlight, shineTop; 
// what a face is made of: u in meters, k in {foil, cells, frame, white, gold, dark}
vec3 metal(float m, vec2 u, vec3 n, vec3 look_, vec3 sun, float lit, vec3 below, float day, float size) {
  if (dot(n, look_) > 0.) n = -n; float d = max(dot(n, sun), 0.) * lit, front = step(0., dot(n, sun)); vec3 h = normalize(sun - look_); float nh = max(dot(n, h), 0.), f = pow(1. - max(dot(n, -look_), 0.), 5.);
  vec3 alb = vec3(.62, .64, .66), sp = vec3(.25); float gl = 40.; vec2 e = fwidth(u) + 1e-5;
  #define LINE(p, w, x, ex) (1. - smoothstep(w, w + ex * 1.4, abs(fract(x / p + .5) - .5) * p))
  if (m < .5) { float seam = max(LINE(1.45, .025, u.x, e.x), LINE(2.05, .03, u.y, e.y)); vec2 id = floor(u / vec2(1.45, 2.05) + .5); float r = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5); alb = mix(vec3(.60, .60, .585), vec3(.74, .735, .71), r) * (1. - .5 * seam * (1. - smoothstep(.2, 1.2, e.x))); gl = 26.; }
  else if (m < 1.5) { // solar cells: gold lines on dark blue, copper behind
    float s = size; float g = max(LINE(.52 * s, .018 * s, u.x, e.x), LINE(.52 * s, .018 * s, u.y, e.y)) , big = max(LINE(2.6 * s, .05 * s, u.x, e.x), LINE(3.25 * s, .07 * s, u.y, e.y)); g = mix(g, .10, smoothstep(.12 * s, .6 * s, max(e.x, e.y))); big = mix(big, .06, smoothstep(.6 * s, 3. * s, max(e.x, e.y)));
    float r = fract(sin(dot(floor(u / (2.6 * s)), vec2(7.7, 3.1))) * 971.3);
    alb = mix(vec3(.012, .022, .070) * (.8 + .5 * r), vec3(.60, .40, .20), g * .62); alb = mix(alb, vec3(.55, .50, .42), big); sp = vec3(1., .70, .40) * .055; gl = 22.; if (front < .5) { alb = mix(vec3(.12, .056, .020), vec3(.27, .165, .07), max(g, big)); d = .55 * abs(dot(n, sun)) * lit; sp *= .0; } }
  else if (m < 2.5) { alb = vec3(.50, .52, .55); sp = vec3(.5); }
  else if (m < 3.5) { float seam = max(LINE(.55, .012, u.x, e.x), LINE(.9, .012, u.y, e.y)) * (1. - smoothstep(.05, .4, e.x)); alb = vec3(.80, .81, .82) * (1. - .28 * seam); gl = 60.; }
  else if (m < 4.5) { alb = vec3(.70, .42, .13); sp = vec3(1.6, 1., .42); gl = 18.; }
  else { alb = vec3(.09, .10, .12); sp = vec3(.3); }
  vec3 c = alb * (sunlight * d + below * max(-dot(n, normalize(shineTop)) * .5 + .5, 0.) * day + vec3(.010, .014, .024)) + sp * sunlight * lit * front * (pow(nh, gl) * .55 + pow(nh, gl * 7.) * 1.6) * step(.001, d);
  return c + sp * below * day * f * .6;
}
`;
export const modelVert = HEAD + CAM + FLY + `
layout(location = 2) in vec3 p; layout(location = 3) in vec3 n; layout(location = 4) in vec2 u; layout(location = 5) in float m;
uniform float span, small_, large; uniform vec2 res; out vec3 N_, way; out vec2 U; out float M, F; flat out vec3 T; out vec3 top;
void main() {
  float on; vec3 c = place(time, on), rel = c - eye, z = -normalize(c), x = vec3(sin(orbit.z) * sin(orbit.y), -cos(orbit.z) * sin(orbit.y), cos(orbit.y)); x = normalize(x - z * dot(x, z)); vec3 y = cross(z, x);
  if (m > .5 && m < 1.5) { vec3 s = normalize(sun - x * dot(sun, x)); z = s; y = cross(z, x); }
  float dist = max(dot(rel, ahead), 1e-3), one = dist * ang, size = clamp(span / one, small_, large) * one; size *= on;
  vec3 q = (x * p.x + y * p.y + z * p.z) * size; N_ = x * n.x + y * n.y + z * n.z; way = rel + q; U = u; M = m; F = on * seen(c) * smoothstep(small_ * .8, small_ * 1.5, span / one); T = tints[int(more.y)]; top = c;
  gl_Position = look(way, .001, 60.); if (dist < .006 || F < .01) gl_Position = vec4(2, 2, 2, 1);
}`;
export const modelFrag = HEAD + METAL + `
in vec3 N_, way, top; in vec2 U; in float M, F; flat in vec3 T; out vec4 o; uniform vec3 sun;
void main() { vec3 n = normalize(N_), v = normalize(way); float night = smoothstep(-.1, .1, dot(normalize(top), sun) + sqrt(max(1. - 1. / dot(top, top), 0.))); vec3 c = metal(M, U, n, v, sun, night, vec3(.10, .16, .26), 1., .045); o = vec4(c + T * .06, F); }`;
// 4. the space station: its own size in meters, with real shadows
const STAND = `
layout(location = 0) in vec3 p; layout(location = 1) in vec3 n; layout(location = 2) in vec2 u; layout(location = 3) in vec2 k;
uniform vec3 sx, sy, sz, sun;
void stand(out vec3 q, out vec3 m) { // the big wings turn to face the sun
  vec3 z = normalize(sun - sx * dot(sun, sx)), y = cross(z, sx); bool w = k.y > .5;
  q = w ? sx * p.x + sz * 5. + y * p.y + z * p.z : sx * p.x + sy * p.y + sz * p.z; m = w ? sx * n.x + y * n.y + z * n.z : sx * n.x + sy * n.y + sz * n.z;
}
`;
export const shadeVert = HEAD + STAND + 'uniform vec3 la, lb; out float d; void main() { vec3 q, m; stand(q, m); d = dot(q, sun); gl_Position = vec4(dot(q, la) / 64., dot(q, lb) / 64., -d / 90., 1); }';
export const shadeFrag = HEAD + 'in float d; out vec4 o; void main() { o = vec4(d, 0, 0, 1); }';
export const standVert = HEAD + CAM + STAND + 'uniform vec3 from; out vec3 N_, way, Q; out vec2 U; out float M; void main() { vec3 q, m; stand(q, m); Q = q; way = q - from; N_ = m; U = u; M = k.x; gl_Position = look(way, 2., 6000.); }';
export const standFrag = HEAD + METAL + `
in vec3 N_, way, Q; in vec2 U; in float M; out vec4 o; uniform sampler2D S; uniform vec3 sun, la, lb, below; uniform float fade;
void main() {
  vec3 n = normalize(N_), v = normalize(way); vec3 q = Q + n * sign(dot(n, sun)) * .12; vec2 s = vec2(dot(q, la), dot(q, lb)) / 128. + .5; float d = dot(q, sun), lit = 0.;
  for (int i = 0; i < 9; i++) lit += step(texture(S, s + vec2(i % 3 - 1, i / 3 - 1) * .0006).r, d + .28); lit /= 9.;
  o = vec4(metal(M, U, n, v, sun, lit, below, 1., 1.), fade);
}`;

// 5. the glow and the last touch
export const brightFrag = HEAD + 'in vec2 uv; out vec4 o; uniform sampler2D F; void main() { vec3 c = texture(F, uv).rgb; float l = max(c.r, max(c.g, c.b)); o = vec4(min(c * smoothstep(.55, 1.6, l), 14.), 1); }';
export const blurFrag = HEAD + 'in vec2 uv; out vec4 o; uniform sampler2D F; uniform vec2 d; void main() { vec3 c = texture(F, uv).rgb * .227; c += (texture(F, uv + d * 1.385).rgb + texture(F, uv - d * 1.385).rgb) * .3162 + (texture(F, uv + d * 3.23).rgb + texture(F, uv - d * 3.23).rgb) * .0703; o = vec4(c, 1); }';
export const lastFrag = HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D F, b1, b2, b3, b4, b5; uniform float t, kick; uniform vec2 res;
vec3 film(vec3 x) { x *= .82; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec3 c = texture(F, uv).rgb + (texture(b1, uv).rgb * .20 + texture(b2, uv).rgb * .18 + texture(b3, uv).rgb * .15 + texture(b4, uv).rgb * .12 + texture(b5, uv).rgb * .10) * (.85 + .35 * kick);
  c = film(c); c = pow(c, vec3(1. / 2.2)); vec2 q = (uv - vec2(.5, .62)) * vec2(1., res.y / res.x * .62); c *= 1. - .22 * smoothstep(.35, 1.05, length(q));
  float g = fract(sin(dot(floor(uv * res), vec2(12.9898, 78.233)) + t * 7.1) * 43758.5453); o = vec4(c + (g - .5) * .012, 1);
}`;
