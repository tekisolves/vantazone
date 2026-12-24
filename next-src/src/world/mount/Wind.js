// THE WIND: one for the whole scene. Anything that hangs, floats or burns asks it the same question: how is the air moving right here?
//   const wind = new Wind();   wind.set('breeze')   wind.tick(dt)   wind.at(point, out) -> metres a second
// It comes in gusts that travel across the land, with real lulls between them. In 'calm' there is none at all.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { smooth, wander } from './spring.js';
export const WINDS = { calm: 0, breeze: 6.5, strong: 15 };                // metres a second at the top of a gust

export class Wind {
  constructor(kind = 'breeze') { this.t = 0; this.power = 0; this.set(kind); this.dir = new Vector3(1, 0, .25).normalize(); }
  set(kind) { this.kind = kind; this.want = WINDS[kind]; }
  tick(dt) { this.t += dt; this.power += (this.want - this.power) * (1 - Math.exp(-dt * 1.3)); const a = .25 + wander(this.t * .06, 3) * .5; this.dir.set(Math.cos(a), 0, Math.sin(a)); }
  // a gust is a wave that runs along the wind at 11 m/s: the one end of her feels it before the other
  gust(p) { const s = (p.x * this.dir.x + p.z * this.dir.z) / 11 - this.t; return .10 + .90 * smooth(.42 + wander(s * .85, 5) * .62) * (.82 + .18 * Math.sin(s * 5.3)); }
  at(p, out = new Vector3()) { const k = this.power < .02 ? 0 : this.power * this.gust(p); return out.set(this.dir.x * k, k * .06 * Math.sin(this.t * 1.7), this.dir.z * k); }
}
