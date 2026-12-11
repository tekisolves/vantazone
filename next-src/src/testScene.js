// STEP 1 TEST SCENE: proves the new stack runs (engine, lights, shadows, fog, camera, touch) before any art goes in.
// A slab of street, a few blocks, a stand-in for the hero. The real look comes in step 2 (art bible) and step 3 (first slice).
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';   // (registers shadows with the scene)
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';

const hex = h => Color3.FromHexString(h);
function mat(scene, name, h) { const m = new StandardMaterial(name, scene); m.diffuseColor = hex(h); m.specularColor = Color3.Black(); return m; }

export function testScene(engine, tier) {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(.62, .72, .84, 1);                  // sky (a gradient dome comes with the art pass)
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 40; scene.fogEnd = 120; scene.fogColor = new Color3(.62, .72, .84);
  scene.skipPointerMovePicking = true;                               // (no picking on every mouse move: free CPU)

  const cam = new ArcRotateCamera('cam', -Math.PI / 2.4, 1.15, 14, new Vector3(0, 1, 0), scene);
  cam.attachControl(engine.getRenderingCanvas(), true);
  cam.lowerRadiusLimit = 4; cam.upperRadiusLimit = 40; cam.upperBetaLimit = 1.45; cam.minZ = .1; cam.wheelPrecision = 30;

  const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);   // cool fill from the sky, warm bounce from the ground
  sky.diffuse = hex('#cfe0ff'); sky.groundColor = hex('#6b5a48'); sky.intensity = .55;
  const sun = new DirectionalLight('sun', new Vector3(-.5, -1, .35), scene);
  sun.position = new Vector3(20, 40, -14); sun.diffuse = hex('#ffe2b8'); sun.intensity = 1.6;

  const road = CreateGround('road', { width: 8, height: 60 }, scene); road.material = mat(scene, 'asphalt', '#4a4a4f');
  for (const s of [-1, 1]) {                                          // sidewalks either side, raised 15 cm
    const w = CreateBox('walk', { width: 3, height: .15, depth: 60 }, scene); w.position.set(s * 5.5, .075, 0); w.material = mat(scene, 'pave', '#b3ab9c');
  }
  const blocks = [];
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {             // buildings lining the street
    const h = 6 + (i * 7 + (s > 0 ? 3 : 0)) % 7;
    const b = CreateBox('bld', { width: 6, height: h, depth: 8 }, scene);
    b.position.set(s * 10, h / 2, -25 + i * 10); b.material = mat(scene, 'wall' + (i % 3), ['#a05a46', '#8a8f96', '#c2b59b'][i % 3]); blocks.push(b);
  }
  const hero = CreateCapsule('hero', { height: 1.8, radius: .32 }, scene); hero.position.y = .9; hero.material = mat(scene, 'hero', '#2b2f36');

  if (tier.shadows) {                                                 // one shadow map, only the things that matter cast
    const sg = new ShadowGenerator(1024, sun); sg.usePercentageCloserFiltering = true; sg.bias = .002;
    for (const m of [hero, ...blocks]) sg.addShadowCaster(m);
    road.receiveShadows = true;
  }
  scene.freezeMaterials?.();                                          // materials never change here: skip their per-frame checks
  return scene;
}
