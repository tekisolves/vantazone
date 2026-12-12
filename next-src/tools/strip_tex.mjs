// (NEXT 0.15) makes the Kenney pistol self-contained: drops its external texture (the game paints it in code)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
const [, , IN, OUT] = process.argv; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(IN); for (const t of doc.getRoot().listTextures()) t.dispose();
await doc.transform(prune()); await io.write(OUT, doc); console.log('ok');
