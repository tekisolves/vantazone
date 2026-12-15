// PLAYER: third-person, over the right shoulder (the default view in Fortnite / most TPS).
// Movement in metres per second, gravity, jump, 15 cm steps (kerbs) taken without jumping, and walls you can't
// walk through (circle vs the street's collider boxes). The body turns to face where you aim.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const R = .35, STEP = .45, G = 22, JUMP = 7.2, WALK = 1.6, JOG = 5.0, SPRINT = 8.0, ACC = 14;   // 0.30: faster (was jog 4.4, sprint 6.8; Maruf: 'he runs too slow')
// 0.13 how fast speed can change (m/s per second): quick to a walk, then a build-up to the run and the sprint,
// harder braking. This is the walk -> run ramp: a tap of W is a step, holding it walks into a run in about half a second.
const KNEEL = .45;   // where in the kneeling clip the hero-landing key pose sits (picked by eye with tests/pose.py)
// 0.23 aim down sights: field of view while aiming (rad; hip is 1.0, so ~1.4x zoom) and the top speed while aiming
const ADS_FOV = .72, ADS_SPEED = 2.2;
const ACC_START = 18, ACC_RUN = 14, ACC_SPRINT = 12, BRAKE = 22, TURN_BRAKE = 26;   // 0.30: sprint build-up 9 -> 12 so the faster top speed still arrives in ~0.25 s   // 0.20: snappier (run in ~0.3 s, was ~0.65; Khaya: 'blocky and slow')
const FACE = 0;                                                 // (the body model already faces +z after loading)

export function makePlayer(scene, world, ch, input, opt = {}) {
  const st0 = opt.start || { x: -1.5, y: 0, z: -14 };
  const P = { mode: 'walk', stam: 1, wall: null, prevJump: false, pos: new Vector3(st0.x, st0.y, st0.z), vy: 0, yaw: opt.yaw || 0, slideT: 0, wasCrouch: false, pitch: .05, vx: 0, vz: 0, ground: true, kick: 0, legOff: 0, air: 0, rollT: 0, crouch: false, speed: 1 };
  const cam = new UniversalCamera('pcam', new Vector3(0, 2, -44), scene);
  cam.minZ = .05; cam.fov = 1.0; cam.inputs.clear(); scene.activeCamera = cam;
  const fwd = new Vector3(), right = new Vector3();

  function collide() {                                          // push the body out of any box taller than a step
    for (const c of world.cols) {
      if (c.top <= P.pos.y + STEP) continue;
      const nx = Math.max(c.x0, Math.min(P.pos.x, c.x1)), nz = Math.max(c.z0, Math.min(P.pos.z, c.z1));
      const dx = P.pos.x - nx, dz = P.pos.z - nz, d = Math.hypot(dx, dz);
      if (d < R) {
        if (d > 1e-5) { P.wall = { c, nx: dx / d, nz: dz / d }; P.pos.x = nx + dx / d * R; P.pos.z = nz + dz / d * R; }
        else { const ex = [P.pos.x - c.x0, c.x1 - P.pos.x, P.pos.z - c.z0, c.z1 - P.pos.z], m = Math.min(...ex), i = ex.indexOf(m);   // (inside: leave by the nearest face)
          if (i === 0) P.pos.x = c.x0 - R; else if (i === 1) P.pos.x = c.x1 + R; else if (i === 2) P.pos.z = c.z0 - R; else P.pos.z = c.z1 + R; }
      }
    }
    if (world.circlesNear) for (const c of world.circlesNear(P.pos.x, P.pos.z)) {   // Explore: tree trunks and rocks are circles
      if (c.top <= P.pos.y + STEP) continue;
      const dx = P.pos.x - c.cx, dz = P.pos.z - c.cz, d = Math.hypot(dx, dz), m = R + c.r;
      if (d < m && d > 1e-5) { P.pos.x = c.cx + dx / d * m; P.pos.z = c.cz + dz / d * m; }
    }
  }
  function floorAt(x, z, y) {                                   // highest surface under you that you can stand on
    let h = world.groundAt(x, z);
    for (const c of world.cols) if (x > c.x0 - .1 && x < c.x1 + .1 && z > c.z0 - .1 && z < c.z1 + .1 && c.top <= y + STEP) h = Math.max(h, c.top);
    return h;
  }

  // landing dust: a flat ring of dust that spreads and fades (one small mesh, made on first use)
  let dustM = null, dustT = 0;
  function dust() { if (!dustM) { dustM = CreateTorus('dust', { diameter: 1, thickness: .25, tessellation: 28 }, scene); const m = new StandardMaterial('dustM', scene);
      m.disableLighting = true; m.emissiveColor = new Color3(.78, .74, .68); m.alpha = .5; dustM.material = m; dustM.isPickable = false; }
    dustM.position.set(P.pos.x, P.pos.y + .06, P.pos.z); dustM.scaling.set(1, .25, 1); dustM.setEnabled(true); dustT = .5; }
  P.update = function (dt) {
    if (dustT > 0) { dustT -= dt; const k = 1 - dustT / .5; dustM.scaling.set(1 + k * 5, .25, 1 + k * 5); dustM.material.alpha = .5 * (1 - k); if (dustT <= 0) dustM.setEnabled(false); }
    input.poll(dt);
    const lk = input.consumeLook();
    // 0.20 INPUT BUFFER: a jump or dash pressed up to 0.15 s too early (still in the air, mid-dash, mid-landing) still
    // happens the moment it can, instead of being lost. Every action game does this; it's why controls feel 'tight'.
    P.jumpBuf = input.jump ? .15 : Math.max(0, (P.jumpBuf ?? 0) - dt); P.rollBuf = input.roll ? .15 : Math.max(0, (P.rollBuf ?? 0) - dt);
    // 0.23 AIM DOWN SIGHTS (input.aim: right mouse / LT / touch AIM). P.ads eases 0 -> 1 in ~0.2 s (a pistol's ADS time in
    // CoD-style shooters). Can't aim while dashing, sliding or in the hero-landing pose. While aiming, look sensitivity
    // scales with the zoom (tan of half the FOV, the usual 'same feel at any zoom' rule), so the aim doesn't feel faster.
    const canAim = input.aim && P.mode === 'walk' && !(P.rollT > 0) && !(P.slideT > 0) && !(P.kneelT > 0);
    P.ads = (P.ads ?? 0) + ((canAim ? 1 : 0) - (P.ads ?? 0)) * (1 - Math.exp(-dt / .07)); P.aiming = canAim;
    const sensK = 1 - (1 - Math.tan(ADS_FOV / 2) / Math.tan(.5)) * P.ads;
    P.yaw += lk.dx * sensK; P.pitch = Math.max(-1.1, Math.min(1.2, P.pitch + lk.dy * sensK));
    fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)); right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
    // SLIDE (CoD / Apex style): crouch while sprinting = a fast low slide that bleeds speed; downhill keeps it going
    const crouchPressed = input.crouchTap;
    if (crouchPressed && P.ground && Math.hypot(P.vx, P.vz) > 5 && P.slideT <= 0 && P.rollT <= 0) {
      const l = Math.hypot(P.vx, P.vz); P.slideT = 1.0; P.slideV = { x: P.vx / l * 9.5, z: P.vz / l * 9.5 }; }
    if (P.slideT > 0) {
      P.slideT -= dt;
      const gx = (world.groundAt(P.pos.x + .5, P.pos.z) - world.groundAt(P.pos.x - .5, P.pos.z)), gz = (world.groundAt(P.pos.x, P.pos.z + .5) - world.groundAt(P.pos.x, P.pos.z - .5));
      const drop = -(gx * P.slideV.x + gz * P.slideV.z) / 9.5;          // >0 when sliding downhill
      if (drop > .08) P.slideT = Math.max(P.slideT, .25);                // keeps going down a slope
      { const v0 = Math.hypot(P.slideV.x, P.slideV.z), v1 = Math.max(0, v0 - (drop > .08 ? .5 : 6.5) * dt), f = v0 > 1e-4 ? v1 / v0 : 0; P.slideV.x *= f; P.slideV.z *= f; }   // 0.15: steady friction, a longer, smoother glide (was a fast exponential stop)
      P.slideV.x -= gx * 8 * dt; P.slideV.z -= gz * 8 * dt;
      P.vx = P.slideV.x; P.vz = P.slideV.z;
      if (input.jump && P.ground) { P.slideT = 0; input.crouch = false; }   // slide-jump keeps the speed
      if (P.slideT <= 0 || Math.hypot(P.vx, P.vz) < 3) { P.slideT = 0; if (input.sprint) input.crouch = false; }
    }
    // TARGET SPEED: walk toggle or a half-pushed stick = walk; full = run; sprint key = sprint; crouch halves it;
    // moving backwards is 30% slower (like most shooters). Direction is relative to where you aim.
    const mag = input.mag ?? Math.min(1, Math.hypot(input.move.x, input.move.y));
    let sp = input.walk ? WALK : input.sprint ? SPRINT : mag < .65 ? WALK * mag / .65 : WALK + (JOG - WALK) * (mag - .65) / .35;
    if (input.crouch) sp *= .5;
    if (canAim) sp = Math.min(sp, ADS_SPEED);                         // aiming: a careful walk (no sprint while aiming)
    if (P.kneelT > 0) sp = 0;                                         // (hero landing: hold the pose)
    const ml = Math.hypot(input.move.x, input.move.y) || 1, mvx = input.move.x / ml, mvy = input.move.y / ml;
    if (mvy < 0 && (P.aiming || (P.shotT ?? 9) < 1.5)) sp *= 1 - .3 * -mvy;   // (0.28: only back-pedalling is slower; a free run toward the camera is a run)
    const tx = (fwd.x * mvy + right.x * mvx) * sp * (mag > .02 ? 1 : 0), tz = (fwd.z * mvy + right.z * mvx) * sp * (mag > .02 ? 1 : 0);
    if (P.slideT <= 0 && P.mode === 'walk' && P.rollT <= 0) {
      // ACCELERATION LIMIT: the velocity moves toward the target by at most a·dt, a depends on what you're doing
      const cs = Math.hypot(P.vx, P.vz), ts = Math.hypot(tx, tz), dot = cs > .1 && ts > .1 ? (P.vx * tx + P.vz * tz) / (cs * ts) : 1;
      let a = ts < cs - .05 ? BRAKE : cs < WALK ? ACC_START : cs < JOG - .2 ? ACC_RUN : ACC_SPRINT;
      if (dot < .3) a = TURN_BRAKE;                                    // sharp turn / reversal: plant and push off
      if (!P.ground) a *= .35;                                         // less control in the air
      if (!P.ground && ts < cs && (ts < .1 || dot > .6)) a = 1.5;      // 0.28: a leap keeps its momentum (no air brakes)
      const dx = tx - P.vx, dz = tz - P.vz, dl = Math.hypot(dx, dz), mx = a * dt;
      if (dl > mx) { P.vx += dx / dl * mx; P.vz += dz / dl * mx; } else { P.vx = tx; P.vz = tz; }
    }
    { const n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz) * dt / .25));   // sub-steps so a flash step can't tunnel through walls
      for (let i = 0; i < n; i++) { P.pos.x += P.vx * dt / n; P.pos.z += P.vz * dt / n; collide(); } }
    const fl = floorAt(P.pos.x, P.pos.z, P.pos.y);
    P.sinceGround = P.ground ? 0 : (P.sinceGround ?? 0) + dt;
    // jump: also allowed for 0.15 s after running off an edge or over a bump at speed (0.29.1: was 0.1 s) ("coyote time"; it feels fair, every platformer does it)
    if ((P.ground || (P.sinceGround < .15 && P.vy <= .5 && !P.jumpedAir)) && P.jumpBuf > 0 && P.rollT <= 0 && P.mode === 'walk') {
      P.jumpSpeed = Math.hypot(P.vx, P.vz);
      // 0.29 SPRINT LEAP (Kyle Pittman, GDC 2016 'Building a Better Jump': design the jump by HEIGHT and DISTANCE, then
      // launch speed = sqrt(2 g h); speed-dependent height as in Mario / Mirror's Edge: the faster you run, the bigger the
      // jump). Standing ~1.2 m high; full sprint ~1.75 m high and ~7.5 m long (was ~1.2 m / 4.6 m).
      const runJ = Math.min(1, Math.max(0, (P.jumpSpeed - 3) / 3.8)), jh = 1.2 + .55 * runJ;
      P.jumpBuf = 0; P.vy = Math.sqrt(2 * G * (jh - .05)); P.ground = false; P.jumped = true; P.jumpedAir = true; input.crouch = false;
      // RUNNING LEAP: a running jump drives forward too (+25% at a sprint), so it covers ground instead of floating up
      const boost = 1 + .25 * runJ; P.vx *= boost; P.vz *= boost;
      P.leapK = Math.min(1, Math.max(0, (P.jumpSpeed - 2.2) / 2.2));
      // the leg already forward at take-off leads the leap
      const fw = { x: Math.sin(P.bodyYaw ?? P.yaw), z: Math.cos(P.bodyYaw ?? P.yaw) }, fl = ch.nodes['foot_l_' + ch.tag], fr = ch.nodes['foot_r_' + ch.tag];
      if (fl && fr) { const a = fl.getAbsolutePosition(), b = fr.getAbsolutePosition(); P.leapSide = ((b.x - a.x) * fw.x + (b.z - a.z) * fw.z) > 0 ? 1 : -1; } }
    if (P.ground && !P.jumped) { P.jumpedAir = false; P.leapK = 0; }
    if (P.mode === 'glide') P.vy = Math.max(P.vy - G * .35 * dt, -2.2);              // the glider holds you up: slow sink
    // 0.28 JUMP ARC (standard platformer feel): full gravity on the way up, a short hang near the top (60%), a faster
    // fall (130%): snappy and athletic instead of floaty. Same height as before (~1.2 m).
    else if (P.mode !== 'climb') { P.vy -= G * (P.ground ? 1 : P.vy > 1.2 ? 1 : P.vy > -1.2 ? .6 : 1.3) * dt; P.vy = Math.max(P.vy, -40); }
    P.pos.y += P.vy * dt;
    if (P.pos.y <= fl) { if (fl - P.pos.y < STEP || P.vy < 0) { if (!P.ground) P.impact = Math.max(0, -P.vy); P.pos.y = fl; P.vy = 0; P.ground = true; } }
    else if (P.ground && P.vy <= 0 && P.pos.y - fl < .35 + Math.hypot(P.vx, P.vz) * dt * 1.5) { P.pos.y = fl; P.vy = 0; }   // stay glued when walking down a slope
    else if (P.pos.y > fl + .05) P.ground = false;

    // ---- TRAVERSAL (BotW / Fortnite): CLIMB any wall you push into, MANTLE over the top, GLIDE when you jump again in
    // the air. Climbing and gliding use STAMINA (the ring by the crosshair), which refills on the ground.
    const jumpEdge = input.jump && !P.prevJump; P.prevJump = input.jump;
    const wall = P.wall; P.wall = null;
    if (P.mode === 'walk' && opt.traversal && wall && input.move.y > .5 && P.stam > .05 && P.slideT <= 0 && P.rollT <= 0
        && (-wall.nx * fwd.x - wall.nz * fwd.z) > .55 && wall.c.top - P.pos.y > 1.1) { P.mode = 'climb'; P.climbWall = wall; ch.full('Sprint_Loop', .55); }
    if (P.mode === 'climb') {
      const w = P.climbWall; P.vx = -w.nx * 1.5; P.vz = -w.nz * 1.5;                  // press into the wall
      const up = input.move.y > .1 ? (input.sprint ? 4.2 : 2.6) : input.move.y < -.1 ? -2 : 0;
      P.vy = up; P.stam -= dt * (up > 3 ? .16 : up ? .085 : .03); P.ground = false;
      if (up === 0) ch.full('Sprint_Loop', 0.001); else ch.full('Sprint_Loop', up > 3 ? 1 : .6);
      if (P.pos.y > w.c.top - 1.0) { P.pos.y = w.c.top; P.pos.x -= w.nx * .9; P.pos.z -= w.nz * .9; P.vy = 0; P.mode = 'walk'; ch.clearFull(); P.ground = true; }   // mantle
      else if (jumpEdge) { P.mode = 'walk'; ch.clearFull(); P.vy = 6; P.vx = w.nx * 4; P.vz = w.nz * 4; }   // kick off the wall
      else if (P.stam <= 0 || input.crouchTap || (P.pos.y <= floorAt(P.pos.x, P.pos.z, P.pos.y) + .01 && up < 0)) { P.mode = 'walk'; ch.clearFull(); }   // out of stamina, or let go
      if (P.mode === 'climb') P.wall = w;
    }
    let opened = false;   // (the same jump press must not open AND close the glider: that was the untested-WIP bug)
    if (P.mode === 'walk' && opt.traversal && !P.ground && jumpEdge && P.vy < 1.5 && P.stam > .05 && P.air > .15) { P.mode = 'glide'; opened = true; ch.full('Jump_Loop'); }
    if (P.mode === 'glide') {
      const gs = 8.5; P.vx += (fwd.x * gs + right.x * input.move.x * 3 - P.vx) * Math.min(1, dt * 2); P.vz += (fwd.z * gs + right.z * input.move.x * 3 - P.vz) * Math.min(1, dt * 2);
      P.stam -= dt * .035;
      if (P.ground || (jumpEdge && !opened) || input.crouchTap || P.stam <= 0) { P.mode = 'walk'; ch.clearFull(); }
    }
    if (P.ground && P.mode === 'walk') P.stam = Math.min(1, P.stam + dt * .45);
    if (opt.inWater && opt.inWater(P.pos.x, P.pos.z)) { P.vx *= 1 - dt * 3; P.vz *= 1 - dt * 3; }   // wading through the river slows you

    // ROLL: a quick dodge in the direction you're moving (or forward), with the full-body roll clip
    // FLASH STEP (0.15, Bleach's shunpo; replaces the roll; Q / RB / ROLL): gone in a blink, ~5 m in the direction
    // you're pushing (forward if none), afterimage smears behind, then a crouched brake pose. Works in the air too
    // (once per jump). 0.6 s cooldown. Movement and aim stay yours the whole time.
    P.flashCd = (P.flashCd ?? 0) - dt;
    if (P.rollBuf > 0 && P.rollT <= 0 && P.flashCd <= 0 && P.mode === 'walk' && (P.ground || !P.airDashed) && !(P.kneelT > 0)) {
      P.rollBuf = 0;
      const mx = input.move.x || 0, my = (input.move.x || input.move.y) ? input.move.y : 1, l = Math.hypot(mx, my) || 1;
      const dx = (fwd.x * my + right.x * mx) / l, dz = (fwd.z * my + right.z * mx) / l;
      P.rollT = .13; P.flashCd = .6; P.rollV = { x: dx * 36, z: dz * 36 }; P.dashYaw = Math.atan2(dx, dz); P.airDashed = !P.ground;
      if (!P.ground) P.vy = Math.max(P.vy, 1.5); P.slideT = 0;
      ch.gear?.dash(true); P.shake = Math.max(P.shake ?? 0, .15);
    }
    if (P.rollT > 0) { P.rollT -= dt; P.vx = P.rollV.x; P.vz = P.rollV.z;
      if (P.rollT <= 0) { ch.gear?.dash(false); P.brakeT = P.ground ? .2 : 0; const k = 5 / 36; P.vx *= k; P.vz *= k; } }   // come out of it at a run
    if (P.ground) P.airDashed = false;
    if (P.brakeT > 0) P.brakeT -= dt;

    // ---- BODY (0.13). Three parts: where the BODY faces, how it LEANS, and which LEG clips play.
    const speed = Math.hypot(P.vx, P.vz), st = ch.state, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    // 1. Facing. Moving: the legs point where you move (up to 75 degrees off your aim); backwards = backpedal.
    //    Standing still: the FEET STAY PLANTED and only the torso turns with your aim, up to ~60 degrees; past that the
    //    body steps round to catch up (like real people and every modern third-person game). No more ice-skating spins.
    // 0.28 FREE RUN vs COMBAT (Uncharted / Fortnite / Gears; Epic's orientation warping in Lyra): just running, the hero
    // turns and runs where you go (the camera is free). Aiming, or within 1.5 s of a shot, he strafes: the body stays
    // on the aim, the legs turn toward the move at most ~60 deg and the rest of the twist goes up the spine; past ~115
    // deg he back-pedals. (Before: always strafing, legs up to 75 deg one way and the chest 72 back: a corkscrew.)
    const combat = !!P.aiming || (P.shotT ?? 9) < 1.5 || P.mode !== 'walk';
    P.combatK = (P.combatK ?? 0) + ((combat ? 1 : 0) - (P.combatK ?? 0)) * (1 - Math.exp(-dt / .12));
    let dir = 1, legOff = 0;
    if (speed > .6) { const lx = P.vx * right.x + P.vz * right.z, ly = P.vx * fwd.x + P.vz * fwd.z; let a = Math.atan2(lx, ly);
      if (combat) {
        P.back = Math.abs(a) > (P.back ? 1.75 : 2.05);              // backpedal, with a dead zone so it doesn't flicker on diagonals
        if (P.back) { dir = -1; a = a - Math.sign(a) * Math.PI; } legOff = Math.max(-1.05, Math.min(1.05, a));
      } else { P.back = false; legOff = a; } }
    else if (!combat && P.bodyYaw !== undefined) legOff = wrap(P.bodyYaw - P.yaw);   // stopping from a free run: stay facing the way he ran
    if (P.bodyYaw === undefined) P.bodyYaw = P.yaw;
    let turnStep = 0;
    if (P.mode === 'climb') P.bodyYaw = Math.atan2(-P.climbWall.nx, -P.climbWall.nz);
    else if (P.rollT > 0) P.bodyYaw = P.dashYaw;                     // flash step: the body points down the dash
    else if (speed > .6 || !P.ground || P.slideT > 0) {
      // AKIRA SLIDE (0.15): the body swings side-on to the slide (~55 degrees), like Kaneda's bike skid
      const want = P.slideT > 0 ? Math.atan2(P.vx, P.vz) + .95 : P.yaw + legOff, d = wrap(want - P.bodyYaw), rate = (P.ground ? (combat ? 15 : 11) : 6) * dt;    // turn speed limit: no snapping (0.28: a free-run turn is a carved arc, ~0.3 s for a full about-face)
      P.bodyYaw += Math.max(-rate, Math.min(rate, d * Math.min(1, dt * 12) * 3)) ; P.turning = false;
    } else {
      const d = wrap(P.yaw - P.bodyYaw);
      if (Math.abs(d) > 1.05) P.turning = true;
      if (P.turning) { const step = Math.sign(d) * Math.min(Math.abs(d), 5.5 * dt); P.bodyYaw += step; turnStep = 1.2;
        if (Math.abs(d) < .12) P.turning = false; }
    }
    P.bodyYaw = wrap(P.bodyYaw); P.legOff = wrap(P.bodyYaw - P.yaw);
    ch.root.position.copyFrom(P.pos); ch.root.rotation.y = P.bodyYaw + FACE;
    // torso turns back to the aim in combat (at most ~60 deg, shared over the three spine bones); free running: none,
    // he faces where he runs. Standing still the planted-feet turn (above) still applies, combat or not.
    const twMax = P.ground && speed < .6 ? 1.25 : 1.05 * (P.combatK ?? 0);
    // (0.28 at rest: the head turns first and the chest only part of the way: people look with the eyes and head, the
    //  torso follows; the head does the rest in style.js)
    st.twist = Math.max(-twMax, Math.min(twMax, -P.legOff * (1 - .45 * (ch.style?.restW ?? 0)))); st.pitch = P.pitch / 1.1;

    // 2. Lean: into speed-ups (forward), against braking (back), into turns (sideways), from the real acceleration.
    //    Plus a knee DIP when you land, deeper the harder you land. Small angles: it reads as weight, not as a wobble.
    const ax = (P.vx - (P.pvx ?? P.vx)) / Math.max(dt, 1e-3), az = (P.vz - (P.pvz ?? P.vz)) / Math.max(dt, 1e-3); P.pvx = P.vx; P.pvz = P.vz;
    const bf = { x: Math.sin(P.bodyYaw), z: Math.cos(P.bodyYaw) }, aF = (ax * bf.x + az * bf.z) * dir, aR = ax * bf.z - az * bf.x;
    const onFoot = P.ground && P.mode === 'walk' && P.rollT <= 0 && P.slideT <= 0;
    const leanF = onFoot ? Math.max(-.1, Math.min(.12, aF * .012 + (speed > 5.4 ? .05 : 0))) : 0, leanS = onFoot ? Math.max(-.12, Math.min(.12, aR * .01)) : 0;
    P.leanF = (P.leanF ?? 0) + (leanF - (P.leanF ?? 0)) * (1 - Math.exp(-dt / .12));
    P.leanS = (P.leanS ?? 0) + (leanS - (P.leanS ?? 0)) * (1 - Math.exp(-dt / .12));
    // 0.21 LEAN FROM THE ANKLES, not the waist: the whole body tilts as one line (the body pivots at the feet), so the
    // back stays straight. A little at a run, a bit more at a sprint, more while speeding up (sprint studies: the lean
    // of acceleration rises back to near-upright as top speed builds). The style layer keeps the trunk in line with it.
    const leanWant = onFoot && dir > 0 ? Math.min(.1, Math.max(0, speed - 1.5) * .019) + Math.max(-.06, Math.min(.12, aF * .011)) : 0;
    P.bodyLean = (P.bodyLean ?? 0) + (leanWant - (P.bodyLean ?? 0)) * (1 - Math.exp(-dt / .14));
    ch.root.rotation.x = 0; ch.root.rotation.z = P.leanS * .4;     // (0.26: the forward lean now comes from the pelvis up, as one mass: style.js)
    // HERO LANDING (0.14): a long fall lands on one knee, a held key pose for a beat, then he rises (anime / Marvel
    // games). Only from real falls and not at a sprint, so normal jumps never stop you. Jump or roll cancels it.
    if (P.impact > 11 && speed < 6 && P.mode === 'walk' && ch.pose) { ch.pose('Fixing_Kneeling', KNEEL); P.kneelT = .75; P.shake = .5; dust(); }
    if (P.kneelT > 0) { P.kneelT -= dt; P.vx *= Math.max(0, 1 - dt * 14); P.vz *= Math.max(0, 1 - dt * 14);
      if (P.kneelT <= 0 || input.jump || input.roll) { P.kneelT = 0; ch.clearFull(); } }
    if (P.impact) { P.dipV = (P.dipV ?? 0) - Math.min(1.6, P.impact * .14); P.impact = 0; }
    P.dip = (P.dip ?? 0) + (P.dipV ?? 0) * dt; P.dipV = (P.dipV ?? 0) + (-P.dip * 160 - (P.dipV ?? 0) * 18) * dt;    // a damped spring
    P.dip = Math.max(-.18, Math.min(.05, P.dip)); ch.root.position.y += P.dip;

    // 3. Legs.
    const crouch = (input.crouch || P.slideT > 0) && P.ground;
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
    if (!P.ground) {
      if (airPose && st.L !== 'NinjaJump_Land' && !(st.L === 'NinjaJump_Start' && P.air < .3)) ch.lower((P.leapK ?? 0) > .3 && P.vy > .5 ? 'Jump_Loop' : 'NinjaJump_Idle_Loop');
      // the landing clip starts ~0.1 s before touchdown (its first frame IS the tuck): legs open and reach for the
      // ground, then it absorbs, deep, and rises. Only when coming down slowly enough to stop; at a run he lands running.
      if (P.vy < -2 && hgt < -P.vy * .08 && P.air > .3 && speed < 3) ch.lower('NinjaJump_Land', 1.5, .06);
      P.air += dt; }
    if (P.ground || !airPose) {
      // landing: moving = flow straight back into the stride (the dip does the work); a drop standing still = land clip
      if (P.ground && P.air > .3 && speed < 3 && st.L !== 'NinjaJump_Land') ch.lower('NinjaJump_Land', 1.5, .15);
      if (P.ground) P.air = 0;
      // one smooth blend of idle / walk / jog / sprint by real speed, feet kept in step (chars.js GAIT); turning on
      // the spot plays a few slow steps
      const ls = P.slideT > 0 ? 0 : Math.max(speed, turnStep);
      P.lspeed = (P.lspeed ?? 0) + (ls - (P.lspeed ?? 0)) * (1 - Math.exp(-dt / .06));
      if (P.slideT > 0 && ch.lowerPose) ch.lowerPose('Fixing_Kneeling', .3);   // SLIDE legs (0.14): lead leg out, back knee down
      else if (st.L !== 'NinjaJump_Land' || speed > 1) ch.loco(P.lspeed, dir, crouch || P.brakeT > 0);
      st.fallL = 'loco';
    }
    // FEET (0.19, world/feet.js): planted feet stay put, strides match the real speed. Only on the ground, walking
    // about; off (eased out) in the air, dashing, sliding, kneeling, climbing and gliding
    if (ch.feet) { ch.feet.groundAt = world.groundAt; ch.feet.on = P.ground && P.mode === 'walk' && !(P.rollT > 0) && !(P.slideT > 0) && !(P.kneelT > 0); ch.feet.v = speed; }
    // 0.21 GUN AT REST: not firing for 1.5 s -> the gun comes down (carried by his side, muzzle low; at a run it swings
    // with the stride). Firing snaps it up at once (the shot itself never waits). Crouched, sprinting (tac sprint),
    // climbing or gliding keep their own arms.
    P.shotT = (P.shotT ?? 9) + dt;
    const sliding0 = P.slideT > 0, special = P.rollT > 0 || sliding0 || P.kneelT > 0 || P.mode !== 'walk';
    const tac = P.ground && P.mode === 'walk' && speed > 5.6 && P.shotT > .6 && !sliding0 && !(P.rollT > 0) && !P.aiming;
    const oneShot = ch.busy('Pistol_Shoot') || ch.busy('Pistol_Reload') || ch.busy('Spell_Simple_Shoot') || ch.busy('Punch_Cross') || ch.busy('Punch_Jab');
    const carry = P.shotT > 1.5 && !crouch && !special && !tac && !oneShot && !P.aiming;   // (0.23: aiming = gun up)   // (reload, melee, pulse keep their own arms)
    // REST: standing still with the gun down for a moment -> the relaxed stand (weight on one leg, feet under him)
    P.stillT = speed < .3 && P.ground && !P.turning && carry ? (P.stillT ?? 0) + dt : 0;
    const rest = P.stillT > .25;
    // a natural weight shift every 6-11 s (people never stand perfectly still)
    if (rest) { P.shiftT = (P.shiftT ?? 8) - dt; if (P.shiftT <= 0) { P.restSide = -(P.restSide ?? 1); P.shiftT = 6 + Math.random() * 5; } }
    if (ch.feet) { ch.feet.rest = rest ? 1 : 0; ch.feet.turning = !!P.turning;
      // RUN TALL (sprint coaching): the hips ride a little higher at a run, so the legs straighten under him instead of
      // the clips' crouched, knees-bent jog. The leg IK takes it back where a leg can't reach.
      // (0.26: no more run-tall lift (stiff, stilted legs); a slightly lower centre at a sprint, the driving, Sasuke-like line)
      const sprK0 = Math.min(1, Math.max(0, (speed - JOG) / (SPRINT - JOG)));   // 0.30: 0 at a jog, 1 at a full sprint
      ch.feet.lift = onFoot ? (rest ? .012 : -.015 * sprK0) : 0;   // (0.27 rest: knees soft, ready, not locked)    // (at rest: stand tall, the standing leg near straight)
      ch.feet.bobKeep = 1 - .6 * Math.min(1, Math.max(0, (speed - 1.2) / 2)); }   // keep only 40% of the clips' hip bounce at a run
    // ---- STYLE (0.14): feed the hero's style layer (world/style.js). Targets per move, eased so nothing snaps.
    const sty = ch.style;
    if (sty && !sty.hold) {
      const ease = (k, v, tau) => { sty[k] += (v - sty[k]) * (1 - Math.exp(-dt / tau)); };
      const sliding = P.slideT > 0 ? 1 : 0;
      // (0.21: the running hunch is gone: the posture controller keeps the back straight and the lean comes from the
      //  ankles. Hunch is left for the crouch and the glide)
      // (0.28: in the ninja tuck the chest folds over the knees, compact; upright it read as sitting cross-legged)
      const tuckAir = !P.ground && P.mode === 'walk' && /NinjaJump_(Idle|Start)/.test(st.L);
      ease('hunch', (crouch && !sliding ? .08 : 0) + (P.mode === 'glide' ? .25 : 0) + (tuckAir ? .3 : 0), .1);
      ease('proud', P.ground && speed < 2.5 && !sliding && !rest ? .15 : 0, .25);   // (at rest the heroic stand in style.js does the chest)
      ease('bank', P.leanS * 1.4, .12);
      ease('slide', 0, .08); ease('armTrail', 0, .1);                // (0.15: the slide is now the 'akira' key pose)
      // ANIME KEY POSES (world/style.js POSES): targets here, the style layer snaps to them smoothly
      // 0.20 TACTICAL SPRINT (replaces the Naruto run): at a sprint the gun goes up by the shoulder and the free arm pumps.
      // Fire and it drops straight back to the aim (shotT resets), so you can run-and-gun; it comes back 0.6 s after the last shot.
      const W = sty.want, T = sty.tau;
      W.ninja = 0; W.tac = tac ? 1 : 0; T.tac = tac ? .12 : .06;   // (snaps out fast when you fire)
      W.dash = P.rollT > 0 ? 1 : 0; T.dash = .03;
      W.brake = P.brakeT > 0 ? 1 : 0; T.brake = P.brakeT > 0 ? .04 : .12;
      W.akira = sliding; T.akira = sliding ? .06 : .12;
      W.land3 = P.kneelT > 0 ? 1 : 0; T.land3 = P.kneelT > 0 ? .05 : .16;
      // 0.28 AIR POSES: leap (up), tuck (top), reach (down); out in a snap on landing, the dip spring takes the impact
      const inAir = !P.ground && P.mode === 'walk' && !(P.rollT > 0) && (P.air > .04 || P.vy > 2), lk = P.leapK ?? 0, vy = P.vy;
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
      const keyPose = P.rollT > 0 || sliding || P.kneelT > 0 || P.brakeT > 0;
      sty.straight = P.ground && P.mode === 'walk' && !keyPose && !crouch ? 1 : 0;
      // 0.26 RUN LEAN, hips + chest + head as one mass: ~9 deg at a jog, ~16 at a sprint, up to ~6 more while speeding up
      const runK = Math.min(1, Math.max(0, (speed - 1.2) / (JOG - 1.2))), sprK = Math.min(1, Math.max(0, (speed - JOG) / (SPRINT - JOG)));
      const leanFwd = onFoot && dir > 0 && !P.aiming ? .157 * runK + .122 * sprK + Math.max(-.05, Math.min(.1, aF * .012)) : 0;
      sty.trunk = leanFwd + (rest ? .05 : 0);                           // (standing: a touch forward so the head sits over the feet, not behind)
      ease('pelvisFix', (speed > 1.2 || rest) && !keyPose ? 1 : 0, .12);   // (0.27: at rest too: a neutral pelvis, stomach in)
      ease('twist', onFoot && speed > 1.2 && !P.aiming ? .1 * runK + .05 * sprK : 0, .15);   // counter-twist (rad)
      sty.curve = speed > 1.5 ? .85 : rest ? .8 : 0;                   // straighten a rounded upper back (running, and at rest: no slouch)
      sty.swag = carry && P.ground && !keyPose ? 1 : 0;               // 0.36 the hero's swagger: gun down, on his feet (style.js)
      sty.carry = carry ? 1 : 0; sty.carryTau = .15;                   // (down in ~0.4 s, relaxed; up again in a snap)
      sty.freeArm = (carry || tac) && !keyPose && !oneShot ? 1 : 0;
      // 0.23 two-handed grip whenever the gun is up (hip fire and aiming); not while reloading, punching or pulsing
      const armsBusy = ch.busy('Pistol_Reload') || ch.busy('Spell_Simple_Shoot') || ch.busy('Punch_Cross') || ch.busy('Punch_Jab');
      sty.ads = P.ads;
      // 0.39 the point the crosshair is on (40 m out along the camera): the gun hold points the gun at it (style.js)
      sty.aimPt = cam.position.add(cam.getDirection(Vector3.Forward()).scale(40));
      sty.support = !carry && !tac && !armsBusy && !keyPose && P.mode === 'walk' ? 1 : 0;
      sty.v = P.ground ? speed : 0; sty.air = P.ground ? 0 : 1;
      ch.gear?.sparks(sliding > 0 && P.ground);
      const yr = (P.bodyYaw - (P.pBodyYaw ?? P.bodyYaw)); P.pBodyYaw = P.bodyYaw;
      ease('lead', Math.max(-.35, Math.min(.35, Math.atan2(Math.sin(yr), Math.cos(yr)) / Math.max(dt, 1e-3) * .07)), .1);
      sty.coil = Math.max(0, -(P.dip ?? 0) * 2.6);
      // recoil: a spring kicked by each shot (combat.js adds to P.recoilV)
      P.recoilV = (P.recoilV ?? 0) + (-sty.recoil * 260 - (P.recoilV ?? 0) * 22) * dt; sty.recoil += P.recoilV * dt;
    }
    // upper body: aim, or (0.21) the relaxed base when the gun is carried: the clip's natural idle upper body, with the
    // arms then placed by the style layer's arm controller. Shooting and reloading are one-shots on top (combat.js).
    // (0.14-0.20 used a two-handed low-ready carry at a run and held the aim standing still: it read as a stiff demo.)
    st.fallU = carry ? 'Idle_Loop' : 'aim';
    if (P.dbgUpper) st.fallU = P.dbgUpper;   // (tests: force an upper-body base)
    if (!ch.busy('Pistol_Shoot') && !ch.busy('Pistol_Reload') && !ch.busy('Spell_Simple_Shoot') && !ch.busy('Punch_Cross') && !ch.busy('Punch_Jab')) ch.upper(st.fallU);
    P.crouch = crouch; P.speed = crouch ? .5 : 1;
    ch.update(dt);

    // camera: over the right shoulder, pitched with the aim; recoil kick eases back
    P.kick *= Math.max(0, 1 - dt * 12);
    const pitch = P.pitch - P.kick, cp = Math.cos(pitch), sp2 = Math.sin(pitch);
    cam.fov += ((P.slideT > 0 ? 1.12 : speed > 5.4 ? 1.06 : 1.0) * (1 - (1 - ADS_FOV) * P.ads) - cam.fov) * Math.min(1, dt * (P.aiming ? 14 : 6));   // (0.23: zooms in when aiming)   // speed feel: FOV opens when sprinting / sliding
    P.eye = (P.eye ?? 1.6) + ((P.slideT > 0 ? .95 : P.crouch ? 1.15 : 1.6) - (P.eye ?? 1.6)) * Math.min(1, dt * 10);   // camera drops when you crouch
    // 0.10 SPRING ARM (like Unreal's camera boom): the camera never goes inside a wall or a box. Walk the line from
    // the hero's head out to where the camera wants to be; stop just before the first solid. It snaps in fast and
    // eases back out, so it doesn't jitter along walls.
    const solidAt = (x, y, z) => { for (const c of world.cols) if (x > c.x0 - .2 && x < c.x1 + .2 && z > c.z0 - .2 && z < c.z1 + .2 && y < c.top + .2 && y > (c.bot ?? -99)) return true; return false; };
    const head = new Vector3(P.pos.x, P.pos.y + P.eye, P.pos.z);
    // 0.20 SHOULDER SWAP (X): the camera slides to the other shoulder (peek round the left side of cover)
    if (input.shoulder) P.shoulder = -(P.shoulder ?? 1);
    P.sh = (P.sh ?? 1) + ((P.shoulder ?? 1) - (P.sh ?? 1)) * Math.min(1, dt * 10);
    const sideMax = (.8 - .2 * P.ads) * P.sh;                        // (0.23: aiming pulls the camera in over the shoulder)
    let side = sideMax; for (let k = 1; k <= 4; k++) if (solidAt(head.x + right.x * sideMax * k / 4, head.y, head.z + right.z * sideMax * k / 4)) { side = sideMax * (k - 1) / 4; break; }
    const pivot = head.addInPlace(right.scale(side));
    const look = new Vector3(fwd.x * cp, -sp2, fwd.z * cp);
    const armLen = 2.9 - 1.2 * P.ads;
    let arm = armLen; for (let k = 1; k <= 12; k++) { const t = armLen * k / 12; if (solidAt(pivot.x - look.x * t, pivot.y - look.y * t, pivot.z - look.z * t)) { arm = Math.max(.4, armLen * (k - 1) / 12); break; } }
    P.arm = arm < (P.arm ?? 2.9) ? arm : (P.arm ?? 2.9) + (arm - (P.arm ?? 2.9)) * Math.min(1, dt * (P.aiming ? 14 : 4));
    cam.position.copyFrom(pivot).subtractInPlace(look.scale(P.arm)); cam.position.y = Math.max(cam.position.y, P.pos.y + .4, world.groundAt(cam.position.x, cam.position.z) + .35);   // never under the hill
    cam.setTarget(pivot.add(look.scale(10)));
    // camera shake (hero landing, signal pulse): small, quick, decays; never on the aim itself
    if (P.shake > 0) { P.shake = Math.max(0, P.shake - dt * 2.2); const a = P.shake * P.shake * .09; cam.position.x += (Math.random() - .5) * a; cam.position.y += (Math.random() - .5) * a; }
    if (P.photo) {   // (tests / screenshots: a camera in front of the hero, looking back at him; P.photo = {d, h, a})
      const a = P.yaw + (P.photo.a || 0), d = P.photo.d || 2.2, c = new Vector3(P.pos.x + Math.sin(a) * d, P.pos.y + (P.photo.h ?? 1.45), P.pos.z + Math.cos(a) * d);
      cam.position.copyFrom(c); cam.setTarget(new Vector3(P.pos.x, P.pos.y + (P.photo.th ?? 1.2), P.pos.z)); }
  };
  P.cam = cam; P.ch = ch;
  return P;
}
