// THE RIDER: anyone who can ride, on anything that can be ridden. He knows nothing about griffins. A mount only has to offer:
//     mount = { q, motion, seat, pegs: [L, R], reins: [L, R], pat }      (q = which way it points; the others are empty points on its back or head)
// What riders really do, and what he does:
//   - HE MOVES FIRST. Eyes, then shoulders and rein, then weight, and only then does the beast turn (motion.ahead is what he asks for, motion.turn is what he gets)
//   - he steers with the inside rein back and out, and gives with the outside hand, so the head is never pulled two ways
//   - he shifts his weight to the inside and presses the inside foot down
//   - in a gallop he stands in the pegs and lets the beast move under him: knees and hips take the shocks, head and hands stay quiet
//   - he feels a burst coming and folds down onto the neck; it still throws him back; when the wings shut he makes himself as small as he can
//   - he goes low when it's fast, sits back to slow down, sinks when a dive pulls out and floats when it drops away
// GESTURES are small things on top (nudge, pat, brace...). Add your own to GESTURES: a length in seconds and what it changes.
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { glide, clamp, smooth, near, wander } from './spring.js';

const bell = (u, a, b) => smooth(u / a) * (1 - smooth((u - b) / (1 - b))), HIP = .93;                    // HIP: how high his hips are above his feet when he stands
export const RIDING = { lean: .10, twist: .26, pull: .30, give: .15, stand: .17, low: .95 };               // how far, in metres (or as a share): the knobs worth turning
export const GESTURES = {
  nudge: { time: .55, on: (r, u) => { const k = bell(u, .3, .45); r.hands -= .12 * k; r.reach += .12 * k; r.heels += k; r.rise += .05 * k; } },                                   // both heels and a flick of the reins: faster
  pat:   { time: 2.0, on: (r, u) => { const k = bell(u, .22, .78); r.pat = k; r.beat = Math.max(0, Math.sin(u * Math.PI * 7)) * k; r.fold += .35 * k; } },                          // a hand on his neck: well done
  brace: { time: 1.1, on: (r, u) => { const k = bell(u, .2, .5); r.rise += .08 * k; r.fold -= .30 * k; r.hands += .10 * k; r.reach += .10 * k; } },                               // stands and leans back: hold on
  tap:   { time: .7, on: (r, u) => { r.tap = bell(u, .3, .6); r.fold += .15 * r.tap; } },                                                                                         // a hand on the console
  look:  { time: 1.8, on: (r, u) => { r.glance = bell(u, .2, .75); } },                                                                                                       // a look over the shoulder
};

export class Rider {
  constructor(hero) { this.hero = hero; this.mount = null; this.t = 0; this.v = {}; this.steer = 0; this.weight = 0; this.fast = 0; this.sink = 0; this.sit = 0; this.climb = 0; this.gesture = null; this.hand = [new Vector3(), new Vector3()]; this.tension = [0, 0]; this.k = 1; this.tmp = new Matrix(); this.nextIdle = 6;
    hero.root.rotationQuaternion = Quaternion.Identity(); }
  bone(n) { const m = this.names || (this.names = new Map(Object.values(this.hero.nodes).map(x => [x.name.replace(/_c\d+$/, ''), x]))); return m.get(n); }
  ride(mount) { this.mount = mount; this.k = 1; return this; }
  do(name) { if (GESTURES[name]) this.gesture = { ...GESTURES[name], name, u: 0 }; }

  // turn a bone so its child lies along `dir` (a direction in the world), as much as k
  point(b, c, dir, k = 1) { if (!b || !c) return; b.parent.computeWorldMatrix(true).invertToRef(this.tmp); const want = Vector3.TransformNormal(dir, this.tmp).normalize(), cur = c.position.applyRotationQuaternion(b.rotationQuaternion).normalize(), q = Quaternion.Identity(); Quaternion.FromUnitVectorsToRef(cur, want, q); (k < 1 ? Quaternion.Slerp(Quaternion.Identity(), q, k) : q).multiplyToRef(b.rotationQuaternion, b.rotationQuaternion); b.computeWorldMatrix(true); }
  // two bones and a goal: the elbow or knee goes towards `pole`
  reach(a, b, c, goal, pole, k) { const A = this.bone(a), B = this.bone(b), C = this.bone(c); if (!A || !B || !C) return; A.computeWorldMatrix(true); B.computeWorldMatrix(true); C.computeWorldMatrix(true); const p = A.getAbsolutePosition(), l1 = Vector3.Distance(p, B.getAbsolutePosition()), l2 = Vector3.Distance(B.getAbsolutePosition(), C.getAbsolutePosition()), d = goal.subtract(p), far = clamp(d.length(), Math.abs(l1 - l2) + .02, (l1 + l2) * .995); d.normalize();
    const side = pole.subtract(d.scale(Vector3.Dot(pole, d))).normalize(), x = (l1 * l1 - l2 * l2 + far * far) / (2 * far), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), mid = d.scale(x).addInPlace(side.scale(h)); this.point(A, B, mid, k); C.computeWorldMatrix(true); this.point(B, C, p.add(d.scale(far)).subtract(B.getAbsolutePosition()), k); }

  // one frame in the saddle. k = 0 not yet, 1 fully seated (the rescue blends him in)
  tick(dt, k = 1) { const { q, motion: m, seat, pegs, pat } = this.mount, V = this.v, root = this.hero.root; this.t += dt;
    glide(this, V, 'steer', m.ahead, 7, dt); glide(this, V, 'weight', m.turn * .65 + m.ahead * .35, 5, dt); glide(this, V, 'fast', clamp((m.speed - 26) / 40) * m.air, 3.6, dt); glide(this, V, 'sink', clamp(m.load - 1, -.8, 1.6), 9, dt); glide(this, V, 'climb', m.climb * m.air, 4, dt); glide(this, V, 'sit', m.gallop, 5, dt);
    // the numbers of this frame. Gestures may add to them. (left is +)
    const r = { rise: this.sit * (RIDING.stand + .045 * Math.sin(m.stride - 1.1)) + this.fast * .07 * (1 - m.slip) - this.sink * .06 - m.coil * .03, fold: .30 + m.coil * .55 + m.slip * .22 + this.fast * RIDING.low + this.climb * .35 + clamp(m.surge, -1, 1.6) * -.30 * (1 - m.slip * .5) + this.sit * .12, hands: 0, reach: 0, heels: 0, tap: 0, pat: 0, beat: 0, glance: 0 };
    if (this.gesture) { const g = this.gesture; g.u += dt / g.time; if (g.u >= 1) this.gesture = null; else g.on(r, g.u); } else if ((this.nextIdle -= dt) < 0) { this.nextIdle = 7 + Math.random() * 8; if (Math.abs(this.steer) < .15 && this.fast < .3 && m.air) this.do('look'); }
    const s = this.steer, w = this.weight, dir = (f, u, l) => new Vector3(-l, u, f).applyRotationQuaternion(q), at = (o, f, u, l) => o.add(dir(f, u, l)), S = seat.getAbsolutePosition();
    // HIPS: into the turn, up off the seat in a gallop, back when braking
    const tip = Quaternion.RotationAxis(Vector3.Forward(), w * .12), body = q.multiply(tip), hip = at(S, .05 * this.fast + .05 * this.sit + clamp(m.surge, -1, 1) * -.05, Math.max(-.02, r.rise), w * RIDING.lean);
    if (k >= 1) { root.position.copyFrom(hip.subtract(new Vector3(0, HIP, 0).applyRotationQuaternionInPlace(body))); root.rotationQuaternion.copyFrom(body); } root.computeWorldMatrix(true);
    // BACK: bends into the turn, shoulders turn with the pulling hand, head is there before everything else
    const spine = [['spine_01', 'spine_02', .8], ['spine_02', 'spine_03', 1], ['spine_03', 'neck_01', 1.05]]; for (const [a, b, g] of spine) this.point(this.bone(a), this.bone(b), dir(r.fold * g, 1 - .45 * this.fast, w * .17 + s * .06), k);
    this.turnTo(q, this.bone('spine_03'), this.bone('upperarm_l'), this.bone('upperarm_r'), s * RIDING.twist + r.glance * .5, k);
    const nk = this.bone('neck_01'), hd = this.bone('Head'); this.point(nk, hd, dir(.34 + .2 * this.fast - .1 * r.glance, 1, w * -.10), k); if (hd) { const up = Vector3.TransformNormal(dir(0, 1, 0), nk.computeWorldMatrix(true).invertToRef(this.tmp)).normalize(); hd.rotationQuaternion = Quaternion.RotationAxis(up, clamp(s * .75 + r.glance * .8 + wander(this.t * .5, 5) * .10, -1.1, 1.1) * k * this.flip(hd)).multiply(hd.rotationQuaternion); }
    // LEGS: feet on the pegs, inside foot pressed, knees out and forward. Heels go in for a nudge
    for (const [i, x, o] of [[0, 'l', 1], [1, 'r', -1]]) { const foot = at(pegs[i].getAbsolutePosition(), -.03 - r.heels * .08, .09, o * (.03 - r.heels * .05)); this.reach('thigh_' + x, 'calf_' + x, 'foot_' + x, foot, dir(1, .25, o * (.55 + Math.max(0, w * o) * .35)), k); this.point(this.bone('foot_' + x), this.bone('ball_' + x), dir(1, -.10 + r.heels * .2, o * .22), k); }
    // HANDS on the reins
    for (const [i, x, o] of [[0, 'l', 1], [1, 'r', -1]]) { const pull = Math.max(0, s * o), give = Math.max(0, -s * o); let h = at(S, .50 + .12 * this.fast + r.reach - pull * RIDING.pull + give * RIDING.give + clamp(m.surge, -1, 0) * .14, .33 + r.rise * .75 - .05 * this.fast + r.hands + pull * .05 - give * .03, o * (.13 + pull * .13));
      if (i === 1 && r.tap > 0) h = Vector3.Lerp(h, at(S, .70, .16, 0), r.tap);
      if (i === 1 && r.pat > 0) h = Vector3.Lerp(h, pat.getAbsolutePosition().add(dir(0, .06 + r.beat * .10, 0)), r.pat); this.reach('upperarm_' + x, 'lowerarm_' + x, 'hand_' + x, h, dir(-.35, -.9, o * .75), k); const hb = this.bone('hand_' + x); if (hb) { hb.computeWorldMatrix(true); this.hand[i].copyFrom(hb.getAbsolutePosition()); } this.tension[i] = clamp(.30 + pull * .9 + this.fast * .2 + clamp(-m.surge) * .5 - give * .35 - (i === 1 ? r.pat * .5 : 0)); }
    if (this.hero.limbs) this.hero.limbs.force = k > .6 ? { l: 'fist', r: r.pat > .4 ? 'open' : 'fist' } : null; }
  // turn a bone round the mount's up until the line between two points faces `yaw` (0 = square to the front, + = to the left)
  turnTo(q, b, left, right, yaw, k) { if (!b || !left || !right) return; const d = Vector3.TransformNormal(right.computeWorldMatrix(true).getTranslation().subtract(left.computeWorldMatrix(true).getTranslation()), Matrix.Identity()).applyRotationQuaternionInPlace(Quaternion.Inverse(q)), now = Math.atan2(d.z, d.x), up = Vector3.TransformNormal(new Vector3(0, 1, 0).applyRotationQuaternion(q), b.parent.computeWorldMatrix(true).invertToRef(this.tmp)).normalize();
    b.rotationQuaternion = Quaternion.RotationAxis(up, (yaw - now) * k * this.flip(b)).multiply(b.rotationQuaternion); for (const x of [b, left, right]) x.computeWorldMatrix(true); }
  // the model is mirrored inside, so a turn to the left can come out as a turn to the right: ask once per bone
  flip(b) { const f = this.flips || (this.flips = new Map()); if (!f.has(b)) f.set(b, b.parent.getWorldMatrix().determinant() < 0 ? 1 : -1); return f.get(b); }
}
