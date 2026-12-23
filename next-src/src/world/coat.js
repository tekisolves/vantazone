// COAT TAILS (0.44): what makes a long coat lift when he runs, swing when he turns and blow open in the wind.
//
// The method is the one almost every action game uses for capes and coats (Jakobsen, "Advanced Character Physics", GDC 2001; Alan Wake,
// Kawaii Physics): don't simulate the cloth, simulate a few STRINGS hanging from the waist, and let the cloth follow the strings.
//   1. ten strings go round him, from the front edge of one side to the front edge of the other. Each has 3 moving points (hip, knee, hem)
//   2. every step, each point keeps going the way it was going (Verlet: no speeds stored, so it can't blow up), then gravity, wind and
//      a gentle pull back to the coat's tailored shape are added
//   3. then the rules: a string can't stretch, neighbours can't drift apart, nobody may be inside a leg
//   4. the result is written into EXTRA BONES of his skeleton. The cloth is skinned to those, so the light, the outline and the shadow
//      all follow by themselves and the graphics card does the heavy part. Cost: 30 points, about 0.05 ms.
// TO TUNE IT: the numbers in FEEL below. air = how much his own speed lifts it, shape = how tailored, gust = how windy the island is.
import { Bone } from '@babylonjs/core/Bones/bone';
import { Matrix, Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';

const FEEL = { air: .034, gravity: 9.8, shape: [.060, .022, .010], gust: 3.4, step: 1 / 60, rounds: 3 };
export const ROWS = { coat: [1.02, .80, .57, .345], kama: [.975, .82, .66, .505], runner: [1.0, .855, .70, .545] };   // (m) where the points of a string sit on the finished garment
// HOW EACH FABRIC MOVES (0.45): air = how soon a swing dies, wind = how much the breeze gets hold of it, flutter = edge
// ripple, grav = how fast it drops, shape = how much it holds its cut. A heavy wool coat is NOT a leather war skirt
export const WEAVE = { coat: { air: .062, wind: .5, flutter: .45, grav: 1.05, shape: 1.1 }, kama: { air: .11, wind: .22, flutter: .15, grav: 1.25, shape: 1.9 }, runner: { air: .075, wind: .42, flutter: .30, grav: 1.15, shape: 1.5 } };   // (0.99 runner: the hero's suede coat, to mid-thigh)
const REACH = [0, .15, .31, .47];                                              // (m) how far each point may get from where the tailor put it: hip, knee, hem
const SIDE = 5, ZC = -.030;                                                    // strings per side; the middle of him, front to back
// the shape the coat was cut to (same numbers as coat() in tools/cloth/drape.py): half width and half depth at height y
const lerpT = (T, y) => { if (y <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y <= T[i][0]) { const t = (y - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * t; } return T[T.length - 1][1]; };
const A = [[.30, .335], [.60, .292], [.80, .256], [.95, .222], [1.06, .190]], B = [[.30, .275], [.60, .232], [.80, .200], [.95, .170], [1.06, .142]];
// 0.99 every coat has its own width and depth. runner: THE SAME NUMBERS as CUT_A and CUT_B in tools/cloth/runner_kit.py
const CUT = { coat: [A, B], kama: [A, B], runner: [[[.56, .252], [.70, .234], [.82, .216], [.94, .196], [1.06, .178]], [[.56, .196], [.70, .184], [.82, .172], [.94, .152], [1.06, .134]]] };
const FRONT = .22, angleOf = c => FRONT + (Math.PI - .06 - FRONT) * c / (SIDE - 1);   // string c of a side: 0 = front edge .. 4 = beside the split at the back

// which strings (and how much of each) a point of the garment follows: up to 4 of [bone, share]. -1 = the hips. Used once, when he gets dressed
export function bindTail(kind, x, y, z, first) {
  const [A, B] = CUT[kind];
  const R = ROWS[kind]; if (y >= R[0]) return null;
  let r = 0; while (r < 2 && y < R[r + 1]) r++; const fv = Math.min(1.15, (R[r] - y) / (R[r] - R[r + 1])), side = x >= 0 ? 0 : 1;
  const a = Math.atan2(Math.abs(x) / lerpT(A, y), (z - ZC) / lerpT(B, y)), u = Math.max(0, Math.min(SIDE - 1.0001, (a - FRONT) / (Math.PI - .06 - FRONT) * (SIDE - 1))), c = Math.floor(u), fu = u - c;
  const mid = kind === 'runner' && a < FRONT ? .5 + .5 * x / (Math.abs(x) + 1e-6) * a / FRONT : null;   // (0.99 the short panel between the two front edges hangs from both of them: 0 = his right edge .. 1 = his left)
  const id = (c, r) => r === 0 ? -1 : first + (side * SIDE + c) * 3 + r - 1, out = [], add = (b, w) => { if (w <= 0) return; const o = out.find(q => q[0] === b); o ? o[1] += w : out.push([b, w]); };
  if (mid !== null) { const at = (s, r) => r === 0 ? -1 : first + s * SIDE * 3 + r - 1; for (const [s, k] of [[0, mid], [1, 1 - mid]]) { add(at(s, r), (1 - fv) * k); add(at(s, r + 1), fv * k); } }
  else {
  add(id(c, r), (1 - fv) * (1 - fu)); add(id(c + 1, r), (1 - fv) * fu); add(id(c, r + 1), fv * (1 - fu)); add(id(c + 1, r + 1), fv * fu); }
  const s = out.reduce((q, o) => q + o[1], 0); for (const o of out) o[1] /= s; return out;
}

// wind shared by everything that hangs on people: a steady breeze with slow gusts (m/s2)
// (0.50: the wind now lives in world/wind.js, shared with the grass, the silver plumes and his hair; same numbers as before)
import { wind, blow, WIND } from './wind.js'; export { wind, blow };

export function makeTails(ch, skeleton, mesh, kind) {
  const [A, B] = CUT[kind];
  const n = k => ch.nodes[k + '_' + ch.tag], hipN = n('pelvis'), hipB = skeleton.bones.find(b => b.name.startsWith('pelvis')), R = ROWS[kind], first = skeleton.bones.length, C = SIDE * 2;
  const bones = []; for (let i = 0; i < C * 3; i++) bones.push(new Bone('tail_' + i, skeleton, null, Matrix.Identity(), Matrix.Identity()));
  // rest[c][r] = the tailored place of every point, in the space the clothes were made in
  const rest = [], pos = [], old = [], goal = []; for (let c = 0; c < C; c++) { const s = c < SIDE ? 1 : -1, a = angleOf(c % SIDE); rest.push(R.map(y => new Vector3(s * Math.sin(a) * lerpT(A, y), y, ZC + Math.cos(a) * lerpT(B, y)))); for (const L of [pos, old, goal]) L.push(R.map(() => new Vector3())); }
  const len = rest.map(q => q.map((p, r) => r ? Vector3.Distance(p, q[r - 1]) : 0)), link = []; for (let c = 0; c < C; c++) if (c % SIDE < SIDE - 1) link.push([c, c + 1]); link.push([SIDE - 1, C - 1]);   // (the last one ties the two back strings together, at the hip only: below that the split is open)
  const wide = link.map(([a, b]) => R.map((_, r) => Vector3.Distance(rest[a][r], rest[b][r])));
  const legs = ['l', 'r'].map(s => [n('thigh_' + s), n('calf_' + s), n('foot_' + s)]), fat = kind === 'runner' ? [[.140, .100, .08], [.140, .100, .08]] : kind === 'coat' ? [[.160, .136, .122], [.160, .136, .122]] : [[.166, .124, .09], [.180, .124, .09]], LP = legs.map(l => l.map(() => new Vector3()));
  const W = new Matrix(), Wi = new Matrix(), M = new Matrix(), Mi = new Matrix(), T1 = new Matrix(), T2 = new Matrix(), Qm = new Matrix(), q = new Quaternion(), d0 = new Vector3(), d1 = new Vector3(), v = new Vector3(), hip0 = new Vector3(1e9, 0, 0), fwd = new Vector3(), side = new Vector3(), mid = new Vector3(), OUT = rest.map(() => new Vector3());
  let acc = 0, calm = true;
  // keep a point OUTSIDE one leg bone (a capsule: a line with a thickness). Not just 'out by the shortest way', which can leave the cloth
  // on the wrong side of the leg: always out in the string's own direction (ox, oz: front strings forward, side strings sideways..)
function out(p, a, b, ra, rb, ox, oz) { const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / (abx * abx + aby * aby + abz * abz))), x = p.x - a.x - abx * t, y = p.y - a.y - aby * t, z = p.z - a.z - abz * t, r = ra + (rb - ra) * t, o = x * ox + z * oz, s2 = x * x + y * y + z * z - o * o;
    if (s2 >= r * r) return 0; const need = Math.sqrt(r * r - s2) - o; return need > 0 && need < r * 2.6 ? need : 0; }
  function step(h, speed) { const M = WEAVE[kind], K = 1 - M.air;
    for (let c = 0; c < C; c++) { const e = c % SIDE, flutter = Math.sin(WIND.t * 9 + c * 1.7) * .5 + Math.sin(WIND.t * 5.3 + c * .9) * .5, sgn = c < SIDE ? 1 : -1;
      for (let r = 1; r < 4; r++) { const p = pos[c][r], o = old[c][r], g = goal[c][r], w = r / 3, s = FEEL.shape[r - 1] * M.shape;
        // the front edges catch the air and swing outward; the further down, the more everything moves
        const open = (e === 0 ? 1 : e === 1 ? .45 : 0) * w * (1.3 + Math.min(6, speed) * .55), gx = wind.x * M.wind * w + side.x * sgn * open + fwd.x * flutter * speed * .35 * w, gz = wind.z * M.wind * w + side.z * sgn * open + fwd.z * flutter * speed * .35 * w, gy = -FEEL.gravity * .55 * M.grav + flutter * speed * .28 * w;
        const nx = p.x + (p.x - o.x) * K + gx * h * h + (g.x - p.x) * s, ny = p.y + (p.y - o.y) * K + gy * h * h + (g.y - p.y) * s, nz = p.z + (p.z - o.z) * K + gz * h * h + (g.z - p.z) * s; o.copyFrom(p); p.set(nx, ny, nz); } }
    for (let it = 0; it < FEEL.rounds; it++) {
      for (let l = 0; l < link.length; l++) { const [a, b] = link[l], back = l === link.length - 1; for (let r = 1; r < 4; r++) { if (back && r > 1) break; const p = pos[a][r], s = pos[b][r], w = wide[l][r], dx = s.x - p.x, dy = s.y - p.y, dz = s.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, lo = w * .72, hi = back ? w * 1.02 : w * 1.22, t = d < lo ? lo : d > hi ? hi : d; if (t !== d) { const k = (d - t) / d * .5; p.x += dx * k; p.y += dy * k; p.z += dz * k; s.x -= dx * k; s.y -= dy * k; s.z -= dz * k; } } }
      // the cloth BETWEEN two strings is a straight line, so a calf could come out there: check halfway across too, and move both
      for (let l = 0; l < link.length - 1; l++) { const [a, b] = link[l]; for (let r = 2; r < 4; r++) { const p = pos[a][r], s = pos[b][r]; let ox = OUT[a].x + OUT[b].x, oz = OUT[a].z + OUT[b].z; const m = Math.hypot(ox, oz) || 1; ox /= m; oz /= m; mid.copyFrom(p).addInPlace(s).scaleInPlace(.5); let push = 0;
        for (let k = 0; k < 2; k++) push = Math.max(push, out(mid, LP[k][1], LP[k][2], fat[k][1], fat[k][2], ox, oz)); if (push) { p.x += ox * push; p.z += oz * push; s.x += ox * push; s.z += oz * push; } } }
      for (let c = 0; c < C; c++) for (let r = 1; r < 4; r++) { const p = pos[c][r], a = pos[c][r - 1];
        const ox = OUT[c].x, oz = OUT[c].z; mid.copyFrom(p).addInPlace(a).scaleInPlace(.5); let push = 0;       // (checked at the point and halfway up to the one above it)
        for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) push = Math.max(push, out(p, LP[k][j], LP[k][j + 1], fat[k][j], fat[k][j + 1], ox, oz), r > 1 || j ? 1.6 * out(mid, LP[k][j], LP[k][j + 1], fat[k][j], fat[k][j + 1], ox, oz) : 0);
        p.x += ox * push; p.z += oz * push;
        const top = pos[c][0].y + .10 - r * .02; if (p.y > top) p.y = top;                                     // (it may stream out flat behind him, never over his head)
        const g = goal[c][r], gx = p.x - g.x, gy = p.y - g.y, gz = p.z - g.z, gd = Math.sqrt(gx * gx + gy * gy + gz * gz), far = REACH[r] * (kind === 'kama' ? .7 : kind === 'runner' ? .8 : 1); if (gd > far) { const k = far / gd; p.set(g.x + gx * k, g.y + gy * k, g.z + gz * k); }   // (and never so far from its cut that a panel turns inside out)
        const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, k = len[c][r] / (Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6); p.set(a.x + dx * k, a.y + dy * k, a.z + dz * k); } } }
  // called by Babylon right before it works out this skeleton (every other layer of his animation is done by then)
  skeleton.onBeforeComputeObservable.add(() => {
    const dt = Math.min(.05, ch.root.getScene().getEngine().getDeltaTime() / 1000); hipN.computeWorldMatrix(true); hipB.getAbsoluteInverseBindMatrix().multiplyToRef(hipN.getWorldMatrix(), W);
    mesh.getWorldMatrix().invertToRef(Mi); const far = Vector3.DistanceSquared(ch.root.position, ch.root.getScene().activeCamera.globalPosition) > 34 * 34, hip = hipN.getAbsolutePosition(), jump = Vector3.DistanceSquared(hip, hip0);
    for (let c = 0; c < C; c++) for (let r = 0; r < 4; r++) Vector3.TransformCoordinatesToRef(rest[c][r], W, goal[c][r]);
    if (!Number.isFinite(pos[0][1].x + pos[C - 1][3].y + jump)) calm = true;   // 0.50: never keep a bad number: fall back to the tailored shape
    if (far || jump > 36 || calm) { for (let c = 0; c < C; c++) for (let r = 0; r < 4; r++) { pos[c][r].copyFrom(goal[c][r]); old[c][r].copyFrom(goal[c][r]); } calm = far; acc = 0; }   // (far away, or he was just put somewhere else: simply wear the tailored shape)
    else { const speed = Math.sqrt(jump) / Math.max(dt, .004); fwd.set(hip.x - hip0.x, 0, hip.z - hip0.z); if (fwd.lengthSquared() > 1e-7) fwd.normalize(); ch.root.getDirectionToRef(Vector3.Right(), side); legs.forEach((l, i) => l.forEach((b, j) => { b.computeWorldMatrix(true); LP[i][j].copyFrom(b.getAbsolutePosition()); }));
      const mx = (goal[0][0].x + goal[SIDE][0].x + goal[SIDE - 1][0].x + goal[C - 1][0].x) / 4, mz = (goal[0][0].z + goal[SIDE][0].z + goal[SIDE - 1][0].z + goal[C - 1][0].z) / 4; for (let c = 0; c < C; c++) { OUT[c].set(goal[c][1].x - mx, 0, goal[c][1].z - mz); OUT[c].normalize(); }
      const sx = Math.sign(Vector3.Dot(goal[0][0].subtract(goal[SIDE][0]), side)) || 1; side.scaleInPlace(sx);
      acc = Math.min(acc + dt, FEEL.step * 3); const steps = Math.floor(acc / FEEL.step); for (let s = 0; s < steps; s++) { const t = (s + 1) / steps; for (let c = 0; c < C; c++) { const p = pos[c][0]; p.x += (goal[c][0].x - p.x) * t; p.y += (goal[c][0].y - p.y) * t; p.z += (goal[c][0].z - p.z) * t; } step(FEEL.step, Math.min(9, speed)); } acc -= steps * FEEL.step;
      for (let c = 0; c < C; c++) pos[c][0].copyFrom(goal[c][0]); }
    hip0.copyFrom(hip);
    // strings -> bones: turn each piece from where it was cut to where it hangs now
    W.multiplyToRef(Mi, Wi);
    for (let c = 0; c < C; c++) for (let r = 1; r < 4; r++) { const b = bones[c * 3 + r - 1]; goal[c][r].subtractToRef(goal[c][r - 1], d0); pos[c][r].subtractToRef(pos[c][r - 1], d1); if (r < 3) { goal[c][r + 1].subtractToRef(goal[c][r], v); d0.addInPlace(v); pos[c][r + 1].subtractToRef(pos[c][r], v); d1.addInPlace(v); } d0.normalize(); d1.normalize();
      Quaternion.FromUnitVectorsToRef(d0, d1, q); Matrix.FromQuaternionToRef(q, Qm); Matrix.TranslationToRef(-goal[c][r].x, -goal[c][r].y, -goal[c][r].z, T1); Matrix.TranslationToRef(pos[c][r].x, pos[c][r].y, pos[c][r].z, T2);
      W.multiplyToRef(T1, M); M.multiplyToRef(Qm, M); M.multiplyToRef(T2, M); M.multiplyToRef(Mi, M); b.getLocalMatrix().copyFrom(M); b.markAsDirty(); } });
  return { first, bones, pos, goal, back: [SIDE - 2, SIDE - 1, C - 2, C - 1],   /* (0.99 back: the four strings behind him, for the cape that lies on them) */
    reset() { calm = true; }, kick(p, s) { for (let c = 0; c < C; c++) for (let r = 1; r < 4; r++) { v.copyFrom(pos[c][r]).subtractInPlace(p); const d = v.length() + .2; old[c][r].subtractInPlace(v.scale(s * r / 3 / d / 60)); } } };   // kick: a blast from point p (the push)
}
