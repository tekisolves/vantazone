// THE SKY SHE LIVES IN, and it does as she feels. One row of MOODS (moods.js) sets all of it: light, clouds, rain, lightning, wind.
//   SKY     a painted dome      SEA   the cloud floor      PUFFS   round clouds in front of it, lit in three soft tones like everything else
//   sky.tick(dt, mood)          sky.light = what Hena, the islands and the Runner are lit by          sky.part(point, radius) opens a hole in the clouds (her fire does that)
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { glide, clamp, near, smooth } from '../mount/spring.js';
import { linear } from './moods.js';
import { INKED } from '../../style/caps.js';
export const FLOOR = -30;                                                 // height of the cloud sea
const S = Effect.ShadersStore, NOISE = `float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}float fb(vec2 p){return n(p)*.52+n(p*2.1+7.)*.27+n(p*4.3-3.)*.14+n(p*8.7+1.)*.07;}`;
const LIT = `uniform vec3 sunDir,cloudA,cloudB,cloudC,haze,mood;
uniform vec4 hole;
uniform float flash;
`;
S.henaSkyVertexShader = `precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec3 eye;
varying vec3 d;
void main(){d=position;vec4 p=viewProjection*vec4(eye+position*900.,1.);gl_Position=p.xyww*vec4(1.,1.,.9999,1.);}`;
S.henaSkyFragmentShader = `precision highp float;
varying vec3 d;
uniform vec3 top,mid;
uniform float t,sun;
${LIT}${NOISE}
void main(){vec3 v=normalize(d);float y=v.y;vec3 c=mix(haze,mid,smoothstep(-.02,.22,y));c=mix(c,top,smoothstep(.14,.78,y));float s=max(dot(v,sunDir),0.);c+=vec3(1.,.86,.66)*(pow(s,700.)*3.+pow(s,42.)*.30+pow(s,5.)*.16)*sun;
 float a=atan(v.x,v.z),seam=smoothstep(2.4,3.14159,a);vec2 q=vec2(a*2.2,y*6.5),q2=q-vec2(13.823,0.);                   // (behind the world the two ends of the sky meet: they melt into each other there)
 float w=fb(q*vec2(1.,1.7)+vec2(t*.006,0.)),w2=fb(q*vec2(1.,1.7)+vec2(.10+t*.006,.16));if(seam>0.){w=mix(w,fb(q2*vec2(1.,1.7)+vec2(t*.006,0.)),seam);w2=mix(w2,fb(q2*vec2(1.,1.7)+vec2(.10+t*.006,.16)),seam);}float k=smoothstep(.52,.70,w+.10*smoothstep(.35,.05,y))*smoothstep(-.02,.10,y)*smoothstep(.62,.22,y);float lit=smoothstep(.0,.16,w-w2);c=mix(c,mix(cloudB,cloudA,lit),k*.72);     // far clouds: flat paint, one lit side
 c+=mood*flash*.5;gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
S.henaSeaVertexShader = `precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec3 eye;
uniform float t;
varying vec3 P;
varying float H;
${NOISE}
void main(){vec3 p=position;p.xz+=floor(eye.xz/20.)*20.;vec2 q=p.xz*.020+vec2(t*.012,t*.006);float r=length(position.xz);H=fb(q);p.y+=(H-.5)*26.*smoothstep(900.,60.,r)+(n(p.xz*.006)-.5)*16.;P=p;gl_Position=viewProjection*vec4(p,1.);}`;
S.henaSeaFragmentShader = `precision highp float;
varying vec3 P;
varying float H;
uniform vec3 eye;
uniform float t;
${LIT}${NOISE}
void main(){vec2 q=P.xz*.020+vec2(t*.012,t*.006);float e=.05,a=fb(q*1.6+.3*n(q*5.)),bx=fb(q*1.6+vec2(e,0.)*2.),bz=fb(q*1.6+vec2(0.,e)*2.);vec3 N=normalize(vec3(a-bx,.17,a-bz));float l=dot(N,sunDir)*.5+.5;vec3 c=mix(cloudC,cloudB,smoothstep(.36,.62,l+H*.25));c=mix(c,cloudA,smoothstep(.62,.86,l+H*.28-.1));
 float d=distance(P,eye);c=mix(c,haze,smoothstep(90.,620.,d));c+=mood*flash*.35*n(q*2.+9.);gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
S.henaPuffVertexShader = `precision highp float;
attribute vec3 position;
attribute vec4 q,o;
uniform mat4 viewProjection;
uniform vec3 eye;
uniform float t;
uniform vec4 hole;
varying vec2 u;
varying vec4 k;
varying vec3 X,Y,F;
void main(){vec3 c=o.xyz;c.x+=sin(t*.05+q.z*20.)*3.;c.y+=sin(t*.09+q.z*31.)*.8;F=normalize(eye-c);X=normalize(cross(vec3(0.,1.,0.),F));Y=cross(F,X);float open=1.-smoothstep(hole.w*.55,hole.w*1.25,distance(c,hole.xyz)*1.);float r=o.w*(1.-.55*open);vec3 p=c+X*q.x*r*1.35+Y*q.y*r*.86;p+=normalize(c-hole.xyz+1e-3)*open*o.w*.7;u=q.xy;float d=distance(c,eye);
 k=vec4(q.z,smoothstep(o.w*.55,o.w*1.7,d)*(1.-open),smoothstep(120.,620.,d),q.w);gl_Position=viewProjection*vec4(p,1.);}`;
S.henaPuffFragmentShader = `precision highp float;
varying vec2 u;
varying vec4 k;
varying vec3 X,Y,F;
uniform float t;
${LIT}${NOISE}
void main(){if(k.y<.01)discard;vec2 s=vec2(k.x*61.,k.x*17.);float a=fb(u*1.5+s+vec2(t*.015,0.)),b=n(u*5.5+s*2.-vec2(t*.03,0.));float r=length(u*vec2(1.,1.+.35*step(u.y,0.))),m=1.-r+(a-.5)*.85+(b-.5)*.16;float al=smoothstep(.08,.46,m)*k.y*k.w;if(al<.012)discard;                         // a round cloud, its edge eaten away by the wind
 float e=.09,dx=fb((u+vec2(e,0.))*1.5+s)-a,dy=fb((u+vec2(0.,e))*1.5+s)-a;vec3 N=normalize(X*(u.x*.9-dx*3.2)+Y*(u.y*1.0-dy*3.2+.12)+F*.55);float l=dot(N,sunDir)*.5+.5+.10*u.y;vec3 c=mix(cloudC,cloudB,smoothstep(.22,.50,l));c=mix(c,cloudA,smoothstep(.50,.80,l));c+=cloudA*.22*pow(max(0.,dot(-F,sunDir)),6.)*(1.-smoothstep(.1,.6,m));
 c=mix(c,haze,k.z);c+=mood*flash*.6*smoothstep(.4,.9,a);gl_FragColor=vec4(pow(c,vec3(.4545))*al,al);}`;
S.henaBoltVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 q;
uniform mat4 viewProjection;
varying vec2 u;
void main(){u=q;gl_Position=viewProjection*vec4(position,1.);}`;
S.henaBoltFragmentShader = `precision highp float;
varying vec2 u;
uniform vec3 mood;
uniform float flash;
void main(){float e=abs(u.x),a=(exp(-e*e*40.)+.30*exp(-e*4.)*(1.-e))*flash;gl_FragColor=vec4(mix(mood,vec3(1.),exp(-e*e*60.))*a,a*.2);}`;

// PAINTED INK: the edge between light and shade on a cloud is dragged with a dry brush, and there are two tones and a little glow between them, not three soft ones
if (INKED) { const go = (k, a, b) => { const was = S[k]; S[k] = was.replace(a, b); if (S[k] === was) throw new Error('weather.js: could not repaint ' + k); };
  go('henaSkyFragmentShader', 'float lit=smoothstep(.0,.16,w-w2);', 'float dry=n(q*vec2(3.,26.));k=smoothstep(.50,.64,w+(dry-.5)*.17+.10*smoothstep(.35,.05,y))*smoothstep(-.02,.10,y)*smoothstep(.70,.22,y);float lit=smoothstep(-.02,.11,w-w2+(dry-.5)*.08);');
  go('henaSkyFragmentShader', 'c+=vec3(1.,.86,.66)*(pow(s,700.)*3.+pow(s,42.)*.30+pow(s,5.)*.16)*sun;', 'c=mix(c,vec3(.773,.530,.297),.70*pow(s,2.4)*smoothstep(.75,.0,y)*min(sun,1.));c+=vec3(1.,.74,.46)*(pow(s,700.)*2.+pow(s,26.)*.32+pow(s,5.)*.12)*sun;');
  go('henaSkyFragmentShader', 'c+=mood*flash*.5;', 'c+=mix(mood,vec3(.62,.68,.78),.6)*flash*.26;');
  go('henaSeaFragmentShader', /vec3 c=mix\(cloudC,cloudB[\s\S]*?-\.1\)\);/, 'vec2 sd=normalize(sunDir.xz);float d0=distance(P,eye),dry=n(vec2(dot(q,vec2(sd.y,-sd.x))*17.,dot(q,sd)*3.)),z=(l-.5)*1.5+(H-.5)*1.1-.20+(dry-.5)*.30*(1.-smoothstep(120.,420.,d0));vec3 c=mix(cloudC,cloudB,smoothstep(-.20,-.04,z));c=mix(c,cloudA,smoothstep(.20,.38,z));c+=cloudA*vec3(.30,.18,.10)*exp(-pow((z-.29)*7.,2.));');
  go('henaPuffFragmentShader', 'vec3 c=mix(cloudC,cloudB,smoothstep(.22,.50,l));c=mix(c,cloudA,smoothstep(.50,.80,l));', 'l+=(n(vec2(u.x*3.+s.x,u.y*15.+u.x*4.))-.5)*.20;vec3 c=mix(cloudC,cloudB,smoothstep(.30,.42,l));c=mix(c,cloudA,smoothstep(.60,.74,l));'); }
export class Weather {
  constructor(scene, hena, tier, beds = []) { this.scene = scene; this.hena = hena; const phone = !!tier.phone; this.t = 0; this.now = { dark: 0, rain: 0, storm: 0, wind: .25, sun: 1, tint: [1, 1, 1], orb: [.3, .6, 1] }; this.flash = 0; this.nextBolt = 2; this.hole = new Vector4(0, -999, 0, 1); this.holeK = 0;
    const U = ['viewProjection', 'eye', 't', 'sunDir', 'cloudA', 'cloudB', 'cloudC', 'haze', 'mood', 'hole', 'flash', 'top', 'mid', 'sun'], mats = this.mats = [], mat = (name, attributes, blend) => { const m = new ShaderMaterial(name, scene, { vertex: name, fragment: name }, { attributes, uniforms: U, needAlphaBlending: !!blend }); m.backFaceCulling = false; if (blend) { m.disableDepthWrite = true; m.alphaMode = Constants.ALPHA_PREMULTIPLIED; } m.onBindObservable.add(() => m.getEffect()?.setVector3('eye', scene.activeCamera.globalPosition)); mats.push(m); return m; };
    const dome = CreateSphere('henaSky', { diameter: 2, segments: 12 }, scene); dome.material = mat('henaSky', ['position']); dome.material.disableDepthWrite = true;
    // the sea: rings that get wider further out
    const pos = [], idx = [], A = phone ? 56 : 96, R = phone ? 34 : 60; for (let i = 0; i <= R; i++) for (let k = 0; k <= A; k++) { const r = 900 * (i / R) ** 1.9, a = k / A * Math.PI * 2; pos.push(Math.cos(a) * r, FLOOR, Math.sin(a) * r); } for (let i = 0; i < R; i++) for (let k = 0; k < A; k++) { const a = i * (A + 1) + k, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } const make = (name, d, ix, m) => { const e = new Mesh(name, scene), vd = new VertexData(); vd.positions = d.position; vd.indices = ix; vd.applyToMesh(e, true); for (const [k, [a, s]] of Object.entries(d.more || {})) e.setVerticesData(k, new Float32Array(a), false, s); e.material = m; return e; }; const sea = make('henaSea', { position: pos }, idx, mat('henaSea', ['position']));
    // the round clouds: a bank out at sea, some at the feet of every island, and a bed for her to lie in
    let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, puffs = []; for (const b of beds) for (let i = 0; i < Math.round(b.many * (phone ? .6 : 1)); i++) { const a = rnd() * 6.283, r = b.r * (b.ring ? .82 + .4 * rnd() : Math.sqrt(rnd())); puffs.push([b.x + Math.cos(a) * r, b.y + (rnd() - .5) * (b.tall || 5), b.z + Math.sin(a) * r, b.size * (.7 + .7 * rnd()), b.thick ?? 1]); }
    for (let i = 0; i < (phone ? 34 : 70); i++) { const a = rnd() * 6.283, r = 130 + 300 * rnd(); puffs.push([Math.cos(a) * r, FLOOR + 6 + 34 * rnd() * rnd(), Math.sin(a) * r, 16 + 30 * rnd(), 1]); }
    this.puffs = puffs; this.many = puffs.length; const P = new Float32Array(this.many * 12), q = [], o = this.o = new Float32Array(this.many * 16), I = []; puffs.forEach((p, i) => { const s = rnd(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.push(x, y, s, p[4]); const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); }); const pm = this.pm = make('henaPuffs', { position: P, more: { q: [q, 4] } }, I, mat('henaPuff', ['position', 'q', 'o'], true)); pm.setVerticesData('o', o, true, 4); this.q = q; this.order = puffs.map((_, i) => i); this.qs = puffs.map((_, i) => q.slice(i * 16, i * 16 + 16)); pm.setVerticesData('q', new Float32Array(q), true, 4); this.sorted = 0;
    this.bolt = make('henaBolt', { position: new Float32Array(22 * 6), more: { q: [Array.from({ length: 22 }, (_, i) => [-1, i / 21, 1, i / 21]).flat(), 2] } }, Array.from({ length: 21 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat(), mat('henaBolt', ['position', 'q'], true)); this.bolt.setEnabled(false); this.boltP = new Float32Array(22 * 6);
    for (const m of [dome, sea, pm, this.bolt]) { m.isPickable = false; m.alwaysSelectAsActiveMesh = true; } dome.renderingGroupId = 0; dome.alphaIndex = -10; pm.alphaIndex = 1;                       // (clouds first, then everything that glows, or a cloud behind her fire would be painted over it)
    this.meshes = [dome, sea, pm]; this.sort(true); }
  // far clouds first, so they lie over each other the right way (a few times a second is enough)
  sort(force) { if (!force && this.t - this.sorted < .25) return; this.sorted = this.t; const e = this.scene.activeCamera?.globalPosition || Vector3.Zero(), P = this.puffs, d = P.map(p => (p[0] - e.x) ** 2 + (p[1] - e.y) ** 2 + (p[2] - e.z) ** 2); this.order.sort((a, b) => d[b] - d[a]); const o = this.o, q = this.qbuf || (this.qbuf = new Float32Array(this.many * 16)); this.order.forEach((j, i) => { const p = P[j]; for (let c = 0; c < 4; c++) { const k = (i * 4 + c) * 4; o[k] = p[0]; o[k + 1] = p[1]; o[k + 2] = p[2]; o[k + 3] = p[3]; } q.set(this.qs[j], i * 16); }); this.pm.updateVerticesData('o', o); this.pm.updateVerticesData('q', q); }
  part(p, r, k) { this.hole.x = p.x; this.hole.y = p.y; this.hole.z = p.z; this.holeR = r; this.holeWant = k; }
  // lightning that finds HER: the same bolt, but it ends where you say
  strikeAt(P) { this.strike(this.scene.activeCamera.globalPosition, P); }
  strike(e, hit) { const a = Math.random() * 6.283, r = 70 + Math.random() * 120, B = hit ? hit.add(new Vector3(-26, 88, -34)) : new Vector3(Math.cos(a) * r, 95, Math.sin(a) * r), E = hit || B.add(new Vector3((Math.random() - .5) * 60, -125, (Math.random() - .5) * 60)), P = this.boltP, side = Vector3.Cross(E.subtract(B), e.subtract(B)).normalize(); let j = new Vector3(); for (let i = 0; i < 22; i++) { const u = i / 21, p = Vector3.Lerp(B, E, u); j = j.scale(.72).add(new Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).scale(9)); p.addInPlace(j.scale(Math.sin(u * 3.1))); const w = 2.4 * (1 - u * .75); P.set([p.x - side.x * w, p.y - side.y * w, p.z - side.z * w, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w], i * 6); } this.bolt.updateVerticesData('position', P); this.flash = 1; this.onStrike?.(); }
  tick(dt, W) { this.t += dt; const n = this.now, k = near(dt, 1.1), eye = this.scene.activeCamera.globalPosition; for (const a of ['dark', 'rain', 'storm', 'wind', 'sun']) n[a] += (W[a] - n[a]) * k; const T = linear(W.sky); n.tint = n.tint.map((x, i) => x + (T[i] - x) * k); const D = n.dark, tint = n.tint, L = this.hena.light;
    this.flash = this.flash > .04 ? this.flash * Math.exp(-dt * (7 + 6 * Math.random())) : 0; if (n.storm > .5 && (this.nextBolt -= dt) < 0) { this.nextBolt = 1.4 + Math.random() * 4.5; this.strike(eye); } this.bolt.setEnabled(this.flash > .06); this.holeK += ((this.holeWant || 0) - this.holeK) * near(dt, this.holeWant ? 1.2 : .25); this.hole.w = Math.max(.01, (this.holeR || 1) * this.holeK);
    const I = INKED, mix = (a, b) => a.map((x, i) => (x + (b[i] - x) * D) * tint[i]), V = a => new Vector3(...a); const cA = mix(I ? [.66, .50, .345] : [.90, .80, .70], I ? [.20, .185, .185] : [.30, .29, .34]), cB = mix(I ? [.285, .290, .300] : [.47, .56, .70], I ? [.088, .094, .112] : [.135, .14, .19]), cC = mix(I ? [.112, .145, .196] : [.20, .29, .46], I ? [.030, .036, .050] : [.05, .055, .09]), haze = mix(I ? [.345, .350, .350] : [.52, .58, .68], I ? [.140, .148, .168] : [.17, .17, .235]), top = mix(I ? [.092, .135, .198] : [.028, .095, .30], I ? [.034, .042, .060] : [.016, .018, .040]), mid = mix(I ? [.205, .240, .285] : [.17, .33, .60], I ? [.082, .092, .116] : [.07, .075, .12]), S_ = I ? [.58, .44, -.50] : [.46, .52, -.42], l = Math.hypot(...S_), sun = V(S_.map(x => x / l)), orb = this.hena.orb.col;
    for (const m of this.mats) { m.setFloat('t', this.t); m.setVector3('sunDir', sun); m.setVector3('cloudA', V(cA)); m.setVector3('cloudB', V(cB)); m.setVector3('cloudC', V(cC)); m.setVector3('haze', V(haze)); m.setVector3('top', V(top)); m.setVector3('mid', V(mid)); m.setFloat('sun', n.sun); m.setVector3('mood', orb); m.setFloat('flash', this.flash); m.setVector4('hole', this.hole); }
    L.sun.copyFrom(sun); const f = this.flash * .7; L.sunCol.set(((I ? 1.80 : 1.0) * n.sun * tint[0] + f) * (1 - .35 * D), ((I ? 1.32 : .87) * n.sun * tint[1] + f) * (1 - .35 * D), ((I ? .86 : .70) * n.sun * tint[2] + f) * (1 - .3 * D)); L.sky.set(...mix(I ? [.33, .40, .52] : [.36, .45, .62], I ? [.25, .28, .35] : [.27, .28, .38])).scaleInPlace(1); L.ground.set(...mix(I ? [.25, .222, .212] : [.27, .27, .31], [.11, .11, .14])); L.fog.set(...haze); L.fogR.set(70, 520, .96, 0); L.wet += (n.rain - L.wet) * k; L.flash = this.flash; L.aura = (I ? .13 : .42) + (I ? .60 : .55) * D; this.hena.windy = n.wind; this.sort(); }
  // the game's own lamps follow, so the Runner and Skree stand in the same weather
  lamps(sun, fill) { const n = this.now, D = n.dark; sun.direction.copyFrom(this.hena.light.sun).scaleInPlace(-1); sun.intensity = 2.6 * clamp(n.sun, .2, 1.1) * (1 - .4 * D) + this.flash * 1.5; sun.diffuse = INKED ? new Color3(1, .84, .63) : new Color3(1, .90, .76); fill.intensity = 1.1 * (1 - .45 * D) + this.flash; fill.diffuse = INKED ? new Color3(.67, .74, .80) : new Color3(.78, .86, 1); fill.groundColor = INKED ? new Color3(.55, .50, .43) : new Color3(.62, .60, .62); this.scene.fogColor.set(...['x', 'y', 'z'].map(a => this.hena.light.fog[a] ** .4545)); }
}
