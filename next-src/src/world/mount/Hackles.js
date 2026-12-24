// HACKLES: feathers (or fur, or spines) that show a mood. For any beast: the model's file lists them ({ name, kind, u: 0 at the head .. 1 at the far end, shaft, up }).
//   const h = new Hackles(bones, list);   h.tick(dt, { raise, puff, sleek, shiver, air })   all 0..1, air = the wind as SHE feels it (a vector in her own directions, metres a second)
//     raise   up they go: anger, power, a fright. It starts at the head and runs down her back, row after row, and lies down the same way
//     puff    loose and round: warm, safe, half asleep. (A calm cockatoo ruffles its cheeks and nape: Bertin 2020, Behavioural Processes)
//     sleek   pressed flat: hunting, or flying fast
// AIR. No air: they lie at rest, quite still. Air from the front runs along them and presses them flat. Air from behind gets under them and lifts them, as on any bird that turns its back
// to the wind. Air from the side pushes them over. And a ripple runs down her with it, faster in a faster wind.
// Every feather hangs on its own spring, so none of them moves exactly like the next one.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { clamp } from './spring.js';
// rest: how far it stands when nothing is the matter.
//                 degrees when raised, when puffed, when sleek; and when in the wave it moves (seconds after the head)
export const ZONE = { crown: { up: 64, puff: 7, flat: 7, late: 0 }, nape: { up: 60, puff: 13, flat: 9, late: .05 }, side: { rest: 16, up: 34, puff: 21, flat: 8, late: .10 }, throat: { up: 13, puff: 16, flat: 5, late: .14 }, ridge: { up: 62, puff: 9, flat: 4, late: .30 }, tuft: { up: 44, puff: 10, flat: 12, late: .62 } }, WAVE = .26;

export class Hackles {
  constructor(bones, list) { this.t = 0; this.past = []; this.q = new Quaternion(); this.r = new Quaternion(); this.all = list.map((q, i) => { const shaft = Vector3.FromArray(q.shaft), up = Vector3.FromArray(q.up); return { ...q, shaft, up, i, bone: bones.get(q.name), zone: ZONE[q.kind], across: Vector3.Cross(shaft, up).normalize(), a: 0, v: 0, s: 0, sv: 0, own: .86 + .28 * ((i * 7919 % 97) / 97) }; }).filter(q => q.bone && q.zone); }
  // what `raise` was a little while ago
  ago(s) { const at = this.t - s; for (const p of this.past) if (p.t <= at) return p.k; return this.past.at(-1)?.k ?? 0; }
  tick(dt, { raise = 0, puff = 0, sleek = 0, shiver = 0, air = Vector3.ZeroReadOnly }) { this.t += dt; const speed = air.length(), rough = clamp(speed / 26), press = clamp((speed - 20) / 60); this.run = (this.run || 0) + dt * (3.5 + speed * .42); this.past.unshift({ t: this.t, k: raise }); while (this.past.length > 2 && this.past.at(-2).t < this.t - 1.1) this.past.pop(); const D = Math.PI / 180, n = Math.ceil(dt / .012), h = dt / n;
    for (const q of this.all) { const z = q.zone, k = this.ago(z.late + q.u * WAVE), free = 1 - k, soft = clamp(speed / 7);
      // along: + the air runs from root to tip.   under: + it comes from below the feather
      const along = Vector3.Dot(air, q.shaft), under = Vector3.Dot(air, q.up), side = Vector3.Dot(air, q.across), lift = clamp(-along * 2.1 + under * 1.1, -10, 34) * (1 - .55 * press), ripple = Math.sin(this.run - q.u * 5.5 - q.i * .55) * (1.4 + 6.5 * rough) * soft * (1 - .45 * press);
      const want = clamp((z.rest || 0) * free * (1 - sleek) + k * z.up * q.own * (1 - .38 * press) + free * (puff * z.puff * (1 + .10 * Math.sin(this.t * 1.25 - q.u)) - sleek * z.flat) + lift + ripple + Math.sin(this.t * (41 + q.i % 5 * 3) + q.i) * shiver * 3.2 * k, -14, 84), over = clamp(side * 1.5 + Math.sin(this.run * .8 - q.u * 4 + q.i) * 3.2 * rough * soft, -20, 20), w = 19 - 5 * q.u;
      for (let s = 0; s < n; s++) { q.v += ((want - q.a) * w * w - 2 * .40 * w * q.v) * h; q.a += q.v * h; q.sv += ((over - q.s) * w * w * .6 - 2 * .42 * w * q.sv) * h; q.s += q.sv * h; } Quaternion.RotationAxisToRef(q.up, -q.s * D, this.q); Quaternion.RotationAxisToRef(q.across, q.a * D, this.r); this.q.multiplyToRef(this.r, q.bone.rotationQuaternion); } }
}
