// HENA'S POWER, SEEN: the orb she carries, her fire (the Great Cleanse) and the thing she works on, which nobody but her master understands.
//   ORB     small weather, held in a paw. Its colour is her mood
//   FIRE    drawn like Skree's (shapes with an edge, three flat tones), but it pours like water and it burns nothing that is alive
//   GEMS    diamonds in the blaze, and the same diamonds drawn into her mouth while she charges
//   LOOM    threads and rings of writing that tie, turn inside out and let go. It is worked out from two knots that never line up, so it never repeats
import { INKED } from '../../style/caps.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { glide, clamp, near, smooth } from '../mount/spring.js';
const S = Effect.ShadersStore; export const NOISE = `float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}`;
const V3 = a => new Vector3(...a);
export function mesh(scene, name, data, idx, mat) { const m = new Mesh(name, scene), vd = new VertexData(); vd.positions = data.position[0]; vd.indices = idx; vd.applyToMesh(m); for (const [k, [a, s]] of Object.entries(data)) if (k !== 'position') m.setVerticesData(k, new Float32Array(a), false, s); m.material = mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; return m; }
export function glow(scene, name, attributes, uniforms) { const m = new ShaderMaterial(name, scene, { vertex: name, fragment: name }, { attributes, uniforms: ['viewProjection', 'eye', 't', ...uniforms], needAlphaBlending: true }); m.backFaceCulling = false; m.disableDepthWrite = true; m.alphaMode = Constants.ALPHA_PREMULTIPLIED; m.onBindObservable.add(() => m.getEffect()?.setVector3('eye', scene.activeCamera.globalPosition)); return m; }

// ---- THE ORB
S.henaOrbVertexShader = `precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec3 at;
uniform float r;
varying vec3 vN,vP;
void main(){vN=position;vP=at+position*r;gl_Position=viewProjection*vec4(vP,1.);}`;
S.henaOrbFragmentShader = `precision highp float;
varying vec3 vN,vP;
uniform vec3 eye,cA,cB,cC;
uniform float t,storm;
${NOISE}
void main(){vec3 N=normalize(vN),V=normalize(eye-vP);float f=1.-max(dot(N,V),0.);vec3 R=refract(-V,N,.72);vec2 q=vec2(atan(R.x,R.z)*1.3,R.y*2.4);                 // the weather inside, seen through glass
 float w=n(q*1.6+vec2(t*.22,-t*.10)),a=n(q*2.4+vec2(w*2.2-t*.16,t*.12)),b=n(q*5.+vec2(a*3.,-t*.4));vec3 c=mix(cC*.55,cB,smoothstep(.25,.75,a));c=mix(c,cA,smoothstep(.55,.95,a*.7+b*.4));
 float vein=1.-smoothstep(.0,.05,abs(a-b*.6-.22));c+=cA*vein*(.35+storm*1.3*step(.55,fract(t*2.3+a)));c+=cB*pow(f,2.2)*1.1+cA*pow(f,7.)*.8;
 vec3 H=normalize(vec3(.4,.8,-.3)+V);c+=vec3(1.)*smoothstep(.985,.995,dot(N,H))*.8;gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
S.henaHaloVertexShader = `precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec3 at,eye;
uniform float r;
varying vec2 u;
void main(){vec3 f=normalize(eye-at),x=normalize(cross(vec3(0.,1.,0.),f)),y=cross(f,x);u=position.xy;gl_Position=viewProjection*vec4(at+(x*u.x+y*u.y)*r+f*.1,1.);}`;
S.henaHaloFragmentShader = `precision highp float;
varying vec2 u;
uniform vec3 cB;
uniform float t,k;
void main(){float d=length(u),a=exp(-d*d*7.)*.40+exp(-d*3.2)*.16*(1.-d);a*=smoothstep(1.,.5,d)*k*(1.+.07*sin(t*1.9));gl_FragColor=vec4(cB*a,a*.15);}`;
export class Orb { constructor(scene, hena) { this.hena = hena; const m = this.mat = new ShaderMaterial('henaOrb', scene, { vertex: 'henaOrb', fragment: 'henaOrb' }, { attributes: ['position'], uniforms: ['viewProjection', 'eye', 't', 'at', 'r', 'cA', 'cB', 'cC', 'storm'] }); m.onBindObservable.add(() => m.getEffect()?.setVector3('eye', scene.activeCamera.globalPosition)); const s = this.mesh = CreateSphere('henaOrb', { diameter: 2, segments: 14 }, scene); s.material = m; s.alwaysSelectAsActiveMesh = true; s.isPickable = false; this.halo = glow(scene, 'henaHalo', ['position'], ['at', 'r', 'cB', 'k']); this.quad = mesh(scene, 'henaHalo', { position: [[-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3] }, [0, 1, 2, 0, 2, 3], this.halo); this.c = hena.table.calm.fire.map(x => [...x]); this.t = 0; }
  tick(dt) { this.t += dt; const h = this.hena, k = near(dt, 1.8), F = h.table[h.mood].fire; this.c = this.c.map((c, i) => c.map((x, j) => x + (F[i][j] - x) * k)); const o = h.table[h.mood].orb, c = h.orb.col; c.x += (o[0] - c.x) * k; c.y += (o[1] - c.y) * k; c.z += (o[2] - c.z) * k; const [a, b, d] = this.c.map(V3); for (const m of [this.mat, this.halo]) { m.setVector3('at', h.orb.at); m.setFloat('t', this.t); m.setVector3('cB', c); } this.mat.setFloat('r', h.orb.r); this.mat.setVector3('cA', a); this.mat.setVector3('cC', d); this.mat.setFloat('storm', h.fury || 0); this.halo.setFloat('r', h.orb.r * (7 + 4 * h.glow)); this.halo.setFloat('k', .75 + .5 * h.glow); } }

// where his hand touches her, she lights up a little: that is how he asks
export class Palm { constructor(scene, hena) { this.hena = hena; this.mat = glow(scene, 'henaHalo', ['position'], ['at', 'r', 'cB', 'k']); this.quad = mesh(scene, 'henaPalm', { position: [[-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3] }, [0, 1, 2, 0, 2, 3], this.mat); this.quad.setEnabled(false); this.t = 0; }
  tick(dt, at, k) { this.t += dt; this.quad.setEnabled(k > .02); if (k <= .02) return; const m = this.mat; m.setVector3('at', at); m.setFloat('t', this.t); m.setFloat('r', (.5 + .5 * k) * (this.size || 1)); m.setFloat('k', k * 1.6); m.setVector3('cB', this.colour || this.hena.orb.col); } }

// ---- THE GREAT CLEANSE. q = corner across, corner along, seed, size
S.henaFireVertexShader = `precision highp float;
attribute vec3 position;
attribute vec4 q;
uniform mat4 viewProjection;
uniform vec3 eye,at,dir,old;
uniform float t,power,reach;
varying vec2 u;
varying vec4 k;
void main(){float s=q.z,age=fract(t*(.62+.25*fract(s*7.3))+s),a=s*91.,b=fract(s*13.7);vec3 d=normalize(mix(dir,old,age*.8)),x=normalize(cross(d,vec3(.02,1.,.01))),y=cross(x,d);
 float far=reach*(1.-pow(1.-age,1.25)),wide=(.30+far*.150)*sqrt(b);float tw=a+age*3.+t*.6;vec3 p=at+d*far+(x*cos(tw)+y*sin(tw))*wide+vec3(0.,far*far*.0035,0.);
 vec3 flow=normalize(d*(1.25-age*.6)+(x*cos(tw)+y*sin(tw))*.25+vec3(0.,.30*age,0.));float len=(3.6+far*.24)*q.w,w=(.80+far*.105)*q.w;vec3 side=cross(flow,normalize(eye-p));side/=max(length(side),.05);p+=side*q.x*w+flow*(q.y-.3)*len;
 u=q.xy;k=vec4(age,s,power*smoothstep(0.,.06,age)*step(age,power*1.2),far);gl_Position=viewProjection*vec4(p,1.);}`;
S.henaFireFragmentShader = `precision highp float;
varying vec2 u;
varying vec4 k;
uniform float t;
uniform vec3 cA,cB,cC;
${NOISE}
void main(){float y=u.y,s=k.y*37.,a=n(vec2(u.x*1.7+s,y*2.2-t*3.1+s)),b=n(vec2(u.x*4.-s,y*5.-t*5.6)),w=a*.6+b*.4,body=(1.-y)*sqrt(max(y,0.)+.05)*1.8,f=body-abs(u.x+(a-.5)*.8*y)-(w-.42)*(.6+1.1*y);if(f<0.||k.z<.01)discard;
 float heat=clamp(f*1.25-k.x*.62-y*.30+.30,0.,1.),e=smoothstep(0.,max(fwidth(f),.01)*1.5+.04,f);vec3 c=mix(cC,cB,smoothstep(.20,.40,heat));c=mix(c,cA,smoothstep(.62,.84,heat));c*=1.+.55*smoothstep(.3,.6,heat);float al=e*k.z*(1.-smoothstep(.45,1.,k.x))*mix(.92,.55,k.x);gl_FragColor=vec4(pow(c,vec3(.4545))*al,al*mix(.95,.45,heat));}`;
// PAINTED INK: her fire is pulled with a brush too: bristles that part towards the tip and ink-blue in its folds. Its body stays bright vanta blue, whatever she feels
if (INKED) { const k = 'henaFireFragmentShader', was = S[k]; S[k] = was.replace('gl_FragColor=', 'float bri=n(vec2(u.x*8.+s*3.,y*1.7-t*.9+s))*.55+n(vec2(u.x*21.-s,y*3.-t*1.3))*.45;c=mix(c,cC*.42,smoothstep(.56,.34,bri)*.62*(1.-smoothstep(.55,.95,heat)));al*=1.-.80*smoothstep(.25,.90,y+.3*k.x)*smoothstep(.60,.38,bri);gl_FragColor='); if (S[k] === was) throw new Error('power.js: could not repaint'); }
export class Cleanse { constructor(scene, hena, many) { this.hena = hena; const q = [], idx = [], pos = []; for (let i = 0; i < many; i++) { const s = (i * .61803) % 1, z = .7 + .7 * ((i * .377) % 1), o = i * 4; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { q.push(x, y, s, z); pos.push(0, 0, 0); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    this.mat = glow(scene, 'henaFire', ['position', 'q'], ['at', 'dir', 'old', 'power', 'reach', 'cA', 'cB', 'cC']); this.mesh = mesh(scene, 'henaFire', { position: [pos, 3], q: [q, 4] }, idx, this.mat); this.mesh.setEnabled(false); this.k = 0; this.v = {}; this.on = false; this.t = 0; this.old = new Vector3(0, 0, 1); this.reach = 50; }
  tick(dt, orb) { this.t += dt; glide(this, this.v, 'k', this.on ? 1 : 0, this.on ? 2.6 : 3.4, dt); this.mesh.setEnabled(this.k > .02); if (this.k <= .02) { this.old.copyFrom(this.hena.head.fwd); return; } const h = this.hena, m = this.mat, d = h.head.fwd.add(h.head.up.scale(-.03)).normalize(); Vector3.LerpToRef(this.old, d, near(dt, 2.2), this.old); m.setFloat('t', this.t); m.setFloat('power', this.k); m.setFloat('reach', this.reach); m.setVector3('at', h.mouth()); m.setVector3('dir', d); m.setVector3('old', this.old); const [a, b, c] = h.table[h.mood].blaze.map(V3); m.setVector3('cA', a); m.setVector3('cB', b); m.setVector3('cC', c); } }

// ---- DIAMONDS. Two jobs, one mesh. While she charges they are drawn IN to her mouth from all round; when she breathes out they are thrown down the blaze.
// Each one is a cut stone: four flat faces that catch the light one at a time as it turns, and once in a while a long clean flash
S.henaGemVertexShader = `precision highp float;
attribute vec3 position;
attribute vec4 q;
uniform mat4 viewProjection;
uniform vec3 eye,at,dir;
uniform float t,fire,suck,reach;
varying vec2 u;
varying vec4 k;
void main(){float s=q.z,a=s*123.7,b=fract(s*17.31),c=fract(s*41.7);vec3 x=normalize(cross(dir,vec3(.02,1.,.01))),y=cross(x,dir);
 float age=fract(t*(.42+.25*c)+s),far=reach*1.05*(1.-pow(1.-age,1.5)),wide=(.4+far*.185)*sqrt(b);vec3 o=at+dir*far+(x*cos(a+age*2.)+y*sin(a+age*2.))*wide+vec3(0.,far*far*.0030-age*age*2.,0.);
 float g=fract(t*(.36+.22*c)+s*3.),h=1.-g;vec3 sph=normalize(vec3(cos(a),1.7*b-.75,sin(a))+dir*.8);vec3 i=at+(sph*cos(h*2.2)+cross(dir,sph)*sin(h*2.2))*(h*h*(9.+9.*c)+.2);
 float in_=step(.02,suck);vec3 p=mix(o,i,in_);float life=mix(smoothstep(0.,.05,age)*smoothstep(1.,.75,age)*fire*step(age,fire*1.15),smoothstep(0.,.25,g)*smoothstep(1.,.9,g)*suck,in_);
 vec3 f=normalize(eye-p),X=normalize(cross(vec3(0.,1.,0.),f)),Y=cross(f,X);float turn=a+t*(.6+c),fl=pow(max(0.,sin(t*(2.2+3.*c)+a*5.)),10.);float sz=(.34+.46*b*b)*mix(1.,.55,in_)*(1.+1.5*fl)*(1.+.012*length(eye-p))*mix(.34,1.,smoothstep(10.,45.,reach));
 u=q.xy*(1.+0.*turn);k=vec4(life,fl,s,turn);gl_Position=viewProjection*vec4(p+(X*q.x+Y*q.y)*sz,1.);}`;
S.henaGemFragmentShader = `precision highp float;
varying vec2 u;
varying vec4 k;
uniform vec3 cB;
void main(){if(k.x<.01)discard;vec2 p=u*(1.+1.5*k.y);float d=abs(p.x)/.30+abs(p.y)/.46,aw=max(fwidth(d),.02),gem=1.-smoothstep(1.-aw,1.+aw,d);
 vec2 s=step(vec2(0.),p);float id=s.x+2.*s.y,face=pow(.5+.5*sin(k.w*2.+id*1.9),3.),table=step(d,.42);face=mix(face,.85,table*.6);                 // four sides and a flat top
 vec3 rain=.5+.5*cos(6.283*(vec3(0.,.33,.67)+k.z*7.+id*.21+k.w*.1));vec3 c=mix(mix(cB,vec3(1.),.55),rain,.22)*(.45+1.4*face);
 vec2 a=abs(u);float star=(exp(-a.x*34.)*exp(-a.y*3.6)+exp(-a.y*34.)*exp(-a.x*3.6))*k.y*smoothstep(1.,.6,max(a.x,a.y))+exp(-dot(u,u)*22.)*.35*k.y;
 float al=k.x;gl_FragColor=vec4((c*gem+vec3(.92,.98,1.)*star*1.8)*al,gem*al*.75);}`;
export class Gems { constructor(scene, hena, many) { this.hena = hena; const q = [], idx = [], pos = []; for (let i = 0; i < many; i++) { const s = (i * .61803) % 1, o = i * 4; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { q.push(x, y, s, 0); pos.push(0, 0, 0); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    this.mat = glow(scene, 'henaGem', ['position', 'q'], ['at', 'dir', 'fire', 'suck', 'reach', 'cB']); this.mesh = mesh(scene, 'henaGems', { position: [pos, 3], q: [q, 4] }, idx, this.mat); this.mesh.setEnabled(false); this.t = 0; }
  tick(dt, fire) { this.t += dt; const h = this.hena, c = h.charge, suck = fire.k > .05 ? 0 : c.on ? smooth(c.p * 4) * (1 - smooth((c.p - .93) / .07)) : 0, on = suck > .02 || fire.k > .02; this.mesh.setEnabled(on); if (!on) return; const m = this.mat; m.setFloat('t', this.t); m.setFloat('fire', fire.k); m.setFloat('suck', suck); m.setFloat('reach', fire.reach); m.setVector3('at', h.mouth()); m.setVector3('dir', fire.k > .02 ? fire.old : h.head.fwd); m.setVector3('cB', V3(h.table[h.mood].blaze[1])); } }

// ---- THE LOOM
S.henaLoomVertexShader = `precision highp float;
attribute vec3 position;
attribute vec4 q;
uniform mat4 viewProjection;
uniform vec3 eye,at,orb;
uniform float t,k,big;
varying vec4 v;
varying vec2 w;
vec3 knot(float u,float s){float T=t*.11,a=6.28318*u,m=.5+.5*sin(T+s*2.),r=1.+.38*cos(a*3.+s*6.28+T*3.);vec3 A=vec3(r*cos(a*2.+s*6.28),.62*sin(a*3.+s*6.28+T*2.),r*sin(a*2.+s*6.28));float R=.72+.36*cos(a*5.-T*4.+s*9.);vec3 B=vec3(R*cos(a*3.-s*5.),.85*sin(a*2.+T*1.7),R*sin(a*3.-s*5.));vec3 p=mix(A,B,smoothstep(.15,.85,m));float c=cos(T*1.4),d=sin(T*1.4);return vec3(p.x*c-p.z*d,p.y,p.x*d+p.z*c);}
vec3 at_(float u,float s){vec3 p=at+knot(u*.62+s,s)*big;float g=step(.82,s)*smoothstep(.30,.0,u);return mix(p,orb,g*g*(3.-2.*g));}                    // a few threads run back to the orb: that is where they come from
void main(){float u=q.y,s=q.z;w=vec2(0.);if(q.w<.5){vec3 p=at_(u,s),d=at_(u+.01,s)-p,x=normalize(cross(d,eye-p)+1e-5);p+=x*q.x*(.022+.0011*length(eye-p));v=vec4(q.x,u,s,0.);gl_Position=viewProjection*vec4(p,1.);}
 else{float T=t*(.10+.05*s)*(mod(q.w,2.)<.5?-1.:1.),a=6.28318*u,R=big*(1.12+.20*q.w),h=q.x*.36;vec3 p=vec3(cos(a)*R,h,sin(a)*R);float c=cos(T),d=sin(T),e=cos(.5*q.w+T*.7),f=sin(.5*q.w+T*.7);p=vec3(p.x*c-p.z*d,p.y,p.x*d+p.z*c);p=vec3(p.x,p.y*e-p.z*f,p.y*f+p.z*e);v=vec4(q.x,u,s,q.w);w=vec2(u*R*6.28/.62,q.x);gl_Position=viewProjection*vec4(at+p,1.);}}`;
S.henaLoomFragmentShader = `precision highp float;
varying vec4 v;
varying vec2 w;
uniform float t,k;
uniform vec3 cA,cB,gold;
${NOISE}
float bar(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;float h_=clamp(dot(p-a,d)/dot(d,d),0.,1.);return 1.-smoothstep(r,r+.05,length(p-a-d*h_));}
void main(){float a;vec3 c;if(v.w<.5){float run=pow(.5+.5*sin(v.y*14.-t*(.9+v.z)+v.z*40.),3.);a=(1.-abs(v.x))*(.16+.84*run)*smoothstep(0.,.05,v.y)*smoothstep(1.,.9,v.y);c=mix(cB,mix(cA,gold,step(.6,fract(v.z*7.))),run);}
 else{vec2 id=vec2(floor(w.x),v.w),g=vec2(fract(w.x)*1.6-.8,w.y*1.25);float s=h(id+floor(t*.23+h(id)*5.)),q=h(id*3.1+4.),z=0.;                                   // writing: a stem, a hook, a dot, chosen by chance, and it rewrites itself
  z=max(z,bar(g,vec2(-.4+.3*s,-.7),vec2(-.4+.3*s,.7),.06));z=max(z,bar(g,vec2(-.4+.3*s,.6*(q-.5)),vec2(.5,.8*(s-.5)),.06)*step(.2,q));z=max(z,bar(g,vec2(.5,.8*(s-.5)),vec2(.42,-.7*q),.06)*step(.45,s));z=max(z,(1.-smoothstep(.09,.14,length(g-vec2(.3,.62-.3*q))))*step(.55,q));
  float edge=1.-smoothstep(.02,.05,abs(abs(w.y)-.97));a=max(z*step(.16,s),edge*.5)*(.45+.55*sin(v.y*6.28*3.+t)*.5+.3);c=mix(gold,cA,.25*s);}
 a=clamp(a,0.,1.)*k;gl_FragColor=vec4(c*a,a*.10);}`;
export class Loom { constructor(scene, hena, phone) { this.hena = hena; const q = [], pos = [], idx = [], N = phone ? 24 : 44, SEG = phone ? 76 : 96; const strip = (n, s, w) => { const o = pos.length / 3; for (let i = 0; i <= n; i++) for (const x of [-1, 1]) { pos.push(0, 0, 0); q.push(x, i / n, s, w); } for (let i = 0; i < n; i++) { const a = o + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }; for (let i = 0; i < N; i++) strip(SEG, (i + .5) / N, 0); for (let i = 1; i < 4; i++) strip(72, i * .31, i);
    this.mat = glow(scene, 'henaLoom', ['position', 'q'], ['at', 'orb', 'k', 'big', 'cA', 'cB', 'gold']); this.mesh = mesh(scene, 'henaLoom', { position: [pos, 3], q: [q, 4] }, idx, this.mat); this.k = 0; this.v = {}; this.on = false; this.t = 40; this.at = new Vector3(); this.big = 5.4; }
  tick(dt, orb) { this.t += dt; glide(this, this.v, 'k', this.on ? 1 : .22, 1.1, dt); const m = this.mat, h = this.hena; m.setFloat('t', this.t); m.setFloat('k', this.k); m.setFloat('big', this.big * (.80 + .20 * this.k)); m.setVector3('at', this.at); m.setVector3('orb', this.on ? h.orb.at : this.at); m.setVector3('cA', V3(orb.c[0])); m.setVector3('cB', h.orb.col); m.setVector3('gold', V3(h.table[h.mood].pal.slice(9, 12))); } }
