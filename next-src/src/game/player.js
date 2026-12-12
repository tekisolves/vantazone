// PLAYER: third-person, over the right shoulder (the default view in Fortnite / most TPS).
// Movement in metres per second, gravity, jump, 15 cm steps (kerbs) taken without jumping, and walls you can't
// walk through (circle vs the street's collider boxes). The body turns to face where you aim.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';

const R = .35, STEP = .45, G = 22, JUMP = 7.2, JOG = 4.4, SPRINT = 6.8, ACC = 14;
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

  P.update = function (dt) {
    input.poll(dt);
    const lk = input.consumeLook();
    P.yaw += lk.dx; P.pitch = Math.max(-1.1, Math.min(1.2, P.pitch + lk.dy));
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
      const f = Math.max(0, 1 - dt * (drop > .08 ? .1 : 1.6)); P.slideV.x *= f; P.slideV.z *= f;
      P.slideV.x -= gx * 8 * dt; P.slideV.z -= gz * 8 * dt;
      P.vx = P.slideV.x; P.vz = P.slideV.z;
      if (input.jump && P.ground) { P.slideT = 0; input.crouch = false; }   // slide-jump keeps the speed
      if (P.slideT <= 0 || Math.hypot(P.vx, P.vz) < 3) { P.slideT = 0; if (input.sprint) input.crouch = false; }
    }
    const sp = (input.sprint ? SPRINT : JOG) * (input.crouch ? .5 : 1), tx = (fwd.x * input.move.y + right.x * input.move.x) * sp, tz = (fwd.z * input.move.y + right.z * input.move.x) * sp;
    const k = P.slideT > 0 || P.mode !== 'walk' ? 0 : Math.min(1, ACC * dt * (P.ground ? 1 : .35));     // less control in the air, none mid-slide
    P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k;
    P.pos.x += P.vx * dt; P.pos.z += P.vz * dt; collide();
    const fl = floorAt(P.pos.x, P.pos.z, P.pos.y);
    if (P.ground && input.jump && P.rollT <= 0) { P.vy = JUMP; P.ground = false; P.jumped = true; input.crouch = false; }
    if (P.mode === 'glide') P.vy = Math.max(P.vy - G * .35 * dt, -2.2);              // the glider holds you up: slow sink
    else if (P.mode !== 'climb') P.vy -= G * dt;
    P.pos.y += P.vy * dt;
    if (P.pos.y <= fl) { if (fl - P.pos.y < STEP || P.vy < 0) { P.pos.y = fl; P.vy = 0; P.ground = true; } }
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
    if (input.roll && P.ground && P.rollT <= 0) { P.rollT = .75; ch.full('Roll'); const mx = input.move.x || 0, my = (input.move.x || input.move.y) ? input.move.y : 1, l = Math.hypot(mx, my) || 1;
      P.rollV = { x: (fwd.x * my + right.x * mx) / l * 7.5, z: (fwd.z * my + right.z * mx) / l * 7.5 }; }
    if (P.rollT > 0) { P.rollT -= dt; P.vx = P.rollV.x; P.vz = P.rollV.z; if (P.rollT <= 0) ch.clearFull(); }

    // BODY: legs point where you move (up to 75 degrees off your aim), the torso twists back to the aim.
    // Moving backwards = the legs face forward and the run plays in reverse (a backpedal).
    const speed = Math.hypot(P.vx, P.vz), st = ch.state;
    let legOff = 0, dir = 1;
    if (speed > .6) { const lx = P.vx * right.x + P.vz * right.z, ly = P.vx * fwd.x + P.vz * fwd.z; let a = Math.atan2(lx, ly);
      P.back = Math.abs(a) > (P.back ? 1.65 : 2.05);                // backpedal, with a dead zone so it doesn't flicker on diagonals
      if (P.back) { dir = -1; a = a - Math.sign(a) * Math.PI; } legOff = Math.max(-1.3, Math.min(1.3, a)); }
    P.legOff += (legOff - P.legOff) * Math.min(1, dt * 10);
    ch.root.position.copyFrom(P.pos); ch.root.rotation.y = P.mode === 'climb' ? Math.atan2(-P.climbWall.nx, -P.climbWall.nz) : P.yaw + P.legOff + FACE;   // (climbing: face the wall)
    st.twist = -P.legOff; st.pitch = P.pitch / 1.1;                // (pitch -> aim-up / aim-down pose blend)
    const crouch = (input.crouch || P.slideT > 0) && P.ground;
    if (!P.ground) { if (st.L !== 'Jump_Start') ch.lower('Jump_Loop'); P.air += dt; }
    else {
      if (P.air > .35) ch.lower('Jump_Land'); P.air = 0;
      // legs: one smooth blend of idle / walk / jog / sprint by real speed, feet kept in step (chars.js GAIT)
      P.lspeed = (P.lspeed ?? 0) + (speed - (P.lspeed ?? 0)) * Math.min(1, dt * 8);   // (eased: no pops when you tap a key)
      if (st.L !== 'Jump_Land' || speed > 1.5) ch.loco(P.slideT > 0 ? 0 : P.lspeed, dir, crouch);
      st.fallL = 'loco';
    }
    if (P.jumped) { ch.lower('Jump_Start'); P.jumped = false; }
    // upper body: aim (or pump the arms when sprinting); shooting and reloading are one-shots on top (combat.js)
    P.sprintArms = P.ground && speed > (P.sprintArms ? 5.0 : 5.8);   // (dead zone: arms don't flicker between aim and pump)
    st.fallU = P.sprintArms ? 'Sprint_Loop' : 'aim';
    if (!ch.busy('Pistol_Shoot') && !ch.busy('Pistol_Reload')) ch.upper(st.fallU);
    P.crouch = crouch; P.speed = crouch ? .5 : 1;
    ch.update(dt);

    // camera: over the right shoulder, pitched with the aim; recoil kick eases back
    P.kick *= Math.max(0, 1 - dt * 12);
    const pitch = P.pitch - P.kick, cp = Math.cos(pitch), sp2 = Math.sin(pitch);
    cam.fov += ((P.slideT > 0 ? 1.12 : speed > 5.4 ? 1.06 : 1.0) - cam.fov) * Math.min(1, dt * 6);   // speed feel: FOV opens when sprinting / sliding
    P.eye = (P.eye ?? 1.6) + ((P.slideT > 0 ? .95 : P.crouch ? 1.15 : 1.6) - (P.eye ?? 1.6)) * Math.min(1, dt * 10);   // camera drops when you crouch
    // 0.10 SPRING ARM (like Unreal's camera boom): the camera never goes inside a wall or a box. Walk the line from
    // the hero's head out to where the camera wants to be; stop just before the first solid. It snaps in fast and
    // eases back out, so it doesn't jitter along walls.
    const solidAt = (x, y, z) => { for (const c of world.cols) if (x > c.x0 - .2 && x < c.x1 + .2 && z > c.z0 - .2 && z < c.z1 + .2 && y < c.top + .2 && y > (c.bot ?? -99)) return true; return false; };
    const head = new Vector3(P.pos.x, P.pos.y + P.eye, P.pos.z);
    let side = .8; for (let k = 1; k <= 4; k++) if (solidAt(head.x + right.x * .8 * k / 4, head.y, head.z + right.z * .8 * k / 4)) { side = .8 * (k - 1) / 4; break; }
    const pivot = head.addInPlace(right.scale(side));
    const look = new Vector3(fwd.x * cp, -sp2, fwd.z * cp);
    let arm = 2.9; for (let k = 1; k <= 12; k++) { const t = 2.9 * k / 12; if (solidAt(pivot.x - look.x * t, pivot.y - look.y * t, pivot.z - look.z * t)) { arm = Math.max(.4, 2.9 * (k - 1) / 12); break; } }
    P.arm = arm < (P.arm ?? 2.9) ? arm : (P.arm ?? 2.9) + (arm - (P.arm ?? 2.9)) * Math.min(1, dt * 4);
    cam.position.copyFrom(pivot).subtractInPlace(look.scale(P.arm)); cam.position.y = Math.max(cam.position.y, P.pos.y + .4, world.groundAt(cam.position.x, cam.position.z) + .35);   // never under the hill
    cam.setTarget(pivot.add(look.scale(10)));
    if (P.photo) {   // (tests / screenshots: a camera in front of the hero, looking back at him; P.photo = {d, h, a})
      const a = P.yaw + (P.photo.a || 0), d = P.photo.d || 2.2, c = new Vector3(P.pos.x + Math.sin(a) * d, P.pos.y + (P.photo.h ?? 1.45), P.pos.z + Math.cos(a) * d);
      cam.position.copyFrom(c); cam.setTarget(new Vector3(P.pos.x, P.pos.y + (P.photo.th ?? 1.2), P.pos.z)); }
  };
  P.cam = cam; P.ch = ch;
  return P;
}
