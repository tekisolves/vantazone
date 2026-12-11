// TOON BAKE I/O (0.9.0). Two modes, used around tools/bake_toon.py:
//   node toon_io.mjs dump  in.glb  /tmp/x.json     -> positions, normals, colours, joints, weights, indices, joint names
//   node toon_io.mjs apply in.glb  /tmp/x.json  out.glb   <- writes back NORMAL and COLOR_0 (from bake_toon.py)
// Needs @gltf-transform (installed in /home/claude/tools; run from there or set NODE_PATH).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'fs';
const [mode, inp, js, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(inp);
const prims = doc.getRoot().listMeshes().flatMap(m => m.listPrimitives());
if (prims.length !== 1) throw new Error('expected one primitive, got ' + prims.length);
const p = prims[0];
if (mode === 'dump') {
  const skin = doc.getRoot().listSkins()[0];
  const a = k => Array.from(p.getAttribute(k).getArray());
  fs.writeFileSync(js, JSON.stringify({ pos: a('POSITION'), nrm: a('NORMAL'), col: a('COLOR_0'), jnt: a('JOINTS_0'), wgt: a('WEIGHTS_0'),
    idx: Array.from(p.getIndices().getArray()), joints: skin ? skin.listJoints().map(j => j.getName()) : [] }));
} else if (mode === 'apply') {
  const d = JSON.parse(fs.readFileSync(js, 'utf8'));
  p.getAttribute('NORMAL').setArray(new Float32Array(d.nrm));
  p.getAttribute('COLOR_0').setArray(new Float32Array(d.col));
  await io.write(out, doc);
} else throw new Error('mode: dump | apply');
