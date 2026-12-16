// COMBAT (first slice): hitscan shots from the centre of the screen, HALCYON troopers to shoot.
// A shot = a ray from the camera through the crosshair. It hits the first thing: a trooper's head (instant kill),
// body (4 hits), or the world (dust puff). Feedback: muzzle flash, tracer, hit marker, kill counter, recoil.
// The troopers patrol the street; dead ones fall (Death01) and a fresh one walks in from the far end.
// Since 0.45 they see, hear, take cover and shoot back: game/brain.js.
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
  function add(x, z, heavy) { const f = new Enemy(kit, heavy ? LOOKS.heavy : LOOKS.halcyon); Object.assign(f, { brain, foes, seenBy: player.pos, flank: [-1, 1, 0, 1.6, -1.6, 0][foes.length % 6] }); f.spawn(world, { x, z }, 0); f.arm(makeGun); foes.push(f); return f; }
  for (const [x, z] of [[-2.2, 10], [3.4, 20], [-1.4, 32], [7.2, 16]]) add(x + OX, z + OZ, foes.length % 2);
  add(OX, OZ + 24, false);
  const scored = head => { kills++; hud.kill(kills, head); opt.sound?.('kill'); };

  // ---- 0.14 SIGNATURE MOVES ----
  // THE PULSE (F / Y / PULSE), since 0.44 THE REFUSAL: everything within 13 m is thrown away from him, all round. 5 s cooldown. MELEE (V / R3 / MELEE): a quick jab / cross combo with a short lunge, 2.4 m, 50 damage.
  // Both land with HIT-STOP: everything's animation freezes for ~70 ms on impact (the classic action-game trick,
  // Nintendo's Sakurai and every fighting game): the hit reads as solid. Physics and input keep running.
  const push = makePush(scene, opt.tier || {}, (x, z) => world.groundAt(x, z));   // 0.44 THE REFUSAL (game/push.js): the pulse now goes out in every direction
  let pulseCd = 0, waveT = -1, pulseN = 1, pulseT = -1, meleeCd = 0, meleeT = -1, combo = 0, stopT = 0;
  function hitStop(t) { stopT = t; scene.animationTimeScale = .04; }
  function hurt(fo, dmg, part = 'chest') {
    hud.mark('on'); if (fo.hurt(dmg, part)) scored();
  }
  // foes in front of the hero, within range and a cone (cos of the half-angle)
  function inFront(range, cosHalf) { const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), out = [];
    for (const fo of foes) { if (fo.dead) continue; const d = fo.ch.root.position.subtract(player.pos); d.y = 0; const l = d.length();
      if (l < range && l > .01 && Vector3.Dot(d.scale(1 / l), f) > cosHalf) out.push(fo); } return out; }
  let cd = 0, kills = 0, fxT = 0, ammo = MAG, rel = 0;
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
    if (md && md.foe && !md.foe.dead) {
      const head = md.part === 'head'; hud.mark(head ? 'head' : 'on'); sound(head ? 'head' : 'hit'); if (md.foe.hurt(head ? 100 : DMG, md.part)) scored(head);   // (where you hit them shows)
    } else { puff.position.copyFrom(hit.pickedPoint); puff.scaling.setAll(1); puff.setEnabled(true); }
  }
  return {
    foes, push, brain, add,
    update(dt) {
      // reload: R / X button / RELOAD, or automatically when the magazine is empty
      if ((input.reload && ammo < MAG && rel <= 0) || (ammo <= 0 && rel <= 0)) { rel = RELOAD; if (ammo <= 0) player.ch.gear?.lock(true); player.ch.upper('Pistol_Reload'); sound('reload'); player.ch.gear?.twirl(); showAmmo(); }
      if (rel > 0 && (rel -= dt) <= 0) { ammo = MAG; player.ch.gear?.lock(false); showAmmo(); }
      cd -= dt;
      if ((input.fire || input.pending) && cd <= 0 && rel <= 0 && ammo > 0 && player.rollT <= 0) {   // (pending = a click shorter than a frame)
        cd = RATE; input.pending = false; ammo--; showAmmo(); player.ch.upper('Pistol_Shoot'); shoot(); }
      if ((fxT -= dt) <= 0) { flash.setEnabled(false); tracer.setEnabled(false); }
      hud.spread(Math.round(14 + coneNow() * 520));
      if (stopT > 0 && (stopT -= dt) <= 0) scene.animationTimeScale = 1;
      pulseCd -= dt; meleeCd -= dt;
      hud.cool('pulse', 1 - pulseCd / 5);
      const busy = player.rollT > 0 || rel > 0 || player.mode !== 'walk' || player.kneelT > 0;
      // THE REFUSAL: gather, release, hold (the timing is PUSH_HIT / PUSH_END in world/style.js, the light and dust are game/push.js)
      if (input.pulse && pulseCd <= 0 && !busy) { pulseCd = 5; sound('pulse'); pulseT = PUSH_HIT; player.ch.style.push = 0; push.start(player.pos, PUSH_HIT, player.bodyYaw); player.calmT = 1.1; if (player.ch.runner) player.ch.runner.glow = 1; }
      if (pulseT >= 0) { push.follow(player.pos); player.ch.tails?.kick(player.pos, -.35);                     // (the coat is drawn in while he gathers)
        if ((pulseT -= dt) < 0) { player.ch.tails?.kick(player.pos, 9); player.shake = Math.max(player.shake ?? 0, .42); player.pushFov = 1; SIGNAL.pulse.copyFrom(player.pos); SIGNAL.clock.y = 0; waveT = 0; } }
      // the blast reaches each trooper when the shell does, not all at the same moment
      if (waveT >= 0) { waveT += dt; const r = PUSH.reach * (1 - Math.pow(1 - Math.min(1, waveT / PUSH.grow), 3)); let n = 0; for (const fo of foes) { if (fo.dead || fo.air || fo.pushed === pulseN) continue; const d = fo.ch.root.position.subtract(player.pos), l = Math.hypot(d.x, d.z); if (l > r || l > PUSH.reach || Math.abs(d.y) > 5) continue;
          fo.pushed = pulseN; const f = 1 - .6 * l / PUSH.reach; hud.mark('on'); fo.throw(d.x / (l || 1), d.z / (l || 1), f); if (fo.hurt(Math.round(40 + 45 * f), 'chest', true)) scored(); n++; } if (n) hitStop(.05); if (waveT > PUSH.grow) { waveT = -1; pulseN++; } }
      push.update(dt);
      player.ch.gear?.update(dt);
      if (player.ch.runner && player.ch.runner.glow > 0 && pulseT < 0) player.ch.runner.glow -= dt * 1.2;
      if (input.melee && meleeCd <= 0 && !busy) {
        meleeCd = .5; sound('dash'); meleeT = .13; combo ^= 1; player.ch.upper(combo ? 'Punch_Jab' : 'Punch_Cross'); player.shotT = 0;
        const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)); player.vx += f.x * 3.2; player.vz += f.z * 3.2;   // a short lunge
      }
      if (meleeT >= 0 && (meleeT -= dt) < 0) { const hit = inFront(2.4, .5); for (const fo of hit) hurt(fo, 50); if (hit.length) { hitStop(.07); player.shake = Math.max(player.shake ?? 0, .25); } }
      if (puff.isEnabled()) { puff.scaling.scaleInPlace(1 + dt * 4); if (puff.scaling.x > 2.2) puff.setEnabled(false); }
      for (const f of foes) f.tick(dt, player.pos);
      brain.update(dt);
    } };
}
