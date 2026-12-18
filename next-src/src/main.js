// VANTA ZONE NEXT: entry point. Makes the Babylon engine, picks a quality tier, runs the frame loop.
// Only the parts of Babylon we import get bundled (tree-shaking), which keeps the download small for phones.
import { Engine } from '@babylonjs/core/Engines/engine';
import { installSafety, safeFrame, report, SAFE } from './safety.js';
installSafety();   // 0.48 FIRST: every frame callback gets its own safety net (safety.js), before anything registers one
import { installIdentity } from './style/identity.js';
installIdentity();   // fonts + colour tokens first, so the loading screen is already in the game's own type
import { pickTier, adaptiveResolution } from './quality.js';
import { testScene } from './testScene.js';
import { lookScene } from './lookScene.js';
import { slice } from './slice.js';
import { explore } from './explore/explore.js';

export const VERSION = '0.49.0';
const canvas = document.getElementById('c');
const tier = pickTier();
const engine = new Engine(canvas, tier.antialias || tier.phone, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', disableWebGL2Support: false }, false);
const res = adaptiveResolution(engine, tier);
// step 3: the playable slice. ?look = step 2's look test, ?test = step 1's plain scene
const Q = new URLSearchParams(location.search);
const scene = Q.has('test') ? testScene(engine, tier) : Q.has('look') ? await lookScene(engine, tier) : Q.has('explore') ? await explore(engine, tier) : await slice(engine, tier);
if (!Q.has('test') && !Q.has('look')) document.getElementById('hud2').style.display = 'block'; else document.getElementById('hud2').style.display = 'none';
const hud = document.getElementById('hud');
window.VZN = { engine, scene, tier, VERSION, SAFE };                        // handle for tests and debugging

let hudT = 0;
engine.runRenderLoop(safeFrame(() => {   // (0.48: a frame that throws is skipped, never the end of the game)
  const dt = engine.getDeltaTime() / 1000;
  const scale = res(dt);
  scene.render();
  if ((hudT += dt) > .5) {                                            // HUD text twice a second (DOM writes are not free)
    hudT = 0;
    hud.textContent = `NEXT ${VERSION} · ${tier.name} · ${engine.getFps().toFixed(0)} FPS · ${(100 / scale).toFixed(0)}% RES · WEBGL${engine.webGLVersion}`;
  }
}));
addEventListener('resize', () => engine.resize());
// 0.48 GRAPHICS RESET (phones drop the GPU context when memory runs short, or when the app comes back from the background).
// Babylon rebuilds every buffer, texture and shader by itself when the browser hands the context back (tested: tests/soak.py
// loses and restores it on purpose). Here: say so on screen while it's gone (the game holds still: no frames = no time passes),
// and if the browser never gives it back, offer one tap to reload instead of leaving a dead screen.
{ let note = null, giveUp = 0;
  const say = (html, tap) => { if (!note) { note = document.createElement('div'); note.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:98;background:rgba(8,10,14,.55);color:#e8edf2;font:600 13px/1.4 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;text-align:center'; document.body.appendChild(note); }
    note.innerHTML = html; note.style.display = 'flex'; note.onclick = tap ? () => location.reload() : null; note.style.cursor = tap ? 'pointer' : 'default'; };
  engine.onContextLostObservable.add(() => { report(new Error('graphics context lost'), 'gpuLost', false); say('Restoring graphics&hellip;');
    clearTimeout(giveUp); giveUp = setTimeout(() => say('Graphics stopped by the device<br><br><b>Tap to reload</b>', true), 8000); });
  engine.onContextRestoredObservable.add(() => { clearTimeout(giveUp); if (note) note.style.display = 'none'; });
}
scene.executeWhenReady(() => { VZN.ready = true; const l = document.getElementById('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 450); });
