// EXPLORE (M1): the first build's open map, rebuilt in Babylon. 518 m square: river valley, the forest in the
// north-west, Relay Hill, the twisted grove, the farm, solar field, wind turbines and the city plateau.
// This file only puts the parts together; land.js = the layout, terrain.js = the ground, nature.js = trees and rocks.
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { makeSky } from '../world/sky.js';
import { loadCharKit } from '../world/chars.js';
import { makeInput } from '../game/input.js';
import { makePlayer } from '../game/player.js';
import { makeCombat } from '../game/combat.js';
import { setupPost } from '../style/post.js';
import { buildTerrain } from './terrain.js';
import { buildNature } from './nature.js';
import { buildTown } from './town.js';
import { buildLandmarks } from './landmarks.js';
import { makeExploreHud } from './hud.js';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { painterly } from '../style/painterly.js';
import { T, SPAWN, heightM, EXW, WATER } from './land.js';

const ASSETS = '../assets/';
export async function explore(engine, tier) {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(.86, .78, .70, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogColor = new Color3(.80, .76, .74);
  scene.fogStart = tier.name === 'LOW' ? 50 : 90; scene.fogEnd = tier.name === 'LOW' ? 170 : 290;   // the haze hides the draw distance
  scene.skipPointerMovePicking = true;
  const hud = document.getElementById('hud2');

  // light: warm low sun + cool sky fill (golden-hour read, like the slice)
  const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
  sky.intensity = 1.5; sky.diffuse = new Color3(.80, .86, 1); sky.groundColor = new Color3(.45, .38, .30);
  const sun = new DirectionalLight('sun', new Vector3(.55, -.7, .35), scene);
  sun.diffuse = new Color3(1, .86, .69); sun.intensity = 3.0;
  // shadows only in a 70 m box that follows you (the whole map at once would be blurry and slow)
  sun.autoUpdateExtends = false; sun.shadowFrustumSize = 70; sun.shadowMinZ = 1; sun.shadowMaxZ = 160;
  const sg = tier.shadows ? new ShadowGenerator(tier.name === 'HIGH' ? 2048 : 1024, sun) : null;
  if (sg) { sg.usePercentageCloserFiltering = tier.name !== 'LOW'; sg.bias = .002; sg.normalBias = .02; }
  const cast = m => { if (sg) sg.addShadowCaster(m, false); };

  const land = buildTerrain(scene, tier);
  const world = { sun, sg, cols: [], groundAt: heightM, cast };
  const town = await buildTown(scene, world);
  const nature = await buildNature(scene, tier, world);
  const marks = buildLandmarks(scene, world);
  if (sg) for (const m of scene.meshes) if (m.thinInstanceCount !== undefined && m.name !== 'water' && !m.name.startsWith('land_') && m.getTotalVertices() && m.name !== 'sky') sg.addShadowCaster(m, false);
  makeSky(scene, sun);

  const kit = await loadCharKit(scene, ASSETS);
  const hero = kit.make('STREET', { idle: 'Pistol_Idle_Loop', skin: new URLSearchParams(location.search).get('skin') === 'dark' ? 'dark' : 'light' });   // ?skin=dark for the darker skin tone (a menu option later)
  for (const m of hero.meshes) cast(m);
  const input = makeInput(engine.getRenderingCanvas(), hud);
  const sx = SPAWN.x * T, sz = SPAWN.y * T;
  const player = makePlayer(scene, world, hero, input, { start: { x: sx, y: heightM(sx, sz), z: sz }, yaw: -Math.PI / 2, traversal: true, inWater: (x, z) => world.groundAt(x, z) < WATER - .25 });   // facing west, down the road
  player.cam.maxZ = 700;
  // a HALCYON patrol on the road west of the gate (proper outposts come later in M1)
  const combat = makeCombat(scene, world, kit, player, input, hud, { origin: { x: 96 * T, z: 52 * T - 20 } });
  for (const f of combat.foes) for (const m of f.ch.meshes) cast(m);
  setupPost(scene, player.cam, tier);
  // the glider: a painted canopy over the hero, shown while gliding
  const glider = CreateBox('glider', { width: 3.4, height: .08, depth: 1.3 }, scene); glider.material = painterly(scene, 'glider', Color3.FromHexString('#e8743b'));
  glider.parent = hero.root; glider.position.set(0, 3.1, .2); glider.rotation.x = -.12; glider.isPickable = false; glider.setEnabled(false); cast(glider);
  const hud2 = makeExploreHud(marks.beacons, player);

  const edge = 4 * T, far = EXW * T - edge;
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(.05, engine.getDeltaTime() / 1000);
    player.update(dt); combat.update(dt);
    player.pos.x = Math.max(edge, Math.min(far, player.pos.x)); player.pos.z = Math.max(edge, Math.min(far, player.pos.z));   // map edge
    nature.update(dt, player.pos, player.yaw); marks.update(dt); hud2.update(dt); glider.setEnabled(player.mode === 'glide');
    sun.position.set(player.pos.x - 55, player.pos.y + 70, player.pos.z - 35);   // the shadow box follows you
    sun.setDirectionToTarget(player.pos);
    sun.direction.set(.55, -.7, .35);
  });
  return Object.assign(scene, { player, combat, input, nature, land, town, marks, hud: hud2, worldCols: world.cols, worldGround: (x, z) => world.groundAt(x, z) });   // (worldCols / worldGround: for tests)
}
