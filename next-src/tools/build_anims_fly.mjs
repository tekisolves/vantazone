// (0.85) FLIGHT CLIPS -> public/anims_fly.glb. Takes the CC0 human flight clips of Mesh2Motion (same bone names as our rig, meshopt
// packed) and the retargeted Mixamo 'Flying' (tools/retarget_mixamo.mjs), and writes one small, plain GLB (no decoder needed):
//  - only the bones our hero has (fingers are the game's own, world/hands.js), 'head' -> 'Head'
//  - hips held at standing height in every flying clip, so one pose melts into the next without the body hopping up or down
//  - the landing clip starts the moment his feet touch (the game does the falling)
//  - rotations kept on one side of the sphere (blending q and -q cancels: see build_anims_x.mjs 0.28)
// usage: node tools/build_anims_fly.mjs <hero.glb> <folder of mesh2motion clips> <retargeted flying.glb> <out.glb>
//   needs: @gltf-transform/core extensions functions, meshoptimizer
import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { resample, dedup, prune } from '@gltf-transform/functions'; import { MeshoptDecoder } from 'meshoptimizer';
const [, , heroP, dir, flyP, outP] = process.argv; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const CLIPS = { 'flying-forward-super': 'Fly_Super', 'flying-forward': 'Fly_Dart', 'levitate-entrance': 'Fly_Power', 'levitate-idle': 'Fly_Hover', 'land-three-point': 'Fly_Land' };
const hero = await io.read(heroP), joints = hero.getRoot().listSkins()[0].listJoints(), rest = Object.fromEntries(joints.map(j => [j.getName(), j])), par = {};
for (const j of joints) for (const c of j.listChildren()) par[c.getName()] = j.getName();
const out = new Document(), buf = out.createBuffer(), scene = out.createScene(), N = {};
for (const j of joints) N[j.getName()] = out.createNode(j.getName()).setTranslation(j.getTranslation()).setRotation(j.getRotation());
for (const n in N) par[n] ? N[par[n]].addChild(N[n]) : scene.addChild(N[n]);
const up = rest.pelvis.getTranslation(), src = [];
for (const [f, n] of Object.entries(CLIPS)) src.push([n, await io.read(`${dir}/human_animations_${f}.glb`)]);
{ const d = await io.read(flyP); src.push(['Fly_Cruise', d]); }
for (const [name, d] of src) {
  const a = d.getRoot().listAnimations()[0], A = out.createAnimation(name); let t0 = 0, end = 0;
  const pel = a.listChannels().find(c => c.getTargetNode()?.getName() === 'pelvis' && c.getTargetPath() === 'translation').getSampler(), pT = pel.getInput(), pV = pel.getOutput();
  if (name === 'Fly_Land') for (let i = 0; i < pT.getCount(); i++) if (pV.getElement(i, [])[2] < 1.0) { t0 = pT.getElement(i, [])[0]; break; }   // feet down: the game did the falling
  let mean = [0, 0, 0]; for (let i = 0; i < pV.getCount(); i++) pV.getElement(i, []).forEach((x, k) => mean[k] += x / pV.getCount());
  for (const c of a.listChannels()) {
    let b = c.getTargetNode()?.getName(); if (b === 'head') b = 'Head'; const p = c.getTargetPath(); if (!N[b] || p === 'scale' || p === 'translation' && b !== 'pelvis') continue;
    const s = c.getSampler(), T = s.getInput(), V = s.getOutput(), ts = [], vs = []; let prev = rest[b].getRotation();
    for (let i = 0; i < T.getCount(); i++) { const t = T.getElement(i, [])[0]; if (t < t0 - 1e-4) continue; let v = V.getElement(i, []);
      if (p === 'rotation') { if (v.reduce((q, x, k) => q + x * prev[k], 0) < 0) v = v.map(x => -x); prev = v; }
      else v = name === 'Fly_Land' ? [0, up[1], v[2] + .03] : v.map((x, k) => up[k] + (x - mean[k]));
      ts.push(t - t0); vs.push(...v); end = Math.max(end, t - t0); }
    if (!ts.length) continue;
    const sm = out.createAnimationSampler().setInput(out.createAccessor().setType('SCALAR').setArray(new Float32Array(ts)).setBuffer(buf)).setOutput(out.createAccessor().setType(p === 'rotation' ? 'VEC4' : 'VEC3').setArray(new Float32Array(vs)).setBuffer(buf));
    A.addSampler(sm).addChannel(out.createAnimationChannel().setTargetNode(N[b]).setTargetPath(p).setSampler(sm)); }
  console.log(name, end.toFixed(2) + 's'); }
await out.transform(resample(), dedup(), prune({ keepLeaves: true })); await io.write(outP, out);
