// (NEXT 0.24) CLEAN HEMS for clothes painted into the vertex colour (R = region / 255): the T-shirt (1) and shorts (2).
// Vertex colours blend across a triangle (a smeared band), and giving a whole triangle one colour leaves a zig-zag along
// the triangles. Instead each triangle that crosses a hem is CUT along the hem's straight line (a plane in the T-pose
// bind space), the new corners get interpolated position, normal and skin weights, and every piece takes the region of
// its own centre. Result: straight, crisp hem lines, no extra cost in the game (a few hundred more triangles).
// usage: node tools/hard_regions.mjs in.glb out.glb      (after build_char.mjs BARE=1 TEE=1 + strip, before the toon bake)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { unweld, weld } from '@gltf-transform/functions';
const [, , IN, OUT] = process.argv; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
// the clothes, in bind space (T-pose, y up, ~1.8 m tall, arms out along x). Only skin / shirt / shorts are touched.
const WAIST = 1.0, NECK = 1.5, NECKW = .12, SHOULDER = 1.62, SLEEVE = .36, HEM = .62, LEG = .3;   // (neck opening NECKW wide; the shoulders rise above the neck line in the T-pose)
const region = p => { const ax = Math.abs(p[0]), y = p[1];
  if (y > WAIST && ax < SLEEVE && (y < NECK || (ax > NECKW && y < SHOULDER))) return 1; if (y > HEM && y <= WAIST && ax < LEG) return 2; return 0; };
const PLANES = [[1, WAIST], [1, NECK], [1, SHOULDER], [1, HEM], [0, SLEEVE], [0, -SLEEVE], [0, NECKW], [0, -NECKW]];   // [axis, value]
const doc = await io.read(IN); await doc.transform(unweld());
for (const m of doc.getRoot().listMeshes()) for (const pr of m.listPrimitives()) {
  const A = n => pr.getAttribute(n), P = A('POSITION'), N = A('NORMAL'), C = A('COLOR_0'), J = A('JOINTS_0'), W = A('WEIGHTS_0');
  const get = (acc, i) => acc.getElement(i, []);
  const out = { P: [], N: [], C: [], J: [], W: [] };
  const lerpV = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const mixW = (a, b, t) => { const m = new Map(); for (const [v, s] of [[a, 1 - t], [b, t]]) for (let k = 0; k < 4; k++) if (v.W[k] > 0) m.set(v.J[k], (m.get(v.J[k]) || 0) + v.W[k] * s);
    const e = [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = e.reduce((s, x) => s + x[1], 0) || 1;
    return { J: [0, 1, 2, 3].map(k => e[k] ? e[k][0] : 0), W: [0, 1, 2, 3].map(k => e[k] ? e[k][1] / sum : 0) }; };
  const lerpVert = (a, b, t) => { const w = mixW(a, b, t); return { P: lerpV(a.P, b.P, t), N: lerpV(a.N, b.N, t), C: lerpV(a.C, b.C, t), J: w.J, W: w.W }; };
  const emit = (tri, reg) => { for (const v of tri) { out.P.push(...v.P); const n = Math.hypot(...v.N) || 1; out.N.push(...v.N.map(x => x / n)); out.C.push(reg / 255, ...v.C.slice(1)); out.J.push(...v.J); out.W.push(...v.W); } };
  let cut = 0;
  for (let t = 0; t < P.getCount(); t += 3) {
    const tri = [0, 1, 2].map(i => ({ P: get(P, t + i), N: get(N, t + i), C: get(C, t + i), J: get(J, t + i), W: get(W, t + i) }));
    const own = Math.round(tri[0].C[0] * 255);
    if (![0, 1, 2].includes(own) || tri.some(v => ![0, 1, 2].includes(Math.round(v.C[0] * 255)))) { emit(tri, own); continue; }   // face, hands: as they are
    let polys = [tri];
    for (const [ax, val] of PLANES) {             // split every polygon by each hem plane (Sutherland-Hodgman, both sides kept)
      const next = [];
      for (const poly of polys) {
        const s = poly.map(v => v.P[ax] - val); if (s.every(x => x >= 0) || s.every(x => x <= 0)) { next.push(poly); continue; }
        const A1 = [], B1 = [];
        for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], sa = s[i], sb = s[(i + 1) % poly.length];
          (sa >= 0 ? A1 : B1).push(a);
          if ((sa > 0 && sb < 0) || (sa < 0 && sb > 0)) { const c = lerpVert(a, b, sa / (sa - sb)); A1.push(c); B1.push(c); } }
        next.push(A1, B1); cut++;
      }
      polys = next;
    }
    for (const poly of polys) { if (poly.length < 3) continue;
      const c = [0, 1, 2].map(k => poly.reduce((s, v) => s + v.P[k], 0) / poly.length), reg = region(c);
      for (let i = 1; i < poly.length - 1; i++) emit([poly[0], poly[i], poly[i + 1]], reg); }
  }
  P.setArray(new Float32Array(out.P)); N.setArray(new Float32Array(out.N)); C.setArray(new Float32Array(out.C));
  J.setArray(new (J.getArray().constructor)(out.J)); W.setArray(new Float32Array(out.W));
  pr.setIndices(null);
  console.log('triangles cut along a hem:', cut, '| triangles now', out.P.length / 9);
}
await doc.transform(weld());
await io.write(OUT, doc);
