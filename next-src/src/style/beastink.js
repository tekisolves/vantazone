// THE BEASTS IN PAINTED INK (Skree and Hena). The rules are in the art direction doc: two lights only, brushed edges, quiet colour,
// and only crimson, vanta blue and lamp gold may be bright. Paint only: no shape, no move and no triangle is changed by anything in here.
//   BRUSH       the brushwork, worked out from where a point is (no picture to load), as GLSL
//   inkAir()    the sky and the sea of cloud round a flying beast
//   SHOW_MOOD   the hour of the day in the showcases      inkLight() puts it on a scene      inkFinish() the last step of the picture
// ?ink=off in the address shows the old look, to compare
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { MOODS } from './daycycle.js';
import { TONES } from './painterly.js';
import { SKY } from '../world/sky.js';

// bkN: smooth noise.  bkDry(q): a dry brush pulled along y, 0..1, broken into bristles.  bkWash(p): large soft pools of pigment, -.5..+.5
export const BRUSH = `
float bkH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float bkN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bkH(i),bkH(i+vec2(1.,0.)),f.x),mix(bkH(i+vec2(0.,1.)),bkH(i+vec2(1.,1.)),f.x),f.y);}
float bkDry(vec2 q){return bkN(q*vec2(9.,1.1))*.55+bkN(q*vec2(23.,2.3)+7.)*.45;}
float bkWash(vec3 p){return bkN(p.xy*1.3+p.z*.9)*.6+bkN(p.zy*2.9-p.x*1.7)*.4-.5;}
`;

// late afternoon: a low warm sun, a grey-blue sky, haze like old paper
const H = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const SHOW_MOOD = { ...MOODS.day, horizon: H('#D9C6A8'), mid: H('#9CA9B2'), top: H('#4C6078'), glow: H('#F2C691'), ground: H('#8A8478'), cloudLit: H('#EBDCC2'), cloudShade: H('#87929E'),
  sunCol: H('#FFD7A2'), sunI: 2.7, fillTop: H('#A9BACA'), fillBottom: H('#8C7F6C'), fillI: 1.05, shadow: [.72, .77, .84], light: [1.32, 1.15, .94] };

export function inkLight(scene, { sun, fill, dome }, m = SHOW_MOOD) {
  for (const k of ['horizon', 'mid', 'top', 'glow', 'ground']) SKY[k] = m[k];
  sun.diffuse.set(...m.sunCol); sun.intensity = m.sunI; fill.diffuse.set(...m.fillTop); fill.groundColor.set(...m.fillBottom); fill.intensity = m.fillI;
  dome?.set(m); const d = sun.direction; TONES.sun.set(d.x, d.y, d.z).normalize(); TONES.shadow.set(...m.shadow); TONES.light.set(...m.light); TONES.amb.r = m.amb;
  TONES.haze.set(...m.horizon.map((v, i) => v * .45 + m.glow[i] * .55)); if (dome) scene.fogColor.set(...dome.haze()); }

// the same finish as the painted street (streetShow.js): no colour grade on top, a quiet cool corner, light grain
export function inkFinish(scene, tier, post) { const ip = scene.imageProcessingConfiguration, c = ip.colorCurves;
  ip.exposure = tier.phone ? 1 : 1.12; ip.contrast = tier.phone ? 1 : 1.14; ip.vignetteWeight = 2.2; ip.vignetteColor.set(.10, .12, .20, 0);
  if (c) { c.globalSaturation = 0; c.shadowsDensity = c.midtonesDensity = c.highlightsDensity = 0; c.shadowsSaturation = c.highlightsSaturation = 0; }
  if (post?.pipeline?.grainEnabled) post.pipeline.grain.intensity = 2; }

// ---- THE AIR ROUND A BEAST IN THE SKY: a washed sky, long brushed clouds, and a sea of cloud below with two tones and a brushed edge. No hills: they fly over nothing but cloud
// (screen(phone): a phone's shaders finish the colour themselves, a laptop does it in the last step of the picture)
export const screen = (code, phone) => phone ? code : code.replace(/pow\(([\w.]+|max\([\w.]+,0\.\)),vec3\(\.4545\)\)/g, '$1');
export const AIR = `
const vec3 HZC=vec3(.262,.321,.380),HZW=vec3(.773,.530,.297);
vec3 airAt(vec3 v,vec3 toSun){return mix(HZC,HZW,.16+.84*pow(max(dot(v,toSun),0.),2.2));}
`;
const SKYF = BRUSH + AIR + `varying vec3 d;uniform vec3 toSun;uniform float t;
void main(){vec3 v=normalize(d);float h=v.y,to=max(dot(v,toSun),0.);vec3 lo=airAt(v,toSun),c=mix(lo,vec3(.105,.150,.215),smoothstep(-.02,.95,pow(max(h,0.),.72)));
 float a=atan(v.x,v.z),seam=smoothstep(2.5,3.14159,a);vec2 q=vec2(a*2.1,h*7.5),q2=q-vec2(13.195,0.);                                  // (the two ends of the sky melt into each other behind the world)
 #define CL(p) (bkN((p)*vec2(.9,1.)+vec2(t*.010,(p).x*.22))*.58+bkN((p)*vec2(2.4,3.1)+vec2(t*.016,0.))*.28+bkN((p)*vec2(5.,11.))*.14)
 float w=mix(CL(q),CL(q2),seam),w2=mix(CL(q+vec2(.12,.30)),CL(q2+vec2(.12,.30)),seam),dry=mix(bkN(q*vec2(3.,26.)),bkN(q2*vec2(3.,26.)),seam);
 float k=smoothstep(.50,.62,w+(dry-.5)*.16)*smoothstep(.01,.10,h)*(1.-smoothstep(.42,.95,h)),lit=smoothstep(-.05,.10,w-w2+(dry-.5)*.08);
 c*=.95+.10*bkN(q*1.4+3.);c=mix(c,mix(vec3(.225,.262,.318),mix(vec3(.50,.46,.41),vec3(1.02,.74,.48),pow(to,1.5)),lit),k*.66);
 c+=vec3(.55,.36,.20)*pow(to,26.)*.50+vec3(.30,.19,.10)*pow(to,5.)*.26;c=mix(c,vec3(1.5,1.22,.92),smoothstep(.9988,.9992,to));gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
const SEAF = BRUSH + AIR + `varying vec3 w;uniform vec3 toSun,eye;uniform float t;
float c_(vec2 p){return bkN(p)*.56+bkN(p*2.3+4.)*.28+bkN(p*5.1+9.)*.16;}
void main(){vec2 p=w.xz*.0125+vec2(t*.006,t*.003),s=normalize(toSun.xz);float D=distance(w,eye),near=1.-smoothstep(120.,420.,D);
 float a=c_(p),b=c_(p+s*.26),dry=bkN(vec2(dot(p,vec2(s.y,-s.x))*26.,dot(p,s)*4.5));float l=(a-b)*2.5+(a-.5)*1.25+(dry-.5)*.34*near;
 float k1=smoothstep(-.10,.05,l),k2=smoothstep(.24,.44,l);vec3 c=mix(vec3(.118,.150,.200),vec3(.300,.300,.305),k1);c=mix(c,vec3(.660,.500,.340),k2);
 c+=vec3(.20,.09,.04)*exp(-pow((l-.30)*7.,2.))*.35;vec3 v=normalize(w-eye);c=mix(c,airAt(v,toSun),1.-exp(-pow(D/330.,1.35)*1.4));gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
export function inkAir(scene, sun, phone, { sea = null, dome = null } = {}) {
  const S = Effect.ShadersStore, head = 'precision highp float;\n', part = x => head + x.replace(/varying /g, '\nvarying ').replace(/uniform /g, '\nuniform ');
  S.inkSkyVertexShader = head + 'attribute vec3 position;\nuniform mat4 worldViewProjection;\nvarying vec3 d;\nvoid main(){d=position;vec4 p=worldViewProjection*vec4(position,1.);gl_Position=p.xyww;}'; S.inkSkyFragmentShader = screen(part(SKYF), phone);
  S.inkSeaVertexShader = head + 'attribute vec3 position;\nuniform mat4 world,viewProjection;\nvarying vec3 w;\nvoid main(){vec4 p=world*vec4(position,1.);w=p.xyz;gl_Position=viewProjection*p;}'; S.inkSeaFragmentShader = screen(part(SEAF), phone);
  let t = 0; const mats = [], make = (name, uniforms) => { const m = new ShaderMaterial(name, scene, { vertex: name, fragment: name }, { attributes: ['position'], uniforms: ['toSun', 'eye', 't', ...uniforms] }); m.backFaceCulling = false; m.onBindObservable.add(() => { const e = m.getEffect(), c = scene.activeCamera.globalPosition, d = sun.direction, l = Math.hypot(d.x, d.y, d.z); if (!e) return; e.setFloat3('toSun', -d.x / l, -d.y / l, -d.z / l); e.setFloat3('eye', c.x, c.y, c.z); e.setFloat('t', t); }); mats.push(m); return m; };
  if (dome) { dome.material = make('inkSky', ['worldViewProjection']); dome.material.disableDepthWrite = true; } if (sea) sea.material = make('inkSea', ['world', 'viewProjection']);
  scene.onBeforeRenderObservable.add(() => { t += scene.getEngine().getDeltaTime() / 1000; }); scene.fogColor.set(.655, .635, .605); return mats; }
