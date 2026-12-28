// Step 3 of building Skree: puts the new shape (skree.json) on the base model's skeleton and animations, and writes public/skree.glb
//   node tools/beast/build.mjs griffin.raw.glb skree.json public/skree.glb        (needs: npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { prune, dedup, resample } from '@gltf-transform/functions'; import fs from 'fs';
const [, , base, shape, out] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(base), r = d.getRoot(), S = JSON.parse(fs.readFileSync(shape)), buf = r.listBuffers()[0], skin = r.listSkins()[0];
// the quills: new bones for the long feathers (sculpt.py), hung on the wing bones
for (const q of S.quills) { const j = d.createNode(q.name); skin.listJoints().find(b => b.getName() === q.parent).addChild(j); skin.addJoint(j); }
const joints = skin.listJoints();
// the bones move to their new places. The clips only TURN bones, so every animation still works on the new body
const at = Object.fromEntries(S.bones.map(b => [b.name, b.at])), parent = new Map(); for (const j of joints) for (const c of j.listChildren()) parent.set(c, j);
for (const j of joints) { const p = parent.get(j), a = at[j.getName()], b = p ? at[p.getName()] : [0, 0, 0]; j.setTranslation(a.map((v, i) => v - b[i])); }
const ibm = new Float32Array(joints.length * 16); joints.forEach((j, i) => { const a = at[j.getName()]; ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -a[0], -a[1], -a[2], 1], i * 16); });
skin.setInverseBindMatrices(d.createAccessor('ibm').setType('MAT4').setArray(ibm).setBuffer(buf));
// THE TAIL: his is heavier than the old one and some moves swept it through the floor. For each move: find the smallest upward tilt that keeps it clear
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turn = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const chain = ['Root', 'Hips', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6'].map(n => joints.find(j => j.getName() === n)), SHARE = { Tail1: .5, Tail2: .3, Tail3: .2 }, tilt = (n, a) => [Math.sin(a * SHARE[n] / 2), 0, 0, Math.cos(a * SHARE[n] / 2)];
for (const clip of r.listAnimations()) {
  const key = (j, path, k) => { const c = clip.listChannels().find(c => c.getTargetNode() === j && c.getTargetPath() === path); if (!c) return null; const o = c.getSampler().getOutput(), n = o.getCount(); return o.getElement(Math.round(k * (n - 1)), []); };
  const lowest = a => { let low = 9; for (let i = 0; i <= 24; i++) { let q = [0, 0, 0, 1], p = [0, 0, 0]; for (const j of chain) { const at = key(j, 'translation', i / 24) || j.getTranslation(), d = turn(q, at); p = p.map((v, m) => v + d[m]); let l = key(j, 'rotation', i / 24) || [0, 0, 0, 1]; if (SHARE[j.getName()]) l = mul(tilt(j.getName(), a), l); q = mul(q, l); if (/Tail[3-6]/.test(j.getName())) low = Math.min(low, p[1]); } const tip = turn(q, [0, -.03, -.42]); low = Math.min(low, p[1] + tip[1]); } return low; };
  let a = 0; while (a < 2 && lowest(a) < .10) a += .03; if (!a) continue; console.log('tail', clip.getName(), 'was', lowest(0).toFixed(2), 'tilted', a.toFixed(2), 'now', lowest(a).toFixed(2));
  for (const c of clip.listChannels()) { const n = c.getTargetNode()?.getName(); if (!SHARE[n] || c.getTargetPath() !== 'rotation') continue; const sm = c.getSampler(), o = sm.getOutput().clone(); for (let i = 0; i < o.getCount(); i++) o.setElement(i, mul(tilt(n, a), o.getElement(i, []))); sm.setOutput(o); }
}
const node = r.listNodes().find(n => n.getMesh()), acc = (t, a) => d.createAccessor().setType(t).setArray(a).setBuffer(buf), q = (a, C, k) => { const o = new C(a.length); a.forEach((v, i) => o[i] = Math.round(Math.max(0, Math.min(1, v)) * k)); return o; };
const mesh = d.createMesh('skree');
for (const [name, G] of [['skree_hide', S.hide], ['skree_glow', S.glow], ['skree_armour', S.armour], ['skree_armourglow', S.armourGlow]]) {
  const W = q(G.W, Uint8Array, 255); for (let i = 0; i < W.length; i += 4) W[i] += 255 - W[i] - W[i + 1] - W[i + 2] - W[i + 3];   // weights must add up to exactly 1
  const p = d.createPrimitive().setIndices(acc('SCALAR', new Uint16Array(G.I))).setMaterial(d.createMaterial(name).setRoughnessFactor({ skree_hide: .9, skree_glow: .4, skree_armour: .8, skree_armourglow: .3 }[name])).setAttribute('POSITION', acc('VEC3', new Float32Array(G.P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(G.N)))
    .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(G.J))).setAttribute('WEIGHTS_0', acc('VEC4', W).setNormalized(true)).setAttribute('COLOR_0', acc('VEC4', q(G.C, Uint16Array, 65535)).setNormalized(true));
  if (G.L) p.setAttribute('TANGENT', acc('VEC4', new Float32Array(G.L))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(G.UV)));   // TANGENT carries the light normal and what the surface is (world/skree.js unpacks it)
  mesh.addPrimitive(p);
}
node.setMesh(mesh); node.setName('skree'); node.setExtras({ plates: S.plates, quills: S.quills });   // how each armour plate folds (world/mount/Armour.js)
for (const [n, bone, at] of S.marks) joints.find(j => j.getName() === bone).addChild(d.createNode(n).setTranslation(at));   // empty points: where the rider sits, his pegs, the rein rings, the wing tips
 r.getAsset().copyright = '"Griffin" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0. Changed for VANTA ZONE: reshaped body, new head, wings, ruff, harness and colours.';
await d.transform(resample(), dedup(), prune({ keepAttributes: true, keepLeaves: true })); await io.write(out, d); console.log(out, (fs.statSync(out).size / 1024 | 0) + ' KB');
