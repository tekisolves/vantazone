// SKREE'S FIRE: a phoenix. Her fire is not round her, it GROWS OUT OF HER FEATHERS: every long feather carries a flame shaped like a feather, and three long streamers follow her tail.
// WHAT MAKES IT HERS (and never Hena's). Hena is blue: weather, cloud, slow flowing water. Skree is crimson: ember, plumage, something that burns and is not burnt.
// WHAT MAKES IT ELEGANT
//   - few shapes, long and slow. One clean curve each, with a bright quill, and the edge cut into a few hooked licks. No noise you can't read
//   - it starts at her heart and runs outward: neck, back, wings to the last finger, tail. It goes out the other way round
//   - it bends with the feather it grows from, and then with the wind
// Cost: 2 draw calls, no pictures. Want to change something? PLUMES: how long and wide per kind of feather. RAMP (in the shader): the colours. STREAMERS: the tail
import { INKED } from '../style/caps.js';
import { BRUSH, screen } from '../style/beastink.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

// long: length as a share of its feather, wide: width as a share of its length, from: where on the feather it starts, late: how far from the heart (0 first .. 1 last), angry: how much of it shows when she's only cross
export const PLUMES = { finger: { long: 1.15, wide: .135, from: .50, late: u => .42 + .30 * u, angry: 0 }, broad: { long: .95, wide: .20, from: .62, late: u => .14 + .30 * u, angry: 0 }, crown: { long: 2.7, wide: .15, from: .5, late: u => .18 + .06 * u, angry: .30 }, nape: { long: 1.7, wide: .17, from: .6, late: u => .16 - .10 * u, angry: .42 }, ridge: { long: 2.3, wide: .17, from: .6, late: u => .12 + .24 * u, angry: .36 }, tuft: { long: 1.7, wide: .17, from: .6, late: () => .50, angry: .25 } };
// THE MANTLE: her tie to the dark path. A few big, slow flames behind the others: a heart as black as ink, and a crimson edge. They rise from her shoulders, back and haunches, never round the saddle and never across her face.
// many: how many on a phone and on a laptop, long: metres (shortest, longest), wide: as a share of the length, on: the muscles they grow from
export const MANTLE = { many: { phone: 9, laptop: 16 }, long: [4.2, 7.4], wide: .17, on: /^(Chest|Hips|Spine|Tail1|Tail2|Hind_Upper_[LR]|Front_Upper_[LR])$/ };
export const STREAMERS = { long: [1.0, .74, .74], points: 14, link: .92, wide: .80 };                   // the middle one longest. metres between points, and half a width
const S = Effect.ShadersStore, SEG = 7;
// the shape and the colours, shared by plumes and streamers. x: across -1..1, y: along 0..1
const LEAF_OLD = `
float licks(float x,float y,float seed,float t){float v=y*4.6-abs(x)*1.1-t*.55+seed*9.;float f=fract(v);return (1.-f)*(1.-f)*(.65+.35*sin(floor(v)*7.3+seed*20.));}      // hooked cuts along the edge, sliding outwards
vec4 flame(float x,float y,float h,float seed,float t,float lit){float cut=licks(x+step(0.,x)*.37,y,seed,t)*.42*smoothstep(.10,.45,y);float f=h*(1.-cut)-abs(x),aw=max(fwidth(f),.004);if(f<0.)discard;
 float e=f/max(h,.05),heat=clamp(e*.72+.42-y*.92+.10*sin(y*9.-t*2.2+seed*30.),0.,1.);
 vec3 c=mix(vec3(.016,.0004,.0008),vec3(.085,.0005,.0012),smoothstep(.02,.16,heat));c=mix(c,vec3(.27,.0008,.0024),smoothstep(.26,.44,heat));c=mix(c,vec3(.62,.0040,.0060),smoothstep(.72,.94,heat));      // RAMP: ink, blood, crimson, bright crimson. (No orange: orange is anybody's fire)
 float quill=(1.-smoothstep(.030,.030+fwidth(x)*1.6,abs(x)))*(1.-smoothstep(.35,.86,y));c=mix(c,vec3(.90,.030,.022),quill*.55);
 float al=smoothstep(0.,aw*1.6,f)*(1.-smoothstep(.70,1.,y)*.85)*smoothstep(.0,.10,y+.02)*lit;return vec4(pow(c,vec3(.4545))*al,al*mix(.96,.88,smoothstep(.25,.75,heat)));}
// the mantle's flame: black inside, crimson where it ends
vec4 mantle(float x,float y,float h,float seed,float t,float lit){float cut=licks(x+step(0.,x)*.37,y*.8,seed,t*.6)*.50*smoothstep(.12,.5,y),f=h*(1.-cut)-abs(x),aw=max(fwidth(f),.004);if(f<0.)discard;
 float rim=1.-smoothstep(.035,.15,f),in2=1.-smoothstep(.02,.05,abs(f-.24-.05*sin(y*7.-t+seed*20.)));vec3 c=mix(vec3(.0012,.0001,.0001),vec3(.42,.0012,.0034),rim);c=mix(c,vec3(.10,.0003,.0006),in2*(1.-rim)*.7*(1.-y));
 float al=smoothstep(0.,aw*1.6,f)*(1.-smoothstep(.80,1.,y))*smoothstep(0.,.14,y)*min(1.,lit*1.4);return vec4(pow(c,vec3(.4545))*al,al);}`;
// PAINTED INK: each flame is one pull of a loaded brush. Ink where the brush was pressed (the heart), crimson where it thins, and towards the tip the bristles part and the paper shows through
const LEAF_INK = BRUSH + `
float licks(float x,float y,float seed,float t){float v=y*3.4-abs(x)*1.1-t*.45+seed*9.;float f=fract(v);return (1.-f)*(1.-f)*(.65+.35*sin(floor(v)*7.3+seed*20.));}
vec4 stroke(float x,float y,float h,float seed,float t,float lit,float deep){float cut=licks(x+step(0.,x)*.37,y,seed,t)*.34*smoothstep(.10,.45,y);
 float br=bkDry(vec2(x*.9+seed*31.,y*2.6-t*.22+seed*17.)),f=h*(1.-cut)-abs(x)-(br-.42)*.16*smoothstep(.05,.5,y),aw=max(fwidth(f),.004);if(f<0.)discard;
 float e=f/max(h,.05),gap=smoothstep(.30,.95,y+.10*br)*smoothstep(.62,.36,br);
 float heart=smoothstep(.22,.70,e+(br-.5)*.34)*(1.-smoothstep(.42,.86,y))*deep;heart=min(heart,.97);
 vec3 red=mix(vec3(.150,.0035,.0070),vec3(.360,.0085,.0150),smoothstep(.25,.72,br+.20*(1.-e)));red=mix(red,vec3(.62,.030,.026),smoothstep(.70,.92,br)*smoothstep(.45,.0,e)*.55);
 vec3 c=mix(red,vec3(.0075,.0050,.0075)*(1.+1.4*br),heart);
 float al=smoothstep(0.,aw*1.6,f)*(1.-smoothstep(.72,1.,y)*.85)*smoothstep(0.,.10,y+.02)*lit*(1.-.88*gap);return vec4(pow(c,vec3(.4545))*al,al*.97);}
vec4 flame(float x,float y,float h,float seed,float t,float lit){return stroke(x,y,h,seed,t,lit,.80);}
vec4 mantle(float x,float y,float h,float seed,float t,float lit){return stroke(x,y,h,seed,t*.6,min(1.,lit*1.3),1.25);}`;
const LEAF = INKED ? LEAF_INK : LEAF_OLD;
S.skreePlumeVertexShader = `precision highp float;attribute vec3 position,normal;attribute vec4 plume,plume2;       // position: where it grows, normal: along the feather. plume: across, along, seed, length. plume2: how late, width, how much shows when angry, 1 = a flame of the mantle
#include<bonesDeclaration>
#include<instancesDeclaration>
uniform mat4 viewProjection;uniform vec3 eye,wind;uniform float t,power,anger;varying vec2 u;varying vec4 k;
void main(){
#include<instancesVertex>
#include<bonesVertex>
 vec3 p=(finalWorld*vec4(position,1.)).xyz,D=normalize(mat3(finalWorld)*normal);float seed=plume.z,s=plume.y,fast=min(1.,length(wind)*.018);
 float lit=smoothstep(plume2.x,plume2.x+.30,power*1.12);lit=max(lit,plume2.z*smoothstep(plume2.x*.8,plume2.x*.8+.35,anger));
 float dark=plume2.w;float L=plume.w*(.35+.65*lit)*(.92+.08*sin(t*1.7+seed*40.)+dark*.16*sin(t*.8+seed*17.))*(1.+.35*fast);vec3 up=vec3(0.,1.,0.),F=normalize(up*(1.-.8*fast)*.9+D*(.35-.15*dark)-wind*.055);
 float b=mix(.50,.72,fast);p+=L*(D*(s-.5*b*s*s)+F*(.62*b*s*s));vec3 T=normalize(D*(1.-b*s)+F*(1.24*b*s)),V=normalize(eye-p);
 vec3 A=cross(T,V);A/=max(length(A),.12);vec3 W=normalize(cross(T,up+D*.01));p+=(W*.7+up*.5)*sin(s*4.4-t*(2.7-1.3*dark)+seed*6.28)*s*s*L*(.085+.03*dark);       // one slow wave, bigger towards the tip
 p+=A*plume.x*L*plume2.y;u=vec2(plume.x,s);k=vec4(seed,smoothstep(.02,.35,lit)*(1.-smoothstep(.86,.985,abs(dot(T,V)))),lit,dark);gl_Position=viewProjection*vec4(p,1.);}`;
S.skreePlumeFragmentShader = `precision highp float;varying vec2 u;varying vec4 k;uniform float t;${LEAF}
void main(){if(k.y<.01)discard;float y=u.y,h=pow(y+.03,.42)*pow(max(1.-y,0.),.80)*1.42;gl_FragColor=k.w>.5?mantle(u.x,y,h,k.x,t,k.y):flame(u.x,y,h,k.x,t,k.y);}`;
S.skreeStreamVertexShader = 'precision highp float;attribute vec3 position;attribute vec4 plume;uniform mat4 viewProjection;varying vec4 u;void main(){u=plume;gl_Position=viewProjection*vec4(position,1.);}';
// a streamer: a thin stem with small licks, opening into a teardrop with an eye in it
S.skreeStreamFragmentShader = `precision highp float;varying vec4 u;uniform float t,lit;${LEAF}
void main(){float y=u.y,x=u.x,e=(y-.74)/.24,drop=e>0.&&e<1.?sqrt(e)*(1.-e)*2.45:0.,h=max(.52*smoothstep(0.,.05,y)*(1.-smoothstep(.70,.95,y))*(1.-.35*y),drop*.88);vec4 c=flame(x,y*.62,h,u.z,t,lit);
 if(e>0.){float r=length(vec2(x*1.25,(e-.36)*2.3)),ring=smoothstep(.50,.44,r)-smoothstep(.34,.28,r),core=smoothstep(.20,.12,r);${INKED ? 'c.rgb=mix(c.rgb,vec3(.80,.12,.13)*c.a,ring*.75);c.rgb=mix(c.rgb,vec3(.93,.80,.68)*c.a,core);' : 'c.rgb=mix(c.rgb,vec3(1.,.13,.13)*c.a,ring*.8);c.rgb=mix(c.rgb,vec3(1.,.74,.70)*c.a,core);'}}gl_FragColor=c;}`;
const paint = (scene, name, shader, attributes, uniforms) => { const m = new ShaderMaterial(name, scene, { vertex: shader, fragment: shader }, { attributes, uniforms, needAlphaBlending: true }); m.backFaceCulling = false; m.disableDepthWrite = true; m.alphaMode = Constants.ALPHA_PREMULTIPLIED; return m; };

// where the mantle grows: points on her skin, as far from each other as they can be. (Same places every time)
function mantle(src, bones, d, many) {
  const P = src.getVerticesData('position'), N = src.getVerticesData('normal'), J = src.getVerticesData('matricesIndices'), W = src.getVerticesData('matricesWeights'), all = [], far = [];
  for (let v = 0; v < P.length / 3; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; if (W[v * 4] < .55 || !MANTLE.on.test(bones[J[v * 4]]) || N[v * 3 + 1] < .05 || N[v * 3 + 2] > .45) continue;                    // (upwards and backwards only: nothing burns in front of her face)
    if (Math.abs(x) < .46 && y > 1.2 && z > -.70 && z < .55) continue; all.push(v); far.push(1e9); }                     // (none round the saddle: you must always see the rider)
  for (let c = 0, v = 0; c < many && all.length; c++) { const at = [P[all[v] * 3], P[all[v] * 3 + 1], P[all[v] * 3 + 2]], n = [N[all[v] * 3], N[all[v] * 3 + 1], N[all[v] * 3 + 2]], o = d.p.length / 3, seed = (c * 7919 % 97) / 97, long = MANTLE.long[0] + (MANTLE.long[1] - MANTLE.long[0]) * seed, late = .10 + .45 * Math.min(1, Math.abs(at[2] - .5) / 2);
    for (let k = 0; k <= SEG; k++) for (const x of [-1, 1]) { d.p.push(at[0] - n[0] * .03, at[1] - n[1] * .03, at[2] - n[2] * .03); d.n.push(...n); for (let q = 0; q < 4; q++) { d.j.push(J[all[v] * 4 + q]); d.w.push(W[all[v] * 4 + q]); } d.a.push(x, k / SEG, seed, long); d.b.push(late, MANTLE.wide, 0, 1); if (x > 0 && k < SEG) { const i = o + k * 2; d.i.push(i, i + 1, i + 3, i, i + 3, i + 2); } }
    let best = 0; all.forEach((w, i) => { far[i] = Math.min(far[i], Math.hypot(P[w * 3] - at[0], P[w * 3 + 1] - at[1], P[w * 3 + 2] - at[2])); if (far[i] > far[best]) best = i; }); v = best; } }

export function makeFire(scene, skree, tier) {
  if (INKED) for (const k of ['skreePlumeFragmentShader', 'skreeStreamFragmentShader']) S[k] = screen(S[k], !!tier.phone);      // (a laptop finishes the colour in the last step: done twice, crimson turns pink)
  const src = skree.hide, bones = src.skeleton.bones.map(b => b.name), low = tier.phone || tier.name === 'LOW', d = { p: [], n: [], j: [], w: [], a: [], b: [], i: [] }; let c = 0;
  mantle(src, bones, d, MANTLE.many[low ? 'phone' : 'laptop']);                                             // (first in the list = drawn first = behind)
  for (const q of skree.quills) { const P = PLUMES[q.kind], bone = bones.indexOf(q.name); if (!P || bone < 0 || (low && q.kind === 'finger' && Math.round(q.u * 9) % 2 && q.u < .95)) continue; const o = d.p.length / 3, seed = (c * 7919 % 101) / 101, long = q.long * P.long * 5 * (.86 + .28 * seed), late = P.late(q.u), at = q.at.map((v, m) => v + q.shaft[m] * q.long * P.from); c++;
    for (let k = 0; k <= SEG; k++) for (const x of [-1, 1]) { d.p.push(...at); d.n.push(...q.shaft); d.j.push(bone, 0, 0, 0); d.w.push(1, 0, 0, 0); d.a.push(x, k / SEG, seed, long); d.b.push(late, P.wide, P.angry, 0); if (x > 0 && k < SEG) { const v = o + k * 2; d.i.push(v, v + 1, v + 3, v, v + 3, v + 2); } } }
  const m = new Mesh('skreePlumes', scene), vd = new VertexData(); vd.positions = d.p; vd.normals = d.n; vd.indices = d.i; vd.matricesIndices = d.j; vd.matricesWeights = d.w; vd.applyToMesh(m); m.setVerticesData('plume', new Float32Array(d.a), false, 4); m.setVerticesData('plume2', new Float32Array(d.b), false, 4);
  m.parent = src.parent; m.skeleton = src.skeleton; m.numBoneInfluencers = 4; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.setEnabled(false); const mat = m.material = paint(scene, 'skreePlume', 'skreePlume', ['position', 'normal', 'plume', 'plume2'], ['world', 'viewProjection', 'eye', 'wind', 't', 'power', 'anger']);

  // THE STREAMERS: three ropes tied to the end of her tail. They have weight, they float a little (they are hot), and they take their time
  const n = STREAMERS.points, many = STREAMERS.long.length, pos = new Float32Array(many * n * 6), pl = [], idx = []; for (let r = 0; r < many; r++) for (let k = 0; k < n; k++) { pl.push(-1, k / (n - 1), r * .31 + .1, 0, 1, k / (n - 1), r * .31 + .1, 0); if (k < n - 1) { const v = (r * n + k) * 2; idx.push(v, v + 1, v + 3, v, v + 3, v + 2); } }
  const sm = new Mesh('skreeStreamers', scene), sv = new VertexData(); sv.positions = pos; sv.indices = idx; sv.applyToMesh(sm, true); sm.setVerticesData('plume', new Float32Array(pl), false, 4); sm.alwaysSelectAsActiveMesh = true; sm.isPickable = false; sm.setEnabled(false); const smat = sm.material = paint(scene, 'skreeStream', 'skreeStream', ['position', 'plume'], ['viewProjection', 't', 'lit']);
  const ropes = STREAMERS.long.map(() => Array.from({ length: n }, () => ({ p: new Vector3(), was: new Vector3() }))), tail = skree.root.getDescendants().find(x => x.name === 'Tail6'), before = skree.root.getDescendants().find(x => x.name === 'Tail5'), root = new Vector3(), dir = new Vector3(), A = new Vector3(), B = new Vector3(), C = new Vector3(), wind = new Vector3(), last = new Vector3(); let t = 0, lit = 0, fresh = true;
  const swing = (dt, vel) => { tail.getAbsolutePosition().subtractToRef(before.getAbsolutePosition(), dir); dir.normalize(); root.copyFrom(tail.getAbsolutePosition()).addInPlace(dir.scaleToRef(1.1, A)); const jump = Vector3.Distance(root, last) > 14 + vel.length() * dt * 3 || fresh; root.subtractToRef(last, C); last.copyFrom(root); fresh = false; const h = Math.min(dt, 1 / 30), size = .30 + .70 * lit;
    ropes.forEach((R, r) => { const link = STREAMERS.link * STREAMERS.long[r] * size, side = r - 1; if (jump) R.forEach((q, k) => { q.p.copyFrom(root).addInPlace(dir.scaleToRef(link * k, A)); q.was.copyFrom(q.p); });
      for (let k = 1; k < n; k++) { const q = R[k], s = k / n; A.copyFrom(q.p); const keep = .93 - .24 * Math.min(1, vel.length() / 26); q.p.x += (q.p.x - q.was.x) * keep; q.p.y += (q.p.y - q.was.y) * keep; q.p.z += (q.p.z - q.was.z) * keep; q.was.copyFrom(A);
        // hot air lifts them, and a slow breath moves each its own way
        q.p.y += (2.4 + 1.6 * Math.sin(t * 1.1 + r * 2 + s * 3)) * h * h * 3; q.p.x += Math.sin(t * 1.5 + r * 2.1 + s * 5) * 9 * h * h; q.p.z += Math.cos(t * 1.2 + r * 1.7 + s * 4) * 9 * h * h; }
      // standing still they would crumple: they lean back towards a long rising curve behind her tail
      const calm = 1 - Math.exp(-h * 2.6 * (1 - Math.min(1, vel.length() / 14))); if (calm > 0) for (let k = 1; k < n; k++) { const q = R[k], s = k / (n - 1); A.copyFrom(root).addInPlaceFromFloats(dir.x * link * k * .9, dir.y * link * k * .35 + s * s * link * n * .34, dir.z * link * k * .9); A.subtractInPlace(q.p).scaleInPlace(calm); q.p.addInPlace(A); q.was.addInPlace(A); }
      R[0].p.copyFrom(root); R[0].was.copyFrom(root); Vector3.CrossToRef(dir, Vector3.UpReadOnly, B); R[1].p.addInPlace(B.scaleInPlace(side * .10));
      for (let it = 0; it < 3; it++) for (let k = 1; k < n; k++) { const a = R[k - 1].p, q = R[k].p; q.subtractToRef(a, B); const l = B.length() || 1; q.copyFrom(a).addInPlace(B.scaleInPlace(link / l)); } }); };
  // they part from each other, and one slow wave runs down each of them, out of step
  const line = Array.from({ length: n }, () => new Vector3()), across = new Vector3(), lift = new Vector3();
  const draw = eye => { ropes.forEach((R, r) => { R[n - 1].p.subtractToRef(R[0].p, A); A.normalize(); Vector3.CrossToRef(A, Math.abs(A.y) > .92 ? Vector3.RightReadOnly : Vector3.UpReadOnly, across); across.normalize(); Vector3.CrossToRef(across, A, lift);
    for (let k = 0; k < n; k++) { const s = k / (n - 1), a = s * 5.2 - t * 2.3 + r * 2.1, w = s * (1.6 - .5 * s) * (.3 + .7 * lit), x = (r - 1) * s * 2.6 * STREAMERS.long[r] * (.3 + .7 * lit) + Math.sin(a) * w, y = Math.cos(a * .8 + 1) * w * .8 + (r === 1 ? .5 * s : 0); line[k].copyFrom(R[k].p).addInPlaceFromFloats(across.x * x + lift.x * y, across.y * x + lift.y * y, across.z * x + lift.z * y); }
    for (let k = 0; k < n; k++) { const q = line[k]; line[Math.min(n - 1, k + 1)].subtractToRef(line[Math.max(0, k - 1)], A); eye.subtractToRef(q, B); Vector3.CrossToRef(A, B, C); const l = C.length() || 1, w = STREAMERS.wide * (.6 + .4 * STREAMERS.long[r]) * (.4 + .6 * lit) / l, o = (r * n + k) * 6; pos[o] = q.x - C.x * w; pos[o + 1] = q.y - C.y * w; pos[o + 2] = q.z - C.z * w; pos[o + 3] = q.x + C.x * w; pos[o + 4] = q.y + C.y * w; pos[o + 5] = q.z + C.z * w; } }); sm.updateVerticesData('position', pos); };
  return { mesh: m, streamers: sm, ropes, clear() { fresh = true; },
    // power: 0..1 her fire. anger: 0..1 only the hackles smoulder
    tick(dt, power, anger, vel) { t += dt; const eye = scene.activeCamera.globalPosition, on = power > .02 || anger > .05; m.setEnabled(on); Vector3.LerpToRef(wind, vel, 1 - Math.exp(-dt * 5), wind); if (on) { mat.setFloat('t', t); mat.setFloat('power', power); mat.setFloat('anger', anger); mat.setVector3('wind', wind); mat.setVector3('eye', eye); }
      const k = Math.max(0, Math.min(1, (power - .45) / .45)); lit += (k * k * (3 - 2 * k) - lit) * (1 - Math.exp(-dt * 4)); const s = lit > .02; if (s) { if (!sm.isEnabled()) fresh = true; swing(dt, vel); draw(eye); smat.setFloat('t', t); smat.setFloat('lit', lit); } sm.setEnabled(s); } };
}
