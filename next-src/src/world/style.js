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
import { Space } from '@babylonjs/core/Maths/math.axis';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';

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
  // the sky, elbow tucked. Shooting mid-sprint drops straight into the aim (player.js), with wider spread.
  // (0.21: the back line and the free arm's pump now come from the posture and arm controllers below, not from here)
  tac: [['upperarm_r', 'R', 1.25], ['upperarm_r', 'F', .25], ['lowerarm_r', 'R', -1.7], ['hand_r', 'R', -.3]],
  // 0.28 THE LEAP (running jump): a stride carried into the air, the way a sprinter bounds or a parkour runner does a
  // running jump: lead knee driven up and forward, the back leg extended behind from the push-off, chest a little
  // forward over the lead knee. L / R = which leg leads (the one already forward at take-off keeps going).
  leapR: [['thigh_r', 'R', LEG_FWD * 1.05], ['calf_r', 'R', LEG_BEND * 1.25], ['thigh_l', 'R', -LEG_FWD * .55], ['calf_l', 'R', LEG_BEND * .75],
    ['spine_01', 'R', .06], ['spine_02', 'R', .05]],
  leapL: [['thigh_l', 'R', LEG_FWD * 1.05], ['calf_l', 'R', LEG_BEND * 1.25], ['thigh_r', 'R', -LEG_FWD * .55], ['calf_r', 'R', LEG_BEND * .75],
    ['spine_01', 'R', .06], ['spine_02', 'R', .05]],
  // TUCK at the top of the arc (both knees up, compact), then REACH: legs come down and forward, ready to take the landing
  tuck: [['thigh_l', 'R', LEG_FWD * .15], ['thigh_r', 'R', LEG_FWD * .6], ['calf_l', 'R', LEG_BEND * .5], ['calf_r', 'R', LEG_BEND * .55], ['spine_01', 'R', .05]],
  reach: [['thigh_l', 'R', LEG_FWD * .12], ['thigh_r', 'R', -LEG_FWD * .06], ['calf_l', 'R', -LEG_BEND * .45], ['calf_r', 'R', -LEG_BEND * .35]],
};
// 0.21 ARM CONTROLLER presets: [centre angle of the upper arm (rad, + = forward of the trunk line), swing size,
// elbow bend at the front of the swing, elbow bend at the back, how far the upper arm sits out from the body, how far
// the forearm comes back in toward the chest (rad)].
// Bend = 0 is a straight arm, PI/2 a right angle. Sources: sprint coaching (arms swing front to back from the shoulder,
// never across the body; hand rises to just in front of the chin and inside the shoulder; elbow about 90 degrees or a
// little less in front, opening on the backswing so the hand passes the hip, next to the thigh) and the classic
// relaxed stand (arms hang, elbows soft). Values by real speed (m/s), blended in between.
const FREE_ARM = [[0, [.04, 0, .2, .2, .1, 0]], [1.6, [0, .28, .6, .35, .06, .08]], [4.4, [-.04, .55, 1.6, 1.25, .08, .3]], [6.8, [-.05, .78, 1.8, 1.2, .1, .3]]];
const GUN_ARM = [[0, [.1, 0, .5, .5, .2, 0]],   // (0.23 rest: out .2 so the pistol clears the thigh; it went into the leg)
   [1.6, [.1, .1, .6, .5, .15, .04]], [4.4, [.12, .18, 1.0, .85, .14, .12]], [6.8, [.12, .2, 1.0, .85, .14, .12]]];   // (0.23: out from the leg)
const AIR_ARM = [.3, 0, .9, .9, .35, 0];
// 0.36 SWAGGER free arm (the hero's own walk, gun down): standing (0.39.1), the arm hangs relaxed: just in front of the
// trunk line, elbow softly bent (~13 deg, like a relaxed standing arm), a little out so the hand sits by the thigh; walking, a long, loose, unhurried swing with an almost straight elbow,
// a touch out from the body. Blends back to the normal run arm by a jog.
const SWAG_ARM = [[0, [.05, 0, .22, .22, .14, .04]],   // 0.39.1 standing: a relaxed hang (Khaya: hand down, natural), not the pocket
   [1.6, [0, .4, .32, .12, .17, .04]], [4.4, [-.04, .55, 1.5, 1.1, .1, .28]]];   // in the air: arms a little up and out, for balance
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
  const thighs = [n('thigh_l'), n('thigh_r')].filter(Boolean);
  const p = { hunch: 0, proud: 0, bank: 0, recoil: 0, slide: 0, lead: 0, coil: 0, armTrail: 0, enabled: true,
    pose: {}, want: {}, tau: {},   // pose = current weights, want = targets (player sets), tau = snap time per pose
    // 0.21 (player.js sets these each frame; the weights are eased here)
    rest: 0, restW: 0, side: 1, sideE: 1, swag: 0, swagW: 0,   // swag (0.36): the hero's own walk / stand with the gun down
             // relaxed stand weight; which leg carries the weight (+1 right, -1 left)
    trunk: 0, straight: 0, straightW: 0, curve: 0, // posture: wanted trunk angle from vertical (rad, + forward), weight, back-straightening
    carry: 0, carryW: 0, carryTau: .15,            // gun arm placed by the arm controller (gun down / carried), weight
    freeArm: 0, freeW: 0, v: 0, air: 0, airW: 0,  // free arm placed by the controller; speed for the swing presets; in the air
    support: 0, supportW: 0, ads: 0,               // 0.23: support hand on the gun (two-handed grip); aim-down-sights amount
    pelvisFix: 0, twist: 0, leapK: 0, leapSide: 1, look: 0, lookP: 0 };   // (+ look/lookP: idle head tracking, rad)   // 0.28: running-leap amount, which leg leads                      // 0.26: how much of the pelvis tilt to correct; counter-twist size (rad)
  for (const k in POSES) { p.pose[k] = 0; p.want[k] = 0; p.tau[k] = .08; }
  const bones = {}; for (const k in POSES) for (const [b] of POSES[k]) bones[b] = n(b);
  let last = performance.now(), breath = 0;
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
  // CALIBRATION (once): measure the pistol in the hand's own space: its longest axis is the barrel (pointing the way
  // the gun extends past the hand), the axis it sticks up along is the top of the slide; the sight point = the top of
  // the gun above the middle of the barrel. So any gun model works without hand-tuned numbers.
  function calibrateGun(gun, hand) {
    refresh(hand); const bb = gun.getHierarchyBoundingVectors(true), im = hand.getWorldMatrix().clone().invert();
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
      const l = Vector3.TransformCoordinates(new Vector3(x, y, z), im).asArray(); for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], l[i]); mx[i] = Math.max(mx[i], l[i]); } }
    const c = [0, 1, 2].map(i => (mn[i] + mx[i]) / 2), ext = [0, 1, 2].map(i => mx[i] - mn[i]);
    const ib = ext.indexOf(Math.max(...ext)), rest = [0, 1, 2].filter(i => i !== ib), iu = Math.abs(c[rest[0]]) / ext[rest[0]] > Math.abs(c[rest[1]]) / ext[rest[1]] ? rest[0] : rest[1];
    const ax = (i, sg) => { const a = [0, 0, 0]; a[i] = sg; return Vector3.FromArray(a); };
    GH.barrel = ax(ib, Math.sign(c[ib]) || 1); GH.up = ax(iu, Math.sign(c[iu]) || 1);
    const sp = c.slice(); sp[iu] = c[iu] > 0 ? mx[iu] : mn[iu]; GH.sight = Vector3.FromArray(sp);
    // the same offset in metres along the gun's barrel / up axes (world scale), for placing the hand from the sight
    const hw = hand.getWorldMatrix(), h0 = hand.getAbsolutePosition(), sw = Vector3.TransformCoordinates(GH.sight, hw).subtract(h0);
    const bw = Vector3.TransformNormal(GH.barrel, hw).normalize(), uw = Vector3.TransformNormal(GH.up, hw).normalize();
    GH.sB = Vector3.Dot(sw, bw); GH.sU = Vector3.Dot(sw, uw); GH.cal = true;
  }
  // angle of the line a -> b from vertical, in the body's forward plane (+ = leaning forward)
  const lineAng = (a, b) => { b.subtractToRef(a, v1); return Math.atan2(Vector3.Dot(v1, Fh), v1.y); };
  // ARM CONTROLLER: place one arm. side +1 right / -1 left; pr = preset; phi = swing phase (sin > 0 = arm forward)
  function placeArm(side, pr, phi, w) {
    const [up, lo, ha] = ARM[side > 0 ? 'r' : 'l']; if (!up || !lo || !ha || w < .002) return;
    const S = up.getAbsolutePosition().clone(), Lu = Vector3.Distance(S, lo.getAbsolutePosition()), Lf = Vector3.Distance(lo.getAbsolutePosition(), ha.getAbsolutePosition());
    const s = Math.sin(phi), th = pr[0] + pr[1] * s, bend = pr[3] + (pr[2] - pr[3]) * (s + 1) / 2;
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
    const hipY = mid0.y, near = Math.max(0, 1 - Math.abs(H.y - hipY) / .3), need = .09 + .19 * near;   // (at hip height: outside the hip)
    if (lat < need) H.addInPlace(R.scale(side * (need - lat)));
    aimBone(up, lo, E, w); aimBone(lo, ha, H, w);
  }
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

    // ---- 0.21 weights (eased: rest and the weight shift are slow and calm, the gun coming UP is a snap)
    const ez = (k, v, tau) => { p[k] += (v - p[k]) * (1 - Math.exp(-dt / tau)); };
    ez('restW', p.rest, .3); ez('swagW', p.swag, .35); ez('sideE', p.side, .8);   // (0.27: weight shifts slow and calm, no sway)
    ez('straightW', p.straight, .1);
    ez('carryW', p.carry, p.carry > p.carryW ? p.carryTau : .035); ez('freeW', p.freeArm, .08); ez('airW', p.air, .1); ez('supportW', p.support, .05);
    Fh.set(F.x, 0, F.z).normalize();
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
    // ---- HEROIC STAND (0.27): chest up, stomach in, chin a touch down, eyes level. The posture controller has already
    // set the pelvis to neutral (no forward tilt = no belly out); here the upper chest lifts and the head settles, the
    // composed, ready look of a shinobi standing guard rather than a relaxed slouch.
    if (p.restW > .002 && spine[2]) { const w = p.restW; rot(spine[2], R, -.07 * w * SIGN); rot(neck, R, .05 * w * SIGN); rot(head, R, .1 * w * SIGN);
      // 0.28 idle head tracking / glances (player.js): split neck 40% / head 60% so it turns as a neck, not a doll's head
      rot(neck, U, p.look * .4 * w); rot(head, U, p.look * .6 * w); rot(head, R, p.lookP * w * SIGN); }
    // ---- COUNTER-TWIST (0.26): in a good run the torso twists to the opposite side of the pelvis: the shoulder of the
    // arm swinging forward comes forward with it. Small (about 8-10 deg at a run), split over the chest bones.
    const phi = ((ch.state.phase || 0) + PHASE_OFF) * Math.PI * 2;
    if (p.twist > .002 && spine[1]) { const a = Math.sin(phi) * p.twist * TWIST_DIR; rot(spine[1], U, a * .5); rot(spine[2], U, a * .5); }

    // ---- ARMS: placed by angle, swinging opposite the legs on the legs' own stride clock (chars.js state.phase)
    if (p.freeW > .002 || p.carryW > .002) {
      refresh(neck);
      neck.getAbsolutePosition().subtractToRef(pel.getAbsolutePosition(), Ut); Ut.normalize();
      Ft.copyFrom(Fh).subtractInPlace(Ut.scale(Vector3.Dot(Fh, Ut))).normalize();
      const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
      // 0.28 in a leap the arms hold the stride's opposition: the arm opposite the lead leg forward and bent, the other back
      const air = [AIR_ARM[0], AIR_ARM[1] + .55 * p.leapK, AIR_ARM[2] + .5 * p.leapK, AIR_ARM[3] - .4 * p.leapK, AIR_ARM[4], AIR_ARM[5]];
      const free = mix(mix(preset(FREE_ARM, p.v), preset(SWAG_ARM, p.v), p.swagW), air, p.airW), gun = mix(preset(GUN_ARM, p.v), air, p.airW * .6);
      const aphi = p.leapK > .01 ? phi + (((p.leapSide > 0 ? Math.PI / 2 : -Math.PI / 2) - phi + Math.PI * 3) % (Math.PI * 2) - Math.PI) * p.airW : phi;
      placeArm(-1, free, aphi, p.freeW);
      placeArm(1, gun, aphi + Math.PI, p.carryW);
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
        rot(spine[2], U, s * .09 * kw * TWIST_DIR);                                  // chest turns with the stride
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
    if (gun && hR && !GH.cal) calibrateGun(gun, hR);
    if (GH.cal && p.aimPt) {
      const upW = Math.min(1, p.supportW), lowW = p.carryW * (1 - upW) * (1 - (p.pose.tac || 0));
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
        const Dads = lo, k = p.ads, rec = p.recoil;
        const T = eye.add(A.scale(Dads * (1 - .2 * (1 - k)))).addInPlace(U.scale(-GH.drop - .12 * (1 - k) + .035 * rec)).addInPlace(A.scale(-.05 * rec));
        const M = p.aimPt.subtract(T).normalize().addInPlace(U.scale(.3 * rec)).normalize(), Uw = U.subtract(M.scale(Vector3.Dot(U, M))).normalize();
        const H = T.subtract(M.scale(GH.sB)).subtractInPlace(Uw.scale(GH.sU));
        const pole = U.scale(-1).addInPlace(R.scale(rs * .7)).normalize();    // elbow down and out (isosceles)
        for (let it = 0; it < 2; it++) {                                       // solve, then correct for the hand-to-sight offset once
          armIK('r', it ? H.addInPlace(T.subtract(sightWorld(hR))) : H, pole, upW);
          orientBone(hR, GH.barrel, M, upW); orientBone(hR, GH.up, Uw, upW);
        }
        p.holdDbg = { want: M, got: Vector3.TransformNormal(GH.barrel, hR.getWorldMatrix()).normalize(), sightErr: Vector3.Distance(sightWorld(hR), T) };   // (for tests)
      }
      if (lowW > .002) {
        const M = F.scale(.45).addInPlace(U.scale(-.9)).addInPlace(R.scale(rs * .05)).normalize(), Uw = F.subtract(M.scale(Vector3.Dot(F, M))).normalize();
        orientBone(hR, GH.barrel, M, lowW); orientBone(hR, GH.up, Uw, lowW);
        p.holdLow = Vector3.TransformNormal(GH.barrel, hR.getWorldMatrix()).normalize();   // (for tests)
      }
    }

    // ---- 0.23 TWO-HANDED GRIP: whenever the gun is up (hip fire and aiming) the left hand wraps the gun hand, the way a
    // pistol is held in a proper two-handed grip (isosceles stance): support hand on the inside of the grip, a little
    // lower, thumbs forward. Done with 2-bone IK (shoulder -> elbow -> hand), the elbow pointing down and out.
    if (p.supportW > .002 && armL) {
      const [up, lo, ha] = ARM.l, gunH = ARM.r[2], shL = up.getAbsolutePosition().clone(); refresh(gunH);
      const G = gunH.getAbsolutePosition().clone(), inward = shL.subtract(G); inward.y = 0; inward.normalize();
      const T = G.add(inward.scale(.05)); T.y -= .03;                           // on the inside of the gun hand, a touch lower
      const Lu = Vector3.Distance(shL, lo.getAbsolutePosition()), Lf = Vector3.Distance(lo.getAbsolutePosition(), ha.getAbsolutePosition());
      const D = T.subtract(shL); let d = D.length(); const dir = D.scale(1 / Math.max(d, 1e-4)); d = Math.min(d, (Lu + Lf) * .999);
      const pole = U.scale(-1).addInPlace(R.scale(-.6)); pole.subtractInPlace(dir.scale(Vector3.Dot(pole, dir))).normalize();   // elbow down and out to his left
      const cosA = Math.max(-1, Math.min(1, (Lu * Lu + d * d - Lf * Lf) / (2 * Lu * d))), sinA = Math.sqrt(1 - cosA * cosA);
      const E = shL.add(dir.scale(Lu * cosA)).addInPlace(pole.scale(Lu * sinA));
      aimBone(up, lo, E, p.supportW); aimBone(lo, ha, shL.add(dir.scale(d)), p.supportW);
    }
  });
  return p;
}
// which point of the stride clock the arms swing from: the LEFT arm is forward while the RIGHT leg is forward
// (arms work in opposition to the legs). Measured by tests/stance.py (hand vs foot timing).
const PHASE_OFF = .75;
// 0.39 gun hold: where his right eye is from the head bone (m: up, forward, out to the gun side; from the glasses fit),
// and how far the arms extend for ADS (fraction of full reach: 'extended but not locked')
const EYE = { up: .107, fwd: .085, side: 0 };   // (side 0: the isosceles puts the gun on the body's centre line, both arms equal)
const GH = { cal: false, reach: .985, drop: .055 };   // drop: sights a hair under the eye line (this hero's big stylised head sits high over his shoulders)   // (.985 of full reach = elbows bent ~15 deg: extended, not locked)
const TWIST_DIR = 1;    // (sign of the counter-twist on this rig; checked by tests/stance.py: the forward arm's shoulder leads)
export let SIGN = 1;   // set once by the pose test if the rig turns out the other way
export function setStyleSign(s) { SIGN = s; }
