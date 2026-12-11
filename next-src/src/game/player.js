// PLAYER: third-person, over the right shoulder (the default view in Fortnite / most TPS).
// Movement in metres per second, gravity, jump, 15 cm steps (kerbs) taken without jumping, and walls you can't
// walk through (circle vs the street's collider boxes). The body turns to face where you aim.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';

const R = .35, STEP = .45, G = 22, JUMP = 7.2, JOG = 4.4, SPRINT = 6.8, ACC = 14;
const FACE = 0;                                                 // (the body model already faces +z after loading)

export function makePlayer(scene, world, ch, input) {
  const P = { pos: new Vector3(-1.5, 0, -14), vy: 0, yaw: 0, pitch: .05, vx: 0, vz: 0, ground: true, kick: 0 };
  const cam = new UniversalCamera('pcam', new Vector3(0, 2, -44), scene);
  cam.minZ = .05; cam.fov = 1.0; cam.inputs.clear(); scene.activeCamera = cam;
  const fwd = new Vector3(), right = new Vector3();

  function collide() {                                          // push the body out of any box taller than a step
    for (const c of world.cols) {
      if (c.top <= P.pos.y + STEP) continue;
      const nx = Math.max(c.x0, Math.min(P.pos.x, c.x1)), nz = Math.max(c.z0, Math.min(P.pos.z, c.z1));
      const dx = P.pos.x - nx, dz = P.pos.z - nz, d = Math.hypot(dx, dz);
      if (d < R) {
        if (d > 1e-5) { P.pos.x = nx + dx / d * R; P.pos.z = nz + dz / d * R; }
        else { const ex = [P.pos.x - c.x0, c.x1 - P.pos.x, P.pos.z - c.z0, c.z1 - P.pos.z], m = Math.min(...ex), i = ex.indexOf(m);   // (inside: leave by the nearest face)
          if (i === 0) P.pos.x = c.x0 - R; else if (i === 1) P.pos.x = c.x1 + R; else if (i === 2) P.pos.z = c.z0 - R; else P.pos.z = c.z1 + R; }
      }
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
    const sp = input.sprint ? SPRINT : JOG, tx = (fwd.x * input.move.y + right.x * input.move.x) * sp, tz = (fwd.z * input.move.y + right.z * input.move.x) * sp;
    const k = Math.min(1, ACC * dt * (P.ground ? 1 : .35));     // less control in the air
    P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k;
    P.pos.x += P.vx * dt; P.pos.z += P.vz * dt; collide();
    const fl = floorAt(P.pos.x, P.pos.z, P.pos.y);
    if (P.ground && input.jump) { P.vy = JUMP; P.ground = false; }
    P.vy -= G * dt; P.pos.y += P.vy * dt;
    if (P.pos.y <= fl) { if (fl - P.pos.y < STEP || P.vy < 0) { P.pos.y = fl; P.vy = 0; P.ground = true; } }
    else if (P.pos.y > fl + .05) P.ground = false;

    // body: position, face the aim, pick the animation
    ch.root.position.copyFrom(P.pos); ch.root.rotation.y = P.yaw + FACE;
    const speed = Math.hypot(P.vx, P.vz);
    ch.play(!P.ground ? 'Jump_Loop' : speed > 5.4 ? 'Sprint_Loop' : speed > .6 ? 'Jog_Fwd_Loop' : 'Pistol_Idle_Loop');
    ch.update(dt);

    // camera: over the right shoulder, pitched with the aim; recoil kick eases back
    P.kick *= Math.max(0, 1 - dt * 12);
    const pitch = P.pitch - P.kick, cp = Math.cos(pitch), sp2 = Math.sin(pitch);
    const pivot = new Vector3(P.pos.x, P.pos.y + 1.6, P.pos.z).addInPlace(right.scale(.8));
    const look = new Vector3(fwd.x * cp, -sp2, fwd.z * cp);
    cam.position.copyFrom(pivot).subtractInPlace(look.scale(2.9)); cam.position.y = Math.max(cam.position.y, P.pos.y + .4);
    cam.setTarget(pivot.add(look.scale(10)));
  };
  P.cam = cam;
  return P;
}
