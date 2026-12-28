// A LONG BODY: for any beast that is mostly spine. It knows nothing about dragons: give it a head and it works out the rest.
//   const s = new Serpent(joints, metres, radius)      s.step(dt, head, { pose, wave })      s.P / s.U = where each joint is, and which way is up there
// Two ways to move, and it slides between them without a jump:
//   FLOW   the body goes exactly where the head has been, like a train on its own track. (That, and not wriggling, is what makes a flying serpent look heavy and sure)
//   POSE   a shape drawn with a few points (src/world/hena/HenaBody.js SHAPES), hung from her head. The pose arrives at the neck first and at the tail last
// On top of both: one slow wave that starts behind the shoulders and grows towards the tail. The head never wobbles.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { glide, clamp, smooth, near } from './spring.js';
const UP = Vector3.Up(), BEND = .42;                                       // radians between one joint and the next (24 degrees)

export class Serpent {
  constructor(n, length, radius) { this.n = n; this.length = length; this.gap = length / (n - 1); this.r = Array.from({ length: n }, (_, i) => radius(i / (n - 1)));
    const make = () => Array.from({ length: n }, (_, i) => new Vector3(0, 0, -i * this.gap)); this.p = make(); this.P = make(); this.D = this.p.map(() => new Vector3(0, 0, -1)); this.U = this.p.map(() => UP.clone()); this.T = this.p.map(() => new Vector3(0, 0, -1)); this.want = make(); this.track = make(); this.shape = null; this.k = 0; this.t = 0; this.fresh = true; this.kv = {}; }
  // lay her out behind her head at once (a cut)
  place(head, fwd) { this.p.forEach((q, i) => q.copyFrom(fwd).scaleInPlace(-i * this.gap).addInPlace(head)); this.D.forEach(d => d.copyFrom(fwd).scaleInPlace(-1)); this.track = this.p.map(q => q.clone()); this.k = 0; this.kv = {}; this.fresh = true; this.lay(); }
  // hold a shape: a list of points [right, up, ahead] from her head, turned to face `yaw`. null = let go and fly
  hold(shape) { if (shape === this.shape) return; if (!shape || this.shape) { this.track = this.p.map(q => q.clone()); this.k = 0; this.kv = {}; } this.shape = shape; if (shape) this.line = Serpent.even(shape, this.n, this.length); }
  // a hand-drawn line -> joints an equal step apart. The line is stretched to her length, so any drawing fits
  static even(pts, n, length) { const V = pts.map(p => new Vector3(...p)), fine = []; for (let i = 0; i < V.length - 1; i++) { const a = V[i - 1] || V[i].scale(2).subtract(V[i + 1]), d = V[i + 2] || V[i + 1].scale(2).subtract(V[i]); for (let k = 0; k < 24; k++) fine.push(Vector3.CatmullRom(a, V[i], V[i + 1], d, k / 24)); } fine.push(V.at(-1));
    const L = [0]; for (let i = 1; i < fine.length; i++) L.push(L[i - 1] + Vector3.Distance(fine[i], fine[i - 1])); const all = L.at(-1), out = []; let j = 0; for (let i = 0; i < n; i++) { const w = all * i / (n - 1); while (j < fine.length - 2 && L[j + 1] < w) j++; out.push(Vector3.Lerp(fine[j], fine[j + 1], clamp((w - L[j]) / Math.max(1e-6, L[j + 1] - L[j]))).scale(length / all)); } return out; }
  step(dt, head, { yaw = 0, wave = [.5, .3], rate = 1.3, long = 2.1, settle = .8, sway = 0 } = {}) {
    const { n, gap, p } = this; this.t += dt; const back = head.fwd.scale(-1);
    // 1. the track her head leaves behind
    const tr = this.track; if (Vector3.Distance(tr[0], head.p) > gap * .4 || tr.length < 2) tr.unshift(head.p.clone()); let i = 1, j = 0, from = head.p, left = gap; const T = this.want; T[0].copyFrom(head.p);
    while (i < n) { const to = tr[j]; if (!to) { T[i].copyFrom(T[i - 1]).addInPlace(this.T[n - 1].scale(gap)); i++; continue; } const d = Vector3.Distance(from, to); if (d >= left) { from = Vector3.Lerp(from, to, left / d); T[i].copyFrom(from); left = gap; i++; } else { left -= d; from = to; j++; } } tr.length = Math.min(tr.length, j + 6);
    // 2. the shape she's holding
    glide(this, this.kv, 'k', this.shape ? 1 : 0, settle, dt); const c = Math.cos(yaw), s = Math.sin(yaw);
    if (this.shape && this.k > .001) for (let q = 1; q < n; q++) { const k = smooth(this.k * 1.9 - q / n * .9), l = this.line[q], a = this.t * .55 - q * .22, sw = sway * q / n, x = l.x + Math.sin(a) * sw, y = l.y + Math.sin(a * .8 + 1) * sw * .45, z = l.z + Math.cos(a * .9) * sw * .7; const w = T[q]; w.x += (head.p.x + x * c + z * s - w.x) * k; w.y += (head.p.y + y - w.y) * k; w.z += (head.p.z - x * s + z * c - w.z) * k; }
    // 3. the neck leaves the skull in the direction the skull points
    for (let q = 1; q < 7; q++) { const k = [0, .95, .78, .54, .32, .16, .06][q]; Vector3.LerpToRef(T[q], head.p.add(back.scale(q * gap)), k, T[q]); }
    // 4. the body is built from the neck back. Each bone TURNS towards where it should point, later and softer the nearer the tail. (It used to be pulled about by a
    //    spring at every joint: forty springs on one string shake each other. A turn can only arrive, it can't rattle). No joint bends further than BEND
    p[0].copyFrom(head.p); for (let q = 1; q < n; q++) { const D = this.D[q], d = T[q].subtract(T[q - 1]); if (d.lengthSquared() < 1e-6) d.copyFrom(D); d.normalize(); if (this.fresh) D.copyFrom(d); else { const k = near(dt, 11 - 7.5 * (q / n) * (.35 + .65 * this.k)); if (Vector3.Dot(D, d) < -.95) d.addInPlace(this.U[q].scale(.3)); Vector3.LerpToRef(D, d, k, D); D.normalize(); }
      const e = q > 1 ? this.D[q - 1] : back, dot = clamp(Vector3.Dot(D, e), -1, 1); if (dot < Math.cos(BEND)) { const side = D.subtract(e.scale(dot)); if (side.length() < 1e-3) side.copyFrom(this.U[q]); side.normalize(); D.copyFrom(e).scaleInPlace(Math.cos(BEND)).addInPlace(side.scaleInPlace(Math.sin(BEND))); } p[q].copyFrom(p[q - 1]).addInPlace(D.scale(gap)); }
    this.lay(dt, wave, rate, long); }
  // which way is up at each joint (carried along from the neck so she never flips over), and the wave
  lay(dt = 1, wave = [0, 0], rate = 1, long = 2) { const { n, p, P, U, T } = this, cut = this.fresh; let u = this.headUp || UP;
    for (let q = 0; q < n; q++) { const a = p[Math.max(0, q - 1)], b = p[Math.min(n - 1, q + 1)]; b.subtractToRef(a, T[q]); T[q].normalize(); const t = T[q], x = u.subtract(t.scale(Vector3.Dot(u, t))); if (x.length() < .05) x.copyFrom(U[q]); x.normalize(); const flat = 1 - Math.abs(t.y), y = UP.subtract(t.scale(t.y)); if (q > 1 && flat > .05) { y.normalize(); const dot = Vector3.Dot(x, y); Vector3.LerpToRef(x, y, (.10 + .30 * (.5 - .5 * dot)) * flat, x); x.normalize(); }
      Vector3.LerpToRef(U[q], x, cut ? 1 : near(dt, 9), U[q]); U[q].subtractInPlace(t.scale(Vector3.Dot(U[q], t))); if (U[q].length() < .1) U[q].copyFrom(x); U[q].normalize(); u = x; }
    for (let q = 0; q < n; q++) { const s = q / (n - 1), k = smooth((s - .04) / .30) * (.75 + .9 * s * s), a = s * Math.PI * 2 * long - this.t * rate, side = Vector3.Cross(U[q], T[q]); const j = this.shock >= 0 ? Math.exp(-(((s - this.shock) * 7) ** 2)) * (this.shockK || 0) : 0;                      // a jolt running down her (set by whoever hit her, or by her own fire)
      if (j > .01) side.addInPlace(U[q].scale(0)); P[q].copyFrom(p[q]).addInPlace(U[q].scale(j * 1.15)).addInPlace(side.scaleInPlace(Math.sin(a) * wave[0] * k)).addInPlace(U[q].scale(Math.sin(a * 1.0 + 1.35) * wave[1] * k)); }
    this.fresh = false; }
  // anywhere along her: s = 0 (neck) .. 1. Returns the point, its direction (towards the tail), up, side and thickness
  at(s) { const x = clamp(s) * (this.n - 1), i = Math.min(this.n - 2, Math.floor(x)), f = x - i, a = this.P[Math.max(0, i - 1)], b = this.P[i], c = this.P[i + 1], d = this.P[Math.min(this.n - 1, i + 2)], p = Vector3.CatmullRom(a, b, c, d, f), t = Vector3.CatmullRom(a, b, c, d, Math.min(1, f + .05)).subtract(Vector3.CatmullRom(a, b, c, d, Math.max(0, f - .05))).normalize(), u = Vector3.Lerp(this.U[i], this.U[i + 1], f); u.subtractInPlace(t.scale(Vector3.Dot(u, t))).normalize(); return { p, t, u, side: Vector3.Cross(u, t), r: this.r[i] + (this.r[i + 1] - this.r[i]) * f }; }
}
