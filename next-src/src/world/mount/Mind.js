// THE MIND: what makes a beast look alive instead of played back. It never moves a bone. It only decides what he looks at and how he feels, and his body shows it.
//   - he NOTICES things: anything in `mind.world` can catch his eye. New, near and in front wins. He looks for a moment, then loses interest in it
//   - he looks like a bird: the head flicks to a thing and then holds dead still on it, it doesn't drift
//   - he is ASKED, not driven: when the rider signals a turn he looks there first, and his body follows a beat later
//   - now and then, when nothing is happening, he looks back at his rider
//   mind.world.push({ name, at: () => Vector3, pull: 0..2 })     mind.watch('mast', 2)  = this matters now, for 2 seconds     mind.startle(1)
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { glide, clamp, near } from './spring.js';

export class Mind {
  constructor(motion) { this.motion = motion; this.world = []; this.alert = .3; this.ease = {}; this.t = 0; this.target = null; this.until = 0; this.bored = new Map(); this.yaw = 0; this.pitch = 0; this.goal = [0, 0]; this.fear = 0; this.free = true; }
  watch(name, seconds = 2) { const w = this.world.find(x => x.name === name); if (w) { this.target = w; this.until = this.t + seconds; this.sure = true; } }
  startle(k = 1) { this.fear = Math.max(this.fear, k); }
  // eye = where his head is, q = which way his body points
  think(dt, eye, q) { this.t += dt; const m = this.motion, back = Quaternion.Inverse(q), busy = Math.abs(m.ahead) > .28 || m.climb < -.55 || !this.free; this.fear *= Math.exp(-dt * .9);
    const angles = p => { const d = p.subtract(eye); d.applyRotationQuaternionInPlace(back); return [Math.atan2(-d.x, d.z) * 57.3, Math.atan2(d.y, Math.hypot(d.x, d.z)) * 57.3, d.length()]; };
    if (this.t > this.until || (busy && !this.sure)) { if (this.target) this.bored.set(this.target.name, this.t); this.target = null; this.sure = false;
      if (!busy) { let best = null, score = .35; for (const w of this.world) { const [yaw, pitch, far] = angles(w.at()); if (Math.abs(yaw) > (w.behind ? 180 : 95) || Math.abs(pitch) > 60) continue; const fresh = clamp((this.t - (this.bored.get(w.name) ?? -99)) / (w.every || 7)), s = (w.pull ?? 1) * fresh * (1 - Math.abs(yaw) / 220) * clamp(1.3 - far / 190, .12, 1) * (.75 + Math.random() * .5); if (s > score) { score = s; best = w; } }
        this.target = best; this.until = this.t + (best ? 1.1 + Math.random() * 1.7 : .7 + Math.random() * 1.6); } }
    // where the head should be: a thing, or the way he's about to go
    let yaw = m.ahead * 34, pitch = 0; if (this.target) { const a = angles(this.target.at()); yaw = clamp(a[0], -78, 78); pitch = clamp(a[1], -38, 34); }
    if (Math.abs(yaw - this.goal[0]) + Math.abs(pitch - this.goal[1]) > (this.target ? 5 : 1.5)) this.goal = [yaw, pitch];                                         // small changes are ignored: he holds still until it's worth moving
    const quick = this.target ? 11 : 6; glide(this, this.ease, 'yaw', this.goal[0], quick, dt); glide(this, this.ease, 'pitch', this.goal[1], quick, dt);
    glide(this, this.ease, 'alert', clamp((this.target ? .75 : .3) + this.fear + Math.abs(m.ahead) * .25 - clamp(m.speed / 90) * .3), 6, dt); }
}
