// EXPLORE NATURE: where every tree, rock and bush goes (ported from the first build's scatter: the forest in the north-west,
// scattered trees elsewhere, the twisted grove, dead trees on the windy ridge, none on roads, water, the city or fields),
// and how they're drawn without killing a phone:
//  - NEAR (within ~35 m): the textured Stylized Nature MegaKit trees, as THIN INSTANCES (one draw per mesh part for all)
//  - FAR (to the fog): the first build's light trees (world.glb, a few hundred triangles each)
//  - picked again ~4x a second around you; only what's in front of you (plus a margin) is drawn
// Colliders: every trunk is a small circle, stored in a grid so movement only checks the few nearby.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import '@babylonjs/loaders/glTF';
import { painterly } from '../style/painterly.js';
import { paintKit } from '../style/paintkit.js';
import { makePuffTree, puffMaterial, setPuffDetail } from './puffs.js';
import { T, EXW, WATER, heightM, roadD, polyD, rectD, inRect, RIVER, CITY, SOLAR, FARM, RELAY, GROVE } from './land.js';

function seeded(s) { return () => (s = s * 16807 % 2147483647) / 2147483647; }
const NEAR_KINDS = { leaf: ['CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5'], pine: ['Pine_1', 'Pine_2', 'Pine_3', 'Pine_4', 'Pine_5'],
  twisted: ['TwistedTree_1', 'TwistedTree_2', 'TwistedTree_3'], dead: ['DeadTree_1', 'DeadTree_2'], bush: ['Bush_Common_Flowers'],   // (0.8: 'Bush_Common' uses the twisted grove's RED leaf texture and read as a big red blob; this one is green with flowers)
  rock: ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'], fern: ['Fern_1', 'Plant_1'], flowers: ['Flower_3_Group', 'Flower_4_Group'], grass: ['Grass_Common_Tall', 'Grass_Wispy_Short'] };
const FAR_KIND = { leaf: 'tree3_lo', pine: 'pine3_lo', twisted: 'twisted_lo', dead: 'dead', rock: 'rock2', bush: 'bush' };
const HEIGHT = { leaf: 9, pine: 11, twisted: 16, dead: 8, bush: 1.4, rock: 1.6, fern: .8, flowers: .5, grass: .5 };   // target heights (m)

export async function buildNature(scene, tier, world) {
  // ---- SCATTER (tile units, same rules as the first build)
  const R = seeded(9001), items = [];
  const ok = (x, y, m) => x > 3 && y > 3 && x < EXW - 3 && y < EXW - 3 && roadD(x, y) > m && polyD(x, y, RIVER) > 5 && rectD(x, y, CITY) > 3 && !inRect(x, y, SOLAR, 2) && !inRect(x, y, FARM, -1) && Math.hypot(x - RELAY.x, y - RELAY.y) > 5;
  const forest = (x, y) => Math.max(0, 1 - Math.hypot((x - 36) / 34, (y - 56) / 46)) * 1.4 - .25;
  const q = tier.name === 'LOW' ? .4 : tier.name === 'MID' ? .7 : 1;
  for (let i = 0; i < 9000 && items.length < 2600 * q; i++) { const x = 3 + R() * (EXW - 6), y = 3 + R() * (EXW - 6); if (!ok(x, y, 2.2)) continue;
    const hm = heightM(x * T, y * T); if (hm > 9 * T) continue; const f = forest(x, y), edge = Math.max(0, 1 - Math.min(x, y, EXW - x, EXW - y) / 20);
    if (R() > Math.max(f, .06 + edge * .3)) continue; const pine = hm > 3.5 * T || R() < .35 + f * .2;
    items.push({ k: pine ? 'pine' : 'leaf', v: R() * 5 | 0, x: x * T, z: y * T, ry: R() * 6.28, s: .8 + R() * .45 }); }
  for (let i = 0; i < 14; i++) { const a = R() * 6.28, r = 2 + R() * 7, x = GROVE.x + Math.cos(a) * r, y = GROVE.y + Math.sin(a) * r; if (ok(x, y, 1)) items.push({ k: 'twisted', v: R() * 3 | 0, x: x * T, z: y * T, ry: R() * 6.28, s: .8 + R() * .4 }); }
  for (let i = 0; i < 12; i++) { const x = 150 + R() * 26, y = 132 + R() * 44; if (ok(x, y, 2)) items.push({ k: 'dead', v: R() * 2 | 0, x: x * T, z: y * T, ry: R() * 6.28, s: .8 + R() * .4 }); }
  const small = [];
  for (let i = 0; i < 5200 * q; i++) { const x = 3 + R() * (EXW - 6), y = 3 + R() * (EXW - 6); if (!ok(x, y, 1.5)) continue; const hm = heightM(x * T, y * T); if (hm > 10 * T) continue;
    const f = forest(x, y), r = R(), k = r < .12 ? 'rock' : r < .3 && f > .2 ? 'fern' : r < .42 ? 'bush' : r < .5 && f < .4 ? 'flowers' : r < .8 ? 'grass' : null;
    if (k) small.push({ k, v: R() * 3 | 0, x: x * T, z: y * T, ry: R() * 6.28, s: .7 + R() * .6 }); }
  for (const t of [...items, ...small]) t.y = heightM(t.x, t.z) - .05;

  // ---- COLLIDERS: trunks + big rocks in a 10 m grid
  const G = new Map(), key = (x, z) => (Math.floor(x / 10) * 1000 + Math.floor(z / 10));
  for (const t of items) { const r = t.k === 'twisted' ? 1 : .35; const k = key(t.x, t.z); if (!G.has(k)) G.set(k, []); G.get(k).push({ cx: t.x, cz: t.z, r, top: t.y + 20 }); }
  for (const t of small) if (t.k === 'rock') { const k = key(t.x, t.z); if (!G.has(k)) G.set(k, []); G.get(k).push({ cx: t.x, cz: t.z, r: .7 * t.s, top: t.y + 1.2 * t.s }); }
  world.addCircle = c => { const k = key(c.cx, c.cz); if (!G.has(k)) G.set(k, []); G.get(k).push(c); };
  world.circlesNear = (x, z) => { const out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = G.get(key(x + i * 10, z + j * 10)); if (a) out.push(...a); } return out; };

  // ---- MESHES: near (textured kit) and far (light trees), each source part gets a thin-instance buffer
  const near = await LoadAssetContainerAsync('./nature.glb', scene); near.addAllToScene();
  const far = await LoadAssetContainerAsync('../assets/world.glb', scene); far.addAllToScene();
  paintKit(scene, near.materials, { detail: .6, blur: .8, gain: { Rocks: 1.5, PathRocks: 1.4, Leaves: 1.15, Flowers: 1.1 } });   // 0.10: kit trees, rocks and plants into the painted world
  const parts = (cont, name) => cont.meshes.filter(m => m.getTotalVertices && m.getTotalVertices() && (m.name === name || m.name.startsWith(name + '_primitive')));
  const prepared = new Map();
  // far trees (first build's models): colour alpha 0 = a leaf card, cut out with the leaf atlas; anything else = plain colour
  let fm = null;
  function farMat() { if (fm) return fm; fm = painterly(scene, 'farNature', null, { stroke: .1 });
    fm.diffuseTexture = new Texture('../assets/leaves.png', scene, false, false); fm.backFaceCulling = false;   // (0.8.1: invertY = false. These models use glTF UVs (top-left origin); Babylon flips images by default, so every leaf card sampled the wrong part of the atlas, mostly empty, and far trees were floating scraps)
    // (0.8.1, from the first build: far away the texture's blurred mip levels thin the leaf alpha, so most of each card
    //  was cut away and far trees looked like floating scraps. Boost the alpha with distance so they keep their body.)
    fm.Fragment_Custom_Alpha('if(vColor.a>.1){baseColor=vec4(1.);}else{float fd=clamp(distance(vPositionW,vEyePosition.xyz)/45.,0.,1.);if(baseColor.a*(1.+fd*.9)<.5)discard;}');
    fm.transparencyMode = 0;                         // OPAQUE: cut-out leaves, never alpha-blended (no sorting, no extra cost)
    fm.Fragment_Before_FragColor('color.a=1.;');     // (the leaf flag in the vertex alpha must not reach the screen)
    return fm; }
  // 0.17 BUBBLY TREES (puffs.js): round trees, pines, the grove and bushes are procedural puff crowns, near and far
  const PUFF = { leaf: ['round', 5],   /* 0.35: 5 personalities (puffs.js round) */ pine: ['pine', 3], twisted: ['grove', 2], bush: ['bush', 3], fern: ['bush', 3], rock: ['rock', 6] };   // 0.18: rocks are procedural too (moss, pebbles, Signal crystals)
  let pmat = null; setPuffDetail(tier.name === 'LOW' || tier.phone ? 2 : 3);
  function prepPuff(k, v, lod, target) {
    const [kind, nv] = PUFF[k], seed = 101 + (v % nv) * 37 + (kind.length * 13), id = `P:${kind}:${seed}:${lod}`;
    if (prepared.has(id)) return prepared.get(id);
    pmat = pmat || puffMaterial(scene);
    const { mesh, lo, hi } = makePuffTree(scene, kind, seed, lod, pmat, v % nv);
    mesh.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, false); mesh.thinInstanceCount = 0;
    const e = { ps: [mesh], s: target / (hi - lo), lo, buf: new Float32Array(16 * 64), n: 0 }; prepared.set(id, e); return e;
  }
  function prep(cont, name, target, isFar) {
    const id = (isFar ? 'F:' : 'N:') + name; if (prepared.has(id)) return prepared.get(id);
    const ps = parts(cont, name); if (!ps.length) { prepared.set(id, null); return null; }
    let lo = 1e9, hi = -1e9; for (const p of ps) { const P = p.getVerticesData(VertexBuffer.PositionKind); for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } }
    for (const p of ps) { p.setParent(null); p.position.setAll(0); p.rotationQuaternion = null; p.rotation.setAll(0); p.scaling.setAll(1); p.isPickable = false; p.alwaysSelectAsActiveMesh = true;
      if (isFar) { p.useVertexColors = true; p.hasVertexAlpha = true;   /* (0.8.1: alpha MUST stay on: it marks the leaf cards (a<.1). Off, Babylon forced it to 1 and every card drew as a solid green quad: the 'floating shards'. The material is opaque, so no blending cost.) */ const C = p.getVerticesData(VertexBuffer.ColorKind);
        if (C) { for (let v = 0; v < C.length; v += 4) if (C[v + 3] < .1) { C[v] = .36; C[v + 1] = .56; C[v + 2] = .26; } p.setVerticesData(VertexBuffer.ColorKind, C, false, 4); }   // leaves: the kit's green
        p.material = farMat(); }
      else { p.useVertexColors = false; if (p.material) { p.material.metallic = 0; p.material.backFaceCulling = false;
        // OPACITY (0.9.0 audit): bark, rock and trunks are solid. The kit marks some bark as alpha-tested, which costs
        // (a 'discard' turns off the GPU's early depth test, so hidden pixels get shaded too: worst on phones). Leaves,
        // flowers and ferns keep the cut-out (alpha test, never blended: no sorting problems, no see-through).
        if (/Bark|Rock|Trunk|Wood/i.test(p.material.name)) { p.material.transparencyMode = 0; p.material.useAlphaFromAlbedoTexture = false; }
        if (p.material.foliage) p.receiveShadows = false; } }   // (0.10: leaf cards shadowing each other turned bushes black inside; painted foliage is lit as a mass)
      p.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, false); p.thinInstanceCount = 0; }
    const e = { ps, s: target / (hi - lo), lo, buf: new Float32Array(16 * 64), n: 0 }; prepared.set(id, e); return e;
  }
  for (const c of [near, far]) for (const n of c.transformNodes) n.setEnabled(false);
  for (const m of [...near.meshes, ...far.meshes]) if (!m.thinInstanceCount) m.isVisible = m.getTotalVertices && m.getTotalVertices() ? m.isVisible : m.isVisible;

  // ---- PICK: every 0.25 s, fill the buffers with what's near you and in front of you
  const NEAR_D = tier.name === 'LOW' ? 18 : 35,   /* (0.9.0: LOW gets the real kit trees for the closest 18 m too: the old low-detail pines read as shards up close; a handful of trees, batched) */ FAR_D = tier.name === 'LOW' ? 150 : 260, SMALL_D = tier.name === 'LOW' ? 22 : 40;
  const mx = new Matrix(), qt = new Quaternion(), sc = new Vector3(), tr = new Vector3();
  function push(e, t, extra = 1) { if (!e) return; if ((e.n + 1) * 16 > e.buf.length) { const nb = new Float32Array(e.buf.length * 2); nb.set(e.buf); e.buf = nb; }
    const s = e.s * t.s * extra; Quaternion.FromEulerAnglesToRef(0, t.ry, 0, qt); sc.set(s, s, s); tr.set(t.x, t.y - e.lo * s, t.z);
    Matrix.ComposeToRef(sc, qt, tr, mx); mx.copyToArray(e.buf, e.n * 16); e.n++; }
  let timer = 0;
  function pick(px, pz, fx, fz) {
    for (const e of prepared.values()) if (e) e.n = 0;
    for (const t of items) { const dx = t.x - px, dz = t.z - pz, d = Math.hypot(dx, dz); if (d > FAR_D) continue; if (d > 25 && (dx * fx + dz * fz) < -d * .35) continue;
      if (PUFF[t.k]) push(prepPuff(t.k, t.v, d < NEAR_D ? 0 : 1, HEIGHT[t.k]), t);
      else if (d < NEAR_D) push(prep(near, NEAR_KINDS[t.k][t.v % NEAR_KINDS[t.k].length], HEIGHT[t.k], false), t);
      else push(prep(far, FAR_KIND[t.k], HEIGHT[t.k], true), t); }
    for (const t of small) { const dx = t.x - px, dz = t.z - pz, d = Math.hypot(dx, dz); if (d > SMALL_D) continue; if ((dx * fx + dz * fz) < -d * .4 && d > 6) continue;
      if (t.k === 'grass') continue;                                   // (0.17: grass is the real blades in grass.js; the kit's grass cards were spiky)
      const kind = PUFF[t.k] ? prepPuff(t.k, t.v, tier.name === 'LOW' ? 1 : 0, t.k === 'fern' ? .8 : HEIGHT.bush)
        : tier.name === 'LOW' ? (t.k === 'rock' ? prep(far, 'rock' + (t.v % 3 + 1), HEIGHT.rock, true) : null)
        : prep(near, NEAR_KINDS[t.k][t.v % NEAR_KINDS[t.k].length], HEIGHT[t.k], false);
      push(kind, t); }
    for (const e of prepared.values()) if (e) for (const p of e.ps) { p.thinInstanceSetBuffer('matrix', e.buf.subarray(0, Math.max(1, e.n) * 16), 16, false); p.thinInstanceCount = e.n; p.isVisible = e.n > 0; }
  }
  return {
    count: items.length + small.length,
    update(dt, pos, yaw) { if ((timer -= dt) > 0) return; timer = .25; pick(pos.x, pos.z, Math.sin(yaw), Math.cos(yaw)); },
  };
}
