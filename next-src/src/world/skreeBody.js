// HOW SKREE MOVES WHEN NO RECORDED MOVE EXISTS: folding his wings, flying, diving, striking, rearing up.
// Nothing here is a clip. Every frame his bones are worked out from a handful of plain numbers (WANT below), and each number eases to its new
// value, so any move flows into any other. What real birds do, and what we copy:
//   - the hand of the wing lags behind the arm, so the beat runs outward like a wave
//   - on the way up the wing half closes (less air to push), on the way down it opens flat
//   - in a stoop (a falcon's dive) the wings pull in to an M; the faster, the tighter
//   - the head stays level and looks where he's going, whatever the body does
//   - he GALLOPS on the air. A cheetah at full speed goes back and forth between two shapes: STRETCHED (back long, forelegs reaching, hind legs
//     thrown out behind) and GATHERED (back curled, all four legs together under him). (Hildebrand 1959; Kamimura 2021, Scientific Reports)
//     Here the stretch comes with the downbeat of the wings and the gather with the upbeat, so legs, back and wings are one effort
//   const body = makeBody(skree);  body.go('soar');  body.tick(dt, { turn, climb }) after the clips have run
// Want to change a pose? POSES is the only place with numbers. Angles in degrees.
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';

// air: 0 standing (clips move the legs), 1 flying.   fold: 0 open wing, 1 closed on his back.   beat: size of the wing beat, rate: beats per second
// up: how high the wings are held.   sweep: wings back.   elbow: how bent (the M).   tip: wingtips up (+) or down (-).   aoa: wing tilted to brake
// legs: tuck | claws | reach (landing), 0..1 each.   rear: up on his hind legs.   neck: head down (-) up (+).   tail: up (+)   arch: back bent.   gallop: how much of his whole body runs on the air, 0..1
const ZERO = { air: 0, fold: 0, beat: 0, rate: 1, up: 8, sweep: 0, elbow: 0, tip: 6, aoa: 0, tuck: 0, claws: 0, reach: 0, rear: 0, neck: 0, tail: 0, arch: 0, jaw: 0, gallop: 0 };
export const POSES = {
  stand:  { fold: 1 },                                                                              // wings closed, recorded clips do the rest
  open:   { fold: 0, up: 34, tip: 14, elbow: 12 },                                                    // standing, wings half up (the roar)
  soar:   { air: 1, gallop: 0.22, beat: 5, rate: .42, up: 9, tip: 13, sweep: 2, elbow: 6, tuck: 1, tail: 4 },       // held wide on the air, fingers up at the tips
  fly:    { air: 1, gallop: 1, beat: 36, rate: 1.0, up: 10, tip: 4, elbow: 8, tuck: 1, arch: 1 },               // strong slow beats
  climb:  { air: 1, gallop: 1, beat: 46, rate: 1.5, up: 12, tip: 2, elbow: 8, tuck: .8, aoa: 8, neck: 8, arch: 1 },
  bank:   { air: 1, gallop: 0.45, beat: 3, rate: .4, up: 7, tip: 18, sweep: 6, elbow: 10, tuck: 1, tail: 8 },
  dive:   { air: 1, gallop: 0.1, beat: 0, up: 12, sweep: 26, elbow: 58, tip: -6, tuck: 1, neck: 2, tail: 0 },      // the stoop
  speed:  { air: 1, gallop: 1, beat: 20, rate: 1.9, up: 4, sweep: 20, elbow: 32, tip: 2, tuck: 1, neck: -2 },    // short fast beats, wings swept
  strike: { air: 1, beat: 6, rate: 1.4, up: 44, sweep: -6, elbow: 14, tip: 16, aoa: 34, claws: 1, neck: -14, tail: -26, jaw: 1 },   // wings thrown up and back, claws first
  brake:  { air: 1, gallop: 0.25, beat: 30, rate: 1.6, up: 26, tip: 10, aoa: 26, reach: 1, tail: -18, neck: -6 },   // landing
  rear:   { fold: 0, rear: 1, beat: 14, rate: 1.1, up: 40, tip: 14, elbow: 16, sweep: 8, neck: -10, jaw: .8 },
};
const EASE = { air: 3.2, fold: 3.4, beat: 3, rate: 3, up: 3.6, sweep: 4, elbow: 4.2, tip: 4, aoa: 4.5, tuck: 3.5, claws: 6, reach: 4, rear: 3.6, neck: 4, tail: 3, arch: 3, jaw: 8, gallop: 3 };   // how quickly each number gets there (higher = quicker)

const D = Math.PI / 180, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), rot = (ax, deg) => Quaternion.RotationAxis(ax, deg * D);
const mul = (...q) => q.reduce((a, b) => a.multiply(b));                       // mul(a, b): do b first, then a
// the turn that takes the three directions (a1, b1, c1) to (a2, b2, c2)
const frame = (a, b, c) => Matrix.FromValues(a.x, a.y, a.z, 0, b.x, b.y, b.z, 0, c.x, c.y, c.z, 0, 0, 0, 0, 1);
const turnTo = (f1, f2) => Quaternion.FromRotationMatrix(Matrix.Transpose(f1).multiply(f2));
const mirror = q => new Quaternion(q.x, -q.y, -q.z, q.w);                      // the same turn for the right-hand side

// move o[k] to `to` like a well damped spring: starts softly, never overshoots, and gives the same result at any frame rate. v remembers its speed
export function glide(o, v, k, to, w, dt) { const x = o[k] - to, s = v[k] || 0, e = Math.exp(-w * dt), q = (s + w * x) * dt; o[k] = to + (x + q) * e; v[k] = (s - w * q) * e; }

export function makeBody(skree) {
  const all = skree.root.getDescendants(), node = n => all.find(x => x.name === n), now = { ...ZERO, fold: 1 }, want = { ...ZERO, fold: 1 }, B = {};
  for (const n of ['Hips', 'Spine', 'Chest', 'Neck1', 'Neck2', 'Head', 'Jaw', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6']) B[n] = node(n);
  for (const s of 'LR') for (const n of ['Wing_Arm', 'Wing_Fore', 'Wing_Hand', 'Front_Upper', 'Front_Lower', 'Front_Pastern', 'Front_Paw', 'Hind_Upper', 'Hind_Lower', 'Hind_Pastern', 'Hind_Paw']) B[n + s] = node(n + '_' + s);
  // the left wing as it was modelled: along the bone, towards the trailing edge, and the top of it
  const along = B.Wing_ForeL.position.clone().normalize(), up0 = Vector3.Cross(new Vector3(0, -.1, -1), along).normalize(); if (up0.y < 0) up0.scaleInPlace(-1);
  const back0 = Vector3.Cross(along, up0).normalize(); if (back0.z > 0) back0.scaleInPlace(-1);
  const own = frame(along, back0, up0), flat = turnTo(own, frame(X, new Vector3(0, 0, -1), Y));           // flat = straight out to the side
  const bendSign = Vector3.Dot(Vector3.Cross(up0, along), back0) > 0 ? 1 : -1, bend = d => rot(up0, d * bendSign), liftSign = Vector3.Dot(Vector3.Cross(back0, along), up0) > 0 ? 1 : -1, lift = d => rot(back0, d * liftSign);
  const fa = new Vector3(.17, .40, -.90).normalize(), fb = new Vector3(.22, -.88, -.42); fb.subtractInPlace(fa.scale(Vector3.Dot(fb, fa))).normalize(); const fn = Vector3.Cross(fa, fb);      // (the third direction must follow from the first two, or the wing gets squashed)
  const shut = turnTo(own, frame(fa, fb, fn));                                                // shut = the arm points up and back, feathers hang down along his flank

  // folding: a fixed half-way pose between open and shut. Without it the wing could flip to the other way round for one frame
  const like = (q, ref) => Quaternion.Dot(q, ref) < 0 ? q.scale(-1) : q, half = Quaternion.Slerp(like(mul(rot(Z, 30), rot(Y, 40), flat), shut), shut, .5), shutH = like(shut, half);
  const foldTo = (open, k) => k < .0005 ? open : Quaternion.Slerp(Quaternion.Slerp(like(open, half), half, k), Quaternion.Slerp(half, shutH, k), k);
  let phase = 0, t = 0; const Q = new Quaternion(), ease = { turn: 0, climb: 0 }, vel = {}, easeV = {};
  const put = (n, q, k) => { const b = B[n]; if (!b || k <= .001) return; Quaternion.SlerpToRef(b.rotationQuaternion, q, k, b.rotationQuaternion); };       // k = how much of this pose, over whatever the clip did
  const add = (n, q, k = 1) => { const b = B[n]; if (k > .001) b.rotationQuaternion.multiplyToRef(Quaternion.SlerpToRef(Quaternion.Identity(), q, k, Q) || Q, b.rotationQuaternion); };
  const me = { now, want, phase: 0, rock: 0, pose: 'stand' };
  me.go = (name, more) => { me.pose = name; Object.assign(want, ZERO, POSES[name], more); };
  me.snap = () => { Object.assign(now, want); for (const k in vel) vel[k] = 0; };
  // turn: -1 (hard right) .. 1 (hard left).  climb: -1 (straight down) .. 1 (straight up)
  me.tick = (dt, { turn = 0, climb = 0 } = {}) => {
    t += dt; for (const k in now) glide(now, vel, k, want[k], EASE[k] * 1.7, dt); glide(ease, easeV, 'turn', turn, 7, dt); glide(ease, easeV, 'climb', climb, 7, dt);
    phase += dt * now.rate * Math.PI * 2; me.phase = phase; me.rock = 0; const n = now, a = n.air, s = Math.sin(phase), c = Math.cos(phase), rising = Math.max(0, c) ** 2, big = Math.min(1, n.beat / 30);

    // ---- WINGS. s = the arm's place in the beat, the hand follows a quarter of a beat later
    const flutter = Math.sin(t * 7.3) * .8 + Math.sin(t * 11.9) * .5, hand = Math.sin(phase - 1.15);
    for (const side of [1, -1]) {
      const T = ease.turn * side, fl = n.up + s * n.beat + T * -7, sw = n.sweep + rising * big * 9 + T * 5;                                                   // in a turn the inner wing drops and pulls back a little
      const spread = mul(rot(Z, fl), rot(Y, sw), rot(X, -n.aoa - c * n.beat * .28), flat), arm = foldTo(spread, n.fold);
      const fore = mul(bend(-n.elbow - rising * big * 26), lift(n.tip * .5 + hand * n.beat * .34)), foreShut = mul(bend(68), lift(2));
      const tip = mul(bend(n.elbow * 1.15 + rising * big * 34), lift(n.tip + hand * n.beat * .55 + flutter * a)), tipShut = mul(bend(10), lift(-4));
      const q = [arm, Quaternion.Slerp(fore, foreShut, n.fold), Quaternion.Slerp(tip, tipShut, n.fold)], S = side > 0 ? 'L' : 'R';
      ['Wing_Arm', 'Wing_Fore', 'Wing_Hand'].forEach((b, i) => B[b + S].rotationQuaternion.copyFrom(side > 0 ? q[i] : mirror(q[i])));
      const size = 1 - .40 * n.fold; B['Wing_Arm' + S].scaling.setAll(size); B['Wing_Hand' + S].scaling.setAll(1 - .16 * n.fold);                               // closed wings get smaller: his real feathers would slide under each other
    }

    // ---- BODY IN THE AIR
    if (a > .001) {
      // x runs 1 (stretched) .. -1 (gathered), a little ahead of the wings' lowest point. The left legs lead the right ones, as in a real gallop
      const G = n.gallop, at = o => Math.cos(phase - 3.9 - o), x = at(0), rush = at(-1.57); me.rock = G * (3.2 * at(.9)); const back = G * x;
      const dip = -c * n.beat * .10, turnQ = d => rot(Y, ease.turn * d);
      put('Hips', mul(turnQ(-4), rot(X, dip * .3 + n.arch * 2 + back * 15 - G * 2)), a); put('Spine', mul(turnQ(6), rot(X, -dip * .3 - back * 18 + G * 2)), a); put('Chest', mul(turnQ(8), rot(X, -dip * .3 - G * 12 * at(.35))), a);      // the back curls and stretches; the wave runs from hips to shoulders
      const nod = -n.neck - ease.climb * -14 + dip * .8 + G * 14 * at(.6);                                            // the neck pumps forward and back, the eyes stay level put('Neck1', mul(turnQ(9), rot(X, 10 + nod * .4)), a); put('Neck2', mul(turnQ(8), rot(X, 8 + nod * .3)), a); put('Head', mul(turnQ(10), rot(Z, ease.turn * 10), rot(X, -10 + nod * .4)), a);   // the head looks into the turn and stays level
      for (let i = 1; i < 7; i++) put('Tail' + i, mul(rot(Y, ease.turn * -7 + Math.sin(t * 1.7 - i * .6) * 2.5), rot(X, (i === 1 ? 46 : i < 4 ? 8 : -12) + n.tail * .5 + Math.sin(phase - i * .55) * n.beat * .10 + G * 9 * at(1.2 + i * .5))), a);          // streams out behind, a wave runs down it
      for (const S of 'LR') { const o = S === 'L' ? 1 : -1, sway = Math.sin(t * 2.1 + o) * 2; const k = n.claws, l = n.reach, mix = (tuck, claw, reach) => { const w = Math.max(0, 1 - k - l); return tuck * w + claw * k + reach * l; };
        // the run: g = forward (+1) or back (-1), sw = how fast the leg swings forward (it folds while it does, so it clears the ground that isn't there)
        const lead = o * .32, R = G * Math.max(0, 1 - k - l), f = at(lead), fs = Math.max(0, at(lead + 1.57)) ** 2, h = -at(lead - .25), hs = Math.max(0, -at(lead + 1.32)) ** 2, late = at(lead + .55), hlate = -at(lead + .30), run = (still, go) => still + (go - still) * R;
        put('Front_Upper' + S, mul(rot(Z, o * mix(2, 10, 4)), rot(X, run(mix(-38, -44, -44) + sway, -26 - f * 46))), a); put('Front_Lower' + S, rot(X, run(mix(96, -8, 8), 34 - late * 26 + fs * 46)), a); put('Front_Pastern' + S, rot(X, run(mix(38, -34, -10), 16 - late * 24 + fs * 30)), a); put('Front_Paw' + S, rot(X, run(mix(20, -38, -8), 14 - late * 26)), a);
        put('Hind_Upper' + S, mul(rot(Z, o * mix(2, 9, 4)), rot(X, run(mix(46, -30, -14) - sway, 14 - h * 48))), a); put('Hind_Lower' + S, rot(X, run(mix(-4, 22, 4), 14 + hlate * 20 + hs * 30)), a); put('Hind_Pastern' + S, rot(X, run(mix(26, -34, -6), 6 - hlate * 26 - hs * 16)), a); put('Hind_Paw' + S, rot(X, run(mix(44, -30, 4), 22 - hlate * 30)), a); }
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
