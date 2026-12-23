// FLIGHT PATH: turns a list of points into one smooth flight for ANY beast, and works out how it feels (Motion).
//   const path = new FlightPath();  path.go([[x, y, z,  direction x, y, z,  speed, pose], ...]);  path.step(dt, tilt, rock)
//   path.p / path.v  where he is and how fast.   path.q  which way he points.   path.motion  what everyone else reads
// He leans into a turn by exactly as much as the turn is hard, and the path knows what comes next, so the rider and his head can move first.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Motion } from './Motion.js';
import { glide, clamp, smooth, near } from './spring.js';
const UP = Vector3.Up(), AHEAD = .38;

export class FlightPath {
  constructor() { this.p = Vector3.Zero(); this.v = new Vector3(20, 0, 0); this.a = Vector3.Zero(); this.q = Quaternion.Identity(); this.face = new Vector3(1, 0, 0); this.motion = new Motion(); this.legs = []; this.on = false; this.onPose = () => {};
    this.roll = 0; this.tilt = 0; this.right = Vector3.Zero(); this.spring = {}; this.fresh = true; }
  get pose() { return this.legs[0]?.pose; }
  // put him somewhere at once (a cut): no memory of where he was
  place(p, v) { this.p.copyFrom(p); this.v.copyFrom(v); this.face.copyFrom(v).normalize(); this.a.setAll(0); this.legs = []; this.fresh = true; this.roll = this.tilt = 0; this.spring = {}; this.pull = null; const m = this.motion; m.turn = m.ahead = m.rollRate = m.surge = 0; m.load = 1; }
  // fly these points, starting from where he is and how fast he is going now
  go(points) { this.legs = []; let p = this.p.clone(), v = this.v.clone(); for (const pt of points) { const l = this.leg(p, v, pt); this.legs.push(l); p = l.p1; v = l.end; } this.on = true; if (this.legs[0]) this.onPose(this.legs[0].pose); }
  leg(p0, v, [x, y, z, dx, dy, dz, speed, pose, seconds]) { const end = new Vector3(dx, dy, dz).normalize().scale(speed), p1 = new Vector3(x, y, z), T = seconds || Math.max(.35, Vector3.Distance(p0, p1) * 1.06 / ((Math.max(6, v.length()) + speed) / 2)); return { p0, v0: v.scale(T), p1, v1: end.scale(T), T, t: 0, pose, end }; }
  static at(l, u, p, v) { const u2 = u * u, u3 = u2 * u; for (const k of ['x', 'y', 'z']) { if (p) p[k] = (2 * u3 - 3 * u2 + 1) * l.p0[k] + (u3 - 2 * u2 + u) * l.v0[k] + (3 * u2 - 2 * u3) * l.p1[k] + (u3 - u2) * l.v1[k]; v[k] = ((6 * u2 - 6 * u) * l.p0[k] + (3 * u2 - 4 * u + 1) * l.v0[k] + (6 * u - 6 * u2) * l.p1[k] + (3 * u2 - 2 * u) * l.v1[k]) / l.T; } }
  // how he'll be moving `s` seconds from now
  peek(s, out) { let t = (this.legs[0]?.t ?? 0) + s; for (const l of this.legs) { if (t <= l.T) { FlightPath.at(l, t / l.T, null, out); return out; } t -= l.T; } return out.copyFrom(this.legs.at(-1)?.end || this.v); }
  // one frame along the path. Returns true when there is nothing left to fly
  move(dt) { let l = this.legs[0]; if (!l) return true; const was = this.v.clone(); l.t += dt; while (l && l.t >= l.T) { const over = l.t - l.T; this.p.copyFrom(l.p1); this.v.copyFrom(l.end); this.legs.shift(); l = this.legs[0]; if (l) { l.t = over; this.onPose(l.pose); } }
    if (l) FlightPath.at(l, l.t / l.T, this.p, this.v); this.v.subtractToRef(was, was); Vector3.LerpToRef(this.a, was.scaleInPlace(1 / dt), near(dt, 5), this.a); return !l; }
  // which way he points and how far he leans. tilt = body leaning back from the way he moves (degrees), rock = the gallop's small see-saw (degrees)
  aim(dt, tilt = 0, rock = 0) { const s = this.v.length() || 1, f = this.face, m = this.motion, cut = this.fresh, side = Vector3.Zero(), R = Math.PI / 180; Vector3.LerpToRef(f, this.v.scale(1 / s), cut ? 1 : near(dt, 7), f); f.normalize(); const steep = Math.abs(f.y);
    // 'right' is carried along from frame to frame, so a dive straight down can't spin him round
    Vector3.CrossToRef(UP, f, side); const level = side.length(), hold = this.right.subtract(f.scale(Vector3.Dot(this.right, f))).normalize(); if (level > .001) side.scaleInPlace(1 / level); if (cut) hold.copyFrom(side); Vector3.LerpToRef(hold, side, cut ? 1 : near(dt, 7 * smooth((level - .12) / .45)), side); side.normalize(); this.right.copyFrom(side);
    const pull = Vector3.Dot(this.a, side), up = Vector3.Cross(f, side), lean = clamp(Math.atan2(pull, 11.3), -1.25, 1.25) * (1 - .8 * smooth((steep - .6) / .35)), wasRoll = this.roll, S = this.spring;
    glide(this, S, 'roll', lean, 4.6, dt); glide(this, S, 'tilt', tilt * R, 6.5, dt); const next = this.peek(AHEAD, new Vector3()), bend = Vector3.Dot(next.normalize(), side) / AHEAD;
    glide(m, S, 'turn', clamp(-pull / 16, -1, 1), 5, dt); glide(m, S, 'ahead', clamp(-bend * 1.7, -1, 1), 9, dt); glide(m, S, 'climb', f.y, 6, dt); glide(m, S, 'rollRate', cut ? 0 : (this.roll - wasRoll) / dt, 6.5, dt); glide(m, S, 'load', clamp(1 + Vector3.Dot(this.a, up) / 9.8, -.5, 4), 7, dt); glide(m, S, 'surge', clamp(Vector3.Dot(this.a, f) / 9.8, -2, 2), 4, dt); m.speed = s; m.air = 1;
    const k = this.tilt + rock * R, nose = f.scale(Math.cos(k)).addInPlace(up.scale(Math.sin(k))), top = Vector3.Cross(nose, side), u = top.scale(Math.cos(this.roll)).addInPlace(side.scale(Math.sin(this.roll))).normalize(), look = new Quaternion();
    Quaternion.RotationQuaternionFromAxisToRef(Vector3.Cross(u, nose).normalize(), u, nose, look); Quaternion.SlerpToRef(this.q, look, cut ? 1 : near(dt, 12), this.q); this.fresh = false; }
}
