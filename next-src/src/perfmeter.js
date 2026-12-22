// PERF METER (0.80): add ?perf to the link and a small panel shows, on the device itself, what the frame costs.
//   FPS       frames a second now, and the 1% LOW (the slowest frames of the last few seconds: what you FEEL as a stutter)
//   FRAME     the whole frame in milliseconds (16.7 = 60 fps, 33 = 30 fps), and the SCRIPT part of it (our own code + Babylon
//             sending work to the graphics chip). If FRAME is high but SCRIPT is low, the graphics chip is the slow part.
//   GPU       the graphics chip's own time, when the browser lets us measure it (many phones don't: then "n/a")
//   DRAWS     draw calls (each one is a separate job for the chip), TRIS triangles drawn
//   RES       how sharp the picture is (100% = full), HAZE how far the view reaches (100% = the art bible's normal), and the
//             quality director's state (quality.js): what it has given or taken, and why
// Tap the panel to copy a one-line report (to send back). It costs almost nothing: the text changes twice a second.
import { EngineInstrumentation } from '@babylonjs/core/Instrumentation/engineInstrumentation';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';

export function makePerfMeter(engine, scene, tier, director) {
  const on = new URLSearchParams(location.search).has('perf');
  const times = new Float32Array(240); let n = 0, scriptMs = 0;
  const stats = { fps: 0, low: 0, frame: 0, script: 0, gpu: null, draws: 0, tris: 0 };
  let inst = null; try { inst = new EngineInstrumentation(engine); inst.captureGPUFrameTime = true; } catch (e) { inst = null; }
  let si = null; try { si = new SceneInstrumentation(scene); } catch (e) { }
  let el = null, t = 0;
  if (on) {
    el = document.createElement('div'); el.id = 'vzperf';
    el.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:60;padding:7px 9px;background:rgba(11,10,16,.78);color:#e8edf2;font:600 10px/1.45 ui-monospace,monospace;letter-spacing:.03em;border:1px solid rgba(111,242,222,.35);border-radius:4px;white-space:pre;pointer-events:auto';
    el.onclick = () => { navigator.clipboard?.writeText(report()).catch(() => {}); el.style.borderColor = '#6ff2de'; setTimeout(() => { el.style.borderColor = 'rgba(111,242,222,.35)'; }, 300); };
    document.body.appendChild(el);
  }
  const gpuName = (() => { try { const g = engine._gl, x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)).replace(/\(.*?\)|ANGLE|Direct3D11|vs_\S+|ps_\S+/g, '').trim().slice(0, 34); } catch (e) { return '?'; } })();
  function report() { const d = director?.state || {}; return `VANTA ZONE ${window.VZN?.VERSION} ${tier.name} ${gpuName} | ${stats.fps} fps (1% low ${stats.low}) | frame ${stats.frame} ms, script ${stats.script} ms, gpu ${stats.gpu ?? 'n/a'} | ${stats.draws} draws, ${stats.tris}k tris | pace ${window.VZN?.pace?.on ? Math.round(window.VZN.pace.real) + '/' + window.VZN.pace.hz + 'Hz' : 'free'} | res ${d.res}% haze ${d.haze}% ${d.note || ''}`; }
  return {
    stats, report,
    // wrap the render: the script time is measured around it
    render() { const a = performance.now(); scene.render(); scriptMs += (performance.now() - a - scriptMs) * .1; },
    tick(dt) {
      times[n++ % times.length] = dt * 1000;
      if ((t += dt) < .5) return; t = 0;
      const k = Math.min(n, times.length), arr = Array.from(times.subarray(0, k)).sort((a, b) => a - b), avg = arr.reduce((s, v) => s + v, 0) / k, worst = arr[Math.floor(k * .99)] || avg;
      stats.fps = Math.round(1000 / avg); stats.low = Math.round(1000 / worst); stats.frame = +avg.toFixed(1); stats.script = +scriptMs.toFixed(1);
      const g = inst?.gpuFrameTimeCounter?.lastSecAverage; stats.gpu = g > 0 ? +(g * 1e-6).toFixed(1) : null;
      stats.draws = si?.drawCallsCounter?.current ?? 0; stats.tris = Math.round(scene.getActiveIndices() / 3000);
      if (!el) return; const d = director?.state || {};
      el.textContent = `${stats.fps} FPS   1% LOW ${stats.low}\nFRAME ${stats.frame} ms   SCRIPT ${stats.script}\nGPU ${stats.gpu ?? 'n/a'} ms   ${tier.name} ${gpuName}\n${stats.draws} DRAWS   ${stats.tris}k TRIS\nRES ${d.res}%   HAZE ${d.haze}%   ${d.note || ''}\n${window.VZN?.pace?.on ? 'PACE ' + Math.round(window.VZN.pace.real) + ' ON ' + window.VZN.pace.hz + ' HZ' : 'PACE FREE'}   ${Math.round(performance.now() / 60000)} MIN\n(TAP TO COPY)`;
    },
  };
}
