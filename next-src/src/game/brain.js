// BRAIN (0.45): how a HALCYON trooper thinks. patrol -> spots or hears you -> takes cover -> steps out -> WARNS you
// (a thin ember sight line, about half a second) -> fires a burst of bolts you can see and dodge -> back to cover.
// Lose sight and he goes to where he last saw you, looks, and walks back to his post.
// Fair-fight rules, as the good cover shooters do them: a beat to react before he acts, the first bolt of a burst
// goes a little wide, only two may shoot at once, and a dash (roll) slips through bolts.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';

const SEE = 44, NEAR = 9, HEAR = 55, CONE = .15, BOLT = 46, R = .38, SHOOTERS = 2;
export function makeBrain(scene, world, player, sound = () => {}) {
  const loud = at => 1 / (1 + Vector3.Distance(at, player.pos) / 18);           // (farther = quieter)
  const glow = (name, c, a = 1) => { const m = new StandardMaterial(name, scene); m.disableLighting = true; m.emissiveColor = c; m.alpha = a; return m; };
  const boltMat = glow('bolt', new Color3(1, .42, .2)), aimMat = glow('aimline', new Color3(1, .3, .16), .55);
  const line = (name, mat, w) => { const m = CreateBox(name, { size: 1 }, scene); m.material = mat; m.isPickable = false; m.scaling.set(w, w, 1); m.setEnabled(false); return m; };
  const bolts = Array.from({ length: 14 }, () => ({ m: line('bolt', boltMat, .055), p: new Vector3(), d: new Vector3(), life: 0, dmg: 0, from: new Vector3(), speed: BOLT }));
  // 0.56 the hero's sphere (the Almighty) and loaded fist send bolts back: what they now hit is HALCYON (combat.js gives us the troopers)
  let allFoes = []; const mineMat = glow('boltMine', new Color3(.44, .95, .87));
  const shooters = () => player.lockOn ? 1 : SHOOTERS;   // (0.108 while you are fighting one of them hand to hand only one other may shoot)
  const ATTACK = ['peek', 'aim', 'fire', 'wind', 'charge'];   // (0.46 what counts toward 'only two attack at once')

  // ---- what is solid ----
  const boxes = () => world.cols;
  const round = (x, z) => (world.circlesNear ? world.circlesNear(x, z) : []);
  // is a standing body free to be here?
  function free(x, z, y) {
    if (world.wet?.(x, z)) return false;
    if (Math.abs(world.groundAt(x, z) - y) > 1.1) return false;          // a wall of land, or a drop
    for (const c of boxes()) if (c.top > y + .45 && x > c.x0 - R && x < c.x1 + R && z > c.z0 - R && z < c.z1 + R) return false;
    for (const c of round(x, z)) if (c.top > y + .45 && Math.hypot(x - c.cx, z - c.cz) < c.r + R) return false;
    return true;
  }
  // can a straight line go from a to b? (boxes, trunks and the ground itself can stop it). Returns how far along (0..1) it got
  function reach(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; let best = 1;
    for (const c of boxes()) {                                            // line against box (slab test)
      let t0 = 0, t1 = best;
      if (Math.abs(dx) < 1e-6) { if (a.x < c.x0 || a.x > c.x1) continue; } else { let u = (c.x0 - a.x) / dx, v = (c.x1 - a.x) / dx; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); }
      if (Math.abs(dz) < 1e-6) { if (a.z < c.z0 || a.z > c.z1) continue; } else { let u = (c.z0 - a.z) / dz, v = (c.z1 - a.z) / dz; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); }
      if (t0 >= t1) continue; if (Math.min(a.y + dy * t0, a.y + dy * t1) < c.top) best = t0;
    }
    const len = Math.hypot(dx, dz), steps = Math.ceil(len / 1.2);
    for (let i = 1; i < steps; i++) { const t = i / steps; if (t >= best) break; const x = a.x + dx * t, z = a.z + dz * t, y = a.y + dy * t;
      if (world.groundAt(x, z) > y) { best = t; break; }
      if (world.circlesNear) for (const c of round(x, z)) { const L = len * len, u = Math.max(0, Math.min(1, ((c.cx - a.x) * dx + (c.cz - a.z) * dz) / L));
        if (u < best && a.y + dy * u < c.top && Math.hypot(a.x + dx * u - c.cx, a.z + dz * u - c.cz) < c.r) best = u; } }
    return best;
  }
  const clear = (a, b) => reach(a, b) >= .999;
  const eye = (x, y, z) => new Vector3(x, y, z);
  const heroEye = () => eye(player.pos.x, player.pos.y + 1.45, player.pos.z);

  // a place to stand between `near` and `far` metres from you: hidden behind something if there is one, with a step out that sees you
  function findSpot(f, side) {
    const p = f.ch.root.position, H = heroEye(); let best = null, bs = -1e9;
    const toHero = Math.atan2(p.x - H.x, p.z - H.z);                     // the bearing from you to him
    for (let i = 0; i < 28; i++) {
      const a = toHero + side * .5 + (Math.random() - .5) * 2.2, d = f.near + Math.random() * (f.far - f.near);
      const x = H.x + Math.sin(a) * d, z = H.z + Math.cos(a) * d, y = world.groundAt(x, z);
      const walk = Math.hypot(x - p.x, z - p.z); if (walk > 22 || !free(x, z, y)) continue;
      const hidden = !clear(eye(x, y + 1.0, z), H);
      let peek = null;
      if (hidden) for (const s of [.9, -.9, 1.7, -1.7]) { const qx = x + Math.cos(a) * s, qz = z - Math.sin(a) * s, qy = world.groundAt(qx, qz); if (free(qx, qz, qy) && clear(eye(qx, qy + 1.5, qz), H)) { peek = { x: qx, z: qz }; break; } }
      else if (clear(eye(x, y + 1.5, z), H)) peek = { x, z }; else continue;
      if (!peek) continue;
      const s = (hidden ? 14 : 0) - walk * .45 - Math.abs(d - (f.near + f.far) / 2) * .2 + Math.random() * 2;
      if (s > bs) { bs = s; best = { x, z, peek, hidden }; }
    }
    return best;
  }

  // walk or run him toward (x, z), going round what is in the way. True when he is there
  function go(f, dt, x, z, speed, faceYou) {
    const p = f.ch.root.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < .25) return true;
    const want = Math.atan2(dx, dz), y = p.y, step = Math.min(d, speed * dt);
    let yaw = null;
    for (const off of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) { const a = want + off * (f.turnSide || 1);
      if (free(p.x + Math.sin(a) * .8, p.z + Math.cos(a) * .8, y) && free(p.x + Math.sin(a) * step, p.z + Math.cos(a) * step, y)) { yaw = a; break; } }
    if (yaw === null) { f.stuck = (f.stuck || 0) + dt; if (f.stuck > .6) { f.turnSide = -(f.turnSide || 1); f.stuck = 0; f.spot = null; } f.gait(0); return false; }
    f.turn(faceYou ? Math.atan2(player.pos.x - p.x, player.pos.z - p.z) : yaw, dt, 8);
    const back = Math.cos(yaw - f.yaw) < -.3;
    f.moveBy(Math.sin(yaw) * step, Math.cos(yaw) * step); f.gait(speed * (back ? -1 : 1));
    return false;
  }

  function fire(f, miss) {
    const b = bolts.find(q => q.life <= 0); if (!b) return;
    const m = f.muzzle(), H = heroEye(); H.y -= .3;
    const seer = f.role === 'seer', speed = seer ? 95 : BOLT;           // (0.46 the Seer's shot is one heavy, fast bolt)
    const d = Vector3.Distance(m, H), lead = d / speed * (seer ? .35 : .55);             // aim a little ahead of a runner, never perfectly
    H.x += (player.vx || 0) * lead; H.z += (player.vz || 0) * lead;
    const spread = seer ? .12 : (.25 + d * .012) * (miss ? 3.2 : 1);
    H.x += (Math.random() - .5) * spread * 2; H.y += (Math.random() - .5) * spread; H.z += (Math.random() - .5) * spread * 2;
    b.p.copyFrom(m); H.subtractToRef(m, b.d); b.d.normalize(); b.life = 1.4; b.dmg = f.dmg; b.speed = speed; b.from.copyFrom(f.ch.root.position);
    b.m.position.copyFrom(m); b.m.lookAt(m.add(b.d)); b.m.scaling.x = b.m.scaling.y = seer ? 2.2 : 1; b.m.setEnabled(true); f.kickGun(); sound(seer ? 'snipe' : 'bolt', loud(f.ch.root.position));
  }
  function moveBolts(real) {
    for (const b of bolts) {
      if (b.life <= 0) continue; const dt = real * (player.timeAt?.(b.p) ?? 1);   // (0.66 inside a stillness a bolt hangs in the air: game/spellfx.js)
      const next = b.p.add(b.d.scale(b.speed * dt)), stop = reach(b.p, next);
      if (b.mine) {   // sent back by the hero: it hunts HALCYON now and can't touch him
        for (const f of allFoes) { if (f.dead) continue; const c = f.ch.root.position, cy = c.y + 1.1 * (f.k || 1);
          const vx = next.x - b.p.x, vy = next.y - b.p.y, vz = next.z - b.p.z, L2 = vx * vx + vy * vy + vz * vz || 1e-6, q = Math.max(0, Math.min(1, ((c.x - b.p.x) * vx + (cy - b.p.y) * vy + (c.z - b.p.z) * vz) / L2));
          if (q <= stop && Math.hypot(b.p.x + vx * q - c.x, b.p.y + vy * q - cy, b.p.z + vz * q - c.z) < .55) { player.onReflectHit?.(f, b.dmg, b.p.add(new Vector3(vx * q, vy * q, vz * q))); b.life = 0; break; } }
        b.p.copyFrom(next); b.life -= stop < 1 ? 9 : dt; if (b.life <= 0) { b.m.setEnabled(false); b.m.material = boltMat; b.mine = false; } else { b.m.position.copyFrom(b.p); b.m.scaling.z = 2.2; } continue; }
      const W = player.ward;
      if (W) {   // does this step of the bolt touch the sphere, or the space just in front of the loaded fist?
        const vx = next.x - b.p.x, vy = next.y - b.p.y, vz = next.z - b.p.z, L2 = vx * vx + vy * vy + vz * vz || 1e-6, q = Math.max(0, Math.min(1, ((W.at.x - b.p.x) * vx + (W.at.y - b.p.y) * vy + (W.at.z - b.p.z) * vz) / L2));
        const hx = b.p.x + vx * q, hy = b.p.y + vy * q, hz = b.p.z + vz * q, dd = Math.hypot(hx - W.at.x, hy - W.at.y, hz - W.at.z);
        const front = W.cone < 0 || ((hx - W.at.x) * W.F.x + (hz - W.at.z) * W.F.z) / (Math.hypot(hx - W.at.x, hz - W.at.z) || 1) > W.cone;
        if (q <= stop && dd < W.r && front) { const hit = new Vector3(hx, hy, hz), back = b.from.add(new Vector3(0, 1.1, 0)).subtract(hit); back.normalize();
          b.p.copyFrom(hit); b.d.copyFrom(back); b.speed *= 1.4; b.dmg = b.dmg * 2 + 25; b.life = 1.6; b.mine = true; b.m.material = mineMat; b.m.lookAt(hit.add(back)); player.onReflect?.(hit, W.k); continue; } }
      // you: a standing capsule, .34 m round and 1.75 m tall
      const ux = next.x - b.p.x, uy = next.y - b.p.y, uz = next.z - b.p.z, L = ux * ux + uz * uz || 1e-6;
      const t = Math.max(0, Math.min(1, ((player.pos.x - b.p.x) * ux + (player.pos.z - b.p.z) * uz) / L)), y = b.p.y + uy * t - player.pos.y;
      if (t <= stop && y > .05 && y < 1.8 && Math.hypot(b.p.x + ux * t - player.pos.x, b.p.z + uz * t - player.pos.z) < .34 && !(player.rollT > 0)) {
        player.vitals?.hurt(b.dmg, b.from); player.shake = Math.max(player.shake ?? 0, .2); b.life = 0; }
      b.p.copyFrom(next); b.life -= stop < 1 ? 9 : dt;
      if (b.life <= 0) b.m.setEnabled(false); else { b.m.position.copyFrom(b.p); b.m.scaling.z = 1.6; }
    }
  }

  function alert(f, at, foes) {
    if (f.dead || calm > 0) return; f.seen = { x: at.x, z: at.z }; f.lost = 0;
    if (f.mind === 'patrol' || f.mind === 'return' || f.mind === 'search') { f.mind = 'alert'; f.wait = .45 + Math.random() * .35; f.spot = null;
      for (const g of foes) if (g !== f && !g.dead && g.mind === 'patrol' && Vector3.Distance(g.ch.root.position, f.ch.root.position) < 30) { g.seen = { ...f.seen }; g.mind = 'alert'; g.wait = .9 + Math.random() * .6; } }
  }
  const aimOff = f => { if (f.sight) f.sight.setEnabled(false); };

  // 0.46 THE LANCER'S CHARGE: wind (0.8 s: low, lance lit, a burning line on the ground where he will run) -> charge (17 m/s, straight,
  // to a little past where you stood) -> hit (knocked flying, 18) or miss (he stumbles, open for 1.3 s). Fair: the line shows
  // the path the whole time, it doesn't turn to follow you, and a flash step or Rush through it is safe.
  const LANCE = { wind: .8, speed: 17, dmg: 18, cd: 7, stagger: 1.3, min: 5, max: 20 };
  function lance(f, dt, d, foes) {
    const p = f.ch.root.position; f.lanceCd = (f.lanceCd ?? 2) - dt;
    if (['hide', 'move', 'peek', 'back'].includes(f.mind) && f.sees && d > LANCE.min && d < LANCE.max && f.lanceCd <= 0 && foes.filter(g => g !== f && !g.dead && ATTACK.includes(g.mind)).length < shooters()) {
      const t = new Vector3(player.pos.x + (player.vx || 0) * .2, player.pos.y, player.pos.z + (player.vz || 0) * .2), dir = t.subtract(p); dir.y = 0; const l = dir.length();
      f.mind = 'wind'; f.wait = LANCE.wind; f.ldir = dir.scale(1 / (l || 1)); f.lgo = Math.min(l + 4, 24); f.lran = 0; f.lhit = false; aimOff(f); sound('lance', loud(p)); }
    if (f.mind === 'wind') {
      f.gait(0); f.turn(Math.atan2(f.ldir.x, f.ldir.z), dt, 12); if (f.state.L !== 'Crouch_Idle_Loop') f.lower('Crouch_Idle_Loop');
      const k = 1 - f.wait / LANCE.wind; f.kit2?.glow(k); f.kit2?.showPath(p, p.add(f.ldir.scale(f.lgo)), k);
      if ((f.wait -= dt) <= 0) { f.mind = 'charge'; f.kit2?.glow(1); }
      return true; }
    if (f.mind === 'charge') {
      const step = LANCE.speed * dt, nx = p.x + f.ldir.x * step, nz = p.z + f.ldir.z * step;
      f.kit2?.showPath(p, p.add(f.ldir.scale(Math.max(0, f.lgo - f.lran))), 1);
      if (!free(nx, nz, world.groundAt(nx, nz)) || f.lran >= f.lgo) {   // ran out of path, or into something: missed, he stumbles
        f.mind = 'move'; f.spot = null; f.lanceCd = LANCE.cd; f.kit2?.showPath(null); f.kit2?.glow(0);
        if (!f.lhit) { f.stagger = LANCE.stagger; f.full('Hit_Chest', .55); } return true; }
      f.moveBy(f.ldir.x * step, f.ldir.z * step); f.lran += step; f.turn(Math.atan2(f.ldir.x, f.ldir.z), dt, 20);
      if (f.state.L !== 'Jog_Fwd_Loop' || f.rateL !== 2.4) { f.lower('Jog_Fwd_Loop', 2.4); f.rateL = 2.4; }
      const hx = player.pos.x - p.x, hz = player.pos.z - p.z;
      const W = player.ward;   // 0.56 into the sphere or onto the loaded fist: he bounces off it, thrown back and open
      if (W && !f.lhit && Math.hypot(hx, hz) < W.r + .5 && (W.cone < 0 || -(hx * W.F.x + hz * W.F.z) / (Math.hypot(hx, hz) || 1) > W.cone)) {
        f.lhit = true; f.mind = 'move'; f.spot = null; f.lanceCd = LANCE.cd; f.kit2?.showPath(null); f.kit2?.glow(0); f.throw?.(-f.ldir.x, -f.ldir.z, .9); f.hurt?.(40, 'chest', true);
        player.onReflect?.(p.add(new Vector3(0, 1.1, 0)), W.k); return true; }
      if (!f.lhit && Math.hypot(hx, hz) < 1.15 && Math.abs(player.pos.y - p.y) < 1.6 && !(player.rollT > 0)) {   // (a flash step through him is safe)
        f.lhit = true; if (player.meet ? player.meet(f, { height: 'high', heavy: true, knock: true }, LANCE.dmg, p) : (player.vitals?.hurt(LANCE.dmg, p), true)) { player.knock?.(f.ldir.x, f.ldir.z, 10, 4.5); if (!player.meet) sound('hurt'); }   // (0.108 met with a fresh guard he stops dead: game/combat.js takeBlow)
       
        f.mind = 'move'; f.spot = null; f.lanceCd = LANCE.cd; f.kit2?.showPath(null); f.kit2?.glow(0); }
      return true; }
    return false;
  }
  function think(f, dt, foes) {
    if (!f.sight) f.sight = line('sightline', aimMat, .012);
    const p = f.ch.root.position, H = heroEye(), dx = H.x - p.x, dz = H.z - p.z, d = Math.hypot(dx, dz);
    // eyes: checked five times a second, not every frame
    if ((f.lookT = (f.lookT || 0) - dt) <= 0) {
      f.lookT = .18 + Math.random() * .05;
      const inCone = d < NEAR || (Math.sin(f.yaw) * dx + Math.cos(f.yaw) * dz) / (d || 1) > CONE || f.mind !== 'patrol';
      f.sees = !player.vitals?.down && calm <= 0 && d < SEE && inCone && clear(eye(p.x, p.y + 1.6 * f.k, p.z), H);
    }
    if (f.sees) alert(f, player.pos, foes); else f.lost = (f.lost || 0) + dt;
    if (player.vitals?.down && f.mind !== 'patrol') { f.mind = 'return'; aimOff(f); }

    if (f.mind === 'patrol') return false;                               // (character.js walks the patrol)
    // 0.46 STAGGERED (a lancer who missed, a bulwark whose shield broke): open, slow, can't act
    if (f.stagger > 0) { aimOff(f); f.kit2?.showPath?.(null); f.gait(0); f.turn(Math.atan2(dx, dz), dt, 1.5); if ((f.stagger -= dt) <= 0) { f.clearFull(); f.mind = 'move'; f.spot = null; } return true; }
    if (f.role === 'lancer' && lance(f, dt, d, foes)) return true;
    if (f.mind === 'alert') { aimOff(f); f.gait(0); f.turn(Math.atan2(f.seen.x - p.x, f.seen.z - p.z), dt, 6); if ((f.wait -= dt) <= 0) { f.mind = 'move'; f.spot = null; } return true; }
    if (f.mind === 'return') { aimOff(f); const hx = f.lane.x, hz = f.lane.z; if (go(f, dt, hx, hz, 1.6, false) || (f.backT = (f.backT || 0) + dt) > 25) { f.mind = 'patrol'; f.backT = 0; f.z = p.z - hz; f.off2 = p.x - hx; } return true; }
    if (f.lost > 4.5 && f.mind !== 'search') { f.mind = 'search'; f.wait = 3.5; aimOff(f); }
    if (f.mind === 'search') { if (go(f, dt, f.seen.x, f.seen.z, 2.2, false) || f.wait < 3.5) { f.gait(0); f.turn(f.yaw + Math.sin(f.wait * 2.4) * 1.2, dt, 2); if ((f.wait -= dt) <= 0) { f.mind = 'return'; f.backT = 0; } } else if ((f.hunt = (f.hunt || 0) + dt) > 14) { f.mind = 'return'; f.hunt = 0; } return true; }

    if (f.mind === 'move') {
      aimOff(f);
      if (!f.spot) { f.spot = findSpot(f, f.flank); f.moveT = 0; if (!f.spot) { f.spot = { x: p.x, z: p.z, peek: { x: p.x, z: p.z }, hidden: false }; } }
      f.moveT += dt;
      if (go(f, dt, f.spot.x, f.spot.z, d > 26 ? 4.4 : f.run, d < 24) || f.moveT > 7) { f.mind = 'hide'; f.wait = f.spot.hidden ? .8 + Math.random() * 1.4 : .25 + Math.random() * .5; }
      return true;
    }
    if (f.mind === 'hide') {
      aimOff(f); f.gait(0); f.turn(Math.atan2(dx, dz), dt, 7);
      if (d < f.near * .5) { f.mind = 'move'; f.spot = null; return true; }   // you're in his face: give ground
      if ((f.wait -= dt) <= 0 && foes.filter(g => !g.dead && ATTACK.includes(g.mind)).length < shooters()) { f.mind = 'peek'; f.peekT = 0; }
      return true;
    }
    if (f.mind === 'peek') {
      f.peekT += dt;
      if (go(f, dt, f.spot.peek.x, f.spot.peek.z, 2.6, true) || f.peekT > 2) { if (f.sees) { f.mind = 'aim'; f.wait = f.windup; sound(f.role === 'seer' ? 'seer' : 'warn', loud(p)); } else { f.mind = 'move'; f.spot = null; } }
      return true;
    }
    if (f.mind === 'aim') {                                              // THE WARNING: he raises the gun and you see the line
      f.gait(0); f.turn(Math.atan2(dx, dz), dt, 10); f.aimAt(Math.atan2(p.y + 1.35 - H.y, d));
      const m = f.muzzle(), end = heroEye(); end.y -= .35; const t = reach(m, end), e = Vector3.Lerp(m, end, Math.min(t, .93));
      const sw = f.role === 'seer' ? .022 + .02 * (1 - f.wait / f.windup) : .012;   // (0.46 the Seer's mark thickens as it closes on you)
      f.sight.position.copyFrom(Vector3.Center(m, e)); f.sight.scaling.set(sw, sw, Vector3.Distance(m, e)); f.sight.lookAt(e); f.sight.setEnabled(Math.sin(f.wait * 40) > -.4 || f.wait > .25);
      if (f.role === 'seer' && t < .9) { f.mind = 'move'; f.spot = null; aimOff(f); return true; }   // (you broke his line: he lost you, he moves)
      if ((f.wait -= dt) <= 0) { f.mind = 'fire'; f.shots = f.burst; f.wait = 0; aimOff(f); }
      return true;
    }
    if (f.mind === 'fire') {
      f.gait(0); f.turn(Math.atan2(dx, dz), dt, 6); f.aimAt(Math.atan2(p.y + 1.35 - H.y, d));
      if ((f.wait -= dt) <= 0) { if (f.shots > 0) { fire(f, f.shots === f.burst); f.shots--; f.wait = f.rate; }
        else { f.mind = f.spot.hidden && Math.random() < .65 && f.role !== 'seer' && f.role !== 'bulwark' ? 'back' : 'move'; if (f.mind === 'move') f.spot = null; f.peekT = 0; } }
      return true;
    }
    if (f.mind === 'back') { if (go(f, dt, f.spot.x, f.spot.z, 2.6, true) || (f.peekT += dt) > 2) { f.mind = 'hide'; f.wait = .9 + Math.random() * 1.3; } return true; }
    return true;
  }
  let calm = 0;                                                        // the breather after you get back up
  return {
    free, clear, reach, bolts, think,
    update(dt) { calm -= dt; moveBolts(dt); },
    setFoes(f) { allFoes = f; }, fire, bolts,   // (fire, bolts: for tests/almighty.py)
    rest(foes, t = 5) { calm = t; for (const b of bolts) { b.life = 0; b.m.setEnabled(false); } for (const f of foes) if (!f.dead && f.mind !== 'patrol') { f.mind = 'return'; f.backT = 0; f.stagger = 0; aimOff(f); f.kit2?.showPath?.(null); f.kit2?.glow?.(0); } },
    alert,
    // a shot (yours) was heard
    hear(foes, k = 1) { for (const f of foes) if (!f.dead && Math.hypot(f.ch.root.position.x - player.pos.x, f.ch.root.position.z - player.pos.z) < HEAR * k) alert(f, player.pos, foes); },
    stop(f) { aimOff(f); if (f.mind === 'wind' || f.mind === 'charge') { f.mind = 'move'; f.spot = null; f.lanceCd = 4; } f.kit2?.showPath?.(null); f.kit2?.glow?.(0); },
  };
}
