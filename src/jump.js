// What is above your head: collected once when you leave the ground, then asked every frame of the jump. Units are feet.
export const GRAVITY = 32, LEAP = 9.8, REACH = 1.4, HEADROOM = .3; // LEAP gives an apex of 1.5 ft; REACH is the highest ledge a jump may land on
export function overhead(chunks, geos, boxes) {
  const parts = chunks.map((c, i) => [c, geos[i]]).filter(([c]) => !c.move && !c.fx && c.kind !== 'cast'), N = 28, CELL = .5, PAD = .3; let cells = [], X0 = 0, Z0 = 0; // the area around you in half-foot squares, each listing what covers it, a head's width included
  const put = (t, x0, x1, z0, z1) => { const a = Math.max(0, Math.floor((x0 - PAD - X0) / CELL)), b = Math.min(N - 1, Math.floor((x1 + PAD - X0) / CELL)), c = Math.max(0, Math.floor((z0 - PAD - Z0) / CELL)), d = Math.min(N - 1, Math.floor((z1 + PAD - Z0) / CELL)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) (cells[j * N + i] ??= []).push(t); };
  const self = {
    gather(x, y, z) { const r = N * CELL / 2, y0 = y + 1.5, y1 = y + 12; /* lower too, for a jump down a stair */ cells = []; X0 = x - r; Z0 = z - r; for (const b of boxes()) if (b && b[4] > y0 && b[1] < y1) put({ b }, b[0], b[3], b[2], b[5]);
      for (const [c, g] of parts) { if (c.min[0] > x + r || c.max[0] < x - r || c.min[1] > y1 || c.max[1] < y0 || c.min[2] > z + r || c.max[2] < z - r) continue; const p = g.attributes.position, V = p.data.array, S = p.data.stride, F = p.offset, I = g.index.array, k = c.size / 65535, [mx, my, mz] = c.min;
        for (let i = 0; i < I.length; i += 3) { const a = I[i] * S + F, b = I[i + 1] * S + F, d = I[i + 2] * S + F, ay = V[a + 1] * k + my, by = V[b + 1] * k + my, dy = V[d + 1] * k + my; if (ay > y1 && by > y1 && dy > y1 || ay < y0 && by < y0 && dy < y0) continue; const ax = V[a] * k + mx, bx = V[b] * k + mx, dx = V[d] * k + mx, az = V[a + 2] * k + mz, bz = V[b + 2] * k + mz, dz = V[d + 2] * k + mz, D = (bz - dz) * (ax - dx) + (dx - bx) * (az - dz); if (D < 1e-5 && D > -1e-5) continue; /* upright faces */
          put({ dx, dz, dy, ay: ay - dy, by: by - dy, a: (bz - dz) / D, c: (dx - bx) / D, e: (dz - az) / D, f: (ax - dx) / D }, Math.min(ax, bx, dx), Math.max(ax, bx, dx), Math.min(az, bz, dz), Math.max(az, bz, dz)); } } },
    // the lowest thing above y within a head's width of x, z
    at(x, z, y) { let i = Math.floor((x - X0) / CELL), j = Math.floor((z - Z0) / CELL); if (i < 0 || j < 0 || i >= N || j >= N) { self.gather(x, y - 5.5, z); i = j = N / 2; } const l = cells[j * N + i]; let low = Infinity; if (!l) return low;
      for (const t of l) { if (t.b) { const b = t.b; if (b[4] > y && x > b[0] - PAD && x < b[3] + PAD && z > b[2] - PAD && z < b[5] + PAD) low = Math.min(low, Math.max(y, b[1])); continue; }
        for (let k = 0; k < 5; k++) { const u = x + (k === 1 ? PAD : k === 2 ? -PAD : 0) - t.dx, v = z + (k === 3 ? PAD : k === 4 ? -PAD : 0) - t.dz, a = t.a * u + t.c * v, b = t.e * u + t.f * v; if (a < 0 || b < 0 || a + b > 1) continue; const h = t.dy + a * t.ay + b * t.by; if (h > y && h < low) low = h; } } return low; }
  }; return self;
}
