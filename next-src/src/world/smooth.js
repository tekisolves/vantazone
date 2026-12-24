// NO POPS (0.103): the last thing that touches his joints, every frame.
//
// Many layers shape him (clips, style, feet, limbs), each right on its own, and now and then two of them hand over in a single frame: a knee snaps, a foot
// flicks. This catches that and nothing else. It watches how much each joint's turning speed CHANGES from frame to frame. A muscle can only change that so
// fast. When a joint is about to change faster, it keeps the momentum it had, and the difference to where it should be melts away over a few frames:
// inertialization (David Bollo, "Inertialization: High-Performance Animation Transitions in Gears of War", GDC 2018), started by the pop itself.
//
// Why it isn't rubbery: it is not a filter on his movement. While nothing pops it does nothing at all, so there is no lag and no softness: a hit is as sharp and a
// step as crisp as it was animated. A joint may STOP much harder than it may start (a foot meeting the ground really does stop dead).
// Cost: about 18 joints, a few dozen multiplies. Hero only. Off for a joint while: he aims, is in first person, or a captured move (a punch, a dodge) is playing.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';

export const SMOOTH = {
  on: true,
  //        standing, flat out: the biggest change in one 60th of a second (degrees)
  legs:  [2.5, 13], body: [1.2, 5], arms: [2.5, 9],
  stop: 2.2,          // slowing down may be this much harder than speeding up
  melt: .05,          // half of a caught pop is gone after this long (s)
  give: 1.1,          // never carry a joint further than this from where it should be (rad)
};
const qa = new Quaternion(), qb = new Quaternion(), qc = new Quaternion(), v1 = new Vector3(), raw = new Vector3();
const arrow = (q, out) => { const s = q.w < 0 ? -1 : 1, l = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z), k = s * (l < 1e-6 ? 2 : 2 * Math.atan2(l, q.w * s) / l); return out.set(q.x * k, q.y * k, q.z * k); };
const turn = (v, out) => { const a = v.length(), k = a < 1e-6 ? .5 : Math.sin(a / 2) / a; return out.set(v.x * k, v.y * k, v.z * k, Math.cos(a / 2)); };
const between = (to, from, out) => { Quaternion.InverseToRef(from, qa); to.multiplyToRef(qa, qb); return arrow(qb, out); };   // the turn that takes `from` to `to`

export class Smooth {
  constructor(groups) { this.j = []; for (const kind in groups) for (const node of groups[kind]) if (node?.rotationQuaternion) this.j.push({ node, kind, side: kind === 'legs' ? (/_l_/.test(node.name) ? 'l' : 'r') : null, shown: null, was: new Quaternion(), v: new Vector3(), o: new Vector3(), ov: new Vector3() }); this.caught = 0; }
  reset() { for (const b of this.j) b.shown = null; }
  // pace: 0 standing .. 1 flat out. free: { legs, body, arms } = is this part his own right now
  // pinned: { l, r } true = this foot holds the ground: its leg is left exactly as world/feet.js solved it (or he skates)
  update(dt, pace, free, pinned = null) {
    if (!SMOOTH.on || dt < 1e-4) return; const f = Math.min(3, dt * 60), y = 2 * Math.LN2 / SMOOTH.melt, e = Math.exp(-y * dt);
    for (const b of this.j) { const q = b.node.rotationQuaternion; if (!Number.isFinite(q.x + q.y + q.z + q.w)) { b.shown = null; continue; }
      if (!b.shown || !free[b.kind] || pinned && b.side && pinned[b.side]) { if (b.shown) between(q, b.shown, b.v); else b.v.setAll(0); b.shown = (b.shown || new Quaternion()).copyFrom(q); b.was.copyFrom(q); b.o.setAll(0); b.ov.setAll(0); continue; }
      between(q, b.was, raw); b.was.copyFrom(q);
      // what is still melting (critically damped, solved exactly)
      if (b.o.lengthSquared() > 1e-10 || b.ov.lengthSquared() > 1e-8) for (const a of ['x', 'y', 'z']) { const j = b.ov[a] + b.o[a] * y; b.o[a] = e * (b.o[a] + j * dt); b.ov[a] = e * (b.ov[a] - j * y * dt); }
      turn(b.o, qc); qc.multiplyToRef(q, qc); between(qc, b.shown, v1);
      const L = SMOOTH[b.kind], dx = v1.x - b.v.x, dy = v1.y - b.v.y, dz = v1.z - b.v.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), slowing = v1.lengthSquared() < b.v.lengthSquared() && Vector3.Dot(v1, b.v) > 0;
      const lim = Math.min(.75, (L[0] + (L[1] - L[0]) * pace) / 57.3 * f * f * (slowing ? SMOOTH.stop : 1));   // (never more than 43 degrees, however slow the phone)
      if (d > lim) { const k = lim / d; v1.set(b.v.x + dx * k, b.v.y + dy * k, b.v.z + dz * k);
        turn(v1, qc); qc.multiplyToRef(b.shown, qc); between(qc, q, b.o); const l = b.o.length(); if (l > SMOOTH.give) { b.o.scaleInPlace(SMOOTH.give / l); turn(b.o, qc); qc.multiplyToRef(q, qc); between(qc, b.shown, v1); }
        b.ov.set((v1.x - raw.x) / dt, (v1.y - raw.y) / dt, (v1.z - raw.z) / dt); this.caught++; }
      b.v.copyFrom(v1); qc.normalize(); q.copyFrom(qc); b.shown.copyFrom(qc); }
  }
}

// THE HIPS, caught BEFORE the feet are placed (world/feet.js), so the feet stay where they stand while the hips melt into the new move. Their turn and their place:
// the hand-over between two moves (world/inertia.js) only ever carried turns, so the hips jumped 2-4 cm whenever two moves were made at different heights.
export const HIPS = { turn: [1.5, 7], move: [.0025, .012], melt: .07 };   // (degrees, metres: standing, flat out)
SMOOTH.hips = HIPS.turn;
export class SmoothHips {
  constructor(pelvis) { this.p = pelvis; this.rot = new Smooth({ hips: [pelvis] }); this.x = null; this.v = new Vector3(); this.was = new Vector3(); this.o = new Vector3(); this.ov = new Vector3(); }
  reset() { this.x = null; this.rot.reset(); }
  update(dt, pace, free) {
    if (!SMOOTH.on || dt < 1e-4) return; this.rot.update(dt, pace, { hips: free }); const q = this.p.position, f = Math.min(3, dt * 60);
    if (!Number.isFinite(q.x + q.y + q.z)) { this.x = null; return; }
    // On the very frame a move starts the engine can add the old move's hip height to the new one's (0.88 + 0.87 m): his whole body flashed 90 cm up for one frame at
    // every standing jump. No real pose moves the hips that far inside the body in a frame, so one such frame is thrown away; if it is still there on the next, it's real
    if (this.x && !this.bad && Vector3.Distance(q, this.was) > .3) { this.bad = true; q.copyFrom(this.was); } else this.bad = false;
    if (!this.x || !free) { this.v.setAll(0); this.x = (this.x || new Vector3()).copyFrom(q); this.was.copyFrom(q); this.o.setAll(0); this.ov.setAll(0); return; }
    q.subtractToRef(this.was, raw); this.was.copyFrom(q); const y = 2 * Math.LN2 / HIPS.melt, e = Math.exp(-y * dt), o = this.o, w = this.ov;
    for (const a of ['x', 'y', 'z']) { const j = w[a] + o[a] * y; o[a] = e * (o[a] + j * dt); w[a] = e * (w[a] - j * y * dt); }
    v1.copyFrom(q).addInPlace(o).subtractInPlace(this.x); const dx = v1.x - this.v.x, dy = v1.y - this.v.y, dz = v1.z - this.v.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), lim = (HIPS.move[0] + (HIPS.move[1] - HIPS.move[0]) * pace) * f * f * (v1.lengthSquared() < this.v.lengthSquared() ? 1.6 : 1);
    if (d > lim) { const k = lim / d; v1.set(this.v.x + dx * k, this.v.y + dy * k, this.v.z + dz * k); o.copyFrom(this.x).addInPlace(v1).subtractInPlace(q); w.set((v1.x - raw.x) / dt, (v1.y - raw.y) / dt, (v1.z - raw.z) / dt); }
    this.v.copyFrom(v1); this.x.addInPlace(v1); q.copyFrom(this.x); }
}

// THE PATH OF A FOOT, caught before the leg is solved (world/feet.js). Smoothing the JOINTS of a leg that stands on the ground drags its foot 10-20 cm over it. So on the ground
// it is the foot's way through the air that is smoothed, in the world: the same idea (keep the momentum, melt the difference), and when the foot touches down it is pinned
// where it is SEEN to land, so nothing is left to slide.
export const PATH = { still: .010, fast: .011, stop: 2.2, melt: .045 };   // the biggest change of a foot's speed in one 60th of a second (m): standing, and more for every m/s he runs
export class FootPath {
  constructor() { this.x = null; this.was = new Vector3(); this.v = new Vector3(); this.o = new Vector3(); this.ov = new Vector3(); }
  reset() { this.x = null; this.o.setAll(0); this.ov.setAll(0); }
  // T: where the foot is wanted (changed to where it is shown). pinned: it holds the ground: exact, always
  update(T, dt, v, pinned) {
    if (!SMOOTH.on || dt < 1e-4) return; if (!Number.isFinite(T.x + T.y + T.z)) { this.reset(); return; }
    if (!this.x || pinned || Vector3.Distance(T, this.was) > 2) { if (this.x) T.subtractToRef(this.x, this.v); else this.v.setAll(0); this.x = (this.x || new Vector3()).copyFrom(T); this.was.copyFrom(T); this.o.setAll(0); this.ov.setAll(0); return; }
    T.subtractToRef(this.was, raw); this.was.copyFrom(T); const f = Math.min(3, dt * 60), y = 2 * Math.LN2 / PATH.melt, e = Math.exp(-y * dt), o = this.o, w = this.ov;
    for (const a of ['x', 'y', 'z']) { const j = w[a] + o[a] * y; o[a] = e * (o[a] + j * dt); w[a] = e * (w[a] - j * y * dt); }
    v1.copyFrom(T).addInPlace(o).subtractInPlace(this.x); const dx = v1.x - this.v.x, dy = v1.y - this.v.y, dz = v1.z - this.v.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), lim = (PATH.still + PATH.fast * v) * f * f * (v1.lengthSquared() < this.v.lengthSquared() ? PATH.stop : 1);
    if (d > lim) { const k = lim / d; v1.set(this.v.x + dx * k, this.v.y + dy * k, this.v.z + dz * k); o.copyFrom(this.x).addInPlace(v1).subtractInPlace(T); w.set((v1.x - raw.x) / dt, (v1.y - raw.y) / dt, (v1.z - raw.z) / dt); }
    this.v.copyFrom(v1); this.x.addInPlace(v1); T.copyFrom(this.x); }
}
