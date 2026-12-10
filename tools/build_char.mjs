// Builds assets/char.glb: both Quaternius base bodies (male + female) turned into light game characters.
//  - drops eyes/eyebrows, textures and UVs (the game colours them itself)
//  - fingers BAKED INTO A GRIP first (2.4): each finger chain is curled at its knuckles and the mesh re-skinned into that pose,
//    so the hands hold the gun instead of hanging open. Then the finger bones are folded into the hand (65 -> 23 bones):
//    cheaper skinning, smaller animations, and the grip costs nothing at runtime. GRIP=0 turns it off.
//  - every vertex gets a REGION number (skin, shirt, pants, vest, gloves, boots, accent, gear) in COLOR_0.r;
//    the game turns regions into colours with a small palette, so one mesh serves the player and every enemy kit
//  - simplified to about 4k triangles each
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {simplify,weld,prune,dedup,quantize} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, outPath, ...ins]=process.argv;
const FINGER=/^(index|middle|pinky|ring|thumb)_|_leaf/;
const out=new (await import('@gltf-transform/core')).Document();
// GRIP POSE. Degrees per knuckle (01, 02, 03). Fingers run along x in the T-pose with the palm down, so a curl is a turn about
// z (sign flips for the right hand); the thumb tucks under the palm with a turn about x (same sign both sides, mirroring
// across the body leaves x-turns unchanged). Index stays a little open: it's the trigger finger.
const GRIP={index:[22,38,28],middle:[68,82,58],ring:[72,84,58],pinky:[76,84,58],thumb:[32,22,12]};
function rot(ax,deg,p){const t=deg*Math.PI/180,c=Math.cos(t),s=Math.sin(t),[x,y,z]=ax,C=1-c;   // 4x4 (row-major) turn about axis ax through point p
 const R=[c+x*x*C,x*y*C-z*s,x*z*C+y*s,y*x*C+z*s,c+y*y*C,y*z*C-x*s,z*x*C-y*s,z*y*C+x*s,c+z*z*C];
 return[R[0],R[1],R[2],p[0]-(R[0]*p[0]+R[1]*p[1]+R[2]*p[2]),R[3],R[4],R[5],p[1]-(R[3]*p[0]+R[4]*p[1]+R[5]*p[2]),R[6],R[7],R[8],p[2]-(R[6]*p[0]+R[7]*p[1]+R[8]*p[2]),0,0,0,1]}
const mul=(A,B)=>{const o=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[i*4+j]+=A[i*4+k]*B[k*4+j];return o};
const ap=(M,v,w)=>[M[0]*v[0]+M[1]*v[1]+M[2]*v[2]+M[3]*w,M[4]*v[0]+M[5]*v[1]+M[6]*v[2]+M[7]*w,M[8]*v[0]+M[9]*v[1]+M[10]*v[2]+M[11]*w];
function gripPose(joints,prim,J,W,POS){const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],T=joints.map(()=>I);
 for(const side of['l','r'])for(const f in GRIP){let M=I;
  for(let k=1;k<=4;k++){const j=joints.findIndex(x=>x.getName()===(k<4?`${f}_0${k}_${side}`:`${f}_04_leaf_${side}`));if(j<0)continue;
   if(k<4){const ax=f==='thumb'?[1,0,0]:[0,0,side==='l'?-1:1];M=mul(M,rot(ax,GRIP[f][k-1],joints[j].getWorldTranslation()))}
   T[j]=M}}
 const NOR=prim.getAttribute('NORMAL'),v=[],nn=[],jj=[],ww=[];
 for(let i=0;i<POS.getCount();i++){J.getElement(i,jj);W.getElement(i,ww);if(!jj.some((j,k)=>ww[k]>0&&T[j]!==I))continue;
  POS.getElement(i,v);const p=[0,0,0];for(let k=0;k<4;k++)if(ww[k]>0){const q=ap(T[jj[k]],v,1);for(let d=0;d<3;d++)p[d]+=q[d]*ww[k]}POS.setElement(i,p);
  if(NOR){NOR.getElement(i,nn);const m=[0,0,0];for(let k=0;k<4;k++)if(ww[k]>0){const q=ap(T[jj[k]],nn,0);for(let d=0;d<3;d++)m[d]+=q[d]*ww[k]}const l=Math.hypot(...m)||1;NOR.setElement(i,m.map(x=>x/l))}}}
async function prep(path,tag){
 const doc=await io.read(path),root=doc.getRoot();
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
 if(process.env.GRIP!=='0')gripPose(joints,prim,J,W,POS);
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
  col.set([r/255,sh,0,1],i*4)}
 prim.setAttribute('JOINTS_0',doc.createAccessor().setType('VEC4').setArray(nj));
 prim.setAttribute('WEIGHTS_0',doc.createAccessor().setType('VEC4').setArray(nw));
 prim.setAttribute('COLOR_0',doc.createAccessor().setType('VEC4').setArray(col));
 for(const s of prim.listSemantics())if(/TEXCOORD|COLOR_1/.test(s))prim.setAttribute(s,null);
 // new skin with only the kept joints; remove finger nodes
 for(const j of joints)if(!keep.includes(j))skin.removeJoint(j);
 skin.setInverseBindMatrices(newIbm);
 for(const j of joints)if(!keep.includes(j)){for(const c of j.listChildren())j.removeChild(c);j.dispose()}
 const mat=prim.getMaterial();mat.setName('body_'+tag).setBaseColorFactor([1,1,1,1]).setMetallicFactor(0).setRoughnessFactor(1);
 await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:+process.env.RATIO||.28,error:.004,lockBorder:false}),prune(),dedup());
 const p2=root.listMeshes()[0].listPrimitives()[0];console.log(tag,'joints',skin.listJoints().length,'tris',p2.getIndices().getCount()/3,'verts',p2.getAttribute('POSITION').getCount());
 root.listMeshes()[0].setName(tag);root.listNodes().find(n=>n.getMesh()).setName(tag);root.listScenes()[0].setName(tag);
 return doc}
const docs=[];for(const [i,p] of ins.entries())docs.push(await prep(p,['male','female'][i]));
// write each body as its own glb (simpler and safer than merging two skeletons into one file)
for(const [i,d] of docs.entries()){await io.write(outPath.replace('.glb','_'+['m','f'][i]+'.glb'),d)}
