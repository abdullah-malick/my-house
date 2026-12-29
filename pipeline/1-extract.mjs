// Runs the architect's own code, tags the parts that move, and writes every triangle to work/.
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url'; import { outward } from './repair.mjs';
const src = 'original', dst = 'work/model'; fs.rmSync(dst, { recursive: true, force: true }); fs.cpSync(fs.realpathSync(src), dst, { recursive: true });
fs.writeFileSync(dst + '/package.json', '{"type":"module"}');
const patch = (f, list) => { let s = fs.readFileSync(`${dst}/${f}`, 'utf8'); for (const [a, b] of list) { if (s.split(a).length !== 2) throw new Error(`patch must match once in ${f}: ${a.slice(0, 70)} (${s.split(a).length - 1})`); s = s.replace(a, () => b); } fs.writeFileSync(`${dst}/${f}`, s); };
for (const f of ['fix.js', 'kitchens.js', 'paint.js', 'clean.js', 'rooms.mjs']) fs.copyFileSync('pipeline/' + f, `${dst}/${f}`);
// swaps everything from one marker up to (not including) another one
const swap = (f, list) => { let s = fs.readFileSync(`${dst}/${f}`, 'utf8'); for (const [a, b, c] of list) { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0 || s.indexOf(a, i + 1) >= 0) throw new Error(`swap in ${f}: ${a.slice(0, 70)}`); s = s.slice(0, i) + c + s.slice(j); } fs.writeFileSync(`${dst}/${f}`, s); };
patch('kit.js', [
  // room side and outside of every wall get their own paint
  ["export function flush() {", "export function flush() { repaint(batch);"],
  // the walls of the middle terrace are outside walls
  ["[15.5, 44.4, 17.85, 58.6]", "[15.5, 49.6, 17.85, 58.6]"],
  // turned pieces keep crisp edges (a pot's rim is flat, its side is round), and tubes are closed at both ends
  ["if (ar < 0) pts = [...pts].reverse(); const geo = new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n); add(g, m, geo, mx);", `if (ar < 0) pts = [...pts].reverse(); const S = pts.slice(1).map((b, i) => { const a = pts[i], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l, l]; }), P = [], N = [], nr = (i, j) => { const a = S[i], b = S[j]; if (!b || a[0] * b[0] + a[1] * b[1] < .72) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; }; for (let i = 0; i < S.length; i++) { if (S[i][2] < 1e-6) continue; const a = pts[i], b = pts[i + 1], na = nr(i, i - 1), nb = nr(i, i + 1); for (let k = 0; k < n; k++) { const c = [k, (k + 1) % n].map(q => [Math.sin(q / n * Math.PI * 2), Math.cos(q / n * Math.PI * 2)]), v = (p, w, q) => { P.push(p[0] * c[q][0], p[1], p[0] * c[q][1]); N.push(w[0] * c[q][0], w[1], w[0] * c[q][1]); }; if (a[0] > 1e-6) { v(a, na, 0); v(a, na, 1); v(b, nb, 0); } if (b[0] > 1e-6) { v(a, na, 1); v(b, nb, 1); v(b, nb, 0); } } } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); add(g, m, geo, mx);`],
  ["add(g, m, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, 8));", `const geo = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, 8); add(g, m, geo); if (/^(leaf|bark)/.test(m)) return; const Q = geo.attributes.position, V = i => [Q.getX(i), Q.getY(i), Q.getZ(i)]; for (const [o, k, s] of [[0, 1, 1], [n * 9, n - 1, -1]]) { const p = Array.from({ length: 8 }, (_, i) => V(o + i)), mid = l => [0, 1, 2].map(j => l.reduce((t, v) => t + v[j], 0) / 8), c = mid(p), d = mid(Array.from({ length: 8 }, (_, i) => V(k * 9 + i))), w = c.map((v, j) => v - d[j]), l = Math.hypot(...w) || 1, N = w.map(v => v / l); for (let i = 1; i < 7; i++) s > 0 ? tri(g, m, p[0], p[i], p[i + 1], N, N, N) : tri(g, m, p[0], p[i + 1], p[i], N, N, N); }`],
  // full height glass slides: the odd panes tuck behind their neighbours. Ordinary windows slide too, and small single panes tilt out
  ["for (let i = 0; i < n; i++) { // each sash slightly", "const slide = sill <= .05 && !o.bare && !o.fixed && n > 1, wid = OPEN.length; if (slide) OPEN.push({ type: 'slide', g, alongX, s0, W, n, c, y0: a, y1: b, move: [] }); const wv = !slide && !o.fixed && (sill > .05 || o.bare);\n  for (let i = 0; i < n; i++) { // each sash slightly"],
  ["Q = (m, p0, q0, p1, q1, d) => alongX ? box(g, m, p0", "to = !slide ? 0 : n === 4 ? (i === 1 ? -1 : i === 2 ? 1 : 0) : i % 2 === 0 ? 0 : i < n / 2 || i === n - 1 ? -1 : 1, gs = to ? g + (g.includes(':') ? '.' : ':base.') + 'o' + wid + '_' + i : wv && (n === 1 || i % 2) ? pane(g, alongX, n === 1, s0, L, c, a, b, W, z0, x0) : g, Q = (m, p0, q0, p1, q1, d) => alongX ? box(gs, m, p0"],
  [": box(g, m, c + off - d, q0, p0, c + off + d, q1, p1);\n", ": box(gs, m, c + off - d, q0, p0, c + off + d, q1, p1); if (to) OPEN[wid].move.push([i, to]);\n"],
  ["export function win(", `export const OPEN = [], FX = [], SW = [], ACT = [], BOD = [];
const pane = (g, ax, one, s0, L, c, a, b, W) => { const G5 = g.split(':')[0], m = s0 + L / 2, inA = ax ? indoors(G5, m, c + 1.2) : indoors(G5, c + 1.2, m), d = inA ? -1 : 1; SW.push({ g, name: 'window', snd: 'slide', t0: 0 }); FX.push(one ? { sw: SW.length - 1, k: 'turn', ax: ax ? [1, 0, 0] : [0, 0, 1], p: ax ? [0, b - .1, c] : [c, b - .1, 0], a0: 0, a1: (ax ? -d : d) * .5 } : { sw: SW.length - 1, k: 'slide', v: ax ? [1, 0, 0] : [0, 0, 1], a0: 0, a1: -(W - .12) }); return g + (g.includes(':') ? '.' : ':base.') + 'f' + (FX.length - 1); };
export function win(`],
  ["  const leaf = (h, dir, len) => {", "  const did = OPEN.length; OPEN.push({ type: 'door', g, alongX, s0, s1, c, y0: F, y1, deg, kind: o.jali ? 'jali' : 'door', leaves: [] });\n  const leaf = (h, dir, len) => { const g0 = g; g = g0 + (g0.includes(':') ? '.' : ':base.') + 'o' + did + '_' + OPEN[did].leaves.length; try { leaf2(h, dir, len); } finally { g = g0; } };\n  const leaf2 = (h, dir, len) => {"],
  ["H = head - j - .05;", "H = head - j - .05; OPEN[did].leaves.push({ hx, hz, len, open: ry, shut: Math.atan2(alongX ? 0 : -dir, alongX ? dir : 0), full: Math.atan2(-(alongX ? Math.sin(1.5) * side : Math.cos(1.5) * dir), alongX ? Math.cos(1.5) * dir : Math.sin(1.5) * side) });"],
  ["for (const [x0, z0, x1, z1] of list) { if (f) box(", "for (const [x0, z0, x1, z1] of list) { BOD.push({ g, w: 1, b: [x0, y0, z0, x1, y1, z1] }); if (f) box("],
]);
// furniture: the kit's own cupboards step aside for the hollow ones
{ let s = fs.readFileSync(dst + '/furniture.js', 'utf8'); for (const n of ['tall', 'counter', 'fridge', 'side']) { if (!s.includes(`export function ${n}(`)) throw new Error(n); s = s.replace(`export function ${n}(`, `function old_${n}(`); } s = s.replace("from './kit.js';", "from './kit.js';\nimport { ACT } from './kit.js'; import { tall, counter, fridge, side, vanityDoors, part, sw } from './fix.js'; export { tall, counter, fridge, side };"); fs.writeFileSync(dst + '/furniture.js', s); }
const seat = (n, h, z) => `ACT.push({ k: 'sit', g, p: [x, F, z], ry, h: ${h}, z: ${z}, name: '${n}' }); `;
patch('furniture.js', [
  ["  const D = o.d || 2.9, m = at(x, F, z, ry), n = o.n", "  ACT.push({ k: 'sit', g, p: [x, F, z], ry, h: 1.5, z: 1.5, x: -W / 4 + .3, w: W, d: o.d || 2.9, name: 'sofa' });\n  const D = o.d || 2.9, m = at(x, F, z, ry), n = o.n"],
  ["  const m = at(x, F, z, ry), P = (c, ...a) => pad(g, c, ...a, m, .34, .26)", "  " + seat('chair', 1.5, 0) + "\n  const m = at(x, F, z, ry), P = (c, ...a) => pad(g, c, ...a, m, .34, .26)"],
  ["  const m = at(x, F, z, ry), B = (w, h, d, a, b, c, rx = 0) => bx(g, 'walnut'", "  " + seat('chair', 1.6, 0) + "\n  const m = at(x, F, z, ry), B = (w, h, d, a, b, c, rx = 0) => bx(g, 'walnut'"],
  ["  B('oak', W + .34, .75, L + .3, 0, .62", "  ACT.push({ k: 'lie', g, p: [cx, F, cz], ry, W, L });\n  B('oak', W + .34, .75, L + .3, 0, .62"],
  ["  B('walnut', w - .04, 1.3, dp - .06, 0, 1.395, dp / 2);", "  vanityDoors(g, m, w, dp); ACT.push({ k: 'tap', g, p: new T.Vector3(0, 3.36, .64).applyMatrix4(m).toArray(), y: F + 2.12 });"],
  ["const n = Math.round(w / 1.2); for (let i = 0; i < n; i++) { const a = -w / 2 + w * (i + .5) / n;", "for (let i = 0; i < 0; i++) { const n = 1, a = 0;"],
  ["  const t = .05, y = F + 3.012;", "  { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = x1 - x0 > z1 - z0; ACT.push({ k: 'tap', g, p: [tx + Math.sign(cx - tx) * (h ? 0 : .62), F + 4.02, tz + Math.sign(cz - tz) * (h ? .62 : 0)], y: F + 3.03 }); }\n  const t = .05, y = F + 3.012;"],
  ["export function hob(g, x0, z0, x1, z1, F) {", "export function hob(g, x0, z0, x1, z1, F) { ACT.push({ k: 'hob', g, b: [x0, F + 2.95, z0, x1, F + 3.4, z1], p: [.24, .76].flatMap(u => [.28, .74].map(v => [x0 + (x1 - x0) * u, F + 3.12, z0 + (z1 - z0) * v])) });"],
  ["  tube(g, 'brass', [[wx, F + 3.3, wz]", "  ACT.push({ k: 'shower', g, p: [wx + dx * 1.1, F + 6.78, wz + dz * 1.1], w: [wx, wz], y: F + .06 });\n  tube(g, 'brass', [[wx, F + 3.3, wz]"],
  ["  lathe(g, 'white', [[0, 1.42], [.5, 1.44]", "  ACT.push({ k: 'flush', g, p: new T.Vector3(0, 2.72, .3).applyMatrix4(m).toArray() }); const hp = new T.Vector3(0, 1.4, .6).applyMatrix4(m).toArray(), ha = new T.Vector3(1, 0, 0).transformDirection(m).toArray();\n  lathe(part(g, sw(g, { name: 'toilet lid', snd: 'cupboard' }), { k: 'turn', ax: ha, p: hp, a0: 0, a1: -1.5 }), 'white', [[0, 1.42], [.5, 1.44]"],
  ["  const L = 15.2, W = 5.85, m = at(x, 1, z - L / 2)", "  ACT.push({ k: 'car', g, p: [x, 1, z - 15.2 / 2] });\n  const L = 15.2, W = 5.85, m = at(x, 1, z - L / 2)"],
]);
const dish = ["M = mul(m, at(s * W / 2, 0, D, s < 0 ? -1.78 : Math.PI + 1.78)), q = B(g, M);", "M = mul(m, at(s * W / 2, 0, D, s < 0 ? -1.78 : Math.PI + 1.78)), q = B(part(g, sw(g, { name: 'cupboard', snd: 'cupboard', t0: 1 }), { k: 'turn', p: on(m, [s * W / 2, 0, D]), a0: -s * 1.74 * -1 * -1, a1: 0 }), M);"];
patch('more.js', [
  ["import { T, rnd,", "import { sw, part, hutchDoors, leaf, drawer } from './fix.js';\nimport { ACT } from './kit.js';\nimport { T, rnd,"],
  ["for (const [a, e] of spans) { const L = e - a", "const g0 = g; let si = 0; for (const [a, e] of spans) { const k = si++, mid = (r0 + r1) / 2, left = k === 0; g = g0 === 'ff:t8' ? g0 + '.curtain' + k : part(g0, k ? CS : (CS = sw(g0, { name: 'curtains', snd: 'curtain', t0: 1, cur: 1 })), { k: 'cloth', axis, p: left ? a : e, wide: (left ? mid + .12 - a : e - mid + .12) / (e - a), a0: 0, a1: 1 }); const L = e - a"],
  ["export function drapes(", "let CS = 0;\nexport function drapes("],
  ["new T.SphereGeometry(.19, 14, 10), mul(m, at(s * .74", "new T.SphereGeometry(.186, 14, 10), mul(m, at(s * .74"],
  ["b(H, W, 2.6, 1.5, 0, 1.58, .75); b('dark'", "hutchDoors(g, m, W); b('dark'"],
  ["const n = 4, w = W / n;\n  for (let i = 0; i < n; i++) { const x = -W / 2 + w * (i + .5);", "const n = 4, w = W / n;\n  for (let i = 0; i < 0; i++) { const x = 0;"],
  ["const x = q * (W / 2 - s / 2); b(H, s, y1 - 3, .06", "const x = q * (W / 2 - s / 2), gd = part(g, sw(g, { name: 'glass door', snd: 'cupboard' }), { k: 'turn', p: on(m, [x + q * s / 2, 0, 1.12]), a0: 0, a1: q * 1.75 }), e = B(gd, m); b(H, s, y1 - 3, .06"],
  ["b(H, .2, y1 - 3.1, .07, x + k", "e(H, .2, y1 - 3.1, .07, x + k"], ["b(H, s - .1, .24, .07, x, 3.14", "e(H, s - .1, .24, .07, x, 3.14"], ["b(H, s - .1, .24, .07, x, y1 - .16", "e(H, s - .1, .24, .07, x, y1 - .16"], ["b(H, .05, y1 - 3.4, .05, x,", "e(H, .05, y1 - 3.4, .05, x,"], ["b(H, s - .3, .05, .05, x, y, 1.13); b('glass', s - .3", "e(H, s - .3, .05, .05, x, y, 1.13); e('glass', s - .3"], ["add(g, 'brass', new T.SphereGeometry(.055, 12, 10)", "add(gd, 'brass', new T.SphereGeometry(.055, 12, 10)"],
  dish,
  // pulled out drawers slide back in
  ["b('oak', W - .04, .75, .07, 0, 2.47, .035); b('brass', .56, .05, .08, 0, 2.72, .1);", "drawer(g, mul(m, at(0, 0, -D)), -W / 2 + .06, W / 2 - .06, 2.1, 2.84, D, D, 'drawer', p => { const t = B(p, m); t('oak', W - .04, .75, .07, 0, 2.47, .035); t('brass', .56, .05, .08, 0, 2.72, .1); }, { kind: 'cut' });"],
  ["const z = o; for (let i = 0; i < 4; i++) b('oak', W - .06, h / 4 - .055", "const z = o; const g0 = g; g = part(g0, sw(g0, { name: 'vegetable drawer', snd: 'drawer', t0: 1 }), { k: 'slide', v: new T.Vector3(0, 0, 1).transformDirection(m).toArray(), a0: -o + .01, a1: 0 }); const b = B(g, m); for (let i = 0; i < 4; i++) b('oak', W - .06, h / 4 - .055"],
  ["b('honey', .04, .4, 1.45, 0, y + .24, z - .74); });", "b('honey', .04, .4, 1.45, 0, y + .24, z - .74); g = g0; });"],
  ["bx(g, 'white', 1.5, .07, 1.2, mul(m, at(0, 2.82, .5, 0, -1.25), at(0, 0, .6))); bx(g, 'screen', 1.1, .02, .8,", "ACT.push({ k: 'washer', g, b: on(m, [0, 1.4, .95]) }); const lid = part(g, sw(g, { name: 'washing machine lid', snd: 'cupboard', t0: 1 }), { k: 'turn', ax: new T.Vector3(1, 0, 0).transformDirection(m).toArray(), p: on(m, [0, 2.86, .5]), a0: 1.25, a1: 0 }); bx(lid, 'white', 1.5, .07, 1.2, mul(m, at(0, 2.82, .5, 0, -1.25), at(0, 0, .6))); bx(lid, 'screen', 1.1, .02, .8,"],
  ["X('oak', x1 - .07, y0, za + .1, x1, y1, zb - .06); X('brass', x1, y1 - .14, (za + zb) / 2 - .3, x1 + .07, y1 - .09, (za + zb) / 2 + .3); }", "drawer(g, at(x0, F, (za + zb) / 2, PI / 2), -(zb - za) / 2 + .1, (zb - za) / 2 - .1, y0, y1, x1 - x0 - .07, x1 - x0 - .07, 'shoe drawer', p => { box(p, 'oak', x1 - .07, F + y0, za + .1, x1, F + y1, zb - .06); box(p, 'brass', x1, F + y1 - .14, (za + zb) / 2 - .3, x1 + .07, F + y1 - .09, (za + zb) / 2 + .3); }, { kind: 'box', row: y0 > .9 ? 0 : 1 }); }"],
  ["door = (m) => { const b = B(g, m);", "door = (m, h, a0, a1, t0) => { const b = B(part(g, sw(g, { name: 'wardrobe', snd: 'cupboard', t0 }), { k: 'turn', p: h, a0, a1 }), m);"],
  ["door(at(x1, F, zb + .04, -PI / 2)); door(at(x1, F, zc - .02, .12));", "door(at(x1, F, zb + .04, -PI / 2), [x1, F, zb + .04], 0, 1.7, 0); door(at(x1, F, zc - .02, .12), [x1, F, zc - .02], PI / 2 - .12, 0, 1);"],
  ["door = (x, s, a) => { const M = mul(m, at(x, 0, D + .04, s < 0 ? -a : PI + a)), q = B(g, M);", "door = (x, s, a) => { const M = mul(m, at(x, 0, D + .04, s < 0 ? -a : PI + a)), q = B(part(g, sw(g, { name: 'cupboard', snd: 'cupboard', t0: a ? 1 : 0 }), { k: 'turn', p: on(m, [x, 0, D + .04]), a0: a ? -a : 0, a1: a ? 0 : -1.75 }), M);"],
  ["door(-W / 2, -1, 0); door(W / 2 - w, 1, 1.75);", "door(-W / 2, -1, 0); door(W / 2, 1, 1.75);"],
  ["export function curveChair(g, x, z, F, ry, c = 'fmoss') {", "export function curveChair(g, x, z, F, ry, c = 'fmoss') { " + seat('chair', 1.6, 0)],
]);
// the three kitchens are set out again in kitchens.js
swap('house.js', [
  ["f.counter(g, 18.5, 20.3, 28.76, 22.3, F, 's');", "\n  f.fridge(a, 17.85", "groundKitchen(b, F);"],
  ["f.fridge(b, 18.55, 30.75,", "\n  // built in wardrobes drawn in the plan", ""],
  ["f.counter(g, 29.5, 14.95, 31.25, 25.3, 2, 'e', 'timber');", "\n  // entry steps, columns", "outdoorKitchen(b, 2);"],
  ["f.tall(b, 20.62, 30.8, 22.1, 32.4,", "win(b, 20.9, 42.82, 30.45, 43.44,", "upperKitchen(b, F, T1);\n  "],
  ["f.tall(b, 20.64, 41.65, 24.4, 42.82,", "\n  for (const [x0, z0, x1, z1] of [[30.25, 31,", ""],
]);
// ---------- front wall: her own wall comes back, one stone coping on top instead of two different ones ----------
patch('house.js', [["q('glass', -.58, .3, .58, 7.75, .03);", "q('glass', -.6, .27, .6, 7.78, .03);"]]);
patch('house.js', [
  ["box(w, 'ext', a, 0, 89.5, b, 7, 90); box(w, 'cope', a, 7, 89.42, b, 7.18, 90.08); }", "box(w, 'ext', a, -.6, 89.5, b, 7.17, 90); }"],
  ["box(g, 'ext', x, -.6, 0, x + .5, 7, 90); box(g, 'cope', x - .08, 7, 0, x + .58, 7.18, 90); }", "box(g, 'ext', x, -.6, 0, x + .5, 7.17, 90); }"],
  ["[[-.2, 10.9], [16.7, 19.9], [33.7, 35.2]]", "[[-.2, 10.9], [16.1, 19.9], [33.7, 35.2]]"],
  ["box(b, 'cope', .5, 7.0, -.08, 34.5, 7.25, .58);", "box(b, 'ext', .5, 7, 0, 34.5, 7.21, .5);"],
]);
// ---------- things that hung in the air ----------
patch('furniture.js', [
  ["add(g, 'mirror', new T.CylinderGeometry(1, 1, .04, 48), mul(m, at(0, 5.1, .1, 0, Math.PI / 2))); add(g, 'brass', new T.TorusGeometry(1, .035, 8, 48), mul(m, at(0, 5.1, .11)));", "add(g, 'mirror', new T.CylinderGeometry(1, 1, .04, 48), mul(m, at(0, 5.1, .02, 0, Math.PI / 2))); add(g, 'brass', new T.TorusGeometry(1, .035, 8, 48), mul(m, at(0, 5.1, .035)));"],
  ["B('brass', .1, .3, .12, s * 1.28, 5.1, .08);", "B('brass', .1, .3, .14, s * 1.28, 5.1, .07);"],
  ["pad(g, col, -.95, 1.35, -1.15, .95, 2.75, -.7, mul(m, at(0, .12, -.05, 0, -.16)), .4, .3);", "pad(g, col, -.95, 1.2, -1.15, .95, 2.75, -.7, mul(m, at(0, .12, -.05, 0, -.16)), .4, .3);"],
  ["[.06, .92]], at(x, y, z)); lathe(g, 'lamp', [[0, .1]", "[.06, .92], [0, .92]], at(x, y, z)); lathe(g, 'lamp', [[0, .1]"], ["cyl(g, 'black', x, y + .9, z, .02, top, .02, 6);", "cyl(g, 'black', x, y + .5, z, .02, top + .4, .02, 6);"],
  ["pad(g, paint, s * (W / 2 + .2) - .28, 2.95,", "bx(g, 'black', .55, .09, .14, mul(m, at(s * (W / 2 - .12), 3.02, 5.08))); pad(g, paint, s * (W / 2 + .2) - .28, 2.95,"],
]);
patch('house.js', [
  ["tube(b, 'brass', [[8.5, F + 6.4, 57], [8.5, F + 6.4, 60.4]], .04, 4);", "tube(b, 'brass', [[8.5, F + 6.4, 57], [8.5, F + 6.4, 60.4]], .04, 4); for (const z of [57.15, 60.25]) box(b, 'brass', 8.47, F + 6.37, z - .03, 8.82, F + 6.43, z + .03);"],
  ["B('dark', 5.9, .14, .14, 0, 23.05, -.05); }", "B('dark', 5.9, .14, .14, 0, 23.05, -.05); for (const x of [-2.55, 2.55]) B('dark', .07, 2.22, .07, x, 24.18, -.05); }"],
  ["[.1, .75], [.05, .8], [0, .8]], at(19.1, F + 2.5, c - .5));", "[.1, .75], [.05, .8], [0, .8]], at(19.1, F + 2.5, c - .5)); cyl(t, 'brass', 19.1, F + 3.28, c - .5, .022, .5, .022, 10); box(t, 'brass', 18.79, F + 3.72, c - .515, 19.41, F + 3.745, c - .485);"],
  ["at(w + .05 * s, F + 4.7, c, 0, 0, Math.PI / 2)); add(g, 'brass', new T.TorusGeometry(1.15, .035, 8, 48), at(w + .08 * s,", "at(w + .02 * s, F + 4.7, c, 0, 0, Math.PI / 2)); add(g, 'brass', new T.TorusGeometry(1.15, .035, 8, 48), at(w + .045 * s,"], ["at(w + .25 * s, F + 4.9, z));", "at(w + .14 * s, F + 4.9, z));"],
  // the two roof doors stood 14 cm deep in the roof tiles; the front bath door ran into the shelf behind it
  ["door(g, 15.52, 33.6, 16.27, 36.7, Y, 7, 35, 'b', -1, 80); door(g, 9, 39.2, 9.6, 42.2, Y, 7, 35, 'a', 1, 70);", "door(g, 15.52, 33.6, 16.27, 36.7, Y + .45, 6.75, 35, 'b', -1, 80); door(g, 9, 39.2, 9.6, 42.2, Y + .45, 6.75, 35, 'a', 1, 70);"],
  ["door(b, 16.02, 63.8, 16.34, 66.45, F, 7.5, T1, 'a', -1, 84);", "door(b, 16.02, 63.8, 16.34, 66.45, F, 7.5, T1, 'a', -1, 74);"],
  ["cyl(b, 'dark', 6.9, y - .3, z, .16, .3, .16, 18);", "cyl(b, 'dark', 6.9, y - .3, z, .16, z < 56 ? .6 : 1, .16, 18);"],
  ["split(b, 4.38, F + 9.05,", "split(b, 4.23, F + 9.05,"],
  ["pad(b, 'fmust', 10.08, F + 3.7, 37.9, 10.48, F + 5.5, 38.9, 0, .5, .4); pad(b, 'timber', 10.08, F + 4.2, 40.7, 10.46, F + 5.4, 41.7, 0, .4, .4);", "pad(b, 'fmust', 10.07, F + 3.86, 37.7, 10.47, F + 5.7, 38.7, 0, .5, .4); pad(b, 'timber', 10.07, F + 4.5, 40.9, 10.45, F + 5.7, 41.9, 0, .4, .4);"],
  ["box(b, 'brass', 9.14, 18.6, 43.75, 9.21, 19.2, 44.35);", "box(b, 'brass', 9.14, 18.6, 43.75, 9.26, 19.2, 44.35);"],
  ["box(g, 'black', 15.34, F + 7.72, 32.5, 15.44, F + 7.86, 41);", "box(g, 'black', 15.34, F + 7.6, 32.5, 15.53, F + 7.86, 41);"],
  ["spots('ff', T1 - .1,", "spots('ff', T1 - .04,"], ["ac(w, 13.2, 26.5, 63.8);", "ac(w, 13.2, 26.3, 63.8);"],
  ["W(x0 + D - .2, .14, z1 - D + .14, X - .12, .4, z1 - .12);", "W(x0 + D - .2, .14, z1 - D + .14, X - .12, .4, z1 - .12); for (const [a, e] of [[x0 + .25, z0 + .25], [x0 + D - .5, z0 + .25], [x0 + .25, z1 - .5], [X - .5, z1 - .5], [X - .5, z1 - D + .3]]) W(a, 0, e, a + .25, .16, e + .25);"],
]);
patch('more.js', [["cyl(g, 'brass', x, F + 1.8, z, .03, 2.1, .03, 10);", "cyl(g, 'brass', x, F + 1.8, z, .03, 2.66, .03, 10); bx(g, 'brass', 1.08, .03, .03, at(x, F + 4.44, z));"], ["at(0, sp + r - .14, .6)));", "at(0, sp + r - .03, .6)));"]]);
// ---------- middle terrace: open to the sky ----------
const HX = 16.18, HZ0 = 43.44, HZ1 = 49.49; // the hole in the roof
patch('house.js', [
  // no stub wall, no lights that hung from the old ceiling
  ["[27.12, 46.51, 27.45, 49.49], ", ""], [", [20, 46.5], [26, 46.5]", ""],
  // roof slab and roof tiles run on without grooves between the parts, and stop at the hole
  ["for (const r of [[9.3, 37.6, 31.36, 37.94], [9.3, 43.27, 31.36, 43.61], [9.3, 71.79, 22.68, 72.13]]) box(g, 'ext', r[0], y + .05, r[1], r[2], Y, r[3]);", ""],
  ["for (const r of [[3.52, 3.58, 31.42, 37.77], [9.25, 37.77, 31.42, 43.44], [9.2, 43.44, 31.42, 71.96], [8.76, 71.96, 22.74, 83.76]]) { box(g, 'int', r[0] + .06, y, r[1] + .06, r[2] - .06, Y, r[3] - .06); box(g, 'rooftile', r[0] + .4, Y, r[1] + .4, r[2] - .4, Y + .45, r[3] - .3); }",
    `for (const r of [[3.58, 3.64, 31.36, 37.71], [9.31, 37.71, 31.36, 43.3], [9.26, 43.3, 16, 49.6], [9.26, 49.6, 31.36, 71.9], [8.82, 71.9, 22.68, 83.7]]) box(g, 'int', r[0], y, r[1], r[2], Y, r[3]);
  for (const r of [[3.92, 3.98, 31.02, 37.47], [9.3, 37.47, 31.02, 43.04], [9.6, 43.04, 15.78, 49.89], [9.6, 49.89, 31.02, 57.23], [9.16, 57.23, 31.02, 71.56], [9.16, 71.56, 22.34, 83.46]]) box(g, 'rooftile', r[0], Y, r[1], r[2], Y + .45, r[3]);`],
  // parapet round the hole, in her size. On the east side it stops at the hole
  ["[30.97, 4.03, 31.42, 71.96], [3.52, 4.03, 3.97, 43.44]", `[30.97, 4.03, 31.42, ${HZ0}], [30.97, ${HZ1}, 31.42, 71.96], [${HX - .45}, ${HZ0 - .45}, 30.97, ${HZ0}], [${HX - .45}, ${HZ1}, 30.97, ${HZ1 + .45}], [${HX - .45}, ${HZ0}, ${HX}, ${HZ1}], [3.52, 4.03, 3.97, 43.44]`],
  // one long planter, bench and pavement from wall to wall
  ["f.planter(b, 17.2, 13.55, 43.46, 30.7, 44.46, 2.9,", "f.planter(b, 16.2, 13.55, 43.44, 30.95, 44.46, 2.9,"],
  ["box(b, 'ext', 18.1, 13.55, 47.9, 27, 14.75, 49.46); box(b, 'oak', 18.05, 14.75, 47.8, 27.05, 14.9, 49.46); for (let i = 0; i < 3; i++) pad(b, 'fsand', 18.15 + i * 2.97, 14.9, 47.9, 21.05 + i * 2.97, 15.25, 49.35, 0, .2, .1);", "box(b, 'ext', 18.1, 13.55, 47.9, 27.42, 14.75, 49.49); box(b, 'oak', 18.05, 14.75, 47.8, 27.42, 14.9, 49.49); for (let i = 0; i < 3; i++) pad(b, 'fsand', 18.12 + i * 3.09, 14.9, 47.88, 21.18 + i * 3.09, 15.25, 49.45, 0, .2, .1); ACT.push({ k: 'sit', g: b, p: [22.75, 13.55, 49.49], ry: Math.PI, h: 1.7, z: .85, w: 9.2, d: 1.6, name: 'bench' });"],
  ["box(b, 'timber', 31.1, 17.18, z, 31.25, 22.4, z + .17);", "box(b, 'timber', 31.1, 17.18, z, 31.25, 22.4, z + .17); box(b, 'timber', 31.12, 22.36, 43.44, 31.23, 22.5, 49.49);"],
  ["box(b, 'gravel', 16.4, 13.55, 44.5, 30.9, 13.63, 45.35);", "box(b, 'gravel', 16.3, 13.55, 44.46, 30.95, 13.63, 45.35);"], ["[24.6, 46.7], [26.4, 46.5]]) box(b, 'stone'", "[24.6, 46.7], [26.4, 46.5], [28.3, 46.55]]) box(b, 'stone'"],
  // washing machine between two low walls at the end of the bench, a low cupboard for cleaning things beside it instead of the one overhead
  ["box(b, 'ext', 27.45, 13.55, 49.2, 30.95, 16.4, 49.49); for (const x of [27.45, 29.5, 30.72]) box(b, 'ext', x, 13.55, 47.3, x + .22, 16.4, 49.49); box(b, 'cope', 27.4, 16.4, 47.2, 27.72, 16.55, 49.49); box(b, 'cope', 29.45, 16.4, 47.2, 30.95, 16.55, 49.49); M.topWasher(b, at(28.6, 13.55, 49.18, Math.PI)); M.laundryTop(b, at(29.2, 18.6, 49.49, Math.PI), 3.45, 3.3); for (const y of [14.4, 15.4]) box(b, 'cope', 29.72, y, 47.5, 30.72, y + .1, 49.2);",
    "for (const x of [27.42, 29.56, 30.77]) box(b, 'ext', x, 13.55, 47.3, x + .2, 16.4, 49.49); box(b, 'ext', 27.62, 13.55, 49.3, 30.77, 16.4, 49.49); box(b, 'cope', 27.4, 16.4, 47.2, 27.66, 16.55, 49.49); box(b, 'cope', 27.66, 16.4, 49.26, 29.52, 16.55, 49.49); box(b, 'cope', 29.52, 16.4, 47.2, 30.97, 16.55, 49.49); M.topWasher(b, at(28.59, 13.55, 49.27, Math.PI)); f.tall(b, 29.76, 47.42, 30.77, 49.3, 13.55, 2.85, 'n', 'timber', { n: 1, kind: 'mix' });"],
  ["'Thin slats on the open side to keep the kitchen light, planter, bench. Cupboards above the washing machine for cleaning things.'", "'Open to the sky. Thin slats on the open side keep the kitchen light. Planter, bench, and a low cupboard for cleaning things beside the washing machine.'"],
  // corner wardrobes: the doors stop where the next one starts. Shoe drawers sit under their doors instead of in front of them
  ["f.tall(g, 16.72, 14.3, 18.7, 19.95, F, 8.5, 'e'); f.tall(g, 18.75, 18.35, 21.75, 19.95, F, 8.5, 'n'); f.tall(g, 16.21, 45.8, 18.2, 52.25, F, 8.5, 'e'); f.tall(g, 18.25, 50.65, 21.75, 52.25, F, 8.5, 'n');", "f.tall(g, 16.72, 14.3, 18.7, 19.98, F, 8.5, 'e', 'oak', { free: [14.3, 18.08], see: [14.3, 18.27], n: 2, shoe: [14.3, 16.2] }); f.tall(g, 18.7, 18.35, 21.77, 19.98, F, 8.5, 'n', 'oak', { free: [18.95, 21.77], see: [18.78, 21.77], n: 2 }); f.tall(g, 16.21, 45.75, 18.2, 52.28, F, 8.5, 'e', 'oak', { free: [45.75, 50.38], see: [45.75, 50.57], n: 3, shoe: [45.8, 48.8] }); f.tall(g, 18.2, 50.65, 21.77, 52.28, F, 8.5, 'n', 'oak', { free: [18.45, 21.77], see: [18.28, 21.77], n: 2 });"],
  ["f.tall(g, 18.52, 50.2, 24, 52.1, F, 8.5, 's'); f.tall(g, 18.52, 52.15, 20.5, 55.05, F, 8.5, 'e');", "f.tall(g, 18.52, 50.19, 24.01, 52.1, F, 8.5, 's', 'oak', { free: [20.75, 24.01], see: [20.58, 24.01], n: 2, shoe: [20.75, 22.4] }); f.tall(g, 18.52, 52.1, 20.5, 55.08, F, 8.5, 'e', 'oak', { free: [52.35, 55.08], see: [52.18, 55.08], n: 2 });"],
  ["f.tall(g, 16.2, 30.8, 20.25, 32.8, F, 8.5, 's');", "f.tall(g, 16.18, 30.78, 20.3, 32.8, F, 8.5, 's', 'oak', { free: [16.18, 18.7], n: 2 });"], ["f.tall(g, 16.2, 40.85, 20.25, 42.8, F, 8.5, 'n');", "f.tall(g, 16.18, 40.85, 20.3, 42.82, F, 8.5, 'n', 'oak', { free: [16.18, 18.68], see: [16.18, 18.87], n: 2 });"],
  ["f.tall(g, 7.3, 24.05, 9.25, 28.3, F, 8.5, 'w');", "f.tall(g, 7.3, 24.03, 9.25, 28.33, F, 8.5, 'w', 'oak', { n: 4, shoe: [24.9, 27.4] });"], ["f.tall(b, 16.25, 53, 21.75, 54.95, F, 8.5, 's');", "f.tall(b, 16.21, 52.98, 21.77, 54.95, F, 8.5, 's', 'oak', { n: 5, shoe: [16.8, 19.6] });"],
  ["shoePull(b, 18.72, 15.6, F, 2.2, Math.PI / 2); shoePull(b, 18.22, 47.4, F, 2.2, Math.PI / 2); shoePull(b, 18.1, 54.97, F, 2.2, 0);", ""], ["shoePull(b, 21.7, 52.12, F, 1.8, 0); shoePull(b, 7.28, 26, F, 2.2, -Math.PI / 2);", ""],
  ["import * as f from './furniture.js';", "import * as f from './furniture.js'; import { groundKitchen, outdoorKitchen, upperKitchen } from './kitchens.js';"],
]);
patch('house.js', [
  ["import * as M from './more.js';", "import * as M from './more.js'; import { drawers, benchDrawer, part, sw, leaf, room, shell } from './fix.js'; import { FX, SW, ACT } from './kit.js';"],
  ["M.chandelier('ff:' + t,", "M.chandelier('ff:' + t + '.chandelier',"],
  ["M.floorLamp(b,", "M.floorLamp(b + '.floorlamp',"],
  ["M.globes(b,", "M.globes(b + '.globes',"],
  ["lathe(t, 'lamp', [[.38, 0], [.28, .6]], at(19.1, F + 3.4, c - .5))", "lathe(t + '.tablelamp', 'lamp', [[.38, 0], [.28, .6]], at(19.1, F + 3.4, c - .5))"],
  ["bx(b, mm, u1 - u0, v1 - v0, t, mul(m, at((u0 + u1) / 2, (v0 + v1) / 2, 0))); q('walnut', 0, 0, .15, 6.7, .12)", "bx(b + (d > 0 ? '.kdoorL' : '.kdoorR'), mm, u1 - u0, v1 - v0, t, mul(m, at((u0 + u1) / 2, (v0 + v1) / 2, 0))); q('walnut', 0, 0, .15, 6.7, .12)"],
  ["tube(b, 'walnut', cv, .075, 14)", "tube(b + (d > 0 ? '.kdoorL' : '.kdoorR'), 'walnut', cv, .075, 14)"],
  ["B = (c, w, q, d, x, y, z) => bx(t, c, w, q, d, mul(m, at(x, y, z)));", "tt = t, B = (c, w, q, d, x, y, z) => bx(tt + (y > 23 ? '' : '.swing'), c, w, q, d, mul(m, at(x, y, z)));"],
  ["pad(t, 'fsand', -2.5, 15.26", "pad(t + '.swing', 'fsand', -2.5, 15.26"],
  ["pad(t, 'frust', -.68, 0, -.17, .68, 1.3, .17, mul(m, at(-1.6", "pad(t + '.swing', 'frust', -.68, 0, -.17, .68, 1.3, .17, mul(m, at(-1.6"],
  // window seats, dressing tables, desk: real drawers
  ["box(g, 'oak', s0, F, zi, x1, F + 1.4, d); { const n = 3, w = (x1 - s0) / n; for (let i = 0; i < n; i++) { box(g, 'honey', s0 + w * i + .05, F + .2, d, s0 + w * (i + 1) - .05, F + 1.3, d + .05); box(g, 'brass', s0 + w * (i + .5) - .25, F + 1.12, d + .04, s0 + w * (i + .5) + .25, F + 1.17, d + .12);", "drawers(g, s0, zi, x1, d, F, 1.4, 's', 3, { lo: .2, hi: .1 }); ACT.push({ k: 'sit', g, p: [(s0 + x1) / 2, F, zi], ry: 0, h: 1.8, z: .8, w: x1 - s0, d: 1.5, name: 'window seat' }); { const n = 3, w = (x1 - s0) / n; for (let i = 0; i < n; i++) {"],
  ["box(g, 'oak', x0, F + 1.8, z0, x1, F + 2.35, z1); for (const [a, b] of [[z0 + .04, c - .03], [c + .03, z1 - .04]]) { D(f, 'honey', 1.84, 2.32, a, b, .05); D(f + .04 * s, 'brass', 2.16, 2.2, (a + b) / 2 - .22, (a + b) / 2 + .22, .1); }", "drawers(g, x0, z0, x1, z1, F + 1.8, .55, wall === 'w' ? 'e' : 'w', 2, { kind: 'box' });"],
  ["box(b, 'oak', 16.74, F + 1.8, 4.25, 19.48, F + 2.35, 5.7); for (const x of [16.78, 18.13]) { box(b, 'honey', x, F + 1.84, 5.7, x + 1.31, F + 2.32, 5.75); box(b, 'brass', x + .45, F + 2.16, 5.74, x + .87, F + 2.2, 5.82); }", "drawers(b, 16.74, 4.25, 19.48, 5.7, F + 1.8, .55, 's', 2, { kind: 'box' });"],
  ["box(b, 'walnut', x0, F + .12, 8.5, x1 - .06, F + 2.38, 9.4); for (const y of [.18, .92, 1.66]) { box(b, 'honey', x1 - .06, F + y, 8.54, x1 - .01, F + y + .68, 9.36); box(b, 'brass', x1 - .02, F + y + .52, 8.75, x1 + .06, F + y + .56, 9.15); }", "drawers(b, x0, 8.5, x1 - .06, 9.4, F + .12, 2.26, 'e', 3, { m: 'walnut', stack: 1, kind: 'box' });"],
  // shoe drawers
  ["B = (c, a, b, d, u, v, k) => bx(g, c, a, b, d, mul(m, at(u, v, k))); B('oak', w, .78, .08, 0, .39, 1.22);", "gs = part(g, sw(g, { name: 'shoe drawer', snd: 'drawer', t0: 1 }), { k: 'slide', v: [Math.sin(ry), 0, Math.cos(ry)], a0: -1.06, a1: 0 }), B = (c, a, b, d, u, v, k) => bx(gs, c, a, b, d, mul(m, at(u, v, k))); B('oak', w, .78, .08, 0, .39, 1.22);"],
  ["shoes(g, m, Math.max(2, Math.round(w / .72)), w - .16); }", "shoes(gs, m, Math.max(2, Math.round(w / .72)), w - .16); }"],
  ["box(g, 'oak', x1 - .04 + o, F + .06, a, x1 + .04 + o, F + .72, b); if (o) {", "benchDrawer(g, at(x1 - 1.48, F, c, Math.PI / 2), w, 'shoe drawer', 0, shoes); if (0) {"],
  // toilet, tv and so on are listed as things to use; the air conditioners too
  ["{ const M = at(x, y, z, ry); pad(g, m, -1.45, 0, 0", "{ ACT.push({ k: 'ac', g, p: [x, y + .5, z], ry }); const M = at(x, y, z, ry); pad(g, m, -1.45, 0, 0"],
  ["  const D = o.d || 3, B = .68, A = .52, M = x0 + X,", "  { const d = o.d || 3, e = o.mir ? X : x0, s = o.mir ? -1 : 1; ACT.push({ k: 'sit', g, p: [e, F, (z0 + z1 - d) / 2 + .3], ry: s * Math.PI / 2, h: 1.55, z: 1.9, w: z1 - z0 - d, d, name: 'sofa' }, { k: 'sit', g, p: [(o.mir ? x0 + X - d : X + x0 + d) / 2, F, z1], ry: Math.PI, h: 1.55, z: 1.9, w: X - x0, d, name: 'sofa' }); }\n  const D = o.d || 3, B = .68, A = .52, M = x0 + X,"],
  // the lounge doors fold away
  ["for (let i = 0; i < 8; i++) { const w = 1.385, A = (i % 2 ? .38 : -.38), m = at(4.22 + w * (i + .5), F, 9.4, A), q = (mm, u0, v0, u1, v1, t) => bx(g, mm,", "box(g, 'dark', 4.22, F + 7.895, 9.3, 15.3, F + HEAD, 9.5); const FD = sw(g, { name: 'folding doors', snd: 'slide', t0: 0, block: { alongX: true, s0: 4.22, s1: 15.3, c: 9.4, y0: F, y1: F + 8, pass: 6.2 } }); for (let i = 0; i < 8; i++) { const w = 1.385, A = (i % 2 ? .38 : -.38), gf = part(g, FD, { k: 'bifold', i, w, x: 4.22, z: 9.4, at: .38, a0: .06, a1: 1.44 }), m = at(4.22 + w * (i + .5), F, 9.4, A), q = (mm, u0, v0, u1, v1, t) => bx(gf, mm,"],
  // gates
  ["for (let x = 12.17; x < 15.35; x += .325) box(w, 'timber', x, 1.28,", "const EG = part(w, sw(w, { name: 'gate', snd: 'gate', t0: 0, block: { alongX: true, s0: 12.05, s1: 15.45, c: 88.52, y0: 1.2, y1: 8 } }), { k: 'turn', p: [15.42, 0, 88.52], a0: 0, a1: 1.5 }); for (let x = 12.17; x < 15.35; x += .325) box(EG, 'timber', x, 1.28,"],
  ["for (const y of [1.28, 4.3, 7.8]) box(w, 'dark', 12.13", "for (const y of [1.28, 4.3, 7.8]) box(EG, 'dark', 12.13"], ["for (const x of [12.13, 15.34]) box(w, 'dark', x, 1.28", "for (const x of [12.13, 15.34]) box(EG, 'dark', x, 1.28"], ["box(w, 'timber', 12.17, 3.2, 88.4,", "box(EG, 'timber', 12.17, 3.2, 88.4,"], ["for (const z of [88.68, 88.36]) { add(w,", "for (const z of [88.68, 88.36]) { add(EG,"],
  ["for (let x = 19.9; x < 33.7; x += .34) box(w, 'timber', x, .5, 89.65, x + .17, 6.8, 89.85); for (const y of [.5, 6.6]) box(w, 'dark', 19.8, y, 89.7, 33.8, y + .16, 89.9);", "const CG = sw(w, { name: 'car gate', snd: 'gate', t0: 0, block: { alongX: true, s0: 19.8, s1: 33.8, c: 89.75, y0: 1, y1: 7 } }), CL = part(w, CG, { k: 'turn', p: [19.85, 0, 89.78], a0: 0, a1: -1.5 }), CR = part(w, CG, { k: 'turn', p: [33.75, 0, 89.78], a0: 0, a1: 1.5 }); for (let x = 19.9; x < 33.7; x += .34) box(x < 26.7 ? CL : CR, 'timber', x, .5, 89.65, x + .17, 6.8, 89.85); for (const y of [.5, 6.6]) { box(CL, 'dark', 19.8, y, 89.7, 26.76, y + .16, 89.9); box(CR, 'dark', 26.84, y, 89.7, 33.8, y + .16, 89.9); } /* a ramp down to the street, and a step at each end of the raised dirty kitchen */ bx(w, 'cope', 13.8, .3, 3.9, at(26.8, -.215, 91.68, 0, Math.atan2(1.12, 3.55))); box(w, 'cope', 31.3, .9, 33.25, 34.5, 1.5, 34.4); box(w, 'cope', 31.95, .9, 13.8, 34.5, 1.5, 15);"],
  ["m.castShadow = m.receiveShadow = true; G[g].add(m); set.p.push(m); } folds.push(set); };", "m.castShadow = m.receiveShadow = true; if (!i) set.sw = sw(g, { name: axis === 'x' && z < 10 ? 'garden screens' : 'shutters', snd: 'slide', t0: .16 }); const gk = part(g, set.sw, { k: 'fold', i, x, z, w, axis, dir, at: .14 + .35 * 1.32, a0: .12, a1: 1.44 }), gp = G[gk] || (G[gk] = new T.Group()); if (!gp.parent) G[g].add(gp); gp.add(m); set.p.push(m); } folds.push(set); };"],
]);
// plain blocks are melted into one clean solid before anything is written out
patch('kit.js', [
  ["export function box(g, m, x0, y0, z0, x1, y1, z1, ry) { bx(", "export function box(g, m, x0, y0, z0, x1, y1, z1, ry) { if (take(g, m, x0, y0, z0, x1, y1, z1, ry)) return; bx("],
  ["export function slab(g, m, shape, axis, fixed, thick, seg) { const geo", "export function slab(g, m, shape, axis, fixed, thick, seg) { if (takeSlab(g, m, shape, axis, fixed, thick)) return; const geo"],
  ["export function flush() {", "export function flush() { melt(add, indoors);"],
]);
{ const f = dst + '/kit.js'; fs.writeFileSync(f, "import { take, takeSlab, melt } from './clean.js';\n" + fs.readFileSync(f, 'utf8')); }
// wood grain runs along the length of every piece, so tall door panels and posts get upright grain
patch('kit.js', [["    const q = bucket(g, name);", "    const q = bucket(g, name); if (!i) { up = 0; if (!U && /^(oak|walnut|timber|honey)$/.test(m)) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = 0; k < p.length; k++) { b[k % 3] = Math.min(b[k % 3], p[k]); b[3 + k % 3] = Math.max(b[3 + k % 3], p[k]); } const d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; up = d[1] > Math.max(d[0], d[2]) ? 1 : d[2] > d[0] ? 2 : 0; } }"],
  ["if (ay >= ax && ay >= az) q.u.push(x, z); else if (ax > az) q.u.push(z, y); else q.u.push(x, y);", "if (ay >= ax && ay >= az) up === 2 ? q.u.push(z, x) : q.u.push(x, z); else if (ax > az) up === 1 ? q.u.push(y, z) : q.u.push(z, y); else up === 1 ? q.u.push(y, x) : q.u.push(x, y);"],
  ["export function add(g, m, geo, mx) {", "let up = 0; export function add(g, m, geo, mx) {"]]);
// the drawn trees give way to scanned ones (placed in src/main.js)
{ const f = dst + '/house.js'; let s = fs.readFileSync(f, 'utf8'); const n = s.split('f.tree(g,').length - 1; if (n !== 5) throw new Error('trees ' + n); fs.writeFileSync(f, s.replaceAll('f.tree(g,', "f.tree(g + ':base.oldtree',")); }
{ const f = dst + '/kit.js'; fs.writeFileSync(f, "import { repaint } from './paint.js';\n" + fs.readFileSync(f, 'utf8')); }
const U = f => import(pathToFileURL(path.resolve(dst, f)).href);
const kit = await U('kit.js'), house = await U('house.js'); house.build(); house.fold(.35); const fx = await U('fix.js'); for (const b of kit.BOD) b.dead = /:(plan|t5)/.test(b.g); console.log('openings held back by a neighbour:', fx.fitAll());
const drop = k => /\.oldtree$/.test(k) || /:(plan|t5|hvac)(\.|$)/.test(k) ;
const { G, world, SPEC, LAMPS } = kit; world.updateMatrixWorld(true);
const parts = []; let n = 0, turned = 0; const P = [], N = [], UV = []; const mname = new Map();
for (const k in SPEC) for (const g of ['gf', 'ff', 'roof', 'site']) mname.set(kit.matFor(g, k), k);
const v = new kit.T.Vector3(), nm = new kit.T.Matrix3();
world.traverse(o => { if (!o.isMesh) return; let key = null, p = o.parent; while (p && !key) { for (const g in G) if (G[g] === p) key = g; p = p.parent; } if (drop(key)) return;
  let geo = o.geometry; if (geo.index) geo = geo.toNonIndexed(); const a = geo.attributes, c = a.position.count, pp = new Float32Array(c * 3), nn = new Float32Array(c * 3); nm.getNormalMatrix(o.matrixWorld);
  for (let i = 0; i < c; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld).toArray(pp, i * 3); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize().toArray(nn, i * 3); }
  const uu = new Float32Array(a.uv.array); if (!/^(leaf\d|bloom|ground)$/.test(mname.get(o.material))) turned += outward(pp, nn, uu);
  parts.push({ key, tag: (key.split('.')[1] || ''), mat: mname.get(o.material), start: n, count: c }); P.push(pp); N.push(nn); UV.push(uu); n += c; });
const cat = (l, s) => { const o = new Float32Array(n * s); let i = 0; for (const a of l) { o.set(a, i); i += a.length; } return Buffer.from(o.buffer); };
fs.writeFileSync('work/pos.bin', cat(P, 3)); fs.writeFileSync('work/nrm.bin', cat(N, 3)); fs.writeFileSync('work/uv.bin', cat(UV, 2));
const spec = {}; for (const k in SPEC) { const s = SPEC[k]; spec[k] = { ...s }; }
fs.writeFileSync('work/parts.json', JSON.stringify({ verts: n, parts, spec, open: kit.OPEN.map((o, id) => ({ id, ...o })).filter(o => !drop(o.g)), rooms: house.ROOMS, lamps: LAMPS.filter(l => !drop(l[0])), fx: kit.FX, sw: kit.SW.map((o, i) => ({ ...o, off: drop(o.g) || o.dead ? 1 : 0 })), act: kit.ACT.filter(a => !drop(a.g)), walls: kit.BOD.filter(b => b.w && !b.dead && !drop(b.g)).map(b => b.b.map(v => +v.toFixed(3))) }));
const cnt = {}; for (const o of kit.SW) if (!drop(o.g)) cnt[o.name + (o.dead ? ' (stuck)' : '')] = (cnt[o.name + (o.dead ? ' (stuck)' : '')] || 0) + 1; console.log(cnt); { const c = {}; for (const a of kit.ACT) if (!drop(a.g)) c[a.k + ' ' + (a.name || '')] = (c[a.k + ' ' + (a.name || '')] || 0) + 1; console.log(c); }
for (const o of kit.OPEN) if (!drop(o.g)) console.log(o.type, kit.OPEN.indexOf(o), o.g, o.kind || '', o.alongX ? 'x' : 'z', o.s0.toFixed(1), (o.s1 ?? o.s0 + o.W * o.n).toFixed(1), 'at', o.c.toFixed(1), 'y', o.y0.toFixed(1), o.deg ?? '', JSON.stringify(o.move || o.leaves.length));
console.log('faces turned outwards', turned); console.log('triangles', n / 3, 'parts', parts.length, 'lamps', LAMPS.filter(l => !drop(l[0])).length); console.log('no material:', parts.filter(p => !p.mat).length);
