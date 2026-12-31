// PLAYER: third-person, over the right shoulder (the default view in Fortnite / most TPS).
// Movement in metres per second, gravity, jump, 15 cm steps (kerbs) taken without jumping, and walls you can't
// walk through (circle vs the street's collider boxes). The body turns to face where you aim.
import { PREFS } from '../prefs.js';
import { makeTumble } from './tumble.js';
import { SKATE, built, topOf, timeForOthers } from './skate.js';
import { PALMS } from '../world/palms.js';
import { PUSH_HIT } from '../world/style.js';
import { BURST, GATHER } from '../world/form.js';
import { Weight, WEIGHT } from '../world/weight.js';
import { Turner, TURN } from '../world/turn.js';
import { makeFps } from './fps.js';
import { makeVitals } from './vitals.js';
import { report, finite } from '../safety.js';
import { wind } from '../world/wind.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { makeCracks } from '../world/cracks.js';
import { makeRushFx } from '../world/rushfx.js';
import { makeRubble } from '../world/rubble.js';

import { makeWallWalk } from './wallwalk.js';
import { makeSwing } from './swing.js';
import { makeFlight, FLIGHT } from './flight.js';   // 0.85 the glide and the flight
const R = .35, STEP = .45, G = 22, JUMP = 7.2, WALK = 1.6, JOG = 5.0, SPRINT = 16.0, ACC = 14;   // 0.52: sprint doubled (8 -> 16 m/s; Khaya)
const SPRINT_POSE = 8.0;   // (0.52: the body's sprint look - lean, arm drive - is full from here, as before the speed was doubled)   // 0.30: faster (was jog 4.4, sprint 6.8; Maruf: 'he runs too slow')
// 0.13 how fast speed can change (m/s per second): quick to a walk, then a build-up to the run and the sprint,
// harder braking. This is the walk -> run ramp: a tap of W is a step, holding it walks into a run in about half a second.
const KNEEL = .45;   // where in the kneeling clip the hero-landing key pose sits (picked by eye with tests/pose.py)
// 0.23 aim down sights: field of view while aiming (rad; hip is 1.0, so ~1.4x zoom) and the top speed while aiming
const ADS_FOV = .72, ADS_SPEED = 2.2;
const ACC_START = 18, ACC_RUN = 14, ACC_SPRINT = 24, BRAKE = 22, TURN_BRAKE = 26;   // 0.30: sprint build-up 9 -> 12 so the faster top speed still arrives in ~0.25 s   // 0.20: snappier (run in ~0.3 s, was ~0.65; Khaya: 'blocky and slow')
const FACE = 0;
// 0.46 SIGNAL RUSH: hold the dash. Speed (m/s), how fast the heading can turn (rad/s), meter drain / refill per second,
// and the steepest ground (rise over run) he can walk / rush up. See CHANGES.md 0.46 for the why of each number.
// 0.56 FLASH STEP, superhuman: ~7.5 m in the same blink (0.13 s; was ~4.7 m), ready again sooner. It eases off to ~37 m/s at its very end,
// so a Rush that grows out of it builds up to speed instead of braking (braking sits the surf stance back: tests/power.py STANCE caught it)
// 0.110 THE DASH, THREE WAYS ON ONE BUTTON (Q / RB / SLIDE)
//   TAP     one hard driving step, about 3.5 m. Good for getting off a line
//   HOLD    he runs, and keeps running faster: from where he is to RUSH.speed in RUSH.build seconds. You choose the speed by when you LET GO: pushing on, he keeps it
//   VANISH  the same tap, gone in a blink (62 m/s), only when it means something: a blow is about to land on you (you come out behind him), or the man you fight is out
//           of reach and you push toward him (you come out in front of him). It costs Signal. Who and where: player.vanishTo, game/combat.js
export const FLASH = { t: .22, v: 24, end: 9, rise: .045, cd: .45, blink: 62, cost: .16 };
export const RUSH = { speed: 45, build: 2.6, from: 11, cruise: .35,   /* (cruise: how much of the drain is left once you let go) */ turn: 4.2, airTurn: 1.6, drain: .19, refill: .34, refillWait: .6, min: .12, jumpH: 3.0 };   // (0.56 a Rush hop 3 m, was 2.3)
// 0.52 CHARGED JUMP (Marvel's Spider-Man's charged jump, Prototype's super jump): from a stand or a walk, HOLD jump and he sinks and
// gathers the Signal (locks glow, arcs build: the same charge as the Rush and the push, see P.signal), LET GO and he jumps: a tap is the
// normal jump, a full charge reaches the ceiling. min: held longer than this = a charge, not a tap (s); full: time to a full charge (s);
// ceil: the top (m); maxSpeed: faster than this a jump is a running jump, instant as always (no waiting on the key at speed).
export const CHARGE = { min: .16, full: 1.1, ceil: 15, maxSpeed: 3.2, rushCeil: 12.5 };   // 0.56 superhuman: a full charge clears 15 m (was 9), out of the Rush 12.5 m (was 7.5)   // (0.54 rushCeil: a charged jump out of the Rush, which also keeps its speed: a long, high arc)
const WALK_MAX = 1.25, RUSH_MAX = 3.2;   // ~51 degrees walking, ~73 rushing (he runs up the mountain faces)
const VAULT_MAX = 1.35, WR_TILT = .42;                  // obstacles up to this tall (m) are vaulted at speed instead of stopping him                                                 // (the body model already faces +z after loading)

export function makePlayer(scene, world, ch, input, opt = {}) {
  const st0 = opt.start || { x: -1.5, y: 0, z: -14 };
  const P = { mode: 'walk', stam: 1, wall: null, prevJump: false, pos: new Vector3(st0.x, st0.y, st0.z), vy: 0, yaw: opt.yaw || 0, pitch: .05, vx: 0, vz: 0, ground: true, kick: 0, legOff: 0, air: 0, rollT: 0, crouch: false, speed: 1 };
  P.opt = opt;   // (0.48: the scene can add to the options later, e.g. Explore's map bounds)
  const cam = new UniversalCamera('pcam', new Vector3(0, 2, -44), scene);
  cam.minZ = .05; cam.fov = 1.0; cam.inputs.clear(); scene.activeCamera = cam;
  const fwd = new Vector3(), right = new Vector3();
  // 0.58 WALL-WALK (game/wallwalk.js): the Signal holds his feet to any wall
  // 0.59 RUBBLE: a building's face breaks off in blocks where the Rush hits it, and the Signal heals it back
  const rubble = makeRubble(scene, world, (x, z) => world.groundAt(x, z), { facade: world.facade, phone: !!(opt.tier || window.VZN?.tier)?.phone, waterY: opt.waterY }); world.damage = rubble;   // 0.70 anything that hits the world tells it here (world/rubble.js)
  P.rubble = rubble;   // (test hook: chunk count)
  const ww = makeWallWalk(P, world, { right: () => right, flip: () => P.flip?.(), rushDrain: RUSH.drain, impact: (p, e) => rubble.hit(p, null, e), thud: k => { P.shake = Math.max(P.shake ?? 0, .1 + .3 * k); P.signalBurst = 1; opt.sound?.('fall', .4 + .5 * k); },
    look: () => cam.getDirection(Vector3.Forward()), side: x => Vector3.Dot(x, cam.getDirection(Vector3.Right())) < 0 ? -1 : 1, dash: on => { ch.gear?.dash(on); if (on) { opt.sound?.('dash', .9); P.signalBurst = 1; P.shake = Math.max(P.shake ?? 0, .12); } },   // 0.69
    burst: (p, n, k) => { rubble.hit(p, null, .35 + .5 * k); P.signalBurst = 1; P.shake = Math.max(P.shake ?? 0, .15 + .2 * k); opt.sound?.('rush', k); },
    enter: () => { ch.clearFull(); if ((P.shotT ?? 9) > 3 && !P.fps?.on) ch.holster?.put?.(); opt.sound?.('zap', .8); P.signalBurst = Math.max(P.signalBurst ?? 0, .5); },
    corner: () => { P.signalBurst = Math.max(P.signalBurst ?? 0, .3); },
    top: (yaw, rush) => { if (rush && input.rollHeld && P.rushE > RUSH.min) startRush(yaw, true); } });

  // 0.85 VANTA FLIGHT (game/flight.js): the numbers and the feel live there; here is what it does to the rest of him
  const flight = P.flight = makeFlight(P, world, {
    water: (x, z) => opt.waterY !== undefined && world.groundAt(x, z) < opt.waterY - .25,
    enter: () => { ch.clearFull(); if ((P.shotT ?? 9) > 1.5 && !P.fps?.on) ch.holster?.put?.(); },
    hold: () => { P.signalBurst = Math.max(P.signalBurst ?? 0, .8); opt.sound?.('hold'); },   // (0.86 the Vanta takes his weight: a crackle over his whole body, no wings)
    ignite: d => { P.signalBurst = 1; P.shake = Math.max(P.shake ?? 0, .22); opt.sound?.('rush', 1); rushFx()?.crack(P.pos.add(new Vector3(0, .95, 0)), d, 1); },
    sonic: d => { P.shake = Math.max(P.shake ?? 0, .16); P.signalBurst = 1; opt.sound?.('zap', 1); rushFx()?.crack(P.pos.add(new Vector3(0, .95, 0)).addInPlace(d.scale(3)), d, .55); },   // (0.86 full speed: he goes THROUGH a second ring)
    rush: yaw => { if (P.rushE > RUSH.min) startRush(yaw); },
    // 0.90 a boost straight into a mountainside: a shelf goes
    cliff: v => { const h = Math.hypot(P.vx, P.vz) || 1, p = P.pos.add(new Vector3(P.vx / h * 2.5, 0, P.vz / h * 2.5)); p.y = world.groundAt(p.x, p.z); rubble.ground(p, Math.min(1.3, .5 + v / 95)); P.signalBurst = 1; P.shake = Math.max(P.shake ?? 0, .5); opt.sound?.('boom', 1); },
    slamWall: (w, k) => { rubble.hit(P.pos.add(new Vector3(0, 1, 0)), null, .3 + .6 * k); P.shake = Math.max(P.shake ?? 0, .2 + .2 * k); opt.sound?.('slam'); },
    // boosting straight down into the ground: he lands like a meteor, on one knee, and the ground goes out from him
    meteor: k => { ch.play('Fly_Land', 0, 1.15); P.kneelT = .95; P.crash = true; P.rushLatch = true; P.rollBuf = 0; P.shake = Math.max(P.shake ?? 0, .4 + .35 * k); P.signalBurst = 1; dust(); rushFx()?.crackle(.35, P.pos, .5 + .5 * k); cracks.add(P.pos, .6 + .4 * k); { const v = Math.hypot(P.vx, P.vz), D = v > 1 ? new Vector3(P.vx / v, 0, P.vz / v) : new Vector3(Math.sin(P.bodyYaw), 0, Math.cos(P.bodyYaw)); rubble.ground(P.pos, .4 + .9 * k); if (k > .7) world.wreck?.carve(P.pos, D, 12 + 10 * k, .9 * k); }   /* (0.90 all of it, and he comes in like a comet: a furrow runs out ahead of him) */ opt.sound?.('boom', .6 + .4 * k); P.onMeteor?.(k); } });
  // 0.86 the Rush's effects are drawn once his pose AND his place are final this frame, or at 78 m/s they would hang a metre behind him
  let fxDue = null; scene.onBeforeCameraRenderObservable.add(() => { if (fxDue) { const a = fxDue; fxDue = null; rushFx()?.update(...a); } });

  function collide() {                                          // push the body out of any box taller than a step
    if (P.mode === 'wall') return;                                // (0.58 on a wall the wall-walk keeps him on the face)
    for (const c of world.cols) {
      if (c.top <= P.pos.y + STEP || (c.b && c.bot !== undefined && P.pos.y + 1.75 < c.bot)) continue;   // (0.89 a hole in a building: he can stand under what's left)
      const nx = Math.max(c.x0, Math.min(P.pos.x, c.x1)), nz = Math.max(c.z0, Math.min(P.pos.z, c.z1));
      const dx = P.pos.x - nx, dz = P.pos.z - nz, d = Math.hypot(dx, dz);
      if (d < R && d > 1e-5 && c.b && world.wreck && (P.rush || P.flight?.boost)) { const v = Math.hypot(P.vx, P.vz, P.flight?.on ? P.vy : 0), h = Math.hypot(P.vx, P.vz) || 1; if (v > 30 && -(P.vx * dx + P.vz * dz) / (d * h) > .5 && world.wreck.ramWall(c, P.pos, new Vector3(P.vx / h, 0, P.vz / h), v)) { P.vx *= .9; P.vz *= .9; break; } }   // 0.89 straight through
      if (d < R) {
        if (d > 1e-5) { P.wall = { c, nx: dx / d, nz: dz / d }; P.pos.x = nx + dx / d * R; P.pos.z = nz + dz / d * R; }
        else { const ex = [P.pos.x - c.x0, c.x1 - P.pos.x, P.pos.z - c.z0, c.z1 - P.pos.z], m = Math.min(...ex), i = ex.indexOf(m);   // (inside: leave by the nearest face)
          if (i === 0) P.pos.x = c.x0 - R; else if (i === 1) P.pos.x = c.x1 + R; else if (i === 2) P.pos.z = c.z0 - R; else P.pos.z = c.z1 + R; }
      }
    }
    if (world.circlesNear) for (const c of world.circlesNear(P.pos.x, P.pos.z)) {   // Explore: tree trunks and rocks are circles
      if (c.top <= P.pos.y + STEP) continue;
      const dx = P.pos.x - c.cx, dz = P.pos.z - c.cz, d = Math.hypot(dx, dz), m = R + c.r;
      // 0.88 rushing or flying hard into a tree: it goes, or he does (world/wreck.js ram)
      if (d < m && d > 1e-5 && c.tree && world.wreck && (P.rush || P.flight?.boost)) { const v = Math.hypot(P.vx, P.vz), in_ = -(P.vx * dx + P.vz * dz) / (d * (v || 1)); if (v > 16 && in_ > .35 && world.wreck.now - (c.ramT ?? -9) > .8) { c.ramT = world.wreck.now;   /* (0.92: this compared two things that were both undefined, so it never ran) */ const D = new Vector3(P.vx / v, 0, P.vz / v); if (world.wreck.ram(c.tree, v, D)) { P.vx *= .88; P.vz *= .88; P.shake = Math.max(P.shake ?? 0, .3); continue; } P.onBonk?.(v, dx / d, dz / d, c); } }
      if (d < m && d > 1e-5) { P.pos.x = c.cx + dx / d * m; P.pos.z = c.cz + dz / d * m; if (c.top - P.pos.y > 2) P.wall = { c, circ: true, nx: dx / d, nz: dz / d }; }   // (0.58 a trunk is a wall to walk up)
    }
  }
  function floorAt(x, z, y) {                                   // highest surface under you that you can stand on
    let h = world.groundAt(x, z);
    if ((P.rush || P.mode === 'fly') && opt.waterY !== undefined && h < opt.waterY) h = opt.waterY;   // (0.46 rushing, the water holds him: he runs across it)
    for (const c of world.cols) if (x > c.x0 - .1 && x < c.x1 + .1 && z > c.z0 - .1 && z < c.z1 + .1 && c.top <= y + STEP) h = Math.max(h, c.topAt ? c.topAt(x, z) : c.top);   // (topAt: a roof that slopes. top = its lowest edge)
    if (world.wreck?.fell.down.length) for (const c of world.circlesNear(x, z)) if (c.log && c.top <= y + STEP && Math.hypot(x - c.cx, z - c.cz) < c.r + .1) h = Math.max(h, c.top);   // (0.88 he can stand on a fallen trunk)
    return h;
  }

  P.floorAt = floorAt;
  // landing dust: a flat ring of dust that spreads and fades (one small mesh, made on first use)
  let dustM = null, dustT = 0;
  function dust() { if (!dustM) { dustM = CreateTorus('dust', { diameter: 1, thickness: .25, tessellation: 28 }, scene); const m = new StandardMaterial('dustM', scene);
      m.disableLighting = true; m.emissiveColor = new Color3(.78, .74, .68); m.alpha = .5; dustM.material = m; dustM.isPickable = false; }
    dustM.position.set(P.pos.x, P.pos.y + .06, P.pos.z); dustM.scaling.set(1, .25, 1); dustM.setEnabled(true); dustT = .5; }
  function startRush(yaw, keepFx) {
    P.rush = true; P.rushYaw = yaw; P.rushV = Math.min(RUSH.speed * 1.12, Math.max(Math.hypot(P.vx, P.vz), RUSH.from)); P.cruiseV = 0; P.rollT = 0; P.vanish = null; P.brakeT = 0; P.calmT = 0;
    if (!keepFx) ch.gear?.dash(true); P.shake = Math.max(P.shake ?? 0, .12); rushFx()?.crackle(); opt.sound?.('rush');
  }
  function endRush() {
    P.rush = false; P.rushLatch = !!input.rollHeld; ch.gear?.dash(false);
    const ml2 = Math.hypot(input.move.x, input.move.y);
    if (P.ground && ml2 < .2 && !input.fire && !input.aim) { P.skidT = .95; opt.sound?.('slide', 1); P.vx *= .74; P.vz *= .74; }   // let go with no stick: a SKID STOP, one knee down, sliding to a halt
    else if (input.move.y > .3) input.sprintLatch = true;                    // pushing on: he runs on at a sprint
  }
  // 0.54 the ground breaks under the base power (world/cracks.js); world.crack(at, k) for anything else that hits the ground (bolts)
  const cracks = makeCracks(scene, (x, z) => world.scarAt?.(x, z) < -.05 ? world.groundAt(x, z) : Math.max(world.groundAt(x, z), opt.waterY ?? -1e9), opt.tier || window.VZN?.tier || {}); world.cracks = cracks; world.crack = (at, k, h) => cracks.add(at, k, h);
  let fx = null; const rushFx = () => fx || (fx = ch.nodes ? makeRushFx(scene, ch, (x, z) => world.scarAt?.(x, z) < -.05 ? world.groundAt(x, z) : Math.max(world.groundAt(x, z), opt.waterY ?? -1e9), window.VZN?.tier || {}) : null);
  P.rushE = 1; P.rush = false;
  P.endRush = () => { if (P.rush) endRush(); };
  // 0.96 EVERY POWER COMES UP FROM THE GROUND: -1..0 while he gathers it, 0..1 as it leaves him (world/weight.js moves his hips over his feet with it).
  // It only reads what he is doing, so in a match his copy on the other screens throws just as hard
  const powerDrive = () => { const h = ch.limbs?.human, w = h?.word, t = h?.wt ?? 9, p = ch.style?.push ?? -1; let d = 0;
    if ((P.boltK ?? -1) >= 0) d = -(.45 + .55 * P.boltK); else if ((P.boltThrowT ?? 0) > 0) d = 1;
    else if ((P.coilK ?? -1) >= 0) d = -(.3 + .7 * P.coilK); else if ((P.wardK ?? -1) >= 0) d = -(.55 + .30 * P.wardK);   // (0.125 he sits back into his hips: the fuller, the deeper)
    else if ((ch.style?.burst ?? -1) >= 0) d = ch.style.burst < BURST.hold ? 1 : 0;
    else if (p >= 0) d = p < PUSH_HIT - .06 ? -Math.min(1, p / .16) : p < PUSH_HIT + .22 ? 1 : p < 1 ? .25 : 0;
    else if (w && t < w.end) d = t < w.hit * .7 ? -.8 : t < w.hit + .14 ? 1 : 0;
    return d; };
  P.startRush = (yaw, keepFx) => { if (!P.rush && P.rushE > RUSH.min) startRush(yaw ?? P.yaw, keepFx); };   // 0.57 (the flying knee: still holding Q, he bursts back into the Rush)
  // 0.46 knocked by something big (a lancer's charge): thrown off his feet in that direction, a Rush is broken
  // 0.48 NaN GUARD (safety.js): checked every frame after the update. If any number of the hero's state went bad (a
  // divide by zero, a bad ground sample...), he goes back to his last good position, standing, still, and the error is
  // logged; NaN in the hero spreads to the camera and the whole world would vanish.
  const good = { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, pitch: P.pitch };
  P.sane = () => {
    const ok = finite(P.pos.x, P.pos.y, P.pos.z, P.vx, P.vy, P.vz, P.yaw, P.pitch, P.bodyYaw ?? 0, cam.position.x, cam.position.y, cam.position.z);
    if (ok) { good.x = P.pos.x; good.y = P.pos.y; good.z = P.pos.z; good.yaw = P.yaw; good.pitch = P.pitch; return; }
    const bad = Object.entries({ x: P.pos.x, y: P.pos.y, z: P.pos.z, vx: P.vx, vy: P.vy, vz: P.vz, yaw: P.yaw, pitch: P.pitch, bodyYaw: P.bodyYaw ?? 0, cx: cam.position.x, cy: cam.position.y, cz: cam.position.z }).filter(([k, v]) => !finite(v)).map(([k]) => k).join(',');
    report(new Error('hero state not finite: ' + bad), 'heroNaN');
    P.pos.set(good.x, good.y + .05, good.z); P.vx = P.vy = P.vz = 0; P.yaw = good.yaw; P.pitch = good.pitch; if (!finite(P.bodyYaw ?? 0)) P.bodyYaw = good.yaw;
    P.rush = false; P.rollT = 0; P.skidT = 0; P.knocked = 0; if (flight.on) flight.leave(); P.mode = 'walk'; P.ground = false; P.wall = null; P.wallRun = 0;
    try { ch.clearFull?.(); } catch (e) { }
    cam.position.set(good.x, good.y + 2, good.z - 3);
  };
  const tumble = P.tumble = makeTumble(P, { clear: () => ch.clearFull(), roll: () => { opt.sound?.('scuff', 1); }, crash: k => { if (ch.whole) ch.play('Fly_Land', 0, 1.1); else ch.pose?.('Fixing_Kneeling', KNEEL); P.shake = Math.max(P.shake ?? 0, .3 + .4 * k); dust(); cracks.add(P.pos, .3 + .5 * k); opt.sound?.('fall', .9); } });   // (game/tumble.js)
  // captured parkour (public/anims_v5.glb), for the heroes who have it. His hands must be free: with a gun up he keeps to the old, shorter moves
  const has = () => !!ch.whole && (!ch.holster || !ch.holster.inHand) && !P.aiming, clip = (n, from, sp) => ch.play?.(n, from, sp), flip = () => { if (has()) clip('M_Backflip', .34, 1.35); };
  P.flip = flip;
  const swing = makeSwing(P, world, { clip, clear: () => ch.clearFull(), rate: (n, v) => ch.beatRate?.(n, v), flip, sound: (n, v) => opt.sound?.(n === 'grab' ? 'clink0' : n, v) });   // (game/swing.js)
  P.knock = (dx, dz, h, v) => { if (P.mode === 'swing' || P.mode === 'line') { swing.on = null; swing.cool = .6; P.mode = 'wall'; } const held = P.mode === 'wall' || P.mode === 'climb' || flight.on; if (P.rush) { P.rush = false; ch.gear?.dash(false); } if (flight.on) flight.leave(); if (P.mode === 'climb') { P.mode = 'walk'; ch.clearFull(); } if (P.mode === 'wall') { P.mode = 'walk'; ww.s = null; }
    P.vx = dx * h; P.vz = dz * h; P.vy = v; P.ground = false; P.jumpedAir = true; P.shake = Math.max(P.shake ?? 0, .5); P.skidT = 0;
    // 0.47 the body is thrown too: the knockback clip (Universal Animation Library 2, CC0) held on its airborne frame (curled, thrown back),
    // until he lands; then the landing dip takes over. You keep control the whole time (it is a hit, not a cutscene).
    if (ch.pose && P.mode === 'walk') { ch.pose('Hit_Knockback', .18); P.knocked = .15; }
    if (held) { ww.cool = .5; tumble.start(); if (ch.whole) { tumble.w = 0; clip('M_Tumble_Loop', 0, 1.15); } } };
  const fwd3 = f => new Vector3(f.x, 0, f.z);
  P.update = function (dt) {
    if (dustT > 0) { dustT -= dt; const k = 1 - dustT / .5; dustM.scaling.set(1 + k * 5, .25, 1 + k * 5); dustM.material.alpha = .5 * (1 - k); if (dustT <= 0) dustM.setEnabled(false); }
    input.poll(dt); P.fdt = dt;
    const lk = input.consumeLook();
    // 0.20 INPUT BUFFER: a jump or dash pressed up to 0.15 s too early (still in the air, mid-dash, mid-landing) still
    // happens the moment it can, instead of being lost. Every action game does this; it's why controls feel 'tight'.
    P.jumpBuf = input.jump && !(P.actT > 0) ? .15 : Math.max(0, (P.jumpBuf ?? 0) - dt);   // (0.57 no jump out of a melee move: the kip-up is its jump)
    // 0.52 CHARGED JUMP: pressed slow on the ground = a charge starts; while held nothing jumps; on release the jump goes (tap or charge)
    { const slow = P.ground && P.mode === 'walk' && !(P.rollT > 0) && !(P.wallRun > 0) && !(P.kneelT > 0) && (P.rush || Math.hypot(P.vx, P.vz) < CHARGE.maxSpeed);   // (0.54: in the Rush too: he sinks deeper in the stance and keeps riding)
      if (input.jump && !P.jHeld && slow) { P.charging = true; P.chargeT = 0; }
      if (P.charging) {
        if (!P.ground || P.mode !== 'walk' || P.rollT > 0) { P.charging = false; P.chargeT = 0; }   // (left the ground, dashed: the charge is gone)
        else if (input.jump) { P.chargeT += dt; P.jumpBuf = 0; }
        else { P.charging = false; P.chargeK = P.chargeT < CHARGE.min ? 0 : Math.min(1, (P.chargeT - CHARGE.min) / (CHARGE.full - CHARGE.min)); P.chargeK = P.chargeK * (2 - P.chargeK); P.jumpBuf = .15; P.chargeT = 0; } }
      P.jHeld = !!input.jump;
      P.charge = P.charging ? Math.min(1, Math.max(0, (P.chargeT - CHARGE.min) / (CHARGE.full - CHARGE.min))) : 0; }
    tumble.update(dt, input);
    P.rollBuf = input.roll && !P.blocking ? .15 : Math.max(0, (P.rollBuf ?? 0) - dt);   // (0.57: blocking, the flash key is the dodge: combat.js)
    // THE LOAD (game/skate.js): the dash held while he stands still, with the stick at rest. Let go and he is thrown out along his look, or along the stick if you point it meanwhile
    { const can = P.ground && P.mode === 'walk' && !(P.rollT > 0) && !(P.kneelT > 0) && !(P.actT > 0) && !P.rush && !P.blocking && !P.aiming && !input.jump && !input.fire;
      if (P.rollBuf > 0 && input.rollHeld && can && !P.loading && !P.tapped && P.rushE > RUSH.min && Math.hypot(P.vx, P.vz) < 1.2 && Math.hypot(input.move.x, input.move.y) < .2) { P.loading = true; P.loadT = 0; P.rollBuf = 0; }
      P.tapped = false;
      if (P.loading) { if (!can) P.loading = false; else if (input.rollHeld) { P.loadT += dt; P.rollBuf = 0; if (P.loadT > SKATE.tap && ch.holster?.inHand && ch.holster.auto) ch.holster.put(); }
        else { P.loading = false; if (P.loadT < SKATE.tap) { P.rollBuf = .15; P.tapped = true; } else P.launchK = Math.min(1, (P.loadT - SKATE.tap) / (SKATE.full - SKATE.tap)); } }
      P.load = P.loading && P.loadT > SKATE.tap ? Math.min(1, (P.loadT - SKATE.tap) / (SKATE.full - SKATE.tap)) : 0; P.loadE = (P.loadE ?? 0) + ((P.loading && P.loadT > SKATE.tap ? .45 + .55 * P.load : 0) - (P.loadE ?? 0)) * (1 - Math.exp(-dt / (P.loading ? .07 : .05))); }
    P.actT = Math.max(0, (P.actT ?? 0) - dt);   // 0.57 a melee move or power is playing (game/melee.js): he can't flash, Rush or run out of it
    // 0.23 AIM DOWN SIGHTS (input.aim: right mouse / LT / touch AIM). P.ads eases 0 -> 1 in ~0.2 s (a pistol's ADS time in
    // CoD-style shooters). Can't aim while dashing, sliding or in the hero-landing pose. While aiming, look sensitivity
    // scales with the zoom (tan of half the FOV, the usual 'same feel at any zoom' rule), so the aim doesn't feel faster.
    // 0.51 HOLSTER: H / D-pad down / the touch HOLSTER button puts the gun in the thigh holster or draws it. Aiming or firing with
    // the gun put away draws it first (a quick draw, ~0.3 s); the first click only draws, holding fire shoots once it's out.
    const hol = ch.holster;
    if (input.view) { const f = P.fps.toggle(); input.toast?.(f ? 'FIRST PERSON' : 'THIRD PERSON'); }   // 0.69 T: through his eyes, or over his shoulder
    if (input.holster && P.lockOn && P.meet && !hol?.inHand) { input.stance = true; input.holster = false; }   // 0.108 squared up to somebody the same button changes his stance (game/combat.js); firing or aiming still draws
    if (hol) { if (input.holster) hol.toggle(); if ((input.aim || input.fire || input.pending) && !hol.ready) { hol.draw(); input.pending = false; } }
    const onWall = P.mode === 'wall';   // 0.69 everything he can do on the ground he can do on a wall
    const canAim = input.aim && (P.mode === 'walk' || onWall || flight.on) && !(P.rollT > 0) && !(P.kneelT > 0) && (!hol || hol.ready);
    const AF = P.gunStat?.zoom ?? ADS_FOV;   // (0.71 how much closer: the sight on the gun decides, game/arsenal.js)
    P.ads = (P.ads ?? 0) + ((canAim ? 1 : 0) - (P.ads ?? 0)) * (1 - Math.exp(-dt / (P.gunStat?.ads ?? .07))); P.aiming = canAim;
    const sensK = 1 - (1 - Math.tan(AF / 2) / Math.tan(.5)) * P.ads;
    P.yaw += lk.dx * sensK; P.pitch = Math.max(-1.1, Math.min(1.2, P.pitch + lk.dy * sensK)); P.steer?.(dt, lk.dx * sensK);   // (0.103 squared up to one man: game/duel.js)
    fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)); right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
    // 0.43: no crouch-slide any more. The flash step (Q / RB / SLIDE button, below) IS this game's slide: same job as the one in
    // CoD or Fortnite, done our way. Crouching at a run just drops him into a crouch.
    // TARGET SPEED: walk toggle or a half-pushed stick = walk; full = run; sprint key = sprint; crouch halves it;
    // moving backwards is 30% slower (like most shooters). Direction is relative to where you aim.
    const mag = input.mag ?? Math.min(1, Math.hypot(input.move.x, input.move.y));
    let sp = input.walk ? WALK : input.sprint ? SPRINT : mag < .65 ? WALK * mag / .65 : WALK + (JOG - WALK) * (mag - .65) / .35;
    if (input.crouch) sp *= .5;
    if (hol?.inHand && P.gunStat) sp *= P.gunStat.move;
    if (canAim) sp = Math.min(sp, ADS_SPEED);                         // aiming: a careful walk (no sprint while aiming)
    if (P.calmT > 0) { P.calmT -= dt; sp *= P.ground ? .22 : 1; }     // (0.44 the Refusal: he slows to almost nothing while he does it. Calm = power)
    if (P.kneelT > 0 || P.loading) sp = 0;
    if ((P.wardK ?? -1) >= 0) sp = Math.min(sp, JOG * .45);   // 0.56 holding the Almighty: he walks, steady, inside it
    if ((P.coilK ?? -1) >= 0) sp = Math.min(sp, JOG * (.6 - .3 * P.coilK));   // 0.56 coiled: weight sunk, a slow stalk forward
    if (P.stance) { const ml0 = Math.hypot(input.move.x, input.move.y) || 1, f0 = input.move.y / ml0, sx = Math.sign(input.move.x) * (Math.abs(input.move.x) / ml0 > .6 && mag > .4 ? 1 : 0);
      if (sx && sx !== P.sideWas) P.sideT = .30; P.sideWas = sx; P.sideT = Math.max(0, (P.sideT ?? 0) - dt);   // THE SIDESTEP: the first step to a side is a quick one (it is how you get off the line of a punch), then he walks round
      sp = Math.min(sp, f0 > 0 ? 1.6 + .8 * f0 * f0 : 1.6 + (sx && P.sideT > 0 ? 1.2 : 0)); if (f0 > 0 && sx && P.sideT > 0) sp = Math.min(2.8, sp + 1.2); }   // 0.104 squared up he steps, he doesn't run: as fast as feet that never cross can go (sprint or dash to cover ground)
    if (P.artOn) sp = 0;   // 0.105 the Lance: rooted from the first moment to the last
    if (P.actT > 0) sp = 0;   // 0.57 a melee move carries him itself (its lunge); the stick waits
    if (P.blocking) sp = Math.min(sp, JOG * .35);   // 0.57 guarding / charging: a slow step
    if (P.charging && P.chargeT > CHARGE.min && !P.rush) sp *= .25;               // (0.52 gathering a charged jump: rooted, a slow shuffle at most)                                         // (hero landing: hold the pose)
    const ml = Math.hypot(input.move.x, input.move.y) || 1, mvx = input.move.x / ml, mvy = input.move.y / ml;
    if (mvy < 0 && (P.aiming || (P.shotT ?? 9) < 1.5)) sp *= 1 - .3 * -mvy;   // (0.28: only back-pedalling is slower; a free run toward the camera is a run)
    let tx = (fwd.x * mvy + right.x * mvx) * sp * (mag > .02 ? 1 : 0), tz = (fwd.z * mvy + right.z * mvx) * sp * (mag > .02 ? 1 : 0);
    // 0.48 at the map edge (opt.bounds, Explore) the push into the edge is dropped: he stands, or slides along it, never runs on the spot
    if (opt.bounds) { const B = opt.bounds; if ((P.pos.x <= B.min + .02 && tx < 0) || (P.pos.x >= B.max - .02 && tx > 0)) tx = 0; if ((P.pos.z <= B.min + .02 && tz < 0) || (P.pos.z >= B.max - .02 && tz > 0)) tz = 0; }
    if (P.mode === 'walk' && P.rollT <= 0 && !P.rush && !(P.wallRun > 0)) {
      // ACCELERATION LIMIT: the velocity moves toward the target by at most a·dt, a depends on what you're doing
      const cs = Math.hypot(P.vx, P.vz), ts = Math.hypot(tx, tz), dot = cs > .1 && ts > .1 ? (P.vx * tx + P.vz * tz) / (cs * ts) : 1;
      let a = ts < cs - .05 ? BRAKE : cs < WALK ? ACC_START : cs < JOG - .2 ? ACC_RUN : ACC_SPRINT;
      if (dot < .3) a = TURN_BRAKE;                                    // sharp turn / reversal: plant and push off
      if (dot < .3 && cs > 3.5 && P.ground) P.pivotT = Math.max(P.pivotT ?? 0, .24);   // 0.48 and the body shows it: a planted pivot (style below)
      if (P.skidT > 0) a = Math.max(20, cs * 1.8);                     // (0.52: the hockey stop bites harder from Rush speed: ~1 s to a halt from 27 m/s)                                         // (0.46 the skid: a long slide down to a stop)
      if (P.sliding > .3) a = 3;                                       // (0.46 sliding down a face: the slope wins, you only steer a little)
      if (!P.ground) a *= .35;                                         // less control in the air
      if (!P.ground && ts < cs && (ts < .1 || dot > .6)) a = 1.5;      // 0.28: a leap keeps its momentum (no air brakes)
      const dx = tx - P.vx, dz = tz - P.vz, dl = Math.hypot(dx, dz), mx = a * dt;
      if (dl > mx) { P.vx += dx / dl * mx; P.vz += dz / dl * mx; } else { P.vx = tx; P.vz = tz; }
    }
    // 0.64 REACH IN (game/combat.js): a blow with somebody to land on carries him to the right distance by the frame it lands
    if (P.warp && P.actT > 0 && P.ground) { const W = P.warp, q = W.foe.ch.root.position, dx = q.x - P.pos.x, dz = q.z - P.pos.z, l = Math.hypot(dx, dz) || 1, T = scene.animationTimeScale ?? 1;
      if (W.foe.dead || W.foe.air) P.warp = null; else { const go = Math.max(-3, Math.min(W.max, (l - W.near) / Math.max(W.t, dt))) * T; P.vx = dx / l * go; P.vz = dz / l * go; W.t -= dt * T; if (W.t <= 0) W.t = .02; } }
    { const n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz) * dt / .25));   // sub-steps so a flash step can't tunnel through walls
      // 0.46 STEEP GROUND: on foot he can't walk up a face steeper than WALK_MAX (he stops at its foot and can climb it);
      // rushing he runs up anything below RUSH_MAX. Checked per sub-step against the land itself (boxes keep their own rules)
      P.steep = null;
      for (let i = 0; i < n; i++) { const ox = P.pos.x, oz = P.pos.z; P.pos.x += P.vx * dt / n; P.pos.z += P.vz * dt / n;
        if (P.ground && P.mode === 'walk' && !(P.rollT > 0)) { const g0 = world.groundAt(ox, oz), g1 = world.groundAt(P.pos.x, P.pos.z), run = Math.hypot(P.pos.x - ox, P.pos.z - oz);
          if (run > 1e-4 && (g1 - g0) / run > (P.rush ? RUSH_MAX : WALK_MAX) && g1 > P.pos.y + .05) { const l = run; P.steep = { nx: (ox - P.pos.x) / l, nz: (oz - P.pos.z) / l }; P.pos.x = ox; P.pos.z = oz;
            const into = -(P.vx * P.steep.nx + P.vz * P.steep.nz); if (into > 0) { P.vx += P.steep.nx * into; P.vz += P.steep.nz * into; } } }
        collide(); } }
    const fl = floorAt(P.pos.x, P.pos.z, P.pos.y);
    P.sinceGround = P.ground ? 0 : (P.sinceGround ?? 0) + dt;
    // jump: also allowed for 0.15 s after running off an edge or over a bump at speed (0.29.1: was 0.1 s) ("coyote time"; it feels fair, every platformer does it)
    if ((P.ground || P.wallRun > 0 || (P.sinceGround < .15 && P.vy <= .5 && !P.jumpedAir)) && P.jumpBuf > 0 && P.rollT <= 0 && P.mode === 'walk') {
      P.jumpSpeed = Math.hypot(P.vx, P.vz);
      // 0.29 SPRINT LEAP (Kyle Pittman, GDC 2016 'Building a Better Jump': design the jump by HEIGHT and DISTANCE, then
      // launch speed = sqrt(2 g h); speed-dependent height as in Mario / Mirror's Edge: the faster you run, the bigger the
      // jump). Standing ~1.2 m high; full sprint ~1.75 m high and ~7.5 m long (was ~1.2 m / 4.6 m).
      const runJ = Math.min(1, Math.max(0, (P.jumpSpeed - 3) / 3.8)), jh = P.rush ? RUSH.jumpH : P.wallRun > 0 ? 1.8 : 1.7 + .6 * runJ;   // 0.56 superhuman: a standing jump 1.7 m (was 1.2), running 2.3 (was 1.75), off a wall 1.8 (was 1.5)
      const ck = P.chargeK ?? 0, jh2 = ck > 0 ? jh + ((P.rush ? CHARGE.rushCeil : CHARGE.ceil) - jh) * ck : jh; P.chargeK = 0;   // (0.52 a charged jump: up to the ceiling)
      if (ck > .3) { P.jumpedBig = ck; P.shake = Math.max(P.shake ?? 0, .1 + .25 * ck); rushFx()?.crackle(.35, null, ck); P.signalBurst = Math.max(P.signalBurst ?? 0, ck); opt.sound?.('rush', ck); }
      P.jumpBuf = 0; P.vy = Math.sqrt(2 * G * (jh2 - .05)); P.ground = false; P.jumped = true; P.jumpedAir = true; input.crouch = false;
      P.dipV = (P.dipV ?? 0) - .9;   // 0.50 PUSH-OFF: the knees give and the body drives up through them (the dip spring springs back as he leaves the ground): weight, without a single frame of delay
      // RUNNING LEAP: a running jump drives forward too (+25% at a sprint), so it covers ground instead of floating up
      const boost = P.rush ? 1.04 : 1 + .25 * runJ; P.vx *= boost; P.vz *= boost;
      if (P.wallRun > 0) { P.vx += P.wrN.x * 6.5; P.vz += P.wrN.z * 6.5; P.wallRun = 0; P.wrJump = .35; P.shake = Math.max(P.shake ?? 0, .12); }   // (0.46 off the wall: out and up, keeping the run)
      P.leapK = Math.min(1, Math.max(0, (P.jumpSpeed - 2.2) / 2.2));
      // the leg already forward at take-off leads the leap
      const fw = { x: Math.sin(P.bodyYaw ?? P.yaw), z: Math.cos(P.bodyYaw ?? P.yaw) }, fl = ch.nodes['foot_l_' + ch.tag], fr = ch.nodes['foot_r_' + ch.tag];
      if (fl && fr) { const a = fl.getAbsolutePosition(), b = fr.getAbsolutePosition(); P.leapSide = ((b.x - a.x) * fw.x + (b.z - a.z) * fw.z) > 0 ? 1 : -1; } }
    if (P.ground && !P.jumped) { P.jumpedAir = false; P.leapK = 0; }
    if (flight.on) { }   // (0.85 game/flight.js owns his speed, up and down too)
    // 0.28 JUMP ARC (standard platformer feel): full gravity on the way up, a short hang near the top (60%), a faster
    // fall (130%): snappy and athletic instead of floaty. Same height as before (~1.2 m).
    else if (P.mode === 'swing' || P.mode === 'line') { }
    else if (P.mode !== 'climb' && P.mode !== 'wall') { P.vy -= G * (P.ground ? 1 : P.vy > 1.2 ? 1 : P.vy > -1.2 ? .6 : 1.3) * dt; P.vy = Math.max(P.vy, -40); }
    P.pos.y += P.vy * dt;
    if (P.mode === 'wall' || P.mode === 'swing' || P.mode === 'line') { }
    else if (P.pos.y <= fl && flight.on && flight.floats(fl, input)) { }   // (0.85 flying low: the Vanta holds him just over the ground)
    else if (P.pos.y <= fl) { P.touchV = -P.vy; if (fl - P.pos.y < STEP || P.vy < 0) { if (!P.ground) P.impact = Math.max(0, -P.vy); P.pos.y = fl; P.vy = 0; P.ground = true; } }
    else if (P.ground && P.vy <= 0 && P.pos.y - fl < .35 + Math.hypot(P.vx, P.vz) * dt * 1.5) { P.pos.y = fl; P.vy = 0; }   // stay glued when walking down a slope
    else if (P.pos.y > fl + .05) P.ground = false;

    // ---- TRAVERSAL (BotW / Fortnite): CLIMB any wall you push into, MANTLE over the top, GLIDE when you jump again in
    // the air. Climbing and gliding use STAMINA (the ring by the crosshair), which refills on the ground.
    let jumpEdge = input.jump && !P.prevJump; P.prevJump = input.jump;
    const wall = P.wall; P.wall = null;
    const hdg = P.rush ? { x: Math.sin(P.rushYaw), z: Math.cos(P.rushYaw) } : fwd, spd0 = Math.hypot(P.vx, P.vz);
    // 0.58: a box wall or a trunk is walked on now (wallwalk.js), not climbed; a roof edge at a walk takes him over onto the wall below
    if (opt.traversal) ww.try(wall, input, hdg, dt);
    if (P.mode === 'wall') ww.update(dt, input, right, jumpEdge); if (opt.traversal) { if (P.mode === 'swing' || P.mode === 'line') { swing.update(dt, input, fwd3(fwd), fwd3(right), jumpEdge); jumpEdge = false; P.jumpBuf = 0; } else swing.try(dt, input); }
    if (ch.state.F === 'M_Backflip' && (P.ground || P.mode !== 'walk' || flight.on || P.rush)) ch.clearFull();
    // 0.46 ROCK FACES: land too steep to walk up (P.steep, set while moving) is climbed like a wall: push into it with stamina,
    // or Rush into one too steep even to run. He goes up the face itself and steps off on top where it eases.
    if (P.mode === 'walk' && opt.traversal && P.steep && P.ground && (input.move.y > .5 || P.rush) && (P.stam > .05 || P.rush) && !(P.rollT > 0)) {
      if (P.rush) { P.rush = false; P.rushClimb = true; } else P.rushClimb = false;
      P.mode = 'climb'; P.climbWall = { terrain: true, nx: P.steep.nx, nz: P.steep.nz }; ch.full('Sprint_Loop', .55); }
    if (P.mode === 'climb' && P.climbWall.terrain) {
      const w = P.climbWall, gA = (x, z) => world.groundAt(x, z), e = .5;
      const gx = (gA(P.pos.x + e, P.pos.z) - gA(P.pos.x - e, P.pos.z)) / (2 * e), gz = (gA(P.pos.x, P.pos.z + e) - gA(P.pos.x, P.pos.z - e)) / (2 * e), g = Math.hypot(gx, gz);
      if (g > .05) { w.nx += (-gx / g - w.nx) * Math.min(1, dt * 8); w.nz += (-gz / g - w.nz) * Math.min(1, dt * 8); const l = Math.hypot(w.nx, w.nz) || 1; w.nx /= l; w.nz /= l; }
      const rc = P.rushClimb && input.rollHeld && P.rushE > 0;
      const up = rc ? 7 : input.move.y > .1 ? (input.sprint ? 3.8 : 2.4) : input.move.y < -.1 ? -2 : 0;
      if (rc) { P.rushE = Math.max(0, P.rushE - dt * RUSH.drain * 1.4); P.rushIdle = 0; } else P.stam -= dt * (up > 3 ? .14 : up ? .075 : .03);
      const run = up * dt / Math.sqrt(1 + g * g); P.pos.x -= w.nx * run; P.pos.z -= w.nz * run; P.pos.y = gA(P.pos.x, P.pos.z) + .04;
      P.vx = P.vz = P.vy = 0; P.ground = false;
      ch.full('Sprint_Loop', up === 0 ? .001 : up > 5 ? 1.5 : up > 3 ? 1 : .6);
      if (up > 0 && g < WALK_MAX - .15) { P.mode = 'walk'; ch.clearFull(); P.ground = true;   // over the top of the face
        if (P.rushClimb && input.rollHeld && P.rushE > RUSH.min) startRush(Math.atan2(-w.nx, -w.nz), true); P.rushClimb = false; }
      else if (jumpEdge) { P.mode = 'walk'; ch.clearFull(); P.vy = 6; P.vx = w.nx * 4; P.vz = w.nz * 4; }   // kick off the rock
      else if (P.stam <= 0 || input.crouchTap || (up < 0 && g < WALK_MAX)) { P.mode = 'walk'; ch.clearFull(); }   // out of stamina (he slides down), let go, or back at the foot
      if (P.mode !== 'climb' && P.rushClimb) { P.rushClimb = false; ch.gear?.dash(false); }
    }
    else if (P.mode === 'climb') {
      const w = P.climbWall; P.vx = -w.nx * 1.5; P.vz = -w.nz * 1.5;                  // press into the wall
      const rc = P.rushClimb && input.rollHeld && P.rushE > 0;   // 0.46 rush climb: up the wall at a run, on the Rush meter, not stamina
      const up = rc ? 7.5 : input.move.y > .1 ? (input.sprint ? 4.2 : 2.6) : input.move.y < -.1 ? -2 : 0;
      P.vy = up; if (rc) { P.rushE = Math.max(0, P.rushE - dt * RUSH.drain * 1.4); P.rushIdle = 0; } else P.stam -= dt * (up > 3 ? .16 : up ? .085 : .03); P.ground = false;
      if (up === 0) ch.full('Sprint_Loop', 0.001); else ch.full('Sprint_Loop', up > 5 ? 1.5 : up > 3 ? 1 : .6);
      if (P.pos.y > w.c.top - 1.0) { P.pos.y = w.c.top; P.pos.x -= w.nx * .9; P.pos.z -= w.nz * .9; P.vy = 0; P.mode = 'walk'; ch.clearFull(); P.ground = true;   // mantle
        if (P.rushClimb && input.rollHeld && P.rushE > RUSH.min) startRush(Math.atan2(-w.nx, -w.nz), true); P.rushClimb = false; }   // (0.46 over the top and straight on)
      else if (jumpEdge) { P.mode = 'walk'; ch.clearFull(); P.vy = 6; P.vx = w.nx * 4; P.vz = w.nz * 4; }   // kick off the wall
      else if (P.stam <= 0 || input.crouchTap || (P.pos.y <= floorAt(P.pos.x, P.pos.z, P.pos.y) + .01 && up < 0)) { P.mode = 'walk'; ch.clearFull(); }   // out of stamina, or let go
      if (P.mode === 'climb') P.wall = w;
      else if (P.rushClimb) { P.rushClimb = false; ch.gear?.dash(false); }   // (left the wall any other way: the smears stop)
    }
    // UNARMED: with nothing in either hand both palms push (world/palms.js), so he is faster. Boosting on without a shot, the gun goes away by itself
    P.handsFree = !(hol ? hol.inHand : ch.gear?.gun) && !P.aiming && (P.shotT ?? 9) > .5;
    P.boostT = (flight.on && flight.boost || P.rush) && !input.fire && !input.aim ? (P.boostT ?? 0) + dt : 0; if (P.boostT > PALMS.stow && hol?.inHand && hol.auto) hol.put();
    flight.sync(P.bodyYaw ?? P.yaw); flight.update(dt, input, { fwd, right, jumpEdge: opt.traversal && jumpEdge, wall, T: scene.animationTimeScale ?? 1, floor: (x, z, y) => Math.max(floorAt(x, z, y), opt.waterY ?? -1e9) });   // 0.85
    if (P.ground && P.mode === 'walk') P.stam = Math.min(1, P.stam + dt * .45);
    if (opt.inWater && !flight.on && P.pos.y < (opt.waterY ?? 0) + .4 && opt.inWater(P.pos.x, P.pos.z)) {   // (0.85 only when he is IN it: jumping or flying over the river used to be slowed too)
      P.vx *= 1 - dt * 3; P.vz *= 1 - dt * 3; }   // wading through the river slows you

    // ROLL: a quick dodge in the direction you're moving (or forward), with the full-body roll clip
    // FLASH STEP (0.15, Bleach's shunpo; replaces the roll; Q / RB / ROLL): gone in a blink, ~5 m in the direction
    // you're pushing (forward if none), afterimage smears behind, then a crouched brake pose. Works in the air too
    // (once per jump). 0.6 s cooldown. Movement and aim stay yours the whole time.
    P.flashCd = (P.flashCd ?? 0) - dt;
    if (P.rollBuf > 0 && P.rollT <= 0 && P.flashCd <= 0 && P.mode === 'walk' && (P.ground || !P.airDashed) && !(P.kneelT > 0) && !(P.actT > 0)) {
      P.rollBuf = 0;
      const mx = input.move.x || 0, my = (input.move.x || input.move.y) ? input.move.y : 1, l = Math.hypot(mx, my) || 1;
      let dx = (fwd.x * my + right.x * mx) / l, dz = (fwd.z * my + right.z * mx) / l;
      const V = P.rushE > FLASH.cost ? P.vanishTo?.(dx, dz, input.move) : null; P.vanish = V || null; if (V) { P.rushE -= FLASH.cost; P.rushIdle = 0; const l2 = Math.hypot(V.x - P.pos.x, V.z - P.pos.z) || .01; dx = (V.x - P.pos.x) / l2; dz = (V.z - P.pos.z) / l2; P.rollFull = Math.max(.05, l2 / FLASH.blink); } else P.rollFull = FLASH.t;
      P.rollT = P.rollFull; P.flashCd = FLASH.cd; P.rollV = { x: dx * FLASH.end, z: dz * FLASH.end }; P.dashYaw = Math.atan2(dx, dz); P.airDashed = !P.ground; { const fl = ch.nodes['foot_l_' + ch.tag], fr = ch.nodes['foot_r_' + ch.tag]; if (fl && fr) { const a = fl.getAbsolutePosition(), b = fr.getAbsolutePosition(); P.dashSide = (b.x - a.x) * dx + (b.z - a.z) * dz > 0 ? 1 : -1; } }   // (the leg in front leads)
      if (!P.ground) P.vy = Math.max(P.vy, 1.5);
      if (P.vanish || !P.ground) { ch.gear?.dash(true); P.shake = Math.max(P.shake ?? 0, .15); } if (P.vanish) { rushFx()?.crack(P.pos.add(new Vector3(0, .95, 0)), new Vector3(dx, 0, dz), .5); P.signalBurst = 1; opt.sound?.('rush', .8); }
      if (P.ground) { opt.sound?.('scuff', 1); ch.setStride?.(); P.dipV = (P.dipV ?? 0) - 1.1; if (!P.vanish) dust(); }   // (the push: the knees give, the back foot drives)
    }
    if (P.rollT > 0) { P.rollT -= dt;
      // 0.46 steerable: the blink bends toward where you push (or look), up to ~25 degrees over its 0.13 s
      { const ml2 = Math.hypot(input.move.x, input.move.y), w = ml2 > .2 && !P.vanish ? Math.atan2(fwd.x * mvy + right.x * mvx, fwd.z * mvy + right.z * mvx) : P.dashYaw, d = Math.atan2(Math.sin(w - P.dashYaw), Math.cos(w - P.dashYaw));
        P.dashYaw += Math.max(-3.5 * dt, Math.min(3.5 * dt, d)); const u = 1 - Math.max(0, P.rollT) / P.rollFull, sp0 = P.vanish ? FLASH.blink : !P.ground ? 34 - 16 * u : (FLASH.end + (FLASH.v - FLASH.end) * Math.pow(1 - u, 1.2)) * Math.min(1, .45 + u * P.rollFull / FLASH.rise); P.rollV.x = Math.sin(P.dashYaw) * sp0; P.rollV.z = Math.cos(P.dashYaw) * sp0; }
      P.vx = P.rollV.x; P.vz = P.rollV.z;
      if (P.rollT <= 0) {
        if (P.vanish) { const V = P.vanish; P.vanish = null; ch.gear?.dash(false); P.rollT = 0; P.brakeT = P.ground ? .16 : 0; P.vx *= .06; P.vz *= .06; V.done?.(); P.rushLatch = !!input.rollHeld; }
        else if (input.rollHeld && P.rushE > RUSH.min && P.mode === 'walk' && !P.aiming) startRush(P.dashYaw, false);   // still holding: the blink becomes the Rush, no stop in between
        else ch.gear?.dash(false); } }   // (0.110 he comes out of the step at a run, and it runs down by itself)
    if (P.ground) P.airDashed = false;
    if (P.brakeT > 0) P.brakeT -= dt;
    if (P.skidT > 0) { P.skidT -= dt; if (Math.hypot(P.vx, P.vz) < 1.1 || !P.ground || input.jump || input.rollHeld || Math.hypot(input.move.x, input.move.y) > .2) P.skidT = 0; }

    // ---- 0.46 SIGNAL RUSH (hold Q / RB / SLIDE). Tap = the flash step above; keep holding and the blink carries on as a run
    // at 15 m/s that you steer the whole time: the heading turns toward your stick (or, with no stick, where you look) at
    // RUSH.turn rad/s, so it carves arcs instead of snapping (Sonic / Spider-Man's swing logic: speed is kept, only the
    // direction is yours). A meter drains while you rush on the ground and refills 0.6 s after. Jump out of it and the
    // leap keeps the speed; land still holding and it carries on. Fire, aim or let go and he flows straight into a sprint.
    const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
    P.rushIdle = (P.rushIdle ?? 9) + dt;
    if (!input.rollHeld) P.rushLatch = false;
    if (!P.rush && input.rollHeld && !P.rushLatch && P.rollBuf > 0 && P.flashCd > 0 && P.rollT <= 0 && P.rushE > RUSH.min && P.mode === 'walk' && !(P.kneelT > 0) && !P.aiming && !(P.actT > 0)) {   // pressed again inside the blink's cooldown: straight into the Rush
      P.rollBuf = 0; const ml2 = Math.hypot(input.move.x, input.move.y); startRush(ml2 > .2 ? Math.atan2(fwd.x * mvy + right.x * mvx, fwd.z * mvy + right.z * mvx) : P.yaw); }
    if (P.launchK !== undefined) { const k = P.launchK, ml2 = Math.hypot(input.move.x, input.move.y), yaw = ml2 > .2 ? Math.atan2(fwd.x * mvy + right.x * mvx, fwd.z * mvy + right.z * mvx) : P.yaw; P.launchK = undefined;   // THE LOAD LETS GO
      startRush(yaw); P.rushV = SKATE.start[0] + (SKATE.start[1] - SKATE.start[0]) * k * (2 - k); P.launchT = SKATE.keep[0] + (SKATE.keep[1] - SKATE.keep[0]) * k; P.rushLong = SKATE.late + SKATE.over * .35 * k; P.bodyYaw = yaw; P.dipV = (P.dipV ?? 0) - 1.4; dust();
      P.shake = Math.max(P.shake ?? 0, .14 + .3 * k); P.pushFov = .4 + .6 * k; P.signalBurst = 1; opt.sound?.('chain', .5 + .5 * k); rushFx()?.crack(P.pos.add(new Vector3(0, .8, 0)), new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), .4 + .6 * k); if (k > .45) cracks.add(P.pos, .35 + .65 * k); }
    const push2 = Math.hypot(input.move.x, input.move.y), held = input.rollHeld || (P.launchT = Math.max(0, (P.launchT ?? 0) - dt)) > 0, cruising = P.rush && !held && push2 > .3 && P.rushV > SPRINT * 1.05 && !input.crouch;   // 0.110 let go of the button and keep pushing: he keeps the speed he has
    if (cruising && !P.cruiseV) P.cruiseV = P.rushV; else if (!cruising) P.cruiseV = 0; if (cruising && push2 < .85) P.cruiseV = Math.max(SPRINT, Math.min(P.cruiseV, P.cruiseV - 22 * (.85 - push2) * dt * 2));   // (ease the stick back and he eases off)
    if (P.rush && (!held && !cruising || P.rushE <= 0 || P.mode !== 'walk' || P.kneelT > 0 || input.aim || input.fire || P.actT > 0)) endRush();
    if (P.rush) {
      const ml2 = Math.hypot(input.move.x, input.move.y), want = ml2 > .2 ? Math.atan2(fwd.x * mvy + right.x * mvx, fwd.z * mvy + right.z * mvx) : P.yaw;
      const d = wrapA(want - P.rushYaw), rate = (P.ground ? RUSH.turn : RUSH.airTurn) * (Math.abs(d) > 2.2 ? 1.8 : 1) * dt, step = Math.max(-rate, Math.min(rate, d));
      P.rushYaw = wrapA(P.rushYaw + step); P.rushTurn = step / Math.max(dt, 1e-3);
      if (P.ground) {   // a hard turn costs some speed (you feel the carve), a straight line gets it back
        const pf = P.handsFree ? PALMS.free : null, hard = Math.max(0, Math.abs(d) - .5); P.rushLong = Math.max(0, (P.rushLong ?? 0) + dt * (1 - Math.min(1, hard * 1.5) * (1 + SKATE.lose)));
        const v = Math.max(P.launchT > 0 && P.rushV > RUSH.speed ? P.rushV - dt * 9 : 0, P.cruiseV || topOf(RUSH.speed * (pf?.dash ?? 1), P.rushLong)) * (1 - .28 * Math.min(1, Math.abs(d) / 2.4)) * (P.steep ? .8 : 1), k = P.rushV / RUSH.speed;
        P.rushV = v < P.rushV ? v + (P.rushV - v) * Math.exp(-dt / .18) : Math.min(v, P.rushV + dt * (RUSH.speed - RUSH.from) / RUSH.build * (pf?.build ?? 1) * (1.3 - .6 * k)); P.rushE = Math.max(0, P.rushE - dt * RUSH.drain * (P.cruiseV ? RUSH.cruise : 1) * (1 - SKATE.save * built(P.rushLong)));
        P.vx = Math.sin(P.rushYaw) * P.rushV; P.vz = Math.cos(P.rushYaw) * P.rushV;
      } else { const h = Math.hypot(P.vx, P.vz); P.vx = Math.sin(P.rushYaw) * h; P.vz = Math.cos(P.rushYaw) * h; }
      P.rushIdle = 0;
    } else { P.rushTurn = 0; P.rushLong = 0; if (P.rushIdle > RUSH.refillWait) P.rushE = Math.min(1, P.rushE + dt * RUSH.refill); }
    P.worldSlow = (P.worldSlow ?? 1) + ((P.rush && P.ground ? timeForOthers(P.rushV) : 1) - (P.worldSlow ?? 1)) * (1 - Math.exp(-dt / .18));   // (the others' share of time: game/spellfx.js hands it out)
    P.rushK = (P.rushK ?? 0) + ((P.rush ? 1 : 0) - (P.rushK ?? 0)) * (1 - Math.exp(-dt / (P.rush ? .06 : .16)));

    // ---- 0.46 SPEED VAULT (Mirror's Edge, Dying Light, Fortnite's mantle at a run): at speed, anything up to chest height
    // in front of him is vaulted without slowing: a hop over, a hand on it, the legs tucked to one side
    P.vaultT = Math.max(0, (P.vaultT ?? 0) - dt);
    { const w = wall, sp = Math.hypot(P.vx, P.vz);
      if (w && P.ground && P.mode === 'walk' && sp > 4.5 && !(P.vaultT > 0) && !(P.rollT > 0)) { const h = w.c.top - P.pos.y, into = -(P.vx * w.nx + P.vz * w.nz) / sp;
        if (h > STEP && h <= VAULT_MAX && into > .5) { P.vy = Math.sqrt(2 * G * (h + .35)); P.ground = false; P.vaultT = .42; P.jumpedAir = true; P.vaultSide = (P.vaultSide ?? 1) * -1;
          const k = Math.max(sp, 6.5) / sp; P.vx *= k; P.vz *= k; P.shake = Math.max(P.shake ?? 0, .06); } } }

    // ---- 0.46 WALL RUN (Titanfall 2, Mirror's Edge): in the air beside a wall at speed, running along it: he runs on the wall
    // for up to 1.1 s, falling slowly, body tilted off it; jump kicks him out and up. Leaving the wall or slowing ends it.
    P.wrJump = Math.max(0, (P.wrJump ?? 0) - dt);
    if (P.wallRun > 0) {
      P.wallRun -= dt; const sp = Math.hypot(P.vx, P.vz);
      const along = { x: -P.wrN.z * P.wrDir, z: P.wrN.x * P.wrDir }, v = Math.min(18, Math.max(sp, P.rush ? RUSH.speed * .9 : 7.5));   // (0.52: capped: walls are short, 40 m/s along one is gone in a blink)
      P.vx = along.x * v - P.wrN.x * 1.2; P.vz = along.z * v - P.wrN.z * 1.2;      // (a little into the wall, to keep touching it)
      P.vy = Math.max(P.vy, -1.2 + 2.4 * Math.max(0, P.wallRun - .5)); if (P.rush) P.rushE = Math.max(0, P.rushE - dt * RUSH.drain * .5);
      if (!wall || P.ground || P.mode !== 'walk' || P.wallRun <= 0 || (input.move.y < -.3)) { P.wallRun = 0; P.vx += P.wrN.x * 1.5; P.vz += P.wrN.z * 1.5; }
    } else if (opt.traversal && !wall && !P.ground && P.mode === 'walk' && !(P.rollT > 0) && !(P.vaultT > 0) && !(P.knocked > 0) && P.air > .06 && P.vy > -6 && (input.jump || P.jumpedAir && P.air < .7) && Math.hypot(input.move.x, input.move.y) > .4 && Math.hypot(P.vx, P.vz) > 5.5 && P.pos.y - floorAt(P.pos.x, P.pos.z, P.pos.y) > .35
      && ww.k < .05 && (w => w && ww.run(w, right))(ww.beside())) { P.airDashed = false; }   // (a jump beside a wall: his near hand finds it)
    else if (opt.traversal !== false && wall && !P.ground && P.mode === 'walk' && !(P.wrJump > 0) && !(P.rollT > 0) && !(P.vaultT > 0)) {
      const w = wall, sp = Math.hypot(P.vx, P.vz), par = sp > 1e-3 ? Math.abs(P.vx * w.nx + P.vz * w.nz) / sp : 1, h = P.pos.y - floorAt(P.pos.x, P.pos.z, P.pos.y);
      if (sp > 6 && par < .55 && h > .5 && w.c.top > P.pos.y + 1.6) { P.wallRun = 1.1; P.wrN = { x: w.nx, z: w.nz }; P.wrDir = Math.sign(-P.vx * w.nz + P.vz * w.nx) || 1; P.wrSide = P.wrDir; if (opt.traversal && ww.run(w, right)) { P.wallRun = 0; P.airDashed = false; } else { P.vy = Math.max(P.vy, 2.2); P.airDashed = false; } }
    }

    // ---- 0.46 STEEP SLOPES: standing on ground too steep to stand on, he slides down it (feet first, a hand trailing)
    // instead of hanging on a cliff. Rushing he runs it instead. Checked on the land's own slope under him.
    if (P.ground && P.mode === 'walk' && !P.rush && !(P.rollT > 0)) {
      const e = .6, gx = (world.groundAt(P.pos.x + e, P.pos.z) - world.groundAt(P.pos.x - e, P.pos.z)) / (2 * e), gz = (world.groundAt(P.pos.x, P.pos.z + e) - world.groundAt(P.pos.x, P.pos.z - e)) / (2 * e), g = Math.hypot(gx, gz);
      const ix = fwd.x * mvy + right.x * mvx, iz = fwd.z * mvy + right.z * mvx, push = Math.hypot(input.move.x, input.move.y) > .4 ? (ix * gx + iz * gz) / g : 0;
      if (g > WALK_MAX + .25 && opt.traversal && push > .5 && P.stam > .05) { P.mode = 'climb'; P.rushClimb = false; P.climbWall = { terrain: true, nx: -gx / g, nz: -gz / g }; P.sliding = 0; ch.full('Sprint_Loop', .55); }   // (pushing up the face while sliding: grab it and climb)
      else if (g > WALK_MAX + .25 && P.pos.y - world.groundAt(P.pos.x, P.pos.z) < .2) { P.sliding = Math.min(1, (P.sliding ?? 0) + dt * 6); const a = 16 * Math.min(1, (g - WALK_MAX) / 1.2); P.vx -= gx / g * a * dt; P.vz -= gz / g * a * dt; }
      else P.sliding = Math.max(0, (P.sliding ?? 0) - dt * 5);
    } else P.sliding = Math.max(0, (P.sliding ?? 0) - dt * 5);

    // ---- BODY (0.13). Three parts: where the BODY faces, how it LEANS, and which LEG clips play.
    const speed = Math.hypot(P.vx, P.vz), st = ch.state, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    // 1. Facing. Moving: the legs point where you move (up to 75 degrees off your aim); backwards = backpedal.
    //    Standing still: the FEET STAY PLANTED and only the torso turns with your aim, up to ~60 degrees; past that the
    //    body steps round to catch up (like real people and every modern third-person game). No more ice-skating spins.
    // 0.28 FREE RUN vs COMBAT (Uncharted / Fortnite / Gears; Epic's orientation warping in Lyra): just running, the hero
    // turns and runs where you go (the camera is free). Aiming, or within 1.5 s of a shot, he strafes: the body stays
    // on the aim, the legs turn toward the move at most ~60 deg and the rest of the twist goes up the spine; past ~115
    // deg he back-pedals. (Before: always strafing, legs up to 75 deg one way and the chest 72 back: a corkscrew.)
    const combat = P.fps?.k > .5 || !!P.aiming || (P.shotT ?? 9) < 1.5 || P.mode !== 'walk' || (P.coilK ?? -1) >= 0 || (P.strikeT ?? 0) > 0 || (P.hookT ?? 0) > 0 || P.actT > 0 || !!P.blocking || !!P.lockOn;   // (0.56 coiled or striking: square to the crosshair, the strike goes where you look)
    P.combatK = (P.combatK ?? 0) + ((combat ? 1 : 0) - (P.combatK ?? 0)) * (1 - Math.exp(-dt / .12));
    let dir = 1, legOff = 0;
    if (speed > .6) { const lx = P.vx * right.x + P.vz * right.z, ly = P.vx * fwd.x + P.vz * fwd.z; let a = Math.atan2(lx, ly);
      if (combat) {
        P.back = Math.abs(a) > (P.back ? 1.75 : 2.05);              // backpedal, with a dead zone so it doesn't flicker on diagonals
        if (P.back) { dir = -1; a = a - Math.sign(a) * Math.PI; } legOff = Math.max(-1.05, Math.min(1.05, a));
      } else { P.back = false; legOff = a; } }
    else if (!combat && P.bodyYaw !== undefined) legOff = wrap(P.bodyYaw - P.yaw);   // stopping from a free run: stay facing the way he ran
    if (P.bodyYaw === undefined) P.bodyYaw = P.yaw;
    let turnStep = 0; const tn = P.turn || (P.turn = new Turner()), y0 = P.bodyYaw; if (tn.on && Math.abs(wrap(P.bodyYaw - tn.hips.a)) > .02) tn.set(P.bodyYaw);   /* (put there from outside: a respawn, a test, a match's correction) */    // 0.94 head, chest and hips each on their own spring (world/turn.js)
    const eyes = !combat && Math.hypot(input.move.x, input.move.y) > .2 ? P.yaw + Math.atan2(input.move.x, input.move.y) : speed > .6 ? P.yaw + legOff : P.bodyYaw;   // where he means to go
    const onPurpose = Math.hypot(input.move.x, input.move.y) > .2;
    const turning = P.ground && !combat && onPurpose && tn.pushT > 0;   // in the middle of a hard turn he passes through standing still: for the body that is not standing
    let owned = true;                                                // (something else sets his facing: the springs only follow along)
    if (P.bonkT > 0) P.bonkT -= dt;   // (0.92 staggering back from something: he still faces it)
    else if (P.mode === 'climb') P.bodyYaw = Math.atan2(-P.climbWall.nx, -P.climbWall.nz);
    else if (flight.on) { P.bodyYaw = flight.yaw; P.turning = false; }   // 0.85
    else if (P.mode === 'wall') P.bodyYaw = ww.yaw;   // (0.58 held as it was when he stepped on: the body's turn onto the wall starts from there, never a spin)
    else if (P.rollT > 0) P.bodyYaw = P.dashYaw;                     // flash step: the body points down the dash
    else if (P.rush) P.bodyYaw = P.rushYaw;                          // 0.46 the Rush: the body is the heading (it already turns smoothly)
    else if ((P.coilK ?? -1) >= 0 || (P.strikeT ?? 0) > 0 || P.actT > 0 || P.blocking || P.stance) { const at = P.actT > 0 && P.lastFoe && !P.lastFoe.dead ? P.lastFoe.ch.root.position : null, d = wrap((at ? Math.atan2(at.x - P.pos.x, at.z - P.pos.z) : P.yaw) - P.bodyYaw), rate = (at ? 20 : 14) * dt;   // (0.64 a blow squares up to whoever it is for)
      P.bodyYaw += Math.max(-rate, Math.min(rate, d)); }   // 0.56 loaded or striking: he squares up to the crosshair, quickly but never a snap
    else if (speed > .6 || !P.ground || turning) { owned = false;
      const free = P.ground && !combat && onPurpose, plant = free && speed > .6 ? tn.plant(P.yaw + legOff, eyes, speed, dt) : null; if (!free) tn.pushT = 0;   // a hard turn: side-on while he brakes, then push off through the rest (world/turn.js)
      P.bodyYaw = tn.to(plant ?? (speed > .6 ? P.yaw + legOff : eyes), P.ground ? (combat ? TURN.aim : plant !== null ? TURN.plant.half : tn.pushT > 0 ? TURN.plant.push : TURN.hips) : TURN.air, dt, 1 - P.combatK, eyes); P.turning = false; tn.lateT = 0;
      const pk = plant !== null ? tn.deep : 0; P.plantW = (P.plantW ?? 0) + (pk - (P.plantW ?? 0)) * (1 - Math.exp(-dt / (pk ? .035 : .085))); if (ch.feet) ch.feet.plant = P.plantW > .01 ? { k: P.plantW, x: tn.gx, z: tn.gz } : null; }
    else {
      const d = wrap(P.yaw - P.bodyYaw); if (tn.tooFar(d, dt)) P.turning = true;      // the feet stay where they are until he has looked far enough round, or long enough
      P.plantW = 0; if (ch.feet) ch.feet.plant = null;
      if (P.turning) { owned = false; P.bodyYaw = tn.to(P.yaw, TURN.spot, dt, 0); turnStep = 1.2; if (Math.abs(d) < .07 && Math.abs(tn.hips.v) < .5) P.turning = false; }
      else { owned = false; P.bodyYaw = tn.to(tn.on ? tn.hips.a : P.bodyYaw, TURN.hips, dt, 1 - P.combatK, eyes); }   // (slowing to nothing: the hips stay, chest and head come to rest over them, or are already on their way to where he goes next)
    }
    if (owned) tn.carry(P.bodyYaw, dt); else if (P.bodyYaw !== y0 && !Number.isFinite(P.bodyYaw)) P.bodyYaw = y0;
    P.bodyYaw = wrap(P.bodyYaw); P.legOff = wrap(P.bodyYaw - P.yaw);
    ch.root.position.copyFrom(P.pos); ch.root.rotation.y = P.bodyYaw + FACE;
    // torso turns back to the aim in combat (at most ~60 deg, shared over the three spine bones); free running: none,
    // he faces where he runs. Standing still the planted-feet turn (above) still applies, combat or not.
    const twMax = P.ground && speed < .6 && !turning ? 1.25 : 1.05 * (P.combatK ?? 0);
    // (0.28 at rest: the head turns first and the chest only part of the way: people look with the eyes and head, the
    //  torso follows; the head does the rest in style.js)
    st.twist = Math.max(-twMax, Math.min(twMax, -P.legOff * (1 - .45 * (ch.style?.restW ?? 0)))) + (P.ground || P.air < .2 ? tn.waist : 0);   // (0.94 + on the run the chest goes into the turn before the hips)
    st.pitch = P.pitch / 1.1;
    if (P.mode === 'wall' && ww.n) { const lk = cam.getDirection(Vector3.Forward()); st.pitch = -Math.asin(Math.max(-1, Math.min(1, Vector3.Dot(lk, ww.n)))) / 1.1; }   // (0.69 on a wall 'up' is out from it)

    // 2. Lean: into speed-ups (forward), against braking (back), into turns (sideways), from the real acceleration.
    //    Plus a knee DIP when you land, deeper the harder you land. Small angles: it reads as weight, not as a wobble.
    const ax = (P.vx - (P.pvx ?? P.vx)) / Math.max(dt, 1e-3), az = (P.vz - (P.pvz ?? P.vz)) / Math.max(dt, 1e-3); P.pvx = P.vx; P.pvz = P.vz;
    const bf = { x: Math.sin(P.bodyYaw), z: Math.cos(P.bodyYaw) }, aF = (ax * bf.x + az * bf.z) * dir, aR = ax * bf.z - az * bf.x;
    const blink = P.rollT > 0 && (!!P.vanish || !P.ground);
    const onFoot = P.ground && P.mode === 'walk' && !blink;
    const bankMax = P.rush ? .3 : .16 + (TURN.plant.bank - .16) * (P.plantW ?? 0);   // (0.48: .12 -> .16, ~9 deg: he leans into a hard turn like he means it)   // (0.46: carving a Rush turn he banks into it like a skier; the turn's real pull decides how far)
    const wt = P.weight || (P.weight = new Weight());
    // 0.124 STANDING TO SHOOT: he used to stand bolt upright with a rifle at his shoulder. Now one foot goes ahead, the knees give, and the chest leans in behind the gun (WEIGHT.gun). Not in first person: the view stays where it is
    wt.gunUp = onFoot && !(P.fps?.k > .5) && !P.rush && !(P.kneelT > 0) && Math.hypot(P.vx, P.vz) < .8 && !!ch.gear && (!ch.holster || ch.holster.inHand) && (P.aiming || P.shotT < 1.5);
    wt.update(dt, aF * dir, aR, onFoot && !(P.kneelT > 0) && !(P.actT > 0) ? 1 : 0, P.aiming ? 1 : 0, powerDrive()); if (ch.feet) ch.feet.weight = wt;   // 0.95 (world/weight.js)
    if (ch.stride) { ch.stride.v = speed; ch.stride.on = P.ground && P.mode === 'walk' && !P.rush && !(P.loadE > .2); ch.stride.push = wt.push * wt.k; ch.stride.brake = wt.brake * wt.k; }   // 0.110 (world/gait.js)
    const leanF = onFoot ? Math.max(-.1, Math.min(.12, aF * .012 + (speed > 5.4 ? .05 : 0))) : 0, leanS = onFoot ? Math.max(-bankMax, Math.min(bankMax, aR * (P.rush ? .006 : .01))) : 0;
    P.leanF = (P.leanF ?? 0) + (leanF - (P.leanF ?? 0)) * (1 - Math.exp(-dt / .12));
    P.leanS = (P.leanS ?? 0) + (leanS - (P.leanS ?? 0)) * (1 - Math.exp(-dt / .12));
    // 0.21 LEAN FROM THE ANKLES, not the waist: the whole body tilts as one line (the body pivots at the feet), so the
    // back stays straight. A little at a run, a bit more at a sprint, more while speeding up (sprint studies: the lean
    // of acceleration rises back to near-upright as top speed builds). The style layer keeps the trunk in line with it.
    const leanWant = onFoot && dir > 0 && !P.rush ? Math.min(.1, Math.max(0, speed - 1.5) * .019) + Math.max(-.06, Math.min(.12, aF * .011)) : 0;
    P.bodyLean = (P.bodyLean ?? 0) + (leanWant - (P.bodyLean ?? 0)) * (1 - Math.exp(-dt / .14));
    // 0.46 WALL RUN tilt: feet on the wall, head away from it (the body pivots at the feet), eased in and out
    P.wrK = (P.wrK ?? 0) + ((P.wallRun > 0 ? 1 : 0) - (P.wrK ?? 0)) * (1 - Math.exp(-dt / .08));
    ch.root.rotation.x = 0; ch.root.rotation.z = P.leanS * .6 + (P.wrSide ?? 1) * WR_TILT * P.wrK;     // (0.26: the forward lean now comes from the pelvis up, as one mass: style.js)
    // HERO LANDING (0.14): a long fall lands on one knee, a held key pose for a beat, then he rises (anime / Marvel
    // games). Only from real falls and not at a sprint, so normal jumps never stop you. Jump or roll cancels it.
    if (P.impact > 11 && speed < 6 && P.mode === 'walk' && ch.pose) { if (ch.whole) ch.play('Fly_Land', 0, 1.2); else ch.pose('Fixing_Kneeling', KNEEL); P.kneelT = .75; P.shake = .5; dust(); opt.sound?.('fall', .9); }
    if (P.kneelT > 0) { P.kneelT -= dt; P.vx *= Math.max(0, 1 - dt * 14); P.vz *= Math.max(0, 1 - dt * 14);
      if (P.kneelT <= 0 || input.jump || input.roll) { P.kneelT = 0; P.crash = false; ch.clearFull(); } }
    if (P.knocked > 0) { P.knocked -= dt; if (P.knocked <= 0 && (P.ground || P.mode !== 'walk')) { P.knocked = 0; if (P.ground) opt.sound?.('fall', .9); if (ch.state.F === 'Hit_Knockback') ch.clearFull(); } else if (P.knocked <= 0) P.knocked = 1e-3; }   // (0.47 down again: the thrown pose lets go)
    // 0.59 LANDING = ENERGY. The knees must stop the fall: a fall at v m/s, stopped over the legs' give, needs v^2 / (2 a) of compression,
    // a = what a body can take through the legs (~4 g). The spring is kicked so its peak lands on that depth (the damped spring peaks at ~0.6 x kick / omega, omega = 12.6 rad/s, so the kick is want x 21).
    if (P.impact > 7 && P.impact < 17 && Math.hypot(P.vx, P.vz) > 3 && !P.rush) ch.limbs?.human?.slip();   // 0.92 now and then a landing on the run catches his foot
    if (P.impact > 4 && speed > 3 && !P.rush) P.weight?.land(P.impact);   // 0.97 landing on the run: the hips sink over the front foot and the run takes him on
    if (P.impact) { const want = Math.min(.18, P.impact * P.impact / (2 * 40)); P.dipV = (P.dipV ?? 0) - Math.min(4.5, want * 21); P.impact = 0; }
    P.dip = (P.dip ?? 0) + (P.dipV ?? 0) * dt; P.dipV = (P.dipV ?? 0) + (-P.dip * 160 - (P.dipV ?? 0) * 18) * dt;    // a damped spring
    P.dip = Math.max(-.18, Math.min(.05, P.dip));
    // 0.46 FEET OVER THE GROUND at speed: the foot IK is off while he rushes (it would stretch his stride to 15 m/s), so over rolling
    // ground a reaching foot could dip into a rise ahead. Read last frame's feet and lift the body just enough that the lower ankle
    // stays over the land. (Rises in a snap, settles slowly: you never see it work.)
    { let need = 0; if ((blink || P.brakeT > 0) && !(P.skidT > 0) && P.ground)   /* (0.110 running, his feet are on the real ground: world/feet.js) */
      for (const s of ['l', 'r']) { const f = ch.nodes['foot_' + s + '_' + ch.tag]; if (!f) continue; const a = f.getAbsolutePosition(), y0 = a.y - (P.lastRootY ?? P.pos.y) + P.pos.y;
        need = Math.max(need, .1 - (y0 - Math.max(world.groundAt(a.x, a.z), opt.waterY ?? -1e9))); }
      P.footLift = (P.footLift ?? 0) + (Math.min(.3, need) - (P.footLift ?? 0)) * (1 - Math.exp(-dt / (need > (P.footLift ?? 0) ? .03 : .12))); }
    // 0.48 STEP-UP SMOOTHING (body only, never the physics): when the ground under him jumps up in one frame (a Rush starting in
    // the river lifts him from the riverbed onto the water at once, ~0.5-0.7 m; a kerb at a run), the body rises over ~0.1 s instead of popping
    { const dy = P.pos.y - (P.prevY ?? P.pos.y); P.prevY = P.pos.y;
      if (P.ground && (P.wasGround ?? true) && Math.abs(dy) > Math.max(.06, speed * dt * .45) && dy < 1.5 && dy > -.5 && !(P.rush && (P.rushK ?? 0) > .9)) P.snapY = (P.snapY ?? 0) - dy;   // (0.53: not mid-Rush: at 45 m/s up a hillside the ground rises 0.2+ m every frame, and smoothing each rise left his body sunk in the hill)
      P.wasGround = P.ground; { const y = 2 * Math.LN2 / .06, e = Math.exp(-y * dt), x = P.snapY ?? 0, j = (P.snapV ?? 0) + x * y; P.snapY = e * (x + j * dt); P.snapV = e * ((P.snapV ?? 0) - j * y * dt); if (Math.abs(P.snapY) + Math.abs(P.snapV) * .02 < 1e-3) P.snapY = P.snapV = 0; } }   // (0.107: any step or kerb faster than a slope he could run up, up or down; and it starts softly: a spring)
    ch.root.position.y += P.dip + P.footLift + P.snapY; P.lastRootY = ch.root.position.y;   // (0.46 rushing he skims: the feet barely touch, the lightning carries him)
    if (P.wrK > .01 && P.wrN) { ch.root.position.x -= P.wrN.x * .22 * P.wrK; ch.root.position.z -= P.wrN.z * .22 * P.wrK; }
    flight.pose(ch, dt);   // 0.85 pitched down his path, banked into the turn, about his hips
    tumble.pose(ch); ww.pose(ch, dt); swing.pose(ch, dt); swing.ropes(dt);   // 0.58 the body onto the wall and back

    // 3. Legs.
    const airRush = P.rush && !P.ground;   // 0.110 only these are held poses now: the step and the dash on the ground are RUN (world/gait.js)
    const crouch = (input.crouch || (P.charging && P.chargeT > CHARGE.min && !P.rush)) && P.ground;   // (0.56 the coil sinks him in the limbs layer, not with the crouch clip: the crouch walk read as sneaking)   // (0.52: a charging jump sinks into a crouch)
    // in the air: only show the jump pose for a real jump or a real fall, not for a kerb or a bump (0.13)
    const airPose = !P.ground && (P.jumped || P.vy > .5 || P.sinceGround > .16);
    if (P.jumped) {
      // a RUNNING jump goes straight into the air pose (the standing jump's crouch-and-spring is what made it a "leap");
      // a standing jump plays its short spring, a little faster so the feet leave the ground with the body
      // 0.28 NINJA JUMP (Universal Animation Library 2): a standing jump springs straight into the ninja tuck; a running
      // jump leaps (stock air pose + the leap key pose, style.js) and pulls into the tuck over the top of the arc
      // (standing: the ninja spring, from just after its crouch: the push-off, legs snapping up into the tuck)
      if ((P.jumpSpeed ?? 0) > 2.2) ch.lower('Jump_Loop'); else ch.lower('NinjaJump_Start', 1.3, .05);
      P.jumped = false;
    }
    const hgt = P.pos.y - fl;
    if (flight.on) { P.air += dt; ch.lower('Fly_Hover'); st.fallL = 'Fly_Hover';   // 0.85 the flight clips, mixed by what he is doing; with the gun up only the legs hang, the arms aim
      if (flight.stand) { if (st.F === 'fly') ch.clearFull(); } else if (!st.F || st.F === 'fly') ch.fly(flight.w); }
    else if (P.mode === 'swing') { ch.lower('Jump_Loop'); st.fallL = 'Jump_Loop'; P.air = .3; }
    else if (P.mode === 'line') { ch.loco(Math.min(P.lineV ?? 0, 9.5), 1, false); st.fallL = 'loco'; P.air = 0; }
    else if (P.mode === 'wall') { ch.loco(Math.min(ww.speed ?? 0, 9.5), 1, false); st.fallL = 'loco'; P.air = 0; }   // (0.58 on the wall he walks and runs, the ground clips)
    else if (!P.ground && P.wrK > .5) { ch.loco(Math.min(speed, 9.5), 1, false); st.fallL = 'loco'; P.air += dt; }   // (0.46 on the wall his legs RUN: a full stride, along the wall)
    else if (!P.ground) {
      if (airPose && st.L !== 'NinjaJump_Land' && !(st.L === 'NinjaJump_Start' && P.air < .3)) ch.lower(((P.leapK ?? 0) > .3 && P.vy > .5) || P.rush || P.wallRun > 0 || P.vaultT > 0 ? 'Jump_Loop' : 'NinjaJump_Idle_Loop');   // (0.46: a Rush leap stays a long bound, never the tuck: at 15 m/s it lands running)
      // the landing clip starts ~0.1 s before touchdown (its first frame IS the tuck): legs open and reach for the
      // ground, then it absorbs, deep, and rises. Only when coming down slowly enough to stop; at a run he lands running.
      if (P.vy < -2 && hgt < -P.vy * .08 && P.air > .3 && speed < 3) ch.lower('NinjaJump_Land', 1.5, .06);
      P.air += dt; }
    if (!flight.on && P.mode !== 'swing' && P.mode !== 'line' && (P.ground || !airPose)) {
      // landing: moving = flow straight back into the stride (the dip does the work); a drop standing still = land clip
      if (P.ground && P.air > .3 && speed < 3 && st.L !== 'NinjaJump_Land') ch.lower('NinjaJump_Land', 1.5, .15);
      if (P.ground) P.air = 0;
      // one smooth blend of idle / walk / jog / sprint by real speed, feet kept in step (chars.js GAIT); turning on
      // the spot plays a few slow steps
      const ls = Math.max(speed, turnStep);   // (0.52 rushing his legs stop running: he RIDES the Signal in a surfer's stance, world/surf.js)   // (0.46 rushing: the legs run at a sprinter's top cadence; the rest is the Signal carrying him)
      P.lspeed = (P.lspeed ?? 0) + (ls - (P.lspeed ?? 0)) * (1 - Math.exp(-dt / .06));
      if (P.sliding > .3 && P.ground) ch.lowerPose('Fixing_Kneeling', KNEEL);   // (0.52: the Rush's skid stop is no longer on one knee: he carves to a stop in his surf stance, world/surf.js)
      else if (P.skidT > 0 && P.ground) ch.loco(0, 1, false);   // (0.46 sliding down a steep slope: one knee down, the other leg out front)
      else if (st.L !== 'NinjaJump_Land' || speed > 1) ch.loco(P.lspeed, dir, crouch);
      st.fallL = 'loco';
    }
    // FEET (0.19, world/feet.js): planted feet stay put, strides match the real speed. Only on the ground, walking
    // about; off (eased out) in the air, dashing, sliding, kneeling, climbing and gliding
    if (ch.feet) { ch.feet.groundAt = world.groundAt; ch.feet.on = P.ground && P.mode === 'walk' && !blink && !(P.kneelT > 0) && !(P.sliding > .3) && !(P.vaultT > 0) && !(P.skidT > 0) && !P.rush && !(P.loadE > .2); ch.feet.v = speed; }
    // 0.21 GUN AT REST: not firing for 1.5 s -> the gun comes down (carried by his side, muzzle low; at a run it swings
    // with the stride). Firing snaps it up at once (the shot itself never waits). Crouched, sprinting (tac sprint),
    // climbing or gliding keep their own arms.
    P.shotT = (P.shotT ?? 9) + dt;
    const special = blink || P.kneelT > 0 || (P.mode !== 'walk' && !onWall && !flight.stand) || airRush || P.skidT > 0 || P.wallRun > 0 || P.vaultT > 0 || P.sliding > .3;
    const fpg = P.fps?.k > .5 && (!hol || hol.inHand);   // 0.69 first person with the gun in hand: it stays up in view (game/fps.js poses it)
    const tac = !fpg && P.ground && P.mode === 'walk' && speed > 5.6 && P.shotT > .6 && !blink && !P.aiming;
    const oneShot = ch.busy('Pistol_Shoot') || ch.busy('Pistol_Reload') || ch.busy('Spell_Simple_Shoot') || ch.busy('Punch_Cross') || ch.busy('Punch_Jab');
    const carry = !fpg && !flight.on && (P.shotT > 1.5 || tac || (hol && !hol.inHand)) && !crouch && !special && !oneShot && !P.aiming;   // (0.51: holstered = arms down too)   // (0.23: aiming = gun up)   // (reload, melee, pulse keep their own arms)
    // REST: standing still with the gun down for a moment -> the relaxed stand (weight on one leg, feet under him)
    const wv = onWall ? Math.min(8.5, ww.speed ?? 0) : speed;   // (how fast his feet go: on a wall, along it)
    P.stillT = speed < .3 && P.ground && !P.turning && carry ? (P.stillT ?? 0) + dt : 0;
    const rest = P.stillT > .25;
    // a natural weight shift every 6-11 s (people never stand perfectly still)
    if (rest) { P.shiftT = (P.shiftT ?? 8) - dt; if (P.shiftT <= 0) { P.restSide = -(P.restSide ?? 1); P.shiftT = 6 + Math.random() * 5; } }
    if (ch.feet) { ch.feet.rest = rest ? 1 : 0; ch.feet.turning = !!P.turning;
      // RUN TALL (sprint coaching): the hips ride a little higher at a run, so the legs straighten under him instead of
      // the clips' crouched, knees-bent jog. The leg IK takes it back where a leg can't reach.
      // (0.26: no more run-tall lift (stiff, stilted legs); a slightly lower centre at a sprint, the driving, Sasuke-like line)
      const sprK0 = Math.min(1, Math.max(0, (speed - JOG) / (SPRINT_POSE - JOG)));   // 0.30: 0 at a jog, 1 at a full sprint
      ch.feet.lift = onFoot ? (rest ? .012 : -.015 * sprK0) : 0;   // (0.27 rest: knees soft, ready, not locked)    // (at rest: stand tall, the standing leg near straight)
      ch.feet.bobKeep = 1 - .65 * Math.min(1, Math.max(0, (speed - .3) / .8)); }   // keep only 40% of the clips' hip bounce at a run
    // ---- STYLE (0.14): feed the hero's style layer (world/style.js). Targets per move, eased so nothing snaps.
    const sty = ch.style;
    if (sty && !sty.hold) {
      const ease = (k, v, tau) => { sty[k] += (v - sty[k]) * (1 - Math.exp(-dt / tau)); };
      // (0.21: the running hunch is gone: the posture controller keeps the back straight and the lean comes from the
      //  ankles. Hunch is left for the crouch and the glide)
      // (0.28: in the ninja tuck the chest folds over the knees, compact; upright it read as sitting cross-legged)
      const tuckAir = !P.ground && P.mode === 'walk' && /NinjaJump_(Idle|Start)/.test(st.L);
      ease('hunch', (crouch ? .08 : 0) + (ch.air ? 0 : tuckAir ? .3 : 0), .1); if (ch.air) { ch.air.free = P.shotT > 1.5 && !P.aiming ? 1 : 0; sty.airBend = ch.air.chest * .4; }
      ease('proud', P.ground && speed < 2.5 && !rest ? .15 : 0, .25);   // (at rest the heroic stand in style.js does the chest)
      ease('bank', P.leanS * 1.4, .12);
      ease('slide', 0, .08); ease('armTrail', 0, .1);                // (0.43: no crouch-slide; the flash step does that job)
      // ANIME KEY POSES (world/style.js POSES): targets here, the style layer snaps to them smoothly
      // 0.20 TACTICAL SPRINT (replaces the Naruto run): at a sprint the gun goes up by the shoulder and the free arm pumps.
      // Fire and it drops straight back to the aim (shotT resets), so you can run-and-gun; it comes back 0.6 s after the last shot.
      const W = sty.want, T = sty.tau;
      W.ninja = 0; W.tac = tac ? 1 : 0; T.tac = tac ? .12 : .06;   // (snaps out fast when you fire)
      W.dash = blink ? 1 : airRush ? .3 : 0; T.dash = blink ? .03 : .14;   // (0.46: the Rush holds the dash line; out of it the arms come forward in ~0.3 s)
      W.vault = P.vaultT > 0 && !P.ground ? 1 : 0; T.vault = W.vault ? .05 : .1; sty.vaultSide = P.vaultSide ?? 1;
      W.akira = P.sliding > .3 ? 1 : 0; T.akira = .1;
      W.wallrun = P.wallRun > 0 ? 1 : 0; T.wallrun = W.wallrun ? .06 : .12;
      W.brake = P.brakeT > 0 || P.skidT > 0 ? 1 : 0; T.brake = W.brake ? .04 : .16;
      sty.plant = (P.plantT > 0 || P.pivotT > 0) && !P.aiming ? Math.min(1, Math.max(P.plantT / .26, P.pivotT / .24) * 1.6) : 0;   // 0.48 the plant: the free arm comes out front for balance (style.js arms)
      
      W.land3 = P.kneelT > 0 && !P.crash ? 1 : 0; T.land3 = P.kneelT > 0 ? .05 : .16;
      // 0.28 AIR POSES: leap (up), tuck (top), reach (down); out in a snap on landing, the dip spring takes the impact
      const inAir = !P.ground && P.mode === 'walk' && !(P.rollT > 0) && !(P.vaultT > 0) && !(P.wallRun > 0) && (P.air > .04 || P.vy > 2), lk = P.leapK ?? 0, vy = P.vy;
      P.airRun = !P.ground && (P.airRun || hgt > 2.8);   // 0.97 a running jump that takes him high over the ground (off a roof, a hill): he runs on in the air till he lands
      if (ch.air) { const A = ch.air; if (P.ground) A.v0 = 0; else A.v0 = Math.max(A.v0, vy);
        A.dash = blink && !P.rush; A.on = A.dash || inAir && !flight.on && !(P.knocked > 0) && airPose; if (A.dash) A.side = P.dashSide ?? 1; A.vy = vy; A.h = hgt; A.leap = lk; if (!A.dash) A.side = P.leapSide ?? 1; }   // 0.97 (world/air.js)
      const down = Math.min(1, Math.max(0, (-vy - 1) / 4));
      // (a running leap holds its stride through the top of the arc, like a long jumper's hang; a standing jump tucks)
      const hold = Math.min(1, Math.max(0, (vy + 2.5) / 3));
      W.leapR = inAir && (P.leapSide ?? 1) > 0 ? lk * hold : 0; W.leapL = inAir && (P.leapSide ?? 1) < 0 ? lk * hold : 0;
      W.tuck = 0; W.reach = inAir && st.L !== 'NinjaJump_Land' ? down * .6 : 0;   // (0.28: the ninja tuck clip does the tuck now)
      T.leapR = T.leapL = inAir ? .06 : .05; ease('leapK', inAir ? lk : 0, .06); sty.leapSide = P.leapSide ?? 1; T.tuck = .08; T.reach = inAir ? .1 : .05;
      // 0.21 rest, posture and arms (world/style.js)
      sty.rest = rest ? 1 : 0; sty.side = P.restSide ?? 1;
      // 0.28 IDLE LIFE (the 'alive' stand of third-person games: head tracking + idle glances): standing still, the
      // head follows where the camera looks (yaw and a bit of pitch), and every 5-9 s he glances off to one side and
      // back, a ready, watchful scan rather than a frozen statue. Any move or shot takes it straight away.
      if (rest) { P.glanceT = (P.glanceT ?? 4) - dt;
        if (P.glanceT <= 0) { if (P.glance) { P.glance = 0; P.glanceT = 5 + Math.random() * 4; } else { P.glance = (Math.random() < .5 ? -1 : 1) * (.35 + Math.random() * .3); P.glanceT = 1.2 + Math.random() * .8; } } }
      else { P.glance = 0; P.glanceT = 4; }
      ease('look', rest ? Math.max(-.75, Math.min(.75, -P.legOff * .45 + (P.glance ?? 0))) : 0, P.glance ? .35 : .2);
      ease('lookP', rest ? Math.max(-.3, Math.min(.35, P.pitch * .35)) : 0, .2);
      // 0.44 left alone for 3 s: the gun goes away and the arms fold (style.js). Anything he does undoes it at once
      sty.ward = P.wardK ?? -1; sty.wardFreeR = !hol || !hol.inHand;   // 0.56 the Almighty pose (world/style.js)
      sty.fold = rest && P.stillT > 3 && sty.push < 0 && (P.wardK ?? -1) < 0 && (P.coilK ?? -1) < 0 && !((P.strikeT ?? 0) > 0) && !((P.hookT ?? 0) > 0) &&   /* (0.56: never at ease while a power is held or a strike is out) */ !(P.kneelT > 0) && !input.fire && !input.aim && !(hol && hol.state === 'draw') ? 1 : 0;   // (0.51: reaching for the gun unfolds the arms at once)
      const keyPose = P.knocked > 0 || blink || P.kneelT > 0 || P.brakeT > 0 || P.skidT > 0 || airRush || P.vaultT > 0 || P.wallRun > 0 || P.sliding > .3 || flight.on;
      sty.straight = P.ground && P.mode === 'walk' && !keyPose && !crouch ? 1 : 0;
      // 0.26 RUN LEAN, hips + chest + head as one mass: ~9 deg at a jog, ~16 at a sprint, up to ~6 more while speeding up
      const runK = Math.min(1, Math.max(0, (speed - 1.2) / (JOG - 1.2))), sprK = Math.min(1, Math.max(0, (speed - JOG) / (SPRINT_POSE - JOG)));
      // 0.48 DRIVE (whole body, with strength). Sources: running biomechanics (shoulder and pelvis rotation grow with speed; the
      // arm swing balances the legs' twist), animation practice (lean into acceleration, back against braking; anticipation and
      // follow-through) and shooters' locomotion (Lyra / Paragon: the lower body follows the movement, the upper body the aim).
      //   lean: ~11 deg at a jog, ~22 at a full sprint, up to ~10 more while speeding up, and BACK (up to ~9) while braking;
      //   a hard stop or a reversal at speed = a PLANT: chest back, knees take it (dip), free arm out for balance, ~0.25 s;
      //   a start from (nearly) standing = a PUSH-OFF: a short dip, the chest drives forward with the acceleration.
      const vlen = Math.hypot(P.vx, P.vz), aV = vlen > .5 ? (ax * P.vx + az * P.vz) / vlen : 0;
      P.onGT = P.ground ? (P.onGT ?? 0) + dt : 0;   // (how long he has been on the ground: a running landing flows on, it is not a stop)
      P.plantT = Math.max(0, (P.plantT ?? 0) - dt); P.pivotT = Math.max(0, (P.pivotT ?? 0) - dt); P.burstCd = Math.max(0, (P.burstCd ?? 0) - dt);
      if (onFoot && P.onGT > .2 && !P.rush && !(P.brakeT > 0) && !(P.skidT > 0) && vlen > 2.5 && aV < -13 && (P.plantT ?? 0) <= 0) { P.plantT = .26; P.dipV = (P.dipV ?? 0) - .9; }
      if (onFoot && P.onGT > .2 && P.pivotT > .2 && !(P.plantKick > 0)) { P.plantKick = .3; P.dipV = (P.dipV ?? 0) - 1.0; }
      P.plantKick = Math.max(0, (P.plantKick ?? 0) - dt);
      if (onFoot && !P.rush && vlen < 3 && aV > 11 && P.burstCd <= 0 && dir > 0) { P.burstCd = .6; P.dipV = (P.dipV ?? 0) - .55; }
      const plantK = Math.max(P.plantT / .26, P.pivotT / .24);
      const leanFwd = onFoot && dir > 0 && !P.aiming && !P.rush ? .19 * runK + .17 * sprK + .24 * Math.min(1, Math.max(0, (speed - SPRINT_POSE) / 30)) + (P.rollT > 0 ? .16 : 0) : 0;   // (0.110: 7 degrees at a jog, 17 at a run, 22 at a sprint, 32 flat out: the faster, the further ahead of his feet)
     
      P.trunkE = (P.trunkE ?? 0) + (leanFwd - .12 * plantK - (P.trunkE ?? 0)) * (1 - Math.exp(-dt / .07));   // (0.95 the push and the brake themselves come from P.weight.lean below)
      P.hinge = (P.hinge ?? 0) + (((P.wardK ?? -1) >= 0 ? GATHER.hinge * (.75 + .25 * P.wardK) : 0) - (P.hinge ?? 0)) * (1 - Math.exp(-dt / ((P.wardK ?? -1) >= 0 ? .11 : .05)));   // (0.125 he sits back and his chest comes over his knees, from the hips, not from the waist)
      sty.trunk = P.hinge + P.trunkE + WEIGHT.gun.lean * (wt.gunK || 0) + wt.lean * (P.aiming ? .3 : P.rush || P.loadE > .05 ? 0 : 1) + (rest ? .05 : 0) + (P.aiming ? 0 : .06 * Math.min(1, Math.max(0, (speed - .5) / .7)) * Math.max(0, 1 - Math.max(0, speed - 2) / 2.4));   // (0.104 walking, his chest is a little ahead of his hips: it used to sit 1 cm behind them, leaning back)
                               // (standing: a touch forward so the head sits over the feet, not behind)
      ease('pelvisFix', (speed > 1.2 || rest) && !keyPose ? 1 : 0, .12);   // (0.27: at rest too: a neutral pelvis, stomach in)
      ease('twist', onFoot && speed > 1.2 && !P.aiming ? .13 * runK + .1 * sprK : 0, .15);   // counter-twist (rad; 0.48: ~13 deg at a sprint, was ~9)
      // 0.48 the hips turn against the shoulders (both grow with speed), the hip of the standing leg rides up, the head stays steady
      const strollK = Math.min(1, Math.max(0, (speed - .25) / .6)), jogK = Math.min(1, Math.max(0, (speed - 1.0) / 1.2)), driveOK = onFoot && speed > .25 && !keyPose;   // (0.126: a stroll is 0.98 m/s and this began at 1.0, so his hips never worked at a walk)
      ease('drive', driveOK ? .5 * strollK + .3 * jogK + sprK * .2 : 0, .12);
      ease('pelvisYaw', driveOK ? .08 * strollK + .05 * jogK + .03 * runK + .05 * sprK : 0, .12);   // (0.126: measured on film his hips turned 9 degrees from end to end at a run; a runner's turn about 20)
      ease('hipRoll', driveOK ? .045 * strollK + .005 * jogK + .01 * runK + .015 * sprK : 0, .12);
      ease('aimSteady', P.aiming || P.ads > .2 ? 1 : 0, .1);
      sty.curve = flight.on ? 0 : speed > 1.5 ? .85 : rest ? .8 : 0;                   // straighten a rounded upper back (running, and at rest: no slouch)
      sty.swag = carry && !tac && P.ground && !keyPose ? 1 : 0;               // 0.36 the hero's swagger: gun down, on his feet (style.js)
      sty.carry = carry ? 1 : 0; sty.carryTau = .15;                   // (down in ~0.4 s, relaxed; up again in a snap)
      sty.freeArm = (carry || tac) && !keyPose && !oneShot ? 1 : 0;
      // 0.23 two-handed grip whenever the gun is up (hip fire and aiming); not while reloading, punching or pulsing
      const armsBusy = ch.busy('Spell_Simple_Shoot') || ch.busy('Punch_Cross') || ch.busy('Punch_Jab');
      sty.ads = P.ads; ch.squeeze?.(P.ads);
      // 0.39 the point the crosshair is on (40 m out along the camera): the gun hold points the gun at it (style.js)
      sty.aimPt = cam.position.add(cam.getDirection(Vector3.Forward()).scale(40));
      sty.support = !carry && !tac && !(hol && !hol.ready) && !armsBusy && (!keyPose || flight.stand || fpg && !(P.vaultT > 0) && !(P.knocked > 0)) && (P.mode === 'walk' || onWall || flight.stand) ? 1 : 0;
      // 0.71 the rifle is never carried in one hand: gun down, it lies across his chest
      if (ch.gear?.hold?.long && (carry || tac) && (!hol || hol.ready) && !armsBusy && !(P.vaultT > 0) && !(P.knocked > 0) && !P.rush && (P.mode === 'walk' || onWall) && !(P.rollT > 0)) { sty.support = 1; sty.lowR = 1; sty.carry = 0; sty.freeArm = 0; } else sty.lowR = 0;
      sty.v = onWall ? wv : P.ground ? speed : 0; sty.air = P.ground || onWall || flight.on ? 0 : 1; ch.wallK = ww.k;
      ease('lead', tn.neck, .02);   // 0.94 the head first of all

      sty.coil = Math.max(0, -(P.dip ?? 0) * 2.6) + .5 * (P.charge ?? 0);   // (0.52: and the charged jump's gather: chest down over the knees)
      // recoil: a spring kicked by each shot (combat.js adds to P.recoilV)
      P.recoilV = (P.recoilV ?? 0) + (-sty.recoil * 260 - (P.recoilV ?? 0) * 22) * dt; sty.recoil += P.recoilV * dt;
      // 0.126 THE JOLT. That spring peaks at .01 (it steers the camera's side of it): measured, his shoulder, hips and hand moved 0.0 cm at a shot. This one is for his BODY:
      // 1 = a rifle round. Hard in (a twentieth of a second), a little past home, then still, and shots in a row stack up a bit so a long burst leans on him
      { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { P.joltV = (P.joltV ?? 0) + (-(sty.jolt ?? 0) * 620 - (P.joltV ?? 0) * 27) * h; sty.jolt = (sty.jolt ?? 0) + P.joltV * h; } }
      // 0.47 hit flinch: the same kind of spring, a little softer, kicked by P.vitals.hurt (below)
      P.flinchV = (P.flinchV ?? 0) + (-sty.flinch * 170 - (P.flinchV ?? 0) * 16) * dt; sty.flinch += P.flinchV * dt; sty.flinchF = P.flinchF ?? 1; sty.flinchS = P.flinchS ?? 0;
    }
    // 0.49 LIMBS: tell the arm-and-hand layer (world/limbs.js) what the body is doing: jump height, the dash, the Rush, the tall grass
    if (ch.feet) ch.feet.sink = (ch.limbs?.human?.sink ?? 0) + WEIGHT.gun.sink * (P.weight?.gunK ?? 0) + ((P.coilK ?? -1) >= 0 ? .07 + .11 * P.coilK : (P.wardK ?? -1) >= 0 ? .085 + .055 * P.wardK : (ch.style?.burst ?? -1) >= 0 && ch.style.burst < BURST.hold ? .095 : (P.strikeT ?? 0) > .12 ? .1 : 0);   // 0.56 coiled / holding / driving the strike: weight down
    if (ch.limbs) { const gr = world.groundAt(P.pos.x, P.pos.z), hgt = Math.max(0, P.pos.y - gr);
      P.peakH = P.ground ? 0 : Math.max(P.peakH ?? 0, hgt + Math.max(0, P.vy) ** 2 / (2 * G));   // (the top of this jump, from where he is and how fast he rises)
      ch.limbs.feel({ ground: P.ground || onWall, vy: onWall ? 0 : P.vy, height: onWall ? 0 : hgt, peak: onWall ? 0 : P.peakH, speed: wv, onWall, rush: P.rush && (P.ground || !P.jumpedAir && (P.air ?? 0) < 1.1), /* (0.126 off a ledge in the dash he keeps his form through the drop; a jump has its own) */ load: P.loadE ?? 0, wallN: onWall ? ww.n : null, wallLean: onWall ? ww.lean : 0, wallUp: onWall ? ww.up || 0 : 0, wallStill: onWall && (ww.speed ?? 0) < .4, turnRate: P.rushTurn ?? 0, dash: blink, skid: P.skidT > 0, kneel: P.kneelT > 0 && !P.crash,
        wall: P.wallRun > 0, vault: P.vaultT > 0, climb: P.mode === 'climb', glide: flight.on, flight: flight.k > .01 ? flight : null, knocked: P.knocked > 0, aiming: !!P.aiming || (P.ads ?? 0) > .2,
        dashing: P.rush, yaw: P.bodyYaw, world, pos: P.pos, mode: P.mode, swing: P.swing, aimPt: cam.position.add(cam.getDirection(Vector3.Forward()).scale(40)), charge: P.charge ?? 0, rushTop: RUSH.speed * (1 + SKATE.more * .6), leap: ch.air && !P.airRun ? 0 : P.leapK ?? 0,   // (0.97 the air-run is for the big leaps; a plain running jump is world/air.js)
        boltK: P.boltK ?? -1, boltThrow: P.boltThrowT ?? 0, boltDir: P.boltDir, wardK: P.wardK ?? -1, coilK: P.coilK ?? -1, coilSide: P.coilSide, strikeT: P.strikeT ?? 0, strikeSide: P.strikeSide, strikeDir: P.strikeDir, strikeK: P.strikeK ?? 1, guardT: P.guardT ?? 0, hookT: P.hookT ?? 0, waterY: opt.waterY, grass: world.tallGrass ? world.tallGrass(P.pos.x, P.pos.z) : 0 }); }
    // upper body: aim, or (0.21) the relaxed base when the gun is carried: the clip's natural idle upper body, with the
    // arms then placed by the style layer's arm controller. Shooting and reloading are one-shots on top (combat.js).
    // (0.14-0.20 used a two-handed low-ready carry at a run and held the aim standing still: it read as a stiff demo.)
    st.fallU = carry ? 'Idle_Loop' : 'aim';
    if (P.dbgUpper) st.fallU = P.dbgUpper;   // (tests: force an upper-body base)
    if (!ch.busy('Pistol_Shoot') && !ch.busy('Pistol_Reload') && !ch.busy('Spell_Simple_Shoot') && !ch.busy('Punch_Cross') && !ch.busy('Punch_Jab')) ch.upper(st.fallU);
    P.crouch = crouch; P.speed = crouch ? .5 : 1;
    ch.update(dt);
    ch.settle?.();   // 0.94 his hips have turned since this frame's pose was made: the chest gives that turn back now, not a frame late
    // 0.52 THE SIGNAL, one power with one look: whatever he draws on it (the Rush, the flash step, a charging jump, the push) fills
    // the same charge: his locks glow from the tips, arcs crawl over him and jump to the ground, and at the top a faint rim of light
    // outlines him (style/toon.js). The way Fortnite's or Overwatch's abilities share one colour language, or a Super Saiyan's aura and
    // hair are one thing: you read the power, not the move.
    P.signalBurst = Math.max(0, (P.signalBurst ?? 0) - dt * 1.6);
    const pushK = ch.style && ch.style.push >= 0 && ch.style.push < .7 ? 1 - ch.style.push / .7 : 0;
    const sigWant = P.artOn ? 0 : Math.max(P.rushK ?? 0, (P.boltK ?? -1) >= 0 ? .45 + .55 * P.boltK : 0, (P.wardK ?? -1) >= 0 ? .55 + .45 * P.wardK : 0, (P.coilK ?? -1) >= 0 ? .4 + .6 * P.coilK : 0, P.blocking === 'charge' ? .55 + .45 * (P.chargeK ?? 0) : 0, (P.loadE ?? 0) > .05 ? .25 + .75 * (P.load ?? 0) : 0, (P.actT ?? 0) > 0 ? .35 : 0, P.rollT > 0 ? .85 : 0, flight.on ? .34 + .08 * Math.sin((P.sigT = (P.sigT ?? 0) + dt) * 2.3) + .56 * flight.boostK : 0, (P.charge ?? 0) * (P.charge ?? 0) * .5 + (P.charge ?? 0) * .5, P.signalBurst, pushK);
    P.signal = (P.signal ?? 0) + (sigWant - (P.signal ?? 0)) * (1 - Math.exp(-dt / (sigWant > (P.signal ?? 0) ? .08 : .35)));
    // 0.54 CRACKS: the longer the Rush is held the harder each footfall breaks the ground (hairlines at first, wide glowing breaks after ~4 s);
    // a charging jump splits the ground under him as it builds, and a charged jump leaves a burst where he took off
    P.rushHold = P.rush ? (P.rushHold ?? 0) + dt : 0;
    if (P.rush && P.ground && P.rushHold > .35 && Math.abs(P.rushTurn ?? 0) > 1.4) {   /* (he skates now: only his edge biting in a hard turn breaks the ground, not every step) */ P.crackD = (P.crackD ?? 0) + Math.hypot(P.vx, P.vz) * dt; const gap = 2.2 + 1.5 * (1 - Math.min(1, P.rushHold / 4));
      if (P.crackD > gap) { P.crackD = 0; cracks.add(P.pos, Math.min(1, .15 + P.rushHold / 4.5), Math.atan2(P.vx, P.vz)); } }
    if (P.charging && (P.charge ?? 0) > .05) { P.crackT = (P.crackT ?? 0) - dt; if (P.crackT <= 0) { P.crackT = .28; cracks.add(P.pos, P.charge * .8); } } else P.crackT = 0;
    if (P.jumpedBig) { cracks.add(P.pos, P.jumpedBig); if (P.jumpedBig > .55) rubble.ground(P.pos, P.jumpedBig * .6); P.jumpedBig = 0; }
    if (P.mode === 'wall' && ww.rush && ww.n) { P.nickD = (P.nickD ?? 0) + (ww.speed ?? 0) * dt; if (P.nickD > 3.4) { P.nickD = 0; rubble.nick(P.pos, ww.n); } }   // 0.70 running up a wall in the Rush cracks it under his feet
    cracks.update(dt);
    rubble.update(dt);
    // 0.86 in the air the same power, by how fast he goes: a wisp in a slow glide, all of it in a boost
    const airK = !flight.on ? 0 : flight.fly ? Math.max(flight.boostK * Math.min(1, flight.v / 50), .5 * Math.min(1, Math.max(0, flight.v - 9) / 27)) : .42 * Math.min(1, Math.max(0, flight.v - 11) / 30);
    fxDue = [dt, Math.max(P.rushK ?? 0, P.skidT > 0 ? .7 : 0, airK), P.ground && !(P.wallRun > 0), P.pos, P.vx, P.vz, P.signal, flight.on ? { vy: P.vy } : null]; if (P.rush) ch.gear?.rush?.(P.rushK, dt);

    // 0.85 the air he moves through reaches his hair and his scarf: the wind he makes himself, on top of the island's
    { const wn = ch.outfit?.worn; if (wn) { const a = wn.air || (wn.air = new Vector3()), v = Math.hypot(P.vx, P.vy, P.vz), q = v > 7 ? Math.min(15, (v - 7) * .42) / v : 0, e = 1 - Math.exp(-dt / .1); a.x += (wind.x - P.vx * q - a.x) * e; a.y += (wind.y - P.vy * q - a.y) * e; a.z += (wind.z - P.vz * q - a.z) * e; } }
    P.fps?.begin(dt); const fpK = P.fps?.k ?? 0;
    // camera: over the right shoulder, pitched with the aim; recoil kick eases back
    P.kick *= Math.max(0, 1 - dt * 12); P.pushFov = Math.max(0, (P.pushFov || 0) - dt / .9);   // (0.44 the push: the view opens with the blast, then breathes back in)
    const pitch = P.pitch - P.kick, cp = Math.cos(pitch), sp2 = Math.sin(pitch);
    cam.fov += ((P.rollT > 0 ? 1.12 : P.rush ? 1.1 + .08 * Math.min(1, speed / RUSH.speed) : flight.on ? 1 + .06 * Math.min(1, flight.v / 38) + .16 * flight.boostK : speed > 5.4 ? 1.06 : 1.0 + .13 * P.pushFov * P.pushFov - (ch.style?.push >= 0 && ch.style.push < .34 ? .05 : 0)) * (1 - (1 - AF) * P.ads) - cam.fov) * Math.min(1, dt * (P.aiming ? 14 : 6));   // (0.23: zooms in when aiming)   // speed feel: FOV opens when sprinting / sliding
    // 0.52 SPEED CAMERA: going fast the camera rises and pulls back, smoothly, so you see the road coming (Forza's chase cam, Sonic
    // Frontiers, Spider-Man's swing cam all widen out with speed). fast: 0 standing .. 1 at full Rush speed; a full sprint is about a third
    const vNow = Math.hypot(P.vx, P.vz), fastW = P.aiming ? 0 : flight.on ? (flight.stand ? 0 : .12 + 1.05 * Math.min(1, flight.v / FLIGHT.boost)) : Math.min(1, Math.max(0, (vNow - 6) / (RUSH.speed - 6)) * (P.rush ? 1 : .55) + (P.rush ? .25 : 0));
    P.fast = (P.fast ?? 0) + (fastW - (P.fast ?? 0)) * (1 - Math.exp(-dt / (fastW > (P.fast ?? 0) ? .45 : .6)));
    P.eye = (P.eye ?? 1.6) + ((P.brakeT > 0 || P.rollT > 0 || P.skidT > 0 ? 1.2 : P.rush ? 1.42 : P.sliding > .3 ? 1.1 : flight.on && !flight.stand ? 1.3 : P.crouch ? 1.15 : 1.6) - (P.eye ?? 1.6)) * Math.min(1, dt * 10);   // camera drops when you crouch
    // 0.10 SPRING ARM (like Unreal's camera boom): the camera never goes inside a wall or a box. Walk the line from
    // the hero's head out to where the camera wants to be; stop just before the first solid. It snaps in fast and
    // eases back out, so it doesn't jitter along walls.
    const solidAt = (x, y, z) => { for (const c of world.cols) if (x > c.x0 - .2 && x < c.x1 + .2 && z > c.z0 - .2 && z < c.z1 + .2 && y < c.top + .2 && y > (c.bot ?? -99)) return true;
      for (const c of trunks) if (y < c.top && (x - c.cx) ** 2 + (z - c.cz) ** 2 < (c.r + .15) ** 2) return true; return false; };   // (0.45: tree trunks and rocks too, not only walls)
    const trunks = world.circlesNear ? world.circlesNear(P.pos.x, P.pos.z) : [];
    const head = new Vector3(P.pos.x, P.pos.y + P.eye + 1.0 * P.fast * (1 - fpK), P.pos.z);
    if (ww.k > 0 && ww.n) { const k = ww.k, a = ww.lean || 0; if (ww.n.y < -.5) head.y -= (P.eye + .75) * k; else { head.x += ww.n.x * (1.05 - .5 * a) * k; head.z += ww.n.z * (1.05 - .5 * a) * k; head.y -= (P.eye - .55) * (1 - .75 * a) * k; } }   // (0.58 on a wall the body sticks out from it: follow the body)   // (0.52 up to 1 m higher at full Rush)
    // 0.20 SHOULDER SWAP (X): the camera slides to the other shoulder (peek round the left side of cover)
    if (input.shoulder) P.shoulder = -(P.shoulder ?? 1);
    P.sh = (P.sh ?? 1) + ((P.shoulder ?? 1) - (P.sh ?? 1)) * Math.min(1, dt * 10);
    // 0.103 squared up to one man, the camera steps out to the side and turns in, so his back doesn't hide the man he is fighting
    P.duelK = (P.duelK ?? 0) + ((P.lockOn ? 1 : 0) - (P.duelK ?? 0)) * (1 - Math.exp(-dt / .28)); const dk = P.duelK < .002 ? 0 : P.duelK * (1 - fpK);
    const sideMax = (.8 - .2 * P.ads + 1.15 * dk) * P.sh * (1 - .45 * flight.k * flight.h);                        // (0.23: aiming pulls the camera in over the shoulder)
    let side = sideMax; for (let k = 1; k <= 4; k++) if (solidAt(head.x + right.x * sideMax * k / 4, head.y, head.z + right.z * sideMax * k / 4)) { side = sideMax * (k - 1) / 4; break; }
    const pivot = head.addInPlace(right.scale(side));
    const look = new Vector3(fwd.x * cp, -sp2, fwd.z * cp);
    const armLen = 2.9 - 1.2 * P.ads + 2.6 * P.fast + .35 * dk + (P.artCam = (P.artCam ?? 0) + ((P.artWant ?? 0) - (P.artCam ?? 0)) * (1 - Math.exp(-dt / (P.artWant > 0 ? .10 : .22))));   // (0.105 the camera creeps in while the Lance fills and is thrown back as it goes)
      // (0.52 up to 2.6 m further back at full Rush)
    let arm = armLen; for (let k = 1; k <= 12; k++) { const t = armLen * k / 12; if (solidAt(pivot.x - look.x * t, pivot.y - look.y * t, pivot.z - look.z * t)) { arm = Math.max(.4, armLen * (k - 1) / 12); break; } }
    P.arm = arm < (P.arm ?? 2.9) ? arm : (P.arm ?? 2.9) + (arm - (P.arm ?? 2.9)) * Math.min(1, dt * (P.aiming ? 14 : 4));
    cam.position.copyFrom(pivot).subtractInPlace(look.scale(P.arm));
    // never under the hill. (0.52: eased up, not snapped: at Rush speed the hill behind him changes every frame and the snap read as a
    // shudder; a hard floor 12 cm over the ground still stops it ever going in)
    { const gy = world.groundAt(cam.position.x, cam.position.z), need = Math.max(0, P.mode === 'wall' && ww.n?.y < -.5 ? 0 : P.pos.y + .4 - cam.position.y, gy + .35 - cam.position.y);
      P.camLift = (P.camLift ?? 0) + (need - (P.camLift ?? 0)) * (1 - Math.exp(-dt / (need > (P.camLift ?? 0) ? .05 : .25)));
      cam.position.y = Math.max(cam.position.y + P.camLift, gy + .12); }
    cam.setTarget(pivot.add(look.scale(10)).addInPlace(right.scale(-3.7 * dk * P.sh)));
    P.camRoll = (P.camRoll ?? 0) + (flight.bank * .085 * flight.h * flight.k * (1 - fpK) - (P.camRoll ?? 0)) * (1 - Math.exp(-dt / .18)); cam.rotation.z = P.camRoll;   // 0.85 a breath of bank in the horizon (5 degrees at most: felt, never sick)
    if (P.fps) { const f = P.fps, hands = (P.mode === 'walk' || onWall || flight.stand) && !(P.vaultT > 0) && !(P.knocked > 0);   // 0.69 what the first person arms may do this frame (world/style.js fpsArms)
      f.gunOK = hands && !P.vitals?.down; f.leftOK = !(ch.busy('Spell_Simple_Shoot') || (ch.style?.push >= 0 && ch.style.push < .9));
      f.acting = !f.gunOK || !f.leftOK || !!(st.F && /^M_/.test(st.F)) || (P.wardK ?? -1) >= 0 || (P.coilK ?? -1) >= 0 || P.guardT > 0 || !!P.blocking || P.actT > 0; }
    if (fpK > 0) { P.ww = ww; P.fps.camera(dt, look, solidAt);
      const m = P.fps.eye, d = .85; P.fps.nearWall = solidAt(m.x + look.x * d, m.y + look.y * d - .05, m.z + look.z * d) || solidAt(m.x + look.x * .5, m.y + look.y * .5 - .05, m.z + look.z * .5); }   // 0.69 through his eyes (game/fps.js)
    // camera shake (hero landing, signal pulse): small, quick, decays; never on the aim itself
    if (P.shake > 0) { P.shake = Math.max(0, P.shake - dt * 2.2); const a = P.shake * P.shake * .09 * PREFS.shake; cam.position.x += (Math.random() - .5) * a; cam.position.y += (Math.random() - .5) * a; }
    if (P.photo) {   // (tests / screenshots: a camera in front of the hero, looking back at him; P.photo = {d, h, a})
      const a = P.yaw + (P.photo.a || 0), d = P.photo.d || 2.2, c = new Vector3(P.pos.x + Math.sin(a) * d, P.pos.y + (P.photo.h ?? 1.45), P.pos.z + Math.cos(a) * d);
      cam.position.copyFrom(c); cam.setTarget(new Vector3(P.pos.x, P.pos.y + (P.photo.th ?? 1.2), P.pos.z)); }
  };
  // 0.92 he ran into something that won't go: he bounces off it, keeps his feet, and carries on (world/human.js). A third of a second, and the stick is yours all through it
  P.onBonk = (v, nx, nz) => { if (P.rush) P.endRush(); P.rushLatch = true; P.bonkT = .5; P.vx = nx * 5.5; P.vz = nz * 5.5; if (P.ground) P.vy = 2.2; P.dipV = (P.dipV ?? 0) - 2.2; P.shake = Math.max(P.shake ?? 0, .35); ch.limbs?.human?.bonk(v); opt.sound?.('wood', .8); opt.sound?.('struck', .7); };
  P.cam = cam; P.ch = ch; P.fps = makeFps(scene, cam, P, ch); if (ch.style) ch.style.fps = P.fps; P.vitals = makeVitals();
  // 0.47 every hit shows on his body: a kick of the flinch spring, sized by the damage, pointing away from where it came from
  { const V = P.vitals, h0 = V.hurt; V.hurt = (n, from = null) => { const was = V.down;
      // 0.57 DEFENCE: inside a dodge nothing lands; a block takes 80% off anything from in front (P.onBlocked lets combat.js answer it)
      if (P.dodgeT > 0 && n > 0) { P.onDodged?.(from); return; }
      if (P.blocking && n > 0 && from) { const a = Math.atan2(from.x - P.pos.x, from.z - P.pos.z) - (P.bodyYaw ?? P.yaw); if (Math.cos(a) > .1) { n = Math.round(n * .2); P.onBlocked?.(from, n); } }
      h0(n, from); if (was || n <= 0) return;
      let f = 1, sd = 0; if (from) { const a = Math.atan2(from.x - P.pos.x, from.z - P.pos.z) - (P.bodyYaw ?? P.yaw); f = Math.cos(a); sd = Math.sin(a); }
      P.flinchF = f; P.flinchS = sd; P.flinchV = (P.flinchV ?? 0) + Math.min(9, 3 + n * .3); P.shake = Math.max(P.shake ?? 0, Math.min(.35, n / 60)); }; } P.glides = !!opt.traversal;
  return P;
}
