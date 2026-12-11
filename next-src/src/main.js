// VANTA ZONE NEXT: entry point. Makes the Babylon engine, picks a quality tier, runs the frame loop.
// Only the parts of Babylon we import get bundled (tree-shaking), which keeps the download small for phones.
import { Engine } from '@babylonjs/core/Engines/engine';
import { pickTier, adaptiveResolution } from './quality.js';
import { testScene } from './testScene.js';
import { lookScene } from './lookScene.js';

export const VERSION = '0.2.0';
const canvas = document.getElementById('c');
const tier = pickTier();
const engine = new Engine(canvas, tier.antialias, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', disableWebGL2Support: false }, false);
const res = adaptiveResolution(engine, tier);
// step 2: the look test street (?test shows step 1's plain test scene)
const scene = new URLSearchParams(location.search).has('test') ? testScene(engine, tier) : await lookScene(engine, tier);
const hud = document.getElementById('hud');
window.VZN = { engine, scene, tier, VERSION };                        // handle for tests and debugging

let hudT = 0;
engine.runRenderLoop(() => {
  const dt = engine.getDeltaTime() / 1000;
  const scale = res(dt);
  scene.render();
  if ((hudT += dt) > .5) {                                            // HUD text twice a second (DOM writes are not free)
    hudT = 0;
    hud.textContent = `NEXT ${VERSION} · ${tier.name} · ${engine.getFps().toFixed(0)} FPS · ${(100 / scale).toFixed(0)}% RES · WEBGL${engine.webGLVersion}`;
  }
});
addEventListener('resize', () => engine.resize());
scene.executeWhenReady(() => { VZN.ready = true; const l = document.getElementById('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 450); });
