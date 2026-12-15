# The gun maker (0.40)
Builds and paints the pistol. Everything is our own: no bought or downloaded art.

    pip install numpy scipy opencv-python shapely mapbox_earcut trimesh embreex manifold3d xatlas pygltflib playwright
    python3 get_hand.py       # 0. his real hand meshes, from the running game (only if his body changes)
    python3 paint.py          # 1 + 2. model (model.py) -> unwrap -> paint (about 40 s)
    python3 export.py         # 4. writes public/pistol_paint.glb and .webp, then run: npx vite build
    python3 support_hand.py   # 3. only if the grip or his hands change: copy the numbers it prints into src/world/gun.js

Change the shape in `model.py` (`build()`: every part is an outline in centimetres). Change the colours in `paint.py` (`PAINT`).
A new weapon = a new `build()`; the bevels, normals, painting and shader are shared.

Where the methods come from:
- Brush strokes: Hertzmann, *Painterly Rendering with Curved Brush Strokes of Multiple Sizes*, SIGGRAPH 1998
- Shader: Mitchell, Francke, Eng, *Illustrative Rendering in Team Fortress 2*, NPAR 2007 (Valve)
- Left hand: attraction + repulsion, as in Hasson et al., *Learning Joint Reconstruction of Hands and Manipulated Objects*, CVPR 2019
