#!/bin/sh
# Packs Quaternius' Stylized Nature MegaKit (CC0, Standard/free) for Explore: two files from the same pieces,
#   nature.glb    near version: meshes thinned to 50 %
#   (far trees use the first build's light trees in ../assets/world.glb: the leaf cards here don't thin down)
# textures 512 px WebP (leaf cards are small on screen). usage: tools/build_nature.sh <kit>/glTF public
set -e
SRC="$1"; OUT="$2"; TMP=$(mktemp -d)
PIECES="CommonTree_1 CommonTree_2 CommonTree_3 CommonTree_4 CommonTree_5 Pine_1 Pine_2 Pine_3 Pine_4 Pine_5 TwistedTree_1 TwistedTree_2
 TwistedTree_3 DeadTree_1 DeadTree_2 Bush_Common Bush_Common_Flowers Rock_Medium_1 Rock_Medium_2 Rock_Medium_3 Fern_1 Plant_1
 Grass_Common_Tall Grass_Wispy_Short Flower_3_Group Flower_4_Group Pebble_Round_1"
FILES=""; for p in $PIECES; do FILES="$FILES $SRC/$p.gltf"; done
npx gltf-transform merge $FILES "$TMP/m.glb" --merge-scenes
npx gltf-transform dedup "$TMP/m.glb" "$TMP/d.glb"
npx gltf-transform weld "$TMP/d.glb" "$TMP/w.glb"
npx gltf-transform resize "$TMP/w.glb" "$TMP/r.glb" --width 512 --height 512
npx gltf-transform webp "$TMP/r.glb" "$TMP/p.glb" --quality 80
npx gltf-transform simplify "$TMP/p.glb" "$TMP/s1.glb" --ratio 0.5 --error 0.004
npx gltf-transform prune "$TMP/s1.glb" "$OUT/nature.glb"
rm -rf "$TMP"; ls -la "$OUT"/nature.glb
# 0.10: then bleed leaf colour into the see-through pixels (fixes dark speckled leaf edges):
#   (from a folder with @gltf-transform/core + sharp) node tools/bleed_leaves.mjs public/nature.glb public/nature.glb
