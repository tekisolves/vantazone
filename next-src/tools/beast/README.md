# Skree: how he is made
Base model: "Griffin" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0. **The credit must be in the game wherever he is.**

| I want to change... | File |
|---|---|
| his shape, colours, feathers, ruff, harness, seals | `sculpt.py` (one numbered section for each) |
| how his feathers and fur are inked | `INKED` in `src/world/skree.js` |
| how bright his power is, how it breathes | `GLOW` in `src/world/skree.js` |
| how long she is | `BACK`, `TAIL` in `longer.mjs` |
| his size | `SKREE.scale` in `src/world/skree.js` |

Rebuild (from `next-src`):
```
npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4
pip install numpy scipy scikit-image trimesh embreex rtree fast-simplification
node tools/beast/dump.mjs tools/beast/griffin.raw.glb /tmp/raw.json
python3 tools/beast/sculpt.py /tmp/raw.json /tmp/skree.json
node tools/beast/build.mjs tools/beast/griffin.raw.glb /tmp/skree.json tools/beast/skree.short.glb
node tools/beast/longer.mjs tools/beast/skree.short.glb public/skree.glb
npm run build
```
Look at him: `next/?skree` (the showcase, `src/skreeShow.js`), or build the one-file version in `card/`. How he moves: `src/world/mount/ (start with its README)`. His fire: `src/world/skreeAura.js`.
