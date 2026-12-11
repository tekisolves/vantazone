// SKY: one dome with a painted gradient (warm haze at the horizon, deep blue overhead), drifting clouds and a soft
// sun glow. One draw call, no textures. Follows the camera so it never clips.
// 0.8.1: the sky colours live in SKY below and are shared with style/light.js, which builds the world's light from
// the SAME sky (image-based lighting). Change a colour here and the sky, the haze and the light on everything follow.
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

// the palette (linear light values, the same units the 3D scene renders in)
export const SKY = {
  horizon: [.93, .84, .74],   // warm haze at the horizon
  mid:     [.58, .71, .88],   // clear blue
  top:     [.22, .38, .68],   // deep blue overhead
  glow:    [1, .82, .55],     // around the sun
  ground:  [.40, .38, .30],   // below the horizon: the valley haze, and the light bouncing up off the land
  cloudCover: .22,            // average share of the sky the clouds cover (used for the light, not the dome)
};
const v3 = a => `vec3(${a.map(n => n.toFixed(3)).join(',')})`;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// The sky colour in direction d (unit vector), as JS. Mirrors the shader below, with the clouds averaged out.
// sunDir = direction the sunlight travels (from the sun towards the ground), like DirectionalLight.direction.
export function skyColor(dx, dy, dz, sunDir) {
  const h = Math.max(0, dy);
  let c = mix(SKY.horizon, SKY.mid, ss(0, .22, h)); c = mix(c, SKY.top, ss(.22, .95, h));
  if (dy > .02) c = mix(c, [.90, .89, .90], SKY.cloudCover * .88 * ss(.02, .16, dy));   // clouds, averaged
  const s = Math.max(0, -(dx * sunDir.x + dy * sunDir.y + dz * sunDir.z));
  const g = Math.pow(s, 8) * .32;                                                        // glow (no disc: the sun light itself is the DirectionalLight)
  c = [c[0] + SKY.glow[0] * g, c[1] + SKY.glow[1] * g, c[2] + SKY.glow[2] * g];
  if (dy < 0) c = mix(SKY.horizon, SKY.ground, ss(0, -.2, dy));
  return c;
}
// The haze colour: the horizon averaged all the way round (fog uses it, so far hills fade INTO the sky, no seam)
export function hazeColor(sunDir) {
  const a = [0, 0, 0]; const N = 32;
  for (let i = 0; i < N; i++) { const t = i / N * 6.2832, c = skyColor(Math.cos(t), .015, Math.sin(t), sunDir); a[0] += c[0] / N; a[1] += c[1] / N; a[2] += c[2] / N; }
  return a;
}

Effect.ShadersStore.skyVertexShader = `precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vDir;
void main(){vDir=position;vec4 p=worldViewProjection*vec4(position,1.);gl_Position=p.xyww;}`;   // (z = w: always at the far plane)
Effect.ShadersStore.skyFragmentShader = `precision highp float;varying vec3 vDir;uniform vec3 sunDir;uniform vec3 haze;uniform float time;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n2(p);p=p*2.03+vec2(17.,9.);a*=.5;}return v;}
void main(){vec3 d=normalize(vDir);float h=clamp(d.y,0.,1.);
 vec3 horizon=${v3(SKY.horizon)},mid=${v3(SKY.mid)},top=${v3(SKY.top)};
 vec3 c=mix(horizon,mid,smoothstep(0.,.22,h));c=mix(c,top,smoothstep(.22,.95,h));
 float s=max(dot(d,-sunDir),0.);
 // CLOUDS (0.8): soft fbm noise on a flat layer above you, drifting slowly; lit warm on the sun side, grey-blue underneath
 if(d.y>.02){vec2 uv=d.xz/(d.y+.12)*.9+vec2(time*.004,time*.0015);
  float cl=smoothstep(.48,.78,fbm(uv*1.3));float sh=smoothstep(.45,.9,fbm(uv*1.3+vec2(.05,.03)));
  vec3 cc=mix(vec3(1.,.96,.9),vec3(.70,.74,.84),sh*.6)+vec3(1.,.8,.55)*pow(s,6.)*.35;
  c=mix(c,cc,cl*smoothstep(.02,.16,d.y)*.88);}
 c+=${v3(SKY.glow)}*(pow(s,8.)*.32+pow(s,500.)*1.6);                                    // glow + disc
 // 0.8.1: the bottom 4% of the sky blends into the HAZE (the fog colour), so the far land and the sky meet without a line
 c=mix(c,haze,(1.-smoothstep(0.,.05,d.y))*.85);
 if(d.y<0.)c=mix(haze,${v3(SKY.ground)},smoothstep(0.,-.2,d.y));                         // below the horizon: valley haze
 gl_FragColor=vec4(c,1.);}`;

export function makeSky(scene, sun) {
  const dome = CreateSphere('sky', { diameter: 400, segments: 16, sideOrientation: 1 }, scene);   // inside faces
  const m = new ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sunDir', 'haze', 'time'] });
  m.backFaceCulling = false; m.disableDepthWrite = true; m.fogEnabled = false;
  const sd = sun.direction.normalizeToNew(), hz = hazeColor(sd);
  m.setVector3('sunDir', sd); m.setVector3('haze', new Vector3(hz[0], hz[1], hz[2]));
  let t = 0; scene.onBeforeRenderObservable.add(() => { t += scene.getEngine().getDeltaTime() / 1000; m.setFloat('time', t); });   // clouds drift
  dome.material = m; dome.isPickable = false; dome.infiniteDistance = true; dome.renderingGroupId = 0; dome.applyFog = false;
  return dome;
}
export const SKY_HAZE = new Vector3(.86, .78, .70);   // (old fixed fog colour, kept for anything still importing it)
