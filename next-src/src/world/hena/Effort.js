// WHAT A BREATH COSTS HER. Fire is not a torch she switches on. It is thirty tons of push leaving through her mouth, and her whole body has to pay for it.
// Looked at: Godzilla Minus One (the plates slam shut like a firing pin, then the blast), Drogon and Caraxes (light in the chest first, the head dead still on the line of fire), heavy boss
// monsters (two slow breaths in, shoulders recoil into a brace). What they share, and what she does:
//   DRAW     two slow breaths in. Her chest fills, her head comes back and up, her neck folds, her mane is pulled FORWARD by the air going in
//   HOLD     half a breath of nothing. Head still. The scales that stood up slam flat: that is the trigger
//   KICK     the blast throws her backwards. A shock runs down her from the neck to the tail, and the tail pays last
//   PUSH     as long as it lasts she is leaning into it, sliding slowly back, and swellings run up her throat, one after another, feeding it. The harder she pushes the lower her head
//   EMPTY    it stops, and there is nothing to lean on any more: she drops forward, catches herself, and breathes. Smoke from the nose. Three seconds of an old animal getting her breath back
// It only ever makes numbers. Everyone else reads them:  back (metres she is thrown)  drop  pitch  chest  gulp (where a swelling is, 0..1 up her neck)  pull (the wind in her mane, + = forward)  shock (metres down her, -1 = none)  spent (0..1)
import { glide, clamp, smooth, wander } from '../mount/spring.js';
export class Effort {
  constructor() { this.t = 0; this.back = 0; this.drop = 0; this.pitch = 0; this.chest = 0; this.gulp = 0; this.gulpK = 0; this.pull = 0; this.shock = -1; this.shockK = 0; this.spent = 0; this.slam = 0; this.v = {}; this.was = 0; this.on = 0; this.size = 1; }
  // draw = how far the charge has got 0..1 (0 = not charging)   fire = how much is coming out 0..1
  tick(dt, draw, fire) { this.t += dt; const V = this.v, t = this.t, z = this.size, go = fire > .12, hold = !go && draw > .93, g = (k, to, w) => glide(this, V, k, to, w, dt);
    if (go && !this.was) { this.on = 0; V.back = 17 * z; V.pitch = .9 * z; this.shock = 0; this.shockK = z; this.push = 1; } if (!go && this.was) { V.back = -9 * z; V.pitch = -.7 * z; this.spent = Math.min(1, .35 + this.on * .16) * z; } this.was = go; if (go) this.on += dt;
    // two breaths in, the second one bigger. (the sum of two slow swells, never a jitter)
    const inhale = draw > 0 && !go ? smooth(draw * 1.1) * (.72 + .28 * Math.sin(draw * Math.PI * 3.1 - 1.2)) : 0, heave = go ? .55 + .30 * Math.sin(this.on * 5.2) : this.spent * (.42 + .42 * Math.sin(t * 3.3));
    g('back', go ? (1.5 + Math.min(1.8, this.on * .32) + .14 * Math.sin(this.on * 5.2)) * z : inhale * 1.35 * z, go ? 5.5 : 2.6);                    // thrown back hard, then held there by her own weight
    g('drop', go ? (.55 + this.on * .10) * z : hold ? .1 : -inhale * .95 * z + this.spent * .9, 3.2); g('pitch', go ? -.05 * z : inhale * .30 * z - this.spent * .16, go ? 5 : 3);
    g('chest', hold ? 1.15 : inhale * 1.05 + (go ? .30 + heave * .35 : heave * .5), 4.5); g('pull', go ? -1 : inhale * .9, go ? 8 : 2.2); g('slam', hold || go ? 1 : 0, hold ? 16 : 2.5);
    // swellings up the throat: while she charges none, while it pours one every 0.62 s, and one last small one when it's over
    if (go) { this.gulp = (this.gulp + dt / .62) % 1; } this.gulpK += ((go ? 1 : 0) - this.gulpK) * Math.min(1, dt * 6);
    if (this.shock >= 0) { this.shock += dt * 1.35; if (this.shock > 1.35) this.shock = -1; } this.spent = Math.max(0, this.spent - dt * .26); }
}
