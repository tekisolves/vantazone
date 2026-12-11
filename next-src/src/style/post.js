// THE LOOK, screen side (art bible §3).
// MID + HIGH: Babylon's built-in image processing (one cheap pass): a filmic tone curve, a little more contrast and
//   saturation, a soft vignette. This is what makes flat colours feel "graded" like a film frame.
// HIGH only: a light KUWAHARA filter (the classic painterly filter: each pixel takes the average of the calmest of
//   4 neighbouring squares, so flat areas turn into brush-like patches while edges stay sharp). Radius 2 = 36 taps.
import { Effect } from '@babylonjs/core/Materials/effect';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';

Effect.ShadersStore.kuwaharaFragmentShader = `
precision mediump float;varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 texel;
void sector(vec2 o,inout vec3 bestM,inout float bestV){vec3 m=vec3(0.),s=vec3(0.);
 for(int j=0;j<3;j++)for(int i=0;i<3;i++){vec3 c=texture2D(textureSampler,vUV+(o+vec2(float(i),float(j)))*texel).rgb;m+=c;s+=c*c;}
 m/=9.;s=abs(s/9.-m*m);float v=s.r+s.g+s.b;if(v<bestV){bestV=v;bestM=m;}}
void main(){vec3 bm=vec3(0.);float bv=1e9;
 sector(vec2(-2.,-2.),bm,bv);sector(vec2(0.,-2.),bm,bv);sector(vec2(-2.,0.),bm,bv);sector(vec2(0.,0.),bm,bv);
 gl_FragColor=vec4(bm,1.);}`;

export function setupPost(scene, camera, tier) {
  const ip = scene.imageProcessingConfiguration;
  ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = 1.05; ip.contrast = 1.12;
  if (!tier.post) return;
  ip.vignetteEnabled = true; ip.vignetteWeight = 1.6; ip.vignetteStretch = .4;
  ip.vignetteColor.set(.08, .06, .12, 0);                             // a cool, faint frame
  ip.colorCurvesEnabled = true; ip.colorCurves.globalSaturation = 18;  // painted colour is richer than photo colour
  if (tier.name === 'HIGH') {
    const k = new PostProcess('kuwahara', 'kuwahara', ['texel'], null, 1, camera);
    k.onApply = e => e.setFloat2('texel', 1 / k.width, 1 / k.height);
  }
}
