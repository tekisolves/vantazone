// BODY GUARD (0.50): a character must never vanish.
//
// Two ways a skinned character disappears in a WebGL game, both found in the 18 Dec research:
//   1. ONE BAD NUMBER. If a single bone's angle becomes NaN ("not a number": the result of an impossible sum, e.g. turning toward a
//      zero-length direction), every vertex tied to that bone is drawn nowhere. If it is the hips, the whole body and all his clothes
//      go at once. Worse, the layers that REMEMBER last frame (the smoothing between moves, the arm and cloth springs, the coat tails)
//      would keep that bad number for ever: invisible until reload. The old safety net (player.sane) only checked his position.
//      So, every frame, after every animation layer: check every bone. All good: remember this pose. Anything bad: put back the last
//      good pose, wipe every memory layer, and log it (VZN.SAFE, code 'pose') so it can be traced.
//   2. A WRONG BOX. The engine decides what is on screen from a box measured in the T-pose. It does not follow the animation (Babylon
//      forum: "the bounding boxes aren't following the bones"), and ours was only 28 cm deep. A body bent, lying or reaching outside it
//      could be judged off-screen and not drawn. roomy() gives every character a box big enough for any pose; the hero is always drawn.
// Cost: ~55 bones x 8 numbers checked and copied per character per frame. Nothing measurable.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { report } from '../safety.js';

const ok = q => Number.isFinite(q.x + q.y + q.z + q.w);
const okV = v => Number.isFinite(v.x + v.y + v.z);

export class BodyGuard {
  constructor(ch) {
    this.ch = ch;
    const body = ch.meshes.find(m => m.skeleton);
    // every bone that moves through a node (the skeleton's own and the 30 finger bones); the coat strings guard themselves (coat.js)
    this.nodes = body.skeleton.bones.map(b => b._linkedTransformNode).filter(n => n?.rotationQuaternion);
    this.good = this.nodes.map(n => ({ q: n.rotationQuaternion.clone(), p: n.position.clone() }));
    this.fixes = 0;
    ch.scene.onAfterAnimationsObservable.add(() => this.check());   // (added after the style, feet and limbs layers: sees their result)
  }
  check() {
    if (this.ch.beat?.skip) return;   // (0.87 a held pose was checked when it was made)
    if (!this.ch.limbs?.dead) this.ch.limbs?.hinge?.legs();
    const N = this.nodes, G = this.good; let bad = -1;
    for (let i = 0; i < N.length; i++) if (!ok(N[i].rotationQuaternion) || !okV(N[i].position)) { bad = i; break; }
    if (bad < 0) { for (let i = 0; i < N.length; i++) { G[i].q.copyFrom(N[i].rotationQuaternion); G[i].p.copyFrom(N[i].position); } return; }
    // put the last good pose back and make every layer forget
    for (let i = 0; i < N.length; i++) { N[i].rotationQuaternion.copyFrom(G[i].q); N[i].position.copyFrom(G[i].p); }
    const ch = this.ch; ch.inertia?.reset(); ch.limbs?.reset(); ch.outfit?.worn?.reset?.(); ch.tails?.reset?.();
    this.fixes++;
    report(new Error('bad pose on ' + N[bad].name + ' (put back)'), 'pose', false);
  }
}

// give a skinned mesh a box big enough for every pose it can take (arms up, lying down, reaching for the ground): 2 x half in each
// direction around its middle at least (hero 2.3 m; troopers 1.1 m, so a phone doesn't draw the ones just off the screen's edge). Mesh space; Babylon keeps it until the mesh's points are replaced.
export function roomy(mesh, half = 1.15) {
  const b = mesh.getBoundingInfo(), c = b.boundingBox.center, e = b.boundingBox.extendSize;
  const h = new Vector3(Math.max(e.x, half), Math.max(e.y, half), Math.max(e.z, half));
  mesh.setBoundingInfo(new BoundingInfo(c.subtract(h), c.add(h)));
}
