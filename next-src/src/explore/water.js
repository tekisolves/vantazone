// WATER (0.43), drawn the way a background painter does it: deep colour looking down, the sky's own colour toward the far bank, and
// a few long ink-brush ripples that drift. Solid (no see-through), one small shader: the cheapest surface in the game.
// (It also fixes an old slip: since 0.9 a misplaced comment had switched the river's material off, so it showed plain white.)
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { noise } from '../style/painterly.js';

Effect.ShadersStore.waterPaintVertexShader = `precision highp float;attribute vec3 position;uniform mat4 world,viewProjection;varying vec3 wp;void main(){vec4 p=world*vec4(position,1.);wp=p.xyz;gl_Position=viewProjection*p;}`;
Effect.ShadersStore.waterPaintFragmentShader = `precision highp float;varying vec3 wp;uniform vec3 eye,cNear,cSky,cHaze;uniform float time,lum;uniform vec2 fog;uniform sampler2D nz,land;uniform vec3 sun,sunC;uniform vec4 box;
void main(){vec3 v=eye-wp;float d=length(v);v/=d;float f=pow(1.-clamp(v.y,0.,1.),3.5);
 vec2 p=wp.xz;float wob=texture2D(nz,p*.004+time*.0012).r-.5;vec3 c=mix(cNear*(.86+.28*texture2D(nz,p*.0016).r),cSky,f*.72);
 float r=texture2D(nz,vec2(p.x*.0035+wob*.10,p.y*.030+time*.004)).r*.62+texture2D(nz,vec2(p.x*.011-time*.003,p.y*.085+wob*.2)).r*.38;
 float aa=fwidth(r)*1.2+.004;float near=1.-smoothstep(25.,110.,d);
 c=mix(c,mix(cSky,vec3(1.),.45)*lum,(smoothstep(.655,.655+aa,r)-smoothstep(.690,.690+aa,r))*.75*near);      // light ripples
 c=mix(c,cNear*.55,(1.-smoothstep(.315,.315+aa,r))*.35*near);                                                // dark hollows

 // 0.120 THE SHORE. 'land' is the island's height seen from above (terrain.js), so the water knows how deep it is under every point:
 // it goes pale and green over the shallows, a foam line lies where it meets the land, and a second one keeps coming in and running out
 float deep=(.5-texture2D(land,(p-box.xy)*box.z).r)*6.;float n1=texture2D(nz,p*.045+time*.004).r,n2=texture2D(nz,p*.11-time*.006).g;
 float shal=1.-smoothstep(.05,1.5,deep);c=mix(c,mix(vec3(.30,.66,.62),cSky,.25)*lum,shal*.62*(1.-f*.5));
 float ww=.05+d*.0012;float edge=deep+(n1-.5)*.26+(n2-.5)*.12;float lace=smoothstep(.36,.36+aa*3.,n2+.30*(1.-smoothstep(.0,.5,edge)));
 float foam=(1.-smoothstep(.11-ww,.11+ww,edge))*lace;float beat=fract(time*.11+n1*.5),run=mix(.66,.12,beat);                        // (a wave every nine seconds)
 foam=max(foam,(1.-smoothstep(.018,.018+ww*.7,abs(edge-run)))*smoothstep(.0,.25,beat)*(1.-smoothstep(.75,1.,beat))*smoothstep(.44,.52,n1)*.80);
 c=mix(c,vec3(.95,.99,.97)*lum,clamp(foam,0.,1.)*(1.-smoothstep(120.,240.,d))*.92);
 // GLINTS: under the sun the ripples catch it, a road of light toward you, broken into small hard sparks that blink (the way anime draws the sea)
 vec3 r2=reflect(-v,normalize(vec3((n1-.5)*.34,1.,(n2-.5)*.34)));float hot=pow(max(dot(r2,-sun),0.),22.);
 float low=1.-smoothstep(.10,.75,-sun.y),az=dot(normalize(v.xz+1e-4),normalize(sun.xz+1e-4))+(n1-.5)*.030+(n2-.5)*.018;                       // a low sun draws a long road over the sea, ragged at its sides, straight to your feet
 float road=max(hot,low*smoothstep(.955,.999,az)*(1.-smoothstep(.02,.95,v.y)));
 float sp=texture2D(nz,p*.42+vec2(time*.05,-time*.03)).r*texture2D(nz,p*.37-vec2(time*.04,time*.02)).g;float fine=1.-smoothstep(40.,130.,d);
 float far=smoothstep(60.,200.,d);float spark=mix(smoothstep(.46-.20*road,.52-.20*road,sp),.45,far);
 c+=sunC*road*(.24+.95*spark)+sunC*smoothstep(.56,.62,sp)*fine*.22*(1.-shal);
 c=mix(c,cHaze,smoothstep(fog.x,fog.y,d));gl_FragColor=vec4(c,1.);}`;
export function waterMaterial(scene, land) {   // land = { tex, x, z, size }: the height map of the island (terrain.js)
  const sun = scene.lights.find(l => l.getClassName() === 'DirectionalLight');
  const m = new ShaderMaterial('waterPaint', scene, { vertex: 'waterPaint', fragment: 'waterPaint' }, { attributes: ['position'], uniforms: ['world', 'viewProjection', 'eye', 'cNear', 'cSky', 'cHaze', 'time', 'lum', 'fog', 'sun', 'sunC', 'box'], samplers: ['nz', 'land'] }); m.setTexture('land', land.tex); m.setVector4('box', new Vector4(land.x, land.z, 1 / land.size, 0)); const sc = new Color3();
  m.setTexture('nz', noise(scene)); const near = new Color3(), sky = new Color3(), V = { x: 0, y: 0 }; let t = 0;
  // mood = the day cycle's blend for this moment (style/daycycle.js)
  m.paint = (dt, mood) => { t += dt; const a = Math.min(1, .25 + (mood ? (1 - (mood.stars || 0)) * .75 : .75)); near.set(.055 * a + .01, .27 * a + .02, .33 * a + .05);
    if (mood) sky.set(mood.mid[0], mood.mid[1], mood.mid[2]); V.x = scene.fogStart; V.y = scene.fogEnd;
    m.setFloat('time', t); m.setFloat('lum', .35 + .65 * a); m.setColor3('cNear', near); m.setColor3('cSky', sky); m.setColor3('cHaze', scene.fogColor); m.setVector2('fog', V); if (sun) { const k = Math.min(1, sun.intensity / 2.3); m.setVector3('sun', sun.direction); sc.set(sun.diffuse.r * k, sun.diffuse.g * k, sun.diffuse.b * k); m.setColor3('sunC', sc); } m.setVector3('eye', scene.activeCamera.globalPosition); };
  return m;
}
