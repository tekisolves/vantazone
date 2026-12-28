// A WALKER: anyone or anything that gets about on the ground. It only knows where it is, which way it faces and how fast it goes. Feet and clips are somebody else's job.
//   w.go(point, { speed, stop })   walk there and stop this far away      w.face(point)   turn on the spot      w.halt()      w.leap(point, seconds, height)
// Heavy things turn wide: `turn` is how fast it can turn (radians a second), `push` how quickly it picks up speed (m/s every second)
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { clamp, near } from './spring.js';
export const turnBy = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Walker {
  constructor({ turn = 1.5, push = 7, p = [0, 0], yaw = 0 } = {}) { this.p = new Vector3(p[0], 0, p[1]); this.yaw = yaw; this.v = 0; this.rate = 0; this.turn = turn; this.push = push; this.goal = null; this.look = null; this.jump = null; this.surge = 0; this.stop = 1; this.speed = 0; }
  put(x, z, yaw) { this.p.set(x, 0, z); this.yaw = yaw; this.v = this.rate = 0; this.goal = this.look = this.jump = null; return this; }
  go(p, { speed = 3, stop = 1 } = {}) { this.goal = p; this.speed = speed; this.stop = stop; this.look = null; }
  face(p) { this.look = p; this.goal = null; }
  halt() { this.goal = this.look = null; }
  far(p) { return Math.hypot(p.x - this.p.x, p.z - this.p.z); }
  angle(p) { return turnBy(Math.atan2(p.x - this.p.x, p.z - this.p.z) - this.yaw); }
  get there() { return !this.goal || this.far(this.goal) <= this.stop + .25; }
  leap(p, time, high) { this.jump = { from: this.p.clone(), to: p.clone(), t: 0, time, high }; this.goal = null; }
  tick(dt) { const was = this.v; if (this.jump) { const j = this.jump; j.t += dt; const u = clamp(j.t / j.time); this.p.set(j.from.x + (j.to.x - j.from.x) * u, 4 * j.high * u * (1 - u), j.from.z + (j.to.z - j.from.z) * u); this.rate *= .9; this.v = Math.hypot(j.to.x - j.from.x, j.to.z - j.from.z) / j.time; if (u >= 1) { this.jump = null; this.p.y = 0; this.v *= .25; } return; }
    const to = this.goal || this.look, a = to ? this.angle(to) : 0, d = this.goal ? this.far(this.goal) - this.stop : 0; let want = this.goal && d > .03 ? Math.min(this.speed, d * 1.3 + .15) : 0;
    want *= clamp(1.35 - Math.abs(a) * .75, .12, 1);                                                             // slow down for a sharp turn
    this.v += clamp(want - this.v, -this.push * 1.6 * dt, this.push * dt); if (Math.abs(this.v) < .02) this.v = 0;
    const live = to && (this.look || d > 0) ? clamp(a * 2.4, -this.turn, this.turn) : 0; this.rate += (live - this.rate) * near(dt, 5); this.yaw += this.rate * dt; this.p.x += Math.sin(this.yaw) * this.v * dt; this.p.z += Math.cos(this.yaw) * this.v * dt; this.surge = (this.v - was) / dt; }
}
