# The Runner v5
Real parts instead of shapes made in code. Base: Microsoft Rocketbox (MIT, credit in `public/runner5/LICENSE-Rocketbox.txt`).

Order: `parts.py` (picks the pieces) -> `cloth.c` + `sim.py` (drapes a baggy hoodie and trousers over a body) -> `hero.py` (face, short locs, gloves, high tops, crimson wraps and lining, satchel, Vanta thread) -> `bake.py` (all that detail onto a light mesh) -> `export.py` (54 bones, idle / walk / run motion capture) -> `pack.py` (pictures).
Needs `pip install bpy opencv-contrib-python scipy pillow` and a clone of the Rocketbox repo; paths at the top of `look.py` and in `sim.py`.

Look: `src/style/painted.js`. His page: `card/` (`npx vite build --config tools/runner5/card/vite.config.js`). Check it with `look.py` and `tap.py`.
He is in the real game code on this branch: `src/world/wholebody.js` puts him over the game's own body, so every move and power drives him. Open `next/?runner`, `?skree`, `?hena`.
Sandbox as one page: `play/` (`npx vite build --config tools/runner5/play/vite.config.js`). Parkour clips: `tools/build_anims_v5.mjs` -> `public/anims_v5.glb`. Bars, rope, tightrope: `src/game/swing.js`.
