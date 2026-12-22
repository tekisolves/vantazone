// THE WORD BECOMES THE THING (0.65). One look for every power in the game, and nobody else's.
//
// On this island magic is a language: the Signal still answers to Vantic, and a power is a word said out loud (LANGUAGE.md). So a power
// LOOKS like a word being said: his mark, the open ring with its stem, draws itself in the air with the word's own letters running round it,
// and then the thing happens. Learn the letters and you can read what is about to hit you.
//
// Three shapes, always in this order, so a fight stays readable (Riot's VFX guide: one main shape that tells you what and where, softer
// extras under it; the player must never lose the character behind the effect):
//   SEAL    the ring + stem + letters, facing the way the power goes. It writes itself in ~0.12 s, holds, and breaks outward as the power leaves.
//   IMPACT  one drawn star, ink edge first, white heart, hollow within 3 frames: the impact frame of TV anime. Never a ball of light over the hero.
//   SHELL   (big blasts) a thin rim of air with ink hatching that breaks up as it grows. You always see through it.
// Colours: SIGNAL blue-green is force, HALO gold is his fire, BONE is stillness. EMBER red stays the enemy's (IDENTITY.md).
// Cost: 3 quads + 1 sphere, 3 small shaders, one 256 px texture per word, made when first said. Nothing is drawn when nothing is happening.
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { BRUSH, brushTexture } from '../style/brush.js';
import { INK, vantic } from '../style/identity.js';

export const SCHOOL = { signal: INK.signal, fire: INK.halo, still: INK.bone, dark: '#7A3CFF' };
// (no // comments inside the shaders: Babylon cuts shader text at every ';', comments too)
const S = Effect.ShadersStore, V = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 q;void main(){q=uv*2.-1.;gl_Position=worldViewProjection*vec4(position,1.);}';
const INKC = 'const vec3 INK=vec3(.043,.039,.063);float h1(float n){return fract(sin(n*127.1)*43758.5453);}';
S.sigSealVertexShader = S.sigStarVertexShader = V;
// seal: t = how much is written (0..1), out_ = how far it has broken outward (0..1), k = power
S.sigSealFragmentShader = `precision highp float;varying vec2 q;uniform sampler2D word;uniform vec3 tint;uniform float t,out_,k,time;uniform sampler2D brush;${INKC}
float line(float d,float w){return 1.-smoothstep(w,w+.012,abs(d));}
void main(){float g=1.+out_*.55;vec2 p=q*g;float r=length(p),an=atan(p.x,p.y);if(r>1.)discard;
 float A=abs(an)/3.14159,wr=step(A,t*1.02);float gap=smoothstep(.075,.09,A);
 float sw=.016+.022*A,o2=.006+.008*smoothstep(.2,.8,.5+.5*sin(an*3.+1.));float a=line(r-.58,sw)*wr*gap+line(r-.945,o2)*wr*smoothstep(.02,.10,abs(fract(an*.4775+.25)-.5));
 a+=line(p.x,.010+.026*smoothstep(-.93,-.6,p.y))*step(p.y,-.58)*step(-.93,p.y)*step(.6,t);
 float s=time*(.35+.5*k),c1=cos(s),s1=sin(s);vec2 u=mat2(c1,-s1,s1,c1)*p;float w=texture2D(word,u*.5+.5).a*wr;
 float i=max(a,w);float ed=max(line(r-.58,sw+.022)*wr*gap,max(max(line(r-.945,o2+.012)*wr*.8,line(p.x,.045)*step(p.y,-.55)*step(-.95,p.y)*step(.6,t)),max(texture2D(word,u*.5+.5+vec2(.010,-.010)).a,texture2D(word,u*.5+.5-vec2(.010,-.010)).a)*wr));
 float br=1.-out_;vec3 nb=texture2D(brush,p*.55+.2).rgb;float dis=smoothstep(out_*1.1-.10,out_*1.1,nb.r+.08)*(.62+.38*smoothstep(.3,.6,nb.b));
 vec3 col=mix(INK,mix(tint,vec3(1.),.35+.5*k*w),smoothstep(.2,.8,i));float al=max(i,ed*.75)*dis*min(1.,br*2.);if(al<.01)discard;gl_FragColor=vec4(col,al);}`;
// star: the impact frame. seed makes each one different
S.sigStarFragmentShader = `precision highp float;varying vec2 q;uniform vec3 tint;uniform float t,seed,k;${INKC}
float edge(float an,float n,float s){float x=(an/6.28318+.5)*n,i=floor(x),f=fract(x);float a=h1(mod(i,n)+s),b=.32+.68*a*a;float sp=pow(max(0.,1.-abs(f-.5)*2.),1.7);return mix(.30,b,sp);}
void main(){float r=length(q),an=atan(q.y,q.x),n=11.+floor(k*6.);float e=edge(an,n,seed)*(.62+.38*min(1.,t*5.))*1.02;float in_=smoothstep(.12,1.,t);
 float hole=e*in_*(.9+.25*h1(floor(an*7.)+seed));if(r>e||r<hole)discard;float m=e-r,mh=r-hole;float ink=1.-smoothstep(.02,.045,min(m,mix(1.,mh,step(.02,in_))));
 vec3 c=mix(vec3(1.),tint,smoothstep(.15,.75,r/e)*.9+.25*in_);c=mix(c,INK,ink);gl_FragColor=vec4(c,1.-smoothstep(.8,1.,t));}`;
// shell (0.91): a painted ball of air. It tears open along the brush's own shapes as it grows, ink on the torn edge (it broke up in square tiles before)
S.sigShellVertexShader = 'precision highp float;attribute vec3 position,normal;uniform mat4 world,viewProjection;varying vec3 w;void main(){vec4 p=world*vec4(position*1.035,1.);w=p.xyz;gl_Position=viewProjection*p;}';
S.sigShellFragmentShader = `precision highp float;varying vec3 w;uniform vec3 eye,tint;uniform vec4 c4;uniform float t,seed;${INKC}${BRUSH}
void main(){float u;vec3 p=ball(eye,w,c4.xyz,c4.w,gl_FrontFacing,u);if(u>1.)discard;float f=1.-sqrt(max(0.,1.-u*u));vec2 fl=flow(p*1.3,seed+t*2.,.026);float g=fl.y*.8+.16-t*.95+.25*f;if(g<0.)discard;
 float torn=1.-smoothstep(.015,.05,g),rim=smoothstep(.45,.95,f),ink=smoothstep(.90,.95,f)*(1.-smoothstep(.985,1.,u));ink=max(ink,torn*.8*smoothstep(.05,.2,t));
 float a=(rim*.55+fl.x*.45*(.35+f)+ink*.85)*(1.-smoothstep(.6,1.,t));if(a<.01)discard;gl_FragColor=vec4(mix(mix(tint,vec3(1.),clamp(rim*.4+fl.x*.5,0.,1.)),INK,ink),min(a,1.));}`;
// the orb: a held power. 0.91 a drop of living light: a white heart, currents turning over in it, one thin dark drawn edge. Its shading is worked out per
// pixel, so a small ball is as round as a big one (it was a beach ball)
S.sigOrbVertexShader = 'precision highp float;attribute vec3 position,normal;uniform mat4 world,viewProjection;varying vec3 n,w,o;void main(){vec4 p=world*vec4(position,1.);w=p.xyz;o=position;n=mat3(world)*normal;gl_Position=viewProjection*p;}';
S.sigOrbFragmentShader = `precision highp float;varying vec3 n,w,o;uniform vec3 eye,tint;uniform float time,k;${INKC}${BRUSH}
void main(){float f=abs(dot(normalize(n),normalize(eye-w)));vec2 fl=flow(normalize(o)*1.6,time*5.,.09);float heart=smoothstep(.40,.98,f+(fl.y-.5)*.45);
 vec3 c=mix(tint*.62,tint,smoothstep(.25,.6,f+(fl.y-.5)*.5));c=mix(c,vec3(1.),clamp(heart*(.75+.35*k)+fl.x*.6,0.,1.));c=mix(INK,c,smoothstep(.10,.24,f));gl_FragColor=vec4(c,1.);}`;

export function orbMaterial(scene, hex) { const m = new ShaderMaterial('sigOrb', scene, { vertex: 'sigOrb', fragment: 'sigOrb' }, { attributes: ['position', 'normal'], uniforms: ['world', 'viewProjection', 'eye', 'tint', 'time', 'k'], samplers: ['brush'] }); m.setTexture('brush', brushTexture(scene));
  m.setColor3('tint', Color3.FromHexString(hex)); let T = 0; m.setFloat('k', .5); m.onBind = () => { const e = m.getEffect(), c = scene.activeCamera; T = performance.now() / 1000 % 1000; e.setVector3('eye', c.globalPosition); e.setFloat('time', T); }; return m; }

// a word written round a ring, one syllable at a time (a consonant and the vowel mark above it are one shape)
const words = new WeakMap();
export function wordTexture(scene, word) {
  let W = words.get(scene); if (!W) words.set(scene, W = new Map()); if (W.has(word)) return W.get(word);
  const N = 256, t = new DynamicTexture('word_' + word, { width: N, height: N }, scene, true), g = t.getContext(), syl = vantic(word).replace(/ /g, '').match(/'?[^aeiou']?[aeiou]?/g).filter(Boolean); t.hasAlpha = true;
  const paint = () => { g.clearRect(0, 0, N, N); g.fillStyle = '#fff'; g.font = "36px 'VZ Vantic'"; g.textAlign = 'center'; g.textBaseline = 'middle'; const per = syl.length + 1, reps = Math.max(2, Math.round(13 / per)), n = per * reps;
    for (let i = 0; i < n; i++) { const s = i % per; g.save(); g.translate(N / 2, N / 2); g.rotate(i / n * Math.PI * 2); g.translate(0, -N * .383); if (s < syl.length) g.fillText(syl[s], 0, 0); else { g.beginPath(); g.arc(0, 2, 2.4, 0, 7); g.fill(); } g.restore(); } t.update(true); };
  paint(); document.fonts?.load("30px 'VZ Vantic'").then(paint).catch(() => {}); W.set(word, t); return t; }

export function makeGlyphs(scene, tier = {}) {
  const mat = (n, uniforms, samplers = []) => { const m = new ShaderMaterial(n, scene, { vertex: n, fragment: n }, { attributes: ['position', 'uv', 'normal'], uniforms: ['world', 'viewProjection', 'worldViewProjection', ...uniforms], samplers, needAlphaBlending: true }); m.alphaMode = 2; m.backFaceCulling = false; m.disableDepthWrite = true; return m; };
  const quad = (name, m) => { const q = CreatePlane(name, { size: 1 }, scene); q.material = m; q.isPickable = false; q.alwaysSelectAsActiveMesh = true; q.setEnabled(false); return q; };
  const seals = [0, 1, 2].map(i => ({ q: quad('sigSeal' + i, mat('sigSeal', ['tint', 't', 'out_', 'k', 'time'], ['word', 'brush'])), live: false, t: 0, at: new Vector3(), dir: new Vector3(0, 0, 1) }));
  const stars = [0, 1, 2].map(i => ({ q: quad('sigStar' + i, mat('sigStar', ['tint', 't', 'seed', 'k'])), t: -1, life: 1, r: 1 }));
  const shell = CreateSphere('sigShell', { diameter: 2, segments: tier.phone ? 12 : 20 }, scene); shell.material = mat('sigShell', ['eye', 'tint', 't', 'seed', 'c4'], ['brush']); shell.material.setTexture('brush', brushTexture(scene)); shell.isPickable = false; shell.alwaysSelectAsActiveMesh = true; shell.setEnabled(false); let sh = null, T = 0;
  for (const s of seals) { s.q.alphaIndex = 40; s.q.material.setTexture('brush', brushTexture(scene)); s.q.material.setTexture('word', wordTexture(scene, 'rilu')); } for (const s of stars) s.q.alphaIndex = 42; shell.alphaIndex = 38;
  const col = c => Color3.FromHexString(SCHOOL[c] || c || SCHOOL.signal), face = (q, at, dir) => { q.position.copyFrom(at); q.lookAt(at.subtract(dir)); };
  const api = {
    // say a word: returns the seal. follow() gives where it is and which way it faces, every frame, while it is held; let go = it breaks outward
    say(word, at, dir, { colour = 'signal', r = .55, k = .5, hold = .12, follow = null, frozen = false } = {}) {
      const s = seals.find(x => !x.live) || seals.reduce((a, b) => (a.t > b.t ? a : b)); Object.assign(s, { live: true, t: 0, off: -1, r, k, hold, follow, word, frozen }); s.at.copyFrom(at); s.dir.copyFrom(dir).normalize(); const M = s.q.material; M.setTexture('word', wordTexture(scene, word)); M.setColor3('tint', col(colour)); s.q.setEnabled(true); return s; },
    release(s) { if (s && s.live && s.off < 0) s.off = 0; },
    // the impact frame, r metres across, always facing the camera
    star(at, r = 1, colour = 'signal', k = .5) { const s = stars.reduce((a, b) => (a.t < 0 ? a : b.t < 0 ? b : a.t > b.t ? a : b)); s.t = 0; s.life = .13 + .10 * k; s.r = r; { const c = scene.activeCamera.globalPosition, d = c.subtract(at), l = d.length() || 1; s.q.position.copyFrom(at).addInPlace(d.scale(Math.min(.55, l * .25) / l)); }   // (drawn a little in front of what was hit, or half of it is inside his chest)
      const M = s.q.material; M.setColor3('tint', col(colour)); M.setFloat('seed', Math.random() * 50); M.setFloat('k', k); s.q.setEnabled(true); },
    shell(at, r, colour = 'signal', life = .34) { sh = { t: 0, r, life }; shell.position.copyFrom(at); shell.material.setColor3('tint', col(colour)); shell.material.setFloat('seed', Math.random() * 50); shell.setEnabled(true); },
    get live() { return seals.filter(s => s.live).map(s => s.word); },
    update(dt) { T += dt; const cam = scene.activeCamera;
      for (const s of seals) { if (!s.live) continue; s.t += dt; if (s.follow && s.off < 0) { const f = s.follow(); if (f) { s.at.copyFrom(f.at); s.dir.copyFrom(f.dir).normalize(); s.k = f.k ?? s.k; s.r = f.r ?? s.r; } else s.off = 0; } else if (s.off < 0 && s.t > s.hold) s.off = 0;
        if (s.off >= 0) { s.off += dt / .22; if (s.off >= 1) { s.live = false; s.follow = null; s.q.setEnabled(false); continue; } }
        const e = Math.max(0, s.off), M = s.q.material; face(s.q, s.at, s.dir); s.q.scaling.setAll(s.r * 2 * (.86 + .14 * Math.min(1, s.t / .12)) * (1 + e * .5)); M.setFloat('t', Math.min(1, s.t / .12)); M.setFloat('out_', e); M.setFloat('k', s.k); M.setFloat('time', s.frozen ? 0 : T); }   // (frozen: stillness doesn't turn)
      for (const s of stars) { if (s.t < 0) continue; s.t += dt; if (s.t >= s.life) { s.t = -1; s.q.setEnabled(false); continue; } s.q.scaling.setAll(s.r); s.q.lookAt(s.q.position.scale(2).subtract(cam.globalPosition)); s.q.material.setFloat('t', s.t / s.life); }
      if (sh) { sh.t += dt; const u = sh.t / sh.life; if (u >= 1) { sh = null; shell.setEnabled(false); } else { shell.scaling.setAll(sh.r * (1 - Math.pow(1 - u, 3))); shell.material.setFloat('t', u); shell.material.setVector4('c4', new Vector4(shell.position.x, shell.position.y, shell.position.z, shell.scaling.x)); shell.material.setVector3('eye', cam.globalPosition); } } } };
  return api;
}
