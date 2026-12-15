// WARDROBE (0.42): the clothes, shoes, hoods and hair everybody can wear. Made by tools/cloth/ (real cloth, draped over the
// body offline, then baked into light meshes). Here they only get put on:
//  - everything one character wears becomes ONE mesh on his own skeleton (one draw call for the whole outfit and hair)
//  - the skin that's covered is left out of his body, so it can't poke through
//  - every item sits in a SLOT and has its own colours (looks.js), and the layers sort themselves out: whatever lies on top
//    hides and shades what is under it, for any combination. Clothes can be changed while the game runs (Character.wear)
//  - SPRINGS: the top and each leg trail a little behind the body and swing back (follow-through, the animator's rule)
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { toon } from '../style/toon.js';

import { ITEMS } from './looks.js';

const lin = h => Color3.FromHexString(h).toLinearSpace();

// which way the pictures run over the cloth, at every point (the fold picture is written in these directions)
function tangents({ p, uv, l, i }) {
  const n = p.length / 3, T = new Float32Array(n * 4);
  for (let t = 0; t < i.length; t += 3) { const [a, b, c] = [i[t], i[t + 1], i[t + 2]], u1 = uv[b * 2] - uv[a * 2], v1 = uv[b * 2 + 1] - uv[a * 2 + 1], u2 = uv[c * 2] - uv[a * 2], v2 = uv[c * 2 + 1] - uv[a * 2 + 1], d = u1 * v2 - v1 * u2, s = d < 0 ? -1 : 1;
    for (const v of [a, b, c]) { for (let k = 0; k < 3; k++) T[v * 4 + k] += ((p[b * 3 + k] - p[a * 3 + k]) * v2 - (p[c * 3 + k] - p[a * 3 + k]) * v1) * s; T[v * 4 + 3] += d; } }
  for (let v = 0; v < n; v++) { const N = [l[v * 4], l[v * 4 + 1], l[v * 4 + 2]], t = [T[v * 4], T[v * 4 + 1], T[v * 4 + 2]], d = N[0] * t[0] + N[1] * t[1] + N[2] * t[2]; for (let k = 0; k < 3; k++) t[k] -= N[k] * d;
    const len = Math.hypot(...t) || 1; T.set(len < 1e-12 ? [1, 0, 0, 1] : [t[0] / len, t[1] / len, t[2] / len, T[v * 4 + 3] < 0 ? -1 : 1], v * 4); }
  return T;
}

export async function loadWardrobe(scene, tier) {
  const box = await LoadAssetContainerAsync('./wardrobe.glb', scene), items = {}, K = ['position', 'normal', 'uv', 'matricesIndices', 'matricesWeights', 'color'];
  for (const m of box.meshes) { if (!m.getTotalVertices()) continue; const bits = Uint8Array.from(atob(m.metadata.gltf.extras.cover), c => c.charCodeAt(0));
    items[m.name] = { covers: v => bits[v >> 3] >> (v & 7) & 1, idx: Array.from(m.getIndices()), ...Object.fromEntries(K.map(k => [k, Array.from(m.getVerticesData(k))])) }; }
  box.dispose();
  const mat = toon(scene, 'cloth', { cloth: { small: !tier || tier.name !== 'HIGH' } });   // (laptops: 2048 pictures; phones: 1024)

  const built = new Map();                                                // a uniform is put together once, every trooper in it shares the result
  // an outfit as one set of points: colours filled in, layers settled
  function build(look, bodyGeo) {
    const o = { p: [], n: [], uv: [], ji: [], jw: [], c: [], l: [], s: [], t: [], i: [], layer: [], open: [], zone: [] }, skin = lin(look.skin || '#808080'), hairC = look.hair ? lin(look.hair) : skin, tri = [];
    for (const w of Object.values(look.wears)) { const it = items[w.item], def = ITEMS[w.item], base = o.p.length / 3, col = ['base', 'second', 'third'].map(z => lin(w[z] || w.base || '#808080')), tc = lin(w.trim || w.base || '#808080');
      for (const [a, b] of [['p', 'position'], ['uv', 'uv'], ['ji', 'matricesIndices'], ['jw', 'matricesWeights']]) for (const x of it[b]) o[a].push(x);
      for (const i of it.idx) tri.push(i + base);
      for (let v = 0, n = it.position.length / 3; v < n; v++) { const C = it.color, z = Math.round(C[v * 4] * 255), amount = C[v * 4 + 1], ao = C[v * 4 + 2], sway = C[v * 4 + 3], x = it.position[v * 3], y = it.position[v * 3 + 1];
        const scalp = z === 10, hair = z === 9, c = scalp ? Color3.Lerp(skin, hairC, amount) : hair ? hairC : col[z], g = .74 + .30 * Math.min(1, Math.max(0, y / 1.55));   // (the same head-to-foot gradient as his body, chars.js)
        o.c.push(c.r * g, c.g * g, c.b * g, (scalp && amount < .5 ? .55 : 0) + ao * .45); o.t.push(tc.r * g, tc.g * g, tc.b * g);
        o.l.push(it.normal[v * 3], it.normal[v * 3 + 1], it.normal[v * 3 + 2], scalp ? 1 + amount : hair ? 2 : 0);     // material: 0 cloth, 1 skin, 2 hair
        const leg = ['legs', 'thigh', 'knees'].includes(def.slot) && y < .80;
        o.s.push(sway * (hair ? .5 : 1), leg ? (x > 0 ? -1 : 1) : 0, z === 0 ? w.pattern || 0 : 0); o.layer.push(def.layer); o.zone.push(z); o.open.push(scalp || hair ? 0 : amount); } }
    // LAYERS: for every point, look at what lies on top of it. Deep under a higher layer: don't draw it. Next to its edge:
    // a soft contact shadow. This is what stops clothes looking like stickers, or like they float on top of each other.
    const CELL = .05, grid = new Map(), id = (a, b, c) => (a + 64) * 16384 + (b + 8) * 128 + c + 64, cell = x => Math.floor(x / CELL);
    for (let v = 0; v < o.layer.length; v++) { if (o.l[v * 4 + 3]) continue; const k = id(cell(o.p[v * 3]), cell(o.p[v * 3 + 1]), cell(o.p[v * 3 + 2])); grid.has(k) ? grid.get(k).push(v) : grid.set(k, [v]); }
    const under = (px, py, pz, nx, ny, nz, layer) => { let shade = 0; const a = cell(px), b = cell(py), c = cell(pz);
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const g = grid.get(id(a + i, b + j, c + k)); if (!g) continue;
        for (const u of g) { if (o.layer[u] <= layer) continue; const dx = o.p[u * 3] - px, dy = o.p[u * 3 + 1] - py, dz = o.p[u * 3 + 2] - pz, h = dx * nx + dy * ny + dz * nz; if (h < -.006 || h > .05) continue;
          const lat = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - h * h)); const s = Math.max(0, 1 - lat / .045) * (1 - h / .07); if (s > shade) shade = s; } }
      return shade; };
    const gone = new Uint8Array(o.layer.length), below = new Uint8Array(o.layer.length), tuck = new Float32Array(o.layer.length), move = o.s.filter((_, i) => i % 3 === 0);   // (move: cloth that lies under something swings as little or as much as what holds it)
    // which points lie right under a triangle of a higher layer? (a line out of the cloth, through that triangle)
    for (let t = 0; t < tri.length; t += 3) { const [A, B, C] = [tri[t], tri[t + 1], tri[t + 2]], L = o.layer[A]; if (L < 2 || o.l[A * 4 + 3]) continue;
      const q = (v, k) => o.p[v * 3 + k], lo = [0, 1, 2].map(k => cell(Math.min(q(A, k), q(B, k), q(C, k)) - .03)), hi = [0, 1, 2].map(k => cell(Math.max(q(A, k), q(B, k), q(C, k)) + .03)), e = [0, 1, 2].map(k => q(B, k) - q(A, k)), f = [0, 1, 2].map(k => q(C, k) - q(A, k));
      for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) for (const v of grid.get(id(i, j, k)) || []) { if (o.layer[v] >= L) continue;
        const d = [o.l[v * 4], o.l[v * 4 + 1], o.l[v * 4 + 2]], h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(det) < 1e-9) continue;
        const s = [0, 1, 2].map(k => q(v, k) - q(A, k)), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (u < 0 || u > 1) continue;
        const w = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], z = (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) / det; if (z < 0 || u + z > 1) continue;
        const far = (f[0] * w[0] + f[1] * w[1] + f[2] * w[2]) / det; if (far < -.022 || far > .05) continue;
        const mix = a => a(A) * (1 - u - z) + a(B) * u + a(C) * z; if (mix(v => o.open[v]) > .22) gone[v] = 1; below[v] = L; if (far < .003) tuck[v] = Math.min(tuck[v], far - .003); move[v] = mix(v => o.s[v * 3]); } }
    for (let v = 0; v < gone.length; v++) { if (o.l[v * 4 + 3]) continue; const s = under(o.p[v * 3], o.p[v * 3 + 1], o.p[v * 3 + 2], o.l[v * 4], o.l[v * 4 + 1], o.l[v * 4 + 2], o.layer[v]);  o.c[v * 4 + 3] *= 1 - .72 * s; const d = 1 - .30 * s; for (let k = 0; k < 3; k++) { o.c[v * 4 + k] *= d; o.t[v * 3 + k] *= d; } }
    // where the lower cloth stood out a little, tuck it under
    tuck.forEach((d, v) => { if (d < 0) for (let k = 0; k < 3; k++) o.p[v * 3 + k] += o.l[v * 4 + k] * d; });
    move.forEach((x, v) => o.s[v * 3] = x);
    for (let t = 0; t < tri.length; t += 3) if (!(gone[tri[t]] && gone[tri[t + 1]] && gone[tri[t + 2]])) o.i.push(tri[t], tri[t + 1], tri[t + 2]);
    // his skin: covered parts are left out, and it gets the same contact shadow along every edge
    const names = Object.values(look.wears).map(w => w.item), hid = i => names.some(n => items[n].covers(i)), I = bodyGeo.idx, keep = [], P = bodyGeo.pos, N = bodyGeo.nrm, skinShade = new Float32Array(P.length / 3);
    for (let i = 0; i < I.length; i += 3) if (!(hid(I[i]) && hid(I[i + 1]) && hid(I[i + 2]))) keep.push(I[i], I[i + 1], I[i + 2]);
    for (let v = 0; v < skinShade.length; v++) { const n = Math.hypot(N[v * 4], N[v * 4 + 1], N[v * 4 + 2]) || 1; skinShade[v] = under(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 4] / n, N[v * 4 + 1] / n, N[v * 4 + 2] / n, 0); }
    o.under = Array.from(gone.keys()).filter(v => gone[v]);
    o.clothT = tangents(o); return { o, keep, skinShade };
  }

  // dress `ch` in look.wears (looks.js). Can be called again any time: the old outfit is taken off first
  return function wear(ch, look) {
    const body = ch.meshes.find(m => m.skeleton && m !== ch.outfit); if (ch.outfit) { scene.onBeforeCameraRenderObservable.remove(ch.outfit.worn.tick); ch.meshes.splice(ch.meshes.indexOf(ch.outfit), 1); ch.outfit.dispose(false, false); }
    const geo = ch.bare = ch.bare || { idx: Array.from(body.getIndices()), pos: body.getVerticesData('position'), nrm: body.getVerticesData('lightN'), col: Float32Array.from(body.getVerticesData('color')) };   // (his body as it was before any clothes)
    const key = JSON.stringify(look); if (!built.has(key)) { if (built.size > 12) built.clear(); built.set(key, build(look, geo)); }
    const { o, keep, skinShade } = built.get(key);
    const m = new Mesh('outfit_' + ch.tag, scene), v = new VertexData(); v.positions = o.p; v.indices = o.i; v.normals = o.l.filter((_, i) => i % 4 < 3); v.uvs = o.uv; v.colors = o.c; v.matricesIndices = o.ji; v.matricesWeights = o.jw; v.applyToMesh(m);
    m.setVerticesData('lightN', o.l, false, 4); m.setVerticesData('cloth', o.s, false, 3); m.setVerticesData('clothT', o.clothT, false, 4); m.setVerticesData('trimC', o.t, false, 3);
    m.parent = body.parent; m.position.copyFrom(body.position); m.rotationQuaternion = body.rotationQuaternion ? body.rotationQuaternion.clone() : null; m.scaling.copyFrom(body.scaling);
    m.skeleton = body.skeleton; m.numBoneInfluencers = 4; m.material = mat; m.hasVertexAlpha = true; m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = body.alwaysSelectAsActiveMesh; m.setEnabled(body.isEnabled(false));
    ch.meshes.push(m); ch.outfit = m; m.built = o;   // (built: for tests/clothes.py)
    const col = Float32Array.from(geo.col); for (let i = 0; i < skinShade.length; i++) { const s = skinShade[i], a = col[i * 4 + 3], f = a > .5 ? .55 : 0; col[i * 4 + 3] = f + (a - f) * (1 - .6 * s); for (let k = 0; k < 3; k++) col[i * 4 + k] *= 1 - .22 * s; }
    body.setIndices(keep); body.setVerticesData('color', col, false, 4);
    // springs: each follows one bone, pulled back by a soft spring (about 3 swings a second, settling quickly)
    const spring = bone => ({ node: ch.nodes[bone + '_' + ch.tag], at: null, v: Vector3.Zero(), lag: Vector3.Zero() }), w = m.worn = { T: spring('spine_02'), L: spring('calf_l'), R: spring('calf_r'), anchor: ch.root.position };
    w.tick = scene.onBeforeCameraRenderObservable.add(() => { if (!m.isEnabled()) return; const dt = Math.min(.04, scene.getEngine().getDeltaTime() / 1000);
      for (const s of [w.T, w.L, w.R]) { const p = s.node.getAbsolutePosition(); if (!s.at || Vector3.DistanceSquared(s.at, p) > 1) { s.at = p.clone(); s.v.setAll(0); }   // (a teleport is not a gust of wind)
        for (let k = 0; k < 2; k++) { const h = dt / 2; for (const a of ['x', 'y', 'z']) { s.v[a] += ((p[a] - s.at[a]) * 420 - s.v[a] * 24) * h; s.at[a] += s.v[a] * h; } }
        s.at.subtractToRef(p, s.lag); const l = s.lag.length(); s.lag.scaleInPlace(l > 1e-5 ? .075 * Math.tanh(l / .16) / l : 0); } });   // (never more than 7.5 cm)
    return m;
  };
}
