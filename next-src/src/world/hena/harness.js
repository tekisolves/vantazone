// HER ARMOUR AND HER HARNESS. She was never given armour: she grew it.
//   PLATE    thick scales in four rows down her back, and a fan of long ones over each shoulder and hip. Each is a real curved shield on a hinge. At rest they lie like roof tiles;
//            when she guards herself (hena.brace()) they stand up and lock, one after another, and light shows underneath. One mesh, moved in the shader
//   TACKLE   what the Voice made so that someone small could travel with her: silk and gold, no bit, no reins, no buckle she couldn't slip. It covers nothing of her.
//            A hoop between the antlers to hold, a silk pad to stand on (both from tools/beast/hena/sculpt.py), two bands that cross at her sides under a gold disc, and loose ends that fly
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Effect } from '@babylonjs/core/Materials/effect';
import { COMMON, PAINT, GROW, METRES } from './skin.js';
const S = Effect.ShadersStore, LEN = METRES;
function make(scene, name, { count, ...data }, idx) { const m = new Mesh(name, scene), vd = new VertexData(); vd.positions = new Float32Array(count * 3); vd.indices = idx; vd.applyToMesh(m); for (const [k, [a, s]] of Object.entries(data)) m.setVerticesData(k, new Float32Array(a), false, s); m.alwaysSelectAsActiveMesh = true; m.isPickable = false; return m; }

// ---- PLATES. pl = (across -1..1, along 0..1, where on her, angle round her)   pq2 = (length, width in metres, seed, extra lift)
S.henaPlateVertexShader = COMMON + `attribute vec3 position;attribute vec4 pl,pq2;uniform float len_;varying vec3 vP,vN;varying vec4 vA;varying vec3 vL;
void main(){vec3 P,T,U;float r;spine(pl.z,P,T,U,r);float sg=pl.w<0.?-1.:1.,f=flare(pl.z),th=.10+pq2.w+f*(.62+.16*fract(pq2.z*7.)),x=pl.x,y=pl.y*(1.-.34*x*x*pl.y);                                       // (the sides end sooner than the middle: a shield)
 float wide=pq2.y*(.66+.62*y-.44*y*y);float a=pl.w+x*wide/max(r,.15);
 vec3 Q,T2,U2;float r2;spine(pl.z+y*pq2.x*cos(th)/len_,Q,T2,U2,r2);vec3 R=cross(U2,T2),N=U2*cos(a)+R*sin(a);vec3 N0=normalize(U*cos(pl.w)+cross(U,T)*sin(pl.w));
 float dome=(1.-x*x)*.075*pq2.x*sin(3.14159*min(1.,y*.9+.1));P=Q+N*(min(r2,r)*.985+.02+dome)+N0*(y*pq2.x*sin(th));
 vec3 n=normalize(N*cos(th)-T2*(sin(th)-.22*(y-.4))+cross(T2,N)*(-x*.42));vP=P;vN=n;vA=vec4(pl.z,x,pl.y,pq2.z);vL=vec3(f,pq2.x,0.);gl_Position=viewProjection*vec4(P,1.);}`;
S.henaPlateFragmentShader = PAINT + `uniform float fury;void main(){mood(vA.x);flowAt=vec2(vA.x*${METRES.toFixed(1)}+vA.z,vA.y+vA.w*4.);vec3 N=normalize(vN),V=normalize(eye-vP);bool under=dot(N,V)<0.;if(under)N=-N;float x=abs(vA.y),y=vA.z,f=vL.x;
 float e=max(x,y),aw=fwidth(e)+.004;float rim=smoothstep(.835-aw,.835+aw,e),groove=1.-smoothstep(.012,.012+aw*1.4,abs(e-.70));      // a thick gold lip, and one line cut inside it
 float chev=abs(fract(y*3.2-x*1.1)-.5),cw=fwidth(y*3.2-x*1.1)+.01,mark=(1.-smoothstep(.05,.05+cw,chev))*smoothstep(.62,.5,e)*smoothstep(.10,.25,y)*smoothstep(.62,.40,x);
 vec3 alb=mix(pal(0),pal(1),smoothstep(.15,1.05,y)*.72*(1.-.25*x));alb*=.90+.2*hash(vec2(vA.w*37.,2.));float ao=mix(.55,1.,smoothstep(0.,.35,y));if(under){alb*=.35;ao*=.6;}
 vec3 col=lit(alb,N,ao,V)+pearl(N,V,ao)*1.7;col=mix(col,col*.45,groove*.8);col=mix(col,gold(N,V,ao,.10),max(rim,mark*.75)*(under?.55:1.));
 vec3 g=mix(pal(3),vec3(1.,.62,.10),.5);col+=g*rim*f*.55;col+=surge(vA.x)*(under?1.4:.25+.8*rim);col+=pal(5)*(under?1.:0.)*f*.55;                                    // light shows under a raised scale
 col+=pal(3)*moodEdge*.2;gl_FragColor=show(col,1.);}`;
export function plates(scene, thick, phone, rnd) { const pl = [], pq = [], idx = [], X = phone ? 2 : 4, Y = phone ? 3 : 5; let n = 0;
  const add = (s, ang, len, wide, lift = 0) => { const o = n, sd = rnd(); for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) { pl.push(i / X * 2 - 1, j / Y, s, ang); pq.push(len, wide, sd, lift); n++; } for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const a = o + j * (X + 1) + i, b = a + X + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
  for (const [ang, shift] of [[.62, 0], [1.00, .5]]) for (let s = .055, k = 0; s < .86; k++) { const r = thick(s), len = .30 + 1.02 * r, at = s + shift * len * .56 / LEN; for (const g of [1, -1]) add(at, g * ang, len * (.94 + .12 * rnd()), len * .46); s += len * (phone ? .74 : .58) / LEN; }
  for (const s of [.128, .562]) for (let k = 0; k < 4; k++) for (const g of [1, -1]) add(s + .006 * k, g * (1.02 + k * .22), 2.5 - .28 * k, .78 - .07 * k, .05 + .02 * k);      // shoulders and hips
  return make(scene, 'henaPlates', { count: n, pl: [pl, 4], pq2: [pq, 4] }, idx); }

// ---- TACKLE. hs = (0 on her head · 1 on her body · 2 a loose end, metres along her, angle, height above her skin). a = (shade, 1 gold / 7 silk / 8 disc, u, v)
S.henaTackleVertexShader = COMMON + `attribute vec3 position,normal;attribute vec4 a,hs;uniform mat4 head;uniform float len_;uniform vec3 drag;varying vec3 vP,vN;varying vec4 vA;varying vec3 vL;
void main(){vec3 P,N;float s=-.1;if(hs.x<.5){P=(head*vec4(position,1.)).xyz;N=normalize(mat3(head)*normal);}
 else{vec3 T,U;float r;s=hs.y/len_;spine(s,P,T,U,r);vec3 R=cross(U,T);N=U*cos(hs.z)+R*sin(hs.z);vec3 X=cross(T,N);P+=N*(r+hs.w)+X*position.x+T*position.z+N*position.y;N=normalize(N*normal.y+T*normal.z+X*normal.x);
  if(hs.x>1.5){float u=a.w,L=a.x,ph=t*1.5-u*4.2+hs.z*2.+hs.y;vec3 P2,T2,U2;float r2;spine(s+u*L/len_,P2,T2,U2,r2);vec3 R2=cross(U2,T2),N2=U2*cos(hs.z+.3*sign(hs.z)*u)+R2*sin(hs.z+.3*sign(hs.z)*u),W=normalize(cross(T2,N2));
   P=P2+N2*(r2+hs.w+.55*u+sin(ph)*.34*u)+W*(sin(ph*.7+1.)*.42*u)+drag*u*u*L*.5+W*0.;vec3 w=normalize(W*cos(ph*.6)*.9+N2*sin(ph*.6)*.7);P+=w*position.x*(1.-.35*u);N=normalize(cross(T2,w));}}
 vP=P;vN=N;vA=vec4(s,a.y,a.z,a.w);vL=vec3(hs.x>1.5?1.:a.x,hs.x,0.);gl_Position=viewProjection*vec4(P,1.);}`;
S.henaTackleFragmentShader = PAINT + `uniform float fury;void main(){mood(vA.x);flowAt=vec2(vA.w*6.+vP.y*0.,vA.z*2.);vec3 N=normalize(vN),V=normalize(eye-vP);if(dot(N,V)<0.)N=-N;float ao=vL.x,k=vA.y;vec3 col;
 if(k<1.5)col=gold(N,V,ao,.08);
 else{vec2 q=vA.zw;float e=abs(q.x),aw=fwidth(e)+.004;vec3 silk=mix(vec3(.018,.034,.150),vec3(.010,.008,.012),fury);
  if(k<7.5){float n=vL.y>1.5?3.4:vL.y>.5?16.:5.;vec2 g=vec2(q.x*2.2,q.y*n);float row=floor(g.y),o=mod(row,2.)*.5;vec2 c=vec2(fract(g.x+o)-.5,fract(g.y));float d=length(c*vec2(1.,.9)),w=fwidth(d)+.01,wave=0.;for(int i=1;i<4;i++)wave=max(wave,(1.-smoothstep(.018,.018+w,abs(d-float(i)*.15)))*step(d,.52));   // woven in: rings of sound, one inside another. It is what he is
   float edge=smoothstep(.80-aw,.80+aw,e),line=1.-smoothstep(.02,.02+aw,abs(e-.70));vec3 H=normalize(sunDir+V);float sheen=pow(max(0.,1.-abs(dot(N,H)-.6)*2.2),3.);col=lit(silk,N,ao,V)+mix(vec3(.16,.26,.62),pal(3),fury)*sheen*.30*sunCol;col=mix(col,lit(mix(vec3(.50,.62,.85),pal(3),.35+.5*fury),N,ao,V),wave*.42*(1.-smoothstep(.1,.35,w)));col=mix(col,gold(N,V,ao,.05),max(edge,line*.8));}
  else{vec2 p=q;float r=length(p),w=fwidth(r)+.004,a=atan(p.y,p.x),n_=log(max(r,.001)/.60)*1.05,sp1=abs(fract(a/6.28318-n_)-.5),ring=smoothstep(.36,.36+w*2.5,sp1)*smoothstep(.64,.58,r)*smoothstep(.10,.16,r);float dot_=1.-smoothstep(.10,.10+w,r);col=gold(N,V,ao,.05);col=mix(col,lit(silk,N,ao,V),smoothstep(.80,.80-w,r)*(1.-max(ring,dot_)));}}   // the disc: one small thing, and the sound that curls out of it. The same curl she wears in her skin
 col+=surge(vA.x)*.3;gl_FragColor=show(col,1.);}`;
export function tackle(scene, head, thick) { const D = { p: [...head.p], n: [...head.n], a: [], h: [] }, idx = [...head.i], n0 = head.p.length / 3; for (let i = 0; i < n0; i++) { D.a.push(...head.a.slice(i * 4, i * 4 + 4)); D.h.push(0, 0, 0, 0); }
  const put = (p, n, a, h) => { D.p.push(...p); D.n.push(...n); D.a.push(...a); D.h.push(...h); }, count = () => D.p.length / 3;
  // two bands, each a tilted loop. They cross at her sides, in front of the hips of the forelegs' shoulders and clear of them
  const AT = 13.6 + .145 * (LEN - 46 * GROW), TILT = 1.55, W = .19; for (const d of [1, -1]) { const o = count(), M = 44; for (let i = 0; i <= M; i++) { const g = (i / M - .5) * Math.PI * 2, l = AT + d * TILT * Math.cos(g); for (const [x, y] of [[-1, .0], [-.8, .035], [0, .045], [.8, .035], [1, .0]]) put([0, 0, x * W], [0, 1, x * .35], [1, 7, x, i / M * 2], [1, l, g, .035 + y + (d > 0 ? .02 : 0)]); } for (let i = 0; i < M; i++) for (let k = 0; k < 4; k++) { const a = o + i * 5 + k, b = a + 5; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
  // the gold disc where they cross, on each side: a shallow dome with a thick rim
  for (const g of [Math.PI / 2, -Math.PI / 2]) { const o = count(), M = 20, R = .46; put([0, .10, 0], [0, 1, 0], [1, 8, 0, 0], [1, AT, g, .10]); for (const [r, y, ny] of [[.45, .085, .97], [.86, .055, .9], [1, .03, .3], [1.02, -.05, 0]]) for (let i = 0; i < M; i++) { const t = i / M * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), q = Math.sqrt(1 - ny * ny); put([c * R * r, y, s * R * r], [c * q, ny, s * q], [1, 8, -s * r, c * r], [1, AT, g, .10]); } for (let i = 0; i < M; i++) { const j = (i + 1) % M; idx.push(o, o + 1 + i, o + 1 + j); for (let k = 0; k < 3; k++) { const a = o + 1 + k * M; idx.push(a + i, a + M + i, a + j, a + j, a + M + i, a + M + j); } } }
  // loose ends: two from each disc, and they never hang still
  for (const g of [Math.PI / 2, -Math.PI / 2]) for (const [L, dl, da] of [[6.6, .30, .10], [4.9, .22, -.16]]) { const o = count(), M = 18; for (let i = 0; i <= M; i++) for (const x of [-1, 0, 1]) put([x * .17, 0, 0], [0, 1, 0], [L, 7, x, i / M], [2, AT + dl, g + da * Math.sign(g), .08]); for (let i = 0; i < M; i++) for (let k = 0; k < 2; k++) { const a = o + i * 3 + k, b = a + 3; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
  const m = make(scene, 'henaTackle', { count: count(), normal: [D.n, 3], a: [D.a, 4], hs: [D.h, 4] }, idx); m.setVerticesData('position', new Float32Array(D.p), false, 3); return m; }
