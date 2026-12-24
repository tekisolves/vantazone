// FOUR FEET ON REAL GROUND, for any four-legged beast. A paw that is down STAYS where it is while the body moves over it; then it lifts, swings and lands where the body is going to be.
//   const gait = new Gait(legs, groundAt);   gait.step(dt, walker)  moves the feet     gait.legs()  bends the legs to meet them (after every other bone is set)
// legs = [{ bones: [upper, lower, pastern, paw], home: [x, z], tall, side: 1 left | -1 right, hind: bool }]   home = where the paw stands when he's still, tall = how high the ankle joint sits
// The order the feet land in is what makes a walk a walk (Hildebrand, 'The Quadrupedal Gaits of Vertebrates', 1989):
//   walk    four even beats: left hind, left fore, right hind, right fore      trot    the diagonal pairs together      gallop  hinds, then fores, then nothing: all four in the air
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { clamp, smooth, near } from './spring.js';
const lerp = (a, b, k) => a + (b - a) * k, frac = x => x - Math.floor(x), T = new Matrix();
//               left hind, left fore, right hind, right fore: when each one lands, as a share of a stride
const ORDER = { walk: [0, .25, .5, .75], trot: [0, .5, .5, 1], gallop: [0, .42, .13, .56] };
export const PACE = { trot: 6, gallop: 10.5, stride: v => 2.9 + .58 * v, down: v => v < 6 ? lerp(.70, .50, v / 6) : lerp(.50, .27, clamp((v - 6) / 7)) };      // speeds where he changes gait (m/s), how long a stride is, how much of it a paw is down

// turn bone b so that its own direction `own` (or its child) points along dir in the world
export function aim(b, own, dir) { b.parent.getWorldMatrix().invertToRef(T); const want = Vector3.TransformNormal(dir, T).normalize(), cur = own.applyRotationQuaternion(b.rotationQuaternion).normalize(), q = Quaternion.Identity(); Quaternion.FromUnitVectorsToRef(cur, want, q); q.multiplyToRef(b.rotationQuaternion, b.rotationQuaternion); b.computeWorldMatrix(true); }

export class Gait {
  constructor(legs, ground) { this.ground = ground; this.cycle = 0; this.k = 0; this.want = 1; this.beat = 0; this.feet = legs.map((l, i) => ({ ...l, i: [0, 1, 2, 3][(l.side > 0 ? 0 : 2) + (l.hind ? 0 : 1)], p: new Vector3(), from: new Vector3(), up: 0, u: -1, rush: -1, own: null, k: 0, to: null })); const seen = new Set(); this.line = []; for (const l of legs) { const up = []; for (let n = l.bones[0].parent; n; n = n.parent) up.unshift(n); for (const n of up) if (!seen.has(n)) { seen.add(n); this.line.push(n); } } this.onStep = () => {}; }
  homeOf(f, w, ahead = 0) { const y = w.yaw + w.rate * ahead, s = Math.sin(y), c = Math.cos(y), my = w.yaw + w.rate * ahead * .5, x = -f.side * f.home[0], z = f.home[1] + (f.hind ? this.under || 0 : this.reach || 0);                    // reach: forepaws further forward, under: hind paws further in (lying down)
    return new Vector3(w.p.x + Math.sin(my) * w.v * ahead + x * c + z * s, 0, w.p.z + Math.cos(my) * w.v * ahead - x * s + z * c); }
  // put every paw under him at once (after a cut, or a landing)
  place(w) { for (const f of this.feet) { f.p.copyFrom(this.homeOf(f, w)); f.u = f.rush = -1; f.up = 0; } }
  step(dt, w) { this.k += (this.want - this.k) * near(dt, 9); const v = Math.abs(w.v), still = v < .35 && Math.abs(w.rate) < .12, S = PACE.stride(v), time = Math.max(.42, S / Math.max(v, 1.6)), down = PACE.down(v), a = smooth((v - PACE.trot + 1.2) / 2.4), g = smooth((v - PACE.gallop + 1.2) / 2.4); this.gallop = g; this.moving = still ? 0 : 1;
    if (!still) this.cycle += dt / time; let lifted = this.feet.filter(f => f.u >= 0).length; this.down = 0;
    for (const f of this.feet) { const off = lerp(lerp(ORDER.walk[f.i], ORDER.trot[f.i], a), ORDER.gallop[f.i], g), ph = frac(this.cycle - off + 1);
      if (still) { f.rush = -1; const home = this.homeOf(f, w); if (f.u < 0 && lifted < 2 && Math.hypot(home.x - f.p.x, home.z - f.p.z) > .45) { f.u = 0; f.from.copyFrom(f.p); lifted++; } if (f.u >= 0) { f.u += dt / .42; f.p = Vector3.Lerp(f.from, home, smooth(f.u)); f.up = Math.sin(Math.PI * clamp(f.u)) * .45; if (f.u >= 1) this.land(f, v); } }
      else if (f.rush >= 0) { f.rush += dt / .26; const to = this.homeOf(f, w, .26 * (1 - Math.min(1, f.rush)) + .1), e = smooth(f.rush); f.p.set(lerp(f.from.x, to.x, e), 0, lerp(f.from.z, to.z, e)); f.up = Math.sin(Math.PI * clamp(f.rush)) * .7; f.u = clamp(f.rush); if (f.rush >= 1) { f.rush = -1; this.land(f, v); } }        // a paw that got left behind catches up with one quick step
      else if (ph > down) { if (f.u < 0) f.from.copyFrom(f.p); f.u = (ph - down) / (1 - down); const left = (1 - f.u) * (1 - down) * time, to = this.homeOf(f, w, left + down * time * .5), e = smooth(f.u); f.p.set(lerp(f.from.x, to.x, e), 0, lerp(f.from.z, to.z, e)); f.up = Math.sin(Math.PI * Math.pow(f.u, .8)) * (.55 + .07 * v); }
      else { if (f.u >= 0) this.land(f, v); const h = this.homeOf(f, w), far = Math.hypot(h.x - f.p.x, h.z - f.p.z); if (far > 2.9 - .8 * g) { f.rush = 0; f.u = 0; f.from.copyFrom(f.p); } }
      if (f.u < 0) this.down++; } }
  land(f, v) { f.u = -1; f.up = 0; this.onStep(f, v); }
  // a paw can be asked to do something else (bat at a moth, hold something down): where, and how much
  use(i, to, k) { const f = this.feet[i]; f.to = to; f.k = k; }
  legs() { if (this.k < .002) return; for (const n of this.line) n.computeWorldMatrix(true);
    for (const f of this.feet) { const B = f.bones; for (const b of B) b.computeWorldMatrix(true); const [a, b, c, d] = B.map(x => x.getAbsolutePosition().clone()), drop = d.subtract(c), knee = b.subtract(a.add(c).scale(.5)), toe = f.own || (f.own = B[3].getChildren()[0]?.position?.clone() || new Vector3(0, 0, 1)), flat = Vector3.TransformNormal(toe, B[3].getWorldMatrix()).normalize();
      const goal = new Vector3(f.p.x, this.ground(f.p.x, f.p.z) + f.tall + f.up, f.p.z); if (f.k > 0 && f.to) Vector3.LerpToRef(goal, f.to, f.k, goal); const paw = Vector3.Lerp(d, goal, this.k), hang = f.u >= 0 ? Math.sin(Math.PI * clamp(f.u)) * this.k * (f.hind ? .55 : .85) : 0;
      // ankle: hangs back while the paw is in the air
      const back = Vector3.Cross(Vector3.Up(), Vector3.Cross(flat, Vector3.Up())).normalize().scale(-1), l3 = drop.length(), dir = drop.scale(1 / l3).add(back.scale(hang)).normalize(), ank = paw.subtract(dir.scale(l3)), l1 = Vector3.Distance(a, b), l2 = Vector3.Distance(b, c), to = ank.subtract(a), r = clamp(to.length(), Math.abs(l1 - l2) + .05, (l1 + l2) * .998); to.normalize();
      const side = knee.subtract(to.scale(Vector3.Dot(knee, to))).normalize(), x = (l1 * l1 - l2 * l2 + r * r) / (2 * r), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); aim(B[0], B[1].position, to.scale(x).add(side.scale(h))); B[1].computeWorldMatrix(true); B[2].computeWorldMatrix(true);
      aim(B[1], B[2].position, a.add(to.scale(r)).subtract(B[1].getAbsolutePosition())); B[2].computeWorldMatrix(true); aim(B[2], B[3].position, dir); B[3].computeWorldMatrix(true); aim(B[3], toe, flat.add(new Vector3(0, -hang * 1.1, 0)).normalize()); } }
}
