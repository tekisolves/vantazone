// HERO GEAR + MOTION FX (0.15)
//  - the PISTOL (world/gun.js), parented to the right hand bone so every clip carries it. It can TWIRL (a two-turn spin
//    by the trigger guard) on reloads.
//  - AFTERIMAGE SMEARS for the flash step: three ribbons (head, chest, hips) that stretch behind the body while it
//    dashes and fade out after: the anime speed-smear, made of one cheap trail mesh each (Babylon TrailMesh).
//  - SLIDE SPARKS: a short ember ribbon from the dragging hand while sliding.
// Everything is off (not drawn) when unused. Cost while on: 4 small dynamic meshes.
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { makeGun } from './gun.js';

export async function makeGear(scene, ch) {
  const node = n => ch.nodes[n + '_' + ch.tag];
  // ---- pistol (0.40: our own painted model, see world/gun.js)
  // 0.71: two guns, one in the hand. Everything that asks `gear` for the gun gets the one he is using; use('rifle') changes it
  const guns = { pistol: await makeGun(scene, node('hand_r'), 'pistol'), rifle: await makeGun(scene, node('hand_r'), 'rifle') }; let gun = guns.pistol;
  let twirlT = 0;

  // ---- smears and sparks
  const mat = (hex, a) => { const m = new StandardMaterial('fx' + hex, scene); m.emissiveColor = Color3.FromHexString(hex); m.disableLighting = true; m.alpha = a; m.backFaceCulling = false; return m; };
  const smearMat = mat('#5ff2d8', .3), sparkMat = mat('#ff9a3c', .85);
  const trail = (gen, d, len, m) => { const t = new TrailMesh('trail', gen, scene, { diameter: d, length: len, autoStart: false }); t.material = m; t.isPickable = false; t.setEnabled(false); return t; };
  const smears = [['Head', .32], ['spine_03', .55], ['pelvis', .45]].map(([b, d]) => trail(node(b), d, 10, smearMat));
  const spark = trail(node('hand_l'), .06, 14, sparkMat);
  let smearT = 0, sparkOn = false, sparkT = 0, held = 0;
  function show(t, on) { if (on) { t.reset(); t.setEnabled(true); t.start(); } else t.stop(); }

  return {
    guns, get cur() { return gun; }, get name() { return gun.name; }, get reload() { return gun.reload; }, set reload(r) { gun.reload = r; }, leftHand: (r, o) => gun.leftHand(r, o), reloadAt: (k, e) => gun.reloadAt(k, e),
    use(n) { if (guns[n]) { gun.reload = null; gun = guns[n]; this.fresh(); } }, fresh() { if (ch.limbs) { ch.limbs.grip = null; ch.limbs.support = null; ch.limbs.supportPending = false; } ch.style?.recal?.(); },   // (a new gun or a new part: the hands feel it out again)
    twirl() { twirlT = .5; },
    dash(on) { if (on) { smearMat.alpha = .3; for (const t of smears) show(t, true); smearT = 0; held = 0; } else { for (const t of smears) t.stop(); smearT = .25; } },
    // 0.46 the Rush: after the blink the afterimage fades out; k = how much he is rushing
    // (from the play camera the ribbons trail straight back at you and hide the road: after the blink they fade out completely and
    //  stop; the streak, the arcs and the speed lines carry the Rush)
    rush(k, dt) { if (smearT > 0 || k < .01) return; held += dt; smearMat.alpha = .3 * Math.max(0, 1 - held / .25); if (held > .25 && smears[0].isEnabled()) for (const t of smears) { t.stop(); t.setEnabled(false); } },
    sparks(on) { if (on === sparkOn) return; sparkOn = on; if (on) { sparkMat.alpha = .85; show(spark, true); sparkT = 0; } else { spark.stop(); sparkT = .2; } },
    fire() { gun.fire(); }, lock(on) { gun.lock(on); },   // the slide: kicks back per shot, stays open when empty
    update(dt) {
      guns.pistol.update(dt); guns.rifle.update(dt);
      // twirl: two full turns around the trigger guard, fast then easing into the grip (ease-out)
      if (twirlT > 0) { twirlT = Math.max(0, twirlT - dt); const k = 1 - twirlT / .5; guns.pistol.spin.rotation.x = -Math.PI * 4 * (1 - Math.pow(1 - k, 3)); }
      else guns.pistol.spin.rotation.x = 0;
      if (smearT > 0) { smearT -= dt; smearMat.alpha = .3 * Math.max(0, smearT / .25); if (smearT <= 0) for (const t of smears) t.setEnabled(false); }
      if (sparkT > 0) { sparkT -= dt; sparkMat.alpha = .85 * Math.max(0, sparkT / .2); if (sparkT <= 0) spark.setEnabled(false); }
    },
    get gun() { return gun.root; }, get muzzle() { return gun.muzzle; }, get hold() { return gun.hold; },
  };
}
