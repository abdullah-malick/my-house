import * as T from 'three'; import { AIR } from './scenery/common.js'; import { photos } from './scenery/plants.js';
// The view from the back of the house: low Potohar hills with scrub forest. The land is drawn in code, plants and ground come from scans. A stand-in for the real forest, not a survey of it.
// Close trees join the street trees (three draws); all farther trees, shrubs and grass are one draw; ground two, far ridges one. The viewer never leaves the plot, so the level of detail is fixed here once.
const { clamp, lerp, smoothstep: ss } = T.MathUtils, EYE = [18, 31.6, 5], REACH = 1040, MX = [-720, 1480], MZ = [-1055, 985], MW = 512, MH = 384;

// ---------- noise ----------
const H = new Float32Array(65536); { let s = 7919; for (let i = 0; i < 65536; i++) H[i] = (s = (s * 16807) % 2147483647) / 2147483647; }
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = (j & 255) << 8, b = (j + 1 & 255) << 8, p = i & 255, q = i + 1 & 255; return (H[a | p] * (1 - u) + H[a | q] * u) * (1 - v) + (H[b | p] * (1 - u) + H[b | q] * u) * v; };
const fbm = (x, y) => noise(x, y) * .57 + noise(x * 2.03 + 17.3, y * 2.03 + 5.1) * .28 + noise(x * 4.1 + 3.7, y * 4.1 + 41.9) * .15;

// ---------- shape of the land ----------
// dry stream beds: start x, how far they wander, bend length, width, depth, where they begin and end (feet behind the back wall)
const GULLY = [[-62, 42, 96, 13, 9, 45, 520], [118, 50, 118, 15, 11, 80, 640], [-265, 60, 135, 19, 13, 130, 760], [330, 62, 128, 18, 13, 120, 760]];
function gully(x, d) { let cut = 0, bare = 0; for (const [gx, a, l, w, dep, d0, d1] of GULLY) { const c = Math.abs(x - gx - a * Math.sin(d / l + gx) - a * .35 * Math.sin(d / l * 2.7 + 1) - (gx - 20) * d * .0006) + (noise(x / 9, d / 9) - .5) * w * .9; if (c > w * 2.4) continue; const m = ss(d, d0, d0 + 70) * (1 - ss(d, d1 - 160, d1)), k = Math.exp(-c * c / (w * w)); cut = Math.max(cut, k * dep * m); bare = Math.max(bare, m * (1 - ss(c, w * .7, w * 1.7))); } gully.bare = bare; return cut; }
function land(x, z) {
  const d = -z - 75, wx = x + 46 * (noise(x / 190 + 9, z / 190) - .5), wz = z + 46 * (noise(x / 190, z / 190 + 31) - .5);
  let h = 2.2 * ss(d, 0, 60) * fbm(x / 46, z / 46) + ss(d, 25, 270) * 58 * ss(fbm(wx / 270 + 4.2, wz / 175), .26, 1) + ss(d, 230, 600) * (2 + 88 * ss(fbm(wx / 320 + 11, wz / 225 + 3), .22, 1)) + ss(d, 540, 930) * (6 + 100 * ss(fbm(wx / 380 + 23, wz / 300 + 8), .18, 1));
  h -= gully(x, d) * ss(h, 0, 14); const r = Math.hypot(x - 17, z), side = Math.abs(x - 20); // the edges sink away instead of stopping
  return -3.6 + Math.max(.45 * ss(d, 0, 18), h * (1 - ss(side, 380, 715)) * (1 - ss(r, 930, REACH) * .96));
}

// ---------- repeating noise ----------
function speckle() { // repeating noise: soft in red, fine in green
  const S = 256, d = new Uint8Array(S * S * 2), wrap = (x, y, n, o) => { const i = x | 0, j = y | 0, f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), i1 = (i + 1) % n, a = ((j + o) & 255) << 8, b = (((j + 1) % n + o) & 255) << 8; return (H[a | i] * (1 - u) + H[a | i1] * u) * (1 - v) + (H[b | i] * (1 - u) + H[b | i1] * u) * v; };
  for (let y = 0, p = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S; d[p++] = 255 * (wrap(u * 6, v * 6, 6, 3) * .5 + wrap(u * 13, v * 13, 13, 60) * .3 + wrap(u * 29, v * 29, 29, 90) * .2); d[p++] = 255 * (wrap(u * 41, v * 41, 41, 120) * .55 + wrap(u * 97, v * 97, 97, 150) * .45); }
  const t = new T.DataTexture(d, S, S, T.RGFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function hills(sun) {
  let seed = 4217, un; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, group = new T.Group(); group.matrixAutoUpdate = false;
  // light: shared with the neighbours; a: the scenery files; near: lists of trees that get a real trunk and leaf clusters; put: adds one
  function init(light, a, near, put) { un = light;
  // ---------- ground ----------
  const NX = 160, NZ = 84, GP = new Float32Array((NX + 1) * (NZ + 1) * 3), GN = new Float32Array(GP.length), GM = new Float32Array((NX + 1) * (NZ + 1) * 2), GI = new Uint16Array(NX * NZ * 6);
  for (let j = 0, p = 0, m = 0; j <= NZ; j++) { const t = j / NZ, q = t * (.16 + .84 * t); for (let i = 0; i <= NX; i++, p += 3) { const s = i / NX * 2 - 1, x = 20 + 720 * lerp(.42 * s + .58 * s * s * s, s, Math.sqrt(t)), z = -75 - (Math.sqrt(REACH * REACH - (x - 17) ** 2) - 75) * q, y = land(x, z), bare = gully.bare, k = 2.5, gx = (land(x + k, z) - land(x - k, z)) / (2 * k), gz = (land(x, z + k) - land(x, z - k)) / (2 * k), l = 1 / Math.hypot(gx, 1, gz);
    GP[p] = x; GP[p + 1] = y; GP[p + 2] = z; GN[p] = -gx * l; GN[p + 1] = l; GN[p + 2] = -gz * l; GM[m++] = clamp(bare + ss(Math.hypot(gx, gz), .55, 1) * .5 + ss(fbm(x / 58 + 70, z / 44), .62, .76) * .6, 0, 1); GM[m++] = fbm(x / 120 + 40, z / 90 + 12); } }
  for (let j = 0, p = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; GI[p++] = a; GI[p++] = a + 1; GI[p++] = b; GI[p++] = a + 1; GI[p++] = b + 1; GI[p++] = b; }
  // ---------- where things grow ----------
  // a tree nobody can see from the roof is not planted: compare its top with the steepest ground on the way to it
  const seen = (x, y, z) => { const n = 22; for (let i = 3; i < n; i++) { const t = i / n, h = EYE[1] + (y - EYE[1]) * t; if (land(lerp(EYE[0], x, t), Math.min(-75, lerp(EYE[2], z, t))) > h + 1.5) return false; } return true; };
  const far = [], shade = new Float32Array(MW * MH).fill(1), slots = {}; for (const f of a.far.slots) (slots[f[0]] ??= []).push(f[1]); const any = l => l[rnd() * l.length | 0];
  const blot = (x, z, r, k, dx = 0, dz = 0) => { const cx = (x - MX[0]) / MX[1] * MW, cz = (z - MZ[0]) / MZ[1] * MH, rx = r / MX[1] * MW, rz = r / MZ[1] * MH, ex = Math.abs(dx) / MX[1] * MW, ez = Math.abs(dz) / MZ[1] * MH, L = dx * dx + dz * dz || 1; for (let j = Math.max(0, cz - rz - ez | 0); j <= Math.min(MH - 1, cz + rz + ez + 1); j++) for (let i = Math.max(0, cx - rx - ex | 0); i <= Math.min(MW - 1, cx + rx + ex + 1); i++) { const px = (i + .5 - cx) / MW * MX[1], pz = (j + .5 - cz) / MH * MZ[1], t = clamp((px * dx + pz * dz) / L, 0, 1), f = ((px - dx * t) ** 2 + (pz - dz * t) ** 2) / (r * r); if (f < 1) shade[j * MW + i] *= 1 - k * (1 - f * f); } };
  // colours multiply the photographs; [red, green, blue] per kind, matched by eye to dry-season Potohar scrub
  const TINT = { phulai: [.44, .48, .34], sheesham: [.55, .43, .32], olive: [.31, .34, .46], scrubL: [.5, .56, .46], scrubM: [.55, .58, .45], scrubS: [.55, .58, .45], bushA: [.36, .36, .33], bushB: [.42, .4, .32], pine: [1.1, 1.2, .8], dry: [.6, .52, .42], grass: [.62, .52, .42] };
  const slope = (x, z) => { const k = 6, sl = (land(x + k, z) - land(x - k, z)) * sun.x + (land(x, z + k) - land(x, z - k)) * sun.z; return clamp(1 - sl / (2 * k * sun.y) * 1.1, .6, 1.3); };
  const photo = (kind, x, z, h, wide, sink, planes = 0, open = 1) => { const y = land(x, z) - sink * h, v = (.8 + rnd() * .42) * slope(x, z), w = (rnd() - .5) * .18, t = TINT[kind], c = [t[0] * v * (1 + w), t[1] * v, t[2] * v * (1 - w)], l = slots[kind]; if (!planes) far.push([any(l), x, y, z, h, wide, null, ...c, open]); else { const a0 = rnd() * 6.283, s0 = rnd() * l.length | 0; for (let i = 0; i < planes; i++) far.push([l[(s0 + i) % l.length], x, y, z, h, wide, a0 + i * Math.PI / planes, ...c, open]); } };
  const lx = -sun.x / sun.y, lz = -sun.z / sun.y, KIND = ['phulai', 'phulai', 'olive', 'sheesham', 'scrubL'];
  for (let z = -80; z > -1010;) { const step = 11.5 + (-z - 80) * .0052; for (let x = -690 + rnd() * step; x < 730; x += step) { const px = x + (rnd() - .5) * step * 1.1, pz = z - rnd() * step, d = -pz - 75, r = Math.hypot(px - 17, pz); if (r > 1000) continue;
      const w = fbm(px / 85 + 7, pz / 70 + 19), edge = 1 - ss(Math.abs(px - 20), 520, 700) * .6, c = rnd(); if (c > ss(w, .22, .44) * lerp(.62, 1, ss(d, 40, 300)) * edge) continue; const y = land(px, pz); if (gully.bare > .45) continue;
      const reg = noise(px / 120 + 50, pz / 120), kind = KIND[Math.min(4, (reg * .75 + rnd() * .5) * 4.4 | 0)], pine = d > 430 && y > 48 && rnd() < .16, h = pine ? 26 + rnd() * 12 : (10 + 13 * rnd() ** 1.4 + 4 * w) * (kind === 'scrubL' ? .72 : 1) * lerp(.85, 1.1, ss(d, 0, 250)), wide = .95 + rnd() * .35; if (!seen(px, y + h, pz)) continue; const dist = Math.hypot(px - 17, pz);
      if (pine) photo('pine', px, pz, h, 1.1 + rnd() * .4, .1); else if (dist < 165 && kind !== 'scrubL') put(kind, px, y - h * .03, pz, h, wide * 1.08); else photo(kind, px, pz, h * 1.08, wide * (kind === 'sheesham' ? 1.3 : 1.12), .05 + rnd() * .12, dist < 200 ? 3 : 0);
      blot(px, pz, h * .5 * wide, .4); blot(px + lx * h * .4, pz + lz * h * .4, h * .42 * wide, .72, lx * h * .4, lz * h * .4); } z -= step; }
  // undergrowth: thick near the edge of the wood, then only where it can be seen
  for (let i = 0, n = 0; i < 5200 && n < 1150; i++) { const d = 1 + 420 * rnd() ** 1.6, x = 20 + (rnd() * 2 - 1) * (190 + d * 1.15), z = -76 - d, h = 2.4 + rnd() * 4.6; if (fbm(x / 40 + 3, z / 40 + 90) < .41) continue; const y = land(x, z); if (gully.bare > .8 || !seen(x, y + h, z)) continue; const near = Math.hypot(x - 17, z) < 210; photo(any(['bushA', 'bushB', 'scrubM', 'scrubS', 'scrubS', 'bushB']), x, z, h, 1.05 + rnd() * .4, .06, near ? 3 : 0); blot(x + lx * h * .3, z + lz * h * .3, h * .75, .5); n++; }
  for (let i = 0, n = 0; i < 9000 && n < 2300; i++) { const d = rnd() < .22 ? -30 * rnd() : .5 + 170 * rnd() ** 1.9, x = 20 + (rnd() * 2 - 1) * (130 + Math.max(0, d) * 1.2), z = -76 - d; if (fbm(x / 26 + 33, z / 26) < .4) continue; land(x, z); if (gully.bare > .6) continue; const dry = rnd() < .07; photo(dry ? 'dry' : 'grass', x, z, (dry ? 1.4 : .8) + rnd() * 1., dry ? 1.1 : 1.15 + rnd() * .5, .05, 2, .9); n++; }
  const add = (o, k) => { o.renderOrder = k; o.frustumCulled = false; o.matrixAutoUpdate = false; group.add(o); }; add(photos(un, a.far, far, EYE), 1);
  // ---------- ground material ----------
  const px = new Uint8Array(MW * MH); for (let i = 0; i < px.length; i++) px[i] = 255 * Math.max(.12, shade[i]); const map = new T.DataTexture(px, MW, MH, T.RedFormat); map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(GP, 3)); gg.setAttribute('normal', new T.BufferAttribute(GN, 3)); gg.setAttribute('mask', new T.BufferAttribute(GM, 2)); gg.setIndex(new T.BufferAttribute(GI, 1));
  const [fg, fs, fd] = a.feet, tx = (l, f, q = 'p') => `texture(sc,vec3(${q}/${f.toFixed(2)},${l}.)).rgb`, nx = (l, f) => `(texture(sn,vec3(p/${f.toFixed(2)},${l}.)).xy*2.-1.)`;
  // scanned grass, dry grass and reddish soil, each read at two sizes so the pictures never line up into a pattern
  const land0 = new T.Mesh(gg, new T.ShaderMaterial({ uniforms: { ...un, shade: { value: map }, speck: { value: speckle() }, sc: { value: a.sc }, sn: { value: a.sn } }, vertexShader: 'attribute vec2 mask;varying vec3 n,w;varying vec2 m;void main(){n=normal;m=mask;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `precision highp sampler2DArray;uniform sampler2D shade,speck;uniform sampler2DArray sc,sn;varying vec3 n,w;varying vec2 m;${AIR}void main(){vec2 p=w.xz,q=mat2(.8,.6,-.6,.8)*p;vec2 s1=texture2D(speck,p/23.).rg,s2=texture2D(speck,q/97.).rg;float d=length(w-cameraPosition),near=smoothstep(170.,40.,d),big=s2.r*.6+s1.r*.4;
vec3 g=mix(${tx(0, fg * 4.3, 'q')},${tx(0, fg)},.35+.4*near),e0=mix(${tx(1, fs * 5.1, 'q')},${tx(1, fs)},.3+.5*near),dr=${tx(2, fd * 2.7, 'q')};float lg=dot(g,vec3(.3,.6,.1));
float soil=smoothstep(.40,.62,m.x+(big-.5)*.9+(.16-lg)*1.1),dry=smoothstep(.34,.66,m.y+(s2.g-.5)*.4+(s1.r-.5)*.5);
float scrub=smoothstep(.46,.6,s1.r*.55+s2.g*.45)*smoothstep(60.,320.,-p.y);vec3 c=mix(mix(g*vec3(.40,.42,.30),dr*vec3(.40,.37,.28),dry*.7)*(1.-.5*scrub)*(.8+.4*s1.g),e0*vec3(.72,.68,.66)*(.8+.45*big),soil);
vec2 r=mix(${nx(0, fg)},${nx(1, fs)},soil)*near;vec3 k=normalize(n+vec3(r.x,0.,-r.y)*.9+vec3(s2.r-.5,0.,s1.r-.5)*mix(.35,.24,soil));float o=p.y>-75.?1.:texture2D(shade,(p-vec2(${MX[0]}.,${MZ[0]}.))/vec2(${MX[1]}.,${MZ[1]}.)).r,s=min(o,shade4(w+vec3(0.,.3,0.)));if(p.y>-150.)s=mix(shade4(w+vec3(0.,.3,0.)),s,smoothstep(-105.,-150.,p.y));
gl_FragColor=vec4(haze(c*(sunlight()*max(dot(k,sun),0.)*s+skylight(k.y)*(.45+.55*o)),w)*gain,1.);}` })); add(land0, 5);
  { // the empty land between the forest and the garden walls, and the plots on both sides: rough grass, laid just over the model's plain ground
    const P = [], N = [], M = [], I = []; for (const [x0, z0, x1, z1] of [[-420, -76.5, 460, -43.9], [-420, -43.9, -.9, -5], [35.9, -43.9, 460, -5]]) { const nx = Math.ceil((x1 - x0) / 9), nz = Math.ceil((z1 - z0) / 9), e = P.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz); P.push(x, -3.58, z); N.push(0, 1, 0); M.push(clamp(ss(fbm(x / 30 + 70, z / 24), .5, .8) * .7, 0, 1), fbm(x / 60 + 40, z / 45 + 12)); if (i < nx && j < nz) { const a = e + j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('mask', new T.Float32BufferAttribute(M, 2)); g.setIndex(I); add(new T.Mesh(g, land0.material), 5); }
  // ---------- two faint Margalla ridges on the horizon ----------
  const RP = [], RC = [], RI = [], RN = 220; [[1105, 150, 0, 3], [1075, 88, 1, 47]].forEach(([r, top, k, o]) => { const e = RP.length / 3; for (let i = 0; i <= RN; i++) { const a = -Math.PI / 2 + (i / RN - .5) * 3.9, f = i / RN * 9, y = top * (.12 + .5 * noise(f * .8 + o, 1.5) + .3 * noise(f * 2.3 + o, 7.5) + .13 * noise(f * 5.3 + o, 3.5) + .035 * noise(f * 14 + o, 9.5)), end = ss(1 - Math.abs(i / RN * 2 - 1), 0, .35); for (const h of [-30 * end, y * end]) { RP.push(17 + Math.cos(a) * r, h, Math.sin(a) * r); RC.push(k); } if (i < RN) { const b = e + i * 2; RI.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } });
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(RP, 3)); rg.setAttribute('k', new T.Float32BufferAttribute(RC, 1)); rg.setIndex(RI);
  add(new T.Mesh(rg, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: un, vertexShader: 'attribute float k;varying vec3 w;varying float q;void main(){q=k;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 w;varying float q;${AIR}void main(){vec3 h=horizon(w.xz),far=mix(vec3(.82,.9,1.),vec3(.7,.8,.93),q);gl_FragColor=vec4(h*mix(vec3(.92,.96,1.),far,smoothstep(-10.,45.,w.y))*gain,1.);}` })), 6);
  }
  return { group, init, light: () => {}, update: t => { if (un) un.time.value = t; } }; // the hour of the day is shared with the neighbours
}
