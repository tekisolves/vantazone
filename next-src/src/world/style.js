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
// 0.15 ANIME KEY POSES: hand-made poses layered on top of the clips, the way anime animators work: strong, clear
// silhouettes that the body SNAPS into and out of (fast ease, never a hard cut, so it reads sharp but stays smooth).
// Each pose = a list of [bone, axis, angle]: rotate that bone around the BODY's right (R) / forward (F) / up (U) axis.
// Signs measured on this rig (tests/poses.py): +R tips the spine forward and swings an arm DOWN from the aim pose
// (so ~+2.7 takes an aimed arm down and back); +F rolls toward the body's left; +U turns left. Poses are made on the aim base.
export const POSES = {
  // NINJA RUN (Naruto): torso folded well forward, head up on the target, both arms swept straight back
  ninja: [['spine_01', 'R', .22], ['spine_02', 'R', .22], ['spine_03', 'R', .2], ['neck_01', 'R', -.3], ['Head', 'R', -.3],
    ['upperarm_l', 'R', 2.75], ['upperarm_r', 'R', 2.75], ['upperarm_l', 'F', -.22], ['upperarm_r', 'F', .22],
    ['lowerarm_l', 'R', -.25], ['lowerarm_r', 'R', -.25], ['clavicle_l', 'R', .15], ['clavicle_r', 'R', .15]],
  // FLASH STEP: a low, forward-thrown dash line (seen for a blink inside the smear)
  dash: [['spine_01', 'R', .25], ['spine_02', 'R', .25], ['spine_03', 'R', .2], ['Head', 'R', -.35],
    ['upperarm_l', 'R', 2.6], ['upperarm_r', 'R', 2.6], ['upperarm_l', 'F', -.3], ['upperarm_r', 'F', .3]],
  // BRAKE: the stop after a flash step: crouched, chest over the knees, free hand out for balance
  brake: [['spine_01', 'R', .2], ['spine_02', 'R', .15], ['Head', 'R', -.25], ['upperarm_l', 'F', -.9], ['upperarm_l', 'R', .5]],
  // THREE-POINT LANDING: chest down over the front knee, head down, free fist planted on the ground
  land3: [['spine_01', 'R', .3], ['spine_02', 'R', .3], ['spine_03', 'R', .2], ['neck_01', 'R', .15], ['Head', 'R', .2],
    ['upperarm_l', 'R', .9], ['upperarm_l', 'F', -.2], ['lowerarm_l', 'R', -.2], ['upperarm_r', 'F', .5]],
  // AKIRA SLIDE: lying back into the slide, free hand dragging the ground, gun arm out front
  akira: [['spine_01', 'R', -.32], ['spine_02', 'R', -.3], ['spine_03', 'R', -.2], ['neck_01', 'R', .35], ['Head', 'R', .3],
    ['spine_02', 'F', .25], ['upperarm_r', 'R', .55], ['upperarm_l', 'R', 1.35], ['upperarm_l', 'F', -.45], ['lowerarm_l', 'R', -.2]],
  // TACTICAL SPRINT (0.20, replaces the Naruto run; Call of Duty's tac sprint): gun hand up by the shoulder, muzzle at
  // the sky, elbow tucked; the free arm bent ~90 degrees and PUMPING in time with the legs (added live, below); chest
  // a touch forward, eyes up. Shooting mid-sprint drops straight into the aim (player.js), with wider spread.
  tac: [['spine_01', 'R', .1], ['spine_02', 'R', .1], ['neck_01', 'R', -.08], ['Head', 'R', -.12],
    ['upperarm_r', 'R', 1.25], ['upperarm_r', 'F', .25], ['lowerarm_r', 'R', -1.7], ['hand_r', 'R', -.3],
    ['upperarm_l', 'R', 2.3], ['upperarm_l', 'F', -.15], ['lowerarm_l', 'R', -1.0]],
  // COOL IDLE: weight on one hip, gun hand resting by the shoulder, head tilted a touch
  chill: [['pelvis', 'F', .06], ['spine_02', 'F', -.08], ['Head', 'F', .08], ['Head', 'U', .12]],
};
export function makeStyle(scene, ch) {
  const n = name => ch.nodes[name + '_' + ch.tag];
  const spine = SPINE.map(n).filter(Boolean), neck = n('neck_01'), head = n('Head'),
    armL = n('upperarm_l'), armR = n('upperarm_r'), foreR = n('lowerarm_r'), clavL = n('clavicle_l');
  const p = { hunch: 0, proud: 0, bank: 0, recoil: 0, slide: 0, lead: 0, coil: 0, armTrail: 0, enabled: true,
    pose: {}, want: {}, tau: {} };   // pose = current weights, want = targets (player sets), tau = snap time per pose
  for (const k in POSES) { p.pose[k] = 0; p.want[k] = 0; p.tau[k] = .08; }
  const bones = {}; for (const k in POSES) for (const [b] of POSES[k]) bones[b] = n(b);
  let last = performance.now();
  const R = new Vector3(), F = new Vector3(), U = new Vector3(0, 1, 0);
  const rot = (node, axis, a) => { if (node && Math.abs(a) > 1e-4) node.rotate(axis, a, Space.WORLD); };
  // (SIGN: +a about the body's RIGHT axis tips the bone FORWARD in this rig; measured by tests/pose.py)
  scene.onAfterAnimationsObservable.add(() => {
    if (!p.enabled || ch.state.F === 'Death01') return;
    // ease each pose toward its target: an exponential snap (fast at first, gentle at the end: sharp but never a pop)
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    for (const k in POSES) p.pose[k] += (p.want[k] - p.pose[k]) * (1 - Math.exp(-dt / p.tau[k]));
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
    // key poses on top, by weight
    const ax = { R, F, U };
    for (const k in POSES) { const w = p.pose[k]; if (w < .002) continue; for (const [b, a, ang] of POSES[k]) rot(bones[b], ax[a], ang * w); }
    // tac sprint: the free arm swings with the stride (opposite the left leg), driven by the legs' own stride clock
    if (p.pose.tac > .002) rot(armL, R, Math.sin((ch.state.phase || 0) * Math.PI * 2) * .75 * p.pose.tac * SIGN);
  });
  return p;
}
export let SIGN = 1;   // set once by the pose test if the rig turns out the other way
export function setStyleSign(s) { SIGN = s; }
