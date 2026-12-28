// STRONGHOLDS (0.74): where the two sides live. Four new places on the map, each one readable from far away by its shape and its light.
//   THE EMBER WALL   the Dark Watch's camp on the road below Relay Hill: a ring of black plate walls with one gate, a watchtower with an ember
//                    lantern and a searchlight that sweeps the road, tents, crates, braziers, and the Watch's banner (the ring that doesn't close)
//   THE HUSH         the Hollow Choir's camp past the river bend: nine standing stones leaning in, violet words cut into them, a low altar
//                    with a violet flame, cloth strung between poles, mats where they sit and sing
//   THE WARDEN'S KEEP  the Twisted Grove, made his: four broken towers round a stone floor, ember braziers, chains between the towers,
//                    his seat at the north end. His fight is here
//   THE UNDERSONG    the First Voice's lair, west by the sea: a round stage that rises in rings to the middle, a theatre for one voice,
//                    six tall pipes of violet light round it and a ring of words turning over the middle
// Built from simple shapes in the painted style (no files), every solid part is a collider. Cost: a few hundred triangles each, drawn only near.
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { painterly } from '../style/painterly.js';
import { addHalo, HALO } from '../world/halo.js';
import { weld } from '../world/weld.js';
import { wordTexture } from '../game/glyphs.js';
import { T, GROVE } from './land.js';

const hex = h => Color3.FromHexString(h);
const hex2 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const PLACES = [
  { id: 'watchCamp', n: 'THE EMBER WALL', clan: 'watch', kind: 'camp', x: 60 * T, z: 38 * T, v: 'rilu tave' },
  { id: 'choirCamp', n: 'THE HUSH', clan: 'choir', kind: 'camp', x: 114 * T, z: 140 * T, v: 'keru' },
  { id: 'wardenLair', n: "THE WARDEN'S KEEP", clan: 'watch', kind: 'lair', x: GROVE.x * T + 6, z: GROVE.y * T + 6, v: 'sivani deri' },
  { id: 'voiceLair', n: 'THE UNDERSONG', clan: 'choir', kind: 'lair', x: 2 * T, z: 160 * T, v: 'vanta keru ya' },
];

export function buildStrongholds(scene, world, tier = {}) {
  const mats = {}, mat = c => mats[c] || (mats[c] = painterly(scene, 'sh' + c, hex(c)));
  const glow = (c, a = 1) => { const k = 'g' + c + a; if (mats[k]) return mats[k]; const m = new StandardMaterial(k, scene); m.emissiveColor = hex(c); m.disableLighting = true; m.alpha = a; if (a < 1) m.backFaceCulling = false; return mats[k] = m; };
  const g = (x, z) => world.groundAt(x, z), solid = (x0, x1, z0, z1, top) => world.cols.push({ x0, x1, z0, z1, top });
  const roots = [], lights = [];
  function place(P) {
    const r = new TransformNode('place_' + P.id, scene); r.position.set(P.x, g(P.x, P.z), P.z); roots.push(r); P.root = r; P.y = r.position.y;
    const at = (dx, dz) => [P.x + dx, P.z + dz], low = (dx, dz, w = 1) => Math.min(g(P.x + dx - w, P.z + dz - w), g(P.x + dx + w, P.z + dz + w), g(P.x + dx - w, P.z + dz + w), g(P.x + dx + w, P.z + dz - w));
    // a part, standing on the real ground at (dx, dz); col = a collider for it
    const box = (w, h, d, dx, dz, c, { ry = 0, rx = 0, rz = 0, y = 0, col = true, sink = .2 } = {}) => { const b = CreateBox('sh', { width: w, height: h, depth: d }, scene); const gy = low(dx, dz, Math.max(w, d) / 2);
      b.position.set(P.x + dx, gy + h / 2 - sink + y, P.z + dz); b.rotation.set(rx, ry, rz); b.material = typeof c === 'string' ? mat(c) : c; b.receiveShadows = true; world.cast?.(b); b.isPickable = true; b.freezeWorldMatrix(); b.parent = null;
      if (col) { const ex = Math.abs(Math.cos(ry)) * w / 2 + Math.abs(Math.sin(ry)) * d / 2, ez = Math.abs(Math.sin(ry)) * w / 2 + Math.abs(Math.cos(ry)) * d / 2; solid(P.x + dx - ex, P.x + dx + ex, P.z + dz - ez, P.z + dz + ez, gy + h - sink + y); } return b; };
    const cyl = (rt, rb, h, dx, dz, c, { y = 0, col = true, tess = 10, sink = .2 } = {}) => { const m = CreateCylinder('sh', { diameterTop: rt * 2, diameterBottom: rb * 2, height: h, tessellation: tess }, scene); const gy = low(dx, dz, rb);
      m.position.set(P.x + dx, gy + h / 2 - sink + y, P.z + dz); m.material = typeof c === 'string' ? mat(c) : c; m.receiveShadows = true; world.cast?.(m); m.freezeWorldMatrix(); if (col) solid(P.x + dx - rb, P.x + dx + rb, P.z + dz - rb, P.z + dz + rb, gy + h - sink + y); return m; };
    const flame = (dx, dz, c, s = 1, y = 0) => { const gy = low(dx, dz, .5) + y, f = CreateCylinder('shFlame', { diameterTop: 0, diameterBottom: .5 * s, height: 1.1 * s, tessellation: 6 }, scene); f.position.set(P.x + dx, gy + .55 * s, P.z + dz); f.material = glow(c, .85); f.isPickable = false; addHalo(P.x + dx, gy + .75 * s, P.z + dz, 1.5 * s, hex2(c), { pool: 4.2 * s, day: .22 }); lights.push({ m: f, base: f.scaling.clone(), ph: Math.random() * 6 }); return f; };
    if (P.id === 'watchCamp') {
      // the wall: 14 plates on a ring of 15 m, a gap for the gate facing the road (west)
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; if (i === 12 || i === 11) continue; const x = Math.sin(a) * 15, z = Math.cos(a) * 15;
        box(6.2, 3.6, .7, x, z, '#2a2b31', { ry: a + Math.PI / 2 }); box(6.4, .3, .9, x, z, '#8a6a34', { ry: a + Math.PI / 2, y: 3.5, col: false });
        if (i % 2 === 0) box(.12, .5, .08, x * .985, z * .985, glow('#ff5a36'), { ry: a + Math.PI / 2, y: 2.8, col: false }); }
      for (const s of [-1, 1]) { const a = 11.5 / 16 * Math.PI * 2 + s * .19; box(1.4, 5.4, 1.4, Math.sin(a) * 15, Math.cos(a) * 15, '#26272d'); flame(Math.sin(a) * 15, Math.cos(a) * 15, '#ff7a3a', .9, 5.4); }   // gate posts
      // the tower
      const tx = 6, tz = 6; for (const [ix, iz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(.18, .22, 10, tx + ix * 1.4, tz + iz * 1.4, '#3a3a40', { col: false, tess: 6 });
      solid(P.x + tx - 1.7, P.x + tx + 1.7, P.z + tz - 1.7, P.z + tz + 1.7, P.y + 3); box(4, .4, 4, tx, tz, '#2a2b31', { y: 9.4, col: false }); box(4.4, 1.2, .2, tx, tz - 2.1, '#26272d', { y: 9.8, col: false }); box(4.4, 1.2, .2, tx, tz + 2.1, '#26272d', { y: 9.8, col: false });
      const lamp = CreateSphere('shLamp', { diameter: .7, segments: 8 }, scene); lamp.material = glow('#ff6a3a'); lamp.position.set(P.x + tx, P.y + 10.9, P.z + tz); addHalo(P.x + tx, P.y + 10.9, P.z + tz, 2.2, HALO.ember, { day: .30 }); lamp.isPickable = false;
      const beam = CreateCylinder('shBeam', { diameterTop: .5, diameterBottom: 9, height: 26, tessellation: 16 }, scene); beam.material = glow('#ffb070', .08); beam.isPickable = false; beam.setPivotPoint(new Vector3(0, 13, 0));
      beam.position.set(P.x + tx, P.y + 10.9 - 13, P.z + tz); lights.push({ beam, ph: 0 });
      // tents, crates, braziers, the banner
      for (const [dx, dz, ry] of [[-6, 5, .3], [-7, -4, -.2], [2, -8, 1.4]]) { box(4, .2, 5, dx, dz, '#3d3f47', { ry, y: 2.2, rz: .55, col: false }); box(4, .2, 5, dx + Math.cos(ry) * 1.6, dz - Math.sin(ry) * 1.6, '#3d3f47', { ry, y: 2.2, rz: -.55, col: false }); solid(P.x + dx - 2, P.x + dx + 2, P.z + dz - 2.4, P.z + dz + 2.4, P.y + 2.6); }
      for (const [dx, dz] of [[4, -3], [4.9, -2.1], [-2, 8], [8, 1]]) box(1.1, 1.1, 1.1, dx, dz, '#4f5359', { ry: dx });
      for (const [dx, dz] of [[0, 0], [-10, 2], [9, -8]]) { cyl(.6, .45, .9, dx, dz, '#26272d', { tess: 8 }); flame(dx, dz, '#ff7a3a', 1.1, .9); }
      for (const [dx, dz] of [[-12.5, 3.6], [-12.5, -3.6]]) { cyl(.08, .08, 7, dx, dz, '#2a2b31', { col: false }); const b = CreatePlane('shBanner', { width: 1.8, height: 3.4 }, scene); b.position.set(P.x + dx, low(dx, dz) + 5, P.z + dz + (dz > 0 ? -1 : 1)); b.rotation.y = Math.PI / 2; const m = new StandardMaterial('shBan', scene); m.diffuseColor = hex('#26272d'); m.emissiveTexture = wordTexture(scene, 'rilu tave'); m.emissiveColor = hex('#ff5a36'); m.backFaceCulling = false; b.material = m; }
    }
    if (P.id === 'choirCamp') {
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, x = Math.sin(a) * 11, z = Math.cos(a) * 11, h = 5 + (i * 7 % 5) * .6;
        box(1.8, h, .9, x, z, '#3a3440', { ry: a, rx: -.12, sink: .6 }); box(.12, h * .55, .05, x * .955, z * .955, glow('#9b6bff'), { ry: a, rx: -.12, y: h * .2, col: false }); }
      cyl(2.2, 2.6, .8, 0, 0, '#2b2134', { tess: 12 }); flame(0, 0, '#9b6bff', 2.2, .8);
      const ring = CreateTorus('shRing', { diameter: 6, thickness: .08, tessellation: 28 }, scene); ring.material = glow('#9b6bff', .7); ring.position.set(P.x, P.y + .1, P.z); ring.isPickable = false;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3, x = Math.sin(a) * 6.5, z = Math.cos(a) * 6.5; box(1.4, .08, 2, x, z, '#5b2aa8', { ry: a, col: false, sink: 0 }); }
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, x = Math.sin(a) * 16, z = Math.cos(a) * 16; cyl(.07, .07, 6, x, z, '#2b2134', { col: false }); const b = CreatePlane('shCloth', { width: 1.2, height: 3.2 }, scene); b.position.set(P.x + x, low(x, z) + 4, P.z + z); b.rotation.y = a; b.material = glow('#5b2aa8', .65); b.isPickable = false; lights.push({ m: b, sway: true, ph: i }); }
    }
    if (P.id === 'wardenLair') {
      const R = 16; for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4, x = Math.sin(a) * R, z = Math.cos(a) * R, h = [11, 7, 9.5, 6][i];
        box(4, h, 4, x, z, '#4a4b52', { ry: a }); box(4.4, .5, 4.4, x, z, '#2a2b31', { ry: a, y: h, col: false }); flame(x * .82, z * .82, '#ff7a3a', 1.4, 0); cyl(.7, .5, 1, x * .82, z * .82, '#26272d', { col: false });
        const b = (i + 1) % 4, a2 = b / 4 * Math.PI * 2 + Math.PI / 4, x2 = Math.sin(a2) * R, z2 = Math.cos(a2) * R, L = Math.hypot(x2 - x, z2 - z);   // chains between the towers
        for (let k = 1; k < 9; k++) { const t = k / 9, cx = x + (x2 - x) * t, cz = z + (z2 - z) * t, sag = Math.sin(t * Math.PI) * 2.2; const c = CreateTorus('shChain', { diameter: .45, thickness: .08, tessellation: 8 }, scene); c.material = mat('#2a2b31'); c.position.set(P.x + cx, P.y + 6 - sag, P.z + cz); c.rotation.set(Math.PI / 2, Math.atan2(x2 - x, z2 - z) + (k % 2) * Math.PI / 2, 0); c.isPickable = false; } }
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; box(4.2, .25, 1.6, Math.sin(a) * 12, Math.cos(a) * 12, '#6d6a66', { ry: a, col: false, sink: .12 }); }   // the floor's ring
      box(3.2, 2.4, 1.6, 0, -13, '#2a2b31', { y: 0 }); box(3.6, 4.6, .6, 0, -13.9, '#26272d'); box(.15, 1.4, .05, 0, -13.55, glow('#ff5a36'), { y: 2.6, col: false });   // his seat
    }
    if (P.id === 'voiceLair') {
      // a round stage that rises in five steps toward the middle, like a theatre turned inside out: one voice in the centre, heard from everywhere
      for (let k = 0; k < 5; k++) { const r = 18 - k * 3.2, top = P.y + .35 + k * .55; const t = CreateCylinder('shTier', { diameter: r * 2, height: top - P.y + 1, tessellation: 40 }, scene); t.material = mat(k % 2 ? '#3a3440' : '#2b2533');
        t.position.set(P.x, top - (top - P.y + 1) / 2, P.z); t.receiveShadows = true; world.cast?.(t); t.freezeWorldMatrix(); t.isPickable = true; }
      // the steps are real ground (round, not boxes): you, the Choir and the First Voice all stand on them
      const base = world.groundAt; world.groundAt = (x, z) => { const b = base(x, z), d = Math.hypot(x - P.x, z - P.z); if (d >= 18) return b; const k = Math.min(4, Math.floor((18 - d) / 3.2)); return Math.max(b, P.y + .35 + k * .55); };
      const stage = CreateTorus('shStage', { diameter: 5, thickness: .1, tessellation: 28 }, scene); stage.material = glow('#9b6bff', .8); stage.position.set(P.x, P.y + .35 + 4 * .55 + .05, P.z); stage.isPickable = false;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x = Math.sin(a) * 21, z = Math.cos(a) * 21, h = 12 + (i % 3) * 3; cyl(.9, 1.1, h, x, z, '#2b2134', { tess: 8 }); cyl(.35, .35, h * .8, x * .955, z * .955, glow('#9b6bff', .75), { col: false, tess: 6, y: h * .1 }); }
      const words = CreatePlane('shWords', { size: 14 }, scene); const m = new StandardMaterial('shWordsM', scene); m.disableLighting = true; m.emissiveTexture = wordTexture(scene, 'vanta keru ya'); m.opacityTexture = m.emissiveTexture; m.emissiveColor = hex('#b48cff'); m.backFaceCulling = false; words.material = m; words.rotation.x = Math.PI / 2; words.position.set(P.x, P.y + 9, P.z); words.isPickable = false; lights.push({ spin: words });
    }
  }
  for (const P of PLACES) place(P);
  { const still = scene.meshes.filter(m => (m.name === 'sh' || m.name === 'shChain') && !lights.some(l => l.m === m || l.beam === m || l.spin === m)); for (const m of still) m.casts = m.receiveShadows; weld(still, { cast: world.cast }); }   // 0.85
  let t = 0;
  return { places: PLACES, update(dt, pos) { t += dt;
    for (const L of lights) { if (L.beam) { L.beam.rotation.set(1.15, t * .5, 0); continue; } if (L.spin) { L.spin.rotation.y = t * .25; continue; } if (L.sway) { L.m.rotation.z = Math.sin(t * 1.3 + L.ph) * .08; continue; } const k = 1 + Math.sin(t * 11 + L.ph) * .08 + Math.sin(t * 17 + L.ph) * .05; L.m.scaling.set(k, 1 + (k - 1) * 2, k); } } };
}
