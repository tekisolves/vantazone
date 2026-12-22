// SCARS (0.88): real craters. The island is a grid of heights 2.7 m apart (5.4 m on phones): far too coarse to dig a hole in. So a crater is
// three things that agree with each other:
//   1. a shape added to the height everybody asks for (heightM): you stand in it, take cover in it, troopers and rubble roll into it
//   2. a round window cut out of the big ground mesh (only the pieces of ground that have a crater use the cutting material)
//   3. a fine round patch laid in the window: the bowl, the torn rim, bare earth inside, the old grass colour at the edge
// The patch's edge follows the big mesh EXACTLY as it is drawn on this device, so no seam opens.
// A scar stays while you are near and heals when you have gone (world/wreck.js decides).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { SCARS, scarAt, vnoise } from './land.js';

const EDGE = 1.72, CUT = 1.6;            // the patch and the window, in crater radii
export const DEPTH = .36;                 // how deep for its width (steeper and he could not walk out)

export function makeScars(scene, land, tier = {}) {
  const phone = !!tier.phone, MAX = 8, RING = phone ? 11 : 18, SEG = phone ? 28 : 48, pool = [];
  const nv = 1 + RING * SEG, idx = [];
  for (let s = 0; s < SEG; s++) idx.push(0, 1 + (s + 1) % SEG, 1 + s);
  for (let r = 0; r < RING - 1; r++) for (let s = 0; s < SEG; s++) { const a = 1 + r * SEG + s, b = 1 + r * SEG + (s + 1) % SEG; idx.push(a, b, a + SEG, b, b + SEG, a + SEG); }
  for (let i = 0; i < MAX; i++) { const m = new Mesh('scar' + i, scene), vd = new VertexData(); vd.positions = new Float32Array(nv * 3); vd.normals = new Float32Array(nv * 3); vd.colors = new Float32Array(nv * 4).fill(1); vd.indices = idx; vd.applyToMesh(m, true);
    m.isPickable = false; m.receiveShadows = true; m.setEnabled(false); m.material = land.mat; pool.push({ m, on: false, P: vd.positions, N: vd.normals, C: vd.colors, base: null }); }
  land.warm(pool[0].m);
  const smooth = u => u * u * (3 - 2 * u);
  function shape(S) {                                       // write the patch for how open the scar is now
    const { P, N, C } = S; let i = 0;
    for (let r = -1; r < RING; r++) for (let s = 0; s < (r < 0 ? 1 : SEG); s++, i++) { const b = S.base[i]; P[i * 3] = b.x; P[i * 3 + 2] = b.z; P[i * 3 + 1] = b.h + scarAt(b.x, b.z); }
    VertexData.ComputeNormals(P, idx, N); const o = S.on; for (i = nv - SEG; i < nv; i++) P[i * 3 + 1] -= .22;   // (the last ring is tucked under the land AFTER the light is worked out, or the tuck draws a dark line round the crater)
    for (i = 0; i < nv; i++) { const b = S.base[i], d = Math.max(0, Math.min(1, (b.h - P[i * 3 + 1]) / Math.max(.3, o.d * .5))), lip = Math.max(0, Math.min(1, (P[i * 3 + 1] - b.h) / (o.d * .12))), torn = Math.min(1, Math.max(d * 1.5, lip * .8 * b.n)), sh = 1 - .42 * d * d;
      for (let j = 0; j < 3; j++) { const e = o.soil[j] * (.78 + .44 * b.n) * sh, layer = d > .25 && d < .75 && b.n > .5 ? o.stone[j] * sh : e; C[i * 4 + j] = b.c[j] * (1 - torn) + layer * torn; } }
    S.m.updateVerticesData('position', P); S.m.updateVerticesData('normal', N); S.m.updateVerticesData('color', C); S.m.refreshBoundingInfo(); }
  function lay(S) { const o = S.on, R = o.r * EDGE; S.base = [];
    for (let r = -1; r < RING; r++) for (let s = 0; s < (r < 0 ? 1 : SEG); s++) { const u = (r + 1) / RING, a = s / SEG * 6.2832 + (r & 1 ? 3.1416 / SEG : 0), d = R * Math.pow(u, .85), x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d, g = land.drawn(x, z); S.base.push({ x, z, h: g.h, c: g.c, n: vnoise(x * .9 + 31, z * .9 + 7) * .65 + vnoise(x * 2.3, z * 2.3 + 50) * .35 }); }
    shape(S); S.m.setEnabled(true); recut(); }
  function recut() { land.cut(pool.filter(S => S.on).map(S => new Vector4(S.on.x, S.on.z, S.on.r * CUT, 0))); }
  function redo() { for (const S of pool) if (S.on) shape(S); }
  return {
    pool,
    // open one: where, how wide (m), how deep. Returns the scar (or null: too close to another of its size: that one grows instead)
    add(x, z, r, soil = [.36, .29, .23], stone = [.50, .49, .47], mt = false, big = 9) {
      for (const S of pool) if (S.on && !S.on.heal && Math.hypot(S.on.x - x, S.on.z - z) < S.on.r * .7) { const o = S.on; if (r > o.r * .6 && o.r < big) { o.r = Math.min(big, Math.hypot(o.r, r * .7)); o.d = o.r * DEPTH; o.t = Math.min(o.t, .1); lay(S); } return o; }
      let S = pool.find(q => !q.on); if (!S) { S = pool.reduce((a, b) => (a.on.age > b.on.age ? a : b)); this.drop(S.on); }
      const o = { x, z, r, d: r * DEPTH, k: .01, t: 0, age: 0, a: Math.random() * 6.28, b: Math.random() * 6.28, soil, stone }; S.on = o; S.m.material = mt ? land.mmat : land.mat; S.m.applyFog = !mt; SCARS.push(o); lay(S); return o; },
    heal(o) { o.heal = true; o.t = 0; },
    drop(o) { const i = SCARS.indexOf(o); if (i >= 0) SCARS.splice(i, 1); const S = pool.find(q => q.on === o); if (S) { S.on = false; S.m.setEnabled(false); } recut(); },
    update(dt) { let moved = false; for (const S of pool) { const o = S.on; if (!o) continue; o.t += dt; o.age += dt;
        if (o.heal) { o.k = Math.max(0, 1 - smooth(Math.min(1, o.t / 2.2))); moved = true; if (o.t > 2.2) this.drop(o); }
        else if (o.k < 1) { const u = Math.min(1, o.t / .16); o.k = 1 - (1 - u) * (1 - u); moved = true; } }      // (it opens in a sixth of a second: a punch, not a sag)
      if (moved) redo(); return moved; },
  };
}
