// Builds assets/world.glb: the Quaternius pieces Explore uses, turned into light game meshes.
//  - every piece becomes ONE mesh with ONE primitive (one draw call, or one instanced draw for many copies)
//  - textures are dropped: each material's colour is the average of its texture (texavg.json) times its base colour,
//    and the game's grit shader adds surface detail back by world position
//  - COLOR_0.a tags what a surface IS, so the game can light it by time of day:
//      1   = normal surface      .75 = glass      .5 = lit window (glows warm at night)      .25 = tech light (glows always)
//  - leaves keep their alpha-cutout cards (they'd be solid squares otherwise) with UVs moved into one 512px atlas
//    (leaves.png); some cards are dropped and the rest made bigger, which keeps the shape at a fraction of the cost
//  - interior walls/floors are dropped (the buildings are solid in the game) and every mesh is simplified to a budget
// Usage: node build_world.mjs out/world.glb      (paths to the unzipped packs are set in RAW below)
import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptSimplifier} from 'meshoptimizer';import fs from 'fs';
await MeshoptSimplifier.ready;
const RAW='/home/claude/raw/',CITY=RAW+'Downtown_City_MegaKit/Exports/glTF (Godot)/',NAT=RAW+'Stylized_Nature_MegaKit/glTF/',
 SCI=RAW+'Modular_SciFi_MegaKit/Modular SciFi MegaKit[Standard]/glTF/',CYB=RAW+'Platforms/Platforms/';
const AVG=JSON.parse(fs.readFileSync(new URL('./texavg.json',import.meta.url)));
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
// leaf atlas slots (see the python that makes leaves.png): [u0,v0] of each 0.5 x 0.5 slot; WHITE = a solid white texel
const SLOT={Leaves_NormalTree:[0,0],Leaves_Pine:[.5,0],Leaves_TwistedTree:[0,.5],Flowers:[.5,.5]},WHITE=[.992,.992];
// What to build. t = triangle budget. drop = materials to leave out. col = colour overrides (by material-name part).
// cards = fraction of leaf cards kept (they're scaled up to fill the gaps).
const B='MI_InteriorFloor|MI_InteriorWall|MI_Asphalt';
const L=[
 // CITY (Downtown City MegaKit): three whole buildings; the game recolours and mirrors them for variety
 {k:'bld_m',f:CITY+'Building_Medium_2_001.gltf',t:1e6,drop:B},{k:'bld_s',f:CITY+'Building_Small_1.gltf',t:1e6,drop:B},   // hero buildings: full detail (they can't be simplified cleanly)
 {k:'ac',f:CITY+'Prop_ACUnit.gltf',t:60},{k:'bollard',f:CITY+'Prop_Bollard.gltf',t:40},{k:'planter',f:CITY+'Prop_Planter_Single.gltf',t:120},
 // TECH ACCENTS (Cyberpunk kit + Modular Sci-Fi kit): street lights, roof antennas, a beacon terminal
 {k:'lamp',f:CYB+'Light_Street_1.gltf',t:220,col:{Light:'tech'}},{k:'lamp2',f:CYB+'Light_Street_2.gltf',t:260,col:{Light:'tech'}},
 {k:'antenna',f:CYB+'Antenna_1.gltf',t:88},{k:'acstack',f:CYB+'AC_Stacked.gltf',t:240},{k:'fence',f:CYB+'Fence.gltf',t:120},
 {k:'terminal',f:SCI+'Props/Prop_AccessPoint.gltf',t:300,col:{LightFade:'tech',Screen:'tech'}},
 {k:'column',f:SCI+'Columns/Column_Astra.gltf',t:143},{k:'floorlight',f:SCI+'Props/Prop_Light_Floor.gltf',t:100,col:{M_Light:'tech'}},
 // NATURE (Stylized Nature MegaKit): natural tones are set here, not taken from the stylised textures
 {k:'tree1',f:NAT+'CommonTree_1.gltf',t:900,cards:.42,sloppy:1},{k:'tree3',f:NAT+'CommonTree_3.gltf',t:800,cards:.45,sloppy:1},{k:'tree5',f:NAT+'CommonTree_5.gltf',t:800,cards:.45,sloppy:1},
 {k:'pine1',f:NAT+'Pine_1.gltf',t:700,cards:.6,sloppy:1},{k:'pine3',f:NAT+'Pine_3.gltf',t:800,cards:.55,sloppy:1},{k:'pine5',f:NAT+'Pine_5.gltf',t:800,cards:.55,sloppy:1},
 {k:'twisted',f:NAT+'TwistedTree_1.gltf',t:1500,cards:.5,sloppy:1},{k:'dead',f:NAT+'DeadTree_2.gltf',t:700,sloppy:1},
  // FAR versions (beyond ~30 m): a quarter of the leaf cards, made bigger, and a very simple trunk
 {k:'tree1_lo',f:NAT+'CommonTree_1.gltf',t:36,cards:0.06,sloppy:1},{k:'tree3_lo',f:NAT+'CommonTree_3.gltf',t:36,cards:0.065,sloppy:1},{k:'tree5_lo',f:NAT+'CommonTree_5.gltf',t:36,cards:0.065,sloppy:1},
 {k:'pine1_lo',f:NAT+'Pine_1.gltf',t:36,cards:0.12,sloppy:1},{k:'pine3_lo',f:NAT+'Pine_3.gltf',t:36,cards:0.13,sloppy:1},{k:'pine5_lo',f:NAT+'Pine_5.gltf',t:36,cards:0.1,sloppy:1},
 {k:'twisted_lo',f:NAT+'TwistedTree_1.gltf',t:36,cards:0.07,sloppy:1},
 {k:'bush',f:NAT+'Bush_Common.gltf',t:200,cards:.32},{k:'bushf',f:NAT+'Bush_Common_Flowers.gltf',t:240,cards:.3},
 {k:'rock1',f:NAT+'Rock_Medium_1.gltf',t:90,sloppy:1},{k:'rock2',f:NAT+'Rock_Medium_2.gltf',t:120,sloppy:1},{k:'rock3',f:NAT+'Rock_Medium_3.gltf',t:90,sloppy:1},
 {k:'fern',f:NAT+'Fern_1.gltf',t:120,cards:.6},{k:'flowers',f:NAT+'Flower_3_Group.gltf',t:160,cards:.35},
];
// colour of a material: override > averaged texture x base colour factor. Nature gets real-world tones.
const NATC={Bark_NormalTree:[.36,.29,.23],Bark_TwistedTree:[.33,.3,.29],Bark_DeadTree:[.42,.39,.35],Rocks:[.46,.45,.42],Mushrooms:[.78,.6,.32]};
function matColor(m){const n=m.getName(),bc=m.getBaseColorFactor();for(const k in NATC)if(n.startsWith(k))return NATC[k];
 const t=m.getBaseColorTexture(),a=t&&AVG[(t.getURI()||'').split('/').pop()];return a?a.map((v,i)=>v*bc[i]):bc.slice(0,3)}
const kind=(n,o)=>{for(const k in o.col||{})if(n.includes(k))return o.col[k];if(/FakeInterior/.test(n))return'win';if(/Glass/.test(n))return'glass';if(/^Leaves|^Flowers/.test(n))return'leaf';return'solid'};
const TAG={solid:1,glass:.75,win:.5,tech:.25};
const out=new Document();const buf=out.createBuffer();const scene=out.createScene();let total=0;
for(const o of L){const d=await io.read(o.f);
 const P=[],N=[],C=[],U=[],I=[];let hasLeaf=false;const leafTris=[];
 const add=(p,m,M)=>{const n=m.getName();if(o.drop&&new RegExp(o.drop).test(n))return;const kd=kind(n,o);
  const pos=p.getAttribute('POSITION'),nor=p.getAttribute('NORMAL'),uv=p.getAttribute('TEXCOORD_0'),ix=p.getIndices();
  const base=P.length/3,c=kd==='leaf'?[1,1,1]:kd==='tech'?[.62,.94,1]:kd==='win'?[1,.84,.6]:kd==='glass'?[.16,.2,.25]:matColor(m),slot=SLOT[n.replace(/_C$/,'')]||(n.startsWith('Leaves_Pine')?SLOT.Leaves_Pine:n.startsWith('Leaves_Twisted')?SLOT.Leaves_TwistedTree:n.startsWith('Leaves')?SLOT.Leaves_NormalTree:null);
  const v=[0,0,0],w=[0,0,0];
  for(let i=0;i<pos.getCount();i++){pos.getElement(i,v);applyM(M,v,w);P.push(...w);nor.getElement(i,v);applyN(M,v,w);N.push(...w);
   C.push(c[0],c[1],c[2],kd==='leaf'?0:TAG[kd]);   // leaves: alpha 0 = 'tint me with this tree's green'
   if(kd==='leaf'&&uv&&slot){const t=[0,0];uv.getElement(i,t);const fu=t[0]-Math.floor(t[0]),fv=t[1]-Math.floor(t[1]);U.push(slot[0]+Math.min(.998,Math.max(.002,fu))*.5,slot[1]+Math.min(.998,Math.max(.002,fv))*.5)}else U.push(...WHITE)}
  if(kd==='leaf')hasLeaf=true;
  const cnt=ix?ix.getCount():pos.getCount();for(let i=0;i<cnt;i+=3){const a=base+(ix?ix.getScalar(i):i),b=base+(ix?ix.getScalar(i+1):i+1),cc=base+(ix?ix.getScalar(i+2):i+2);
   if(kd==='leaf')leafTris.push(a,b,cc);else I.push(a,b,cc)}};
 // walk the scene with world matrices, so multi-node pieces keep their layout
 for(const s of d.getRoot().listScenes())s.traverse(nd=>{const me=nd.getMesh();if(!me)return;const M=nd.getWorldMatrix();for(const p of me.listPrimitives())add(p,p.getMaterial()||{getName:()=>'',getBaseColorFactor:()=>[.6,.6,.6,1],getBaseColorTexture:()=>null},M)});
 // LEAF CARDS: group triangles into cards (shared vertices), keep a fraction, grow the kept ones to fill the gaps
 let leafI=[];if(leafTris.length){const par=new Int32Array(P.length/3).map((_,i)=>i),f=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x};
  for(let i=0;i<leafTris.length;i+=3){par[f(leafTris[i+1])]=f(leafTris[i]);par[f(leafTris[i+2])]=f(leafTris[i])}
  const keep=o.cards??1,grow=1/Math.sqrt(keep)*.92,seen=new Map(),done=new Set();let h=7;
  for(let i=0;i<leafTris.length;i+=3){const r=f(leafTris[i]);if(!seen.has(r)){h=(h*16807)%2147483647;seen.set(r,h/2147483647<keep)}if(seen.get(r))leafI.push(leafTris[i],leafTris[i+1],leafTris[i+2])}
  if(grow>1.01){const cen=new Map();for(const vi of leafI){const r=f(vi);if(!cen.has(r))cen.set(r,[0,0,0,0]);const c=cen.get(r);if(done.has(vi))continue;done.add(vi);c[0]+=P[vi*3];c[1]+=P[vi*3+1];c[2]+=P[vi*3+2];c[3]++}
   for(const vi of done){const c=cen.get(f(vi));for(let k=0;k<3;k++)P[vi*3+k]=c[k]/c[3]+(P[vi*3+k]-c[k]/c[3])*grow}}}
 // SIMPLIFY the solid part to the budget (leaf cards are already thinned)
 const solidT=Math.max(12,o.t-leafI.length/3);
 let si=new Uint32Array(I),simp=false;if(I.length/3>solidT){simp=true;const pos=new Float32Array(P);
  // weld by POSITION only (these pieces are built from many loose parts; unwelded, every edge is a border the simplifier
  // can't touch). Colour comes from whichever vertex survives at each spot, which only blurs material seams slightly.
  const key=new Map(),remap=new Uint32Array(P.length/3);for(let i=0;i<remap.length;i++){const k=P[i*3].toFixed(3)+','+P[i*3+1].toFixed(3)+','+P[i*3+2].toFixed(3);if(!key.has(k))key.set(k,i);remap[i]=key.get(k)}
  const wi=si.map(x=>remap[x]);let[r]=MeshoptSimplifier.simplify(wi,pos,3,Math.floor(solidT)*3,.04,[]);
  if(r.length/3>solidT*1.25)[r]=MeshoptSimplifier.simplify(wi,pos,3,Math.floor(solidT)*3,.12,[]);
  if(r.length/3>solidT*1.25)[r]=MeshoptSimplifier.simplify(wi,pos,3,Math.floor(solidT)*3,.3,[]);
  if(r.length/3>solidT*1.25&&o.sloppy)r=MeshoptSimplifier.simplifySloppy(wi,pos,3,null,Math.floor(solidT)*3,.08)[0];   // bark and rock: grid-based (fine for organic shapes, not for buildings)
  si=r}
 const allI=[...si,...leafI];
 // compact: keep only used vertices
 const map=new Map(),p2=[],n2=[],c2=[],u2=[],i2=[];for(const x of allI){if(!map.has(x)){map.set(x,p2.length/3);p2.push(P[x*3],P[x*3+1],P[x*3+2]);n2.push(N[x*3],N[x*3+1],N[x*3+2]);c2.push(...C.slice(x*4,x*4+4));u2.push(U[x*2],U[x*2+1])}i2.push(map.get(x))}
 // drop anything under the ground plane offset? no: pieces are authored with their base at y=0
 // HARD SURFACES (no leaves): flat shading. Each triangle gets its own face normal, so welded/simplified corners stay crisp.
 let P3=p2,N3=n2,C3=c2,U3=u2,I3=i2;if(!hasLeaf&&simp){P3=[];N3=[];C3=[];U3=[];I3=[];
  for(let t=0;t<i2.length;t+=3){const v=[i2[t],i2[t+1],i2[t+2]],q=v.map(j=>[p2[j*3],p2[j*3+1],p2[j*3+2]]);
   const e1=[q[1][0]-q[0][0],q[1][1]-q[0][1],q[1][2]-q[0][2]],e2=[q[2][0]-q[0][0],q[2][1]-q[0][1],q[2][2]-q[0][2]];
   let nx=e1[1]*e2[2]-e1[2]*e2[1],ny=e1[2]*e2[0]-e1[0]*e2[2],nz=e1[0]*e2[1]-e1[1]*e2[0];const l=Math.hypot(nx,ny,nz);if(l<1e-9)continue;nx/=l;ny/=l;nz/=l;
   // keep the authored facing: flip if it disagrees with the original vertex normals
   const on=[0,1,2].reduce((s,k)=>s+n2[v[k]*3]*nx+n2[v[k]*3+1]*ny+n2[v[k]*3+2]*nz,0);if(on<0){nx=-nx;ny=-ny;nz=-nz;const tmp=q[1];q[1]=q[2];q[2]=tmp;const tv=v[1];v[1]=v[2];v[2]=tv}
   for(let k=0;k<3;k++){I3.push(P3.length/3);P3.push(...q[k]);N3.push(nx,ny,nz);C3.push(...c2.slice(v[k]*4,v[k]*4+4));U3.push(u2[v[k]*2],u2[v[k]*2+1])}}}
 const prim=out.createPrimitive()
  .setAttribute('POSITION',out.createAccessor().setType('VEC3').setArray(new Float32Array(P3)).setBuffer(buf))
  .setAttribute('NORMAL',out.createAccessor().setType('VEC3').setArray(new Int8Array(N3.map(x=>Math.round((x||0)*127)))).setNormalized(true).setBuffer(buf))
  .setAttribute('COLOR_0',out.createAccessor().setType('VEC4').setArray(new Uint8Array(C3.map(x=>Math.round(Math.min(1,Math.max(0,x))*255)))).setNormalized(true).setBuffer(buf))
  .setIndices(out.createAccessor().setType('SCALAR').setArray(P3.length/3>65535?new Uint32Array(I3):new Uint16Array(I3)).setBuffer(buf));
 if(hasLeaf)prim.setAttribute('TEXCOORD_0',out.createAccessor().setType('VEC2').setArray(new Uint16Array(U3.map(x=>Math.round(x*65535)))).setNormalized(true).setBuffer(buf));
 const mesh=out.createMesh(o.k).addPrimitive(prim);scene.addChild(out.createNode(o.k).setMesh(mesh));
 total+=i2.length/3;console.log(o.k.padEnd(10),String(i2.length/3).padStart(5),'tris',(leafI.length/3)+' leaf',(p2.length/3)+' verts')}
await io.write(process.argv[2]||'out/world.glb',out);console.log('total tris',total,'bytes',fs.statSync(process.argv[2]||'out/world.glb').size);
function applyM(m,v,o){const[x,y,z]=v;o[0]=m[0]*x+m[4]*y+m[8]*z+m[12];o[1]=m[1]*x+m[5]*y+m[9]*z+m[13];o[2]=m[2]*x+m[6]*y+m[10]*z+m[14]}
function applyN(m,v,o){const[x,y,z]=v;let a=m[0]*x+m[4]*y+m[8]*z,b=m[1]*x+m[5]*y+m[9]*z,c=m[2]*x+m[6]*y+m[10]*z,l=Math.hypot(a,b,c)||1;o[0]=a/l;o[1]=b/l;o[2]=c/l}
