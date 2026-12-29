// VANTA ZONE NEXT: entry point. Makes the Babylon engine, picks a quality tier, runs the frame loop.
// Only the parts of Babylon we import get bundled (tree-shaking), which keeps the download small for phones.
import { Engine } from '@babylonjs/core/Engines/engine';
import { installSafety, safeFrame, report, SAFE } from './safety.js';
installSafety();   // 0.48 FIRST: every frame callback gets its own safety net (safety.js), before anything registers one
import { installIdentity } from './style/identity.js';
installIdentity();   // fonts + colour tokens first, so the loading screen is already in the game's own type
import { pickTier, adaptiveResolution } from './quality.js';
import { makePace } from './pace.js';
import { CAPS, QV } from './style/caps.js';
import { testScene } from './testScene.js';
import { lookScene } from './lookScene.js';
import { slice } from './slice.js';
import { explore } from './explore/explore.js';
import { makePerfMeter } from './perfmeter.js';

export const VERSION = '0.122.0';
const canvas = document.getElementById('c');
const tier = pickTier();
const engine = new Engine(canvas, tier.antialias || tier.phone, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', disableWebGL2Support: false }, false);
const Q0 = new URLSearchParams(location.search), pace = makePace(engine, tier), res = adaptiveResolution(engine, tier, pace);
// 0.50 does this chip do high-precision maths in pixel shaders? (style/caps.js) Must be known before any material is made
CAPS.lowp = Q0.has('lowp') || !engine.getCaps().highPrecisionShaderSupported;   // (?lowp forces it, for tests)
// step 3: the playable slice. ?look = step 2's look test, ?test = step 1's plain scene
const Q = new URLSearchParams(location.search);
for (const k of ['skree', 'hena']) if (globalThis.VZ_PAGE === k) Q.set(k, '');                    // (the packed page: src/pages.js)
const scene = Q.has('wardrobe') ? await (await import('./wardrobe.js')).wardrobe(engine, tier) : Q.has('street') || globalThis.VZ_PAGE === 'street' ? await (await import('./streetShow.js')).streetShow(engine, tier) : Q.has('runner') || globalThis.VZ_PAGE === 'runner' ? await (await import('./runnerShow.js')).runnerShow(engine, tier) : Q.has('test') ? testScene(engine, tier) : Q.has('look') ? await lookScene(engine, tier) : Q.get('ring') === 'duel' || Q.has('ring') && Q.has('foe') ? await (await import('./ring/ring.js')).ring(engine, tier) : Q.has('ring') ? await (await import('./ring/arena.js')).arena(engine, tier) : Q.has('skree') ? await (await import('./skreeShow.js')).skreeShow(engine, tier) : Q.has('hena') ? await (await import('./henaShow.js')).henaShow(engine, tier) : Q.has('campaign') ? await (await import('./campaign/campaign.js')).campaign(engine, tier) : Q.has('explore') ? await explore(engine, tier) : await slice(engine, tier);
if (!Q.has('wardrobe') && !Q.has('test') && !Q.has('look') && !Q.has('street') && globalThis.VZ_PAGE !== 'street' && !Q.has('skree') && !Q.has('hena')) document.getElementById('hud2').style.display = 'block'; else document.getElementById('hud2').style.display = 'none';
// (0.122 the pages without an options menu get a way home)
if (['street', 'runner', 'skree', 'hena'].some(k => Q.has(k)) && !globalThis.VZ_PAGE && !navigator.webdriver) (await import('./pages.js')).homeButton();
if (Q.has('skree') || Q.has('hena')) (await import('./pages.js')).backButton();
const hud = document.getElementById('hud');
const meter = makePerfMeter(engine, scene, tier, res);   // 0.80 ?perf: the on-screen meter (perfmeter.js)
window.VZN = { engine, scene, tier, VERSION, SAFE, CAPS, QV, res, meter, pace };                        // handle for tests and debugging

let hudT = 0;
engine.runRenderLoop(safeFrame(() => {   // (0.48: a frame that throws is skipped, never the end of the game)
  const dt = engine.getDeltaTime() / 1000;
  const scale = res(dt);
  meter.render(); meter.tick(dt);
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
// 0.50 SHADER WARM-UP. On the web every shader is compiled the first time it is used, which freezes the game for up to a few hundred ms
// each ("shader jank"); phones have no lasting shader cache to hide it. The first push, the first Rush streak, the first muzzle flash:
// each was a hitch. So while the loading screen is still up, every material on a mesh that is hidden right now is compiled for that mesh.
// (Capped at 6 s: a slow phone still gets into the game; anything left compiles when first used, as before.)
async function warmUp() {
  const jobs = []; if (Q0.has('nowarm')) return;   // (?nowarm: skip, for comparing)
  for (const m of scene.meshes) { const mat = m.material; if (!mat || !mat.forceCompilationAsync || (m.isEnabled() && m.isVisible)) continue;
    jobs.push(mat.forceCompilationAsync(m, { useInstances: !!m.hasInstances || !!m.hasThinInstances }).catch(() => {})); }
  await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 6000))]); VZN.warmed = jobs.length;
}
scene.executeWhenReady(async () => { await warmUp(); VZN.ready = true; const l = document.getElementById('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 450); });
