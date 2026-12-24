// HACKLES: feathers (or fur, or spines) that show a mood. For any beast: the model's file lists them ({ name, kind, u: 0 at the head .. 1 at the far end, shaft, up }).
//   const h = new Hackles(bones, list);   h.tick(dt, { raise, puff, sleek, wind, shiver })   all 0..1
//     raise   up they go: anger, power, a fright. It starts at the head and runs down her back, row after row, and lies down the same way
//     puff    loose and round: warm, safe, half asleep. (A calm cockatoo ruffles its cheeks and nape: Bertin 2020, Behavioural Processes)
//     sleek   pressed flat: hunting, or flying fast
// Every feather hangs on its own spring, so none of them moves exactly like the next one.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { clamp, wander } from './spring.js';
// rest: how far it stands when nothing is the matter.
//                 degrees when raised, when puffed, when sleek; and when in the wave it moves (seconds after the head)
export const ZONE = { crown: { up: 64, puff: 7, flat: 7, late: 0 }, nape: { up: 60, puff: 13, flat: 9, late: .05 }, side: { rest: 16, up: 34, puff: 21, flat: 8, late: .10 }, throat: { up: 13, puff: 16, flat: 5, late: .14 }, ridge: { up: 62, puff: 9, flat: 4, late: .30 }, tuft: { up: 44, puff: 10, flat: 12, late: .62 } }, WAVE = .26;

export class Hackles {
  constructor(bones, list) { this.t = 0; this.past = []; this.all = list.map((q, i) => { const shaft = Vector3.FromArray(q.shaft), up = Vector3.FromArray(q.up); return { ...q, i, bone: bones.get(q.name), zone: ZONE[q.kind], across: Vector3.Cross(shaft, up).normalize(), a: 0, v: 0, own: .86 + .28 * ((i * 7919 % 97) / 97) }; }).filter(q => q.bone && q.zone); }
  // what `raise` was a little while ago
  ago(s) { const at = this.t - s; for (const p of this.past) if (p.t <= at) return p.k; return this.past.at(-1)?.k ?? 0; }
  tick(dt, { raise = 0, puff = 0, sleek = 0, wind = 0, shiver = 0 }) { this.t += dt; this.past.unshift({ t: this.t, k: raise }); while (this.past.length > 2 && this.past.at(-2).t < this.t - 1.1) this.past.pop(); const D = Math.PI / 180, n = Math.ceil(dt / .012), h = dt / n;
    for (const q of this.all) { const z = q.zone, k = this.ago(z.late + q.u * WAVE), free = 1 - k, live = wander(this.t * 1.3, q.i * .61) * (1.6 + 5 * k);
      const want = clamp((z.rest || 0) * free * (1 - sleek) + k * z.up * q.own * (1 - .38 * wind) + free * (puff * z.puff * (1 + .10 * Math.sin(this.t * 1.25 - q.u)) - sleek * z.flat) + live + Math.sin(this.t * (41 + q.i % 5 * 3) + q.i) * (shiver * 3.2 * k + wind * 2.4), -14, 84), w = 19 - 5 * q.u;
      for (let s = 0; s < n; s++) { q.v += ((want - q.a) * w * w - 2 * .40 * w * q.v) * h; q.a += q.v * h; } Quaternion.RotationAxisToRef(q.across, q.a * D, q.bone.rotationQuaternion); } }
}
