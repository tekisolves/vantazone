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
// 0.21 adds three things that SET a pose instead of nudging it (so they look the same whatever clip is underneath):
//   rest      the relaxed stand: weight on one leg (contrapposto), breathing, gun down (see player.js for when)
//   posture   a straight back: measures the trunk line (hips to neck) and bends the spine so it leans by the angle the
//             player asks for, as ONE line (no hunch). The lean itself comes from the ankles (player.js tilts the body)
//   arms      both arms placed by angle (upper arm swing + elbow bend) and 2-bone aim, swinging with the stride
// Cost: about 10 bone rotations + 4 bone aims per frame for the hero only. Troopers don't get it.
import { makePresence } from './presence.js';
import { GATHER, BURST, burstAt } from './form.js';
import { beatDt } from './beat.js';
import { Space } from '@babylonjs/core/Maths/math.axis';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
const ARMS_OVER = .72;   // 0.63 how much of the run arms is this file's swing; the rest is the captured clip underneath (world/chars.js RECORDED)

const KICK = { turn: .075, back: .035, roll: .018, shoulder: .05, gun: .024, climb: .026 };   // at a rifle shot: the chest turns with it, goes back with it and tips either way (rad), the shoulder gives; the gun comes back (m) and its muzzle climbs (rad)
const CHEEK = { down: .34, over: -.21, shrug: .14, sight: .058, side: .130, far: .150 };   // rad: head down and over to the stock, shoulder up to meet it. sight, side, far: m from the middle of his eyes to the sights: down, out to the gun's shoulder, ahead (so the butt sits in the hollow of that shoulder, not at his throat)
const BEAT = -2.15;   // (rad; measured frame by frame against his feet)
const SPINE = ['spine_01', 'spine_02', 'spine_03'];
// leg signs on this rig (0.28, checked on renders): which way about the body's right axis swings a thigh forward /
// bends a knee
const LEG_FWD = -1, LEG_BEND = 1;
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
  // (0.52: the arms are no longer turned here. +2.6 rad about the body's right swung them UP over his head, not back: the arms crossed in
  //  front of his face. They are now placed behind him by IK, balancing (world/surf.js); this pose keeps the forward-thrown back and the head up)
  dash: [['spine_01', 'R', .25], ['spine_02', 'R', .25], ['spine_03', 'R', .2], ['Head', 'R', -.35]],
  // BRAKE: the stop after a flash step: crouched, chest over the knees, free hand out for balance
  brake: [['spine_01', 'R', .2], ['spine_02', 'R', .15], ['Head', 'R', -.25], ['upperarm_l', 'F', -.9], ['upperarm_l', 'R', .5]],
  // THREE-POINT LANDING: chest down over the front knee, head down, free fist planted on the ground
  land3: [['spine_01', 'R', .3], ['spine_02', 'R', .3], ['spine_03', 'R', .2], ['neck_01', 'R', .15], ['Head', 'R', .2],
    ['upperarm_l', 'R', .9], ['upperarm_l', 'F', -.2], ['lowerarm_l', 'R', -.2], ['upperarm_r', 'F', .5]],
  // AKIRA SLIDE: lying back into the slide, free hand dragging the ground, gun arm out front
  akira: [['spine_01', 'R', -.32], ['spine_02', 'R', -.3], ['spine_03', 'R', -.2], ['neck_01', 'R', .35], ['Head', 'R', .3],
    ['spine_02', 'F', .25], ['upperarm_r', 'R', .55], ['upperarm_l', 'R', 1.35], ['upperarm_l', 'F', -.45], ['lowerarm_l', 'R', -.2]],
  // TACTICAL SPRINT (0.20, replaces the Naruto run; Call of Duty's tac sprint): gun hand up by the shoulder, muzzle at
  // the sky, elbow tucked. Shooting mid-sprint drops straight into the aim (player.js), with wider spread.
  // (0.21: the back line and the free arm's pump now come from the posture and arm controllers below, not from here)
  // (0.44: the gun-by-the-shoulder pose is gone. At a sprint both arms are low and loose, see FREE_ARM / GUN_ARM: he glides)
  tac: [],
  // 0.28 THE LEAP (running jump): a stride carried into the air, the way a sprinter bounds or a parkour runner does a
  // running jump: lead knee driven up and forward, the back leg extended behind from the push-off, chest a little
  // forward over the lead knee. L / R = which leg leads (the one already forward at take-off keeps going).
  leapR: [['thigh_r', 'R', LEG_FWD * 1.05], ['calf_r', 'R', LEG_BEND * 1.25], ['thigh_l', 'R', -LEG_FWD * .55], ['calf_l', 'R', LEG_BEND * .75],
    ['spine_01', 'R', .06], ['spine_02', 'R', .05]],
  leapL: [['thigh_l', 'R', LEG_FWD * 1.05], ['calf_l', 'R', LEG_BEND * 1.25], ['thigh_r', 'R', -LEG_FWD * .55], ['calf_r', 'R', LEG_BEND * .75],
    ['spine_01', 'R', .06], ['spine_02', 'R', .05]],
  // TUCK at the top of the arc (both knees up, compact), then REACH: legs come down and forward, ready to take the landing
  tuck: [['thigh_l', 'R', LEG_FWD * .15], ['thigh_r', 'R', LEG_FWD * .6], ['calf_l', 'R', LEG_BEND * .5], ['calf_r', 'R', LEG_BEND * .55], ['spine_01', 'R', .05]],
  // 0.46 SPEED VAULT: both knees drawn up and to the side, chest over the obstacle, the free (left) hand reaching down to it
  vault: [['thigh_l', 'R', LEG_FWD * 1.1], ['thigh_r', 'R', LEG_FWD * .95], ['calf_l', 'R', LEG_BEND * 1.5], ['calf_r', 'R', LEG_BEND * 1.4],
    ['spine_01', 'R', .16], ['spine_02', 'R', .12], ['spine_01', 'F', .18], ['Head', 'R', -.2], ['upperarm_l', 'R', 1.2], ['upperarm_l', 'F', -.25]],
  // 0.46 WALL RUN: a little more forward drive, arms spread for balance (the body's tilt off the wall is player.js)
  wallrun: [['spine_01', 'R', .1], ['spine_02', 'R', .08], ['Head', 'R', -.12], ['upperarm_l', 'F', -.55], ['upperarm_r', 'F', .35], ['upperarm_l', 'R', .5]],
  reach: [['thigh_l', 'R', LEG_FWD * .12], ['thigh_r', 'R', -LEG_FWD * .06], ['calf_l', 'R', -LEG_BEND * .45], ['calf_r', 'R', -LEG_BEND * .35]],
};
// 0.21 ARM CONTROLLER presets: [centre angle of the upper arm (rad, + = forward of the trunk line), swing size,
// elbow bend at the front of the swing, elbow bend at the back, how far the upper arm sits out from the body, how far
// the forearm comes back in toward the chest (rad)].
// Bend = 0 is a straight arm, PI/2 a right angle. Sources: sprint coaching (arms swing front to back from the shoulder,
// never across the body; hand rises to just in front of the chin and inside the shoulder; elbow about 90 degrees or a
// little less in front, opening on the backswing so the hand passes the hip, next to the thigh) and the classic
// relaxed stand (arms hang, elbows soft). Values by real speed (m/s), blended in between.
const FREE_ARM = [[0, [.04, 0, .2, .2, .1, 0]], [1.6, [0, .34, .6, .35, .06, .08]], [4.4, [-.16, .74, 1.62, 1.30, .10, .26]], [6.2, [-.20, .86, 1.66, 1.22, .13, .20]], [8.5, [-.20, .95, 1.72, 1.15, .15, .18]]];   // (0.126 the elbow DRIVES behind him: it used to stop 17 cm back, a hand's width past his ribs)
// (0.44 had the sprint arms low and behind, hardly pumping: 'speed without effort'. 0.48, Khaya: strength. Now a sprinter's drive:
//  a big swing from the shoulder, ~95 deg at the elbow in front, opening as the hand drives back past the hip, a little out
//  from the body. The Rush keeps the swept-back ninja arms: that's the Signal carrying him, not his legs)
const GUN_ARM = [[0, [.1, 0, .5, .5, .30, 0]],   // (rest: out .30 so the pistol clears the thigh; 0.40: was .2, the new gun has a real grip that needs the room)
   [1.6, [.1, .1, .6, .5, .34, .02]], [4.4, [.02, .26, .95, .8, .42, .04]], [6.2, [-.04, .45, 1.25, .85, .34, .04]], [8.5, [-.06, .52, 1.35, .8, .36, .02]]];   // (0.23: out from the leg; 0.48: the gun arm pumps too, a little less than the free one: it carries the gun)
const AIR_ARM = [.3, 0, .9, .9, .35, 0];
// 0.36 SWAGGER free arm (the hero's own walk, gun down): standing (0.39.1), the arm hangs relaxed: just in front of the
// trunk line, elbow softly bent (~13 deg, like a relaxed standing arm), a little out so the hand sits by the thigh; walking, a long, loose, unhurried swing with an almost straight elbow,
// a touch out from the body. Blends back to the normal run arm by a jog.
const SWAG_ARM = [[0, [.05, 0, .22, .22, .14, .04]],   // 0.39.1 standing: a relaxed hang (Khaya: hand down, natural), not the pocket
   [1.6, [-.02, .47, .36, .10, .17, .05]], [4.4, [-.15, .73, 1.55, 1.25, .11, .25]]];   // in the air: arms a little up and out, for balance
function preset(table, v) {
  if (v <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) if (v <= table[i][0]) { const [a, A] = table[i - 1], [b, B] = table[i], t = (v - a) / (b - a); return A.map((x, j) => x + (B[j] - x) * t); }
  return table[table.length - 1][1];
}
export function makeStyle(scene, ch) {
  const n = name => ch.nodes[name + '_' + ch.tag];
  const spine = SPINE.map(n).filter(Boolean), neck = n('neck_01'), head = n('Head'), pelvis = n('pelvis'),
    armL = n('upperarm_l'), armR = n('upperarm_r'), foreR = n('lowerarm_r'), clavL = n('clavicle_l'), clavR = n('clavicle_r');
  const ARM = { l: [armL, n('lowerarm_l'), n('hand_l')], r: [armR, foreR, n('hand_r')] };
  // his left fingers in the pose they were modelled in: straight, an OPEN hand (0.44, for the push)
  const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'].flatMap(f => [1, 2, 3].map(i => n(f + '_0' + i + '_l'))).filter(b => b?.rotationQuaternion).map(b => [b, b.rotationQuaternion.clone()]);
  const thighs = [n('thigh_l'), n('thigh_r')].filter(Boolean);
  const p = { hunch: 0, proud: 0, bank: 0, recoil: 0, flinch: 0, flinchF: 1, flinchS: 0, slide: 0, lead: 0, coil: 0, armTrail: 0, enabled: true,
    pose: {}, want: {}, tau: {},   // pose = current weights, want = targets (player sets), tau = snap time per pose
    // 0.21 (player.js sets these each frame; the weights are eased here)
    rest: 0, restW: 0, side: 1, sideE: 1, swag: 0, swagW: 0,   // swag (0.36): the hero's own walk / stand with the gun down
             // relaxed stand weight; which leg carries the weight (+1 right, -1 left)
    trunk: 0, straight: 0, straightW: 0, curve: 0, // posture: wanted trunk angle from vertical (rad, + forward), weight, back-straightening
    carry: 0, carryW: 0, carryTau: .15,            // gun arm placed by the arm controller (gun down / carried), weight
    freeArm: 0, freeW: 0, v: 0, air: 0, airW: 0,  // free arm placed by the controller; speed for the swing presets; in the air
    fold: 0, foldW: 0, stow: 0,                    // 0.44: arms folded (0..1), and how far the gun is put away
    ward: -1, wardW: 0, wardFreeR: true,               // 0.56: the Almighty held (charge 0..1, -1 = not now), its eased weight; the right hand joins once the gun is away
    burst: -1,                                     // 0.125: the Almighty let go: seconds since, -1 = not now (combat.js sets it)
    push: -1,                                      // 0.44: the Refusal (the push): seconds since it began, -1 = not now (combat.js sets it)
    support: 0, supportW: 0, ads: 0,               // 0.23: support hand on the gun (two-handed grip); aim-down-sights amount
    pelvisFix: 0, twist: 0, leapK: 0, leapSide: 1, look: 0, lookP: 0,
    lowR: 0, lowRW: 0, relW: 0,                     // 0.71 the rifle carried across the chest; reloading
    drive: 0, cheekW: 0, jolt: 0, pelvisYaw: 0, hipRoll: 0, aimSteady: 0, stance: 0, plant: 0, plantW: 0, vArm: 0 };   // 0.48 DRIVE: whole-body running (see the DRIVE block)   // (+ look/lookP: idle head tracking, rad)   // 0.28: running-leap amount, which leg leads                      // 0.26: how much of the pelvis tilt to correct; counter-twist size (rad)
  for (const k in POSES) { p.pose[k] = 0; p.want[k] = 0; p.tau[k] = .08; }
  const bones = {}; for (const k in POSES) for (const [b] of POSES[k]) bones[b] = n(b);
  let breath = 0; const vel = {};   // (how fast each sprung weight is moving)
  const R = new Vector3(), F = new Vector3(), U = new Vector3(0, 1, 0), Fh = new Vector3(), Ut = new Vector3(), Ft = new Vector3();
  const rot = (node, axis, a) => { if (node && Math.abs(a) > 1e-4) node.rotate(axis, a, Space.WORLD); };
  // world matrices are only recomputed once a frame by Babylon; after we turn bones we refresh the chain we read from
  const refresh = x => { const chain = []; while (x) { chain.unshift(x); x = x.parent; } for (const y of chain) y.computeWorldMatrix(true); };
  const inv = new Matrix(), tv = new Vector3(), dv = new Vector3(), qq = new Quaternion(), qI = Quaternion.Identity(), v1 = new Vector3();
  // turn `bone` so its child points at world point P, by weight w (worked out in the bone's PARENT space, so the
  // model's glTF mirror flip can't flip the answer; same method as world/feet.js)
  function aimBone(bone, child, P, w) {
    bone.parent.getWorldMatrix().invertToRef(inv);
    Vector3.TransformNormalToRef(P.subtract(bone.getAbsolutePosition()), inv, tv); tv.normalize();
    child.position.rotateByQuaternionToRef(bone.rotationQuaternion, dv); dv.normalize();
    Quaternion.FromUnitVectorsToRef(dv, tv, qq);
    if (w < .999) Quaternion.SlerpToRef(qI, qq, w, qq);
    qq.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion);
    refresh(child);
  }
  // ---- 0.39 gun-hold helpers
  // turn `bone` so that its own direction `local` (in the bone's space) points along world direction `dir`, by weight
  // w (worked out in the PARENT's space, like aimBone, so the glTF mirror can't flip it)
  function orientBone(bone, local, dir, w) {
    const cur = Vector3.TransformNormal(local, bone.getWorldMatrix()).normalize();
    bone.parent.getWorldMatrix().invertToRef(inv);
    const a = Vector3.TransformNormal(cur, inv).normalize(), b = Vector3.TransformNormal(dir, inv).normalize();
    Quaternion.FromUnitVectorsToRef(a, b, qq); if (w < .999) Quaternion.SlerpToRef(qI, qq, w, qq);
    qq.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion); refresh(bone);
  }
  // 2-bone arm IK: shoulder -> elbow -> hand to T, the elbow bending toward `pole` (law of cosines)
  function armIK(sd, T, pole, w) {
    const [up, lo, ha] = ARM[sd], S = up.getAbsolutePosition().clone();
    const Lu = Vector3.Distance(S, lo.getAbsolutePosition()), Lf = Vector3.Distance(lo.getAbsolutePosition(), ha.getAbsolutePosition());
    const D = T.subtract(S); let d = D.length(); const dir = D.scale(1 / Math.max(d, 1e-4)); d = Math.min(d, (Lu + Lf) * .999);
    const pl = pole.subtract(dir.scale(Vector3.Dot(pole, dir))).normalize();
    const cosA = Math.max(-1, Math.min(1, (Lu * Lu + d * d - Lf * Lf) / (2 * Lu * d))), sinA = Math.sqrt(1 - cosA * cosA);
    aimBone(up, lo, S.add(dir.scale(Lu * cosA)).addInPlace(pl.scale(Lu * sinA)), w); aimBone(lo, ha, S.add(dir.scale(d)), w);
  }
  const sightWorld = hand => Vector3.TransformCoordinates(GH.sight, hand.getWorldMatrix());
  // CALIBRATION (once): the gun says which way its barrel and top point in the hand, and where its rear sight is
  // (world/gun.js HOLD). 0.40: this used to be guessed from the gun's bounding box, which picked the wrong 'up': he held
  // the old pistol upside down.
  function calibrateGun(hold, hand) {
    GH.long = !!hold.long; GH.barrel = hold.barrel; GH.up = hold.up; GH.sight = hold.sight; GH.support = hold.support;
    // hand -> sight in metres along the gun's barrel / up axes (world scale), for placing the hand from the sight
    refresh(hand); const hw = hand.getWorldMatrix(), sw = Vector3.TransformCoordinates(GH.sight, hw).subtract(hand.getAbsolutePosition());
    GH.sB = Vector3.Dot(sw, Vector3.TransformNormal(GH.barrel, hw).normalize()); GH.sU = Vector3.Dot(sw, Vector3.TransformNormal(GH.up, hw).normalize()); GH.cal = true;
  }
  // angle of the line a -> b from vertical, in the body's forward plane (+ = leaning forward)
  const lineAng = (a, b) => { b.subtractToRef(a, v1); return Math.atan2(Vector3.Dot(v1, Fh), Vector3.Dot(v1, U)); };
  // ARM CONTROLLER: place one arm. side +1 right / -1 left; pr = preset; phi = swing phase (sin > 0 = arm forward)
  function placeArm(side, pr, phi, w) {
    const [up, lo, ha] = ARM[side > 0 ? 'r' : 'l']; if (!up || !lo || !ha || w < .002) return;
    const S = up.getAbsolutePosition().clone(), Lu = Vector3.Distance(S, lo.getAbsolutePosition()), Lf = Vector3.Distance(lo.getAbsolutePosition(), ha.getAbsolutePosition());
    const late = (side > 0 ? 1 : -1) * (p.late || 0) * .5, s = Math.sin(phi + late), th = pr[0] + pr[1] * s * (side > 0 ? p.varyR ?? 1 : p.varyL ?? 1),   // (0.61 no two strides the same: world/alive.js)
      sB = Math.sin(phi + late - ELBOW_LATE), bend = pr[3] + (pr[2] - pr[3]) * (sB + 1) / 2;   // 0.61 the elbow closes a beat AFTER the shoulder has swung, so the hand draws a loop in the air and not a line back and forth
    // upper arm: down the trunk line, swung forward by th, a little out from the body
    const d1 = Ut.scale(-Math.cos(th)).addInPlace(Ft.scale(Math.sin(th))).addInPlace(R.scale(side * Math.sin(pr[4]))).normalize();
    const E = S.add(d1.scale(Lu));
    // 0.25 no arm inside the body: the elbow and the hand keep clear of the torso and hips (this body is broad: ~20 cm
    // from the middle to the side of the waist and hips), so the hanging gun arm can't sink into the hip
    const mid0 = spine[0].getAbsolutePosition(), latE = Vector3.Dot(E.subtract(mid0), R) * side;
    if (latE < .24) E.addInPlace(R.scale(side * (.24 - latE)));
    // forearm: the same swing plane, bent forward at the elbow by `bend`
    const a2 = th + bend, d2 = Ut.scale(-Math.cos(a2)).addInPlace(Ft.scale(Math.sin(a2))).addInPlace(R.scale(side * (Math.sin(pr[4]) * .4 - Math.sin(pr[5]) * Math.max(0, Math.sin(a2))))).normalize();
    const H = E.add(d2.scale(Lf));
    // never across the body: keep the hand at least 9 cm out from the body's midline, on its own side
    const mid = spine[2].getAbsolutePosition(), lat = Vector3.Dot(H.subtract(mid), R) * side;
    const near = Math.max(0, 1 - Math.abs(Vector3.Dot(H.subtract(mid0), U)) / .3), need = .09 + .19 * near;   // (at hip height: outside the hip)
    if (lat < need) H.addInPlace(R.scale(side * (need - lat)));
    aimBone(up, lo, E, w); aimBone(lo, ha, H, w);
  }
  // (SIGN: +a about the body's RIGHT axis tips the bone FORWARD in this rig; measured by tests/pose.py)
  scene.onAfterAnimationsObservable.add(() => {
    if (!p.enabled || ch.beat?.skip || ch.state.F === 'Death01') return;
    if (FP.moved) { armR.position.copyFrom(base.r); armL.position.copyFrom(base.l); FP.moved = false; }   // 0.98 the real body is posed with its real shoulders; only the last step below, for his own eyes, carries them
    if (TPS.moved && !(p.fps?.k > .5)) { armL.position.copyFrom(TPS.base); TPS.moved = false; }
    // ease each pose toward its target: an exponential snap (fast at first, gentle at the end: sharp but never a pop)
    const dt = beatDt(ch, scene);   // (0.44: the game's own clock, so slow motion and tests agree)
    for (const k in POSES) p.pose[k] += (p.want[k] - p.pose[k]) * (1 - Math.exp(-dt / p.tau[k]));
    const m = ch.root.getWorldMatrix(); Vector3.TransformNormalToRef(Vector3.Right(), m, R); R.normalize();
    Vector3.TransformNormalToRef(Vector3.Forward(), m, F); F.normalize();
    // 0.69 ON A WALL his up is the wall's way out, not the sky: every arm, hip and spine below is worked out from it (before, his arms were
    // placed for a man standing on the ground and stuck out stiff, as if holding a gun)
    if (ch.wallK > .02) { Vector3.TransformNormalToRef(Vector3.Up(), m, U); U.normalize(); } else U.set(0, 1, 0);
    // spine bends: spread over the three spine bones so the back curves instead of folding at one joint
    // 0.47 HIT FLINCH (player.js springs p.flinch when he takes damage): the chest is knocked AWAY from the shot, back for a hit from in
    // front, forward from behind, sideways from the side. Partial and additive, like every shooter's hit reaction: legs, aim and control
    // stay his; only the upper body takes the blow and the spring brings it straight back. (Done further down, after the posture.)
    const fwdBend = (p.airBend || 0) + p.hunch + p.coil * .9 - p.proud * .35 - p.slide * .55 - p.recoil * .5;
    for (const s of spine) { rot(s, R, fwdBend / spine.length * SIGN); rot(s, F, -p.bank / spine.length); }
    // head and neck: take back most of the bend so the eyes stay level on the target; chin down when proud; lead turns
    const headBack = -((p.airBend || 0) + p.hunch + p.coil * .9) * .8 + p.proud * .25 + p.slide * .4;
    rot(neck, R, headBack * .5 * SIGN); rot(head, R, headBack * .5 * SIGN); rot(head, U, p.lead);
    // arms: the gun arm rides the recoil; in a slide the free (left) arm trails low and back for balance
    rot(armR, R, -p.recoil * .9 * SIGN); rot(foreR, R, -p.recoil * .5 * SIGN);
    rot(clavL, R, -p.proud * .15 * SIGN);
    rot(armL, R, -p.armTrail * SIGN); rot(armL, F, p.armTrail * .6);
    // key poses on top, by weight
    const ax = { R, F, U };
    for (const k in POSES) { const w = p.pose[k]; if (w < .002) continue; for (const [b, a, ang] of POSES[k]) rot(bones[b], ax[a], ang * w); }

    // ---- 0.21 weights (eased: rest and the weight shift are slow and calm, the gun coming UP is a snap)
    const ez = (k, v, tau) => { p[k] += (v - p[k]) * (1 - Math.exp(-dt / tau)); };
    ez('restW', p.rest, .3); ez('swagW', p.swag, .35); ez('sideE', p.side, .8);   // (0.27: weight shifts slow and calm, no sway)
    ez('straightW', p.straight, .1);
    // 0.44 the arms go through a SPRING (critically damped) instead of a straight ease: it starts gently, flows, and lands without a jerk.
    // Still quick: the gun is up in 0.15 s. half = the time to get half way there
    const sp = (k, v, half) => { const y = 2 * Math.LN2 / half, j0 = p[k] - v, j1 = (vel[k] || 0) + j0 * y, e = Math.exp(-y * dt); p[k] = e * (j0 + j1 * dt) + v; vel[k] = e * ((vel[k] || 0) - j1 * y * dt); };
    sp('carryW', p.carry, p.carry > p.carryW ? .11 : .042); sp('freeW', p.freeArm, p.freeArm > p.freeW ? .10 : .042); ez('airW', p.air, .1); sp('supportW', p.support, p.support > p.supportW ? .046 : .08);
    Fh.copyFrom(F).subtractInPlace(U.scale(Vector3.Dot(F, U))).normalize();
    const pel = pelvis && pelvis.parent ? pelvis : null;

    // ---- REST: CONTRAPPOSTO, the natural stand of classical sculpture (Michelangelo's David) and every figure-drawing
    // book: weight on one leg, that hip UP and the hips shifted over that foot; the shoulders tilt the other way and the
    // neck ends up over the standing foot. The legs follow by themselves: the feet stay planted and the leg IK
    // (world/feet.js) straightens the standing leg and bends the free knee.
    if (pel && p.restW > .002) {
      const w = p.restW, sd = p.sideE;
      // (0.27: much subtler. A big hip pop and S-curve read as casual, even sassy; a fighter's stand is firmer: weight
      //  just favouring one leg, shoulders level, head straight)
      pel.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(R.scale(sd * .025 * w), inv, v1); pel.position.addInPlace(v1);
      rot(pel, Fh, sd * .035 * w);                      // (+ about forward lifts the right hip)
      rot(spine[0], Fh, -sd * .045 * w);                // shoulders back to level
      // breathing: about 15 breaths a minute at rest (normal adult range 12-20), chest rises, shoulders lift a hair
      breath += dt * Math.PI * 2 / 4;
      const b = Math.sin(breath) * w;
      rot(spine[2], R, -.018 * b * SIGN); rot(clavL, Fh, .012 * b); rot(clavR, Fh, -.012 * b);
    }

    // ---- POSTURE (0.26): lean as ONE MASS from the pelvis. Animation guidance for runs: the body angles forward, and the
    // torso, hips and head tilt together as a single mass, never hinging only at the waist. The stock run clips tip the
    // pelvis far forward (23 deg jogging, 43 sprinting); 0.21 straightened only the spine above it, which bent the lower
    // back backwards ("belly first") and stood the chest up over trailing legs ("about to fall"). Now:
    //   1. the pelvis is turned to the wanted lean, and the thighs turned back by the same angle so the legs keep their
    //      motion (the leg IK then re-plants the feet);
    //   2. the back (base of the spine -> neck) gets the same lean, straightened (no hunch, no sway);
    //   3. the head sits in line, a little more upright than the spine, so the eyes look ahead, not at the ground.
    if (pel && neck && p.straightW > .002) {
      const w = p.straightW;
      refresh(neck);
      if (p.pelvisFix > .001) {
        const tilt = lineAng(pel.getAbsolutePosition(), spine[0].getAbsolutePosition()), d = (p.trunk - tilt) * w * p.pelvisFix;
        rot(pel, R, d * SIGN); for (const th of thighs) rot(th, R, -d * SIGN); refresh(neck);
      }
      if (p.curve > .001) {    // straighten: the upper back (mid-spine -> neck) bent more than the lower (base -> mid-spine)?
        const lo = lineAng(spine[0].getAbsolutePosition(), spine[1].getAbsolutePosition()), hi = lineAng(spine[1].getAbsolutePosition(), neck.getAbsolutePosition());
        rot(spine[1], R, -(hi - lo) * p.curve * w * SIGN); refresh(neck);
      }
      const now2 = lineAng(spine[0].getAbsolutePosition(), neck.getAbsolutePosition());   // (the back: base of the spine to the neck)
      rot(spine[0], R, (p.trunk - now2) * w * SIGN); refresh(head);
      const hd = lineAng(neck.getAbsolutePosition(), head.getAbsolutePosition());           // head line: in line, a touch more upright
      rot(neck, R, (p.trunk * .5 - hd) * w * SIGN);
      refresh(neck);
    }
    // (applied AFTER the posture controller above: that one sets the back to its wanted lean and would erase the blow)
    { const fl = p.flinch; if (Math.abs(fl) > 1e-3) { for (const sp of spine) { rot(sp, R, -fl * p.flinchF * .8 / spine.length * SIGN); rot(sp, F, fl * p.flinchS * .55 / spine.length); } rot(head, R, -fl * p.flinchF * .25 * SIGN); refresh(head); } }
    // ---- HEROIC STAND (0.27): chest up, stomach in, chin a touch down, eyes level. The posture controller has already
    // set the pelvis to neutral (no forward tilt = no belly out); here the upper chest lifts and the head settles, the
    // composed, ready look of a shinobi standing guard rather than a relaxed slouch.
    if (p.restW > .002 && spine[2]) { const w = p.restW; rot(spine[2], R, -.07 * w * SIGN); rot(neck, R, .05 * w * SIGN); rot(head, R, .1 * w * SIGN);
      // 0.28 idle head tracking / glances (player.js): split neck 40% / head 60% so it turns as a neck, not a doll's head
      rot(neck, U, p.look * .4 * w); rot(head, U, p.look * .6 * w); rot(head, R, p.lookP * w * SIGN); }
    // ---- COUNTER-TWIST (0.26): in a good run the torso twists to the opposite side of the pelvis: the shoulder of the
    // arm swinging forward comes forward with it. Small (about 8-10 deg at a run), split over the chest bones.
    const phi = ((ch.state.phase || 0) + PHASE_OFF) * Math.PI * 2;
    // 0.126 THE BEAT: at a run the clip's own clock is his stride. At a walk it is a quarter of a step late for his feet, so there it is turned to the
    // moment his foot lands (LEG0 in world/gait.js): the hip is furthest forward just as that foot comes down
    const walkB = 1 - Math.max(0, Math.min(1, (p.v - 2) / 1.5)), beat = Math.sin(phi) * (1 - walkB) + Math.sin(phi + BEAT) * walkB;
    if (p.twist > .002 && spine[1]) { const a = beat * p.twist * TWIST_DIR; rot(spine[1], U, a * .5); rot(spine[2], U, a * .5); }
    // ---- 0.48 DRIVE: the whole body runs, not just the legs and arms. Running studies: shoulder AND pelvis rotation grow with
    // speed, in opposite directions, and the arm swing balances the legs' twist; the hip of the standing leg rides up while the
    // other drops a little, and the weight moves over the standing foot; the head stays steady (the eyes on the road).
    // Shooter rule (Lyra / Paragon orientation warping): the lower body goes with the movement, the upper body with the aim, so
    // while aiming the chest and head stay quiet and only the hips and legs work.
    if (p.drive > .002 && pel && spine[0]) {
      const s1 = beat, quiet = 1 - .75 * p.aimSteady;
      // hips turn against the shoulders: turn the pelvis, then give the chest base the same angle back, so only the hips move
      const py = s1 * p.pelvisYaw * TWIST_DIR;
      rot(pel, U, -py); rot(spine[0], U, py);
      // the standing leg: whichever foot is lower right now (measured, so it is always the right one), eased so it rolls, not flips
      const fl = n('foot_l'), fr = n('foot_r');
      if (fl && fr) { const want = Math.max(-1, Math.min(1, Vector3.Dot(fr.getAbsolutePosition().subtract(fl.getAbsolutePosition()), U) * 18));   // (+1 = left foot lower = standing on the left)
        p.stance += (want - p.stance) * (1 - Math.exp(-dt / .06)); }
      const sd = -p.stance;                                                              // (+1 = standing on the right, as in the rest pose)
      rot(pel, Fh, sd * p.hipRoll); rot(spine[0], Fh, -sd * p.hipRoll * .85);           // standing hip up, shoulders kept level
      pel.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(R.scale(sd * .014 * p.drive), inv, v1); pel.position.addInPlace(v1);   // weight over the standing foot
      // steady head: the neck and head take back most of the chest's swing (and in the aim, nearly all of it)
      const chestSwing = s1 * p.twist * TWIST_DIR;
      rot(neck, U, -chestSwing * (.35 + .25 * (1 - quiet))); rot(head, U, -chestSwing * (.4 + .2 * (1 - quiet)));
      // power on every footfall: the chest drops onto the step a touch (twice a stride), the drive of a sprinter, not a jog
      const step = .5 + .5 * Math.cos(2 * phi);
      for (const sp of spine) rot(sp, R, .022 * p.drive * quiet * step / spine.length * SIGN);
    }
    // 0.48 turning, the chest follows the head into the turn (the head already leads: p.lead), so the upper body turns as one
    if (Math.abs(p.lead) > .002 && spine[2]) { rot(spine[1], U, p.lead * .22); rot(spine[2], U, p.lead * .22); }

    // ---- ARMS: placed by angle, swinging opposite the legs on the legs' own stride clock (chars.js state.phase)
    if (p.freeW > .002 || p.carryW > .002) {
      refresh(neck);
      neck.getAbsolutePosition().subtractToRef(pel.getAbsolutePosition(), Ut); Ut.normalize();
      Ft.copyFrom(Fh).subtractInPlace(Ut.scale(Vector3.Dot(Fh, Ut))).normalize();
      const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
      // 0.28 in a leap the arms hold the stride's opposition: the arm opposite the lead leg forward and bent, the other back
      const air = [AIR_ARM[0], AIR_ARM[1] + .55 * p.leapK, AIR_ARM[2] + .5 * p.leapK, AIR_ARM[3] - .4 * p.leapK, AIR_ARM[4], AIR_ARM[5]];
      // 0.48 the arms follow a SMOOTHED speed (~0.12 s): stopping from a sprint, the big pump winds down over a few frames instead of
      // the elbow snapping from 95 deg to a hanging arm in one frame (tests/push.py SMOOTH caught it: 52 deg in a frame)
      p.vArm = (p.vArm ?? p.v) + (p.v - (p.vArm ?? p.v)) * (1 - Math.exp(-dt / (p.v < (p.vArm ?? 0) ? .26 : .1)));   // (winding down takes ~0.3 s, like a real arm settling; speeding up is quicker)
      // 0.48 PLANT (a hard stop or reversal, player.js): the free arm goes out in front for balance and stops swinging (eased, never a snap)
      ez('plantW', p.plant || 0, (p.plant || 0) > (p.plantW || 0) ? .06 : .14);
      const free0 = mix(mix(preset(FREE_ARM, p.vArm), preset(SWAG_ARM, p.vArm), p.swagW), air, p.airW),
        free = p.plantW > .002 ? mix(free0, [.75, .05, 1.0, 1.0, .35, .05], p.plantW * .8) : free0, gun = mix(mix(preset(GUN_ARM, p.vArm), air, p.airW * .6), free0, ch.holster ? ch.holster.bare : 0);   // (0.51 gun holstered: the right arm swings like the left)
      const gunHeld = ch.gear?.gun && !(ch.holster && ch.holster.bare > .5);
      const aphi = p.leapK > .01 ? phi + (((p.leapSide > 0 ? Math.PI / 2 : -Math.PI / 2) - phi + Math.PI * 3) % (Math.PI * 2) - Math.PI) * p.airW : phi;
      { const over = ch.state.L === 'loco' && ch.state.U === 'Idle_Loop' ? 1 - (1 - ARMS_OVER) * Math.min(1, p.v / 1.5) : 1; placeArm(-1, free, aphi, p.freeW * over);   // 0.63 over the captured arms, not instead of them
      placeArm(1, gun, aphi + Math.PI, p.carryW * (gunHeld ? 1 : over)); }
    }

    // ---- 0.36 SWAGGER: the hero's own calm, confident carriage whenever the gun is down (not aiming, not sprinting).
    // An original take on a "cool, unhurried, in control" character: chest up and open, chin a touch high; walking, the
    // chest turns WITH the stride more than a normal walk and the leading shoulder rolls up (the shoulder roll), while the
    // head turns back the other way so the eyes stay level and forward, with a small nod on each step. Fades out by a
    // sprint (the tac sprint has its own pose). Small angles on purpose: confident, never cartoonish.
    if (p.swagW > .002 && spine[2]) {
      const w = p.swagW, k = Math.min(1, p.v / 1.2) * Math.max(0, Math.min(1, 1 - (p.v - 4.4) / 1.2)), s = Math.sin(phi);
      rot(spine[2], R, -.04 * w * SIGN); rot(head, R, -.05 * w * SIGN);               // chest up, chin up
      if (k > .002) { const kw = k * w;
        rot(spine[2], U, s * .055 * kw * TWIST_DIR);                                  // chest turns with the stride
        rot(clavL, Fh, .045 * Math.max(0, s) * kw); rot(clavR, Fh, -.045 * Math.max(0, -s) * kw);   // the shoulder roll
        rot(head, U, -s * .06 * kw * TWIST_DIR); rot(head, R, .02 * Math.sin(2 * phi) * kw * SIGN); }   // eyes level, a small nod
    }

    // ---- 0.23 AIM DOWN SIGHTS: the gun comes up to the eye line and the head dips to the sights (cheek toward the gun)
    // (shoulder and upper arm lift, the forearm turned back by the same angle: the gun rises level, the muzzle doesn't tip up)
    // (0.39: the ADS arm nudges and the head dip are gone: the GUN HOLD below places the gun, and the head stays erect:
    //  "bring the gun to the head, not the head to the gun", NRA isosceles training)

    // ---- 0.39 GUN HOLD: the gun is PLACED, then the arm reaches it (how shooters do it: Unreal / CryEngine aim IK,
    // "procedural ADS": put the weapon's sight on the line from the eye to the target, then solve the arms with IK).
    //   ADS (isosceles, the stance taught first in NRA / police courses): the pistol's sights on the line from between the
    //     eyes to the crosshair point (gun on the centre line, so both arms extend equally), arms extended to ~98.5% of their reach (elbows soft ~15 deg, never locked), elbows down and out,
    //     head erect. Support hand wraps the grip (two-handed grip IK below).
    //   READY (hip fire / gun up): the same line, but compressed: gun ~20% closer and 12 cm lower, so the
    //     crosshair stays clear and the gun comes up to the eye in one straight push when you aim.
    //   LOW (gun down, carrying): one hand, arm hanging by the side (arm controller above), muzzle pointed DOWN and a
    //     little forward, top of the slide facing forward: the classic low-ready / "gun by your side" hold, safe and cool.
    // Recoil kicks the placed gun back and its muzzle up, then the spring brings it home.
    const gun = ch.gear && ch.gear.gun, hR = ARM.r[2];
    if (gun && hR && !GH.cal) calibrateGun(ch.gear.hold, hR);
    // 0.126 HE TAKES THE SHOT WITH ALL OF HIM. The kick goes into the shoulder the gun sits in: that shoulder goes back, the hips give a little the other way, and the
    // head stays on the sights (a shooter leans in and lets it roll through him). It used to end at his wrists. No two shots push him quite the same way
    const jolt = p.jolt || 0; if (jolt > .3 && !p.kickUp) { p.kickUp = true; p.kickS = Math.random() * 2 - 1; } else if (jolt < .15) p.kickUp = false;
    { const up = Math.min(1, p.supportW), r = Math.max(-.3, Math.min(1.6, jolt)) * up; if (Math.abs(r) > .002) { const tw = r * KICK.turn * (GH.long ? 1 : .55);
        spine.forEach((sp, i) => { rot(sp, U, tw * [.2, .35, .45][i]); rot(sp, R, -r * KICK.back * .33 * SIGN); rot(sp, F, r * KICK.roll * (p.kickS || 0) * .33); }); rot(clavR, U, r * KICK.shoulder); rot(neck, U, -tw * .5); rot(head, U, -tw * .5); if (pel) { rot(pel, U, -tw * .3); rot(spine[0], U, tw * .3); } refresh(neck); }
      // THE CHEEK TO THE STOCK: he brings his head down and over to the rifle, not the rifle up to a head that stands still
      ez('cheekW', GH.long && !ch.gear?.reload ? up * (1 - (p.lowR ? 1 : 0)) * (.35 + .65 * p.ads) : 0, .09);
      if (p.cheekW > .003) { const w = p.cheekW; rot(neck, R, CHEEK.down * .55 * w * SIGN); rot(head, R, -CHEEK.down * .25 * w * SIGN); rot(neck, F, CHEEK.over * .4 * w); rot(head, F, CHEEK.over * .6 * w); rot(clavR, F, CHEEK.shrug * w); refresh(head); } }
    if (GH.cal && p.aimPt) {
      const upW = Math.min(1, p.supportW), lowW = p.carryW * (1 - upW) * (1 - (ch.holster ? ch.holster.bare : 0));
      refresh(hR);
      const rs = Math.sign(Vector3.Dot(armR.getAbsolutePosition().subtract(neck.getAbsolutePosition()), R)) || 1;
      if (upW > .002) {
        const eye = head.getAbsolutePosition().add(U.scale(EYE.up)).addInPlace(F.scale(EYE.fwd)).addInPlace(R.scale(rs * EYE.side));
        const A = p.aimPt.subtract(eye).normalize(), Ug = U.subtract(A.scale(Vector3.Dot(U, A))).normalize();
        const S0 = armR.getAbsolutePosition(), reach = (Vector3.Distance(S0, foreR.getAbsolutePosition()) + Vector3.Distance(foreR.getAbsolutePosition(), hR.getAbsolutePosition())) * GH.reach;
        // sight -> hand offset for a gun pointing along A (from the calibration, in the gun's own axes)
        const off = A.scale(GH.sB).addInPlace(Ug.scale(GH.sU));
        // how far along the eye line the sight goes so the hand sits at `reach` from the shoulder (bisection)
        // (BOTH arms must reach the gun: the isosceles triangle. The support arm crosses further, so it usually decides)
        const SL = armL.getAbsolutePosition(), reachL = reach - .02;                   // (support hand sits 2 cm back on the grip)
        let lo = .15, hi = 1.1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2, H = eye.add(A.scale(m)).addInPlace(U.scale(-GH.drop)).subtract(off);
          if (Vector3.Distance(H, S0) > reach || Vector3.Distance(H, SL) > reachL) hi = m; else lo = m; }
        const Dads = lo, k = p.ads, rec = p.recoil;   // (jolt: see KICK)
        let T = eye.add(A.scale(Dads * (1 - .2 * (1 - k)))).addInPlace(U.scale(-GH.drop - .12 * (1 - k) + .035 * rec)).addInPlace(A.scale(-.05 * rec)), M;
        ez('lowRW', p.lowR || 0, p.lowR ? .13 : .045); ez('relW', ch.gear.reload ? 1 : 0, .07);
        if (GH.long) {   // 0.71 THE RIFLE: stock in the right shoulder, cheek to it when he aims; carried (lowR): across the chest, muzzle down to his left, both hands on it
          T = eye.add(A.scale(CHEEK.far + .02 * (1 - k) - .035 * rec)).addInPlace(U.scale(-CHEEK.sight - .105 * (1 - k) + .012 * rec)).addInPlace(R.scale(rs * (CHEEK.side + .03 * (1 - k)))); M = p.aimPt.subtract(T).normalize().addInPlace(U.scale(.07 * rec));
          if (p.lowRW > .002) { refresh(spine[2]); const j = Math.max(0, Math.min(1, (p.v - 4.6) / 1.6)), w = p.lowRW, sw = Math.sin(phi) * .018 * Math.min(1, p.v / 4), TL = spine[2].getAbsolutePosition().add(F.scale(.235)).addInPlace(U.scale(.03 + .05 * j + Math.abs(sw))).addInPlace(R.scale(rs * (.085 + sw))), ML = F.scale(.40 + .1 * j).addInPlace(R.scale(-rs * .72)).addInPlace(U.scale(-.52 + .72 * j)).normalize();
            Vector3.LerpToRef(T, TL, w, T); Vector3.LerpToRef(M.normalize(), ML, w, M); } }
        else M = p.aimPt.subtract(T).normalize().addInPlace(U.scale(.3 * rec));
        // (his breath and his pulse are in his hands: the gun is never nailed to the air. Small, slower and smaller when he aims; a figure of eight, as in life)
        { const t = (p.breathT = (p.breathT || 0) + dt), a = (.0065 - .0040 * k) * upW, x = Math.sin(t * 1.15) + .35 * Math.sin(t * 2.9 + 1), y = Math.sin(t * 2.3 + .6) + .3 * Math.sin(t * 4.1); T.addInPlace(R.scale(x * a)).addInPlace(U.scale(y * a * .8)); T.addInPlace(A.scale(-KICK.gun * jolt * upW)); M.addInPlace(R.scale(KICK.climb * .6 * jolt * (p.kickS || 0))).addInPlace(U.scale(KICK.climb * jolt * (GH.long ? 1 : 2.6))); }
        if (p.relW > .002) { M.addInPlace(U.scale(.42 * p.relW)).addInPlace(R.scale(-rs * .25 * p.relW)); T.addInPlace(U.scale(.02 * p.relW)); }   // (a reload: the muzzle comes up and in, the well toward the left hand)
        M.normalize(); const Ur = U.add(R.scale(rs * .5 * p.relW)), Uw = Ur.subtract(M.scale(Vector3.Dot(Ur, M))).normalize();
        const H = T.subtract(M.scale(GH.sB)).subtractInPlace(Uw.scale(GH.sU));
        const pole = U.scale(-1).addInPlace(R.scale(rs * .7)).normalize();    // elbow down and out (isosceles)
        for (let it = 0; it < 2; it++) {                                       // solve, then correct for the hand-to-sight offset once
          armIK('r', it ? H.addInPlace(T.subtract(sightWorld(hR))) : H, pole, upW);
          orientBone(hR, GH.barrel, M, upW); orientBone(hR, GH.up, Uw, upW);
        }
        p.holdDbg = { want: M, got: Vector3.TransformNormal(GH.barrel, hR.getWorldMatrix()).normalize(), sightErr: Vector3.Distance(sightWorld(hR), T) };   // (for tests)
      }
      if (lowW > .002) {
        const j = Math.max(0, Math.min(1, (p.v - 1.8) / 2.2));   // (0.40: 0 standing / walking -> 1 jogging: the muzzle comes up and a little out, clear of the knee as it lifts)
        const M = F.scale(.45 + .5 * j).addInPlace(U.scale(-.9 + .5 * j)).addInPlace(R.scale(rs * (.05 + .25 * j))).normalize(), T0 = F.scale(.86).addInPlace(R.scale(rs * -.5)), Uw = T0.subtract(M.scale(Vector3.Dot(T0, M))).normalize();   // (0.40: the top turned ~30 deg toward his leg, so the grip behind it swings out past the thigh, the way a hanging hand turns in)
        orientBone(hR, GH.barrel, M, lowW); orientBone(hR, GH.up, Uw, lowW);
        p.holdLow = Vector3.TransformNormal(GH.barrel, hR.getWorldMatrix()).normalize();   // (for tests)
      }
    }

    // ---- 0.23 TWO-HANDED GRIP: whenever the gun is up (hip fire and aiming) the left hand wraps the gun hand, the way a
    // pistol is held in a proper two-handed grip (isosceles stance): support hand on the inside of the grip, a little
    // lower, thumbs forward. Done with 2-bone IK (shoulder -> elbow -> hand), the elbow pointing down and out.
    // 0.40: the hand now has an exact place AND angle on the gun (world/gun.js HOLD.support), so the fingers really close
    // round the front of the gun hand instead of hovering next to it.
    if (p.supportW > .002 && armL && GH.cal) {
      const gunH = ARM.r[2], ha = ARM.l[2], rl = ch.gear.reload, lh = rl && ch.gear.leftHand(rl, LH), S = lh ? { pos: LH.pos, fingers: LH.f, thumb: LH.t } : GH.support; refresh(gunH);   // (0.71 reloading: the left hand follows the cell)
      const gw = gunH.getWorldMatrix();
      if (GH.long) { const tL = Vector3.TransformCoordinates(S.pos, gw), sh = armL.getAbsolutePosition(), Lr = Vector3.Distance(sh, ARM.l[1].getAbsolutePosition()) + Vector3.Distance(ARM.l[1].getAbsolutePosition(), ha.getAbsolutePosition()), dd = Vector3.Distance(sh, tL) - Lr * .97;   // 0.71 a long gun: the left shoulder comes forward to it (a real shooter's does)
        if (dd > 0) { const v = tL.subtract(sh).normalize().scaleInPlace(Math.min(.16, dd) * p.supportW); armL.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(v, inv, v1); armL.position.addInPlace(v1); refresh(ha); TPS.moved = true; } }
      armIK('l', Vector3.TransformCoordinates(S.pos, gw), U.scale(-1).addInPlace(R.scale(-.6)).normalize(), p.supportW);   // elbow down and out to his left
      orientBone(ha, HAND.fingers, Vector3.TransformNormal(S.fingers, gw).normalize(), p.supportW);
      orientBone(ha, HAND.thumb, Vector3.TransformNormal(S.thumb, gw).normalize(), p.supportW);
      p.leftErr = rl ? 1 : Vector3.Distance(ha.getAbsolutePosition(), Vector3.TransformCoordinates(S.pos, gw));   // (world/limbs.js closes the fingers only once the hand is really there)
    }

    // ---- 0.44 FOLDED ARMS. Left alone for a few seconds he puts the gun away under the coat and folds his arms, chin down, eyes up: the
    // stillness of somebody who isn't worried. Two beats, like a person: the gun hand goes behind the hip first, THEN the arms close.
    // Every target is measured from his chest, so breathing and the coat carry them along.
    ez('foldW', p.fold, p.fold ? .16 : .07); p.stow += ((p.fold || p.away ? 1 : 0) - p.stow) * (1 - Math.exp(-dt / .12));
    if (ch.holster && ch.holster.auto) { if (p.fold) ch.holster.put(); else if (ch.holster.inHand && ch.gear?.gun && !ch.gear.gun.isEnabled(false)) ch.gear.gun.setEnabled(true); }   // (0.124: put away while the holster was off duty, it stayed unseen when he drew it again)
       // 0.51: a real holster: the gun goes in it (and stays until he draws)
    else if (ch.gear?.gun) { const show = p.stow < .55; if (ch.gear.gun.isEnabled(false) !== show) ch.gear.gun.setEnabled(show); }
    // ---- 0.54 AT EASE (replaces the folded arms, Khaya 18 Dec). Left alone: the gun goes into the holster first, THEN the right hand settles
    // on his hip (heel of the hand on the belt, fingers forward and down, thumb back, elbow out to the side) and the left arm hangs loose,
    // elbow soft, hand by the thigh. The head keeps its slow look around (player.js glances); the chest turns a little with it. Measured
    // from his chest, so breathing and the weight shift carry it.
    { const inH = !ch.holster || ch.holster.state === 'in'; p.easeH = (p.easeH ?? 0) + ((p.fold && inH ? 1 : 0) - (p.easeH ?? 0)) * (1 - Math.exp(-dt / (p.fold && inH ? .22 : .08)));
      // the Runner v5 has his own way of standing (world/presence.js), from the moment he stops
      if (ch.whole) { const Pr = p.presence || (p.presence = makePresence()); refresh(neck); p.present = Pr.update(dt, !!p.rest && inH && !ch.state.F && !(p.burst >= 0) && (p.push ?? -1) < 0 && !((p.ward ?? -1) >= 0) && !((p.coil ?? 0) > .01) && !(p.supportW > .1), breath, { C: spine[2].getAbsolutePosition(), R, U, F, armIK, orient: orientBone, HAND, rot, spine, neck, head, refresh, hands: { r: ARM.r[2], l: ARM.l[2] } }); ch.whole.idleGlow = Pr.glow; if (ch.drape) ch.drape.slip = Pr.slip || 0; p.easeH = 0;
        // 0.124 talking: captured hands over his own stand (world/gesture.js), and the head goes with the words (world/face.js)
        if (ch.gesture) { const free = inH && !ch.state.F && !(p.burst >= 0) && p.v < 2.2 && p.airW < .1 && (p.push ?? -1) < 0 && !((p.ward ?? -1) >= 0) && !((p.coil ?? 0) > .01) && !(p.supportW > .1) && !(ch.wallK > .05); if (ch.gesture.update(dt, free)) { refresh(neck); if (ch.gesture.w > .05) Pr.hands = ch.gesture.hands; } }
        if (ch.face) { const q = ch.face.nod; if (Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z) > 1e-3) { rot(neck, R, q.x * .4 * SIGN); rot(head, R, q.x * .6 * SIGN); rot(head, U, q.y); rot(head, F, q.z); refresh(neck); } } }
      const t = ch.whole ? 0 : Math.min(p.foldW, p.easeH);
      if (t > .002) { refresh(neck); const C = spine[2].getAbsolutePosition(), at = (r, u, f) => C.add(R.scale(r)).addInPlace(U.scale(u)).addInPlace(F.scale(f)), b = Math.sin(breath) * .005, e = t * t * (3 - 2 * t);
        if (head && p.look) rot(spine[2], U, p.look * .18 * e);                                                                          // (the chest follows the glance a little)
        armIK('r', at(.215, -.455 + b, -.035), R.scale(1).addInPlace(F.scale(-.45)).addInPlace(U.scale(.1)).normalize(), e);           // right hand on the hip, elbow out and back
        armIK('l', at(-.235, -.64 + b, .05), F.scale(-.55).addInPlace(R.scale(-.35)).addInPlace(U.scale(-.2)).normalize(), e);           // left arm loose by his side
        const hr = ARM.r[2], hl = ARM.l[2];
        orientBone(hr, HAND.fingers, F.scale(.5).addInPlace(U.scale(-.8)).addInPlace(R.scale(.12)).normalize(), e); orientBone(hr, HAND.thumb, F.scale(-.75).addInPlace(U.scale(.35)).normalize(), e * .8);
        orientBone(hl, HAND.fingers, U.scale(-.96).addInPlace(F.scale(.12)).normalize(), e * .7); orientBone(hl, HAND.thumb, F.scale(.9).addInPlace(R.scale(.2)).normalize(), e * .6); } }

    // ---- 0.51 HOLSTER / DRAW (world/holster.js): the right hand goes down to the thigh holster, the gun changes hands, the hand comes
    // back. Last in the arm chain, so it wins over the gun hold for the moment it lasts. Elbow back and out, like a real draw.
    if (ch.holster) { const Ho = ch.holster; Ho.update(dt);
      if (Ho.reach > .002) { const g = Ho.target(), hR = ARM.r[2], w = Ho.reach;
        // first the body helps: a side bend that drops the right shoulder toward the holster (which way is "toward" on this mirrored rig
        // is measured once, not guessed), so the arm can get there without stretching
        if (Ho.lean === undefined && spine[1]) { refresh(armR); const y0 = armR.getAbsolutePosition().y; rot(spine[1], F, .1); refresh(armR); Ho.lean = armR.getAbsolutePosition().y < y0 ? 1 : -1; rot(spine[1], F, -.1); }
        for (const sp of spine) rot(sp, F, (Ho.lean || 1) * .20 * w / spine.length);
        rot(clavR, F, (Ho.lean || 1) * .12 * w); refresh(hR);
        armIK('r', g.pos, U.scale(-.2).addInPlace(F.scale(-1)).addInPlace(R.scale(.35)).normalize(), w);
        if (GH.cal) { refresh(hR); orientBone(hR, GH.barrel, g.barrel, w); orientBone(hR, GH.up, g.top, w); }
        refresh(hR); Ho.miss = Vector3.Distance(hR.getAbsolutePosition(), g.pos); } }   // (how far the hand is from the grip: tests/holster.py)

    // ---- 0.44 THE REFUSAL. One open hand, and everything around him is told no. Built like an animator would: GATHER (the hand floats up,
    // slowly, the weight sinks), RELEASE (a short, sure reach, the palm opens), HOLD (nothing moves but the coat), SETTLE (it sinks back).
    // Madara's lesson: the calmer the body, the stronger the power looks. combat.js does the blast at PUSH_HIT.
    if (p.push >= 0) { p.push += dt; const t = p.push; if (t > PUSH_END) p.push = -1; else {
      const s = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };                        // (a curve that starts and ends perfectly still)
      const on = s(0, .22, t) * (1 - s(PUSH_END - .50, PUSH_END, t)), go = s(PUSH_HIT - .07, PUSH_HIT + .05, t), sink = s(.05, PUSH_HIT - .05, t) * (1 - s(PUSH_HIT - .04, PUSH_HIT + .22, t)), rise = go * (1 - s(PUSH_END - .55, PUSH_END - .05, t)); refresh(neck);
      const C = spine[2].getAbsolutePosition(), at = (r, u, f) => C.add(R.scale(r)).addInPlace(U.scale(u)).addInPlace(F.scale(f)), A = at(-.26, -.08 + .06 * Math.sin(Math.min(1, t / PUSH_HIT) * 3.14), .22), B = at(-.56, .13, .35);   // (the arm goes out to his left as well as forward, so the gesture reads from behind, where the player sees it)
      armIK('l', A.scale(1 - go).addInPlace(B.scale(go)), U.scale(-1).addInPlace(R.scale(-.55)).normalize(), on);
      const hl = ARM.l[2]; orientBone(hl, HAND.fingers, U.scale(.62 + .38 * go).addInPlace(F.scale(.55 - .45 * go)).addInPlace(R.scale(.35 * (1 - go))).normalize(), on); orientBone(hl, HAND.thumb, R.scale(1).addInPlace(U.scale(.12)).normalize(), on);
      for (const [b, q] of fingers) Quaternion.SlerpToRef(b.rotationQuaternion, q, on * (.35 + .65 * go), b.rotationQuaternion);
      for (const sp of spine) rot(sp, R, (.035 * sink - .030 * rise) * SIGN); rot(head, R, (.10 * sink - .05 * rise) * SIGN);
      // 0.92 the turn comes up from the hips, each bone a beat after the one below: wound toward the hand as it gathers, through and past as it lets go, and home
      let ty = 0; spine.forEach((sp, i) => { const u = t - i * .028, a = (-.10 * s(.02, PUSH_HIT - .06, u) * (1 - s(PUSH_HIT - .06, PUSH_HIT + .07, u)) + .13 * s(PUSH_HIT - .06, PUSH_HIT + .10, u) * (1 - s(PUSH_HIT + .22, PUSH_END - .05, u))); ty += a; rot(sp, U, a); }); rot(neck, U, -ty * .45); rot(head, U, -ty * .5);  } }
    // ---- 0.56 THE ALMIGHTY, held: both hands before his chest, palms facing, the orb between them; the fuller, the wider apart and the
    // higher the chest. (Here and not in limbs.js: this layer's arm IK is the one the push and at-ease poses use, and it holds.)
    // 0.125 FORM (world/form.js). It used to be two limp hands before a chest that leaned back, elbows out like wings; and on the release he turned his back and his arms hung.
    // GATHER: the hips go back and down, the chest comes over the knees, the elbows drop to the ribs, and both hands clamp round it like a heavy ball. The fuller, the tighter
    p.wardW = (p.wardW ?? 0) + (((p.ward ?? -1) >= 0 ? 1 : 0) - (p.wardW ?? 0)) * (1 - Math.exp(-dt / ((p.ward ?? -1) >= 0 ? .1 : .05)));
    const Bd = burstAt(p.burst ?? -1); if ((p.burst ?? -1) >= 0) { p.burst += dt; if (p.burst > BURST.end) p.burst = -1; }
    const gw = p.wardW * p.wardW * (3 - 2 * p.wardW) * (1 - Bd.on);
    if (gw > .003) { const G = GATHER, k = Math.max(0, p.ward ?? p.wardK0 ?? 0); if ((p.ward ?? -1) >= 0) p.wardK0 = k; p.wardT = (p.ward ?? -1) >= 0 ? (p.wardT ?? 0) + dt : p.wardT ?? 0;
      const wt = p.wardT, inn = Math.min(1, wt / .42), sc = inn * inn * (3 - 2 * inn), tr = G.shake * k * k * (Math.sin(wt * 71) + .6 * Math.sin(wt * 113 + 1)), lean = (G.lean[0] + G.lean[1] * k) * gw, wind = (G.wind[0] + G.wind[1] * k) * gw;
      spine.forEach((sp, i) => { rot(sp, R, lean * [.45, .33, .22][i] * SIGN); rot(sp, U, wind * [.2, .35, .45][i]); }); rot(neck, U, -wind * .45); rot(head, U, -wind * .5); rot(neck, R, -lean * .45 * SIGN); rot(head, R, -lean * .45 * SIGN);   // (the eyes stay level and on the target)
      rot(clavL, Fh, -G.down * gw); rot(clavR, Fh, G.down * gw); refresh(neck);                                                      // (shoulders pulled down: strength, not a shrug)
      const C = spine[2].getAbsolutePosition(), at = (r, u, f) => C.add(R.scale(r)).addInPlace(U.scale(u)).addInPlace(F.scale(f)), g = G.wide[0] + G.wide[1] * k, tilt = G.turn * Math.sin(wt * 1.5) * sc * (1 - .7 * k), low = 1 - sc;
      for (const [sd, sg] of [['l', -1], ['r', 1]]) { if (sd === 'r' && p.wardFreeR === false) continue;
        armIK(sd, at(sg * (g * Math.cos(tilt) + .30 * Math.sin(low * 2)), G.at[0] - .40 * low + sg * g * Math.sin(tilt) + tr, G.at[1] - .06 * low), U.scale(-1).addInPlace(R.scale(sg * .42)).addInPlace(F.scale(-.30)).normalize(), gw);
        orientBone(ARM[sd][2], HAND.fingers, F.scale(.92).addInPlace(U.scale(.20 - .5 * low)).addInPlace(R.scale(-sg * .30)).normalize(), gw); orientBone(ARM[sd][2], HAND.thumb, U.scale(Math.cos(tilt)).addInPlace(R.scale(-sg * .25 - Math.sin(tilt))).normalize(), gw); } }
    else if (!((p.ward ?? -1) >= 0)) p.wardT = 0;
    // RELEASE: the legs drive (player.js powerDrive), then hips, chest, shoulders, elbows, and the palms arrive last, one after the other, each a beat behind (Ellenbecker & Aoki 2020). Then it HOLDS
    if (Bd.on > .003) { const B = BURST, w = Bd.on, tr = B.shake * Bd.hold * Math.sin(p.burst * 95);
      spine.forEach((sp, i) => { const q = Bd.seg(i); rot(sp, R, (B.lean * [.42, .33, .25][i] * q) * w * SIGN); rot(sp, U, (GATHER.wind[0] + GATHER.wind[1]) * [.2, .35, .45][i] * (1 - q) * w); }); rot(neck, R, -B.lean * .42 * Bd.seg(2) * w * SIGN); rot(head, R, -B.lean * .42 * Bd.seg(2) * w * SIGN);
      rot(clavL, U, B.reach * Bd.arm * w); rot(clavR, U, -B.reach * Bd.arm * w); refresh(neck);                                                 // (the shoulder blades slide forward: the last few centimetres of a real push)
      const C = spine[2].getAbsolutePosition(), at = (r, u, f) => C.add(R.scale(r)).addInPlace(U.scale(u)).addInPlace(F.scale(f)), e = Bd.arm, h = Bd.palm;
      for (const [sd, sg] of [['l', -1], ['r', 1]]) { if (sd === 'r' && p.wardFreeR === false) continue; const mid = (x, y) => x + (y - x) * e;
        armIK(sd, at(sg * mid(.14, B.at[0]), mid(-.10, B.at[1]) + tr, mid(.24, B.at[2])), U.scale(-1).addInPlace(R.scale(sg * .38)).normalize(), w);
        orientBone(ARM[sd][2], HAND.fingers, F.scale(.92 * (1 - h) + .10 * h).addInPlace(U.scale(.20 + .80 * h)).addInPlace(R.scale(sg * (.16 * h - .3 * (1 - h)))).normalize(), w); orientBone(ARM[sd][2], HAND.thumb, U.scale(1 - h).addInPlace(R.scale(-sg * (.25 + .75 * h))).addInPlace(U.scale(.18 * h)).normalize(), w); } }
  });
  // ---- 0.69 FIRST PERSON ARMS (game/fps.js calls this last thing before drawing, when the camera has its place for THIS frame, so the gun
  // never trembles against the view). Three steps:
  //   1. his shoulders are carried to where the eyes expect them (this body's big head sits high over them: from the real place, short
  //      arms can't bring a gun to the eye). You can't see it: the shoulders are out of view, his shadow moves a hand's width.
  //   2. gun in hand: the gun is placed from the eye and the right hand holds it there; the left hand is on it, or fetching a new magazine.
  //   3. no gun, or a move that needs the hands: the arms keep the move they have, turned with the look, so a punch goes where you look.
  const TPS = { moved: false, base: armL?.position.clone() };
  const LH = { pos: new Vector3(), f: new Vector3(), t: new Vector3() };
  const base = { r: armR?.position.clone(), l: armL?.position.clone() }, FP = { gun: 0, left: 0, act: 0, moved: false };
  p.recal = () => { GH.cal = false; };
  p.fpsArms = dt => {
    const fp = p.fps; if (!fp || !armR || !armL) return;
    if (fp.k < .5 || fp.outside || !p.enabled || ch.state.F === 'Death01') { if (FP.moved) { armR.position.copyFrom(base.r); armL.position.copyFrom(base.l); FP.moved = false; } FP.gun = FP.left = 0; return; }
    const hR = ARM.r[2], hL = ARM.l[2], gunIn = !!ch.gear?.gun && (!ch.holster || ch.holster.inHand); if (gunIn && !GH.cal) calibrateGun(ch.gear.hold, hR);
    const g = fp.gun(dt, p.ads, p.recoil + .8 * (p.jolt || 0) /* (0.126: the spring alone moved the gun .3 mm at a shot) */, p.v, ch.state.phase || 0), ez2 = (k, w, up, down) => { FP[k] += (w - FP[k]) * (1 - Math.exp(-dt / (w > FP[k] ? up : down))); };
    ez2('gun', gunIn && fp.gunOK ? 1 : 0, .06, .05); ez2('left', gunIn && fp.gunOK && fp.leftOK ? 1 : 0, .07, .05); ez2('act', fp.acting ? 1 : 0, .05, .2);
    FP.moved = true; armR.position.copyFrom(base.r); armL.position.copyFrom(base.l); refresh(armR); refresh(armL);
    const m = ch.root.getWorldMatrix(); Vector3.TransformNormalToRef(Vector3.Right(), m, R); R.normalize();
    const rs = Math.sign(Vector3.Dot(armR.getAbsolutePosition().subtract(neck.getAbsolutePosition()), R)) || 1;
    for (const [sd, arm, side] of [['r', armR, 1], ['l', armL, -1]]) {
      const on = Math.max(sd === 'r' ? FP.gun : FP.left, FP.act * .85), S = arm.getAbsolutePosition(), T = fp.shoulder(side, (sd === 'r' ? FP.gun : FP.left) > .5);
      const d = T.subtract(S); const l = d.length(); if (l > .55) d.scaleInPlace(.55 / l);
      arm.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(d.scaleInPlace(on), inv, v1); arm.position.addInPlace(v1); refresh(arm);
      const free = FP.act * (1 - (sd === 'r' ? FP.gun : FP.left)); if (free > .01) { rot(arm, fp.R, (fp.pitch - .30) * free); }
    }
    if (FP.gun > .002 && GH.cal) {
      const w = FP.gun, pole = fp.U.scale(-1).addInPlace(fp.R.scale(.6)).normalize(); refresh(hR);
      const H = g.at.subtract(g.dir.scale(GH.sB)).subtractInPlace(g.up.scale(GH.sU));
      for (let it = 0; it < 3; it++) { armIK('r', it ? H.addInPlace(g.at.subtract(sightWorld(hR))) : H, pole, w); orientBone(hR, GH.barrel, g.dir, w); orientBone(hR, GH.up, g.up, w); }
      p.holdDbg = { want: g.dir, got: Vector3.TransformNormal(GH.barrel, hR.getWorldMatrix()).normalize(), sightErr: Vector3.Distance(sightWorld(hR), g.at) };
    }
    if (FP.left > .002 && GH.cal) {
      const w = FP.left, rl = ch.gear.reload, lh = rl && ch.gear.leftHand(rl, LH), S = lh ? { pos: LH.pos, fingers: LH.f, thumb: LH.t } : GH.support; refresh(hR); const gw = hR.getWorldMatrix(), P0 = Vector3.TransformCoordinates(S.pos, gw);
      const f1 = Vector3.TransformNormal(S.fingers, gw).normalize(), t1 = Vector3.TransformNormal(S.thumb, gw).normalize();
      // (v2: with the sights pushed far out the grip is past his arm's length: the shoulder goes after it, as in third person, up to 16 cm)
      if (ch.look?.body === 'runner') {
      refresh(hL);   // (the shoulder was just moved: without this the elbow and wrist are still last frame's, and the arm is solved with the wrong bone lengths)
      { const sh = armL.getAbsolutePosition(), e = foreR.getAbsolutePosition(), len = (Vector3.Distance(armR.getAbsolutePosition(), e) + Vector3.Distance(e, hR.getAbsolutePosition())) * .985, dd = Vector3.Distance(P0, sh) - len;
        if (dd > 0) { const v = P0.subtract(sh).normalize().scaleInPlace(Math.min(.16, dd) * w); armL.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(v, inv, v1); armL.position.addInPlace(v1); refresh(hL); } } }
      armIK('l', P0, fp.U.scale(-1).addInPlace(fp.R.scale(-.6)).normalize(), w);
      orientBone(hL, HAND.fingers, f1, w); orientBone(hL, HAND.thumb, t1, w); p.leftErr = rl ? 1 : Vector3.Distance(hL.getAbsolutePosition(), P0);
    }
  };
  return p;
}
export const PUSH_HIT = .34, PUSH_END = 1.55;   // (s) when the blast leaves his hand, when the arm is down again
// which point of the stride clock the arms swing from: the LEFT arm is forward while the RIGHT leg is forward
// (arms work in opposition to the legs). Measured by tests/stance.py (hand vs foot timing).
const PHASE_OFF = .75;
const ELBOW_LATE = .6;   // 0.61 (rad of the stride) how far the elbow trails the shoulder: overlapping action
// 0.39 gun hold: where his right eye is from the head bone (m: up, forward, out to the gun side; from the glasses fit),
// and how far the arms extend for ADS (fraction of full reach: 'extended but not locked')
const EYE = { up: .107, fwd: .085, side: 0 };   // (side 0: the isosceles puts the gun on the body's centre line, both arms equal)
const GH = { cal: false, reach: .985, drop: .055 };   // drop: sights a hair under the eye line (this hero's big stylised head sits high over his shoulders)   // (.985 of full reach = elbows bent ~15 deg: extended, not locked)
const HAND = { fingers: new Vector3(0, 1, 0), thumb: new Vector3(0, 0, 1) };   // (0.40) the hand bones' own axes on this body: +y = toward the fingers, +z = thumb side
const TWIST_DIR = 1;    // (sign of the counter-twist on this rig; checked by tests/stance.py: the forward arm's shoulder leads)
export let SIGN = 1;   // set once by the pose test if the rig turns out the other way
export function setStyleSign(s) { SIGN = s; }
