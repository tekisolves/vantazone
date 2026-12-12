// THE RUNNER'S STYLE LAYER (0.14): turns a normal-guy body into a sleek one, on top of every animation.
// Why: the free animation library is plain, everyday motion. Games that look cool push poses past real life
// (Overwatch's animators "break" a pose to make it read; anime does it on every key frame), and they build the final
// pose in LAYERS: base clip + additive adjustments (Crysis 2, Naughty Dog, Overwatch's first-person springs).
// This file is that additive layer. After the clips and the torso twist are applied, each frame it bends a few bones
// by small angles around the BODY's own axes (right / forward / up), so the same numbers work on every clip:
//   hunch   spine forward, head back up: a runner's line, eyes on the target (grows with speed)
//   proud   chest up, chin down: the combat-ready stand ("poised to attack" when idle)
//   bank    spine leans into turns, side to side (the lean now lives in the spine, not the whole body)
//   recoil  a short kick of the chest and gun arm per shot, on a spring, so shots have weight
//   slide   lean back, free arm trailing, gun arm up: the slide reads as a move, not a crouch
//   lead    the head turns a little INTO turns before the body (people look where they're going)
//   coil    knees-and-spine compress on landing, then spring back
// Cost: about 10 bone rotations per frame for the hero only. Troopers don't get it.
import { Space } from '@babylonjs/core/Maths/math.axis';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const SPINE = ['spine_01', 'spine_02', 'spine_03'];
export function makeStyle(scene, ch) {
  const n = name => ch.nodes[name + '_' + ch.tag];
  const spine = SPINE.map(n).filter(Boolean), neck = n('neck_01'), head = n('Head'),
    armL = n('upperarm_l'), armR = n('upperarm_r'), foreR = n('lowerarm_r'), clavL = n('clavicle_l');
  const p = { hunch: 0, proud: 0, bank: 0, recoil: 0, slide: 0, lead: 0, coil: 0, armTrail: 0, enabled: true };
  const R = new Vector3(), F = new Vector3(), U = new Vector3(0, 1, 0);
  const rot = (node, axis, a) => { if (node && Math.abs(a) > 1e-4) node.rotate(axis, a, Space.WORLD); };
  // (SIGN: +a about the body's RIGHT axis tips the bone FORWARD in this rig; measured by tests/pose.py)
  scene.onAfterAnimationsObservable.add(() => {
    if (!p.enabled || ch.state.F === 'Death01') return;
    const m = ch.root.getWorldMatrix(); Vector3.TransformNormalToRef(Vector3.Right(), m, R); R.normalize();
    Vector3.TransformNormalToRef(Vector3.Forward(), m, F); F.normalize();
    // spine bends: spread over the three spine bones so the back curves instead of folding at one joint
    const fwdBend = p.hunch + p.coil * .9 - p.proud * .35 - p.slide * .55 - p.recoil * .5;
    for (const s of spine) { rot(s, R, fwdBend / spine.length * SIGN); rot(s, F, -p.bank / spine.length); }
    // head and neck: take back most of the bend so the eyes stay level on the target; chin down when proud; lead turns
    const headBack = -(p.hunch + p.coil * .9) * .8 + p.proud * .25 + p.slide * .4;
    rot(neck, R, headBack * .5 * SIGN); rot(head, R, headBack * .5 * SIGN); rot(head, U, p.lead);
    // arms: the gun arm rides the recoil; in a slide the free (left) arm trails low and back for balance
    rot(armR, R, -p.recoil * .9 * SIGN); rot(foreR, R, -p.recoil * .5 * SIGN);
    rot(clavL, R, -p.proud * .15 * SIGN);
    rot(armL, R, -p.armTrail * SIGN); rot(armL, F, p.armTrail * .6);
  });
  return p;
}
export let SIGN = 1;   // set once by the pose test if the rig turns out the other way
export function setStyleSign(s) { SIGN = s; }
