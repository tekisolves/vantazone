// VANTA FLIGHT (0.85). Two ways to be in the air, one flowing into the other:
//
//   GLIDE   jump again in the air. The Vanta runs over his body (the Rush's own effects: world/rushfx.js) and holds him, but it only holds: it is a real glide.
//           No timer. Height is the fuel: look down and he trades height for speed, pull up and he spends that speed to climb, always
//           less than he fell. Too slow and the nose drops. (The energy model behind Batman: Arkham's cape and a real wing: gravity along the
//           path, drag that grows with speed squared.)
//   FLIGHT  Q (RB / BOOST) in a glide. Now the Vanta PUSHES. He goes where you look, stops in a hover when you let go, and holding Q is the
//           fastest way across the island.
//
// CONTROLS, the ones players already know (Anthem, Marvel Rivals, Superman games: fly where the camera looks, separate up and down):
//   stick / WASD  fly that way; forward follows the look, so looking up climbs      SPACE / A / UP    rise       C / B / DOWN   sink, land
//   Q / RB / BOOST held  boost, sideways steers the view like a plane              nothing pressed   hover
//   double tap jump      let go, back to a glide (Minecraft's own flight toggle)    dive at the ground boosting = a meteor landing
//   every attack, the guns and the power-up work as on the ground; an attack out of a glide catches him in a hover
// Under the stick everything is a spring, never a switch: speed, turn, lean, clip mix and camera all ease, so any input flows into any other.
import { PALMS } from '../world/palms.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

export const FLIGHT = {
  cruise: 21, sprint: 38, boost: 78, ignite: 52,    // m/s (the Rush on the ground is 45). ignite: the speed the first instant of a boost gives
  rise: 15, riseBoost: 34,                          // up / down with the keys
  tau: { go: .26, boost: .36, stop: .34 },          // how long he takes to answer (s): lower = sharper
  steer: 1.35,                                      // boosting, how fast the stick turns the view (rad/s)
  ceiling: 265,                                     // the island's highest peak is 222 m
  cushion: 1.0,                                     // skimming: the Vanta keeps him this far off the ground unless you mean to land
  unlocked: true,                                   // STORY: set player.flight.unlocked = false until the chapter where he learns it (gliding stays)
};
export const GLIDE = {
  g: 13, drag: .0075,                               // level glide settles at ~12.5 m/s, sinking ~1.1 m/s (11 m forward for every metre down)
  min: 6, max: 46, start: 10,                       // m/s
  turn: 2.3, nose: 3.4,                             // how fast heading and nose follow (1/s)
  bleed: 2.2,                                       // speed a hard turn costs (m/s2)
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const HIP = .95;                                    // he turns about his hips, not his feet

export function makeFlight(P, world, hooks) {
  const F = { unlocked: FLIGHT.unlocked, on: false, fly: false, v: 0, k: 0, h: 0, boost: false, boostK: 0, roll: 0, pitch: 0, bank: 0, turn: 0, stand: false, brake: 0, alt: 0, kick: 9, w: {} };
  let gam = 0, hdg = 0, air = 0, tapT = 9, minBoost = 0, held = false, spin = 0, spinWait = false, sonic = false, T = 0, bob = 0, latch = false, pow = 0;
  const L = new Vector3(), want = new Vector3();
  const speed3 = () => Math.hypot(P.vx, P.vy, P.vz);

  function enter(mode) {
    const from = P.mode; P.mode = mode; P.ground = false; P.jumpedAir = true; P.skidT = P.brakeT = P.sliding = 0; P.wallRun = 0; tapT = 9; latch = false;
    if (from !== 'glide' && from !== 'fly') { hooks.enter?.(); P.ch.style && (P.ch.style.coil = 0); }
    if (mode === 'glide') { air = clamp(speed3(), GLIDE.start, GLIDE.max); const h = Math.hypot(P.vx, P.vz); hdg = h > 2 ? Math.atan2(P.vx, P.vz) : P.yaw; gam = Math.asin(clamp(P.vy / Math.max(speed3(), 6), -.95, .95)); hooks.hold?.(); F.kick = .1; }
  }
  function leave(landed) { P.mode = 'walk'; F.boost = false; spin = 0; F.roll = 0; P.ch.clearFull(); if (landed) { P.ground = true; P.vy = 0; } }
  F.leave = () => { if (F.on) leave(false); };
  F.start = () => { if (P.mode !== 'fly') { enter('fly'); } };

  // is he busy with something that wants him upright, facing the crosshair?
  const gunUp = () => P.fps?.k > .5 && (!P.ch.holster || P.ch.holster.inHand) || P.aiming || (P.shotT ?? 9) < 1.1;
  const power = () => (P.wardK ?? -1) >= 0 || (P.coilK ?? -1) >= 0 || P.actT > 0 || !!P.blocking || (P.ch.style?.push >= 0);

  // ---- GLIDE: speed, nose and heading; gravity along the path makes the speed, drag eats it
  function glide(dt, I, c) {
    const x = I.move.x, y = I.move.y; P.yaw += x * dt * .9;
    const lift = -.4 + (air - GLIDE.min) * .13;                                    // the slower he is, the less he can hold the nose up
    const nose = Math.min(lift, clamp(-P.pitch * 1.05 - .06 - .22 * Math.max(0, y) + .28 * Math.max(0, -y), -1.25, .95));
    gam += (nose - gam) * (1 - Math.exp(-dt * GLIDE.nose));
    const d = wrap(P.yaw + x * .55 - hdg), st = clamp(d * GLIDE.turn, -2.4, 2.4); hdg = wrap(hdg + st * dt); F.turn += (st - F.turn) * (1 - Math.exp(-dt / .1));
    air += (-GLIDE.g * Math.sin(gam) - GLIDE.drag * air * air - GLIDE.bleed * Math.abs(st) * .5 - 5 * Math.max(0, -y)) * dt; air = clamp(air, GLIDE.min, GLIDE.max);
    P.vx = Math.sin(hdg) * Math.cos(gam) * air; P.vz = Math.cos(hdg) * Math.cos(gam) * air; P.vy = Math.sin(gam) * air;
    if (c.wall) stopAt(c.wall); F.brake += (Math.max(0, -y) - F.brake) * (1 - Math.exp(-dt / .15));
  }
  // a wall takes the speed that goes into it, and only that: he slides along or up it
  function stopAt(w) { const into = -(P.vx * w.nx + P.vz * w.nz); if (into <= 0) return; P.vx += w.nx * into; P.vz += w.nz * into; if (into > 30) hooks.slamWall?.(w, clamp(into / FLIGHT.boost)); air = Math.max(GLIDE.min, air * .5); }

  // ---- FLIGHT
  function fly(dt, I, c) {
    const x = I.move.x, y = I.move.y, m = Math.min(1, Math.hypot(x, y)), busy = power(), up = (I.jump ? 1 : 0) - (I.crouchHeld ? 1 : 0);
    // boost: a press is always at least a short burst (the flash step of the air); aiming, firing or a power lets go of it
    const press = I.rollHeld && !held; held = !!I.rollHeld; if (!I.rollHeld) latch = false; minBoost -= dt;
    if ((I.roll || press) && !P.blocking && !(P.actT > 0) && !P.aiming) { minBoost = .2; latch = false; ignite(x, y, up); }
    if (F.boost && (busy || I.aim || I.fire)) latch = true;
    F.boost = !latch && !busy && !I.aim && !I.fire && (I.rollHeld || minBoost > 0);
    if (F.boost) P.yaw += x * FLIGHT.steer * (P.handsFree ? PALMS.free.turn : 1) * dt;                                   // the stick banks him round: one thumb is enough on a phone
    const cp = Math.cos(P.pitch); L.set(c.fwd.x * cp, -Math.sin(P.pitch), c.fwd.z * cp);
    let sp = (F.boost ? FLIGHT.boost : (I.sprint ? FLIGHT.sprint : FLIGHT.cruise) * m) * (P.handsFree ? PALMS.free.air : 1);   // (two free palms push: world/palms.js)
    if (P.aiming) sp = Math.min(sp, 9); if (P.blocking) sp = Math.min(sp, 3); if ((P.wardK ?? -1) >= 0) sp = Math.min(sp, 7); if ((P.coilK ?? -1) >= 0) sp = Math.min(sp, 12); if (P.actT > 0) sp = 0;
    if (F.boost) { want.copyFrom(L); if (y < -.3) want.scaleInPlace(-1); want.x += c.right.x * x * .3; want.z += c.right.z * x * .3; }
    else if (m > .02) { const f = y / m, r = x / m; want.set((f < 0 ? c.fwd.x : L.x) * f + c.right.x * r, f > 0 ? L.y * f : 0, (f < 0 ? c.fwd.z : L.z) * f + c.right.z * r); }
    else want.setAll(0);
    const wl = want.length(); if (wl > 1e-3) want.scaleInPlace(sp / wl);
    want.y += up * (F.boost ? FLIGHT.riseBoost : FLIGHT.rise) * (P.actT > 0 || P.blocking ? 0 : 1);
    if (P.pos.y > FLIGHT.ceiling) want.y = Math.min(want.y, -(P.pos.y - FLIGHT.ceiling) * 2);
    if (P.warp && P.actT > 0) { chase(dt, c); return; }
    const still = want.lengthSquared() < .5, k = 1 - Math.exp(-dt / (P.actT > 0 ? .14 : still ? FLIGHT.tau.stop : F.boost ? FLIGHT.tau.boost : FLIGHT.tau.go));
    const a0 = Math.atan2(P.vx, P.vz), h0 = Math.hypot(P.vx, P.vz), s0 = speed3();
    P.vx += (want.x - P.vx) * k; P.vy += (want.y - P.vy) * k; P.vz += (want.z - P.vz) * k;
    const h1 = Math.hypot(P.vx, P.vz), tr = h0 > 3 && h1 > 3 ? wrap(Math.atan2(P.vx, P.vz) - a0) / Math.max(dt, 1e-3) : 0;
    F.turn += (clamp(tr, -4, 4) - F.turn) * (1 - Math.exp(-dt / .1));
    F.brake += (clamp((s0 - speed3()) / Math.max(dt, 1e-3) / 60) - F.brake) * (1 - Math.exp(-dt / .09));
    if (c.wall) stopAt(c.wall);
    // SKIMMING: the ground just ahead lifts him, so he can fly the land at full speed. A steep dive or DOWN means it: then he comes down
    F.dive = F.boost && P.vy < -20 && P.vy / Math.max(1, speed3()) < -.42;
    if (up >= 0 && !F.dive && !(P.actT > 0)) { let g = -1e9; for (const t of [0, .12, .28]) g = Math.max(g, c.floor(P.pos.x + P.vx * t, P.pos.z + P.vz * t, P.pos.y));
      const low = g + FLIGHT.cushion - P.pos.y; if (low > 0) P.vy = Math.max(P.vy, Math.min(60, low / .16)); }
  }
  function ignite(x, y, up) {
    const cp = Math.cos(P.pitch), s = y < -.3 ? -1 : 1, s0 = speed3(), v = Math.max(s0, FLIGHT.ignite); want.set(Math.sin(P.yaw) * cp * s, -Math.sin(P.pitch) * s + up * .5, Math.cos(P.yaw) * cp * s);
    want.normalize(); P.vx = P.vx * .3 + want.x * v * .7; P.vy = P.vy * .3 + want.y * v * .7; P.vz = P.vz * .3 + want.z * v * .7;
    if (s0 < FLIGHT.boost * .7) { hooks.ignite?.(want); F.kick = 0; sonic = true; if (spin <= 0) { spinWait = true; F.spinDir = F.turn >= 0 ? 1 : -1; } }
  }
  // a blow in the air carries him to whoever it is for, up or down (the ground version is player.js REACH IN)
  function chase(dt, c) { const W = P.warp, q = W.foe.ch.root.position; if (W.foe.dead) { P.warp = null; return; }
    const dx = q.x - P.pos.x, dz = q.z - P.pos.z, l = Math.hypot(dx, dz) || 1, go = l - W.near, ty = q.y + .05 - P.pos.y, t = Math.max(W.t, dt), n = c.T;
    want.set(dx / l * go / t, ty / t, dz / l * go / t); const s = want.length(), M = Math.max(W.max, 46); if (s > M) want.scaleInPlace(M / s); P.vx = want.x * n; P.vy = want.y * n; P.vz = want.z * n; W.t = Math.max(.02, W.t - dt * n); }

  // once a frame, in the traversal part of player.js. c = { fwd, right, jumpEdge, wall, floor(x, z, y), T }
  F.update = (dt, I, c) => {
    T += dt; tapT += dt;
    if (P.vitals?.down && F.on) leave(false);
    if (P.mode === 'walk' && c.jumpEdge && !P.ground && P.air > .15 && !(P.wallRun > 0) && !(P.rollT > 0) && !P.vitals?.down && !(P.actT > 0)) {
      if (F.unlocked && I.rollHeld) { P.endRush(); enter('fly'); held = false; } else { P.endRush(); enter('glide'); } c.jumpEdge = false; tapT = 9; }
    else if (P.mode === 'glide') {
      if (P.ground) land(I);
      else if (c.jumpEdge || I.crouchTap) leave(false);
      else if (F.unlocked && (I.roll || I.rollHeld && !held)) { enter('fly'); held = false; }
      else if (F.unlocked && power()) enter('fly');                                // an attack: the Vanta catches him where he is
      else glide(dt, I, c);
      if (P.mode === 'glide') held = !!I.rollHeld; }
    if (P.mode === 'fly') {
      if (P.ground) land(I);
      else { if (c.jumpEdge) { if (tapT < .27) { enter('glide'); } else tapT = 0; } if (P.mode === 'fly') fly(dt, I, c); } }
    if (F.on || P.mode === 'glide' || P.mode === 'fly') I.crouch = false;          // (the crouch key is DOWN up here, not a crouch when he lands)
    F.on = P.mode === 'glide' || P.mode === 'fly'; F.fly = P.mode === 'fly'; if (!F.on) { F.boost = false; held = !!I.rollHeld; }
    F.v = F.on ? speed3() : 0; F.kick += dt;   // kick: seconds since the last ignition (the body's crunch and snap: world/limbs.js)
    if (!F.boost) sonic = false; else if (sonic && F.v > FLIGHT.boost * .93) { sonic = false; hooks.sonic?.(new Vector3(P.vx / F.v, P.vy / F.v, P.vz / F.v)); } F.alt = P.pos.y - c.floor(P.pos.x, P.pos.z, P.pos.y);
    weights(dt);
  };
  // may he touch down here? (called with the ground under him; true = stay in the air, held just over it)
  F.floats = (fl, I) => { if (P.mode !== 'fly') return false; if ((I.crouchHeld || F.dive) && !hooks.water?.(P.pos.x, P.pos.z)) return false; F.dive = false;
    // 0.90 boosting into a steep face: how fast the ground is coming up under him tells how hard he hit it
    if (F.boost && F.v > 45 && T - (F.cliffT ?? -9) > 1.6) { const h = Math.hypot(P.vx, P.vz) || 1, a = 1.5, up = (world.groundAt?.(P.pos.x + P.vx / h * a, P.pos.z + P.vz / h * a) ?? fl) - fl; if (up > a * 1.1) { F.cliffT = T; hooks.cliff?.(F.v); } }
    P.pos.y = Math.max(P.pos.y, fl + .02); P.vy = Math.max(0, P.vy); return true; };

  function land(I) {
    const v = P.touchV ?? 0, h = Math.hypot(P.vx, P.vz), was = P.mode, dive = F.dive; leave(true); P.impact = 0; F.dive = false;
    if (was === 'fly' && dive && v > 18) { F.k *= .25; F.h *= .3; hooks.meteor?.(clamp((v - 14) / 50)); P.vx *= .06; P.vz *= .06; return; }   // (head-down to one knee in a couple of frames: the flash of the landing covers the turn)
    if (I.rollHeld && P.rushE > .12 && h > 14) { hooks.rush?.(Math.atan2(P.vx, P.vz)); return; }   // still boosting: his feet find the ground and the Rush carries on
    if (h > 5) { const k = Math.min(1, 16 / h); P.vx *= k; P.vz *= k; if (I.move.y > .3) I.sprintLatch = true; P.dipV = (P.dipV ?? 0) - 1.6; } else P.dipV = (P.dipV ?? 0) - 1.2;
  }

  // ---- THE BODY. How much of each clip, from what he is really doing; all of it eased
  function weights(dt) {
    const e = (k, v, tau) => { F[k] = (F[k] ?? 0) + (v - (F[k] ?? 0)) * (1 - Math.exp(-dt / tau)); };
    e('k', F.on ? 1 : 0, F.on ? .1 : .08); e('boostK', F.boost ? 1 : 0, F.boost ? .12 : .25);
    F.stand = F.on && gunUp() && !(P.actT > 0) && !P.blocking && !((P.wardK ?? -1) >= 0) && !((P.coilK ?? -1) >= 0);
    const hs = Math.hypot(P.vx, P.vz) + Math.max(0, P.vy) * .8, upright = F.stand || F.on && power(), gl = P.mode === 'glide';
    e('h', !F.on || upright ? 0 : gl ? 1 : smooth(5, 19, hs), upright ? .1 : .16);
    e('gl', gl ? 1 : 0, .16); e('dart', smooth(24, 60, F.v), .14); pow += ((F.fly && (P.blocking === 'charge' || P.wardK >= 0) ? 1 : 0) - pow) * (1 - Math.exp(-dt / .12));
    e('dive', gl ? clamp((-gam - .25) / .6) : 0, .2);
    if (!F.on) return;
    // where he points: along the way he flies when he flies, at the crosshair when he fights or hovers
    const hv = Math.hypot(P.vx, P.vz), to = gl ? hdg : upright || hv < 4 || F.h < .25 ? P.yaw : Math.atan2(P.vx, P.vz), d = wrap(to - F.yaw), rate = upright ? 16 : 7 + 5 * F.h; F.yaw = wrap(F.yaw + d * (1 - Math.exp(-dt * rate)));
    const path = Math.atan2(P.vy, Math.max(hv, .01)); e('pitch', -path * F.h + (1 - F.h) * clamp((P.vx * Math.sin(F.yaw) + P.vz * Math.cos(F.yaw)) * .022, -.3, .42) * (upright ? .4 : 1) - F.brake * .5 * (1 - (upright ? .8 : 0)), .1);
    e('bank', -1.15 * Math.tanh(F.turn * Math.max(6, F.v) / 34) * (upright ? .15 : 1), .12);
    // the corkscrew that starts a boost, once he is stretched out
    if (spinWait && F.h > .6) { spinWait = false; spin = 1; } if (!F.boost && spin <= 0) spinWait = false;
    if (spin > 0) { spin = Math.max(0, spin - dt / .62); const t = 1 - spin; F.roll = -F.spinDir * Math.PI * 2 * t * t * (3 - 2 * t); if (!spin) F.roll = 0; }
    bob = (1 - F.h) * (.05 * Math.sin(T * 1.9) + .02 * Math.sin(T * 3.1 + 1));
    const w = F.w, h = F.h, g = F.gl, D = Math.max(F.dart, F.boostK * .6);
    w.Fly_Hover = (1 - h) * (1 - pow); w.Fly_Power = (1 - h) * pow; // (0.85 no Fly_Glide here: its arms are straight up and Fly_Cruise's straight back, and a mix of opposites has no middle: the shoulder flipped. The wing arms are placed in limbs.js)
    w.Fly_Cruise = h * (g * (1 - .7 * F.dive) + (1 - g) * (1 - D)); w.Fly_Dart = h * (g * .7 * F.dive + (1 - g) * D);
  }
  F.yaw = 0; F.sync = yaw => { if (!F.on) F.yaw = yaw; };
  // the whole body: pitch down the path, bank into the turn, all about his hips (called after player.js has placed the root)
  F.pose = (ch, dt) => { if (F.k < .004) { F.k = F.on ? F.k : 0; return; }
    const r = ch.root.rotation, k = F.k, p = F.pitch * k, z = (F.bank * (.35 + .65 * F.h) + F.roll) * k; r.x += p; r.z += z;
    const cz = Math.cos(z), sz = Math.sin(z), cx = Math.cos(p), sx = Math.sin(p), lx = -sz * HIP, ly = cz * cx * HIP, lz = cz * sx * HIP, y = r.y;   // where the hips would go, so the feet move instead
    ch.root.position.x -= (lx * Math.cos(y) + lz * Math.sin(y)); ch.root.position.y += HIP - ly + bob * k; ch.root.position.z -= (-lx * Math.sin(y) + lz * Math.cos(y)); };
  return F;
}
