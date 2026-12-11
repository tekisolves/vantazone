# VANTA ZONE NEXT: changes

## 0.8.0 (11 Dec 2026): graphics pass, part 1
Khaya: "the graphics are trash". These were the causes, and the fixes.
- **The blur filter is gone.** HIGH had a Kuwahara "painterly" filter that smeared detail into blobs.
- **Sharp image:**
  - Laptops start at full resolution.
  - Adaptive resolution ignores background or hidden tabs. A hidden tab runs at about 2 FPS on purpose, and that used to drop the resolution for good, which is why the HUD showed "67% RES".
  - Resolution recovers faster once the frame rate is back.
- **Post-processing:** Babylon's own DefaultRenderingPipeline ([docs](https://doc.babylonjs.com/features/featuresDeepDive/postProcesses/defaultRenderingPipeline)):
  - **All tiers:** FXAA edge smoothing and ACES tone mapping.
  - **MID and HIGH:** sharpen, gentle HDR bloom (only things brighter than 1.9: sun, sky glow, beacons), vignette and a saturation lift.
  - **HIGH:** MSAA x4 and SSAO, the soft contact shadows where things meet ([docs](https://doc.babylonjs.com/features/featuresDeepDive/postProcesses/SSAO2)).
- **Light:**
  - The painted shader no longer forces everything into 3 flat tones. Soft tones are mixed with the real light, so texture detail and shadow shapes show.
  - Light is normalised so full sun is about 1.3 and shade about 0.35. Babylon's raw sum is about 3.9, which washed everything out.
  - Less flat sky fill, so the sun shapes things.
- **Shadows:** HIGH gets cascaded shadows (3 maps, out to 180 m). Before, one 70 m box ended in a hard line. MID keeps the single box.
- **Ground:**
  - Real **grass**: thousands of 7-blade clumps drawn as one mesh, around you (HIGH 30 m, MID 22 m, LOW 14 m). Each clump takes the ground colour under it, sways in wind with a travelling gust, and shrinks at the edge so there's no ring. No grass on roads, water, the town, fields or snow.
  - Layered ground noise: big lush and dry patches, clumps and fine grain.
  - Cavity shading: hollows darker, crests lighter.
- **Sky:** drifting fbm clouds, lit warm on the sun side, plus a stronger sun glow. Fog is retuned so distance reads paler.
- **Bushes:** the red blobs were `Bush_Common`, which uses the twisted grove's red leaf texture. They're now the green flowering bush.
- **Bug fixed:** with 0 grass instances (snow, town), Babylon compiled the grass shader without its instance-colour input, and it failed on LOW. The grass mesh now switches off when it's empty.
- **New `tests/look.py <tag> [q]`:** 5 fixed camera spots for before/after shots. `trav.py` now runs on LOW, because it checks logic and the software renderer is slow.
- All tests PASS: smoke, play, fire, explore, trav, anim, hero. LOW, MID and HIGH all load with no errors.

## 0.7.1 (11 Dec 2026): piece 1, the hero reads properly
- **The real cause of the T-pose and "glitchy" animation:** in the 0.7.0 blending code, the line that applies each clip's weight had slipped into a comment. Every clip ran at weight 0, so the hero stood in a T-pose. It's fixed and every animation plays again.
- **The hero is no longer a black shape:**
  - **Face showing:** a new `public/hero_m.glb` drops the balaclava and shows the face. It adds eyes (white, iris and pupil), brows and buzzed hair from the Universal Base Characters pack (CC0). Built by `tools/build_char.mjs` with `FACE=1 HAIR=...` and `OUTSET=street_face`.
  - **Skin tones:** light and dark (`?skin=dark` for now; it becomes a menu option later). Hands are bare and match the skin. Hair colour follows the skin tone.
  - **Own painted tones:** shadows are lifted to a soft violet (never below about 55% of the colour), the mid tone is brighter, and the rim light is stronger and warmer. This is the Valorant clarity rule: the darkest part of a character still separates from a dark background.
  - **Default scheme is now STREET:** a light grey sweater, charcoal cargos and carrier, off-white sneakers. Its values are lifted for this renderer.
  - Eyeballs sit 2.5 mm deeper, so the outline doesn't ring them. The hero's outline is thinner (5 mm). Troopers keep their balaclavas and 7 mm outlines.
- **New test `tests/hero.py`:** shots of the hero front-on and at three-quarters, in both skin tones. A `player.photo` camera hook lets tests look at the hero from any side.
- All tests PASS: smoke, play, fire, explore, trav, anim, hero.

## 0.7.0 (11 Dec 2026): Explore traversal tested and shipped
The work written in cadc943 (untested) is now built, tested and live.
- **Landmarks:** bridge, relay mast, turbines, solar field, farm, lamps, and 8 signal beacons with light beams.
- **Explore HUD:**
  - compass with beacon markers and distances
  - zone names when you enter an area, and banners
  - stamina ring
  - map on **M**, or tap/click the compass
  - found beacons are saved on the device
- **Traversal:**
  - climb any wall you push into, using stamina, then mantle onto the roof
  - kick off the wall with jump
  - glider: jump again in the air, slow sink, steer
  - wading slows you in the river
- **Bugs found by the new tests, and fixed:**
  - **16 city buildings were invisible:** `Building_Medium_2.001_primitive0` wasn't matched because the name clean-up stripped `.001` before `_primitiveN`. Their colliders had a NaN height, so they were invisible walls you couldn't climb. Fixed in town.js and city.js.
  - **Roof heights:** they skip meshes with no vertices, and fall back to 9 m.
  - **Glider never opened:** the same jump press opened it and closed it in one frame.
  - **Quick jump taps were lost:** a tap shorter than one frame (likely at 20 FPS on a phone) never registered. Jump presses are now latched until the next frame, like the fire button, on every device: keyboard, the touch JUMP button and controller A.
- **New test `tests/trav.py`** uses real key presses and checks the game state after each step:
  - climb a 9 m wall and mantle onto the roof
  - glider opens, sinks at -2.2 m/s, flies at 7.7 m/s, then lands
  - beacon found, counter and banner update, still found after a reload
  - map opens with M, closes with M, and opens from the compass
- All tests PASS: smoke, play, fire, explore, trav.
