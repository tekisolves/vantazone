// RUIN (0.89): buildings that come down. The town is made of three models, so three models are cut up (once, while the game loads) into
// CELLS: storeys and bays, each with its piece of wall, a slab of floor, a column and an inner wall. A building stands as one cheap copy
// until something breaks a cell; then it is swapped for its cut-up twin, which looks the same and can come apart.
//
// Every cell knows what holds it up (Red Faction: Guerrilla's idea: knock out enough supports and the weight does the rest):
//   - a cell that loses its way down to the ground falls
//   - a storey that has lost half its cells can't carry what's above it: it gives, and everything over it comes down, leaning the way it
//     was weakened. Hit a corner and it goes over that corner; take the whole foot away and it drops straight
//   - what falls hits what's below and breaks that too, storey by storey
// The anime beat: when a storey gives, nothing moves for half a second. Light in the cracks, a groan. Then all of it.
// Big pieces stay big (a corner with its windows still in it), about half burst into rubble, and what lies there is cover you can climb.
//
// Cost: the twin is drawn with the same number of draws as the building it replaces. The cells are moved by the graphics chip, like the
// bones of a body (one bone a cell), and only while they move. Phones get bigger cells, and three ruins at a time.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { painterly } from '../style/painterly.js';

export const WALL = { tough: .8, storey: .5, hold: .45, G: 17 };   // energy to break one cell; share of a storey that must stand; the held breath (s); gravity
const rr = (a, b) => a + Math.random() * (b - a);

// cut every triangle along the cell walls, then hand each piece to its cell
function carve(vd, G) { const P = Array.from(vd.positions), N = Array.from(vd.normals), U = vd.uvs ? Array.from(vd.uvs) : null, I = vd.indices, cuts = [];
  for (let a = 0; a < 3; a++) for (let i = 1; i < G.n[a]; i++) cuts.push([a, G.lo[a] + G.s[a] * i]);
  const mid = (a, b, t) => { const k = P.length / 3; for (let j = 0; j < 3; j++) P.push(P[a * 3 + j] + (P[b * 3 + j] - P[a * 3 + j]) * t); for (let j = 0; j < 3; j++) N.push(N[a * 3 + j] + (N[b * 3 + j] - N[a * 3 + j]) * t); if (U) for (let j = 0; j < 2; j++) U.push(U[a * 2 + j] + (U[b * 2 + j] - U[a * 2 + j]) * t); return k; };
  let T = []; for (let i = 0; i < I.length; i += 3) T.push([I[i], I[i + 1], I[i + 2]]);
  for (const [ax, w] of cuts) { const out = []; for (const t of T) { const d = [P[t[0] * 3 + ax] - w, P[t[1] * 3 + ax] - w, P[t[2] * 3 + ax] - w], e = 1e-3; if ((d[0] <= e && d[1] <= e && d[2] <= e) || (d[0] >= -e && d[1] >= -e && d[2] >= -e)) { out.push(t); continue; }
      const s = d.map(v => v > 0), n = s[0] + s[1] + s[2], o = n === 1 ? s.indexOf(true) : s.indexOf(false), a = t[o], b = t[(o + 1) % 3], c = t[(o + 2) % 3], m1 = mid(a, b, d[o] / (d[o] - d[(o + 1) % 3])), m2 = mid(a, c, d[o] / (d[o] - d[(o + 2) % 3])); out.push([a, m1, m2], [m1, b, c], [m1, c, m2]); } T = out; }
  const map = new Map(), p = [], nn = [], u = U ? [] : null, idx = [], ji = [], jw = [];
  for (const t of T) { const c = cellOf(G, (P[t[0] * 3] + P[t[1] * 3] + P[t[2] * 3]) / 3, (P[t[0] * 3 + 1] + P[t[1] * 3 + 1] + P[t[2] * 3 + 1]) / 3, (P[t[0] * 3 + 2] + P[t[1] * 3 + 2] + P[t[2] * 3 + 2]) / 3);
    for (const v of t) { const key = v * 256 + c; let k = map.get(key); if (k === undefined) { k = p.length / 3; map.set(key, k); p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); nn.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); if (u) u.push(U[v * 2], U[v * 2 + 1]); ji.push(c, 0, 0, 0); jw.push(1, 0, 0, 0); } idx.push(k); } }
  const o = new VertexData(); o.positions = p; o.normals = nn; if (u) o.uvs = u; o.indices = idx; o.matricesIndices = ji; o.matricesWeights = jw; return o; }
const cellOf = (G, x, y, z) => { const c = [x, y, z].map((v, a) => Math.max(0, Math.min(G.n[a] - 1, Math.floor((v - G.lo[a]) / G.s[a])))); return c[0] + G.n[0] * (c[2] + G.n[2] * c[1]); };

// what was behind the wall: in every cell a floor slab with a bitten edge, a column, and the back of the outer walls
function innards(G) { const p = [], n = [], c = [], i = [], ji = [], jw = []; let cell = 0;
  const box = (x0, x1, y0, y1, z0, z1, col, rag = 0) => { const q = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map(v => v.map((w, k) => w + (k === 1 ? 0 : rr(-rag, rag))));
    for (const [f, nn, l] of [[[0, 1, 2, 3], [0, 0, -1], .8], [[5, 4, 7, 6], [0, 0, 1], .9], [[4, 0, 3, 7], [-1, 0, 0], .74], [[1, 5, 6, 2], [1, 0, 0], .86], [[3, 2, 6, 7], [0, 1, 0], 1.08], [[4, 5, 1, 0], [0, -1, 0], .6]]) { const o = p.length / 3; for (const k of f) { p.push(...q[k]); n.push(...nn); c.push(col[0] * l, col[1] * l, col[2] * l, 1); ji.push(cell, 0, 0, 0); jw.push(1, 0, 0, 0); } i.push(o, o + 2, o + 1, o, o + 3, o + 2, o, o + 1, o + 2, o, o + 2, o + 3); } };
  const slab = [.62, .60, .56], plaster = [[.66, .58, .48], [.52, .60, .58], [.68, .62, .54], [.58, .50, .46]], bar = [.36, .22, .16];
  for (let y = 0; y < G.n[1]; y++) for (let z = 0; z < G.n[2]; z++) for (let x = 0; x < G.n[0]; x++) { cell = x + G.n[0] * (z + G.n[2] * y); const X = G.lo[0] + x * G.s[0], Y = G.lo[1] + y * G.s[1], Z = G.lo[2] + z * G.s[2], [sx, sy, sz] = G.s, g = .32, w = .22, wall = plaster[(y * 7 + x * 3 + z) % 4];
    const x0 = x ? X + .06 : X + g, x1 = x < G.n[0] - 1 ? X + sx - .06 : X + sx - g, z0 = z ? Z + .06 : Z + g, z1 = z < G.n[2] - 1 ? Z + sz - .06 : Z + sz - g;
    box(x0, x1, Y + .02, Y + .34, z0, z1, slab, .05); box(x0 + .5, x0 + .95, Y + .34, Y + sy, z0 + .5, z0 + .95, slab, .03);
    if (!x) box(X + g, X + g + w, Y + .3, Y + sy, z0, z1, wall); if (x === G.n[0] - 1) box(X + sx - g - w, X + sx - g, Y + .3, Y + sy, z0, z1, wall); if (!z) box(x0, x1, Y + .3, Y + sy, Z + g, Z + g + w, wall); if (z === G.n[2] - 1) box(x0, x1, Y + .3, Y + sy, Z + sz - g - w, Z + sz - g, wall);
    for (let k = 0; k < 4; k++) { const a = rr(x0, x1), b = rr(.2, .7); box(a, a + .05, Y + .14, Y + .19, z1 - .1, z1 + b * (z < G.n[2] - 1 ? .3 : .1), bar); }           // (bent steel in the slab's edge)
    if ((x + y + z) % 3 === 0) box(x0 + sx * .3, x0 + sx * .3 + 1.1, Y + .34, Y + 1.1, z0 + sz * .4, z0 + sz * .4 + .6, [.42, .28, .20]); }                              // (a table: somebody worked here)
  const v = new VertexData(); v.positions = p; v.normals = n; v.colors = c; v.indices = i; v.matricesIndices = ji; v.matricesWeights = jw; return v; }

export function makeRuin(scene, town, world, tier, hooks = {}) {
  const phone = !!tier.phone, MAXR = phone ? 3 : 6, models = {}, awake = [], tmp = new Matrix(), tm2 = new Matrix(), one = new Vector3(1, 1, 1), nil = new Vector3(0, 0, 0), v1 = new Vector3(), v2 = new Vector3(), q1 = new Quaternion();
  const inner = painterly(scene, 'innards', null, { stroke: .14, real: .5 });
  // ---- the three twins, cut up piece by piece while the player reads the title
  for (const nm of new Set(town.bld.map(b => b.nm))) { const src = town.src[nm], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const m of src) { if (/Trim|Glass|Concrete$/.test(m.material?.name || '')) continue; const B = m.getRawBoundingInfo().boundingBox; ['x', 'y', 'z'].forEach((a, i) => { lo[i] = Math.min(lo[i], B.minimum[a]); hi[i] = Math.max(hi[i], B.maximum[a]); }); }
    lo[1] = 0; const size = hi.map((v, i) => v - lo[i]), want = phone ? [6.2, 5.2, 7.5] : [5, 4.2, 5.6], n = size.map((v, i) => Math.max(i === 1 ? 4 : 2, Math.round(v / want[i]))), G = { lo, n, s: size.map((v, i) => v / n[i]), N: n[0] * n[1] * n[2] };
    models[nm] = { G, src, geo: [], free: [], made: 0, ready: false }; for (const b of town.bld) if (b.nm === nm) { b.G = G; b.hp = new Float32Array(G.N).fill(1); b.col.b = b; } }
  function* prepare() { for (const nm in models) { const M = models[nm]; for (const m of M.src) { if (!m.getTotalIndices()) continue; const vd = VertexData.ExtractFromMesh(m, true, true); vd.colors = null; if (m.material.twoSidedLighting) vd.normals = vd.normals.map(v => -v);   /* (a copy of a two-sided model is lit from its other side: the twin has to match it) */ M.geo.push([carve(vd, M.G), m.material]); yield; } M.geo.push([innards(M.G), inner]); M.ready = true; M.free.push(build(nm)); yield; } }
  const job = prepare(); scene.executeWhenReady(() => { const go = () => { if (!job.next().done) setTimeout(go, phone ? 60 : 15); }; setTimeout(go, 1200); });
  const finish = () => { while (!job.next().done); };
  function build(nm) { const M = models[nm], G = M.G, sk = new Skeleton('ruin' + nm + M.made, 'ruin' + nm + M.made++, scene), bones = []; for (let i = 0; i < G.N; i++) bones.push(new Bone('c' + i, sk, null, Matrix.Identity()));
    const ms = M.geo.map(([vd, mat], i) => { const m = new Mesh('ruin_' + nm + i, scene); if (vd.geometry) vd.geometry.applyToMesh(m); else { vd.applyToMesh(m); vd.geometry = m.geometry; } m.skeleton = sk; m.numBoneInfluencers = 1; m.material = mat; m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; m.useVertexColors = mat === inner; m.setEnabled(false); mat.forceCompilationAsync?.(m).catch(() => {}); world.cast?.(m); return m; });
    return { nm, sk, bones, ms }; }

  // ---- the swap
  function wake(b) { if (b.R) return true; const M = models[b.nm]; if (!M.ready) finish(); if (awake.length >= MAXR) { const old = awake.filter(o => !o.busy).sort((p, q) => q.age - p.age)[0]; if (!old) return false; heal(old); }
    const R = b.R = M.free.pop() || build(b.nm), G = b.G; b.M = b.insts[0].getWorldMatrix().clone(); b.inv = b.M.clone().invert(); b.st = new Uint8Array(G.N); b.body = []; b.heap = new Map(); b.age = 0; b.block = null; b.busy = false;
    for (const m of R.ms) { m.position.copyFrom(b.insts[0].position); m.rotation.y = b.insts[0].rotation.y; m.scaling.copyFrom(b.insts[0].scaling); m.setEnabled(true); } for (const i of b.insts) i.setEnabled(false); town.ink(b, false);
    for (let i = 0; i < G.N; i++) set(b, i, Matrix.IdentityReadOnly); awake.push(b); walls(b); return true; }
  function heal(b) { const R = b.R; if (!R) return; for (const m of R.ms) m.setEnabled(false); for (const i of b.insts) i.setEnabled(true); town.ink(b, true); drop(b); world.cols.push(b.col); b.hp.fill(1); models[b.nm].free.push(R); b.R = null; awake.splice(awake.indexOf(b), 1); hooks.decor?.(b, false); }
  const set = (b, i, m) => { b.R.bones[i].updateMatrix(m, false, true); };
  const centre = (G, i, o = new Vector3()) => o.set(G.lo[0] + (i % G.n[0] + .5) * G.s[0], G.lo[1] + (Math.floor(i / (G.n[0] * G.n[2])) + .5) * G.s[1], G.lo[2] + (Math.floor(i / G.n[0]) % G.n[2] + .5) * G.s[2]);
  const at = (G, x, y, z) => x < 0 || y < 0 || z < 0 || x >= G.n[0] || y >= G.n[1] || z >= G.n[2] ? -1 : x + G.n[0] * (z + G.n[2] * y), xyz = (G, i) => [i % G.n[0], Math.floor(i / (G.n[0] * G.n[2])), Math.floor(i / G.n[0]) % G.n[2]];
  const out = (b, l) => Vector3.TransformCoordinates(l, b.M);
  // solid things you bump into: what still stands, column by column, and the big pieces lying about
  function drop(b) { const i = world.cols.indexOf(b.col); if (i >= 0) world.cols.splice(i, 1); if (b.cols) for (const c of b.cols) { const k = world.cols.indexOf(c); if (k >= 0) world.cols.splice(k, 1); } b.cols = []; }
  function solid(b, lo, hi, own = true) { const p = out(b, lo), q = out(b, hi), c = { x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z), top: Math.max(p.y, q.y), bot: Math.min(p.y, q.y), kind: own ? 'brick' : 'concrete' }; if (own) { c.b = b; for (const k of ['x0', 'x1', 'z0', 'z1']) if (Math.abs(c[k] - b.col[k]) < 1) c[k] = b.col[k]; } if (lo.y < .4) delete c.bot; b.cols.push(c); world.cols.push(c); }
  function walls(b) { drop(b); const G = b.G, [sx, sy, sz] = G.s; for (let x = 0; x < G.n[0]; x++) for (let z = 0; z < G.n[2]; z++) for (let y = 0; y < G.n[1]; y++) { if (b.st[at(G, x, y, z)]) continue; let y1 = y; while (y1 + 1 < G.n[1] && !b.st[at(G, x, y1 + 1, z)]) y1++; solid(b, new Vector3(G.lo[0] + x * sx, y * sy, G.lo[2] + z * sz), new Vector3(G.lo[0] + (x + 1) * sx, (y1 + 1) * sy, G.lo[2] + (z + 1) * sz)); y = y1; }
    for (const c of b.body) if (b.st[c.i] === 2 && c.p.y > .25) solid(b, new Vector3(c.p.x - sx * .34, 0, c.p.z - sz * .34), new Vector3(c.p.x + sx * .34, c.p.y + sy * .30, c.p.z + sz * .34), false); }

  // ---- damage: at a point (world), with an energy, reaching r metres
  function hurt(b, pw, en, r, dw) { const G = b.G, inv = b.inv || b.insts[0].getWorldMatrix().clone().invert(), l = Vector3.TransformCoordinates(pw, inv), d = dw ? Vector3.TransformNormal(dw, inv) : null, gone = [];
    for (let i = 0; i < G.N; i++) { if (b.st?.[i]) continue; const c = centre(G, i, v1), q = Math.hypot(Math.max(0, Math.abs(l.x - c.x) - G.s[0] / 2), Math.max(0, Math.abs(l.y - c.y) - G.s[1] / 2), Math.max(0, Math.abs(l.z - c.z) - G.s[2] / 2)); if (q > r) continue; const e = en * (1 - q / r) / WALL.tough; if (e < .01) continue; b.hp[i] -= e; if (b.hp[i] <= 0) gone.push([q, i]); }
    if (!gone.length) return 0; if (!wake(b)) { for (const [, i] of gone) b.hp[i] = .1; return 0; }
    gone.sort((p, q) => p[0] - q[0]); for (const [, i] of gone) { const c = centre(G, i), away = d ? d.scale(1) : c.subtract(l); away.y = 0; away.normalize(); breakCell(b, i, away, en); } b.busy = true; b.check = .02; return gone.length; }
  function breakCell(b, i, dir, en) { if (b.st[i]) return; const c = centre(b.G, i), w = out(b, c); hooks.unhole?.(w, Math.max(...b.G.s) * .75); const k = Math.min(1, en);
    if (Math.random() < .62) { b.st[i] = 3; set(b, i, ZERO); hooks.burst?.(w, Vector3.TransformNormal(dir, b.M), 1.2, 14 + 10 * k); } else loose(b, i, dir.scale(rr(3, 6) * (.5 + k)).addInPlaceFromFloats(0, rr(1, 4), 0)); hooks.dust?.(w, .8); }
  const ZERO = Matrix.Scaling(0, 0, 0);
  function loose(b, i, v, delay = 0) { b.st[i] = 1; const p = centre(b.G, i); b.body.push({ i, c: p.clone(), p, v, q: Quaternion.Identity(), w: new Vector3(rr(-1.4, 1.4), rr(-.6, .6), rr(-1.4, 1.4)), delay, hits: 0, t: 0 }); b.busy = true; }

  // a big piece lying on something that has gone falls again
  function roused(b, all = false) { for (const o of b.body) if (b.st[o.i] === 2 && (all ? o.p.y > b.G.s[1] * .9 : o.on >= 0 && b.st[o.on] !== 0)) { b.st[o.i] = 1; o.hits = 0; o.t = 0; o.delay = rr(0, .15); o.v.set(rr(-.5, .5), 0, rr(-.5, .5)); b.busy = true; } if (all) b.heap.clear(); }
  // ---- what holds what up
  function settle(b) { roused(b); const G = b.G, seen = new Int8Array(G.N).fill(-1), Q = []; for (let i = 0; i < G.n[0] * G.n[2]; i++) if (!b.st[i]) { seen[i] = 0; Q.push(i); }
    while (Q.length) { const i = Q.shift(), [x, y, z] = xyz(G, i); for (const [a, h, c, cost] of [[0, 1, 0, 0], [1, 0, 0, 1], [-1, 0, 0, 1], [0, 0, 1, 1], [0, 0, -1, 1], [0, -1, 0, 2]]) { const j = at(G, x + a, y + h, z + c); if (j < 0 || b.st[j]) continue; const s = cost ? seen[i] + cost : seen[i]; if (s > 2 || (seen[j] >= 0 && seen[j] <= s)) continue; seen[j] = s; Q.push(j); } }
    let fell = 0; for (let i = 0; i < G.N; i++) if (!b.st[i] && seen[i] < 0) { loose(b, i, new Vector3(rr(-.4, .4), 0, rr(-.4, .4)), rr(.05, .5)); fell++; }
    if (fell) { hooks.sound?.('crumble', .6, out(b, centre(G, 0))); }
    // a storey that has lost too much
    const per = G.n[0] * G.n[2]; for (let y = 0; y < G.n[1] - 1; y++) { let n = 0, up = 0; const g = new Vector3(0, 0, 0); for (let i = y * per; i < (y + 1) * per; i++) { if (!b.st[i]) { n += Math.min(1, .35 + b.hp[i]); g.addInPlace(centre(G, i, v1)); } } for (let i = (y + 1) * per; i < G.N; i++) if (!b.st[i]) up++; if (!up || n / per > WALL.storey) continue; give(b, y, g, n); break; }
    walls(b); }
  // the storey gives: a held breath, then everything above goes
  function give(b, y, g, n) { if (b.block) return; const G = b.G, mid = new Vector3(G.lo[0] + G.n[0] * G.s[0] / 2, y * G.s[1], G.lo[2] + G.n[2] * G.s[2] / 2), k = Math.max(1, Math.round(n)), lean = n > .1 ? mid.subtract(g.scale(1 / (k || 1))) : new Vector3(rr(-1, 1), 0, rr(-1, 1)); lean.y = 0; const L = Math.min(1, lean.length() / (G.s[0] * .8)); lean.normalize();
    const per = G.n[0] * G.n[2], set0 = []; for (let i = (y + 1) * per; i < G.N; i++) if (!b.st[i]) { b.st[i] = 1; set0.push(i); }
    b.block = { y, ids: set0, lean, L, t: -WALL.hold, th: 0, w: 0, h: 0, vh: 0, slide: 0, piv: mid.add(lean.scale(G.s[0] * G.n[0] * .3)).addInPlaceFromFloats(0, G.s[1], 0) }; b.busy = true; hooks.hold?.(out(b, mid.add(new Vector3(0, G.s[1] / 2, 0))), set0.length); hooks.decor?.(b, true); walls(b); }
  const bin = p => Math.round(p.x / 3.4) * 1000 + Math.round(p.z / 3.4);
  function floorOf(b, p) { const G = b.G; let y = 0; const ix = Math.floor((p.x - G.lo[0]) / G.s[0]), iz = Math.floor((p.z - G.lo[2]) / G.s[2]); if (ix >= 0 && iz >= 0 && ix < G.n[0] && iz < G.n[2]) for (let k = G.n[1] - 1; k >= 0; k--) if (!b.st[at(G, ix, k, iz)]) { y = (k + 1) * G.s[1]; break; } return Math.max(y, b.heap.get(bin(p)) || 0); }
  const M0 = new Matrix(), P0 = new Vector3();
  function place(b, c, p, q) { Matrix.TranslationToRef(-c.x, -c.y, -c.z, tmp); Matrix.ComposeToRef(one, q, p, tm2); tmp.multiplyToRef(tm2, M0); set(b, c.i ?? 0, M0); }
  function hitFloor(b, o, f, vy) { const G = b.G, k = Math.min(1, Math.abs(vy) / 14), w = out(b, o.p); o.hits++; if (o.hits === 1) { hooks.land?.(w, k, b);
      // what it landed on takes it
      const ix = Math.floor((o.p.x - G.lo[0]) / G.s[0]), iz = Math.floor((o.p.z - G.lo[2]) / G.s[2]), iy = Math.round(f / G.s[1]) - 1, j = at(G, ix, iy, iz); if (j >= 0 && !b.st[j] && f > .5) { b.hp[j] -= .3 + .5 * k; if (b.hp[j] <= 0) { breakCell(b, j, new Vector3(rr(-1, 1), 0, rr(-1, 1)), .5); b.check = .02; } }
      if (Math.random() < .5) { b.st[o.i] = 3; set(b, o.i, ZERO); hooks.burst?.(w, Vector3.UpReadOnly, 1.5, 15); return true; } }
    return false; }

  function update(dt) { for (const b of awake) { b.age += dt; if (!b.busy) continue; const G = b.G; let moving = 0; if (b.check > 0 && (b.check -= dt) <= 0) settle(b);
      const B = b.block; if (B) { moving++; B.t += dt; if (B.t < 0) { if (Math.random() < dt * 26) { const a = rr(0, 6.28), p = B.piv.add(new Vector3(Math.sin(a) * G.n[0] * G.s[0] * .5, rr(-G.s[1], 0), Math.cos(a) * G.n[2] * G.s[2] * .5)); hooks.glow?.(out(b, p)); } }
        else { if (!B.go) { B.go = true; roused(b, true); const per = G.n[0] * G.n[2]; for (let i = B.y * per; i < (B.y + 1) * per; i++) if (!b.st[i]) breakCell(b, i, B.lean, .7); hooks.go?.(out(b, B.piv), B.ids.length); walls(b); }
          B.vh += WALL.G * .62 * dt; B.h += B.vh * dt; B.w += (.12 + .75 * B.L) * Math.cos(B.th) * dt * (1 + B.th * 1.5); B.th = Math.min(1.35, B.th + B.w * dt); B.slide += B.L * 1.4 * B.t * dt;
          v2.set(B.lean.z, 0, -B.lean.x); Quaternion.RotationAxisToRef(v2, B.th, q1); const left = [];
          for (const i of B.ids) { if (b.st[i] !== 1) continue; const c = centre(G, i, P0); c.subtractToRef(B.piv, v1); v1.rotateByQuaternionToRef(q1, v1); const p = v1.add(B.piv).addInPlace(B.lean.scale(B.slide)); p.y -= B.h; const f = floorOf(b, p);
            if (p.y < f + G.s[1] * .34) { const o = { i, c: c.clone(), p: p.clone(), v: new Vector3(B.lean.x * (1 + 3 * B.L) + rr(-1.2, 1.2), -B.vh * .12, B.lean.z * (1 + 3 * B.L) + rr(-1.2, 1.2)), q: q1.clone(), w: new Vector3(rr(-1, 1), rr(-.4, .4), rr(-1, 1)), delay: 0, hits: 0, t: 0 }; if (hitFloor(b, o, f, B.vh)) continue; b.body.push(o); continue; }
            left.push(i); c.i = i; place(b, c, p, q1); }
          B.ids = left; if (!left.length) b.block = null; } }
      for (const o of b.body) { if (b.st[o.i] !== 1) continue; moving++; if (o.delay > 0) { o.delay -= dt; continue; } o.t += dt; o.v.y -= WALL.G * dt; o.p.addInPlaceFromFloats(o.v.x * dt, o.v.y * dt, o.v.z * dt); const wl = o.w.length(); if (wl > .01) { Quaternion.RotationAxisToRef(o.w.scale(1 / wl), wl * dt, q1); q1.multiplyToRef(o.q, o.q); }
        const f = floorOf(b, o.p), lie = G.s[1] * .34; if (o.p.y < f + lie && o.v.y < 0) { const vy = o.v.y; o.p.y = f + lie; o.v.y = vy < -4 ? -vy * .14 : 0; o.v.x *= .45; o.v.z *= .45; o.w.scaleInPlace(.35); if (hitFloor(b, o, f, vy)) continue; if (o.hits > 2 || vy > -2.5) { b.st[o.i] = 2; { const ix = Math.floor((o.p.x - G.lo[0]) / G.s[0]), iz = Math.floor((o.p.z - G.lo[2]) / G.s[2]), j = at(G, ix, Math.round(f / G.s[1]) - 1, iz); o.on = j >= 0 && !b.st[j] ? j : -1; } b.heap.set(bin(o.p), f + G.s[1] * .42); b.lay = true; } }
        o.c.i = o.i; place(b, o.c, o.p, o.q); }
      if (!moving && !(b.check > 0)) { b.busy = false; if (b.lay) { b.lay = false; } walls(b); hooks.quiet?.(b); } } }

  return { models, awake, WALL, update, finish, wake, heal,
    // a blow on a wall (world/rubble.js knows which building the wall belongs to)
    wall(b, p, en, dir) { return hurt(b, p, en, 1.2 + 2.2 * en, dir); },
    blast(p, r, en) { let n = 0; for (const b of town.bld) { const c = b.col, dx = Math.max(c.x0 - p.x, 0, p.x - c.x1), dz = Math.max(c.z0 - p.z, 0, p.z - c.z1); if (Math.hypot(dx, dz) > r * .8) continue; n += hurt(b, p, en * 1.25, r * .8, null); } return n; },
    // what a bullet meets in a building that has come apart (its twin can't be picked)
    ray(o, d, len) { let best = null; for (const b of awake) for (const c of b.cols) { let t0 = 0, t1 = best ? best.d : len, n = null; for (const [a, l, h] of [['x', c.x0, c.x1], ['y', c.bot ?? -99, c.top], ['z', c.z0, c.z1]]) { const i = 1 / (d[a] || 1e-9); let u = (l - o[a]) * i, v = (h - o[a]) * i, s = -1; if (u > v) { [u, v] = [v, u]; s = 1; } if (u > t0) { t0 = u; n = [a, s]; } t1 = Math.min(t1, v); if (t0 > t1) { n = null; break; } } if (n && t0 > .05) { const nn = new Vector3(0, 0, 0); nn[n[0]] = n[1]; best = { d: t0, p: o.add(d.scale(t0)), n: nn, wall: c }; } } return best; },
    mend(far) { for (const b of [...awake]) { const c = b.col; if (!b.busy && b.age > 25 && far((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)) heal(b); } } };
}
