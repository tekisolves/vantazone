# tools/cloth: how the clothes are made (0.42, 0.43)

Same recipe as Marvelous Designer -> low poly -> baked maps, as code. Runs offline; the game only loads the result.

    gcc -O3 -march=native -ffast-math -shared -fPIC -o /home/claude/gunwork/sim.so sim.c -lm
    python3 body.py      # 0a his body out of hero_tee.glb            python3 shades.py   # 0b his glasses (server on :8765)
    python3 drape.py     # 1  cut the garments, drape them (about 20 s). Or only some: drape.py tee vest
    python3 hair.py      # 2  fade + dreads
    python3 finish.py    # 3  simplify, hems, lining, skin weights, straps and pouches, paint, pictures (about 70 s)
    python3 view.py trousers+tee+vest       # look at raw drapes
    cd ../.. && npx vite build

needs: numpy scipy scikit-image opencv-python libigl pyvista pymeshlab xatlas trimesh embreex pygltflib (pymeshlab: apt libopengl0)

0.43: what's packed now is trousers (cargo), suit, tee, vest, plus the gear made in finish.py (belt, hip, drop, cuirass, pauldrons,
helmet, forearms, focus, greaves). The 0.42 jacket, harness, hood, gaiters and pads are still in the code, not in the file. hair.py's
scalp only places the dreads' roots: the fade itself is painted by `src/style/toon.js` (FADE). Every piece also carries a light version
(`lod()`, `lo` in the glb). City: `tools/ink_edges.py` (pen strokes), `tools/city_lo.py` (phones' lighter city).

0.44: new: `coat` (long, split, lined), `kama` (half-skirt), `cinch` (belt over the coat), `gloves` (folded cuffs), runners in `shoes()`. Round thick hems on everything
lined, fewer and fatter folds (FAT). Retired from the file (code still here, list RETIRED in finish.py): tee, vest, wraps, wristwrap, bracer, sash, hip.
Below the waist the coat and the kama hang on the strings in `src/world/coat.js`: if you change their cut, change A, B and ROWS there too.

## Add a new piece
1. Cloth (shirt, coat, skirt): a function in `drape.py` (a shell round the body, where it is cut open, where it is held, how
   much bigger the fabric is than the shell). Strap, pouch, wrap, plate: `band()`, `box()` / `pouch()`, `solid()` in `finish.py`.
   `over=('trousers',)` puts it ON that cloth, so it never floats.
2. `garment(...)` or `add(...)` in finish.py: which skin weights. Rule: a layer moves with the layer under it.
3. Trim (piping, stripes, marks): `trims()` in finish.py.
4. One line in `src/world/looks.js` ITEMS (slot, layer, colour zones). Then anyone can wear it: `hero.wear({ outer: { item: 'x' } })`.
Shadows between layers, hiding what is covered and tucking under are worked out in the game for any combination (`wardrobe.js`).

## Where the methods come from
- Cloth: XPBD (Macklin 2016) with many small steps ("Small Steps in Physics Simulation", 2019)
- Skin weights: Abdrashitov et al., "Robust Skin Weights Transfer via Weight Inpainting" (Epic Games, SIGGRAPH Asia 2023)
- Merging a whole outfit into one mesh: Epic's docs, "Working with Modular Characters"
- Pattern that stands still behind the cloth: Gankutsuou. `public/cloth_pattern.webp` is our own tile (chevrons and diamonds)

## The Runner's own clothes (0.99)
`python3 body.py` then `python3 runner_kit.py` (3 seconds) -> `public/runner_kit.glb`. Everything from the approved design sheet except the cape, which is
simulated cloth (`src/world/cape.js`). It needs `public/wardrobe.glb` to be there: his coat is cut from the suit in it. needs also: fast-simplification.
Below the waist the coat hangs on the strings in `src/world/coat.js`: CUT_A and CUT_B here and `CUT.runner` there are the same numbers.

## The Runner v2
`python3 body.py`, `python3 runner2_body.py` (body, head, drawn face), `python3 runner2_kit.py` (clothes, fur, hair), then `node tools/pack_textures.mjs pics` if the face changed, then build.
`python3 runner2_start.py` makes what he wears at the start of the story (whole tee, satchel) -> `public/runner2_start.glb`.

## The Runner v3
`python3 body.py`, `python3 runner2_body.py`, `python3 runner3_body.py` (arm lengths -> `public/hero_r3.glb`), `python3 runner3_kit.py` (15 seconds) -> `public/runner3_kit.glb`. `python3 runner4_kit.py` (1 minute, after the others) -> `public/runner4_kit.glb`, the black outfit. `python3 runner3_face.py` -> `public/face3_paint.webp`, then `node tools/pack_textures.mjs face3`.
It imports runner2_kit.py for the cloth maths and changes nothing of v2's.
