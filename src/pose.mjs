// Where a moving part sits when it is opened by a (0 shut, 1 open). Returns a 3x4 matrix, row by row. Used by the light bake and by the live scene.
const L = (a, b, t) => a + (b - a) * t;
const about = (R, p, d) => { const o = []; for (let r = 0; r < 3; r++) o.push(R[r * 3], R[r * 3 + 1], R[r * 3 + 2], d[r] - (R[r * 3] * p[0] + R[r * 3 + 1] * p[1] + R[r * 3 + 2] * p[2])); return o; };
const rot = (x, y, z, t) => { const c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; };
const zig = (f, A) => { const ex = f.axis === 'x' ? f.dir : 0, ez = f.axis === 'z' ? f.dir : 0, nx = -ez, nz = ex, S = Math.sin(A), C = Math.cos(A); let x = f.x - nx * S * f.w / 2, z = f.z - nz * S * f.w / 2; for (let i = 0; ; i++) { const k = i % 2 ? -S : S, dx = C * ex + k * nx, dz = C * ez + k * nz; if (i === f.i) return [x, z, Math.atan2(-dz, dx)]; x += dx * f.w; z += dz * f.w; } };
export function pose(f, a) {
  const t = L(f.a0 ?? 0, f.a1 ?? 1, a);
  if (f.k === 'turn') return about(rot(...(f.ax || [0, 1, 0]), t), f.p, f.p);
  if (f.k === 'slide') return [1, 0, 0, f.v[0] * t, 0, 1, 0, f.v[1] * t, 0, 0, 1, f.v[2] * t];
  if (f.k === 'cloth') { const s = L(f.wide, 1, a), x = f.axis === 'x'; return [x ? s : 1, 0, 0, x ? f.p * (1 - s) : 0, 0, 1, 0, 0, 0, 0, x ? 1 : s, x ? 0 : f.p * (1 - s)]; }
  if (f.k === 'fold') { const c = zig(f, f.at), d = zig(f, t); return about(rot(0, 1, 0, d[2] - c[2]), [c[0], 0, c[1]], [d[0], 0, d[1]]); }
  if (f.k === 'bifold') { const s = f.i % 2 ? 1 : -1, w = f.w * Math.cos(t) / Math.cos(f.a0); return about(rot(0, 1, 0, s * (t - f.at)), [f.x + f.w * (f.i + .5), 0, f.z], [f.x + w * (f.i + .5), 0, f.z]); }
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
}
export const put = (m, x, y, z, w = 1) => [m[0] * x + m[1] * y + m[2] * z + m[3] * w, m[4] * x + m[5] * y + m[6] * z + m[7] * w, m[8] * x + m[9] * y + m[10] * z + m[11] * w];
