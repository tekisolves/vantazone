// WATER (0.43), drawn the way a background painter does it: deep colour looking down, the sky's own colour toward the far bank, and
// a few long ink-brush ripples that drift. Solid (no see-through), one small shader: the cheapest surface in the game.
// (It also fixes an old slip: since 0.9 a misplaced comment had switched the river's material off, so it showed plain white.)
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { noise } from '../style/painterly.js';

Effect.ShadersStore.waterPaintVertexShader = `precision highp float;attribute vec3 position;uniform mat4 world,viewProjection;varying vec3 wp;void main(){vec4 p=world*vec4(position,1.);wp=p.xyz;gl_Position=viewProjection*p;}`;
Effect.ShadersStore.waterPaintFragmentShader = `precision highp float;varying vec3 wp;uniform vec3 eye,cNear,cSky,cHaze;uniform float time,lum;uniform vec2 fog;uniform sampler2D nz;
void main(){vec3 v=eye-wp;float d=length(v);v/=d;float f=pow(1.-clamp(v.y,0.,1.),3.5);
 vec2 p=wp.xz;float wob=texture2D(nz,p*.004+time*.0012).r-.5;vec3 c=mix(cNear*(.86+.28*texture2D(nz,p*.0016).r),cSky,f*.72);
 float r=texture2D(nz,vec2(p.x*.0035+wob*.10,p.y*.030+time*.004)).r*.62+texture2D(nz,vec2(p.x*.011-time*.003,p.y*.085+wob*.2)).r*.38;
 float aa=fwidth(r)*1.2+.004;float near=1.-smoothstep(25.,110.,d);
 c=mix(c,mix(cSky,vec3(1.),.45)*lum,(smoothstep(.655,.655+aa,r)-smoothstep(.690,.690+aa,r))*.75*near);      // light ripples
 c=mix(c,cNear*.55,(1.-smoothstep(.315,.315+aa,r))*.35*near);                                                // dark hollows
 c=mix(c,cHaze,smoothstep(fog.x,fog.y,d));gl_FragColor=vec4(c,1.);}`;
export function waterMaterial(scene) {
  const m = new ShaderMaterial('waterPaint', scene, { vertex: 'waterPaint', fragment: 'waterPaint' }, { attributes: ['position'], uniforms: ['world', 'viewProjection', 'eye', 'cNear', 'cSky', 'cHaze', 'time', 'lum', 'fog'], samplers: ['nz'] });
  m.setTexture('nz', noise(scene)); const near = new Color3(), sky = new Color3(), V = { x: 0, y: 0 }; let t = 0;
  // mood = the day cycle's blend for this moment (style/daycycle.js)
  m.paint = (dt, mood) => { t += dt; const a = Math.min(1, .25 + (mood ? (1 - (mood.stars || 0)) * .75 : .75)); near.set(.055 * a + .01, .27 * a + .02, .33 * a + .05);
    if (mood) sky.set(mood.mid[0], mood.mid[1], mood.mid[2]); V.x = scene.fogStart; V.y = scene.fogEnd;
    m.setFloat('time', t); m.setFloat('lum', .35 + .65 * a); m.setColor3('cNear', near); m.setColor3('cSky', sky); m.setColor3('cHaze', scene.fogColor); m.setVector2('fog', V); m.setVector3('eye', scene.activeCamera.globalPosition); };
  return m;
}
