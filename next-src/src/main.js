// VANTA ZONE NEXT: entry point. Makes the Babylon engine, picks a quality tier, runs the frame loop.
// Only the parts of Babylon we import get bundled (tree-shaking), which keeps the download small for phones.
import { Engine } from '@babylonjs/core/Engines/engine';
import { installIdentity } from './style/identity.js';
installIdentity();   // fonts + colour tokens first, so the loading screen is already in the game's own type
import { pickTier, adaptiveResolution } from './quality.js';
import { testScene } from './testScene.js';
import { lookScene } from './lookScene.js';
import { slice } from './slice.js';
import { explore } from './explore/explore.js';

export const VERSION = '0.12.0';
const canvas = document.getElementById('c');
const tier = pickTier();
const engine = new Engine(canvas, tier.antialias || tier.phone, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', disableWebGL2Support: false }, false);
const res = adaptiveResolution(engine, tier);
// step 3: the playable slice. ?look = step 2's look test, ?test = step 1's plain scene
const Q = new URLSearchParams(location.search);
const scene = Q.has('test') ? testScene(engine, tier) : Q.has('look') ? await lookScene(engine, tier) : Q.has('explore') ? await explore(engine, tier) : await slice(engine, tier);
if (!Q.has('test') && !Q.has('look')) document.getElementById('hud2').style.display = 'block'; else document.getElementById('hud2').style.display = 'none';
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
