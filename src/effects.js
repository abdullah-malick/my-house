// Things that move when switched on: water, gas flame, television, steam. Each running effect is one draw call; shapes are built in the vertex
// shader from a small fixed mesh, so a frame only changes a few numbers. When nothing is on, nothing is drawn or computed.
const HEAD = `precision highp float; precision highp int;
uniform float uT, uL, uAmb, uH; uniform vec4 uK; // uK: fade 0..1, stream front, stream tail, seed
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
`, VH = HEAD + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition; in vec3 position; in vec3 a; out vec2 v; out vec4 d; out float partF; int part;
// position.xy is the corner of a card (-1..1), a = part, index, random
vec3 O, C; float px; // origin and camera seen from the effect, size of one pixel at this distance
void emit(vec3 p){ gl_Position = projectionMatrix * viewMatrix * vec4(O + p, 1.); }
vec3 side(vec3 p, vec3 ax){ vec3 s = cross(ax, C - p); return s / max(length(s), 1e-4); }
void setup(){ O = modelMatrix[3].xyz; C = cameraPosition - O; v = position.xy; part = int(a.x + .5); partF = a.x; d = vec4(0); px = length(C) * 2. / projectionMatrix[1][1] / 1000.; }
`, FH = HEAD + 'in vec2 v; in vec4 d; in float partF; out vec4 o;\n#define part int(partF + .5)\n';
// Falling height at time s after leaving the spout, and back: gravity is 32 ft per second squared
const WATER_V = VH + `
void main(){ setup(); float c = position.x, e = position.y, r = a.z, i = a.y; vec3 p = vec3(0); float vis = 1.;
 if (part == 0) { // stream: a card that always faces you, shaded as a round column
  float y = (1. - e) * .5, fall = y * uH, w = .0185 * pow(1. + fall * 5., -.2) * (1. + .1 * y * sin(uT * 23. + fall * 38.) + .06 * y * sin(uT * 37. - fall * 71.)); float m = max(w, px * .9);
  p = vec3(.006 * y * sin(uT * 9. + fall * 7.), -fall, .006 * y * sin(uT * 11.3 + fall * 9.)); p += side(p, vec3(0, 1, 0)) * c * m; d = vec4(fall, y, w / m, m); }
 else if (part == 1) { p = vec3(c * .17, -uH + .012, e * .17); }
 else if (part == 2) { // droplets thrown up where the stream lands
  float q = uT * (2.6 + r * 1.5) + r * 7., k = floor(q), f = fract(q), an = h1(k + i * 3.1) * 6.283, sp = .12 + .5 * h1(k * 1.7 + i), up = 1.1 + 1.6 * h1(k * 2.3 + i), t = f * .16; vec3 cp = vec3(cos(an) * sp * t, -uH + up * t - 16. * t * t, sin(an) * sp * t); vis = cp.y > -uH ? 1. - f * f : 0.;
  float s = max(.0035 + .003 * r, px * .7) * vis; vec3 x = side(cp, vec3(0, 1, 0)), u = normalize(cross(C - cp, x)); p = cp + x * c * s + u * e * s; }
 else if (part == 3) { // shower: each streak is one drop seen for as long as an eye holds it
  float v0 = 9., T = (sqrt(v0 * v0 + 64. * uH) - v0) / 32., q = uT / T + r * 13.7 + i * .618, k = floor(q), t = fract(q) * T, j = h1(i * 2.7 + k * .13), ring = sqrt(h1(i * 1.3)), an = i * 2.39996 + (j - .5) * .12; vec2 dir = vec2(cos(an), sin(an)) * ring; float len = (v0 + 32. * t) * (.012 + .016 * j), y = v0 * t + 16. * t * t;
  float top = max(0., y - len), at = e > 0. ? top : min(y, uH), g = at / max(uH, .1); float spread = .19 + .23 * pow(g, .8); p = vec3(dir.x * spread, -at, dir.y * spread); p.xz += (j - .5) * .05 * g; vec3 ax = normalize(vec3(dir.x * .03, -1., dir.y * .03)); float w = .0034 + .0022 * j, m = max(w, px * .55); p += side(p, ax) * c * m; vis = w / m; d = vec4(g, j, vis, 0.); if (top >= uH) p = vec3(0); d.x = at; }
 else if (part == 4) { // splash rings on the shower floor
  float q = uT * (2.8 + r * 2.) + r * 9., k = floor(q), f = fract(q), an = h1(k + i * 5.3) * 6.283, rr = .46 * sqrt(h1(k * 1.9 + i)); float s = .02 + .085 * f; p = vec3(cos(an) * rr + c * s, -uH + .012, sin(an) * rr + e * s); d = vec4(f, r, 0., 0.); }
 else { // mist
  float f = fract(uT * .11 + r), s = .42 + .5 * f; vec3 cp = vec3((h1(i) - .5) * .7, -uH * (.98 - .55 * f * (.5 + .5 * r)) + .2, (h1(i * 3.) - .5) * .7), x = side(cp, vec3(0, 1, 0)); vec3 u = normalize(cross(C - cp, x)); p = cp + x * c * s + u * e * s; d = vec4(f, r, 0., 0.); }
 emit(p); }`, WATER_F = FH + `
void main(){ vec3 col = vec3(0); float al = 0., L = uL * uAmb; float fr = uK.y * uH, tl = uK.z * uH, r2 = dot(v, v), land = uK.y >= 1. ? 1. - uK.z : 0.;
 if (part == 0) { float y = d.x; if (y > fr || y < tl) discard; float x = v.x, nz = sqrt(max(0., 1. - x * x)), ph = uT * 6.5 - sqrt(y + .04) * 7.; // stretches as it speeds up
  float w = ns(vec2(x * 1.6, ph * 2.6)) - .5, br = smoothstep(.55, 1., d.y); x += w * .3; float rim = smoothstep(.45, 1., abs(x));
  float hi = exp(-pow((x + .42) / .13, 2.)) * (.65 + .7 * ns(vec2(3., ph * 3.4))) + .55 * exp(-pow((x - .55) / .1, 2.)) * ns(vec2(9., ph * 4.1)), core = .25 * exp(-pow((x - .05) / .3, 2.)) * smoothstep(.42, .8, ns(vec2(x * 2.2 + 5., ph * 5.)));
  float beads = br * smoothstep(.5, .85, ns(vec2(x * 1.4, ph * 7.))) * .3; col = vec3(.93, .98, 1.) * (hi * .62 + core * .7 + beads * .6 + rim * .07 + .035); al = .1 + .42 * rim * (1. - .5 * hi) + .25 * hi + beads * .5; float cov = d.z * smoothstep(0., .22, nz); col *= cov; al *= cov; }
 else if (part == 1) { float r = sqrt(r2); if (r > 1.) discard; float an = atan(v.y, v.x), wob = ns(vec2(an * 2., uT * 3.)) * .09, q = (r + wob) * 26. - uT * 24., cr = pow(.5 + .5 * sin(q), 4.), fall = smoothstep(1., .25, r) * smoothstep(.07, .2, r), foam = smoothstep(.27, .04, r) * (.45 + .55 * ns(v * 22. + vec2(uT * 9., -uT * 7.)));
  float dk = pow(.5 + .5 * sin(q + 2.2), 3.) * fall, gl = .5 + .5 * v.x / max(r, .01); col = vec3(.93, .98, 1.) * (cr * fall * (.08 + .3 * gl * gl) + foam * .42); al = (dk * .16 + cr * fall * .12 + foam * .5 + .05 * fall); col *= land; al *= land; }
 else if (part == 2) { if (r2 > 1.) discard; col = vec3(.95, .98, 1.) * (.12 + .75 * exp(-6. * dot(v - vec2(-.3, .35), v - vec2(-.3, .35)))) * land; al = .4 * land; }
 else if (part == 3) { if (d.x > fr || d.x < tl) discard; float s = max(0., 1. - v.x * v.x), t = smoothstep(1., .2, abs(v.y)); al = s * t * d.z; col = vec3(.93, .98, 1.) * al * (.24 + .5 * d.y * d.y); al *= .3; }
 else if (part == 4) { float r = sqrt(r2); if (r > 1.) discard; float k = exp(-pow((r - .78) / .14, 2.)) * (1. - d.x) * (1. - d.x) + .7 * exp(-r2 * 9.) * smoothstep(.35, 0., d.x); col = vec3(.93, .98, 1.) * k * .24 * land; al = k * .16 * land; }
 else { float k = exp(-r2 * 3.2) * smoothstep(1., .6, r2) * sin(3.1416 * d.x) * uK.x; k *= .45 + .75 * ns(v * 2.1 + vec2(d.y * 20., -uT * .5)); al = k * .05; col = vec3(.93, .97, 1.) * k * .034; }
 o = vec4(col * L, al); }`;
const FLAME_V = VH + `
void main(){ setup(); float c = position.x, e = position.y, i = a.y, r = a.z; vec3 p;
 if (part == 0) { float an = i / N * 6.28318, fl = ns(vec2(i * 3.7, uT * 7.)), gust = ns(vec2(an * 1.3, uT * 1.7)); vec3 dir = vec3(cos(an + (fl - .5) * .05), 0., sin(an + (fl - .5) * .05)); float len = (.105 + .04 * fl + .025 * gust) * uK.x;
  vec3 b = dir * .205 + vec3(0, -.055, 0), ax = normalize(dir * (.86 - .3 * gust) + vec3(0, .72, 0)); float y = e * .5 + .5; vec3 q = b + ax * y * len + vec3(0, y * y * len * .28, 0); vec3 s = side(q, ax); p = q + s * c * .026; d = vec4(y, fl, r, 0.); }
 else { p = vec3(c * .46, -.05, e * .46); }
 emit(p); }`, FLAME_F = FH + `
void main(){ vec3 col; float al = 0.;
 if (part == 0) { float y = d.x, w = .95 * sqrt(max(0., 1. - y)) * smoothstep(-.12, .22, y), x = abs(v.x) / max(w, .02), body = smoothstep(1., .35, x), shell = body * (.35 + .65 * smoothstep(.1, .9, x)), root = smoothstep(0., .08, y) * smoothstep(1., .55, y);
  float ih = .46 + .12 * d.y, yi = clamp(y / ih, 0., 1.), iw = .5 * sqrt(1. - yi) * smoothstep(-.25, .3, yi), inner = smoothstep(1., .1, abs(v.x) / max(iw, .03)) * smoothstep(0., .12, y) * smoothstep(1., .7, yi), tip = smoothstep(.62, .95, y) * smoothstep(1., .0, x) * smoothstep(.45, .95, d.y);
  col = vec3(.03, .12, .95) * shell * root * .95 + vec3(.16, .62, 1.35) * inner * (.5 + .5 * smoothstep(.2, 1., y / ih)) * 1.05 + vec3(1.2, .42, .1) * tip * .5; al = .1 * body * root; }
 else { float r = length(v) * .46, g = exp(-pow((r - .235) / .055, 2.)) + .3 * exp(-pow((r - .22) / .11, 2.)); g *= smoothstep(.46, .36, r); col = vec3(.03, .13, .75) * g * .2 * (.9 + .2 * ns(vec2(uT * 8., 1.))); }
 o = vec4(col * uL * uK.x, al * uK.x); }`;
const STEAM_V = VH + `
void main(){ setup(); float y = position.y * .5 + .5; vec3 p = vec3(.05 * y * sin(uT * .7 + y * 3.), y * 1.7, .05 * y * cos(uT * .6 + y * 2.)); p += side(p, vec3(0, 1, 0)) * position.x * .42; v.y = y; emit(p); }`, STEAM_F = FH + `
void main(){ float y = v.y, t = uT + uK.w * 40., w = .24 + .72 * sqrt(y); vec2 q = vec2(v.x * 1.25, y * 2.7 - t * .42); vec2 g = vec2(ns(q * 1.3 + vec2(0., -t * .1)), ns(q * 1.3 + 17.)) - .5; q += g * 1.5; float n = ns(q * vec2(1.9, 1.05)) * .58 + ns(q * vec2(4., 2.1) + 5.) * .29 + ns(q * vec2(8.3, 4.1) + 9.) * .13;
 float x = (v.x + g.x * .5 * y) / w, k = smoothstep(.4, .82, n) * exp(-x * x * 2.6) * smoothstep(0., .1, y) * smoothstep(1., .35, y) * smoothstep(1., .75, abs(v.x)) * uK.x; o = vec4(vec3(.94, .97, 1.) * k * .2 * uL * uAmb, k * .3); }`;
const TV_V = `precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; out vec2 v; out vec3 w; void main(){ v = position.xy + .5; vec4 q = viewMatrix * modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * q; }`, TV_F = HEAD + `in vec2 v; in vec3 w; out vec4 o; uniform float uAsp; uniform sampler2D uFilm;
void main(){ vec2 k = uAsp > 1.7778 ? vec2(1., 1.7778 / uAsp) : vec2(uAsp / 1.7778, 1.), e = min(v, 1. - v) * vec2(uAsp, 1.); vec3 c = texture(uFilm, (v - .5) * k + .5).rgb; c *= (.86 + .14 * abs(normalize(cross(dFdx(w), dFdy(w))).z)) * smoothstep(0., .004, min(e.x, e.y)); o = vec4((c * 1.15 + .004) * uL * uK.x, min(1., uK.x * 1.5)); }`;
// The film is drawn into one small texture, 30 times a second and only while a television is in view, so its cost does not grow with the window.
const FILM_V = `precision highp float; in vec3 position; out vec2 v; void main(){ v = position.xy + .5; gl_Position = vec4(position.xy * 2., 0., 1.); }`, FILM_F = HEAD + `in vec2 v; out vec4 o; const float uAsp = 1.7778; float E; // E: height of one pixel, for soft edges
float below(float y, float e){ return smoothstep(E, -E, y - e); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * ns(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
float ridge(float x, float s, float r){ return (ns(vec2(x, s)) * .55 + ns(vec2(x * 2.3, s + 3.)) * .27 + ns(vec2(x * 5.1, s + 5.)) * .12 + r * (ns(vec2(x * 13., s)) * .05 + ns(vec2(x * 29., s)) * .025)); }
float trees(float x, float s){ float i = floor(x), f = fract(x) - .5, h = .45 + .55 * h1(i + s); return max(0., h * (1. - abs(f) * 2.4)) + .1 * ns(vec2(x * 9., s)); }
float peak(float x){ float s = 0., a = .5, f = 1.; for (int i = 0; i < 6; i++) { float n = 1. - abs(2. * ns(vec2(x * f, 2. + f * 3.7)) - 1.); s += a * n; a *= .47; f *= 2.1; } return s; }
vec3 sky(vec2 p, vec3 lo, vec3 hi, vec2 sun, vec3 sc, float cl, float t){ vec3 c = mix(lo, hi, smoothstep(0., .75, p.y)); float d = length(p - sun); c += sc * (exp(-d * 5.5) * .55 ); c = mix(c, vec3(1.22, 1.08, .92), smoothstep(.046, .04, d)); vec2 q = vec2(p.x * 1.5 + t * .025, p.y * 3.6); float n = fb(q + fb(q * 1.4 + t * .012) * .7), k = smoothstep(.5 - cl * .2, .84, n), li = fb(q + vec2(.12, .16)); vec3 cc = mix(vec3(1.), sc, .4) * (.72 + .8 * clamp(n - li + .25, 0., .6)); return mix(c, cc * (lo * .4 + .62), k * smoothstep(-.02, .22, p.y) * .85); }
vec3 film(int k, vec2 p, float t){ // p.x 0..aspect, p.y 0..1, colours as seen on screen
 vec3 c; float x = p.x;
 if (k == 0) { // first sun over misty hills
  vec2 s = vec2(uAsp * .64, .5 + t * .006); c = sky(p - vec2(0, .28), vec3(.98, .7, .47), vec3(.35, .53, .74), s - vec2(0, .28), vec3(1., .72, .4), .55, t);
  for (int i = 0; i < 5; i++) { float f = float(i), y = .57 - f * .105 + .2 * (ridge(x * (.8 + f * .5) + t * (.006 + .011 * f) + f * 9.1, f * 4., f * .4) - .45); if (i > 2) y += .035 * trees((x + t * (.02 + .012 * f)) * (17. - f * 1.5), f) * (f - 2.); float in_ = below(p.y, y); vec3 h = mix(vec3(.8, .62, .52), vec3(.055, .13, .1), pow(f / 4., .72)); h = mix(h, vec3(.99, .78, .58), .55 * smoothstep(.03, .24, y - p.y) * (1. - f * .22)); h += vec3(.32, .17, .05) * exp(-abs(x - s.x) * 2.6) * (1. - f * .2) * .6; c = mix(c, h, in_); } }
 else if (k == 1) { // sea at sunset
  float hz = .44; vec2 s = vec2(uAsp * (.36 + t * .002), hz + .12 - t * .004); vec3 lo = vec3(1., .56, .32), hi = vec3(.24, .3, .52); c = sky(p - vec2(0, hz), lo, hi, s - vec2(0, hz), vec3(1., .66, .3), .75, t);
  float isl = hz + .085 * smoothstep(.62, .85, x / uAsp) * (.4 + ridge(x * 3.5, 4., 1.)); c = mix(c, vec3(.42, .27, .33), below(p.y, isl));
  if (p.y < hz) { float z = .1 / (hz - p.y + .012), a1 = ns(vec2(x * z * 3. + t * .25, z * 9. + t * 1.1)), a2 = ns(vec2(x * z * 8. - t * .3, z * 21. + t * 1.9)), wv = a1 * .6 + a2 * .4, dp = smoothstep(hz, 0., p.y); wv = mix(wv, ns(vec2(x * 26. + t * .8, z * 34. + t * 2.6)), .32 * dp); c = mix(mix(lo, hi, .35), vec3(.05, .16, .26), .35 + .55 * dp); c = mix(c, vec3(.035, .11, .19), smoothstep(.55, .3, wv) * .6); c += lo * .22 * smoothstep(.55, .8, wv) * (1. - dp * .5); float gl = exp(-pow((x - s.x) / (.045 + .3 * dp), 2.)); c += vec3(1., .67, .34) * gl * smoothstep(.5, .72, wv + .1 * (1. - dp)) * 1.05;
   float sh = .085 + .02 * sin(x * 2.1 + t * .5) + .025 * sin(t * .75), fm = p.y - sh - .012 * ns(vec2(x * 14., t * .6)); c = mix(c, vec3(.95, .87, .8), smoothstep(.028, 0., abs(fm)) * (.55 + .45 * ns(vec2(x * 40., p.y * 60. + t)))); if (fm < 0.) c = mix(vec3(.36, .27, .23), vec3(.75, .52, .4), smoothstep(-.02, -.1, fm) * .4 + .25 * smoothstep(0., -.05, fm)) * (.92 + .1 * ns(vec2(x * 90., p.y * 160.))); } }
 else if (k == 2) { // snowy peaks in a still lake
  float hz = .37; bool rf = p.y < hz; vec2 q = p; if (rf) { float dp = hz - p.y; q.y = hz + dp * 1.08; q.x += (ns(vec2(x * 5., dp * 90. / (1. + dp * 7.) + t * 1.1)) - .5) * (.012 + dp * .07); }
  float X = q.x + t * .007; c = sky(q - vec2(0, hz), vec3(.77, .87, .95), vec3(.2, .45, .78), vec2(uAsp * .2, .7), vec3(1., .96, .88), .5, t); float m = hz + .02 + .43 * pow(peak(X * .95 + .4), 1.5); if (q.y < m) { float e = .02, sk = X + (m - q.y) * .45 * (fb(vec2(X * 6., 3.)) - .45), sl = peak((sk + e) * .95 + .4) - peak((sk - e) * .95 + .4), rk = fb(vec2(X * 19. + q.y * 14., q.y * 31. - X * 6.)), li = clamp(.5 - sl * 4.5 + (rk - .47) * 1.7, 0., 1.); vec3 bk = c; float sn = smoothstep(.09, .17, q.y - hz + (rk - .5) * .24); c = mix(mix(vec3(.21, .25, .32), vec3(.47, .46, .46), li), mix(vec3(.5, .62, .8), vec3(1., .98, .94), li), sn); c = mix(c, vec3(.72, .82, .92), .3 * smoothstep(.2, 0., q.y - hz)); c = mix(bk, c, below(q.y, m)); }
  float f = hz + .025 + .05 * ns(vec2(X * 2.2, 8.)) + .034 * trees(X * 41., 2.) + .02 * trees(X * 67. + 3., 5.); c = mix(c, mix(vec3(.05, .13, .11), vec3(.11, .22, .15), fb(vec2(X * 60., q.y * 40.))), below(q.y, f)); if (rf) { c = mix(c * vec3(.72, .84, .88), vec3(.05, .17, .22), .16 + .35 * smoothstep(hz, 0., p.y)); c += .035 * smoothstep(.55, .9, ns(vec2(x * 9., (hz - p.y) * 150. + t * 1.3))); } }
 else { // green meadow under big clouds
  c = sky(p - vec2(0, .34), vec3(.72, .87, .96), vec3(.16, .43, .8), vec2(uAsp * .8, .6), vec3(1., .97, .85), 1., t * 1.6); for (int i = 0; i < 4; i++) { float f = float(i), X = x + t * (.006 + .013 * f * f * .4), y = .46 - f * .1 + .13 * (ns(vec2(X * (1. + f * .3) + f * 5., f)) - .4) + (i == 1 ? (.03 * trees(X * 38., 7.) + .02 * ns(vec2(X * 90., 2.))) * smoothstep(.42, .6, ns(vec2(X * 3., 4.))) : 0.), cv = below(p.y, y); if (cv > 0.) { vec3 bk = c; float sh = smoothstep(.36, .62, fb(vec2(X * 1.2 - t * .05, p.y * 3. + f))), tx = fb(vec2(X * (95. - f * 14.) + p.y * 21., p.y * (150. - f * 22.) - X * 17.)); c = mix(vec3(.43, .6, .56), vec3(.2, .42, .1), f / 3.) * (.62 + .55 * sh) * (.86 + .28 * tx); c += vec3(.12, .12, .0) * smoothstep(.05, 0., y - p.y) * sh; if (i == 1) c = mix(c, vec3(.12, .25, .13) * (.7 + .6 * tx), smoothstep(.034, .022, y - p.y) * smoothstep(.44, .54, ns(vec2(X * 3., 4.)))); if (i == 3) { vec2 g = vec2(X * 34. + .25 * sin(t * 1.4 + X * 3.), p.y * 30.), id = floor(g); if (h2(id) > .8) c = mix(c, h2(id + 9.) > .5 ? vec3(.98, .85, .25) : vec3(.96, .95, .92), smoothstep(.2, .1, length(fract(g) - .3 - .4 * vec2(h2(id + 3.), h2(id + 5.))))); } c = mix(bk, c, cv); } } }
 return c; }
void main(){ float q = uT / 12., n = floor(q), s = fract(q) * 12.; int k = int(mod(n, 4.)); vec2 p = (v - .5) * (.96 - .0025 * s) + .5; p.x *= uAsp; E = max(fwidth(p.y) * .75, .0008); vec3 c = film(k, p, s); if (s > 11.2) c = mix(c, film(int(mod(n + 1., 4.)), p, s - 12.), smoothstep(11.2, 12., s)); // soft cut
 c = clamp(c, 0., 1.25); c *= c * (c * .3 + .7); o = vec4(c, 1.); }`;

export function createEffects(scene, T) {
  const time = { value: 0 }, lev = { value: 1 }, amb = { value: 1 }, live = [], all = new Map(), film = { value: null }; let R = null, seen = false, lastFilm = -9, screen = null;
  // a fixed set of cards: [part, how many, slices down]
  const cards = list => { const p = [], a = [], ix = []; for (const [part, n, cut = 1] of list) for (let i = 0; i < n; i++) { const r = (i * .61803 + part * .37) % 1; for (let y = 0; y <= cut; y++) for (const x of [-1, 1]) { p.push(x, 1 - 2 * y / cut, 0); a.push(part, i, r); } const b = p.length / 3 - (cut + 1) * 2; for (let y = 0; y < cut; y++) ix.push(b + y * 2, b + y * 2 + 2, b + y * 2 + 1, b + y * 2 + 1, b + y * 2 + 2, b + y * 2 + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('a', new T.Float32BufferAttribute(a, 3)); g.setIndex(ix); return g; };
  const N = 30, geo = {}, G = { tap: () => cards([[1, 1], [0, 1, 28], [2, 14]]), shower: () => cards([[5, 7], [4, 34], [3, 340]]), flame: () => cards([[1, 1], [0, N, 4]]), steam: () => cards([[0, 1, 10]]), tv: () => new T.PlaneGeometry(1, 1), film: () => new T.PlaneGeometry(1, 1) };
  const CODE = { tap: [WATER_V, WATER_F], shower: [WATER_V, WATER_F], flame: [FLAME_V, FLAME_F], steam: [STEAM_V, STEAM_F], tv: [TV_V, TV_F], film: [FILM_V, FILM_F] }, SPEED = { tap: 4, shower: 4, flame: 5, steam: .8, tv: 3 };
  // RawShaderMaterial: the compiled program does not depend on lights, fog or the render target, so one prewarm covers every case
  const make = (kind, seed = 0) => { const [vs, fs] = CODE[kind], u = { uT: time, uL: lev, uAmb: amb, uK: { value: new T.Vector4(0, 0, 0, seed) }, uH: { value: 1 }, uAsp: { value: 1.78 }, uFilm: film };
    const mt = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: u, defines: kind === 'flame' ? { N: N + '.' } : {}, transparent: true, depthWrite: false, side: kind === 'tv' ? T.FrontSide : T.DoubleSide, forceSinglePass: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    const m = new T.Mesh(geo[kind] ??= G[kind](), mt); m.name = 'fx-' + kind; m.renderOrder = 3; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; m.boundingSphere = new T.Sphere(); m.raycast = () => {}; m.onBeforeRender = kind === 'tv' ? r => { R = r; seen = true; } : r => { R = r; }; return { kind, m, u, k: u.uK.value, on: false, live: false, reach: 1 }; };
  const project = t => { if (!screen) { const rt = new T.WebGLRenderTarget(640, 360, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), e = make('film'), sc = new T.Scene(); rt.texture.anisotropy = 4; e.m.frustumCulled = false; e.m.material.blending = T.NoBlending; e.m.material.depthTest = false; sc.add(e.m); screen = { rt, sc, cam: new T.Camera() }; film.value = rt.texture; }
    lastFilm = t; seen = false; const old = R.getRenderTarget(), face = R.getActiveCubeFace(), mip = R.getActiveMipmapLevel(), sh = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = false; R.setRenderTarget(screen.rt); R.render(screen.sc, screen.cam); R.setRenderTarget(old, face, mip); R.shadowMap.needsUpdate = sh; };
  const get = (id, kind) => { const key = kind + ':' + id; let e = all.get(key); if (!e) { e = make(kind, all.size * .137 % 1); e.m.visible = false; scene.add(e.m); all.set(key, e); } return e; };
  const set = (e, on) => { if (on === e.on) return; e.on = on; if (on && e.k.z > 0) { e.k.y = 0; e.k.z = 0; } if (!e.live && on) { e.live = true; e.m.visible = true; live.push(e); } };
  const at = (e, x, y, z) => { e.m.position.set(x, y, z); e.m.updateMatrix(); e.m.matrixWorldNeedsUpdate = true; };
  const known = (id, kind) => all.has(kind + ':' + id);
  return {
    water(id, from, toY, on, kind = 'tap') { if (!on && !known(id, kind)) return; const e = get(id, kind); if (from) { const h = Math.max(.02, from[1] - toY); at(e, from[0], from[1], from[2]); e.u.uH.value = h; e.m.boundingSphere.center.set(0, -h / 2, 0); e.m.boundingSphere.radius = h / 2 + (kind === 'tap' ? .25 : 1.1); e.reach = kind === 'tap' ? 45 : 70; } set(e, !!on); },
    flame(id, c, on) { if (!on && !known(id, 'flame')) return; const e = get(id, 'flame'); if (c) { at(e, c[0], c[1], c[2]); e.m.boundingSphere.radius = .75; e.reach = 60; } set(e, !!on); },
    tv(id, s, on) { if (!on && !known(id, 'tv')) return; const e = get(id, 'tv'); if (s) { const [a, b, c] = s.n, l = Math.hypot(a, b, c) || 1, m = e.m; m.position.set(s.c[0] + a / l * .015, s.c[1] + b / l * .015, s.c[2] + c / l * .015); m.scale.set(s.w, s.h, 1); m.updateMatrix(); /* lookAt reads the matrix */ m.lookAt(m.position.x + a, m.position.y + b, m.position.z + c); m.updateMatrix(); m.matrixWorldNeedsUpdate = true; m.boundingSphere.radius = .72; e.u.uAsp.value = s.w / s.h; e.reach = 160; } if (on && !e.on) { seen = true; lastFilm = -9; } set(e, !!on); },
    steam(id, p, on) { if (!on && !known(id, 'steam')) return; const e = get(id, 'steam'); if (p) { at(e, p[0], p[1], p[2]); e.m.boundingSphere.center.set(0, .85, 0); e.m.boundingSphere.radius = 1.1; e.reach = 45; } set(e, !!on); },
    light(level, room = 1) { lev.value = level; amb.value = room; },
    update(dt, t, cam) { if (!live.length) return; time.value = t % 4096; const cx = cam ? cam.position.x : 0, cy = cam ? cam.position.y : 0, cz = cam ? cam.position.z : 0;
      for (let i = live.length - 1; i >= 0; i--) { const e = live[i], k = e.k, s = dt * SPEED[e.kind]; if (e.on) { k.x = Math.min(1, k.x + s); k.y = Math.min(1, k.y + s); } else { k.x = Math.max(0, k.x - s); k.z = Math.min(1, k.z + s); if (k.x === 0) { k.y = k.z = 0; e.live = false; e.m.visible = false; live[i] = live[live.length - 1]; live.pop(); continue; } }
        if (cam) { const p = e.m.position, x = p.x - cx, y = p.y - cy, z = p.z - cz; e.m.visible = x * x + y * y + z * z < e.reach * e.reach; } } if (seen && R && Math.abs(time.value - lastFilm) > .032) project(time.value); },
    prewarm() { return ['tap', 'shower', 'flame', 'steam', 'tv', 'film'].map(k => { const e = make(k); e.m.frustumCulled = false; e.m.boundingSphere.radius = 1; e.m.position.set(0, -500, 0); if (k === 'film') e.m.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(9, 3)); /* compiles, covers no pixels */ e.m.updateMatrix(); return e.m; }); },
    get active() { return live.length; }
  };
}
