// QUALITY: keeps the game smooth on a low-end phone (the Motorola) and sharp on a laptop.
// 1. A starting tier from the device (phone or not, CPU cores, screen size).
// 2. Adaptive resolution: every second we look at the frame rate. Too slow -> render fewer pixels;
//    plenty of headroom -> render more. Pixels are the main cost on phone GPUs, so this is the biggest lever.
// Override for testing: add ?q=low / ?q=mid / ?q=high to the URL.

export const TIERS = {
  low:  { name: 'LOW',  maxScale: 2.0, minScale: 1.0, shadows: false, antialias: false, post: false },
  mid:  { name: 'MID',  maxScale: 1.8, minScale: 1.0, shadows: true,  antialias: false, post: true  },
  high: { name: 'HIGH', maxScale: 1.4, minScale: 1.0, shadows: true,  antialias: true,  post: true  },   // (laptops: start at full resolution)
};
// (scale = hardware scaling level: 1 = full resolution, 2 = half resolution in each direction)

export function pickTier() {
  const q = new URLSearchParams(location.search).get('q');
  if (q && TIERS[q]) return TIERS[q];
  const phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  if (phone) return cores >= 8 ? TIERS.mid : TIERS.low;
  return cores >= 4 ? TIERS.high : TIERS.mid;
}

// Adaptive resolution. Target 60 fps; below 45 for a second -> fewer pixels, above 58 -> more (slowly, no flicker).
export function adaptiveResolution(engine, tier) {
  // start from the device pixel ratio: a 3x phone screen at full res is 9x the pixels of 1x
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  let scale = Math.min(tier.maxScale, Math.max(tier.minScale, tier === TIERS.high ? dpr / 1.5 : dpr / 1.25 * (tier === TIERS.low ? 1.3 : 1)));
  engine.setHardwareScalingLevel(scale);   // hardware scaling level: above 1 renders fewer pixels
  let t = 0, frames = 0;
  return function tick(dt) {
    t += dt; frames++;
    if (t < 1) return scale;
    const fps = frames / t; t = 0; frames = 0;
    // (0.8: a hidden or background tab runs at a few FPS on purpose; that used to drop the resolution for good. Ignore it.)
    if (document.hidden || fps < 8) return scale;
    if (fps < 45 && scale < tier.maxScale) scale = Math.min(tier.maxScale, scale + .1);
    else if (fps > 56 && scale > tier.minScale) scale = Math.max(tier.minScale, scale - .1);
    engine.setHardwareScalingLevel(scale);
    return scale;
  };
}
