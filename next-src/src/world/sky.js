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
// 0.16 (The Island, step 1): every colour is a UNIFORM now, driven by the day cycle (style/daycycle.js), plus:
//  - FLUFFY CLOUDS: big rounded cumulus shapes (low-frequency noise first, detail only on the edges), lit on the side
//    facing the sun by sampling the shape again a little toward the sun (cheap fake light), a bright rim where light
//    passes through the thin edge. Far clouds get crisper edges (Sea of Thieves' trick, SIGGRAPH 2018) so they read as
//    cartoon shapes, not fog.
//  - the SIGNAL AURORA: two slow teal-mint ribbons across the night sky (and a hint at dusk): our own surreal touch
//  - STARS at night, and a moon disc when the "sun" is the moon (disc strength + colour come from the mood)
Effect.ShadersStore.skyFragmentShader = `precision highp float;varying vec3 vDir;uniform vec3 sunDir;uniform vec3 haze;uniform float time;
uniform vec3 cHorizon,cMid,cTop,cGlow,cGround,cCloudLit,cCloudShade;uniform float uAurora,uStars,uDisc;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n2(p);p=p*2.03+vec2(17.,9.);a*=.5;}return v;}
float cloud(vec2 uv){float b=n2(uv*.55)*.65+n2(uv*1.1+3.1)*.35;return b+(fbm(uv*2.6)-.5)*.22;}   // big puffs + a little edge detail
void main(){vec3 d=normalize(vDir);float h=clamp(d.y,0.,1.);
 vec3 c=mix(cHorizon,cMid,smoothstep(0.,.22,h));c=mix(c,cTop,smoothstep(.22,.95,h));
 float s=max(dot(d,-sunDir),0.);
 // stars (night): a fixed field, twinkling slowly, fading toward the horizon
 if(uStars>0.&&d.y>0.){vec2 g=d.xz/(d.y+.35)*60.;vec2 id=floor(g);float r=h2(id);float st=step(.985,r)*smoothstep(.5,0.,length(fract(g)-.5))*(.6+.4*sin(time*1.7+r*40.));c+=vec3(.85,.95,1.)*st*uStars*smoothstep(.05,.3,d.y);}
 // the Signal aurora: two soft ribbons, slowly bending
 if(uAurora>0.&&d.y>.05){float a=0.;for(int k=0;k<2;k++){float fk=float(k);
   float y=.42+fk*.16+.07*sin(d.x*2.3+time*.05+fk*2.)+.04*sin(d.z*4.1-time*.08);
   float band=exp(-pow((d.y-y)*(11.-fk*3.),2.));a+=band*(.55+.45*n2(vec2(d.x*6.+time*.1,fk*7.)));}
  c+=mix(vec3(.37,.95,.85),vec3(.55,1.,.75),.5+.5*sin(d.x*3.+time*.03))*a*.55*uAurora;}
 // clouds: a flat layer above you, drifting
 if(d.y>.02){vec2 uv=d.xz/(d.y+.12)*.9+vec2(time*.004,time*.0015);
  float far=1.-smoothstep(.04,.35,d.y);                                         // near the horizon = far away
  float sh=cloud(uv);float edge=mix(.11,.035,far);float cl=smoothstep(.55-edge,.55+edge,sh);
  float lit=clamp((sh-cloud(uv-sunDir.xz*.18))*4.+.55,0.,1.);                   // brighter on the side the sun is on
  vec3 cc=mix(cCloudShade,cCloudLit,lit)+cGlow*pow(s,4.)*.25;
  cc+=cCloudLit*smoothstep(.55+edge,.55-edge*.2,sh)*cl*.25;                     // light through the thin edges
  c=mix(c,cc,cl*smoothstep(.02,.12,d.y)*.92);}
 c+=cGlow*(pow(s,8.)*.32*uDisc+pow(s,500.)*1.6*uDisc);                          // glow + disc (sun, or a softer moon)
 c=mix(c,haze,(1.-smoothstep(0.,.05,d.y))*.85);                                // the horizon melts into the haze
 if(d.y<0.)c=mix(haze,cGround,smoothstep(0.,-.2,d.y));
 gl_FragColor=vec4(c,1.);}`;

export function makeSky(scene, sun) {
  const dome = CreateSphere('sky', { diameter: 400, segments: 16, sideOrientation: 1 }, scene);   // inside faces
  const U = ['cHorizon', 'cMid', 'cTop', 'cGlow', 'cGround', 'cCloudLit', 'cCloudShade'];
  const m = new ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sunDir', 'haze', 'time', 'uAurora', 'uStars', 'uDisc', ...U] });
  m.backFaceCulling = false; m.disableDepthWrite = true; m.fogEnabled = false;
  const V = a => new Vector3(a[0], a[1], a[2]);
  let sd = sun.direction.normalizeToNew();
  const set = mood => {   // (called by the day cycle; also once here with the default sky)
    sd = sun.direction.normalizeToNew(); m.setVector3('sunDir', sd);
    m.setVector3('cHorizon', V(mood.horizon)); m.setVector3('cMid', V(mood.mid)); m.setVector3('cTop', V(mood.top));
    m.setVector3('cGlow', V(mood.glow)); m.setVector3('cGround', V(mood.ground));
    m.setVector3('cCloudLit', V(mood.cloudLit || [1, .97, .92])); m.setVector3('cCloudShade', V(mood.cloudShade || [.72, .76, .85]));
    m.setFloat('uAurora', mood.aurora || 0); m.setFloat('uStars', mood.stars || 0); m.setFloat('uDisc', mood.disc ?? 1);
    const hz = hazeColor(sd); m.setVector3('haze', V(hz));
  };
  set(SKY);
  let t = 0; scene.onBeforeRenderObservable.add(() => { t += scene.getEngine().getDeltaTime() / 1000; m.setFloat('time', t); });   // clouds drift
  dome.material = m; dome.isPickable = false; dome.infiniteDistance = true; dome.renderingGroupId = 0; dome.applyFog = false;
  dome.set = set; dome.haze = () => hazeColor(sd);
  return dome;
}
export const SKY_HAZE = new Vector3(.86, .78, .70);   // (old fixed fog colour, kept for anything still importing it)
