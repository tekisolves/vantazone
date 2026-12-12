// COMBAT (first slice): hitscan shots from the centre of the screen, HALCYON troopers to shoot.
// A shot = a ray from the camera through the crosshair. It hits the first thing: a trooper's head (instant kill),
// body (4 hits), or the world (dust puff). Feedback: muzzle flash, tracer, hit marker, kill counter, recoil.
// The troopers patrol the street; dead ones fall (Death01) and a fresh one walks in from the far end.
// (Troopers don't shoot back yet: the bots come over in step 4.)
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Ray } from '@babylonjs/core/Culling/ray';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { SIGNAL } from '../explore/puffs.js';   // 0.18: the island listens (a pulse makes nearby crowns shiver)
import '@babylonjs/core/Culling/ray';

const RATE = .14, DMG = 25, RANGE = 120, MAG = 15, RELOAD = 1.6;
export function makeCombat(scene, world, kit, player, input, hud, opt = {}) {
  const OX = opt.origin ? opt.origin.x : 0, OZ = opt.origin ? opt.origin.z : 0;   // where the patrol lanes are (Explore puts them on the map)
  const glow = (c) => { const m = new StandardMaterial('fx', scene); m.disableLighting = true; m.emissiveColor = c; m.fogEnabled = false; return m; };
  const flash = CreateSphere('flash', { diameter: .22, segments: 4 }, scene); flash.material = glow(new Color3(1, .82, .45)); flash.isPickable = false; flash.setEnabled(false);
  const tracer = CreateBox('tracer', { width: .025, height: .025, depth: 1 }, scene); tracer.material = glow(new Color3(1, .9, .65)); tracer.isPickable = false; tracer.setEnabled(false);
  const puff = CreateSphere('puff', { diameter: .3, segments: 4 }, scene); puff.material = glow(new Color3(.85, .78, .66)); puff.isPickable = false; puff.setEnabled(false);
  const hitMat = new StandardMaterial('hb', scene);

  // troopers: a body, an invisible body capsule + head sphere to hit, a patrol lane
  const foes = [];
  function spawn(f, z) {
    f.hp = 100; f.dead = 0; f.z = z; f.dir = Math.random() < .5 ? 1 : -1;
    f.ch.root.position.set(f.x, world.groundAt(f.x, OZ + z), OZ + z); f.ch.clearFull(); f.ch.lower('Walk_Loop'); f.ch.upper('Walk_Loop'); f.ch.state.fallU = 'Walk_Loop'; f.body.isPickable = f.head.isPickable = true;
  }
  for (const [x, z] of [[-2.2, 10], [3.4, 20], [-1.4, 32], [7.2, 16]]) {
    const ch = kit.make('HALCYON', { lower: 'Walk_Loop', upper: 'Walk_Loop', npc: true });
    const body = CreateCapsule('hitB', { height: 1.45, radius: .3 }, scene), head = CreateSphere('hitH', { diameter: .34, segments: 6 }, scene);
    for (const h of [body, head]) { h.isVisible = false; h.material = hitMat; }
    const f = { ch, body, head, x: x + OX }; body.metadata = { foe: f, part: 'body' }; head.metadata = { foe: f, part: 'head' };
    spawn(f, z); foes.push(f);
  }

  // ---- 0.14 SIGNATURE MOVES ----
  // SIGNAL PULSE (F / Y / PULSE): the gauntlet throws a cone shockwave. 14 m, ~70 degrees, 60 damage, staggers;
  // 5 s cooldown. MELEE (V / R3 / MELEE): a quick jab / cross combo with a short lunge, 2.4 m, 50 damage.
  // Both land with HIT-STOP: everything's animation freezes for ~70 ms on impact (the classic action-game trick,
  // Nintendo's Sakurai and every fighting game): the hit reads as solid. Physics and input keep running.
  const ring = CreateTorus('pulse', { diameter: 1, thickness: .08, tessellation: 40 }, scene);
  ring.material = glow(new Color3(.37, .95, .85)); ring.material.alpha = .9; ring.isPickable = false; ring.setEnabled(false);
  // pulse ready indicator (laptop: a small chip; phone: the PULSE button dims while it recharges)
  const chip = document.createElement('div'); chip.id = 'pulsechip';
  chip.style.cssText = 'position:fixed;right:14px;bottom:56px;font:700 11px system-ui;letter-spacing:.14em;padding:4px 8px;border-radius:4px;background:rgba(10,14,20,.5);color:#bff8ee;border:1px solid #5ff2d8;pointer-events:none;z-index:6';
  chip.textContent = 'F PULSE'; document.body.appendChild(chip);
  let pulseCd = 0, pulseT = -1, meleeCd = 0, meleeT = -1, combo = 0, stopT = 0, ringT = 0;
  function hitStop(t) { stopT = t; scene.animationTimeScale = .04; }
  function hurt(fo, dmg, part = 'chest') {
    fo.hp -= dmg; markT = .12; mark.className = 'on';
    if (fo.hp <= 0) { fo.dead = 2.6; fo.ch.full('Death01'); fo.body.isPickable = fo.head.isPickable = false; kills++; kc.textContent = kills + (kills === 1 ? ' KILL' : ' KILLS'); }
    else { fo.ch.full(part === 'head' ? 'Hit_Head' : 'Hit_Chest'); fo.hitT = .5; }
  }
  // foes in front of the hero, within range and a cone (cos of the half-angle)
  function inFront(range, cosHalf) { const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), out = [];
    for (const fo of foes) { if (fo.dead) continue; const d = fo.ch.root.position.subtract(player.pos); d.y = 0; const l = d.length();
      if (l < range && l > .01 && Vector3.Dot(d.scale(1 / l), f) > cosHalf) out.push(fo); } return out; }
  let cd = 0, kills = 0, fxT = 0, markT = 0, ammo = MAG, rel = 0;
  // 0.23 SPREAD: hip fire is a little loose (wider when moving, ~3 deg at a sprint); aiming down sights is dead-on
  // standing and nearly so walking. The crosshair opens and closes with it, so you can see your accuracy.
  function coneNow() { const sp = Math.hypot(player.vx, player.vz), a = player.ads || 0;
    const hip = sp > 5.6 ? .05 : sp > 3 ? .02 : sp > .5 ? .012 : .006, ads = sp > .5 ? .003 : 0; return hip + (ads - hip) * a; }
  const xh = document.getElementById('xh');
  const ammoEl = hud.querySelector('#ammo'), showAmmo = () => ammoEl && (ammoEl.textContent = rel > 0 ? 'RELOADING' : ammo + ' / ' + MAG);
  const kc = hud.querySelector('#kills'), mark = hud.querySelector('#mark');
  function shoot() {
    const cam = player.cam, ray = cam.getForwardRay(RANGE);
    // 0.20 RUN-AND-GUN: shooting at a sprint works (no forced stop), but the shots spread wider (~3 degrees); a little
    // spread while moving fast, none standing / walking. Skill: stop or slow down for precise shots.
    const cone = coneNow();
    if (cone) { ray.direction.x += (Math.random() - .5) * cone * 2; ray.direction.y += (Math.random() - .5) * cone * 2; ray.direction.z += (Math.random() - .5) * cone * 2; ray.direction.normalize(); }
    const hit = scene.pickWithRay(ray, m => m.isPickable && m.isEnabled() && m.name !== 'sky' && !m.name.startsWith('pcam'));
    // muzzle: in front of the right hand, roughly where the pistol is
    // (0.23: from the real gun in his hand: centre of the pistol, pushed out along the shot to the barrel's end)
    const gun = player.ch.gear?.gun;
    let muzzle;
    if (gun) { const bb = gun.getHierarchyBoundingVectors(true); muzzle = bb.min.add(bb.max).scale(.5).addInPlace(ray.direction.scale(.11)); }
    else { const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), r = new Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
      muzzle = player.pos.add(new Vector3(0, 1.35, 0)).addInPlace(f.scale(.75)).addInPlace(r.scale(.18)); }
    const end = hit && hit.hit ? hit.pickedPoint : ray.origin.add(ray.direction.scale(RANGE));
    flash.position.copyFrom(muzzle); flash.setEnabled(true);
    const d = end.subtract(muzzle), len = d.length();
    tracer.position.copyFrom(muzzle.add(d.scale(.5))); tracer.scaling.z = len; tracer.lookAt(end); tracer.setEnabled(true); fxT = .05;
    player.kick += player.aiming ? .012 : .018; player.yaw += (Math.random() - .5) * (player.aiming ? .004 : .008);   // (0.23: aimed shots kick less)
    player.recoilV = (player.recoilV ?? 0) + 2.2; player.shotT = 0;   // (0.14: body recoil spring + gun up)
    if (!hit || !hit.hit) return;
    const md = hit.pickedMesh.metadata;
    if (md && md.foe && !md.foe.dead) {
      const fo = md.foe; fo.hp -= md.part === 'head' ? 100 : DMG; markT = .12; mark.className = md.part === 'head' ? 'head' : 'on';
      if (fo.hp <= 0) { fo.dead = 2.6; fo.ch.full('Death01'); fo.body.isPickable = fo.head.isPickable = false; kills++; kc.textContent = kills + (kills === 1 ? ' KILL' : ' KILLS'); }
      else fo.ch.full(md.part === 'head' ? 'Hit_Head' : 'Hit_Chest'), fo.hitT = .5;   // (where you hit them shows)
    } else { puff.position.copyFrom(hit.pickedPoint); puff.scaling.setAll(1); puff.setEnabled(true); }
  }
  return {
    foes,
    update(dt) {
      // reload: R / X button / RELOAD, or automatically when the magazine is empty
      if ((input.reload && ammo < MAG && rel <= 0) || (ammo <= 0 && rel <= 0)) { rel = RELOAD; player.ch.upper('Pistol_Reload'); player.ch.gear?.twirl(); showAmmo(); }
      if (rel > 0 && (rel -= dt) <= 0) { ammo = MAG; showAmmo(); }
      cd -= dt;
      if ((input.fire || input.pending) && cd <= 0 && rel <= 0 && ammo > 0 && player.rollT <= 0) {   // (pending = a click shorter than a frame)
        cd = RATE; input.pending = false; ammo--; showAmmo(); player.ch.upper('Pistol_Shoot'); shoot(); }
      if ((fxT -= dt) <= 0) { flash.setEnabled(false); tracer.setEnabled(false); }
      if (xh) { const px = Math.round(14 + coneNow() * 520); if (xh._px !== px) { xh._px = px; xh.style.width = xh.style.height = px + 'px'; } }
      if (stopT > 0 && (stopT -= dt) <= 0) scene.animationTimeScale = 1;
      pulseCd -= dt; meleeCd -= dt;
      const ready = pulseCd <= 0; if (chip._r !== ready) { chip._r = ready; chip.style.opacity = ready ? 1 : .35; const pb = document.querySelector('.tbtn.pulse'); if (pb) pb.style.opacity = ready ? 1 : .35; }
      if (input.touch && chip.textContent !== 'PULSE') chip.style.display = 'none';
      const busy = player.rollT > 0 || rel > 0 || player.mode !== 'walk' || player.kneelT > 0;
      if (input.pulse && pulseCd <= 0 && !busy) { pulseCd = 5; pulseT = .2; player.ch.upper('Spell_Simple_Shoot'); player.shotT = 0; if (player.ch.runner) player.ch.runner.glow = 1; }
      if (pulseT >= 0 && (pulseT -= dt) < 0) {           // the release frame: shockwave out of the gauntlet
        const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
        ring.position.copyFrom(player.pos.add(new Vector3(0, 1.25, 0)).addInPlace(f.scale(.8))); ring.rotation.set(Math.PI / 2, player.yaw, 0);
        ring.scaling.setAll(1); ring.material.alpha = .9; ring.setEnabled(true); ringT = .45;
        const hit = inFront(14, .82); for (const fo of hit) hurt(fo, 60); if (hit.length) hitStop(.08);
        SIGNAL.pulse.copyFrom(player.pos); SIGNAL.clock.y = 0;
        player.shake = Math.max(player.shake ?? 0, .35); player.kick += .03; player.recoilV = (player.recoilV ?? 0) + 4;
      }
      if (ringT > 0) { ringT -= dt; const k = 1 - ringT / .45; ring.scaling.setAll(1 + k * 16); ring.position.addInPlace(new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).scale(dt * 14)); ring.material.alpha = .9 * (1 - k); if (ringT <= 0) ring.setEnabled(false); }
      player.ch.gear?.update(dt);
      if (player.ch.runner && player.ch.runner.glow > 0 && pulseT < 0) player.ch.runner.glow -= dt * 1.2;
      if (input.melee && meleeCd <= 0 && !busy) {
        meleeCd = .5; meleeT = .13; combo ^= 1; player.ch.upper(combo ? 'Punch_Jab' : 'Punch_Cross'); player.shotT = 0;
        const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)); player.vx += f.x * 3.2; player.vz += f.z * 3.2;   // a short lunge
      }
      if (meleeT >= 0 && (meleeT -= dt) < 0) { const hit = inFront(2.4, .5); for (const fo of hit) hurt(fo, 50); if (hit.length) { hitStop(.07); player.shake = Math.max(player.shake ?? 0, .25); } }
      if (puff.isEnabled()) { puff.scaling.scaleInPlace(1 + dt * 4); if (puff.scaling.x > 2.2) puff.setEnabled(false); }
      if ((markT -= dt) <= 0) mark.className = '';
      for (const f of foes) {
        if (f.dead) { if ((f.dead -= dt) <= 0) spawn(f, 44 + Math.random() * 6); f.ch.update(dt); continue; }
        if (f.hitT > 0) { f.hitT -= dt; if (f.hitT <= 0) f.ch.clearFull(); }
        else { f.z += f.dir * 1.3 * dt; if (f.z > 46 || f.z < -6) f.dir *= -1; }
        const az = OZ + f.z, gy = world.groundAt(f.x, az); f.ch.root.position.set(f.x, gy, az); f.ch.root.rotation.y = f.dir > 0 ? 0 : Math.PI;   // (model faces +z)
        f.body.position.set(f.x, gy + .78, az); f.head.position.set(f.x, gy + 1.62, az);
        f.ch.update(dt);
      }
    } };
}
