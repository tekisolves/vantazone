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

  let cd = 0, kills = 0, fxT = 0, markT = 0, ammo = MAG, rel = 0;
  const ammoEl = hud.querySelector('#ammo'), showAmmo = () => ammoEl && (ammoEl.textContent = rel > 0 ? 'RELOADING' : ammo + ' / ' + MAG);
  const kc = hud.querySelector('#kills'), mark = hud.querySelector('#mark');
  function shoot() {
    const cam = player.cam, ray = cam.getForwardRay(RANGE);
    const hit = scene.pickWithRay(ray, m => m.isPickable && m.isEnabled() && m.name !== 'sky' && !m.name.startsWith('pcam'));
    // muzzle: in front of the right hand, roughly where the pistol is
    const f = new Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), r = new Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const muzzle = player.pos.add(new Vector3(0, 1.35, 0)).addInPlace(f.scale(.75)).addInPlace(r.scale(.18));
    const end = hit && hit.hit ? hit.pickedPoint : ray.origin.add(ray.direction.scale(RANGE));
    flash.position.copyFrom(muzzle); flash.setEnabled(true);
    const d = end.subtract(muzzle), len = d.length();
    tracer.position.copyFrom(muzzle.add(d.scale(.5))); tracer.scaling.z = len; tracer.lookAt(end); tracer.setEnabled(true); fxT = .05;
    player.kick += .018;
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
      if ((input.reload && ammo < MAG && rel <= 0) || (ammo <= 0 && rel <= 0)) { rel = RELOAD; player.ch.upper('Pistol_Reload'); showAmmo(); }
      if (rel > 0 && (rel -= dt) <= 0) { ammo = MAG; showAmmo(); }
      cd -= dt;
      if ((input.fire || input.pending) && cd <= 0 && rel <= 0 && ammo > 0 && player.rollT <= 0) {   // (pending = a click shorter than a frame)
        cd = RATE; input.pending = false; ammo--; showAmmo(); player.ch.upper('Pistol_Shoot'); shoot(); }
      if ((fxT -= dt) <= 0) { flash.setEnabled(false); tracer.setEnabled(false); }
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
