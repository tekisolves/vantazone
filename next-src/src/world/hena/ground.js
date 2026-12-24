// THE GROUND FIRE. In the air she burns in a line. Near the ground she does something else: she lowers her head over the shoulder of whoever she is following and POURS. The fire hits the stone,
// has nowhere to go, and spreads out in a ring like water from a bucket. Everyone in it burns, except her own side (world/mount/Friends.js).
//   FLOOD     tongues of flame that run outwards along the ground, and the light they lie on
//   FIGURES   seven practice figures for the showcase: wood, rope and cloth. They have health, and they are nobody's friends
//   STEAM     what comes out of her nose when it's over
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { glide, clamp, smooth, near } from '../mount/spring.js';
import { mesh, glow, NOISE } from './power.js';
const S = Effect.ShadersStore, V3 = a => new Vector3(...a);
const cards = (many, corners) => { const q = [], pos = [], idx = []; for (let i = 0; i < many; i++) { const s = (i * .61803) % 1, z = .7 + .7 * ((i * .377) % 1), o = i * 4; for (const [x, y] of corners) { q.push(x, y, s, z); pos.push(0, 0, 0); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { q, pos, idx }; };
// friend = (where someone of hers stands, how much the fire has noticed him): it opens a little round him, the way water opens round a stone
S.henaFloodVertexShader = `precision highp float;
attribute vec3 position;
attribute vec4 q;
uniform mat4 viewProjection;
uniform vec3 eye,at;
uniform vec4 friend;
uniform float t,power,front;
varying vec2 u;
varying vec4 k;
void main(){float s=q.z,a=s*6.28318*13.+.25*sin(t*.8+s*30.),age=fract(t*(.42+.22*fract(s*7.3))+s*3.7),b=fract(s*19.1),R=front*(.10+.90*pow(age,.72));
 vec3 o=vec3(cos(a),0.,sin(a)),p=at+o*R;vec2 d=p.xz-friend.xy;float l=length(d),near_=smoothstep(2.1,.5,l)*friend.w;p.xz+=normalize(d+1e-4)*near_*1.05;
 float tall=(.8+1.5*b)*q.w*(1.-.55*age)*(.55+.45*smoothstep(0.,.2,age))*(1.-.62*near_),w=(.75+.55*b)*q.w*(.7+.5*age);vec3 f=normalize(vec3(eye.x-p.x,0.,eye.z-p.z)),x=normalize(cross(vec3(0.,1.,0.),f));
 vec3 up=normalize(vec3(0.,1.,0.)+o*(.75-.35*age));p+=x*q.x*w+up*(q.y*tall-.10);u=q.xy;k=vec4(age*.80,s,power*smoothstep(0.,.08,age)*smoothstep(1.,.80,age),R);gl_Position=viewProjection*vec4(p,1.);}`;
S.henaPoolVertexShader = `precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec3 at;
uniform float front;
varying vec2 u;
void main(){u=position.xz;gl_Position=viewProjection*vec4(at+vec3(position.x,0.,position.z)*(front+1.)+vec3(0.,.05,0.),1.);}`;
S.henaPoolFragmentShader = `precision highp float;
varying vec2 u;
uniform float t,power;
uniform vec3 cA,cB,cC;
${NOISE}
void main(){float r=length(u),a=atan(u.y,u.x);if(r>1.)discard;float w=n(vec2(a*5.,r*7.-t*3.4))*.6+n(vec2(a*11.+3.,r*15.-t*5.))*.4,rim=smoothstep(.70,.90,r+w*.12)*smoothstep(1.,.93,r),v=smoothstep(.46,.72,w);
 vec3 c=mix(cC,cB,v)*(.35+.9*v)+cA*rim*1.1;float al=power*smoothstep(1.,.90,r)*(.35+.65*max(v,rim));gl_FragColor=vec4(c*al,al*.35);}`;
export class Flood { constructor(scene, hena, many) { this.hena = hena; const c = cards(many, [[-1, 0], [1, 0], [1, 1], [-1, 1]]); this.mat = new ShaderMaterial('henaFlood', scene, { vertex: 'henaFlood', fragment: 'henaFire' }, { attributes: ['position', 'q'], uniforms: ['viewProjection', 'eye', 't', 'at', 'friend', 'power', 'front', 'cA', 'cB', 'cC'], needAlphaBlending: true }); this.pool = glow(scene, 'henaPool', ['position'], ['at', 'front', 'power', 'cA', 'cB', 'cC']); this.mat.backFaceCulling = false; this.mat.disableDepthWrite = true; this.mat.alphaMode = this.pool.alphaMode; this.mat.onBindObservable.add(() => this.mat.getEffect()?.setVector3('eye', scene.activeCamera.globalPosition));
    this.a = mesh(scene, 'henaFlood', { position: [c.pos, 3], q: [c.q, 4] }, c.idx, this.mat); this.b = mesh(scene, 'henaPool', { position: [[-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3] }, [0, 1, 2, 0, 2, 3], this.pool); this.b.alphaIndex = 5; this.on = false; this.k = 0; this.v = {}; this.t = 0; this.age = 0; this.front = 0; this.at = new Vector3(); this.reach = 10.5; this.friend = null; this.known = 0; this.show(false); }
  show(on) { this.a.setEnabled(on); this.b.setEnabled(on); }
  start(at) { this.on = true; this.age = 0; this.front = 0; this.known = 0; this.at.copyFrom(at); }
  heat(p) { const d = Math.hypot(p.x - this.at.x, p.z - this.at.z); return this.k > .15 && d < this.front ? 1 - .35 * d / this.reach : 0; }                        // how hot it is where you stand
  tick(dt) { this.t += dt; glide(this, this.v, 'k', this.on ? 1 : 0, this.on ? 5 : 2.4, dt); const on = this.k > .02; this.show(on); if (!on) return; this.age += dt; this.front = this.reach * (1 - Math.exp(-this.age * 1.25)); this.known += ((this.friend && this.heat(this.friend) > 0 ? 1 : 0) - this.known) * near(dt, 1.6); const h = this.hena, [A, B, C] = h.table[h.mood].blaze.map(V3), f = this.friend;
    for (const m of [this.mat, this.pool]) { m.setFloat('t', this.t); m.setFloat('power', this.k); m.setFloat('front', this.front); m.setVector3('at', this.at); m.setVector3('cA', A); m.setVector3('cB', B); m.setVector3('cC', C); } this.mat.setVector4('friend', new Vector4(f ? f.x : 0, f ? f.z : 0, 0, f ? .25 + .75 * this.known : 0)); } }

// ---- FIGURES
S.henaFigureVertexShader = `precision highp float;
attribute vec3 position,normal;
attribute vec4 id;
uniform mat4 viewProjection;
uniform float burn[7];
varying vec3 vN,vP;
varying vec4 v;
void main(){vN=normal;vP=position;v=vec4(id.x,id.y,id.z,burn[int(id.w+.5)]);gl_Position=viewProjection*vec4(position,1.);}`;
S.henaFigureFragmentShader = `precision highp float;
varying vec3 vN,vP;
varying vec4 v;
uniform vec3 sun,sunCol,sky,cA,cB;
uniform float t;
${NOISE}
void main(){float w=n(v.xy*vec2(3.,5.))*.6+n(v.xy*vec2(9.,13.)+4.)*.4,b=v.w*1.35-w*.55-(1.-v.y)*.18;if(b>.40)discard;float edge=smoothstep(.16,.40,b),ash=smoothstep(-.12,.20,b);
 vec3 N=normalize(vN);float l=smoothstep(.25,.8,dot(N,sun)*.5+.5);vec3 c=v.z<.5?vec3(.30,.17,.09):vec3(.52,.44,.33);float band=smoothstep(.40,.46,fract(v.y*7.))*smoothstep(.62,.56,fract(v.y*7.));c=mix(c,vec3(.42,.05,.06),band*step(.5,v.z));c*=.86+.2*n(v.xy*vec2(14.,3.));
 c=mix(c,vec3(.02,.02,.03),ash)*(sky*.8+sunCol*l*1.05);c+=(cB*1.6+cA*smoothstep(.28,.40,b)*1.4)*edge*edge;gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
export class Figures { constructor(scene, hena, places) { this.hena = hena; const P = [], N = [], I = [], D = [], M = 9, prof = [[.02, 0, 0], [.34, 0, 0], [.36, .10, 0], [.10, .17, 0], [.09, .66, 0], [.27, .74, 1], [.37, 1.18, 1], [.30, 1.44, 1], [.09, 1.52, 1], [.16, 1.62, 1], [.175, 1.78, 1], [.02, 1.92, 1]];
    places.forEach(([x, y, z], id) => { const o = P.length / 3; prof.forEach(([r, h, c], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1; for (let i = 0; i <= M; i++) { const g = i / M * 6.28318; P.push(x + Math.cos(g) * r, y + h, z + Math.sin(g) * r); N.push(Math.cos(g) * dh / l, -dr / l, Math.sin(g) * dh / l); D.push(i / M + id * 3.7, h / 1.92, c, id); } }); for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < M; i++) { const a = o + j * (M + 1) + i, b = a + M + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
      const arm = P.length / 3; for (const [ax, ay, az] of [[-.72, 1.22, -.05], [.72, 1.22, -.05], [.72, 1.32, -.05], [-.72, 1.32, -.05], [-.72, 1.22, .05], [.72, 1.22, .05], [.72, 1.32, .05], [-.72, 1.32, .05]]) { P.push(x + ax, y + ay, z + az); N.push(0, ay > 1.3 ? .8 : -.4, az * 12); D.push(ax + id, ay / 1.92, 0, id); } for (const f of [[0, 1, 2, 0, 2, 3], [5, 4, 7, 5, 7, 6], [3, 2, 6, 3, 6, 7], [4, 5, 1, 4, 1, 0], [1, 5, 6, 1, 6, 2], [4, 0, 3, 4, 3, 7]]) I.push(...f.map(k => k + arm)); });
    const m = this.mat = new ShaderMaterial('henaFigure', scene, { vertex: 'henaFigure', fragment: 'henaFigure' }, { attributes: ['position', 'normal', 'id'], uniforms: ['viewProjection', 't', 'burn', 'sun', 'sunCol', 'sky', 'cA', 'cB'] }); m.backFaceCulling = false; this.mesh = mesh(scene, 'henaFigures', { position: [P, 3], normal: [N, 3], id: [D, 4] }, I, m); this.t = 0;
    this.all = places.map(([x, y, z]) => ({ p: new Vector3(x, y + 1, z), side: 'practice', health: 100, burn: 0, hurt(n) { this.health = Math.max(0, this.health - n); } })); this.show(false); }
  show(on) { this.mesh.setEnabled(on); }
  reset() { for (const f of this.all) { f.health = 100; f.burn = 0; } }
  tick(dt) { if (!this.mesh.isEnabled()) return; this.t += dt; for (const f of this.all) f.burn += ((1 - f.health / 100) - f.burn) * near(dt, 4); const h = this.hena, m = this.mat, L = h.light, b = h.table[h.mood].blaze; m.setFloat('t', this.t); m.setFloats('burn', this.all.map(f => f.burn)); m.setVector3('sun', L.sun); m.setVector3('sunCol', L.sunCol); m.setVector3('sky', L.sky); m.setVector3('cA', V3(b[0])); m.setVector3('cB', V3(b[1])); } }

// ---- STEAM
S.henaSteamVertexShader = `precision highp float;
attribute vec3 position;
attribute vec4 q;
uniform mat4 viewProjection;
uniform vec3 eye,a,b,dir;
uniform float t,power;
varying vec2 u;
varying vec2 k;
void main(){float s=q.z,age=fract(t*.55+s*5.),far=2.6*(1.-pow(1.-age,2.2));vec3 o=fract(s*31.)<.5?a:b,p=o+dir*far+vec3(sin(s*40.)*.35*age,1.5*age*age,cos(s*57.)*.35*age);float r=(.10+.75*age)*q.w;vec3 f=normalize(eye-p),X=normalize(cross(vec3(0.,1.,0.),f)),Y=cross(f,X);u=q.xy;k=vec2(power*smoothstep(0.,.1,age)*pow(1.-age,1.6),s);gl_Position=viewProjection*vec4(p+(X*q.x+Y*q.y)*r,1.);}`;
S.henaSteamFragmentShader = `precision highp float;
varying vec2 u;
varying vec2 k;
uniform float t;
uniform vec3 tint;
${NOISE}
void main(){float d=length(u),w=n(u*2.2+k.y*50.+vec2(0.,-t*.7)),a=smoothstep(1.,.25,d+w*.45)*k.x*.55;gl_FragColor=vec4(tint*a,a);}`;
export class Steam { constructor(scene, hena, many) { this.hena = hena; const c = cards(many, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); this.mat = glow(scene, 'henaSteam', ['position', 'q'], ['a', 'b', 'dir', 'power', 'tint']); this.mesh = mesh(scene, 'henaSteam', { position: [c.pos, 3], q: [c.q, 4] }, c.idx, this.mat); this.t = 0; this.mesh.setEnabled(false); }
  tick(dt) { this.t += dt; const h = this.hena, k = clamp(h.effort.spent * 1.3) * (h.face.fire < .1 ? 1 : 0); this.mesh.setEnabled(k > .02); if (k <= .02) return; const m = this.mat, at = s => Vector3.TransformCoordinates(new Vector3(.13 * s, .22, 2.52), h.head.m), L = h.light.sky; m.setFloat('t', this.t); m.setFloat('power', k); m.setVector3('a', at(1)); m.setVector3('b', at(-1)); m.setVector3('dir', h.head.fwd.scale(.8).add(h.head.up.scale(-.55))); m.setVector3('tint', new Vector3(L.x + .38, L.y + .38, L.z + .36)); } }
