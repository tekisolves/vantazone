// TURNS (0.94): a person doesn't turn like a turntable. The eyes go first, the head follows, then the chest, then the hips, and the feet last
// (Hollands et al., Imai et al. 2001: measured on people walking round corners). And a turn starts gently, hurries, and settles: an S-curve that takes
// about as long for a small turn as for a big one (Daniel Holden, "New Movement Model": what motion capture of real people shows).
// Before, his whole body turned as one piece at a fixed speed, from the first frame to the last.
//
// How: head, chest and hips each chase the same direction on their own spring, the head's the quickest. That alone gives the order, the S-curve and
// the wring through the waist. Nothing is random and nothing looks at the camera: the same facing in gives the same body out, so in a match every
// other player's copy of him turns exactly like this (send `want`, not the bones).
export const TURN = {
  head: .052, chest: .072, hips: .080,        // half-lives (s) on the run: how soon half of the turn is done
  aim: .058,                                  // hips while he aims (the chest is already on the target)
  spot: .115, air: .15,                       // turning on the spot; in the air (nothing to push against)
  waist: .62, neck: .75,                      // the most the chest leads the hips, and the head the chest (rad)
  hold: 1.05, late: .80, wait: .80,           // on the spot: the feet stay put until he has looked this far round (rad), or this far for this long (s)
};
const PI2 = Math.PI * 2, wrap = a => a - PI2 * Math.floor((a + Math.PI) / PI2), clamp = (x, m) => Math.max(-m, Math.min(m, x));

// one part of the body on its spring (critically damped, solved exactly: the same at 20 and at 144 frames a second)
export class Swing {
  constructor(a = 0) { this.a = a; this.v = 0; }
  set(a, v = 0) { this.a = wrap(a); this.v = v; }
  follow(want, half, dt, side = 0) {
    let d = wrap(want - this.a); if (side && Math.abs(d) > 2.2 && Math.sign(d) !== side) d += PI2 * side;   // (right about turn: every part goes round the same way)
    const y = 2 * Math.LN2 / half, j0 = -d, j1 = this.v + j0 * y, e = Math.exp(-y * dt); this.a = wrap(this.a + d + e * (j0 + j1 * dt)); this.v = e * (this.v - j1 * y * dt);
    if (!Number.isFinite(this.a + this.v)) this.set(Number.isFinite(want) ? want : 0); return this.a; }
}
export class Turner {
  constructor() { this.hips = new Swing(); this.chest = new Swing(); this.head = new Swing(); this.waist = 0; this.neck = 0; this.lateT = 0; this.side = 0; this.on = false; }
  set(yaw) { for (const s of [this.hips, this.chest, this.head]) s.set(yaw, 0); this.waist = this.neck = this.side = this.lateT = 0; this.on = true; }
  // hips where something else has put them (a dash, the Rush, a wall): the springs start from there, with the speed they had
  carry(yaw, dt) { const v = this.on ? clamp(wrap(yaw - this.hips.a) / Math.max(dt, 1e-3), 12) : 0; for (const s of [this.hips, this.chest, this.head]) s.set(yaw, v * .5); this.waist = this.neck = 0; this.on = true; }
  // free = 1 on the run with his arms his own, 0 aiming (then the chest belongs to the aim). half = the hips' half-life
  // eyes = where he means to go (the stick): the head and chest go for that, the hips follow where he is really moving
  to(want, half, dt, free = 1, eyes = want) {
    if (!this.on) this.carry(want, dt); const k = half / TURN.hips, far = wrap(eyes - this.hips.a);
    // which way round: chosen once, when a big turn begins (with the turn he is already in, if any), and kept until it is nearly done
    if (Math.abs(far) < 1.6) this.side = 0; else if (!this.side) this.side = Math.abs(far) > 2.6 && Math.abs(this.hips.v) > 1 ? Math.sign(this.hips.v) : Math.sign(far);
    this.hips.follow(want, half, dt, this.side); this.chest.follow(eyes, TURN.chest * k, dt, this.side); this.head.follow(eyes, TURN.head * k, dt, this.side);
    this.waist = clamp(wrap(this.chest.a - this.hips.a), TURN.waist) * free; this.neck = clamp(wrap(this.head.a - this.chest.a), TURN.neck) * free; return this.hips.a; }
  // standing: do the feet have to come round yet? off = how far the look is from the hips
  tooFar(off, dt) { this.lateT = Math.abs(off) > TURN.late ? this.lateT + dt : 0; return Math.abs(off) > TURN.hold || this.lateT > TURN.wait; }
}
