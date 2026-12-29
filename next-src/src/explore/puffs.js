// BUBBLY TREES + ROCKS (The Island, steps 2 and 2b). Built in code at load: no download, a few dozen templates.
//
// Why puffs: the kit's trees were flat leaf cards: spiky silhouettes, every card shading on its own. Stylised games
// build crowns from big soft lumps and SHADE THE CROWN AS ONE SHAPE (normals pointing out from the whole crown: the
// "sphere normals" trick artists use; Polycount / Unreal forums / 80.lv), so light wraps round like a painted tree.
// Step 2b (Khaya: "add detail like those games do; not too perfectly round; fitting bark; our own twist"):
//  - crowns are LOPSIDED: puffs of mixed sizes, pushed off-centre, a gap or two, a small leafy FRINGE of little clumps
//    breaking the outline, and a couple of BRANCHES poking out with their own small tuft
//  - BARK: trunks twist, flare into ROOTS at the bottom, fork into limbs, and carry painted vertical grooves
//  - ROCKS: chunky and chiselled (half flat-facet shading = carved planes), layered bands, chipped, MOSS on the
//    upward faces, pebbles at the foot
//  - OUR TWIST, "THE ISLAND LISTENS": faint Signal-teal VEINS run up some trunks and through some rocks, glowing at
//    dusk and night; Signal CRYSTALS grow on some rocks; everything near a signal you haven't found glows brighter (the
//    island points the way); crowns sway in the wind and SHIVER when a Signal pulse goes off nearby.
// The glow mask rides in the vertex colour's alpha (1 = leaves, .98 = rock that never sways, below .95 = Signal), so it costs nothing extra to draw.
// Each template is ONE mesh (vertex colours) drawn with thin instances: about one draw call per template for the island.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { CreateCylinderVertexData } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { painterly, stone } from '../style/painterly.js';

const H = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
// albedos: picked so they land on the Signal Coast palette after the painted light (which brightens ~1.2x and warms)
const PAL = {
  canopyDeep: H('#3A7050'), canopy: H('#5E9A5A'), canopyTop: H('#86B96A'),
  pineDeep: H('#2E5E4C'), pine: H('#477E5A'), pineTop: H('#68A06A'),
  groveDeep: H('#2F6A66'), grove: H('#4E918A'), groveTop: H('#73B7A6'),
  bark: H('#6E5444'), barkDark: H('#4A3A31'), barkGroove: H('#3A2E28'),
  rock: H('#7E838D'), rockLight: H('#B8BCC2'), rockDark: H('#6E737D'), moss: H('#6E9A58'), crystal: H('#8FF5E2'),
};
// the Signal state every Signal-reactive thing reads (set by explore.js each frame): references, so one write updates all
export const SIGNAL = {
  glow: new Vector3(0, 0, 0),      // x = how strongly veins glow now (day cycle), y = extra glow near an unfound signal
  beacon: new Vector3(0, -999, 0), // the nearest signal you haven't found (world position)
  pulse: new Vector3(0, -999, 0),  // where the last Signal pulse went off
  right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0),   // which way the camera's right and up point (the leaves turn to it)
  clock: new Vector3(0, 99, 0),    // x = time (s), y = seconds since the last pulse
};
let DETAIL = 2;   // near-crown smoothness (icosphere subdivisions): 3 on laptops, 2 on phones (set by nature.js)
export function setPuffDetail(d) { DETAIL = d; }
function rng(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {   // smooth 3D value noise
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const f = t => t * t * (3 - 2 * t), u = f(xf), v = f(yf), w = f(zf), h = (a, b, c) => hash3(xi + a, yi + b, zi + c);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------- building blocks
function puff(r, sub, cx, cy, cz, sy, seed, bump = .32) {   // a lumpy ball
  sub = sub || 2;   // (0.44 bug: 0 was meant as 'the simplest ball', but Babylon reads 0 as 'not given' and makes its default: 320 triangles. The FAR trees cost four times the near ones)
  if (sub === 1 && r > 1.7 && THIN > .6) sub = 2;   // (a big ball with 20 sides reads as a hexagon; 0.113: on a phone its leaves hide that now)
  const vd = CreateIcoSphereVertexData({ radius: r, subdivisions: sub, flat: false }), P = vd.positions;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], k = 1 + (vnoise(x * 1.6 + seed, y * 1.6, z * 1.6) - .5) * bump;
    P[i] = cx + x * k; P[i + 1] = cy + y * k * sy; P[i + 2] = cz + z * k;
  }
  vd.ball = { r, sy, c: [cx, cy, cz] }; return vd;   // (kept for its coat of leaves)
}
function merge(list) {   // (plain loops: a leafy giant has too many numbers to hand over as arguments, `push(...all)` overflows)
  const pos = [], idx = [], nor = [], col = [], lea = [], add = (to, from, n, fill) => { for (let i = 0; i < n; i++) to.push(from ? from[i] : fill); };
  for (const vd of list) { const o = pos.length / 3, n = vd.positions.length;
    add(pos, vd.positions, n); add(nor, vd.normals, n, 0); add(lea, vd.leaf, n, 0); add(col, vd.colors, n / 3 * 4, 1);
    for (const i of vd.indices) idx.push(i + o); }
  const v = new VertexData(); v.positions = pos; v.indices = idx; v.normals = nor; v.colors = col; v.leaf = lea; return v;
}
// 0.113 LEAVES. The crowns were bare balls: you could count their corners against the sky. Now every ball wears a coat of leaf clumps.
// Each clump is a small ragged star of leaf tips that ALWAYS FACE THE CAMERA (the vertex shader opens them out, puffMaterial below), so the outline is
// ragged from every side, for a handful of triangles. They are lit as part of the whole round crown, never one by one: that is what keeps
// a stylised tree soft (the 'sphere normals' trick). Plain solid triangles, no see-through picture: on a phone those cost far more.
// COAT, per level of detail (0 near, 1 middle, 2 far): how many clumps per metre of ball, leaf tips on each, size (m)
const COAT = [{ n: 74, k: 6, size: .235 }, { n: 21, k: 4, size: .40 }, { n: 5, k: 4, size: .86 }];
let THIN = 1; export const setLeafCoat = k => { THIN = k; };   // (phones: fewer, see nature.js)
function coat(p, lod, seed, all = []) {
  const hidden = q => all.some(b => (b.c[0] !== p.c[0] || b.c[1] !== p.c[1] || b.c[2] !== p.c[2]) && ((q[0] - b.c[0]) ** 2 + ((q[1] - b.c[1]) / b.sy) ** 2 + (q[2] - b.c[2]) ** 2) < (b.r * .86) ** 2);   // (inside the ball next door: nobody will ever see it)
  const L = COAT[lod], n = Math.min(THIN < .6 ? (p.leaf > 1.2 ? [32, 8, 3] : [90, 24, 6])[lod] : 400, Math.max(3, Math.round(L.n * THIN * Math.pow(p.r, 1.25) / Math.pow(p.leaf || 1, 1.7)))), R = rng(seed * 31 + 7), pos = [], nor = [], idx = [], leaf = [], big = Math.min(1.5, .55 + p.r * .30) * (p.leaf || 1) * (lod ? 1 : Math.pow(THIN, -.3));
  for (let i = 0; i < n; i++) {
    // evenly spread over the ball (a sunflower spiral), then nudged, so there are no bald patches and no rows
    const y = 1 - (i + .5) / n * 2 + (R() - .5) * .18, rr = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + R() * .7, d = [Math.cos(a) * rr, y, Math.sin(a) * rr];
    const x = p.r * .97, at = [p.c[0] + d[0] * x, p.c[1] + d[1] * x * p.sy, p.c[2] + d[2] * x]; if (hidden(at)) continue; const s = L.size * big * (.75 + R() * .5), turn = R() * 6.283, tone = .15 + R() * .85;
    // one clump: a ragged star, every point a leaf tip, the notches between them at about half way in (solid, so no sky shows through)
    const o = pos.length / 3, put = (u, v, lit) => { pos.push(...at); nor.push(...d); leaf.push(u, v, Math.max(.02, tone + lit)); }; put(0, 0, -.30);   // (dark in its heart, light at the tips)
    for (let k = 0; k < L.k * 2; k++) { const b = turn + k / (L.k * 2) * 6.283 + (R() - .5) * .34, q = s * (k % 2 ? (lod ? .56 : .66) + R() * .12 : .80 + R() * .40); put(Math.cos(b) * q, Math.sin(b) * q, k % 2 ? -.10 : .16); }
    for (let k = 0; k < L.k * 2; k++) idx.push(o, o + 1 + k, o + 1 + (k + 1) % (L.k * 2)); }   // (wound to face the camera)
  const v = new VertexData(); v.positions = pos; v.normals = nor; v.indices = idx; v.leaf = leaf; return v;
}
// the crown: puffs, then ONE-SHAPE normals (an ellipsoid round the whole crown, 85%) and colour by height
function crown(puffs, colDeep, col, colTop, lod = 0, leaf = 1) {
  const vd = merge([...puffs, ...puffs.filter(p => p.ball && (lod === 0 || p.ball.r > .75)).map((p, i, a) => coat({ ...p.ball, leaf }, lod, i + 1, a.map(b => b.ball)))]), P = vd.positions, N = vd.normals;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  const c = lo.map((v, k) => (v + hi[k]) / 2), r = lo.map((v, k) => Math.max(.1, (hi[k] - v) / 2));
  vd.colors = [];
  for (let i = 0; i < P.length; i += 3) {
    let ex = (P[i] - c[0]) / (r[0] * r[0]), ey = (P[i + 1] - c[1]) / (r[1] * r[1]), ez = (P[i + 2] - c[2]) / (r[2] * r[2]);
    let l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l;
    let nx = N[i] * .15 + ex * .85, ny = N[i + 1] * .15 + ey * .85, nz = N[i + 2] * .15 + ez * .85; l = Math.hypot(nx, ny, nz) || 1;
    N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
    const h = (P[i + 1] - lo[1]) / (hi[1] - lo[1]), t = h * h * (3 - 2 * h), v = .92 + hash3(P[i] * 3, P[i + 1] * 3, P[i + 2] * 3) * .14;
    // painted clumps: each leaf clump takes its own step up or down the crown's three greens, so light and dark sit in patches as a
    // background painter dabs them, not in one smooth fade. The ball behind them is the deep green you see between the leaves
    const tone = vd.leaf[i + 2], t2 = tone ? Math.max(0, Math.min(1, t * .72 + (tone - .5) * .62 + .10)) : t * .55;
    const cc = t2 < .5 ? mixC(colDeep, col, t2 * 2) : mixC(col, colTop, (t2 - .5) * 2), v2 = tone ? .90 + tone * .18 : v * .92;
    vd.colors.push(cc[0] * v2, cc[1] * v2, cc[2] * v2, 1);
  }
  return vd;
}
// a bark limb from a to b (radius r0 -> r1): twisted, grooved, optional root flare and Signal vein
function limb(a, b, r0, r1, tess, { twist = 1.2, roots = 0, vein = false, seed = 1 } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), seg = L > 12 ? 14 : 6;   // (the giants get more rings, so their feet curve)
  const vd = CreateCylinderVertexData({ height: 1, diameterBottom: 2, diameterTop: 2, tessellation: tess, subdivisions: seg, cap: 0 });
  const P = vd.positions, C = [];
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L];
  const up = Math.abs(d[1]) < .95 ? [0, 1, 0] : [1, 0, 0];   // a frame around the limb's direction
  let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(...u); u = u.map(x => x / ul);
  const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const veinAng = seed * 2.4;
  for (let i = 0; i < P.length; i += 3) {
    const t = P[i + 1] + .5, ang0 = Math.atan2(P[i + 2], P[i]), ang = ang0 + t * twist;
    let r = r0 + (r1 - r0) * t;
    { const rt = L > 12 ? .16 : .22; if (roots && t < rt) r *= 1 + roots * Math.pow(1 - t / rt, 2.4) * (.5 + .5 * Math.cos(ang0 * 5 + seed)); }   // root flare with lobes
    r *= 1 + (vnoise(Math.cos(ang0) * 2 + seed, t * 4, Math.sin(ang0) * 2) - .5) * .25;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r, s = t * L;
    P[i] = a[0] + d[0] * s + u[0] * x + w[0] * z; P[i + 1] = a[1] + d[1] * s + u[1] * x + w[1] * z; P[i + 2] = a[2] + d[2] * s + u[2] * x + w[2] * z;
    const groove = Math.pow(Math.max(0, Math.cos(ang0 * tess * .5)), 6);   // painted vertical grooves
    const cc = mixC(mixC(PAL.barkDark, PAL.bark, Math.min(1, t * 1.4)), PAL.barkGroove, groove * .6);
    let alpha = 1;
    if (vein) { const da0 = ang0 - veinAng - Math.sin(t * 9) * .35, da = Math.abs(Math.atan2(Math.sin(da0), Math.cos(da0)));
      if (da < .42) alpha = .35 + da * 1.5; }                           // the Signal vein, wandering up the trunk
    C.push(cc[0], cc[1], cc[2], Math.min(1, alpha));
  }
  vd.colors = C;
  const N = []; VertexData.ComputeNormals(P, vd.indices, N); vd.normals = N;   // smooth normals for the bent shape
  return vd;
}
function fringe(R, ps, cx, cy, cz, rx, ry, n, seed) {   // little clumps on the crown's surface: break the perfect outline
  for (let i = 0; i < n; i++) { const a = R() * 6.283, e = (R() - .3) * 1.4;
    ps.push(puff(.35 + R() * .3, 0, cx + Math.cos(a) * Math.cos(e) * rx, cy + Math.sin(e) * ry, cz + Math.sin(a) * Math.cos(e) * rx, .9, seed + i, .5)); }
}

// ---------- templates (height in metres at scale 1; nature.js rescales). lod 0 = near, 1 = far
const TEMPLATES = {
  // 0.35 TREES WITH CHARACTER: round trees come in 5 personalities (v = which one), each a different silhouette, so a
  // field of trees reads like a cast, not copies. (nature.js scales every tree to the same height, so the character is
  // in the PROPORTIONS: where the crown sits, how wide, how it hangs, how the trunk stands.)
  //   0 PROUD   tall and upright, crown held high and narrow, a little top knot
  //   1 SLEEPY  wide, heavy crown that droops low at the edges, trunk leaning back as if dozing
  //   2 OLD     thick gnarled twisting trunk, big roots, extra crooked branches, a lopsided crown
  //   3 CURIOUS the whole tree leans out to one side, crown pushed forward, like it's peeking at the path
  //   4 LITTLE  short trunk, big round head: cute proportions, the youngster
  round: (seed, lod, v = 0) => { const R = rng(seed), sub = lod ? 1 : DETAIL, ps = [], vein = R() < .3;
    const C = [{ cy: 6.8, w: .78, lean: .2, droop: 0, tk: 1, tw: 1, br: 1, top: 2 },     // proud
               { cy: 5.4, w: 1.28, lean: .9, droop: 1, tk: 1, tw: 1.2, br: 1, top: 0 },   // sleepy
               { cy: 6.1, w: 1.1, lean: .6, droop: .3, tk: 1.5, tw: 2.8, br: 3, top: 1 }, // old
               { cy: 6.0, w: .95, lean: 2.2, droop: 0, tk: .9, tw: .8, br: 1, top: 1 },   // curious
               { cy: 3.9, w: 1.0, lean: .15, droop: 0, tk: .78, tw: .6, br: 0, top: 1 }   // little
             ][v % 5];
    const la = R() * 6.283, ox = Math.cos(la) * C.lean + (R() - .5) * .4, oz = Math.sin(la) * C.lean + (R() - .5) * .4;   // where the crown sits off the trunk
    const little = v % 5 === 4, r0 = (little ? 2.3 : 2.1 + R() * .5) * Math.max(.85, C.w), n = little ? 4 : 4 + (R() * 3 | 0);
    ps.push(puff(r0, sub, ox, C.cy + R() * .4, oz, little ? .9 : .82, seed));
    for (let i = 0; i < n; i++) { if (R() < .15) continue;                       // a gap now and then
      const a = i / n * 6.283 + R() * .8, d = (1.4 + R() * .9) * C.w;
      ps.push(puff((1.1 + R() * .9) * (little ? .9 : 1), sub, ox + Math.cos(a) * d, C.cy - 1 + R() * 2.2 - C.droop * 1.1, oz + Math.sin(a) * d, .7 + R() * .3, seed + i)); }
    if (C.droop) for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + R(), d = 2.5 * C.w;   // SLEEPY: heavy clumps hanging low round the rim
      ps.push(puff(.9 + R() * .4, sub, ox + Math.cos(a) * d, C.cy - 2.1 - R() * .5, oz + Math.sin(a) * d, .75, seed + 60 + i)); }
    for (let k = 0; k < C.top; k++)                                              // top knot(s): PROUD stacks two
      ps.push(puff((1.2 + R() * .4) * (k ? .7 : 1), lod && k ? 0 : sub, ox + (R() - .5) * 1.2, C.cy + 1.6 + k * 1.3 + R() * .4, oz + (R() - .5) * 1.2, .9, seed + 9 + k));
    if (!lod) fringe(R, ps, ox, C.cy + .1, oz, 2.8 * C.w, 1.8, 10, seed + 20);
    const parts = [], br = lod ? Math.min(1, C.br) : C.br + (R() * 2 | 0);       // branches poking out, each with a tuft
    for (let i = 0; i < br; i++) { const a = R() * 6.283, y0 = (C.cy - 2.6) + R() * 1.2, len = 2.6 + R() * 1.2, tip = [Math.cos(a) * len, y0 + 1.4 + R() * (C.tw > 2 ? -.8 : 1), Math.sin(a) * len];
      parts.push(limb([ox * .3, y0, oz * .3], tip, .14 * C.tk, .06, 5, { twist: .6 * C.tw, seed: seed + i }));
      ps.push(puff(.6 + R() * .3, lod ? 0 : 1, tip[0] * 1.05, tip[1] + .2, tip[2] * 1.05, .8, seed + 40 + i)); }
    parts.push(limb([0, 0, 0], [ox * .7, C.cy - .6, oz * .7], .34 * C.tk, .2 * C.tk, lod ? 6 : 9, { twist: 1.4 * C.tw, roots: 1.3 * C.tk, vein, seed }));
    return [crown(ps, PAL.canopyDeep, PAL.canopy, PAL.canopyTop, lod), ...parts]; },
  // 0.44 THE GIANTS of the woods (about 24 m; nature.js sets the height). You walk UNDER these: the crown starts ten metres up, the
  // trunk is as thick as a doorway is wide, and roots stand out like buttresses. v = 0 CATHEDRAL (wide flat roofs of leaves, light
  // falls between them), 1 ELDER (leaning, forked, crowded crown), 2 SPIRE (a giant conifer). lod 2 = far away: a handful of lumps
  giant: (seed, lod, v = 0) => { const R = rng(seed), sub = lod === 0 ? DETAIL : Math.max(1, DETAIL - 1),   /* (0.79 phones: mid-distance crowns one step coarser, a quarter of the triangles) */  ps = [], parts = [], vein = R() < .35, tess = lod ? (lod > 1 ? 5 : 7) : 11;
    if (v % 3 === 2) { const n = lod > 1 ? 4 : 6;                                   // SPIRE
      for (let i = 0; i < n; i++) { const t = i / (n - 1), r = 5.2 - t * 3.9; ps.push(puff(r, sub, (R() - .5) * .8, 9.5 + t * 13.5, (R() - .5) * .8, .42 + R() * .1, seed + i, .34));
        if (!lod) for (let k = 0; k < 4; k++) { const a = R() * 6.283; ps.push(puff(1.0 + R() * .5, 1, Math.cos(a) * r * .93, 9.0 + t * 13.5 - r * .16, Math.sin(a) * r * .93, .6, seed + i * 9 + k, .4)); } }
      ps.push(puff(1.1, sub, 0, 24.6, 0, 1.5, seed + 7));
      parts.push(limb([0, 0, 0], [0, 19, 0], .86, .34, tess, { twist: .5, roots: 1.2, vein, seed }));
      return [crown(ps, PAL.pineDeep, PAL.pine, PAL.pineTop, lod, 1.6), ...parts]; }
    const elder = v % 3 === 1, la = R() * 6.283, lean = elder ? 2.6 : .7, ox = Math.cos(la) * lean, oz = Math.sin(la) * lean, cy = elder ? 15.2 : 16.4, W = elder ? 4.6 : 6.4, n = lod > 1 ? 4 : elder ? 7 : 6;
    ps.push(puff(elder ? 5.0 : 5.4, sub, ox, cy + 2.2, oz, elder ? .72 : .46, seed, .26));
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * .7, d = W * (.78 + R() * .34), up = elder ? (R() - .35) * 4.2 : (i % 2 ? 1.2 : -1.5) + R() * .8;
      ps.push(puff((elder ? 2.9 : 3.5) + R() * 1.1, sub, ox + Math.cos(a) * d, cy + up, oz + Math.sin(a) * d, elder ? .66 : .42, seed + i, .28));
      if (lod < 2 && i % 2 === 0) parts.push(limb([ox * .55, cy - 6.2 + R(), oz * .55], [ox + Math.cos(a) * d * .8, cy + up - .8, oz + Math.sin(a) * d * .8], .40, .15, lod ? 4 : 6, { twist: .8, seed: seed + i })); }   // the limbs that carry each roof
    if (!lod) { fringe(R, ps, ox, cy, oz, W + 2.4, 2.2, 14, seed + 20);
      for (let i = 0; i < 5; i++) { const a = R() * 6.283, d = W * (.5 + R() * .5); ps.push(puff(.8 + R() * .5, 1, ox + Math.cos(a) * d, cy - 2.9 - R() * .9, oz + Math.sin(a) * d, 1.0, seed + 70 + i, .4)); } }   // leaves hanging under the roof
    parts.push(limb([0, 0, 0], [ox * .9, cy + 1.8, oz * .9], elder ? 1.05 : .92, .46, tess, { twist: elder ? 2.2 : 1.0, roots: 1.5, vein, seed }));
    return [crown(ps, PAL.canopyDeep, PAL.canopy, PAL.canopyTop, lod, 1.75), ...parts]; },
  pine: (seed, lod) => { const R = rng(seed), sub = lod ? 1 : DETAIL, ps = [], vein = R() < .2;
    const tiers = lod ? 4 : 4 + (R() * 2 | 0);
    for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), r = 2.2 - t * 1.5 + (R() - .5) * .3;
      ps.push(puff(r, sub, (R() - .5) * .35, 2.4 + t * 6.8, (R() - .5) * .35, (lod ? .82 : .55) + R() * .12, seed + i, .42));
      if (!lod) for (let k = 0; k < 3; k++) { const a = R() * 6.283; ps.push(puff(.4 + R() * .2, 0, Math.cos(a) * r * .95, 2.2 + t * 6.8 - r * .2, Math.sin(a) * r * .95, .7, seed + i * 9 + k, .5)); } }   // drooping tips
    ps.push(puff(.5, sub, 0, 10, 0, 1.4, seed + 7));
    return [crown(ps, PAL.pineDeep, PAL.pine, PAL.pineTop, lod, .8), limb([0, 0, 0], [0, 9.8, 0], .3, .05, lod ? 5 : 7, { twist: .5, roots: .9, vein, seed })]; },
  grove: (seed, lod) => { const R = rng(seed), sub = lod ? 1 : DETAIL, ps = [], parts = [];
    const lean = [(R() - .5) * 3, 0, (R() - .5) * 3], top = [lean[0], 10.5, lean[2]];
    parts.push(limb([0, 0, 0], top, 1, .5, lod ? 6 : 10, { twist: 2.6, roots: 1.6, vein: true, seed }));   // the grove is old and full of Signal: every trunk has a vein
    for (let k = 0; k < (lod ? 2 : 3); k++) { const a = R() * 6.283 + k * 2.1, tip = [top[0] + Math.cos(a) * 3.6, 13 + R() * 1.5, top[2] + Math.sin(a) * 3.6];
      parts.push(limb(top, tip, .42, .16, lod ? 5 : 7, { twist: 1.2, vein: k === 0, seed: seed + k }));
      ps.push(puff(2.1 + R() * .7, sub, tip[0], tip[1] + 1, tip[2], .65, seed + 10 + k));
      if (!lod) fringe(R, ps, tip[0], tip[1] + 1, tip[2], 2.3, 1.3, 6, seed + 30 + k * 7); }
    ps.push(puff(2.6, sub, top[0], 13.6, top[2], .7, seed + 11));
    return [crown(ps, PAL.groveDeep, PAL.grove, PAL.groveTop, lod), ...parts]; },
  bush: (seed, lod) => { const R = rng(seed), sub = lod ? 1 : DETAIL, ps = [];
    const n = 3 + (R() * 3 | 0);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(), d = i ? .45 + R() * .3 : 0; ps.push(puff(.5 + R() * .35, sub, Math.cos(a) * d, .5 + R() * .3, Math.sin(a) * d, .75 + R() * .2, seed + i)); }
    if (!lod) fringe(R, ps, 0, .6, 0, .9, .45, 5, seed + 50);
    return [crown(ps, PAL.canopyDeep, PAL.canopy, PAL.canopyTop, lod, .62)]; },
  // ROCK: a lumpy chiselled boulder + moss on top + pebbles; some carry Signal crystals and a seam
  rock: (seed, lod) => { const R = rng(seed), out = [];
    const vd = puff(1, 2, 0, .55, 0, .7 + R() * .25, seed, .55), P = vd.positions, I = vd.indices;
    for (let i = 0; i < P.length; i += 3) { P[i] *= 1 + (R() - .5) * .1 + (P[i] > 0 ? .25 : 0); P[i + 1] = Math.max(-.05, P[i + 1]);   // longer one way, flat-ish base
      P[i + 1] = Math.round(P[i + 1] * 6) / 6 * .35 + P[i + 1] * .65; }                                                                // layered bands: shelves in the height
    // half carved planes, half smooth: face normals blended with smooth ones (unshared vertices per face)
    const NS = []; VertexData.ComputeNormals(P, I, NS);
    const fp = [], fi = [], fn = [];
    for (let t = 0; t < I.length; t += 3) { const ia = I[t] * 3, ib = I[t + 1] * 3, ic = I[t + 2] * 3;
      const ax = P[ib] - P[ia], ay = P[ib + 1] - P[ia + 1], az = P[ib + 2] - P[ia + 2], bx = P[ic] - P[ia], by = P[ic + 1] - P[ia + 1], bz = P[ic + 2] - P[ia + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (nx * NS[ia] + ny * NS[ia + 1] + nz * NS[ia + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; }   // (face the same way as the smooth normal)
      for (const iv of [ia, ib, ic]) { fp.push(P[iv], P[iv + 1], P[iv + 2]);
        const mx = nx * .55 + NS[iv] * .45, my = ny * .55 + NS[iv + 1] * .45, mz = nz * .55 + NS[iv + 2] * .45, ml = Math.hypot(mx, my, mz) || 1; fn.push(mx / ml, my / ml, mz / ml); fi.push(fi.length); } }
    const flat = new VertexData(); flat.positions = fp; flat.indices = fi; flat.normals = fn;
    const vein = R() < .25, crystals = !lod && R() < .22, C = [];
    for (let i = 0; i < fp.length; i += 3) {
      const ny = fn[i + 1], n = vnoise(fp[i] * 2.2 + seed, fp[i + 1] * 2.2, fp[i + 2] * 2.2);
      let c = mixC(PAL.rockDark, PAL.rockLight, Math.min(1, Math.max(0, fp[i + 1] * .9 + (n - .5) * .5)));
      if (n < .3) c = mixC(c, PAL.rockDark, .5);                                  // cracks / chips
      if (ny > .42 && n > .3) c = mixC(c, PAL.moss, Math.min(1, (ny - .42) * 3) * .95);   // moss on the upward faces
      let a = .98; if (vein && Math.abs(Math.sin(fp[i] * 2.6 + fp[i + 2] * 1.7 + Math.sin(fp[i + 1] * 5) * .6)) < .09) a = .4;   // a thin Signal seam
      C.push(c[0], c[1], c[2], a); }
    flat.colors = C; out.push(flat);
    if (!lod) for (let k = 0; k < 4; k++) { const a = R() * 6.283, d = 1.1 + R() * .5, pb = puff(.12 + R() * .1, 0, Math.cos(a) * d, .06, Math.sin(a) * d, .7, seed + k, .5);
      pb.colors = []; for (let i = 0; i < pb.positions.length / 3; i++) pb.colors.push(...PAL.rock, .98); out.push(pb); }   // pebbles
    if (crystals) for (let k = 0; k < 2 + (R() * 3 | 0); k++) {                   // Signal crystals: tall glowing hex points
      const a = R() * 6.283, h = .5 + R() * .7, cv = CreateCylinderVertexData({ height: h, diameterTop: 0, diameterBottom: .16 + R() * .1, tessellation: 6 });
      const tilt = .3 + R() * .4, base = [Math.cos(a) * .4, .7 + R() * .2, Math.sin(a) * .4], cp = cv.positions;
      for (let i = 0; i < cp.length; i += 3) { const y = cp[i + 1] + h / 2, x = cp[i], z = cp[i + 2];
        cp[i] = base[0] + x + Math.cos(a) * y * tilt; cp[i + 1] = base[1] + y; cp[i + 2] = base[2] + z + Math.sin(a) * y * tilt; }
      const cn = []; VertexData.ComputeNormals(cp, cv.indices, cn); cv.normals = cn;
      cv.colors = []; for (let i = 0; i < cp.length / 3; i++) cv.colors.push(...PAL.crystal, 0); out.push(cv); }
    return out; },
};

// one template mesh, ready for thin instances. Returns { mesh, lo, hi } (height range, for scaling)
export function makePuffTree(scene, kind, seed, lod, material, v = 0) {
  const vd = merge(TEMPLATES[kind](seed, lod, v)), m = new Mesh(`puff_${kind}_${seed}_${lod}`, scene);
  vd.applyToMesh(m); m.setVerticesData('leaf', vd.leaf, false, 3); m.material = material; m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true;
  m.useVertexColors = true; m.hasVertexAlpha = true;   // (alpha = the Signal glow mask; the material stays opaque)
  let lo = 1e9, hi = -1e9; for (let i = 1; i < vd.positions.length; i += 3) { lo = Math.min(lo, vd.positions[i]); hi = Math.max(hi, vd.positions[i]); }
  return { mesh: m, lo, hi };
}
// the shared material: painted shader + wind sway + pulse shiver (vertex) + Signal glow (fragment)
export function puffMaterial(scene) {
  const m = painterly(scene, 'puffs', null, { stroke: .12, real: .4, floor: .40, rock: stone(1.15, 'step(.955,vColor.a)*step(vColor.a,.99)', .9) });
  m.transparencyMode = 0;                                       // OPAQUE, even though the mesh has vertex alpha (it's a glow mask, not see-through)
  m.AddUniform('sGlow', 'vec3', SIGNAL.glow); m.AddUniform('sBeacon', 'vec3', SIGNAL.beacon);
  m.AddUniform('sLift', 'float', .34); m.AddUniform('sRight', 'vec3', SIGNAL.right); m.AddUniform('sUp', 'vec3', SIGNAL.up); m.AddUniform('sPulse', 'vec3', SIGNAL.pulse); m.AddUniform('sClock', 'vec3', SIGNAL.clock);
  scene.onBeforeCameraRenderObservable.add(c => { c.getDirectionToRef(Vector3.RightReadOnly, SIGNAL.right); c.getDirectionToRef(Vector3.UpReadOnly, SIGNAL.up); });
  // leaves are the green-ish vertices (green above red): only they sway / shiver; trunks and rocks stay put.
  // The higher on the tree (model height), the more it moves.
  m.AddAttribute('leaf'); m.Vertex_Definitions('attribute vec3 leaf;varying float vLeaf;'); m.Fragment_Definitions((m.CustomParts?.Fragment_Definitions || '') + '\nvarying float vLeaf;');
  m.Vertex_After_WorldPosComputed(`
  vLeaf=leaf.z;
  if(leaf.z>0.){                                                        // open the clump out toward the camera, and let it flutter a little
        float ls=length(finalWorld[1].xyz),fl=sin(sClock.x*2.1+worldPos.y*3.+worldPos.x*2.)*.10; vec2 lo=vec2(leaf.x-leaf.y*fl,leaf.y+leaf.x*fl)*ls;
    worldPos.xyz+=sRight*lo.x+sUp*lo.y+cross(sUp,sRight)*sLift*ls;
  }
  #ifdef VERTEXCOLOR
    float leafy=step(color.r+.03,color.g)*step(color.b,color.g+.2)*clamp(position.y*.12,0.,1.)*step(.99,color.a);
    float sway=sin(sClock.x*1.2+worldPos.x*.21+worldPos.z*.17)*.07+sin(sClock.x*2.3+worldPos.z*.4)*.03;
    float pd=distance(worldPos.xz,sPulse.xz);
    float shiver=exp(-sClock.y*2.5)*exp(-pd/22.)*sin(sClock.x*38.+worldPos.y*3.)*.16;
    worldPos.x+=(sway+shiver)*leafy; worldPos.z+=(sway*.6-shiver*.7)*leafy;
  #endif`);
  m.Fragment_Before_FragColor(`
  #ifdef VERTEXCOLOR
  #ifdef VERTEXALPHA
    float vein=1.-vColor.a; vein*=step(.05,vein);
    float nearB=1.-smoothstep(10.,55.,distance(vPositionW.xz,sBeacon.xz));
    color.rgb+=vec3(.37,.95,.85)*vein*(sGlow.x+sGlow.y*nearB+.15*step(.9,vein));
  #endif
  #endif
    color.a=1.;`);
  return m;
}
