// LIGHT NORMALS (0.41): a second, smoothed set of "which way does this point face" for the light to use.
// The body is low-poly, so its real normals make light break along the triangles. Artists fix this by hand (Guilty Gear
// Xrd's edited normals, or copying them from a smooth proxy shape). We do it with maths, once, at load:
// DIFFUSION over the surface: every point repeatedly averages its direction with its neighbours' (closer neighbours
// count more), which is heat spreading over the skin for a short time. Detail smaller than `reach` melts away, big forms
// (chest, shoulder, cheek) stay. reach is in metres and can differ per body part.
// positions / normals / indices: flat arrays. reachOf(vertex) -> metres. keep(vertex) -> 0..1 share of the original normal.
export function lightNormals(pos, nor, idx, reachOf, keep = () => 0) {
  // weld: the same point is stored several times (colour seams); light must not see those seams
  const n = pos.length / 3, id = new Int32Array(n), map = new Map(), first = [];
  for (let i = 0; i < n; i++) { const k = Math.round(pos[i * 3] * 5e3) + ',' + Math.round(pos[i * 3 + 1] * 5e3) + ',' + Math.round(pos[i * 3 + 2] * 5e3);
    let w = map.get(k); if (w === undefined) { w = first.length; map.set(k, w); first.push(i); } id[i] = w; }
  const W = first.length, N = new Float32Array(W * 3), nb = Array.from({ length: W }, () => new Map());
  const P = (w, c) => pos[first[w] * 3 + c];
  // start from area-weighted face normals, turned to agree with the model's own normals
  const own = new Float32Array(W * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) own[id[i] * 3 + c] += nor[i * 3 + c];
  for (let t = 0; t < idx.length; t += 3) { const a = id[idx[t]], b = id[idx[t + 1]], c = id[idx[t + 2]]; if (a === b || b === c || a === c) continue;
    const e = [0, 1, 2].map(k => P(b, k) - P(a, k)), f = [0, 1, 2].map(k => P(c, k) - P(a, k)); let x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const s = [a, b, c].reduce((v, w) => v + x[0] * own[w * 3] + x[1] * own[w * 3 + 1] + x[2] * own[w * 3 + 2], 0); if (s < 0) x = x.map(v => -v);
    for (const w of [a, b, c]) for (let k = 0; k < 3; k++) N[w * 3 + k] += x[k];
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const d = Math.hypot(P(u, 0) - P(v, 0), P(u, 1) - P(v, 1), P(u, 2) - P(v, 2)); nb[u].set(v, d); nb[v].set(u, d); } }
  const unit = A => { for (let w = 0; w < W; w++) { const l = Math.hypot(A[w * 3], A[w * 3 + 1], A[w * 3 + 2]) || 1; for (let k = 0; k < 3; k++) A[w * 3 + k] /= l; } };
  unit(N); const base = N.slice(), STEPS = 24; let A = N, B = new Float32Array(W * 3);
  // each step spreads by about `step` metres; after STEPS steps the total reach is step * sqrt(STEPS)
  for (let s = 0; s < STEPS; s++) { for (let w = 0; w < W; w++) { const step = reachOf(first[w]) / Math.sqrt(STEPS); let x = A[w * 3], y = A[w * 3 + 1], z = A[w * 3 + 2], sx = 0, sy = 0, sz = 0, sw = 0;
      for (const [v, d] of nb[w]) { const g = 1 / Math.max(d, 1e-4); sx += A[v * 3] * g; sy += A[v * 3 + 1] * g; sz += A[v * 3 + 2] * g; sw += g; }
      if (sw) { const mean = nb[w].size / sw, k = Math.min(.8, (step / mean) ** 2); x += (sx / sw - x) * k; y += (sy / sw - y) * k; z += (sz / sw - z) * k; }
      B[w * 3] = x; B[w * 3 + 1] = y; B[w * 3 + 2] = z; } [A, B] = [B, A]; unit(A); }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const w = id[i], q = keep(i); for (let k = 0; k < 3; k++) out[i * 3 + k] = A[w * 3 + k] * (1 - q) + base[w * 3 + k] * q; }
  return out;
}
