// THE BODY IN THE AIR (0.97). Before: he snapped into a sitting pose and held it, frozen, for the whole jump; on the run his legs went on pedalling.
//
// A jump drawn by a good animator is four drawings that flow into each other, and so is this one:
//   STRETCH  he leaves the ground in one long line, toes last                (a stretch before a squash)
//   GATHER   the knees come up and the chest folds over them; on the run: a long stride that slowly scissors
//   OPEN     past the top he unfolds and the air spreads him
//   REACH    the last quarter second: legs down and forward to take the ground, the front one first
// Where he is between them comes ONLY from how fast he goes up or down and how far the ground is: no timers and no camera, so a charged jump, a hop and a
// fall off a roof all fit by themselves, and another player's screen can draw exactly the same jump. Every angle goes through a spring, the back leg a little
// later than the front one: nothing arrives at the same time (overlap), nothing ever stops dead.
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Space } from '@babylonjs/core/Maths/math.axis';
import { beatDt } from './beat.js';

// hip: + forward, knee: how far it bends, toe: how far it points (degrees). [front leg, back leg]. chest: + forward
export const AIR = {
  stand: { stretch: { hip: [-6, -18], knee: [5, 14], toe: [40, 46], chest: -7 }, gather: { hip: [122, 84], knee: [138, 126], toe: [14, 34], chest: 34 },
    open: { hip: [46, 4], knee: [58, 46], toe: [18, 36], chest: 6 }, reach: { hip: [32, 10], knee: [24, 30], toe: [2, 12], chest: 14 } },
  run: { stretch: { hip: [84, -36], knee: [92, 12], toe: [6, 50], chest: 2 }, gather: { hip: [80, -30], knee: [84, 88], toe: [10, 42], chest: 16 },
    open: { hip: [50, -16], knee: [34, 74], toe: [8, 34], chest: 3 }, reach: { hip: [36, -6], knee: [14, 62], toe: [-6, 26], chest: 12 } },
  // THE FLASH STEP: one long lunge, the back leg left behind by the speed (his legs used to jog on under a folded body)
  // (0.110 gathered, not split: the front knee up under the chest, the back leg just leaving)
  dash: { hip: [82, -14], knee: [104, 62], toe: [10, 46], chest: 40 },
  // nothing is ever held: added while he rises, taken away while he sinks (at 4 m/s up or down), so the legs scissor and the chest rolls over the top
  drift: { stand: { hip: [10, 16], knee: [-14, 8], toe: [0, 6], chest: -12 }, run: { hip: [14, -10], knee: [10, -24], toe: [0, 6], chest: -12 } },
  half: [.036, .055],        // (s) how quickly the front and the back leg answer
  // 0.127 THE LEGS WORK. He climbs through the air: the two legs slowly change places (hip, degrees), the knee folding as its leg comes through. How far round he is comes from how
  // much speed gravity has taken off him so far (one full change per `turn` m/s), so it needs no timer. Over in time for the landing
  climb: { stand: { hip: 13, knee: 16 }, run: { hip: 34, knee: 34 }, turn: 11 },
  spread: 5,                 // (deg) knees a little apart
};
AIR.stand.dash = AIR.run.dash = AIR.dash;
const PH = ['stretch', 'gather', 'open', 'reach', 'dash'], RAD = Math.PI / 180, cl = x => x < 0 ? 0 : x > 1 ? 1 : x, sm = x => { x = cl(x); return x * x * (3 - 2 * x); };

export function makeAir(scene, ch) {
  const nd = n => ch.nodes[n + '_' + ch.tag], pelvis = nd('pelvis'), neck = nd('neck_01'), legs = { l: ['thigh_l', 'calf_l', 'foot_l', 'ball_l'].map(nd), r: ['thigh_r', 'calf_r', 'foot_r', 'ball_r'].map(nd) };
  if (![...legs.l, ...legs.r].every(Boolean)) return null;
  // set by the player each frame: on, vy (m/s), v0 (the speed he left the ground with), h (m to the ground), leap (0 standing .. 1 running), side (> 0: right leg in front)
  const A = { on: false, vy: 0, v0: 0, h: 9, leap: 0, side: 1, k: 0, free: 1, fe: 1, w: { stretch: 0, gather: 1, open: 0, reach: 0, dash: 0 }, dash: false, chest: 0, lp: 0 };
  const ang = [0, 1].map(() => ['hip', 'knee', 'toe'].map(() => ({ x: 0, v: 0 }))), chest = { x: 0, v: 0 };
  const inv = new Matrix(), a = new Vector3(), b = new Vector3(), F = new Vector3(), R = new Vector3(), D = new Vector3(), q = new Quaternion(), one = Quaternion.Identity();
  const refresh = x => { const c = []; while (x) { c.unshift(x); x = x.parent; } for (const y of c) y.computeWorldMatrix(true); };
  const spring = (s, to, half, dt) => { const y = 2 * Math.LN2 / half, j0 = s.x - to, j1 = s.v + j0 * y, e = Math.exp(-y * dt); s.x = e * (j0 + j1 * dt) + to; s.v = e * (s.v - j1 * y * dt); };
  // turn `bone` so its child lies along world direction D, by weight w
  const point = (bone, child, w) => { bone.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(D, inv, a); a.normalize(); child.position.rotateByQuaternionToRef(bone.rotationQuaternion, b); b.normalize();
    Quaternion.FromUnitVectorsToRef(b, a, q); if (w < .999) Quaternion.SlerpToRef(one, q, w, q); q.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion); refresh(child); };
  // a direction in his own upright plane: 0 = straight down, + = forward
  const dir = (deg, out) => { const t = deg * RAD, o = out * RAD; D.copyFrom(F).scaleInPlace(Math.sin(t)); D.y -= Math.cos(t); D.addInPlace(R.scale(Math.sin(o))); D.normalize(); };
  let fresh = true;
  A.phase = () => { const up = A.v0 > 2 ? A.vy / A.v0 : 0, tl = A.vy < -.5 ? A.h / -A.vy : 9, w = A.w;
    w.dash = 0; if (A.dash) { w.stretch = w.gather = w.open = w.reach = 0; w.dash = 1; return w; }
    w.reach = sm(1 - (tl - .05) / .2); w.stretch = sm((up - .5) / .36) * (1 - w.reach); w.open = sm((-A.vy - 1.5) / 6) * (1 - w.reach); w.gather = Math.max(0, 1 - w.reach - w.stretch - w.open); return w; };
  scene.onAfterAnimationsObservable.add(() => {
    if (ch.beat?.skip) return; const dt = beatDt(ch, scene) * (scene.animationTimeScale ?? 1);
    // (into a glide or a flight he unfolds; on the ground his legs are his again at once)
    A.k += ((A.on ? 1 : 0) - A.k) * (1 - Math.exp(-dt / (A.on ? (A.dash ? .02 : .035) : A.h > .5 ? .15 : .06)));
    if (A.k < .004) { A.k = 0; fresh = true; A.chest = 0; return; }
    if (A.on) { A.phase(); A.lp = A.leap; }
    const m = ch.root.getWorldMatrix(); Vector3.TransformNormalToRef(Vector3.Forward(), m, F); F.y = 0; F.normalize(); Vector3.TransformNormalToRef(Vector3.Right(), m, R); R.y = 0; R.normalize();
    const S = AIR.stand, N = AIR.run, L = A.lp, mix = (key, i) => { let s = 0; for (const p of PH) { const x = i < 0 ? S[p][key] : S[p][key][i], y = i < 0 ? N[p][key] : N[p][key][i]; s += A.w[p] * (x + (y - x) * L); }
      const x = i < 0 ? AIR.drift.stand[key] : AIR.drift.stand[key][i], y = i < 0 ? AIR.drift.run[key] : AIR.drift.run[key][i]; return s + (x + (y - x) * L) * Math.max(-1, Math.min(1, A.vy / 4)) * (A.w.gather + .5 * A.w.open); };
    { const c = mix('chest', -1); if (fresh) { chest.x = 0; chest.v = 0; } spring(chest, c, .06, dt); A.chest = chest.x * RAD * A.k;
      // the trunk as one mass, from the hips up (the clip's own hips tipped back, as if he sat down). Gun up: the arms own the trunk, so it is left alone
      A.fe += (A.free - A.fe) * (1 - Math.exp(-dt / .05)); const w = A.k * A.fe;
      if (w > .01 && pelvis && neck) { refresh(neck); neck.getAbsolutePosition().subtractToRef(pelvis.getAbsolutePosition(), a); const now = Math.atan2(Vector3.Dot(a, F), a.y), d = Math.max(-1, Math.min(1, chest.x * RAD - now)) * w;
        pelvis.rotate(R, d, Space.WORLD); refresh(neck); } }
    const K = AIR.climb, turn = Math.PI * 2 * Math.max(0, A.v0 - A.vy) / K.turn, live = (1 - A.w.reach) * (1 - A.w.dash) * (1 - A.w.stretch);
    const work = (key, i) => { const a = K.stand[key] + (K.run[key] - K.stand[key]) * L, u = turn + (i ? 0 : Math.PI); return live * a * (key === 'hip' ? Math.sin(u) : Math.max(0, Math.cos(u))); };      // (the front leg goes back first; a knee folds while its leg is on the way forward)
    for (const i of [0, 1]) { const sd = (A.side > 0) === (i === 0) ? 'r' : 'l', [hip, knee, foot, ball] = legs[sd], out = sd === 'r' ? 1 : -1;
      ['hip', 'knee', 'toe'].forEach((key, j) => { const s = ang[i][j], to = mix(key, i) + (j < 2 ? work(key, i) : 0); if (fresh) { s.x = S.stretch[key][i] + (N.stretch[key][i] - S.stretch[key][i]) * L; s.v = 0; } spring(s, to, AIR.half[i] * (1 + .25 * j) * (A.w.dash ? .6 : 1), dt); });   // (hip, then knee, then foot: a whip)
      const h = ang[i][0].x, n = Math.max(2, ang[i][1].x), t = ang[i][2].x;
      refresh(hip); dir(h, out * AIR.spread); point(hip, knee, A.k); dir(h - n, out * AIR.spread * .3); point(knee, foot, A.k); dir(h - n + 90 - t, out * 8); point(foot, ball, A.k); }
    fresh = false;
  });
  return A;
}
