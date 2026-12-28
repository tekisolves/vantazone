// FOLDING ARMOUR for anyone: plates that come out of something they already wear, one after another, and go back in.
//   const armour = new Armour(plates, [[mesh, plateOfEachPoint], ...]);   armour.wear('mask', true);   armour.tick(dt)
// A plate = { group, order: when it moves (0 first .. 1 last), stow: where it hides, axis + swing: how it folds round that point (degrees) }
// WORN, the plates RIDE: each hangs on its own small spring. armour.feel(thrown, flare): thrown = how hard the body is being thrown about, flare = 0..1 how far they stand open
// (they lift like scales when she brakes, lie flat at speed, and jump and settle when she lands). The later a plate folds out, the looser it sits, so a knock runs through them.
// It only does work while something is moving: stowed or at rest, it costs nothing but the drawing. armour.onClick(k) is called as each plate locks, for the sound.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { clamp } from './spring.js';
export const FOLD = { time: { mask: .85, body: 1.0 }, each: .38 };       // the whole thing, in seconds; and how much of that one plate takes
// out fast, a touch too far, then it locks
const snap = x => { x = clamp(x) - 1; return 1 + 2.1 * x * x * x + 1.1 * x * x; };

export class Armour {
  constructor(plates, meshes) { this.plates = plates; this.onClick = () => {}; this.groups = {}; for (const p of plates) this.groups[p.group] = { on: 0, want: 0 }; this.parts = meshes.map(([mesh, uv]) => { const rest = mesh.getVerticesData('position').slice(), n = rest.length / 3, of = new Uint8Array(n); for (let i = 0; i < n; i++) of[i] = Math.round(uv[i * 2]); mesh.setVerticesData('position', rest.slice(), true); return { mesh, rest, of, out: new Float32Array(rest.length) }; });
    this.how = plates.map(p => ({ stow: Vector3.FromArray(p.stow), axis: Vector3.FromArray(p.axis), was: 0, lift: 0, liftV: 0, slip: new Vector3(), slipV: new Vector3(), out: new Vector3() })); this.thrown = Vector3.Zero(); this.flare = 0;
    // which way is outward, for each plate
    const [mesh, uv] = meshes[0], N = mesh.getVerticesData('normal'); for (let i = 0; i < N.length / 3; i++) this.how[Math.round(uv[i * 2])].out.addInPlaceFromFloats(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); for (const h of this.how) h.out.normalize(); this.draw(); }
  wears(g) { return !!this.groups[g]?.want; }
  wear(g, on) { if (this.groups[g]) this.groups[g].want = on ? 1 : 0; }
  feel(thrown, flare = 0) { this.thrown.copyFrom(thrown); this.flare = flare; }
  ride(dt) { let live = 0; const n = Math.ceil(dt / .012), h = dt / n; this.how.forEach((w, i) => { const p = this.plates[i]; if (this.groups[p.group].on <= p.order) return; const k = 30 - 13 * p.order, knock = -Vector3.Dot(this.thrown, w.out), lift = this.flare * .020 * (.5 + p.order) + clamp(knock * .00045, 0, .016); for (let s = 0; s < n; s++) { w.liftV += ((lift - w.lift) * k * k - .62 * k * w.liftV) * h; w.lift = Math.max(-.003, w.lift + w.liftV * h); for (const a of ['x', 'y', 'z']) { w.slipV[a] += ((clamp(-this.thrown[a] * .00026, -.008, .008) - w.slip[a]) * k * k - .7 * k * w.slipV[a]) * h; w.slip[a] += w.slipV[a] * h; } } live = Math.max(live, Math.abs(w.liftV) + w.slipV.length(), Math.abs(w.lift - (w.drawn || 0)) * 20); }); return live > .004; }
  tick(dt) { let moving = this.ride(dt); for (const k in this.groups) { const g = this.groups[k]; if (g.on === g.want) continue; moving = true; const step = dt / (FOLD.time[k] || 1); g.on = g.want ? Math.min(1, g.on + step) : Math.max(0, g.on - step * 1.25); } if (moving) this.draw(); return moving; }
  draw() { const M = this.plates.map((p, i) => { const h = this.how[i], u = clamp((this.groups[p.group].on - p.order * (1 - FOLD.each)) / FOLD.each), e = snap(u); if ((u >= 1) !== (h.was >= 1)) this.onClick(p.order); h.was = u; h.drawn = h.lift; const full = u >= 1 ? 1 : 0; return { u, dx: (h.out.x * h.lift + h.slip.x) * full, dy: (h.out.y * h.lift + h.slip.y) * full, dz: (h.out.z * h.lift + h.slip.z) * full, size: u <= 0 ? 0 : Math.min(1, .12 + u * 2.2), q: Quaternion.RotationAxis(h.axis, (1 - e) * p.swing * Math.PI / 180), stow: h.stow }; });
    const v = new Vector3(), w = new Vector3(), any = Object.values(this.groups).some(g => g.on > 0);
    for (const { mesh, rest, of, out } of this.parts) { mesh.setEnabled(any); if (!any) continue; for (let i = 0; i < of.length; i++) { const m = M[of[i]], o = i * 3; v.set(rest[o] - m.stow.x, rest[o + 1] - m.stow.y, rest[o + 2] - m.stow.z).scaleInPlace(m.size).applyRotationQuaternionToRef(m.q, w); out[o] = m.stow.x + w.x + m.dx; out[o + 1] = m.stow.y + w.y + m.dy; out[o + 2] = m.stow.z + w.z + m.dz; } mesh.updateVerticesData('position', out); } }
}
