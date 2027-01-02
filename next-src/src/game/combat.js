// COMBAT (first slice): hitscan shots from the centre of the screen, HALCYON troopers to shoot.
// A shot = a ray from the camera through the crosshair. It hits the first thing: a trooper's head (instant kill),
// body (4 hits), or the world (dust puff). Feedback: muzzle flash, tracer, hit marker, kill counter, recoil.
// The troopers patrol the street; dead ones fall (Death01) and a fresh one walks in from the far end.
// Since 0.45 they see, hear, take cover and shoot back: game/brain.js.
import { Verdict, VERDICT, MARCH, EMBER, makeMarch } from './watch.js';
import { makeMarchMarks } from '../world/watchfx.js';
import { makeChoir } from './choir.js';
import { makeArsenal } from './arsenal.js';
import { makeLaser } from './laser.js';
import { makeFighter, SIGNAL as SIGNAL_PATH, DARK } from './melee.js';   // 0.57 the move framework: the base kit (Signal) and the troopers' dark path
import { guard, report, finite } from '../safety.js';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Ray } from '@babylonjs/core/Culling/ray';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Enemy, LOOKS } from '../world/character.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { SIGNAL } from '../explore/puffs.js';   // 0.18: the island listens (a pulse makes nearby crowns shiver)
import { makeGun, makeFlash, burn } from '../world/gun.js';
import { makeBrain } from './brain.js';
import { makeFlow } from '../world/flow.js';   // 0.57 the power seen running through bodies
import { makePush, PUSH } from './push.js';
import { PUSH_HIT } from '../world/style.js';
import { ROLE_ORDER } from '../world/roles.js';
import { makeZap } from './zap.js';
import { makeBolts, BOLT } from './bolt.js';
import { DUEL, FORMS, judge, makeHabit, makePerfect, makeLock, makeCircler } from './duel.js';   // 0.103 high and low, guard, parry, perfect strike
import { makeInkStrike } from '../world/inkstrike.js';
import { Lance, LANCE, makeClash } from './art.js';   // 0.105 the signature strike
import { makeLanceFx, LANCE_LOOK } from '../world/lancefx.js';
import { makeGlyphs } from './glyphs.js';   // 0.65 the look every power shares: the word, the impact, the shell
import '@babylonjs/core/Culling/ray';

const RANGE = 140;   // (what each gun does: game/arsenal.js)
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
export const CHARGE_UP = {
  after: .5,      // s of guarding (hold R with the gun away) before he starts to power up
  rate: .45,      // Signal per second while powering up (the Rush meter: every Rush power draws on it)
  over: .35,      // once full, the overcharge builds at this rate: up to +50% on the next blows and pushes
};
export function makeCombat(scene, world, kit, player, input, hud, opt = {}) {   // opt.tier = the device's quality, opt.origin = where the patrol walks
  const OX = opt.origin ? opt.origin.x : 0, OZ = opt.origin ? opt.origin.z : 0;   // where the patrol lanes are (Explore puts them on the map)
  const glow = (c) => { const m = new StandardMaterial('fx', scene); m.disableLighting = true; m.emissiveColor = c; m.fogEnabled = false; return m; };
  const flash = makeFlash(scene);   // 0.40: a drawn flame shape (world/gun.js), was a yellow ball
  const arms = opt.arsenal || makeArsenal(), laser = makeLaser(scene, world, opt.tier || {}); let W = arms.stats(), heat = 0, burstN = 0, lastShot = 9;   // 0.71 W = the numbers of the gun in his hand
  laser.clink = p => sound('clink', .5, p);
  const puff = CreateSphere('puff', { diameter: .3, segments: 4 }, scene); puff.material = glow(new Color3(.85, .78, .66)); puff.isPickable = false; puff.setEnabled(false);
  // the HALCYON patrol (0.42: class Enemy, world/character.js, looks after its own health, flinching and walking)
  const foes = [];
  const sound = opt.sound || (() => {});
  const brain = makeBrain(scene, world, player, sound);
  // 0.46 every trooper has a ROLE (world/roles.js): trooper, lancer (charges), bulwark (shield), seer (marks, one heavy shot)
  const choir = makeChoir(scene, world, player, Object.assign(Object.create(brain), { foesAll: () => foes }), { get glyphs() { return glyphs; }, get zap() { return zap; }, sound, get damage() { return world.damage; } });   // 0.73 the Hollow Choir (game/choir.js)
  function add(x, z, heavy, role = 'trooper') { if (role === 'bulwark') heavy = true; const sing = role === 'cantor' || role === 'hollow' || role === 'voice'; const f = new Enemy(kit, sing ? (role === 'hollow' ? LOOKS.hollow : role === 'voice' ? LOOKS.voice : LOOKS.choir) : heavy ? LOOKS.heavy : LOOKS.halcyon);
    if (sing) { Object.assign(f, { brain: choir.brain, foes, seenBy: player.pos, clan: 'choir', noGun: true, flank: foes.length % 2 ? 1 : -1 }); f.setRole(role); f.spawn(world, { x, z }, 0); if (role === 'hollow') choir.blade(f); foes.push(f); return f; }
     Object.assign(f, { brain, foes, seenBy: player.pos, flank: [-1, 1, 0, 1.6, -1.6, 0][foes.length % 6] }); f.setRole(role); f.spawn(world, { x, z }, 0); f.arm(makeGun); foes.push(f); return f; }
  if (opt.only) for (const [x, z, r] of opt.only) add(x + OX, z + OZ, false, r);   // (0.103 the training ring brings its own)
  else if (opt.roster) opt.roster.forEach((r, i) => add(OX + (i % 5) * 3 - 6, OZ + 200 + i, false, r));   // (0.111 the big ring: who there is; ring/arena.js says who comes)
  else { for (const [x, z] of [[-2.2, 10], [3.4, 20], [-1.4, 32], [7.2, 16]]) { const r = ROLE_ORDER[foes.length % ROLE_ORDER.length]; add(x + OX, z + OZ, r === 'trooper' && foes.length % 2 === 0 && foes.length > 0, r); }
  add(OX, OZ + 24, false, ROLE_ORDER[foes.length % ROLE_ORDER.length]);
  for (const r of ['cantor', 'cantor', 'hollow']) add(OX, OZ - 30, false, r); }   // (0.73 parked by the mission until they come)
  // 0.108 who knows the dark Lance: the Hollow, and one trooper of the pool (never the shield or the marksman, never a boss)
  if (opt.duel && !opt.only) { let first = true; for (const f of foes) { if (f.role === 'hollow') f.lancer = true; else if (f.role === 'trooper') { f.lancer = !first; first = false; } } }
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
  const glyphs = makeGlyphs(scene, opt.tier || {});
  const bolts = makeBolts(scene, { tier: opt.tier || {}, glyphs, groundAt: (x, z) => world.groundAt(x, z),
    solidAt: (x, y, z) => solidAt(x, y, z) || !!world.wreck && world.circlesNear(x, z).some(c => y < c.top && Math.hypot(x - c.cx, z - c.cz) < c.r),   // (0.88 trees stop a bolt)
    foes: () => foes,
    onHit: (fo, B, dmg, at) => { hud.mark('on'); sound('hit'); zap.bolt(at, chest(fo), .2, .6 + B.k);
      if (fo.kit2?.hp > 0 && facingFoe(fo)) { shieldHit(fo, dmg * 1.3, at); return; }
      if (B.k > .55) { const d = fo.ch.root.position.subtract(player.pos); d.y = 0; d.normalize(); fo.throw(d.x, d.z, .45 + .6 * B.k); }
      if (fo.hurt(Math.round(dmg), 'chest', true)) { scored(); killFx(fo, player.pos, .8 + B.k * .6); hitStop(.05 + .03 * B.k); }
      // a full bolt's charge jumps on: to the two nearest troopers within 8 m
      if (B.k > .8) { const near = foes.filter(f => f !== fo && !f.dead && Vector3.Distance(f.ch.root.position, fo.ch.root.position) < 8).sort((a, b) => Vector3.Distance(a.ch.root.position, fo.ch.root.position) - Vector3.Distance(b.ch.root.position, fo.ch.root.position)).slice(0, 2);
        for (const f of near) { zap.bolt(chest(fo), chest(f), .3, 1.2); if (f.hurt(35, 'chest', true)) { scored(); killFx(f, fo.ch.root.position, .8); } } } },
    onBurst: (at, k) => { sound('boom', .4 + .45 * k, at); glyphs.star(at, .9 + 1.3 * k, 'signal', k); for (let i = 0; i < 2 + Math.round(4 * k); i++) { const b = at.add(new Vector3(Math.random() - .5, Math.random() * .6, Math.random() - .5).scale(1.2 + 2 * k)); zap.bolt(at, b, .18, .5 + k); }
      player.ch.limbs?.s?.world?.crack?.(at, .4 + k); world.damage?.blast(at, 1.6 + 2.6 * k, .25 + .6 * k); if (at.y - world.groundAt(at.x, at.z) < 1) world.damage?.ground(at, .2 + .6 * k); } });
  // 0.66 one way for a spell to hurt somebody: shield, damage, kill, throw, all with the same rules as a fist. soft = no hit mark (a burn). True if it killed him
  const solidAt = (x, y, z) => world.cols.some(c => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y < c.top && y > (c.bot ?? -99));
  function land(fo, dmg, at, f = 0, soft = false, way = null) { if (fo.dead) return false; dmg = Math.round(dmg);
    if (!soft) { hud.mark('on'); sound('hit', 1, at); if (fo.kit2?.hp > 0 && facingFoe(fo)) { shieldHit(fo, dmg, at); return false; } }
    let x = way?.x, z = way?.z; if (x === undefined) { const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z) || 1; x = d.x / l; z = d.z / l; }
    if (f > 0 && !fo.air) fo.throw(x, z, f);
    if (fo.hurt(dmg, 'chest', soft || f > 0)) { scored(); killFx(fo, at, .9 + f); hitStop(.045); return true; } return false; }
  let holdT = -1, boltCd = 0;
  const palm = () => { const h = player.ch.hands?.l?.node; if (!h) return chest({ ch: player.ch, k: 1 }); h.computeWorldMatrix(true); return Vector3.TransformCoordinates(new Vector3(.035, .06, 0), h.getWorldMatrix()); };
  let pulseCd = 0, outK = -1, waveT = -1, pulseN = 1, pulseT = -1, meleeCd = 0, meleeT = -1, combo = 0, stopT = 0, reach = PUSH.reach, rushPush = false, hitList = [];
  // ---- 0.65 THE WORDS. The loaded fist wears its seal, facing where the blow will go; the Almighty is said between his hands; the push is 'en', no.
  let sealFist = null, sealWard = null; const camDir = () => new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));   // (where he is looking)
  function seals() {
    if (player.coilK > .12 && !sealFist?.live) sealFist = glyphs.say('rilu', fist('r'), camDir(), { follow: () => player.coilK >= 0 ? { at: fist('r').addInPlace(camDir().scale(.24)), dir: camDir(), k: player.coilK, r: .26 + .26 * player.coilK } : null });
    if (player.wardK >= 0 && !sealWard?.live) sealWard = glyphs.say('en ota', between(), camDir(), { follow: () => { if (player.wardK < 0) return null; const F = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw)); return { at: between().addInPlace(F.scale(.22)), dir: F, k: player.wardK, r: .34 + .5 * player.wardK }; } }); }
  function hitStop(t) { stopT = t; scene.animationTimeScale = .04; }
  function hurt(fo, dmg, part = 'chest') {
    hud.mark('on'); if (fo.hurt(dmg, part)) scored();
  }
  // foes in front of the hero, within range and a cone (cos of the half-angle)
  function inFront(range, cosHalf) { const wall = player.mode === 'wall', f = wall ? player.cam.getDirection(Vector3.Forward()) : new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), out = [];
    for (const fo of foes) { if (fo.dead || duel && (fo.down > 0 || fo.wake > 0)) continue; const d = fo.ch.root.position.subtract(player.pos); if (wall) d.y += .9; else if (inAir() && Math.abs(d.y) > 2.2) { d.y += .9; const l3 = d.length(); if (l3 < range && Vector3.Dot(d.scale(1 / l3), player.cam.getDirection(Vector3.Forward())) > cosHalf) out.push(fo); continue; } else d.y = 0; const l = d.length();
      if (l < range && l > .01 && Vector3.Dot(d.scale(1 / l), f) > cosHalf) out.push(fo); } return out; }
  const inAir = () => player.mode === 'fly';   // 0.85 flying, the Vanta holds him as firmly as ground: every move works up there too
  const onFeet = () => player.mode === 'walk' || player.mode === 'wall' || inAir() || player.mode === 'glide' && player.flight?.unlocked;   // 0.69 a wall is ground to him: every move works on it
  let cd = 0, kills = 0, fxT = 0, ammo = arms.ammo[arms.cur], rel = 0, relT = 1, relEmpty = false, meleeRush = false;
  // is the bulwark's shield between him and the hero? (the shield faces where he faces)
  const facing = fo => { const d = player.pos.subtract(fo.ch.root.position); d.y = 0; d.normalize(); return Math.sin(fo.yaw) * d.x + Math.cos(fo.yaw) * d.z > .35; };
  // the push's charge jumps on: from each source to the nearest trooper the wave missed
  function chain(srcs) { let k = 0; for (const s of srcs) { let best = null, bd = 9;
      for (const fo of foes) { if (fo.dead || fo.pushed === pulseN - 1 || fo.chained === pulseN) continue; const l = Vector3.Distance(fo.ch.root.position, s.ch.root.position); if (l < bd) { bd = l; best = fo; } }
      if (!best) continue; best.chained = pulseN; k++; zap.bolt(chest(s), chest(best), .35, 1.2);
      if (best.kit2?.hp > 0) shieldHit(best, 60); else if (best.hurt(30, 'chest')) { scored(); killFx(best, s.ch.root.position, .8); } hud.mark('on'); }
    if (k) sound('chain'); }
  // 0.46 RUSH CONTACT: rushing into a trooper bowls him over (30, thrown) with a crack of lightning; into a bulwark's shield, you bounce off it
  function rushHits(dt) { if (!player.rush && !player.flight?.boost) return; const sp = Math.hypot(player.vx, player.vz); if (sp < 10) return;
    for (const fo of foes) { if (fo.dead || fo.air || fo.down > 0 || (fo.rushHitT = (fo.rushHitT || 0) - dt) > 0) continue; const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z); if (l > 1.25 || Math.abs(d.y) > 1.6) continue;
      fo.rushHitT = .7; const nx = d.x / (l || 1), nz = d.z / (l || 1);
      if (fo.kit2?.hp > 0 && facing(fo) && fo.kit2.upK > .5) { shieldHit(fo, 45); player.knock(-nx, -nz, 7, 3); hitStop(.05); continue; }
      fo.throw(nx, nz, .7); zap.bolt(chest(player), chest(fo), .2, 1); hud.mark('on'); sound('hitHeavy', .9); hitStop(.04); player.shake = Math.max(player.shake ?? 0, .22);
      if (fo.hurt(30, 'chest', true)) { scored(); killFx(fo, player.pos, 1.1); } } }
  // 0.85 THE METEOR: he boosted straight into the ground. Everyone near is thrown, by how hard he came down
  player.onMeteor = k => { push.start(player.pos, .01, player.bodyYaw, 7 + 7 * k); const R0 = 5 + 5 * k; for (const fo of foes) { if (fo.dead) continue; const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z); if (l > R0 || Math.abs(d.y) > 3) continue; const f = 1 - .6 * l / R0;
    if (fo.kit2?.hp > 0) shieldHit(fo, 200 * f); fo.throw(d.x / (l || 1), d.z / (l || 1), .6 + .7 * k * f); hud.mark('on'); if (fo.hurt(Math.round((60 + 110 * k) * f), 'chest', true)) { scored(); killFx(fo, player.pos, 1 + k); } } hitStop(.05 + .04 * k); };
  // ---- 0.56 THE ALMIGHTY SPHERE and THE LOADED FIST: both turn back anything that touches them (game/brain.js reads player.ward)
  let pushPow = 1, repelT = 0;
  player.wardK = -1; player.coilK = -1; player.coilSide = 'r'; player.strikeT = 0; player.hookT = 0; player.ward = null;
  const handAt = sd => { const h = player.ch.hands?.[sd]?.node; if (!h) return chest({ ch: player.ch, k: 1 }); h.computeWorldMatrix(true); return Vector3.TransformCoordinates(new Vector3(sd === 'l' ? .035 : -.035, .06, 0), h.getWorldMatrix()); };
  const fist = sd => { const p = handAt(sd), f = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw)); return p.addInPlace(f.scale(.05)); };
  const between = () => { const c = player.ch.nodes?.['spine_03_' + player.ch.tag]; const F = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw)); const at = c ? c.getAbsolutePosition().clone() : player.pos.add(new Vector3(0, 1.3, 0)); return at.addInPlace(F.scale(.47)).addInPlace(new Vector3(0, .03 + .04 * Math.max(0, player.wardK), 0)); };   // (before his chest, where style.js puts the palms)
  // his middle: a metre up from his feet, whichever way up is for him (0.69: on a wall it is out from the wall)
  const mid = (h = .95) => { const n = player.mode === 'wall' ? player.ww?.n : null; return n ? player.pos.add(n.scale(h)) : player.pos.add(new Vector3(0, h, 0)); };
  function wardUpdate(dt) {
    const k = player.wardK, c = player.coilK, F = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw));
    if (k >= 0) { const r = ALMIGHTY.r[0] + (ALMIGHTY.r[1] - ALMIGHTY.r[0]) * k, at = mid(); player.ward = { at, r, cone: -1, k, F };
      push.hold(at, r, k);
      // anyone who walks into the sphere is shoved back out of it
      if ((repelT -= dt) <= 0) { repelT = .35; for (const fo of foes) { if (fo.dead || fo.air) continue; const d = fo.ch.root.position.subtract(player.pos); d.y = 0; const l = d.length(); if (l < r + .45) { d.scaleInPlace(1 / (l || 1)); fo.throw(d.x, d.z, .35 + .3 * k); sound('reflect', .6); } } } }
    else if (c >= 0) { const r = MELEE.guard[0] + (MELEE.guard[1] - MELEE.guard[0]) * c; player.ward = { at: mid(1), r, cone: .15, k: c, F }; push.hold(null); }
    else if (crowd && art.st && art.st !== 'after') { const D = art.dir; player.ward = { at: mid(1.1), r: .9 + .4 * art.k, cone: .35, k: .5, F: new Vector3(D.x, 0, D.z).normalize() }; push.hold(null); }   // 0.108 the turning wheel stops what is shot at it from in front, as the loaded fist always did: he is rooted, he has to be able to stand there
    else { player.ward = null; push.hold(null); }
  }
  // a bolt the sphere or the fist sent back (game/brain.js) found a trooper
  player.onReflectHit = (fo, dmg, at) => { if (fo.dead) return; hud.mark('on'); sound('hit'); zap.bolt(at, chest(fo), .2, 1);
    if (fo.kit2?.hp > 0 && facingFoe(fo)) { shieldHit(fo, dmg, at); return; } if (fo.hurt(Math.round(dmg), 'chest', true)) { scored(); killFx(fo, at, 1); } };
  player.onReflect = (at, k) => { sound('reflect', .75 + .25 * k, at); zap.bolt(at, at.add(new Vector3(Math.random() - .5, Math.random() * .6, Math.random() - .5)), .12, .8); player.signalBurst = Math.max(player.signalBurst ?? 0, .5); hud.feed?.('REFLECTED'); };
  brain.setFoes?.(foes);
  // ---- 0.57 MELEE (V / R3 / MELEE), on the move framework (game/melee.js) with real fighters' motion (Mixamo, retargeted).
  // TAP: jab -> cross -> flurry -> roundhouse; a press during a move is kept and the next one starts the moment the cancel window
  // opens, so the chain flows. HOLD: the Rush gathers in the rear fist, he COILS (limbs layer); let go: the heavy straight, scaled by
  // the charge (bolt past MELEE.bolt, burst past MELEE.boom). RUSHING INTO A TROOPER: the flying knee (knee, elbow, punch); he
  // loses his speed doing it; still holding Q, he bursts back into the Rush; not, he stops; jump instead and the Rush leap clears him.
  // GUARD (hold R / X / RELOAD with the gun away): blocks 80% from in front; the flash key while guarding = the dodge; jump in or just
  // after a dodge = the corkscrew kip-up out of it. Keep holding R past half a second: the POWER-UP (fills the Signal for every Rush power).
  let meleeHold = -1, comboT = 9, comboI = 0, strikeK = 0, kneeRush = false, guardT = 0, dodgeEnd = 9, chargeHum = 0;   // (dodgeEnd: seconds since the last dodge ended)
  const lerp = (a, b, k) => a + (b - a) * k;
  const boneAt = n => { const b = player.ch.nodes?.[n + '_' + player.ch.tag]; return b ? b.getAbsolutePosition().clone() : chest({ ch: player.ch, k: 1 }); };
  // ---- 0.64 REACH IN. A blow used to be a fixed hop straight ahead, so it landed short, passed through, or hit air beside him. Now each blow
  // picks who it is for, and he arrives at the right distance, square to him, on the frame it lands (Unreal calls it motion warping: only the
  // travel is bent, never the captured move). The stick chooses the target when it is pushed, else the crosshair. He never flies: at most
  // STEP.speed, so a jab reaches a man ~2.6 m off and the heavy one ~5. Nobody there: the old short lunge.
  const STEP = { range: 3.6, heavy: 5.2, cone: 1.15, speed: 15, rush: 34 };   // (rush: the charged strike crosses the gap like a flash step)
  function aimFor(m, n) {
    let look = player.yaw; if (Math.hypot(input.move.x, input.move.y) > .35) look = player.yaw + Math.atan2(input.move.x, input.move.y);
    let best = null, score = 1e9; const sky = inAir(), far = (n === 'heavy' ? STEP.heavy : STEP.range) * (sky ? 2.4 : 1);   // (0.85 from the air he comes down on them)
    for (const fo of foes) { if (fo.dead || fo.parked || fo.off || fo.down > .9) continue; const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z); if (l > far || Math.abs(d.y) > (sky ? 9 : 1.6)) continue;
      const a = Math.abs(Math.atan2(Math.sin(Math.atan2(d.x, d.z) - look), Math.cos(Math.atan2(d.x, d.z) - look))); if (a > (l < 1.3 ? 1.6 : STEP.cone)) continue; const s = l + a * 1.6 - (fo === player.lastFoe ? .5 : 0); if (s < score) { score = s; best = fo; } }
    return best; }
  function stepIn(m, i, foe) { const from = i ? m.hits[i - 1] : m.from; player.warp = foe ? { foe, near: m.near ?? 1, t: Math.max(.03, (m.hits[i] - from) / m.speed), max: m.near && m.reach > 3.1 ? STEP.rush : STEP.speed } : null; }
  // ---- 0.103 THE DUEL (opt.duel; the rules are game/duel.js). In the ring since 0.103, in Explore since 0.108.
  // crowd = the open world: many of them, with guns, walls and slopes, and a player who may want to leave. The ring is one man on a flat floor.
  const crowd = !!opt.duel && !opt.only;
  const duel = opt.duel ? { lock: makeLock(player, input, foes, crowd), turnT: 0, perfect: makePerfect(), ink: makeInkStrike(scene), dice: Math.random, last: null, guardAge: 9, away: 9, broken: 0, log: [] } : null;
  if (duel) player.steer = duel.lock.steer;
  // who fights with his fists. The shield, the marksman, the singers and the bosses keep their own ways (they can still be hit, tripped and thrown)
  const boxer = fo => !fo.boss && !['bulwark', 'seer', 'cantor', 'voice'].includes(fo.role);
  const heavyBlow = (m, n) => n === 'heavy' || !!m.heavy, habit = fo => fo.habit || (fo.habit = makeHabit());
  const say = (what, fo) => { duel.log.push(what); if (duel.log.length > 40) duel.log.shift(); hud.feed?.(what, /PERFECT|PARRY/.test(what)); };
  // he sees your blow start, and may guard where he thinks it is going
  function foeReads(fo, m, n) { if (!fo || !m.hits.length || fo.passive === 'still' || crowd && (fo.readCombo === false || !boxer(fo))) return; const h = habit(fo), g = h.guess(duel.dice(), duel.dice()); h.saw(m.height || 'high');
    if (!g || fo.hitT > 0 || fo.air || fo.down > 0 || fo.fighter?.busy || fo.blockT > 0) return; fo.blockT = DUEL.hold; fo.guardLow = g === 'low'; fo.play?.(fo.guardLow ? 'M_Low_Block' : 'M_Block', fo.guardLow ? 0 : .3, fo.guardLow ? 1.5 : 1.2); }
  function cover(fo, cd) { fo.blockT = DUEL.hold; fo.guardLow = habit(fo).guess(0, duel.dice()) === 'low'; fo.play?.(fo.guardLow ? 'M_Low_Block' : 'M_Block', fo.guardLow ? 0 : .3, 1.4); if (cd) fo.punchCd = Math.min(fo.punchCd ?? 9, cd); }
  // the perfect strike: the same blow, twice as hard, in ink. (late: the first half of the damage has already landed)
  function perfectStrike(at, list, dmg, k = 0) { duel.ink.strike(at, 1 + .5 * k); say('PERFECT STRIKE'); sound('perfect', 1); hitStop(.13); player.shake = Math.max(player.shake ?? 0, .4); player.camPunch?.(1.4); player.signalBurst = 1; player.rushE = Math.min(1, (player.rushE ?? 0) + .2);
    for (const [fo, d] of list) { if (fo.dead) continue; if (!fo.air && !(fo.down > 0)) fo.react?.('heavy', d.x, d.z); fo.hitT = Math.max(fo.hitT || 0, .8); if (dmg && fo.hurt(dmg, 'chest', true)) { scored(); killFx(fo, at, 1.6); } } }
  // a trooper's blow arrives. True if it got through
  // 0.109 THE SWING, HEARD. It is loudest just before the blow lands. lead: s before landing that each file has to start (its own peak + .045). Checked every
  // frame, so it keeps time in slow motion, a combo's second fist is heard too, and a blow that is stopped is not
  const LEAD = { swing: .12, swingLow: .185, swingBig: .305 };
  const heavyMove = (m, n) => m.heavy || n === 'heavy' || m.react?.some(r => r === 'launch' || r === 'trip'), blowSound = (m, n) => heavyMove(m, n) ? 'hitHeavy' : m.height === 'low' ? 'hitLow' : 'hitHigh';
  // 0.109 A BODY MEETS THE GROUND, whatever put him there: thrown, swept, pushed, under a tree, or shot (the dying clip takes DROP s to lay him down)
  const DROP = .92;
  function bodies(dt) { for (const fo of foes) { if (!fo.onThud) { fo.onThud = f => sound('fall', Math.min(1, .55 + .4 * f), fo.ch.root.position); fo.dropT = 0; fo.wasDead = !!fo.dead; }
      if (!!fo.dead !== fo.wasDead) { fo.wasDead = !!fo.dead; fo.dropT = fo.dead && !fo.air && !(fo.down > 0) && !fo.kb && !fo.parked ? DROP : 0; } if (fo.dropT > 0 && (fo.dropT -= dt) <= 0 && fo.dead) sound('fall', .7, fo.ch.root.position); } }
  function swish(F, v, at) { const m = F.move, h = F.toHit; if (!m || h < 0) { F.heard = null; return; } const key = F.name + F.landed; if (F.heard === key) return;
    const s = m.limb?.[F.landed]?.startsWith('foot') && heavyMove(m, F.name) ? 'swingBig' : m.height === 'low' ? 'swingLow' : 'swing'; if (h <= LEAD[s]) { F.heard = key; sound(s, v, at); } }
  let byHand = false;   // (a fist or a foot on your guard, not a bolt: player.onBlocked below)
  const struck = (v, at) => sound('struck', v, at);   // before the damage, so the plain 'hurt' knows it has been said
  function takeBlow(fo, m, dmg, q) {
    if (player.dodgeT > 0) { player.vitals.hurt(dmg, q); return false; }
    if (crowd && (player.mode !== 'walk' || !player.ground || player.rush || player.vitals.down)) { struck(.8); player.vitals.hurt(dmg, q); return true; }   // (0.108 in the air, on a wall or in the Rush it hurts, and he flies on)
    if (crowd) duel.turnT = Math.max(duel.turnT, .7);   // (and nobody else piles in on top of it)
    const dx = player.pos.x - q.x, dz = player.pos.z - q.z, l = Math.hypot(dx, dz) || 1, facingHim = Math.cos(Math.atan2(-dx, -dz) - player.bodyYaw) > .1 || crowd && duel.lock.foe === fo;
    const g = player.blocking && facingHim ? (player.guardLow ? 'low' : 'high') : null, what = judge({ height: m.height, heavy: m.heavy }, g, duel.guardAge), low = m.height === 'low';
    const chestAt = player.pos.add(new Vector3(-dx / l * .45, low ? .45 : 1.3, -dz / l * .45));
    if (what === 'parry') { say('PARRY'); fo.react?.('stun', -dx / l, -dz / l); fo.hitT = DUEL.open; fo.stagger = DUEL.open; fo.punchCd = DUEL.open + .5; glyphs.star(chestAt, 1.1, 'signal', .8); fo.brain?.stop(fo); sound('parry', 1); hitStop(.11); player.shake = Math.max(player.shake ?? 0, .16); player.signalBurst = Math.max(player.signalBurst ?? 0, .7); player.rushE = Math.min(1, (player.rushE ?? 0) + .12); return false; }
    if (what === 'block') { byHand = true; player.vitals.hurt(dmg, q); byHand = false; sound('scuff', .8); say('BLOCKED'); player.vx += dx / l * 3.2; player.vz += dz / l * 3.2; player.ch.limbs?.jolt?.(low ? 'hand_l' : 'hand_r', .7); glyphs.star(chestAt, .4, 'signal', .1); return false; }
    art?.cancel(); player.blocking = false; if (what === 'break') { say('GUARD BROKEN'); duel.broken = DUEL.broken; zap.shatter(chestAt, q, 5, .5); sound('guardBreak', .9); }
    struck(m.heavy ? 1 : .8); glyphs.star(chestAt, m.heavy ? 1.2 : .75, '#D0122C', m.heavy ? .8 : .4); player.vitals.hurt(dmg, q); meleeHold = -1; player.coilK = -1; if (m.knock) return true;   /* (a charge throws him: player.knock is the reaction) */ hf.start(m.heavy ? 'ouchHeavy' : low ? 'ouchLow' : 'ouchHigh'); player.vx = dx / l * (m.heavy ? 6 : 2.6); player.vz = dz / l * (m.heavy ? 6 : 2.6); return true; }
  if (duel) player.meet = takeBlow;   // 0.108 a lancer's charge and the Hollow's cut come through here as well (brain.js, choir.js): guard, break, parry
  const hf = makeFighter(player.ch, SIGNAL_PATH, {
    onStart(m, n) {
      if (duel) duel.perfect.begin();
      const tgt = m.hits.length ? aimFor(m, n) : null; if (duel && tgt) { duel.lock.take(tgt); foeReads(tgt, m, n); } player.lastFoe = tgt; player.warp = null; if (tgt) stepIn(m, 0, tgt); const f = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw)), back = m.lunge < 0;
      if (n !== 'knee' && !tgt) { player.vx += f.x * m.lunge; player.vz += f.z * m.lunge; }
      player.actT = (m.end - m.from) / m.speed; player.shotT = 9; comboT = 0;
      if (n === 'dodge') { player.dodgeT = .42; sound('stance', .9); sound('scuff', 1); player.shake = Math.max(player.shake ?? 0, .08); }
      else if (n === 'kip') { player.vy = 6.4; player.ground = false; player.dodgeT = .5; sound('swingBig', .8); sound('stance', .8); player.signalBurst = Math.max(player.signalBurst ?? 0, .6); }
      player.flow?.(m.limb?.[0], n === 'heavy' ? .6 + .4 * strikeK : .35); },
    onHit(m, i, n) {
      const limb = m.limb[i], at = boneAt(limb), k = n === 'heavy' ? strikeK : 0, over = 1 + .5 * (player.over ?? 0);
      const reach = m.reach * (n === 'heavy' ? lerp(1, 2.8, k) : 1), cone = n === 'heavy' ? lerp(m.cone, .2, k) : m.cone;
      const hit = inFront(reach, cone), perfect = !!duel && duel.perfect.land(hit.length > 0) && hit.length > 0, got = []; let stopped = false;   // (stopped: a guard took it)
      player.flow?.(limb, 1);   // the power reaches the fist or foot as it lands
      for (const fo of hit) {
        const d = fo.ch.root.position.subtract(player.pos); d.y = 0; const l = d.length(); d.scaleInPlace(1 / (l || 1));
        const dmg = Math.round(m.dmg[i] * (n === 'heavy' ? lerp(1, 3.7, k) * (1 - .4 * l / reach) : 1) * over * (kneeRush ? 1.2 : 1) * (perfect ? DUEL.power : 1));
        if (fo.kit2?.hp > 0 && facing(fo)) { if (!shieldHit(fo, dmg * 1.6)) continue; }
        if (duel && fo.guarding?.(player.pos)) { const what = judge({ height: m.height, heavy: heavyBlow(m, n) || perfect }, fo.guardLow ? 'low' : 'high');   // (a perfect strike goes through a guard too)
          if (what === 'block') { say('HE BLOCKED IT'); fo.blockT = Math.max(fo.blockT, .3); fo.punchCd = Math.min(fo.punchCd ?? 9, .16); fo.shove = { x: d.x * 1.6, z: d.z * 1.6 }; player.vx -= d.x * 4; player.vz -= d.z * 4; stopped = true; sound('guard', 1, at); sound('scuff', .6, at); glyphs.star(at, .4, '#7A3CFF', .1); darkFlow(fo).burst('hand_l', .6); player.ch.limbs?.jolt?.(limb, .9); hitStop(.045); continue; }
          fo.blockT = 0; if (what === 'break') { say('GUARD BROKEN'); sound('guardBreak', 1, at); zap.shatter(chest(fo), player.pos, 5, .5); if (k <= .3 && !perfect) { fo.react?.('stun', d.x, d.z); fo.hitT = .9; if (fo.hurt(dmg, 'chest', true)) { scored(); killFx(fo, at, 1); } hud.mark('on'); got.push([fo, d.clone(), dmg]); continue; } } }
        if (!duel && fo.guarding?.(player.pos)) { if (k > .3) { fo.blockT = 0; hud.feed?.('GUARD BROKEN'); } else { stopped = true; sound('guard', .9); zap.bolt(at, chest(fo), .12, .5); hud.feed?.('BLOCKED'); darkFlow(fo).burst('hand_l', .6); continue; } }   // (a trooper who read it blocks; a charged blow breaks it)
        const kind = m.react[i], launch = kind === 'launch' || k > .3;
        if (launch) fo.throw(d.x, d.z, Math.min(1.6, (n === 'heavy' ? .5 + 1.1 * k : .55) * over));
        const dead = fo.hurt(dmg, 'chest', true);   // (true: no stock flinch: the reaction below is matched to the blow)
        if (duel && kind === 'trip' && !dead) fo.trip?.(d.x, d.z);
        else if (!launch && !dead) { fo.react?.(duel && kind === 'light' ? 'head' : kind, d.x, d.z); if (!duel) readCombo(fo); }
        got.push([fo, d.clone(), dmg]); if (duel && !dead && !launch && kind !== 'trip' && (fo.strung = (fo.strung || 0) + 1) >= DUEL.string && fo.passive !== 'still') { fo.strung = 0; fo.hitT = 0; if (boxer(fo)) cover(fo, .25); fo.shove = { x: d.x * 5, z: d.z * 5 }; }   // (enough: he covers up and gives ground, and it is his turn)
        glyphs.star(at, .55 + .5 * (m.stop?.[i] ?? .04) / .09 + .5 * k, 'signal', .3 + .5 * k);   // 0.65 the impact frame, on the fist or foot that did it
        zap.bolt(at, chest(fo), .16 + .1 * k, .6 + .6 * k); hud.mark(dead ? 'kill' : 'on'); if (dead) { scored(); killFx(fo, at, 1 + k); }
      }
      if (m.hits[i + 1] && player.lastFoe && !player.lastFoe.dead) stepIn(m, i + 1, player.lastFoe); else player.warp = null;
      if (hit.length) player.ch.limbs?.jolt?.(limb, .55 + .45 * (m.stop?.[i] ?? .04) / .09 + .6 * k);   // 0.64 the blow comes back up his own arm
      if (hit.length) { if (got.length) { if (!perfect) sound(k > .3 ? 'hitHeavy' : blowSound(m, n), Math.min(1, .85 + .1 * i + .15 * k)); } else if (!stopped) sound('guard', .8);   /* (on a raised shield) */ hitStop((m.stop?.[i] ?? .04) * (1 + k)); player.shake = Math.max(player.shake ?? 0, .12 + .1 * (m.stop?.[i] ?? 0) * 10 + .4 * k); player.camPunch?.(.6 + k); }
      if (duel) { duel.last = got.length ? { at, got, k } : null; if (perfect && got.length) perfectStrike(at, got, 0, k); }
      if (n === 'heavy') charged(k, at, hit);
    },
    onEnd(m, n) {
      if (n === 'knee') { kneeRush = false; if (input.rollHeld) { player.startRush(player.yaw, false); player.signalBurst = 1; sound('rush'); } }   // still holding Q: up and away again
      if (n === 'dodge') dodgeEnd = 0;
      player.warp = null; player.lastFoe = null;
    },
  });
  player.fighter = hf;
  const flowFx = makeFlow(scene, player.ch, SIGNAL_PATH.colour);
  player.flow = (limb, k) => { if (limb === 'all' || k < 1) flowFx.pulse(limb, k); else flowFx.burst(limb, k); };
  // ---- 0.57 THE DARK PATH IN HAND-TO-HAND: a trooper within reach fights with his fists (game/melee.js DARK). Every blow has the
  // same tell (his fist darkens to violet and the dark power runs down his arm for DARK.tell seconds, with a low hum), so it can be
  // learnt: block it, dodge out of it, or hit him first (a blow interrupts his). After two of your blows land on him in a row he may
  // read the combo and guard (a charged strike breaks a guard).
  const darkFx = new Map();   // foe -> flow (made for the few fighting up close)
  const darkFlow = fo => { let f = darkFx.get(fo); if (!f) { if (darkFx.size >= 4) { const [k0, f0] = darkFx.entries().next().value; f0.dispose(); darkFx.delete(k0); } f = makeFlow(scene, fo.ch, DARK.colour, { n: 12 }); darkFx.set(fo, f); } return f; };
  // ---- 0.108 ROUND YOU. In the open world whoever is close enough to fight you puts his gun away, takes a stance and circles; at most DUEL.many of them,
  // one at a time striking (duel.turnT). Walk away, fly off or draw your gun and they go back to theirs.
  const circle = makeCircler(player, brain.free), ring3 = [];
  function putAway(fo, dt) { const want = fo.eng || fo.lance?.st || fo.fists ? 0 : 1, g = fo.gear?.root; if (fo.noGun !== !want && fo.clan !== 'choir') fo.noGun = !want; if (!g || fo.gunK === want || fo.gunK === undefined && want) return;   // (his gun: gone to his back in an eighth of a second, not in one frame)
    const s0 = fo.gunS ?? (fo.gunS = g.scaling.x); fo.gunK = Math.max(0, Math.min(1, (fo.gunK ?? 1) + (want ? 1 : -1) * dt / .12)); g.scaling.setAll(s0 * Math.max(.01, fo.gunK)); const on = fo.gunK > .02; if (g.isEnabled(false) !== on) g.setEnabled(on); }
  function leave(fo) { fo.eng = false; fo.restF = null; fo.wx = fo.wz = 0; const i = ring3.indexOf(fo); if (i >= 0) ring3.splice(i, 1); if (/^M_Stance/.test(fo.state.F || '')) fo.clearFull(); if (!fo.dead && fo.clan !== 'choir' && fo.mind !== 'patrol' && fo.mind !== 'return') { fo.mind = 'move'; fo.spot = null; } }
  function engage(fo, d, dy, dt) { const P = player, wasIn = fo.eng, mine = duel.lock.foe === fo;
    const ok = P.mode === 'walk' && !P.rush && !P.vitals.down && dy < 1.4 && !/^(patrol|return|wind|charge)$/.test(fo.mind) && (P.lockOn ? d < (wasIn ? 6.5 : mine ? 5 : 3.8) : d < (wasIn ? 3.2 : 2.2)) && (wasIn || ring3.length < DUEL.many || mine);
    if (ok !== !!wasIn) { if (ok) { if (ring3.length >= DUEL.many) leave(ring3.find(f => f !== duel.lock.foe) || ring3[0]); fo.eng = true; ring3.push(fo); fo.brain?.stop(fo); fo.form ??= FORMS[Math.floor(duel.dice() * FORMS.length)][1]; fo.punchCd = .5 + .9 * duel.dice(); } else leave(fo); }
    if (!fo.eng) return false;
    fo.restF = fo.form; if (!fo.state.F || isStance(fo.state.F) && fo.state.F !== fo.form) fo.clearFull(); fo.meleeT = Math.max(fo.meleeT || 0, .12);
    if (!(fo.blockT > 0)) circle(fo, dt, { keep: mine && fo.lancer && fo.artCd <= 0 && !darkL?.st && duel.turnT < .3 && fo.artCd > -4 ? 4.4 : mine || !P.lockOn || fo.punchCd < .5 && duel.turnT < .3 ? DUEL.keep[0] : DUEL.keep[1], others: ring3, front: mine || !P.lockOn ? undefined : P.yaw }); return true; }
  function darkMelee(real) {   // (real: in a stillness each trooper has less time than that)
    for (const [fo, f] of darkFx) { f.update(real); if (fo.dead && !fo.fighter?.busy) { f.dispose(); darkFx.delete(fo); } }
    if (crowd) { duel.turnT = Math.max(0, duel.turnT - real); for (let i = ring3.length; i--;) if (!ring3[i].eng || ring3[i].dead || ring3[i].parked) ring3.splice(i, 1);   /* (nobody holds a place he isn't using) */
      for (const fo of foes) { if (!fo.gear && fo.clan !== 'choir' || !boxer(fo)) continue; if (fo.eng && (fo.dead || fo.parked || fo.off)) leave(fo); putAway(fo, real); } }
    for (const fo of foes) {
      if (fo.dead || fo.parked || fo.off || fo.boss || fo.air || fo.down > 0 || fo.hitT > 0 || fo.role === 'seer' || fo.role === 'bulwark' || fo.role === 'cantor' || fo.role === 'voice' || crowd && fo.mind === 'charge' || fo.fade > 0 ||   /* (0.108 charge: since 0.57 a lancer's charge stopped dead 2.4 m in front of you, because the fists took him over) */ fo.lance?.st || fo.march) { if (fo.fighter?.busy && (fo.air || fo.down > 0 || fo.hitT > 0)) fo.fighter.stop(); continue; }
      const p = fo.ch.root.position, dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz), dt = real * (fo.slow ?? 1);
      if (!fo.fighter) fo.fighter = makeFighter(fo.ch, DARK, {
        onStart(m) { fo.told = false;   /* (0.109 stopped in the middle of a blow, his next one used to come with no warning) */ fo.meleeT = (m.end - m.from) / m.speed + .05; if (duel) fo.shove = { x: Math.sin(fo.yaw) * m.lunge * 1.2, z: Math.cos(fo.yaw) * m.lunge * 1.2 };   /* 0.104 he steps in over a fifth of a second; it used to be 24 cm in one frame */ else { fo.off2 += Math.sin(fo.yaw) * m.lunge * .12; fo.z += Math.cos(fo.yaw) * m.lunge * .12; } },
        onHit(m, i) { const q = fo.ch.root.position, ex = player.pos.x - q.x, ez = player.pos.z - q.z, l = Math.hypot(ex, ez), face = (ex * Math.sin(fo.yaw) + ez * Math.cos(fo.yaw)) / (l || 1);
          darkFlow(fo).burst(m.limb[i], 1);
          if (l < m.reach && face > (duel && m.clip !== 'M_Hook' ? DUEL.aim : m.cone) && Math.abs(player.pos.y - q.y) < 1.4) { if (duel ? !takeBlow(fo, m, m.dmg[i], q) : (struck(.8), player.vitals.hurt(m.dmg[i], q), false)) return; hitStop(m.stop[i]); player.shake = Math.max(player.shake ?? 0, .15); }
          },   // (0.109 a miss: you heard it go past, swish() below)
      });
      const F = fo.fighter;
      swish(F, .9, p); if (F.busy) { F.update(dt * (scene.animationTimeScale ?? 1)); if (!(duel && F.name !== 'hook' && F.toHit >= 0 && F.toHit < DUEL.commit)) fo.yaw +=   /* (0.103 in a duel he commits: in the last moment only the hook still follows you, so a sidestep beats the rest) */ Math.atan2(Math.sin(Math.atan2(dx, dz) - fo.yaw), Math.cos(Math.atan2(dx, dz) - fo.yaw)) * (1 - Math.exp(-dt * 6));
        if (F.toHit > 0 && F.toHit < DARK.tell) { darkFlow(fo).pulse(F.move.limb[0], 1 - F.toHit / DARK.tell); if (!fo.told) { fo.told = true; sound('warnBlow', 1, p); } } else fo.told = false;
        continue; }
      const inIt = crowd && engage(fo, d, Math.abs(player.pos.y - p.y), dt);
      if ((d < 2.4 || inIt) && Math.abs(player.pos.y - p.y) < 1.4 && !player.vitals.down) {
        fo.punchCd = (fo.punchCd ?? .6 + Math.random() * .8) - dt;
        fo.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - fo.yaw), Math.cos(Math.atan2(dx, dz) - fo.yaw)) * (1 - Math.exp(-dt * 8)); fo.meleeT = Math.max(fo.meleeT || 0, .2);   // squared up to you, not wandering off
        if (fo.punchCd <= 0 && !(fo.blockT > 0) && d < 2.4 && !(crowd && fo.lancer && fo.artCd <= 0 && fo.artCd > -4 && fo.eng && duel.lock.foe === fo) && !(crowd && duel.turnT > 0)) { const r = Math.random(), S = duel && (fo.passive ? null : DARK.strings[Math.min(DARK.strings.length - 1, Math.floor(duel.dice() * DARK.strings.length))]), n = duel ? S?.[0] : d > 2.05 ? 'kick' : (fo.dark2 = !fo.dark2) ? 'jab' : r < .5 ? 'hook' : 'kick'; if (n) F.start(n); if (S?.[1]) F.queue(S[1]); if (crowd && n) duel.turnT = (S?.[1] ? 1.9 : 1.1) + DUEL.turn; fo.punchCd = (duel ? .9 : 1.1) + Math.random() * .9; fo.combo = 0; if (duel && !(crowd && duel.lock.foe)) duel.lock.take(fo); }   // (0.108 the view stays on the one you are fighting: your guard turns to the others, below)
       
      } else fo.punchCd = undefined;
    }
  }
  // (a trooper taking two of your blows in a row may read the third and guard it)
  const readCombo = fo => { if (fo.readCombo === false) return; fo.combo = (fo.combo || 0) + 1; if (fo.combo >= 2 && !(fo.blockT > 0) && Math.random() < .35) { fo.blockT = .9; fo.play?.('M_Block', .3, 1.2); fo.combo = 0; } };
  player.onBlocked = (from, n) => { sound(byHand ? 'guard' : 'reflect', byHand ? 1 : .6); player.shake = Math.max(player.shake ?? 0, .1); guardT = .2; player.flow?.('hand_l', .7); };
  player.onDodged = () => { hud.feed?.('DODGED'); player.signalBurst = Math.max(player.signalBurst ?? 0, .4); };
  // 0.110 THE VANISH: when a tap of the dash is more than a step (game/player.js FLASH). Two moments, both in a fight:
  //   a blow is on its way and lands within VANISH.save seconds: he is gone, and stands BEHIND the man who threw it
  //   the man you are locked to is further off than your fists reach, and you push toward him: he is suddenly in front of him
  // -> where he comes out, or null (then it is the ordinary driving step). Never through a wall, never onto another floor
  const VANISH = { save: .34, reach: 3.2, gap: 3.5, far: 9, behind: 1.25, front: 1.3 };
  const openWay = (x, z) => { const p = player.pos, n = Math.ceil(Math.hypot(x - p.x, z - p.z) / .8); if (Math.abs(onRoof(x, z) - p.y) > .9) return false; if (brain.free) for (let i = 1; i <= n; i++) if (!brain.free(p.x + (x - p.x) * i / n, p.z + (z - p.z) * i / n, p.y)) return false; return true; };
  player.vanishTo = (dx, dz, move) => { const p = player.pos; if (!duel || !player.ground || player.ch.holster?.inHand) return null;
    const come = (fo, side) => { const q = fo.ch.root.position, l = Math.hypot(q.x - p.x, q.z - p.z) || 1, ux = side > 0 ? -Math.sin(fo.yaw) * VANISH.behind : (p.x - q.x) / l * VANISH.front, uz = side > 0 ? -Math.cos(fo.yaw) * VANISH.behind : (p.z - q.z) / l * VANISH.front, x = q.x + ux, z = q.z + uz;
      return openWay(x, z) ? { x, z, foe: fo, done() { player.yaw = player.bodyYaw = Math.atan2(q.x - player.pos.x, q.z - player.pos.z); duel.lock.take(fo, true); if (side > 0) { fo.punchCd = Math.max(fo.punchCd || 0, 1.1); player.onDodged?.(); } } } : null; };
    let who = null, soon = VANISH.save; for (const fo of foes) { if (fo.dead || fo.parked || fo.boss) continue; const F = fo.fighter, q = fo.ch.root.position; if (F?.busy && F.toHit >= 0 && F.toHit < soon && Math.hypot(q.x - p.x, q.z - p.z) < VANISH.reach) { soon = F.toHit; who = fo; } }
    if (who) return come(who, 1);
    const fo = player.lockOn; if (fo && move.y > .4) { const q = fo.ch.root.position, d = Math.hypot(q.x - p.x, q.z - p.z); if (d > VANISH.gap && d < VANISH.far) return come(fo, -1); }
    return null; };
  // 0.104 squared up to somebody he stays in his fighting stance: every move starts from it and comes back to it. A sprint, a jump or a dash leaves it
  const isStance = F => /^M_Stance/.test(F || ''); let form = 0; try { form = (+localStorage.getItem('vz_form') || 0) % FORMS.length; } catch (e) {}   // (his way of standing is remembered on this device)
  if (duel) duel.form = n => { if (n !== undefined) { form = (n + FORMS.length) % FORMS.length; try { localStorage.setItem('vz_form', form); } catch (e) {} hud.feed?.(FORMS[form][0]); } return form; };
  const onRoof = (x, z) => player.floorAt(x, z, player.pos.y);   // 0.108 on a roof or a platform his feet, the seal and the stones belong to IT, not to the street below
  function squareUp() { const P = player, ch = P.ch, on = !!P.lockOn && P.mode === 'walk' && P.ground && !P.rush && !(P.rollT > 0) && !(P.kneelT > 0) && !(P.skidT > 0) && !(P.knocked > 0) && !input.sprint && !P.vitals.down;
    P.stance = on || !!art.st; if (input.stance && duel.lock.foe) { duel.form(form + 1); sound('stance', 1); } const want = FORMS[form][1]; ch.restF = on ? want : null; if (on && (!ch.state.F || isStance(ch.state.F) && ch.state.F !== want)) ch.clearFull(); else if (!on && isStance(ch.state.F)) ch.clearFull();
    for (const fo of foes) { if (fo.dead || fo.parked || fo.air || fo.down > 0 || !P.ground || P.rollT > 0 || !fo.moveBy) continue; const q = fo.root.position, dx = q.x - P.pos.x, dz = q.z - P.pos.z, l = Math.hypot(dx, dz) || .01; if (l < DUEL.gap && Math.abs(q.y - P.pos.y) < 1) { const all = DUEL.gap - l, his = fo.boss || !brain.free(q.x + dx / l * all, q.z + dz / l * all, q.y) ? 0 : .5 * all, m = all - his; P.pos.x -= dx / l * m; P.pos.z -= dz / l * m; if (his) fo.moveBy(dx / l * his, dz / l * his); } }   // (0.108 a boss doesn't give way, and nobody is pushed into a wall)
    if (ch.feet) ch.feet.floor = P.ground && P.mode === 'walk' && P.pos.y - world.groundAt(P.pos.x, P.pos.z) > .1 ? onRoof : null;
    for (const fo of foes) if (fo.feet && !fo.feet.groundAt) fo.feet.groundAt = world.groundAt; }
  // ---- 0.105 THE LANCE (game/art.js runs it, world/lancefx.js draws it). Here: whose hands, who is in the way, what it does to them.
  const CH = 1.12, mids = f => f.root.position.add(new Vector3(0, CH * (f.k || 1), 0)), camera = () => {   // what the crosshair is on, as far as the beam reaches. (0.108 a man within ~5 degrees of it counts as on it: thumbs are not mice)
    const c = player.cam.position, F = player.cam.getDirection(Vector3.Forward()), s0 = Math.max(.5, Vector3.Dot(player.pos.subtract(c), F)), a = c.add(F.scale(s0)); let best = null, bk = .996; if (art) art.mark = null;
    if (crowd) { for (const f of foes) { if (f.dead || f.parked || f.off || f.down > 0) continue; const m = mids(f), d = m.subtract(a), l = d.length(); if (l > LANCE.reach || l < 1) continue; const k = Vector3.Dot(m.subtract(c).normalize(), F); if (k > bk) { bk = k; best = f; } }
      if (!best) { let near = 1e9; for (const f of foes) { if (f.dead || f.parked || f.off || f.down > 0) continue; const q = f.root.position, dx = q.x - player.pos.x, dz = q.z - player.pos.z, l = Math.hypot(dx, dz); if (l > 22 || l > near || l < .5 || Math.abs(q.y - player.pos.y) > l * .5 || (dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw)) / l < .996) continue; if (brain.clear(player.pos.add(new Vector3(0, 1.3, 0)), mids(f))) { near = l; best = f; } } }   // (straight ahead of him but up or down a slope: also who it is for)
      if (best) { art.mark = best; return mids(best); } const b = a.add(F.scale(LANCE.reach)); return Vector3.Lerp(a, b, Math.max(.08, brain.reach(a, b))); }
    return c.add(F.scale(40)); };
  const boneOf = (c, n) => c.nodes[n + '_' + c.tag].getAbsolutePosition(), bladeOf = (c, s, along) => { const h = c.nodes['hand_' + s + '_' + c.tag]; h.computeWorldMatrix(true); return Vector3.TransformCoordinates(new Vector3(0, along, 0), h.getWorldMatrix()); };
  const aimAt = (from, to, yaw) => { const d = to.subtract(from), l = Math.hypot(d.x, d.z); if (l < 1.1) { d.set(Math.sin(yaw), 0, Math.cos(yaw)); } d.normalize(); d.y = Math.max(-.45, Math.min(.6, d.y)); return d.normalize(); };
  // how far a line gets: the first solid thing or bit of ground, and everybody within LANCE.wide of it (the first who stands in it stops it)
  function trace(from, dir, max, who) { let len = max, solid = false; const inv = v => Math.abs(v) < 1e-6 ? 1e6 : 1 / v, ix = inv(dir.x), iz = inv(dir.z);
    for (const c of world.cols) { let a = (c.x0 - from.x) * ix, b = (c.x1 - from.x) * ix, e = (c.z0 - from.z) * iz, f = (c.z1 - from.z) * iz; const t0 = Math.max(0, Math.min(a, b), Math.min(e, f)), t1 = Math.min(len, Math.max(a, b), Math.max(e, f)); if (t0 >= t1) continue;   // (walls: worked out in one go, not walked along: it runs every frame on a phone)
      const y0 = from.y + dir.y * t0, y1 = from.y + dir.y * t1; if (Math.min(y0, y1) < c.top && Math.max(y0, y1) > (c.bot ?? -99)) { len = Math.max(.3, t0); solid = true; } }
    for (let s = 0; s < len; s += 12) for (const c of world.circlesNear?.(from.x + dir.x * s, from.z + dir.z * s) || []) { const dx = c.cx - from.x, dz = c.cz - from.z, h2 = dir.x * dir.x + dir.z * dir.z || 1, q = (dx * dir.x + dz * dir.z) / h2; if (q < 0 || q > len + c.r) continue; const off = Math.hypot(dx - dir.x * q, dz - dir.z * q); if (off > c.r || from.y + dir.y * q > c.top) continue; const t = Math.max(.3, q - Math.sqrt(c.r * c.r - off * off)); if (t < len) { len = t; solid = true; } }   // (trunks and rocks)
    let under = 0; for (let s = .6; s < len; s += .6) { const g = world.groundAt(from.x + dir.x * s, from.z + dir.z * s) + .04 - from.y - dir.y * s; if (g <= 0) { under = 0; continue; } under += .6; if (g > .7 || under > 1.6) { len = Math.max(.3, s - under + .6); solid = true; break; } }   // (the ground stops it; the lip of a crater or a low ridge doesn't: it goes through)
    let hits = []; for (const f of who) { const c = f.at, dx = c.x - from.x, dy = c.y - from.y, dz = c.z - from.z, s = dx * dir.x + dy * dir.y + dz * dir.z; if (s < -.2 || s > len + .3) continue; const ox = dx - dir.x * s, oy = dy - dir.y * s, oz = dz - dir.z * s; if (Math.hypot(ox, oz) < LANCE.wide && Math.abs(oy) < 1.0) hits.push({ f: f.f, s: Math.max(.3, s - .25) }); }
    hits.sort((a, b) => a.s - b.s); if (hits.length) { len = Math.min(len, hits[0].s); solid = false; } return { len, solid, hits: hits.slice(0, 1).map(h => h.f) }; }
  const crackLine = { d: 0 }, sparks = (o, tint) => (end, on, dt) => { if ((o.spT = (o.spT ?? 0) - dt) <= 0) { o.spT = .08; sound('zap', .25); if (on) { glyphs.star(end, .8 + .7 * Math.random(), tint, .5); if (Math.random() < .5) zap.shatter(end, o.O.foot(), 2, .7); } }
      if (crowd && o.solid && (o.brT = (o.brT ?? 0) - dt) <= 0) { const big = o.brT0 !== o.touched; o.brT0 = o.touched; o.brT = .24; const D = new Vector3(o.dir.x, 0, o.dir.z).normalize(), en = big ? .2 + .8 * o.power : .3; if (!world.damage?.hit?.(end, null, en, o.dir)) world.wreck?.blow(end.add(D.scale(.4)), 1.5, big ? .16 + o.power : .4, D); }   // 0.108 what it runs into breaks: hard at the first touch, then steadily (what the old charged blow did to walls and trees)
     
      const f = o.O.foot(), l = Math.hypot(end.x - f.x, end.z - f.z); while ((o.laid ?? 1) < l && (o.laid ?? 1) < 16) { const d = o.laid ?? 1, x = f.x + o.dir.x * d, z = f.z + o.dir.z * d; if (f.y + 1.2 + o.dir.y * d - world.groundAt(x, z) < 2) world.cracks?.add(new Vector3(x, 0, z), .16 + .14 * Math.random(), Math.atan2(o.dir.x, o.dir.z)); o.laid = d + 1.5; } if (on && !crowd) world.damage?.hit?.(end, null, .12, o.dir); };
  const feetOf = c => () => ['l', 'r'].map(s => { const b = boneOf(c, 'ball_' + s), y = c.root.rotation.y, f = s === 'l' ? 1 : -1; return { at: new Vector3(b.x, world.groundAt(b.x, b.z), b.z), v: new Vector3(Math.sin(y) * f * 1.1, .25, Math.cos(y) * f * 1.1) }; });
  // yours
  const art = duel ? new Lance({
    hands: () => [bladeOf(player.ch, 'l', .10), bladeOf(player.ch, 'r', .17)], foot: () => player.pos, feet: feetOf(player.ch),
    aim() { const from = bladeOf(player.ch, 'r', .17), L = duel.lock.foe; return { from: art.loading ? player.pos.add(new Vector3(0, 1.15, 0)) : from, dir: aimAt(from, L && !L.dead ? mids(L) : camera(), player.bodyYaw) }; },
    play(clip, loop, from) { if (from === null) return; if (loop) player.ch.full(clip); else player.ch.play(clip, from || 0, 1); }, done() { player.ch.clearFull(); if (crowd && art.power > .6) player.over = Math.max(0, (player.over ?? 0) - .5); art.mark = null; },   // (a big one spends the overcharge, as the charged blow did)
    trace: (from, dir, max) => { const r = trace(from, dir, max, foes.filter(f => !f.dead && !f.parked && !f.off && !(f.down > 0) && !(f.wake > 0)).map(f => ({ f, at: mids(f) }))); { const L = duel.lock.foe; if (crowd && !r.hits.length && L && !L.dead && !L.air && !(L.down > 0) && !(L.wake > 0)) { const d = Vector3.Distance(L.root.position, player.pos); if (d < 2.4) { r.hits = [L]; r.len = Math.max(.3, d - .8); r.solid = false; } } }   // (0.108 at arm's length the hand itself reaches him: no lip of a crater comes between them)
      art.solid = r.solid; return r; },
    feed: n => { player.rushIdle = 0; return (player.rushE = Math.max(0, (player.rushE ?? 1) - n)) > 0; },
    sound, shake: v => { player.shake = Math.max(player.shake ?? 0, v); },
    snap(k) { duel.perfect.begin(); duel.perfect.land(true); art.laid = 1; art.pushed = null; player.rushE = Math.max(0, (player.rushE ?? 1) - LANCE.cost); player.camPunch?.(1 + k); player.pushFov = 1; hitStop(.05 + .04 * k); player.shake = Math.max(player.shake ?? 0, .45 + .3 * k); },   // (0.109 what is heard: game/art.js)
    hit(list, dmg, first, at) { for (const fo of list) { const d = fo.root.position.subtract(player.pos); d.y = 0; d.normalize(); hud.mark('on'); if (fo.kit2?.hp > 0 && facing(fo) && !shieldHit(fo, dmg * 1.3, at)) continue; art.pushed = fo;   // (0.108 a raised shield takes it, and a full one breaks it)
        const hand = first && Vector3.Distance(fo.root.position, player.pos) < 2.2;   // (the hand itself gets there: nothing guards against that)
        if (!hand && fo.guarding?.(player.pos) && (fo.beamT = first ? 0 : (fo.beamT ?? 0) + LANCE.tick[0]) < .5) { fo.blockT = Math.max(fo.blockT, .3); dmg *= .2; if (first) say('HE BLOCKED IT'); fo.shove = { x: d.x * 3.5, z: d.z * 3.5 }; if (first) { sound('guard', 1, at); sound('slide', .8, at); } }   // (a guard holds it for half a second, sliding)
        else { if (fo.blockT > 0) { fo.blockT = 0; say('GUARD BROKEN'); } if (first || !(fo.hitT > .25)) fo.react?.('heavy', d.x, d.z); fo.shove = { x: d.x * 2.4, z: d.z * 2.4 }; }
        if (first) { sound(art.power < LANCE.beamAt ? 'hitHeavy' : 'lanceHit', 1); duel.last = { at, got: [[fo, d, Math.round(dmg)]], k: art.power }; } if (fo.hurt(Math.round(dmg * (1 + .5 * (player.over ?? 0))), 'chest', true)) { scored(); killFx(fo, at, 1.8); }
        if (crowd && first && art.power > MELEE.boom) for (const o of foes) { if (o === fo || o.dead || o.parked || o.off || o.air || o.down > 0) continue; const e = o.root.position.subtract(fo.root.position); e.y = 0; const l = e.length(); if (l > 3) continue; e.scaleInPlace(1 / (l || 1)); o.throw(e.x, e.z, .4); if (o.hurt(45, 'chest', true)) { scored(); killFx(o, at, 1.2); } } } },   // (whoever stands right beside him is thrown clear)
    running: null, hush() { const fo = art.pushed; if (fo && !fo.dead && !fo.air && !(fo.down > 0) && !(fo.blockT > 0)) { fo.throw(art.dir.x, art.dir.z, .35 + .75 * art.power); } art.pushed = null;
      if (crowd && art.power > .97 && player.ground) world.wreck?.carve(player.pos, art.dir, 15, .6); },   // 0.108 and when a full one is over the ground lets go along its path, as it did under the full charged blow (0.90). After, not during: its dust hid the beam
  }, makeLanceFx(scene, { tint: LANCE_LOOK.hero, word: 'vanta', tier: opt.tier || {}, cracks: world.cracks, groundAt: (x, z) => player.ch.feet?.floor ? player.ch.feet.floor(x, z) : world.groundAt(x, z) })) : null;
  if (art) { art.O.running = sparks(art, LANCE_LOOK.hero); duel.art = art; duel.clash = null; }
  // theirs: the same strike in the dark path's violet. Only for one who is given it (fo.lancer = true). In the open world they share one set of pictures,
  // made at the start (so the first one never stutters), and only one of them can be at it at a time
  const darkLook = () => makeLanceFx(scene, { tint: LANCE_LOOK.foe, word: 'kelu', tier: { ...(opt.tier || {}), phone: true }, cracks: world.cracks, groundAt: world.groundAt }), darkOne = crowd ? darkLook() : null; let darkL = null;
  // 0.112 the Watch have their own (game/watch.js): THE VERDICT for a Lance, THE MARCH for a dash. Ember, straight, on a beat
  const watchLook = () => makeLanceFx(scene, { tint: EMBER, word: 'zeku', look: 'watch', tier: { ...(opt.tier || {}), phone: true }, cracks: world.cracks, groundAt: world.groundAt }), watchOne = crowd ? watchLook() : null, isWatch = fo => fo.clan !== 'choir';
  const marks = duel ? makeMarchMarks(scene, { tint: EMBER, groundAt: world.groundAt }) : null, march = duel ? makeMarch(player, { free: brain.free, marks, sound: (n, v, at) => sound(n, v, at), dice: () => duel.dice() }) : null; if (duel) duel.march = march;
  const fistOf = (c, s) => { const p = bladeOf(c, s, .10); return p; };
  function verdictFor(fo) { const O = { hands: () => [fistOf(fo, 'l'), fistOf(fo, 'r')], foot: () => fo.root.position, feet: feetOf(fo), brace: () => { fo.pose('M_Block', .45); },
      aim: () => { const q = fo.root.position, from = new Vector3(q.x + Math.sin(fo.yaw) * .45, q.y + 1.22 * (fo.k || 1), q.z + Math.cos(fo.yaw) * .45); return { from, dir: aimAt(from, player.pos.add(new Vector3(0, player.blocking && player.guardLow ? .8 : 1.1, 0)), fo.yaw) }; },
      play(clip, loop, from) { fo.play(clip, from || 0, 1.15); }, done() { fo.clearFull(); fo.punchCd = 1.2; fo.artCd = (6 + 5 * duel.dice()) * (crowd ? 1.7 : 1); if (crowd && !fo.eng) leave(fo); },
      trace: (from, dir, max) => trace(from, dir, max, player.vitals.down || player.dodgeT > 0 || player.rollT > 0 ? [] : [{ f: player, at: player.pos.add(new Vector3(0, 1, 0)) }]), feed: () => true,
      sound: (n, v) => sound(n, v * .7, fo.root.position), shake: v => { player.shake = Math.max(player.shake ?? 0, v * .5); }, snap(k) { V.laid = 1; player.shake = Math.max(player.shake ?? 0, .26 * k); },
      hit(list, dmg, first, at) { if (art.st === 'strike') return; const q = fo.root.position, last = V.n === VERDICT.bars - 1, was = duel.log.length; if (!takeBlow(fo, { height: player.guardLow ? 'low' : 'high', heavy: last && !player.blocking }, dmg, q) && duel.log.slice(was).includes('PARRY')) { V.cancel(); return; }
        const d = V.dir; player.vx += d.x * (player.blocking ? 1.2 : 2.2); player.vz += d.z * (player.blocking ? 1.2 : 2.2); if (player.blocking) sound('slide', .7); } };
    const V = new Verdict(O, watchOne || watchLook()); O.running = sparks(V, EMBER); V.tint = EMBER; V.watch = true; return V; }
  function marches(T) { marks.update(T); const P = player;
    for (const fo of foes) { if (fo.march) { if (fo.dead || fo.parked || fo.off || fo.air || fo.down > 0 || fo.hitT > 0 || P.vitals.down) { march.stop(fo); continue; } if (march.update(fo, T) === 'there') { fo.marchCd = MARCH.rest[0] + (MARCH.rest[1] - MARCH.rest[0]) * duel.dice(); duel.turnT = 0; fo.punchCd = .02; if (fo.form) fo.restF = fo.form; if (!duel.lock.foe) duel.lock.take(fo); } continue; }
      if (!isWatch(fo) || !boxer(fo) || fo.passive || fo.dead || fo.parked || fo.off || fo.air || fo.down > 0 || fo.hitT > 0 || fo.wake > 0 || fo.blockT > 0 || fo.lance?.st || fo.fighter?.busy) continue; fo.marchCd = (fo.marchCd ?? 2 + 3 * duel.dice()) - T; if (fo.marchCd > 0 || march.who || P.vitals.down || P.mode !== 'walk' || !P.ground) continue;
      const d = Math.hypot(P.pos.x - fo.root.position.x, P.pos.z - fo.root.position.z), after = !crowd || fo.fists || duel.lock.foe === fo || fo.mind !== 'patrol' && fo.mind !== 'return' && fo.mind !== 'charge' && d < 7 && !P.ch.holster?.inHand;   // (with a gun in your hand they keep to theirs)
      if (after && !(crowd && duel.turnT > .4) && !duel.clash && march.can(fo) && brain.clear(mids(fo), P.pos.add(new Vector3(0, 1.2, 0)))) { fo.brain?.stop?.(fo); march.start(fo); } } }
  function lanceFor(fo) { const O = { hands: () => [bladeOf(fo, 'l', .10), bladeOf(fo, 'r', .17)], foot: () => fo.root.position, feet: feetOf(fo),
      aim: () => { const from = bladeOf(fo, 'r', .17); return { from, dir: aimAt(from, player.pos.add(new Vector3(0, player.blocking && player.guardLow ? .8 : 1.1, 0)), fo.yaw) }; },
      play(clip, loop, from) { if (from === null) return; if (loop) fo.full(clip); else fo.play(clip, from || 0, 1); }, done(was) { fo.clearFull(); fo.punchCd = 1.2; fo.artCd = (6 + 5 * duel.dice()) * (crowd ? 1.7 : 1); if (crowd && !fo.eng) leave(fo); },
      trace: (from, dir, max) => trace(from, dir, max, player.vitals.down || player.dodgeT > 0 || player.rollT > 0 ? [] : [{ f: player, at: player.pos.add(new Vector3(0, 1, 0)) }]), feed: () => (fo.artLeft -= 1 / 60) > 0,
      sound: (n, v) => sound(n, v * .7, fo.root.position), shake: v => { player.shake = Math.max(player.shake ?? 0, v * .5); }, snap(k) { L.laid = 1; player.shake = Math.max(player.shake ?? 0, .3); },
      hit(list, dmg, first, at) { if (art.st === 'strike') return; const q = fo.root.position; if (first) { const was = duel.log.length; if (!takeBlow(fo, { height: player.guardLow ? 'low' : 'high', heavy: !player.blocking }, 24, q) && duel.log.slice(was).includes('PARRY')) { L.cancel(); return; } } else player.vitals.hurt(3, q); const d = L.dir; player.vx += d.x * (player.blocking ? 1.4 : 2.4); player.vz += d.z * (player.blocking ? 1.4 : 2.4); if (first && player.blocking) sound('slide', .8); } };
    const L = new Lance(O, darkOne || darkLook()); O.running = sparks(L, LANCE_LOOK.foe); return L; }
  function lances(dt) {
    const T = dt * (scene.animationTimeScale ?? 1), P = player; art.offT = P.ground ? 0 : (art.offT ?? 0) + T;   /* (0.108 the ground settling a little under him doesn't break it; a jump or a fall does) */
    if (art.st && (P.mode !== 'walk' || (crowd ? art.offT > .4 || input.jump : !P.ground) || P.rollT > 0 || P.rush || P.vitals.down || P.knocked > 0 || crowd && (input.fire || input.pending || input.aim || input.pulse || input.magic && input.magicOn))) art.cancel();   // (0.108 anything else he is asked to do comes first)
    if (art.loading && !P.lockOn && crowd && !art.sought && !P.ch.holster?.inHand) { art.sought = true; duel.lock.near(.7); } if (!art.st) art.sought = false;
    art.update(T, !!input.meleeHeld); P.artOn = !!art.st; P.artK = art.loading ? art.k : -1; P.artWant = art.loading ? -.55 * art.k : art.beaming ? .9 : 0; if (art.st && !art.loading) P.actT = Math.max(P.actT ?? 0, .08);
    const red = P.artOn ? 1 : 0; if (world.cracks && (red || !duel.redT)) world.cracks.red = red; duel.redT = red ? 1 : Math.max(0, (duel.redT || 0) - dt);
    { const w = P.ch.outfit?.worn; if (w) { const want = art.loading ? .15 + .85 * art.k : art.beaming ? 1 : 0; w.vanta = (w.vanta ?? 0) + (want - (w.vanta ?? 0)) * (1 - Math.exp(-dt / (want ? .08 : .25))); if (w.vanta < .01) w.vanta = 0; } }
    for (const fo of foes) { if (!fo.lancer || fo.boss || crowd && (fo.parked || fo.off) && !fo.lance?.st) continue; if (fo.march) continue; const L = fo.lance || (fo.lance = isWatch(fo) ? verdictFor(fo) : lanceFor(fo)), q = fo.root.position, d = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); fo.artCd = (fo.artCd ?? (crowd ? 7 : 4)) - T; if (crowd && fo.artCd < -4) fo.artCd = 8;   // (no room for it for four seconds: he fights on with his hands)
     
      if (L.st && (fo.dead || fo.air || fo.down > 0 || fo.hitT > 0)) L.cancel(); const free = !L.st && !fo.dead && !fo.air && !(fo.down > 0) && !(fo.hitT > 0) && !fo.fighter?.busy && !(fo.wake > 0) && !fo.passive && !P.vitals.down && (!crowd || !darkL?.st && fo.mind !== 'patrol' && fo.mind !== 'return' && !(fo.fade > 0) && d < 14 && P.mode === 'walk' && P.ground && (duel.lock.foe === fo || art.mark === fo) && (fo.artCd < 3 || art.loading) && brain.clear(mids(fo), P.pos.add(new Vector3(0, 1.2, 0))));
      const draws = () => { fo.blockT = 0; if (crowd) { fo.brain?.stop(fo); darkL = L; } L.begin(); };
      if (free && art.loading && !art.seen && d > 2.2) { art.seen = true; if (duel.dice() < (crowd ? .4 : .5)) { draws(); L.meant = L.watch ? VERDICT.close : .8 + .4 * duel.dice(); } } if (!art.loading) art.seen = false;   // (he sees you draw, and may answer it: that is how beams meet)
      if (free && !L.st && d > (crowd ? 3.2 : 3.6) && fo.artCd <= 0) { draws(); L.meant = L.watch ? VERDICT.close : .75 + .35 * duel.dice(); }
      if (L.st) { fo.meleeT = .1; fo.blockT = 0; fo.told = false; if (L.loading) { fo.yaw += Math.atan2(Math.sin(Math.atan2(P.pos.x - q.x, P.pos.z - q.z) - fo.yaw), Math.cos(Math.atan2(P.pos.x - q.x, P.pos.z - q.z) - fo.yaw)) * (1 - Math.exp(-T * 7)); fo.artLeft = .5 + .5 * duel.dice(); if (L.t > L.meant) L.loose(); } }
      if (!crowd || L === darkL) L.update(T, true);
      // THE BEAMS MEET
      if (!duel.clash && art.beaming && L.beaming && Vector3.Dot(art.dir, L.dir) < -.8 && (duel.lock.foe === fo || art.mark === fo)) { duel.clash = Object.assign(makeClash(duel.dice), { fo, L }); say('BEAMS MEET. TAP!'); sound('lanceHit', 1); hitStop(.09); }
      const C = duel.clash; if (C && C.fo === fo) { if (!art.beaming || !L.beaming) { duel.clash = null; art.meet = L.meet = null; continue; }
        const A = art.O.aim().from, B = L.O.aim().from, at = Vector3.Lerp(A, B, C.s), out = C.step(T); at.y += .02 * Math.sin(C.t * 50); art.meet = L.meet = at; art.dir.copyFrom(B.subtract(A).normalize()); L.dir.copyFrom(art.dir).scaleInPlace(-1); P.shake = Math.max(P.shake ?? 0, .30); if ((C.fxT = (C.fxT ?? 0) - T) <= 0) { C.fxT = .10; glyphs.star(at, 1.3 + .8 * Math.random(), Math.random() < .5 ? LANCE_LOOK.hero : L.tint || LANCE_LOOK.foe, .8); if (C.t > (C.crT ?? 0)) { C.crT = C.t + .55; world.cracks?.add(new Vector3(at.x, 0, at.z), .35 + .3 * Math.random()); } }
        if (out) { duel.clash = null; art.meet = L.meet = null; const w = out === 'won', lose = w ? q : P.pos, dx = (w ? 1 : -1) * art.dir.x, dz = (w ? 1 : -1) * art.dir.z, blast = new Vector3(lose.x, lose.y + 1, lose.z); glyphs.shell(blast, 3.2, w ? LANCE_LOOK.hero : L.tint || LANCE_LOOK.foe, .4); duel.ink.strike(blast, 1.9); if (w) sound('clashWin', 1); else { sound('lanceBeam', 1, blast); struck(1); } hitStop(.14); P.shake = .8; world.cracks?.add(blast, 1);
          if (w) { say('YOU OVERPOWERED HIM'); L.cancel(); fo.throw(dx, dz, 1.3); if (fo.hurt(260, 'chest', true)) { scored(); killFx(fo, blast, 2); } art.pushed = null; } else { say('HE OVERPOWERED YOU'); art.cancel(); L.cancel(); P.vitals.hurt(38, q); P.knock(dx, dz, 9, 4.5); } } } } }
  // 0.109 what the held loops of the Lance are doing, 0..1 (game/audio.js HELD): your own in full, theirs by how near he is
  function lanceHum() { const H = player.lanceHum || (player.lanceHum = {}), C = !!duel.clash; let hold = art.loading ? .25 + .75 * art.k : 0, beam = art.beaming ? .7 + .3 * art.power : 0;
    for (const fo of foes) { const L = fo.lance; if (!L?.st || fo.off || fo.parked) continue; const n = 1 / (1 + Math.max(0, Vector3.Distance(fo.root.position, player.pos) - 3) / 12); if (L.loading) hold = Math.max(hold, .7 * n * L.k); if (L.beaming) beam = Math.max(beam, .8 * n); }
    H.lance = hold; H.beam = C ? 0 : beam; H.clash = C ? 1 : 0; }
  // 0.108 what is coming at you, on screen (the ring has its own: src/ring/ring.js)
  function tells() { let t = ''; const key = input.touch ? 'MELEE' : input.device === 'pad' ? 'R3' : 'V'; if (duel.clash) t = 'TAP ' + key + '!'; else { for (const fo of foes) { if (fo.dead || fo.parked) continue; if (fo.lance?.st && fo.lance.st !== 'after') { if (fo.lance.watch) t = 'VERDICT'; else if (fo.lance.loading) t = 'LANCE'; if (t) break; } if (fo.march) { t = 'MARCH'; break; } const m = fo.fighter?.move; if (m && fo.told) t = m.heavy ? 'HEAVY' : m.height === 'low' ? 'LOW' : 'HIGH'; } if (t && !/LANCE|VERDICT|MARCH/.test(t) && !player.lockOn) t = ''; } hud.tell?.(t); }
  let brawlT = 0;
  function duelTick(dt) { if (crowd) { tells(); brawlT = player.lockOn ? 1.2 : brawlT - dt; input.setBrawl?.(brawlT > 0 && input.gunOut === false); }   /* (a second longer than the fight: the last tap of a combo must never fire a gun) */ squareUp(); lances(dt); marches(dt * (scene.animationTimeScale ?? 1)); lanceHum(); duel.perfect.tick(scene.animationTimeScale < 1 ? 0 : dt); duel.broken = Math.max(0, duel.broken - dt); duel.ink.update(dt);
    // nobody is hit while he is down, and he gets up with his hands up where he last got caught, so a knockdown is a new round and not a trap
    for (const fo of foes) { if (fo.down > 0) fo.wake = .3; else if (fo.wake > 0 && !fo.air) { if (fo.wake === .3 && fo.passive !== 'still' && !fo.dead && !(crowd && (fo.readCombo === false || !boxer(fo)))) cover(fo); fo.wake -= dt; }
      fo.freeT = fo.hitT > 0 ? 0 : (fo.freeT ?? 0) + dt; if (fo.freeT > .4) fo.strung = 0; } }   // (the clock for 'just as it lands' stops in a hit-stop: the freeze doesn't eat your time)
  function melee(dt, busy) {
    if (crowd && art?.st) busy = player.rollT > 0 || !onFeet();   // (0.108 a small drop's landing doesn't break the Lance either)
    const T = dt * (scene.animationTimeScale ?? 1);
    hf.update(T); swish(hf, .85 + .05 * Math.min(3, comboI)); flowFx.update(dt); darkMelee(dt); bodies(T); if (player.mode === 'wall') { const k = .35 + .5 * Math.min(1, (player.ww?.speed ?? 0) / 7); flowFx.pulse('foot_l', k); flowFx.pulse('foot_r', k); if (player.ww?.rush) flowFx.pulse('all', .5); }   // 0.58 the Signal holding his feet to the wall
    // 0.60 (switched off by accident in 0.58: this sat behind the comment above) the power runs down the arm into the loaded fist, and through
    // the whole body while he holds the Almighty
    if (player.coilK >= 0) flowFx.pulse('hand_r', .3 + .7 * player.coilK);
    if (player.wardK >= 0) flowFx.pulse('all', .35 + .4 * player.wardK);
    if (duel) duelTick(dt);
    comboT += dt; meleeCd -= dt; dodgeEnd += dt; player.dodgeT = Math.max(0, (player.dodgeT ?? 0) - dt);
    player.guardT = !hf.busy && comboT < MELEE.window + .5 ? MELEE.window + .5 - comboT : 0;   // fists stay up a moment after the last blow
    player.strikeT = 0; player.hookT = 0;
    if (!hf.busy && comboT > MELEE.window) comboI = 0;
    const hol = player.ch.holster, fists = !hol || !hol.inHand;
    // THE FLYING KNEE: rushing on the ground, a trooper close ahead
    if (player.rush && player.ground && !hf.busy && !kneeRush) {
      const tgt = inFront(3.4, .55).find(f => !f.air && !(f.down > 0));   // (0.64 not the one he has just sent flying)
      if (tgt) { kneeRush = true; player.endRush(); player.vx *= .18; player.vz *= .18; hol?.put(); hf.start('knee'); player.signalBurst = 1; player.shake = Math.max(player.shake ?? 0, .25); return; }
    }
    // GUARD and the POWER-UP (hold R with the gun away)
    const guarding = input.guardHeld && fists && !busy && !art?.st && !hf.busy && !player.rush && meleeHold < 0 && !(duel && duel.broken > 0);
    if (duel) { if (guarding) { if (!player.blocking) { duel.guardAge = duel.away < DUEL.spam ? 9 : 0; if (crowd) { let who = null, soon = 1.2; for (const f of foes) { const t = f.dead || f.parked ? -1 : f.mind === 'charge' ? .1 : f.stepHit > 0 ? f.stepHit : f.fighter?.toHit ?? -1; if (t > 0 && t < soon && Vector3.Distance(f.root.position, player.pos) < 5) { soon = t; who = f; } } if (who) duel.lock.take(who, true); } duel.lock.near(); } else duel.guardAge += dt; duel.away = 0; player.guardLow = !!(input.crouchHeld || input.guardLow); } else duel.away += dt; }
    if (guarding) { guardT += dt; if (guardT < CHARGE_UP.after || duel?.lock.foe) { player.blocking = 'guard'; const low = duel && player.guardLow, gp = low ? 'M_Low_Block' : 'M_Block'; if (player.ch.state.F !== gp) player.ch.pose(gp, low ? .5 : .32); }
      else { player.blocking = 'charge'; if (inAir()) { if (player.ch.state.F === 'M_Block') player.ch.clearFull(); } else if (player.ch.state.F !== 'M_Power_Up') player.ch.pose('M_Power_Up', .44);   // (0.85 in the air the hover's own power stance: game/flight.js)
       
        const was = player.rushE ?? 1; player.rushE = Math.min(1, was + CHARGE_UP.rate * dt); if (was >= 1) player.over = Math.min(1, (player.over ?? 0) + CHARGE_UP.over * dt);
        pulseCd = Math.max(0, pulseCd - dt); boltCd -= dt; player.rushIdle = 9; player.chargeK = Math.min(1, (guardT - CHARGE_UP.after) / 1.2);
        player.flow?.('all', .5 + .5 * player.chargeK); chargeHum = 1; } }
    else if (player.blocking) { player.blocking = false; guardT = 0; player.chargeK = 0; if (/^M_(Block|Low_Block|Power_Up)$/.test(player.ch.state.F)) player.ch.clearFull(); }
    // the dodge: flash key while guarding; the corkscrew kip-up: jump in a dodge or just after it (or getting up off the ground)
    if (player.blocking && input.roll && !hf.busy && player.mode !== 'wall') { player.blocking = false; guardT = 0; hf.start('dodge'); return; }
    if (input.jump && player.mode !== 'wall' && (hf.name === 'dodge' || dodgeEnd < .35 || (player.knocked > 0 && player.ground)) && hf.name !== 'kip') { hf.start('kip'); return; }   // (only out of a dodge or off his back: a jump after a landing kneel is a jump)
    // 0.105 while the Lance is out the button belongs to it: held it feeds the beam, tapped it pushes against theirs
    if (art?.st && !art.loading) { meleeHold = -1; if (duel.clash && input.melee) { duel.clash.tap(); player.signalBurst = 0; sound('clashPush', 1); } return; }
    if (input.melee && meleeHold < 0 && !busy && !player.blocking) { meleeHold = 0; if (hol?.inHand) hol.put(); }
    if (duel && input.melee && duel.perfect.press(hf.toHit) === 'late' && duel.last) { const L = duel.last; duel.last = null; perfectStrike(L.at, L.got, 0, L.k); for (const [fo, , dm] of L.got) if (!fo.dead && fo.hurt(Math.round(dm * (DUEL.power - 1)), 'chest', true)) { scored(); killFx(fo, L.at, 1.6); } }
    if (meleeHold >= 0) {
      if ((input.meleeHeld || meleeHold < 1 / 30) && !busy) { meleeHold += dt;
        if (duel && player.mode === 'walk' && player.coilK < 0) { if (meleeHold > MELEE.tap && player.ground && !art.st && (hf.open || !hf.busy)) { hf.stop(); if (hol?.inHand) hol.put(); art.begin(); duel.lock.near(crowd ? .7 : 1.4); } }   // (0.108 in the air and on a wall there is nothing to stand on: there it is still the loaded fist)
        else if (meleeHold > MELEE.tap && hf.open) { if (player.coilK < 0) hf.stop();
          player.coilSide = 'r'; player.coilK = Math.min(1, (meleeHold - MELEE.tap) / MELEE.full); } }
      else if (art?.loading) { meleeHold = -1; comboI = 0; if (busy) art.cancel(); else { if (crowd) duel.lock.near(.7); art.loose(); } }   // (0.108 whoever has come up in front of him meanwhile is who it is for)
      else { const k = player.coilK; meleeHold = -1; player.coilK = -1;
        if (!busy) { if (hol?.inHand) hol.snap?.(true);   // (a blow thrown with the gun still in hand: it goes to the holster now)
          if (k >= 0) { strikeK = Math.max(.08, k); hf.start('heavy'); sound('strike', .5 + .5 * strikeK); player.signalBurst = Math.max(player.signalBurst ?? 0, .4 + .6 * strikeK); comboI = 0; }
          else { const low = duel && (input.meleeLow || input.crouchHeld || input.crouch), line = low ? SIGNAL_PATH.low : SIGNAL_PATH.combo, n = line[comboI % line.length]; input.meleeLow = false; if (hf.queue(n) || hf.busy) comboI++; } } }
    }
  }
  // the charged strike's extras: past MELEE.bolt the Signal goes on out of the fist as a bolt; past MELEE.boom it bursts at his knuckles
  function charged(k, at, hit) {
    if (k > MELEE.bolt && boltCd <= 0) { const cam = scene.activeCamera, aim = cam.position.add(cam.getDirection(Vector3.Forward()).scale(60)), dir = aim.subtract(at).normalize();
      bolts.fire(at, dir, (k - MELEE.bolt) / (1 - MELEE.bolt)); boltCd = BOLT.cd; player.boltDir = dir; }
    { const wall = player.mode === 'wall', D = player.cam.getDirection(Vector3.Forward()); let broke = false;   // 0.70 a loaded fist into a wall takes a piece out of it
      for (let s = .2; s < 2.2 && !broke; s += .3) { const q = at.add(D.scale(s)); if (solidAt(q.x, q.y, q.z)) broke = world.damage?.hit(q, null, .2 + .8 * k, D); }
      if (!broke && world.wreck) broke = world.wreck.blow(at.add(D.scale(.9)), 1.5, .16 + 1.0 * k, new Vector3(D.x, 0, D.z).normalize()) > 0;   // 0.88 a fist into a tree
      if (wall && !broke && player.ww?.n) world.damage?.hit(player.pos.clone(), null, .15 + .6 * k); }
    if (k > .97 && onFeet() && !inAir() && player.mode !== 'wall') world.wreck?.carve(player.pos, player.cam.getDirection(Vector3.Forward()), 20, .85);   // 0.90 a full blow goes on past what it hits
    if (k > .7 && !inAir() && world.wreck && player.mode !== 'wall') { const D = player.cam.getDirection(Vector3.Forward()), q = at.add(D.scale(1.2)); if (solidAt(q.x, q.y, q.z) || world.groundAt(q.x, q.z) > at.y - .3) player.ch.limbs?.human?.ouch(); }   // 0.92 stone is hard, even for him
    if (k > MELEE.boom) { const b = (k - MELEE.boom) / (1 - MELEE.boom); bolts.boom(at, b); sound('boom', .6 + .4 * b); player.ch.limbs?.s?.world?.crack?.(player.pos, .5 + .5 * b);
      for (const fo of foes) { if (fo.dead || hit.includes(fo)) continue; const d = fo.ch.root.position.subtract(at); d.y = 0; const l = d.length(); if (l > 4.5) continue; d.scaleInPlace(1 / (l || 1)); fo.throw(d.x, d.z, .6 + .5 * b); if (fo.hurt(Math.round(60 + 80 * b), 'chest', true)) { scored(); killFx(fo, at, 1.3); } } }
    if (k > .6) player.over = Math.max(0, (player.over ?? 0) - .5);   // (a big blow spends the overcharge)
  }
  // 0.23 SPREAD: hip fire is a little loose (wider when moving, ~3 deg at a sprint); aiming down sights is dead-on
  // standing and nearly so walking. The crosshair opens and closes with it, so you can see your accuracy.
  function coneNow() { const sp = Math.hypot(player.vx, player.vz), a = player.ads || 0;
    const hip = (sp > 5.6 ? W.run : W.hip * (sp > 3 ? 2.6 : sp > .5 ? 1.7 : 1)) * (1 + .5 * Math.min(1, burstN / 10)), ads = sp > .5 ? .003 : 0; return hip + (ads - hip) * a; }
  const showAmmo = () => hud.ammo(ammo, W.mag, rel > 0); showAmmo();
  // ---- 0.71 WHICH GUN. G / the GUN button / hold X on a pad changes it; the other one waits on his thigh or his back
  const gearOf = () => player.ch.gear;
  function dressGuns() { const g = gearOf(); if (!g?.guns) return; for (const id in g.guns) g.guns[id].setParts(arms.partsOf(id)); g.fresh(); }
  function takeUp() { const g = gearOf(); W = arms.stats(); player.gunStat = W; ammo = Math.min(arms.ammo[W.id], W.mag); burstN = 0; hud.gun?.(W); showAmmo(); if (g?.cur) g.cur.level = ammo / W.mag; g?.lock(ammo <= 0); }
  arms.onChange = () => { dressGuns(); takeUp(); };
  let armed = false; function armUp() { const g = gearOf(), hol = player.ch.holster; if (armed || !g?.guns) return; armed = true; dressGuns(); if (hol) { const inHand = hol.inHand; if (arms.cur !== hol.name) { hol.bind(hol.name); hol.stow(hol.name); g.use(arms.cur); hol.bind(arms.cur); if (!inHand) hol.snap(true); } else hol.stow(arms.other()); } else g.use(arms.cur); takeUp(); }
  function swapGun() { const hol = player.ch.holster; if (!hol || rel > 0 && rel < .2) return; if (rel > 0) stopReload(); arms.ammo[W.id] = ammo; const to = arms.other(); arms.use(to); input.pending = false; hol.swap(to); sound('swap'); takeUp(); }
  function stopReload() { rel = 0; const g = gearOf(); if (g) { g.reload = null; g.lock(ammo <= 0); } showAmmo(); }
  let relStage = 0, pendT = 0;
  function reloading() {   // the sounds and the steam, on the moment they belong to
    const g = gearOf(), k = 1 - rel / relT, r = g.reload = g.reloadAt(Math.min(1, k), relEmpty), gun = g.cur, at = () => { const m = gun.cellMesh(); m.computeWorldMatrix(true); return Vector3.TransformCoordinates(m.getBoundingInfo().boundingBox.center, m.getWorldMatrix()); };
    if (relStage === 0 && r.q > .16) { relStage = 1; sound('cellout'); laser.steam(at(), opt.tier?.phone ? 5 : 12); }
    if (relStage === 1) { laser.steam(at(), .5 + (1 - gun.level)); if (r.q >= .33) { relStage = 2; const c = player.cam, R = c.getDirection(Vector3.Right()), F = c.getDirection(Vector3.Forward()); laser.toss(gun, R.scale(-1.5 - Math.random() * .5).addInPlace(F.scale(.7)).addInPlaceFromFloats((player.vx || 0) * .8, .9, (player.vz || 0) * .8)); } }
    if (relStage === 2 && r.home) { relStage = 3; sound('cellin'); player.recoilV = (player.recoilV ?? 0) + .55; ammo = W.mag; arms.ammo[W.id] = ammo; gun.level = 1; hud.ammo(ammo, W.mag, false); }
    if (relStage === 3 && relEmpty && k > .80) { relStage = 4; sound('boltback'); }
    if (relStage === 4 && k > .895) { relStage = 5; sound('boltgo'); player.recoilV = (player.recoilV ?? 0) + .8; g.lock(false); } }
  player.arms = arms; player.swapGun = swapGun;
  function shoot() {
    const cam = player.cam, ray = cam.getForwardRay(RANGE);
    // 0.20 RUN-AND-GUN: shooting at a sprint works (no forced stop), but the shots spread wider (~3 degrees); a little
    // spread while moving fast, none standing / walking. Skill: stop or slow down for precise shots.
    const cone = coneNow();
    if (cone) { ray.direction.x += (Math.random() - .5) * cone * 2; ray.direction.y += (Math.random() - .5) * cone * 2; ray.direction.z += (Math.random() - .5) * cone * 2; ray.direction.normalize(); }
    const quick = burn((1 - gearOf().cur?.level) * .9 || 0); const hit = scene.pickWithRay(ray, m => m.isPickable && m.isEnabled() && m.name !== 'sky' && !m.name.startsWith('pcam'));
    // 0.88 trees stop bullets, and a bullet into a crater goes on to the bottom of it
    const tk = world.wreck?.trunk(ray.origin, ray.direction, hit && hit.hit ? hit.distance : RANGE); if (tk && hit) { hit.hit = true; hit.pickedPoint = tk.p; hit.trunk = tk; }
    else if (hit && hit.hit && world.wreck && hit.pickedMesh.name.startsWith('land_') && world.groundAt(hit.pickedPoint.x, hit.pickedPoint.z) < hit.pickedPoint.y - .15) { const q = hit.pickedPoint.clone(); for (let i = 0; i < 40 && q.y > world.groundAt(q.x, q.z); i++) q.addInPlace(ray.direction.scale(.2)); hit.pickedPoint = q; }
    // muzzle: in front of the right hand, roughly where the pistol is
    // (0.40: the real end of the barrel, wherever his hand is)
    const gear = player.ch.gear;
    let muzzle;
    if (gear?.muzzle) { gear.muzzle.computeWorldMatrix(true); muzzle = gear.muzzle.getAbsolutePosition().clone(); gear.fire(); }
    else { const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), r = new Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
      muzzle = player.pos.add(new Vector3(0, 1.35, 0)).addInPlace(f.scale(.75)).addInPlace(r.scale(.18)); }
    const end = hit && hit.hit ? hit.pickedPoint : ray.origin.add(ray.direction.scale(RANGE));
    const d = end.subtract(muzzle), sup = gearOf().cur?.parts.muzzle === 'sup'; flash.pop(muzzle, d, quick, (sup ? .35 : 1) * (player.fps?.k > .5 ? .62 : 1)); laser.fire(muzzle, end, quick, W.id === 'rifle' ? .10 : .085); fxT = .045; if (gearOf().cur?.heat > .55) laser.steam(muzzle, .6);
    // THE KICK (0.71): up by a little more with every shot of a burst, drifting to one side then the other in a pattern you can learn, not a dice roll
    burstN = lastShot < .3 ? burstN + 1 : 0; lastShot = 0; const a = player.aiming ? .68 : 1, grow = 1 + W.climb * Math.min(1, burstN / 9), sway = Math.sin(burstN * .62 + .4) * (.55 + .45 * Math.min(1, burstN / 6));
    player.kick += W.kick[0] * a * grow; player.pitch -= W.kick[0] * .30 * a * grow; player.yaw += W.kick[1] * a * grow * sway;
    player.recoilV = (player.recoilV ?? 0) + W.back; player.shotT = 0;   // (0.14: body recoil spring + gun up)
    brain.hear(foes, W.quiet); sound(sup ? 'hush' : W.sound);
    const dist = hit?.hit ? hit.distance : 0, DMG = W.dmg + (W.far - W.dmg) * Math.max(0, Math.min(1, (dist - W.range[0]) / (W.range[1] - W.range[0])));
    if (!hit || !hit.hit) return;
    if (hit.trunk) { world.wreck.shot(hit.trunk, ray.direction); world.damage?.mark(hit.trunk.p, hit.trunk.n, 1, quick); return; }
    const md = hit.pickedMesh.metadata;
    if (md?.crowd) { hud.mark('on'); sound('hit'); md.crowd(Math.round(DMG)); return; }   // 0.124 one of the Watch who wasn't fighting until now (explore/theWatch.js)
    if (md?.watchLamp) { world.watch?.lampHit(md.watchLamp, DMG); hud.mark('on'); return; }   // ...and the lamp on a mast
    if (md && md.shield) { shieldHit(md.shield, DMG, hit.pickedPoint); hud.mark('on'); puff.position.copyFrom(hit.pickedPoint); puff.scaling.setAll(.6); puff.setEnabled(true); return; }   // (0.46 the bulwark's shield stops it)
    if (md && md.foe && !md.foe.dead) {
      const head = md.part === 'head'; hud.mark(head ? 'head' : 'on'); sound(head ? 'head' : 'hit'); if (md.foe.hurt(Math.round(DMG * (head ? W.head : 1)), md.part)) { scored(head);
        // 0.48 the kill LANDS: a short hit-stop (the brief freeze at impact that action games use to make a hit register; longer for
        // a headshot) and a small camera punch. Never on ordinary hits: in a shooter a freeze on every bullet would feel like lag.
        hitStop(head ? .07 : .045); player.shake = Math.max(player.shake ?? 0, head ? .22 : .14); }   // (where you hit them shows)
    } else { const n = hit.getNormal?.(true) || ray.direction.scale(-1); if (Vector3.Dot(n, ray.direction) > 0) n.scaleInPlace(-1); world.damage?.mark(hit.pickedPoint, n, 1, quick); }   // 0.70 a pock that glows and cools, chips and dust, on whatever it hit
  }
  return {
    duel, foes, scored, push, brain, add, choir, arms, laser, takeUp, zap, glyphs, shieldHit, bolts, land, solidAt, handAt, stop: hitStop, get combo() { return combo; }, get meleeDbg() { return [meleeHold, comboT, meleeCd, combo]; },   // (0.46 zap + shieldHit: for tests; 0.56 combo: where the chain is)
    update(dt) {
      if (stopT > 0 && (stopT -= dt) <= 0) scene.animationTimeScale = 1;   // (0.48 first thing: the hit-stop always ends, whatever happens below)
      // reload: R / X button / RELOAD, or automatically when the magazine is empty
      const drawn = !player.ch.holster || player.ch.holster.ready;   // (0.51: no shooting or reloading with the gun in the holster)
      input.gunOut = !player.ch.holster || player.ch.holster.inHand; armUp(); lastShot += dt; if (input.gun) swapGun(); if (player.ch.gear?.cur) player.ch.gear.cur.level = rel > 0 && relStage < 3 ? player.ch.gear.cur.level : ammo / W.mag;
      if (drawn && ((input.reload && ammo < W.mag && rel <= 0) || (ammo <= 0 && rel <= 0))) { relEmpty = ammo <= 0; rel = relT = W.reload[relEmpty ? 1 : 0]; relStage = 0; if (relEmpty) player.ch.gear?.lock(true); showAmmo(); }
      if (rel > 0) { if (!onFeet() && player.mode !== 'glide' || player.rush || !drawn) stopReload();   // (his hands are needed elsewhere: once the fresh cell is in, it counts)
        else { reloading(); if ((rel -= dt) <= 0) { rel = 0; player.ch.gear.reload = null; player.ch.gear.lock(false); if (relEmpty) sound('ready'); showAmmo(); } } }
      cd -= dt;
      if (input.pending) { pendT += dt; if (pendT > .15) { input.pending = false; pendT = 0; } } else pendT = 0;   // (a click that could not fire within 0.15 s is dropped: it must never fire later, by surprise)
      if (rel > 0 && relStage >= 3 && !relEmpty && (input.fire || input.pending)) stopReload();   // (the cell is home: firing cuts the rest of the move short, as it does in Call of Duty)
      if (drawn && (input.fire || input.pending) && cd <= 0 && rel <= 0 && ammo > 0 && player.rollT <= 0) {   // (pending = a click shorter than a frame)
        cd = Math.max(0, W.rate + Math.max(cd, -dt)); input.pending = false; ammo--; arms.ammo[W.id] = ammo; showAmmo(); if (W.id === 'pistol') player.ch.upper('Pistol_Shoot'); shoot(); }
      if ((fxT -= dt) <= 0) flash.setEnabled(false);
      laser.update(dt); { const g = player.ch.gear?.cur; if (g?.part.vents && g.heat > .5 && drawn) { g.part.vents.computeWorldMatrix(true); laser.steam(Vector3.TransformCoordinates(new Vector3(-.032, .34, .125), g.root.getWorldMatrix()), dt * 22 * (g.heat - .4)); } }
      hud.sights?.(player.fps?.k > .5 ? player.ads ?? 0 : 0); hud.spread(Math.round(14 + coneNow() * 520));
      pulseCd -= dt; meleeCd -= dt;
      hud.cool('pulse', 1 - pulseCd / PULSE_CD);
      const busy = player.rollT > 0 || rel > 0 || !onFeet() || player.kneelT > 0;
      // 0.56 PULSE (F / Y / PULSE): a TAP is the push. A HOLD is the ALMIGHTY: his other hand comes in, the Signal gathers between his
      // palms and a 360 deg sphere of force forms round him. It stays as long as you hold, grows for ALMIGHTY.full seconds, and nothing gets
      // through it: bolts are sent back at whoever fired them, a lancer bounces off. Let go: the whole sphere goes out at once, up to 38 m.
      // (The Signal bolt that used to sit on this hold now leaves the fist: a charged MELEE, below.)
      const pulseBusy = rel > 0 || !onFeet() || player.kneelT > 0;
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
      bolts.orb(player.coilK >= 0 ? fist(player.coilSide) : player.wardK >= 0 ? between() : null, player.coilK >= 0 ? player.coilK : player.wardK >= 0 ? .5 + .9 * player.wardK : -1); bolts.update(dt * (player.worldSlow ?? 1));
      if (almighty >= 0) {   // THE ALMIGHTY goes out: no gather (he gathered while you held), the blast leaves at once
        const k = almighty; pulseCd = PULSE_CD; outK = k; pulseT = .06; player.ch.style.push = -1; hf.start('almighty'); player.ch.limbs?.human?.relief(); rushPush = false; reach = PUSH.reach + (ALMIGHTY.reach - PUSH.reach) * k; pushPow = 1 + ALMIGHTY.power * k;
        push.start(player.pos, .06, player.bodyYaw, reach); player.calmT = .6; if (player.ch.runner) player.ch.runner.glow = 1; player.signalBurst = 1; player.shake = Math.max(player.shake ?? 0, .3 + .4 * k);
        player.ch.limbs?.s?.world?.crack?.(player.pos, .5 + .5 * k); }
      // THE REFUSAL: gather, release, hold (the timing is PUSH_HIT / PUSH_END in world/style.js, the light and dust are game/push.js)
      // 0.46 RUSH PUSH: pushed out of a Rush, it carries the charge: 30% further (17 m) and 20% harder, and he doesn't stop to do it (no calm)
      if (doPush && pulseCd <= 0) { pulseCd = PULSE_CD; pushPow = 1; outK = -1; sound('gather'); pulseT = PUSH_HIT; player.ch.style.push = 0; rushPush = !!player.rush || player.rollT > 0;   /* (0.54: out of the flash step too) */ reach = PUSH.reach * (rushPush ? 1.3 : 1);
        { const F = new Vector3(Math.sin(player.bodyYaw), 0, Math.cos(player.bodyYaw)); glyphs.say('en', handAt('l').addInPlace(F.scale(.2)), F, { r: .5, k: .6, hold: PUSH_HIT, follow: () => pulseT >= 0 ? { at: handAt('l').addInPlace(F.scale(.2)), dir: F } : null }); }
        push.start(player.pos, PUSH_HIT, player.bodyYaw, reach); if (rushPush) { if (player.rush) player.endRush(); sound('chain'); } else player.calmT = 1.1; if (player.ch.runner) player.ch.runner.glow = 1; }
      if (pulseT >= 0) { push.follow(player.pos); player.ch.tails?.kick(player.pos, -.35);                     // (the coat is drawn in while he gathers)
        if ((pulseT -= dt) < 0) { if (outK >= 0) sound('almighty', .55 + .45 * outK); else sound('push', rushPush ? 1 : .85);   /* 0.68 on the frame the blast leaves him */ player.ch.tails?.kick(player.pos, 9); player.shake = Math.max(player.shake ?? 0, .42); player.pushFov = 1; { const k = outK >= 0 ? .5 + .5 * outK : .35; world.damage?.blast(mid(1), outK >= 0 ? 7 + 9 * outK : 6, k); if (outK > .3 && player.ground) world.damage?.ground(player.pos, .4 + .6 * outK); }   /* 0.70 the walls round him feel it */ SIGNAL.pulse.copyFrom(player.pos); SIGNAL.clock.y = 0; waveT = 0; } }
      // the blast reaches each trooper when the shell does, not all at the same moment
      // 0.46 THE REFUSAL HITS HARDER: near him it kills (within ~4 m: 100+, 6 m: ~95, the edge ~70), a kill breaks the trooper's frame
      // apart, a bulwark's shield shatters, and the charge JUMPS: from each of the first three it hits to the nearest trooper
      // the wave didn't reach (within 9 m), 30 damage and a flinch. A Rush push reaches 30% further and hits 20% harder.
      if (waveT >= 0) { waveT += dt; const grow = PUSH.grow * Math.max(1, reach / PUSH.reach * .7), r = reach * (1 - Math.pow(1 - Math.min(1, waveT / grow), 3)); let n = 0; for (const fo of foes) { if (fo.dead || fo.air || fo.pushed === pulseN) continue; const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z); if (l > r || l > reach || Math.abs(d.y) > (inAir() ? reach * .9 : 5)) continue;
          fo.pushed = pulseN; const f = 1 - .6 * l / reach; hud.mark('on'); if (n < 3) sound('hitHeavy', .7, fo.ch.root.position);   /* (heard as the wave reaches him) */ if (fo.kit2?.hp > 0) shieldHit(fo, 999);
          fo.throw(d.x / (l || 1), d.z / (l || 1), Math.min(1.25 + .35 * (pushPow - 1), f * (rushPush ? 1.2 : 1) * pushPow)); if (fo.hurt(Math.round((50 + 75 * Math.pow(f, 1.5)) * (rushPush ? 1.2 : 1) * pushPow), 'chest', true)) { scored(); killFx(fo, player.pos, 1 + f * .6); } n++; hitList.push(fo); }
        if (n) hitStop(.05 + .04 * (pushPow - 1)); if (waveT > grow) { waveT = -1; pulseN++; chain(hitList.slice(0, 3)); hitList = []; } }
      push.update(dt); zap.update(dt); glyphs.update(dt); seals();
      rushHits(dt);
      player.ch.gear?.update(dt);
      if (player.ch.runner && player.ch.runner.glow > 0 && pulseT < 0) player.ch.runner.glow -= dt * 1.2;
      melee(dt, busy);
      if (puff.isEnabled()) { puff.scaling.scaleInPlace(1 + dt * 4); if (puff.scaling.x > 2.2) puff.setEnabled(false); }
      // 0.48 each enemy in its own safety net; one whose numbers went bad (NaN) is sent back to his lane instead of breaking the fight
      for (const f of foes) { guard('foe', () => f.tick(dt * (f.slow ?? 1), player.pos)); const r = f.ch?.root?.position;
        if (r && !finite(r.x, r.y, r.z)) { report(new Error('foe state not finite'), 'foeNaN'); guard('foeReset', () => { f.air = null; f.hgt = 0; f.down = 0; f.tilt = 0; f.kb = false; f.spawn(f.world, f.lane, 0); }); } }
      if (!foes[0]?.echo) { brain.update(dt); choir.update(dt); }   // (0.67 trying a spell: the troopers' bolts wait too)
    } };
}
