// ANATOMY (0.52): the two things a real arm does that a skeleton with one bone per segment can't, added on top of the finished pose.
// Runs last for every character (world/limbs.js calls it after the hands), and always gives the hand back EXACTLY where it was, so
// the aim, the gun grip and every arm pose made before keep their place. Only the shoulder and forearm in between change.
//
// 1. SHOULDER RHYTHM (scapulohumeral rhythm). A real arm never lifts from a fixed shoulder: past ~30 deg the shoulder blade and
//    collar bone turn with it, about 1 deg for every 2 at the arm (Inman 1944; any physio text). Without it, an arm raised over the
//    head pivots on one point and the skin there folds: the "arm snapping off the joint" look. Here the collar bone turns toward the
//    upper arm by a share of the arm's lift beyond rest (up to ~26 deg: arms overhead = a real shrug; arms out front for the gun =
//    shoulders a little forward, the isosceles push; arms swept back = shoulders drawn back). Then the arm is solved again (2-bone IK)
//    to the same hand, elbow on the same side.
// 2. FOREARM TWIST. Turning the hand palm up or down is done along the whole forearm (the radius rolls round the ulna), not at the
//    wrist. With no twist bone all of it landed on the wrist ring, which pinches flat like a sweet wrapper ("candy wrapper", the best
//    known linear-blend-skinning fault). Half the hand's roll is moved into the forearm, which every game rig without twist bones does.
//
// Cost: a few matrix sums per arm per frame, only for characters close enough to see (the hero, near troopers).
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Space } from '@babylonjs/core/Maths/math.axis';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const RHYTHM = { from: 1.25, share: .5, max: .55 };   // lift (rad, arm from hanging) where the collar bone joins in; its share; its limit (0.52: from ~70 deg, so the aim keeps a quiet shoulder and an arm overhead gets the full shrug)
export const TWIST = { share: .5, max: 2.2 };               // share of the hand's roll the forearm takes; rolls beyond this (rad) are left alone

const SM = new Matrix(), SM2 = new Matrix(), SS = new Vector3(), ST = new Vector3(), SQ = new Quaternion(), SQ2 = new Quaternion();

export class Anatomy {
  constructor(limbs) {
    this.L = limbs; const ch = limbs.ch, n = b => ch.nodes[b + '_' + ch.tag];
    this.down = [n('neck_01'), n('spine_02')];
    this.on = { rhythm: true, twist: true };   // (tests switch each off to compare)
    this.side = {};
    const sk = ch.meshes.find(m => m.skeleton)?.skeleton;
    for (const s of ['l', 'r']) {
      const [up, lo, ha] = limbs.arm[s].map(a => a.node), clav = n('clavicle_' + s);
      // the hand's rest turn (bind pose, local): twist is measured from here, where the wrist skin is untwisted
      const bone = sk?.bones.find(b => b._linkedTransformNode === ha), rest = new Quaternion();
      if (bone) bone.getRestPose().decompose(SS, rest, ST); else rest.copyFrom(ha.rotationQuaternion || Quaternion.Identity());
      // axes: the forearm's own long axis (toward the wrist) and the hand's (toward the middle knuckle), each in its own local space
      const fore = ha.position.clone().normalize(), mid = limbs.hands[s]?.j?.middle?.[0], hand = mid ? mid.position.clone().normalize() : new Vector3(0, 1, 0);
      this.side[s] = { clav, up, lo, ha, rest, fore, hand, sign: 0, keep: new Matrix() };
    }
    this.stats = { rhythm: 0, twist: 0 };   // last frame's biggest collar-bone turn and forearm roll (rad), for tests
  }
  apply() {
    let rh = 0, tw = 0;
    for (const s of ['l', 'r']) { const a = this.side[s]; if (!a.clav || !a.ha?.rotationQuaternion || !a.lo?.rotationQuaternion) continue;
      if (this.on.rhythm) rh = Math.max(rh, this.rhythm(a));
      if (this.on.twist) tw = Math.max(tw, Math.abs(this.twist(a))); }
    this.stats.rhythm = rh; this.stats.twist = tw;
  }
  // put the hand back to the world transform it had (its parent moved)
  restore(a) { const p = a.ha.parent; p.computeWorldMatrix(true); p.getWorldMatrix().invertToRef(SM); a.keep.multiplyToRef(SM, SM2);
    SM2.decompose(SS, SQ, ST); if (Number.isFinite(SQ.w + SQ.x + SQ.y + SQ.z)) a.ha.rotationQuaternion.copyFrom(SQ); a.ha.computeWorldMatrix(true); }

  rhythm(a) {
    const L = this.L; L.refresh(a.ha);
    const S0 = a.up.getAbsolutePosition().clone(), E0 = a.lo.getAbsolutePosition().clone(), H0 = a.ha.getAbsolutePosition().clone(), C = a.clav.getAbsolutePosition();
    const down = this.down[1].getAbsolutePosition().subtract(this.down[0].getAbsolutePosition()); if (down.lengthSquared() < 1e-8) return 0; down.normalize();
    const u = E0.subtract(S0); if (u.lengthSquared() < 1e-8) return 0; u.normalize();
    const lift = Math.acos(clamp(Vector3.Dot(u, down), -1, 1));
    // (eased over ~1/20 s like the twist: when the pose itself snaps an arm up or down, the shoulder follows it a beat later instead of
    //  adding its own snap on top)
    const dt = Math.min(.05, L.scene.getEngine().getDeltaTime() / 1000), goal = clamp((lift - RHYTHM.from) * RHYTHM.share, 0, RHYTHM.max) * (1 - .75 * clamp(L.ch.style?.ads || 0));   // (aiming down the sights the shoulders stay quiet: the gun's hold is tuned for it)
    a.ck = a.ck == null ? goal : a.ck + (goal - a.ck) * (1 - Math.exp(-dt / .05));
    let c = a.ck; if (c < .004) return 0;
    const cd = S0.subtract(C); if (cd.lengthSquared() < 1e-8) return 0; cd.normalize();
    const axis = Vector3.Cross(cd, u), sn = axis.length(); if (sn < 1e-3) return 0; axis.scaleInPlace(1 / sn);
    c = Math.min(c, Math.atan2(sn, Vector3.Dot(cd, u)) * .8);   // (never past the arm itself)
    a.keep.copyFrom(a.ha.getWorldMatrix());
    // the collar bone turns; the upper arm turns back by the same amount, so the whole arm keeps its direction and only moves with the
    // shoulder (a few cm); then two small turns (shoulder, elbow) put the hand back on its spot. Small turns can't flip the elbow: an
    // arm that the pose had straight stays straight, a bent one keeps its elbow on the same side.
    a.clav.rotate(axis, c, Space.WORLD); a.up.rotate(axis, -c, Space.WORLD); L.refresh(a.ha);
    // then the arm is solved again (2-bone IK) to the same hand. It starts from almost the answer, so the turns are small; the elbow goes
    // the way it already pointed, or, for an arm the pose had dead straight (no 'way'), out to the side, away from the body
    const S1 = a.up.getAbsolutePosition(), E1 = a.lo.getAbsolutePosition(), toH = H0.subtract(S1), dl = toH.length();
    if (dl > 1e-4) { toH.scaleInPlace(1 / dl); const pole = E1.subtract(S1); pole.subtractInPlace(toH.scale(Vector3.Dot(pole, toH)));
      // (0.85 handed over smoothly as the arm straightens, not at one threshold: that threshold swung the forearm ~40 deg in a single frame)
      const bend = pole.length() / Vector3.Distance(S1, E1), str = clamp((.22 - bend) / .16); if (str > 0) { const out = cd.subtract(toH.scale(Vector3.Dot(cd, toH))), ol = out.length(); if (ol > 1e-3) pole.addInPlace(out.scale(str * str * .22 * Vector3.Distance(S1, E1) / ol)); }
      if (pole.lengthSquared() > 1e-8) L.reachFrom(a.up, a.lo, a.ha, H0, pole.normalize(), 1, .9999); }
    this.restore(a); return c;
  }
  // the hand's roll about its own long axis, from its rest turn (rad, -PI..PI)
  roll(a) { Quaternion.InverseToRef(a.rest, SQ2); SQ2.multiplyToRef(a.ha.rotationQuaternion, SQ2); if (SQ2.w < 0) SQ2.scaleInPlace(-1);
    const h = a.hand, p = SQ2.x * h.x + SQ2.y * h.y + SQ2.z * h.z; return 2 * Math.atan2(p, SQ2.w); }
  twist(a) {
    const t = this.roll(a); if (Math.abs(t) > TWIST.max + .3) { a.tk = 0; return 0; }
    this.L.refresh(a.ha); a.keep.copyFrom(a.ha.getWorldMatrix());
    const fade = clamp((TWIST.max - Math.abs(t)) / .5);   // (eased off toward the limit: no jump where it stops)
    // (the share is eased over ~1/20 s: a hand that snaps round (a gun coming down) doesn't snap the forearm with it; the hand itself is
    //  always exactly where its pose put it, only the skin's share of the roll follows a beat behind)
    const dt = Math.min(.05, this.L.scene.getEngine().getDeltaTime() / 1000), goal = t * TWIST.share * fade;
    a.tk = a.tk == null ? goal : a.tk + (goal - a.tk) * (1 - Math.exp(-dt / .05));
    const k = a.tk * (a.sign || 1);
    a.lo.rotate(a.fore, k, Space.LOCAL); a.lo.computeWorldMatrix(true); this.restore(a);
    if (!a.sign) {   // (first time: check the forearm turned the right way round for this rig's mirror; keep the answer)
      const t2 = this.roll(a);
      if (Math.abs(t2) > Math.abs(t)) { a.lo.rotate(a.fore, -2 * k, Space.LOCAL); a.lo.computeWorldMatrix(true); this.restore(a); a.sign = -1; } else a.sign = 1;
    }
    return a.tk;
  }
}
