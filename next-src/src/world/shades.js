// SHADES (0.37): the hero's round sunglasses, FITTED TO HIS REAL HEAD so nothing ever goes through his face or ears.
//
// HOW GAMES DO IT: glasses are a rigid prop attached to a socket on the head bone (Unreal "skeletal mesh sockets"), and
// an artist fits the frame to the head by eye in a modelling tool. We have no modelling tool in the loop, so we do the
// artist's fitting with maths, once, on the first posed frame:
//   1. Take the hero's skinned mesh as it is posed right now, and keep the triangles around the head, expressed in the
//      GLASSES' frame (x = his right, y = up, z = where he looks; origin between the eyes).
//   2. EYES: the eye meshes are the densest vertex clusters in front of the face; their centres set the lens centres
//      (so the lenses are centred on his pupils, whatever the head shape).
//   3. FRONT: rays shot backwards (along -z) over each lens area find the face surface (brow, cheeks, nose). The front
//      sits a few mm in front of the highest of those points, so the lenses never touch the face. The keyhole bridge
//      is placed on the nose surface itself (that's what holds real glasses up).
//   4. EARS: rays shot sideways (along -x) map the side of the head. The ear is a bump: where the side surface sticks out
//      further than the surface 2.2 cm in front of and behind it. From that: the top of the ear, its front and back edge.
//   5. ARMS: from the hinge, straight back along the side of the head, easing down to REST ON THE TOP OF THE EAR, then
//      a hook that goes back past the ear and down behind it. The path is a chain of points 5 mm apart; every point is
//      pushed out until its distance to the nearest triangle of the head is at least the arm radius + 1.5 mm.
//   6. CHECK: every part of the frame is sampled every ~2 mm and measured against every head triangle; the smallest gap
//      is kept in fit.minGap (tests/shades.py fails if it's below zero, i.e. if anything pierces him).
// The look follows Khaya's reference (round shades): near-round black glossy lenses, thick rounded champagne acetate
// rims, a keyhole bridge, small hinge blocks with rivets, temples thick at the hinge and thinner behind.
// Cost: all the parts are merged into 2 meshes (frame + lenses) = 2 draw calls. The fitting runs once.
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';

// sizes in metres. Proportions from the reference: near-round lenses about the size of the eye socket, a thick rim,
// arms leaving about 1/4 of the way down from the top of the rim.
export const SHADES = {
  up: .095, fwd: .11,   // first guess of the point between the eyes, from the head bone (the fit corrects it)
  w: .047, h: .034,     // lens (the glass inside the rim). 0.99: squarer, as on the approved sheet (was near-round, .039 x .037)
  square: 3.4,          // 2 = an oval .. 6 = nearly a box with rounded corners
  rim: .0050,           // rim thickness (round acetate)
  bridge: .015,         // gap between the two rims at the nose (real frames: about 16-22 mm)
  armR: .0024,          // arm radius
  clear: .0015,         // the smallest gap we allow between any part and the skin
  faceGap: .004,        // lens glass in front of the brow / cheeks
  hook: .02,            // how far the tip goes down behind the ear
};

// ---------- geometry helpers (plain maths) ----------
// squared distance from p to triangle abc (closest point: Ericson, Real-Time Collision Detection, 5.1.5)
function triDist2(p, a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], d2 = q => { const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2]; return x * x + y * y + z * z; };
  const d1 = dot(ab, ap), d2v = dot(ac, ap); if (d1 <= 0 && d2v <= 0) return d2(a);
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return d2(b);
  const vc = d1 * d4 - d3 * d2v; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return d2([a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]); }
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return d2(c);
  const vb = d5 * d2v - d1 * d6; if (vb <= 0 && d2v >= 0 && d6 <= 0) { const w = d2v / (d2v - d6); return d2([a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return d2([b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return d2([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
}
// ray (origin o, direction d) against triangle abc (Moller-Trumbore); distance along the ray, or -1
function rayTri(o, d, a, b, c) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
  if (Math.abs(det) < 1e-12) return -1; const inv = 1 / det, t0 = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
  const u = (t0[0] * p[0] + t0[1] * p[1] + t0[2] * p[2]) * inv; if (u < 0 || u > 1) return -1;
  const q = [t0[1] * e1[2] - t0[2] * e1[1], t0[2] * e1[0] - t0[0] * e1[2], t0[0] * e1[1] - t0[1] * e1[0]];
  const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * inv; if (v < 0 || u + v > 1) return -1;
  const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv; return t > 0 ? t : -1;
}

// the head as triangles in the glasses' frame, with the three queries the fit needs
function headModel(mesh, toGlasses) {
  const P = mesh.getPositionData(true, true), I = mesh.getIndices(), M = mesh.getWorldMatrix().multiply(toGlasses);
  const V = [], v = new Vector3();
  for (let i = 0; i < P.length; i += 3) { Vector3.TransformCoordinatesFromFloatsToRef(P[i], P[i + 1], P[i + 2], M, v); V.push([v.x, v.y, v.z]); }
  const near = p => Math.abs(p[0]) < .14 && p[1] > -.13 && p[1] < .13 && p[2] > -.24 && p[2] < .1;
  const T = []; for (let i = 0; i < I.length; i += 3) { const a = V[I[i]], b = V[I[i + 1]], c = V[I[i + 2]]; if (near(a) || near(b) || near(c)) T.push([a, b, c]); }
  const ray = (o, d) => { let best = 1e9; for (const [a, b, c] of T) { const t = rayTri(o, d, a, b, c); if (t > 0 && t < best) best = t; } return best < 1e9 ? best : null; };
  const api = {
    T, pts: V.filter(near),
    frontZ(x, y) { const t = ray([x, y, .2], [0, 0, -1]); return t === null ? null : .2 - t; },              // face surface z at (x, y)
    sideX(sd, y, z) { const t = ray([sd * .25, y, z], [-sd, 0, 0]); return t === null ? null : .25 - t; },    // outer side |x| at (y, z)
    gap(p) { let m = 1e9; for (const [a, b, c] of T) { const d = triDist2(p, a, b, c); if (d < m) m = d; } return Math.sqrt(m); },
  };
  if (typeof window !== 'undefined') window.__vzHead = api;   // (for tests: the head model the glasses were fitted to)
  return api;
}

// the fit: every position the frame needs, in the glasses' frame
function fitShades(head, S, eyes) {
  const plan = { lens: [], arms: [], bridge: null };
  // 2. EYES: centroid of the dense vertex cluster in front of each eye
  for (const sd of [-1, 1]) {
    const c = head.pts.filter(p => p[0] * sd > .012 && p[0] * sd < .075 && p[1] > -.03 && p[1] < .045 && p[2] > -.07), n = c.length || 1;
    plan.lens.push({ sd, x: c.length ? c.reduce((a, p) => a + p[0], 0) / n : sd * .036, y: c.length ? c.reduce((a, p) => a + p[1], 0) / n : 0 });
  }
  const cy = eyes ?? (plan.lens[0].y + plan.lens[1].y) / 2 - .0095;   // 0.43: that cluster includes his brows, so the lenses sat on the BROWS, not the eyes. Now the pupils are behind the middle of the glass and the bridge lands on the nose, not the forehead
  for (const L of plan.lens) L.y = eyes ?? cy;   // keep the frame level. (eyes: a head whose eyes are DRAWN has no eye meshes to find, so its look says how high they are)
  // 0.37.1 the eye centres of this stylised head are wide apart, which left a 3 cm gap at the nose: the lenses now sit
  // a fixed bridge gap apart (symmetric about the middle of the eyes), like a real frame
  const mid = (plan.lens[0].x + plan.lens[1].x) / 2, half = S.bridge / 2 + S.rim + S.w / 2;
  for (const L of plan.lens) L.x = mid + L.sd * half;
  // 3. FRONT: the highest face point behind each lens + rim (9 x 9 grid), then the rim plane a few mm in front of it
  let face = -1;
  for (const L of plan.lens) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    if (Math.abs(i / 4) ** S.square + Math.abs(j / 4) ** S.square > 1.05) continue;
    const z = head.frontZ(L.x + i / 4 * (S.w / 2 + S.rim), L.y + j / 4 * (S.h / 2 + S.rim)); if (z !== null && z > face) face = z; }
  plan.z = face + S.faceGap + S.rim / 2;
  // the keyhole bridge rests on the nose
  const by = cy + S.h * .18, nose = head.frontZ(0, by + .004);
  plan.bridge = { y: by, z: Math.max(plan.z, (nose ?? plan.z) + S.armR + .001) };
  // 4 + 5. EAR and ARM, each side
  for (const sd of [-1, 1]) {
    const L = plan.lens.find(l => l.sd === sd), yA = cy + S.h * .25, hinge = [L.x + sd * (S.w / 2 + S.rim * .8), yA, plan.z - .004];
    // the ear is a BUMP on the side of the head: at a given height, the side surface sticks out more than the surface
    // 2.2 cm in front of and behind it (the skull itself is wider higher up, so comparing heights would be wrong)
    let ear = null;
    for (let z = -.07; z > -.17; z -= .003) for (let y = yA + .03; y > yA - .07; y -= .003) {
      const x = head.sideX(sd, y, z), xf = head.sideX(sd, y, z + .022), xb = head.sideX(sd, y, z - .022);
      if (x === null || xf === null || xb === null || x - Math.max(xf, xb) < .005) continue;
      if (!ear) ear = { top: y, front: z, back: z, x }; else { ear.top = Math.max(ear.top, y); ear.front = Math.max(ear.front, z); ear.back = Math.min(ear.back, z); ear.x = Math.max(ear.x, x); }
    }
    if (!ear) ear = { top: yA - .012, front: -.095, back: -.14, x: .085, guessed: true };   // (fallback: typical adult proportions)
    const rest = ear.back + .01,   /* the top of the ear peaks about 1 cm in front of its back edge (side map) */ yRest = ear.top + S.armR + .0015, past = ear.back - S.armR - .004;
    // control points: hinge -> along the temple -> easing down -> resting on the top of the ear -> past it -> hooked down
    const ctrl = [hinge, [sd * .07, yA, plan.z - .03], [sd * .075, (yA + yRest) / 2, rest + .025], [sd * .075, yRest, rest],
      [sd * .075, yRest - .002, past], [sd * .07, yRest - S.hook * .55, past - .006], [sd * .065, yRest - S.hook, past - .004]];
    const chain = [];
    for (let k = 0; k < ctrl.length - 1; k++) { const a = ctrl[k], b = ctrl[k + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .005));
      for (let i = 0; i < n; i++) chain.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, a[2] + (b[2] - a[2]) * i / n]); }
    chain.push(ctrl[ctrl.length - 1].slice());
    // push every point (not the hinge) out sideways, 1 mm at a time, until it clears the skin and the ear
    const need = S.armR * 1.35 + S.clear;
    const pushOut = () => { for (let i = 1; i < chain.length; i++) { const p = chain[i]; for (let it = 0; it < 60 && head.gap(p) < need; it++) p[0] += sd * .001; } };
    pushOut();
    // smooth out kinks (a point may move OUT toward its neighbours' average, never in), then clear again
    for (let pass = 0; pass < 3; pass++) { for (let i = 1; i < chain.length - 1; i++) { const p = chain[i], m = (chain[i - 1][0] + chain[i + 1][0]) / 2; if (m * sd > p[0] * sd) p[0] = m; } pushOut(); }
    plan.arms.push({ sd, chain, ear, hinge });
  }
  return plan;
}

export function makeShades(scene, ch) {
  const head = ch.nodes['Head_' + ch.tag]; if (!head) return null;
  const S = { ...SHADES, ...(ch.look?.shades || {}) };
  // 0.41 MATTE, in the same light as the rest of him (style/toon.js). Champagne acetate; smoked lenses, the soft gradient is
  // painted on (dark at the top, a little lighter at the bottom, like tinted sunglasses) instead of a mirror flash.
  const FRAME = Color3.FromHexString(S.frame || '#222024').toLinearSpace(), TOP = Color3.FromHexString('#161317').toLinearSpace(), LOW = Color3.FromHexString('#3a3034').toLinearSpace();
  const g = new TransformNode('shades', scene); g.rotationQuaternion = new Quaternion(); g.setEnabled(false);
  const self = { node: g, parts: [], fit: null };
  let off = null; const tmp = new Matrix(), sc = new Vector3(), q = new Quaternion(), tr = new Vector3();

  function build(plan, hm) {
    const fr = [], ln = [];
    const bar = (A, B, d0, d1 = d0) => { const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dy, dz) || 1e-4;
      const m = CreateCylinder('bar', { diameterTop: d1, diameterBottom: d0, height: L + Math.min(d0, d1) * .5, tessellation: 8 }, scene);
      m.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2);
      m.rotationQuaternion = new Quaternion(); Quaternion.FromUnitVectorsToRef(Vector3.Up(), new Vector3(dx / L, dy / L, dz / L), m.rotationQuaternion); fr.push(m); };
    for (const L of plan.lens) {
      // the same cylinder and ring as before, their points moved from the circle onto a rounded square (a "superellipse")
      const sq = (m, grow) => { const p = m.getVerticesData('position'); for (let i = 0; i < p.length; i += 3) { const x = p[i], z = p[i + 2], d = Math.hypot(x, z); if (d < 1e-5) continue; const c = x / d, s = z / d, k = Math.pow(Math.abs(c) ** S.square + Math.abs(s) ** S.square, -1 / S.square); p[i] = x + c * grow * (k - 1); p[i + 2] = z + s * grow * (k - 1); } m.setVerticesData('position', p, true); };
      const glass = CreateCylinder('lens', { diameter: 1, height: .0025, tessellation: 28 }, scene); sq(glass, .5);
      glass.rotation.x = Math.PI / 2; glass.scaling.set(S.w + S.rim * .5, 1, S.h + S.rim * .5); glass.position.set(L.x, L.y, plan.z - .001); ln.push(glass);
      const r = CreateTorus('rim', { diameter: 1, thickness: S.rim / (S.w + S.rim), tessellation: 28 }, scene); sq(r, .5);
      r.rotation.x = Math.PI / 2; r.scaling.set(S.w + S.rim, S.w + S.rim, S.h + S.rim); r.position.set(L.x, L.y, plan.z); fr.push(r);
    }
    // keyhole bridge: from the top inner rim of each lens up and in, a short arch resting on the nose
    const Lf = plan.lens.find(l => l.sd < 0), Rt = plan.lens.find(l => l.sd > 0), b = plan.bridge;
    const inL = [Lf.x + S.w / 2 + S.rim * .3, b.y - .002, plan.z], inR = [Rt.x - S.w / 2 - S.rim * .3, b.y - .002, plan.z];
    const k1 = [inL[0] * .45, b.y + .006, b.z], k2 = [inR[0] * .45, b.y + .006, b.z];
    bar(inL, k1, .0048); bar(k1, k2, .0048); bar(k2, inR, .0048);
    for (const A of plan.arms) {
      const h = A.hinge, c = A.chain;
      // hinge block on the outer top of the rim, two rivets on its front
      const blk = CreateBox('hinge', { width: .007, height: .0075, depth: .007 }, scene); blk.position.set(h[0], h[1], h[2] + .001); fr.push(blk);
      for (const dy of [.0022, -.0022]) { const rv = CreateSphere('rivet', { diameter: .0018, segments: 3 }, scene); rv.position.set(h[0] - A.sd * .0005, h[1] + dy, h[2] + .0048); fr.push(rv); }
      // the temple: a chain of round bars, thick at the hinge, thinner behind
      const d = t => S.armR * 2 * (1.35 - .45 * Math.min(1, t * 3));
      for (let i = 0; i < c.length - 1; i++) bar(c[i], c[i + 1], d(i / (c.length - 1)), d((i + 1) / (c.length - 1)));
      const e = c[c.length - 1], tip = CreateSphere('tip', { diameter: S.armR * 1.9, segments: 4 }, scene); tip.position.set(e[0], e[1], e[2]); fr.push(tip);
    }
    // two meshes = two draw calls
    const F = Mesh.MergeMeshes(fr, true, true), Lm = Mesh.MergeMeshes(ln, true, true);
    for (const m of [F, Lm]) { m.parent = g; m.isPickable = false; m.material = ch.heroMat; m.hasVertexAlpha = true; m.receiveShadows = true;
      const p = m.getVerticesData('position'), n = m.getVerticesData('normal'), c = [], l = [], k = m === Lm ? .8 : .35;   // (light normals lean forward: thin bars read as one front)
      for (let i = 0; i < p.length; i += 3) { const t = Math.max(0, Math.min(1, .5 + (p[i + 1] - plan.lens[0].y) / S.h)), q = m === F ? FRAME : Color3.Lerp(LOW, TOP, t); c.push(q.r, q.g, q.b, .45); l.push(n[i] * (1 - k), n[i + 1] * (1 - k), n[i + 2] * (1 - k) + k, 3); }
      m.setVerticesData('color', c, false, 4); m.setVerticesData('lightN', l, false, 4); }
    self.parts = [F, Lm];
    // 6. CHECK: sample the rims, the lenses and the arms, measure the gap to the head (negative = it pierces him)
    let minGap = 1e9, worst = '';
    const probe = (p, r, what) => { const dd = hm.gap(p) - r; if (dd < minGap) { minGap = dd; worst = what; } };
    for (const L of plan.lens) for (let a = 0; a < 6.283; a += .12) probe([L.x + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / S.square) * (S.w + S.rim) / 2, L.y + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (2 / S.square) * (S.h + S.rim) / 2, plan.z], S.rim / 2, 'rim');
    for (const L of plan.lens) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.abs(i / 3) ** S.square + Math.abs(j / 3) ** S.square <= 1.02) probe([L.x + i / 3 * S.w / 2, L.y + j / 3 * S.h / 2, plan.z - .001], .00125, 'lens');
    for (const A of plan.arms) for (let i = 1; i < A.chain.length; i++) { const a = A.chain[i - 1], cc = A.chain[i]; for (let t = 0; t < 1; t += .4) probe([a[0] + (cc[0] - a[0]) * t, a[1] + (cc[1] - a[1]) * t, a[2] + (cc[2] - a[2]) * t], S.armR * 1.35, 'arm'); }
    self.fit = { minGap: +minGap.toFixed(4), worst, z: +plan.z.toFixed(4), lens: plan.lens.map(l => [+l.x.toFixed(4), +l.y.toFixed(4)]),
      ears: plan.arms.map(a => ({ sd: a.sd, top: +a.ear.top.toFixed(4), front: +a.ear.front.toFixed(4), back: +a.ear.back.toFixed(4), guessed: !!a.ear.guessed })) };
  }

  // fit once, on the first frame after the clips have posed the skeleton
  scene.onAfterRenderObservable.addOnce(() => {
    head.computeWorldMatrix(true); ch.root.computeWorldMatrix(true);
    const m = ch.root.getWorldMatrix(), F = Vector3.TransformNormal(Vector3.Forward(), m).normalize(), U = Vector3.Up();
    const P = head.getAbsolutePosition().add(U.scale(S.up)).add(F.scale(S.fwd));
    // (FromLookDirectionLH builds a VIEW rotation, the inverse of what we want: hence -F. 0.36.1 bug: glasses on backwards)
    const want = Matrix.Compose(Vector3.One(), Quaternion.FromLookDirectionLH(F.negate(), U), P);
    const skinned = ch.meshes.find(x => x.skeleton && x.getTotalVertices && x.getTotalVertices());
    if (skinned) { const hm = headModel(skinned, Matrix.Invert(want)); build(fitShades(hm, S, ch.look?.shades?.eyes), hm); }
    off = want.multiply(Matrix.Invert(head.getWorldMatrix()));        // glasses = off x head bone, every frame
    g.setEnabled(true);
  });
  // FOLLOW THE HEAD (just before the camera draws: after the player moved and the animation + style layers posed it).
  // Not parented to the bone: this rig's bone matrices carry a mirror from the glTF import, which bent parented parts.
  scene.onBeforeCameraRenderObservable.add(() => {
    if (!off) return;
    head.computeWorldMatrix(true); off.multiplyToRef(head.getWorldMatrix(), tmp);
    tmp.decompose(sc, q, tr); g.position.copyFrom(tr); g.rotationQuaternion.copyFrom(q);
  });
  return self;
}
