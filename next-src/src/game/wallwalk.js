// 0.58 WALL-WALK (Khaya: "parkour and wall-walk on everything, like Spider-Man but using vanta").
//
// The Signal holds his feet to any wall: building fronts, crates, the tower, tree trunks. He stands on the wall the way
// he stands on the ground (feet on it, body straight out from it) and walks or runs on it in any direction, round its
// corners, over the top onto the roof, down to the ground, and back off a roof's edge onto the wall below.
//
// How the best do it, and what we take:
//  - SURFACE-ALIGNED BODY (Spider-Man, Spyder, Catlike Coding's climbing): the body's up is the wall's normal and the
//    feet stay on the face; the run cycle plays as on the ground, so it reads as walking, not as a climb.
//  - WALL-RELATIVE CONTROLS: stick up = up the wall, stick sideways = along it, the way the camera sees it.
//  - LATCHED INPUT through transitions (Spider-Man, Mario Galaxy): when the surface turns under him (over a roof edge,
//    round a corner) the stick keeps meaning what it meant until you let go, so holding "forward" over a roof edge
//    keeps him walking down the wall instead of flipping back up.
//  - CORNERS without a snap: the colliders are boxes, so every edge is known exactly (no ray guessing). Outer corners
//    wrap him round onto the next face; inner corners (a second wall in the way) step him onto it; the body turns
//    through the corner over ~0.15 s.
//  - A clear way off: jump = a wall jump out and up; crouch = let go; sprint or Rush off a roof edge = leap, a walk = stick.
// Box walls only take this (and tree trunks); rock faces keep the 0.46 rock climb (they're land, not walls).
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';

export const WALLWALK = {
  walk: 3.4, run: 9.5, rush: 27,     // speeds on the wall (m/s): stick, sprint, Rush (Q held, on the Rush meter)
  acc: 24, rushAcc: 70,              // how fast he gets to speed on it
  enter: [.36, .15],                 // seconds for the body to turn onto the wall: strolling up to it, and at a run (28 Dec: slowly it is one easy step up, nothing breaks)
  hard: 11,                          // hitting it faster than this (m/s) breaks blocks off it and his knees take the blow; slower, not a scratch
  along: { out: .54, up: .84 },      // (0.126: 33 degrees off the wall, was 25: further out and he is held there by speed, not standing beside it)
  climb: { pitch: .52, off: .09, from: 4, to: 8 },   // 0.126 running UP one (m/s): the whole of him tips toward where he is going (rad), feet striking the wall ahead of him; it is not a jog on a floor stood on end
  // before: { out: .42, up: .90 }      // running ALONG a wall (Prince of Persia): his body leans back toward upright, feet on the wall, the near hand on it. How much of him points out from it, and up
  runFrom: 5.5,                      // jumping beside a wall faster than this takes him along it
  jumpOut: 7.5, jumpUp: 6.2,         // the wall jump: out from the wall and up (m/s)
  reStick: .3,                       // after a jump off, this long before a wall takes him again
  edgeWrapMax: 6.2,                  // walking off a roof edge slower than this (m/s) takes him over onto the wall; faster = a leap
  dash: 24, dashT: .24, dashCd: .5,  // 0.69 the flash step along a wall (tap Q / RB / SLIDE): m/s, seconds, seconds before the next
  tap: .16, full: 1.0, chargeOut: 6, chargeUp: 11,   // 0.69 the charged wall jump: hold jump, let go; how much it adds at full charge
  edgeDrop: 2.5,                     // only edges with at least this drop below (no curbs, no crates)
};
const EPS = .03, UP = new Vector3(0, 1, 0), M = new Matrix();

export function makeWallWalk(P, world, hooks = {}) {
  const W = { s: null, k: 0, q: new Quaternion(), fwd: new Vector3(0, 1, 0), v: new Vector3(), jh: -1, dashing: 0, latch: null, off: new Vector3(), cool: 0, lastTop: null };
  P.ww = W; W.world = world;   // (tests read the colliders here)
  const plane = s => s.ax === 'y' ? s.c.bot : s.ax === 'x' ? (s.sg > 0 ? s.c.x1 : s.c.x0) : (s.sg > 0 ? s.c.z1 : s.c.z0);
  const normal = (s, p) => {
    if (s.circ) { const dx = p.x - s.c.cx, dz = p.z - s.c.cz, d = Math.hypot(dx, dz) || 1; return new Vector3(dx / d, 0, dz / d); }
    if (s.ax === 'y') return new Vector3(0, -1, 0);                 // (a ceiling: out from it is down)
    return s.ax === 'x' ? new Vector3(s.sg, 0, 0) : new Vector3(0, 0, s.sg); };
  const tangent = n => new Vector3(-n.z, 0, n.x);
  const onFace = (s, p) => { if (s.circ) { const n = normal(s, p); p.x = s.c.cx + n.x * (s.c.r + EPS); p.z = s.c.cz + n.z * (s.c.r + EPS); }
    else if (s.ax === 'y') p.y = s.c.bot - EPS;
    else if (s.ax === 'x') p.x = plane(s) + s.sg * EPS; else p.z = plane(s) + s.sg * EPS; return p; };
  const inBox = (c, x, y, z, m = 0) => x > c.x0 - m && x < c.x1 + m && z > c.z0 - m && z < c.z1 + m && y < c.top && y > (c.bot ?? -99);
  const boxAt = (x, y, z, not) => { for (const c of world.cols) if (c !== not && inBox(c, x, y, z)) return c; return null; };
  const baseAt = (x, z, y) => { let h = world.groundAt(x, z); for (const c of world.cols) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && c.top <= y + .1) h = Math.max(h, c.top); return h; };
  const faceOf = (c, nx, nz) => Math.abs(nx) >= Math.abs(nz) ? { c, ax: 'x', sg: Math.sign(nx) || 1 } : { c, ax: 'z', sg: Math.sign(nz) || 1 };

  // ---- on: start walking on surface s (from the ground, the air, or a roof edge)
  function on(s, opts = {}) {
    const from = P.pos.clone(); W.s = s; W.yaw = P.bodyYaw ?? 0; P.mode = 'wall'; P.ground = false; P.vx = P.vz = P.vy = 0;
    P.rush = false; P.wallRun = 0; P.rollT = 0; P.climbWall = null;
    const p = onFace(s, P.pos); if (opts.y !== undefined) p.y = opts.y;
    W.off.copyFrom(from).subtractInPlace(p);            // the body slides onto the face as it turns (never a pop)
    const n = normal(s, p);
    W.fwd.copyFrom(opts.fwd ?? UP); W.v.copyFrom(opts.v ?? W.fwd.scale(Math.min(4, opts.speed ?? 2)));
    if (!opts.latch?.run) W.lean = 0; W.latch = opts.latch ?? null; W.rushing = !!opts.rush;
    W.q.copyFrom(target(n));
    hooks.enter?.(s); }
  function off(kind, n) { if (W.dashing > 0) hooks.dash?.(false); W.dashing = 0; W.jh = -1; P.mode = 'walk'; W.s = null; W.latch = null;
    // upright again by the shortest turn (the wall's normal back to up): heading up the wall = facing it, heading down = facing out, along = along
    if (n) { const fx = W.fwd.x - n.x * W.fwd.y, fz = W.fwd.z - n.z * W.fwd.y; if (fx * fx + fz * fz > 1e-4) P.bodyYaw = Math.atan2(fx, fz); }
    hooks.leave?.(kind); }

  function target(n) {
    let f = W.fwd.subtract(n.scale(Vector3.Dot(W.fwd, n))); if (f.lengthSquared() < 1e-3) f = Math.abs(n.y) > .9 ? new Vector3(Math.sin(W.yaw || 0), 0, Math.cos(W.yaw || 0)) : UP.subtract(n.scale(n.y)); f.normalize();
    let u = n; const a = W.lean || 0; if (a > .01) { const A = WALLWALK.along; u = n.scale(1 - a * (1 - A.out)).addInPlace(UP.scale(a * A.up)); u.subtractInPlace(f.scale(Vector3.Dot(u, f))); u.normalize(); }
    let g = f; const c = W.up || 0; if (c > .01) { const t = c * WALLWALK.climb.pitch, cs = Math.cos(t), sn = Math.sin(t), u0 = u; u = u0.scale(cs).addInPlace(f.scale(sn)); g = f.scale(cs).subtractInPlace(u0.scale(sn)); }
    const r = Vector3.Cross(u, g); Matrix.FromXYZAxesToRef(r, u, g, M); return Quaternion.FromRotationMatrix(M); }

  // ---- try: called each frame in walk mode: a wall to step onto, or a roof edge to go over
  W.try = (wall, input, hdg, dt) => {
    W.cool = Math.max(0, W.cool - dt);
    if (P.mode !== 'walk' || W.cool > 0 || P.rollT > 0 || P.kneelT > 0 || P.knocked > 0) return false;
    // 1. into a wall: pushing into it (or a Rush into it), and it's taller than a vault
    // (28 Dec: a gentle push is enough, if he leans on it a moment: strolling up to a wall takes him onto it as easily as running does)
    const leans = wall && input.move.y > .22 && (-wall.nx * hdg.x - wall.nz * hdg.z) > .55; W.leanT = leans ? (W.leanT || 0) + dt : 0;
    if (wall && (input.move.y > .7 || W.leanT > .16 || P.rush) && (-wall.nx * hdg.x - wall.nz * hdg.z) > .55 && wall.c.top - P.pos.y > 1.1) {
      const spd = Math.hypot(P.vx, P.vz);
      if (wall.circ && (P.rush || spd > WALLWALK.run)) return false;   // (a tree only takes him at a walk or a run: a Rush or a flat-out sprint through the woods goes round them)
      if (!(spd > 4.5 && wall.c.top - P.pos.y <= 1.35 && P.ground)) {   // (the speed vault takes low ones at a run)
        const s = wall.circ ? { c: wall.c, circ: true } : faceOf(wall.c, wall.nx, wall.nz);
        const rush = P.rush || (input.rollHeld && P.rushE > 0);
        W.soft = Math.max(0, Math.min(1, 1 - (spd - 3) / 6)); if (spd > WALLWALK.hard) { P.dipV = (P.dipV ?? 0) - 2.2; hooks.thud?.(Math.min(1, spd / 45)); }
        if (rush && spd > WALLWALK.hard) hooks.impact?.(new Vector3(P.pos.x - wall.nx * .12, P.pos.y + 1.2, P.pos.z - wall.nz * .12), Math.min(1, spd / 12) * .8 + .2);   // (a Rush into a face breaks blocks off it)
        on(s, { y: P.pos.y + .08, speed: Math.max(2, spd * .8), rush }); return true; } }
    // 1b. a jump with a roof over him, the jump held: his feet go to the ceiling
    if (!P.ground && input.jump && P.vy > 0) for (const c of world.cols) if (c.bot !== undefined && c.bot - P.pos.y > 1.2 && c.bot - P.pos.y < 2.2 && P.pos.x > c.x0 && P.pos.x < c.x1 && P.pos.z > c.z0 && P.pos.z < c.z1) {
      const h = Math.hypot(P.vx, P.vz), f = h > .5 ? new Vector3(P.vx / h, 0, P.vz / h) : new Vector3(Math.sin(P.bodyYaw ?? 0), 0, Math.cos(P.bodyYaw ?? 0)); W.soft = .6; W.yaw = P.bodyYaw ?? 0; on({ c, ax: 'y', sg: -1 }, { fwd: f, v: f.scale(h) }); return true; }
    // 2. off a roof edge at a walk: over onto the wall below, head first down it (Spider-Man)
    if (P.ground) { W.lastTop = null; for (const c of world.cols) if (Math.abs(c.top - P.pos.y) < .06 && inBox(c, P.pos.x, c.top - .01, P.pos.z, .12)) { W.lastTop = c; break; } }
    else if (W.lastTop && P.sinceGround < .12 && !P.jumped && !(P.jumpedAir) && P.vy <= .2 && !P.rush && !input.sprint && Math.hypot(P.vx, P.vz) < WALLWALK.edgeWrapMax
             && Math.hypot(input.move.x, input.move.y) > .3) {
      const c = W.lastTop, x = P.pos.x, z = P.pos.z;
      const over = [x - c.x1, c.x0 - x, z - c.z1, c.z0 - z], m = Math.max(...over), i = over.indexOf(m);
      if (m > -.05 && c.top - baseAt(x + (i === 0 ? .6 : i === 1 ? -.6 : 0), z + (i === 2 ? .6 : i === 3 ? -.6 : 0), c.top - 1) > WALLWALK.edgeDrop) {
        const s = i < 2 ? { c, ax: 'x', sg: i === 0 ? 1 : -1 } : { c, ax: 'z', sg: i === 2 ? 1 : -1 };
        const sp = Math.max(1.5, Math.hypot(P.vx, P.vz));
        W.lastTop = null;
        on(s, { y: c.top - .1, fwd: new Vector3(0, -1, 0), v: new Vector3(0, -sp, 0), latch: { up: new Vector3(0, -1, 0), rt: hooks.right?.() ?? new Vector3(1, 0, 0) } });
        return true; } }
    return false; };

  // ---- run: in the air beside a wall at speed: along it, for as long as he likes. Until you let the stick go, forward means on along the wall, toward it means up, away means down
  // the nearest upright face within arm's reach beside him (he needn't be rubbing along it)
  W.beside = (reach = .95) => { let best = null, bd = reach; const { x, y, z } = P.pos; for (const c of world.cols) { if (c.top < y + 1.4 || y + .6 < (c.bot ?? -99)) continue;
      const inX = x > c.x0 && x < c.x1, inZ = z > c.z0 && z < c.z1; for (const [on, d, nx, nz] of [[inZ, c.x0 - x, -1, 0], [inZ, x - c.x1, 1, 0], [inX, c.z0 - z, 0, -1], [inX, z - c.z1, 0, 1]]) if (on && d > -.1 && d < bd) { bd = d; best = { c, nx, nz }; } } return best; };
  W.run = (wall, camRight) => { if (W.cool > 0 || P.knocked > 0) return false; const s = wall.circ ? null : faceOf(wall.c, wall.nx, wall.nz); if (!s) return false; const n = normal(s, P.pos), v = new Vector3(P.vx, 0, P.vz); v.subtractInPlace(n.scale(Vector3.Dot(v, n))); const sp = v.length(); if (sp < WALLWALK.runFrom) return false; v.scaleInPlace(1 / sp);
    W.soft = 0; W.lean = .5; on(s, { fwd: v.clone(), v: v.scale(sp).addInPlace(UP.scale(Math.max(0, Math.min(3, P.vy)))), latch: { up: v.clone(), rt: UP.scale(Vector3.Dot(camRight, n) < 0 ? 1 : -1), run: true }, rush: P.rush }); return true; };

  // ---- on a ceiling: he walks on it the way he walks on the ground, the way the camera sees it. Its edge takes him up round the outside, a wall in the way takes him down it
  function ceiling(dt, input, camRight, jumpEdge) {
    const s = W.s, c = s.c, p = P.pos, mx = input.move.x, my = input.move.y, mag = Math.min(1, Math.hypot(mx, my)); if (mag < .2) W.latch = null;
    if (Math.abs(p.y - c.bot) > .6) { off('lost'); return; }
    const rt = W.latch ? W.latch.rt : new Vector3(camRight.x, 0, camRight.z).normalize(), up = W.latch ? W.latch.up : new Vector3(-rt.z, 0, rt.x), rush = input.rollHeld && P.rushE > 0; W.rushing = rush;
    const want = up.scale(my).addInPlace(rt.scale(mx)); if (want.length() > 1) want.normalize(); want.y = 0; want.scaleInPlace((rush ? WALLWALK.rush : input.sprint ? WALLWALK.run : WALLWALK.walk) * (P.aiming ? .7 : 1)); if (rush) { P.rushE = Math.max(0, P.rushE - dt * (hooks.rushDrain ?? .2) * 1.2); P.rushIdle = 0; }
    { const d = want.subtract(W.v), dl = d.length(), m = (rush ? WALLWALK.rushAcc : WALLWALK.acc) * dt; if (dl > m) W.v.addInPlace(d.scale(m / dl)); else W.v.copyFrom(want); W.v.y = 0; }
    W.armed = !!P.aiming || (P.shotT ?? 9) < 1.5; const lk = hooks.look?.(); if (W.armed && lk) { const f = new Vector3(lk.x, 0, lk.z); if (f.lengthSquared() > .06) W.fwd.copyFrom(f).normalize(); } else if (W.v.length() > .3) W.fwd.copyFrom(W.v).normalize(); W.speed = W.v.length(); W.rush = rush;
    const drop = (vy, kind) => { const v = W.v.clone(); W.yaw = Math.atan2(W.fwd.x, W.fwd.z); off(kind); P.bodyYaw = W.yaw; P.vx = v.x; P.vz = v.z; P.vy = vy; P.pos.y -= 1.85; W.off.set(0, 1.85, 0); P.jumpedAir = true; P.sinceGround = 9; W.cool = WALLWALK.reStick; };
    if (jumpEdge) return drop(-3, 'jump'); if (input.crouchTap) return drop(0, 'drop');
    const q = p.add(W.v.scale(dt)), sp = W.speed; if (sp > .3) { const dir = W.v.scale(1 / sp), a = q.add(dir.scale(.45)), w2 = boxAt(a.x, c.bot - .5, a.z, c);
      if (w2) { const ns = faceOf(w2, -dir.x, -dir.z), nn = normal(ns, q); W.s = ns; onFace(ns, P.pos.copyFrom(q)); P.pos.y = c.bot - .1; W.v.set(0, -sp, 0); W.latch = { up: new Vector3(0, -1, 0), rt: tangent(nn).scale(Vector3.Dot(tangent(nn), camRight) >= 0 ? 1 : -1) }; W.soft = .3; hooks.corner?.(); return; } }
    if (q.x < c.x0 || q.x > c.x1 || q.z < c.z0 || q.z > c.z1) {
      const next = world.cols.find(o => o !== c && o.bot !== undefined && Math.abs(o.bot - c.bot) < .15 && q.x > o.x0 && q.x < o.x1 && q.z > o.z0 && q.z < o.z1); if (next) { W.s = { c: next, ax: 'y', sg: -1 }; onFace(W.s, P.pos.copyFrom(q)); return; }
      const o = [q.x - c.x1, c.x0 - q.x, q.z - c.z1, c.z0 - q.z], i = o.indexOf(Math.max(...o)), ns = i < 2 ? { c, ax: 'x', sg: i === 0 ? 1 : -1 } : { c, ax: 'z', sg: i === 2 ? 1 : -1 }, nn = normal(ns, q);
      W.s = ns; onFace(ns, P.pos.copyFrom(q)); P.pos.y = c.bot + .06; W.v.set(0, Math.max(1.5, sp), 0); W.latch = { up: UP.scale(Vector3.Dot(up, nn) >= 0 ? 1 : -1), rt: rt.subtract(nn.scale(Vector3.Dot(rt, nn))) };   // (on over the edge = up the outside)
      if (W.latch.rt.lengthSquared() < .1) W.latch = { up: tangent(nn), rt: UP.scale(Vector3.Dot(rt, nn) >= 0 ? 1 : -1) }; else W.latch.rt.normalize(); W.soft = .3; hooks.corner?.(); return; }
    P.pos.copyFrom(q); onFace(s, P.pos); }

  // ---- update: one frame on the wall
  W.update = (dt, input, camRight, jumpEdge) => {
    if (W.s.ax === 'y') return ceiling(dt, input, camRight, jumpEdge);
    const s = W.s; let p = P.pos, n = normal(s, p), t = tangent(n);
    { const f = onFace(s, p.clone()); if (Vector3.DistanceSquared(f, p) > .25 || p.y > s.c.top + .5 || p.y < -50) { off('lost'); return; } }   // (moved off the wall by something else: a respawn, a teleport)
    // controls: stick up = up the wall, sideways = along it as the camera sees it; latched through transitions
    const mx = input.move.x, my = input.move.y, mag = Math.min(1, Math.hypot(mx, my));
    if (mag < .2) W.latch = null;
    // 0.69 in first person the wall is his ground: forward = where he looks along it, sideways = across that (no latch: the view turns with him)
    let eyes = null; if (P.fps?.k > .5 && hooks.look) { const f = hooks.look(); f.subtractInPlace(n.scale(Vector3.Dot(f, n))); if (f.lengthSquared() > .02) { f.normalize(); const x = Vector3.Cross(n, f); eyes = { up: f, rt: x.scale(hooks.side?.(x) ?? 1) }; } W.latch = null; }
    const rt0 = t.scale(Vector3.Dot(t, camRight) >= 0 ? 1 : -1);
    if (!eyes && !W.latch && mag >= .2) W.latch = { up: UP.clone(), rt: rt0 };
    const up = eyes ? eyes.up : W.latch?.up ?? UP, rt = eyes ? eyes.rt : W.latch ? W.latch.rt.subtract(n.scale(Vector3.Dot(W.latch.rt, n))).normalize() : rt0;
    const rush = (W.rushing || input.rollHeld) && input.rollHeld && P.rushE > 0;
    if (!input.rollHeld) W.rushing = false;
    const top = rush ? WALLWALK.rush : input.sprint ? WALLWALK.run : WALLWALK.walk;
    const want = up.scale(my).addInPlace(rt.scale(mx)); if (want.length() > 1) want.normalize();
    // 0.69 THE FLASH STEP ALONG THE WALL: where the stick points, or on the way he is heading
    W.dashCd = Math.max(0, (W.dashCd ?? 0) - dt);
    if (input.roll && !(W.dashing > 0) && W.dashCd <= 0) { W.dashing = WALLWALK.dashT; W.dashCd = WALLWALK.dashT + WALLWALK.dashCd; W.dashDir = (mag > .2 ? want.clone().normalize() : W.fwd.subtract(n.scale(Vector3.Dot(W.fwd, n))).normalize()); P.dodgeT = Math.max(P.dodgeT ?? 0, .3); hooks.dash?.(true); }
    want.scaleInPlace(top * (P.actT > 0 || P.blocking || (P.wardK ?? -1) >= 0 || (P.coilK ?? -1) >= 0 ? .4 : P.aiming ? .7 : 1) * (W.jh >= 0 ? .3 : 1));   // (busy hands slow his feet, as on the ground)
    if (W.dashing > 0) { W.dashing -= dt; const dd = W.dashDir.subtract(n.scale(Vector3.Dot(W.dashDir, n))); if (dd.lengthSquared() > .01) { W.v.copyFrom(dd.normalize().scale(WALLWALK.dash)); want.copyFrom(W.v); } if (W.dashing <= 0) { W.v.scaleInPlace(.35); hooks.dash?.(false); } }
    if (rush && mag < .2) want.copyFrom(UP.scale(top));                        // (a Rush up a wall runs on by itself, as in 0.46)
    if (rush) { P.rushE = Math.max(0, P.rushE - dt * (hooks.rushDrain ?? .2) * 1.2); P.rushIdle = 0; }
    { const d = want.subtract(W.v), dl = d.length(), mxd = (rush ? WALLWALK.rushAcc : WALLWALK.acc) * dt; if (dl > mxd) W.v.addInPlace(d.scale(mxd / dl)); else W.v.copyFrom(want); }
    W.v.subtractInPlace(n.scale(Vector3.Dot(W.v, n)));                          // (stays in the face)
    // which way he faces: where he goes; with the gun up or a blow loaded, where you look (laid flat on the wall)
    W.armed = !!P.aiming || (P.shotT ?? 9) < 1.5 || P.actT > 0 || !!P.blocking || (P.wardK ?? -1) >= 0 || (P.coilK ?? -1) >= 0 || !!P.fps?.on;
    const lk = hooks.look?.(); if (W.armed && lk && !(W.dashing > 0) && !rush) { const f = lk.subtract(n.scale(Vector3.Dot(lk, n))); if (f.lengthSquared() > .06) W.fwd.copyFrom(f).normalize(); } else if (W.v.length() > .3) W.fwd.copyFrom(W.v).normalize();
    W.speed = W.v.length(); W.rush = rush;
    // ways off
    // 0.69 jump: at speed it goes at once; slow or still, holding it gathers (as on the ground) and letting go throws him off the wall
    let go = -1; if (jumpEdge) { if (W.speed > 5 || P.actT > 0) go = 0; else W.jh = 0; }
    if (W.jh >= 0) { if (input.jump) { W.jh += dt; P.charge = Math.min(1, Math.max(0, (W.jh - WALLWALK.tap) / WALLWALK.full)); } else { go = Math.min(1, Math.max(0, (W.jh - WALLWALK.tap) / WALLWALK.full)); W.jh = -1; P.charge = 0; } }
    if (go >= 0) { off('jump', n); const J = go * (2 - go), o1 = WALLWALK.jumpOut + WALLWALK.chargeOut * J; P.vx = n.x * o1 + W.v.x * .5; P.vz = n.z * o1 + W.v.z * .5; P.vy = WALLWALK.jumpUp + WALLWALK.chargeUp * J + Math.max(0, W.v.y) * .35; if (J > .3) hooks.burst?.(P.pos.clone(), n, J);
      P.pos.addInPlace(n.scale(.35)); P.jumped = true; P.jumpedAir = true; P.jumpSpeed = 5; W.cool = WALLWALK.reStick; hooks.flip?.(); return; }
    if (input.crouchTap) { off('drop', n); P.vx = n.x * 1.5; P.vz = n.z * 1.5; P.vy = 0; P.pos.addInPlace(n.scale(.35)); W.cool = WALLWALK.reStick; return; }
    // move on the face
    const q = p.add(W.v.scale(dt));
    // inner corner: another wall in the way along the face (beside a building, a crate against a wall)
    { const along = W.v.subtract(UP.scale(W.v.y)), al = along.length();
      if (al > .3) { const dir = along.scale(1 / al), pr = q.add(dir.scale(.45)).addInPlace(n.scale(.5)), c2 = boxAt(pr.x, q.y + .3, pr.z, s.c);
        if (c2 && c2.top - q.y > .6) { const ns = faceOf(c2, -dir.x, -dir.z); W.s = ns; onFace(ns, P.pos.copyFrom(q).addInPlace(n.scale(.2)));
          if (W.latch) W.latch.rt = n.scale(Vector3.Dot(W.latch.rt, dir) >= 0 ? 1 : -1);
          W.v.copyFrom(n.scale(al)).addInPlace(UP.scale(W.v.y)); hooks.corner?.(); return; } } }
    // outer corner / flush neighbour along a box face
    if (!s.circ) {
      const ua = s.ax === 'x' ? 'z' : 'x', lo = ua === 'x' ? s.c.x0 : s.c.z0, hi = ua === 'x' ? s.c.x1 : s.c.z1, u = q[ua];
      if (u > hi || u < lo) {
        const sgn = u > hi ? 1 : -1, edge = sgn > 0 ? hi : lo, overU = Math.abs(u - edge);
        const tdir = ua === 'x' ? new Vector3(sgn, 0, 0) : new Vector3(0, 0, sgn);
        const behind = q.subtract(n.scale(.15)), c2 = boxAt(behind.x, q.y + .2, behind.z, s.c);
        if (c2) { const ns = faceOf(c2, n.x, n.z); W.s = ns; onFace(ns, P.pos.copyFrom(q)); return; }   // (the next building on the same street front)
        const ns = { c: s.c, ax: ua, sg: sgn };                                          // round the corner onto the side face
        const np = q.clone(); np[ua] = edge + sgn * EPS; const nAx = s.ax; np[nAx] = plane(s) - n[nAx] * Math.min(overU, .3);
        W.s = ns; onFace(ns, P.pos.copyFrom(np));
        if (W.latch) W.latch.rt = n.scale(Vector3.Dot(W.latch.rt, tdir) >= 0 ? -1 : 1);
        const vt = Math.abs(Vector3.Dot(W.v, tdir)); W.v.copyFrom(n.scale(-vt)).addInPlace(UP.scale(W.v.y)); hooks.corner?.(); return; } }
    // a roof sticking out over the wall: onto the underside of it
    if (W.v.y > .3) { const h = q.add(n.scale(.45)), c2 = world.cols.find(o => o !== s.c && o.bot !== undefined && o.bot > q.y - .15 && o.bot < q.y + .25 && h.x > o.x0 && h.x < o.x1 && h.z > o.z0 && h.z < o.z1);
      if (c2) { const sp = Math.max(1.5, W.v.y), rt2 = rt.clone(); W.s = { c: c2, ax: 'y', sg: -1 }; P.pos.copyFrom(h); onFace(W.s, P.pos); W.v.copyFrom(n.scale(sp)); W.fwd.copyFrom(n); W.latch = { up: n.clone(), rt: rt2 }; W.soft = .3; hooks.corner?.(); return; } }
    // over the top
    if (q.y >= s.c.top - .02 && W.v.y > 0) {
      if (s.circ) { q.y = s.c.top - .02; W.v.y = 0; }
      else { const k = W.v.y; off('top', n); P.pos.copyFrom(q).subtractInPlace(n.scale(.55)); P.pos.y = s.c.top; P.ground = true; P.vy = 0;
        const fw = Math.max(2.2, Math.min(9, Math.abs(k) * .7)); P.vx = -n.x * fw; P.vz = -n.z * fw;
        hooks.top?.(Math.atan2(-n.x, -n.z), rush); return; } }
    // down to the ground
    { const out = q.add(n.scale(.45)), b = baseAt(out.x, out.z, q.y);
      if (q.y <= b + .02 && W.v.y <= 0) { off('ground', n); P.pos.copyFrom(out); P.pos.y = b; P.ground = true; P.vy = 0; P.vx = W.v.x + n.x; P.vz = W.v.z + n.z; return; }
      q.y = Math.max(q.y, b); }
    P.pos.copyFrom(q); onFace(W.s, P.pos);
  };

  // ---- pose: called after the root is placed. Turns the body onto the wall (and back off it) without a snap.
  W.pose = (ch, dt) => {
    const want = P.mode === 'wall' ? 1 : 0;
    const E = WALLWALK.enter, slowly = W.soft ?? 0, h = want && W.s.ax !== 'y' ? 1 - Math.abs(W.fwd.y) : 0, lean = want && !(P.fps?.k > .3) ? Math.max(0, Math.min(1, (h - .5) / .35)) * (W.armed ? .5 : 1) : 0; W.lean = (W.lean || 0) + (lean - (W.lean || 0)) * (1 - Math.exp(-dt / .12));
    { const C = WALLWALK.climb, v = want && W.s.ax !== 'y' && !(P.fps?.k > .3) && W.fwd.y > 0 ? Math.max(0, Math.min(1, ((W.speed ?? 0) - C.from) / (C.to - C.from))) * Math.max(0, Math.min(1, (W.fwd.y - .5) / .35)) * (W.rush ? .8 : 1) : 0; W.up = (W.up || 0) + (v - (W.up || 0)) * (1 - Math.exp(-dt / .10)); }
    W.k += (want - W.k) * (1 - Math.exp(-dt / (want ? (E[1] + (E[0] - E[1]) * slowly) * .45 : .09)));
    if (W.k < .002 && !want) { W.k = 0; if (ch.root.rotationQuaternion) ch.root.rotationQuaternion = null; W.off.setAll(0); return; }
    if (want) { const n = normal(W.s, P.pos); Quaternion.SlerpToRef(W.q, target(n), 1 - Math.exp(-dt / (.085 + .05 * slowly)), W.q); W.n = n; }
    const r = ch.root.rotation, qu = Quaternion.FromEulerAngles(r.x, r.y, r.z);
    ch.root.rotationQuaternion = Quaternion.Slerp(qu, W.q, W.k);
    W.off.scaleInPlace(Math.exp(-dt / .07)); ch.root.position.addInPlace(W.off); if ((W.up || 0) > .01 && W.n) ch.root.position.addInPlace(W.n.scale(WALLWALK.climb.off * W.up * W.k));
  };
  return W;
}
