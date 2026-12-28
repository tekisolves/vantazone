// SMALL LIVES for the ground: things that notice a great beast and have their own ideas about it.
//   HARES   plume hares. They graze, sit up to look round, and run in zigzags when something big is close. Then they are gone down a hole, and up again somewhere else
//   MOTHS   letter moths: folded out of letters that were never sent, with a spot of red wax on each wing. This island's butterflies
// Cost: 2 draw calls for the hares (and their ink line), 1 for all the moths. No pictures.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Walker } from './mount/Walker.js';
import { clamp, smooth, near, wander } from './mount/spring.js';

// one mesh out of soft lumps: [x, y, z, width, height, length, tilt, colour]
function lumps(scene, name, list, mat) { const d = { p: [], i: [], c: [], n: [] }, ball = CreateIcoSphere('b', { radius: 1, subdivisions: 2, flat: false }, scene), P = ball.getVerticesData('position'), I = ball.getIndices(); ball.dispose();
  for (const [x, y, z, w, h, l, tilt, col] of list) { const at = d.p.length / 3, c = Math.cos(tilt), s = Math.sin(tilt); for (let k = 0; k < P.length; k += 3) { const a = P[k] * w, b = P[k + 1] * h, e = P[k + 2] * l; d.p.push(x + a, y + b * c - e * s, z + b * s + e * c); d.c.push(...col, 1); } for (const k of I) d.i.push(at + k); }
  VertexData.ComputeNormals(d.p, d.i, d.n); const m = new Mesh(name, scene), v = new VertexData(); v.positions = d.p; v.indices = d.i; v.normals = d.n; v.colors = d.c; v.applyToMesh(m); m.material = mat; m.isPickable = false; return m; }

export class Hares {
  constructor(scene, mat, ground, field, n = 4, ink) { const pale = [.80, .77, .73], dark = [.16, .145, .15], mid = [.44, .41, .40]; this.ground = ground; this.field = field; this.onPuff = () => {};
    const body = lumps(scene, 'hare', [[0, .52, -.22, .36, .38, .52, .15, mid], [0, .56, .26, .27, .30, .34, 0, mid], [0, .86, .58, .20, .21, .27, .2, pale], [0, .80, .80, .10, .09, .10, 0, dark], [0, .62, -.74, .15, .17, .15, 0, pale], [.24, .30, -.34, .13, .26, .30, 0, dark], [-.24, .30, -.34, .13, .26, .30, 0, dark], [.26, .07, -.16, .09, .07, .28, 0, pale], [-.26, .07, -.16, .09, .07, .28, 0, pale], [.13, .22, .40, .07, .24, .08, 0, dark], [-.13, .22, .40, .07, .24, .08, 0, dark], [.17, .91, .66, .05, .06, .05, 0, [.02, .02, .02]], [-.17, .91, .66, .05, .06, .05, 0, [.02, .02, .02]]], mat);
    const ears = lumps(scene, 'hareEars', [[.09, .36, 0, .055, .38, .10, -.12, dark], [-.09, .36, 0, .055, .38, .10, -.12, dark], [.09, .64, .03, .035, .12, .06, -.12, pale], [-.09, .64, .03, .035, .12, .06, -.12, pale]], mat);
    for (const m of [body, ears]) { m.isVisible = false; m.renderOutline = true; m.outlineWidth = .022; m.outlineColor = ink; }
    this.all = Array.from({ length: n }, (_, i) => { const root = new TransformNode('hareRoot' + i, scene), b = body.createInstance('hare' + i), e = ears.createInstance('hareEar' + i); b.parent = root; e.parent = root; e.position.set(0, 1.0, .46); root.rotationQuaternion = Quaternion.Identity(); const h = { i, root, b, e, w: new Walker({ turn: 6, push: 22 }), mood: 'graze', t: Math.random() * 3, hop: 0, ear: 1, size: 1, held: null }; this.spawn(h); return h; }); this.meshes = [body, ears]; }
  spawn(h) { const f = this.field; h.w.put(f.x0 + 8 + Math.random() * (f.x1 - f.x0 - 16), f.z0 + 3 + Math.random() * (f.z1 - f.z0 - 6), Math.random() * 6.28); h.mood = 'graze'; h.t = 1 + Math.random() * 3; h.size = 0; h.held = null; }
  show(on) { for (const h of this.all) h.root.setEnabled(on); }
  // sees: is it looking up, and is something creeping towards it in plain sight?
  alert(h) { return h.mood === 'alert'; }
  scare(h, from) { if (h.mood === 'flee' || h.mood === 'gone') return; h.mood = 'flee'; h.t = 4.5; h.from = from; h.zig = Math.random() < .5 ? 1 : -1; h.zt = .4; }
  tick(dt, danger) { const F = this.field; for (const h of this.all) { const w = h.w; h.t -= dt; h.size += ((h.mood === 'gone' ? 0 : 1) - h.size) * near(dt, h.mood === 'gone' ? 9 : 4);
      if (h.held) { const at = h.held(); h.root.position.copyFrom(at.p); h.root.rotationQuaternion.copyFrom(at.q); h.ear += (0 - h.ear) * near(dt, 6); h.e.rotation.x = -2.0 * (1 - h.ear); h.root.scaling.setAll(1.25); continue; }
      if (h.mood === 'graze' && h.t < 0) { if (Math.random() < .55) { h.mood = 'alert'; h.t = 1.1 + Math.random() * 1.1; w.halt(); } else { h.t = 1.4 + Math.random() * 2; const a = w.yaw + (Math.random() - .5) * 2.4; w.go(new Vector3(clamp(w.p.x + Math.sin(a) * 4, F.x0, F.x1), 0, clamp(w.p.z + Math.cos(a) * 4, F.z0, F.z1)), { speed: 2.4, stop: .3 }); } }
      else if (h.mood === 'alert' && h.t < 0) { h.mood = 'graze'; h.t = 1.8 + Math.random() * 2.2; }
      else if (h.mood === 'flee') { h.zt -= dt; if (h.zt < 0) { h.zt = .45 + Math.random() * .5; h.zig *= -1; } const d = h.from(), a = Math.atan2(w.p.x - d.x, w.p.z - d.z) + h.zig * .75; let x = w.p.x + Math.sin(a) * 6, z = w.p.z + Math.cos(a) * 6; if (z < F.z0 || z > F.z1) z = w.p.z + (F.z0 + F.z1 > 2 * w.p.z ? 6 : -6); if (x < F.x0 || x > F.x1) x = w.p.x + (x < F.x0 ? 6 : -6); w.go(new Vector3(x, 0, z), { speed: 9.5, stop: .2 }); if (h.t < 0) { h.mood = 'gone'; h.t = 2.5; w.halt(); this.onPuff(h.root.position); } }
      else if (h.mood === 'gone' && h.t < 0) this.spawn(h);
      if (danger && (h.mood === 'graze' || h.mood === 'alert') && danger.v > 5 && w.far(danger.p) < 15) this.scare(h, () => danger.p);
      w.tick(dt); h.hop = w.v > .3 ? (h.hop + dt * (1.8 + w.v * .22)) % 1 : h.hop > 0 && h.hop < .97 ? h.hop + dt * 2.4 : 0; const up = Math.sin(Math.PI * h.hop), g = this.ground(w.p.x, w.p.z), sit = h.mood === 'alert' ? 1 : 0; h.sit = (h.sit || 0) + (sit - (h.sit || 0)) * near(dt, 9);
      const tip = (w.v > .3 ? Math.cos(Math.PI * h.hop) * -.30 : 0) - h.sit * .55; h.root.position.set(w.p.x, g + up * (.22 + w.v * .055), w.p.z); Quaternion.RotationYawPitchRollToRef(w.yaw, tip, 0, h.root.rotationQuaternion); h.b.scaling.set(1, 1 - .10 * up, 1 + .16 * up * clamp(w.v / 6)); h.root.scaling.setAll(Math.max(.001, h.size * 1.25));
      const ear = h.mood === 'flee' ? .15 : h.sit > .3 ? 1.12 : .72; h.ear += (ear - h.ear) * near(dt, 8); h.e.rotation.x = -1.7 * (1 - h.ear) + wander(h.t * 3 + h.i * 7, h.i) * .10; h.e.position.y = .98 - .10 * up; } }
}

export class Moths {
  constructor(scene, ground, n = 7) { this.ground = ground; this.n = n; const m = this.mesh = new Mesh('moths', scene), v = new VertexData(), I = [], C = []; this.P = new Float32Array(n * 2 * 7 * 3); const paper = [.95, .92, .85], edge = [.78, .73, .65], wax = [.76, .08, .13];
    // each wing: a folded triangle of paper (4 points), and a small lozenge of wax on it (3 points)
    for (let k = 0; k < n * 2; k++) { const b = k * 7; I.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 4, b + 5, b + 6); C.push(...edge, 1, ...paper, 1, ...paper, 1, ...edge, 1, ...wax, 1, ...wax, 1, ...wax, 1); }
    v.positions = this.P; v.indices = I; v.colors = C; v.normals = new Float32Array(n * 2 * 7 * 3).map((_, i) => i % 3 === 1 ? 1 : 0); v.applyToMesh(m, true); const mat = new StandardMaterial('moths', scene); mat.disableLighting = true; mat.emissiveColor = Color3.White(); mat.backFaceCulling = false; m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
    this.all = Array.from({ length: n }, (_, i) => ({ i, p: new Vector3(0, 3, 0), v: new Vector3(), yaw: 0, flap: Math.random() * 6, perch: null, fear: 0, open: 1 })); this.home = new Vector3(); this.t = 0; }
  show(on) { this.mesh.setEnabled(on); }
  near(p) { this.home.copyFrom(p); for (const m of this.all) m.p.set(p.x + (Math.random() - .5) * 9, 2 + Math.random() * 3, p.z + (Math.random() - .5) * 9); }
  scatter(from, k = 1) { for (const m of this.all) { const d = m.p.subtract(from), l = d.length(); if (l > 9) continue; m.perch = null; m.fear = 1.6; m.v.addInPlace(d.scale(7 * k / (l + .6))).addInPlaceFromFloats(0, 5 * k, 0); } }
  tick(dt) { this.t += dt; const P = this.P; for (const m of this.all) { const t = this.t; m.fear = Math.max(0, m.fear - dt);
      if (m.perch) { const at = m.perch(); m.p.addInPlace(at.subtract(m.p).scaleInPlace(near(dt, 5))); m.v.scaleInPlace(.9); m.open += (.35 + .3 * Math.sin(t * 1.6 + m.i) - m.open) * near(dt, 5); }
      else { const s = m.i * 9.7, want = this.home.add(new Vector3(wander(t * .55, s) * 7, 3.1 + wander(t * .8, s + 3) * 1.7, wander(t * .5, s + 6) * 7)), g = this.ground(m.p.x, m.p.z); want.y += Math.max(g, 0); m.v.addInPlace(want.subtract(m.p).scaleInPlace(dt * (m.fear > 0 ? .4 : 1.6))); m.v.scaleInPlace(Math.exp(-dt * 1.5)); m.v.y += Math.sin(m.flap) * dt * 9; m.p.addInPlace(m.v.scale(dt)); m.p.y = Math.max(g + .5, m.p.y); m.open = 1; m.flap += dt * (13 + 9 * m.fear); if (Math.hypot(m.v.x, m.v.z) > .3) { const y = Math.atan2(m.v.x, m.v.z), d = Math.atan2(Math.sin(y - m.yaw), Math.cos(y - m.yaw)); m.yaw += d * near(dt, 4); } }
      const a = m.perch ? .25 + m.open * 1.0 : Math.sin(m.flap) * 1.05 + .15, S = .9, c = Math.cos(m.yaw), s = Math.sin(m.yaw); for (const o of [1, -1]) { const b = (m.i * 2 + (o > 0 ? 0 : 1)) * 21, W = [[0, .34], [1, .62], [.82, -.18], [0, -.36], [.62, .34], [.80, .20], [.60, .06]]; W.forEach(([x, z], k) => { const lift = k > 3 ? .02 : 0, X = o * (x * Math.cos(a) - lift * Math.sin(a)) * S, Y = (x * Math.sin(a) + lift * Math.cos(a)) * S, Z = z * S; P[b + k * 3] = m.p.x + X * c + Z * s; P[b + k * 3 + 1] = m.p.y + Y; P[b + k * 3 + 2] = m.p.z - X * s + Z * c; }); } }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, P); }
}
