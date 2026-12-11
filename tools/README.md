# Asset build tools

Turn the free Quaternius packs into the light files the game loads. Needs Node 18+.

```
npm i @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4 meshoptimizer
# bodies: (strip textures from the .gltf first; the game colours characters itself)
node build_char.mjs out/char.glb Superhero_Male_FullBody.gltf Superhero_Female_FullBody.gltf            # ~4.6k triangles (hands kept at 60%) -> char_m/f.glb; prints GRIP_m/f for index.html
RATIO=.138 node build_char.mjs out/char_lo.glb Superhero_Male_FullBody.gltf Superhero_Female_FullBody.gltf # ~2k triangles  -> char_lo_m/f.glb (enemies)
# animations:
node build_anims.mjs UAL1_Standard.glb out/anims.glb
```

What they do:
- **build_char.mjs:** keeps only the body mesh, folds the finger bones into the hands (65 to 23 bones), writes a
  region number per vertex (skin, shirt, pants, vest, gloves, boots, accent, gear) into COLOR_0, and simplifies the mesh.
- **build_anims.mjs:** keeps the 19 clips the game uses, drops finger, scale and most position tracks, and thins
  the keyframes (7.6 MB to about 200 KB).

To add a clip, add its name to `KEEP` in build_anims.mjs and use it in section 6b of index.html.

## 2.0: the Explore world kit
```
# unzip the Quaternius packs (Downtown City, Stylized Nature, Modular SciFi, Cyberpunk Game Kit) into the RAW folder set at the top
node build_world.mjs out/world.glb      # -> assets/world.glb (~2.6 MB, ~60k triangles across ~40 pieces)
```
- **Pieces:** one mesh per piece, no textures. Each material's colour is its texture's average (texavg.json).
- **COLOR_0.a tags each surface:** plain / glass / lit window / tech light / leaf.
- **Leaves:** cards thinned and grown, with UVs packed into leaves.png (a 512px atlas of the white leaf masks, tinted in game). Far tree versions (`*_lo`) keep about a quarter of the cards.
- **Simplifying:** pieces are simplified to a budget (organic ones with meshopt's sloppy pass).
- **Buildings:** the landmark buildings stay full detail, because their trim can't be simplified cleanly.
- **Explore code:** `explore_src.js` is a readable copy of section 5b of index.html (the Explore world).

## Outfit (2.9)

```
pip install trimesh rtree fast_simplification scipy numpy pillow --break-system-packages
# clothes: unzip the MakeHuman packs (suits02, pants01, shoes01/03, equipment03, hats04, masks01) into <clothes>/clothes/...
# MakeHuman base mesh + skeleton: git clone --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman
#   then: git sparse-checkout set makehuman/data/3dobjs makehuman/data/rigs
# 2.10: OUTSET=street (default in the game) or OUTSET=tactical; street also needs shirts02 + shoes02 (sweater, sneakers)
OUTSET=street python3 tools/fit_outfit.py <clothes>/clothes <makehuman>/makehuman/data Superhero_Male_FullBody.gltf   m tools/outfit/outfit_m.json
OUTSET=street python3 tools/fit_outfit.py <clothes>/clothes <makehuman>/makehuman/data Superhero_Female_FullBody.gltf f tools/outfit/outfit_f.json
OUTFIT=tools/outfit node tools/build_char.mjs assets/char.glb Superhero_Male_FullBody.gltf Superhero_Female_FullBody.gltf
```
The fitted outfits are committed (tools/outfit/*.json), so rebuilding the hero only needs the last line.
The low-detail enemy bodies are built without OUTFIT (`RATIO=.138`).
