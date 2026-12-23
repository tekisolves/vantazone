// A one-file viewer for Skree (to look at him outside the game). Same model, light and ink as the game: it uses the game's own modules.
// Build: npx vite build --config tools/beast/card/vite.config.js   ->  tools/beast/card/dist/index.html
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { painterly } from '../../../src/style/painterly.js';
import { toon } from '../../../src/style/toon.js';
import { CAPS } from '../../../src/style/caps.js';
import { setupPost } from '../../../src/style/post.js';
import { makeSky } from '../../../src/world/sky.js';
import { loadSkree } from '../../../src/world/skree.js';
const $ = id => document.getElementById(id), phone = matchMedia('(pointer:coarse)').matches;
async function go() {
  const engine = new Engine($('c'), true, { stencil: true }), tier = phone ? { name: 'LOW', phone: true, shadows: false } : { name: 'MID', phone: false, shadows: true };
  CAPS.lowp = !engine.getCaps().highPrecisionShaderSupported; engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, phone ? 1.4 : 1.6));
  const scene = new Scene(engine); scene.clearColor = new Color4(.86, .78, .70, 1); scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 90; scene.fogEnd = 320;
  const fill = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); fill.intensity = 1.15; fill.diffuse = new Color3(.78, .85, 1); fill.groundColor = new Color3(.50, .42, .32);
  const sun = new DirectionalLight('sun', new Vector3(.55, -.7, -.45), scene); sun.diffuse = new Color3(1, .88, .72); sun.intensity = 2.7; sun.position = new Vector3(-22, 28, 18); makeSky(scene, sun, tier);
  const cam = new ArcRotateCamera('cam', .85, 1.42, innerWidth < innerHeight ? 36 : 28, new Vector3(0, 5, 0), scene); cam.attachControl($('c'), true); cam.lowerRadiusLimit = 5; cam.upperRadiusLimit = 60; cam.upperBetaLimit = 1.6; cam.minZ = .1; cam.maxZ = 1400; cam.fov = .8; cam.wheelDeltaPercentage = cam.pinchDeltaPercentage = .01; cam.panningSensibility = 0;
  const floor = CreateDisc('floor', { radius: 40, tessellation: 48 }, scene); floor.rotation.x = Math.PI / 2; floor.material = painterly(scene, 'yard', Color3.FromHexString('#8d8678')); floor.receiveShadows = true;
  const bytes = Uint8Array.from(atob($('glb').textContent.trim()), c => c.charCodeAt(0)), skree = await loadSkree(scene, tier, bytes);
  if (tier.shadows) { const sg = new ShadowGenerator(2048, sun); sg.usePercentageCloserFiltering = true; sg.bias = .003; sg.normalBias = .02; sg.addShadowCaster(skree.hide, false); }
  // someone 1.8 m tall, for scale
  const cloth = painterly(scene, 'man', Color3.FromHexString('#2b2628')), red = painterly(scene, 'scarf', Color3.FromHexString('#9b1f2b')), part = (h, r, x, y, m) => { const c = CreateCapsule('man', { height: h, radius: r, tessellation: 10 }, scene); c.position.set(4.6 + x, y, 5.2); c.material = m; };
  part(.9, .09, -.1, .45, cloth); part(.9, .09, .1, .45, cloth); part(.75, .19, 0, 1.12, cloth); part(.26, .11, 0, 1.67, cloth); part(.2, .13, 0, 1.47, red);
  setupPost(scene, cam, tier);
  const pick = b => { for (const x of document.querySelectorAll('#moves button')) x.setAttribute('aria-pressed', x === b); skree.play(b.dataset.m); };
  for (const b of document.querySelectorAll('#moves button')) b.onclick = () => pick(b);
  $('power').onclick = e => { skree.power = skree.power ? 0 : 1; e.currentTarget.setAttribute('aria-pressed', !!skree.power); };
  engine.runRenderLoop(() => { skree.tick(Math.min(.05, engine.getDeltaTime() / 1000)); scene.render(); }); addEventListener('resize', () => engine.resize()); $('wait').remove(); window.READY = { scene, skree, engine };
}
go().catch(e => { $('wait').textContent = 'Skree could not load: ' + e.message; });
