// WEIGHT (0.95): where his middle is, compared with his feet. It is what makes a start a push, a stop a brake and a reversal a plant.
// A body can only speed up if its weight is ahead of the foot that pushes, and only slow down if a foot lands well in front of it (measured on athletes
// braking hard: 39-44 cm in front, heel first, hips dropping: Harper et al. 2022, Sports Medicine). His hips used to stay right over his feet whatever he
// did, so he changed speed like something on wheels.
// Here his REAL acceleration moves the hips over the planted feet, on a spring that goes a little past and comes back (the settle). The feet stay where
// they are (world/feet.js), so the back leg stretches out into the push and the front leg reaches out into the brake by themselves.
// Only his velocity goes in, so every player's copy of him leans the same: nothing extra to send in a match.
export const WEIGHT = {
  push: .20, brake: .24, side: .13,          // the furthest the hips go: ahead of the feet speeding up, behind them braking, into a turn (m)
  full: 17,                                  // the acceleration (m/s2) that takes them most of the way
  sink: .085,                                // how much lower he gets while he does it (m)
  hz: 2.5, damp: .62,                        // the spring: how quick, and how much it swings past (1 = not at all)
  reach: .20,                                // a braking step lands this much further out in front (m)
  cast: { load: -.20, go: .17 },             // 0.96 a power: the hips draw back as he gathers and drive through as he lets go (m)
  land: .36,                                 // 0.97 landing on the run: how hard the hips are thrown down (about 9 cm for a normal jump)
  stance: { l: [-.05, .26], r: [.05, -.17], keep: .7 },   // 0.96 he steps INTO a power: how much wider each foot stands ([to his right, forward] m), and how long he stays in it (s)
  gun: { step: .80, sink: .050, lean: .135, in: .10, out: .22 },   // 0.124 standing to shoot: how much of that step he takes, how low he sits, how far the chest goes to meet the gun (rad), how soon he is in it and out of it (s)
  chest: .30, back: .07,                     // the chest: forward into the push; braking it stays nearly upright over the front foot (leaning back reads as sitting down) (rad)
};
const soft = (x, m) => m * Math.tanh(x / m);
class Bob { constructor() { this.x = 0; this.v = 0; }
  to(want, hz, damp, dt) { const w = hz * Math.PI * 2, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((want - this.x) * w * w - this.v * 2 * damp * w) * h; this.x += this.v * h; } if (!Number.isFinite(this.x + this.v)) this.x = this.v = 0; return this.x; } }
export class Weight {
  constructor() { this.f = new Bob(); this.s = new Bob(); this.d = new Bob(); this.k = 0; this.brake = 0; this.push = 0; this.a = 0; this.b = 0; }
  // aF, aR: acceleration along his own forward and right (m/s2). on = 1 on his own feet, 0 in the air, dashing, riding. calm = 1 aiming (the sights stay still)
  update(dt, aF, aR, on, calm = 0, drive = 0) {   // drive (0.96): -1 gathering a power .. +1 letting it go
    const W = WEIGHT, e = 1 - Math.exp(-dt / .035); this.a += (Math.max(-40, Math.min(40, aF)) - this.a) * e; this.b += (Math.max(-40, Math.min(40, aR)) - this.b) * e;
    this.k += (on * (1 - .65 * calm) - this.k) * (1 - Math.exp(-dt / (on ? .08 : .05))); const g = Math.tanh(this.a / W.full * 1.2), l = Math.tanh(this.b / W.full);
    this.f.to((g > 0 ? g * W.push : g * W.brake) + (drive < 0 ? -drive * W.cast.load : drive * W.cast.go), W.hz, W.damp, dt); this.s.to(l * W.side, W.hz, W.damp + .1, dt); this.d.to(Math.min(1, Math.abs(g) + .5 * Math.abs(l) + .7 * Math.abs(drive)) * W.sink, W.hz * 1.15, W.damp, dt);
    const x = this.f.x; this.push = Math.max(0, x / W.push); if (Math.abs(drive) > .2) this.keep = W.stance.keep; else this.keep = Math.max(0, (this.keep || 0) - dt); const gw = this.gunUp ? 1 : 0; this.gunK = (this.gunK || 0) + (gw - (this.gunK || 0)) * (1 - Math.exp(-dt / (gw ? W.gun.in : W.gun.out)));   // (0.124 gunUp: set by player.js)
    const step = this.keep > 0 ? 1 : gw * W.gun.step; this.stance = (this.stance || 0) + (step - (this.stance || 0)) * (1 - Math.exp(-dt / (this.keep > 0 ? .03 : gw ? .07 : .2))); this.load = (this.load || 0) + (Math.max(0, -drive) - (this.load || 0)) * (1 - Math.exp(-dt / .06)); this.brake = Math.max(0, -x / W.brake) * (1 - this.load); return this; }   // (loading a power is not braking: the feet stay where they are)
  land(v) { this.d.v += Math.min(4.2, v * WEIGHT.land); this.f.v += Math.min(1.1, v * WEIGHT.land * .22); this.k = Math.max(this.k, .6); }   // 0.97 v: how fast he hit the ground (m/s). Down into the legs, and a little on over the front foot
  get fwd() { return soft(this.f.x, .30) * this.k; } get side() { return soft(this.s.x, .2) * this.k; } get down() { return Math.max(0, this.d.x) * this.k; }
  get lean() { return (this.f.x > 0 ? this.f.x / WEIGHT.push * WEIGHT.chest : this.f.x / WEIGHT.brake * WEIGHT.back) * this.k; }
}
