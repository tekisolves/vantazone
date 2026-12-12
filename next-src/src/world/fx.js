// HERO GEAR + MOTION FX (0.15)
//  - the PISTOL: Kenney's Blaster Kit "blaster-a" (CC0), re-coloured to the Runner's gunmetal, parented to the right
//    hand bone so every clip carries it. It can TWIRL (a two-turn spin by the trigger guard) on reloads.
//  - AFTERIMAGE SMEARS for the flash step: three ribbons (head, chest, hips) that stretch behind the body while it
//    dashes and fade out after: the anime speed-smear, made of one cheap trail mesh each (Babylon TrailMesh).
//  - SLIDE SPARKS: a short ember ribbon from the dragging hand while sliding.
// Everything is off (not drawn) when unused. Cost while on: 4 small dynamic meshes.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import '@babylonjs/loaders/glTF';
import { painterly } from '../style/painterly.js';

// where the pistol sits in the right hand (hand-bone space), tuned by eye with tests/poses.py
export const GRIP = { pos: [0, .09, 0], rot: [-Math.PI / 2, 0, 0], scale: .3 };

export async function makeGear(scene, ch) {
  const node = n => ch.nodes[n + '_' + ch.tag];
  // ---- pistol
  const box = await LoadAssetContainerAsync('./pistol.glb', scene); box.addAllToScene();
  const grip = new TransformNode('grip', scene); grip.parent = node('hand_r');
  grip.position.set(...GRIP.pos); grip.rotation.set(...GRIP.rot);
  const spin = new TransformNode('gunspin', scene); spin.parent = grip;           // the twirl turns this
  const gunMat = painterly(scene, 'gun', Color3.FromHexString('#3a3f48'), { stroke: .1 });
  for (const m of box.meshes) { if (!m.getTotalVertices || !m.getTotalVertices()) continue;
    m.material = gunMat; m.isPickable = false; m.receiveShadows = true; m.renderOutline = true; m.outlineWidth = .004; m.outlineColor = Color3.FromHexString('#16131d'); }
  const root = box.meshes[0]; root.parent = spin; root.position.setAll(0); root.rotationQuaternion = null; root.rotation.setAll(0); root.scaling.setAll(GRIP.scale);
  let twirlT = 0;

  // ---- smears and sparks
  const mat = (hex, a) => { const m = new StandardMaterial('fx' + hex, scene); m.emissiveColor = Color3.FromHexString(hex); m.disableLighting = true; m.alpha = a; m.backFaceCulling = false; return m; };
  const smearMat = mat('#5ff2d8', .3), sparkMat = mat('#ff9a3c', .85);
  const trail = (gen, d, len, m) => { const t = new TrailMesh('trail', gen, scene, { diameter: d, length: len, autoStart: false }); t.material = m; t.isPickable = false; t.setEnabled(false); return t; };
  const smears = [['Head', .32], ['spine_03', .55], ['pelvis', .45]].map(([b, d]) => trail(node(b), d, 10, smearMat));
  const spark = trail(node('hand_l'), .06, 14, sparkMat);
  let smearT = 0, sparkOn = false, sparkT = 0;
  function show(t, on) { if (on) { t.reset(); t.setEnabled(true); t.start(); } else t.stop(); }

  return {
    twirl() { twirlT = .5; },
    dash(on) { if (on) { smearMat.alpha = .3; for (const t of smears) show(t, true); smearT = 0; } else { for (const t of smears) t.stop(); smearT = .25; } },
    sparks(on) { if (on === sparkOn) return; sparkOn = on; if (on) { sparkMat.alpha = .85; show(spark, true); sparkT = 0; } else { spark.stop(); sparkT = .2; } },
    update(dt) {
      // twirl: two full turns around the trigger guard, fast then easing into the grip (ease-out)
      if (twirlT > 0) { twirlT = Math.max(0, twirlT - dt); const k = 1 - twirlT / .5; spin.rotation.x = -Math.PI * 4 * (1 - Math.pow(1 - k, 3)); }
      else spin.rotation.x = 0;
      if (smearT > 0) { smearT -= dt; smearMat.alpha = .3 * Math.max(0, smearT / .25); if (smearT <= 0) for (const t of smears) t.setEnabled(false); }
      if (sparkT > 0) { sparkT -= dt; sparkMat.alpha = .85 * Math.max(0, sparkT / .2); if (sparkT <= 0) spark.setEnabled(false); }
    },
    gun: root,
  };
}
