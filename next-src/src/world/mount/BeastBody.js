// A BEAST'S BODY: what every great beast shares, whatever its shape. Make a new one like this:
//     class HenaBody extends BeastBody { constructor(hena, motion, mind) { super(hena.root, motion, mind, { zero, poses, ease, start, tail }); }  shape(dt) { ... } }
// What you get for free:
//   POSES    go('soar') eases every number of the old pose into the new one. No clip, no snap
//   put/add  set a bone, by how much, on top of whatever a recorded clip did
//   GAZE     neck and head look where the mind wants, shared between the joints, on top of any pose
//   TAIL     any number of joints; each follows the one before a little later, so one push at the root becomes a whip at the tip
// Order every frame:  mind.think -> body.tick -> the model's own tick -> rider.tick
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { glide, rot, mul, X, Y } from './spring.js';

export class BeastBody {
  constructor(root, motion, mind, { zero, poses, ease, start, tail = [], neck = ['Neck1', 'Neck2', 'Head'] }) {
    this.root = root; this.heave = 0; this.bones = new Map(root.getDescendants().map(n => [n.name, n])); this.motion = motion; this.mind = mind; this.zero = zero; this.poses = poses; this.easing = ease; this.neck = neck; this.tailBones = tail;
    this.now = { ...zero, ...poses[start] }; this.want = { ...this.now }; this.name = start; this.vel = {}; this.t = 0; this.phase = 0; this.rock = 0; this.effort = 1; this.shake = 0; this.chain = tail.map(() => ({ yaw: 0, pitch: 0 })); this.chainV = tail.map(() => ({})); }
  bone(n) { return this.bones.get(n); }
  go(name, more) { this.name = name; Object.assign(this.want, this.zero, this.poses[name], more); }
  snap() { Object.assign(this.now, this.want); this.vel = {}; }
  put(n, q, k = 1) { const b = this.bones.get(n); if (b && k > .001) Quaternion.SlerpToRef(b.rotationQuaternion, q, Math.min(1, k), b.rotationQuaternion); }
  add(n, q, k = 1) { const b = this.bones.get(n); if (b && k > .001) b.rotationQuaternion.copyFrom(b.rotationQuaternion.multiply(k < 1 ? Quaternion.Slerp(Quaternion.Identity(), q, k) : q)); }
  tick(dt) { this.t += dt; this.rock = 0; for (const k in this.now) glide(this.now, this.vel, k, this.want[k], this.easing[k] || 6, dt); this.shape(dt); this.gaze(); if (this.shake > .01) { this.shake *= Math.exp(-dt * 2.6); this.add(this.neck.at(-1), mul(rot(Y, Math.sin(this.t * 24) * 9 * this.shake), rot(X, Math.sin(this.t * 17) * 4 * this.shake))); } }                  // (shake = 1: he shakes his head)
  shape() {}                                                                                             // yours to write
  gaze() { const m = this.mind; if (!m) return; const share = [.24, .30, .46], free = (1 - .85 * (this.now.bow || 0)) * (1 - (this.now.curl || 0)); this.neck.forEach((n, i) => { const b = this.bones.get(n); if (b) b.rotationQuaternion.copyFrom(mul(rot(Y, m.yaw * share[i] * free), rot(X, -m.pitch * share[i] * free), b.rotationQuaternion)); }); }
  tail(dt, k, { yaw, pitch, base, curve, curl = 0, quick = 9 }) { this.tailBones.forEach((n, i) => { const c = this.chain[i], lead = i ? this.chain[i - 1] : { yaw, pitch }; glide(c, this.chainV[i], 'yaw', lead.yaw, quick - i * .8, dt); glide(c, this.chainV[i], 'pitch', lead.pitch, quick - i * .8, dt);
      this.put(n, mul(rot(Y, c.yaw * (.45 + i * .10) + curl * i * .3), rot(X, (i ? curve[i - 1] : base) + c.pitch * (i ? .55 : 1))), k); }); }
}
