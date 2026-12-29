# The Warden, concept 2 (29 Dec 2026, look approved by Khaya; broader than concept 1). Pictures only, nothing here is in the game
Base: Microsoft Rocketbox (MIT, credit in `public/runner5/LICENSE-Rocketbox.txt`): Fire_Male_05 (coat), Male_Adult_03 (head).
Order: `build.py` (body, pose) -> `dress.py` (coat, belt, keys, mend, feathers) -> `finish.py` (emblem, chain, hair, beard) -> `scene.py out view scale samples` (hero, face, mend, front, side, back) -> `paint.py in out hero|sheet 1.3` (Painted Ink) -> `sheet.html`.
Needs `pip install bpy opencv-contrib-python scipy pillow OpenEXR` and a clone of the Rocketbox repo; paths at the top of `look.py` and in the scripts.
