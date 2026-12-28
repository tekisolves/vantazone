// THE RUNNER v5's PAGE: look at him from every side. loader.js brings the files; this file is the scene, the camera and the buttons.
// Build: npx vite build --config tools/runner5/card/vite.config.js  ->  tools/runner5/card/dist
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF/2.0/glTFLoader';
import '@babylonjs/loaders/glTF/glTFFileLoader';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { Layer } from '@babylonjs/core/Layers/layer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import '@babylonjs/core/Animations/animatable';
import { painted, outline, PAINT } from '../../../src/style/painted.js';

const canvas = document.getElementById('c'), engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: true }), scene = new Scene(engine);
scene.useRightHandedSystem = true; scene.clearColor = new Color4(.2, .22, .26, 1); scene.skipPointerMovePicking = true;
const DPR = Math.min(devicePixelRatio || 1, 2); let sharp = DPR; engine.setHardwareScalingLevel(1 / sharp);
const cam = new ArcRotateCamera('cam', Math.PI / 2, 1.45, 3.4, new Vector3(0, .98, 0), scene); cam.minZ = .05; cam.maxZ = 60; cam.fov = .5; cam.lowerBetaLimit = .5; cam.upperBetaLimit = 1.62; cam.wheelDeltaPercentage = .01; cam.pinchDeltaPercentage = .004; cam.panningSensibility = 0; cam.inertia = .88; cam.angularSensibilityX = cam.angularSensibilityY = 520;
cam.attachControl(canvas, true);

// the place: a painted dusk, quiet so that he is what you look at
const S = 1024, paper = new DynamicTexture('sky', { width: S, height: S }, scene, false), g = paper.getContext(); {
  const sky = g.createLinearGradient(0, 0, 0, S); for (const [k, c] of [[0, '#39424f'], [.42, '#6d7680'], [.62, '#a39a93'], [.72, '#b3a196'], [.74, '#5a5b62'], [1, '#3a3c44']]) sky.addColorStop(k, c); g.fillStyle = sky; g.fillRect(0, 0, S, S);
  const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7);
  const sun = g.createRadialGradient(690, 470, 0, 690, 470, 88); sun.addColorStop(0, 'rgba(158,52,48,.95)'); sun.addColorStop(.93, 'rgba(150,48,46,.9)'); sun.addColorStop(1, 'rgba(150,48,46,0)'); g.fillStyle = sun; g.fillRect(580, 360, 220, 220);
  for (let L = 0; L < 4; L++) { const y = 610 + L * 40, tone = [[128, 126, 130], [104, 105, 113], [80, 83, 93], [58, 61, 71]][L]; g.beginPath(); g.moveTo(0, S); for (let x = 0; x <= S; x += 8) g.lineTo(x, y - 70 * (1 - L * .16) * Math.abs(Math.sin(x * .0052 + L * 2.1) * Math.sin(x * .0023 + L)) - 9 * Math.sin(x * .031 + L * 5) - rnd() * 4); g.lineTo(S, S); const m = g.createLinearGradient(0, y - 80, 0, y + 90); m.addColorStop(0, `rgba(${tone},.95)`); m.addColorStop(1, `rgba(${tone.map(v => v + 34)},.55)`); g.fillStyle = m; g.fill(); }
  const low = g.createLinearGradient(0, 700, 0, S); low.addColorStop(0, 'rgba(66,67,75,0)'); low.addColorStop(.3, 'rgba(66,67,75,.95)'); low.addColorStop(1, '#383a42'); g.fillStyle = low; g.fillRect(0, 690, S, S);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,250,240' : '20,22,30'},${rnd() * .035})`; const w = 20 + rnd() * 90; g.fillRect(rnd() * S, rnd() * S, w, 1 + rnd() * 3); }        // dry brush
  paper.update(); }
const back = new Layer('back', null, scene, true); back.texture = paper; const fit = () => { const a = innerWidth / innerHeight; paper.uScale = Math.min(1, a); paper.uOffset = (1 - paper.uScale) * .62; paper.vScale = Math.min(1, 1 / a); paper.vOffset = (1 - paper.vScale) * .42; }; fit(); addEventListener('resize', fit);
const floorPic = new DynamicTexture('floor', 512, scene, false), f = floorPic.getContext(); { f.clearRect(0, 0, 512, 512); const r = f.createRadialGradient(256, 256, 0, 256, 256, 256); r.addColorStop(0, 'rgba(8,9,13,.86)'); r.addColorStop(.18, 'rgba(8,9,13,.62)'); r.addColorStop(.55, 'rgba(10,11,16,.16)'); r.addColorStop(1, 'rgba(10,11,16,0)'); f.fillStyle = r; f.fillRect(0, 0, 512, 512); floorPic.hasAlpha = true; floorPic.update(); }
const floor = CreateGround('floor', { width: 1.9, height: 1.9 }, scene), fm = new StandardMaterial('floor', scene); fm.diffuseTexture = floorPic; fm.useAlphaFromDiffuseTexture = true; fm.disableLighting = true; fm.emissiveColor = new Color3(.03, .03, .045); fm.specularColor = new Color3(0, 0, 0); floor.material = fm; floor.position.y = .002;

const sun = new DirectionalLight('sun', PAINT.key.scale(-1), scene); sun.position = PAINT.key.scale(4); sun.intensity = 1; sun.autoUpdateExtends = false; sun.orthoLeft = -1.15; sun.orthoRight = 1.15; sun.orthoTop = 2.0; sun.orthoBottom = -1.2; sun.shadowMinZ = .5; sun.shadowMaxZ = 7;
const shade = new ShadowGenerator(1024, sun); shade.usePercentageCloserFiltering = true; shade.filteringQuality = ShadowGenerator.QUALITY_MEDIUM; shade.bias = .0022; shade.normalBias = .012;

const url = (n, t) => URL.createObjectURL(new Blob([window.VZraw(n)], { type: t }));
const pic = (n, wrap) => { const t = new Texture(url(n, 'image/webp'), scene, false, false, Texture.TRILINEAR_SAMPLINGMODE); t.anisotropicFilteringLevel = 8; if (!wrap) t.wrapU = t.wrapV = 0; return t; };
const him = {}; let clips = {}, clip = null;
(async () => {
  const box = await LoadAssetContainerAsync(url('runner5.glb', 'model/gltf-binary'), scene, { pluginExtension: '.glb' }); box.addAllToScene();
  for (const m of box.meshes) if (m.getTotalVertices()) him[m.name.replace(/_primitive.*/, '')] = m;
  for (const a of box.animationGroups) { a.stop(); clips[a.name] = a; }
  const cloth = painted(scene, 'cloth', { color: pic('o_color.webp'), normal: pic('o_normal.webp'), mix: pic('o_mix.webp'), skin: 1, lining: 1 });
  const skin = painted(scene, 'skin', { color: pic('h_color.webp'), normal: pic('h_normal.webp'), mix: pic('h_mix.webp'), skin: 1 });
  const hair = painted(scene, 'hair', { color: pic('l_color.webp', 1), normal: pic('l_normal.webp', 1), mix: pic('l_mix.webp', 1) });
  const glass = painted(scene, 'glass', { color: cloth.diffuseTexture, normal: cloth.bumpTexture, mix: pic('o_mix.webp') });
  for (const m of [cloth, skin, hair, glass]) { m.backFaceCulling = false; m.twoSidedLighting = true; }
  him.outfit.material = cloth; him.shades.material = glass; him.head.material = skin; him.locs.material = hair;
  for (const [k, w] of [['outfit', .0019], ['head', .0011], ['locs', .0009], ['shades', .0007]]) { const m = him[k]; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; shade.addShadowCaster(m, false); outline(m, w); }
  him.shades.setEnabled(false); go('stand', true);
  await scene.whenReadyAsync(); window.VZN = { ready: true, scene, engine, cam, him, clips, go, PAINT }; document.getElementById('load').remove(); document.getElementById('ui').hidden = false;
})().catch(window.VZstuck);

// what the buttons do: [turn (degrees, 0 = his face), tilt, how far, look at x y z, clip]
const VIEWS = { stand: [16, 86, 4.5, 0, .90, 0, 'idle'], face: [-10, 84, 1.3, 0, 1.70, .04, 'idle'], hands: [-38, 80, 1.3, -.31, .95, .06, 'idle'], shoes: [38, 78, 1.65, 0, .19, .02, 'idle'], back: [168, 84, 4.5, 0, .90, 0, 'idle'], walk: [34, 84, 4.7, 0, .88, 0, 'walk'], run: [58, 84, 5.0, 0, .88, 0, 'run'] };
let aim = null, view = 'stand';
function go(v, cut) { view = v; const [a, b, r, x, y, z, c] = VIEWS[v], tall = Math.max(1, .62 / Math.max(.3, innerWidth / innerHeight)), near = ['face', 'hands', 'shoes'].includes(v); let al = Math.PI / 2 - a * Math.PI / 180; while (al - cam.alpha > Math.PI) al -= Math.PI * 2; while (al - cam.alpha < -Math.PI) al += Math.PI * 2;
  const wide = !near && innerWidth > innerHeight; aim = { a: al, b: b * Math.PI / 180, r: r * (near ? Math.max(1, tall * .72) : tall) * (wide ? 1.14 : 1), t: new Vector3(x, y - (wide ? .12 : 0), z) }; if (cut) { cam.target.copyFrom(aim.t); cam.alpha = aim.a; cam.beta = aim.b; cam.radius = aim.r; cam.inertialAlphaOffset = cam.inertialBetaOffset = cam.inertialRadiusOffset = 0; aim = null; }
  cam.lowerRadiusLimit = .5; cam.upperRadiusLimit = 9;
  if (clips[c] && clip !== c) { const from = clips[clip], to = clips[c]; to.start(true, 1, to.from, to.to); if (from) { to.setWeightForAllAnimatables(0); mixing = { from, to, k: 0 }; } clip = c; }
  document.querySelectorAll('[data-v]').forEach(e => e.classList.toggle('on', e.dataset.v === v)); }
let mixing = null, want = 0;
canvas.addEventListener('pointerdown', () => { aim = null; });
document.querySelectorAll('[data-v]').forEach(e => e.onclick = () => go(e.dataset.v));
document.getElementById('sh').onclick = e => { const on = !him.shades.isEnabled(); him.shades.setEnabled(on); e.currentTarget.classList.toggle('on', on); };
document.getElementById('pw').onclick = e => { want = want ? 0 : 1; e.currentTarget.classList.toggle('on', !!want); };
let slow = 0, n = 0;
scene.onBeforeRenderObservable.add(() => { const dt = Math.min(.05, engine.getDeltaTime() / 1000), e = 1 - Math.exp(-dt * 5.5); PAINT.t += dt * (1 + PAINT.power * .8); PAINT.power += (want - PAINT.power) * (1 - Math.exp(-dt * 4));
  if (aim) { cam.alpha += (aim.a - cam.alpha) * e; cam.beta += (aim.b - cam.beta) * e; cam.radius += (aim.r - cam.radius) * e; cam.target.addInPlace(aim.t.subtract(cam.target).scaleInPlace(e)); if (Math.abs(aim.r - cam.radius) + Math.abs(aim.a - cam.alpha) < .002) aim = null; }
  if (mixing) { mixing.k = Math.min(1, mixing.k + dt / .35); const k = mixing.k * mixing.k * (3 - 2 * mixing.k); mixing.to.setWeightForAllAnimatables(k); mixing.from.setWeightForAllAnimatables(1 - k); if (mixing.k === 1) { mixing.from.stop(); mixing = null; } }
  if (window.VZN && !window.VZstill && ++n > 40) { slow = slow * .95 + engine.getDeltaTime() * .05; if (slow > 30 && sharp > 1) { sharp = Math.max(1, sharp - .25); engine.setHardwareScalingLevel(1 / sharp); slow = 0; n = 0; } } });      // a slow phone draws fewer pixels, never fewer details on him
engine.runRenderLoop(() => { if (!window.VZstill) scene.render(); });
addEventListener('resize', () => { engine.resize(); if (!aim) go(view); });
