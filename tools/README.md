# Asset build tools

Turn the free Quaternius packs into the light files the game loads. Needs Node 18+.

```
npm i @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4 meshoptimizer
# bodies: (strip textures from the .gltf first; the game colours characters itself)
node build_char.mjs out/char.glb Superhero_Male_FullBody.gltf Superhero_Female_FullBody.gltf            # ~3.5k triangles -> char_m/f.glb
RATIO=.16 node build_char.mjs out/char_lo.glb Superhero_Male_FullBody.gltf Superhero_Female_FullBody.gltf # ~2k triangles  -> char_lo_m/f.glb (enemies)
# animations:
node build_anims.mjs UAL1_Standard.glb out/anims.glb
```

What they do:
- **build_char.mjs:** keeps only the body mesh, folds the finger bones into the hands (65 to 23 bones), writes a
  region number per vertex (skin, shirt, pants, vest, gloves, boots, accent, gear) into COLOR_0, and simplifies the mesh.
- **build_anims.mjs:** keeps the 19 clips the game uses, drops finger, scale and most position tracks, and thins
  the keyframes (7.6 MB to about 200 KB).

To add a clip, add its name to `KEEP` in build_anims.mjs and use it in section 6b of index.html.
