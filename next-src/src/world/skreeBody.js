// HOW SKREE MOVES WHEN NO RECORDED MOVE EXISTS: folding his wings, flying, diving, striking, rearing up.
// Nothing here is a clip. Every frame his bones are worked out from a handful of plain numbers (WANT below), and each number eases to its new
// value, so any move flows into any other. What real birds do, and what we copy:
//   - the hand of the wing lags behind the arm, so the beat runs outward like a wave
//   - on the way up the wing half closes (less air to push), on the way down it opens flat
//   - in a stoop (a falcon's dive) the wings pull in to an M; the faster, the tighter
//   - the head stays level and looks where he's going, whatever the body does
//   const body = makeBody(skree);  body.go('soar');  body.tick(dt, { turn, climb }) after the clips have run
// Want to change a pose? POSES is the only place with numbers. Angles in degrees.
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';

// air: 0 standing (clips move the legs), 1 flying.   fold: 0 open wing, 1 closed on his back.   beat: size of the wing beat, rate: beats per second
// up: how high the wings are held.   sweep: wings back.   elbow: how bent (the M).   tip: wingtips up (+) or down (-).   aoa: wing tilted to brake
// legs: tuck | claws | reach (landing), 0..1 each.   rear: up on his hind legs.   neck: head down (-) up (+).   tail: up (+)   arch: back bent
const ZERO = { air: 0, fold: 0, beat: 0, rate: 1, up: 8, sweep: 0, elbow: 0, tip: 6, aoa: 0, tuck: 0, claws: 0, reach: 0, rear: 0, neck: 0, tail: 0, arch: 0, jaw: 0, spread: 1 };
export const POSES = {
  stand:  { fold: 1 },                                                                              // wings closed, recorded clips do the rest
  open:   { fold: 0, up: 34, tip: 14, elbow: 12 },                                                    // standing, wings half up (the roar)
  soar:   { air: 1, beat: 4, rate: .35, up: 9, tip: 13, sweep: 2, elbow: 6, tuck: 1, tail: 4 },       // held wide on the air, fingers up at the tips
  fly:    { air: 1, beat: 36, rate: 1.05, up: 10, tip: 4, elbow: 8, tuck: 1, arch: 1 },               // strong slow beats
  climb:  { air: 1, beat: 46, rate: 1.5, up: 12, tip: 2, elbow: 8, tuck: .8, aoa: 8, neck: 8, arch: 1 },
  bank:   { air: 1, beat: 3, rate: .4, up: 7, tip: 18, sweep: 6, elbow: 10, tuck: 1, tail: 8 },
  dive:   { air: 1, beat: 0, up: 12, sweep: 26, elbow: 58, tip: -6, tuck: 1, neck: 2, tail: 0 },      // the stoop
  speed:  { air: 1, beat: 15, rate: 2.3, up: 4, sweep: 20, elbow: 32, tip: 2, tuck: 1, neck: -2 },    // short fast beats, wings swept
  strike: { air: 1, beat: 6, rate: 1.4, up: 44, sweep: -6, elbow: 14, tip: 16, aoa: 34, claws: 1, neck: -14, tail: -26, jaw: 1 },   // wings thrown up and back, claws first
  brake:  { air: 1, beat: 30, rate: 1.6, up: 26, tip: 10, aoa: 26, reach: 1, tail: -18, neck: -6 },   // landing
  rear:   { fold: 0, rear: 1, beat: 14, rate: 1.1, up: 40, tip: 14, elbow: 16, sweep: 8, neck: -10, jaw: .8 },
};
const EASE = { air: 3.2, fold: 3.4, beat: 3, rate: 3, up: 3.6, sweep: 4, elbow: 4.2, tip: 4, aoa: 4.5, tuck: 3.5, claws: 6, reach: 4, rear: 3.6, neck: 4, tail: 3, arch: 3, jaw: 8, spread: 3 };   // how quickly each number gets there (higher = quicker)

const D = Math.PI / 180, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), rot = (ax, deg) => Quaternion.RotationAxis(ax, deg * D);
const mul = (...q) => q.reduce((a, b) => a.multiply(b));                       // mul(a, b): do b first, then a
// the turn that takes the three directions (a1, b1, c1) to (a2, b2, c2)
const frame = (a, b, c) => Matrix.FromValues(a.x, a.y, a.z, 0, b.x, b.y, b.z, 0, c.x, c.y, c.z, 0, 0, 0, 0, 1);
const turnTo = (f1, f2) => Quaternion.FromRotationMatrix(Matrix.Transpose(f1).multiply(f2));
const mirror = q => new Quaternion(q.x, -q.y, -q.z, q.w);                      // the same turn for the right-hand side

export function makeBody(skree) {
  const all = skree.root.getDescendants(), node = n => all.find(x => x.name === n), now = { ...ZERO, fold: 1 }, want = { ...ZERO, fold: 1 }, B = {};
  for (const n of ['Hips', 'Spine', 'Chest', 'Neck1', 'Neck2', 'Head', 'Jaw', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6']) B[n] = node(n);
  for (const s of 'LR') for (const n of ['Wing_Arm', 'Wing_Fore', 'Wing_Hand', 'Front_Upper', 'Front_Lower', 'Front_Pastern', 'Front_Paw', 'Hind_Upper', 'Hind_Lower', 'Hind_Pastern', 'Hind_Paw']) B[n + s] = node(n + '_' + s);
  // the left wing as it was modelled: along the bone, towards the trailing edge, and the top of it
  const along = B.Wing_ForeL.position.clone().normalize(), up0 = Vector3.Cross(new Vector3(0, -.1, -1), along).normalize(); if (up0.y < 0) up0.scaleInPlace(-1);
  const back0 = Vector3.Cross(along, up0).normalize(); if (back0.z > 0) back0.scaleInPlace(-1);
  const own = frame(along, back0, up0), flat = turnTo(own, frame(X, new Vector3(0, 0, -1), Y));           // flat = straight out to the side
  const bendSign = Vector3.Dot(Vector3.Cross(up0, along), back0) > 0 ? 1 : -1, bend = d => rot(up0, d * bendSign), liftSign = Vector3.Dot(Vector3.Cross(back0, along), up0) > 0 ? 1 : -1, lift = d => rot(back0, d * liftSign);
  const fa = new Vector3(.22, .62, -.75).normalize(), fn = new Vector3(.97, .16, .12); fn.subtractInPlace(fa.scale(Vector3.Dot(fn, fa))).normalize(); let fb = Vector3.Cross(fa, fn); if (fb.y > 0) fb = fb.scale(-1);
  const shut = turnTo(own, frame(fa, fb.normalize(), fn));                                                // shut = arm up and back, wing flat against his side, feathers hanging back

  let phase = 0, t = 0; const Q = new Quaternion(), ease = { turn: 0, climb: 0 };
  const put = (n, q, k) => { const b = B[n]; if (!b || k <= .001) return; Quaternion.SlerpToRef(b.rotationQuaternion, q, k, b.rotationQuaternion); };       // k = how much of this pose, over whatever the clip did
  const add = (n, q, k = 1) => { const b = B[n]; if (k > .001) b.rotationQuaternion.multiplyToRef(Quaternion.SlerpToRef(Quaternion.Identity(), q, k, Q) || Q, b.rotationQuaternion); };
  const me = { now, want, phase: 0, pose: 'stand' };
  me.go = (name, more) => { me.pose = name; Object.assign(want, ZERO, POSES[name], more); };
  me.snap = () => Object.assign(now, want);
  // turn: -1 (hard right) .. 1 (hard left).  climb: -1 (straight down) .. 1 (straight up)
  me.tick = (dt, { turn = 0, climb = 0 } = {}) => {
    t += dt; for (const k in now) now[k] += (want[k] - now[k]) * (1 - Math.exp(-dt * EASE[k])); ease.turn += (turn - ease.turn) * (1 - Math.exp(-dt * 4)); ease.climb += (climb - ease.climb) * (1 - Math.exp(-dt * 4));
    phase += dt * now.rate * Math.PI * 2; me.phase = phase; const n = now, a = n.air, s = Math.sin(phase), c = Math.cos(phase), rising = Math.max(0, c), big = Math.min(1, n.beat / 30);

    // ---- WINGS. s = the arm's place in the beat, the hand follows a quarter of a beat later
    const flutter = Math.sin(t * 7.3) * .8 + Math.sin(t * 11.9) * .5, hand = Math.sin(phase - 1.15);
    for (const side of [1, -1]) {
      const T = ease.turn * side, fl = n.up + s * n.beat + T * -7, sw = n.sweep + rising * big * 9 + T * 5;                                                   // in a turn the inner wing drops and pulls back a little
      const spread = mul(rot(Z, fl), rot(Y, sw), rot(X, -n.aoa - c * n.beat * .28), flat), arm = Quaternion.Slerp(spread, shut, n.fold);
      const fore = mul(bend(-n.elbow - rising * big * 26), lift(n.tip * .5 + hand * n.beat * .34)), foreShut = mul(bend(68), lift(2));
      const tip = mul(bend(n.elbow * 1.15 + rising * big * 34), lift(n.tip + hand * n.beat * .55 + flutter * a)), tipShut = mul(bend(10), lift(-4));
      const q = [arm, Quaternion.Slerp(fore, foreShut, n.fold), Quaternion.Slerp(tip, tipShut, n.fold)], S = side > 0 ? 'L' : 'R';
      ['Wing_Arm', 'Wing_Fore', 'Wing_Hand'].forEach((b, i) => B[b + S].rotationQuaternion.copyFrom(side > 0 ? q[i] : mirror(q[i])));
      const size = 1 - .40 * n.fold; B['Wing_Arm' + S].scaling.setAll(size); B['Wing_Hand' + S].scaling.setAll(1 - .16 * n.fold);                               // closed wings get smaller: his real feathers would slide under each other
    }

    // ---- BODY IN THE AIR
    if (a > .001) {
      const dip = -c * n.beat * .10, turnQ = d => rot(Y, ease.turn * d);
      put('Hips', mul(turnQ(-4), rot(X, dip * .5 + n.arch * 2)), a); put('Spine', mul(turnQ(6), rot(X, -dip * .4)), a); put('Chest', mul(turnQ(8), rot(X, -dip * .5)), a);
      const nod = -n.neck - ease.climb * -14 + dip * .8; put('Neck1', mul(turnQ(9), rot(X, 10 + nod * .4)), a); put('Neck2', mul(turnQ(8), rot(X, 8 + nod * .3)), a); put('Head', mul(turnQ(10), rot(Z, ease.turn * 10), rot(X, -10 + nod * .4)), a);   // the head looks into the turn and stays level
      for (let i = 1; i < 7; i++) put('Tail' + i, mul(rot(Y, ease.turn * -7 + Math.sin(t * 1.7 - i * .6) * 2.5), rot(X, (i === 1 ? 46 : i < 4 ? 8 : -12) + n.tail * .5 + Math.sin(phase - i * .55) * n.beat * .10)), a);          // streams out behind, a wave runs down it
      for (const S of 'LR') { const o = S === 'L' ? 1 : -1, sway = Math.sin(t * 2.1 + o) * 2; const k = n.claws, l = n.reach, mix = (tuck, claw, reach) => { const w = Math.max(0, 1 - k - l); return tuck * w + claw * k + reach * l; };
        put('Front_Upper' + S, mul(rot(Z, o * mix(2, 10, 4)), rot(X, mix(-38, -44, -44) + sway)), a); put('Front_Lower' + S, rot(X, mix(96, -8, 8)), a); put('Front_Pastern' + S, rot(X, mix(38, -34, -10)), a); put('Front_Paw' + S, rot(X, mix(20, -38, -8)), a);
        put('Hind_Upper' + S, mul(rot(Z, o * mix(2, 9, 4)), rot(X, mix(46, -30, -14) - sway)), a); put('Hind_Lower' + S, rot(X, mix(-4, 22, 4)), a); put('Hind_Pastern' + S, rot(X, mix(26, -34, -6)), a); put('Hind_Paw' + S, rot(X, mix(44, -30, 4)), a); }
    }
    // ---- UP ON HIS HIND LEGS, like a horse. The hips turn, the hind legs turn back by the same amount so his feet stay put, the forelegs paw the air in turn
    if (n.rear > .001) {
      const r = n.rear, wob = Math.sin(t * 2.4) * 3, up = 52 + wob; put('Hips', rot(X, -up), r); put('Spine', rot(X, -6), r); put('Chest', rot(X, 4), r); put('Neck1', rot(X, 14), r); put('Neck2', rot(X, 14), r); put('Head', mul(rot(Y, Math.sin(t * 3.1) * 8), rot(X, 16)), r);
      for (const S of 'LR') { const o = S === 'L' ? 1 : -1, paw = Math.sin(t * 6.2 + (o > 0 ? 0 : Math.PI)); put('Hind_Upper' + S, mul(rot(Z, o * 5), rot(X, up - 14)), r); put('Hind_Lower' + S, rot(X, 6), r); put('Hind_Pastern' + S, rot(X, 6), r); put('Hind_Paw' + S, rot(X, 4), r);
        put('Front_Upper' + S, mul(rot(Z, o * 7), rot(X, -34 + paw * 22)), r); put('Front_Lower' + S, rot(X, 52 - paw * 34), r); put('Front_Pastern' + S, rot(X, 22 - paw * 14), r); put('Front_Paw' + S, rot(X, 18), r); }
      for (let i = 1; i < 7; i++) put('Tail' + i, rot(X, i === 1 ? 74 : i < 4 ? 6 : -10 + Math.sin(t * 5 - i) * 5), r);
    }
    if (n.jaw > .01) put('Jaw', rot(X, 26), Math.min(1, n.jaw * Math.max(a, n.rear)));
  };
  return me;
}
