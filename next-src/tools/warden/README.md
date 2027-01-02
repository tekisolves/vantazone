# The Warden, concept 2 (29 Dec 2026, look approved by Khaya; broader than concept 1). Pictures only, nothing here is in the game
Base: Microsoft Rocketbox (MIT, credit in `public/runner5/LICENSE-Rocketbox.txt`): Fire_Male_05 (coat), Male_Adult_03 (head).
Order: `build.py` (body, pose) -> `dress.py` (coat, belt, keys, mend, feathers) -> `finish.py` (emblem, chain, hair, beard) -> `scene.py out view scale samples` (hero, face, mend, front, side, back) -> `paint.py in out hero|sheet 1.3` (Painted Ink) -> `sheet.html`.
Needs `pip install bpy opencv-contrib-python scipy pillow OpenEXR` and a clone of the Rocketbox repo; paths at the top of `look.py` and in the scripts.

## 31 Dec 2026: concept 3 (coat), war armour, the quiet work
Asked for by Khaya: war armour, robotic left leg, helmet, automatic rifle, long rifle out of the leg, secret-mission outfit young and old, runes on the mask, black runic on the official clothes and armour.
- Coat: same order as above. `dress.py` now also adds the black Vantic embroidery and the iron leg (it borrows helpers from `armour.py` and `runes.py`).
- War armour: `armour.py` -> `scene_war.py out view scale samples` (hero, face, bare, leg, rifle, auto, front, side, back) -> `paint_war.py in out hero|sheet 1.45` -> `sheet_war.html`.
- The quiet work: `covert.py young|old` -> `scene_quiet.py out view scale samples` (both, mask_old, mask_young) -> `paint_quiet.py in out 1.6` -> `sheet_quiet.html`.
- `seal`, `rune`, `band` (.html makes the .png) hold the Vantic lettering; fonts come from `public/`.
- Words: oath "vanta tave, rilu ota" (the dark held still, all the signals); mask "en dasu" (not found, lost).

## 31 Dec 2026: the guards and the ranks of the Watch
Asked for by Khaya: two hidden, masked guards near the Warden at all times beside the two in the open, the unit's uniforms, the ranks of the Watch, and formal and casual wear for each by station.
- `crew.py who duty|formal|casual` dresses one person (halla, miro, tall, small, zeku, dovi, guard, courier). The clothes and iron kit is in `crew.py`, who wears what is in `crew_people.py`, hood and masks in `crew_mask.py`. Needs a `crew/` folder for its output.
- `crewshot.py` lines figures up on paper, `paint_crew.py` paints them (set `PK=1.5` for full figures), `mksheets.py` lays out the three sheets. `scene_watch.py` is the group picture, painted with `paint_quiet.py`.
- Bodies and heads: Microsoft Rocketbox (MIT), re-dressed. Halla Female_Adult_17, Miro Business_Male_02, Zeku Male_Adult_02, Dovi Male_Adult_12, watchman Male_Adult_10, courier Business_Female_01.

## 1 Jan 2027: everyday clothes of the island, and the character showcase
- `crew_vanta.py`: Khaya asked for casual clothes that are familiar but from the vanta world. Crossed fronts, no zips; sashes; wrapped shins; a family word sewn in the hem; a ring clasp that doesn't close; one written spell in a small lit cell.
- `showcase/index.html`: open through any small web server. Pick a character, drag to turn, change outfit; faces, skills, shape test, colours, sizes, what is left to do. `mkdata.py` writes `data.js`. `turn.py` + `paint_tt.py` make the turnarounds, `bigrun.sh` runs them all, `faces*.sh` make the expressions (`FACE=shape:amount,... OUT=_x python3 crew.py who fit`).
- Triangles, measured: Warden 701,632; the others 80,872 to 349,970. Game limit: 12,000 main characters, 4,000 enemies (art bible, section 7).

## 1 Jan 2027, later: one body each
- Khaya: everyone was big at the waist, and he wants some chubby characters, well balanced and beautiful.
- `BUILD` in `crew.py` gives each person a body (chest, waist, hip, belly, limb, cheek). Change a number there, then run `all.sh who`. Dovi is big and round, the courier full and curvy, the rest slim at the waist. The Warden is not built here and was not changed.
- `full.sh` draws everything again (about an hour and a half), `tail.sh` only the courier and the ranks, `pack.py` packs the showcase.

## 2 Jan 2027: the Voice, first draft (pictures only, nothing here is in the game)
- `crew_voice.py`: his clothes, hair, beard, staff, key, beads and Hena's mane. `python3 voice_skins.py` once, then `FACE="$(cat face.txt)" python3 crew.py voice duty|casual|edge`.
- The Edge picture: `OUT=_A AN=m_idle_touch_face_02 FR=.42` in front, with the worried face: `AU_01_InnerBrowRaiser:1.0,AK_21_EyeWideLeft:.7,AK_22_EyeWideRight:.7,AK_25_JawOpen:.10`.
- `final.sh` renders and paints everything, `mkvoice.py` lays out the sheet. Base: Microsoft Rocketbox (MIT), Male_Adult_02 body, Military_Male_04 head.
- `paint.py` now keeps ink lines out of the inside of hair. `paint_crew.py` knows vanta blue (materials called cellBlue).
- Known: his fingers don't close round the staff; speckles in the shaded back hair; one loose bead sits on the sash. Far too heavy for the phone.

## 2 Jan 2027, later: the Voice, version 2
- Khaya: more accents on his clothes, go deeper on him. `voice_art.py` draws the needlework (Hena, scales, water), `names.html` the forty-two names.
- `crew.py voice duty|formal|war|casual|edge|lining`. `final2.sh` builds and renders everything (about 25 minutes), `mkvoice2.py` lays out both sheets.
- New in the kit: `armpose` (one arm taken from another pose, so his hand closes on the staff), `lay` and `pic` (sew a picture onto cloth). `crewshot.py`: the staff casts no shadow in these pictures.
- Known: a few dark specks at the edges of hair and mane from the side; his laugh doesn't read through the beard. Far too heavy for the phone.
