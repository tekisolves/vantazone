// COMBAT (first slice): hitscan shots from the centre of the screen, HALCYON troopers to shoot.
// A shot = a ray from the camera through the crosshair. It hits the first thing: a trooper's head (instant kill),
// body (4 hits), or the world (dust puff). Feedback: muzzle flash, tracer, hit marker, kill counter, recoil.
// The troopers patrol the street; dead ones fall (Death01) and a fresh one walks in from the far end.
// Since 0.45 they see, hear, take cover and shoot back: game/brain.js.
import { guard, report, finite } from '../safety.js';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Ray } from '@babylonjs/core/Culling/ray';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Enemy, LOOKS } from '../world/character.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { SIGNAL } from '../explore/puffs.js';   // 0.18: the island listens (a pulse makes nearby crowns shiver)
import { makeFlash, makeGun } from '../world/gun.js';
import { makeBrain } from './brain.js';
import { makePush, PUSH } from './push.js';
import { PUSH_HIT } from '../world/style.js';
import { ROLE_ORDER } from '../world/roles.js';
import { makeZap } from './zap.js';
import { makeBolts, BOLT } from './bolt.js';
import '@babylonjs/core/Culling/ray';

const RATE = .14, DMG = 25, RANGE = 120, MAG = 15, RELOAD = 1.6;
export function makeCombat(scene, world, kit, player, input, hud, opt = {}) {   // opt.tier = the device's quality, opt.origin = where the patrol walks
  const OX = opt.origin ? opt.origin.x : 0, OZ = opt.origin ? opt.origin.z : 0;   // where the patrol lanes are (Explore puts them on the map)
  const glow = (c) => { const m = new StandardMaterial('fx', scene); m.disableLighting = true; m.emissiveColor = c; m.fogEnabled = false; return m; };
  const flash = makeFlash(scene);   // 0.40: a drawn flame shape (world/gun.js), was a yellow ball
  const tracer = CreateBox('tracer', { width: .012, height: .012, depth: 1 }, scene); tracer.material = glow(new Color3(1, .9, .65)); tracer.isPickable = false; tracer.setEnabled(false);
  const puff = CreateSphere('puff', { diameter: .3, segments: 4 }, scene); puff.material = glow(new Color3(.85, .78, .66)); puff.isPickable = false; puff.setEnabled(false);
  // the HALCYON patrol (0.42: class Enemy, world/character.js, looks after its own health, flinching and walking)
  const foes = [];
  const sound = opt.sound || (() => {});
  const brain = makeBrain(scene, world, player, sound);
  // 0.46 every trooper has a ROLE (world/roles.js): trooper, lancer (charges), bulwark (shield), seer (marks, one heavy shot)
  function add(x, z, heavy, role = 'trooper') { if (role === 'bulwark') heavy = true; const f = new Enemy(kit, heavy ? LOOKS.heavy : LOOKS.halcyon); Object.assign(f, { brain, foes, seenBy: player.pos, flank: [-1, 1, 0, 1.6, -1.6, 0][foes.length % 6] }); f.setRole(role); f.spawn(world, { x, z }, 0); f.arm(makeGun); foes.push(f); return f; }
  for (const [x, z] of [[-2.2, 10], [3.4, 20], [-1.4, 32], [7.2, 16]]) { const r = ROLE_ORDER[foes.length % ROLE_ORDER.length]; add(x + OX, z + OZ, r === 'trooper' && foes.length % 2 === 0 && foes.length > 0, r); }
  add(OX, OZ + 24, false, ROLE_ORDER[foes.length % ROLE_ORDER.length]);
  const zap = makeZap(scene, opt.tier || {}); zap.setGround((x, z) => world.groundAt(x, z));
  const chest = fo => fo.ch.root.position.add(new Vector3(0, 1.1 * (fo.k || 1), 0));
  // 0.46 when the push or a Rush kills him, his frame breaks: pieces fly from the blast
  const killFx = (fo, from, power = 1) => { zap.shatter(chest(fo), from, opt.tier?.phone ? 7 : 11, power); sound('shatter'); };
  // 0.46 a bulwark's shield takes a hit (bullet, Rush, push). True if it broke
  function shieldHit(fo, dmg, at) { const g = fo.kit2; if (!g || g.hp <= 0) return false; g.hp -= dmg; g.hurtK = 1;
    if (g.hp <= 0) { g.hp = 0; g.down = 7; fo.stagger = 1.5; fo.full('Hit_Chest', .55); zap.shatter(at || chest(fo), player.pos, 12, .8, [[.62, .78, .95], [.9, .95, 1]]); sound('shatter'); hud.feed('SHIELD BROKEN'); return true; }
    sound('block', .8); return false; }
  const scored = head => { kills++; hud.kill(kills, head); opt.sound?.('kill'); };

  // ---- 0.14 SIGNATURE MOVES ----
  // THE PULSE (F / Y / PULSE), since 0.44 THE REFUSAL: everything within 13 m is thrown away from him, all round. 5 s cooldown. MELEE (V / R3 / MELEE): a quick jab / cross combo with a short lunge, 2.4 m, 50 damage.
  // Both land with HIT-STOP: everything's animation freezes for ~70 ms on impact (the classic action-game trick,
  // Nintendo's Sakurai and every fighting game): the hit reads as solid. Physics and input keep running.
  const push = makePush(scene, opt.tier || {}, (x, z) => world.groundAt(x, z));   // 0.44 THE REFUSAL (game/push.js): the pulse now goes out in every direction
  // 0.54 THE SIGNAL BOLT (game/bolt.js): hold PULSE to gather it in the left palm, let go to throw it at the crosshair
  const facingFoe = fo => { const d = player.pos.subtract(fo.ch.root.position); return Math.cos(Math.atan2(d.x, d.z) - (fo.yaw ?? fo.ch.root.rotation?.y ?? 0)) > .3; };
  const bolts = makeBolts(scene, { tier: opt.tier || {}, groundAt: (x, z) => world.groundAt(x, z),
    solidAt: (x, y, z) => world.cols.some(c => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y < c.top && y > (c.bot ?? -99)),
    foes: () => foes,
    onHit: (fo, B, dmg, at) => { hud.mark('on'); sound('hit'); zap.bolt(at, chest(fo), .2, .6 + B.k);
      if (fo.kit2?.hp > 0 && facingFoe(fo)) { shieldHit(fo, dmg * 1.3, at); return; }
      if (B.k > .55) { const d = fo.ch.root.position.subtract(player.pos); d.y = 0; d.normalize(); fo.throw(d.x, d.z, .45 + .6 * B.k); }
      if (fo.hurt(Math.round(dmg), 'chest', true)) { scored(); killFx(fo, player.pos, .8 + B.k * .6); hitStop(.05 + .03 * B.k); }
      // a full bolt's charge jumps on: to the two nearest troopers within 8 m
      if (B.k > .8) { const near = foes.filter(f => f !== fo && !f.dead && Vector3.Distance(f.ch.root.position, fo.ch.root.position) < 8).sort((a, b) => Vector3.Distance(a.ch.root.position, fo.ch.root.position) - Vector3.Distance(b.ch.root.position, fo.ch.root.position)).slice(0, 2);
        for (const f of near) { zap.bolt(chest(fo), chest(f), .3, 1.2); if (f.hurt(35, 'chest', true)) { scored(); killFx(f, fo.ch.root.position, .8); } } } },
    onBurst: (at, k) => { for (let i = 0; i < 2 + Math.round(4 * k); i++) { const b = at.add(new Vector3(Math.random() - .5, Math.random() * .6, Math.random() - .5).scale(1.2 + 2 * k)); zap.bolt(at, b, .18, .5 + k); }
      player.ch.limbs?.s?.world?.crack?.(at, .4 + k); } });
  let holdT = -1, boltCd = 0;
  const palm = () => { const h = player.ch.hands?.l?.node; if (!h) return chest({ ch: player.ch, k: 1 }); h.computeWorldMatrix(true); return Vector3.TransformCoordinates(new Vector3(.035, .06, 0), h.getWorldMatrix()); };
  let pulseCd = 0, waveT = -1, pulseN = 1, pulseT = -1, meleeCd = 0, meleeT = -1, combo = 0, stopT = 0, reach = PUSH.reach, rushPush = false, hitList = [];
  function hitStop(t) { stopT = t; scene.animationTimeScale = .04; }
  function hurt(fo, dmg, part = 'chest') {
    hud.mark('on'); if (fo.hurt(dmg, part)) scored();
  }
  // foes in front of the hero, within range and a cone (cos of the half-angle)
  function inFront(range, cosHalf) { const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), out = [];
    for (const fo of foes) { if (fo.dead) continue; const d = fo.ch.root.position.subtract(player.pos); d.y = 0; const l = d.length();
      if (l < range && l > .01 && Vector3.Dot(d.scale(1 / l), f) > cosHalf) out.push(fo); } return out; }
  let cd = 0, kills = 0, fxT = 0, ammo = MAG, rel = 0, meleeRush = false;
  // is the bulwark's shield between him and the hero? (the shield faces where he faces)
  const facing = fo => { const d = player.pos.subtract(fo.ch.root.position); d.y = 0; d.normalize(); return Math.sin(fo.yaw) * d.x + Math.cos(fo.yaw) * d.z > .35; };
  // the push's charge jumps on: from each source to the nearest trooper the wave missed
  function chain(srcs) { let k = 0; for (const s of srcs) { let best = null, bd = 9;
      for (const fo of foes) { if (fo.dead || fo.pushed === pulseN - 1 || fo.chained === pulseN) continue; const l = Vector3.Distance(fo.ch.root.position, s.ch.root.position); if (l < bd) { bd = l; best = fo; } }
      if (!best) continue; best.chained = pulseN; k++; zap.bolt(chest(s), chest(best), .35, 1.2);
      if (best.kit2?.hp > 0) shieldHit(best, 60); else if (best.hurt(30, 'chest')) { scored(); killFx(best, s.ch.root.position, .8); } hud.mark('on'); }
    if (k) sound('chain'); }
  // 0.46 RUSH CONTACT: rushing into a trooper bowls him over (30, thrown) with a crack of lightning; into a bulwark's shield, you bounce off it
  function rushHits(dt) { if (!player.rush) return; const sp = Math.hypot(player.vx, player.vz); if (sp < 10) return;
    for (const fo of foes) { if (fo.dead || fo.air || fo.down > 0 || (fo.rushHitT = (fo.rushHitT || 0) - dt) > 0) continue; const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z); if (l > 1.25 || Math.abs(d.y) > 1.6) continue;
      fo.rushHitT = .7; const nx = d.x / (l || 1), nz = d.z / (l || 1);
      if (fo.kit2?.hp > 0 && facing(fo) && fo.kit2.upK > .5) { shieldHit(fo, 45); player.knock(-nx, -nz, 7, 3); hitStop(.05); continue; }
      fo.throw(nx, nz, .7); zap.bolt(chest(player), chest(fo), .2, 1); hud.mark('on'); sound('hit'); hitStop(.04); player.shake = Math.max(player.shake ?? 0, .22);
      if (fo.hurt(30, 'chest', true)) { scored(); killFx(fo, player.pos, 1.1); } } }
  // 0.23 SPREAD: hip fire is a little loose (wider when moving, ~3 deg at a sprint); aiming down sights is dead-on
  // standing and nearly so walking. The crosshair opens and closes with it, so you can see your accuracy.
  function coneNow() { const sp = Math.hypot(player.vx, player.vz), a = player.ads || 0;
    const hip = sp > 5.6 ? .05 : sp > 3 ? .02 : sp > .5 ? .012 : .006, ads = sp > .5 ? .003 : 0; return hip + (ads - hip) * a; }
  const showAmmo = () => hud.ammo(ammo, MAG, rel > 0); showAmmo();
  function shoot() {
    const cam = player.cam, ray = cam.getForwardRay(RANGE);
    // 0.20 RUN-AND-GUN: shooting at a sprint works (no forced stop), but the shots spread wider (~3 degrees); a little
    // spread while moving fast, none standing / walking. Skill: stop or slow down for precise shots.
    const cone = coneNow();
    if (cone) { ray.direction.x += (Math.random() - .5) * cone * 2; ray.direction.y += (Math.random() - .5) * cone * 2; ray.direction.z += (Math.random() - .5) * cone * 2; ray.direction.normalize(); }
    const hit = scene.pickWithRay(ray, m => m.isPickable && m.isEnabled() && m.name !== 'sky' && !m.name.startsWith('pcam'));
    // muzzle: in front of the right hand, roughly where the pistol is
    // (0.40: the real end of the barrel, wherever his hand is)
    const gear = player.ch.gear;
    let muzzle;
    if (gear?.muzzle) { gear.muzzle.computeWorldMatrix(true); muzzle = gear.muzzle.getAbsolutePosition().clone(); gear.fire(); }
    else { const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), r = new Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
      muzzle = player.pos.add(new Vector3(0, 1.35, 0)).addInPlace(f.scale(.75)).addInPlace(r.scale(.18)); }
    const end = hit && hit.hit ? hit.pickedPoint : ray.origin.add(ray.direction.scale(RANGE));
    const d = end.subtract(muzzle), len = d.length(); flash.pop(muzzle, d);
    tracer.position.copyFrom(muzzle.add(d.scale(.5))); tracer.scaling.z = len; tracer.lookAt(end); tracer.setEnabled(true); fxT = .05;
    player.kick += player.aiming ? .012 : .018; player.yaw += (Math.random() - .5) * (player.aiming ? .004 : .008);   // (0.23: aimed shots kick less)
    player.recoilV = (player.recoilV ?? 0) + 2.2; player.shotT = 0;   // (0.14: body recoil spring + gun up)
    brain.hear(foes); sound('shot');
    if (!hit || !hit.hit) return;
    const md = hit.pickedMesh.metadata;
    if (md && md.shield) { shieldHit(md.shield, DMG, hit.pickedPoint); hud.mark('on'); puff.position.copyFrom(hit.pickedPoint); puff.scaling.setAll(.6); puff.setEnabled(true); return; }   // (0.46 the bulwark's shield stops it)
    if (md && md.foe && !md.foe.dead) {
      const head = md.part === 'head'; hud.mark(head ? 'head' : 'on'); sound(head ? 'head' : 'hit'); if (md.foe.hurt(head ? 100 : DMG, md.part)) { scored(head);
        // 0.48 the kill LANDS: a short hit-stop (the brief freeze at impact that action games use to make a hit register; longer for
        // a headshot) and a small camera punch. Never on ordinary hits: in a shooter a freeze on every bullet would feel like lag.
        hitStop(head ? .07 : .045); player.shake = Math.max(player.shake ?? 0, head ? .22 : .14); }   // (where you hit them shows)
    } else { puff.position.copyFrom(hit.pickedPoint); puff.scaling.setAll(1); puff.setEnabled(true); }
  }
  return {
    foes, push, brain, add, zap, shieldHit, bolts,   // (0.46 zap + shieldHit: for tests)
    update(dt) {
      if (stopT > 0 && (stopT -= dt) <= 0) scene.animationTimeScale = 1;   // (0.48 first thing: the hit-stop always ends, whatever happens below)
      // reload: R / X button / RELOAD, or automatically when the magazine is empty
      const drawn = !player.ch.holster || player.ch.holster.ready;   // (0.51: no shooting or reloading with the gun in the holster)
      if (drawn && ((input.reload && ammo < MAG && rel <= 0) || (ammo <= 0 && rel <= 0))) { rel = RELOAD; if (ammo <= 0) player.ch.gear?.lock(true); player.ch.upper('Pistol_Reload'); sound('reload'); player.ch.gear?.twirl(); showAmmo(); }
      if (rel > 0 && (rel -= dt) <= 0) { ammo = MAG; player.ch.gear?.lock(false); showAmmo(); }
      cd -= dt;
      if (drawn && (input.fire || input.pending) && cd <= 0 && rel <= 0 && ammo > 0 && player.rollT <= 0) {   // (pending = a click shorter than a frame)
        cd = RATE; input.pending = false; ammo--; showAmmo(); player.ch.upper('Pistol_Shoot'); shoot(); }
      if ((fxT -= dt) <= 0) { flash.setEnabled(false); tracer.setEnabled(false); }
      hud.spread(Math.round(14 + coneNow() * 520));
      pulseCd -= dt; meleeCd -= dt;
      hud.cool('pulse', 1 - pulseCd / 5);
      const busy = player.rollT > 0 || rel > 0 || player.mode !== 'walk' || player.kneelT > 0;
      // 0.54 PULSE: a TAP is the push, a HOLD charges a Signal bolt (released: thrown). Both work mid-dash and mid-Rush (the base power
      // doesn't stop for a move); not while climbing, gliding or reloading
      const pulseBusy = rel > 0 || player.mode !== 'walk' || player.kneelT > 0;
      boltCd -= dt;
      let doPush = false;
      if (input.pulse && holdT < 0 && !pulseBusy) holdT = 0;
      if (holdT >= 0) {
        if (input.pulseHeld && !pulseBusy) { holdT += dt; player.boltK = holdT > BOLT.tap ? Math.min(1, (holdT - BOLT.tap) / BOLT.charge) : -1; }
        else {
          if (!pulseBusy && holdT <= BOLT.tap) doPush = true;
          else if (!pulseBusy && player.boltK >= 0 && boltCd <= 0) {   // throw: the energy it costs comes off the Signal (the Rush meter); short of it, a weaker bolt
            const want = BOLT.cost[0] + (BOLT.cost[1] - BOLT.cost[0]) * player.boltK, have = Math.max(0, player.rushE ?? 1), k = want > have ? player.boltK * have / want : player.boltK;
            player.rushE = Math.max(0, (player.rushE ?? 1) - Math.min(want, have)); player.rushIdle = 0; boltCd = BOLT.cd;
            const from = palm(), cam = scene.activeCamera, aim = cam.position.add(cam.getDirection(Vector3.Forward()).scale(60)), dir = aim.subtract(from).normalize();
            bolts.fire(from, dir, Math.max(.05, k)); player.boltThrowT = .24; player.boltDir = dir; sound('rush'); player.shake = Math.max(player.shake ?? 0, .06 + .18 * k); player.signalBurst = Math.max(player.signalBurst ?? 0, .4 + .6 * k);
          }
          holdT = -1; player.boltK = -1; }
      }
      player.boltThrowT = Math.max(0, (player.boltThrowT ?? 0) - dt);
      bolts.orb(player.boltK >= 0 ? palm() : null, player.boltK ?? -1); bolts.update(dt);
      // THE REFUSAL: gather, release, hold (the timing is PUSH_HIT / PUSH_END in world/style.js, the light and dust are game/push.js)
      // 0.46 RUSH PUSH: pushed out of a Rush, it carries the charge: 30% further (17 m) and 20% harder, and he doesn't stop to do it (no calm)
      if (doPush && pulseCd <= 0) { pulseCd = 5; sound('pulse'); pulseT = PUSH_HIT; player.ch.style.push = 0; rushPush = !!player.rush || player.rollT > 0;   /* (0.54: out of the flash step too) */ reach = PUSH.reach * (rushPush ? 1.3 : 1);
        push.start(player.pos, PUSH_HIT, player.bodyYaw, reach); if (rushPush) { if (player.rush) player.endRush(); sound('chain'); } else player.calmT = 1.1; if (player.ch.runner) player.ch.runner.glow = 1; }
      if (pulseT >= 0) { push.follow(player.pos); player.ch.tails?.kick(player.pos, -.35);                     // (the coat is drawn in while he gathers)
        if ((pulseT -= dt) < 0) { player.ch.tails?.kick(player.pos, 9); player.shake = Math.max(player.shake ?? 0, .42); player.pushFov = 1; SIGNAL.pulse.copyFrom(player.pos); SIGNAL.clock.y = 0; waveT = 0; } }
      // the blast reaches each trooper when the shell does, not all at the same moment
      // 0.46 THE REFUSAL HITS HARDER: near him it kills (within ~4 m: 100+, 6 m: ~95, the edge ~70), a kill breaks the trooper's frame
      // apart, a bulwark's shield shatters, and the charge JUMPS: from each of the first three it hits to the nearest trooper
      // the wave didn't reach (within 9 m), 30 damage and a flinch. A Rush push reaches 30% further and hits 20% harder.
      if (waveT >= 0) { waveT += dt; const r = reach * (1 - Math.pow(1 - Math.min(1, waveT / PUSH.grow), 3)); let n = 0; for (const fo of foes) { if (fo.dead || fo.air || fo.pushed === pulseN) continue; const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z); if (l > r || l > reach || Math.abs(d.y) > 5) continue;
          fo.pushed = pulseN; const f = 1 - .6 * l / reach; hud.mark('on'); if (fo.kit2?.hp > 0) shieldHit(fo, 999);
          fo.throw(d.x / (l || 1), d.z / (l || 1), Math.min(1.25, f * (rushPush ? 1.2 : 1))); if (fo.hurt(Math.round((50 + 75 * Math.pow(f, 1.5)) * (rushPush ? 1.2 : 1)), 'chest', true)) { scored(); killFx(fo, player.pos, 1 + f * .6); } n++; hitList.push(fo); }
        if (n) hitStop(.05); if (waveT > PUSH.grow) { waveT = -1; pulseN++; chain(hitList.slice(0, 3)); hitList = []; } }
      push.update(dt); zap.update(dt);
      rushHits(dt);
      player.ch.gear?.update(dt);
      if (player.ch.runner && player.ch.runner.glow > 0 && pulseT < 0) player.ch.runner.glow -= dt * 1.2;
      if (input.melee && meleeCd <= 0 && !busy) {
        meleeCd = .5; sound('dash'); meleeT = .13; combo ^= 1; meleeRush = !!player.rush; player.ch.upper(combo ? 'Punch_Jab' : 'Punch_Cross'); player.shotT = 0;
        const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)); player.vx += f.x * 3.2; player.vz += f.z * 3.2;   // a short lunge
      }
      if (meleeT >= 0 && (meleeT -= dt) < 0) { const hit = inFront(meleeRush ? 3.4 : 2.4, meleeRush ? .3 : .5);
        // 0.46 RUSH STRIKE: a strike at full Rush lands with the speed behind it: 80, thrown, a bolt through him; a shield takes it instead
        for (const fo of hit) { if (fo.kit2?.hp > 0 && facing(fo)) { shieldHit(fo, meleeRush ? 120 : 50); continue; }
          if (meleeRush) { const d = fo.ch.root.position.subtract(player.pos); d.y = 0; d.normalize(); fo.throw(d.x, d.z, .8); zap.bolt(chest(player), chest(fo), .22, 1.3); if (fo.hurt(80, 'chest', true)) { scored(); killFx(fo, player.pos, 1.2); } hud.mark('on'); }
          else hurt(fo, 50); }
        if (hit.length) { hitStop(meleeRush ? .09 : .07); player.shake = Math.max(player.shake ?? 0, meleeRush ? .4 : .25); } }
      if (puff.isEnabled()) { puff.scaling.scaleInPlace(1 + dt * 4); if (puff.scaling.x > 2.2) puff.setEnabled(false); }
      // 0.48 each enemy in its own safety net; one whose numbers went bad (NaN) is sent back to his lane instead of breaking the fight
      for (const f of foes) { guard('foe', () => f.tick(dt, player.pos)); const r = f.ch?.root?.position;
        if (r && !finite(r.x, r.y, r.z)) { report(new Error('foe state not finite'), 'foeNaN'); guard('foeReset', () => { f.air = null; f.hgt = 0; f.down = 0; f.tilt = 0; f.kb = false; f.spawn(f.world, f.lane, 0); }); } }
      brain.update(dt);
    } };
}
