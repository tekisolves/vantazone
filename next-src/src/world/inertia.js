// INERTIALIZATION (0.44). After Bollo, "Inertialization: High-Performance Animation Transitions in Gears of War" (GDC 2018).
// When he changes move, the new move takes over AT ONCE. All we keep is the DIFFERENCE to the pose you were just looking at, and that
// melts away the way a body's own inertia would. So nothing pops, nothing is the mushy average of two moves (what a cross-fade gives),
// and a flick of the stick still answers immediately: light, but never snappy. Used by the hero and every trooper.
//   signature() = a text that changes when the move changes.   half = how long until half the difference is gone (s): bigger = softer
import { beatDt } from './beat.js';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';

export function makeInertia(scene, root, nodes, signature, half = .075, ch = null) {
  const bones = nodes.map(node => ({ node, last: node.rotationQuaternion.clone(), prev: node.rotationQuaternion.clone(), x: new Vector3(), v: new Vector3() }));
  const qo = new Quaternion(), qi = new Quaternion(), Y = 2 * Math.LN2 / half;
  // a turn as an arrow: its direction is the axis, its length the angle. (Arrows can be added and damped, turns can't)
  const toArrow = (q, out) => { const s = q.w < 0 ? -1 : 1, l = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z), k = s * (l < 1e-5 ? 2 : 2 * Math.atan2(l, q.w * s) / l); out.set(q.x * k, q.y * k, q.z * k); };
  const toTurn = (v, out) => { const a = v.length(), k = a < 1e-5 ? .5 : Math.sin(a / 2) / a; out.set(v.x * k, v.y * k, v.z * k, Math.cos(a / 2)); };
  let was = null, live = 0, late = false;
  scene.onAfterAnimationsObservable.add(() => {
    if (!root.isEnabled(false) || ch?.beat?.skip) return; const dt = Math.max(1e-3, ch ? beatDt(ch, scene) : Math.min(.05, scene.getEngine().getDeltaTime() / 1000)), now = signature(), changed = was !== null && now !== was; was = now;
    // 0.103 ONE FRAME LATE, ON PURPOSE. On the frame a move starts the engine still mixes the old clip in at full weight next to the new one: a pose that belongs to neither.
    // Measuring against THAT sent every joint the wrong way for the next few frames (a leg flicked 80 degrees on landing). So on that frame he keeps the way he was
    // moving, and the difference is measured on the next, against the real new pose. (A captured blow, M_..., is measured at once as before: its first frame counts.)
    const blow = /\|M_/.test(now), hold = changed && !blow, hit = blow ? changed : late && !changed; late = hold || late && changed;
    if (hold) { const k = Math.min(1.5, dt * 60); for (const b of bones) { const q = b.node.rotationQuaternion; Quaternion.InverseToRef(b.prev, qi); b.last.multiplyToRef(qi, qo); toArrow(qo, b.v); b.v.scaleInPlace(Math.min(1, k) * .85); toTurn(b.v, qo); b.prev.copyFrom(b.last); qo.multiplyToRef(b.last, q); q.normalize(); b.last.copyFrom(q); b.v.setAll(0); b.x.setAll(0); if (!Number.isFinite(q.w)) { q.copyFrom(b.prev); b.last.copyFrom(q); } } return; }
    if (hit) live = .7; else live -= dt; const e = Math.exp(-Y * dt);
    for (const b of bones) { const q = b.node.rotationQuaternion;
      if (hit) {                                                          // a new move: measure how far the old pose is from it, and how fast the bone was turning
        Quaternion.InverseToRef(q, qi); b.last.multiplyToRef(qi, qo); toArrow(qo, b.x); if (b.x.length() > 2.6) b.x.setAll(0);
        Quaternion.InverseToRef(b.prev, qi); b.last.multiplyToRef(qi, qo); toArrow(qo, b.v); b.v.scaleInPlace(.6 / dt); const l = b.v.length(); if (l > 7) b.v.scaleInPlace(7 / l); }
      else if (live > 0) for (const a of ['x', 'y', 'z']) { const j = b.v[a] + b.x[a] * Y, k = j * dt; b.x[a] = e * (b.x[a] + k); b.v[a] = e * (b.v[a] - k * Y); }   // critically damped, solved exactly (Holden, "Spring-It-On")
      if (!Number.isFinite(b.x.x + b.x.y + b.x.z + b.v.x + b.v.y + b.v.z)) { b.x.setAll(0); b.v.setAll(0); }   // (0.50: a bad number never stays in here)
      if (live > 0) { toTurn(b.x, qo); qo.multiplyToRef(q, q); }
      b.prev.copyFrom(b.last); b.last.copyFrom(q); } });
  // 0.50 forget everything (world/guard.js calls this if the pose ever went bad)
  return { reset() { live = 0; for (const b of bones) { b.x.setAll(0); b.v.setAll(0); b.last.copyFrom(b.node.rotationQuaternion); b.prev.copyFrom(b.last); } } };
}
