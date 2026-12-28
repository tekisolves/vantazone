// EXPLORE LANDMARKS: the things you steer by (BotW's "gravity": tall, unique shapes you see from far and want to reach).
// All from simple shapes in the painted style, so they cost almost nothing:
//   RIVER BRIDGE  a deck with rails and cyan light strips over the river (you walk on it)
//   RELAY HILL    a 34 m lattice mast with a dish and a blinking red light (visible from anywhere on the map)
//   TURBINE RIDGE six 30 m wind turbines with turning rotors
//   SOLAR FIELD   rows of tilted panels (thin instances: one draw)
//   FARMSTEAD     a red barn, a silo and fences
//   BEACONS       8 signal terminals, each with a faint light beam you see from far away; walk up to one to find it
// Plus lamp posts along the roads.
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ink } from '../style/toon.js';
import { addHalo, HALO } from '../world/halo.js';
import { weld } from '../world/weld.js';
import { painterly } from '../style/painterly.js';
import { T, heightM, BRIDGE, RELAY, SOLAR, FARM, TURBINES, BEACONS, ROADS, RIVER, CITY, polyD, rectD } from './land.js';

const hex = h => Color3.FromHexString(h);
export function buildLandmarks(scene, world) {
  const mats = {}, mat = c => mats[c] || (mats[c] = painterly(scene, 'lm' + c, hex(c)));
  const glowMats = {}, glow = (c, a = 1) => { const k = c + a; if (glowMats[k]) return glowMats[k]; const m = new StandardMaterial('gl' + k, scene);
    m.emissiveColor = hex(c); m.disableLighting = true; m.alpha = a; if (a < 1) m.backFaceCulling = false; return glowMats[k] = m; };
  const parts = [];
  function box(w, h, d, x, y, z, col, { ry = 0, rx = 0, rz = 0, cast = true, parent = null } = {}) {
    const b = CreateBox('lm', { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); b.rotation.set(rx, ry, rz);
    b.material = typeof col === 'string' ? mat(col) : col; b.receiveShadows = true; if (parent) b.parent = parent; if (cast) { world.cast(b); b.casts = true; } parts.push(b); return b; }
  function cyl(rt, rb, h, x, y, z, col, { tess = 10, cast = true, parent = null } = {}) {
    const c = CreateCylinder('lm', { diameterTop: rt * 2, diameterBottom: rb * 2, height: h, tessellation: tess }, scene); c.position.set(x, y, z);
    c.material = typeof col === 'string' ? mat(col) : col; c.receiveShadows = true; if (parent) c.parent = parent; if (cast) { world.cast(c); c.casts = true; } parts.push(c); return c; }
  const solid = (x0, x1, z0, z1, top) => world.cols.push({ x0, x1, z0, z1, top });
  const M = v => v * T;

  // ---- RIVER BRIDGE (the road crosses the river here): deck you walk on, rails, cyan strips, two piers
  { const x = M(BRIDGE.x), z = M(BRIDGE.y), ry = Math.atan2(22, 2) - Math.PI / 2, L = M(14), Wd = 7, top = heightM(x, z) + .5;
    box(L, .5, Wd, x, top - .25, z, '#8d8a84', { ry });
    const ax = Math.cos(ry), az = -Math.sin(ry), nx = Math.sin(ry), nz = Math.cos(ry);   // along / across the deck
    for (const s of [-1, 1]) { box(L, .12, .1, x + nx * 3.3 * s, top + 1, z + nz * 3.3 * s, '#5d6168', { ry });
      box(L, .05, .05, x + nx * 3.3 * s, top + .9, z + nz * 3.3 * s, glow('#7ff0e0'), { ry, cast: false });
      for (let k = -6; k <= 6; k++) cyl(.05, .05, 1, x + ax * k * 3 + nx * 3.3 * s, top + .5, z + az * k * 3 + nz * 3.3 * s, '#5d6168', { tess: 6, cast: false }); }
    for (const k of [-1, 1]) box(1.4, 4, 6, x + ax * k * 6, top - 2.4, z + az * k * 6, '#8a857c', { ry });
    const deckAt = (px, pz) => { const dx = px - x, dz = pz - z, a = dx * ax + dz * az, b = dx * nx + dz * nz; return Math.abs(a) < L / 2 && Math.abs(b) < Wd / 2 ? top : null; };
    const base = world.groundAt; world.groundAt = (px, pz) => { const d = deckAt(px, pz); return d === null ? base(px, pz) : Math.max(d, base(px, pz)); };
  }

  // ---- RELAY HILL: lattice mast (4 legs + braces), dish, blinking light, a white dome station
  const rx = M(RELAY.x) + 6, rz = M(RELAY.y) + 4, rh = heightM(rx, rz) - .2, MAST = 34;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = box(.3, MAST, .3, rx + sx * 1.3, rh + MAST / 2, rz + sz * 1.3, '#9aa0a8', { rx: -sz * .035, rz: sx * .035 }); }
  for (let y = 3; y < MAST; y += 4) { const w = 2.6 * (1 - y / MAST * .7); for (const s of [-1, 1]) { box(w, .12, .12, rx, rh + y, rz + s * w / 2, '#9aa0a8', { cast: false }); box(.12, .12, w, rx + s * w / 2, rh + y, rz, '#9aa0a8', { cast: false }); } }
  solid(rx - 1.8, rx + 1.8, rz - 1.8, rz + 1.8, rh + MAST);
  const dish = cyl(1.6, .3, .6, rx + 1.2, rh + MAST - 6, rz, '#e7e4dc', { tess: 14 }); dish.rotation.z = -1.1;
  const blink = CreateSphere('blink', { diameter: .7, segments: 6 }, scene); blink.position.set(rx, rh + MAST + .4, rz); blink.material = glow('#ff3b30'); addHalo(rx, rh + MAST + .4, rz, 2.4, HALO.ember, { day: .25, blink: 1.6 });
  const dome = CreateSphere('dome', { diameter: 7, segments: 12, slice: .5 }, scene); dome.position.set(rx - 9, heightM(rx - 9, rz + 5) - .3, rz + 5); dome.material = mat('#e9e6df'); dome.receiveShadows = true; world.cast(dome);
  solid(rx - 12, rx - 6, rz + 2, rz + 8, dome.position.y + 3.2);

  // ---- TURBINE RIDGE: tower, nacelle, 3 blades on a hub that turns
  const rotors = [];
  for (const [tx, ty] of TURBINES) { const x = M(tx), z = M(ty), y = heightM(x, z) - .3, H = 30;
    cyl(.55, .95, H, x, y + H / 2, z, '#ecebe6', { tess: 12 }); solid(x - 1, x + 1, z - 1, z + 1, y + H);
    const face = -.6;
    box(1.4, 1.4, 3.6, x, y + H + .5, z, '#e3e1da', { ry: face });
    const hub = new TransformNode('hub', scene); hub.position.set(x - Math.sin(face) * 2, y + H + .5, z - Math.cos(face) * 2); hub.rotation.y = face;
    const blades = [0, 1, 2].map(b => { const bl = box(.7, 13, .18, 0, 0, 0, '#f2f1ec'); parts.pop(); bl.position.setAll(0); bl.bakeTransformIntoVertices(Matrix.Translation(0, 6.8, 0).multiply(Matrix.RotationZ(b * Math.PI * 2 / 3))); return bl; });
    const rotor = Mesh.MergeMeshes(blades, true); rotor.name = 'lm'; rotor.parent = hub; rotor.receiveShadows = true; world.cast(rotor); rotor.casts = true; parts.push(rotor);   // (0.85 the three blades turn as one piece)
    rotors.push({ hub, ph: tx * .37 }); }

  // ---- SOLAR FIELD: rows of tilted panels, one thin-instanced mesh
  const panel = CreateBox('panel', { width: 3.6, height: .08, depth: 2 }, scene); panel.material = mat('#2b3c57'); panel.receiveShadows = true; world.cast(panel);
  const legs = CreateBox('pleg', { width: .1, height: 1.2, depth: .1 }, scene); legs.material = mat('#7b7f86');
  const pm = [], lm = []; const q = Quaternion.FromEulerAngles(-.5, 0, 0), q0 = Quaternion.Identity(), one = Vector3.One();
  for (let z = M(SOLAR.y0) + 3; z < M(SOLAR.y1) - 2; z += 5) for (let x = M(SOLAR.x0) + 3; x < M(SOLAR.x1) - 2; x += 4) {
    const y = heightM(x, z); pm.push(Matrix.Compose(one, q, new Vector3(x, y + 1.3, z))); lm.push(Matrix.Compose(one, q0, new Vector3(x, y + .6, z + .5)));
    solid(x - 1.8, x + 1.8, z - .9, z + .9, y + 1.5); }
  const buf = a => { const f = new Float32Array(a.length * 16); a.forEach((m, i) => m.copyToArray(f, i * 16)); return f; };
  panel.thinInstanceSetBuffer('matrix', buf(pm), 16, true); legs.thinInstanceSetBuffer('matrix', buf(lm), 16, true);

  // ---- FARMSTEAD: red barn, silo, fence lines along the field edges
  { const x = M(44), z = M(146), y = heightM(x, z) - .2;
    box(12, 6, 18, x, y + 3, z, '#9c3b2e'); const roof1 = box(7.4, .3, 18.6, x - 3, y + 7.6, z, '#4a3b33', { rz: .62 }); const roof2 = box(7.4, .3, 18.6, x + 3, y + 7.6, z, '#4a3b33', { rz: -.62 });
    box(3, 4, .2, x, y + 2, z - 9.05, '#e8e0cc', { cast: false });
    solid(x - 6, x + 6, z - 9, z + 9, y + 9);
    cyl(2.4, 2.4, 13, x + 11, y + 6.5, z - 4, '#c9c3b5', { tess: 16 }); const cap = CreateSphere('silo', { diameter: 4.8, segments: 10, slice: .5 }, scene);
    cap.position.set(x + 11, y + 13, z - 4); cap.material = mat('#8d949b'); world.cast(cap); solid(x + 8.6, x + 13.4, z - 6.4, z - 1.6, y + 15); }
  const post = CreateBox('fpost', { width: .16, height: 1.1, depth: .16 }, scene), rail = CreateBox('frail', { width: .08, height: .1, depth: 3 }, scene);
  post.material = mat('#7a5c3e'); rail.material = mat('#8a6a48'); const fp = [], fr = [];
  const fenceLine = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 3), ry = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, y = heightM(x, z); fp.push(Matrix.Compose(one, q0, new Vector3(x, y + .5, z)));
      if (i < n) { const mx = x + (x1 - x0) / n / 2, mz = z + (z1 - z0) / n / 2, my = heightM(mx, mz); for (const h of [.45, .85]) fr.push(Matrix.Compose(one, Quaternion.FromEulerAngles(0, ry, 0), new Vector3(mx, my + h, mz))); } } };
  const fx0 = M(FARM.x0), fx1 = M(FARM.x1), fz0 = M(FARM.y0), fz1 = M(FARM.y1);
  fenceLine(fx0, fz0, fx1, fz0); fenceLine(fx0, fz1, fx1, fz1); fenceLine(fx0, fz0, fx0, fz1); fenceLine(fx1, fz0, fx1, fz0 + (fz1 - fz0) * .4); fenceLine(fx1, fz0 + (fz1 - fz0) * .55, fx1, fz1);
  post.thinInstanceSetBuffer('matrix', buf(fp), 16, true); rail.thinInstanceSetBuffer('matrix', buf(fr), 16, true);

  // ---- LAMP POSTS along the two main roads (not in town, not over the river)
  const pole = CreateCylinder('lpole', { diameterTop: .12, diameterBottom: .18, height: 5, tessellation: 6 }, scene), head = CreateBox('lhead', { width: .9, height: .15, depth: .3 }, scene);
  pole.material = mat('#4f5359'); head.material = glow('#ffe2a8'); const lp = [], lh = [];
  for (const r of ROADS.slice(0, 2)) for (let i = 0; i < r.length - 1; i++) { const [ax, ay] = r[i], [bx, by] = r[i + 1], L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L;
    for (let s = 4; s < L; s += 9) { const x = ax + dx * s - dy * 1.9, y = ay + dy * s + dx * 1.9; if (rectD(x, y, CITY) < 2 || polyD(x, y, RIVER) < 6) continue;
      const X = M(x), Z = M(y), h = heightM(X, Z); lp.push(Matrix.Compose(one, q0, new Vector3(X, h + 2.5, Z)));
      lh.push(Matrix.Compose(one, Quaternion.FromEulerAngles(0, Math.atan2(dx, dy) + Math.PI / 2, 0), new Vector3(X + dy * .4, h + 5, Z - dx * .4))); addHalo(X + dy * .4, h + 4.9, Z - dx * .4, 1.5, HALO.warm, { pool: 5.5, day: .10 }); world.addCircle({ cx: X, cz: Z, r: .2, top: h + 5 }); } }
  pole.thinInstanceSetBuffer('matrix', buf(lp), 16, true); head.thinInstanceSetBuffer('matrix', buf(lh), 16, true); world.cast(pole);

  // ---- BEACONS: a terminal, a pillar, and a tall soft light beam (cyan = not found yet, pale = found)
  const beacons = BEACONS.map((b, i) => { const x = M(b.x), z = M(b.y), y = world.groundAt(x, z);
    box(.9, 1.3, .6, x, y + .65, z, '#3a4048'); box(.7, .5, .08, x, y + 1.25, z - .3, glow('#7ff0e0'), { cast: false, rx: -.3 });
    addHalo(x, y + 1.3, z - .35, 1.1, HALO.teal, { pool: 3.6, day: .30 }); cyl(.25, .3, 3.2, x + 1, y + 1.6, z, '#5d6168', { tess: 8 }); solid(x - .5, x + .5, z - .35, z + .35, y + 1.3);
    const beam = CreateCylinder('beam', { diameterTop: .6, diameterBottom: 1.6, height: 120, tessellation: 10, cap: 0 }, scene);
    beam.position.set(x + 1, y + 60, z); beam.material = glow('#7ff0e0', .18).clone('beam' + i); beam.isPickable = false; beam.applyFog = false;
    return { ...b, i, x, z, y, beam }; });
  for (const p of parts) if (p.getTotalVertices?.() > 8 && p.getTotalIndices() < 20000 && p.material && /^lm/.test(p.material.name)) { p.renderOutline = true; p.outlineWidth = 1.2; p.outlineColor = ink(scene); }   // 0.43: the pen line (style/ink.js)
  for (const p of parts) p.isPickable = true;
  for (const p of weld(parts, { cast: world.cast })) if (!p.parent) p.freezeWorldMatrix();   // 0.85

  let t = 0;
  return {
    beacons,
    update(dt) { t += dt;
      for (const r of rotors) r.hub.rotation.z = t * .9 + r.ph;
      blink.isVisible = (t % 1.6) < .5;
      for (const b of beacons) b.beam.material.alpha = b.found ? .05 : .14 + .07 * Math.sin(t * 2 + b.i);
    },
  };
}
