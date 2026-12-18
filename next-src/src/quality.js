// QUALITY: keeps the game smooth on a low-end phone (the Motorola) and sharp on a laptop.
// 1. A starting tier from the device (phone or not, CPU cores, screen size).
// 2. Adaptive resolution: every second we look at the frame rate. Too slow -> render fewer pixels;
//    plenty of headroom -> render more. Pixels are the main cost on phone GPUs, so this is the biggest lever.
// Override for testing: add ?q=low / ?q=mid / ?q=high to the URL.

export const TIERS = {
  low:  { name: 'LOW',  maxScale: 1.75, minScale: 1.0, shadows: false, antialias: false, post: false },
  mid:  { name: 'MID',  maxScale: 1.8, minScale: 1.0, shadows: true,  antialias: false, post: true  },
  high: { name: 'HIGH', maxScale: 1.4, minScale: 1.0, shadows: true,  antialias: true,  post: true  },   // (laptops: start at full resolution)
};
// (scale = hardware scaling level: 1 = full resolution, 2 = half resolution in each direction)

function gpuName() { try { const g = document.createElement('canvas').getContext('webgl'), x = g.getExtension('WEBGL_debug_renderer_info'); const n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch (e) { return ''; } }
const strongGpu = () => /Adreno.*\b(6[5-9]\d|7[3-9]\d|8\d\d)|Mali-G(7[7-9]|[67]1[05]|72\d)|Immortalis|Xclipse|Apple (GPU|A1[4-9]|M\d)/i.test(gpuName());
export function pickTier() {
  const q = new URLSearchParams(location.search).get('q');
  const phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches;
  // 0.10 PHONE PATH (all phone tiers): draw straight to the screen with the GPU's own 4x MSAA and no post-process chain.
  // Phone GPUs are tile-based: MSAA on the screen buffer resolves inside the tile, while a post chain (render to a
  // texture, FXAA, copy) costs a full-screen read + write every frame. So phones get cleaner edges for less work.
  // Tone mapping and the colour grade still run, inside each material's shader. (Arm Mali GPU best-practices guide.)
  if (q && TIERS[q]) return { ...TIERS[q], phone: new URLSearchParams(location.search).has('phone') || (phone && q !== 'high') };
  const cores = navigator.hardwareConcurrency || 4;
  // 0.43: core count says nothing about a phone's GRAPHICS chip (nearly every cheap phone has 8 cores), and it was putting the
  // Motorola on MID: shadows and 4x the draw calls. Now the chip's own name decides, and anything unknown gets LOW.
  if (phone) return { ...(strongGpu() ? TIERS.mid : TIERS.low), phone: true };
  return { ...(cores >= 4 ? TIERS.high : TIERS.mid), phone: false };
}

// Adaptive resolution. Target 60 fps; below 45 for a second -> fewer pixels, above 58 -> more (slowly, no flicker).
import { CAPS } from './style/caps.js';

export function adaptiveResolution(engine, tier) {
  // start from the device pixel ratio: a 3x phone screen at full res is 9x the pixels of 1x
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  let scale = Math.min(tier.maxScale, Math.max(tier.minScale, tier.name === 'HIGH' ? dpr / 1.5 : tier.phone ? dpr / 1.6 : dpr / 1.25));
  engine.setHardwareScalingLevel(scale);   // hardware scaling level: above 1 renders fewer pixels
  let t = 0, frames = 0, tried = null, lockT = 0, slowT = 0, fastT = 0;
  return function tick(dt) {
    t += dt; frames++;
    if (t < 1) return scale;
    const fps = frames / t; t = 0; frames = 0; lockT--;
    // (0.8: a hidden or background tab runs at a few FPS on purpose; that used to drop the resolution for good. Ignore it.)
    if (document.hidden || fps < 8) return scale;
    // 0.50 HEAT. A phone that gets hot slows its chips down (thermal throttling: "a game that starts at 60fps can drop to 30fps or lower").
    // Fewer pixels is the first answer (below). If it is STILL under 30 a second for 8 s with nothing left to take from the resolution,
    // shed load: grass and plumes thin out (CAPS.shed, read the next time they are laid). Back to full once it holds 50+ for 20 s.
    const cannot = scale >= tier.maxScale - .01 || lockT > 0;
    slowT = fps < 30 && cannot ? slowT + 1 : 0; fastT = fps > 50 ? fastT + 1 : 0;
    if (!CAPS.shed && slowT >= 8) { CAPS.shed = 1; slowT = 0; }
    if (CAPS.shed && fastT >= 20) { CAPS.shed = 0; fastT = 0; }
    // 0.43: fewer pixels only help when pixels are the problem. If a step down didn't make it at least 5% faster, the phone is
    // busy elsewhere: give the sharpness back and leave it alone for half a minute (it used to go blurry for nothing)
    if (tried && tried.n++ >= 2) { if (fps < tried.fps * 1.05) { scale = tried.scale; lockT = 30; } tried = null; }
    if (tried) return scale;
    if (fps < 45 && scale < tier.maxScale && lockT <= 0) { tried = { fps, scale, n: 0 }; scale = Math.min(tier.maxScale, scale + .2); }
    else if (fps > 56 && scale > tier.minScale) scale = Math.max(tier.minScale, scale - .1);
    engine.setHardwareScalingLevel(scale);
    return scale;
  };
}
