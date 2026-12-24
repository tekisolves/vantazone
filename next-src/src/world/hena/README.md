# HENA, the Voice's dragon

Sandbox only: `next/?hena`. Nothing in Explore, the campaign or Skree's page loads her until Khaya says yes.

| File | What it does |
|---|---|
| `Hena.js` | Builds her: how long, how thick, how many feathers (SIZE, PROFILE, PLUMES) |
| `skin.js` | How scales, gold, eyes and feathers are painted, the ink line, the aura |
| `moods.js` | **Start here to change her look.** One row per mood: colours, face, orb, fire, weather |
| `Face.js` | Lids first, brows second, mouth last. She never moves her lips to speak |
| `HenaBody.js` | How she holds herself: SHAPES are drawn with a few points, POSES say how she moves |
| `Limbs.js` | Legs, the paw that holds the orb, whiskers |
| `power.js` | The orb, the Great Cleanse, the loom (her work) |
| `Effort.js` | **What a breath costs her**: the draw, the hold, the kick, the push, the empty. Only numbers; everyone else reads them |
| `harness.js` | Her armour plates (she grew them) and the silk and gold harness (the Voice made it) |
| `HenaRider.js` | Someone on her head. POSES is a table: add a row to add a way of riding |
| `ground.js` | The ground fire, the practice figures, the steam from her nose |
| `../mount/Friends.js` | Who a beast can't hurt. Every beast should send its harm through here |
| `weather.js` | Sky, cloud sea, clouds that open, rain, lightning |
| `estate.js` | Rough draft of the five islands and her den |
| `../mount/Serpent.js` | Any long body. It knows nothing about dragons, so her mother can use it |
| `../../henaShow.js` | The showcase: moves, camera, buttons, her lines |
| `tools/beast/hena/sculpt.py` | Her head and paw, sculpted in code. Makes `public/hena.bin` |

## Rules she lives by
- The body goes where the head has been. The head never wobbles. No joint bends more than 24 degrees (`BEND`).
- A mood runs down her from the nose to the tail. Furious is black and gold, and only the slit of the eye is gold.
- No wings, no walking. She is always a little in motion, even asleep.
- The den is a workshop. Vanta is not a religion: no altar, no candles, nobody prays.
- Only the Voice understands her work. The writing on the rings is random on purpose and rewrites itself.

- The orb is gripped, never floating: its middle is worked out from the bend of the fingers (`Limbs.js`, `PAW`).
- Gold is real metal (`gold()` in `skin.js`) and always flowing. Her tattoos (`tattoo()`, `beat()`) pulse from head to tail. Furious: the horns turn to solid gold cut with black.
- The blaze is always vanta blue (`blaze` in `moods.js`). The mood only burns at its edge.
- Before the blaze she charges: the light climbs her spine in steps (`charge` in `Hena.js`), diamonds are drawn into her mouth, the sky goes dark.
- Her mother is never named. Somebody hums, somebody taught her to lie still. That is all.
- Bones TURN towards a shape, they are never pulled by springs. That is what stops the tail rattling (`Serpent.js`, step 4).

- Nobody steers her. A rider asks with a flat hand, and she decides. No reins, no bit, ever.
- Her fire never hurts her own side: the one she follows, her rider, and anyone with the same `side`. `Friends.js` decides, nobody else.
- In the air she burns in a line. Near the ground she pours, and it spreads in a ring.
- The harness covers nothing. Her scales are her armour: `hena.brace()` stands them up in a wave, `hena.brace(false)` lays them down.

## Cost (phone version, measured by `tests/hena.py`)
87k to 149k triangles and 19 to 30 draws a frame. Limits: 150k and 60. The most expensive are Ride, Ground fire and Speak, because the Runner is there too. **There is no room left in those three**: anything new there has to replace something.

Her size is one number: `GROW` in `skin.js`. She is 62 m long.

## Build and test
- `python3 tools/beast/hena/sculpt.py public/hena.bin`
- `sh next-src/tests/run.sh hena`
- One file to share: `npx vite build && npx vite build --config tools/beast/hena/card/vite.config.js`
