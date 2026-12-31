// THE SMOKE UNDER HER FIRE: a few smouldering tongues on her skin, and embers. (Her fire itself, the plumes, is in skreeFire.js.)
// SKREE'S POWER, SEEN: a smouldering red aura in the shape of flames. It starts as fire on his skin, turns to dark red smoke, and streams behind him.
// How anime draws an aura, and how it's done here:
//   - flames are SHAPES with an edge, not a blur: each tongue is cut out of moving noise, so it licks, splits and tears
//   - three flat tones, like ink and paint: a hot heart, crimson, and smoke that is nearly black
//   - it belongs to him: every tongue is fixed to a point on his skin and moves with that muscle (same bones as his body)
// One mesh, one draw call. HOW MANY tongues is the only thing that differs between a phone and a laptop: TONGUES
import { INKED } from '../style/caps.js';
import { screen } from '../style/beastink.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const TONGUES = { phone: 0, laptop: 0 }, EMBERS = { phone: 34, laptop: 80 };                // flames on her skin: none now, her feathers carry the fire (skreeFire.js). Embers: sparks that drift off her
const S = Effect.ShadersStore, NOISE = `float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}`;
S.skreeAuraVertexShader = `precision highp float;attribute vec3 position,normal;attribute vec4 tongue;   // tongue = corner across, corner along, seed, size
#include<bonesDeclaration>
#include<instancesDeclaration>
uniform mat4 viewProjection;uniform vec3 eye,wind;uniform float t,power;varying vec2 u;varying vec4 k;varying float em;
void main(){
#include<instancesVertex>
#include<bonesVertex>
 vec3 p=(finalWorld*vec4(position,1.)).xyz,N=normalize(mat3(finalWorld)*normal);float seed=tongue.z,age=fract(t*(.34+.26*fract(seed*7.13))+seed),fast=min(1.,length(wind)*.022);
 vec3 flow=normalize(vec3(0.,1.,0.)*(1.-.75*fast)+N*.55*(1.-.6*fast)-wind*.045);                       // still air: up, like a fire. At speed: straight back
 em=step(tongue.w,0.);if(em>.5){float w=(.030+.045*fract(seed*31.))*smoothstep(0.,.08,age)*(1.-age*.7)*step(.12,power);p+=N*(.2+.5*age)+flow*age*(3.2+5.*fract(seed*13.))*(1.+1.4*fast)+vec3(sin(age*7.+seed*40.),0.,cos(age*6.+seed*23.))*.5*age;vec3 V=normalize(eye-p),A=normalize(cross(V,vec3(.13,1.,.07)));p+=A*tongue.x*w+cross(A,V)*(tongue.y*2.-1.)*w*1.7;u=vec2(tongue.x,tongue.y*2.-1.);k=vec4(age,seed,power,1.);gl_Position=viewProjection*vec4(p,1.);return;}
 float grow=smoothstep(0.,.22,age)*(1.-.35*age),len=tongue.w*(2.9+3.6*fast)*grow*power,wide=tongue.w*(1.05+.35*age)*grow*power;
 p+=N*.05+flow*(age*tongue.w*(1.3+2.6*fast)-tongue.w*.35);vec3 side=cross(flow,normalize(eye-p));side/=max(length(side),.05);
 p+=side*tongue.x*wide+flow*(tongue.y*len-.15*len);u=vec2(tongue.x,tongue.y);k=vec4(age,seed,power,1.-smoothstep(.45,.92,dot(N,normalize(eye-p))));gl_Position=viewProjection*vec4(p,1.);}`;
S.skreeAuraFragmentShader = `precision highp float;varying vec2 u;varying vec4 k;varying float em;uniform float t;${NOISE}
void main(){if(em>.5){float d=abs(u.x)+abs(u.y);if(d>1.)discard;float q=(1.-k.x)*(.65+.35*sin(t*9.+k.y*50.))*smoothstep(0.,.3,k.z);vec3 e=mix(vec3(.42,.001,.010),vec3(1.,.060,.055),smoothstep(.75,.1,d+k.x*.6));gl_FragColor=vec4(pow(e,vec3(.4545))*q,q*.4);return;}
 float y=u.y,s=k.y*37.;float a=n(vec2(u.x*1.9+s,y*2.6-t*2.3+s)),b=n(vec2(u.x*4.4-s,y*5.6-t*4.2)),w=a*.58+b*.42;
 float body=(1.-y)*sqrt(max(y,0.)+.06)*1.75;float x=abs(u.x+(a-.5)*.9*y);float f=body-x-(w-.42)*(.55+1.1*y);                    // a teardrop, eaten away by the noise, more towards the tip
 if(f<0.)discard;float age=k.x,heat=clamp(f*1.25-age*1.15-y*.55+.42,0.,1.);float fw=max(fwidth(f),.01),edge=smoothstep(0.,fw*1.5+.03,f);
 vec3 smoke=vec3(.013,.002,.003),red=vec3(.21,.002,.006),hot=vec3(.86,.030,.018);vec3 c=mix(smoke,red,smoothstep(.28,.42,heat));c=mix(c,hot,smoothstep(.68,.82,heat));
 float al=edge*mix(.46,.80,smoothstep(.08,.30,heat))*(1.-smoothstep(.34,.62,age))*smoothstep(.12,.24,heat)*smoothstep(.05,.4,k.z)*k.w;if(al<.01)discard;   // (k.w: tongues that point straight at you fade, so the fire is round him and you still see him)
 gl_FragColor=vec4(pow(c,vec3(.4545))*al,al*mix(1.,.86,smoothstep(.4,.8,heat)));}`;                                              // (smoke covers what's behind it, fire adds to it)

export function makeAura(scene, skree, tier) {
  if (INKED) S.skreeAuraFragmentShader = screen(S.skreeAuraFragmentShader, !!tier.phone);
  const src = skree.hide, P = src.getVerticesData('position'), N = src.getVerticesData('normal'), J = src.getVerticesData('matricesIndices'), W = src.getVerticesData('matricesWeights'), n = P.length / 3, small = tier.phone || tier.name === 'LOW' ? 'phone' : 'laptop', fires = TONGUES[small], many = fires + EMBERS[small];
  const d = { p: [], n: [], j: [], w: [], t: [], i: [] }; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, bones = src.skeleton.bones.map(b => b.name);
  // where the fire sits: all over him, thickest on the wings, back and ruff, thin on the face so you can always see his eyes
  for (let c = 0, tries = 0; c < many && tries < many * 30; tries++) { const v = Math.floor(rnd() * n), b = bones[J[v * 4]]; const like = /Head|Jaw/.test(b) ? .12 : /Wing|Quill/.test(b) ? (c < fires ? .12 : .9) : /Paw|Pastern/.test(b) ? .35 : /Tail/.test(b) ? .8 : 1; if (rnd() > like * (/Neck/.test(b) ? .45 : 1)) continue; if (Math.abs(P[v * 3]) < .32 && P[v * 3 + 1] > 1.3 && P[v * 3 + 2] > -.28 && P[v * 3 + 2] < .42 && !/Wing_(Fore|Hand)/.test(b)) continue;   // (none round the saddle: you must always see the rider)
    const o = d.p.length / 3, sd = rnd(), size = (/Wing_Hand|Tail/.test(b) ? .75 : /Head|Paw/.test(b) ? .6 : 1.15) * (.7 + rnd() * .9);
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { d.p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); d.n.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); for (let q = 0; q < 4; q++) { d.j.push(J[v * 4 + q]); d.w.push(W[v * 4 + q]); } d.t.push(x, y, sd, c < fires ? size * 1.1 : -1); }
    d.i.push(o, o + 1, o + 2, o, o + 2, o + 3); c++; }
  const m = new Mesh('skreeAura', scene), vd = new VertexData(); vd.positions = d.p; vd.normals = d.n; vd.indices = d.i; vd.matricesIndices = d.j; vd.matricesWeights = d.w; vd.applyToMesh(m); m.setVerticesData('tongue', new Float32Array(d.t), false, 4);
  m.parent = src.parent; m.skeleton = src.skeleton; m.numBoneInfluencers = 4; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.setEnabled(false);
  const mat = new ShaderMaterial('skreeAura', scene, { vertex: 'skreeAura', fragment: 'skreeAura' }, { attributes: ['position', 'normal', 'tongue'], uniforms: ['world', 'viewProjection', 'eye', 'wind', 't', 'power'], needAlphaBlending: true });
  mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = Constants.ALPHA_PREMULTIPLIED; m.material = mat; let t = 0; const wind = new Vector3();
  return { mesh: m, tick(dt, power, vel) { t += dt; m.setEnabled(power > .03); Vector3.LerpToRef(wind, vel, 1 - Math.exp(-dt * 6), wind); mat.setFloat('t', t); mat.setFloat('power', Math.min(1, power)); mat.setVector3('wind', wind); mat.setVector3('eye', scene.activeCamera.globalPosition); } };
}

// TRAILS off the wing tips: white in clean air at speed, crimson when he burns. Two ribbons, 26 points each, one mesh
S.skreeTrailVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 u;void main(){u=uv;gl_Position=viewProjection*vec4(position,1.);}';
S.skreeTrailFragmentShader = 'precision highp float;varying vec2 u;uniform vec4 tint;void main(){float a=pow(1.-u.y,1.6)*(1.-pow(abs(u.x),2.))*tint.a;gl_FragColor=vec4(tint.rgb*a,a*.6);}';
export function makeTrails(scene, tips) {
  const L = 26, pos = new Float32Array(tips.length * L * 6), uv = [], idx = [], hist = tips.map(() => []); tips.forEach((_, k) => { for (let i = 0; i < L; i++) { uv.push(-1, i / (L - 1), 1, i / (L - 1)); if (i < L - 1) { const a = (k * L + i) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } } });
  const m = new Mesh('skreeTrails', scene), vd = new VertexData(); vd.positions = pos; vd.uvs = uv; vd.indices = idx; vd.applyToMesh(m, true); m.alwaysSelectAsActiveMesh = true; m.isPickable = false;
  const mat = new ShaderMaterial('skreeTrail', scene, { vertex: 'skreeTrail', fragment: 'skreeTrail' }, { attributes: ['position', 'uv'], uniforms: ['viewProjection', 'tint'], needAlphaBlending: true }); mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = Constants.ALPHA_PREMULTIPLIED; m.material = mat;
  const D = new Vector3(), E = new Vector3(), A = new Vector3(); let clock = 0, show = 0;
  return { mesh: m, tick(dt, amount, power) { show += (amount - show) * (1 - Math.exp(-dt * 5)); m.setEnabled(show > .02); clock += dt; const drop = clock > .022; if (drop) clock = 0; const eye = scene.activeCamera.globalPosition;
      tips.forEach((tip, k) => { const h = hist[k], p = tip.getAbsolutePosition(); if (drop || !h.length) { h.unshift(p.clone()); if (h.length > L) h.pop(); } else h[0].copyFrom(p);
        for (let i = 0; i < L; i++) { const q = h[Math.min(i, h.length - 1)], r = h[Math.min(i + 1, h.length - 1)]; q.subtractToRef(r, D); q.subtractToRef(eye, E); Vector3.CrossToRef(D, E, A); const l = A.length() || 1, w = (.05 + .22 * i / L) * (1 + power) / l, o = (k * L + i) * 6; pos[o] = q.x - A.x * w; pos[o + 1] = q.y - A.y * w; pos[o + 2] = q.z - A.z * w; pos[o + 3] = q.x + A.x * w; pos[o + 4] = q.y + A.y * w; pos[o + 5] = q.z + A.z * w; } });
      m.updateVerticesData('position', pos); const c = power; mat.setVector4('tint', { x: 1, y: 1 - .88 * c, z: 1 - .86 * c, w: show * .8 }); },
    clear() { hist.forEach(h => h.length = 0); } };
}

// SPEED LINES, as in manga: thin strokes in the air round the camera, stretched along the way he flies. They stand still in the world; he goes past them
S.speedLineVertexShader = `precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;uniform vec3 eye,vel;uniform float amount;varying vec2 u;varying float a;
void main(){float B=46.;vec3 c=mod(position*B-eye+B*.5,B)-B*.5+eye;vec3 d=normalize(vel+1e-4),s=normalize(cross(d,c-eye)+1e-4);float r=length(c-eye);vec3 p=c+d*uv.y*(2.+length(vel)*.05)+s*uv.x*.018*(.4+r*.05);u=uv;a=amount*smoothstep(5.,12.,r)*(1.-smoothstep(16.,23.,r));gl_Position=viewProjection*vec4(p,1.);}`;
S.speedLineFragmentShader = 'precision highp float;varying vec2 u;varying float a;uniform vec3 tint;void main(){float k=(1.-abs(u.y))*(1.-abs(u.x))*a;gl_FragColor=vec4(tint*k,k*.7);}';
export function makeSpeedLines(scene, many = 70) {
  const p = [], uv = [], i = []; for (let k = 0; k < many; k++) { const c = [Math.random(), Math.random(), Math.random()], o = k * 4; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...c); uv.push(x, y); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const m = new Mesh('speedLines', scene), vd = new VertexData(); vd.positions = p; vd.uvs = uv; vd.indices = i; vd.applyToMesh(m); m.alwaysSelectAsActiveMesh = true; m.isPickable = false;
  const mat = new ShaderMaterial('speedLine', scene, { vertex: 'speedLine', fragment: 'speedLine' }, { attributes: ['position', 'uv'], uniforms: ['viewProjection', 'eye', 'vel', 'amount', 'tint'], needAlphaBlending: true }); mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = Constants.ALPHA_PREMULTIPLIED; m.material = mat; let k = 0;
  return { mesh: m, tick(dt, amount, vel, power) { k += (amount - k) * (1 - Math.exp(-dt * 4)); m.setEnabled(k > .02); mat.setFloat('amount', k); mat.setVector3('vel', vel); mat.setVector3('eye', scene.activeCamera.globalPosition); mat.setVector3('tint', new Vector3(1, 1 - .6 * power, 1 - .6 * power)); } };
}
