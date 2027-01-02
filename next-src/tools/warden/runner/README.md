# The Runner, official sheet v1 (2 Jan 2027). Pictures only, nothing here is in the game
He is the approved Runner v5, built in full detail (`tools/runner5/build`: parts -> sim -> hero -> scarf), then posed, his half cape draped, and painted with the Warden's brush.
- Setup: `pip install bpy opencv-contrib-python-headless scipy pillow OpenEXR shapely`, the Rocketbox repo in `/home/claude/rb`, `tools/runner5/build` copied to `/home/claude/base/w` (emblem folder to `/home/claude/base`), this folder and `tools/warden` copied to `/home/claude/w`. `runner5.glb`, `face.json`, `face.bin`, `voice.webp` and `voice_a.webp` from branch living-hero go in `/tmp/r5`.
- `runner_fig.py out clip frac full|uniform|courier` makes one posed figure. `FACE=` face shapes, `SHADES=1`, `CURL=` fist, `EXTRA=ex_pen.py` the pen and its ink, `EXTRA=ex_cour.py` the day-one clothes.
- `rs.sh` holds the render and paint helpers (`s`, `p`), `mkrunner.py` lays out the page.
- New on this sheet, not in the game: the courier's clothes, and the Last Word as an object.
