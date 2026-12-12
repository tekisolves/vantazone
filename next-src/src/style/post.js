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
  ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = 1.0; ip.contrast = 1.15;
  const hi = tier.name === 'HIGH', lo = tier.name === 'LOW' || tier.phone;
  // pixel footprint for the anti-aliased paint noise (painterly.js); kept up to date when the resolution changes
  const eng = scene.getEngine(), upd = () => setPixelFootprint(camera.fov, eng.getRenderHeight());
  upd(); let lastH = 0; scene.onBeforeRenderObservable.add(() => { const h = eng.getRenderHeight(); if (h !== lastH) { lastH = h; upd(); } });
  if (tier.phone) {   // phones: no post chain (see quality.js). Grade + tone mapping run in the materials.
    ip.colorCurvesEnabled = true; const cc = ip.colorCurves;
    cc.globalSaturation = 8; cc.shadowsHue = 225; cc.shadowsDensity = 20; cc.shadowsSaturation = 12;
    cc.midtonesHue = 35; cc.midtonesDensity = 6; cc.highlightsHue = 38; cc.highlightsDensity = 15; cc.highlightsSaturation = -10;
    return { pipeline: null, ssao: null };
  }
  const p = new DefaultRenderingPipeline('look', !lo, scene, [camera]);   // (HDR buffer on MID/HIGH: bloom and tone mapping work on real light values; LOW: 8-bit, cheaper)
  p.fxaaEnabled = true;
  p.samples = hi && scene.getEngine().webGLVersion > 1 ? 4 : 1;
  p.imageProcessingEnabled = true;
  if (!lo) {
    p.sharpenEnabled = true; p.sharpen.edgeAmount = hi ? .25 : .35; p.sharpen.colorAmount = 1;
    p.bloomEnabled = true; p.bloomThreshold = 1.9; p.bloomWeight = .12; p.bloomKernel = 40; p.bloomScale = .5;   // (HDR values: only the sun, sky glow, beacons and lit windows pass 1.9)
    ip.vignetteEnabled = true; ip.vignetteWeight = 1.3; ip.vignetteStretch = .5; ip.vignetteColor.set(.06, .05, .1, 0);
  }
  // 0.8.1 COLOUR GRADE, every tier (it's a few multiplies inside the final pass): ONE grade over everything, so the
  // painted terrain, the textured kits and the hero look like one world. A painter's split-tone: shadows lean
  // cool blue, highlights lean warm gold, mids get a little richer. (Babylon ColorCurves: hue in degrees,
  // density = how strong the tint, -100..100.)
  // Docs: https://doc.babylonjs.com/features/featuresDeepDive/materials/using/imageProcessing
  ip.colorCurvesEnabled = true; const cc = ip.colorCurves;
  cc.globalSaturation = lo ? 6 : 10;
  cc.shadowsHue = 225; cc.shadowsDensity = 20; cc.shadowsSaturation = 12;
  cc.midtonesHue = 35; cc.midtonesDensity = 6;
  cc.highlightsHue = 38; cc.highlightsDensity = 15; cc.highlightsSaturation = -10;
  let ssao = null;
  if (hi) {
    ssao = new SSAO2RenderingPipeline('ao', scene, { ssaoRatio: .5, blurRatio: .5 }, [camera], true);
    ssao.radius = 1.6; ssao.totalStrength = 1.15; ssao.base = .12; ssao.samples = 12; ssao.maxZ = 120; ssao.minZAspect = .3;
    ssao.expensiveBlur = false; ssao.bilateralSamples = 8;
  }
  return { pipeline: p, ssao };
}
