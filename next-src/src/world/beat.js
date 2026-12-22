// ON TWOS (0.87): limited animation, on purpose. In hand-drawn anime, and in Spider-Verse, a figure that isn't the hero of the shot holds
// each drawing for two or three frames while the camera and the hero move on every frame. The eye reads it as style, not as slowness, and
// it lets a small studio (here: a small phone) put its best work where you are looking. So:
//   the hero, and the two fighters nearest to you      a new pose every frame
//   the next ones                                      a pose held for 2 frames ("on twos")
//   the far ones                                       3 or 4
//   anyone in the middle of a blow, a fall or a hit    every frame, wherever he is: impacts are never held
// Only the POSE is held. Where he is still moves every frame, so nobody stutters across the ground.
// How: every layer that shapes a body (inertia, style, feet, limbs, guard) asks ch.beat first. On a held frame it does nothing, the pose
// that was on screen is put back over the raw clip, and his skeleton isn't worked out again. The next new pose gets all the time that passed.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';

export const BEAT = { on: true, full: 2, near: 7, far: 20 };   // full: how many get every frame if nearer than `near` m; beyond `far` m: 3 or 4
const casts = new WeakMap();

export function addBeat(scene, ch, npc, skeletons) {
  const B = ch.beat = { skip: false, pose: 0, n: 1, dt: 1 / 60, acc: 0, d: 0, npc };
  const nodes = Object.values(ch.nodes).filter(n => n.rotationQuaternion).map(n => ({ n, q: new Quaternion(), p: new Vector3() }));
  let all = casts.get(scene); if (!all) casts.set(scene, all = start(scene)); all.push({ ch, B, nodes, k: all.length });
  if (npc) for (const sk of skeletons) { const o = sk.prepare; sk.prepare = function (d) { if (d || this._vzPose !== B.pose) { this._vzPose = B.pose; o.call(this, d); } }; }   // (once for each new pose; also right when he first comes into view)
  return B;
}
function start(scene) {
  const all = []; let f = 0;
  scene.onBeforeAnimationsObservable.add(() => {
    f++; const ms = scene.getEngine().getDeltaTime(), dt = Math.min(.25, ms / 1000), cam = scene.activeCamera?.globalPosition; let a = 1e9, b = 1e9;
    for (const c of all) if (c.B.npc && c.ch.root.isEnabled()) { const p = c.ch.root.position, d = c.B.d = cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) - 4 : 0; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    for (const c of all) { const { ch, B } = c; B.acc += dt;
      if (!ch.root.isEnabled()) { B.skip = true; B.asleep = true; B.acc = 0; continue; }                              // not in the scene: no work at all
      const still = !BEAT.on || !B.npc || B.asleep || ch.boss || ch.state.F || ch.clipHold > 0 || ch.air || ch.down > 0 || ch.hitT > 0; B.asleep = false;
      B.n = still || (B.d <= b && B.d < BEAT.near) ? 1 : B.d < BEAT.far ? 2 : ms < 24 ? 4 : 3;
      B.skip = B.n > 1 && (f + c.k) % B.n !== 0;
      if (B.skip) for (const x of c.nodes) { x.q.copyFrom(x.n.rotationQuaternion); x.p.copyFrom(x.n.position); }     // what is on screen now...
      else { B.dt = B.acc; B.acc = 0; B.pose++; } }
  });
  scene.onAfterAnimationsObservable.add(() => { for (const c of all) if (c.B.skip && !c.B.asleep) for (const x of c.nodes) { x.n.rotationQuaternion.copyFrom(x.q); x.n.position.copyFrom(x.p); } });   // ...stays on screen
  return all;
}
// the time a layer should move on by: all that passed since his last new pose (never a leap)
export const beatDt = (ch, scene, max = .05) => ch.beat ? Math.min(max * Math.min(2, ch.beat.n), ch.beat.dt) : Math.min(max, scene.getEngine().getDeltaTime() / 1000);
