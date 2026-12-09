// Builds assets/anims.glb: only the animations the game uses, from the Universal Animation Library.
// Finger tracks dropped (the game's skeleton has no fingers), only the hips keep a position track, keys thinned.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {resample,prune,dedup,quantize} from '@gltf-transform/functions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inP, outP]=process.argv;
const KEEP=['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop','Crouch_Idle_Loop','Crouch_Fwd_Loop','Jump_Start','Jump_Loop','Jump_Land',
 'Death01','Hit_Chest','Hit_Head','Pistol_Idle_Loop','Pistol_Aim_Neutral','Pistol_Aim_Up','Pistol_Aim_Down','Pistol_Shoot','Pistol_Reload','Roll'];
const doc=await io.read(inP),root=doc.getRoot();
for(const a of root.listAnimations())if(!KEEP.includes(a.getName()))a.dispose();
const FINGER=/^(index|middle|pinky|ring|thumb)_|_leaf/;
for(const a of root.listAnimations())for(const c of a.listChannels()){const n=c.getTargetNode(),p=c.getTargetPath();
 if(!n||FINGER.test(n.getName())||p==='scale'||(p==='translation'&&n.getName()!=='pelvis')){const s=c.getSampler();c.dispose();s&&s.dispose()}}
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
