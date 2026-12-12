// Builds assets/char.glb: both Quaternius base bodies (male + female) turned into light game characters.
//  - drops eyes/eyebrows, textures and UVs (the game colours them itself)
//  - fingers BAKED INTO A GRIP first (2.4): each finger chain is curled at its knuckles and the mesh re-skinned into that pose,
//    so the hands hold the gun instead of hanging open. Then the finger bones are folded into the hand (65 -> 23 bones):
//    cheaper skinning, smaller animations, and the grip costs nothing at runtime. GRIP=0 turns it off.
//  - every vertex gets a REGION number (skin, shirt, pants, vest, gloves, boots, accent, gear) in COLOR_0.r;
//    the game turns regions into colours with a small palette, so one mesh serves the player and every enemy kit
//  - simplified to about 4k triangles each
import fs from 'fs';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,prune,dedup,compactPrimitive} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, outPath, ...ins]=process.argv;
const FINGER=/^(index|middle|pinky|ring|thumb)_|_leaf/;
const out=new (await import('@gltf-transform/core')).Document();
// GRIP POSE (2.6): SOLVED, not guessed. The gun's pistol grip is modelled as what it is in the real world: a raked oval
// (5 cm front-to-back, 3.2 cm wide, raked 18 degrees) pressed into the palm. For every finger a small search picks the three
// knuckle angles that lay the finger ON that oval (contact everywhere, never through it): the proximal bone crosses the front
// strap, the middle bone runs down the far panel, the tip curls in. That is how a real power grip looks, and how AAA rigs
// author per-weapon "grip poses" (one set of finger angles per hand per weapon).
//  - index: the trigger finger. Its pad goes onto the trigger, 2 cm in front of the grip, curled less than the others.
//  - thumb: wraps over the top of the grip and rests along the far side, pointing forward (a "thumb over" rifle grip).
//  - left hand: the support hand cups the right fist (the two-handed hold the animations use), so it wraps a bigger oval.
// T-pose bind space: palm down (-y), right-hand fingers along -x, thumb side +z. The left hand is solved mirrored (x -> -x).
// The grip's position is written to assets/grip.json so the game builds the gun exactly where the fingers close.
const GA=.024,GB=.016,RAKE=18*Math.PI/180,TRIG=.02;          // grip half-depth, half-width, rake, trigger distance
function rot(ax,deg,p){const t=deg*Math.PI/180,c=Math.cos(t),s=Math.sin(t),[x,y,z]=ax,C=1-c;   // 4x4 (row-major) turn about axis ax through point p
 const R=[c+x*x*C,x*y*C-z*s,x*z*C+y*s,y*x*C+z*s,c+y*y*C,y*z*C-x*s,z*x*C-y*s,z*y*C+x*s,c+z*z*C];
 return[R[0],R[1],R[2],p[0]-(R[0]*p[0]+R[1]*p[1]+R[2]*p[2]),R[3],R[4],R[5],p[1]-(R[3]*p[0]+R[4]*p[1]+R[5]*p[2]),R[6],R[7],R[8],p[2]-(R[6]*p[0]+R[7]*p[1]+R[8]*p[2]),0,0,0,1]}
const mul=(A,B)=>{const o=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[i*4+j]+=A[i*4+k]*B[k*4+j];return o};
const ap=(M,v,w)=>[M[0]*v[0]+M[1]*v[1]+M[2]*v[2]+M[3]*w,M[4]*v[0]+M[5]*v[1]+M[6]*v[2]+M[7]*w,M[8]*v[0]+M[9]*v[1]+M[10]*v[2]+M[11]*w];
function fk(pts,rots){let M=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];const out=[pts[0]];
 for(let k=0;k<rots.length;k++){for(const[ax,deg]of rots[k])M=mul(M,rot(ax,deg,pts[k]));out.push(ap(M,pts[k+1],1))}return out}
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
// signed distance (approx.) from p to the oval tube (grip oval grown by the finger radius), at p's height
function gripSD(p,G,fr){const xc=G.xc+(G.z0-p[2])*Math.tan(RAKE),A=G.a+fr,B=G.b+fr;
 const e=Math.hypot((p[0]-xc)/A,(p[1]-G.yc)/B);return(e-1)*Math.min(A,B)}
function samples(P){const o=[];for(let k=0;k<P.length-1;k++)for(let t=k?0:.5;t<=1.001;t+=.25)o.push(lerp(P[k],P[k+1],t));return o}
function search(pts,mk,cost,ranges){let best=null,bc=1e9;const N=ranges.length;
 const go=(step,lo,hi)=>{const a=new Array(N);const rec=i=>{if(i===N){const c=cost(fk(pts,mk(a)),a);if(c<bc){bc=c;best=a.slice()}return}
  for(let v=lo[i];v<=hi[i]+1e-9;v+=step)if(v>=ranges[i][0]-1e-9&&v<=ranges[i][1]+1e-9){a[i]=v;rec(i+1)}};rec(0)};
 go(4,ranges.map(r=>r[0]),ranges.map(r=>r[1]));
 for(const st of[1.5,.5]){const b=best.slice();go(st,b.map(v=>v-3*st*2),b.map(v=>v+3*st*2))}
 return{a:best,c:bc}}
function solveHand(joints,side,body){
 const W=n=>{const j=joints.find(x=>x.getName()===n);if(!j)return null;const t=j.getWorldTranslation();return side==='l'?[-t[0],t[1],t[2]]:[...t]};
 const ch=f=>[1,2,3].map(k=>W(`${f}_0${k}_${side}`)).concat([W(`${f}_04_leaf_${side}`)]);
 const mid=W('middle_01_'+side),fr=body==='female'?.0082:.0092,sup=side==='l';
 // support hand cups the other fist: a bigger, looser oval
 const G={a:sup?GA+.014:GA,b:sup?GB+.014:GB,z0:mid[2]};G.xc=mid[0]+G.a+fr;G.yc=mid[1]-.011-G.b;
 const Z=[0,0,1],X=[1,0,0],Y=[0,1,0],res={},pose={};
 const wrap=(P,a)=>{let c=0;for(const q of samples(P)){const d=gripSD(q,G,fr);c+=d>0?d*d:30*d*d}return c+1e-9*(a[0]*a[0])};
 for(const f of['middle','ring','pinky','index']){const P=ch(f);if(P.some(x=>!x))continue;
  const mk=a=>a.map(v=>[[Z,v]]);let cost=wrap;
  if(f==='index'&&!sup){const top=G.xc+(G.z0-P[0][2])*Math.tan(RAKE);G.trig=[top-G.a-TRIG,G.yc,P[0][2]];
   cost=(Q,a)=>{const pad=lerp(Q[2],Q[3],.45),d=Math.hypot(pad[0]-G.trig[0],pad[1]-(G.trig[1]-fr),pad[2]-G.trig[2]);let c=d*d*40;
    for(const q of samples(Q)){const s=gripSD(q,G,fr);if(s<0)c+=30*s*s}return c}}
  const r=search(P,mk,cost,[[0,100],[0,110],[0,90]]);res[f]=r.a.map(v=>+v.toFixed(1));pose[f]=mk(r.a)}
 // thumb: over the top of the grip, resting forward along the far panel just above the middle finger
 const T=ch('thumb');if(!T.some(x=>!x)){const tgt=[G.xc-G.a*.55,G.yc-G.b-fr*.9,G.z0+.014];
  const mk=a=>[[[X,a[0]],[Y,a[1]]],[[X,a[2]]],[[X,a[3]]]];
  const cost=(Q,a)=>{const d=Math.hypot(...Q[3].map((v,i)=>v-tgt[i]));let c=d*d*40;for(const q of samples(Q)){const s=gripSD(q,G,fr*.95);if(s<0)c+=30*s*s}return c};
  const r=search(T,mk,cost,[[-30,70],[-40,40],[-10,50],[-10,50]]);res.thumb=r.a.map(v=>+v.toFixed(1));pose.thumb=mk(r.a)}
 return{G,res,pose}}
function gripPose(joints,prim,J,W,POS,body){const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],T=joints.map(()=>I),info={};
 for(const side of['l','r']){const S=solveHand(joints,side,body);info[side]=S;
  // mirror back for the left hand: turns about z and y change sign, turns about x don't
  const fix=([ax,deg])=>[ax,side==='l'&&ax[0]===0?-deg:deg];
  for(const f in S.pose){let M=I;const rots=S.pose[f];
   for(let k=1;k<=4;k++){const j=joints.findIndex(x=>x.getName()===(k<4?`${f}_0${k}_${side}`:`${f}_04_leaf_${side}`));if(j<0)continue;
    if(k<4)for(const r of rots[k-1]){const[ax,deg]=fix(r);M=mul(M,rot(ax,deg,joints[j].getWorldTranslation()))}
    T[j]=M}}
  console.log(body,side,'grip angles',JSON.stringify(S.res))}
 const NOR=prim.getAttribute('NORMAL'),v=[],nn=[],jj=[],ww=[];
 for(let i=0;i<POS.getCount();i++){J.getElement(i,jj);W.getElement(i,ww);if(!jj.some((j,k)=>ww[k]>0&&T[j]!==I))continue;
  POS.getElement(i,v);const p=[0,0,0];for(let k=0;k<4;k++)if(ww[k]>0){const q=ap(T[jj[k]],v,1);for(let d=0;d<3;d++)p[d]+=q[d]*ww[k]}POS.setElement(i,p);
  if(NOR){NOR.getElement(i,nn);const m=[0,0,0];for(let k=0;k<4;k++)if(ww[k]>0){const q=ap(T[jj[k]],nn,0);for(let d=0;d<3;d++)m[d]+=q[d]*ww[k]}const l=Math.hypot(...m)||1;NOR.setElement(i,m.map(x=>x/l))}}
 const G=info.r.G;return{xc:+G.xc.toFixed(4),yc:+G.yc.toFixed(4),z0:+G.z0.toFixed(4),a:GA,b:GB,rake:18,trig:G.trig.map(x=>+x.toFixed(4))}}
async function prep(path,tag){
 const doc=await io.read(path),root=doc.getRoot();
 // FACE (NEXT hero, env FACE=1): keep the eyes and eyebrows that ship with the body, and add hairstyles (env HAIR = glTF
 // paths, comma-separated, from UBC "Hairstyles/Origin at 0"). All ride the Head bone rigidly and are appended to the one
 // skinned mesh like garments. Regions: 13 hair/brows, 14 eye white, 15 iris, 16 pupil (the game colours them).
 const FACEP=[];
 if(process.env.FACE==='1'){const grab=(prim,region,kind)=>{const P=prim.getAttribute('POSITION').getArray(),N=prim.getAttribute('NORMAL').getArray(),I=prim.getIndices().getArray();FACEP.push({P:Float32Array.from(P),N:Float32Array.from(N),I:Uint32Array.from(I),region,kind})};
  for(const m of root.listMeshes())for(const pr of m.listPrimitives()){const mn=pr.getMaterial()?.getName()||'';if(/Eyes/i.test(mn))grab(pr,14,'eyes');else if(/Hair/i.test(mn))grab(pr,13,'hair')}
  for(const f of(process.env.HAIR||'').split(',').filter(Boolean)){const hd=await io.read(f);for(const m of hd.getRoot().listMeshes())for(const pr of m.listPrimitives())grab(pr,13,'hair')}}
 // keep only the body mesh
 for(const n of root.listNodes()){const m=n.getMesh();if(m&&!/Superhero|Retopology/i.test(m.getName()))n.dispose()}
 for(const m of root.listMeshes())if(!/Superhero|Retopology/i.test(m.getName()))m.dispose();
 const skin=root.listSkins()[0],joints=skin.listJoints(),names=joints.map(j=>j.getName());
 const parentOf=new Map();for(const n of root.listNodes())for(const c of n.listChildren())parentOf.set(c,n);
 // fold finger/leaf joints into their nearest kept ancestor
 const keep=joints.filter(j=>!FINGER.test(j.getName()));
 const remap=joints.map(j=>{let k=j;while(FINGER.test(k.getName()))k=parentOf.get(k);return keep.indexOf(k)});
 const ibm=skin.getInverseBindMatrices(),newIbm=doc.createAccessor().setType('MAT4').setArray(new Float32Array(keep.length*16));
 keep.forEach((j,i)=>{const m=[];ibm.getElement(joints.indexOf(j),m);newIbm.setElement(i,m)});
 const prim=root.listMeshes()[0].listPrimitives()[0];
 const J=prim.getAttribute('JOINTS_0'),W=prim.getAttribute('WEIGHTS_0'),POS=prim.getAttribute('POSITION'),n=POS.getCount();
 const grip=process.env.GRIP!=='0'?gripPose(joints,prim,J,W,POS,tag):null;
 const col=new Float32Array(n*4),v=[],jj=[],ww=[];
 const regionOfJoint=nm=>/Head/.test(nm)?0:/neck/.test(nm)?7:/spine|clavicle/.test(nm)?1:/pelvis|root/.test(nm)?2:/upperarm|lowerarm/.test(nm)?1:/hand/.test(nm)?4:/thigh|calf/.test(nm)?2:/foot|ball/.test(nm)?5:1;
 const nj=new Uint16Array(n*4),nw=new Float32Array(n*4);
 for(let i=0;i<n;i++){J.getElement(i,jj);W.getElement(i,ww);POS.getElement(i,v);
  // merge weights onto kept joints
  const acc=new Map();for(let k=0;k<4;k++){if(ww[k]<=0)continue;const r=remap[jj[k]];acc.set(r,(acc.get(r)||0)+ww[k])}
  const ent=[...acc.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4),s=ent.reduce((a,e)=>a+e[1],0)||1;
  for(let k=0;k<4;k++){nj[i*4+k]=ent[k]?ent[k][0]:0;nw[i*4+k]=ent[k]?ent[k][1]/s:0}
  const dom=keep[ent[0][0]].getName(),[x,y,z]=v,ax=Math.abs(x);let r=regionOfJoint(dom),sh=1;
  // shape the outfit with a few height/position rules (bind pose: T-pose, y up, facing +z, ~1.8 tall)
  if(r===1&&/spine|clavicle/.test(dom)&&y>1.0&&y<1.42&&ax<.21)r=3;               // plate carrier vest over the chest and back
  if(r===3&&(y<1.03||y>1.39))sh=.82;                                           // vest edges darker
  if((r===2||r===1)&&y>.96&&y<1.04&&ax<.22)r=7;                               // belt
  if(r===2&&z>.02&&y>.42&&y<.56)r=7;                                           // knee pads
  if(r===2&&y<.17)r=5;                                                         // boots come up over the ankle
  if(r===1&&/upperarm/.test(dom)&&ax>.25&&ax<.31)r=6;                          // armband (team accent)
  if(r===1&&/lowerarm/.test(dom)&&ax>.62)r=4;                                  // glove cuffs
  if(process.env.BARE==='1'){r=/hand/.test(dom)?4:0;sh=1                         // BARE (NEXT 0.22): the plain base body, all skin
   if(process.env.TEE==='1'){                                                   // TEE (NEXT 0.24): a simple T-shirt (region 1) and shorts (region 2)
    if(/spine|clavicle/.test(dom)&&y>1.0&&y<1.5)r=1;                            //   shirt: the torso from the waist to the base of the neck
    if(/upperarm/.test(dom)&&ax<.36)r=1;                                        //   short sleeves (T-pose: arms out along x)
    if((/pelvis|spine/.test(dom)&&y<=1.0)||(/thigh/.test(dom)&&y>.62))r=2}}    //   shorts: hips down to mid-thigh
  col.set([r/255,sh,/hand/.test(dom)?1:0,1],i*4)}                              // .b = hand flag (for the simplifier; cleared after)
 // OUTFIT (2.9): real clothes fitted by tools/fit_outfit.py. Body triangles the clothes fully cover are deleted (they can
 // never poke through), and each garment is appended to this same skinned mesh: one draw call, one outline, the same
 // skeleton. Garment colour = its palette region (.r) + baked texture shade (.g); .b = .5 marks "already decimated".
 const INNER=new Set();let PA=POS.getArray(),NA=prim.getAttribute('NORMAL').getArray(),IX=prim.getIndices().getArray(),NJ=nj,NW=nw,CO=col;
 const ofile=process.env.OUTFIT&&`${process.env.OUTFIT}/outfit_${tag[0]}.json`;
 if(ofile&&fs.existsSync(ofile)){const O=JSON.parse(fs.readFileSync(ofile,'utf8')),cov=new Uint8Array(n);for(const i of O.cover)cov[i]=1;
  const head=names.indexOf('Head');
  for(const f of FACEP){const nv=f.P.length/3,reg=new Array(nv).fill(f.region),sh=new Array(nv).fill(1);
   if(f.kind==='eyes')for(const side of[-1,1]){   // per eye: centre of its vertices; iris / pupil = the part facing forward (+z)
    const ids=[...Array(nv).keys()].filter(i=>Math.sign(f.P[i*3])===side),c=[0,1,2].map(d=>ids.reduce((a,i)=>a+f.P[i*3+d],0)/ids.length);
    for(const i of ids){const v=[0,1,2].map(d=>f.P[i*3+d]-c[d]),l=Math.hypot(...v)||1,fw=v[2]/l;reg[i]=fw>.8?16:fw>.4?15:14;
     // seat the eyeball a little deeper (scaled 0.9 about its centre, 2.5 mm back): its rim then sits under the lids, so the
     // inked outline doesn't draw a black ring round each eye
     for(let d=0;d<3;d++)f.P[i*3+d]=c[d]+v[d]*.9-(d===2?.0025:0)}}
   const col=[];for(let i=0;i<nv;i++)col.push(reg[i]);
   O.garments.push({name:'face_'+f.kind,pos:[...f.P],nor:[...f.N],idx:[...f.I],joints:new Array(nv*4).fill(0).map((_,k)=>k%4===0?head:0),weights:new Array(nv*4).fill(0).map((_,k)=>k%4===0?1:0),region:f.region,regions:col,shade:sh})}
  const hard=new Uint8Array(n);for(const i of O.cover_hard||[])hard[i]=1;
  // a body triangle goes when all 3 corners are covered by clothes, or any corner is inside the helmet
  const keepT=[];for(let t=0;t<IX.length;t+=3){const a=IX[t],b=IX[t+1],c=IX[t+2];if(cov[a]+cov[b]+cov[c]==3||hard[a]|hard[b]|hard[c])continue;keepT.push(a,b,c)}
  const bodyKept=keepT.length;let gv=0;for(const g of O.garments)gv+=g.pos.length/3;
  const P2=new Float32Array((n+gv)*3),N2=new Float32Array((n+gv)*3),J2=new Uint16Array((n+gv)*4),W2=new Float32Array((n+gv)*4),C2=new Float32Array((n+gv)*4);
  P2.set(PA);N2.set(NA);J2.set(NJ);W2.set(NW);C2.set(CO);let o=n;
  for(const g of O.garments){const m=g.pos.length/3;P2.set(g.pos,o*3);N2.set(g.nor,o*3);
   for(let i=0;i<m;i++){const acc=new Map();for(let k=0;k<4;k++){const w=g.weights[i*4+k];if(w<=0)continue;const r=remap[g.joints[i*4+k]];acc.set(r,(acc.get(r)||0)+w)}
    const ent=[...acc.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4),sm=ent.reduce((a,e)=>a+e[1],0)||1;
    for(let k=0;k<4;k++){J2[(o+i)*4+k]=ent[k]?ent[k][0]:0;W2[(o+i)*4+k]=ent[k]?ent[k][1]/sm:0}
    C2.set([(g.regions?g.regions[i]:g.region)/255,g.shade[i],.5,1],(o+i)*4)}
   if(g.inner)for(const v of g.inner)INNER.add(o+v);
   for(const v of g.idx)keepT.push(v+o);o+=m;console.log(tag,'outfit',g.name,g.idx.length/3,'tris')}
  console.log(tag,'body tris hidden by clothes',(IX.length-bodyKept)/3);
  for(const v of INNER)C2[v*4+3]=0;                                          // alpha 0 = inner surface: no outline there
  PA=P2;NA=N2;NJ=J2;NW=W2;CO=C2;IX=new Uint32Array(keepT);
  prim.setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(PA));prim.setAttribute('NORMAL',doc.createAccessor().setType('VEC3').setArray(NA));
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(IX))}
 prim.setAttribute('JOINTS_0',doc.createAccessor().setType('VEC4').setArray(NJ));
 prim.setAttribute('WEIGHTS_0',doc.createAccessor().setType('VEC4').setArray(NW));
 prim.setAttribute('COLOR_0',doc.createAccessor().setType('VEC4').setArray(CO));
 for(const s of prim.listSemantics())if(/TEXCOORD|COLOR_1/.test(s))prim.setAttribute(s,null);
 // new skin with only the kept joints; remove finger nodes
 for(const j of joints)if(!keep.includes(j))skin.removeJoint(j);
 skin.setInverseBindMatrices(newIbm);
 for(const j of joints)if(!keep.includes(j)){for(const c of j.listChildren())j.removeChild(c);j.dispose()}
 const mat=prim.getMaterial();mat.setName('body_'+tag).setBaseColorFactor([1,1,1,1]).setMetallicFactor(0).setRoughnessFactor(1);
 await doc.transform(weld());
 // SIMPLIFY, but spend the triangles where they show. Hands are a quarter of the source mesh and the first thing a
 // simplifier wrecks (fingers fuse into paddles). The hero's hands keep 60%; the rest of the body gets the usual ratio.
 // Two passes with the seam between hand and arm locked, so the two halves still meet without cracks.
 {await MeshoptSimplifier.ready;const pr=root.listMeshes()[0].listPrimitives()[0],ix=pr.getIndices().getArray(),pos=pr.getAttribute('POSITION').getArray(),C=pr.getAttribute('COLOR_0');
  const ratio=+process.env.RATIO||.28,hr=process.env.RATIO?ratio:.6,fl=v=>C.getElement(v,[])[2],isH=v=>fl(v)>.75,bd=[],hd=[],gd=[];
  for(let t=0;t<ix.length;t+=3){if(Math.abs(fl(ix[t])-.5)<.1){gd.push(ix[t],ix[t+1],ix[t+2]);continue}     // clothes: decimated already
   const h=(isH(ix[t])?1:0)+(isH(ix[t+1])?1:0)+(isH(ix[t+2])?1:0);(h>=2?hd:bd).push(ix[t],ix[t+1],ix[t+2])}
  const run=(a,r,e)=>MeshoptSimplifier.simplify(new Uint32Array(a),pos,3,Math.floor(a.length*r/3)*3,e,['LockBorder'])[0];
  const A=run(bd,ratio,.004),B=run(hd,hr,.0015),out=new Uint32Array(A.length+B.length+gd.length);out.set(A);out.set(B,A.length);out.set(gd,A.length+B.length);
  pr.setIndices(doc.createAccessor().setType('SCALAR').setArray(out));compactPrimitive(pr);
  const C2=pr.getAttribute('COLOR_0'),e=[];for(let i=0;i<C2.getCount();i++){C2.getElement(i,e);e[2]=0;C2.setElement(i,e)}}
 await doc.transform(prune(),dedup());
 const p2=root.listMeshes()[0].listPrimitives()[0];console.log(tag,'joints',skin.listJoints().length,'tris',p2.getIndices().getCount()/3,'verts',p2.getAttribute('POSITION').getCount());
 root.listMeshes()[0].setName(tag);root.listNodes().find(n=>n.getMesh()).setName(tag);root.listScenes()[0].setName(tag);
 doc.grip=grip;return doc}
const docs=[];for(const [i,p] of ins.entries())docs.push(await prep(p,['male','female'][i]));
// write each body as its own glb (simpler and safer than merging two skeletons into one file)
for(const [i,d] of docs.entries()){await io.write(outPath.replace('.glb','_'+['m','f'][i]+'.glb'),d);console.log('GRIP_'+['m','f'][i],JSON.stringify(d.grip))}
