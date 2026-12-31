// THE GAIT (0.110): how his legs walk, run and dash. It takes over from the stock walk / jog / sprint clips, which were each made for one speed and had to be
// stretched for every other one: at a sprint that gave near splits under a straight back, and no knees.
//
// ONE RULE: a leg can only hold the ground for about a metre, from in front of him to behind him. So going faster can never mean reaching further. It means
// holding the ground for a SHORTER TIME and turning the legs over quicker, with more air between the steps. (Measured on sprinters: Weyand et al. 2000; top speed
// goes with how fast the thigh swings: Clark et al. 2020, "Whip from the hip"; faster runners bring the swinging knee further forward by touchdown: Miyashiro 2019.)
//
// One leg, one stride:
//   HOLD    the ball of the foot stays where it is on the ground while the hips travel over it: knee gives, then hip, knee and ankle push off in one long line
//   FOLD    the foot leaves, the heel comes up to his seat: a folded leg is a short one, and a short one swings fast
//   DRIVE   the KNEE goes forward and up. This is where the speed comes from
//   REACH   the shin opens, the foot comes down from in front and lands already moving back with the ground
// HOLD is worked out from the ground up (where the foot is decides the knee). The others are three drawings, and a curve goes through them that leaves the ground and
// comes back to it at exactly the speed the foot has there: no kink anywhere in the circle.
// It needs only his speed and the stride clock, so a trooper, or another player's copy of him, runs the same way. Cost: two legs, a few dozen multiplies.
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { beatDt } from './beat.js';

// v m/s | T s for one stride (two steps) | D share of it each foot is down | fore: how much of the hold is in front of his hips | knee: bend while it carries him (deg)
// bob: how far the hips rise between steps (m; minus = a walk, where they rise OVER the standing leg) | land, push: the foot's tilt as it lands and as it leaves (deg, + toes up; push: heel up)
// fold, drive, reach: [thigh forward of straight down, bend of the knee] (deg) | track: how far each foot lands from the middle line (m)
// (0.126 the three walks: the thigh is already coming through while the heel folds. It used to hang back, so the foot did its whole journey in the middle of the swing and then waited out in front)
// (0.127 bob at a run halved, .070 -> .034: Khaya wants him strong and level; the legs and arms carry the energy, the trunk doesn't bounce)
export const GAIT = [
  { v: .5,  T: 1.40, D: .66, fore: .54, knee: 9,  bob: -.020, land: 8,  push: 30, fold: [9, 42],   drive: [18, 26],  reach: [16, 12], track: .060 },
  { v: 1.0, T: 1.18, D: .63, fore: .54, knee: 8,  bob: -.034, land: 14, push: 38, fold: [12, 57],  drive: [25, 32],  reach: [24, 10], track: .055 },
  { v: 1.6, T: 1.02, D: .61, fore: .54, knee: 9, bob: -.040, land: 16, push: 44, fold: [13, 62],  drive: [30, 36],  reach: [28, 9],  track: .052 },
  { v: 3.0, T: .80,  D: .43, fore: .50, knee: 21, bob: .036,  land: 7,  push: 44, fold: [2, 82],   drive: [38, 70],  reach: [30, 14], track: .048 },
  { v: 5.0, T: .69,  D: .34, fore: .48, knee: 27, bob: .034,  land: 3,  push: 48, fold: [0, 100],  drive: [52, 88],  reach: [37, 16], track: .042 },
  { v: 9.0, T: .53,  D: .22, fore: .45, knee: 29, bob: .028,  land: -3, push: 50, fold: [2, 116],  drive: [63, 98],  reach: [52, 42], track: .036 },
  { v: 16,  T: .43,  D: .15, fore: .42, knee: 34, bob: .020,  land: -7, push: 52, fold: [8, 124],  drive: [71, 104], reach: [58, 54], track: .034 },
  { v: 28,  T: .37,  D: .14, fore: .40, knee: 44, bob: .014,  land: -8, push: 52, fold: [14, 128], drive: [76, 108], reach: [62, 60], track: .040 },
  { v: 45,  T: .33,  D: .14, fore: .38, knee: 48, bob: .012,  land: -8, push: 52, fold: [18, 130], drive: [80, 112], reach: [65, 62], track: .046 },
];
export const HOLD = .96;                            // m: the most ground one foot can hold. Never more, whatever the speed
export const KEYS = { fold: .33, drive: .66, reach: .87 };   // when, on the way from leaving the ground (0) to landing (1)
export const SOFT = { slow: .10, brake: .045, go: .06, hand: .08 };   // s to get half way: legs slowing down at a walk, and out of a run, legs speeding up, from standing to the gait and back
const RAD = Math.PI / 180, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), LEG0 = .38;   // LEG0: where on the stride clock the right foot is (it lands at .62), so the arms, which swing on the same clock, answer the right leg
const row = {}, mixv = (a, b, t) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : a + (b - a) * t;
export function gaitAt(v, out = row) { const G = GAIT; let i = 1; while (i < G.length - 1 && v > G[i].v) i++; const a = G[i - 1], b = G[i], t = cl((v - a.v) / (b.v - a.v)); for (const k in a) out[k] = mixv(a[k], b[k], t); return out; }
export const strideRate = v => 1 / gaitAt(v, {}).T;   // strides a second: the clock of legs AND arms (world/chars.js)

export function makeGait(scene, ch) {
  const nd = n => ch.nodes[n + '_' + ch.tag], pelvis = nd('pelvis'), legs = ['l', 'r'].map(s => ({ s, hip: nd('thigh_' + s), knee: nd('calf_' + s), foot: nd('foot_' + s), ball: nd('ball_' + s) }));
  if (!pelvis || legs.some(L => !L.hip || !L.knee || !L.foot || !L.ball)) return null;
  // k: how much of him it has right now. v, push (0..1 speeding up), brake: set by whoever moves him (game/player.js). dead: switched off for a test
  const g = { k: 0, kv: 0, s: 0, sv: 0, on: true, v: 0, push: 0, brake: 0, off: false, legs, ph: [0, 0], down: [0, 0], row: { ...GAIT[0] } };
  const inv = new Matrix(), a = new Vector3(), b = new Vector3(), F = new Vector3(), R = new Vector3(), D = new Vector3(), H = new Vector3(), A = new Vector3(), Kp = new Vector3(), q = new Quaternion(), one = Quaternion.Identity();
  const refresh = x => { const c = []; while (x) { c.unshift(x); x = x.parent; } for (const y of c) y.computeWorldMatrix(true); };
  const point = (bone, child, w) => { bone.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(D, inv, a); a.normalize(); child.position.rotateByQuaternionToRef(bone.rotationQuaternion, b); b.normalize();
    Quaternion.FromUnitVectorsToRef(b, a, q); if (w < .999) Quaternion.SlerpToRef(one, q, w, q); q.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion); refresh(child); };
  let Lu = 0, Ll = 0, Lf = 0, flat = 0;                                      // thigh, shin, foot (ankle to ball), and how far the foot points down when it stands flat (rad)
  const ANKLE = .12, BALL = .04;                                            // their heights when he stands (world/feet.js)
  const chord = kn => Math.sqrt(Lu * Lu + Ll * Ll + 2 * Lu * Ll * Math.cos(kn));
  // the ball at (x, y) and the foot tilted by p -> where the ankle is. All in his own upright plane, x forward from under the hip, y up from the ground
  const ankleOf = (x, y, p, o) => { o[0] = x - Lf * Math.cos(p - flat); o[1] = y - Lf * Math.sin(p - flat); return o; };
  // hip at height h, ankle at (x, y) -> [thigh, knee]
  const bend = (h, x, y, o) => { const dy = h - y, d = cl(Math.hypot(x, dy), .15, (Lu + Ll) * .9985), kn = Math.acos(cl((d * d - Lu * Lu - Ll * Ll) / (2 * Lu * Ll), -1, 1)); o[1] = kn; o[0] = Math.atan2(x, dy) + Math.asin(cl(Ll * Math.sin(kn) / d, -1, 1)); return o; };
  const t2 = [0, 0], P0 = [0, 0, 0], P1 = [0, 0, 0], S0 = [0, 0, 0], S1 = [0, 0, 0];
  const height = (r, p) => { const m = r.D / 2, u = (1 - Math.cos(4 * Math.PI * (p - m))) / 2; return chord(r.knee * RAD) + ANKLE + r.bob * u; };   // the hips: the same drawing for both legs, they are half a stride apart
  // HOLD at share p of the stride -> [thigh, knee, tilt]
  const hold = (r, p, c, out) => { const u = p / r.D, x = c * (r.fore - u), up = cl((u - .45) / .55), tilt = r.land * RAD * Math.max(0, 1 - u / .22) ** 2 - r.push * RAD * up * up * (3 - 2 * up);
    // (landing on the heel the ball is still in the air: the foot turns round the heel, .07 behind the ankle)
    const y = BALL + Math.max(0, Math.sin(Math.max(0, tilt))) * (Lf + .06); ankleOf(x, y, tilt, t2); bend(height(r, p), t2[0], t2[1], out); out[2] = tilt; return out; };
  const out3 = [0, 0, 0];
  function leg(r, p, c) {
    if (p < r.D) return hold(r, p, c, out3);
    const e = .012, w = 1 - r.D; hold(r, r.D, c, P0); hold(r, r.D - e, c, S0); hold(r, 0, c, P1); hold(r, e, c, S1);
    const s = (p - r.D) / w, K = KEYS, T = [0, K.fold, K.drive, K.reach, 1];
    for (let j = 0; j < 3; j++) {
      // the foot's tilt hangs behind while the leg folds, comes level with the knee, and lifts its toes to land
      const Y = j < 2 ? [P0[j], r.fold[j] * RAD, r.drive[j] * RAD, r.reach[j] * RAD, P1[j]] : [P0[2], -(r.push * .9 + r.fold[1] * .35) * RAD, -.10 - r.drive[1] * .0022, .06, P1[2]];
      const m0 = (P0[j] - S0[j]) / e * w, m1 = (S1[j] - P1[j]) / e * w, M = [m0, 0, 0, 0, m1]; for (let i = 1; i < 4; i++) { const d0 = (Y[i] - Y[i - 1]) / (T[i] - T[i - 1]), d1 = (Y[i + 1] - Y[i]) / (T[i + 1] - T[i]), h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i]; M[i] = (d0 * h1 + d1 * h0) / (h0 + h1); }
      let i = 0; while (i < 3 && s > T[i + 1]) i++; const h = T[i + 1] - T[i], u = (s - T[i]) / h, u2 = u * u, u3 = u2 * u, lim = 3.2 * Math.max(.25, Math.abs(Y[i + 1] - Y[i])) / h, A0 = cl(M[i], -lim, lim), A1 = cl(M[i + 1], -lim, lim);   // (lim: a drawing is never overshot)
      out3[j] = (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * A0 + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * h * A1; }
    out3[1] = Math.max(.02, out3[1]); return out3; }
  // TROOPERS (and anybody whose legs are told a clip instead of a speed): how fast he goes is measured, and the stride clock is read off his clip, so his arms answer his legs
  const last = new Vector3(NaN, 0, 0); let own = 0;
  function troop(dt, st) { const p = ch.root.position, C = ch.clock?.(); g.on = !!C && ch.root.scaling.y > 0; if (!g.on || !(dt > 0)) { last.copyFrom(p); g.v *= Math.exp(-dt / .08); return; }
    const d = Math.hypot(p.x - last.x, p.z - last.z) / dt; last.copyFrom(p); if (d >= 0 && d < 40) g.v += (d - g.v) * (1 - Math.exp(-dt / .12));
    own += dt * C.rate; let e = C.phase - own; e -= Math.round(e); own = (own + e * (g.k < .05 ? 1 : Math.min(1, dt * 5)) + 1) % 1; g.phase = own; g.T = 1 / Math.max(.3, Math.abs(C.rate)); }   // (walk to run is another clip: the clock slides over to it, it never jumps)
  g.leg = leg; g.height = height;
  scene.onAfterAnimationsObservable.add(() => {
    if (ch.beat?.skip) return; const dt = beatDt(ch, scene) * (scene.animationTimeScale ?? 1), st = ch.state;
    if (ch.clock) troop(dt, st);
    const want = g.on && !g.off && (st.L === 'loco' || ch.clock) && !st.F && !st.lcrouch ? cl((g.s - .2) / .5) : 0;
    // s: the speed his LEGS are drawn for. He can stop in three frames; a leg in full swing can't: it follows his speed on a spring, and so does the hand-over to standing (no step is ever cut off)
    if (dt > 0) { if (g.k === 0 && g.v < .3) { g.s = g.v; g.sv = 0; } const z = (x, w, a, h) => { const y = 4 * Math.LN2 / h / 2, e = Math.exp(-y * dt), j0 = g[x] - a, j1 = g[w] + j0 * y; g[x] = e * (j0 + j1 * dt) + a; g[w] = e * (g[w] - j1 * y * dt); };
      z('s', 'sv', g.v, g.v < g.s ? (g.s > 3 ? SOFT.brake : SOFT.slow) : SOFT.go); g.s = Math.max(0, g.s); z('k', 'kv', want, SOFT.hand); }
    if (!(g.k > .004)) { g.k = 0; if (g.kv < 0) g.kv = 0; return; } g.k = Math.min(1, g.k);
    refresh(pelvis); for (const L of legs) refresh(L.ball);
    if (!Lu) { const L = legs[0], P = x => x.getAbsolutePosition(); Lu = Vector3.Distance(P(L.hip), P(L.knee)); Ll = Vector3.Distance(P(L.knee), P(L.foot)); Lf = Vector3.Distance(P(L.foot), P(L.ball)); flat = Math.asin(cl((ANKLE - BALL) / Lf, 0, .9)); }
    const m = ch.root.getWorldMatrix(); Vector3.TransformNormalToRef(Vector3.Forward(), m, F); F.y = 0; F.normalize(); Vector3.TransformNormalToRef(Vector3.Right(), m, R); R.y = 0; R.normalize();
    // the body he has right now: speeding up, the foot lands under him and the knee drives higher; slowing down, it lands out in front
    const r = gaitAt(Math.max(.5, g.s), g.row), pu = cl(g.push), br = cl(g.brake); r.fore = cl(r.fore - .10 * pu + .16 * br, .2, .75); r.drive[0] += 9 * pu; r.fold[0] += 6 * pu; r.knee += 6 * pu + 8 * br;
    const c = Math.min(HOLD, g.s * r.D * (ch.clock ? g.T : r.T)), ph = ch.clock ? g.phase : st.phase || 0, root = ch.root.position, w = g.k;
    // 1. THE HIPS: how high, by which foot carries them, and a little over that foot
    const pr = ((ph + LEG0) % 1 + 1) % 1, pl = (pr + .5) % 1, h = height(r, pr); let hy = 0; for (const L of legs) hy += L.hip.getAbsolutePosition().y / 2;
    { const x = pelvis.getAbsolutePosition(), sw = (g.v < 2.4 ? .018 : .010) * Math.sin(2 * Math.PI * (pr - r.D / 2 + .25)), fx = (x.x - root.x) * F.x + (x.z - root.z) * F.z, rx = (x.x - root.x) * R.x + (x.z - root.z) * R.z;
      a.copyFrom(F).scaleInPlace((0 - fx) * w).addInPlace(b.copyFrom(R).scaleInPlace((sw - rx) * w)); a.y = (root.y + h - hy) * w; pelvis.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(a, inv, b); pelvis.position.addInPlace(b); refresh(pelvis); }
    // 2. THE LEGS
    legs.forEach((L, i) => { const p = i ? pr : pl, o = leg(r, p, c), th = o[0], kn = o[1], tilt = o[2], sd = i ? 1 : -1; g.ph[i] = p; g.down[i] = p < r.D ? 1 : 0;
      refresh(L.foot); H.copyFrom(L.hip.getAbsolutePosition()); const lat = Vector3.Dot(b.copyFrom(H).subtractInPlace(root), R), side = sd * r.track - lat;
      // (the foot is on its line when it lands and holds; folded, the knee opens out a hair so the legs never brush)
      const x = Math.sin(th) * Lu + Math.sin(th - kn) * Ll, y = -Math.cos(th) * Lu - Math.cos(th - kn) * Ll, out = side * (p < r.D ? 1 : 1 - .35 * Math.sin(Math.PI * (p - r.D) / (1 - r.D)));
      const l = Math.hypot(x, y), q2 = Math.sqrt(Math.max(.01, l * l - out * out)) / l; A.copyFrom(H).addInPlace(b.copyFrom(F).scaleInPlace(x * q2)).addInPlace(b.copyFrom(R).scaleInPlace(out)); A.y += y * q2;
      // the knee: in the plane of the leg, in front of the line from hip to ankle
      D.copyFrom(F).scaleInPlace(Math.sin(th)).addInPlace(b.copyFrom(R).scaleInPlace(out / Math.max(.3, l) + sd * .03)); D.y = -Math.cos(th); D.normalize(); point(L.hip, L.knee, w);
      A.subtractToRef(L.knee.getAbsolutePosition(), D); if (w < .999) { D.copyFrom(F).scaleInPlace(Math.sin(th - kn)); D.y = -Math.cos(th - kn); } D.normalize(); point(L.knee, L.foot, w);
      const f = tilt - flat; D.copyFrom(F).scaleInPlace(Math.cos(f)).addInPlace(b.copyFrom(R).scaleInPlace(sd * .09 * Math.cos(f))); D.y = Math.sin(f); D.normalize(); point(L.foot, L.ball, w); });
  });
  return g;
}
