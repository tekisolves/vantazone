#!/bin/sh
# Packs the pieces of Quaternius' Downtown City MegaKit (CC0, Standard/free version) that the game uses into ONE file,
# phone-sized: building meshes thinned with meshoptimizer (shape kept), textures resized to 1024 px and saved as WebP.
#   usage: tools/build_city.sh "<kit>/Exports/glTF (Godot)" public/city.glb
# needs: npx @gltf-transform/cli (and sharp for WebP)
set -e
SRC="$1"; OUT="$2"; TMP=$(mktemp -d)
PIECES="Building_Large_2 Building_Medium_2_001 Building_Small_1 Street_4Lane Street_4WayIntersection Street_TIntersection
 Sidewalk_Straight_3m Sidewalk_Corner_Round_3m Sidewalk_Planter Prop_Bollard Prop_Planter_Single Prop_ACUnit Prop_Drain
 Prop_ManholeCover Decal_Crosswalk Decal_Stop Decal_ArrowStraight Floor_4x4 Entrance_Concrete_2x2"
FILES=""; for p in $PIECES; do FILES="$FILES $SRC/$p.gltf"; done
npx gltf-transform merge $FILES "$TMP/m.glb" --merge-scenes
npx gltf-transform dedup "$TMP/m.glb" "$TMP/d.glb"
npx gltf-transform weld "$TMP/d.glb" "$TMP/w.glb"
npx gltf-transform simplify "$TMP/w.glb" "$TMP/s.glb" --ratio 0.4 --error 0.002
npx gltf-transform resize "$TMP/s.glb" "$TMP/r.glb" --width 1024 --height 1024
npx gltf-transform webp "$TMP/r.glb" "$TMP/p.glb" --quality 82
npx gltf-transform prune "$TMP/p.glb" "$OUT"
rm -rf "$TMP"; ls -la "$OUT"
