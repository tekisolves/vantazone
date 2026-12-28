// WARDROBE (0.42): the clothes, shoes, hoods and hair everybody can wear. Made by tools/cloth/ (real cloth, draped over the
// body offline, then baked into light meshes). Here they only get put on:
//  - everything one character wears becomes ONE mesh on his own skeleton (one draw call for the whole outfit and hair)
//  - the skin that's covered is left out of his body, so it can't poke through
//  - every item sits in a SLOT and has its own colours (looks.js), and the layers sort themselves out: whatever lies on top
//    hides and shades what is under it, for any combination. Clothes can be changed while the game runs (Character.wear)
//  - SPRINGS: the top and each leg trail a little behind the body and swing back (follow-through, the animator's rule)
import { makeTails, bindTail, ROWS } from './coat.js';
import { roomy } from './guard.js';
import { smoothJoints, skeletonBones } from './skinfix.js';
const UP9 = new Vector3(0, .09, 0);
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { toon } from '../style/toon.js';
import { inkCloth } from '../style/ink.js';

import { ITEMS, LOOKS } from './looks.js';

const lin = h => Color3.FromHexString(h).toLinearSpace();

// which way the pictures run over the cloth, at every point (the fold picture is written in these directions)
function tangents({ p, uv, l, i }) {
  const n = p.length / 3, T = new Float32Array(n * 4);
  for (let t = 0; t < i.length; t += 3) { const [a, b, c] = [i[t], i[t + 1], i[t + 2]], u1 = uv[b * 2] - uv[a * 2], v1 = uv[b * 2 + 1] - uv[a * 2 + 1], u2 = uv[c * 2] - uv[a * 2], v2 = uv[c * 2 + 1] - uv[a * 2 + 1], d = u1 * v2 - v1 * u2, s = d < 0 ? -1 : 1;
    for (const v of [a, b, c]) { for (let k = 0; k < 3; k++) T[v * 4 + k] += ((p[b * 3 + k] - p[a * 3 + k]) * v2 - (p[c * 3 + k] - p[a * 3 + k]) * v1) * s; T[v * 4 + 3] += d; } }
  for (let v = 0; v < n; v++) { const N = [l[v * 4], l[v * 4 + 1], l[v * 4 + 2]], t = [T[v * 4], T[v * 4 + 1], T[v * 4 + 2]], d = N[0] * t[0] + N[1] * t[1] + N[2] * t[2]; for (let k = 0; k < 3; k++) t[k] -= N[k] * d;
    let len = Math.hypot(...t);
    // (0.99 plain cloth sits on ONE spot of the picture, so it has no picture direction: any direction along the surface will do. It used to be 0, and the shader's
    // normalize(0) turned those points black: the folded edge of his gloves, until now)
    if (len < 1e-12) { const a = Math.abs(N[1]) < .9 ? [0, 1, 0] : [1, 0, 0], q = N[0] * a[0] + N[1] * a[1] + N[2] * a[2]; for (let k = 0; k < 3; k++) t[k] = a[k] - N[k] * q; len = Math.hypot(...t) || 1; T[v * 4 + 3] = 1; }
    T.set(len < 1e-12 ? [1, 0, 0, 1] : [t[0] / len, t[1] / len, t[2] / len, T[v * 4 + 3] < 0 ? -1 : 1], v * 4); }
  return T;
}

// 0.52 THE EDGE LIP: cloth has thickness. Every open edge of a garment (hem, cuff, collar, waistband, the edge of a strap) used to be a
// paper-thin cut, so each layer read as paint on the one below. Now each open edge rolls over in a rounded lip and turns inward by the
// fabric's thickness (thicker the higher the layer: a second-skin suit ~4 mm, the belt ~9 mm, a coat ~1 cm). Three rings per edge
// point: on the face, round the tip (a touch lighter: the lip catches the light, which is what gives a hem its crisp edge), and the
// inside face (a touch darker). Skinned like the edge it grows from, so it moves with the cloth. Done once per uniform at build time.
function lip(o, tri, triLo, start, layer, t) {
  const P = o.p, key = v => Math.round(P[v * 3] * 2e4) + ',' + Math.round(P[v * 3 + 1] * 2e4) + ',' + Math.round(P[v * 3 + 2] * 2e4);
  const id = new Map(), rep = []; const welded = v => { const k = key(v); let i = id.get(k); if (i === undefined) { i = rep.length; id.set(k, i); rep.push(v); } return i; };
  const edges = new Map();
  for (let i = start; i < tri.length; i += 3) for (let e = 0; e < 3; e++) { const a = tri[i + e], b = tri[i + (e + 1) % 3], c = tri[i + (e + 2) % 3], A = welded(a), B = welded(b); if (A === B) continue;
    const k = A < B ? A + '_' + B : B + '_' + A, x = edges.get(k); if (x) x.n++; else edges.set(k, { n: 1, a, b, c }); }
  const bnd = [...edges.values()].filter(e => e.n === 1); if (!bnd.length) return;
  // per edge point: the way out of the cloth (in its surface, away from the triangle) and its normal
  const out = new Map(), V = (v, k) => P[v * 3 + k], nrm = v => { const x = o.l[v * 4], y = o.l[v * 4 + 1], z = o.l[v * 4 + 2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  for (const e of bnd) { const d = [0, 1, 2].map(k => V(e.b, k) - V(e.a, k)), n = nrm(e.a), m = [0, 1, 2].map(k => (V(e.a, k) + V(e.b, k)) / 2);
    let w = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]]; const toC = [0, 1, 2].map(k => V(e.c, k) - m[k]);
    if (w[0] * toC[0] + w[1] * toC[1] + w[2] * toC[2] > 0) w = w.map(x => -x);
    for (const v of [e.a, e.b]) { const W = welded(v), r = out.get(W) || { v, s: [0, 0, 0] }; for (let k = 0; k < 3; k++) r.s[k] += w[k]; out.set(W, r); } }
  const ring = new Map(), base = P.length / 3; let nv = 0;
  for (const [W, r] of out) { const l = Math.hypot(...r.s); if (!(l > 1e-9)) continue; const u = r.s.map(x => x / l), n = nrm(r.v), v = r.v, first = base + nv;
    // three rings: face (shared spot), round the tip, inside
    const spots = [[0, 0, n, 1], [.55 * t, -.5 * t, u, 1.12], [0, -t, n.map(x => -x), .78]];
    for (const [go, dn, nn, shade] of spots) {
      for (let k = 0; k < 3; k++) P.push(V(v, k) + u[k] * go + n[k] * dn);
      o.uv.push(o.uv[v * 2], o.uv[v * 2 + 1]); for (let q = 0; q < 4; q++) { o.ji.push(o.ji[v * 4 + q]); o.jw.push(o.jw[v * 4 + q]); }
      o.c.push(Math.min(1, o.c[v * 4] * shade), Math.min(1, o.c[v * 4 + 1] * shade), Math.min(1, o.c[v * 4 + 2] * shade), o.c[v * 4 + 3]); o.t.push(o.t[v * 3], o.t[v * 3 + 1], o.t[v * 3 + 2]);
      o.l.push(nn[0], nn[1], nn[2], o.l[v * 4 + 3]); o.s.push(o.s[v * 3], o.s[v * 3 + 1], o.s[v * 3 + 2]); o.layer.push(layer + .1); o.zone.push(o.zone[v]); o.glow.push(1); o.open.push(0); o.tail.push(o.tail[v]); }
    ring.set(W, first); nv += 3; }
  for (const e of bnd) { const A = ring.get(welded(e.a)), B = ring.get(welded(e.b)); if (A === undefined || B === undefined) continue;
    for (let j = 0; j < 2; j++) { const a0 = A + j, a1 = A + j + 1, b0 = B + j, b1 = B + j + 1;
      for (const [x, y, z] of [[a0, b0, a1], [a1, b0, b1]]) {   // (one side, wound so it faces the way its points' normals do; near view only: far away a lip is under a pixel)
        const e1 = [0, 1, 2].map(k => P[y * 3 + k] - P[x * 3 + k]), e2 = [0, 1, 2].map(k => P[z * 3 + k] - P[x * 3 + k]), fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const vn = [0, 1, 2].map(k => o.l[x * 4 + k] + o.l[y * 4 + k] + o.l[z * 4 + k]);
        if (fn[0] * vn[0] + fn[1] * vn[1] + fn[2] * vn[2] >= 0) tri.push(x, z, y); else tri.push(x, y, z); } } }   // (Babylon's front face is clockwise, the opposite of the maths' order)
}

const CROWD = [];   // 0.82 every dressed fighter's wear state (w), ranked by distance four times a second
export async function loadWardrobe(scene, tier) {
  const box = await LoadAssetContainerAsync('./wardrobe.glb', scene), items = {}, K = ['position', 'normal', 'uv', 'matricesIndices', 'matricesWeights', 'color'];
  for (const m of box.meshes) { if (!m.getTotalVertices()) continue; const bits = Uint8Array.from(atob(m.metadata.gltf.extras.cover), c => c.charCodeAt(0));
    items[m.name] = { lo: Array.from(new Uint16Array(Uint8Array.from(atob(m.metadata.gltf.extras.lo), c => c.charCodeAt(0)).buffer)), covers: v => bits[v >> 3] >> (v & 7) & 1, idx: Array.from(m.getIndices()), ...Object.fromEntries(K.map(k => [k, Array.from(m.getVerticesData(k))])) }; }
  box.dispose();
  // 0.99 MADE-TO-MEASURE CLOTHES (tools/cloth/runner_kit.py, runner2_kit.py): more boxes of pieces in the same format. The start of a piece's name says which
  // box it's in, and only the boxes somebody in LOOKS wears from are loaded
  const KITS = { r_: './runner_kit.glb', r2_: './runner2_kit.glb', r2s_: './runner2_start.glb', r3_: './runner3_kit.glb', r4_: './runner4_kit.glb', r3a_: './runner3a_kit.glb' }, worn = new Set(Object.values(LOOKS).flatMap(l => Object.values(l.wears).map(w => w.item)));
  for (const [start, file] of Object.entries(KITS)) { if (![...worn].some(n => n.startsWith(start))) continue; const kit = await LoadAssetContainerAsync(file, scene);
  for (const m of kit.meshes) { if (!m.getTotalVertices()) continue; const x = m.metadata.gltf.extras, bits = Uint8Array.from(atob(x.cover), c => c.charCodeAt(0)), idx = Array.from(m.getIndices());
    items[m.name] = { lo: idx, covers: v => bits[v >> 3] >> (v & 7) & 1, idx, ...Object.fromEntries(K.map(k => [k, Array.from(m.getVerticesData(k))])) }; }
  kit.dispose(); }
  const mat = toon(scene, 'cloth', { cloth: { small: !tier || tier.name !== 'HIGH' } });   // (laptops: 2048 pictures; phones: 1024)

  const inkM = inkCloth(scene), phone = !!(tier && tier.phone), FAR = phone ? 13 : 30;
  // 0.82 only the nearest few wear the full outfit: the rest (even if near) wear the light one. The eye reads the one or two people
  // in front of it, and the rest of a squad is movement and silhouette; the light outfit keeps both (it's the same shape, less of it).
  // Their cloth still sways: only distance stops that
  const FULL = phone ? 3 : 6;
  if (!CROWD.ranked) { CROWD.ranked = true; let rt = 0; scene.onBeforeRenderObservable.add(() => { if ((rt -= scene.getEngine().getDeltaTime() / 1000) > 0) return; rt = .25;
    const live = CROWD.filter(x => x.d !== undefined && x.on?.()).sort((a, b) => a.d - b.d); CROWD.forEach(x => { x.rank = 99; }); live.forEach((x, i) => { x.rank = i; }); }); }   // (m) further than this: the light version
  let hipBone = 0; const built = new Map();                                                // a uniform is put together once, every trooper in it shares the result
  // an outfit as one set of points: colours filled in, layers settled
  function build(look, bodyGeo, nBones) {
    const o = { p: [], n: [], uv: [], ji: [], jw: [], c: [], l: [], s: [], t: [], i: [], layer: [], open: [], zone: [], lo: [], glow: [], tail: [], loose: [] }, skin = lin(look.skin || '#808080'), hairC = look.hair ? lin(look.hair) : skin, tri = [], triLo = [];
    for (const w of Object.values(look.wears)) { const it = items[w.item], def = ITEMS[w.item], base = o.p.length / 3, col = ['base', 'second', 'third'].map(z => lin(w[z] || w.base || '#808080')), tc = lin(w.trim || w.base || '#808080');
      for (const [a, b] of [['p', 'position'], ['uv', 'uv'], ['ji', 'matricesIndices'], ['jw', 'matricesWeights']]) for (const x of it[b]) o[a].push(x);
      // (the lining of a coat is only ever seen near its edges and in the open skirt: the rest isn't kept)
      const seen = (a, b, c) => !def.lined || [a, b, c].some(v => Math.round(it.color[v * 4] * 255) !== 1 || it.color[v * 4 + 1] < .98 || it.position[v * 3 + 1] < 1.08);
      // 0.51 ROLLED SLEEVES and SHORT CUFFS: w.roll = the sleeve stops this far out along the arm (m from the middle, in the pose the
      // clothes were made in: arms straight out along x), w.short = a glove cuff keeps only what lies beyond this. Arm points only (|y-1.45| < .2)
      const arm = v => Math.abs(it.position[v * 3 + 1] - 1.45) < .2, ax = v => Math.abs(it.position[v * 3]);
      const cutOff = (a, b, c) => (w.roll && [a, b, c].some(v => arm(v) && ax(v) > w.roll)) || (w.short && [a, b, c].every(v => ax(v) < w.short));
      const tri0 = tri.length;   // (0.52: where this item's triangles start, for its edge lip below)
      for (const [from, to] of [[it.idx, tri], [it.lo, triLo]]) for (let t = 0; t < from.length; t += 3) if (seen(from[t], from[t + 1], from[t + 2]) && !cutOff(from[t], from[t + 1], from[t + 2])) to.push(from[t] + base, from[t + 1] + base, from[t + 2] + base);
      // (0.99 tails: which cut of coat it hangs with. partly: only the points marked for it do, the hanging strap of the leather set)
      const tails = def.hangs || (ROWS[w.item] && w.item);
      // 0.44 COAT TAILS: below the waist the cloth follows the strings of world/coat.js, not his legs
      for (let v = 0; v < it.position.length / 3; v++) { const t = tails && (!def.partly || it.color[v * 4 + 1] > .5) && bindTail(tails, it.position[v * 3], it.position[v * 3 + 1], it.position[v * 3 + 2], nBones); o.tail.push(t ? 1 : 0); if (t) for (let k = 0; k < 4; k++) { o.ji[(base + v) * 4 + k] = t[k] ? (t[k][0] < 0 ? hipBone : t[k][0]) : 0; o.jw[(base + v) * 4 + k] = t[k] ? t[k][1] : 0; } }
      const outer = v => o.tail[base + v] && it.position[v * 3 + 1] < .95 && (def.partly || Math.round(it.color[v * 4] * 255) === 0) && !(tails === 'runner' && it.position[v * 3 + 2] < -.03);   // (0.99 not at his back: there the cape lies over the coat)                                             // (the outside of a tail: see toon.js, 'nearer to you')
      const G = w.glow || [], gT = G.includes('trim') ? 1 : 0;
      for (let v = 0, n = it.position.length / 3; v < n; v++) { const C = it.color, z = Math.round(C[v * 4] * 255), amount = C[v * 4 + 1], ao = C[v * 4 + 2], sway = C[v * 4 + 3], x = it.position[v * 3], y = it.position[v * 3 + 1];
        const scalp = z === 10, hair = z === 9, c = scalp ? Color3.Lerp(skin, hairC, amount) : hair ? hairC : col[z], g = .74 + .30 * Math.min(1, Math.max(0, y / 1.55));   // (the same head-to-foot gradient as his body, chars.js)
        o.c.push(c.r * g, c.g * g, c.b * g, (scalp && amount < .5 ? .55 : 0) + ao * .45); o.t.push(tc.r * g, tc.g * g, tc.b * g);
        o.l.push(it.normal[v * 3], it.normal[v * 3 + 1], it.normal[v * 3 + 2], scalp ? 1 + amount : hair ? 2 : 0);     // material: 0 cloth, 1 skin, 2 hair
        const leg = ['legs', 'thigh', 'knees'].includes(def.slot) && y < .80;
        o.s.push(sway * (hair ? .5 : 1), outer(v) ? .25 : leg ? (x > 0 ? -1 : 1) : 0, z === 0 ? w.pattern || 0 : 0); o.layer.push(def.layer); o.loose[base + v] = def.loose ? 1 : 0; o.zone.push(z); o.glow.push(1 + gT + (G.includes(['base', 'second', 'third'][z]) ? 2 : 0)); o.open.push(scalp || hair ? 0 : amount); }
      if (!def.slot.startsWith('hair') && def.slot !== 'head' && def.slot !== 'feet' && !def.gear?.armour && !def.solid) lip(   /* (hair, helmets, shoes and armour plates are solid shapes: they have their thickness already) */ o, tri, triLo, tri0, def.layer, Math.min(.011, .0035 + .0013 * def.layer)); }
    // 0.51 THE ROLL: where a sleeve or cuff was cut, a thick folded roll of the same cloth goes round the arm (two turns, slightly uneven),
    // so the cut edge reads as cloth pushed up, not a sliced tube. Skinned like the sleeve points it sits on.
    for (const w of Object.values(look.wears)) { const at = w.roll || w.short; if (!at) continue; const it = items[w.item], def = ITEMS[w.item], col = lin(w.base || '#808080');
      for (const side of [1, -1]) {
        // the sleeve's own points in a thin slice at the cut: their middle and how far out they reach = the roll's centre and size
        const near = []; for (let v = 0; v < it.position.length / 3; v++) { const x = it.position[v * 3]; if (Math.sign(x) === side && Math.abs(Math.abs(x) - at) < .012 && Math.abs(it.position[v * 3 + 1] - 1.45) < .2) near.push(v); }
        if (near.length < 6) continue;
        let cy = 0, cz = 0; for (const v of near) { cy += it.position[v * 3 + 1]; cz += it.position[v * 3 + 2]; } cy /= near.length; cz /= near.length;
        let r = 0; for (const v of near) r = Math.max(r, Math.hypot(it.position[v * 3 + 1] - cy, it.position[v * 3 + 2] - cz));
        const src = near[0], base = o.p.length / 3, RING = 18, TUBE = 6, turns = w.roll ? [[.0, .0065, .9], [-.011, .0055, .88]] : [[0, .004, .95]];
        const dir = w.roll ? -1 : 1;   // (a sleeve rolls up toward the elbow, a glove cuff folds over toward the hand)
        let vi = 0;
        for (const [dx, tr, k] of turns) {
          const start = o.p.length / 3;
          for (let i = 0; i < RING; i++) for (let j = 0; j < TUBE; j++) {
            const a = i / RING * Math.PI * 2, b = j / TUBE * Math.PI * 2, lump = 1 + .12 * Math.sin(a * 3 + dx * 90) * Math.sin(a * 2), R = (r * .82 + tr * .5) * k + tr * Math.cos(b) * lump;
            const x = side * (at + dir * (dx + tr * .6) + tr * Math.sin(b) * dir * side * side), y = cy + Math.cos(a) * R, z = cz + Math.sin(a) * R;
            o.p.push(x, y, z); o.uv.push(.5, .5); for (let q = 0; q < 4; q++) { o.ji.push(it.matricesIndices[src * 4 + q]); o.jw.push(it.matricesWeights[src * 4 + q]); }
            const nx = Math.sin(b) * dir * side * .6, ny = Math.cos(a) * Math.cos(b), nz = Math.sin(a) * Math.cos(b), nl = Math.hypot(nx, ny, nz) || 1, shade = .86 + .14 * Math.cos(b);
            const g = .74 + .30 * Math.min(1, Math.max(0, y / 1.55)); o.c.push(col.r * g * shade, col.g * g * shade, col.b * g * shade, .45 * (.7 + .3 * Math.cos(b))); o.t.push(col.r, col.g, col.b);
            o.l.push(nx / nl, ny / nl, nz / nl, 0); o.s.push(0, 0, 0); o.layer.push(def.layer + .2); o.zone.push(0); o.glow.push(1); o.open.push(0); o.tail.push(0);
          }
          for (let i = 0; i < RING; i++) for (let j = 0; j < TUBE; j++) { const A = start + i * TUBE + j, B = start + ((i + 1) % RING) * TUBE + j, C = start + i * TUBE + (j + 1) % TUBE, D = start + ((i + 1) % RING) * TUBE + (j + 1) % TUBE;
            for (const L of [tri, triLo]) L.push(A, B, C, C, B, D); }
        }
      }
    }
    // LAYERS: for every point, look at what lies on top of it. Deep under a higher layer: don't draw it. Next to its edge:
    // a soft contact shadow. This is what stops clothes looking like stickers, or like they float on top of each other.
    const CELL = .05, grid = new Map(), id = (a, b, c) => (a + 64) * 16384 + (b + 8) * 128 + c + 64, cell = x => Math.floor(x / CELL);
    for (let v = 0; v < o.layer.length; v++) { if (o.l[v * 4 + 3] || o.tail[v]) continue; const k = id(cell(o.p[v * 3]), cell(o.p[v * 3 + 1]), cell(o.p[v * 3 + 2])); grid.has(k) ? grid.get(k).push(v) : grid.set(k, [v]); }
    const under = (px, py, pz, nx, ny, nz, layer) => { let shade = 0; const a = cell(px), b = cell(py), c = cell(pz);
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const g = grid.get(id(a + i, b + j, c + k)); if (!g) continue;
        for (const u of g) { if (o.layer[u] <= layer) continue; const dx = o.p[u * 3] - px, dy = o.p[u * 3 + 1] - py, dz = o.p[u * 3 + 2] - pz, h = dx * nx + dy * ny + dz * nz; if (h < -.006 || h > .05) continue;
          const lat = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - h * h)); const s = Math.max(0, 1 - lat / .045) * (1 - h / .07); if (s > shade) shade = s; } }
      return shade; };
    const gone = new Uint8Array(o.layer.length), below = new Uint8Array(o.layer.length), tuck = new Float32Array(o.layer.length), hug = new Float32Array(o.layer.length).fill(9), bend = new Map(), move = o.s.filter((_, i) => i % 3 === 0);   // (move: cloth that lies under something swings as little or as much as what holds it)
    // which points lie right under a triangle of a higher layer? (a line out of the cloth, through that triangle)
    for (let t = 0; t < tri.length; t += 3) { const [A, B, C] = [tri[t], tri[t + 1], tri[t + 2]], L = o.layer[A]; if (L < 2 || o.loose[A] || o.l[A * 4 + 3] || o.tail[A] || o.tail[B] || o.tail[C]) continue;   // (a tail blows open: what is under it must be there)
      const q = (v, k) => o.p[v * 3 + k], lo = [0, 1, 2].map(k => cell(Math.min(q(A, k), q(B, k), q(C, k)) - .03)), hi = [0, 1, 2].map(k => cell(Math.max(q(A, k), q(B, k), q(C, k)) + .03)), e = [0, 1, 2].map(k => q(B, k) - q(A, k)), f = [0, 1, 2].map(k => q(C, k) - q(A, k));
      for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) for (const v of grid.get(id(i, j, k)) || []) { if (o.layer[v] >= L) continue;
        const d = [o.l[v * 4], o.l[v * 4 + 1], o.l[v * 4 + 2]]; if (d[0] * o.l[A * 4] + d[1] * o.l[A * 4 + 1] + d[2] * o.l[A * 4 + 2] < 0) continue;   // (0.44: they face opposite ways: that strap is round the OTHER leg)
        const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(det) < 1e-9) continue;
        const s = [0, 1, 2].map(k => q(v, k) - q(A, k)), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (u < 0 || u > 1) continue;
        const w = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], z = (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) / det; if (z < 0 || u + z > 1) continue;
        const far = (f[0] * w[0] + f[1] * w[1] + f[2] * w[2]) / det; if (far < -.022 || far > .05) continue;
        const mix = a => a(A) * (1 - u - z) + a(B) * u + a(C) * z; if (mix(v => o.open[v]) > .22) gone[v] = 1; below[v] = L; if (far < .008) tuck[v] = Math.min(tuck[v], far - .008); if (far < hug[v]) { hug[v] = far; const W = new Map(); for (const [c, s] of [[A, 1 - u - z], [B, u], [C, z]]) for (let n = 0; n < 4; n++) { const x = o.jw[c * 4 + n] * s; if (x > 0) W.set(o.ji[c * 4 + n], (W.get(o.ji[c * 4 + n]) || 0) + x); } bend.set(v, W); } move[v] = mix(v => o.s[v * 3]); } }
    for (let v = 0; v < gone.length; v++) { if (o.l[v * 4 + 3]) continue; const s = under(o.p[v * 3], o.p[v * 3 + 1], o.p[v * 3 + 2], o.l[v * 4], o.l[v * 4 + 1], o.l[v * 4 + 2], o.layer[v]);  o.c[v * 4 + 3] *= 1 - .72 * s; const d = 1 - .30 * s; for (let k = 0; k < 3; k++) { o.c[v * 4 + k] *= d; o.t[v * 3 + k] *= d; } }
    // where the lower cloth stood out a little, tuck it under
    tuck.forEach((d, v) => { if (d < 0) for (let k = 0; k < 3; k++) o.p[v * 3 + k] += o.l[v * 4 + k] * d; });
    move.forEach((x, v) => o.s[v * 3] = x);
    // 0.43: and it BENDS with what holds it: the same bones in the same shares. Two layers that bend alike can't cross, however far he leans
    bend.forEach((W, v) => { const top = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, x) => a + x[1], 0); for (let n = 0; n < 4; n++) { o.ji[v * 4 + n] = top[n] ? top[n][0] : 0; o.jw[v * 4 + n] = top[n] ? top[n][1] / sum : 0; } });
    for (let t = 0; t < tri.length; t += 3) if (!(gone[tri[t]] && gone[tri[t + 1]] && gone[tri[t + 2]])) o.i.push(tri[t], tri[t + 1], tri[t + 2]);
    for (let t = 0; t < triLo.length; t += 3) if (!(gone[triLo[t]] && gone[triLo[t + 1]] && gone[triLo[t + 2]])) o.lo.push(triLo[t], triLo[t + 1], triLo[t + 2]);
    // his skin: covered parts are left out, and it gets the same contact shadow along every edge
    const W0 = Object.values(look.wears), names = W0.map(w => w.item), P0 = bodyGeo.pos, bare = i => W0.some(w => w.roll) && Math.abs(P0[i * 3 + 1] - 1.45) < .2 && Math.abs(P0[i * 3]) > Math.max(...W0.map(w => w.roll || 0)) - .004 && Math.abs(P0[i * 3]) < Math.max(...W0.map(w => w.short || 0), .5) + .004, hid = i => !bare(i) && names.some(n => items[n].covers(i)), I = bodyGeo.idx, keep = [], P = bodyGeo.pos, N = bodyGeo.nrm, skinShade = new Float32Array(P.length / 3);
    for (let i = 0; i < I.length; i += 3) if (!(hid(I[i]) && hid(I[i + 1]) && hid(I[i + 2]))) keep.push(I[i], I[i + 1], I[i + 2]);
    for (let v = 0; v < skinShade.length; v++) { const n = Math.hypot(N[v * 4], N[v * 4 + 1], N[v * 4 + 2]) || 1; skinShade[v] = under(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 4] / n, N[v * 4 + 1] / n, N[v * 4 + 2] / n, 0); }
    o.under = Array.from(gone.keys()).filter(v => gone[v]);
    o.clothT = tangents(o); for (let v = 0; v < o.glow.length; v++) o.clothT[v * 4 + 3] *= o.glow[v]; return { o, keep, skinShade };
  }

  // dress `ch` in look.wears (looks.js). Can be called again any time: the old outfit is taken off first
  wearFn.items = items;   // (0.51 the raw pieces, for tools that need a garment's shape: world/holster.js)
  return wearFn;
  function wearFn(ch, look) {
    const body = ch.meshes.find(m => m.skeleton && !m.name.startsWith('outfit')); if (ch.outfit) { scene.onBeforeCameraRenderObservable.remove(ch.outfit.worn.tick); for (const x of [ch.outfit, ...ch.outfit.extra]) { const i = ch.meshes.indexOf(x); if (i >= 0) ch.meshes.splice(i, 1); x.dispose(false, false); } }
    // 0.52 every garment bends on the same joint ramp as the skin (world/skinfix.js), once, before the first outfit is put together
    if (items._joints === undefined) { const bone = skeletonBones(body.skeleton); items._joints = 0; for (const [name, it] of Object.entries(items)) if (typeof it === 'object' && it.position && !ITEMS[name]?.loose) items._joints += smoothJoints(it.position, it.matricesIndices, it.matricesWeights, bone); }
    const geo = ch.bare = ch.bare || { idx: Array.from(body.getIndices()), pos: body.getVerticesData('position'), nrm: body.getVerticesData('lightN'), col: Float32Array.from(body.getVerticesData('color')) };   // (his body as it was before any clothes)
    ch.baseBones = ch.baseBones || body.skeleton.bones.length; hipBone = body.skeleton.bones.findIndex(b => b.name.startsWith('pelvis'));
    const key = JSON.stringify(look); if (!built.has(key)) { if (built.size > 12) built.clear(); built.set(key, build(look, geo, ch.baseBones)); }
    const { o, keep, skinShade } = built.get(key);
    // three meshes on one skeleton: the outfit, its ink (the pen line round it) and the light version for far away.
    // They all read the SAME points on the graphics card, and so does everybody else in this uniform
    const B = built.get(key); const geo2 = (k, idx) => { if (!B[k] || B[k].isDisposed()) { const v = new VertexData(); v.positions = o.p; v.indices = idx; v.normals = o.l.filter((_, i) => i % 4 < 3); v.uvs = o.uv; v.colors = o.c; v.matricesIndices = o.ji; v.matricesWeights = o.jw;
      const g = B[k] = new Geometry('fit' + k + Geometry.RandomId(), scene, v, false); for (const [n, d, c] of [['lightN', o.l, 4], ['cloth', o.s, 3], ['clothT', o.clothT, 4], ['trimC', o.t, 3]]) g.setVerticesData(n, d, false, c); } return B[k]; };
    const piece = (name, k, idx, material) => { const m = new Mesh(name + ch.tag, scene); geo2(k, idx).applyToMesh(m); roomy(m, look.wears.hair ? 1.15 : .55);
      m.parent = body.parent; m.position.copyFrom(body.position); m.rotationQuaternion = body.rotationQuaternion ? body.rotationQuaternion.clone() : null; m.scaling.copyFrom(body.scaling);
      m.skeleton = body.skeleton; m.numBoneInfluencers = 4; m.material = material; m.hasVertexAlpha = true; m.isPickable = false; m.receiveShadows = material === mat; m.alwaysSelectAsActiveMesh = body.alwaysSelectAsActiveMesh; m.setEnabled(body.isEnabled(false)); return m; };
    const m = piece('outfit_', 'hi', o.i, mat), far = look.wears.hair ? null : piece('outfitfar_', 'lo', o.lo, mat), pen = piece('outfitink_', 'ink', (phone && !look.wears.hair ? o.lo : o.i).filter((_, i, a) => { const t = i - i % 3; return o.zone[a[t]] !== 10 && o.zone[a[t + 1]] !== 10; }), inkM);   // (the hero is never far)
    pen.hasVertexAlpha = false; pen.useVertexColors = true;   /* (the line is a dark shade of the cloth it goes round) */ m.extra = [far, pen].filter(Boolean); if (far) far.isVisible = false;
    ch.meshes.push(m); ch.outfit = m; m.built = o;   // (built: for tests/clothes.py)
    const col = Float32Array.from(geo.col); for (let i = 0; i < skinShade.length; i++) { const s = skinShade[i], a = col[i * 4 + 3], f = a > .5 ? .55 : 0; col[i * 4 + 3] = f + (a - f) * (1 - .6 * s); for (let k = 0; k < 3; k++) col[i * 4 + k] *= 1 - .22 * s; }
    body.setIndices(keep); body.setVerticesData('color', col, false, 4);
    // a coat or a half-skirt gets its strings (world/coat.js), once per person
    const long = Object.values(look.wears).map(w => ITEMS[w.item].hangs || w.item).find(n => ROWS[n]); if (long && ch.tails?.kind !== long) { ch.tails = makeTails(ch, body.skeleton, body, long); ch.tails.kind = long; }
    // springs: each follows one bone, pulled back by a soft spring (about 3 swings a second, settling quickly)
    const spring = bone => ({ node: ch.nodes[bone + '_' + ch.tag], at: null, v: Vector3.Zero(), lag: Vector3.Zero() }), w = m.worn = { T: spring('spine_02'), L: spring('calf_l'), R: spring('calf_r'), H: spring('Head'), head: new Vector3(), anchor: ch.root.position, hairGlow: look.hairGlow, flow: look.flow }; for (const x of m.extra) x.worn = w; let isFar = false; if (far) CROWD.push(w);   // (0.50 H: the head's spring, for the hair; head: centre of the skull)
    const zero = [w.T, w.L, w.R, w.H], s0 = () => { for (const s of zero) { s.lag.setAll(0); s.at = null; } };   // (nobody sees a sleeve swing at 30 m)
    w.reset = s0; w.on = () => m.isEnabled(); w.tick = scene.onBeforeCameraRenderObservable.add(() => { if (!m.isEnabled()) return;
      if (far) { const d = Vector3.Distance(scene.activeCamera.globalPosition, ch.root.position), f = d > FAR + (isFar ? -1.5 : 0) || (w.rank ?? 0) >= FULL; w.d = d; if (f !== isFar) { isFar = f; far.isVisible = f; m.isVisible = !f; } pen.isVisible = d < FAR * (phone ? 1.6 : 2.2); if (isFar && d > FAR) { s0(w); return; } }
      const dt = Math.min(.04, scene.getEngine().getDeltaTime() / 1000);
      w.H.node.getAbsolutePosition().addToRef(UP9, w.head);   // (0.50 the middle of his skull: the hair never sways into it)
      for (const s of [w.T, w.L, w.R, w.H]) { const p = s.node.getAbsolutePosition(); if (!s.at || !(Vector3.DistanceSquared(s.p0, p) <= 36)) { s.at = p.clone(); s.p0 = p.clone(); s.v.setAll(0); } s.p0.copyFrom(p); { const far = Vector3.Distance(s.at, p); if (far > 1) s.at.subtractInPlace(p).scaleInPlace(1 / far).addInPlace(p); }   // (0.85 judged by how far he moved in ONE frame: past 25 m/s the old test, how far the spring lagged, called his own speed a teleport and his hair stood still in the Rush)
          // (0.50: a bad number is treated like a teleport: start again)   // (a teleport is not a gust of wind)
        for (let k = 0; k < 2; k++) { const h = dt / 2; for (const a of ['x', 'y', 'z']) { s.v[a] += ((p[a] - s.at[a]) * 420 - s.v[a] * 24) * h; s.at[a] += s.v[a] * h; } }
        s.at.subtractToRef(p, s.lag); const l = s.lag.length(); s.lag.scaleInPlace(l > 1e-5 ? .075 * Math.tanh(l / .16) / l : 0); } });   // (never more than 7.5 cm)
    return m;
  };
}
