// QUALITY: keeps the game smooth on a low-end phone (the Motorola) and sharp on a laptop.
// 1. A starting tier from the device (phone or not, CPU cores, screen size).
// 2. Adaptive resolution: every second we look at the frame rate. Too slow -> render fewer pixels;
//    plenty of headroom -> render more. Pixels are the main cost on phone GPUs, so this is the biggest lever.
// Override for testing: add ?q=low / ?q=mid / ?q=high to the URL.

import { PREFS } from './prefs.js';
export const TIERS = {
  low:  { name: 'LOW',  maxScale: 1.75, minScale: 1.0, shadows: false, antialias: false, post: false },
  mid:  { name: 'MID',  maxScale: 1.8, minScale: 1.0, shadows: true,  antialias: false, post: true  },
  high: { name: 'HIGH', maxScale: 1.4, minScale: 1.0, shadows: true,  antialias: true,  post: true  },   // (laptops: start at full resolution)
};
// (scale = hardware scaling level: 1 = full resolution, 2 = half resolution in each direction)

function gpuName() { try { const g = document.createElement('canvas').getContext('webgl'), x = g.getExtension('WEBGL_debug_renderer_info'); const n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch (e) { return ''; } }
const strongGpu = () => /Adreno.*\b(6[5-9]\d|7[3-9]\d|8\d\d)|Mali-G(7[7-9]|[67]1[05]|72\d)|Immortalis|Xclipse|Apple (GPU|A1[4-9]|M\d)/i.test(gpuName());
export function pickTier() {
  const asked = new URLSearchParams(location.search).get('q'), q = asked || (PREFS.quality !== 'auto' ? PREFS.quality : null);   // (0.122: the menu's PICTURE setting; ?q= still wins)
  const phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches;
  // 0.10 PHONE PATH (all phone tiers): draw straight to the screen with the GPU's own 4x MSAA and no post-process chain.
  // Phone GPUs are tile-based: MSAA on the screen buffer resolves inside the tile, while a post chain (render to a
  // texture, FXAA, copy) costs a full-screen read + write every frame. So phones get cleaner edges for less work.
  // Tone mapping and the colour grade still run, inside each material's shader. (Arm Mali GPU best-practices guide.)
  if (q && TIERS[q]) return { ...TIERS[q], phone: new URLSearchParams(location.search).has('phone') || (phone && !(asked && q === 'high')) };
  const cores = navigator.hardwareConcurrency || 4;
  // 0.43: core count says nothing about a phone's GRAPHICS chip (nearly every cheap phone has 8 cores), and it was putting the
  // Motorola on MID: shadows and 4x the draw calls. Now the chip's own name decides, and anything unknown gets LOW.
  if (phone) return { ...(strongGpu() ? TIERS.mid : TIERS.low), phone: true };
  return { ...(cores >= 4 ? TIERS.high : TIERS.mid), phone: false };
}

// 0.80 THE QUALITY DIRECTOR: scale WITH STYLE. It used to have one lever, the resolution, which turns a slow frame into a blurry one.
// Now it climbs a ladder, taking first what the eye misses most and the art bible can wear best, and giving it all back when the
// device has room (how AAA games do it: dynamic resolution is the LAST resort, after draw distance and effects; Unreal's scalability
// groups, Doom Eternal / Call of Duty dynamic scaling):
//   1. the HAZE comes in a little: the far island melts into the painted air sooner (it is the art bible's own atmosphere, so a
//      slower phone gets a moodier, more mysterious island, not a broken one). Everything past the haze is not even looked at
//      (perf.js), so this saves the most and shows the least. It rolls in slowly, like weather, never a jump.
//   2. then the resolution, a small step at a time (the ink lines and the paint grain are worked out for the real pixel size,
//      painterly.js, so the picture stays drawn, not smeared)
//   3. then the grass and plumes thin out (CAPS.shed)
//   4. last, more of each
// A strong device climbs the other way: full resolution, and the haze opens wider than normal (more of the island to see).
// A step that didn't make it at least 5% faster is undone and that lever left alone for 30 s (the slow part was elsewhere).
import { CAPS, QV } from './style/caps.js';

export function adaptiveResolution(engine, tier, pace = null) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const base = Math.min(tier.maxScale, Math.max(tier.minScale, tier.name === 'HIGH' ? dpr / 1.5 : tier.phone ? dpr / 1.6 : dpr / 1.25));
  // three levers, each with its own steps; level 0 = the art bible's normal, -1 = the treat for a device with room to spare.
  // COST = how much the eye notices each step: going down always takes the cheapest next step, going up gives back the dearest
  const HAZE = { '-1': 1.15, 0: 1, 1: .92, 2: .85, 3: .78, 4: .72 }, HCOST = [0, 1, 3, 5.5, 8], RCOST = [0, 2, 4, 6.5, 9], SCOST = 4.5;
  const lv = { haze: 0, res: 0, shed: 0 }, lock = { haze: 0, res: 0, shed: 0 }, top = { haze: 4, res: 4, shed: 1 };
  let t = 0, frames = 0, slowT = 0, fastT = 0, paceN = pace?.changed ?? 0, longT = 0, tried = null, scale = base;
  const state = { res: 100, haze: 100, note: '', lv };
  const resOf = r => Math.min(tier.maxScale, Math.max(tier.minScale, base + r * .15));
  const cost = (k, l) => l <= 0 ? 0 : k === 'haze' ? HCOST[l] : k === 'res' ? RCOST[l] : SCOST;
  function apply() {
    QV.hazeTarget = HAZE[lv.haze]; CAPS.shed = lv.shed;
    const want = resOf(lv.res); if (Math.abs(want - scale) > .001) { scale = want; engine.setHardwareScalingLevel(scale); }
    state.res = Math.round(100 / scale);
  }
  engine.setHardwareScalingLevel(scale); apply();
  function tick(dt) {
    QV.haze += (QV.hazeTarget - QV.haze) * Math.min(1, dt / 4); state.haze = Math.round(QV.haze * 100);   // (the haze rolls in over ~4 s: weather, not a switch)
    t += dt; frames++;
    if (t < 1) return scale;
    const fps = frames / t; t = 0; frames = 0; for (const k in lock) lock[k]--;
    if (document.hidden || fps < 8) return scale;                                   // (a background tab runs slow on purpose)
    // 0.87 the beat first (pace.js): a phone that can't hold 60 goes to a steady 30, and the picture is judged against that
    pace?.judge(fps); if (pace && pace.changed !== paceN) { paceN = pace.changed; tried = null; slowT = fastT = longT = 0; state.note = 'PACE ' + pace.now; return scale; }
    const half = pace?.on && pace.now === 30, goal = pace?.on ? Math.min(60, pace.real) : 60;
    // did the last step down help? If not, put it back and leave that lever alone for 30 s
    if (tried && tried.n++ >= (tried.k === 'haze' ? 5 : 2)) {   // (the haze takes ~4 s to arrive: judge it after 5)
     if (fps < tried.fps * 1.05) { lv[tried.k]--; lock[tried.k] = 30; apply(); state.note = 'NO GAIN FROM ' + tried.k.toUpperCase(); } tried = null; }
    if (tried) return scale;
    slowT = fps < goal * (half ? .88 : .75) ? slowT + 1 : 0; fastT = fps > goal * (half ? .967 : .933) ? fastT + 1 : 0; longT = fps > goal * (half ? .95 : .833) ? longT + 1 : 0;
    if (slowT >= 2 && (slowT === 2 || slowT >= 8 || slowT % 2 === 0)) {                                                               // too slow for 2 s: the cheapest next step down
      let best = null; for (const k of ['haze', 'res', 'shed']) if (lv[k] < top[k] && lock[k] <= 0) { const c = cost(k, lv[k] + 1); if (!best || c < best.c) best = { k, c }; }
      if (best) { if (best.k !== 'shed') tried = { fps, k: best.k, n: 0 }; lv[best.k] = Math.max(0, lv[best.k]) + 1; apply(); state.note = 'EASING ' + best.k.toUpperCase(); slowT = 0; }
      // nothing left that helps and still slow for 8 s (a hot phone slows its own chips): thin the grass anyway
      else if (slowT >= 8 && !lv.shed) { lv.shed = 1; apply(); state.note = 'HOT: LESS GRASS'; slowT = 0; }
    } else if (fastT >= (half ? 10 : 3) || (longT >= 20 && lv.shed)) {   // (the grass comes back only after 20 s of 50+: a hot phone needs time to cool)                                                        // room for 3 s: give back the dearest step first
      let best = null; for (const k of ['haze', 'res', 'shed']) if (lv[k] > 0 && (k !== 'shed' || longT >= 20)) { const c = cost(k, lv[k]); if (!best || c > best.c) best = { k, c }; }
      if (best) { lv[best.k]--; state.note = 'GIVING BACK ' + best.k.toUpperCase(); }
      else if (!tier.phone && (lv.haze > -1 || lv.res > -1)) { if (lv.res > -1) lv.res = -1; else lv.haze = -1; state.note = 'ROOM TO SPARE: SHARPER, WIDER'; }
      apply(); fastT = 0;
    }
    return scale;
  }
  tick.state = state; return tick;
}
