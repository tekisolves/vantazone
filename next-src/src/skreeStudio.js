// SKREE'S VIEWING PAGE (next/?skree): turn him round, play his moves, wake his power. The Runner stands beside him for scale.
// It only shows him. Nothing in Explore or the campaign loads this file.
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { painterly, setPaintLite } from './style/painterly.js';
import { tryPacks } from './style/packs.js';
import { setupPost } from './style/post.js';
import { makeSky } from './world/sky.js';
import { loadCharKit } from './world/chars.js';
import { Hero } from './world/character.js';
import { loadSkree, SKREE } from './world/skree.js';

export async function skreeStudio(engine, tier) {
  setPaintLite(!!tier.phone); const scene = new Scene(engine); scene.clearColor = new Color4(.86, .78, .70, 1); scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 90; scene.fogEnd = 320; scene.skipPointerMovePicking = true; await tryPacks(scene, tier);
  const fill = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); fill.intensity = 1.15; fill.diffuse = new Color3(.78, .85, 1); fill.groundColor = new Color3(.50, .42, .32);   // (the same light as the campaign's island)
  const sun = new DirectionalLight('sun', new Vector3(.55, -.7, -.45), scene); sun.diffuse = new Color3(1, .88, .72); sun.intensity = 2.7; sun.position = new Vector3(-22, 28, 18);
  const sg = tier.shadows ? new ShadowGenerator(2048, sun) : null; if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .003; sg.normalBias = .02; }
  makeSky(scene, sun, tier);
  const cam = new ArcRotateCamera('cam', 1.0, 1.34, 19, new Vector3(0, 5, 0), scene); cam.attachControl(engine.getRenderingCanvas(), true); cam.lowerRadiusLimit = 4; cam.upperRadiusLimit = 60; cam.upperBetaLimit = 1.62; cam.minZ = .1; cam.maxZ = 1400; cam.fov = .8; cam.wheelDeltaPercentage = .01; cam.pinchDeltaPercentage = .01;
  const floor = CreateDisc('floor', { radius: 40, tessellation: 48 }, scene); floor.rotation.x = Math.PI / 2; floor.material = painterly(scene, 'yard', Color3.FromHexString('#8d8678')); floor.receiveShadows = true;
  const skree = await loadSkree(scene, tier); if (sg) sg.addShadowCaster(skree.hide, false);
  const kit = await loadCharKit(scene, '../assets/', tier), hero = new Hero(kit, { skin: 'dark' }); hero.root.position.set(4.6, 0, 5.2); hero.root.rotation.y = -1.0; hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop', 1); if (sg) for (const m of hero.meshes) sg.addShadowCaster(m, false);
  // the buttons: one per move, and his power
  const bar = document.createElement('div'); bar.id = 'skreebar'; bar.style.cssText = 'position:fixed;left:0;right:0;bottom:14px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;z-index:9;font:600 12px system-ui;letter-spacing:.06em';
  const btn = (label, go) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'padding:10px 14px;border:0;border-radius:4px;background:#17131acc;color:#ece7df;font:inherit'; b.onclick = go; bar.appendChild(b); };
  for (const n of ['Idle', 'Walk', 'Trot', 'Run', 'Sit', 'Flap', 'Roar']) btn(n.toUpperCase(), () => skree.play(n)); btn('POWER', () => skree.power = skree.power ? 0 : 1); document.body.appendChild(bar);
  scene.onBeforeRenderObservable.add(() => { const dt = Math.min(.05, engine.getDeltaTime() / 1000); skree.tick(dt); hero.update(dt); });
  setupPost(scene, cam, tier); scene.skree = skree; scene.studioHero = hero; return scene;
}
