// THE LOOK, screen side (0.8.0 graphics pass). Babylon's own DefaultRenderingPipeline does it in one chain:
//  - ALL tiers: ACES filmic tone curve + a little contrast, and FXAA (cheap edge smoothing: one pass, a few taps per
//    pixel). Jagged edges were the biggest "cheap game" tell; FXAA costs almost nothing even on the Motorola.
//  - MID + HIGH: a soft SHARPEN (adaptive resolution renders fewer pixels when the frame rate dips; sharpening keeps
//    edges crisp when that happens), gentle BLOOM on the brightest things only (sun, sky, lit windows, beacons),
//    a faint vignette and a saturation lift (painted colour is richer than photo colour).
//  - HIGH: MSAA x4 on top (real multi-sample edges, WebGL2) and SSAO: screen-space ambient occlusion, the soft
//    darkening where things meet (tree on ground, wall on pavement, hero on road). Without it everything floats.
// (0.7: HIGH had a Kuwahara "painterly" filter. It smeared detail into blobs and made laptops look worse: removed.)
// Docs: https://doc.babylonjs.com/features/featuresDeepDive/postProcesses/defaultRenderingPipeline
//       https://doc.babylonjs.com/features/featuresDeepDive/postProcesses/SSAO2
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { setPixelFootprint } from './painterly.js';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent';

export function setupPost(scene, camera, tier) {
  const ip = scene.imageProcessingConfiguration;
  // 0.16 (The Island): Khronos "PBR Neutral" tone curve instead of ACES. ACES is a film look: it crushes the darks and
  // drains saturation, which is what made the game look like the brightness setting was broken. PBR Neutral keeps
  // colours as painted (made for exactly this: base colours that should stay true). No extra contrast.
  // (Khronos, "PBR Neutral" tone mapper, 2024; Babylon TONEMAPPING_KHR_PBR_NEUTRAL)
  ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
  ip.exposure = 1.1; ip.contrast = 1.0;
  const hi = tier.name === 'HIGH', lo = tier.name === 'LOW' || tier.phone;
  // pixel footprint for the anti-aliased paint noise (painterly.js); kept up to date when the resolution changes
  const eng = scene.getEngine(), upd = () => setPixelFootprint(camera.fov, eng.getRenderHeight());
  upd(); let lastH = 0; scene.onBeforeRenderObservable.add(() => { const h = eng.getRenderHeight(); if (h !== lastH) { lastH = h; upd(); } });
  // 0.84 THE FINISH, every tier (each is a few instructions in the final colour step, phones included):
  //  - DITHER: a whisper of noise (1/255) so the big soft gradients (sky, haze, dusk) never break into bands, a 'cheap game' tell
  //  - A PAINTED VIGNETTE: not a black ring but the Vanta's own deep violet at the corners, soft and wide, the way a painter lets the
  //    edges of a canvas fall into shadow so the eye stays in the middle (0.16 removed a black one: it made the screen feel dim)
  ip.ditheringEnabled = true; ip.ditheringIntensity = 1 / 255;
  ip.vignetteEnabled = true; ip.vignetteColor.set(.42, .32, .58, 0); ip.vignetteWeight = 1.6; ip.vignetteStretch = 0; ip.vignetteCameraFov = .5;
  ip.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
  if (tier.phone) {   // phones: no post chain (see quality.js). Grade + tone mapping run in the materials.
    ip.colorCurvesEnabled = true; const cc = ip.colorCurves;
    cc.globalSaturation = 14; cc.shadowsHue = 190; cc.shadowsDensity = 18; cc.shadowsSaturation = 10;
    cc.midtonesHue = 35; cc.midtonesDensity = 4; cc.highlightsHue = 42; cc.highlightsDensity = 8; cc.highlightsSaturation = -5;
    return { pipeline: null, ssao: null };
  }
  const p = new DefaultRenderingPipeline('look', !lo, scene, [camera]);   // (HDR buffer on MID/HIGH: bloom and tone mapping work on real light values; LOW: 8-bit, cheaper)
  p.fxaaEnabled = true;
  p.samples = hi && scene.getEngine().webGLVersion > 1 ? 4 : 1;
  p.imageProcessingEnabled = true;
  if (!lo) {
    p.sharpenEnabled = true; p.sharpen.edgeAmount = hi ? .25 : .35; p.sharpen.colorAmount = 1;
    // 0.16: a SOFT GLOW on bright things (sky, sun, beacons, lit windows, the Signal): the dreamy anime finish, gentle
    p.bloomEnabled = true; p.bloomThreshold = 1.3; p.bloomWeight = .12; p.bloomKernel = 64; p.bloomScale = .5;   // (0.32 dream mood: a touch more glow; 0.41: .2 -> .12, bright grass was glowing over his shoulders)
    // 0.84 PAPER GRAIN: a fine moving grain, very light, like the tooth of the paper under a painting (it also hides banding and the
    // edge of the resolution when the quality director lowers it: the eye reads texture, not blur)
    p.grainEnabled = true; p.grain.intensity = hi ? 4 : 5; p.grain.animated = true;
  }
  // 0.8.1 COLOUR GRADE, every tier (it's a few multiplies inside the final pass): ONE grade over everything, so the
  // painted terrain, the textured kits and the hero look like one world. A painter's split-tone: shadows lean
  // cool blue, highlights lean warm gold, mids get a little richer. (Babylon ColorCurves: hue in degrees,
  // density = how strong the tint, -100..100.)
  // Docs: https://doc.babylonjs.com/features/featuresDeepDive/materials/using/imageProcessing
  ip.colorCurvesEnabled = true; const cc = ip.colorCurves;
  // 0.16: shadows lean TEAL (the Signal Coast shadow tint) instead of blue-violet; the day cycle moves the hues per mood
  cc.globalSaturation = 14;
  cc.shadowsHue = 190; cc.shadowsDensity = 18; cc.shadowsSaturation = 10;
  cc.midtonesHue = 35; cc.midtonesDensity = 4;
  cc.highlightsHue = 42; cc.highlightsDensity = 8; cc.highlightsSaturation = -5;
  let ssao = null;
  if (hi) {
    ssao = new SSAO2RenderingPipeline('ao', scene, { ssaoRatio: .5, blurRatio: .5 }, [camera], true);
    ssao.radius = 1.6; ssao.totalStrength = 1.15; ssao.base = .12; ssao.samples = 12; ssao.maxZ = 120; ssao.minZAspect = .3;
    ssao.expensiveBlur = false; ssao.bilateralSamples = 8;
  }
  return { pipeline: p, ssao };
}
