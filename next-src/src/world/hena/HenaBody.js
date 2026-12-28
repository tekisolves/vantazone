// HOW SHE HOLDS HERSELF. `extends BeastBody`: she is a great beast like Skree, and nothing about her moves like Skree.
// Skree gallops. Hena never works at it: the air carries her. What we took from others who did long dragons well:
//   - Spirited Away, and every good serpent since: the head decides, the body follows on the same track, late. No wriggling to go forward
//   - the dragons of Zelda (Breath of the Wild, Tears of the Kingdom): slow, on a round of their own, not interested in you. That is what makes them feel old
//   - Shenron: when she stops she is a pillar. The head is perfectly still and the coils go on turning under it
//   - Game of Thrones: a feeling you can read, but always an animal first (that part is in Face.js)
// She never stands on anything. Hovering is how she rests.
//   body.go('patrol')              one row of POSES
//   body.hover(point, lookAt)      stop there. She slows into it, the coil gathers from the neck back
//   body.fly()                     let go of the coil and follow the FlightPath again
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { BeastBody } from '../mount/BeastBody.js';
import { glide, clamp, smooth, near, wander } from '../mount/spring.js';

// THE CURVES OF HER BODY, drawn from her head backwards: [right, up, ahead]. Any length: the line is stretched to fit her
export const SHAPES = {
  hover: [[0, 0, 0], [0, -1.0, -1.9], [0, -3.6, -2.8], [0, -6.6, -2.9], [.2, -9.2, -4.2], [3.2, -10.9, -6.6], [7.6, -11.0, -5.2], [8.8, -10.6, .2], [4.8, -10.5, 4.2], [-1.8, -10.4, 4.0], [-7.0, -9.4, -.2], [-8.4, -7.0, -5.4], [-6.4, -4.0, -9], [-3.2, -1.2, -10.8]],            // the pillar: chest up, one great ring round it, tail rising behind
  talk:  [[0, 0, 0], [0, .5, -2.4], [.1, 1.3, -5.0], [.6, 1.6, -8.4], [3.0, .8, -11.8], [7.4, .2, -12.6], [11.0, 1.2, -9.6], [10.8, 3.6, -5.6], [7.0, 6.2, -4.6], [2.6, 8.4, -7.0], [-2.0, 10.4, -10.2], [-6.6, 12.2, -10.6], [-9.6, 13.4, -7.6]],                                 // she brings her head down to someone small, the rest of her stays up in the sky
  rest:  [[0, 0, 0], [-.4, -.5, -2.2], [-2.4, -1.2, -4.2], [-5.6, -1.7, -4.0], [-7.8, -1.9, -1.2], [-7.2, -2.0, 2.6], [-3.6, -2.0, 5.0], [1.2, -1.9, 4.8], [4.6, -1.8, 2.0], [4.9, -1.5, -2.6], [2.2, -1.0, -6.4], [-2.6, -.4, -7.8], [-7.6, -.6, -6.6], [-11.0, -1.4, -2.4]],  // curled in the cloud, chin on her own back
  rear:  [[0, 0, 0], [0, -.4, -2.3], [0, -2.6, -4.4], [0, -5.8, -4.0], [-.6, -8.4, -1.8], [-3.6, -9.2, 1.6], [-8.0, -8.4, 1.2], [-9.6, -6.8, -3.4], [-6.0, -5.2, -7.8], [0, -4.2, -9.4], [6.2, -3.0, -8.0], [9.0, -.6, -3.6], [8.4, 2.8, .2]],                              // the neck drawn back in an S, before the fire or when she's furious
};
// waveX, waveY: how far the slow wave swings her (metres).   rate: how fast it runs.   long: how many waves fit along her.   sway: how much the coils drift while she hovers.   settle: how quickly she takes a new shape
// lift: the orb is raised.   gesture: the free paw comes up.   turn: how fast her head comes round
const ZERO = { waveX: .4, waveY: .3, rate: 1.1, long: 1.6, sway: 1.1, settle: .75, lift: 0, gesture: 0, turn: 2.0 };
export const POSES = {
  patrol: { waveX: 1.10, waveY: .80, rate: .62, long: 1.15, turn: 2.4 },
  sail:   { waveX: .60, waveY: .45, rate: 1.7, long: 1.1, turn: 3.2 },                                                       // faster: longer and flatter
  hover:  { waveX: .30, waveY: .22, sway: 1.25 },
  talk:   { waveX: .24, waveY: .20, sway: 1.0, gesture: .55, turn: 1.8 },
  rest:   { waveX: .07, waveY: .05, rate: .45, sway: .30, settle: .55, turn: .9 },
  work:   { waveX: .42, waveY: .55, rate: .9, long: 2.0, lift: 1, turn: 3 },
  rear:   { waveX: .26, waveY: .2, rate: .9, sway: 1.1, settle: 1.1, lift: .4, turn: 2.8 },
};
const EASE = { waveX: 1.4, waveY: 1.4, rate: 1.2, long: .6, sway: 1.2, lift: 2, gesture: 1.6, turn: 2 }, LEGS = { patrol: 'fly', sail: 'fly', hover: 'hover', talk: 'talk', rest: 'rest', work: 'work', rear: 'strike' };
const UP = Vector3.Up();

export class HenaBody extends BeastBody {
  constructor(hena, path, mind) { super(hena.root, path.motion, mind, { zero: ZERO, poses: POSES, ease: EASE, start: 'patrol', neck: [] }); this.hena = hena; this.path = path; this.spot = null; this.face = null; this.hv = {}; this.yaw = 0; this.yv = {}; this.arrive = 1; this.watch = null; this.q = Quaternion.Identity(); this.nod = 0; this.nodV = {}; this.bodyT = 0; }
  go(name, more) { super.go(name, more); this.hena.limbs.pose = LEGS[name] || 'hover'; }
  hover(spot, face, shape = 'hover', pose = shape) { const h = this.hena; if (!this.spot) { this.hv = { x: this.path.v.x, y: this.path.v.y, z: this.path.v.z }; const f = h.head.fwd; this.yaw = Math.atan2(f.x, f.z); this.yv = {}; this.arrive = 0; } this.spot = spot; this.face = face; this.path.on = false; h.spine.hold(SHAPES[shape]); this.shapeName = shape; this.go(pose); }
  fly(pose = 'patrol') { const h = this.hena; if (this.spot) { const v = new Vector3(this.hv.x || 0, this.hv.y || 0, this.hv.z || 0); v.addInPlace(h.head.fwd.scale(5)); this.path.place(h.head.p, v); } this.spot = null; h.spine.hold(null); this.path.on = true; this.go(pose); }
  cut(spot, face, shape = 'hover', pose = shape) { const h = this.hena; this.off_ = null; this.hover(spot, face, shape, pose); h.head.p.copyFrom(spot); this.hv = {}; const f = face.subtract(spot); this.yaw = Math.atan2(f.x, f.z); f.normalize(); Quaternion.FromLookDirectionRHToRef(f, UP, this.q); h.head.q.copyFrom(this.q); h.head.fwd.copyFrom(f); h.spine.place(spot, new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw))); h.spine.k = 1; this.snap(); h.limbs.legs.forEach(l => { l.has = false; }); h.limbs.whisk.forEach(w => { w.has = false; }); this.arrive = 1; for (let i = 0; i < 50; i++) this.tick(1 / 30); }
  shape(dt) { const h = this.hena, n = this.now, H = h.head; if (this.off_) H.p.subtractInPlace(this.off_); const was = H.p.clone().add(this.off_ || Vector3.Zero()), t = this.t; const look = new Vector3(), up = UP.clone();
    if (this.spot) { this.arrive = Math.min(1, this.arrive + dt * .35); const a = .55 * n.sway, to = this.spot.add(new Vector3(Math.sin(t * .37) * a, Math.sin(t * .61) * a * .55, Math.cos(t * .29) * a)), w = .75 + .55 * this.arrive; for (const k of ['x', 'y', 'z']) glide(H.p, this.hv, k, to[k], w, dt);
      const v = new Vector3(this.hv.x, this.hv.y, this.hv.z), sp = v.length(), at = this.watch ? this.watch() : this.face; at.subtractToRef(H.p, look); look.normalize(); if (sp > 1.5) { const k = smooth((sp - 1.5) / 9); Vector3.LerpToRef(look, v.scale(1 / sp), k, look); look.normalize(); }                        // while she still has way on, she looks where she's going
      const goal = this.face.subtract(this.spot); let y = Math.atan2(goal.x, goal.z) - this.yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); glide(this, this.yv, 'yaw', this.yaw + y, .9, dt); let rel = Math.atan2(look.x, look.z) - this.yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); const lim = clamp(rel, -1.15, 1.15), p = clamp(Math.asin(clamp(look.y, -1, 1)), -.75, .6), yy = this.yaw + lim; look.set(Math.sin(yy) * Math.cos(p), Math.sin(p), Math.cos(yy) * Math.cos(p)); const tip = .10 * wander(t * .35, 3) + this.lean(); up.addInPlace(new Vector3(Math.cos(yy), 0, -Math.sin(yy)).scale(tip)); }
    else { const F = this.path; H.p.copyFrom(F.p); look.copyFrom(F.v).normalize(); const ahead = F.peek(.8, new Vector3()).normalize(); Vector3.LerpToRef(look, ahead, .55, look); look.normalize(); const m = this.motion, side = Vector3.Cross(UP, look).normalize(); up.addInPlace(side.scale(-m.turn * .55)); if (this.watch) { const w = this.watch().subtract(H.p).normalize(), d = Vector3.Dot(w, look); if (d > -.35) { Vector3.LerpToRef(look, w, .62, look); look.normalize(); } } else { const M = this.mind; look.addInPlace(side.scale(M.yaw / 57 * .5)); look.y += M.pitch / 57 * .4; look.normalize(); } this.hv = { x: F.v.x, y: F.v.y, z: F.v.z }; }
    const E = h.effort, set = E.back * 1; if (Math.abs(E.pitch) > .002) { look.y += E.pitch; look.normalize(); }
    if (this.flick) { look.y += this.flick; look.normalize(); }                                            // a toss of the head (that is how someone gets on)
    up.normalize(); const want = new Quaternion(); Quaternion.FromLookDirectionRHToRef(look, up, want); if (Quaternion.Dot(want, this.q) < 0) want.scaleInPlace(-1); Quaternion.SlerpToRef(this.q, want, near(dt, this.flick ? 11 : n.turn * (this.spot ? 1 : 1.6)), this.q); H.q.copyFrom(this.q);
    // recoil: the head is where she meant it to be, minus what the fire took. (kept apart from the flight itself, so nothing drifts)
    { const f = H.fwd, k = this.spot ? 1 : .55; this.off_ ||= new Vector3(); H.p.addInPlaceFromFloats(-f.x * set * k, -f.y * set * k - E.drop * k, -f.z * set * k); this.off_.set(-f.x * set * k, -f.y * set * k - E.drop * k, -f.z * set * k); }
    H.v.copyFrom(H.p).subtractInPlace(was).scaleInPlace(1 / Math.max(dt, .001)); if (H.v.length() > 90) H.v.setAll(0); h.limbs.lift = n.lift; h.limbs.gesture = n.gesture * (h.face.talk > 0 ? 1 : .35);
    h.tick(dt, { yaw: this.yaw, wave: [n.waveX, n.waveY], rate: n.rate, long: n.long, sway: n.sway, settle: n.settle }); }
  lean() { return this.tilt_ || 0; }                                                                       // head a little to one side: she is listening
  mid() { return this.hena.spine.P[Math.floor(this.hena.spine.n * .42)]; }
}
