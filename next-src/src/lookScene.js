// STEP 2 LOOK TEST: one street in the new style, so the art bible can be judged on screen, not on paper.
// Uses art we already own (CC0): the Quaternius city kit (buildings, lamps, planters, trees in ../assets/world.glb),
// the hero body (../assets/char_m.glb) and its animations (../assets/anims.glb). No new downloads.
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Rendering/outlineRenderer';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { painterly } from './style/painterly.js';
import { setupPost } from './style/post.js';

const hex = h => Color3.FromHexString(h);
const ASSETS = '../assets/';
// colour schemes (art bible §4): hero = STREET scheme from the current game; enemy = HALCYON slate + one hostile accent
const HERO = ['#12151b', '#2b3850', '#17191d', '#bfb39a', '#16181c', '#e2dfd8', '#5b84b8', '#2a2c30', '#2b3850'];   // VANGUARD: navy hoodie, sand carrier
const FOE  = ['#1b1e23', '#3a414d', '#2e343e', '#23272e', '#1e2228', '#2a2622', '#e2552f', '#1e2228', '#4a525e'];

export async function lookScene(engine, tier) {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(.55, .66, .82, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 30; scene.fogEnd = 110; scene.fogColor = new Color3(.62, .68, .82);
  scene.skipPointerMovePicking = true;

  const cam = new ArcRotateCamera('cam', -1.85, 1.38, 4.6, new Vector3(.4, 1.35, 1.5), scene);   // over the shoulder
  cam.attachControl(engine.getRenderingCanvas(), true);
  cam.lowerRadiusLimit = 2.5; cam.upperRadiusLimit = 40; cam.upperBetaLimit = 1.5; cam.minZ = .05; cam.wheelPrecision = 40; cam.fov = .9;

  const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
  sky.diffuse = hex('#b9cdf0'); sky.groundColor = hex('#5e4c3e'); sky.intensity = .5;
  const sun = new DirectionalLight('sun', new Vector3(.6, -.75, .3), scene);   // late-afternoon sun, long shadows
  sun.position = new Vector3(-30, 45, -15); sun.diffuse = hex('#ffd9a8'); sun.intensity = 1.25;
  const sg = tier.shadows ? new ShadowGenerator(tier.name === 'HIGH' ? 2048 : 1024, sun) : null;
  if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .0015; sg.normalBias = .02; }
  const cast = m => sg && sg.addShadowCaster(m);

  // ground: asphalt, raised paved sidewalks, granite kerbs (dimensions in metres)
  const road = CreateGround('road', { width: 10, height: 120 }, scene); road.material = painterly(scene, 'asphalt', hex('#3f4045'), { stroke: .3 });
  for (const s of [-1, 1]) {
    const w = CreateBox('walk', { width: 5, height: .15, depth: 120 }, scene); w.position.set(s * 7.5, .075, 0); w.material = painterly(scene, 'pave', hex('#9c9486'));
    const k = CreateBox('kerb', { width: .25, height: .17, depth: 120 }, scene); k.position.set(s * 5.1, .085, 0); k.material = painterly(scene, 'kerb', hex('#b9b3a6'));
    w.receiveShadows = k.receiveShadows = true;
  }
  road.receiveShadows = true;
  const base = CreateGround('base', { width: 200, height: 200 }, scene); base.position.y = -.02; base.material = painterly(scene, 'yard', hex('#7d776c')); base.receiveShadows = true;   // everything stands on something
  const lines = CreateBox('line', { width: .15, height: .01, depth: 2.5 }, scene); lines.material = painterly(scene, 'paint', hex('#d8d2c2'));
  for (let z = -55; z < 55; z += 5) { const l = lines.createInstance('l'); l.position.set(0, .006, z); }

  // the city kit: bake each source mesh, scale it to a real size, then place cheap instances of it
  const kit = await LoadAssetContainerAsync(ASSETS + 'world.glb', scene);
  kit.addAllToScene();
  const SIZE = { bld_m: 15, bld_s: 9, lamp: 5, planter: .7, bollard: .9, tree3: 7, bush: 1.2, ac: 1 };   // target heights (m)
  const src = {};
  for (const m of kit.meshes) {
    if (!SIZE[m.name]) { if (m.getTotalVertices && m.getTotalVertices()) m.setEnabled(false); continue; }
    // measure the raw model (its own vertices), then each placed copy gets the scale that makes it SIZE metres tall
    const P = m.getVerticesData(VertexBuffer.PositionKind); let lo = 1e9, hi = -1e9;
    for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
    if (m.name.startsWith('tree') || m.name.startsWith('bush')) {   // leaves are stored white (the old game tinted them per tree): paint them
      const C = m.getVerticesData(VertexBuffer.ColorKind);
      if (C) { for (let v = 0; v < C.length; v += 4) if (C[v] > .7 && C[v + 1] > .7) { const k = C[v + 1]; C[v] = .30 * k; C[v + 1] = .47 * k; C[v + 2] = .22 * k; } m.setVerticesData(VertexBuffer.ColorKind, C, false, 4); }
    }
    m.material = painterly(scene, 'kit_' + m.name, null, { stroke: .14 }); m.receiveShadows = true; m.isVisible = false;   // (copies share these)
    src[m.name] = { m, s: SIZE[m.name] / (hi - lo), lo };
  }
  const put = (name, x, z, ry = 0, out = true) => {
    const k = src[name]; if (!k) return null; const i = k.m.createInstance(name);
    i.parent = null; i.scaling.setAll(k.s); i.position.set(x, -k.lo * k.s, z); i.rotation.y = ry;
    if (out) cast(i); return i;
  };
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {                 // buildings line both sides, facing the street
    const big = (i + (s > 0 ? 1 : 0)) % 2 == 0; put(big ? 'bld_m' : 'bld_s', s * 10.6, -45 + i * 18, s > 0 ? -Math.PI / 2 : Math.PI / 2);   // front edge on the back of the sidewalk
  }
  for (let z = -48; z < 50; z += 12) for (const s of [-1, 1]) {          // street furniture on the sidewalk
    put('lamp', s * 5.6, z, s > 0 ? Math.PI : 0); put('tree3', s * 8.4, z + 6); put('planter', s * 9.2, z + 2.5, 0, false);
  }
  for (const z of [-3, 0, 3]) put('bollard', -5.4, z + 9, 0, false);

  // characters: the hero (STREET scheme) and a HALCYON trooper, both idling
  const chars = await LoadAssetContainerAsync(ASSETS + 'char_m.glb', scene);
  const anims = await LoadAssetContainerAsync(ASSETS + 'anims.glb', scene);
  const charMat = painterly(scene, 'char', null, { stroke: .06 });   // (characters: calmer strokes, they're small on screen)
  function spawn(tag, pal, pos, ry, clip) {
    const inst = chars.instantiateModelsToScene(n => n + '_' + tag, false, { doNotInstantiate: true });
    const root = inst.rootNodes[0]; root.position.copyFrom(pos); root.rotationQuaternion = null; root.rotation.y = ry;
    for (const m of root.getChildMeshes()) {
      if (!m.getVerticesData) continue; m.makeGeometryUnique?.();
      const C = m.getVerticesData(VertexBuffer.ColorKind); if (!C) continue;
      // the body's vertex colours carry REGION (red channel) + SHADE (green), not colour: turn them into real colours
      const P = pal.map(hex), out = new Float32Array(C.length);
      for (let v = 0; v < C.length; v += 4) { const c = P[Math.round(C[v] * 255)] || P[1], sh = Math.min(1.15, C[v + 1]); out[v] = c.r * sh; out[v + 1] = c.g * sh; out[v + 2] = c.b * sh; out[v + 3] = 1; }
      m.setVerticesData(VertexBuffer.ColorKind, out, false, 4);
      m.material = charMat; m.renderOutline = true; m.outlineWidth = .007; m.outlineColor = hex('#14121a');   // inked silhouette
      cast(m); m.receiveShadows = true;
    }
    const nodes = {}; for (const n of root.getChildTransformNodes(false)) nodes[n.name] = n;
    const g = anims.animationGroups.find(a => a.name === clip);
    if (g) { const c = g.clone(clip + '_' + tag, t => nodes[t.name + '_' + tag] || t); c.start(true, 1, c.from, c.to); }
    return root;
  }
  for (const g of anims.animationGroups) g.stop();
  spawn('hero', HERO, new Vector3(0, 0, 0), Math.PI * .1, 'Pistol_Idle_Loop');
  spawn('foe', FOE, new Vector3(2.6, 0, 7), Math.PI * 1.15, 'Idle_Loop');

  setupPost(scene, cam, tier);
  return scene;
}
