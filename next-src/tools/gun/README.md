# The gun maker (0.40)
Builds and paints the pistol. Everything is our own: no bought or downloaded art.

    pip install numpy scipy opencv-python shapely mapbox_earcut trimesh embreex manifold3d xatlas pygltflib playwright
    python3 get_hand.py       # 0. his real hand meshes, from the running game (only if his body changes)
    python3 guns.py           # 1. the models (0.71: pistol and rifle, every part in its own group), quick
    python3 paint.py pistol   # 2. unwrap -> paint (pistol about 1 min, rifle about 4; run them one at a time: the rifle needs ~4 GB)
    python3 export.py pistol  # 4. writes public/pistol.glb and .webp (same for rifle), then run: npx vite build
    python3 support_hand.py   # 3. only if the grip or his hands change: copy the numbers it prints into src/world/gun.js

Change the shape in `model.py` (`build()`: every part is an outline in centimetres). Change the colours in `paint.py` (`PAINT`).
A new weapon = a new function in `guns.py` (add it to `GUNS`), then its numbers in `src/world/gun.js` (`GUNS`) and `src/game/arsenal.js`.
Groups the game knows: frame, slide / bolt, vents, cell, cellX, and the parts in `SHOW` (world/gun.js).
Materials `energy` and `cellglow` are lit by the game (style/gunpaint.js): the channel and the Vanta left in the cell.

Where the methods come from:
- Brush strokes: Hertzmann, *Painterly Rendering with Curved Brush Strokes of Multiple Sizes*, SIGGRAPH 1998
- Shader: Mitchell, Francke, Eng, *Illustrative Rendering in Team Fortress 2*, NPAR 2007 (Valve)
- Left hand: attraction + repulsion, as in Hasson et al., *Learning Joint Reconstruction of Hands and Manipulated Objects*, CVPR 2019
