// FOLDING ARMOUR for anyone: plates that come out of something they already wear, one after another, and go back in.
//   const armour = new Armour(plates, [[mesh, plateOfEachPoint], ...]);   armour.wear('mask', true);   armour.tick(dt)
// A plate = { group, order: when it moves (0 first .. 1 last), stow: where it hides, axis + swing: how it folds round that point (degrees) }
// It only does work while something is moving: worn or stowed, it costs nothing but the drawing. armour.onClick(k) is called as each plate locks, for the sound.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { clamp } from './spring.js';
export const FOLD = { time: { mask: .85, body: 1.0 }, each: .38 };       // the whole thing, in seconds; and how much of that one plate takes
// out fast, a touch too far, then it locks
const snap = x => { x = clamp(x) - 1; return 1 + 2.1 * x * x * x + 1.1 * x * x; };

export class Armour {
  constructor(plates, meshes) { this.plates = plates; this.onClick = () => {}; this.groups = {}; for (const p of plates) this.groups[p.group] = { on: 0, want: 0 }; this.parts = meshes.map(([mesh, uv]) => { const rest = mesh.getVerticesData('position').slice(), n = rest.length / 3, of = new Uint8Array(n); for (let i = 0; i < n; i++) of[i] = Math.round(uv[i * 2]); mesh.setVerticesData('position', rest.slice(), true); return { mesh, rest, of, out: new Float32Array(rest.length) }; });
    this.how = plates.map(p => ({ stow: Vector3.FromArray(p.stow), axis: Vector3.FromArray(p.axis), was: 0 })); this.draw(); }
  wears(g) { return !!this.groups[g]?.want; }
  wear(g, on) { if (this.groups[g]) this.groups[g].want = on ? 1 : 0; }
  tick(dt) { let moving = false; for (const k in this.groups) { const g = this.groups[k]; if (g.on === g.want) continue; moving = true; const step = dt / (FOLD.time[k] || 1); g.on = g.want ? Math.min(1, g.on + step) : Math.max(0, g.on - step * 1.25); } if (moving) this.draw(); return moving; }
  draw() { const M = this.plates.map((p, i) => { const h = this.how[i], u = clamp((this.groups[p.group].on - p.order * (1 - FOLD.each)) / FOLD.each), e = snap(u); if ((u >= 1) !== (h.was >= 1)) this.onClick(p.order); h.was = u; return { u, size: u <= 0 ? 0 : Math.min(1, .12 + u * 2.2), q: Quaternion.RotationAxis(h.axis, (1 - e) * p.swing * Math.PI / 180), stow: h.stow }; });
    const v = new Vector3(), w = new Vector3(), any = Object.values(this.groups).some(g => g.on > 0);
    for (const { mesh, rest, of, out } of this.parts) { mesh.setEnabled(any); if (!any) continue; for (let i = 0; i < of.length; i++) { const m = M[of[i]], o = i * 3; v.set(rest[o] - m.stow.x, rest[o + 1] - m.stow.y, rest[o + 2] - m.stow.z).scaleInPlace(m.size).applyRotationQuaternionToRef(m.q, w); out[o] = m.stow.x + w.x; out[o + 1] = m.stow.y + w.y; out[o + 2] = m.stow.z + w.z; } mesh.updateVerticesData('position', out); } }
}
