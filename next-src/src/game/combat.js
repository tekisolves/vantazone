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
// 0.56 THE BASE POWER AT ITS CEILING (Khaya: 'I should be the ceiling a player can be')
export const PULSE_CD = 3.5;   // s between pushes (was 5)
export const ALMIGHTY = {
  tap: .2,        // held shorter than this (s) = a tap = the push
  full: 2.0,      // s of holding to a full sphere
  r: [1.3, 2.1],  // the sphere round him (m), just formed -> full (the camera sits ~2.9 m back: it stays outside, so you always see it)
  reach: 38,      // how far a full one throws (m; a tap push 16)
  power: 1.3,     // a full one hits 2.3x as hard as a tap push
  drain: .05,     // Signal (Rush meter) per second while held; the sphere never drops on its own, you let it go
  slow: .45,      // his walking speed while he holds it
};
export const MELEE = {
  tap: .18,       // held shorter than this (s) = a quick strike of the combo
  window: .65,    // s after a strike in which the next one carries the combo on (jab -> cross -> hook)
  gap: .26,       // s between strikes at the fastest
  dmg: [40, 45, 70], range: 2.6,   // jab, cross, hook (the hook ends the chain: thrown)
  full: 1.4,      // s from coiling to a full charge
  hit: [70, 260], reach: [3.2, 9], cone: [.55, .2],  // the charged strike, small -> full: damage, reach (m), cone (cos)
  bolt: .3,       // above this charge the strike sends the Signal on out of the fist (the bolt), along the crosshair
  boom: .75,      // above this it bursts at his knuckles: the explosion (every trooper within 4.5 m)
  guard: [1.3, 1.9], // how far in front of him the loaded fist turns attacks away (m)
};
const ORDER = ['l', 'r', 'l'];   // jab (lead, left), cross (rear, right), hook (lead)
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
  // ---- 0.56 THE ALMIGHTY SPHERE and THE LOADED FIST: both turn back anything that touches them (game/brain.js reads player.ward)
  let pushPow = 1, repelT = 0;
  player.wardK = -1; player.coilK = -1; player.coilSide = 'r'; player.strikeT = 0; player.hookT = 0; player.ward = null;
  const handAt = sd => { const h = player.ch.hands?.[sd]?.node; if (!h) return chest({ ch: player.ch, k: 1 }); h.computeWorldMatrix(true); return Vector3.TransformCoordinates(new Vector3(sd === 'l' ? .035 : -.035, .06, 0), h.getWorldMatrix()); };
  const fist = sd => { const p = handAt(sd), f = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw)); return p.addInPlace(f.scale(.05)); };
  const between = () => { const c = player.ch.nodes?.['spine_03_' + player.ch.tag]; const F = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw)); const at = c ? c.getAbsolutePosition().clone() : player.pos.add(new Vector3(0, 1.3, 0)); return at.addInPlace(F.scale(.47)).addInPlace(new Vector3(0, .03 + .04 * Math.max(0, player.wardK), 0)); };   // (before his chest, where style.js puts the palms)
  function wardUpdate(dt) {
    const k = player.wardK, c = player.coilK, F = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw));
    if (k >= 0) { const r = ALMIGHTY.r[0] + (ALMIGHTY.r[1] - ALMIGHTY.r[0]) * k, at = player.pos.add(new Vector3(0, .95, 0)); player.ward = { at, r, cone: -1, k, F };
      push.hold(at, r, k); opt.hum?.('ward', .35 + .65 * k);
      // anyone who walks into the sphere is shoved back out of it
      if ((repelT -= dt) <= 0) { repelT = .35; for (const fo of foes) { if (fo.dead || fo.air) continue; const d = fo.ch.root.position.subtract(player.pos); d.y = 0; const l = d.length(); if (l < r + .45) { d.scaleInPlace(1 / (l || 1)); fo.throw(d.x, d.z, .35 + .3 * k); sound('reflect', .6); } } } }
    else if (c >= 0) { const r = MELEE.guard[0] + (MELEE.guard[1] - MELEE.guard[0]) * c; player.ward = { at: player.pos.add(new Vector3(0, 1.0, 0)), r, cone: .15, k: c, F }; push.hold(null); opt.hum?.('coil', .25 + .75 * c); }
    else { player.ward = null; push.hold(null); opt.hum?.('ward', 0); opt.hum?.('coil', 0); }
  }
  // a bolt the sphere or the fist sent back (game/brain.js) found a trooper
  player.onReflectHit = (fo, dmg, at) => { if (fo.dead) return; hud.mark('on'); sound('hit'); zap.bolt(at, chest(fo), .2, 1);
    if (fo.kit2?.hp > 0 && facingFoe(fo)) { shieldHit(fo, dmg, at); return; } if (fo.hurt(Math.round(dmg), 'chest', true)) { scored(); killFx(fo, at, 1); } };
  player.onReflect = (at, k) => { sound('reflect', .7 + .3 * k); zap.bolt(at, at.add(new Vector3(Math.random() - .5, Math.random() * .6, Math.random() - .5)), .12, .8); player.signalBurst = Math.max(player.signalBurst ?? 0, .5); hud.feed?.('REFLECTED'); };
  brain.setFoes?.(foes);
  // ---- 0.56 MELEE (V / R3 / MELEE). TAP: jab, cross, hook - a strike inside MELEE.window of the last carries the combo on, the hook
  // ends it and throws. HOLD: the Rush power gathers in the next fist of the chain and he COILS: fist chambered at the hip, shoulders wound
  // back, the guard hand out in front, weight sunk; the fist glows and trembles as it fills. LET GO: the whole body unwinds into one straight
  // punch. A small charge hits hard; past MELEE.bolt the Signal goes on out of the fist as a bolt; past MELEE.boom it bursts at the knuckles.
  let queued = 0, meleeHold = -1, comboT = 9, strikeK = 0, strikeHit = -1, strikeSide = 'r';
  function melee(dt, busy) {
    comboT += dt; meleeCd -= dt; player.guardT = comboT < MELEE.window + .5 ? MELEE.window + .5 - comboT : 0;   /* (the guard stays up a moment after the last strike) */ player.strikeT = Math.max(0, player.strikeT - dt); player.hookT = Math.max(0, player.hookT - dt);
    if (comboT > MELEE.window && meleeHold < 0) combo = 0;
    if (input.melee && meleeHold < 0 && !busy && meleeCd <= 0) { meleeHold = 0; strikeSide = ORDER[combo % 3]; player.ch.holster?.put(); }   // (fists: the gun goes to the holster at once; the jab, thrown with the free left hand, covers the draw-down)
    if (queued > 0 && ((queued -= dt) <= 0 || !player.ch.holster || player.ch.holster.state === 'in')) { queued = 0; jab(); }   // a cross waiting for the right hand to come back from the holster
    if (meleeHold >= 0) {
      if ((input.meleeHeld || meleeHold < 1 / 30) && !busy) { meleeHold += dt;
        if (meleeHold > MELEE.tap) { if (player.coilK < 0) { sound('coil'); if (strikeSide === 'r') player.ch.holster?.put(); }   // (the press already sent the gun to the holster: fists only)
          player.coilSide = strikeSide; player.coilK = Math.min(1, (meleeHold - MELEE.tap) / MELEE.full); } }
      else { const k = player.coilK; meleeHold = -1; player.coilK = -1; if (!busy) { if (k >= 0) strike(Math.max(.08, k)); else if (strikeSide === 'r' && player.ch.holster && player.ch.holster.state === 'out') queued = .3; else jab(); } }
    }
    if (meleeT >= 0 && (meleeT -= dt) < 0) land();
    if (strikeHit >= 0 && (strikeHit -= dt) < 0) landStrike();
  }
  function jab() {
    const n = combo % 3; meleeCd = MELEE.gap; comboT = 0; meleeT = n === 2 ? .12 : .1; meleeN = n; meleeRush = !!player.rush; sound('swing', .7 + .15 * n);
    // 0.56 all three are drawn by the limbs layer (world/limbs.js THE STRIKE / THE HOOK), not the library's punch clips: those played with the
    // gun pose on top and the cross read as raising the pistol. Jab and cross are short straight punches down the crosshair line, the hook a flat swing.
    if (n === 2) player.hookT = .3; else { player.strikeT = .22; player.strikeSide = n === 0 ? 'l' : 'r'; player.strikeDir = punchDir(); player.strikeK = 0; }
    combo = (combo + 1) % 3;
    const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)); player.vx += f.x * (3.2 + n); player.vz += f.z * (3.2 + n);   // a short lunge, longer on the hook
  }
  let meleeN = 0;
  // the line a punch travels: where his body faces (he squares to the crosshair while striking), tilted up or down with the camera's aim
  const punchDir = () => { const c = scene.activeCamera.getDirection(Vector3.Forward()), y = Math.max(-.5, Math.min(.5, c.y)), h = Math.sqrt(1 - y * y); return new Vector3(Math.sin(player.bodyYaw) * h, y, Math.cos(player.bodyYaw) * h); };
  function land() { const n = meleeN, hit = inFront(meleeRush ? 3.4 : MELEE.range, meleeRush ? .3 : .45);
    // 0.46 RUSH STRIKE: a strike at full Rush lands with the speed behind it: 80, thrown, a bolt through him; a shield takes it instead
    for (const fo of hit) { if (fo.kit2?.hp > 0 && facing(fo)) { shieldHit(fo, meleeRush ? 120 : MELEE.dmg[n]); continue; }
      const d = fo.ch.root.position.subtract(player.pos); d.y = 0; d.normalize();
      if (meleeRush || n === 2) { fo.throw(d.x, d.z, meleeRush ? .8 : .55); zap.bolt(chest(player), chest(fo), .22, meleeRush ? 1.3 : .8); if (fo.hurt(meleeRush ? 80 : MELEE.dmg[n], 'chest', true)) { scored(); killFx(fo, player.pos, 1.2); } hud.mark('on'); }
      else hurt(fo, MELEE.dmg[n]); }
    if (hit.length) { sound('punch', .8 + .1 * n); hitStop(meleeRush ? .09 : .05 + .02 * n); player.shake = Math.max(player.shake ?? 0, meleeRush ? .4 : .18 + .06 * n); } }
  function strike(k) {
    strikeK = k; player.strikeT = .34; player.strikeSide = strikeSide; strikeHit = .07; meleeCd = MELEE.gap + .1; comboT = 0; combo = (combo + 1) % 3;
    player.strikeDir = punchDir(); player.strikeK = k;
    const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)); player.vx += f.x * (4 + 8 * k); player.vz += f.z * (4 + 8 * k);   // the body goes with the fist
    sound('strike', .5 + .5 * k); player.signalBurst = Math.max(player.signalBurst ?? 0, .4 + .6 * k);
  }
  function landStrike() { const k = strikeK, at = fist(player.strikeSide), lerp = (a, b) => a + (b - a) * k;
    const hit = inFront(lerp(MELEE.reach[0], MELEE.reach[1]), lerp(MELEE.cone[0], MELEE.cone[1]));
    for (const fo of hit) { const d = fo.ch.root.position.subtract(player.pos); d.y = 0; const l = d.length(); d.scaleInPlace(1 / (l || 1)); const fall = 1 - .45 * l / lerp(MELEE.reach[0], MELEE.reach[1]);
      if (fo.kit2?.hp > 0 && facing(fo)) { if (!shieldHit(fo, lerp(90, 400))) continue; }
      fo.throw(d.x, d.z, Math.min(1.6, .5 + 1.1 * k * fall)); zap.bolt(at, chest(fo), .25, .8 + k); if (fo.hurt(Math.round(lerp(MELEE.hit[0], MELEE.hit[1]) * fall), 'chest', true)) { scored(); killFx(fo, at, 1 + k); } hud.mark('on'); }
    if (k > MELEE.bolt && boltCd <= 0) { const cam = scene.activeCamera, aim = cam.position.add(cam.getDirection(Vector3.Forward()).scale(60)), dir = aim.subtract(at).normalize();
      bolts.fire(at, dir, (k - MELEE.bolt) / (1 - MELEE.bolt)); boltCd = BOLT.cd; player.boltDir = dir; }
    if (k > MELEE.boom) { const b = (k - MELEE.boom) / (1 - MELEE.boom); bolts.boom(at, b); sound('boom', .6 + .4 * b); player.ch.limbs?.s?.world?.crack?.(player.pos, .5 + .5 * b);
      for (const fo of foes) { if (fo.dead || hit.includes(fo)) continue; const d = fo.ch.root.position.subtract(at); d.y = 0; const l = d.length(); if (l > 4.5) continue; d.scaleInPlace(1 / (l || 1)); fo.throw(d.x, d.z, .6 + .5 * b); if (fo.hurt(Math.round(60 + 80 * b), 'chest', true)) { scored(); killFx(fo, at, 1.3); } } }
    sound(hit.length ? 'punch' : 'swing', 1); hitStop(hit.length ? .06 + .08 * k : .02); player.shake = Math.max(player.shake ?? 0, .2 + .45 * k); }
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
    foes, push, brain, add, zap, shieldHit, bolts, get combo() { return combo; }, get meleeDbg() { return [meleeHold, comboT, meleeCd, combo]; },   // (0.46 zap + shieldHit: for tests; 0.56 combo: where the chain is)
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
      hud.cool('pulse', 1 - pulseCd / PULSE_CD);
      const busy = player.rollT > 0 || rel > 0 || player.mode !== 'walk' || player.kneelT > 0;
      // 0.56 PULSE (F / Y / PULSE): a TAP is the push. A HOLD is the ALMIGHTY: his other hand comes in, the Signal gathers between his
      // palms and a 360 deg sphere of force forms round him. It stays as long as you hold, grows for ALMIGHTY.full seconds, and nothing gets
      // through it: bolts are sent back at whoever fired them, a lancer bounces off. Let go: the whole sphere goes out at once, up to 38 m.
      // (The Signal bolt that used to sit on this hold now leaves the fist: a charged MELEE, below.)
      const pulseBusy = rel > 0 || player.mode !== 'walk' || player.kneelT > 0;
      boltCd -= dt;
      let doPush = false, almighty = -1;
      if (input.pulse && holdT < 0 && !pulseBusy) holdT = 0;   // (a hold can start while the push cools down: the sphere is his guard; only a tap waits)
      if (holdT >= 0) {
        if (input.pulseHeld && !pulseBusy) { holdT += dt;
          if (holdT > ALMIGHTY.tap) { if (player.wardK < 0) { player.ch.holster?.put(); if (player.rush) player.endRush(); sound('wardOn'); player.signalBurst = Math.max(player.signalBurst ?? 0, .5); }
            player.wardK = Math.min(1, (holdT - ALMIGHTY.tap) / ALMIGHTY.full); player.rushE = Math.max(0, (player.rushE ?? 1) - ALMIGHTY.drain * dt); player.rushIdle = 0; } }
        else { if (!pulseBusy && holdT <= ALMIGHTY.tap) doPush = true; else if (!pulseBusy && player.wardK >= 0) almighty = player.wardK; holdT = -1; player.wardK = -1; }
      }
      wardUpdate(dt);
      player.boltThrowT = Math.max(0, (player.boltThrowT ?? 0) - dt);
      bolts.orb(player.coilK >= 0 ? fist(player.coilSide) : player.wardK >= 0 ? between() : null, player.coilK >= 0 ? player.coilK : player.wardK >= 0 ? .5 + .9 * player.wardK : -1); bolts.update(dt);
      if (almighty >= 0) {   // THE ALMIGHTY goes out: no gather (he gathered while you held), the blast leaves at once
        const k = almighty; pulseCd = PULSE_CD; sound('almighty', .6 + .4 * k); pulseT = .06; player.ch.style.push = PUSH_HIT - .06; rushPush = false; reach = PUSH.reach + (ALMIGHTY.reach - PUSH.reach) * k; pushPow = 1 + ALMIGHTY.power * k;
        push.start(player.pos, .06, player.bodyYaw, reach); player.calmT = .6; if (player.ch.runner) player.ch.runner.glow = 1; player.signalBurst = 1; player.shake = Math.max(player.shake ?? 0, .3 + .4 * k);
        player.ch.limbs?.s?.world?.crack?.(player.pos, .5 + .5 * k); }
      // THE REFUSAL: gather, release, hold (the timing is PUSH_HIT / PUSH_END in world/style.js, the light and dust are game/push.js)
      // 0.46 RUSH PUSH: pushed out of a Rush, it carries the charge: 30% further (17 m) and 20% harder, and he doesn't stop to do it (no calm)
      if (doPush && pulseCd <= 0) { pulseCd = PULSE_CD; pushPow = 1; sound('pulse'); pulseT = PUSH_HIT; player.ch.style.push = 0; rushPush = !!player.rush || player.rollT > 0;   /* (0.54: out of the flash step too) */ reach = PUSH.reach * (rushPush ? 1.3 : 1);
        push.start(player.pos, PUSH_HIT, player.bodyYaw, reach); if (rushPush) { if (player.rush) player.endRush(); sound('chain'); } else player.calmT = 1.1; if (player.ch.runner) player.ch.runner.glow = 1; }
      if (pulseT >= 0) { push.follow(player.pos); player.ch.tails?.kick(player.pos, -.35);                     // (the coat is drawn in while he gathers)
        if ((pulseT -= dt) < 0) { player.ch.tails?.kick(player.pos, 9); player.shake = Math.max(player.shake ?? 0, .42); player.pushFov = 1; SIGNAL.pulse.copyFrom(player.pos); SIGNAL.clock.y = 0; waveT = 0; } }
      // the blast reaches each trooper when the shell does, not all at the same moment
      // 0.46 THE REFUSAL HITS HARDER: near him it kills (within ~4 m: 100+, 6 m: ~95, the edge ~70), a kill breaks the trooper's frame
      // apart, a bulwark's shield shatters, and the charge JUMPS: from each of the first three it hits to the nearest trooper
      // the wave didn't reach (within 9 m), 30 damage and a flinch. A Rush push reaches 30% further and hits 20% harder.
      if (waveT >= 0) { waveT += dt; const grow = PUSH.grow * Math.max(1, reach / PUSH.reach * .7), r = reach * (1 - Math.pow(1 - Math.min(1, waveT / grow), 3)); let n = 0; for (const fo of foes) { if (fo.dead || fo.air || fo.pushed === pulseN) continue; const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z); if (l > r || l > reach || Math.abs(d.y) > 5) continue;
          fo.pushed = pulseN; const f = 1 - .6 * l / reach; hud.mark('on'); if (fo.kit2?.hp > 0) shieldHit(fo, 999);
          fo.throw(d.x / (l || 1), d.z / (l || 1), Math.min(1.25 + .35 * (pushPow - 1), f * (rushPush ? 1.2 : 1) * pushPow)); if (fo.hurt(Math.round((50 + 75 * Math.pow(f, 1.5)) * (rushPush ? 1.2 : 1) * pushPow), 'chest', true)) { scored(); killFx(fo, player.pos, 1 + f * .6); } n++; hitList.push(fo); }
        if (n) hitStop(.05 + .04 * (pushPow - 1)); if (waveT > grow) { waveT = -1; pulseN++; chain(hitList.slice(0, 3)); hitList = []; } }
      push.update(dt); zap.update(dt);
      rushHits(dt);
      player.ch.gear?.update(dt);
      if (player.ch.runner && player.ch.runner.glow > 0 && pulseT < 0) player.ch.runner.glow -= dt * 1.2;
      melee(dt, busy);
      if (puff.isEnabled()) { puff.scaling.scaleInPlace(1 + dt * 4); if (puff.scaling.x > 2.2) puff.setEnabled(false); }
      // 0.48 each enemy in its own safety net; one whose numbers went bad (NaN) is sent back to his lane instead of breaking the fight
      for (const f of foes) { guard('foe', () => f.tick(dt, player.pos)); const r = f.ch?.root?.position;
        if (r && !finite(r.x, r.y, r.z)) { report(new Error('foe state not finite'), 'foeNaN'); guard('foeReset', () => { f.air = null; f.hgt = 0; f.down = 0; f.tilt = 0; f.kb = false; f.spawn(f.world, f.lane, 0); }); } }
      brain.update(dt);
    } };
}
