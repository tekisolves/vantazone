// THE TOWN IN PAINTED INK (0.123): the real town of the island gets everything the sandbox street has (streetShow.js, dress.js): the paint, the eaves, windows, doors, banners,
// the gatehouse, and THE WAYS THROUGH: beams, ropes and lantern lines you can really use. It runs once, right after the town is built and before anything else reads it.
//   under(col, on)   a house has fallen (on) or stands again: what hung on it goes and comes back with it (world/wreck.js)
//   update(dt, pos)  the cloth moves; a house is drawn whole or not at all; far from town none of this costs anything
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import { makeWash, washFar, PAL, lin } from '../style/inkwash.js';
import { dressStreet } from './dress.js';
import { addHalo } from '../world/halo.js';

// the kit's walls stand a little beside their own footprints: [left, right, back] in the model's own metres
const REAL = { Building_Large_2: [-9.05, 11.05, -16.05], Building_Medium_2: [-7.1, 7.1, -12.05], Building_Small_1: [-7.1, 5.2, -12.1] };
const TONE = { MetalConcrete: ['trim', PAL.stone], Trim_Dark: ['trim', '#4a4d57'], Ornament: ['trim', PAL.stone], Concrete: ['trim', PAL.stone], InteriorWall: ['wall'], Asphalt: ['ground', PAL.paving], InteriorFloor: ['ground', PAL.paving], Dirt: ['ground', '#6d5b48'], Glass: ['glass'], FakeInterior: ['room'] };

export function inkTown(scene, { town, world, tier, cast }) {
  const { CX, CZ, H, PLAZA } = town, low = !tier.shadows;
  // the houses: where their walls really are, and which wall is the shop front
  const front = b => { const f = town.fronts.find(f => { const s = Math.abs(Math.sin(f.r)) > .5; return s ? Math.abs(f.z - (b.z0 + b.z1) / 2) < 1 && f.x > b.x0 - 1 && f.x < b.x1 + 1 && Math.min(Math.abs(f.x - b.x0), Math.abs(f.x - b.x1)) < 4 : Math.abs(f.x - (b.x0 + b.x1) / 2) < 1 && f.z > b.z0 - 1 && f.z < b.z1 + 1 && Math.min(Math.abs(f.z - b.z0), Math.abs(f.z - b.z1)) < 4; }); if (!f) return null; const s = Math.sin(f.r), c = Math.cos(f.r); return Math.abs(s) > .5 ? (s > 0 ? 'x+' : 'x-') : c > 0 ? 'z+' : 'z-'; };
  const blocks = town.bld.map(b => ({ x0: b.col.x0, x1: b.col.x1, z0: b.col.z0, z1: b.col.z1, top: b.col.top, front: front(b.col) }));
  town.bld.forEach((b, i) => { const r = REAL[b.nm], m = b.insts[0]?.getWorldMatrix(); if (!r || !m) return; const a = Vector3.TransformCoordinates(new Vector3(r[0], 0, .1), m), c = Vector3.TransformCoordinates(new Vector3(r[1], 0, r[2]), m), box = { x0: Math.min(a.x, c.x), x1: Math.max(a.x, c.x), z0: Math.min(a.z, c.z), z1: Math.max(a.z, c.z) }; Object.assign(blocks[i], box, { y0: H - .2 }); Object.assign(b.col, box); });
  // a small map of the town from above: whose wall is this, and how far is the nearest one
  const N = 256, X0 = CX - 96, Z0 = CZ - 96, SZ = 192, hd = new Uint8Array(N * N * 4), cols = blocks.map((b, i) => lin(PAL.walls[(i * 5 + (i / 7 | 0)) % PAL.walls.length]).map(v => Math.sqrt(v) * 255));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + .5) * SZ / N, z = Z0 + (j + .5) * SZ / N; let best = 1e9, c = 0; blocks.forEach((b, k) => { const q = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)); if (q < best) { best = q; c = k; } }); hd.set([...cols[c], Math.min(255, best / 16 * 255)], (j * N + i) * 4); }
  const house = RawTexture.CreateRGBATexture(hd, N, N, scene, false, false, 2); house.wrapU = house.wrapV = 0;
  const thread = `{float zc=P.z-${CZ.toFixed(2)},on=step(hy,-.05)*step(-.6,hy)*step(abs(P.x-${CX.toFixed(2)}),78.);float ch=smoothstep(.34,.30,abs(zc))*on;alb=mix(alb,vec3(.030,.034,.042),ch);float ln=smoothstep(.055,.03,abs(zc))*on*smoothstep(.2,.32,abs(fract(P.x/3.)-.5)+.05);gl=ln*(.55+.45*sin(P.x*.5-wT*1.6));}`;
  const W = makeWash(scene, { ground: H, roadZ: CZ, house, houseBox: [X0, Z0, 1 / SZ], thread, shade: low }), paint = W.paint, before = world.cols.length;
  const dress = dressStreet(scene, { blocks, CX, CZ, H, PLAZA, paint, cols: world.cols, low, halo: (p, r) => addHalo(p[0], p[1], p[2], r, [1, .60, .28], { day: .34 }) }), added = world.cols.slice(before); world.hangs = [...(world.hangs || []), ...dress.hangs];

  // the same models, repainted: every material of the kit gets its twin
  const made = new Map(), twin = mat => { if (!mat) return null; if (made.has(mat)) return made.get(mat); const n = mat.name, k = Object.keys(TONE).find(k => k === 'Concrete' ? /MI_Concrete/.test(n) : n.includes(k)); let r = null; if (k) { const [kind, t] = TONE[k]; r = paint(n, kind, { tone: t, map: mat.diffuseTexture || mat.albedoTexture || null, glow: kind === 'ground' ? PAL.vanta : PAL.lamp }); r.backFaceCulling = mat.backFaceCulling; } made.set(mat, r); return r; };
  const gone = paint('gone', 'gone'), flat = paint('clutter', 'flat'), kit = new Set(Object.values(town.src).flat());
  for (const m of scene.meshes.slice()) { if (!m.getTotalVertices?.() || m.sourceMesh || dress.all.includes(m)) continue; const n = m.name, mn = m.material?.name || '';
    if (n === 'skyline') m.material = washFar(scene, { near: town.near, cull: m.material.backFaceCulling }, [X0, Z0, 1 / SZ], house);
    else if (n === 'cl_solid') { const c = m.getVerticesData('color'), q = Float32Array.from(c); for (let i = 0; i < q.length; i += 4) { const g = q[i] * .3 + q[i + 1] * .6 + q[i + 2] * .1; for (let j = 0; j < 3; j++) q[i + j] = Math.pow(Math.max(0, g + (q[i + j] - g) * .42), 2.2) * .72; q[i + 3] = 1; } m.setVerticesData('color', q); m.material = flat; m.receiveShadows = true; }
    else if (n === 'yard') m.material = paint('yard', 'ground', { tone: PAL.paving });
    else if (n === 'cl_cloth') awnings(m); else if (n === 'cl_sign' || n === 'cl_ink') m.setEnabled(false);
    else if (kit.has(m)) { const t = /Decal/.test(mn) ? gone : twin(m.material); if (t) { m.material = t; m.receiveShadows = true; } } }
  // the stalls keep their awnings, in the quiet colours; the bunting and the washing overhead stay home
  function awnings(v) { const p = v.getVerticesData('position'), c = v.getVerticesData('color'), ix = v.getIndices(), q = Float32Array.from(c), pal = [PAL.crimson, PAL.indigo].map(lin), bone = lin(PAL.bone), I = [];
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3; if (p[a + 1] < H + 3.4 && Math.abs(p[a] - CX) < PLAZA && Math.abs(p[a + 2] - CZ) < PLAZA) I.push(ix[i], ix[i + 1], ix[i + 2]); }
    for (let i = 0; i < q.length; i += 4) { const l = c[i] * .3 + c[i + 1] * .6 + c[i + 2] * .1, k = l > .72 ? bone : pal[Math.round(p[i / 4 * 3] / 8) & 1]; q[i] = k[0]; q[i + 1] = k[1]; q[i + 2] = k[2]; if (c.length / 4 * 4 === c.length) q[i + 3] = 1; }
    const m = new Mesh('dress_awn', scene), d = new VertexData(); d.positions = p; d.normals = v.getVerticesData('normal'); d.colors = q; d.indices = I; d.applyToMesh(m); m.hasVertexAlpha = false; m.material = dress.cloth.material; m.isPickable = false; m.freezeWorldMatrix(); dress.all.push(m); v.setEnabled(false); }
  // shadows: a house throws its shadow as one plain block too, so no light leaks through its floors
  { const p = [], ix = [], nn = []; for (const b of blocks) { const o = p.length / 3, e = .12; for (const y of [H - .5, b.top - .4]) for (const [x, z] of [[b.x0 + e, b.z0 + e], [b.x1 - e, b.z0 + e], [b.x1 - e, b.z1 - e], [b.x0 + e, b.z1 - e]]) { p.push(x, y, z); nn.push(0, 1, 0); } ix.push(...[0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7].map(i => i + o)); }
    if (!low) { const m = new Mesh('dress_block', scene), d = new VertexData(); d.positions = p; d.indices = ix; d.normals = nn; d.applyToMesh(m); m.material = gone; m.isPickable = false; m.freezeWorldMatrix(); cast(m); dress.all.push(m); } }
  for (const m of dress.all) { m.receiveShadows = true; if (m.name !== 'dress_block') cast(m); }

  // WHOLE HOUSES: each part of a house used to decide by itself when it was too far to draw, so near that distance a house lost its walls and kept its windows. Now the house decides
  for (const nm in town.src) if (nm.startsWith('Building')) for (const p of town.src[nm]) p.removeLODLevel(null);
  const homes = town.bld.map(b => ({ b, x: (b.col.x0 + b.col.x1) / 2, z: (b.col.z0 + b.col.z1) / 2, on: true })), near = town.near + 4;
  // FIVE HIDDEN THINGS (dress.finds): a small light where the climbing leads
  let got = []; try { const g = JSON.parse(localStorage.vz_finds || '[]'); if (Array.isArray(g)) got = g; } catch (e) {} const b = lin(PAL.vanta);
  const finds = dress.finds.map((p, i) => { const m = CreatePolyhedron('dress_spark', { type: 1, size: .16 }, scene), v = m.getTotalVertices(), c = new Float32Array(v * 4); for (let k = 0; k < v; k++) c.set([b[0] * 1.4, b[1] * 1.4, b[2] * 1.4, 0], k * 4); m.setVerticesData('color', c); m.material = flat; m.position.copyFrom(p); m.isPickable = false; const f = { m, p, got: got.includes(i) }; m.setEnabled(!f.got); return f; });

  const cut = new Map(); let t = 0, close = true;
  return { dress, W, blocks, finds, added,
    under(col, on) { const e = 2.2, hit = (x, z) => x > col.x0 - e && x < col.x1 + e && z > col.z0 - e && z < col.z1 + e;
      if (on) { if (cut.has(col)) return; const lost = { mesh: [], hangs: world.hangs.filter(h => [h.a, h.b, h.at].some(v => v && hit(v.x, v.z))), cols: added.filter(c => hit((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2) && world.cols.includes(c)) }; cut.set(col, lost);
        for (const m of dress.all) { const p = m.getVerticesData('position'); if (!p) continue; const w = m.getWorldMatrix(), ix = m.getIndices(), q = [], gone_ = []; if (dress.ropes.includes(m)) { if (hit(w.m[12], w.m[14])) { m.setEnabled(false); lost.mesh.push([m]); } continue; } for (let i = 0; i < ix.length; i += 3) (hit(p[ix[i] * 3], p[ix[i] * 3 + 2]) ? gone_ : q).push(ix[i], ix[i + 1], ix[i + 2]); if (gone_.length) { m.setIndices(q); lost.mesh.push([m, gone_]); } }
        world.hangs = world.hangs.filter(h => !lost.hangs.includes(h)); for (const c of lost.cols) world.cols.splice(world.cols.indexOf(c), 1); }
      else { const lost = cut.get(col); if (!lost) return; cut.delete(col); for (const [m, ix] of lost.mesh) { if (ix) m.setIndices([...m.getIndices(), ...ix]); else m.setEnabled(true); } world.hangs.push(...lost.hangs); world.cols.push(...lost.cols); } },
    update(dt, pos, found) { t += dt; W.tick(dt); const cam = scene.activeCamera.globalPosition, far = Math.hypot(cam.x - CX, cam.z - CZ), c = far < (low ? 150 : 300); if (c !== close) { close = c; for (const m of dress.all) if (!cut.size || m.name !== 'dress_rope') m.setEnabled(c); }
      for (const h of homes) { if (h.b.R) { h.on = null; continue; } const on = Math.hypot(cam.x - h.x, cam.z - h.z) < near; if (on !== h.on) { h.on = on; for (const i of h.b.insts) i.setEnabled(on); } }
      if (c) finds.forEach((f, i) => { if (f.got) return; f.m.rotation.y = t * 1.4; f.m.position.y = f.p.y + Math.sin(t * 1.8 + f.p.x) * .12; if (Math.hypot(pos.x - f.p.x, pos.y + 1 - f.p.y, pos.z - f.p.z) < 1.4) { f.got = true; f.m.setEnabled(false); const g = finds.map((q, k) => q.got ? k : -1).filter(k => k >= 0); try { localStorage.vz_finds = JSON.stringify(g); } catch (e) {} found?.(g.length, finds.length); } }); } };
}
