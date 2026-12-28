// EXPLORE TOWN: the city plateau of the first build's map, now made from the textured Downtown City kit.
// Layout (the old CITY rectangle, 151 m square, 3.2 m above the valley):
//   - a main street west-east (the road from the bridge comes in at the west gate) and one north-south
//     (the farm road leaves by the south gate); they meet at CITY PLAZA, a paved square with planters
//   - buildings line both sides of each street, facing it; an outer ring of buildings faces inward, so the
//     space between is a maze of back courtyards and alleys (good for sneaking and for fights)
// Every building is a solid box for movement; the climb system (M1) can scale them.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { painterly } from '../style/painterly.js';
import { paintKit } from '../style/paintkit.js';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { loadKit } from '../style/packs.js';
import '@babylonjs/loaders/glTF';
import { inkStrokes } from '../style/ink.js';
import { T, CITY } from './land.js';
import { buildSkyline } from './skyline.js';

// 0.116 THE COATS: the plaster colours of the town. bone, ochre, terracotta, sage teal, dusk blue, rose clay: the Signal Coast's own, worn, never neon
const COATS = [[.80, .75, .66], [.70, .58, .42], [.60, .42, .36], [.47, .56, .52], [.46, .52, .60], [.63, .51, .47]];
const B = [['Building_Medium_2', 15.1, .57, 12.5], ['Building_Large_2', 20.7, .32, 16.3], ['Building_Small_1', 12.5, 2.31, 12.2]];   // [piece, width, front inset, depth] (m)
export async function buildTown(scene, world, tier = {}) {
  const H = CITY.h * T, X0 = CITY.x0 * T, X1 = CITY.x1 * T, Z0 = CITY.y0 * T, Z1 = CITY.y1 * T;
  const CX = 148 * T, CZ = 50 * T, PLAZA = 15;                    // street centre lines (the old roads) and the plaza half-size (m)
  const kit = await loadKit(tier.kit || (tier.phone ? 'city_lo' : 'city'), scene)   /* (phones: a third of the triangles) */; kit.addAllToScene();
  const src = {};
  for (const m of kit.meshes) {
    if (!m.getTotalVertices || !m.getTotalVertices()) continue;
    const name = m.name.replace(/_primitive\d+$/, '').replace(/\.\d+$/, '');   // (strip '_primitiveN' first, then Blender's '.001': 'Building_Medium_2.001_primitive0' was missed, so those 16 buildings were invisible)
    m.setParent(null); m.position.setAll(0); m.rotationQuaternion = null; m.rotation.setAll(0); m.scaling.set(1, 1, -1); m.computeWorldMatrix(true);   // (0.43: mirrored like its copies. Babylon only draws copies together if they're all mirrored the same way as the original; they weren't, so every wall and paving slab was a draw of its own)
   
    m.isVisible = false; m.receiveShadows = true; m.isPickable = false; m.useVertexColors = false;   // (kit colours = a wear mask)
    if (m.material && m.material.getClassName() === 'PBRMaterial') m.material.metallic = 0;
    (src[name] = src[name] || []).push(m);
  }
  for (const n of kit.transformNodes) n.setEnabled(false);
  const coats = { size: 192, x: X0 - 20, z: Z0 - 20, y: H, tex: RawTexture.CreateRGBATexture(new Uint8Array(192 * 192 * 4), 192, 192, scene, false, false, 1) }; coats.tex.wrapU = coats.tex.wrapV = 0;   // (filled in below, when the houses stand)
  paintKit(scene, kit.materials, { walls: true, coats, shade: H + .7, gain: { Asphalt: [2.75, 2.80, 2.95] }, detail: .32, blur: 1.6, sat: .78 });   // 0.17: painted further (big colour shapes, less photo detail) so the town matches the bubbly nature   // 0.10: the city into the painted world (no photo textures)
  const tall = {}; for (const nm in src) {   // real roof heights (for climbing onto them); meshes with no vertices give NaN bounds, so skip them
    const ys = src[nm].filter(m => m.getTotalVertices() > 0).map(m => { m.refreshBoundingInfo(); return m.getBoundingInfo().boundingBox.maximum.y; }).filter(Number.isFinite);
    tall[nm] = ys.length ? Math.max(...ys) : 9; }
  for (const mat of kit.materials) if (/Decal/i.test(mat.name)) { mat.zOffset = -2; mat.zOffsetUnits = -2; }
  const bld = [], inks = {}; const inked = [];                                              // (where the ink strokes go, below)
  let last = []; const put = (name, x, z, ry = 0, { shadow = true, y = 0 } = {}) => last = (src[name] || []).map(p => {
    const i = p.createInstance(name); i.position.set(x, H + y, z); i.rotation.y = ry; i.scaling.set(1, 1, -1);   // (kit is right-handed: mirror)
    i.isPickable = true; i.freezeWorldMatrix(); if (shadow) world.cast(i); if (name.startsWith('Building') && p === src[name][0]) inked.push([name, i.getWorldMatrix().clone(), i.position]); return i; });
  const solid = (x0, x1, z0, z1, top) => world.cols.push({ x0, x1, z0, z1, top: H + top });

  // STREETS: 6 m slices; skip the plaza; sidewalk rows either side
  for (let x = X0 + 3; x < X1; x += 6) { if (Math.abs(x - CX) < PLAZA) continue;
    put('Street_4Lane', x, CZ, 0, { shadow: false }); for (const s of [-1, 1]) for (const d of [-1.5, 1.5]) put('Sidewalk_Straight_3m', x + d, CZ + s * 10.5, Math.PI / 2, { shadow: false }); }
  for (let z = Z0 + 3; z < Z1; z += 6) { if (Math.abs(z - CZ) < PLAZA) continue;
    put('Street_4Lane', CX, z, Math.PI / 2, { shadow: false }); for (const s of [-1, 1]) for (const d of [-1.5, 1.5]) put('Sidewalk_Straight_3m', CX + s * 10.5, z + d, 0, { shadow: false }); }
  // PLAZA: paving, planters at the corners, bollards where the streets come in
  for (let x = -PLAZA + 2; x < PLAZA; x += 4) for (let z = -PLAZA + 2; z < PLAZA; z += 4) put('Floor_4x4', CX + x, CZ + z, 0, { shadow: false, y: .005 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = CX + sx * 9, z = CZ + sz * 9; put('Prop_Planter_Single', x, z); solid(x - 1, x + 1, z - 1, z + 1, .6); }
  for (const z of [CZ - PLAZA, CZ + PLAZA]) put('Decal_Crosswalk', CX, z, Math.PI / 2, { shadow: false, y: .005 });
  for (const x of [CX - PLAZA, CX + PLAZA]) put('Decal_Crosswalk', x, CZ, 0, { shadow: false, y: .005 });

  // BUILDINGS along a street. axis 'z' = street runs along z at x=c; 'x' = runs along x at z=c. side s = which side.
  // The front faces the street; the footprint (width along the street, depth away) becomes a collider.
  let k = 0; const fronts = [], blocks = [];   // (blocks: every building's footprint and roof, for the far city: skyline.js)                                  // (every shop front: where, how wide, which way it faces: citylife.js hangs things on them)
  function row(axis, c, a0, a1, s, line) {
    let u = a0;
    while (u < a1) {
      const [name, w, front, depth] = B[k++ % 3]; if (u + w > a1) break;
      const cu = u + w / 2, off = c + s * (line + front); if (line) fronts.push(axis === 'z' ? { h: tall[name], x: off - s * front, z: cu, w, r: s < 0 ? Math.PI / 2 : -Math.PI / 2 } : { h: tall[name], x: cu, z: off - s * front, w, r: s < 0 ? 0 : Math.PI });
      if (axis === 'z') { put(name, off, cu, s < 0 ? -Math.PI / 2 : Math.PI / 2);
        solid(s < 0 ? off - depth : off - front, s < 0 ? off + front : off + depth, cu - w / 2, cu + w / 2, tall[name]); blocks.push(world.cols[world.cols.length - 1]); }
      else { put(name, cu, off, s < 0 ? Math.PI : 0);
        solid(cu - w / 2, cu + w / 2, s < 0 ? off - depth : off - front, s < 0 ? off + front : off + depth, tall[name]); blocks.push(world.cols[world.cols.length - 1]); }
      { const b = { nm: name, insts: last, col: world.cols[world.cols.length - 1] }; if (last.length) { b.ink = inked.filter(q => q[0] === name).length - 1; bld.push(b); } }   // 0.89 every building, for explore/ruin.js
      u += w + (k % 4 === 0 ? 5 : .4);                            // every 4th gap is an alley you can walk through
    }
  }
  for (const s of [-1, 1]) {
    row('z', CX, Z0 + 2, CZ - PLAZA - 12, s, 12); row('z', CX, CZ + PLAZA + 12, Z1 - 2, s, 12);
    row('x', CZ, X0 + 2, CX - PLAZA - 12, s, 12); row('x', CZ, CX + PLAZA + 12, X1 - 2, s, 12);
  }
  // outer ring: buildings with their backs to the cliff edge, facing in; a gap where each street meets the edge
  for (const [axis, c, sd, mid, u0, u1] of [['z', X0 + 17, -1, CZ, Z0, Z1], ['z', X1 - 17, 1, CZ, Z0, Z1], ['x', Z0 + 17, -1, CX, X0, X1], ['x', Z1 - 17, 1, CX, X0, X1]]) {
    row(axis, c, u0 + 20, mid - 14, sd, 0); row(axis, c, mid + 14, u1 - 20, sd, 0);
  }

  // the coat map: every spot of the town takes the colour of the house nearest to it (so rubble that rolls away keeps its colour)
  { const d = new Uint8Array(192 * 192 * 4); let last = -1; blocks.forEach((b, i) => { let c = (Math.floor(Math.abs(Math.sin(b.x0 * 12.9 + b.z0 * 78.2) * 4375)) + i) % COATS.length; if (c === last) c = (c + 1) % COATS.length; last = c; b.coat = COATS[c]; });   // (never the same as next door)
    for (let j = 0; j < 192; j++) for (let i = 0; i < 192; i++) { const x = coats.x + i + .5, z = coats.z + j + .5; let best = 1e9, c = COATS[0]; for (const b of blocks) { const q = Math.max(b.x0 - x, 0, x - b.x1) + Math.max(b.z0 - z, 0, z - b.z1); if (q < best) { best = q; c = b.coat; if (!q) break; } }
      const o = (j * 192 + i) * 4; d[o] = c[0] * 255; d[o + 1] = c[1] * 255; d[o + 2] = c[2] * 255; d[o + 3] = 255; }
    coats.tex.update(d); }

  // 0.43 INK: pen strokes along the edges of every building (style/ink.js; the edges come from tools/ink_edges.py)
  try { const E = await (await fetch('./city_ink.json')).json();
    for (const nm in E) { const at = inked.filter(q => q[0] === nm); if (!at.length) continue; const n = tier.phone ? 130 : 420;   // (longest strokes first: phones draw the main ones)
      const m = inkStrokes(scene, 'ink_' + nm, Float32Array.from(E[nm].slice(0, n * 6)), tier.phone ? 90 : 150); const buf = new Float32Array(at.length * 16); at.forEach((q, i) => q[1].copyToArray(buf, i * 16)); inks[nm] = { m, buf, keep: buf.slice() }; m.thinInstanceSetBuffer('matrix', buf, 16, false); m.thinInstanceRefreshBoundingInfo?.(true); }
  } catch (e) { console.warn('no ink for the city', e); }

  // 0.81 THE FAR CITY: past NEAR metres each building is a monolith of its own size (skyline.js) and the kit model isn't drawn
  const NEAR = tier.near ? tier.near : tier.phone || tier.name === 'LOW' ? 70 : tier.name === 'MID' ? 160 : 250;   // (a laptop keeps the real city most of the way to the haze)
  for (const nm in src) if (nm.startsWith('Building')) for (const p of src[nm]) p.addLODLevel(NEAR, null);
  const skyline = buildSkyline(scene, blocks.map(b => ({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: H - .2, top: b.top, coat: b.coat })), { near: NEAR });
  // courtyards: worn paving at asphalt level (the terrain is sunk under the town)
  const yard = CreateGround('yard', { width: X1 - X0, height: Z1 - Z0 }, scene); yard.position.set((X0 + X1) / 2, H - .16, (Z0 + Z1) / 2);
  yard.material = painterly(scene, 'yard', Color3.FromHexString('#8b8578'), { shade: true, hatch: 0 }); yard.receiveShadows = true; yard.freezeWorldMatrix();
  // ground on the plateau: sidewalks and plaza at H, asphalt and courtyards 15 cm lower
  const inTown = (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1;
  const plaza = (x, z) => Math.abs(x - CX) < PLAZA && Math.abs(z - CZ) < PLAZA;
  const base = world.groundAt;
  world.groundAt = (x, z) => { if (!inTown(x, z)) return base(x, z); if (plaza(x, z)) return H;
    const d = Math.min(Math.abs(z - CZ), Math.abs(x - CX)); return d < 6 ? H - .15 : d < 12 ? H : H - .16; };
  // the pen strokes of one building, on or off
  const ink = (b, on) => { const q = inks[b.nm]; if (!q) return; const o = b.ink * 16; if (on) q.buf.set(q.keep.subarray(o, o + 16), o); else q.buf.fill(0, o, o + 16); q.m.thinInstanceBufferUpdated('matrix'); };
  return { bld, src, ink, near: NEAR, skyline, center: new Vector3(CX, H, CZ), CX, CZ, H, PLAZA, X0, X1, Z0, Z1, fronts };
}
