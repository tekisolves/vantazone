// (NEXT 0.14) Builds next-src/public/anims_x.glb: the EXTRA clips NEXT uses on top of ../assets/anims.glb (which the first build shares, so it stays untouched), from the Universal Animation Library.
// Finger tracks dropped (the game's skeleton has no fingers), only the hips keep a position track, keys thinned.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {resample,prune,dedup,quantize} from '@gltf-transform/functions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inP, outP]=process.argv;
const KEEP=process.env.KEEP?process.env.KEEP.split(','):['Fixing_Kneeling','Spell_Simple_Enter','Spell_Simple_Shoot','Spell_Simple_Exit','Punch_Cross','Punch_Jab'];
const doc=await io.read(inP),root=doc.getRoot();
for(const a of root.listAnimations())if(!KEEP.includes(a.getName()))a.dispose();
const FINGER=/^(index|middle|pinky|ring|thumb)_|_leaf/;
for(const a of root.listAnimations())for(const c of a.listChannels()){const n=c.getTargetNode(),p=c.getTargetPath();
 if(!n||FINGER.test(n.getName())||p==='scale'||(p==='translation'&&n.getName()!=='pelvis')){const s=c.getSampler();c.dispose();s&&s.dispose()}}
// 0.28 QUATERNION HEMISPHERE: q and -q are the same rotation, but blending two clips adds them up weighted. Keys on the
// opposite side from the rest pose (Universal Animation Library 2 has many) cancel instead of blend: a 10% blend
// threw the legs into the wrong pose. Every rotation key is flipped onto the rest pose's side, as the old clips are.
for(const a of root.listAnimations())for(const c of a.listChannels()){if(c.getTargetPath()!=='rotation')continue;const n=c.getTargetNode(),r=n.getRotation(),o=c.getSampler().getOutput(),v=[0,0,0,0];
 let prev=r;for(let i=0;i<o.getCount();i++){o.getElement(i,v);if(v[0]*prev[0]+v[1]*prev[1]+v[2]*prev[2]+v[3]*prev[3]<0){for(let k=0;k<4;k++)v[k]=-v[k];o.setElement(i,v);}prev=i===0?r:[...v];
  if(i===0&&v[0]*r[0]+v[1]*r[1]+v[2]*r[2]+v[3]*r[3]<0){for(let k=0;k<4;k++)v[k]=-v[k];o.setElement(i,v);}}}
// no meshes needed: the animations bind to the character's bones by name
for(const n of root.listNodes()){if(n.getMesh())n.setMesh(null);if(n.getSkin())n.setSkin(null)}
for(const m of root.listMeshes())m.dispose();for(const s of root.listSkins())s.dispose();for(const t of root.listTextures())t.dispose();for(const m of root.listMaterials())m.dispose();
await doc.transform(resample({tolerance:2e-3}));
const used=new Set();for(const a of root.listAnimations())for(const s of a.listSamplers()){used.add(s.getInput());used.add(s.getOutput())}
for(const acc of root.listAccessors())if(!used.has(acc))acc.dispose();     // orphans left behind by the removed meshes and tracks
await doc.transform(prune({keepLeaves:true}),dedup());
let keys=0;for(const a of root.listAnimations())for(const s of a.listSamplers())keys+=s.getInput().getCount();
console.log('clips',root.listAnimations().map(a=>a.getName()).join(','),'keys',keys);
await io.write(outP,doc);
