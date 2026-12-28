// FEET THAT GRIP THE GROUND (0.19): no more ice-skating.
//
// Why feet slide: our walk / jog / sprint clips are "in place" loops, and each was made for ONE speed. Played at any
// other speed or step rate, the foot on the ground moves backward at the wrong speed compared to how fast the body
// really moves: it skates. Measured (tests/_feet.py): played at our natural step rate the jog's planted foot moved
// back at ~7 m/s while the body went 4.4 m/s.
//
// What the industry does (Epic's Lyra / Fortnite tech, Paragon; Gears of War; most AAA third-person games), and we do:
//  1. STRIDE WARPING (Epic: "adjusts the animated stride to match the capsule movement speed"): each frame we know how
//     fast the clips' planted foot slides back (from the blend weights and play speeds) and how fast the body really
//     moves. Their ratio scales how far the feet reach forward and back. Short quick steps when slow, long when fast.
//     Done in the leg, by IK, so the step RATE stays the natural human cadence (chars.js).
//  2. FOOT LOCKING: the moment a foot touches down (read from the animation itself: foot height), its spot on the
//     ground is pinned. While it's planted, 2-bone IK (hip -> knee -> ankle, knee kept pointing where the animation
//     points it) keeps it exactly there, whatever the body does (lean, landing dip, small speed changes). When the
//     animation lifts the foot, it eases free.
//  3. HIP DROP: if a leg can't reach its spot (long stride, landing), the hips lower a little instead of the knee
//     snapping straight. (Real people do the same.)
//  Our extra (what cheap games skip, and what made our turns look like spinning on ice):
//  4. CATCH-UP STEPS: if a planted foot gets left behind (turning on the spot, a sudden stop, a shove) it doesn't slide
//     back: it takes a quick little arc step to where it should be, then plants again. Each foot on its own.
//  5. Planted feet keep their planted angle too (they don't swivel on the ground as the body turns).
// It's all switched off (eased out) in the air, dashing, sliding, climbing, gliding and in full-body moves.
// Cost: two short bone chains for the hero, a few dozen multiplies per frame. Fine on the Motorola.
import { beatDt } from './beat.js';
import { WEIGHT } from './weight.js';
import { TURN } from './turn.js';
import { FootPath } from './smooth.js';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
const clamp01 = x => Math.max(0, Math.min(1, x));

// ankle and toe-joint heights over the ground when the foot is flat (measured on this rig: idle pose)
export const SOLE = .07;   // shoe sole depth under the skeleton's root (m), measured from the skinned mesh in the idle pose
// (heights above the ROOT; the model is lifted by SOLE so the shoe soles sit on the ground: chars.js)
const ANKLE_FLAT = .05 + SOLE, BALL_FLAT = -.03 + SOLE;
const DOWN = .045, UP = .06;          // the toe joint is 'down' under DOWN m above flat, 'up' again above UP (a gap, so it can't flicker)
const MAX_ERR = .2;                   // a planted foot this far (m) from where the animation wants it takes a catch-up step
const STEP_T = .21, STEP_LIFT = .07;  // catch-up step: duration (s) and how high the foot lifts (m)
const FRONT = .11;                    // (m) 0.44 how far the walk is moved forward under him
const UNLOCK_T = .07;                 // a lifted foot eases off its pinned spot over this long (s)
// 0.21 REST STANCE: where the feet stand when he's at rest (m, from the body's centre: [to his right, forward]).
// Feet about hip width (the clip's own idle stood at almost twice hip width: nobody stands like that), the left foot a
// little forward: the relaxed, ready stance of a right-handed fighter. Getting there: SETTLE STEPS, one foot at a time.
const ROLL = .9;                       // (rad) 0.95 how far the heel may come up over the ball when the leg runs out
const REST = { l: [-.145, .02], r: [.14, -.12] };   // (0.27: about shoulder width and bladed, left foot ahead: a fighter's ready stance; weight over the feet)
const SETTLE_ERR = .05, SETTLE_T = .30, SETTLE_LIFT = .045;
const PIVOT = .7;                      // rad
const KNEE = .028;                     // 0.107 the last part of the leg's length (share) where the knee turns soft
// 0.107 a little step leaves the ground, crosses and lands without a jerk: up a bit sooner than it travels, and at rest at both ends (it used to jump 2-3 cm in one frame)
const ROLL_IN = .22, ROLL_MIN = .966, ONE = Quaternion.Identity(), rollN = new Quaternion();   // s: how long a landing foot takes to come down flat
const hop = k => { const q = Math.pow(k, .8), s = Math.sin(Math.PI * q); return s * s; }, glideK = k => k * k * k * (k * (k * 6 - 15) + 10);

// 0.62 STANDING TALL: how straight the leg that carries him gets (1 = locked), and how much of that is used, by speed in m/s
const ramp = (T, v) => { if (v <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (v - a) / (b - a); } return T[T.length - 1][1]; };
export const TALL = { on: 1, max: .13,
  leg: v => ramp([[0, .9945], [1.6, .993], [3, .980], [4.4, .960], [6.5, .960]], v),          // standing ~12 deg at the knee, walking ~13, running ~32
  share: v => ramp([[0, 1], [2, 1], [4.4, .4], [7, .25], [10, 0]], v),                              // (a sprint and the Rush have their own long legs already)
  reach: v => ramp([[1.8, 0], [3.4, .8], [7, .8], [11, 0]], v),                           // how much of the hang between two running steps is taken out
  ride: v => ramp([[.4, 0], [1, 1], [8, 1], [11, 0]], v), rideMax: v => ramp([[1, .019], [2, .019], [4.4, .045]], v),                                 // how much of the limit on the hips' bounce applies
  half: v => ramp([[0, .10], [1.6, .05], [4.4, .06]], v) };                               // how quickly the hips answer (s, half-life)

// 0.104 A NARROWER WALK. The stock walk sets his ankles 24 cm apart: he rolled from side to side to get over each foot, which reads as off balance.
// People walk with their feet about 0.12 of a leg length apart, 11 cm for him: the cheapest and steadiest way (Donelan, Kram & Kuo 2001).
export const GAITW = { on: 1,
  narrow: v => ramp([[.4, 1], [1.1, .52], [3, .52], [6, .62], [10, .85], [14, 1]], v),      // how much of the clip's width is left, by speed
  sway: v => ramp([[.4, 0], [1.1, .5], [6, .35], [10, 0]], v) };                              // how much of the hips' sideways roll is taken out
// 0.104 FOOTWORK, squared up to somebody. The feet belong to the ground, not to the body: a foot is DOWN until his hips have moved off it, then it
// steps to where he will be, one foot at a time. The foot on the side he is going to goes first and the other closes up behind it, as boxers are
// taught, so they never cross. The hips travel between the feet and lean over the one that is down.
export const STEP = {
  slack: .055, still: .09, turn: .32,        // m (moving, standing) and rad his hips may get away from a foot before it steps
  slow: .18, fast: .12, full: 1.9,          // s a step takes: standing about, and at this speed (m/s)
  lift: [.030, .055],                        // m the foot comes up, slow and fast
  over: .20, follow: .5, max: .13,           // the hips: share of the way over the standing foot, share of the feet's own offset, and at most (m)
  apart: .13,                                // m the feet stay apart, side to side, whatever happens
  low: .022, ease: .055,                     // m lower at full speed; s the hips take to answer
};
const FIGHTING = /^M_(Stance\d?_Loop|Block|Low_Block)$/, SLIDES = /^M_Art/;   // (0.105 SLIDES: the feet never leave the floor, they are drawn over it into a longer stance)
export function makeFeet(scene, ch) {
  const nd = n => ch.nodes[n + '_' + ch.tag];
  const pelvis = nd('pelvis');
  const legs = ['l', 'r'].map(s => ({ side: s, hip: nd('thigh_' + s), knee: nd('calf_' + s), ankle: nd('foot_' + s), ball: nd('ball_' + s),
    mode: 'free', lock: new Vector3(), off0: new Vector3(), lockQ: new Quaternion(), lockW: 0, from: new Vector3(), stepT: 0, stepDur: STEP_T, stepLift: STEP_LIFT,
    anim: new Vector3(), target: new Vector3(), animM: new Matrix(), excess: 0, path: new FootPath() }));
  if (legs.some(L => !L.hip || !L.knee || !L.ankle)) return null;
  // on/v/rest/turning set by the player each frame; s = stride scale (for tests)
  const f = { legs, on: false, off: false, groundAt: null, floor: null,   /* (0.108 floor: a roof or a platform he is fighting on: game/combat.js) */ v: 0, w: 0, s: 1, drop: 0, lift: 0, liftE: 0, rest: 0, turning: false, debug: null,
    bobKeep: 1, bobAvg: null, bobOff: 0,
    weight: null };   // 0.95 (world/weight.js) where his middle is over his feet: set by the player   // 0.26: how much of the clips' up-down pelvis bob to keep (1 = all)

  // temporaries (no garbage per frame)
  const tmpM = new Matrix(), mA = new Matrix(), mB = new Matrix(), tq = new Quaternion(), ff = new Vector3(), fs = new Vector3(), inv = new Matrix(), q = new Quaternion(), sc = new Vector3(), tr = new Vector3(), rq = new Quaternion(), rollQ = new Quaternion();
  const d = new Vector3(), t = new Vector3(), fwd = new Vector3(), up = new Vector3(0, 1, 0), bend = new Vector3(), K = new Vector3(), v1 = new Vector3();
  const refresh = n => { const chain = []; let x = n; while (x) { chain.unshift(x); x = x.parent; } for (const y of chain) y.computeWorldMatrix(true); };

  // turn `bone` so its child (at child.position in the bone's space) points at world point P. Worked out in the bone's
  // PARENT space, so the model's mirror flip (glTF -> Babylon) can't flip the answer.
  function aim(bone, child, P) {
    bone.parent.getWorldMatrix().invertToRef(inv);
    Vector3.TransformNormalToRef(P.subtract(bone.getAbsolutePosition()), inv, t); t.normalize();
    child.position.rotateByQuaternionToRef(bone.rotationQuaternion, d); d.scaleInPlace(bone.scaling.x); d.normalize();
    Quaternion.FromUnitVectorsToRef(d, t, q);
    q.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion);
    refresh(child);
  }
  // 2-bone IK: hip stays, knee bends in the plane the animation already bends it in, ankle lands on T
  function solve(L, T, knee = KNEE) {
    const H = L.hip.getAbsolutePosition().clone(), Kn = L.knee.getAbsolutePosition(), a = Vector3.Distance(H, Kn),
      b = Vector3.Distance(Kn, L.ankle.getAbsolutePosition());
    T.subtractToRef(H, v1); let dist = v1.length(); if (dist < 1e-4) return;
    const dir = v1.scale(1 / dist);
    // 0.107 A SOFT KNEE. Near straight, a millimetre at the hip is degrees at the knee, and at full stretch it locked and then snapped loose ("knee pop"). Over the
    // last KNEE of its length the leg now gives way gradually and never quite locks (the classic soft-IK curve: Andy Nicholas, 2009)
    { const full = (a + b) * .9985, s = full * knee * (1 - .4 * (ch.stride?.k || 0)), d0 = full - s; if (dist > d0) dist = d0 + s * (1 - Math.exp(-(dist - d0) / s)); }
    { const gk = ch.stride?.k || 0; if (gk > .01) dist = Math.max(dist, gk * Math.sqrt(a * a + b * b - 2 * a * b * .85)); }   // 0.110 running over a rise: heel to seat and no further (32 degrees), whatever the ground asks
    dist = Math.max(Math.abs(a - b) + .01, Math.min((a + b) * .9995, dist));
    // knee direction: how far the ANIMATED knee sticks out from the animated hip-ankle line, re-squared to the new line
    // (so a foot planted behind or beside the body can never flip the knee backwards)
    L.anim.subtractToRef(H, t); t.normalize(); Kn.subtractToRef(H, bend); bend.subtractInPlace(t.scale(Vector3.Dot(bend, t)));
    if (bend.lengthSquared() < 1e-6) bend.copyFrom(fwd);
    bend.subtractInPlace(dir.scale(Vector3.Dot(bend, dir)));
    if (bend.lengthSquared() < 1e-6) bend.copyFrom(fwd); bend.normalize();
    // 0.21 knees bend FORWARD. At toe-off the clip's leg is almost straight, so the animated knee's direction is
    // unreliable and could point backwards (a 2-frame knee flick at every sprint step). Pull it smoothly toward the body's
    // forward, squared to the leg line, whenever it drifts back past ~60 degrees off forward.
    t.copyFrom(fwd).subtractInPlace(dir.scale(Vector3.Dot(fwd, dir)));
    if (t.lengthSquared() > 1e-6) { t.normalize(); const gk = ch.stride?.k || 0; if (gk > .01) { bend.scaleInPlace(1 - gk).addInPlace(t.scale(gk)); bend.normalize(); }   // 0.110 (walking and running the knee points where he goes: a leg that is nearly straight has no knee direction of its own to copy, and it flipped for a frame)
      const d0 = Vector3.Dot(bend, t);
      if (d0 < .5) { bend.addInPlace(t.scale((.5 - d0) * 2)); bend.subtractInPlace(dir.scale(Vector3.Dot(bend, dir))); bend.normalize(); } }
    const cosA = Math.max(-1, Math.min(1, (a * a + dist * dist - b * b) / (2 * a * dist))), sinA = Math.sqrt(1 - cosA * cosA);
    K.copyFrom(H).addInPlace(dir.scale(a * cosA)).addInPlace(bend.scale(a * sinA));
    aim(L.hip, L.knee, K);
    aim(L.knee, L.ankle, H.addInPlace(dir.scale(dist)));
  }
  // give the ankle a WORLD rotation (from a saved world matrix's rotation, or a quaternion) under its new parent pose
  function setAnkleWorld(L, worldRot, tilt) {
    L.knee.getWorldMatrix().invertToRef(inv);
    L.animM.decompose(sc, undefined, tr);
    Matrix.ComposeToRef(sc, worldRot, tr, tmpM);
    if (tilt) {   // 0.20: tip the foot to the slope (rotate about the ankle so the toe follows the ground)
      tr.copyFrom(L.ankle.getAbsolutePosition());
      Matrix.TranslationToRef(-tr.x, -tr.y, -tr.z, mA); Matrix.FromQuaternionToRef(tilt, mB); mA.multiplyToRef(mB, mA);
      Matrix.TranslationToRef(tr.x, tr.y, tr.z, mB); mA.multiplyToRef(mB, mA); tmpM.multiplyToRef(mA, tmpM);
    }
    tmpM.multiplyToRef(inv, tmpM);
    tmpM.decompose(undefined, L.ankle.rotationQuaternion, undefined);
    refresh(L.ankle);
  }

  // 0.107 for world/smooth.js: which feet hold the ground, and (after everything has moved him) where each foot is really seen
  const held = { l: false, r: false }; f.pinned = () => { const on = ch.state.L === 'loco' && f.w > .3 && f.v < 10; for (const L of legs) held[L.side] = on && L.mode === 'lock' && L.lockW >= 1; return held; };
  f.see = () => { for (const L of legs) { refresh(L.ball); const B = L.ball.getAbsolutePosition(); if (!L.seen) { L.seen = B.clone(); L.go = new Vector3(); } else { B.subtractToRef(L.seen, L.go).scaleInPlace(.4); if (L.go.length() > .12) L.go.setAll(0); L.seen.copyFrom(B); } L.ankle.getWorldMatrix().decompose(undefined, L.seenQ = L.seenQ || new Quaternion()); L.rollIn = L.rollIn || new Quaternion(); } };

  // ---- 0.64 FEET UNDER A BLOW. The captured moves were shot on the spot; in the game he steps in as he strikes, so both shoes slid over the
  // ground like skates. While a foot is down in the clip it now stays where it was put; when the body has left it behind it takes a quick
  // little step, and it always stands on the real ground, slopes too. world/chars.js calls this last, once the clip's pose is on the body.
  f.clip = w => {
    const G = f.floor || f.groundAt; const dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000), rp = ch.root.position, g0 = G ? G(rp.x, rp.z) : rp.y; if (!G || w < .02 || rp.y - g0 > .12) { for (const L of legs) L.c = null; return; }
    refresh(pelvis); Vector3.TransformNormalToRef(Vector3.Forward(), ch.root.getWorldMatrix(), fwd); fwd.y = 0; fwd.normalize();
    footwork(dt, w); const yaw = Math.atan2(fwd.x, fwd.z);
    for (const L of legs) { refresh(L.ball); L.animM.copyFrom(L.ankle.getWorldMatrix()); L.anim.copyFrom(L.ankle.getAbsolutePosition()); const B = L.ball.getAbsolutePosition(), g = G(B.x, B.z), lift = B.y - rp.y - BALL_FLAT, down = lift < .055, C = L.c || (L.c = { x: B.x, z: B.z, k: 0, step: -1, ox: 0, oz: 0, turn: 0 });
      if (Math.hypot(C.x - B.x, C.z - B.z) > 1.6) { C.x = B.x; C.z = B.z; C.step = -1; }
      if (f.fighting) { C.step = -1; C.turn = C.yaw - yaw; C.turn = Math.atan2(Math.sin(C.turn), Math.cos(C.turn)); }   // (footwork() has already put it where it belongs)
      else { C.turn *= Math.exp(-dt / .06); C.sx = -1; if (SLIDES.test(ch.state.F || '')) { const e = Math.exp(-dt / .07); C.x = B.x + (C.x - B.x) * e; C.z = B.z + (C.z - B.z) * e; C.up = 0; C.step = -1; }
      else if (C.step >= 0) { C.step += dt / .09; const u = Math.min(1, C.step), e = u * u * (3 - 2 * u); C.x = B.x + C.ox * (1 - e); C.z = B.z + C.oz * (1 - e); C.up = Math.sin(Math.PI * u) * .1; if (u >= 1) { C.step = -1; C.up = 0; } }
      else if (!down) { const e = Math.exp(-dt / .04); C.x = B.x + (C.x - B.x) * e; C.z = B.z + (C.z - B.z) * e; C.up = 0; }
      else if (Math.hypot(C.x - B.x, C.z - B.z) > .17) { C.ox = C.x - B.x; C.oz = C.z - B.z; C.step = 0; C.up = 0; } }
      C.k += (1 - C.k) * (1 - Math.exp(-dt / .03)); const k = C.k * w, near = Math.max(0, 1 - lift / .35);
      // (a planted foot keeps the way it points while he turns over it: turned about its ball, which stays where it is)
      const a = C.turn * k, ca = Math.cos(a), sa = Math.sin(a), ax = L.anim.x - B.x, az = L.anim.z - B.z, tx = B.x + ax * ca + az * sa, tz = B.z - ax * sa + az * ca;
      L.target.set(tx + (C.x - B.x) * k, L.anim.y + ((g - g0) * near + (g0 - rp.y) + (C.up || 0)) * k, tz + (C.z - B.z) * k); L.tq = Math.abs(a) > .002 ? Quaternion.RotationAxisToRef(up, a, L.tq0 || (L.tq0 = new Quaternion())) : null; }
    hipsOver(dt, w);
    for (const L of legs) { solve(L, L.target, .004);   /* (0.107: a captured blow keeps its long hard legs: a soft knee let the planted shoe creep) */ L.animM.decompose(undefined, rq); setAnkleWorld(L, rq, L.tq); }
  };
  // ---- 0.104 where each foot is and which one goes next (see STEP). f.vx, f.vz: how fast he is really travelling, from where he stands frame to frame
  function footwork(dt, w) {
    const rp = ch.root.position, was = f.at0 || (f.at0 = rp.clone()), jump = Math.hypot(rp.x - was.x, rp.z - was.z) > .8, e = 1 - Math.exp(-dt / .045);
    if (jump || dt < 1e-4) { if (jump) f.vx = f.vz = 0; } else { f.vx += ((rp.x - was.x) / dt - f.vx) * e; f.vz += ((rp.z - was.z) / dt - f.vz) * e; } was.copyFrom(rp);
    f.fighting = FIGHTING.test(ch.state.F || ''); if (!f.fighting) return;
    const yaw = Math.atan2(fwd.x, fwd.z), v = Math.hypot(f.vx, f.vz), q = clamp01(v / STEP.full), dur = STEP.slow + (STEP.fast - STEP.slow) * q; f.sinceStep += dt; let going = null, err = [0, 0], home = [];
    legs.forEach((L, i) => { refresh(L.ball); const B = L.ball.getAbsolutePosition(), C = L.c || (L.c = { x: B.x, z: B.z, k: 0, step: -1, ox: 0, oz: 0, turn: 0 }); home[i] = { x: B.x, z: B.z }; if (C.yaw === undefined || jump) C.yaw = yaw; if (jump) { C.x = B.x; C.z = B.z; C.sx = -1; }
      if (C.sx >= 0) { going = L; C.sx += dt / dur; const u = Math.min(1, C.sx), s = u * u * (3 - 2 * u), left = (1 - u) * dur + dur * .5, o = legs[1 - i].c || C, sg = L.side === 'l' ? -1 : 1; let tx = B.x + f.vx * left, tz = B.z + f.vz * left;
        { const gap = sg * ((tx - o.x) * fwd.z - (tz - o.z) * fwd.x), add = Math.max(0, STEP.apart - gap) * sg; tx += fwd.z * add; tz -= fwd.x * add; }   // (never across the other foot, however fast he goes)
        C.x = C.x0 + (tx - C.x0) * s; C.z = C.z0 + (tz - C.z0) * s; { let d = yaw - C.y0; d = Math.atan2(Math.sin(d), Math.cos(d)); C.yaw = C.y0 + d * s; } C.up = Math.sin(Math.PI * Math.min(1, u * 1.05)) * (STEP.lift[0] + (STEP.lift[1] - STEP.lift[0]) * q); if (C.up < 0) C.up = 0;
        if (u >= 1) { C.sx = -1; C.up = 0; f.lastFoot = i; f.sinceStep = 0; f.steps++; going = null; } }
      else { C.up = (C.up || 0) * Math.exp(-dt / .03); const d = yaw - C.yaw; err[i] = Math.max(Math.hypot(C.x - B.x, C.z - B.z) / (v > .25 ? STEP.slack : STEP.still), Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / STEP.turn); } });
    if (going || Math.max(err[0], err[1]) <= 1) return;
    let i = err[0] > err[1] ? 0 : 1; if (v > .25) i = f.sinceStep < .2 && f.lastFoot >= 0 ? 1 - f.lastFoot : (home[0].x - home[1].x) * f.vx + (home[0].z - home[1].z) * f.vz > 0 ? 0 : 1;   // (the foot on that side leads, then they take turns)
    const C = legs[i].c; C.sx = 0; C.x0 = C.x; C.z0 = C.z; C.y0 = C.yaw;
  }
  // his hips go with his feet: a share of the way over the foot that is down, and low enough for both legs to reach
  function hipsOver(dt, w) {
    let x = 0, z = 0, down = 0; const e = 1 - Math.exp(-dt / STEP.ease), rp = ch.root.position;
    if (f.fighting) { for (const L of legs) { const B = L.ball.getAbsolutePosition(); x += (L.c.x - B.x) * .5 * STEP.follow; z += (L.c.z - B.z) * .5 * STEP.follow; }
      const up = legs.find(L => L.c.sx >= 0); if (up) { const S = legs.find(L => L !== up).c; x += (S.x - rp.x) * STEP.over; z += (S.z - rp.z) * STEP.over; }
      const l = Math.hypot(x, z); if (l > STEP.max) { x *= STEP.max / l; z *= STEP.max / l; } down = STEP.low * clamp01(Math.hypot(f.vx, f.vz) / STEP.full); }
    f.hx += (x - f.hx) * e; f.hz += (z - f.hz) * e; f.hd += (down - f.hd) * e; let short = 0;
    for (const L of legs) { const H = L.hip.getAbsolutePosition(), r = (Vector3.Distance(H, L.knee.getAbsolutePosition()) + Vector3.Distance(L.knee.getAbsolutePosition(), L.anim)) * .99, dx = H.x + f.hx - L.target.x, dz = H.z + f.hz - L.target.z, h2 = r * r - dx * dx - dz * dz; short = Math.max(short, H.y - f.hd - L.target.y - Math.sqrt(Math.max(.04, h2))); }
    f.hs += (Math.min(.2, short) - f.hs) * (1 - Math.exp(-dt / (short > f.hs ? .02 : .09)));
    if (Math.abs(f.hx) + Math.abs(f.hz) + f.hd + f.hs < .0015) return;
    pelvis.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(v1.set(f.hx * w, -(f.hd + f.hs) * w, f.hz * w), inv, v1); pelvis.position.addInPlace(v1); refresh(pelvis); for (const L of legs) refresh(L.ankle);
  }
  Object.assign(f, { vx: 0, vz: 0, hx: 0, hz: 0, hd: 0, hs: 0, steps: 0, lastFoot: -1, sinceStep: 9, fighting: false });
  scene.onAfterAnimationsObservable.add(() => {
    if (ch.beat?.skip) return; const dt = beatDt(ch, scene) * (scene.animationTimeScale ?? 1);   // (the same clock as the clips)
    const st = ch.state, want = f.on && !f.off && st.L === 'loco' && !st.F ? 1 : 0;
    f.w += (want - f.w) * (1 - Math.exp(-dt / .07));
    if (f.w < .01) { f.w = 0; for (const L of legs) { L.mode = 'free'; L.lockW = 0; L.path.reset(); L.asleep = true; } if (f.drop) f.drop = 0; f.rise = f.riseV = 0; f.hAvg = null; return; }
    // 0.45 put somewhere else (respawn, a test): forget the pinned spots, or the legs stretch back to them
    const at = ch.root.position; if (f.was && Math.hypot(at.x - f.was.x, at.z - f.was.z) > 1.2) { for (const L of legs) { L.mode = 'free'; L.lockW = 0; L.slip = false; L.qW = 0; L.path.reset(); } f.bobAvg = null; f.drop = 0; } (f.was = f.was || at.clone()).copyFrom(at);
    refresh(pelvis);
    const root = ch.root.getWorldMatrix(); Vector3.TransformNormalToRef(Vector3.Forward(), root, fwd); fwd.y = 0; fwd.normalize();
    // (0.104 the narrower track belongs to walking a line: turning hard, his feet go back to the width that holds him up)
    { const y = Math.atan2(fwd.x, fwd.z), d = y - (f.y0 ?? y), r = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / Math.max(dt, 1e-3); f.y0 = y; const w1 = GAITW.on && !st.lcrouch ? clamp01(1 - (r - .8) / 1.6) : 0; f.line = (f.line || 0) + (w1 - (f.line || 0)) * (1 - Math.exp(-dt / (w1 < (f.line || 0) ? .04 : .25))); }
    const P0 = pelvis.getAbsolutePosition(), groundY = ch.root.position.y, wt = f.weight, wF0 = wt ? wt.fwd * f.w : 0, ahead = legs.map(L => (L.target.x - ch.root.position.x) * fwd.x + (L.target.z - ch.root.position.z) * fwd.z), front = ahead[0] > ahead[1] ? 0 : 1,
      // braking, the hips only go back as far as there is a foot out in front to lean against (or he sits down on nothing)
      room = f.room = (f.room ?? .1) + (Math.max(.03, Math.min(.2, ahead[front] * .45), wt?.load > 0 ? Math.min(.14, -ahead[1 - front]) * wt.load : 0) - (f.room ?? .1)) * (1 - Math.exp(-dt / .05)), wF = wF0 < 0 ? -room * Math.tanh(-wF0 / room) : wF0, wS = wt ? wt.side * f.w : 0, roll = f.line > .01 ? GAITW.sway(f.v) * f.line * f.w * (1 - (ch.stride?.k || 0)) * ((P0.x - at.x) * fwd.z - (P0.z - at.z) * fwd.x) : 0, side = wS - roll, pl = f.plant, po = pl ? -TURN.plant.over * pl.k * f.w : 0, mx = fwd.x * wF + fwd.z * side + (pl ? pl.x * po : 0), mz = fwd.z * wF - fwd.x * side + (pl ? pl.z * po : 0);
    // THE PLANT (world/turn.js): turning hard he stands wide and low, the outside foot out where he was going, so there is something to push off
    const outer = pl ? (legs[0].hip.getAbsolutePosition().x - legs[1].hip.getAbsolutePosition().x) * pl.x + (legs[0].hip.getAbsolutePosition().z - legs[1].hip.getAbsolutePosition().z) * pl.z : 0;   // 0.95 (mx, mz: how far the hips are carried over the feet)
    // 1. STRIDE SCALE: real speed / how fast the clips' planted foot slides back (chars.js works out st.u each frame)
    const gk = ch.stride?.k || 0, was = 1 - gk;   // 0.110 how much of him the new gait has: its feet already go at his real speed, so the corrections for the old clips step aside
    const u = st.u || 0, s = 1 + ((u > .15 ? Math.max(.45, Math.min(1.5, f.v / u)) : 1) - 1) * was;
    f.s += (s - f.s) * (1 - Math.exp(-dt / .06));
    const P = pelvis.getAbsolutePosition(), pivot = P.x * fwd.x + P.z * fwd.z;   // (pivot under the hips, like Unreal's stride warping)
    const standing = f.v < .8 && !pl, resting = standing && (f.rest > .5 || wt?.stance > .1) && !f.turning;   // (0.98: a power takes its stance with the gun up and in first person too)
    f.liftE += ((f.lift || 0) * was - f.liftE) * (1 - Math.exp(-dt / .15));
    // 0.26 LIGHTER STEPS: the stock jog drops and lifts the hips ~24 cm every step (a real jog: ~6-10 cm), which is the
    // heavy, stompy, choppy look. Track the hips' average height and pull each dip and peak toward it: only bobKeep of
    // the bounce stays. The leg IK below then straightens or bends the legs to match (feet stay planted).
    const relY = pelvis.getAbsolutePosition().y - ch.root.position.y;
    f.bobAvg = f.bobAvg == null ? relY : f.bobAvg + (relY - f.bobAvg) * (1 - Math.exp(-dt / .3));
    f.bobOff = (f.bobAvg - relY) * (1 - (f.bobKeep ?? 1)) * was;
    const rp = ch.root.position;
    // 0.62 LESS FLOAT: between two steps of the stock jog his LOWER foot hung 28 cm over the ground, a skip and not a run. A runner clears it by a
    // few cm. Whatever the lower foot has over that comes off both feet, so the legs reach down for the next step.
    let hang = 0; { const k = TALL.reach(f.v) * was; if (k > 0) { let low = 9; for (const L of legs) { refresh(L.ball); low = Math.min(low, L.ball.getAbsolutePosition().y - groundY - BALL_FLAT, L.ankle.getAbsolutePosition().y - groundY - ANKLE_FLAT); }   // (heel or toe, whichever is lower)
      hang = Math.max(0, low - .06) * k; } f.hang = (f.hang || 0) + (hang - (f.hang || 0)) * (1 - Math.exp(-dt / .04)); hang = f.hang; }
    for (const L of legs) {
      refresh(L.ball);
      L.animM.copyFrom(L.ankle.getWorldMatrix());
      L.anim.copyFrom(L.ankle.getAbsolutePosition()); const B = L.ball.getAbsolutePosition();
      // the warped spot: the whole foot shifted along the body's forward by (its forward offset from under the hips) x
      // (stride scale - 1). Ankle and toe get the SAME shift, so the foot keeps its length.
      const off = L.anim.x * fwd.x + L.anim.z * fwd.z - pivot, shift = fwd.scale(off * (f.s - 1) + was * FRONT * Math.min(1, f.v / 1.2) * Math.max(0, 1 - Math.max(0, f.v - 2) / 3) + (L.br = (L.br || 0) + ((wt ? Math.min(1.2, wt.brake) * wt.k * WEIGHT.reach * (f.v > 1.6 ? 1 : legs[front] === L ? 1 : -.5) : 0) - (L.br || 0)) * (1 - Math.exp(-dt / .07))));   // (0.95 braking: the step lands further out in front) (FRONT: the walk clip steps mostly BEHIND the hips, which drags; a light walk reaches in front)
      // 0.21 at rest the foot's spot is the rest stance (body-relative), not the clip's wide idle
      if (pl) { const n = ((outer > 0) === (L === legs[0]) ? TURN.plant.wide : -TURN.plant.inner) * pl.k; shift.x += pl.x * n; shift.z += pl.z * n; }
      if (f.line * was > .01) { const la = (L.anim.x - P.x) * fwd.z - (L.anim.z - P.z) * fwd.x, n = la * (GAITW.narrow(f.v) - 1) * f.line * was; shift.x += fwd.z * n; shift.z -= fwd.x * n; }   // 0.104
      L.rb = resting ? 1 - (1 - (L.rb || 0)) * Math.exp(-dt / .07) : standing ? (L.rb || 0) * Math.exp(-dt / .07) : 0;   // (0.95: eased in, the spot itself used to jump)
      const pw = wt?.stance > .02 ? wt.stance : 0;
      if (L.rb > .001) { const S = WEIGHT.stance[L.side], rr = REST[L.side][0] + S[0] * pw, rf = REST[L.side][1] + S[1] * pw;
        shift.x += (rp.x + fwd.z * rr + fwd.x * rf - L.anim.x) * L.rb; shift.z += (rp.z - fwd.x * rr + fwd.z * rf - L.anim.z) * L.rb; }
      // shorter strides also lift the foot less (a short quick step doesn't knee-raise like a long bound)
      shift.y = Math.max(0, L.anim.y - groundY - ANKLE_FLAT) * (Math.min(1, .3 + .7 * f.s) - 1) * was;
      shift.y -= hang;
      // 0.20 GROUND UNDER EACH FOOT: the body stands at the ground height under its centre; on a slope or bump each foot
      // finds the real ground under itself (full effect near the ground, fading out as the foot swings up)
      let gB = groundY;
      if (f.groundAt) { gB = f.groundAt(B.x + shift.x, B.z + shift.z); const near = Math.max(0, Math.min(1, 1 - (L.anim.y - groundY - ANKLE_FLAT) / .3));
        shift.y += (Math.max(-.25, Math.min(.25, gB - groundY))) * near; }
      L.gA = f.groundAt ? f.groundAt(L.anim.x + shift.x, L.anim.z + shift.z) : groundY; L.gB = gB;
      const W = L.anim.add(shift), WB = B.add(shift); L.W = W; L.WB = WB;
      // CONTACT, read off the animation: the TOE JOINT (ball) on the ground. It's the toe that's pinned, not the ankle,
      // so the heel still rolls up off the ground before the foot lifts (the natural toe-off), and a heel strike lands
      // naturally before the foot settles flat.
      const h = B.y - groundY - BALL_FLAT, down = L.mode === 'free' ? h < DOWN : h < UP;
      const late = gk > .5 && L.seen && f.v > 1 && Math.hypot(L.seen.x - WB.x, L.seen.z - WB.z) > .30;   // 0.110 still on its way there (turned right round, or stopped and set off the other way): it isn't pinned until it has arrived, or it is there in one frame
      if (late && L.mode === 'free') { } else if (L.mode === 'free' && down && L.lockW <= .01) { L.mode = 'lock'; L.lock.copyFrom(WB); if (L.seen && Math.hypot(L.seen.x - WB.x, L.seen.z - WB.z) < .3) { L.lock.x = L.seen.x + L.go.x; L.lock.z = L.seen.z + L.go.z; }   /* (0.107: pinned where it is SEEN to land, so nothing is left to slide) */ { const gL = f.groundAt ? f.groundAt(L.lock.x, L.lock.z) : groundY; L.lock.y = gL + Math.min(WB.y - gB, BALL_FLAT + .005); }   // (0.110 the ground under where it IS pinned: on a hillside that was up to 10 cm off, and the toe went in)
       
        L.off0.copyFrom(W).subtractInPlace(WB); L.yaw0 = Math.atan2(fwd.x, fwd.z); L.lockW = 1; L.animM.decompose(undefined, L.lockQ); }
      else if (L.mode === 'free' && down && !L.slip) { L.mode = 'lock'; L.lockW = 1; }        // (touched down again while easing off: re-pin where it was)
      else if (L.mode === 'lock' && !down) L.mode = 'free';
      else if (L.mode === 'lock' && !standing && L.excess > .045 && f.v > (gk > .5 ? .6 : 1.5)) { L.mode = 'free'; L.slip = true; }   // 0.95 pushed off as far as the leg goes: it lets go of the ground (it used to be dragged along by the toe)
      // the plant: an outside foot his hips have already passed is no brace. It lifts and is set down out in front again, once
      else if (pl && L.mode === 'lock' && pl.k > .35 && f.v > 1.2 && (outer > 0) === (L === legs[0]) && (L.lock.x - P.x) * pl.x + (L.lock.z - P.z) * pl.z < .12) { L.mode = 'free'; L.slip = true; }
      // 0.110 turning hard at a run, a foot lets go once his body has come round this far past it (a runner pivots off it, he doesn't leave the leg behind and wind it up)
      { const y = Math.atan2(fwd.x, fwd.z); if (L.lockW < 1) L.yaw0 = y; else if (L.mode === 'lock' && gk > .5 && f.v > 1.5 && Math.abs(Math.atan2(Math.sin(y - L.yaw0), Math.cos(y - L.yaw0))) > PIVOT) { L.mode = 'free'; L.slip = true; } }
      if (L.lockW <= .01) L.slip = false;
      if (L.asleep) { L.asleep = false; L.target.copyFrom(L.anim); }   // (0.107 the feet were off, a jump: a settle step starts from where the foot IS. It started from its last spot before the jump, and one foot flew up a metre after landing)
      const errXZ = Math.hypot(L.lock.x - WB.x, L.lock.z - WB.z);
      const other = legs[L.side === 'l' ? 1 : 0];
      if (L.mode === 'lock' && errXZ > MAX_ERR && !resting) {
        // 4. left behind. Standing / turning: take a catch-up step. On the move the foot is about to lift anyway: let go
        if (standing) { L.mode = 'step'; L.from.copyFrom(L.target); L.stepT = 0; L.stepDur = STEP_T; L.stepLift = STEP_LIFT; } else { L.mode = 'free'; L.slip = true; } }   // (0.44 bug: it was pinned again on the very next frame, at the old spot, so at a slow walk both feet dragged far behind him)
      else if (L.mode === 'lock' && resting && errXZ > SETTLE_ERR && other.mode !== 'step' && !(other.lockW > 0 && other.lockW < 1)) {
        // 0.21 SETTLE STEP: come to rest in the rest stance, one foot after the other (never both at once: that's a hop),
        // a small calm step; a bigger gap (stopping from a run) gets a slightly longer, higher step
        L.mode = 'step'; L.from.copyFrom(L.target); L.stepT = 0; L.stepDur = wt?.keep > 0 ? .14 : errXZ > MAX_ERR ? STEP_T * 1.2 : SETTLE_T; L.stepLift = errXZ > MAX_ERR ? STEP_LIFT : SETTLE_LIFT; }
      // 0.95 he came to rest with this foot still in the air: it steps to its place too (it used to be there one frame later, 18 cm away)
      if (resting && !L.rested && L.mode === 'free') { L.mode = 'step'; L.from.copyFrom(L.target); L.stepT = 0; L.stepDur = STEP_T * 1.2; L.stepLift = SETTLE_LIFT; }
      L.rested = resting;
      if (L.mode === 'step') {
        L.stepT += dt / L.stepDur; const k = Math.min(1, L.stepT), e = glideK(k);
        L.target.copyFrom(Vector3.Lerp(L.from, W, e)); L.target.y += hop(k) * L.stepLift;   // (lifts first, then travels: no dragging)
        if (k >= 1) { L.mode = 'free'; L.lockW = 0; }                             // (plants again on the next frame)
      } else {
        if (L.mode === 'free') { if (L.lockW >= 1) L.freeT = UNLOCK_T + (f.v < 5 ? Math.min(.12, Math.hypot(L.lock.x - WB.x, L.lock.z - WB.z, L.lock.y - WB.y) * .4) * (1 - f.v / 5) : 0); L.lockW = Math.max(0, L.lockW - dt / (L.freeT || UNLOCK_T)); }   // (0.107: the further it has to go, the longer it takes: a foot 30 cm from where it is wanted used to be there in 4 frames)
        if (L.lockW > 0) {
          // pinned toe; the ankle sits off it the way the animation holds the foot right now (heel lifts, toe rolls),
          // or, standing still, the way it was planted (so turning on the spot doesn't swivel the foot on the ground)
          v1.copyFrom(L.lock); v1.y = Math.max(L.lock.y, WB.y);
          { const O = L.O || (L.O = new Vector3()); W.subtractToRef(WB, O); Vector3.LerpToRef(O, L.off0, L.qW || 0, O); v1.addInPlace(O); }   // (0.95: eased with the foot's angle; it switched in one frame and the toe jumped)
          const e = L.lockW * L.lockW * (3 - 2 * L.lockW) * (1 - clamp01((f.v - 10) / 4));   // (0.52: above 10 m/s a foot is down for ~5 frames: pinning it only snaps; the stride warp does the work)
          L.target.copyFrom(Vector3.Lerp(W, v1, e));
        } else L.target.copyFrom(W);
      }
      // ease the whole system in / out (air, dash, slide...)
      if (f.w < 1) L.target.copyFrom(Vector3.Lerp(L.anim, L.target, f.w));
      L.path.update(L.target, dt, f.v, f.quick || L.mode === 'lock' && L.lockW >= 1 && f.w > .95 && f.v < 10);   // 0.107 (world/smooth.js)
      // 3. how far past full reach this leg's spot is (for the hip drop), with the hips raised by the run-tall lift
      const reach = Vector3.Distance(L.hip.getAbsolutePosition(), L.knee.getAbsolutePosition()) + Vector3.Distance(L.knee.getAbsolutePosition(), L.anim);
      L.reach = reach; v1.copyFrom(L.hip.getAbsolutePosition()); v1.y += (f.liftE + f.bobOff) * f.w; v1.x += mx; v1.z += mz;
      // 0.62 how high this leg, if it is carrying him, wants the hips: standing on a leg that is as straight as a real one is at this speed
      L.carry = L.mode === 'lock' || L.mode === 'step' && standing || L.lockW > .5 ? 1 : 0; { const hx = Math.hypot(v1.x - L.target.x, v1.z - L.target.z), len = reach * TALL.leg(f.v), up2 = len * len - hx * hx; L.want = up2 > .01 ? L.target.y + Math.sqrt(up2) - v1.y : -.1; }
      v1.y += (f.rise || 0) * f.w;
      L.excess = Math.max(0, Vector3.Distance(v1, L.target) - reach * Math.max(.985, TALL.leg(f.v) + .003));   // (0.62: .985 = 20 deg at the knee; a walker's leg goes straighter than that)
    }
    // 0.62 STAND ON THE LEG. The clips never straighten a knee (29-31 deg bent standing still, 37+ at a jog), so he moved like he was about to sit
    // down. A walking body is an upside-down pendulum: the hips ride UP and over the leg that carries them, whose knee is near straight at
    // that moment (~0-15 deg), and are lowest when both feet are down. So the hips are put where the carrying leg is nearly straight; with
    // both feet down the lower of the two answers wins. That gives the rise and fall of a real walk by itself. A landing, a crouch, a coil
    // and the gather of a big jump still go down: whatever lowers his root under the ground's height is taken off first.
    { const give = f.groundAt ? Math.max(0, f.groundAt(rp.x, rp.z) - rp.y) : 0, k = TALL.on * (st.lcrouch ? 0 : 1) * TALL.share(f.v) * was; let want = 1; for (const L of legs) if (L.carry) { if (want === 1) want = L.want; else { const df = want - L.want, r = .012; want = (want + L.want - Math.sqrt(df * df + r * r)) / 2; } }   // (0.107: the lower of the two, rounded, so the hips don't kink when the other leg takes over)
     
      if (want === 1) want = (f.rise || 0) * .5;                               // (both feet in the air: the hips come back down with him)
      want = Math.max(-.03, Math.min(TALL.max, want)) * k - give * k; const half = TALL.half(f.v), y = 2 * Math.LN2 / half, j0 = (f.rise || 0) - want, j1 = (f.riseV || 0) + j0 * y, e = Math.exp(-y * dt);
      f.rise = e * (j0 + j1 * dt) + want; f.riseV = e * ((f.riseV || 0) - j1 * y * dt); if (!Number.isFinite(f.rise)) f.rise = f.riseV = 0; }
    // 3. HIP DROP (smoothed so it never bobs): lower the pelvis by the bigger shortfall, at most 12 cm
    const dropWant = Math.min(.12, Math.max(legs[0].excess, legs[1].excess) * 1.1) * (1 - .75 * gk * (1 - clamp01((wt?.brake || 0) * (wt?.k || 0) * 3)));   // (0.110 walking and running the hips have their own height (world/gait.js); a leg that runs out goes up on its toes instead of pulling him down)
    { const half = dropWant > f.drop ? .045 : .09, y = 2 * Math.LN2 / half, j0 = f.drop - dropWant, j1 = (f.dropV || 0) + j0 * y, e = Math.exp(-y * dt); f.drop = e * (j0 + j1 * dt) + dropWant; f.dropV = e * ((f.dropV || 0) - j1 * y * dt); if (!Number.isFinite(f.drop)) f.drop = f.dropV = 0; }   // (0.107: a spring: it used to start with a jerk)
    f.sinkE = (f.sinkE || 0) + ((f.sink || 0) + (f.plant ? TURN.plant.sink * f.plant.k : 0) - (f.sinkE || 0)) * (1 - Math.exp(-dt / .09));   // 0.56 SINK (set by the player: the coiled fist, the Almighty): weight down, knees bend, feet stay planted
    let net = (f.liftE + f.bobOff + (f.rise || 0)) * f.w - f.drop - Math.min(.22, f.sinkE) * f.w;
    // 0.62 a runner's hips travel ~8 cm up and down, not 15: past +-RIDE from their own average they lean into a soft limit (moving only)
    { const h = relY + net, go = TALL.ride(f.v) * was; f.hAvg = f.hAvg == null ? h : f.hAvg + (h - f.hAvg) * (1 - Math.exp(-dt / .25)); if (go > 0) { const lim = TALL.rideMax(f.v), d = h - f.hAvg; net += (lim * Math.tanh(d / lim) - d) * go * f.w; } }   // (net of the lift, the bob smoothing (0.26) and the hip drop)
    if (wt) net -= wt.down * f.w;   // 0.95 (after that limit: pushing off, planting and landing are meant to take him lower)
    if (Math.abs(net) + Math.abs(mx) + Math.abs(mz) > .001) {
      pelvis.parent.getWorldMatrix().invertToRef(inv); Vector3.TransformNormalToRef(new Vector3(mx, net, mz), inv, v1);
      pelvis.position.addInPlace(v1); refresh(pelvis); for (const L of legs) refresh(L.ankle);
    }
    // 2. IK each leg onto its spot, then give the ankle its angle (planted angle while pinned)
    for (const L of legs) {
      // 0.95 UP ON THE TOES: when a planted leg runs out of length the heel comes up and the foot rolls over its ball, which stays exactly where it is
      // (it used to be pulled along the ground by the ankle). That is also what a push-off looks like: hip, knee, ankle, toe in one long line.
      let roll = null, rolled = 0;
      if (L.lockW > 0 && L.mode !== 'step' && L.O) {
        const O = v1.copyFrom(L.O), r = O.length(), H = L.hip.getAbsolutePosition(), Rm = L.reach * .998;
        if (r > .03 && Vector3.Distance(H, L.target) > Rm) {
          K.copyFrom(L.target).subtractInPlace(O); H.subtractToRef(K, t); const D = t.length(); t.scaleInPlace(1 / D); O.scaleInPlace(1 / r);
          const c0 = Math.min(1, Vector3.Dot(O, t)), c1 = Math.min(1, (D * D + r * r - Rm * Rm) / (2 * D * r)), a0 = Math.acos(Math.max(-1, c0)), da = Math.min(ROLL * L.lockW, a0 - Math.acos(Math.max(-1, c1)), (L.up || 0) + 7 * dt); rolled = da;   // (0.110 7 rad/s: a heel comes up quickly, never at once)
          if (da > .002 && a0 > .01) { const S = Math.sin(a0); d.copyFrom(O).scaleInPlace(Math.sin(a0 - da) / S).addInPlace(t.scaleInPlace(Math.sin(da) / S)); d.normalize();
            Quaternion.FromUnitVectorsToRef(O, d, rollQ); roll = rollQ; L.target.copyFrom(K).addInPlace(d.scaleInPlace(r)); }
        } }
      L.up = rolled;
      // 0.107 THE FOOT MEETS THE GROUND: the turn it still had left (world/smooth.js, up to 60 degrees after a sprint) was dropped in the one frame it was pinned. Now it
      // melts, and the foot rolls over its ball while it does: the ball is what holds the ground, so nothing slides
      { const pin = f.pinned()[L.side]; if (pin && !L.wasPin && L.seenQ) { L.animM.decompose(undefined, rq); Quaternion.InverseToRef(rq, rq); L.seenQ.multiplyToRef(rq, L.rollIn); if (L.rollIn.w < 0) L.rollIn.scaleInPlace(-1); L.rollK = L.rollIn.w < .5 || L.rollIn.w > (f.v < 1.5 ? .9995 : ROLL_MIN) ? 0 : 1; } L.wasPin = pin;
        if (L.rollK > .004 && L.O) { L.rollT = (L.rollK === 1 ? 0 : L.rollT) + dt / ROLL_IN; const k = Math.min(1, L.rollT); L.rollK = 1 - glideK(k); if (L.rollK === 1) L.rollK = .9999; Quaternion.SlerpToRef(ONE, L.rollIn, L.rollK, rollN); L.O.rotateByQuaternionToRef(rollN, t); L.target.addInPlace(t.subtractInPlace(L.O).scaleInPlace(f.w)); if (f.groundAt) L.target.y = Math.max(L.target.y, L.gA + .07); } else L.rollK = 0; }
      solve(L, L.target);
      L.animM.decompose(undefined, rq);
      { const want = standing && L.mode !== 'step' ? L.lockW : 0; L.qW = (L.qW || 0) + (want - (L.qW || 0)) * (1 - Math.exp(-dt / .07)); if (L.qW > .004) Quaternion.SlerpToRef(rq, L.lockQ, L.qW * f.w, rq); }   // (0.44: eased in and out, it used to flick)
        // (standing: keep the planted angle)
      if (L.rollK > 0) { rollN.multiplyToRef(rq, rq); }
      // slope under the foot: the ground's rise from under the ankle to under the toe, applied while the foot is down
      let tilt = null;
      if (f.groundAt && (L.lockW > 0 || L.mode === 'lock')) {
        L.ball.getAbsolutePosition().subtractToRef(L.ankle.getAbsolutePosition(), ff); ff.y = 0; const len = ff.length();
        if (len > .03) { ff.scaleInPlace(1 / len); const rise = Math.max(-.6, Math.min(.6, (L.gB - L.gA) / len)) * L.lockW * f.w;
          fs.set(ff.x, rise, ff.z).normalize(); if (Math.abs(rise) > .02) { Quaternion.FromUnitVectorsToRef(ff, fs, tq); tilt = tq; } }
      }
      if (roll) tilt = tilt ? tilt.multiply(roll) : roll;
      setAnkleWorld(L, rq, tilt);
    }
    f.Ws = legs.map(L => [L.W.x, L.W.z, L.anim.x, L.anim.z]); f.u = u;
    f.modes = legs.map(L => L.mode + (L.lockW > 0 && L.lockW < 1 ? '~' : ''));
    if (f.debug) f.debug.push(legs.map(L => [L.mode, +L.ankle.getAbsolutePosition().x.toFixed(3), +L.ankle.getAbsolutePosition().z.toFixed(3), +L.target.subtract(L.ankle.getAbsolutePosition()).length().toFixed(3)]));
  });
  return f;
}
