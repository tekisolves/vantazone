// SLICE (0.88): cut a shape in two with a flat (or splintered) plane, keeping the colours, and close both ends. Trees use it where they
// snap, buildings where they are cut into storeys (explore/fell.js, explore/ruin.js). Works on Babylon VertexData.
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
// side(x, y, z) -> signed distance: above 0 goes to `hi`, below to `lo`. cap = { near(x, y, z) -> close here?, colour } or null
// whole(v) -> 1 / 0 to send everything touching that point to hi / lo uncut (a crown of leaves), or -1 to cut it
export function slice(vd, side, cap = null, whole = null) {
  const P = vd.positions, N = vd.normals, C = vd.colors, U = vd.uvs, I = vd.indices, out = [mk(), mk()], rim = [];
  function mk() { return { p: [], n: [], c: C ? [] : null, u: U ? [] : null, i: [], map: new Map() }; }
  const D = new Float32Array(P.length / 3); for (let v = 0; v < D.length; v++) D[v] = side(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
  const keep = (o, v) => { let k = o.map.get(v); if (k !== undefined) return k; k = o.p.length / 3; o.map.set(v, k); for (let j = 0; j < 3; j++) { o.p.push(P[v * 3 + j]); o.n.push(N[v * 3 + j]); } if (C) for (let j = 0; j < 4; j++) o.c.push(C[v * 4 + j]); if (U) o.u.push(U[v * 2], U[v * 2 + 1]); return k; };
  const mid = (o, a, b, t) => { const k = o.p.length / 3, L = (A, s, j) => A[a * s + j] + (A[b * s + j] - A[a * s + j]) * t; for (let j = 0; j < 3; j++) { o.p.push(L(P, 3, j)); o.n.push(L(N, 3, j)); } if (C) for (let j = 0; j < 4; j++) o.c.push(L(C, 4, j)); if (U) o.u.push(L(U, 2, 0), L(U, 2, 1)); return k; };
  for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], w = whole ? whole(v[0]) : -1, s = v.map(q => w >= 0 ? w : D[q] >= 0 ? 1 : 0), sum = s[0] + s[1] + s[2];
    if (sum === 0 || sum === 3) { const o = out[s[0]]; o.i.push(keep(o, v[0]), keep(o, v[1]), keep(o, v[2])); continue; }
    const one = sum === 1 ? s.indexOf(1) : s.indexOf(0), a = v[one], b = v[(one + 1) % 3], c = v[(one + 2) % 3], tb = D[a] / (D[a] - D[b]), tc = D[a] / (D[a] - D[c]), A = out[s[one]], B = out[1 - s[one]];
    A.i.push(keep(A, a), mid(A, a, b, tb), mid(A, a, c, tc)); const m1 = mid(B, a, b, tb), m2 = mid(B, a, c, tc); B.i.push(m1, keep(B, b), keep(B, c), m1, keep(B, c), m2);
    if (cap) { const q = [0, 1, 2].map(j => P[a * 3 + j] + (P[b * 3 + j] - P[a * 3 + j]) * tb), r = [0, 1, 2].map(j => P[a * 3 + j] + (P[c * 3 + j] - P[a * 3 + j]) * tc); if (cap.near(...q)) rim.push(q, r); } }
  if (cap && rim.length > 2) { const c = [0, 1, 2].map(j => rim.reduce((s, q) => s + q[j], 0) / rim.length); rim.sort((a, b) => Math.atan2(a[2] - c[2], a[0] - c[0]) - Math.atan2(b[2] - c[2], b[0] - c[0]));
    for (const [o, ny] of [[out[0], 1], [out[1], -1]]) { const k0 = o.p.length / 3, put = (q, col, dy) => { o.p.push(q[0], q[1] + dy, q[2]); o.n.push(0, ny, 0); if (o.c) o.c.push(...col, 1); if (o.u) o.u.push(0, 0); };
      put(c, cap.heart || cap.colour, ny * (cap.spike || 0) * -.5); rim.forEach((q, i) => put(q, cap.colour.map(v => v * (i % 3 ? 1 : .8)), 0)); const n = rim.length; for (let i = 0; i < n; i++) { const a = k0 + 1 + i, b = k0 + 1 + (i + 1) % n; o.i.push(k0, a, b, k0, b, a); } } }   // (both ways round: a cut end is never see-through)
  return out.map(o => { const v = new VertexData(); v.positions = o.p; v.normals = o.n; if (o.c) v.colors = o.c; if (o.u) v.uvs = o.u; v.indices = o.i; return v; });
}
