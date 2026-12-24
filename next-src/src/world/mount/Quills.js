// QUILLS: what makes a wing soft. Every long feather has its own bone and its own spring. The wing pushes, the air pushes back, and the feather arrives a little late.
// For any winged beast: the model's file lists its quills ({ name, side, kind: 'finger' at the hand | 'broad' behind the arm, u: 0..1 along the wing, shaft, up, shut }).
//   const quills = new Quills(bones, list);   quills.tick(dt, wing)   wing(side) = { push(lag), rising, load, shut, spread, wind, jolt, ruffle, air (0..1, how much air there is), lift (degrees the wind raises them) }
// Three things a real feather does (birds: Tobalske 2007, J. Exp. Biology; owls: Bachmann 2007, Frontiers in Zoology):
//   BEND    on the way down the air bends the tips up. On the way up there is little to push against, so they trail and droop
//   TWIST   on the way up the fingers turn on their own shafts and let the air through, like a blind
//   SPREAD  wide open when she's slow (soaring, landing), closed when she's quick. When the wing shuts, they slide over each other
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { clamp, wander } from './spring.js';
export const FEEL = { bend: { finger: .92, broad: .40 }, droop: .42, twist: 34, spread: 13, stiff: { finger: 17, broad: 21 }, damp: .42, most: 52 };      // degrees, and how springy: lower damp = more swing

export class Quills {
  constructor(bones, list) { this.t = 0; this.all = list.map((q, i) => { const shaft = Vector3.FromArray(q.shaft), up = Vector3.FromArray(q.up); return { ...q, i, bone: bones.get(q.name), shaft, up, across: Vector3.Cross(shaft, up).normalize(), bend: 0, v: 0, fan: 0, turn: 0 }; }).filter(q => q.bone && (q.kind === 'finger' || q.kind === 'broad')); this.q = new Quaternion(); this.r = new Quaternion(); }
  tick(dt, wing) { this.t += dt; const W = { 1: wing(1), '-1': wing(-1) }, D = Math.PI / 180, steps = Math.ceil(dt / .012), h = dt / steps, soft = 1 - Math.exp(-dt * 9);
    for (const q of this.all) { const w = W[q.side], far = q.kind === 'finger' ? .55 + .45 * q.u : .5 * q.u, open = 1 - w.shut, out = q.kind === 'finger' ? .6 + .4 * q.u : .5 + .5 * q.u, push = w.push(.25 + 1.45 * far) * FEEL.bend[q.kind] * out * open;
      const buzz = Math.sin(this.t * (31 + q.i % 7 * 2.3) + q.i * 1.9) * w.wind * 1.6 * out + wander(this.t * 1.7, q.i * .37) * 2.2 * open * w.air + Math.sin(this.t * (4 + 7 * w.air) - q.u * 5 - q.i * .4) * w.air * w.shut * 2.6, fluff = w.ruffle * (9 + 7 * Math.sin(this.t * 34 + q.i * 2.4));
      const want = clamp((push > 0 ? push : push * FEEL.droop) + (w.load * 7 + w.jolt) * out * (.25 + .75 * open) + (w.lift || 0) * out + buzz + fluff, -22, FEEL.most), k = FEEL.stiff[q.kind] * (1.12 - .30 * q.u);
      for (let s = 0; s < steps; s++) { q.v += ((want - q.bend) * k * k - 2 * FEEL.damp * k * q.v) * h; q.bend += q.v * h; }
      const fan = q.kind === 'finger' ? -q.side * (q.u - .30) * FEEL.spread * w.spread * open + q.shut * (w.shut * .80 + w.rising * .16 * open) : 0, turn = q.kind === 'finger' ? w.rising * FEEL.twist * (.4 + .6 * q.u) * open * q.side : 0; q.fan += (fan - q.fan) * soft; q.turn += (turn - q.turn) * soft;
      Quaternion.RotationAxisToRef(q.up, q.fan * D, this.q); Quaternion.RotationAxisToRef(q.across, q.bend * D, this.r); this.q.multiplyToRef(this.r, this.q); if (Math.abs(q.turn) > .05) { Quaternion.RotationAxisToRef(q.shaft, q.turn * D, this.r); this.q.multiplyToRef(this.r, this.q); } q.bone.rotationQuaternion.copyFrom(this.q); } }
}
