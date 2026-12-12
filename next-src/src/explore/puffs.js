// BUBBLY TREES (The Island, step 2). Khaya: "The tree leaves are too sharp. Fortnite's are bubbly."
// The kit's trees are made of flat leaf cards: spiky silhouettes, and every card shades on its own (noisy light/dark
// patches). Stylised games solve both the same way:
//  1. the crown is built from a few big, soft, lumpy PUFFS (rounded shapes, no cards, no cut-outs), and
//  2. the crown is SHADED AS ONE SHAPE: every vertex normal points out from the centre of the whole crown (the
//     "sphere normals" trick: artists transfer normals from a sphere or hull onto the foliage; Polycount, Unreal
//     forums, 80.lv). The light then wraps round the crown smoothly, like a painted tree, and the painted shader's
//     soft bands do the rest.
// Built here in code at load (no download): a handful of templates (round trees, pines, grove trees, bushes) at two
// detail levels; each template is ONE mesh (trunk + crown, vertex-coloured) drawn with thin instances: about one draw
// call per template for the whole island. Colours are the Signal Coast palette (MILESTONE_ISLAND.md).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { CreateCylinderVertexData } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { painterly } from '../style/painterly.js';

const H = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
// albedos: picked so they land on the palette after the painted light (which brightens ~1.2x and warms)
const PAL = {
  canopyDeep: H('#3A7050'), canopy: H('#5E9A5A'), canopyTop: H('#86B96A'),     // round trees: deep canopy -> sage on top
  pineDeep: H('#2E5E4C'), pine: H('#477E5A'), pineTop: H('#68A06A'),           // pines: cooler, a step darker
  groveDeep: H('#2F6A66'), grove: H('#4E918A'), groveTop: H('#73B7A6'),        // the twisted grove: teal-green (the Signal nearby)
  bark: H('#6E5444'), barkDark: H('#4E3C33'),
};
let DETAIL = 2;   // near-crown smoothness (icosphere subdivisions): 3 on laptops, 2 on phones (set by nature.js)
export function setPuffDetail(d) { DETAIL = d; }
function rng(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {   // smooth 3D value noise (for the lumps)
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const f = t => t * t * (3 - 2 * t), u = f(xf), v = f(yf), w = f(zf), h = (a, b, c) => hash3(xi + a, yi + b, zi + c);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

// one lumpy puff (an icosphere pushed in and out by smooth noise), moved to (cx, cy, cz), squashed by sy
function puff(r, sub, cx, cy, cz, sy, seed) {
  const vd = CreateIcoSphereVertexData({ radius: r, subdivisions: sub, flat: false });
  const P = vd.positions;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], k = 1 + (vnoise(x * 1.6 + seed, y * 1.6, z * 1.6) - .5) * .32;
    P[i] = cx + x * k; P[i + 1] = cy + y * k * sy; P[i + 2] = cz + z * k;
  }
  return vd;
}
// merge vertex data lists into one
function merge(list) {
  const pos = [], idx = [], nor = [], col = [];
  for (const vd of list) { const o = pos.length / 3;
    pos.push(...vd.positions); nor.push(...(vd.normals || new Array(vd.positions.length).fill(0)));
    for (const i of vd.indices) idx.push(i + o);
    col.push(...(vd.colors || new Array(vd.positions.length / 3 * 4).fill(1))); }
  const v = new VertexData(); v.positions = pos; v.indices = idx; v.normals = nor; v.colors = col; return v;
}
const paint = (vd, c) => { vd.colors = []; for (let i = 0; i < vd.positions.length / 3; i++) vd.colors.push(c[0], c[1], c[2], 1); return vd; };

// the crown: puffs, then ONE-SHAPE normals (from an ellipsoid round the whole crown, 85% of the way) and colour by height
function crown(puffs, colDeep, col, colTop) {
  const vd = merge(puffs), P = vd.positions, N = vd.normals;
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  const c = lo.map((v, k) => (v + hi[k]) / 2), r = lo.map((v, k) => Math.max(.1, (hi[k] - v) / 2));
  vd.colors = [];
  for (let i = 0; i < P.length; i += 3) {
    let ex = (P[i] - c[0]) / (r[0] * r[0]), ey = (P[i + 1] - c[1]) / (r[1] * r[1]), ez = (P[i + 2] - c[2]) / (r[2] * r[2]);
    let l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l;
    let nx = N[i] * .15 + ex * .85, ny = N[i + 1] * .15 + ey * .85, nz = N[i + 2] * .15 + ez * .85; l = Math.hypot(nx, ny, nz) || 1;
    N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
    const h = (P[i + 1] - lo[1]) / (hi[1] - lo[1]), t = h * h * (3 - 2 * h), v = .94 + hash3(P[i] * 3, P[i + 1] * 3, P[i + 2] * 3) * .1;
    const a = t < .5 ? colDeep : col, b = t < .5 ? col : colTop, u = t < .5 ? t * 2 : (t - .5) * 2;
    vd.colors.push((a[0] + (b[0] - a[0]) * u) * v, (a[1] + (b[1] - a[1]) * u) * v, (a[2] + (b[2] - a[2]) * u) * v, 1);
  }
  return vd;
}
function trunk(h, r0, r1, tess, lean = 0) {
  const vd = CreateCylinderVertexData({ height: h, diameterBottom: r0 * 2, diameterTop: r1 * 2, tessellation: tess, cap: 1 });
  const P = vd.positions; for (let i = 0; i < P.length; i += 3) { P[i + 1] += h / 2; P[i] += lean * (P[i + 1] / h) * (P[i + 1] / h); }
  const C = []; for (let i = 0; i < P.length / 3; i++) { const t = P[i * 3 + 1] / h; C.push(...PAL.barkDark.map((v, k) => v + (PAL.bark[k] - v) * t), 1); }
  vd.colors = C; return vd;
}

// templates, each `height` metres tall at scale 1 (nature.js scales them per tree). lod 0 = near, 1 = far
const TEMPLATES = {
  round: (seed, lod) => { const R = rng(seed), sub = lod ? 1 : DETAIL, ps = [], n = 5 + (R() * 3 | 0);
    ps.push(puff(2.3, sub, 0, 6.4, 0, .85, seed));
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(), d = 1.5 + R() * .6; ps.push(puff(1.5 + R() * .6, sub, Math.cos(a) * d, 5.5 + R() * 1.6, Math.sin(a) * d, .85, seed + i)); }
    if (!lod) ps.push(puff(1.4, sub, (R() - .5), 7.9, (R() - .5), .9, seed + 9));
    return [crown(ps, PAL.canopyDeep, PAL.canopy, PAL.canopyTop), trunk(5.2, .32, .2, lod ? 5 : 7, (R() - .5) * .6)]; },
  pine: (seed, lod) => { const R = rng(seed), sub = lod ? 1 : DETAIL, ps = [];
    const tiers = lod ? 3 : 4; for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), r = 2.1 - t * 1.4;
      ps.push(puff(r, sub, (R() - .5) * .2, 2.6 + t * 6.6, (R() - .5) * .2, .62, seed + i)); }
    ps.push(puff(.55, sub, 0, 10.1, 0, 1.3, seed + 7));
    return [crown(ps, PAL.pineDeep, PAL.pine, PAL.pineTop), trunk(3, .26, .18, lod ? 5 : 6)]; },
  grove: (seed, lod) => { const R = rng(seed), sub = lod ? 1 : DETAIL, ps = [];
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + R() * .5, d = 2.4 + R(); ps.push(puff(2 + R() * .8, sub, Math.cos(a) * d, 11 + R() * 2.5, Math.sin(a) * d, .7, seed + i)); }
    ps.push(puff(2.8, sub, 0, 13, 0, .75, seed + 11));
    return [crown(ps, PAL.groveDeep, PAL.grove, PAL.groveTop), trunk(11.5, .9, .45, lod ? 6 : 9, (R() - .5) * 2.4)]; },
  bush: (seed, lod) => { const R = rng(seed), sub = lod ? 1 : DETAIL, ps = [];
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + R(), d = i ? .55 : 0; ps.push(puff(.65 + R() * .25, sub, Math.cos(a) * d, .55 + R() * .25, Math.sin(a) * d, .8, seed + i)); }
    return [crown(ps, PAL.canopyDeep, PAL.canopy, PAL.canopyTop)]; },
};

// makes a template mesh, ready for thin instances. Returns { mesh, lo, hi } (lo/hi = height range, for scaling)
export function makePuffTree(scene, kind, seed, lod, material) {
  const vd = merge(TEMPLATES[kind](seed, lod)), m = new Mesh(`puff_${kind}_${seed}_${lod}`, scene);
  vd.applyToMesh(m); m.material = material; m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true;
  m.useVertexColors = true; m.hasVertexAlpha = false;
  let lo = 1e9, hi = -1e9; for (let i = 1; i < vd.positions.length; i += 3) { lo = Math.min(lo, vd.positions[i]); hi = Math.max(hi, vd.positions[i]); }
  return { mesh: m, lo, hi };
}
// the shared material: the painted shader, softer stroke (puffs are already shaped), a gentle floor so crowns never go
// muddy on the shadow side
export function puffMaterial(scene) { return painterly(scene, 'puffs', null, { stroke: .12, real: .4, floor: .3 }); }
