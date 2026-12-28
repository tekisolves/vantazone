// FELL (0.88): trees that break. Every tree has a toughness by its nature; blows add up; when it gives, it gives in its own way:
//   PINE     snaps a third of the way up, fast, and the top whips over
//   LEAF     breaks near the ground in a burst of leaves
//   GIANT    takes many blows, groans, leans, and comes down slowly with everything it has
//   TWISTED  tears low and rolls     DEAD  shatters: it was only waiting
// How it falls: a real falling pole (an inverted pendulum: a slow, awful start, then faster and faster), AWAY from the blow. What it lands
// on pays: troopers, walls, other trees (which can go down too: a row of dominoes). Then it lies there: a wall of trunk to hide behind.
// Before it breaks it shows it: it shivers, drops leaves and stays leaning. (Players must be able to read what a thing has left.)
// Cost: one tree mesh cut in two once per kind (slice.js) and shared by every tree of that kind; a small pool of fallen ones.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { slice } from '../world/slice.js';

//            tough: energy to break it (a punch is ~.2, a full bolt ~.85, a full Almighty 1), at: where it breaks (share of its height), slow: how heavily it goes
export const NATURE = {
  pine:    { tough: .34, at: .19, H: 16, slow: 1,   leaf: [.20, .36, .27], crown: .13, r: .42 },
  leaf:    { tough: .42, at: .07, H: 13, slow: 1,   leaf: [.33, .52, .28], crown: .24, r: .46 },
  giant:   { tough: 1.5, at: .075, H: 25, slow: .62, leaf: [.28, .47, .27], crown: .26, r: 1.15 },
  twisted: { tough: .8,  at: .10, H: 16, slow: .85, leaf: [.62, .33, .40], crown: .2,  r: 1.0 },
  dead:    { tough: .22, at: .10, H: 8,  slow: 1.1, leaf: null, crown: .06, r: .35 },
};
const WOOD = [.86, .68, .44], HEART = [.70, .47, .28];

// 0.113 a standing tree's leaves turn to face the camera in the shader (puffs.js). A tree that falls turns every way, so here its leaves are
// opened once and for all, each clump lying on the crown like a scale
function openLeaves(vd, leaf) { if (!leaf) return; const P = vd.positions, N = vd.normals;
  for (let i = 0; i < P.length; i += 3) { if (!(leaf[i + 2] > 0)) continue; const nx = N[i], ny = N[i + 1], nz = N[i + 2], q = Math.hypot(nx, nz) || 1, ax = -nz / q, az = nx / q, bx = ny * az, by = nz * ax - nx * az, bz = -ny * ax;
    const u = leaf[i], v = leaf[i + 1], up = .12 * Math.hypot(u, v); P[i] += ax * u + bx * v + nx * up; P[i + 1] += by * v + ny * up; P[i + 2] += az * u + bz * v + nz * up; } }

export function makeFell(scene, nature, world, tier, hooks = {}) {
  const phone = !!tier.phone, CAP = phone ? 7 : 18, down = [], cuts = new Map(), hinge = new Vector3(), axis = new Vector3(), q0 = new Quaternion(), q1 = new Quaternion(), up = Vector3.UpReadOnly;
  // ---- leaves: a painted leaf, thrown out and drifting down
  const tx = new DynamicTexture('leafFx', { width: 32, height: 32 }, scene, false), g = tx.getContext(); g.clearRect(0, 0, 32, 32); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(3, 16); g.quadraticCurveTo(16, 2, 29, 16); g.quadraticCurveTo(16, 30, 3, 16); g.fill(); g.strokeStyle = 'rgba(90,90,90,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(4, 16); g.lineTo(28, 16); g.stroke(); tx.hasAlpha = true; tx.update(false);
  const L = new ParticleSystem('leafFx', phone ? 70 : 220, scene); L.particleTexture = tx; L.emitRate = 0; L.minLifeTime = 1.2; L.maxLifeTime = 3.2; L.minSize = .16; L.maxSize = .38; L.minEmitPower = 1; L.maxEmitPower = 5; L.gravity = new Vector3(0, -2.6, 0); L.minAngularSpeed = -5; L.maxAngularSpeed = 5; L.minInitialRotation = 0; L.maxInitialRotation = 6.28;
  L.addVelocityGradient(0, 1); L.addVelocityGradient(.25, .3); L.addVelocityGradient(1, .22); L.blendMode = ParticleSystem.BLENDMODE_STANDARD; L.emitter = new Vector3(); L.updateSpeed = 1 / 60; L.start();
  function leaves(p, r, n, c, push) { if (!c) return; L.emitter.copyFrom(p); L.minEmitBox.set(-r, -r * .6, -r); L.maxEmitBox.set(r, r * .6, r); const v = push || Vector3.ZeroReadOnly; L.direction1.set(v.x - 1, v.y - .3, v.z - 1); L.direction2.set(v.x + 1, v.y + 1, v.z + 1); L.color1 = new Color4(c[0] * 1.25, c[1] * 1.25, c[2] * 1.2, 1); L.color2 = new Color4(c[0] * .8, c[1] * .85, c[2] * .8, 1); L.colorDead = new Color4(c[0], c[1], c[2], 0); L.manualEmitCount = Math.max(0, L.manualEmitCount) + Math.round(n * (phone ? .45 : 1)); }

  // ---- one tree's two halves, cut once
  function halves(t, N) { const src = nature.source(t); if (!src) return null; const id = src.e.id; if (cuts.has(id)) return cuts.get(id);
    const H = N.H / src.e.s, y0 = src.e.lo + H * N.at, parts = src.e.ps.map(m => { const vd = VertexData.ExtractFromMesh(m, true, true), k = H * .02; openLeaves(vd, m.getVerticesData('leaf'));
      // the break is splinters, not a saw cut: the plane jumps up and down round the trunk
      const two = slice(vd, (x, y, z) => y - y0 - Math.sin(Math.atan2(z, x) * 5 + 1) * k - Math.sin(Math.atan2(z, x) * 11) * k * .8, { near: (x, y, z) => Math.hypot(x, z) < H * .16 && Math.abs(y - y0) < H * .06, colour: WOOD, heart: HEART, spike: k * 3 }, v => vd.colors && vd.colors[v * 4 + 1] > vd.colors[v * 4] + .02 && y0 < vd.positions[v * 3 + 1] + H * .1 ? 1 : -1);   // (leaves are never cut: they go with the top)
      const make = (v, n) => { const q = new Mesh(n + id, scene); v.applyToMesh(q); q.setVerticesData('leaf', new Float32Array(v.positions.length), false, 3); q.material = m.material; q.useVertexColors = m.useVertexColors; q.hasVertexAlpha = m.hasVertexAlpha; q.isPickable = false; q.receiveShadows = true; q.setEnabled(false); return q; };
      return { lo: two[0].indices.length ? make(two[0], 'stump') : null, hi: two[1].indices.length ? make(two[1], 'fallen') : null }; });
    const c = { parts, y0, lo: src.e.lo, s: src.e.s }; cuts.set(id, c); return c; }

  function gone(F) { F.t.gone = false; F.t.dmg = 0; F.t.lean = 0; if (F.t.col) Object.assign(F.t.col, F.t.col0); for (const c of F.logs) c.r = 0, c.cx = 1e6; for (const m of F.ms) m.dispose(); nature.again(); }
  // ---- it gives. dir = the way it falls (unit, flat), en = how hard it was hit
  function fell(t, dir, en, depth = 0) { const N = NATURE[t.k], c = halves(t, N); if (!N || !c || t.gone) return false;
    if (down.length >= CAP) { const old = down.reduce((a, b) => (a.age > b.age ? a : b)); down.splice(down.indexOf(old), 1); hooks.lift?.(old.pos); gone(old); }
    const s = c.s * t.s, H = N.H * t.s, cut = (c.y0 - c.lo) * s, ms = [], tops = [], pos = new Vector3(t.x, t.y, t.z), tw = Quaternion.RotationAxis(Vector3.Up(), t.ry);
    for (const p of c.parts) for (const w of ['lo', 'hi']) if (p[w]) { const m = p[w].createInstance(p[w].name + '_i'); m.isPickable = false; m.alwaysSelectAsActiveMesh = false; m.scaling.setAll(s); m.rotationQuaternion = tw.clone(); m.position.set(t.x, t.y - c.lo * s, t.z); ms.push(m); if (w === 'hi') tops.push(m); world.cast?.(m); }
    t.gone = true; nature.again(); if (t.col) { t.col0 = t.col0 || { r: t.col.r, top: t.col.top }; t.col.top = t.y + cut * .9; }
    const F = { t, N, H, cut, s, lo: c.lo, dir: dir.clone(), tw, ms, tops, pos, th: .015 + Math.min(.12, en * .06), w: t.k === 'giant' ? .06 + .10 * en : .22 + Math.min(.9, en * .7), len: H - cut, age: 0, hits: 0, rest: false, logs: [], depth, hurt: new Set(), creak: 0, sink: 0 };
    down.push(F); const at = new Vector3(t.x, t.y + cut, t.z); hooks.split?.(at, dir, t.k, N.r * t.s, en); leaves(at.add(new Vector3(0, H * .5, 0)), H * .18, 34, N.leaf, dir.scale(-.4)); return true; }
  // a blow that reaches a tree. Returns 0 nothing, 1 it felt it, 2 it fell
  function strike(t, en, dir) { const N = NATURE[t.k]; if (!N || t.gone || en < .05) return 0; t.dmg = (t.dmg || 0) + en / (N.tough * (.75 + .25 * t.s)); if (t.dmg >= 1) return fell(t, dir, en) ? 2 : 0;
    t.leanX = dir.x * t.dmg * .10; t.leanZ = dir.z * t.dmg * .10; t.shakeT = .7; nature.again(); leaves(new Vector3(t.x, t.y + N.H * t.s * .62, t.z), N.H * t.s * .16, 8 + 14 * t.dmg, N.leaf); hooks.knock?.(new Vector3(t.x - dir.x * N.r * t.s, t.y + 1.2, t.z - dir.z * N.r * t.s), dir, t.dmg); return 1; }

  function pose(F, bob = 0) { axis.set(F.dir.z, 0, -F.dir.x); Quaternion.RotationAxisToRef(axis, F.th, q0); q0.multiplyToRef(F.tw, q1); hinge.set(F.pos.x, F.pos.y + F.cut * (1 - F.sink), F.pos.z).addInPlaceFromFloats(F.dir.x * F.N.r * F.t.s * Math.sin(F.th), 0, F.dir.z * F.N.r * F.t.s * Math.sin(F.th));
    for (const m of F.tops) { m.rotationQuaternion.copyFrom(q1); const r = new Vector3(0, -(F.cut + F.lo * F.s), 0); r.rotateByQuaternionToRef(q0, r); m.position.copyFrom(hinge).addInPlace(r); m.position.y += bob; } }
  const pt = (F, l, o = new Vector3()) => o.set(F.pos.x + F.dir.x * Math.sin(F.th) * l, F.pos.y + F.cut * (1 - F.sink) + Math.cos(F.th) * l, F.pos.z + F.dir.z * Math.sin(F.th) * l), P = new Vector3();
  function land(F, v) { const k = Math.min(1, v * F.len / 26) * (.4 + .6 * Math.min(1, F.H / 20)); F.hits++; const mid = pt(F, F.len * .6);
    hooks.thud?.(mid, k, F); for (let i = 0; i < 4; i++) { pt(F, F.len * (.3 + .2 * i), P); hooks.dust?.(P, k * .8); } leaves(pt(F, F.len * .72), F.H * .17, 60 * k + 10, F.N.leaf, new Vector3(0, .7, 0));
    // what it lands on
    if (F.hits === 1) { if (F.depth < 3) for (const o of nature.near(mid.x, mid.z, F.len * .6)) { if (o === F.t || o.gone || !NATURE[o.k]) continue; const dx = o.x - F.pos.x, dz = o.z - F.pos.z, al = dx * F.dir.x + dz * F.dir.z, off = Math.abs(dx * F.dir.z - dz * F.dir.x); if (al > 1 && al < F.len && off < F.H * .1 + .8) { const N = NATURE[o.k], e = .5 * k * (F.H / 14); o.dmg = (o.dmg || 0) + e / N.tough; if (o.dmg >= 1) fell(o, F.dir, e, F.depth + 1); else { o.leanX = F.dir.x * .1; o.leanZ = F.dir.z * .1; nature.again(); } } }
      hooks.smash?.(F, k, l => pt(F, l)); } }
  function update(dt) { for (let i = down.length - 1; i >= 0; i--) { const F = down[i]; F.age += dt; if (F.rest) continue; F.creak += dt;
      const w2 = 1.5 * 24 / (F.len * .8) * F.N.slow * F.N.slow * Math.sin(F.th); F.w += w2 * dt; F.th += F.w * dt;
      hooks.sweep?.(F, l => pt(F, l), F.w * F.len);
      // has it touched? the crown first (it's wide), then the trunk
      let hit = false, pen = 0; for (const [l, r] of [[.35, .05], [.62, .55], [.86, .5]]) { pt(F, F.len * l, P); const gy = hooks.floor ? hooks.floor(P.x, P.z) : world.groundAt(P.x, P.z), d = gy + Math.max(.3, F.H * F.N.crown * r) - P.y; if (d > 0) { hit = true; pen = Math.max(pen, d / (F.len * l)); } }
      if (hit && F.w > 0) { if (F.w > .16) { land(F, F.w); F.w *= -.16; } else F.w = 0; F.th -= Math.min(.06, pen * .6); }
      if (F.hits) { F.sink = Math.min(.75, F.sink + dt * 1.6); if ((F.settle = (F.settle || 0) + dt) > 1.5) { F.rest = true; logs(F); } }
      pose(F); } if (L.isStarted()) return; }
  // lying down it is cover: circles along the trunk
  function logs(F) { const r = Math.max(.35, F.N.r * F.t.s * .75); for (let l = r; l < F.len * .55; l += r * 1.7) { const p = pt(F, l), c = { cx: p.x, cz: p.z, r, top: Math.max(p.y, world.groundAt(p.x, p.z)) + r * .7, log: true }; world.addCircle(c); F.logs.push(c); } }
  return { strike, fell, down, update, leaves,
    // everything within r of a point, by how close it is. push = a direction for all of them, or away from the point
    wreck(at, r, en, push = null) { let n = 0; const d = new Vector3(); for (const t of nature.near(at.x, at.z, r + 2)) { const N = NATURE[t.k]; if (!N || t.gone) continue; const dx = t.x - at.x, dz = t.z - at.z, l = Math.hypot(dx, dz) || .01, e = Math.max(0, l - N.r * t.s); if (e > r || at.y < t.y - 3 || at.y > t.y + N.H * t.s) continue;
        if (push) d.copyFrom(push); else d.set(dx / l, 0, dz / l); if (strike(t, en * (1 - .7 * e / r), d) === 2) n++; } return n; },
    heal(F) { const i = down.indexOf(F); if (i >= 0) down.splice(i, 1); gone(F); } };
}
