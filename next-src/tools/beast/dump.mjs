// Step 1 of building Skree: opens griffin.raw.glb and writes its shape, bones and weights as plain numbers for sculpt.py
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import fs from 'fs';
const [, , inp, out] = process.argv, d = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(inp), r = d.getRoot(), skin = r.listSkins()[0], prims = {};
for (const p of r.listMeshes()[0].listPrimitives()) { const g = n => { const a = p.getAttribute(n); if (!a) return null; const o = []; for (let i = 0; i < a.getCount(); i++) o.push(a.getElement(i, [])); return o; };
  prims[p.getMaterial().getName()] = { P: g('POSITION'), J: g('JOINTS_0'), W: g('WEIGHTS_0'), C: g('COLOR_0'), UV: g('TEXCOORD_0'), I: [...p.getIndices().getArray()] }; }
fs.writeFileSync(out, JSON.stringify({ prims, bones: skin.listJoints().map(j => ({ name: j.getName(), at: j.getWorldTranslation() })) }));
