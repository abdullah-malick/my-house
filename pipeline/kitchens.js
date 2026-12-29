// The three kitchens, set out unit by unit so that doors, drawers, corners, worktops and wall cupboards line up. Same places for sink, hob, fridge and pantry as in the architect's drawing.
import { T, box, bx, at, mul, lathe, pad, cyl } from './kit.js'; import { tall, counter, fridge, worktop, bowls, sink, inside, slim, pull } from './fix.js'; import { hob } from './furniture.js';
const cyc = (a, w, n, f = {}) => Array.from({ length: n }, (_, i) => ({ a: a + w * i, b: a + w * (i + 1), ...(f[i] || {}) }));
const loft = (g, y0, y1, r) => { for (const [x0, z0, x1, z1] of r) box(g, 'int', x0, y0, z0, x1, y1, z1); }; // plastered bulkhead between a cupboard and the ceiling
// ---------- ground floor ----------
export function groundKitchen(g, F) {
  const U = 5.1, Y = 8.75, C = 9, h = Y - U;
  // base cupboards: along the back wall, then along the window wall
  counter(g, 18.49, 20.3, 28.76, 22.3, F, 's', 'oak', { top: 0, see: [18.49, 26.715], units: [[18.55, 20.5, 'pair'], [20.5, 22.9, 'drawers'], [22.9, 24.7, 'pair'], [24.7, 26.45, 'drawers']] });
  counter(g, 26.72, 22.3, 28.76, 28.3, F, 'w', 'oak', { top: 0, see: [22.38, 28.3], units: [[22.6, 25.2, 'sink'], [25.2, 26.72, 'drawers'], [26.72, 28.24, 'pair']] });
  worktop(g, F, [[18.49, 20.3], [28.76, 20.3], [28.76, 28.34], [26.6, 28.34], [26.6, 22.42], [18.49, 22.42]], bowls(26.95, 22.6, 28.4, 25.2)); sink(g, 26.95, 22.6, 28.4, 25.2, F, 28.55, 23.9); hob(g, 20.5, 20.6, 22.9, 22, F);
  // tiles between worktop and cupboards, a stone upstand under the window sill
  box(g, 'sand', 18.49, F + 3, 20.3, 28.76, F + U, 20.35); box(g, 'sand', 20.3, F + U, 20.3, 23.1, F + C, 20.35); box(g, 'top', 28.6, F + 3, 20.35, 28.76, F + 3.07, 28.34); box(g, 'top', 28.7, F + 3, 28.2, 28.76, F + 3.3, 28.34);
  // wall cupboards up to the ceiling, hood in the middle of the hob
  tall(g, 18.49, 20.3, 20.3, 21.5, F + U, h, 's', 'oak', { foot: 0, cells: cyc(18.52, .89, 2) });
  tall(g, 23.1, 20.3, 28.76, 21.5, F + U, h, 's', 'oak', { foot: 0, see: [23.1, 27.6], cells: cyc(23.1, 1.07, 4) });
  tall(g, 27.6, 21.5, 28.76, 28.26, F + U, h, 'w', 'oak', { foot: 0, see: [21.6, 28.26], cells: cyc(21.724, 1.088, 6, { 1: { dish: 1, hinge: -1 }, 2: { dish: 2, hinge: 1 }, 0: { hinge: -1 }, 3: { hinge: -1 }, 4: { hinge: 1 }, 5: { hinge: 1 } }) });
  for (const [x0, z0, x1, z1] of [[18.49, 20.3, 20.3, 21.55], [23.1, 20.3, 28.76, 21.55], [27.55, 21.55, 28.76, 28.26], [18.49, 30.9, 23.25, 33.17]]) box(g, 'oak', x0, F + Y, z0, x1, F + C, z1);
  box(g, 'dark', 20.31, F + 5.3, 20.35, 23.09, F + 5.55, 21.8); box(g, 'steel', 20.5, F + 5.28, 20.55, 22.9, F + 5.31, 21.65); box(g, 'dark', 21.2, F + 5.55, 20.35, 22.2, F + C, 21.25);
  // fridge between panels, pantry, slatted drawers
  tall(g, 18.49, 30.95, 21.51, 33.17, F + 6.25, 2.5, 'n', 'oak', { foot: 0, n: 2 }); for (const x of [18.49, 21.45]) box(g, 'oak', x, F, 30.88, x + .06, F + 6.25, 33.17); fridge(g, 18.57, 31, 21.43, 33.1, F, 'n');
  tall(g, 21.51, 30.95, 23.25, 33.17, F, Y, 'n', 'oak', { n: 2, split: 6.25 });
  counter(g, 23.25, 31.2, 25.8, 33.17, F, 'n', 'oak', { units: [[23.25, 25.8, 'veg']] }); box(g, 'top', 23.25, F + 3, 33.12, 25.8, F + 3.3, 33.17);
}
// ---------- outdoor kitchen: runs from wall to laundry without a gap ----------
export function outdoorKitchen(g, F) {
  counter(g, 29.49, 14.92, 31.25, 25.6, F, 'e', 'timber', { top: 0, units: [[14.98, 16.86, 'pair'], [16.86, 18.74, 'drawers'], [18.74, 20.62, 'pair'], [20.62, 22.88, 'drawers'], [22.88, 25.24, 'sink']] });
  worktop(g, F, [[29.49, 14.92], [31.37, 14.92], [31.37, 25.6], [29.49, 25.6]], bowls(29.72, 23, 31.05, 25.1)); sink(g, 29.72, 23, 31.05, 25.1, F, 29.6, 24); hob(g, 29.75, 20.9, 31.05, 22.6, F);
  box(g, 'top', 29.49, F + 3, 14.92, 29.54, F + 3.55, 25.6); box(g, 'top', 29.54, F + 3, 14.92, 31.25, F + 3.55, 14.97);
}
// ---------- upper floor ----------
export function upperKitchen(g, F, T1) {
  const U = 5.4, Y = 8.5, h = Y - U, cane = { foot: 0, style: 'cane' }, x0 = 20.62, x1 = 30.75, zs = 42.82;
  counter(g, 28.72, 30.78, x1, 40.8, F, 'w', 'oak', { cane: 1, top: 0, see: [30.78, 40.72], units: [[30.8, 33.3, 'veg'], [33.3, 35.9, 'pair'], [35.9, 38.4, 'drawers'], [38.4, 40.55, 'pair']] });
  counter(g, x0, 40.8, x1, zs, F, 'n', 'oak', { cane: 1, top: 0, see: [22.7, 28.715], units: [[22.85, 24.4, 'drawers'], [24.4, 27.4, 'sink'], [27.4, 28.47, 'door', { hinge: 1 }]] });
  worktop(g, F, [[x0, 40.68], [28.6, 40.68], [28.6, 30.78], [x1, 30.78], [x1, zs], [x0, zs]], bowls(24.4, 41.1, 27.4, 42.45)); sink(g, 24.4, 41.1, 27.4, 42.45, F, 25.9, 42.56); hob(g, 28.95, 35.9, 30.5, 38.4, F);
  box(g, 'blue', 30.7, F + 3, 30.78, x1, F + 5.55, zs); box(g, 'top', x0, F + 3, 42.64, 30.7, F + 3.07, zs); for (const [a, b] of [[x0, 20.9], [30.45, 30.7]]) box(g, 'blue', a, F + 3, 42.77, b, F + U, zs);
  // wall cupboards: cane doors, solid ones over the sink
  tall(g, x0, 41.65, x1, zs, F + U, h, 'n', 'oak', { ...cane, see: [x0, 29.6], cells: cyc(21.168, 1.183, 7, { 3: { dish: 2, style: 'shaker', hinge: 1 }, 4: { dish: 1, style: 'shaker', hinge: -1 } }).map((c, i) => ({ hinge: [1, 1, -1, 0, 0, 1, -1][i], ...c })) });
  tall(g, 29.6, 30.78, x1, 35.8, F + U, h, 'w', 'oak', { ...cane, cells: cyc(30.8, 1.25, 4) }); tall(g, 29.6, 38.5, x1, 41.65, F + U, h, 'w', 'oak', { ...cane, see: [38.5, 41.58], cells: cyc(38.5, 1.25, 2) });
  box(g, 'dark', 29.2, F + 5.5, 35.81, 30.7, F + 5.8, 38.49); box(g, 'steel', 29.4, F + 5.48, 36, 30.5, F + 5.51, 38.3); box(g, 'oak', 29.53, F + 5.8, 35.805, x1, F + Y, 38.495);
  // cupboard, fridge between panels, pantry
  tall(g, x0, 30.78, 22.1, 32.4, F, Y, 'e', 'oak', { n: 2, split: 6.3 }); for (const z of [32.4, 35.49]) box(g, 'oak', x0, F, z, 22.69, F + 6.3, z + .06); fridge(g, 20.66, 32.5, 22.57, 35.45, F, 'e'); tall(g, x0, 32.4, 22.62, 35.55, F + 6.3, Y - 6.3, 'e', 'oak', { foot: 0, n: 2 });
  pantry(g, x0, 35.55, 22.62, 40.72, F, Y);
  // cornice and plaster above everything, so no top is left to gather dust
  for (const [a, b, c, d] of [[x0, 30.78, 22.17, 32.4], [x0, 32.4, 22.69, 40.72], [x0, 41.58, x1, zs], [29.53, 30.78, x1, 41.58]]) box(g, 'oak', a, F + Y, b, c + (c < 23 ? .02 : 0), F + Y + .12, d); loft(g, F + Y + .12, T1, [[x0, 30.78, 22.1, 32.4], [x0, 32.4, 22.62, 40.72], [x0, 40.72, 22.62, 41.65], [x0, 41.65, x1, zs], [29.6, 30.78, x1, 41.65]]); box(g, 'oak', x0, F + Y, 40.72, 22.69, F + Y + .12, 41.58);
}
// four doors in two bays; the outer two carry spice racks, a small worktop with the oven behind
function pantry(g, x0, z0, x1, z1, F, H) {
  const rack = s => (p, M, a, b, D) => { const L = s < 0 ? a + .12 : a + .1, w = b - a - .24; for (const y of [1.3, 2.6, 4, 5.2]) { slim(p, 'honey', w, .04, .34, mul(M, at(L + w / 2, y, D - .19))); slim(p, 'honey', w, .1, .025, mul(M, at(L + w / 2, y + .1, D - .35))); for (let k = 0; k < 3; k++) lathe(p, ['terra', 'glass', 'linen', 'cane'][(k + Math.round(y)) % 4], [[0, 0], [.12, 0], [.13, .4], [.08, .5], [0, .5]], mul(M, at(L + w * (k + .5) / 3, y + .02, D - .19)), 12); } };
  const mid = (z0 + z1) / 2, w = (z1 - z0) / 4, bay = left => (g0, M, xa, xb, ya, yb, D) => { const G = inside(g0), d = D - .5, X = (xa + xb) / 2, W = xb - xa, B = (c, u, y, v, Y, z, q) => slim(G, c, v - u, Y - y, q - z, mul(M, at((u + v) / 2, (y + Y) / 2, (z + q) / 2))); B('honey', xa, ya, xa + .006, yb, .06, D - .01); B('honey', xb - .006, ya, xb, yb, .06, D - .01); B('honey', xa, ya, xb, yb, .06, .066); B('honey', xa, ya, xb, ya + .006, .06, D - .01); B('honey', xa, yb - .006, xb, yb, .06, D - .01);
    for (const y of [1.5, 4.2, 5.25]) B('honey', xa, y, xb, y + .06, .06, d); B('top', xa, 2.9, xb, 3, .06, d); for (let i = 0; i < 2; i++) { const x = xa + W * (i + .5) / 2; pad(G, 'cane', x - W / 4 + .06, ya + .02, .2, x + W / 4 - .06, 1.3, d, M, .3, .2); pad(G, i ? 'linen' : 'cane', x - W / 4 + .1, 1.57, .25, x + W / 4 - .1, 2.45, d, M, .3, .2); } for (const y of [4.26, 5.31]) for (let k = 0; k < 5; k++) lathe(G, ['white', 'terra', 'glass'][(k + left) % 3], [[0, 0], [.18, 0], [.2, .5], [.16, .68], [0, .68]], mul(M, at(xa + W * (k + .5) / 5, y, d * .55)), 14);
    if (left) { slim(G, 'dark', 1.6, 1, 1.15, mul(M, at(X, 3.5, .72))); slim(G, 'screen', 1.1, .75, .02, mul(M, at(X - .15, 3.5, 1.3))); } else lathe(G, 'steel', [[0, 0], [.35, 0], [.4, .5], [.25, .85], [0, .9]], mul(M, at(X, 3, .8)), 24); };
  // the double bays are one space each: the post between them is the only upright
  tall(g, x0, z0, x1, z1, F, H, 'e', 'oak', { split: 6.3, name: 'pantry', kind: 'pan', cells: [{ a: z0, b: z0 + w, hinge: 1, extra: rack(1) }, { a: z0 + w, b: mid, hinge: -1, pairOf: 1 }, { a: mid, b: mid + w, hinge: 1 }, { a: mid + w, b: z1, hinge: -1, extra: rack(-1) }].map((c, i) => ({ ...c, bay: i < 2 ? 1 : 2 })), bays: { 1: bay(0), 2: bay(1) } });
}
