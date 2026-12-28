// A RESCUE: someone in trouble, a beast that comes, and the moment they meet. Works for any rider and any mount; a rescue itself is only data (see RESCUES in skreeShow.js).
//   const r = new Rescue(plan, { hero, rider, fly, holds, say, play, ... });   r.tick(dt)   until r.done
// A plan = {
//   free(t, r)       where the person is while nobody has him: returns [x, y, z]. It may also turn him (r.face) and pick his clips (r.clip)
//   fly              the beast's flight: { from: [x, y, z,  velocity x, y, z], path: [FlightPath points] }
//   holds            who has him, and from when: [[seconds, 'seat' or 'claws', how long it takes, how high the arc is, how far it swings out to his left, how far ahead of him], ...]
//   beats            [[seconds, (r) => something that happens then], ...]        cam(r)   where the camera looks from, or null for the usual one }
// THE ONE IDEA: at every moment he is somewhere on the way from his last place to the next one, and both may be moving. So a jump, a catch in the claws and a toss onto the back are the same thing
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { clamp, smooth, near } from './spring.js';

export class Rescue {
  constructor(plan, world) { Object.assign(this, world); this.plan = plan; this.t = 0; this.k = 0; this.stage = -1; this.beat = 0; this.pos = new Vector3(); this.rot = Quaternion.Identity(); this.clips = [null, null]; this.done = false; this.last = plan.holds.at(-1); this.seated = this.last[0] + this.last[2]; }
  // one frame. The beast has already moved
  tick(dt) { const p = this.plan, H = this.hero; this.t += dt; while (p.beats?.[this.beat] && this.t >= p.beats[this.beat][0]) p.beats[this.beat++][1](this); while (p.holds[this.stage + 1] && this.t >= p.holds[this.stage + 1][0]) { this.stage++; this.onHold?.(p.holds[this.stage][1]); }
    let at = this.place(null), k = 0; const now = p.holds[this.stage];
    if (now) { const [from, who, long, arc = 0, side = 0, ahead = 0] = now, u = clamp((this.t - from) / long), next = this.place(who), prev = this.stage ? this.place(p.holds[this.stage - 1][1]) : at; k = smooth(u); at = Vector3.Lerp(prev, next, k); const up = Math.sin(Math.PI * (u + smooth(u)) / 2); at.y += arc * up; if (side || ahead) at.addInPlace(new Vector3(-side * up, 0, ahead * up).applyRotationQuaternionInPlace(this.fly.q));
      // he turns to face the way the beast goes; in the claws he hangs a little back
      const to = who === 'claws' ? this.fly.q.multiply(Quaternion.RotationAxis(Vector3.Right(), .5)) : this.fly.q; Quaternion.SlerpToRef(this.rot, to, near(dt, 3 + 9 * k), this.rot); this.k = who === 'seat' ? k * k : 0; if (u >= 1 && now === this.last) this.done = true; }
    this.pos.copyFrom(at); H.root.position.copyFrom(at); H.root.rotationQuaternion.copyFrom(this.rot); if (this.k > 0) this.rider.tick(dt, this.k); else if (H.limbs) H.limbs.force = null; return this.done; }
  // where his feet are when he is free, in the claws, or in the saddle
  place(who) { if (!who) return Vector3.FromArray(this.plan.free(Math.min(this.t, this.plan.holds[0][0] + 1.2), this)); const hang = who === 'claws' ? 1.95 : .93, o = new Vector3(0, -hang, 0); return who === 'claws' ? this.claws().addInPlace(o) : this.seat.getAbsolutePosition().add(o.applyRotationQuaternionInPlace(this.fly.q)); }
  // turn him: which way he looks (radians round), and how far he tips forward
  face(yaw, tip = 0, roll = 0) { Quaternion.RotationYawPitchRollToRef(yaw, tip, roll, this.rot); }
  // feet from the middle of his body, for someone who turns over in the air
  about(x, y, z) { const o = new Vector3(0, -.95, 0).applyRotationQuaternionInPlace(this.rot); return [x + o.x, y + o.y, z + o.z]; }
  clip(lower, rate = 1, upper = lower) { if (this.clips[0] === lower && this.clips[1] === upper) return; this.clips = [lower, upper]; this.hero.lower(lower, rate); this.hero.upper(upper); }
}
