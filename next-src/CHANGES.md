# VANTA ZONE NEXT: changes

## Strong, level, and touching what he holds (branch living-hero, NOT on main, 31 Dec 2026)
Khaya: "make sure his body parts don't bob ... keep him strong and solid", "his hands should grip and keep gripping", "his arms don't go through the cape like a ghost", "add in an idle ... don't make his idles too busy".
Open `next/?runner`. New buttons: Scarf slips, Gear check, Vanta light.

| I want to change... | File |
|---|---|
| how much he rises and falls at a run | `bob` in `GAIT`, `src/world/gait.js` |
| the body on a wall, the free arm (how straight, how much it moves) | `WALL_BODY` in `src/world/limbs.js` |
| the legs in a jump | `AIR.climb` in `src/world/air.js` |
| the legs on a bar or a rope | `PUMP` in `src/world/hinge.js` |
| the grip, how straight he hangs, how near a foot must be to stand | `CONTACT` in `src/world/contact.js` |
| the cape's weight | `FABRIC.velvet` in `src/world/cape.js` |
| how far the scarf slips | `DRAPE.slip` in `src/world/drape.js` |
| the idles, how long he stays quiet between them | `ACTS`, `QUIET` in `src/world/presence.js` |
| the light on his fingertips, the written stroke | `TIPS` in `src/world/tips.js` |

- **Run**: hips up and down 6.4 -> 2.8 cm. **Wall**: 12 -> 4 cm; the free arm is held out and only corrects (it swung through 90 degrees).
- **Bars and ropes**: his wrists used to sit on the bar and his fists close above it, 18 cm away. Now the bar lies at the root of his fingers, thumb under. Going across, one hand holds while the other reaches.
- **Feet**: on walls and tightropes they stand on the surface (they ran up to 10 cm in it). **Skid stop**: his fingers went 10 cm into the ground; now they rest on it.
- **Cape**: a raised arm comes out from under it. It can't stretch any more, which was what made it jitter: it was dragged home about 80 times a second.
- Tests: `tests/steady.py`, `tests/surfaces.py` (both new), `tests/limbs.py` (the hand on the ground is stricter).

## The living hero (branch living-hero, NOT on main, 29 Dec 2026)
Open `next/?runner`: the buttons Talk and Feelings are new. Khaya: "make characters move more naturally ... show emotion and speak"; "his arms should not be going through his scarf ... everything has its weights".

| I want to change... | File |
|---|---|
| a feeling, how often he blinks, how strong his face is | `MOODS`, `FACE` in `src/world/face.js` |
| what he feels when (a blow, a charge, a hit, aiming) | `sense()` in `src/world/face.js` |
| which letters make which mouth shape | `SOUNDS` in `src/world/face.js` |
| the talking gestures, which goes with which feeling | `GESTURE` in `src/world/gesture.js` |
| how he stands to shoot | `WEIGHT.gun` in `src/world/weight.js` |
| the scarf on his shoulders: weight, swing, how far it gives | `LAYERS`, `DRAPE` in `src/world/drape.js` |
| the half cape's weight | `FABRIC.velvet` in `src/world/cape.js` |
| each sleeve and trouser leg | `LIMB_CLOTH` in `src/style/painted.js` |
| hand and arm size | `HEROES.v5.build` in `src/world/heroes.js` |
| the body behind every punch and kick | `BLOW` in `src/world/form.js` |
| gathering and letting go of a power | `GATHER`, `BURST` in `src/world/form.js` |
| his hair: weight, wind, how far a loc swings | `LOCS` in `src/world/locs.js` |
| how soon caught cloth lets go | `SNAG` in `src/world/cape.js` |
| what a shot does to his body, head to the rifle | `KICK`, `CHEEK` in `src/world/style.js`, `JOLT` in `src/game/combat.js` |
| the walk and the run | `GAIT` in `src/world/gait.js`; hips: `pelvisYaw`, `hipRoll` in `src/game/player.js` |

- **Make him speak from any scene:** `ch.face.say('Lumo. It\'s all right.', { mood: 'sad' })`. With a recording: `{ seconds: clip.duration }` and the lips fit it. `ch.face.mood('hurt')` stays until `mood()`. `ch.face.lookAt(point)`.
- **The face** is Rocketbox Male_Adult_12's own set of shapes (MIT): 14 mouth shapes and 42 expressions, carried over to his reshaped head through the skin's UV map (`tools/runner5/face.py`, 138 KB). `mouth.py` gives him his teeth back. Added up in code only when the camera can see his face.
- **Gestures**: 13 captured clips, waist up (`tools/runner5/gestures.py`, 227 KB, fetched the first time he speaks). A gun, a blow or a power always wins.
- **Shooting stance**: he stood bolt upright (0 degrees). Now one foot ahead, knees soft, chest 6 to 7 degrees into the gun. Not in first person.
- **The scarf** was a stiff shell. Now 96 points lie on his real jacket and carry it. Jacket points showing through, over 180 frames of six moves: 2,220 before, 290 now (laptop); 1,296 and 264 (phone).
- **The half cape** is tested between its points too, and once more on what is drawn. It is heavier, has no bounce, and can't stand up over his shoulder.
- Fixed: a gun put away while the holster was off duty stayed unseen when drawn again.
- **Hands and arms**: hands 17% bigger, forearms 15% and upper arms 7% thicker. His left hand had hung open and splayed in every move since 0.97 (`limbs.js` took him for somebody in the air). Fixed.
- **Blows and powers**: hips, chest and shoulder go in behind the fist, for every fighter, in every blow there is or will be. A power is gathered sitting back over the knees and leaves from the ground up.
- **Run**: hips turn 19 degrees (was 9), he rises 6.5 cm a step (was 3.6), leans 11 degrees (was 8). **Walk**: his hips never worked below 1.0 m/s and he strolls at 0.98. Now they do, in time with his feet.
- **Shooting**: a shot moved his shoulder, hips and hand 0.0 cm, and the gun .3 mm in first person. Now the shoulder takes 3 cm of it and the head 1.5. The rifle sits in his shoulder, his cheek comes down to it, and the gun breathes.
- **Elbows and knees fold one way** (`src/world/hinge.js`, test `tests/elbows.py`). The arm solvers put the hand and elbow in place but never asked which way the elbow's hinge faced: in the dash, jumps, wall runs and drawing the gun it folded up to 124 degrees backwards (live game too). Now the elbow stays where a shoulder can put it, the upper arm rolls with it (80 degrees at most, or the sleeve wrings), nothing locks dead straight. Limits: `LIMIT`.
- **His own page** (`tools/runner5/play`): pieces are named after their contents. With `p/0.js`, `p/1.js`... in every version, one old piece kept by a browser stopped him from ever starting.
- **The dash, in four beats** (`SURF.launch, long, carve, skid` in `src/world/surf.js`). Khaya: Pain skating against the Nine-Tails, Starkiller's Force dash. THROWN: chest down, back leg one long line. GLIDE: long, low, side-on, the front arm a guard, the back hand trailing over the ground. CARVE: lower, the outside leg long, the inside hand on the ground. SKID (let go): the front leg shot out, sat back over the other, 0.95 s (was 0.7). Off a ledge he keeps the form through the drop.
- **Walls** (Prince of Persia, Assassin's Creed; `WALLWALK.along, climb`, and THE REST OF HIM ON A WALL in `src/world/limbs.js`). Onto one: both arms thrown up and ahead. Along it: 33 degrees off the wall (was 25), the outer arm flung wide and beating with the stride. Sprinting up it: the whole of him tips into the climb, one arm at a time reaching and pulling.
- **Bars and ropes** (`hang` in `src/world/hinge.js`): his legs follow the real pendulum: trail, whip through under the bar, kick up in front. The captured clip ran on its own clock.
- **Hair**: 103 locs, each on its own spring: wind, speed, turns, landings.
- **Flight**: he rides the air with a slow wave instead of lying in it like a plank.
- **Layers** (`tools/runner5/layers.py --check`): outfit points sunk under the layer below, 1,166 before, 32 now.
- **Cloth lets go**: a cape hooked over his face is home in 0.4 s. It used to stay.
- Tests: `tests/face.py`, `tests/cloth.py`. `tests/aim.py`: the limit between his two wrists on the pistol grew with his hands. `human` (one Almighty check) fails here and on the live game alike. Not checked: the real Motorola, a real controller.

## 0.123.1 C is only slide again (29 Dec 2026)
In One Street, C and Tab still flipped between the old art and the paint (a shortcut from when the look was being chosen, `src/streetShow.js`). Removed.

## 0.123.0 Painted ink everywhere (29 Dec 2026)
The look of the sandbox street is now the look of the game. `&ink=off` in the address shows the old one, to compare.

| I want to change... | File |
|---|---|
| how light, shade and brushwork fall on everything | `REPAINT_INK` in `src/style/painterly.js` |
| the colours of morning, day, dusk, night | `INK_MOODS` and `WASHES` in `src/style/daycycle.js` |
| the town's paint, eaves, banners, ropes in the real game | `src/explore/inkTown.js` (uses `dress.js` and `inkwash.js`) |
| the phone's lighter Runner | `tools/runner5/lighter.mjs` -> `public/runner5/lo.bin`, `lo.json` |

- **The town is the painted street**: every rope, beam and line can be used, five hidden things are saved in `vz_finds`, and when a house falls its share goes with it and comes back.
- **Budget** (phone, triangles): main street 488k -> 298k with a squad near, 209k to 244k without. The new hero was the cost, not the paint: 150k -> 46k.
- Fixed: houses losing their walls at a distance; a pine standing in the east road with half a trunk ("floating trees"); troopers reading as solid black at dusk.
- The laptop no longer runs the corner-darkening pass (SSAO) in Explore: the paint does that itself.
- Tests: `tests/ink_town.py`, `tests/heroes.py`, `tests/front.py`.
- Known, older than this: `tests/sound.py` EMBER fails on 0.121 too.

## 0.122.0 The front door (29 Dec 2026)
The site's first page is now a real main menu. The first game (v2.11) was not deleted: it lives at `/classic/` and is the first room of Battle Royale.

| I want to change... | File |
|---|---|
| a screen, a button, the words | `VIEWS` and `DO` in `front/app.js` |
| the look of the menu | `front/app.css` |
| the paintings behind it | `tools/front/plates.py` (finish) on screenshots of `next/?street` |
| the ink strokes | `tools/front/brush.py` |
| the modes, rooms and chapters | `MODES`, `ROOMS`, `CHAPTERS` in `front/app.js` |
| his colours, ready-made looks, what can come off | `GARMENTS`, `PRESETS` in `src/world/lookdata.js` |
| the terrace he stands on in the menu | `src/wardrobe.js` (`next/?wardrobe`) |
| the first two minutes | `STEPS` in `src/lesson.js` (`next/?street&walk&lesson`) |
| a setting | `src/prefs.js`, `SETS` in `front/app.js`, and the place that uses it |

- Build both: `./build.sh`. Tests: `tests/front.py` (32 checks), `tests/lesson.py`, `tests/heroes.py`.
- **The hero is v5 in every mode** (`WEARS` in `src/world/heroes.js`). In the campaign his scarf, straps and chest mark are locked until earned (`v5start`).
- **Head to toe**: nine garments on one mesh, found by `tools/runner5/garments.py`. Each vertex carries its dye, so a look costs no extra draws. Skin, locs, scarf and the Vanta thread dye too.
- **Signing in** is a profile on this device (`front/store.js`): several people, a signature, and a carry code to move to another device. There is no server, so there is no password.
- The menu writes the same saved keys the game reads: `vz_look`, `vz_loadout`, `vz_spells`, `vz_form`, `vz_kits`, `vz_hud`, `vz_set`, `vz_pace`, `vz_sens`, `vznView`, `vznMute`.

## One street, two looks (branch look-test, sandbox only, 28 Dec 2026)
Open `next/?street` (or `?street=now`). One button switches the main street between NOW and PAINTED INK. Not in the game.

| I want to change... | File |
|---|---|
| the sun, the shade, the haze, the town's colours | `WASH` and `PAL` in `src/style/inkwash.js` |
| the brushwork picture | `tools/street/paint.py` -> `public/wash.webp` |
| eaves, windows, doors, banners, gatehouse, carts, pines | `src/explore/dress.js` |
| the camera spots | `VIEWS` in `src/streetShow.js` |
| the packed page | `npx vite build --config tools/street/card/vite.config.js` |

- **The ways through** (`dress.js`, "THE WAYS THROUGH"): goods hoist, market beams, plank, three ropes under a covered gantry, lantern lines, a high line roof to roof, lines down to the gatehouse, scuffed walls to run, a hidden ledge, five sparks of vanta to find. Shop roofs, rooftops and the gatehouse are solid now, underneath too.
- `Watch the run` = he does one whole route himself (`LEGS` in `streetShow.js`). `tests/routes.py` plays that and ten more ways, and fails if any hold can't be reached.
- `player.js`: a collider may have `topAt(x, z)` (a sloping roof). `swing.js`: a line may have `sag`, `stiff` (a beam) and `wide` (how easy it is to step onto).
- The town never moves, so its shadow is drawn once and only read after that: real shadows on a phone.
- Test: `tests/street.py`. Phone profile: 294k to 331k triangles (now: 283k to 319k), 64 to 117 draws.
- Bug found in the game (NOT fixed on main): near 70 m on a phone each PART of a house decides alone when to stop being drawn, so a house can lose its walls and keep its windows. The sandbox switches whole houses (`nearHomes`).
- `town.js` takes `tier.kit` and `tier.near`; `toon.js` skips lights that are off. Neither changes the game.

## The Runner v5 (branch runner-v3, showcase only, 28 Dec 2026)
- v4's look was rejected. He is rebuilt from real 3D parts (Microsoft Rocketbox, MIT) with clothes draped by a cloth simulation.
- Short locs over a taper fade, calm determined face, strong jaw, chin beard, studs, shades optional.
- Baggy black hoodie and trousers lined in crimson, crimson bindings, black high tops, white and black gloves, satchel, a thread of Vanta that brightens with power.
- Motion-captured idle, walk and run. 4.4 MB of model and pictures. Older heroes untouched.
- In the real game code (this branch only): melee, Lance, power, guns, first person, dash, flight and wall runs all drive the new body.
- New: swing bars, rope, tightrope (`src/game/swing.js`), back flip off walls, free-fall tumble, hero landing.
- **Who he is wearing:** the Watch's lowest-rank courier uniform, made for him by the Warden because on paper he isn't in. Blank name tape, the badge's gap sewn shut in crimson, crimson velvet body warmer under it, field boots, dispatch tube.
- **The emblem of the Watch** (`assets/watch-emblem.svg`): a hawk's brow that is a gate's beam, a ring that doesn't close, eight bars and one blade for the nine Signals. Big on his back; the scarf hides it.
- **The emblem of the Voice's order** (`assets/voice-emblem.svg`), in silk and gold thread on the half cape: one of Hena's kind sewing a tear in the sky shut with her own body. Her whiskers meet round it: the ring that closes, where the Watch's doesn't.
- **The scarf** comes off (`ch.whole.scarfOn(false)`). Its half cape is simulated velvet (`FABRIC.velvet`, `runnerScarf` in `world/cape.js`); jacket and trousers lag by their own weight (`CLOTHS` in `style/painted.js`).
- **How he stands** and what his hands do: `world/presence.js` (six small acts). Drawn pencil lines in his shade: `style/painted.js`.
- `next/?runner` is a dusk yard with Vanta edges; Skree and Hena open from its buttons with him riding.

## THE RUNNER v3 (28 Dec 2026, branch runner-v3, NOT on main)
A new version of the hero, next to the older ones. Early thirties, calm, far stronger than he lets on. Nobody wears him by default: open `next/?runner` (his page), or add `&hero=v3` to any link.

| I want to change... | File |
|---|---|
| his colours (jacket, gloves, light) | `HEROES.v3` in `src/world/heroes.js` |
| the cut of the jacket, hoodie, hood, trainers, gadgets, hair | `tools/cloth/runner3_kit.py` (15 s to rebuild) |
| the fade and the lines on his face | `tools/cloth/runner3_face.py`, then `node tools/pack_textures.mjs face3` |
| how bright the light under his soles is | `EXTRAS` in `src/world/extras.js` |
| the buttons on his page | `MOVES` and `WEAR` in `src/runnerShow.js` |

- **New:** short blue jacket and its zip, black hoodie (whole, so the jacket can come off), hood down or up, short cut, drawn fade, low black trainers with vanta blue under the sole, watch, ring, black earrings, belt with slate, grapple spool and pouch, three Signal cells on his left thigh, the pen on his chest strap.
- **Borrowed from v2, unchanged:** body, trousers, fur, glove cuffs, thigh holster, glasses.
- **Gloves:** white. `fingerless` can now be a list: only the index and middle finger are bare.
- **Hair in a Rush:** `hairGlow` says how much of the light goes into it. A short cut lit like dreads looked like a cap.
- **Cost:** 30,599 triangles of clothes and hair (v2: 27,613), still one draw. 0.9 MB to download, only when he is worn.
- **Tests:** new `tests/runner3.py`; `heroes`, `smoke`, `campaign` pass.
- **Page outside the game:** `npx vite build --config tools/runner3/card/vite.config.js`.

### Round 3 (28 Dec 2026): hands, fluid movement, a grown-up look
| I want to change... | File |
|---|---|
| the size, knuckles and leather of his hands | `HAND_FIGHTER` in `src/world/hands.js` |
| walls and ceilings: speeds, how he leans along a wall, when it breaks | `WALLWALK` in `src/game/wallwalk.js` |
| being torn off, catching himself, the knockout | `TUMBLE` in `src/game/tumble.js` |
| the dash: the load, how fast it builds, how slow the others get | `SKATE` in `src/game/skate.js` |
| how he skates: how low, the push, the lean | `SURF` in `src/world/surf.js` |
| the black outfit: cut, wraps, high tops, satchel, where the thread runs | `tools/cloth/runner4_kit.py` (1 minute to rebuild) |
| its colours | `HEROES.v4` in `src/world/heroes.js` |
| how the thread flows and brightens | `FLOW` in `src/style/toon.js` |
| his palm jets, and what flying or dashing unarmed gives him | `PALMS` in `src/world/palms.js` |
| how he plants and pushes off in a hard turn | `TURN.plant` in `src/world/turn.js` |

- **Walls.** Jump beside a wall at a run and he runs ALONG it for as long as he likes, leaning back toward upright, the near hand catching the wall every other step; stop and he hangs there by that hand. Stick: on = along, toward the wall = up, away = down. Straight up and down stays straight. Strolling up to a wall takes him onto it in one easy step without a scratch; only faster than 11 m/s does it break and shake. Running on walls 9.5 m/s (was 6.8), dashing 27 (was 15).
- **Ceilings.** He walks up under a roof and on along it upside down, or jumps and sticks if you hold the jump; its edge takes him round the outside. Works on any box with an underside (`bot`): today that is only what is left of broken buildings. The camera stays the player's.
- **Torn loose.** Thrown, or 24 damage in quick succession, while on a wall, a ceiling or in the air: he tumbles. Dash, jump (glide) or both (fly) catches him at any moment. Press just before the ground and he rolls through it; press nothing and he is on one knee for 0.85 s at most, and any press ends that too. The hint shows three times, then never again.
- Tests: `wallwalk`, `parkour`, `freerun`, `flight`, `dash3` pass (the first two now draw only for their pictures: 2 minutes, was over 10).
- **The dash is skated.** He lays the Vanta down like ice and skates on it: low, pushing out to the side stroke after stroke, then gliding with a hand on his back; in turns the whole body goes over on its edge. **Hold it standing still** and he loads up; let go and he is thrown out (20 to 58 m/s). A tap is still the flash step. **The longer, the faster:** 34 m/s after 1.5 s (was 28), 62 after 4 s (was 45), and he steers just as sharply. Past 34 m/s the others get less and less time, down to 42%: enemies and their bolts only, never the game's clock (`SKATE.solo = false` turns it off for matches with real people). `turns`, `flight`, `dash3`, `runner3` pass; `rush` fails the checks it failed before (its road leads into a hill).
- **v4, the black outfit** (`&hero=v4`, and now his page `next/?runner`): baggy hoodie and trousers, crimson velvet wraps, padded black high tops, v3's gear refitted, a hard-shell runner's satchel, streams in the gloves. One thread of Vanta runs from his chest to his hands and shoes; it drifts when he is calm and burns white when he draws power. 27,917 triangles, 1.06 MB (v3 with the jacket: 32,560 and 1.55 MB, still there as `&hero=v3`).
- **Hands that push:** a free hand now steers him with a painted jet from the palm: low and flickering in a hover, slammed back to set off, the outside hand out in a turn, both palms out to brake. **Going unarmed pays:** flying 16% faster (87 m/s boosting, was 78), steering 15% sharper, dashing 12% faster and up to speed a third quicker. Boost for 0.9 s without a shot and the gun goes away by itself; aim or fire and it comes back. One mesh, 16 triangles, only while it is on. For every hero.
- **Turns:** reversing, his hips ran straight on until he stopped dead, then whipped round at 1,143 deg/s. Now he comes round side-on while he brakes, stands wide and low on the outside foot, and pushes off: 668 deg/s at most, in the same time. His speed and the controls did not change. Every hero and tests `turns`, `stops` pass; `weight` still fails GRIP as it did before (2.9 cm now, 4.5 then).
- **Hands:** were 18.3 cm from wrist to fingertip; a man his height has 19.7, and thick sleeves made them look smaller still. Now 20.6 and wider, with knuckles, the thumb's muscle and squarer fingers. White gloves with black leather on the palm and knuckles. Half a fist on the run instead of a flat paddle. Only v3 (`hand: 'fighter'` in `heroes.js`); everyone else keeps theirs.
- **Main merged in** (0.113 to 0.121), so he is judged in the newest world.

### Round 2 (28 Dec 2026): right proportions, clothes of today
| I want to change... | File |
|---|---|
| how long his arms are | `UPPER`, `FORE` in `tools/cloth/runner3_body.py`, then rebuild body and kit |
| the hem, opening, black shoulders and cuffs of the jacket | `HEM`, `OPEN`, `YOKE`, `CUFF` in `tools/cloth/runner3_kit.py` |

- **Arms:** measured against Drillis & Contini (1966). Upper arm 25.1 -> 29.9 cm, forearm 24.4 -> 26.3 cm. Legs and feet were already right. New body file `hero_r3.glb`; every sleeve, glove and the watch moved with it.
- **Clothes:** clean cropped jacket (seams, not drawn wrinkles; black shoulders and cuffs), curly shearling collar instead of fur spikes, wide straight trousers over the shoe, flat glove straps, holster hung from the belt instead of two leg straps.
- **High armholes:** jacket and hoodie used to be one sheet with the sleeve down to the elbow, so lifting an arm pulled them out like a cape. Now the sleeve starts at the armpit.
- **The first version is kept:** `&hero=v3a`.
- **Cost:** the v2 kit and body are no longer downloaded with him.
- **Tests:** `runner3` now checks limb lengths. `holster` knows heroes newer than v2 (`VZ_HERO=v3`).

## 0.112.0 (24 Dec 2026): THE WATCH FIGHTS BACK
The Watch (the troopers) have their own Lance and their own dash. Same weight as the Runner's, nothing shared in look or feel: his are a bow and a river, theirs are a gate. In the ring, on the island and in the campaign. The violet Lance stays with the Choir.

| I want to change... | File |
|---|---|
| how long you have, how many bars, the beat, the damage | `VERDICT` in `src/game/watch.js` |
| how far, how fast, how often they march | `MARCH` in `src/game/watch.js` |
| what it looks like | the shaders and `makeMarchMarks` in `src/world/watchfx.js` |

- **THE VERDICT** (their Lance). He braces behind a broken ring of ember light, and the ring CLOSES: that is your clock, a little over a second. Then three straight bars, one for each punch, half a second apart. Step off the line, guard, parry one and it ends, or hit him before the ring shuts. He stops following you a fifth of a second before each bar, so walking sideways beats it.
- **THE MARCH** (their dash). His line lights up on the ground for a third of a second. Then three hard steps, each leaving a bar of light standing where he was, and a blow at the end. Sometimes he comes round to your side. A hit stops him.
- One man marches at a time, and nobody does it while you have a gun in your hand, unless you are locked to him.
- **Tests:** new `tests/watch.py`, `tests/watch_film.py`.

## 0.111.0 (24 Dec 2026): THE BIG RING
`next/?ring` is now 180 metres of open floor where everything works on somebody: fists and the Lance, guns, spells, the dash, flight, walls to run on, a tower to climb. It runs by the rules of the real game, without the map, so it loads fast.

| I want to change... | File |
|---|---|
| how big it is, what stands in it | `R` and `BLOCKS` in `src/ring/arena.js` |
| who can come, how much health they have | `WHO` in `src/ring/arena.js` |

- **You choose who comes**, on the panel at the top or with keys: `N` how many (1, 2, 4), `B` who (FISTS, GUNS, CHOIR, DUMMIES), `M` ENDLESS SIGNAL, so you can cast, dash and fly without waiting. It remembers your last choice.
- **FISTS** leave their guns behind and walk up to you. **DUMMIES** stand still. Somebody falls, and three seconds later the next one is there. You fall, and you get up in the middle.
- Rings on the floor at 10, 25 and 50 m, so you can read a distance.
- **The small one-on-one ring** is at `next/?ring=duel` (and `?ring&foe=calm`, `?ring&foe=still`, as before).
- Links can choose too: `?ring&who=guns&men=4`.
- **Tests:** new `tests/arena.py`.

## 0.110.0 (24 Dec 2026): HE RUNS WITH HIS BODY
Walking, running, sprinting and the dash rebuilt round the knees and the hips. The old legs were three stock clips stretched to fit every speed: at a sprint that gave near splits under a straight back.

| I want to change... | File |
|---|---|
| step length, step rate, knee drive, heel, bounce, at any speed | the `GAIT` table in `src/world/gait.js` (one line per speed, every column explained) |
| how quickly his legs start and stop with him | `SOFT` in `src/world/gait.js` |
| how far he leans in | `leanFwd` in `src/game/player.js` |
| the dash: the step, the build-up, the speed kept | `FLASH` and `RUSH` at the top of `src/game/player.js` |
| the vanish: when, how far | `VANISH` in `src/game/combat.js` |

- **One rule:** a foot holds the ground for about a metre, never more. Going faster means shorter contact and quicker legs, not longer strides. The knee leads, the heel folds up to his seat, the foot lands under him.
- **He leans into his speed:** 7 degrees at a jog, 17 at a run, 22 at a sprint, 32 flat out. His arms swing on the same clock as his legs.
- **The dash, three ways on one button.** TAP: one hard driving step of about 3.5 m (it was 8 m and the splits). HOLD: he runs, and keeps building from 11 to 45 m/s in about two and a half seconds. LET GO while still pushing: he keeps the speed he has, for a third of the Signal; ease the stick back to slow down.
- **The vanish** is the old near-teleport, kept for the moments that earn it: tap just before a blow lands and you come out behind the man; or push toward the man you are locked to when he is out of reach. It costs 16 Signal, and never goes through a wall.
- **Everyone walks this way**, troopers too.
- **Smoother, measured** (biggest change in a joint's speed in one frame, live version in brackets): stop from a jog 10 deg (21), full turn on the run 24 (30), set off at a sprint 26. Stop from a sprint is a little harder than before: 42 (36).
- **Old bugs found on the way:** a foot landing on a hillside took its height from a spot 20 cm off and sank in; a nearly straight knee could flip for one frame.
- **Tests:** new `tests/dash3.py`, `tests/gait_film.py` (films every pace). `air.py` no longer asks for the splits.

## 0.109.0 (24 Dec 2026): THE FIGHT, HEARD
65 new sounds made from real recordings, for the ring, the island and the campaign.

| I want to change... | File |
|---|---|
| how loud a sound is, or which file it plays | the `THE FIGHT` lines in `SOUNDS`, `src/game/audio.js` |
| how many takes there are of each | `FIGHT` in `src/game/audio.js`, files in `public/sfx/fight` |
| the held hums (Lance held back, beam, two beams) | `lance`, `beam`, `clash` in `HELD`, `src/game/audio.js`; how much of each: `lanceHum()` in `src/game/combat.js` |
| when a swing is heard | `LEAD` and `swish()` in `src/game/combat.js` |
| when a body is heard to fall | `bodies()` in `src/game/combat.js` |

- **Blows.** High, low and heavy each have their own sound; so do the guard, the parry, the broken guard and the perfect strike. The same take never plays twice running.
- **Swings** are timed from the blow itself: loudest just before it lands, in slow motion too, and silent if the blow is stopped. His swings can be heard now, not only his misses.
- **The Lance:** the draw, the held hum, full, the hand, the beam, the hit, the end, two beams pushing, your taps, winning. Theirs is a fourth lower. Let go early and the draw stops.
- **Bodies** are heard hitting the ground whatever put them there: a sweep, the push, a spell, a tree, a bullet.
- **The hero, campaign too:** hard landings, the skid out of a Rush, dashing off the ground, running into a wall.
- **Kept:** the powers and the guns sound as before. The old punches and swings are in `archive/sfx`.
- **Old bug found on the way:** a trooper stopped in the middle of a blow threw his next one with no warning sound.
- **Light:** 0.6 MB more to download, loaded after the first touch. Five men hit in one frame play one sound, not five.
- **Credits:** three voices must be credited (`public/sfx/fight/CREDITS.md`, `LICENSE.md`).
- **Tests:** new `tests/fight_sound.py`. Failing before this and still: EMBER and THREAD in `sound`, FOLD in `push`.

## 0.108.0 (24 Dec 2026): THE FIGHT COMES TO THE ISLAND
High and low, guard, parry, perfect strike, the three stances and the Lance, out of the ring and into Explore. On the ground they replace the old melee and the old held punch.

| I want to change... | File |
|---|---|
| how many fight at once, how far off they stand, their turns, when it lets go | the last lines of `DUEL` in `src/game/duel.js` |
| how they circle | `makeCircler()` in `src/game/duel.js` (the ring uses the same one) |
| who squares up, putting guns away | `engage()`, `putAway()`, `leave()` in `src/game/combat.js` |
| the Lance's numbers | `LANCE` in `src/game/art.js` |
| the big MELEE button, GUARD / STANCE names, tips, HIGH / LOW / HEAVY | `setBrawl` in `src/game/input.js`; `names()`, `tell()`, `duelTip` in `src/game/hud.js` |
| go back to the old melee | take `duel: true` out of the two lines in `src/explore/explore.js` |

- **Many of them.** At most three fight you with their hands, one striking at a time; the rest keep their guns, and only one may shoot while you fight. The others circle into view. Shield, marksman, singers and bosses keep their own ways.
- **Leaving.** Pull back, look away fast, draw a gun, dash off, or 6 s with no blow. When he goes down it takes the next one in front.
- **The guard** turns to whoever is about to hit you. A lancer's charge and the Hollow's cut can be parried.
- **The Lance** goes for whoever you aim at (thumbs get about 5 degrees), reaches each man in its path, breaks shields, walls and trees, and a full one opens the ground as it ends. The turning wheel stops bolts from in front. Any other power, or a gun, cuts it short. The Hollow and one trooper have the dark one.
- **In the air and on a wall** a held MELEE is still the loaded fist: there is no ground to stand on.
- **Anatomy.** Footwork, hips and stances came over whole, on slopes and on roofs too. In the draw both wrists used to whip round 200 degrees in 80 ms: they now take the short way.
- **Old bugs found on the way.** A lancer's charge stopped dead 2.4 m from you (since 0.57). Two clips handing over with almost no weight gave joints numbers like 10^33, and a man's pose broke for a few frames (`chars.js`).
- **Tests:** new `tests/duel_world.py`. `melee`, `almighty`, `contact`, `glyphs`, `sound`, `ring_input` now expect the Lance on the ground. Failing before this and still: parts of `rush`, `foes`, `guard`, `fps`, and EMBER in `sound`.

## 0.107.0 (24 Dec 2026): NO JANK: standing still, and every change of move
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how much of a jump in a joint, the hips or a foot is allowed before it is caught | `SMOOTH`, `HIPS`, `PATH` in `src/world/smooth.js` (`on: false` = off) |
| how soft the knee gets near straight | `KNEE` in `src/world/feet.js` |
| the little steps he takes to settle | `SETTLE_T`, `STEP_T`, `hop` in `src/world/feet.js` |

Measured frame by frame (`tests/idle.py`, `tests/stops.py`): how much a joint's turning speed changes in one 60th of a second. The smaller, the smoother.

| | before | now |
|---|---|---|
| standing still, 40 s | 1.8 deg | 0.6 deg |
| turning on the spot | 34 | 6 |
| stopping from a walk (typical / 9 in 10) | 17 / 21 | 9 / 12 |
| stopping from a jog | 28 / 42 | 22 / 37 |
| stopping from a sprint | 49 / 61 | 34 / 49 |
| setting off at a walk / jog / sprint (typical) | 17 / 29 / 41 | 7 / 20 / 27 |
| a jump from the hip pose | 88 to 115 | 14 |

What was wrong, the biggest first:
- **The clips' shares** (`world/chars.js`). Setting off, the idle was cut from 62% to 1% in one frame instead of fading, and the shares came to 132% one frame and 67% the next. That jolted every start, stop and turn. Now they fade and always add up to one.
- **Every change of move** was measured against a broken frame, the one where the engine still mixes the old move in. Now that frame is skipped (`world/inertia.js`). Troopers too.
- **A 90 cm flash:** for the same reason a standing jump lifted his whole body 90 cm for one frame.
- **The hips' place** was never handed over smoothly from move to move, only their turn (`SmoothHips`).
- **The shin trembled** while he stood: near straight, a millimetre at the hip is degrees at the knee. The knee is soft there now (soft IK).
- **Little settling steps** left the ground 2 to 3 cm in one frame, and a foot let go was always given 0.07 s, however far it had to go.
- **After a standing jump** one foot kicked up about 28 cm: the settle step started from where the foot had been before the jump, not from where it was.
- **A foot meeting the ground** dropped whatever turn it still had left, up to 55 degrees, in one frame. Now it rolls down over its ball (`ROLL_IN` in `feet.js`).
- **Kerbs** under 20 cm popped his whole body up.
- What still jumps is caught by `world/smooth.js`: the joint keeps its momentum and melts into place (inertialization, Bollo, GDC 2018). While nothing jumps it does nothing, so no lag and nothing rubbery. Off while he aims, in first person and in captured blows.
- **The grip comes first:** a leg that stands on the ground is never smoothed (that dragged the foot 10 to 20 cm). The leg in the air is, and its foot is pinned where it is seen to land. Slip when starting and stopping is as before.
- **In the air and in the flash step it lets go of the legs:** they really are that fast there. Holding them back left them hanging straight on take-off.

The roughest left is a hard stop from a full sprint. Not tried on the real Motorola.

## 0.106.0 (24 Dec 2026): THREE WAYS TO STAND (in the ring)
| I want to change... | File |
|---|---|
| a stance's shape or rhythm | `stance()`, `interceptor()`, `openhand()` in `tools/make_low_moves.py`, then run it |
| the list, the names | `FORMS` in `src/game/duel.js` |

- **The Runner** (as before). **The Interceptor:** side on, tall, light bounces, the front hand low and reaching, the other by his jaw. **The Open Hand:** wide and low, open palms, slow heavy breath.
- **Change it** while squared up: H, D-pad down, or the STANCE button on a phone. It is remembered on the device. The trooper picks one each round.
- Only the look changes, not the rules. The left foot leads in all three, so every blow and the Lance start cleanly from any of them.
- Tests: FORM 2 and 3 in `tests/ring.py`, STANCE in `ring_input.py`.

## 0.105.0 (24 Dec 2026): THE LANCE, his signature strike (in the ring: `next/?ring`)
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| times, damage, what a held beam costs, how hard a clash is | `LANCE` in `src/game/art.js` |
| colours, sizes of the seal and the beam, how many stones | `LANCE_LOOK` in `src/world/lancefx.js` |
| how he moves through it | `M_Art_...` in `tools/make_low_moves.py`, then run it |
| what it does to somebody it hits | "THE LANCE" in `src/game/combat.js` |

- **Hold MELEE:** his feet slide apart into a long, low stance, his hands gather low, cross and part: one held out like a sight, the other drawn back past his ear as a knife hand. The spell wheel turns round the front hand and speeds up; vanta runs into the back one; dust is drawn in, the ground cracks, stones lift. Full in 1 s.
- **Let go:** hips, back, shoulder, hand. The wheel opens wide, then closes round the beam. Let go early and close up, it is a knife-hand strike that breaks a guard.
- **Press again as it leaves, and hold:** he anchors, front hand up in prayer, and the beam goes on while his Signal lasts (3 s from full).
- **Two beams meet:** tap MELEE to push. The trooper has his own in violet: from a distance, or in answer to yours (the ring's text says LANCE). Guard it, parry it, dash through it, or meet it.
- **Studied:** karate's long stance is about two shoulder widths with 60% of the weight in front (Konstanz biomechanics archive), and the power runs hip, back, shoulder, hand (Hariri et al. 2023). Tested: his middle never leaves the space between his feet (44 to 62% of the way across).
- **Cost:** at most 9 draws a fighter, no lights, nothing while unused. All of it is painted in the shader from one small texture.
- The old pose for the held strike is still in Explore until the duel moves there.
- Tests: LANCE, BALANCE, HELD, SHORT, EMPTY, STOPPED, CLASH in `tests/ring.py`, real thumbs, pad and keys in `ring_input.py`, the clash's numbers in `unit/duel.mjs`. Not tried on the real Motorola.

## 0.104.0 (24 Dec 2026): SOLID, a living stance, real footwork, a balanced walk
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how the stance rides and breathes | `stance()` in `tools/make_low_moves.py`, then run it |
| how quick, long and high his fighting steps are | `STEP` in `src/world/feet.js` |
| how narrow the walk is | `GAITW` in `src/world/feet.js` |
| how fast he moves squared up, the quick sidestep | "THE SIDESTEP" in `src/game/player.js` |
| how close two bodies can get | `gap` in `DUEL`, `src/game/duel.js` |

- **Why they looked rubbery or stiff:** between blows both dropped back to the everyday stand. His hips sat at 97 cm there and about 80 in every blow, so he popped up and down; side to side he jogged at 5 m/s and his feet passed 1 cm apart.
- **The stance:** low, weight riding between the feet on soft knees, hands a beat behind, eyes level. Every blow, guard and hit starts from it and goes straight back to it. The held power strike is loaded in it too.
- **Footwork (both fighters):** a foot stays where it is until his hips have moved off it, then it steps to where he will be, one at a time. The foot on the side he is going to leads. Planted feet do not slide and never cross.
- **Blow to blow:** the hips' height now fades from one move into the next (up to 9 cm in one frame before, 3 now). This one is in Explore too.
- **Bodies are solid:** they push each other apart. His step in takes a fifth of a second (it was 24 cm in one frame).
- **Sidestep:** the first step to a side is quick, then he walks round.
- **The walk, everywhere:** his ankles were 24 cm apart, so he rolled from side to side (hips 8 to 9 cm). Now 11 cm (about 0.12 of a leg length, Donelan, Kram and Kuo 2001), hips 4 to 5 cm, chest just ahead of the hips. In hard turns the feet go wide again.
- Tests: STANCE, STEP, NO POP, HIS FEET in `tests/ring.py`. Pass: ring, ring_input, turns, legs, weight, contact, beat, limbs, melee, smoke, campaign. `feet.py` is too slow to finish on the work machine, on the old version too. Not tried on the real Motorola.

## 0.103.0 (24 Dec 2026): THE RING, striking with choices
Open `next/?ring`: one opponent, a floor and a sky. Also `&foe=calm` (he only guards) and `&foe=still` (a dummy).
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| any timing: parry, perfect strike, how fast he learns, how far the fight holds you | `DUEL` in `src/game/duel.js` |
| what a blow does (speed, damage, high or low) | `SIGNAL` (yours) and `DARK` (theirs) in `src/game/melee.js` |
| which blows he strings together | `DARK.strings` in `src/game/melee.js` |
| how a low move looks | the key poses in `tools/make_low_moves.py`, then run it |
| the perfect strike's ink | `src/world/inkstrike.js` |
| the ring, his footwork, the text on screen | `src/ring/ring.js` |

- **The rules:** a high guard stops high blows, a low guard stops low ones, the wrong guard is no guard. A heavy breaks any guard. A guard raised in the last 0.17 s is a parry and leaves him open. A second press just as your blow lands is a perfect strike: twice as hard, through any guard, at most once every 2.5 s.
- **High and low mix in one combo.** Low ones: a low round kick, then a spinning sweep that takes his feet away.
- **He learns:** repeat a height and he waits for it. After 6 hits in a row he covers up; nobody is hit while he is down. (The first build had an endless combo at a steady beat; `NO TRAP` in `tests/ring.py` guards against it.)
- **Lock-on:** starts with your first blow or guard within 4.5 m. Left and right walk round him; a sidestep beats everything but his hook. A quick look away, a sprint, or 8 m lets go.
- **You feel it too:** head, leg and body reactions, a push back on a block, the heavy knocks your guard open.
- **Four new clips** posed on our own skeleton (68 KB, only downloaded in the ring).
- **Explore and Campaign play as before:** everything is behind `duel: true` (`game/combat.js`). To switch it on in Explore later: pass `duel: true` to `makeCombat` and `{ duel: true }` to `loadCharKit`.
- **Fixed everywhere:** on a controller, holding X / Square to guard no longer pulls a gun out; it only changes guns with a gun in his hand.
- Tests: `node next-src/tests/unit/duel.mjs`, `tests/run.sh ring ring_input`. `tests/fast.py` now skips drawing. Known and older than this: `fists.py` SPREAD (0.26, limit 0.25). Not tried on the real Motorola or a real controller; nobody has judged the feel by hand yet.

## 0.102.0 (23 Dec 2026): NATURAL HANDS
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the shape of the hand in any moment | `SHAPES` in `src/world/hands.js` |
| how alive a loose hand is | `HAND_LIFE` in `src/world/hands.js` |

- **Why they looked flat:** a sprint, a glide and a jump used nearly straight fingers, and in Campaign he is almost always doing one of those.
- **New shapes** from measured resting angles (Lee & Jung 2014) and from how animators pose hands (AnimSchool, Animation Mentor): the curve lives in the first two joints, the index floats a little straighter, middle and ring stay together, the little finger goes its own way. A full sprint has its own loose, cupped hand.
- **The palm decides:** palm up, the fingers curl in; palm down, they open. Each finger drifts slowly on its own (before: a fast tremble), trails when the hand whips round, and his two hands are never the same.
- Every hero and every trooper has these hands. Holding a gun, a fist and a hand pressed to the ground are as before.
- Skin no longer pokes through the glove cuffs in the Campaign outfit.
- Look: `python3 next-src/tests/_hands_film.py`. Not tried on the real Motorola.

## 0.101.0 (23 Dec 2026): EVERY HERO KEPT, one line to switch; the campaign starts him with only a satchel
**Want to change something? Start here**
| I want to... | Where |
|---|---|
| choose who the hero is in Campaign or Explore | `WEARS` in `src/world/heroes.js` |
| give him a piece he has earned | `HAS` in `src/world/heroes.js` (jacket, scarf, holster) |
| just look, changing nothing | add `&hero=start`, `v2`, `coat` or `signal` to the address; in Campaign also `&has=jacket,scarf,holster` |
| change the tee or the satchel | `tools/cloth/runner2_start.py` |

- **Four looks kept:** `start` (v2 before he has earned anything), `v2` (the whole new outfit), `coat` (0.99), `signal` (0.51 to 0.98, with his old face, skin and round glasses). A new version is a new entry; nothing is overwritten.
- **Campaign wears `start`:** black tee, work trousers, boots, gloves, shades, satchel. No scarf or cape, no jacket or fur, no holsters, no pen, no gun.
- **Explore still wears `coat`, unchanged.** Everything v2 needed in shared code only runs for the v2 body.
- **New pieces:** a whole tee (v2's was only a front panel under the jacket) and a courier's satchel behind his left hip.
- **The pen:** v2 has none of its own yet. The 0.99 one is kept in `coat` (`r_leather`).
- **Phones** download only the hero being worn. `start` is about 18,100 triangles of outfit (v2: 27,600).
- Tests: `tests/run.sh heroes campaign`; `VZ_HERO=v2` (or `coat`) before `runner`, `holster` and the `_studio` tests picks the hero. Not tried on the real Motorola.

### The Runner v2 (built on branch runner-v2), from Khaya's two new sheets
| I want to change... | File |
|---|---|
| any colour he wears, the shades' size | `HEROES.v2` in `src/world/heroes.js` |
| his build, his face drawing, the razor lines | `tools/cloth/runner2_body.py` (`BUILD`, `front`, `side`) |
| any piece of clothing, the fur, the dreads | `tools/cloth/runner2_kit.py` |

- New body: broader all over, not cut. New head with the face DRAWN on it (`face_paint`), Spider-Verse style: brows, moustache, chin beard, razor lines, fade.
- New clothes, each layer with its own thickness: tee, trousers, belt, open boxy jacket, scarf, chest strap (it presses the jacket in), fur (about 520 locks), thigh holster back on show.
- Aiming, the shoulders draw in round the gun (`squeeze` in `world/chars.js`).
- Fixed for v2 only (the 0.99 hero is kept exactly as he was): in first person the left hand stopped 4 to 6 cm short of the rifle. The arm was solved with last frame's elbow (`world/style.js`).
- Cost: outfit 27.6k triangles, still one draw. Whole game 141 draws, 310k triangles at worst. Face picture is packed, half size on phones.
- Tests now expect this outfit (`runner.py`: under 30k triangles, pistol on show; `holster.py`). Not tried on a real phone.

## 0.100.0 (23 Dec 2026): CAMPAIGN, the story's own island, as grey boxes
Open `next/?campaign`. Chapter 1, scenes 1, 4 and 5: the broken wall, over the roofs to Oru's house, the letter, the tower, the long glide home to the yard.
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the shape of the island, a roof, a gap, a height | `src/campaign/island.js` (the only file with places in it) |
| what happens, in what order, and every word on screen | `STEPS` in `src/campaign/route.js` |
| how the land, cliffs, water and cloud are drawn | `src/campaign/build.js` |
| which powers are locked | `LOCKED` in `src/campaign/campaign.js` |

- **Explore is not touched.** Nothing in `src/explore` or `src/game` changed. Campaign shares the Runner, controls, light and sound, and has its own map. It loads only when asked for (one new line in `main.js`).
- **The island floats:** two pieces of land with a chasm between them, cliffs that go down into cloud, water pouring off the rim. Only cloud underneath.
- **Falling costs nothing:** the screen goes white and he is back where he last stood safely.
- **Locked for Chapter 1:** guns, Rush, flight, spells, push, charged jump. Running up walls and the glide stay. The glow of his powers is hidden.
- **The day follows the story:** morning at the wall, orange light by the yard.
- **Cost on the phone tier:** 15 to 18 draw calls, about 90,000 triangles (Explore: 227 and 248,000 from its start).
- **Skip ahead:** `?campaign&step=chasm` (or `tower`, `home`...). Test: `tests/run.sh campaign`, a robot plays the whole route with the real buttons (about 70 s, no falls).
- **Not in yet:** Number Six (the glider), Skree, the post office, the shop, Zeku, dinner, real art, saving. Not measured on the real Motorola.

## 0.99.0 (23 Dec 2026): THE RUNNER, dressed as on the approved design sheet
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| any colour he wears | `LOOKS.hero` in `src/world/looks.js` |
| the shape or length of a piece | `tools/cloth/runner_kit.py`, then run it and build |
| how the cape moves, its length, its folds | `runnerCape`, `FABRIC.runner` in `src/world/cape.js` |
| how the coat's skirt moves | `runner` in `WEAVE` and `CUT`, `src/world/coat.js` |
| moustache, beard, hairline | `FADE` in `src/style/toon.js` (painted, no triangles) |
| the shades | `SHADES` in `src/world/shades.js` (`square` = how boxy) |

- **Hair:** 65 long locs combed back over the skull, past the ears, falling over the fur. The ends rest on his collar, so they don't swing with every turn of the head.
- **Face:** light moustache, chin beard, earring, squarer black shades. Skin a little lighter and warmer, to match the sheet.
- **Coat:** black, double-breasted, to mid-thigh, split in front and behind, crimson cuffs. Its skirt moves.
- **Fur mane:** 184 flat pointed tufts in four layers. **Scarf:** two thick turns round the neck.
- **Cape:** real moving cloth with a frayed edge, short on his left and longest on his right. It streams behind him, billows on a fall, and never crosses in front of him.
- **Leather:** belt, chest strap, hanging strap, pouch, wrist and thigh straps, and the pen tucked in the back of the belt.
- **Fitted grey trousers, bandage wraps, black boots.**
- **Weapons:** the rifle rides lower, under the cape. The pistol sits on his thigh under the coat, out of sight until he draws it.
- **Not heavier:** the outfit is about 23,100 triangles (23,245 before) in one draw. The cape is one more draw, 600 triangles.
- **Bugs fixed on the way:** capes were placed before he moved each frame, so at Rush speed they hung behind his shoulders (the Warden's too). Plain cloth without a picture came out black (the folded edge of his gloves).
- His old clothes are kept in `OLD_LOOKS`.

Tests: `python3 tests/runner.py`; pictures: `tests/_sheet.py` (the three views of the sheet), `tests/_moves.py` (every move).

## 0.98.0 (23 Dec 2026): body flow, step 5: one real body, ready for other players
- **First person keeps the real body.** What is done for his own eyes (head hidden, shoulders carried to the view) is now strictly the last step and touches nothing else. Before, the moved shoulders leaked into the next frame's pose.
- `player.fps.outside = true` shows him as another player must see him: whole, every move the same. Ready for a kill camera, a replay or a mirror.
- He takes his power stance with the gun up and in first person too.
- There is no online play yet. When it comes, send: position, speed, where he faces and looks, and what he is doing. The body is made from those.

Test: `python3 tests/others.py` plays the same buttons in both views and compares the bodies.

## 0.97.0 (23 Dec 2026): body flow, step 3: jumps, landings and dashes that flow
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| any pose in the air, or the dash | `AIR` in `src/world/air.js` |
| how far he sinks landing on the run | `WEIGHT.land` in `src/world/weight.js` |

- **A jump is four drawings that flow into each other:** stretch, curl, unfold, reach for the ground. Before, a standing jump was one frozen sitting pose, and on the run his legs pedalled with his arms by his ears.
- **On the run** it is one long stride that slowly scissors over the top. Landing, his hips sink over the front foot (about 14 cm) and the run takes him on.
- **The flash step** is one long lunge, on the ground and in the air. His legs used to jog on under a folded body.
- **The air-run** (legs running, arms circling) is kept for big leaps: a running jump that takes him more than 2.8 m over the ground.
- How high, how far and how long he jumps is untouched.
- The pose comes only from his speed up or down and his height, so another player's screen can draw the same jump.

Test: `python3 tests/air.py`.

## 0.96.0 (22 Dec 2026): body flow, step 4: blows snap, powers come up from the ground
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the timing of a blow (hold, snap, settle) | `BEAT` in `src/game/melee.js` |
| how far the hips load and drive for a power | `WEIGHT.cast` in `src/world/weight.js` |
| the power stance | `WEIGHT.stance` in `src/world/weight.js` |

- **Blows snap.** Every move played at one even speed from start to end, like a machine. Now it loads slowly, whips into the hit and dies away. The roundhouse's foot goes 4 m/s loading and 19 m/s landing. Every blow still lands on the same frame, and combos and enemy warnings keep their timing.
- **Powers come up from the ground.** He steps into a power stance, sinks back over his rear leg as he gathers, and drives his hips through as it leaves him: the push, the bolt, the coil, the Almighty and the spoken words.
- The Almighty starts more smoothly (biggest jump of a bone in one frame 63 degrees before, 42 now).
- The troopers' blows use the same timing.

Test: `python3 tests/beat.py`.

## 0.95.0 (22 Dec 2026): BODY FLOW, steps 1 and 2: he turns and he weighs something
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how fast head, chest, hips and feet come round | `TURN` in `src/world/turn.js` |
| how hard he pushes off, brakes, sinks | `WEIGHT` in `src/world/weight.js` |
| feet: pins, steps, heel roll | `src/world/feet.js` |

**Step 1, turning (0.94).**
- The body comes round in order: eyes, chest, hips, feet. It used to turn as one block.
- Each part starts slowly, swings and settles (a curve, not a constant speed). Changing direction while aiming moved his chest and arms 14 degrees in one frame; now 6.7 at most.
- Looking round on the spot, the feet wait and then step round.

**Step 2, weight (0.95).**
- Starting: his hips go ahead of his feet and the back leg drives out long. Stopping: a foot plants in front, he sinks, then he rises. Turning back: plant, swing through, drive out.
- A planted leg that runs out of length comes up on its toes; the ball of the foot stays put. A foot in the air when he comes to rest steps to its place (it could jump 18 cm).
- Full speed is reached in the same 19 frames: the controls feel as quick as before.

Everything is made from where he faces, looks and moves, never from the camera, so another player's screen can draw exactly the same body.
Tests: `python3 tests/turns.py`, `python3 tests/weight.py`.

## 0.93.0 (22 Dec 2026): LIGHT ON MEMORY (the same picture, a seventh of the graphics memory)
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how pictures are packed, or add a new one | `tools/pack_textures.mjs` |
| which version a device loads | `src/style/packs.js` |

- **Graphics memory on a phone: 188 MB down to 28 MB.** Running out of memory is what closes a game on a cheap phone.
- 14 surface maps of the city (75 MB) were loaded and never used: the paint style only reads the colour picture. Every device skips them now.
- The rest is packed in a format the graphics chip reads directly (KTX2). It is not repainted. If a browser can't read it, the plain version loads instead. `?webp` in the link forces the plain one.
- The rifle's picture is half size on phones. Every trooper's pistol file is asked for once, not seven times.
- Nothing was thrown away: the full kits with every map are in `next-src/archive/`.
- The first download is bigger (packed files are larger than WebP).
- Test: `python3 tests/packs.py [phone|laptop]` compares the pictures.

## 0.92.0 (22 Dec 2026): powers repainted, words said with the whole body, and a man who reacts
**Every power repainted by one hand** (`style/brush.js`).
- The Almighty's dome is a true sphere whatever the phone: a dry-brushed rim and currents curling round it, light pooling where it meets the ground. No more grid.
- The ground mark is brush strokes; the wave has a wavering front and streaks behind it. No more bar and spokes.
- Lightning grows the way it really does (big bends with small ones on them) and long bolts throw off a branch. The bolt is a drop of living light with a comet's tail. Shells tear open along the brush's own shapes, not in tiles. Dust is painted puffs, lit from above.
- Cracks in the ground lie down again when a crater opens under them (they were left hanging in the air). Debris right in front of the lens is cut away.
- Fixed a rare black square: a soft edge that went a hair below zero.

**He says each word with his whole body, and reacts like a person** (`world/human.js`).
- Hips, chest, then the hand, always on an arc. EMBER is a backhand flick, THREAD a haul to the hip, STILLNESS presses the air down, NO is a palm set against the world. For the Almighty he scoops the power up off the ground, and his hands keep turning round it.
- Something breaks near him: an arm up, head turned away, then he looks. He broke it himself: he barely moves.
- He runs into a tree that won't go: he bounces, windmills, keeps his feet, walks on rubbing his shoulder. Now and then a landing on the run catches his foot (never in a fight). He shakes his hand out after punching stone, brushes himself off when it is quiet, and lets out one long breath after the Almighty.
- FIXED: rushing or flying into trees did nothing since 0.88 (it compared two empty values). They fall now, or he bounces.
- FIXED: since 0.85 pushed troopers were hurt but not thrown (two functions had the same name). They fly again.
- Test: `python3 tests/human.py [film]`.


## 0.90.0 (22 Dec 2026): the mountains break: shelves shear, boulders roll, full blows carve on
**The mountains break, and the biggest hits go on past what they hit.**
- Rock is the toughest thing on the island: a small blow only chips it. A full one shears a shelf off (`explore/cliffs.js`): the stone lifts, hangs, then real boulders bounce down the slope, split where they land hard, take trees and people with them, and stay at the bottom as cover. The sea swallows the ones that reach it.
- Boosting into a steep mountainside takes the shelf with it.
- A fully loaded blow, or a high dive landing, carves a furrow on ahead: bites in the ground, trees down, walls opened, foes thrown.
- It all heals like the rest once you've gone. At most 7 boulders at once on a phone, 18 on a laptop.
- Test: `python3 tests/cliffs.py [film] [phone]`.


## 0.89.0 (22 Dec 2026): THE CITY FALLS (buildings that come down by what holds them up)
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how tough a wall is, how much of a storey must stand, how long it holds its breath | `src/explore/ruin.js` `WALL` |
| what a collapse sounds, shakes and hurts like | `src/world/wreck.js` (search 0.89) |
| the rolling dust | `src/world/rubble.js` `roll` |

- **Every building in the town can come down.** Each is made of storeys and bays that know what holds them up. One full blow opens a wall; take out half a storey and it gives, and everything above comes down, leaning towards the side you broke.
- **The anime beat.** The storey goes, and for half a second nothing moves: light in the cracks, a groan. Then all of it, inside a wall of painted dust.
- **There's something inside.** Floors, columns, walls, a table here and there. Big pieces lie where they fall, windows and all, and you can hide behind them and climb on them.
- **Chain reactions.** What falls breaks what it lands on, and hurts whoever is underneath (you too, a little).
- **Straight through.** A full boost goes through a wall.
- Stalls, signs and washing in front of a building go down with it. Up to six ruins at once (three on a phone); they stand again once you've gone.
- Costs the same number of draws as the building it replaces.
- New test: `python3 tests/ruin.py` (add `film`).


## 0.88.0 (22 Dec 2026): THE LAND BREAKS (real craters, falling trees)
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how tough each tree is, where it breaks, how heavily it falls | `src/explore/fell.js` `NATURE` |
| how deep and wide craters are | `src/explore/scars.js` `DEPTH`, `src/world/wreck.js` `crater` |
| when damage heals (how far you must be, how old it is) | `src/world/wreck.js` `MEND` |
| the black and white ink frame | `src/world/impact.js` |
| the flying pieces, their ink edges, how long they hang, the stones that rise as he gathers | `src/world/rubble.js` |

- **One rule: force against toughness.** Every blow has an energy, everything has a toughness by its nature, and blows add up. Five sizes: chip, crack, break, collapse, cataclysm.
- **Real craters.** The land itself opens: he stands in it, takes cover in it, rubble rolls into it. Grass goes, rocks burst. (Out in the open. Streets still crack and throw slabs.)
- **Trees break, each in its own way.** A pine snaps a third of the way up, a leaf tree goes at the foot, a giant takes many blows, groans, and comes down slowly. They fall away from the blow, hurt whoever is underneath, and can knock the next one down. Then they lie there as cover. Before that they shiver, drop leaves and stay leaning, so you can read what a tree has left. Bullets, fists, bolts, the Rush, a boost and the Almighty all count.
- **The anime beat.** The biggest blows get one or two drawings in pure ink, then everything goes. Never more often than every 1.6 s, and never if the device asks for less motion. Big pieces hang in the air for a beat before they drop, and every piece has its edges drawn in ink.
- **The ground answers him.** While he gathers his power, stones come up and turn round him. Let go and they are thrown.
- **Damage stays while you are near** and heals once you are 95 m away.
- Fixed: phones were getting the laptop's number of rubble pieces.
- New test: `python3 tests/wreck.py` (add `film` for pictures).


## 0.87.0 (22 Dec 2026): THE STEADY BEAT (slow after a few minutes on the phone)
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how the phone picks 60 or 30, how often it tries 60 again | `src/pace.js` |
| who is animated every frame, who "on twos", from how far | `src/world/beat.js` `BEAT` |
| what counts as slow, what the picture gives up | `src/quality.js` |
| the blocks of the island that are skipped | `src/perf.js` |

**What was wrong.** Nothing was piling up: 4.5 minutes of random play showed the same meshes, textures and script time at the end as at the start. But the phone drew as many frames as it could, flat out, with no rest. A phone that runs flat out gets hot, and a hot phone slows its own chips. That is the likely cause; only the real Motorola can prove it.

- **A steady pace on phones.** Never more than 60 a second (an even 45 on a small phone with a 90 Hz screen). A phone that can't hold that moves to an even 30, remembers it, and tries 60 again after 2 minutes, then 4, then 8. OPTIONS (O) has FRAME PACE: AUTO, 60 or 30.
- **"On twos".** The hero and the two nearest fighters get a new pose every frame. The next ones hold each drawing for 2 frames, the far ones 3 or 4, as hand-drawn anime and Spider-Verse do. They still move across the ground every frame, and a blow, a fall or a hit is never held.
- **The island in blocks.** Phones skip whole 32 m blocks that are out of view with one question each: 1,492 objects checked a frame became 712. Nothing visible is lost (the same number of draw calls).
- **Measured:** script time in a fight with 5 troopers 5.8 to 4.2 ms, alone 2.8 to 1.8 ms, worst phone view 8.1 to 5.1 ms (on the test computer; a phone is several times slower, the share is the same).
- `?perf` now shows the pace and how many minutes you've played. New test: `node tests/pace.mjs`.

## 0.86.0 (22 Dec 2026): NO WINGS
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the light, steam, arcs and rings in the air | `src/world/rushfx.js` (search 0.86) |
| how much of it shows at each speed | `src/game/player.js` `airK` |
| the crunch and snap of an ignition, the arms in a glide | `src/world/limbs.js` `flight` |

- **The ink wings and trails are gone.** The glide and the flight now wear the Rush's own effects: steam, light behind his feet, lightning over his body, sparks on his hands and feet, the charge in his hair. A slow glide is a whisper of it, a boost is all of it.
- **A stronger body.** A boost starts with a tenth of a second folded up like a spring, then his whole body cracks open, chest arched and legs driven back. At full speed the air shakes him. In a glide his chest leads, and his arms sweep back as he gains speed.
- **Two rings.** One cracks open across his path as he goes, and he flies through a second as he reaches full speed.
- **The lightning stays on him.** It used to hang up to 2 m behind him at speed, in the ground Rush too, because it was drawn from the frame before. Fixed for both.
- The light fades out just before the camera, so it never crosses the lens.
- One mesh and one shader fewer.

## 0.85.0 (22 Dec 2026): VANTA FLIGHT
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how fast, how sharp, how high he flies | `src/game/flight.js` `FLIGHT` |
| how the glide falls and speeds up | `src/game/flight.js` `GLIDE` |
| how his body mixes the clips, banks, rolls | `src/game/flight.js` `weights` and `pose` |
| wing arms, the lead fist, legs in a turn, the head | `src/world/limbs.js` `flight` |
| the ink wings and trails | `src/world/flightfx.js` |
| when the hero can fly (story) | `player.flight.unlocked` (false = he can only glide) |

- **The glide has no timer and no canopy.** Jump again in the air and the Vanta unfolds out of his back as two torn wings of ink. It holds him, but it is still a glide: height is the fuel. Look down and he trades height for speed (up to 46 m/s), pull up and he spends that speed to climb, always less than he fell. Too slow and his nose drops. Sideways turns him, forward tucks him into a dive, back flares and brakes.
- **Flight.** Q (RB, FLY on touch) in a glide. He goes where you look. Let go of everything and he hovers. Hold Q to boost: 78 m/s, against 45 for the Rush, with no energy cost. Cruise is 21, sprint 38. SPACE up, C down. Tap SPACE twice to drop back into a glide. On touch the buttons rename themselves UP, DOWN and BOOST.
- **Low flying:** the Vanta keeps him about a metre off the land at any speed, so he can follow the hills flat out. Hold DOWN to land; land still holding Q and the Rush carries on.
- **The meteor:** boost straight down into the ground and he lands on one knee, breaks it, and throws everyone near.
- **Every attack works in the air:** guns and aiming, combo, power strike, push, Almighty, guard, power-up, spells. A punch from above comes down onto its target. Attack out of a glide and the Vanta catches him in a hover.
- **His body:** one fist leads a boost, the other arm trails; a corkscrew starts it; he banks into turns with the chest first and the legs a beat behind; the feet swing forward when he brakes; his eyes stay on the crosshair. No joint turns more than 10 degrees in a frame between glide, flight, boost and stop.
- **His hair and scarf feel his own speed.** They used to stand still past about 25 m/s, in the Rush too, because the cloth took fast movement for a teleport. Fixed.
- **The look is drawn, not simulated:** black ink, a violet edge, one Signal line. The torn edge is redrawn 12 times a second ("on twos", like hand-drawn anime) while he moves at full rate.
- **Performance:** wings and trails are one mesh and one draw call. Phones draw 4 broader feathers a wing instead of 6, with shorter trails. The flight clips sleep until he flies. Grass tufts aren't drawn from above 32 m and are laid less often at speed.
- **Fewer draw calls everywhere:** the farm, bridge, mast, turbines and camps were up to 250 tiny objects, each its own draw call. They are welded by colour at load (`src/world/weld.js`): 132 landmark pieces became 21 and look the same. Worst phone view on foot: 200 draws down to 141. Boosting on the phone setting: 218 at most.
- **Fixed on the way:** the river slowed him from any height, even in a jump. The shoulder layer could swing a straight arm's forearm about 40 degrees in one frame.
- Clips: Mesh2Motion (CC0) and Mixamo "Flying". New tests: `flight.py`, `flight_perf.py`.

## 0.84.0 (22 Dec 2026): the finish
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the vignette, the grain, the dither | `src/style/post.js` (search 0.84) |

The little things a painting has and a game screen usually doesn't:
- **A painted vignette.** The corners of the screen fall softly into the Vanta's deep violet, never black, the way a painter lets the edges of a canvas sink so the eye stays in the middle. It's wide and gentle: the sky keeps its colour.
- **Paper grain** (laptops): a fine moving grain, very light, like the tooth of the paper under a painting. It also hides any softness when the quality director lowers the resolution, because the eye reads texture, not blur.
- **No more banding.** A whisper of dither (1/255) in the final colour step stops big soft gradients (the dusk sky, the haze) from breaking into stripes.
- All of it is a few instructions in the last colour step: no extra pass, no measurable cost.

## 0.83.0 (22 Dec 2026): phone shadows with the sun in them
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the shadow pool's shape, length, colour | `src/world/blob.js` |

- **Phones draw no real shadows, so each person gets a painted one,** and it now follows the sun. It leans away from the sun and grows longer as the sun sinks: long shadows in the morning and at dusk, a tight pool at noon. That's how a painter places a figure's shadow.
- **A darker core right under the feet,** the contact shadow every illustrator draws to set a figure on the ground.
- Its colour is the art bible's shadow teal, not black.
- **Fixed:** the bosses (the Warden, the First Voice) and the Choir had no shadow on phones, because they were added after the shadow list was made. The list grows now.
- Still one draw call for everyone.

## 0.82.0 (22 Dec 2026): only the nearest fighters in full detail
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how many wear the full outfit | `src/world/wardrobe.js` `FULL` (3 on phones, 6 on laptops) |

- **Only the nearest few fighters wear the full outfit,** even when more are close: 3 on phones, 6 on laptops. The rest wear the light version. Your eye reads the one or two people in front of you, and the rest of a squad reads as silhouette and movement. The light version has the same shape and colours with fewer small pieces, so it keeps both.
- Fighters are ranked by distance four times a second, so whoever steps up to you gets the full outfit within a quarter of a second.
- Their cloth keeps swaying. Only real distance turns that off.
- New test: `crowd.py` (five troopers close, the three nearest in full).

## 0.81.0 (22 Dec 2026): the far city
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how far away the city turns into monoliths | `src/explore/town.js` `NEAR` |
| how the monoliths look (stone, windows, roof light, haze) | `src/explore/skyline.js` (the two shaders) |

- **Past a certain distance a building becomes a monolith:** one block of its exact size, in slate-blue stone. It keeps what a far building keeps in a painting (aerial perspective, the way Leonardo wrote about it and the Hudson River and Ghibli background painters use it): its shape, its floor lines and pilasters, dark glass that holds a little sky, and a few lit windows in Signal teal or warm gold.
  - Some roofs carry a thread of Signal light.
  - At night more windows light up, and the skyline glows over the dark island.
  - The haze takes the stone but never all of it, so the city stays a silhouette against the sky, and the lights last longer than the stone.
- **Distances:** phones switch at 70 m. Mid-range laptops switch at 160 m, and strong laptops at 250 m, so they keep the real city most of the way to the haze.
- **Cost:** all the monoliths together are one draw call and 12 triangles a building. The real models past the line aren't drawn at all. The switch happens inside the haze, and each monolith grows in over 8 m, so there's no pop.
- **Phone perf test passes again,** for the first time since 0.44. The river view went from 379k to 271k triangles (the limit is 320k), and the worst draw-call count went from 200 to 182.

## 0.80.0 (22 Dec 2026): the perf meter, and quality that scales with style
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what the meter shows | `src/perfmeter.js` |
| the quality ladder (what goes first, how far) | `src/quality.js` `adaptiveResolution` (`HAZE`, `HCOST`, `RCOST`) |

- **Add `?perf` to the link** and a small panel appears in the corner. It shows:
  - frames per second, and the "1% low" (the slow frames you feel as a stutter)
  - frame time and script time in ms: if the frame is slow but the script isn't, the graphics chip is the slow part
  - the graphics chip's own time, where the phone allows it
  - draw calls and triangles
  - the picture's sharpness and haze, and what the quality director is doing
  Tap the panel to copy a one-line report you can send me.
- **The quality director scales with style.** Before, a slow frame only made the picture blurrier. Now there are three levers, and when the game is slow it takes the cheapest-looking step first (the AAA order: draw distance and effects before resolution):
  1. **The haze comes in a little.** The far island melts into the painted air sooner, and everything past the haze isn't even looked at. So a slower phone gets a moodier, more mysterious island, not a broken one. It rolls in over about 4 seconds, like weather.
  2. **Then the resolution, a small step at a time.** The ink lines and paint grain are worked out for the real pixel size, so it still looks drawn.
  3. **Then the grass and plumes thin out.**
- Any step that didn't make things at least 5% faster is undone, and that lever is left alone for 30 seconds. The grass only comes back after 20 seconds of smooth play, so a hot phone can cool down.
- **Strong devices go the other way:** full sharpness, and the haze opens 15% wider than normal, so you see more of the island.

## 0.79.0 (22 Dec 2026): lighter on phones
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| when an enemy's gun stops being drawn | `src/world/character.js` `arm()` |
| how far troopers keep their outline on a phone | `src/world/wardrobe.js` `FAR` |
| mid-distance tree crowns | `src/explore/puffs.js` `giant` |

This follows the official Babylon.js "Optimizing your scene" guide: draw less of what can't be seen, and use level of detail.
- **Enemy guns:** past 9 m their small parts (slide, cell, sights) aren't drawn, since they're a pixel or two. Past 26 m the whole gun isn't drawn. Close up, everything is there.
- **First person:** the rack and the rifle on your back can't be seen from your eyes, so they aren't drawn (about 11k triangles saved). They still cast their shadow.
- **Phones:** troopers' outlines stop at 21 m instead of 29 m. Giant trees 18 to 42 m away use one step coarser crowns.
- The new rings in the camps and lairs, the Choir's rings and the boss shockwaves use 28 segments instead of 48 to 56. That's about a third of the triangles, and they look the same.
- **Measured on the phone setting:** draws 200 at worst, script 6.4 ms at worst (both within budget). Triangles at the river with a squad close: 379k. The test allows 320k. This view has failed that limit since 0.44 (348k back then), because of the city and the troopers. Getting under it would need a lighter city model or fewer troopers drawn at once, which is a bigger job. Not yet measured on the real Motorola.

## 0.78.0 (21 Dec 2026): a real back holster for the rifle
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the rack's look, size, clamps | `src/world/holster.js` `buildRack` |
| when the clamps open and shut | `src/world/holster.js` `rackUpdate` |

- **The rifle is now held by something.** A dark plate sits between his shoulder blades with a Signal-teal line down it, and two gold-banded clamps hold the gun: one at the receiver, one at the handguard. Before, the rifle floated on his shirt.
- **The clamps move.** They open as his hand brings the rifle over his shoulder and snap shut the moment he lets go. They open again as his hand comes to draw it, and rest shut when the rack is empty.
- The rack is on his back from the start, whether the rifle is in it or not. The pistol keeps its drop-leg holster on his right thigh, so both guns are always held.
- The rack is built in the gun's own space, so it always fits the rifle exactly. It costs about 150 triangles.
- Tried and taken out: a sling strap across the chest. A rigid strap on a bending body floats off it. A real one needs to be a skinned garment like his clothes.
- New test: `rack.py`.

## 0.77.0 (21 Dec 2026): eyes and hands in first person
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| where the rifle sits in first person | `src/game/fps.js` `POSES.rifle.hip` |
| the gloves (fingerless or not) | `src/world/looks.js` `hero.fingerless`, `src/world/chars.js` |
| the left thumb on a rifle | `src/world/limbs.js` `solveSupport` |

How the pros do it (CryEngine's first-person pipeline, the GDC talks on Destiny and Battlefield first-person animation): the gun sets where the hands go, IK keeps the support hand on the gun, there's one set pose per view mode, and the hands are lit for the camera.
- **Eyewear is never in the way.** The shades follow his head without being attached to it, so first person used to miss them. Now they're named directly, kept hidden every frame in first person, and hidden on the way in as soon as the camera gets near his face.
- **Fingerless gloves.** The glove now stops at the middle knuckle, and the last two joints of each finger are bare skin. You can see real fingers wrap the grip and the handguard, where before you saw a black mitten.
- **The left thumb on the rifle** now lies along the handguard and points at the target, the way a rifleman holds it. Before, it pointed at the sky.
- **The rifle in first person** sits a little further out and turned in a touch, so your support hand is in view on the handguard (like CoD).
- **Hands lit for the camera.** In first person, his own hands and gun get a soft fill light near the eye, so they never sink into his own shadow. It costs nothing extra.
- Tests: `fps.py` now checks for the shades in both views and during the switch.

## 0.76.0 (21 Dec 2026): the story
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the story cards | `src/game/title.js` `STORY` |

- **The story is told at the start.** A new game opens with four short cards before you play: the dark that listens (the Vanta), the nine Signals, the Dark Watch who guard them without remembering why, and the Hollow Choir and their First Voice. The last card is about you, the one the Signals now answer to. Tap for the next card, or press SKIP. You only see them once.
- NEW GAME now clears everything: the Choir's progress, the First Voice and the story too.
- Put together, the whole arc runs: free Signals from the Watch, hold them against the Choir, beat the Warden at his Keep, then silence the First Voice at the Undersong.

## 0.75.0 (21 Dec 2026): the First Voice
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| her numbers (health, bolts, ring) | `src/game/choir.js` `CHOIR.voice` |
| her Verse, when she calls the Choir, the ending | `src/game/mission.js` `updateVoice` |
| how she looks | `src/world/looks.js` `LOOKS.voice` |

- **The story now has an ending.** Beating the Warden breaks the Watch, and with the Watch gone nothing holds back the Choir. The goal changes to **THE FIRST VOICE SINGS AT THE UNDERSONG**.
- **THE FIRST VOICE** leads the Choir. She is the only one in bone white and gold, with a violet light in her mask, and stands taller than the rest. She sings like a cantor, only more: five bolts a song and the ring more often.
- **Her VERSE:** she stops and lifts a huge violet word over her head (1.2 s). Then three waves of song run along the ground, one per beat. Jump each one on the beat, or dash through it.
- **At two thirds** she calls her Choir (two cantors and a hollow). **At one third** comes the last verse: seven bolts a song, four waves, and less time between them.
- Silence her and you see **THE SONG IS ENDED**. Walk away and she waits for you.
- The Undersong's tiers are now real ground, round and climbable, so she and you both stand on them.
- New test: `voice.py`.

## 0.74.0 (21 Dec 2026): camps and lairs
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| where the places are, what they're called | `src/explore/strongholds.js` `PLACES` |
| how each one is built | `src/explore/strongholds.js` `place()` |

- **Four new places on the map.** Each is easy to tell apart from far away by its shape and its light.
  - **THE EMBER WALL** (Dark Watch camp, on the road east of Relay Hill): a ring of black plate walls with one gate, a watchtower whose searchlight sweeps the road, tents, crates, braziers and the Watch's banners.
  - **THE HUSH** (Hollow Choir camp, past the river bend): nine standing stones leaning in with violet words cut into them, a violet flame on a low altar, and cloth strung between poles.
  - **THE WARDEN'S KEEP** (the Twisted Grove): four broken towers with chains strung between them, ember braziers, and his seat at the north end. It is the Warden's fight ground.
  - **THE UNDERSONG** (the First Voice's lair, west by the sea): a round stage rising in five rings, six pipes of violet light around it, and a ring of words turning above the middle.
- On the map, a square marks a camp and a ring marks a lair. Ember means the Watch and violet means the Choir. They show on the mini map too.
- Walking in shows the place's name and whose ground it is.
- Walls, towers, stones and tiers are solid, and you can climb onto them. Trees no longer grow inside these places.
- New test: `holds.py`.

## 0.73.0 (21 Dec 2026): the Dark Watch and the Hollow Choir
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what the Choir does, their numbers | `src/game/choir.js` `CHOIR` |
| how they look | `src/world/looks.js` `LOOKS.choir`, `LOOKS.hollow` |
| when they come | `src/game/mission.js` |

- **Two sides, both with a cause.** The soldiers who hold the Signals are now the **Dark Watch** (HALCYON was what outsiders called them). They are the Warden's men, and they keep the dark asleep. The **Hollow Choir** are rogue magicians who believe the dark is a people locked away. Every Signal you free, they come to sing open.
- **CANTOR.** Stays away from you and sings. A violet word opens in his hand, then three Voice Bolts curve after you. Dash through them, step aside, or turn them back with the Almighty. Close in and he blinks away. He also names the ground under your feet: leave the ring before it answers.
- **HOLLOW.** Carries a blade of violet light and fights hand to hand. From up to 10 m he fades for half a second, then appears behind you and cuts. Turn, guard, or dash as he fades.
- **Choir colours are violet. The Watch keeps ember.** The Choir wear bone masks with no mouth, long coats the colour of a bruise with violet linings, and gold stitching. They don't use guns or armour.
- **When:** a few seconds after you touch a freed Signal, three of them come. Silence them and the Signal holds. Walk away and they wait for you there.
- Fixed: a fighter put somewhere new took his first step from wherever he had been parked.
- New test: `choir.py`. Their sounds are made from the powers' sounds for now.

## 0.72.0 (21 Dec 2026): the gunsmith: build your guns like Call of Duty
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what a part does | `src/game/arsenal.js` `PARTS` |
| which parts each gun takes | `src/game/arsenal.js` `WEAPONS[...].slots` |
| the page | `src/game/gunsmith.js` |

- **Open it:** L on a keyboard, hold START on a pad, hold the GUN button on a phone, or GUNSMITH in OPTIONS. The fight holds still while it is open.
- **Pick a gun, then a part for each place:** sight (iron, Halo Glass, Far Eye), muzzle (bare or claws, Breaker, Hush), grip (Root, Slant: rifle only), cell (normal, Deep, Thin), stock (full, Bone: rifle only).
- **Every part gives and takes.** Breaker holds the kick down but is looser from the hip. Hush makes enemies hear you later but hits softer far away. Far Eye zooms in but is slower to raise. The deep cell holds 45 but is slow to change.
- **Before you choose, see the cost.** Hover a part: the bars show what it adds in gold and what it takes in red. Damage, rate, reload, range and aim time are shown as numbers.
- **The gun in your hands changes at once,** and your build is saved on this device.
- On a pad: LB/RB pick the gun, the D-pad picks the place and the part, B closes.

## 0.71.0 (21 Dec 2026): the Vanta guns: a new assault rifle, the pistol refined, real reloads
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| damage, fire rate, kick, range, cell size, reload time | `src/game/arsenal.js` `WEAPONS` |
| the parts and what each one does | `src/game/arsenal.js` `PARTS` |
| the shape of a gun or a part | `tools/gun/guns.py`, then run paint.py and export.py (README there) |
| where the hands go, the reload's steps, moving parts | `src/world/gun.js` `GUNS`, `reloadAt`, `leftHand` |
| where a gun sits in first person | `src/game/fps.js` `POSES` |
| the light in the gun (colours, the pulse, the cell) | `src/style/gunpaint.js` |
| the shots, the steam, the thrown cell | `src/game/laser.js` |
| gun sounds | `tools/make_gun_sfx.py` |

- **YARI, the assault rifle.** Full auto, about 630 rounds a minute, 30 shots a cell. A long angular body, brass and wine lacquer, the word *yari* (fire) cut in its side and lit from inside, three claws at the muzzle. Stock in the shoulder, both hands on it, and carried across the chest.
- **The pistol, refined.** A light channel along the slide, *rilu* on the frame, a glass cell in the grip.
- **Vanta cartridges.** Each gun runs on a glass cell of Vanta. You see it empty as you fire, and it burns from teal through gold to white as it runs low. Every shot sends a pulse of light from the cell to the muzzle. After a long burst the barrel glows red and the rifle's fins lift and let out steam.
- **Reloads have steps.** Left hand to the cell, pull it, throw the hot, steaming cell clear, take a fresh one from the belt, push it home, and the light floods the gun. Empty, he also racks the bolt. Once the new cell is in, you can fire and skip the rest. You can reload while aiming.
- **Shots are laser bolts** in the cell's colour, with a white heart. The recoil climbs in a pattern you can learn.
- **Two guns.** The rifle starts in your hands and the pistol on your thigh. Swap with G, hold X on a pad, or the new GUN button. Holstered, the rifle goes on your back.
- Parts are already modelled and work in code (sights, muzzles, grips, cells, stocks). Choosing them comes in the next update.
- New sounds for both guns, the cell going out and in, and the bolt. New test: `guns.py`. Not checked on a phone, a controller, or by ear.

## 0.70.0 (21 Dec 2026): when his power hits the world, it breaks like the real thing
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how many pieces, how big, how far, how long they stay | `src/world/rubble.js` `hit`, `ground`, `HOLD` |
| what the holes look like | `src/world/rubble.js` `holes()` |
| cracks in the ground | `src/world/cracks.js` |

- **Pieces that broke, not boxes.** Rough stones with flat faces, many small and a few big, as real masonry breaks. Small ones fly, big ones drop and lie there. Each has the colour of what it came from.
- **Holes with a shape.** Brick comes away course by course; concrete breaks in a shell with cracks and steel bars; earth makes a bowl with its rim pushed up in slabs.
- **More things break the world:** the push and the Almighty hit the walls round you, a loaded fist takes a piece out of a wall, a big jump and the Warden's slam break the ground, and running up a wall in the Rush cracks it under his feet.
- **Bullets leave a mark** that glows, then cools to a scorch, with chips and dust.
- **Cracks are dark and real now.** The light in them dies in under a second instead of being most of the crack.
- The island still heals itself, but after about 14 seconds.
- 64 pieces at most on a phone, 0.03 ms a frame. Not checked on the Motorola.

## 0.69.0 (21 Dec 2026): first person, free on the walls, a cleaner phone screen
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| where the gun sits in first person (hip, sprint, reload, near a wall), how much it sways | `src/game/fps.js` `POSE`, `S.gun` |
| where the eyes are, how much of his step you feel | `src/game/fps.js` `EYE`, `S.camera` |
| how the arms reach the gun | `src/world/style.js` `fpsArms` |
| speeds on a wall, the wall flash step, the charged wall jump | `src/game/wallwalk.js` `WALLWALK` |
| touch buttons | `src/game/input.js` `LAYOUT` |

- **First person, the whole game.** T on a keyboard, hold VIEW on a pad, the VIEW button on a phone. Press again to go back. It remembers your choice.
- **It is his real body.** His real hands hold the gun, throw the punches and cast the spells; aiming puts the gun's own sights on the middle of the screen. The gun lags behind your look, breathes, rides the stride, tips away in a sprint and pulls back from a wall.
- **On a wall the wall becomes the ground.** The view turns with him, so forward is along the wall.
- **Walls: his arms are free.** They were placed for a man standing on the ground, so they stuck out as if holding a gun. Now punches, the power strike, push, Almighty, spells, guard, aiming, shooting and reloading all work up there. New: tap SLIDE for a flash step along the wall, hold JUMP to charge a jump off it.
- **Phone:** the holster button left the mini map; HOLSTER and VIEW sit in a row beside the left FIRE.
- New test: `fps.py`. Not checked on a real phone or a real controller.

## 0.68.0 (21 Dec 2026): the powers sound like what they are, exactly when they happen
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what a power's sound is made of, how loud, how deep | `tools/make_power_sfx.py` (one line per sound), then run it |
| how a held power's volume and pitch follow the charge | `src/game/audio.js` `HELD` |
| which sound plays for what | `src/game/audio.js` `SOUNDS` |
| credits | `public/sfx/CREDITS.md` |

- **New sounds for every power**, mixed from the packs Khaya picked (all CC0): Rush, push, Almighty, power strike, power-up, super jump, reflect, lightning, EMBER, THREAD, STILLNESS, plus the slide, jump and landing. The coded beeps are off the powers.
- **Moments land on their frame.** The Almighty now booms when the blast leaves him, the push when it leaves his hand, EMBER when it hits. The boom file had 0.4 s of near-silence before it: cut.
- **Held powers have no timer.** Rush, charge, sphere, thread and fire are loops whose volume, pitch and brightness follow the real charge every frame, and stop when the power stops. A ring tells you the charge is full.
- **You hear things coming.** The push draws breath, a trooper's dark fist swells until it lands, and in STILLNESS the world goes muffled and a rise peaks on the instant time starts again.
- **Distance and side.** Fire, reflects and hits are quieter far away and come from the side they are on.
- **Made for a phone speaker.** 94-98% of the booms was too deep for one; the blasts now carry a mid-range roar.
- Fixed: a power's hum could go on behind a menu.
- New test: `sound.py` (timing, not taste). Sound files: 680 KB in all, loaded after the first touch. Not checked: how it sounds to an ear, or on the Motorola.

## 0.67.0 (21 Dec 2026): the spell book: your spells are code, and you can change them
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the page itself: tabs, sliders, buttons, the ready-made spells (`IDEAS`) | `src/game/spellbook.js` |
| the practice figures | `src/game/practice.js` |
| the words, their values, limits and prices (add a word here and the page shows it) | `src/game/spell.js` `WORDS`, then what it does in `src/game/spellfx.js` |

- **Open it:** B, D-pad up, or HOLD the NEXT button on a phone. The fight stands still while you read.
- **What you see is the spell.** Short lines of code in Vantic words: `yari(size=1.2, speed=48)`, `on hit:`, `repeat 3:`, `if near < 6:`. Touch a line and its values come up as sliders; the number in the code, the price and the real spell move together.
- **TRY** slides the page away and casts it on three practice figures in the real world, then says what it did: damage, how many hit, Signal used. It costs nothing and the real fight is frozen.
- **TYPE** is the plain text, for writing it by hand. A mistake is named in plain words with its line, and the last version that worked stays in your hand.
- **IDEAS:** five ready spells to learn from (WILDFIRE, COME HERE, TIME BOMB, CLIMBING FIRE, READ THE ROOM). **RESET** brings the first one back. Your spells are kept on the device.
- **Fair by price, not by rules:** every word costs Signal, so nothing is forbidden, you just have to afford it.
- New test: `spellbook.py` (phone and laptop sizes). `perf.py` still fails its triangle limit near the river; 0.59 does too, and drawing cost was compared with 0.59: no change. Not measured: a real phone.

## 0.66.0 (21 Dec 2026): one energy bar and the first three spells
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what a spell does (it is short code, in plain text) | `src/game/magic.js` `SPELLS` |
| what a word costs, its values and limits | `src/game/spell.js` `WORDS` |
| how fire, the line, stopped time look and hit | `src/game/spellfx.js` (`FIRE`, `LINE`, `HELD`) |
| the energy bar and the spell slot | `src/game/hud.js` `energy()`, `spell()` |

- **One bar.** Rush, Almighty and spells all spend the same Signal (the teal bar under health). The notch on it is what the spell in his hand costs. The shield bar is grey now, so teal only ever means Signal.
- **EMBER** (*yari*, fire): a drawn gold flame. It hits, burns on, and leaps to the next trooper.
- **THREAD** (*situ*): a line of force. It drags a trooper to your fists. At a wall it drags you there. Shield carriers are too heavy: you go to them.
- **STILLNESS** (*tave*): time stops in a circle round you. Troopers and their bolts hang. Your blows are held, and all land at once, 25% harder, when time starts again.
- **Cast:** E, LB, or the spell's own button on a phone. **Change spell:** 1 2 3, Z, mouse wheel, D-pad left / right, or NEXT. It works in the middle of a combo.
- **A spell is a small program**, read by the game's own language. Each word is paid for when it is said, so a bigger spell costs more and stops when the bar is empty.
- Fixed: the HOLSTER button sat on the small map on phones.
- New tests: `spells.py` (laptop and phone settings), `spell_lang.mjs`. Not measured: speed on a real phone.

## 0.65.0 (21 Dec 2026): the word becomes the thing (one look for every power)
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the seal, the impact star, the shell, the orb; the colour of each kind of magic | `src/game/glyphs.js` (`SCHOOL` for colours) |
| which word each power says | `src/game/combat.js` `seals()` and the push |
| how much steam is round him | `src/world/rushfx.js` "1 CORE" |

- **Powers look like Vantic being said.** On this island magic is a language, so each power now draws his mark, the open ring with its stem, with the word's own letters running round it. The loaded fist says *rilu* (signal), the Almighty *en ota* (no, to all of it), the push *en* (no). Learn the letters and you can read what is coming.
- **Every blow that lands draws one impact star**, ink edge first, gone in a few frames. A miss draws nothing.
- **You can always see him.** The full-charge blast was two flat balls over his body: now a star and a thin broken shell. The thick steam that swallowed him belongs to the Rush only.
- **The held orb is drawn**, with bands of force running round it.
- New test: `glyphs.py`, on laptop and phone settings. `tests/_look.py` takes pictures of the powers.

## 0.64.0 (21 Dec 2026): blows that land
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how far he should stand from his man as each blow lands | `src/game/melee.js` `near` |
| how far and fast he can step in, how wide he looks for a target | `src/game/combat.js` `STEP` |
| feet held to the ground in a captured move | `src/world/feet.js` `f.clip` |
| the jolt that comes back up his arm | `src/world/limbs.js` `jolt`, `afterClip` |

- **He reaches the man he is hitting.** On 0.63 the fist stopped 0.5 to 1.8 m short. Now each blow picks a target, turns to him and arrives at the right distance on the frame it lands: 0.14 to 0.5 m from fist or foot to his body, through the whole combo. The charged strike closes about 4.5 m.
- **The stick picks the target** when there are several. With nobody there he only takes a short step.
- **Planted shoes hold the ground** during a blow, with quick little steps to keep up.
- **Hits have weight for both of them.** The blow kicks back up his arm and chest, and a trooper is driven back over about 0.2 s (he used to jump 42 cm in one frame).
- The Rush no longer throws a second flying knee at the man it has just sent flying.
- New test: `contact.py`. `hidden_code.py` now also catches a closing brace hidden behind a comment.

## 0.63.0 (21 Dec 2026): recorded motion above the waist, momentum in starts, stops and turns
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how much of the captured walk / jog / sprint his upper body uses | `src/world/chars.js` `RECORDED` |
| how much of the arm swing is drawn by code on top | `src/world/style.js` `ARMS_OVER` |
| how far a stop, start or turn throws his chest and arms, and how soon he settles | `src/world/alive.js` `ALIVE.sway` |
| how still the head holds | `src/world/alive.js` `level()` |

- **His upper body runs too.** While his legs ran, everything above the waist was playing the standing clip with code-drawn arms. Now half of it is the captured run, in step with the legs, and the code's swing sits on top.
- **Momentum.** Speeding up, stopping and turning throw the chest and arms on a loose spring, so they swing past and settle.
- **Eyes on the road.** The body turns under a head that holds nearly still (4 degrees of wander at a jog).
- **Walking hips are calmer** (about 6-7 cm of travel at a walk, was 8-12), which also fixes a `push.py` check that 0.62 failed.
- Not done: separate captured start / stop / turn clips. The free packs were out of reach from the build machine, so momentum does that job.

## 0.62.0 (21 Dec 2026): he stands on his legs
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how straight the carrying leg gets, how much the hips bounce, how high his feet hang between running steps | `src/world/feet.js` `TALL` |

- **His knees straighten.** Standing was about 30 degrees bent, now about 17. In a walk the carrying leg goes nearly straight (16 before, 4 now), at a jog too (39 before, 4 now). It works by putting the hips where the carrying leg is nearly straight, which gives the rise and fall of a real walk by itself.
- **The run no longer floats.** Between two jog steps his lower foot hung up to 28 cm over the ground. Now the legs reach down for the next step (about 11 cm).
- Landings, crouches and the coiled punch still fold the knees.
- New test: `legs.py`. Known: `parkour.py` still fails its "Rush up a 57 deg slope" check, as noted in 0.58.

## 0.61.0 (21 Dec 2026): he stops being an action figure (wrists, shoulders, spine)
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how loose the wrists are, how much the shoulders and spine move, how different each stride is | `src/world/alive.js` `ALIVE` |
| when each part is allowed to move | `src/world/limbs.js` `lively()` |
| how late the elbow follows the shoulder | `src/world/style.js` `ELBOW_LATE` |

- **Wrists hang and trail.** They turned 0 degrees in every gait before. Now about 21 in a walk and 37-39 at a jog or sprint. Firm while he aims, strikes or grips.
- **Shoulders carry the arms**, and each stride starts at the waist and travels up the back. The head takes it back out, so his eyes stay level.
- **The elbow closes a beat after the shoulder**, so the hand draws a loop instead of a line.
- **No two strides are the same**, and the arms don't mirror each other.
- **Standing still he is alive:** the breath reaches his shoulders, and now and then he rolls a shoulder or turns a wrist.
- New test: `stiffness.py` measures how far every joint moves and prints the 0.59 numbers beside it.
- Known: `move.py` reports a fail; it fails the same way on 0.60, so it is not from this.

## 0.60.0 (21 Dec 2026): real fists, a round glow, power back in the arm
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what the hands do in each captured move | `src/world/limbs.js` `CLIP_HANDS` |
| the soft light every small power effect uses | `src/style/glow.js` |

- **Punches land with closed fists**, for him and for troopers. Since 0.57 every blow landed with an open hand (the captured clips have no fingers).
- **The glow at the fist is round and soft.** It was a plain see-through square.
- **The power runs down his arm again** while he loads a punch, and through his whole body in the Almighty. A comment in the middle of a line had switched it off in 0.58.
- New tests: `fists.py`, and `hidden_code.py`, which fails if a comment ever hides live code again. `fast.py` runs older tests several times quicker.

## 0.59.0 (20 Dec 2026): Rush VFX, chunks, landing physics
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the Rush look (steam core, fist/foot sparks, wake, lane, shock ring, arcs) | `src/world/rushfx.js` |
| what breaks off a building and how it falls, rests and goes home | `src/world/rubble.js` (`makeRubble`, `hit`) |
| where a Rush into a face breaks blocks off | `src/game/wallwalk.js` `W.try` (the `hooks.impact` call) |
| landing compression | `src/game/player.js` (search "LANDING = ENERGY") |

- **Rush looks like a force, not a power effect.** Layered: a steam core around the chest, sparks off the fists and feet,
  a wake at the feet, a lane of light on the ground, a shock ring on each hard push, and lightning arcs. All in Rush's teal.
- **Chunks break off a building.** A Rush into a face breaks 6-16 brick blocks off it (more when harder), leaves a dark scar,
  they fall and bounce, rest on the ground, then fly home and the scar fades. The collider never changes.
- **Landing is energy.** The knees must absorb the fall: compression follows v^2 / (2 a) with a about 4 g, capped at 18 cm.
  At 3 m/s it is about 9 cm, at 5 m/s about 14 cm.

## 0.58.0 (19 Dec 2026): wall-walk on everything
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| speeds on a wall, the wall jump, how fast he turns onto it, which roof edges take him over | `src/game/wallwalk.js` `WALLWALK` |
| when a wall takes him (walking into it, the Rush) | `src/game/wallwalk.js` `W.try` |
| corners, over the top, down to the ground | `src/game/wallwalk.js` `W.update` |
| the body's turn onto the wall and back | `src/game/wallwalk.js` `W.pose` |
| the camera on a wall | `src/game/player.js` (search 0.58 on a wall the body sticks out) |
| the Signal at his feet on a wall | `src/game/combat.js` (search 0.58 the Signal holding his feet) |

- **The Signal holds his feet to any wall.** Walk into a wall taller than a vault (building fronts, the tower, big crates, tree
  trunks) and he steps onto it: his feet on the face, his body straight out from it, walking and running on it the way he does on
  the ground, with the Signal glowing at his feet. This replaces the old wall climb (rock faces keep the rock climb: they're land).
- **Move anywhere on it.** Stick up = up the wall, sideways = along it, as the camera sees it. Sprint to run on it.
- **Round corners** onto the next face, **onto the next building** on the same street front, **onto a wall in the way** (inner corners).
- **Over the top** onto the roof, walking straight on. **Down to the ground**, stepping off.
- **Off a roof edge at a walk he goes over onto the wall below**, walking down it (Spider-Man). Sprint, Rush or jump off the edge
  to leap instead. The stick keeps meaning what it meant through the turn, so holding forward keeps him going down.
- **Rush (hold Q) on a wall:** 15 m/s, straight up if you don't steer, on the Rush meter; over the top he carries on in the Rush.
- **Leave a wall:** jump = a wall jump, out and up (another wall takes him again after 0.3 s); crouch = let go.
- No fists on a wall (his feet hold it). Climbing no longer costs stamina.
- New test: `tests/wallwalk.py` (onto the wall, along and round the corner, over the top, off a roof edge and down, wall jump,
  Rush up, the body never snaps).
- How the best do it (Spider-Man, Spyder, Catlike Coding's climbing): the body aligned to the surface, wall-relative controls,
  the input latched through transitions, corners turned over ~0.15 s. Our colliders are boxes, so every edge is exact.

## 0.57.0 (19 Dec 2026): real martial arts, a guard that powers up, troopers who fight back, power you can see move
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| a move's timing, damage, reach, cancel window, hit-stop, lunge, what it does to them | `src/game/melee.js` `SIGNAL.moves` |
| the combo order (the base path) | `src/game/melee.js` `SIGNAL.combo` |
| troopers' hand-to-hand moves and how long their tell is | `src/game/melee.js` `DARK` |
| a new path's own melee (later) | `src/game/melee.js`: copy `SIGNAL`, change clips/numbers/colour, hand it to `makeFighter` |
| guard, power up, dodge, kip-up, flying knee, when troopers close in and attack | `src/game/combat.js` (search 0.57) |
| how fast the power-up fills the Signal | `src/game/combat.js` `CHARGE_UP` |
| the motes that run through the bodies | `src/world/flow.js` |
| how the clip's own pose is kept over the walking layers, the blend between moves | `src/world/chars.js` (search CLIP HOLD) |
| how hits land on them (which reaction) | `src/world/character.js` `react()` |
| the hair lifting with the power | `src/world/wind.js` `HAIR_SWAY` (cSurge) |
| the animations themselves | `public/anims_m.glb`, made by `tools/retarget_mixamo.mjs` (the Mixamo pack Khaya picked, put onto our rig) |

- **Mocap martial arts.** The melee now plays real captured moves from the Mixamo pack, put onto the hero's skeleton (16 clips, 464 KB):
  lead jab, cross, a punch flurry, a roundhouse that throws, the flying knee, block, back dodge, corkscrew kip-up, the power-up, the
  two-hand area cast, and the hit reactions. The walking and gun layers no longer override a move: the clip's own arms and legs are
  shown, and one move blends into the next over about 0.1 s instead of cutting.
- **Melee, tap (V / R3 / MELEE):** jab, cross, flurry, roundhouse. Each move has a wind-up, the hit (on the frame the fist or foot is
  furthest out), and a recovery. Press during a move and it is buffered: the next move starts the moment the window opens, so timing
  your presses is the skill. Each hit has its own hit-stop and the trooper reacts to what hit him (head snap, body, rib, thrown).
- **Melee, hold:** the coil and the power strike stay (0.56), now on the new body.
- **Guard (hold R / pad X / hold RELOAD on touch):** gun away, fists up. From in front it takes 80% off. Hit him with a heavy and
  his guard breaks.
- **Power up: keep holding the guard.** After 0.5 s he drops into the power-up stance, fists clenched, the Signal pouring through
  him, his hair lifting. It refills the Signal and the Rush and then overcharges: every Rush ability that follows is stronger.
- **Dodge: Q while guarding.** A quick step back, untouchable while it lasts. **Jump during or just after it:** the corkscrew kip-up.
- **The flying knee: Rush into a trooper.** Knee, elbow, punch. He loses his speed doing it; **still holding Q, he bursts back into the
  Rush**; let go and he stops. Jump instead and the Rush leap clears him.
- **Troopers fight back hand to hand (the dark path).** Get within 2.4 m and they square up and throw jabs, hooks and kicks. Every attack
  has a tell you can learn: purple power runs down the limb that's coming, with a low sound, about half a second before it lands. Block it,
  dodge it, or beat it. Chain more than two hits on one and he may read the combo and block.
- **Living magic.** Motes of power travel along the bones: down the arm into the striking fist, down the leg into a kick, up the spine
  in the power-up, and through the troopers in purple before they hit.
- New test: `tests/melee.py` (combo, clip hold, heavy, knee, guard, charge, dodge/kip, dark melee, smoothness of every bone, errors).
- Credits: animations from Adobe Mixamo (free to use in projects; the raw FBX files are not in the repo, only the retargeted file).

## 0.56.0 (19 Dec 2026): the Almighty, fists that charge, a superhuman base kit, real sounds
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the Almighty: how long it takes to fill, sphere size, reach, power, drain, walking speed | `src/game/combat.js` `ALMIGHTY` |
| the combo and the charged strike: timings, damage, reach, when the bolt / the burst come in, the fist's guard | `src/game/combat.js` `MELEE` |
| the Almighty pose (two hands round the orb) | `src/world/style.js` (search 0.56 THE ALMIGHTY) |
| the coil, the strike, the hook | `src/world/limbs.js` (search 0.56) |
| how the sphere looks | `src/game/push.js` (pushHold shader, holdUpdate) |
| the burst at his knuckles | `src/game/bolt.js` `boom()` |
| what bounces off (bolts, lancers) | `src/game/brain.js` (search 0.56) |
| jump / charged jump / Rush hop / flash step numbers | `src/game/player.js` `jh` (search 0.56 superhuman), `CHARGE`, `RUSH.jumpH`, `FLASH` |
| the recorded sounds and the hums | `src/game/audio.js` (search 0.56), files in `public/sfx` (credits in `public/sfx/CREDITS.md`) |

- **The Almighty (hold PULSE: F / Y / the PULSE button):** after 0.2 s the gun goes into the holster, his other hand comes in and the Signal
  gathers between his palms. A 360 deg sphere of force forms round him and grows over 2 s (1.3 m to 2.1 m across). It stays up as long as you
  hold, with lines of force running over it and a deep hum. He can walk inside it, slowly, and anyone who walks into it is shoved out.
  **Nothing gets through it:** troopers' bolts go back at whoever fired them (twice the damage), and a lancer who charges into it bounces off,
  thrown and hurt. Let go and the whole sphere goes out at once: up to 38 m and 2.3x as hard as a tap push. It drains the Signal a little
  while held. **Tap PULSE is still the push** (now 16 m, 3.5 s cooldown, was 13 m / 5 s).
- **Melee (V / R3 / the MELEE button), tap:** a real combo. Jab (lead hand), cross (rear hand), hook (lead hand, the elbow out at shoulder
  height, hips turning through). A tap within 0.65 s of the last carries the chain on. The hook ends it and throws. Quick strikes keep the gun: the
  cross is thrown with the gun hand, as before (putting the gun away mid-combo dragged the cross down into a guard).
- **Melee, hold: the coil.** The Rush power gathers in the next fist of the chain, which glows and shakes as it fills. He coils: the fist
  chambered at his hip, elbow back, shoulders wound away from the target, the guard hand out in front, weight sunk 7-18 cm (knees bend,
  feet stay planted). He squares up to the crosshair and stalks forward slowly. A loaded right fist puts the gun in the holster first. **The loaded fist turns back anything from in front**
  (bolts, lancers). From behind you're open.
- **Melee, let go: the strike.** The whole body unwinds into one straight punch down the crosshair line while the guard hand snaps back to the
  hip, and the body goes with it (a lunge). Damage 70 at a touch up to 260 full, reach 3.2 m up to 9 m. Past 30% the Signal leaves the fist as
  a bolt (the old held-PULSE bolt now lives here). Past 75% it **bursts at his knuckles**, a white-hot blast (kept under ~3.6 m across so it never swallows the camera) that hits everyone within 4.5 m.
- **Superhuman base kit (Khaya: "I should be the ceiling"):**
  - tap jump about 1.7 m (was 1.2)
  - full charged jump 15 m (was 9)
  - Rush charged jump 12.5 m (was 7.5)
  - tap jump at a run about 2.3 m (was 1.75), Rush hop 3 m (was 2.3)
  - the Rush itself stays at 45 m/s: at 54 the charged Rush jump went off by itself over every crest (he left the ground), so it's held back
  - flash step about 7.5 m in the same 0.13 s blink, ready again after 0.45 s (was 4.7 m / 0.6 s). It eases off to ~37 m/s at its very end, so a Rush that grows out of it builds up to speed instead of braking (braking sat the surf stance back: `power.py` STANCE caught it)
- **Real sounds (CC0, from the packs Khaya picked):** Kenney Impact + Sci-fi, Independent.nu hits/punches, artisticdude swishes, bart's shield
  sounds. 27 small mono MP3s, about 380 KB, loaded after the first click or touch. They layer over the coded sounds, so nothing goes silent
  before they load. Every take is picked at random with a slight pitch change. The sphere and the loaded fist hum while held, pitch rising
  with the charge.
- The orb's halo now blends normally instead of adding light, so it shows against a bright day sky (it used to wash out to white). Same for the Rush bolt.
- Help text (O) updated for all three control schemes. Touch layout unchanged (MELEE can now be held, like PULSE).
- **New test `tests/almighty.py`:** SPHERE, REFLECT, LANCE, ALMIGHTY, COMBO, COIL, FISTGUARD, STRIKE, NUMBERS, SMOOTH, ERRORS. `power.py` updated
  for the new numbers (its BOLT check now checks the Almighty; RUSHJUMP still asks for > 5 m: on that test's rolling ground the charge goes off at
  the first crest he leaves, so it can't show the full 12.5).
- Outside view (a grain of salt): an untouchable sphere with no time limit is very strong once PvP comes. The drain on the Signal is the
  hook for balancing it later (e.g. no sphere at 0 Signal).

## 0.55.0 (19 Dec 2026): the running leap, at ease, hands that answer
| I want to change... | File |
|---|---|
| the air-run (leg loop, cycle speed, arm circles) | `src/world/surf.js` `leap()` |
| the at-ease pose (hip hand, hanging arm) | `src/world/style.js` (search 0.54 AT EASE) |
| landing finger splay, resting finger drift | `src/world/limbs.js` (search 0.54 hands that answer) |

- **Running leap:** a jump at a run keeps RUNNING in the air (a long jumper's hitch-kick, the air-run of Fortnite's and anime's big
  leaps): legs loop under the hips (knee drives forward, foot comes up behind) at ~1.7 cycles a second, arms swing high and wide in
  opposite circles against the legs. Eases in after take-off, out just before landing (the landing clip takes it). Rest-pose IK: no flips.
  A standing jump keeps the ninja tuck; the Rush keeps its stance.
- **At ease (replaces the folded arms, Khaya):** left alone for 3 s the gun goes into the thigh holster, then the right hand settles on the
  hip (heel of the hand on the belt, fingers forward and down, elbow out), the left arm hangs loose; the head keeps glancing round and the
  chest follows the glance a little. Any input breaks it at once, as before.
- **Hands:** landing, the fingers splay to take it and settle in ~0.3 s; at rest every free finger drifts a little (never a statue).
- Tests: `power` adds LEAP and EASE: PASS. limbs, hands, push, holster, smoke PASS.

## 0.54.0 (19 Dec 2026): the base power grows up: Signal bolt, push mid-dash, charged Rush jump, ground cracks
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| the bolt: tap time, charge time, speed, damage, size, cost, cooldown | `src/game/bolt.js` `BOLT` |
| what a bolt does when it hits (throw, chain, shields) | `src/game/combat.js` (search 0.54 THE SIGNAL BOLT) |
| tap PULSE = push vs hold = bolt | `src/game/combat.js` (search 0.54 PULSE) |
| the gather and throw arm poses | `src/world/limbs.js` (search 0.54 SIGNAL BOLT) |
| charged Rush jump height | `src/game/player.js` `CHARGE.rushCeil` |
| cracks: size, life, how often in the Rush | `src/world/cracks.js`; `src/game/player.js` (search 0.54 CRACKS) |

- **Signal bolt** (new, `game/bolt.js`): HOLD PULSE (F / Y / the PULSE button). After 0.2 s the Signal gathers in his left palm: a small
  sun that grows for 1.2 s; the hand is drawn back low by the hip, palm up, cupped round it, the shoulders coil away from the target, the
  fingers twitch with the charge; locks, arcs and the rim aura rise with it. LET GO: the arm drives out to the crosshair, the hand flies
  open, the bolt goes. Small = 55 m/s, 30 damage; full = 105 m/s, 140, knocks the trooper flat, goes on through, and its charge jumps to the
  two nearest troopers (35 each). Costs 8-30% of the Signal (the Rush meter: one energy); short of it, a weaker bolt. Works standing,
  running, mid-Rush, mid-dash, in the air.
- **Tap PULSE is still the push**, now also mid flash step (it carries the dash's charge like a Rush push).
- **Charged Rush jump:** in the Rush, hold jump: he sinks deeper in the stance and the arms load up behind him; let go: up to 7.5 m,
  keeping the speed. A Rush jump now goes on release (a tap is the normal Rush jump).
- **Ground cracks** (new, `world/cracks.js`): after 0.35 s of Rush each stride breaks the ground along his line, hairlines growing into
  wide breaks with Signal light in them by ~4 s; a charging jump splits the ground under his feet as it builds; a charged take-off and a
  bolt's burst leave a star. They cool and close in ~3 s. One pooled mesh.
- Rush stance: legs blend through the clip's foot spot on the way in and out (no knee jump at the start); the leg speed limit now also
  covers the Rush (take-off and landing of a Rush jump).
- Tests: `power` adds BOLT, DASHPUSH, RUSHJUMP, CRACKS: all PASS. `rush` updated (Rush jump on release). rush, limbs, smoke, hold, push PASS.

## 0.53.1 (18 Dec 2026): leftovers fixed
- **Feet in the hillside during the Rush:** the step-up smoothing (meant for kerbs) treated every 0.2 m rise of a hillside at 45 m/s as a step and kept his body sunk below the ground. Off mid-Rush. On steep banks each foot now comes in toward his middle until its ground is in reach (a narrower stance across a slope). While the stance eases in or out, each foot goes between where the clip put it and the stance spot, so it never sinks when the hips are partly lowered.
- **Tests that the new speeds broke:** `stance.py` ran him into the river at 16 m/s (now uses the same open run as `power.py`); `anime.py` dropped him from 7 m while still moving (the hero landing is for a standing drop: now zeroed first).
- All pass: rush, stance, anime, power, joints, limbs, hands, hold, clothes, shades, smoke, light, push.

## 0.53.0 (18 Dec 2026): clothes with thickness, an outline against the backdrop, less painted
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how thick each garment's edge is, how round, how light the tip / dark the inside | `src/world/wardrobe.js` `lip()` |
| which garments get a lip (hair, helmets, shoes, armour plates don't) | `src/world/wardrobe.js` (search 0.52: where this item's triangles start) |
| the outline: how dark against a bright backdrop, how light against a dark one | `src/style/ink.js` (0.52 OUTLINE AGAINST THE BACKDROP) |
| how bright the backdrop counts as (sky / land) | `src/style/toon.js` updateCharacterLight (BACKDROP) |
| how much of the painted fold picture shows | `src/style/toon.js` CLOTH (`paint`) |

- **Thickness (every character):** each open edge of a garment (hem, cuff, collar, waistband, strap edge) rolls over in a rounded lip and
  turns inward by the cloth's thickness (suit ~4 mm, belt ~9 mm, coat ~1 cm: higher layers are thicker). Three rings: the face, the tip (a
  touch lighter, it catches the light: that crisp hem edge), the inside (a touch darker). Skinned like the edge, built once per uniform.
  Each layer now reads as cloth sitting ON the one below, not paint. Near view only (the far version has no lips).
- **Outline against the backdrop (every character):** the pen line round clothes is a dark shade of the cloth against a bright world
  (day sky, sunlit ground) and a quiet light shade of it against a dark one (night, shade). Always the garment's own hue: palette unchanged.
- **Less painted:** the painted fold picture on cloth is about half as strong (folds keep their shape from the normal map).
- Budget: hero 23.2k triangles (limit 30k), trooper 20.2k (limit raised 20k -> 21k for the lips). Tests: clothes, shades, hands, limbs,
  power, hold, smoke, light PASS.
- **Not done yet / next:** a contrast check on the phone at night (the light line is tuned on a laptop render); the lip doesn't yet show
  on cut sleeves under the rolled cuff (the cuff covers that edge already).

## 0.52.1 (18 Dec 2026): no raw-clip flashes
- **Found:** changing a clip's weight or speed in the game update (after that frame's style / feet / limbs layers had already run) made Babylon write the raw clip frame onto the bones for one frame. Seen as his arm whipping ~90 deg for a single frame on landing a charged jump, and likely behind other one-frame "snaps" seen before. Fix: `chars.js` keeps the shown pose through `update()`, `restart()` and `jumpTo()` (search 0.52 HOLD THE SHOWN POSE); the clip's new time takes effect next frame through every layer.
- The arm speed limit (`limbs.js limitArms`) now runs truly last and covers hip-ready too (only aiming down the sights is exempt).
- Tests: `power` PASS (all 14), `limbs`, `hold`, `smoke`, `push`, `joints` PASS. Still failing, carried over: `rush` (feet dip into a side slope in the Rush), `anime` (its three-point-landing step times out), `stance` (sprint hip bob over the old limit at the new speed).

## 0.52.0 (18 Dec 2026): joints that hold, the Signal Rush as a surf, 2x sprint, 3x Rush, charged jump, one Signal look
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how wide each joint's skin/cloth hand-over is (shoulder, elbow, wrist, knee, ankle) | `src/world/skinfix.js` `JOINTS` |
| how much the shoulder lifts with the arm / forearm twist share | `src/world/anatomy.js` `RHYTHM`, `TWIST` |
| the Rush stance (hips, feet, skim height, lean, arms behind, head) | `src/world/surf.js` `SURF` |
| sprint / Rush speed | `src/game/player.js` `SPRINT`, `RUSH.speed` |
| charged jump (tap time, charge time, ceiling) | `src/game/player.js` `CHARGE` |
| the speed camera (how high / far back) | `src/game/player.js` (search 0.52 SPEED CAMERA) |
| the shared Signal glow (what feeds it) | `src/game/player.js` (search 0.52 THE SIGNAL); rim: `src/style/toon.js` (0.52 THE AURA) |
| the arm speed limit | `src/world/limbs.js` `limitArms` |

**"His arm looks like it snaps off the joint" - what was found and fixed.**
- **Skin and clothes bent on different curves.** Measured: the skin handed over from upper arm to forearm in ~6 cm, the sleeve in ~24 cm (shoulder 6 vs 14, knee 10 vs 24). Bend a joint and the sleeve and the arm under it parted. Now every limb joint uses one smooth ramp, set by position along the bone, for the body AND every garment (`world/skinfix.js`, once at load, nothing at run time). Any new garment gets it for free.
- **The shoulder never moved.** A real arm lifts with the collar bone and shoulder blade (scapulohumeral rhythm, about 1 deg for every 2 at the arm). Now, past ~70 deg of lift, the collar bone turns with the arm, up to ~31 deg overhead (a real shrug); out front for the aim only ~8 deg. The hand is put back exactly where it was (tested: 0.00 mm), so aim and grip are untouched.
- **The wrist took all the twist** (the "candy wrapper" pinch). Half the hand's roll now goes along the forearm, eased.
- **Arm IK could flip.** Every arm and leg IK is now solved from the rest pose, not from whatever the clip was doing (a target ~180 deg away had no clear turn and flipped the forearm), then laid over the pose by weight. A final safety net caps any arm bone at ~40 deg a frame unless the gun is up.

**The Rush (hold Q / RB / SLIDE): Naruto run x Silver Surfer, no board** (`world/surf.js`)
- His legs stop running at 45 m/s and he rides the Signal: lead foot forward turned in, back foot behind turned out, knees bent, hips low, skimming ~6 cm over each foot's own ground (water too).
- Steering is a carve: the whole body leans into the turn (lean = atan(sideways acceleration / g), real physics, capped ~35 deg), pivoting on the feet, so the inside knee folds and the outside leg pushes long; braking sits him back, speeding up drives him forward; the feet tip onto their edges; the stance widens in a hard turn; a slow, never-repeating sway keeps him alive.
- Arms swept back (the dash pose used to swing them UP over his head, crossing in front of his face: fixed), almost straight, palms up, and balancing: the outside arm rises and opens in a lean, the inside one drops, braking opens both. Fingers long, fluttering in the wind with speed, spreading when he fights for balance. With the gun, the gun arm trails holding it.
- Head up on the crosshair: chest a little, neck more, head the rest (tested within 2 deg).
- Let go with no stick: a hockey stop in the stance (side-on, low, free hand on the ground) instead of dropping to one knee.
**Speed:** sprint 8 -> 16 m/s, Rush 15 -> 45 m/s. Cadence table extended (2.05 steps/s pairs at 16 m/s, stride warping does the rest); foot pinning fades out above 10 m/s (it only snapped). Wall runs capped at 18 m/s.
**Speed camera:** it rises up to 1 m and pulls back up to 2.6 m with speed, eased in ~0.5 s (tested: never more than 7 cm a frame). The "never under the hill" clamp is eased too (at Rush speed the snap read as a shudder).
**Charged jump** (Marvel's Spider-Man, Prototype): from a stand or walk (under 3.2 m/s) hold jump: he sinks and gathers; let go: a tap is the normal jump, a full charge (1.1 s) reaches 9 m. A running jump is still instant (tested: in the air the next frame).
**One Signal look:** Rush, flash step, a charging jump and the push all fill one charge: locks glow from the tips, arcs crawl over him and jump to the ground, and past a third a rim of signal light outlines his clothes.
**Tests:** new `tests/power.py` (SPRINT, RUSH, STANCE, ARMS, HEAD, LEAN, CAMERA, TAP, CHARGE, RUNJUMP, SIGNAL, SMOOTH, LEGS), `tests/joints.py` (UNIT, RAMP, SHRUG, EXACT), `tests/unit/skinfix.test.mjs` (node).
**Known / not done:** the stock sprint clip at 16 m/s still swings a leg up to ~50 deg in a frame (it does ~45 at 8 m/s already: the clip, not a flip). Not checked on the Motorola itself.

## 0.51.0 (18 Dec 2026): coat off, rolled sleeves, short gloves, thigh holster
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what he wears (coat back on, colours, sash) | src/world/looks.js `LOOKS.hero` (`outer`, `scarf: false`) |
| how far the sleeves are rolled / how short the gloves are | src/world/looks.js `roll` / `short` on `top` / `hands` |
| the rolled cuff (thickness, turns) | src/world/wardrobe.js "THE ROLL" |
| where the gun sits in the holster | src/world/holster.js `TOP` |
| how fast he holsters / draws | src/world/holster.js `OUT`, `DRAW` |
| the key / button | src/game/input.js (H, D-pad down, touch HOLSTER) |

- **Coat and red sash off** so his animation reads. Duty belt instead of the coat belt (`scarf: false` on a look skips the sash).
- **Rolled sleeves, short gloves**: the suit sleeve now stops at mid-forearm with a rolled cuff of the same cloth; the gloves are cut
  down to short wrist cuffs; the forearm skin in between shows. Done at build time in the wardrobe (`roll` / `short` on a worn
  item), so any look can use it.
- **Thigh holster** (new class `Holster`, src/world/holster.js): H / D-pad down / touch HOLSTER puts the gun in the drop-leg
  holster or draws it. The hand really goes to the holster (arm IK, a small side bend so the shoulder drops), the gun changes
  hands at the moment the hand is on it, then the arm comes back. Holster 0.5 s, draw 0.33 s.
  - Aim or fire with it holstered = quick draw first (no shot from the holster; holding fire shoots once it's out).
  - Holstered, his right arm swings like an empty hand. No reloading with it in the holster.
  - Left alone, he now holsters it himself when he folds his arms (it used to just vanish). Reaching for it unfolds the arms at once.
- Tests: new `tests/holster.py` (LOOK, PUT, BARE, FIRE, AIM, FOLD). Updated for the new look: `push` FOLD (gun holstered, then
  drawn and shot in 0.33 s), `clothes` SWAP (takes the gloves off, as there's no coat), `light` NO FLASH (ignores the suit's
  glowing Signal lines, now visible). Gun-hold tests switch auto-holster off (`holster.auto = false`).
- All tests pass: smoke, aim, gun, hold, stance, push, hits, rush, anime, touch, hands, limbs, light, shades, clothes, play,
  explore, guard, wind, breath, phone, holster. (perf not re-run: the coat's gone, so fewer triangles than 0.50.)

## 0.50.0 (18 Dec 2026): never invisible, hair in the wind, breathing, phone safety
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what happens when a bone goes bad (put back, logged as `pose`) | `src/world/guard.js` |
| the clip blend fix (bad bone right after the clips) | `src/world/chars.js` (search 0.50 CLIP SANITY) |
| how big the characters' on-screen boxes are | `src/world/guard.js` `roomy()` |
| the wind (direction, gusts, strength) | `src/world/wind.js` |
| how much the hair sways | `src/world/wind.js` `HAIR_SWAY` |
| effort breathing (how fast he gets out of breath, how deep) | `src/world/limbs.js` `breathe()` |
| chest / neck / head follow-through | `src/world/limbs.js` (`this.torso`) |
| push-off on jumps | `src/game/player.js` (search 0.50 PUSH-OFF) |
| when a hot phone thins the grass | `src/quality.js` (search 0.50 HEAT), `src/style/caps.js` |
| shader warm-up behind the loading screen | `src/main.js` (search 0.50 SHADER WARM-UP) |

**The invisible hero: what was found.**
- Babylon's clip blending can hand back a bad number (NaN) for a bone when several clips share it and the first two in its list
  both weigh 0. Caught happening on the hero's spine right after loading. One bad frame is harmless, but every layer that remembers
  last frame (move smoothing, the clothes' sway, the coat strings, the arm springs) kept a bad number for ever: clothes gone, and the
  body under them is hidden on purpose, so he looked gone. Now: any bad bone straight after the clips gets its last good pose
  (`ch.clipFixes` counts them); every memory layer drops a bad number by itself; and a final guard after all layers puts back the last
  good pose and wipes the memory if anything still slips through (logged as `pose` in `VZN.SAFE`).
- The box the engine uses to decide if a character is on screen was measured in the T-pose and was only 28 cm deep (it doesn't follow
  the animation: a known Babylon / three.js behaviour). The hero's body and clothes now have a box of 2.3 m each way and he is always
  drawn; troopers get 1.1 m (deep enough for lying down or kneeling, small enough that phones don't draw the ones just off screen).
- Per-frame garbage removed from the hands and arm springs (no new objects every frame: no garbage-collector stutter on phones).

**One wind** (`world/wind.js`): grass, silver plumes, coat, scarf and hair read the same wind (direction, gusts, clock), the way Ghost
of Tsushima tunes everything to the same wind. The grass waves now roll downwind and turn with it.
**Hair:** every lock sways (spring-bone idea, done in the shader for ~170 locks at no CPU cost): the hanging locs swing most, the
standing ones flutter at the tips, they carry on when his head turns or stops (a spring on the head), the timing differs from lock to
lock, and nothing is ever pushed into his skull. The ink line sways with it.
**Breathing with effort:** a few seconds of sprint, Rush or jumping leaves him out of breath (15 -> 44 breaths a minute, chest and
shoulders heaving); it fades slowly; quieter while aiming.
**Torso follow-through:** chest, neck and head each settle a beat after the one below (off while aiming).
**Push-off:** every jump starts with the knees giving and the body driving up through them, on the same frame (no delay).
**Phone safety:**
- shaders of everything hidden at the start are compiled behind the loading screen: the first shot, push, Rush and jump now compile 0
  new shaders mid-game (each used to be a freeze);
- the existing automatic resolution now has a second step for a hot phone: still under 30 FPS for 8 s at the lowest resolution, the
  grass and plumes thin out; back after 20 s at 50+;
- on chips without high-precision pixel maths the comic hatching is switched off (it would flicker there). `?lowp` forces it.
**Not done, on purpose:** blinks and eye movement. The hero's eyes are behind dark round glasses and the troopers wear sealed helmets,
so nobody would see them. When a face is ever visible, that's the next thing.
**Tests:** new `guard.py`, `wind.py`, `breath.py`, `phone.py`. All old tests pass except `perf` (triangles at the river), which was
already over budget: it swings between ~320k and ~440k from run to run, depending on where the patrol is (the hero alone is ~105k:
his outfit and its ink line). Next job if wanted: lighter far troopers and a lighter hero outfit on phones.

## 0.49.0 (18 Dec 2026): real hands, arms that act, comic ink
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| hand size, finger lengths and thickness, the thumb's angle | `src/world/hands.js` (`FINGERS`, `THUMB`, `PALM`) |
| a hand shape (relaxed, fist, run, blade, spread, brush, plant...) | `src/world/hands.js` `SHAPES` |
| how quickly fingers close, the roll from index to little finger | `src/world/hands.js` `Hand.update` (`lag`) |
| arm follow-through (how much the hand trails) | `src/world/limbs.js` `LAG` |
| jump / dash / Rush / skid / grass arm acting | `src/world/limbs.js` `act()` |
| the gun grip (auto-grasp) | `src/world/limbs.js` `solveGrip`, `closeOn` |
| inner ink lines, creases, hatching (strength) | `src/style/ink.js` `COMIC` |
| hatching on the world | `src/style/painterly.js` (`opts.hatch`) |

**Why it looked like an action figure.** The hands had no finger bones: the fingers were sculpted into one fixed grip. And the arms
jumped from pose to pose with nothing trailing behind. Both fixed:
- **Real hands** (`world/hands.js`). At load the sculpted hands are cut off the body and rebuilt as gloved hands with 15 finger
  bones each (3 per finger, thumb included), added to the body's own skeleton: no extra draw calls, same light, same ink. Every
  character gets them, hero and troopers.
- **Hand shapes**, posed on springs: relaxed (the little finger always curls more than the index), open, spread, fist, a loose
  sprinter's hand, a flat "blade" at full sprint and in the Rush, brushing, planting on the ground. Closing, the index leads and
  the little finger follows a beat later, so a hand rolls shut. Fingers trail when the wrist whips round.
- **Gun grip found by touch** (GraspIt!-style): each finger closes until it touches the pistol. Carrying, the trigger finger lies
  straight along the frame (trigger discipline); aiming or firing it goes onto the trigger and presses on each shot. The support
  hand closes round the gun and the gun hand the first time it reaches them.
- **Follow-through** (`world/limbs.js`): upper arm, forearm and hand each follow their pose through a critically damped spring, the
  hand a little later than the forearm (Disney's overlapping action; Holden's exact springs, same at 20 and 144 FPS). Off while the
  gun is up, so aim stays exact.
- **Arm acting**:
  - jump: arms drive up on take-off, open wide at the top, go up and out on a high or risky drop, reach forward to land. Sized by
    the jump: a hop stays small, a sprint leap or a cliff drop is a moment;
  - dash and Rush: arms trail the blink and whip through after it; carving hard, the inside hand reaches for the ground;
  - skid stop: the chest leans over and the free hand goes flat on the ground, fingers spread;
  - tall silver grass: the free hand drifts out and the fingertips brush the plumes, which bend under it; leaving, the hand comes in
    and closes (Ghost of Tsushima).

**Comic ink, a light touch** (Spider-Verse: lines inside the shapes and hatching that is the shading; `style/ink.js` COMIC):
- inner lines wherever a surface turns away inside a shape (side of the nose, jaw, fingers, sleeve over the chest), heavier in shade;
- creases on clothes and hands (not on skin: on a face they read as scars);
- hatching only deep in shade, laid on the surface so it moves with it, gone with distance; a whisper on skin, none on hair;
- trees, rocks and buildings get the same hatching in deep shade (not the ground or grass). Same colour rule as before: a darker
  shade of the thing, never black.

**Tests.** New `tests/hands.py` (finger bones on everyone, shapes really move, the closing roll, sheets of each shape) and
`tests/limbs.py` (jump arms, grass brush and close, skid hand on the ground, follow-through, aim steady, no bone jumps, film strips
with `film`).
**Phone cost.** Phones get lighter hands (5-sided fingers, fewer rings). Worst phone scene (the river) 348k triangles, same as 0.48 (354k):
the hands cost nothing extra there. That scene was already over the 320k budget before this version; still to fix.
**Not done / known.** Not measured on the Motorola itself. A hand shape can't yet hold a second weapon (only the pistol exists).

## 0.48.0 (17 Dec 2026): never stops; the whole body runs, with strength
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| what happens when something breaks (badge, log, re-raise) | `src/safety.js` |
| which game systems have their own safety net | `src/explore/explore.js` and `src/slice.js` (search `guard(`) |
| the graphics-reset screen | `src/main.js` (search 0.48 GRAPHICS RESET) |
| tree/rock GPU buffers | `src/explore/nature.js` (search 0.48 NO GPU CHURN) |
| run lean, plant, push-off | `src/game/player.js` (search 0.48 DRIVE) |
| hips vs shoulders, standing hip, steady head, footfall drive | `src/world/style.js` (search 0.48 DRIVE) |
| sprint arm pump | `src/world/style.js` `FREE_ARM` / `GUN_ARM` (the 6.2 and 8.5 m/s rows) |
| kill hit-stop and camera punch | `src/game/combat.js` (search 0.48 the kill LANDS) |

**The crash.** Babylon asks the browser for the next frame only after the current one finishes, and nothing caught errors,
so ONE error in ONE frame froze the game for good, on every device. Now (`src/safety.js`):
- every per-frame callback runs inside its own safety net (the observable `add` is wrapped once, at start-up), and so does the
  render loop; the game's own update is split into named systems (player, combat, nature, audio, ...): if one fails it skips that
  frame and everything else goes on;
- every caught error is logged (the last 20, with stack, in `localStorage.vznErrors`; `VZN.SAFE` in the console) and a small code
  shows bottom-left for 4 s (e.g. `E3 combat`). **If you ever see one on your phone, send it over: it names the cause.**
  Caught errors are still raised outside the frame, so the tests see them;
- NaN guard: if any number of the hero (position, speed, facing, camera) goes bad, he is put back to his last good state; an enemy
  whose numbers go bad is sent back to his lane. (This caught a real one: `tests/play.py` was writing NaN into the hero's facing
  because it read `f.x` from enemies, which doesn't exist; the test is fixed and now really scores kills);
- the hit-stop's slow motion always ends (it's reset first thing in the combat update now, before anything that could fail);
- graphics reset (phones drop the GPU when memory is short or when the app comes back from the background): Babylon rebuilds
  everything itself (tested); the screen now says "Restoring graphics..." and, if the device never gives it back, "Tap to reload".

**Long-play load.** The tree/rock picker gave every tree type a brand-new GPU buffer 4 times a second (~70 created and deleted a
second while moving, measured). Phone graphics drivers fragment under that. Each type now keeps one buffer and only its contents
are rewritten (measured: GPU buffer deletes stayed at 537 over a run, were 5,000+). Animation tracks at zero weight were checked:
Babylon already skips them; the profile shows animation ~1.2 ms of an 11 ms frame (drawing is the cost), so nothing to gain there.

**Movement: the whole body, with strength** (sources: running biomechanics, shoulder and pelvis rotation grow with speed and the
arm swing balances the legs' twist; animation practice, lean into acceleration and against braking, anticipation and
follow-through; Lyra / Paragon (Epic), the lower body follows the movement while the upper body follows the aim):
- lean ~11 deg at a jog, ~22 at a full sprint (was ~16), up to ~10 more while speeding up, and BACK up to ~9 while braking;
- a hard stop or a reversal at speed is a PLANT: chest back, knees take it, free arm out in front for balance (~0.25 s);
  a start from standing is a PUSH-OFF: a short dip, the chest drives forward with the acceleration;
- the hips turn against the shoulders (grow with speed), the standing leg's hip rides up and the weight moves over that foot
  (measured from which foot is lower, so it's always the right one), the head stays steady (takes back the chest's swing), and the
  chest drops onto every footfall a touch: drive, not a jog. While aiming the chest and head stay quiet; only the legs work;
- shoulder counter-twist ~13 deg at a sprint (was ~9); turning, the chest follows the head into the turn; banks up to ~9 deg (was ~7);
- sprint arms: a sprinter's pump (big swing, ~95 deg elbow in front, opening past the hip) instead of 0.44's low, loose glide;
  the gun arm pumps too, a little less. The Rush keeps its swept-back arms. The arms follow a smoothed speed, so stopping from a
  sprint winds them down over ~0.3 s instead of snapping (tests/push.py SMOOTH: biggest bone turn in a frame 28 deg, was 31).
**Combat feel.** A kill now LANDS: a short hit-stop (0.045 s, 0.07 for a headshot) and a small camera punch. Not on ordinary hits:
a freeze on every bullet would feel like lag in a shooter.
**The river (Khaya: 'it glitches by the river').** Found two things there (both already in 0.46):
- the map's west edge runs through the river. Walk into it and the edge held his position but not his speed: he ran on the spot
  in the water at 4 m/s forever, legs going, going nowhere. Now the push into the edge is dropped before it becomes speed
  (`player.js` opt.bounds) and any speed into the edge is cleared (`explore.js`): he stands, or slides along it;
- starting a Rush in the water lifted him from the riverbed onto the surface in one frame (~0.5-0.7 m pop). Sudden step-ups are
  now smoothed on the body only (~0.1 s), never in the physics (`player.js` STEP-UP SMOOTHING).
**Tests.** New `tests/soak.py` (long random play on phone / high / arena with stuttering frame times; GPU buffers, meshes and heap
must stay flat; a system that throws every frame on purpose; the graphics context lost and restored on purpose). `stance.py`: the
sprint lean limit is 27 deg (was 20, the stronger lean is deliberate). `play.py` fixed (above).

## 0.47.0 (17 Dec 2026): hits you can see
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how hard the hero flinches when hit (size, springiness) | `src/game/player.js` (search 0.47: `flinchV`), `src/world/style.js` (search `p.flinch`) |
| the hero's pose when a lancer throws him | `src/game/player.js`, `P.knock` (`ch.pose('Hit_Knockback', .18)`) |
| how a pushed trooper falls | `src/world/character.js`, `throw()` |
| which clips are in `public/anims_x3.glb` | `tools/build_anims_x.mjs` with `KEEP=NinjaJump_Start,NinjaJump_Idle_Loop,NinjaJump_Land,Hit_Knockback` on `UAL2_Standard.glb` |

**The hero shows every hit.** When something hurts him (the lancer's charge, the seer's shot, any `vitals.hurt`), his chest and
head are knocked away from where it came from: back from the front, forward from behind, sideways from the side, sized by the damage,
then a spring brings them home in about a third of a second. It sits on top of everything else (the way shooters do partial hit
reactions): the legs, the aim and your control are untouched. It runs after the posture controller, which would otherwise straighten it away.
**Thrown by a lancer, his body is thrown too.** He takes the airborne frame of the Universal Animation Library 2 knockback (curled,
thrown back) until he lands, then the normal landing dip takes over. Still yours to steer; not a cutscene.
**Pushed troopers fall like they were hit.** The real knockback clip (UAL2, CC0) throws them back and down onto their backs, timed to
the flight (it touches down as they land), held there, then up over one knee as before. Before, the standing flinch was rotated 80
degrees to fake it. A push that kills keeps the knockback (they stay down) instead of switching to the standing death. Hit boxes still
follow where the body lies.
**Files.** `public/anims_x2.glb` is now `public/anims_x3.glb` (+ Hit_Knockback, 57 KB; new name so no browser keeps the old one).
**Not used, on purpose:** the MoCap Online Pistol Starter and Kevin Iglesias Human Soldier packs. Both are free to use in a game, but
their licences don't allow handing out the raw animation files, and this repo is public (GitHub Pages serves it from here). Only CC0
animation goes in. Notes: project doc `claude/vantazone-combat-animation-research.md`.
**Tests:** new `tests/hits.py` (front flinch back and home, side flinch away, damage still applies, knocked pose in the air and
cleared on landing, pushed trooper on his back then up). Passing: smoke, play, fire, foes, rush, anim, stance, explore, hits.

## 0.46.0 (16 Dec 2026): the Signal Rush, a fight with tricks, the high range
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| Rush speed, how fast it turns, the meter (drain, refill), the Rush jump | `src/game/player.js`, `RUSH` at the top |
| how steep he can walk / rush up, vault height, wall-run tilt | `src/game/player.js`, `WALK_MAX`, `RUSH_MAX`, `VAULT_MAX`, `WR_TILT` |
| the streak on the ground, the arcs, the speed lines | `src/world/rushfx.js` |
| his locks going blue-green | `src/style/toon.js`, `CHARGE` |
| the push: damage by distance, the chain jump, Rush push, Rush strike, Rush shoulder-check | `src/game/combat.js` (search 0.46) |
| lightning bolts and armour shards | `src/game/zap.js` |
| the roles: who gets which (order), their numbers, their gear | `src/world/roles.js` (`ROLE_ORDER`, `ROLE_STATS`, `equip`) |
| the lancer's charge (wind-up, speed, damage, stumble) | `src/game/brain.js`, `LANCE` |
| the high range: peaks, the pilgrim trail, the summit Signal | `src/explore/land.js` (`PEAKS`, `TRAIL`, `CROWN`, `BEACONS`) |
| how far the island reaches north and west | `src/explore/land.js`, `X0` |
| terrain detail by distance | `src/explore/terrain.js`, `LOD` |
| haze thinning with height | `src/style/daycycle.js` (search 0.46) |

**Signal Rush (hold the dash).** Tap Q / RB / SLIDE: the flash step, as before. Keep holding: the blink carries straight on as a Rush at 15 m/s
that you steer the whole time. The heading carves toward the stick (or where you look) at 4.2 rad/s, so it turns in arcs and never
snaps; a hard carve costs a little speed and he banks into it. A meter (the SLIDE ring) drains in about 5 s and refills 0.6 s after.
Jump out of it: a long bound (2.2 m high, ~11 m) that keeps the speed; land still holding and it carries on. Let go pushing on: he
flows into a sprint. Let go with no stick: a skid stop on one knee, sliding to a halt. Fire or aim and it ends at once, so you can
shoot. He runs across water while he rushes. Works the same on keyboard, touch (hold the SLIDE button) and controller (hold RB).
**How it looks.** Low forward line, arms swept back (the flash step's pose, held), a burnt streak of the signal's blue-green on the
ground that follows every curve and fades in 1.6 s, small lightning between his limbs and from his feet to the ground (redrawn 25
times a second: lightning jumps, it never slides), his locks filling with blue-green from the tips up, the camera widening, speed lines
at the edge of the screen, and a crackle in the sound. The afterimage fades out 0.25 s after the blink (seen from the play camera it trailed straight back at you and hid the road). While his feet are off
the foot IK, the body is lifted just enough that a foot never dips into rising ground.
**Parkour at speed.** Speed vault: at a run, anything up to 1.35 m (stall tables, low walls) is hopped over without slowing.
Wall run: in the air beside a tall wall at speed, he runs along it for up to 1.1 s (legs running, body tilted off the wall); jump
kicks him out and up. Rush into a wall: he runs straight up it (on the Rush meter) and on over the top. Rock faces: land too steep to
walk (over ~51 degrees) stops you at its foot; push on and he climbs it like a wall, on stamina, stepping off where it eases; rushing,
he runs up anything under ~73 degrees. Standing on ground too steep to stand on, he slides down it (push uphill to grab it).
**The push hits harder.** Within ~4 m it kills (100+), a kill breaks the trooper's exo-frame into flying shards, a shield shatters,
and the charge jumps from each of the first three it hits to the nearest trooper the wave missed (30). Out of a Rush it reaches 30%
further (17 m) and 20% harder, and he doesn't stop to do it. Melee at full Rush is a Rush strike (80, thrown). Rushing into a trooper
bowls him over (30); into a bulwark's shield, you bounce off.
**Enemy roles** (each told before it happens, each with an answer, still only two attack at once):
- Lancer: drops low, the lance lights, a line burns on the ground where he will run (0.8 s), then a straight charge. Standing in it:
  knocked flying, 18. Step aside (flash step, Rush, jump): he runs past and stumbles, open for 1.3 s (takes 1.5x).
- Bulwark (a heavy): a curved hex shield of hard light in front. Front shots stop on it (it flickers, then cracks); flank him, or
  push: it shatters and he is stunned 1.5 s. Back 7 s later. Behind it he is only shoved by the push.
- Seer: stays far back, marks you with a thickening line for 1.35 s, then one fast heavy shot (95 m/s, 22). Break the line and he
  moves. He joins once two Signals are free.
**The high range.** The island now runs 691 m a side: new land north and west, and the north-west mountains are about 3x wider with a
crown of 221 m (was 127). Twelve peaks with passes between, ledges all the way up (places to rest on a climb), a snow line moved up to
match, pines in the passes, clouds that sit above the slopes. The Pilgrim Trail is cut into the rock from the relay road up the
crown's south face (465 m, never steeper than ~40 degrees), and THE CROWN is a ninth Signal on the summit. The haze thins as you
climb, so from the top you see the island and the sea instead of a white-out. The map shows the whole island.
**Fixed.** Mouse clicks didn't fire on setups where the browser drops mousedown after Babylon cancels pointerdown (the buttons are now
also read from pointer events, including a second button pressed while one is held). `tests/fire.py` passes again.
`tests/jump_touch_pad.py` used touch events and the old `.tbtn` buttons: now real touches through the browser; passes.
**Phone cost.** Terrain chunks have two lower levels of detail by distance (with skirts, so no cracks). Forest giants stop at 115 m on
LOW, silver fields a little sparser. River view on LOW: 311k triangles in view (0.45: 340k).
**Tests:** new `tests/rush.py` (tap vs hold, speed, meter, carve, Rush jump, release, skid, knees / feet / elbows never broken),
`tests/rush_devices.py` (hold on keyboard, touch, controller), `tests/foes.py` (each role's tell and answer, push kill / shards /
chain, Rush contact), `tests/parkour.py` (vault, wall run, Rush up a wall, rock face, sliding, Rush up a slope). All pass, as do smoke,
play, fire, freerun, stance, push, anim, move, explore, trav, hud, touch, mission, brain, jump_touch_pad.
**Known.** `tests/perf.py` still counts over 320k at the river (~360k in its own count, which includes passes and moves ~20k with how
near the patrol is). `tests/feet.py` fails at a jog / stop-and-go as it does on 0.45 (it also varies run to run). Not yet tried on the
real Motorola.

## 0.45.0 (16 Dec 2026): a reason to fight
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how troopers see, take cover, shoot; how hard they hit | `src/game/brain.js`; damage, burst, windup in `src/world/character.js` (`spawn`) |
| the goal, how many Signals, the Warden | `src/game/mission.js` (`NEED`, `GROVE`, `BOSS_HP`) |
| the troopers' exo-frame | `src/world/armour.js` |
| scarf and war cape, how each fabric moves | `src/world/cape.js` (`FABRIC`), coat and half-skirt in `src/world/coat.js` (`WEAVE`) |
| sounds and music (all made in code, no files) | `src/game/audio.js` |
| silver fields, the old ring, floating stones, sky drifters | `src/explore/wonder.js` |
| title screen | `src/game/title.js` |

**The game.** HALCYON's squads hold the Signals. Free four and the Warden waits in the Twisted Grove: a slam, two calls for help, an ending. Falling returns you to the last Signal you freed.
**Troopers** see and hear you, move to cover, peek, warn with a red aim line before they fire, roll, and come looking. They wear a new exo-frame with our own broken-ring mark.
**Cloth.** A silk scarf for the hero and a heavy torn cape for the Warden; silk, wool and the coat each have their own weight, drag and flutter.
**Sound** for shots, hits, steps, wind and a fight layer. N mutes. **Title screen**, and the fight pauses while it or the options are up.
**World.** Silver plume fields, a broken ring beyond the west hills, stones that float, three great sky creatures, darker ground.
**Fixed.** Legs going sideways after a respawn; camera inside tree trunks.

**Known.** On a LOW phone the river view with a squad close is 330 to 355k triangles; `tests/perf.py` allows 320k and fails on it (0.44 measured 315k). `tests/fire.py`, `jump_touch_pad.py` and `feet.py` also fail, as they do on 0.44. Not yet tried on a real phone.

## 0.44.0 (16 Dec 2026): the long coat, the woods, the Refusal
**Want to change something? Start here**
| I want to change... | File |
|---|---|
| how the coat moves (wind, weight, how far it lifts) | `src/world/coat.js`, the numbers in `FEEL` and `REACH` |
| his clothes and colours | `src/world/looks.js` |
| how a piece of clothing is cut or painted | `tools/cloth/drape.py`, `finish.py` (README there) |
| how he holds his arms at each speed | `src/world/style.js`, the tables `FREE_ARM`, `GUN_ARM`, `SWAG_ARM` |
| folded arms, the push pose and its timing | `src/world/style.js`, "FOLDED ARMS", "THE REFUSAL", `PUSH_HIT`, `PUSH_END` |
| how soft the change between two moves is | `src/world/chars.js`, last number of `makeInertia` (method: `src/world/inertia.js`) |
| the push: reach, light, dust | `src/game/push.js` (`PUSH`), damage in `src/game/combat.js` |
| troopers: patrol, being thrown | `src/world/character.js`, class `Enemy` |
| mountains, woods, beach: where and how big | `src/explore/land.js` (`WOODS`, `PEAKS`) |
| tree sizes, how many | `src/explore/nature.js` (`HEIGHT`) |
| sunrays, clouds round the peaks | `src/explore/air.js` |
| stalls, flags, washing, signs, birds | `src/explore/citylife.js` |
| how dark and thick the outlines are | `src/style/ink.js`, `INK` in `src/style/painterly.js` |

**Clothes.** The hero wears a long coat with a red lining, slimmer trousers, gloves with folded cuffs and new runners (knit, panels, strap, carved sole). Every hem is round and thick, with fewer, fatter folds. Troopers get the same
treatment; the heavies have an open half-skirt. The coat is really moving: ten strings of three points (Verlet, Jakobsen 2001) drive 30 extra bones, pushed out of his legs, lifted by speed and wind. About 0.05 ms.

**Moving.** Found a bug as old as the walk itself: at a slow walk a foot that was let go was pinned again at its OLD place one frame later, so both feet dragged behind him. Fixed, plus small whole steps instead of half a walk mixed with
standing: the hips now move 3 to 5 cm, not 13. The sprint is low and quiet with the hands behind him. Left alone for 3 s he puts the gun away and folds his arms; any input undoes it on the same frame. Changes between moves use
inertialization (Bollo, GDC 2018) and damped springs, so nothing pops and nothing is late. Troopers stop, look about, watch you, and turn in an arc.

**The Refusal** (the pulse). He opens one hand; a ring of light closes in, then everyone within 13 m, all round, is thrown back, lands, and the living come up over one knee. Near = harder: 45 to 80 damage (was 60 in a narrow cone).

**World.** The mountain ring is gone: one group of peaks in the north-west corner goes up through the clouds, and the edge of the map is beach and sea. The forest is a woodland of giants, 25 m, with sunrays. The city has market stalls,
awnings, flags, washing, Vantic signs, lamps, birds and lit windows at night. Outlines are about half as thick and tinted, not black.

**Cost on the phone setting:** 104 draw calls and 304k triangles at worst, about 3 ms of script. Not measured on the real Motorola. (On the way: far trees were
drawn with 320 triangles per ball instead of 80, because Babylon reads 'subdivisions: 0' as 'use the default'. Fixed in `puffs.js`; and `tests/perf.py` now waits for shaders, so it counts every tree.)
**Tests:** new `tests/push.py` (walk, folded arms, push, smoothness). `light.py` allows the softer ink; `clothes.py` allows the coat's triangles (hero 25.5k).
**Known:** troopers still don't shoot back. In a hard sprint turn the coat can brush a calf for a frame.

## 0.43.0 (15 Dec 2026): ink lines on everything, a new HUD, a sky that hints at space, sleeker clothes, tactical gear, a faster phone
- INK (`style/ink.js`, `style/painterly.js`, `style/paintkit.js`): the whole world is outlined like a manga page, and the line is never
  one width. Thicker on the shaded and lower side, finer with distance, gone in the haze. People: a pen-line shell whose width is set
  per point. Trees, rocks, hills: ink where a surface turns away from you (no extra triangles). Buildings: pen strokes along their real
  edges (`tools/ink_edges.py`), broken lines at each floor, a few patches of brick instead of bricks everywhere.
- SKY (`world/sky.js`): a huge pale ringed world behind the clouds, a hair of light standing on the horizon with something climbing it
  now and then, a star that isn't fixed, a faint galaxy band, an aurora that hangs in folds. Deeper blues by day.
- HUD (`game/hud.js`): one for phone, laptop and controller. Health + shield, rounds, SLIDE and PULSE cooldowns, a locked magic slot,
  small round map, nearest signal, hit / headshot / kill marks, a short kill feed, where damage came from, low-health edge, prompts that
  name the key or button you're holding. Goes faint when nothing happens. On phones the numbers sit on the buttons. O / the dots / START
  opens options: size, strength, parts on or off, speed readout, all controls. Remembered on the device.
  Ready for enemies that shoot: `player.vitals.hurt(amount, from)` (`game/vitals.js`).
- VANTIC (`LANGUAGE.md`, `tools/vantic/font.py`): the start of the island's own language: 12 consonants, 5 vowels, its own letters, five
  grammar rules, 30 words. Replaces every Japanese character in the game.
- SLIDE: Q (RB, the SLIDE button) is the slide. The crouch-while-sprinting slide is gone.
- HERO: sleeker: crimson vest over a second-skin suit with light lines, tapered cargo joggers, belt, drop-leg holster, focus cuff. Lower
  taper, painted straight onto his skin (no more separate layer that could lift or tear), 46 thicker dreads, glasses sit on nose and ears.
- TACTICAL GEAR (`world/looks.js`): duty belt, hip holster, drop-leg holster, thigh pouch, chest armour, shoulder, forearm, knee and shin
  plates, sealed helmet. Each piece says what it's for (`gear: { holds, armour, carry, focus }`), read with `character.gearOf()`.
- ENEMIES: HALCYON armour, our own design: bone faceplate, one amber slit, the broken ring. Every second one is a bigger heavy.
- MAGIC (`game/magic.js`): the frame only, switched off: spell list, Signal cost, cooldowns, key E / LB, HUD slot.
- LAYERS bend with the bones of what lies over them now, so a shirt can't cross the vest at a sprint (3.1% -> 0.3%).
- WATER (`explore/water.js`): painted. FOUND: a misplaced comment had switched the river's material off since 0.9; it was plain white.
- FASTER on phones (measured as work per frame, not on the phone itself): phones with 8 cores were wrongly given laptop-like
  graphics. Now the graphics chip decides. 748 -> under 90 draws at worst, script time down about a third, half the city's triangles, far
  fighters wear a light version, noise is one picture read. FOUND: the city's copies were mirrored differently from their originals,
  so Babylon drew every wall and paving slab on its own. Soft ink shadows under people on phones (`world/blob.js`).
- New tests: `hud.py`, `perf.py`. Changed: clothes, anime, explore, style, stance (its "gun is up" limit measured leftover frames).
- Known: not measured on the Motorola. The trooper's visor slit is a little ragged up close. Nobody shoots back yet, so the health
  bar only moves in tests.
- Read for this: Tom Richmond and Clip Studio on line weight; Arc System Works' Guilty Gear Xrd talk (GDC 2015); the Blue Eye Samurai team
  on 2D-looking 3D; York University on where players read health, ammo and maps best; Babylon.js optimisation docs.
## 0.42.0 (15 Dec 2026): real layered clothes, one shared character base, outfits you can swap
- HERO: crimson tee tucked into a wound saffron sash with hanging ends, an open near-black vest with a high collar, gold lining
  and piping and VANTA's eclipse mark on the back, baggy trousers gathered under the knee, bone wraps on shins and left forearm,
  leather cuff, thigh pouch, high-tops. A fade with 65 thicker dreads, 9 of them hanging.
- TROOPERS: closed jacket held in by a duty belt, chest harness, pouches, knee pads, gaiters, hood, mask and visor. Cold and
  symmetrical where he is warm and uneven. They share his body, moves and light, and not one piece looks the same.
- CLASSES (`world/character.js`): `Character` is the base, `Hero` and `Enemy` extend it. Everything anyone can wear is a line in
  `world/looks.js` (slot, layer, colours). `hero.wear({ outer: null })` changes clothes while the game runs: no menu yet.
- CLOTH (`tools/cloth/`, has a README): every garment is cut and draped in a real cloth simulation once, offline, then baked into
  light meshes + a painted picture + a fold picture. Edges have thickness, open garments have a lining, straps are laid on the
  cloth under them.
- LAYERS, worked out for any combination (`world/wardrobe.js`): what lies on top puts a soft contact shadow on what's below,
  hides what it covers, tucks in what stands out, and moves together with it.
- FOLLOW-THROUGH: loose cloth, sash ends and hanging dreads trail a little behind him and swing back.
- FOUND: the painted folds, stitches and pattern were silently cut out of the shader (Babylon calls WebGL2 "200", the code asked
  for 300). `tests/clothes.py` now checks they reach the screen.
- One mesh and one material per outfit. Hero outfit and hair 21,100 triangles; trooper outfit 15,100 (the
  old trooper was 12,400). Phones load 1024 pictures, laptops 2048.
- Gone: `world/hair.js`, `trooper_m.glb` (troopers use the hero's body now).
- New `tests/clothes.py`. `tests/gun.py` measures against the whole leg, `tests/light.py` knows the new clothes.
- Known: speed on the Motorola not measured. In fast moves a speck of shirt can still show at the armholes (under 2% of the
  vest). The thigh straps can dip into the trousers when he bends his leg.
## 0.41.0 (15 Dec 2026): matte character light: no more shine on skin, clothes, hair or glasses
- What the shine was: (1) a bright hard rim light that lit up the edges of his polygons, (2) shiny glasses that flashed white
  at dusk, (3) the outline: near-black ink came out PALE VIOLET on laptops, a glow round his body and every lock of hair
  (Babylon's outlines skip a colour step the other materials do), (4) glow from the bright grass spilling over his
  shoulders, (5) shadows of his own hair and glasses smeared over his face.
- `style/toon.js` rewritten: one matte light for hero and troopers. Soft painted ramp (VALORANT's "Gradient Lambert"); on skin
  the red reaches a little further into the shade (the idea of Penner's pre-integrated skin, SIGGRAPH 2011); sky light
  from above, bounce from the ground, both following the time of day; folds pushed into shade (Guilty Gear Xrd, GDC 2015);
  zero specular; only a breath of sky on the top edges. The sums are done in linear light.
- New `style/lightnormals.js`: the light falls on a smoothed copy of his shape (directions spread over the surface like heat:
  3.5 cm on the body, 1.2 cm on the face, 6 mm on the hands), so it comes in big clean shapes instead of triangles.
- Hair: lit as one round mass, roots darker than tips, all matte. Glasses: matte champagne frame, smoked lenses with a painted
  gradient; same light as the rest of him.
- The world still casts shadows on him; his own hair, glasses and arms don't (works with both kinds of shadow map).
- Head-to-foot gradient painted in (a little darker toward the feet), thinner outline, outline now really dark.
- Colours: the hero's and troopers' hex colours are now what you see in full light. Skin, shirt and shorts re-picked to match.
- Screen glow (laptop only) .2 -> .12, so it's a bit calmer everywhere.
- New `tests/light.py`. `tests/aim.py`: its hip check gave a different answer each run (it ran faster than the real clock the arm
  easing uses); it now waits real time.
- Known: speed on the Motorola not measured. The shader has no textures or loops on phones.
## 0.40.0 (15 Dec 2026): a real painted pistol (Arcane / Fortnite look), held the right way up
- FOUND: since 0.39 he held the old pistol UPSIDE DOWN and through his hand. The hold guessed which side was "up" from the
  gun's bounding box and got it wrong; the old tests only checked where the barrel pointed. Now the gun says which way is up.
- New pistol, our own design (`tools/gun/`, replaces the Kenney one): chunky slide with big chamfers, slash-cut grooves
  (the game's 12-degree slash), brass rib, inlay and muzzle ring, wine-red grip, glowing sight dots. Every edge is
  bevelled, with face-weighted normals. 5,013 triangles, 2 meshes, one 1024 texture; 367 KB in total.
- Painted texture: light, shade and brush strokes are in the paint, like Arcane's models. Ray-traced corners, Hertzmann's
  curved brush strokes (SIGGRAPH 98) in 3 brush sizes along the metal, worn bright edges, a few chips.
- New shader `style/gunpaint.js`, after Valve's Team Fortress 2 paper: painted light ramp, highlights broken up by the
  paint, sky rim light, simple sky reflection that follows the time of day. Same on every tier.
- Built around his real hand: the grip fills the gap between his palm and fingers, the trigger is where his finger bends.
  The left hand now has an exact place and angle on the gun (solved by `support_hand.py`), so it wraps the gun hand.
- The slide kicks back on every shot and stays open while he reloads an empty gun. The flash is a drawn flame at the real
  end of the barrel (was a yellow ball). Thinner tracer.
- Gun down: the grip swings out past his thigh, and at a jog the muzzle comes up, so it never goes into his leg.
- New `tests/gun.py`. `tests/aim.py` hip check now measures the left hand against its place on the gun. PASS: gun, hold, aim,
  smoke, play, stance, move, anime, explore, touch, freerun, shades. `fire.py` and `flash.py` FAIL, not because of this
  change: `fire.py` fails the same way on 0.39.1; `flash.py` looks for `hero_m.glb`, which is no longer in the game.
- Known: his fingers are part of the body mesh (no finger bones), so the left thumb tip slightly overlaps the right hand.
  Speed on the Motorola not measured yet.
## 0.39.1 (15 Dec 2026): left hand down when he stands still
- Standing (gun down), his free left arm now hangs relaxed instead of the hand-in-pocket: just in front of the trunk
  line, elbow softly bent (~13 deg), a little out so the hand rests by the thigh (`SWAG_ARM` at 0 m/s, style.js).
  Walking still blends into the loose swagger swing. Tests PASS: stance, aim, hold, smoke.
## 0.39.0 (15 Dec 2026): how he holds the pistol (low ready, ready, ADS), placed by IK
- Research: the isosceles stance is the first stance taught in NRA / police pistol courses (both arms extended in an
  A-frame, elbows soft not locked, head erect, the gun brought up to the eyes, not the head down to the gun). Games
  build aiming the same way engines document it (Unreal aim offsets + hand IK, CryEngine aim IK): place the weapon,
  then solve the arms, with IK keeping the support hand on the gun.
- New GUN HOLD in `world/style.js`, three holds blended by the existing weights (raise ~0.15 s, ADS ~0.2 s):
  - LOW (gun down, carrying): one hand by his side, muzzle ~63 deg down and a little forward, slide facing forward.
  - READY (hip fire / after a shot): compressed: gun 12 cm under the eye line and 20% closer, pointed at the crosshair.
  - ADS: sights on the line from between his eyes to the crosshair point, as far out as BOTH arms reach (~98.5%:
    elbows bent ~20 deg), elbows down and out; support hand wraps the grip; head stays up (old head dip removed).
  - Recoil now kicks the placed gun back and its muzzle up.
- How: a 2-bone arm IK (law of cosines, elbow toward a pole), and the hand turned so the gun's barrel and top point
  where we want (worked out in the parent bone's space, mirror-safe). The gun is CALIBRATED once from its bounding box
  in the hand's space (longest axis = barrel, the side it sticks up = top, sight point = top middle), so another gun
  model needs no hand-tuned numbers. The crosshair point comes from the camera (`player.js` sty.aimPt).
- Aim controls unchanged and industry standard: right mouse (hold), LT / L2 (hold), touch AIM (tap = toggle, hold).
- Bug avoided: the style object already had a `hold` flag (tests freeze the style with it); the debug output is `holdDbg`.
- New `tests/hold.py`: LOW muzzle 63 deg down; READY error 0.0 deg, hands 5 cm; ADS error 0.0 deg, sight on target,
  elbow bend 20 deg, hands 6 cm, gun on the face line. PASS. Also PASS: smoke, play, aim, stance, move, anime, freerun,
  explore, touch. `tests/holds_film.py` renders the 3 holds from 4 sides.
- Rifles: the same system takes a rifle (support hand on the handguard instead of the grip), but the game has no rifle
  model yet.
## 0.38.1 (14 Dec 2026): black hair, thick short locs standing up
- All his hair is black now, brows included, for both skin tones (`chars.js` HAIR; hair.js base + a cool sheen at the
  tips instead of the warm brown).
- The classic short spiky-locs look: each strand much thicker (6.8-8.8 mm radius, was 4.4-5.8), fewer and spaced
  1.45 cm apart (~170), 2-3.6 cm long, standing UP and splaying OUT from the head instead of lying back, barely drooping,
  only a little taper, blunt round ends. Lighter on the phone too: ~8.9k triangles (was ~14.6k).
## 0.38.0 (14 Dec 2026): hair: sponge twists with a burst fade (Arcane / Fortnite cel look)
- New `world/hair.js`, built and fitted to the posed head once (same head frame as the glasses), then carried by the
  head bone every frame:
  1. SCALP = exactly the triangles painted as hair on his mesh (body region 13; `chars.js` now keeps `ch.regions`).
  2. BURST FADE: a shell over the scalp along smoothed (area-weighted) normals. A fade value per point: a half-circle
     round each ear + down the nape. Shell 3.2 mm thick on full hair down to 0.6 mm at the fade; colour blends into
     his skin, so the fade reads as shorter hair, not a hard line. Thin by the ears, so it never meets the glasses arms.
  3. TWISTS: roots by POISSON-DISK sampling (area-weighted random points, each kept only if >= 1.05 cm from all others;
     1.3 cm on LOW): even coverage, no clumps, no grid. ~300 twists, each a 5-sided tapered tube (1.3-2.3 cm,
     longest on the crown), leaning back with a soft droop, roots sunk 1.5 mm into the scalp. Painted shading baked into
     vertex colours: a spiral light/dark band round each twist (the coil), warm highlight toward the tip, darker roots.
  4. The hero's own cel shader + a thin inked outline; one merged mesh (~14.6k triangles).
- Bug caught on the way: our triangle winding was the opposite of Babylon's, so the outline's inflated back faces
  showed as a pale film over the hair. Fixed by swapping two corners of every triangle.
## 0.37.1 (14 Dec 2026): lenses closer together
- The gap between the rims at the nose was ~3.1 cm (the lenses followed this head's wide-set eye centres). Now a fixed
  1.8 cm bridge (`SHADES.bridge`, real frames are about 16-22 mm), lenses symmetric about the middle of the eyes.
  Fit check still passes (closest point 1.1 mm from the skin).
## 0.37.0 (14 Dec 2026): glasses FITTED to his real head (nothing pierces him)
- How games do it: glasses are a rigid prop on a head-bone socket, fitted to the head by an artist (Unreal docs:
  skeletal mesh sockets). We do the artist's fitting with maths, once, on the first posed frame (`world/shades.js`):
  1. the hero's skinned mesh, as posed, is taken into the glasses' frame (triangles round the head);
  2. lens centres = the centres of the eye-mesh vertex clusters (on his pupils);
  3. rays over each lens area find the brow / cheeks / nose; the front sits 4 mm clear; the keyhole bridge rests on the nose;
  4. rays map the side of the head; the EAR is found as a bump (sticks out 5 mm+ past the surface 2.2 cm in front and
     behind): top y ~1.6-1.9 cm above the eye line, back edge ~12.4 cm behind the lenses;
  5. arms: a 5 mm point chain from the hinge, back along the temple, resting on the top of the ear, then hooked down
     behind it; every point pushed out until it's arm radius + 1.5 mm from the nearest head triangle (exact
     point-triangle distance, Ericson 5.1.5), then smoothed without going back in;
  6. check: rims, lenses and arms sampled against every head triangle: smallest gap 1.1 mm (`fit.minGap`).
- Look per the reference: near-round lenses 3.9 x 3.7 cm, thick round champagne rims, keyhole bridge, hinge blocks with
  two rivets, temples thick at the hinge and thinner behind. All merged into 2 meshes (2 draw calls).
- `tests/shades.py` now FAILS if any part touches the head (minGap < 0).
## 0.36.4 (14 Dec 2026): the glasses rest on the head like real glasses
- **Bug:** the frame sat about 1 cm too low (lenses over the cheeks) and the arms sloped down onto the ear canal.
  Measured with a marker grid on a side render: the lenses now sit on the eyes (1 cm higher), the arms leave the rims
  near the top and run back almost LEVEL to the top of the ear (where it joins the head, ~11 cm back), rest there, and
  the tip hooks down behind the ear, as in Khaya's reference.
- More in proportion: lenses 4 x 3.6 cm, a touch closer together; slight forward tilt of the front (bottom of the
  lenses toward the cheeks); sits a little closer to the face.
## 0.36.3 (14 Dec 2026): round sunglasses, from Khaya's reference
- Rebuilt `world/shades.js` as classic ROUND shades (Khaya didn't like the square 0.36.2 pair): oval black glossy lenses
  (4.6 x 4 cm) in thick rounded champagne acetate rims (a torus squashed to the lens oval), a small keyhole bridge
  (a raised arch), sturdy arms from the top outer corner back to the ear, hooked down behind it. Round bars now
  (6-sided cylinders), so the arms read as round, not flat.
- Our own model of a common eyewear style. ~15 small parts, 2 materials.
- Checked with `tests/shades.py` (front, 3/4, side, back).
## 0.36.2 (14 Dec 2026): bigger, defined glasses that sit behind the ear
- Lenses bigger: 6 x 3.4 cm (were 5 x 2.4), set 5 mm lower so the eyes sit in the middle.
- Defined frame: a full rim round each lens, heavier along the top (the brow line), plus the bridge.
- Arms run back to the top of the ear (10.8 cm behind the lenses, measured on the side render), then the tip HOOKS
  DOWN BEHIND THE EAR, like real glasses. Every piece is built by one small helper (`seg`: a bar from point A to B).
- Checked with `tests/shades.py` (front, 3/4, side, back).
## 0.36.1 (14 Dec 2026): the glasses, done properly
- **Bug:** the glasses were on BACKWARDS: `Quaternion.FromLookDirectionLH` builds a view rotation (the inverse), so the
  frame faced the back of the head and the arms stuck out in front / sideways. Fixed (now checked in numbers: the
  glasses' forward = the body's forward, the arms sit ~7 cm behind the lenses at the temples).
- **No longer parented to the head bone:** the offset to the head is measured once, then every frame (just before the
  camera draws, after the player and the animation layers) glasses = offset x head. Follows every move, no lag.
- **New design** (`world/shades.js`): slim sharp lenses (5 x 2.4 cm) that wrap a little round the face, a straight brow
  bar along the top, hinges out to the temples and arms back along the head to the ears. Sits a touch further out so
  the far lens never sinks into the face. ~150 triangles.
- New `tests/shades.py` style check: front, 3/4, side and back renders of the head + the game view.
## 0.36.0 (14 Dec 2026): the hero's own swagger + dark glasses
- An ORIGINAL character take on "calm, sharp, cool, unhurried, in control" (no real actor's likeness, no copied
  character designs).
- **Swagger** (`world/style.js`, fed by `game/player.js` whenever the gun is down and he's on his feet): chest up and
  open, chin a touch high; walking, the chest turns with the stride more than a normal walk and the leading shoulder rolls
  up while the head turns back so the eyes stay level, with a small nod per step. Fades out by a sprint.
- **Free arm:** standing, the free hand rests at the front pocket; walking, a long loose unhurried swing with an almost
  straight elbow; back to the normal run arm by a jog (`SWAG_ARM`).
- **Dark glasses** (`world/shades.js`, explore): slim near-black lenses with a faint teal sheen, thin bridge and arms,
  parented to the head bone (fitted once from the first posed frame). A few dozen triangles.
- Not yet: the outfit (long tailored coat etc.) needs a free clothing asset that fits this rig.
- Tests PASS: smoke, move, anime, stance, explore, play, touch, freerun. Face and full-body renders checked.
## 0.35.0 (14 Dec 2026): trees with character
- Round trees (`explore/puffs.js` round template) now come in **5 personalities**, still fluffy, still procedural:
  PROUD (tall, upright, narrow crown held high, a stacked top knot), SLEEPY (wide heavy crown drooping low at the rim,
  trunk leaning back), OLD (thick gnarled twisting trunk, big roots, extra crooked branches), CURIOUS (the whole tree
  leans out to one side, crown pushed out, peeking at the path), LITTLE (short trunk, big round head).
- `explore/nature.js`: leaf trees pick from 5 variants (was 4). Same number of meshes per variant, same thin-instance
  batching, so the cost on the Motorola is unchanged (one more template mesh at most).
- Checked with a lineup screenshot of all five.
## 0.34.0 (14 Dec 2026): playable on the phone, with the original game's touch controls
- **Phone bug fixed:** the CLICK TO PLAY screen covered the game on phones and swallowed every touch, so the touch
  controls never started (Khaya: "click to play doesn't work"). Phones / tablets now get touch controls straight away
  (pointer:coarse), and a finger on that screen also starts them.
- **Laptop safety net:** if the browser refuses the mouse lock (some browsers, embedded views), after 0.8 s you drop into
  FREE MOUSE look (the mouse still turns you, cursor hidden) instead of being stuck. A later successful lock takes over.
- **Touch controls ported from the original VANTA ZONE** (`game/input.js`, pointer events):
  - Left thumb: floating move stick with a ring. Past the ring, roughly forward = sprint ("RUN"); hold it there 0.6 s =
    AUTO-RUN (let go and keep running; touch the stick to stop).
  - Right thumb: swipe to look. A 2nd finger on the right side fires while the first keeps aiming.
  - Round icon buttons on a thumb arc round a big FIRE: JUMP, CROUCH, AIM (tap = on/off, hold = while held), RELOAD, plus
    our DASH, PULSE, MELEE, and a 2nd FIRE on the left. Drag from FIRE / AIM to look. 48 px minimum, scaled to the
    screen height, safe-area aware. "Turn your phone sideways" in portrait. Ammo moved under the signals panel.
- New `tests/touch.py` (real touch events): no gate, 9 buttons, stick moves + sprints, swipe turns, FIRE fires, AIM. PASS.
## 0.33.0 (14 Dec 2026): King of Hearts removed
- Khaya meant Kingdom Hearts, not King of Hearts. Removed: the playing cards over the beacons (`explore/cards.js`), the
  game-rule card at the start, the card in the find banner, the King of Hearts finale and the dusk heart vignette.
  `explore/hud.js` is back to 0.30. Kept: the 0.32 dream mood (heart motes, glass circles).
## 0.32.0 (14 Dec 2026): dream mood (Kingdom Hearts-style undertones, very subtle, our own designs)
- **Heart motes** (`explore/dream.js`): a few tiny glowing hearts drift slowly up around you, like dust in a sunbeam.
  Warm gold by day, coral at Signal Hour, Signal-teal at night (brightest at night). 14 / 28 / 40 on LOW / MID / HIGH.
  One quad drawn as thin instances, moved in plain JS, additive glow (no particle system: no extra engine code).
- **Glass circles:** a faint round stained-glass pattern on the ground under each beacon (Signal colours, a heart in
  the middle, dark lead lines). Pulses softly until found, then stays lit; glows more at night. Tilted to the slope.
  One shared texture and material.
- **Storybook skies** (`style/daycycle.js`): rosier morning horizon, creamier day clouds, warmer sun glow. Small changes.
- **A touch more glow** (`style/post.js`, laptop tiers only): bloom threshold 1.5 -> 1.3, weight .15 -> .2.
- Tests PASS: smoke, explore, play. Day / dusk / night screenshots checked.

## 0.31.0 (14 Dec 2026): King of Hearts undertones
- **The island plays a card game with you** (Alice in Borderland's feel, our own look, kept subtle). New `explore/cards.js`.
- **A card over every beacon:** it floats and turns above the pillar. Card back (vanta black, Signal-teal lattice, thin
  heart-red edge, hollow heart) until you find the beacon, then it flips over (0.5 s) to a hearts card. The 8 beacons
  hold A, 2, 3, 5, 7, 9, J, Q of hearts. Two small canvas textures + two planes per card: cheap on phones.
- **Find banner** shows the card (e.g. "RELAY HILL · 1/8 · A♥"). **All 8 found:** the missing card, "KING OF HEARTS ·
  THE ISLAND WANTS TO PLAY" (ハートのキング), replacing "ALL SIGNALS FOUND".
- **Rule card** when you arrive: a playing card "GAME · SIGNAL HUNT", a heart, "FIND EVERY SIGNAL. THE ISLAND IS
  WATCHING." (ゲーム開始). Starts once the loading screen is gone, holds 4 s (real time), smaller on short phone screens.
- **Signal Hour (dusk):** a faint deep heart-red vignette at the screen edges, fading in and out over 6 s.
- New colour `INK.heart` (#B3243B) in `style/identity.js`, words `WORDS.game` / `WORDS.king`.
- Tests PASS: smoke, explore, play; screenshots checked (rule card at phone and laptop size, card back, flip to A♥, dusk).

## 0.30.0 (14 Dec 2026): he runs faster
- **Faster run (Maruf's feedback: too slow):** jog 4.4 -> 5.0 m/s, sprint 6.8 -> 8.0 m/s (`game/player.js`). The sprint
  build-up is quicker too (ACC_SPRINT 9 -> 12), so full speed still arrives in about a quarter of a second.
- Run lean, counter-twist and the sprint hip lift now follow the JOG / SPRINT numbers instead of hard-coded 4.4 / 6.8,
  so they still peak at a full sprint. The clips' measured speeds (GAIT in `world/chars.js`) are unchanged; the feet
  system's stride warping lengthens the stride to match (x1.18 at a sprint, inside its 1.5 limit).
- Side effect: a full-sprint jump now covers ~7.2 m (was ~6.1 m).
- Tests PASS: smoke, move, freerun, anime, aim, play.

## 0.29.1 (12 Dec 2026): jump while sprinting, on every device
- **Sprint latch (toggle sprint, as in CoD / Apex / Fortnite):** one press of Shift (either Shift) or one click of L3 and
  he sprints until you stop pushing forward (0.35 s) or aim. Holding still works. Why: many laptop keyboards can't
  register Shift + W + A/D + Space at once (key ghosting), so Space was lost mid-sprint; and L3 had to be held in.
- **Jump window widened:** 0.15 s after leaving the ground at speed (bumps, slopes), was 0.1 s.
- New tests through the real inputs: `tests/jump_keys.py` (latch + turning, hold Shift + strafe, latch only) and
  `tests/jump_touch_pad.py` (phone: stick pushed far + look drag + JUMP; controller: L3 click + right stick + A). PASS.

## 0.29.0 (12 Dec 2026): the sprint leap
- **Bigger jump the faster you run** (Kyle Pittman, GDC 2016 "Building a Better Jump": design a jump by height and
  distance, launch speed = sqrt(2 g h); speed-dependent height as in Mario / Mirror's Edge). Standing ~1.2 m as before;
  a full-sprint jump now rises ~1.5 m and covers ~6.1 m (was ~1.2 m / 4.6 m), with a +25% forward drive at take-off.
- Tests PASS: freerun (sprint jump > 5.8 m), stance, move.

## 0.28.1 (12 Dec 2026): free run vs combat strafe, a real leap, idle life
- **No more sideways corkscrew:** he was always strafing (legs up to 75 deg one way, chest 72 back). Now, as in
  Uncharted / Fortnite / Gears: just running, he turns and runs where you go (a carved turn, ~0.3 s about-face, running
  toward the camera is a full-speed run). Aiming or within 1.5 s of a shot he strafes: body on the aim, legs at most
  60 deg toward the move, the rest of the twist up the spine (Epic's orientation warping idea); back-pedal past ~115 deg.
- **Running leap:** a running jump drives forward (+15% at a sprint) and keeps its momentum in the air (no air brakes).
  New key poses: the leap (lead knee up, back leg extended, arms in opposition), held through the top of the arc; a
  compact tuck for a standing jump; legs reaching down before landing. Arc: full gravity up, a short hang at the top
  (60%), a faster fall (130%), same ~1.2 m height.
- **Idle life:** standing still, the head follows where the camera looks (the head turns further than the chest) and
  every 5-9 s he glances to one side and back. Any move or shot cancels it.
- New `tests/freerun.py` (free run faces the move, aimed strafe <= 60 deg, sprint jump leap, idle head tracking).
  Tests PASS: freerun, stance, aim, feet, smoke, play, anime, move.
- **Ninja jump clips (Universal Animation Library 2, CC0) wired in** (`public/anims_x2.glb`, built with
  `tools/build_anims_x.mjs KEEP=NinjaJump_Start,NinjaJump_Idle_Loop,NinjaJump_Land`): a standing jump springs into the
  ninja tuck (chest folded over the knees); a running jump leaps, then pulls into the tuck at the top; coming down
  slowly, the landing clip starts just before touchdown: legs reach, a deep absorbing crouch, he rises. Moving cancels it.
- **Engine bug fixed (all one-shot clips, shooting and reloading included):** a clip that had been held frozen for a
  while restarted part-way through, and after a reset its rotations stayed stuck. One-shots now restart clean
  (stop/start). The build tool also keeps every rotation key on the rest pose's side (q vs -q) so blends can't cancel.
- `tests/move.py` accepts the ninja spring. Known stale: `tests/fire.py` (fails on 0.27/0.28.0 too; `play.py` shoots
  and kills fine) and `tests/feet.py` on a slow machine (real-clock; the previous build fails the same way here).

## 0.27.0 (12 Dec 2026): a heroic stand
- **Stomach in:** the pelvis is set to neutral at rest too (it tipped forward 9 deg against an upright back: belly out).
  Now pelvis 3 deg / back 1 deg.
- **Heroic, composed stand:** chest lifted, chin level and a touch down, knees soft (ready, not locked).
- **Firmer, not sassy:** the hip pop and S-curve are much smaller (weight just favouring one leg); weight shifts are slow.
- **Fighter's stance:** feet about shoulder width (ankles 29 cm, was 23), bladed with the left foot ahead; head over the feet.
- `tests/stance.py` adds the no-belly check (pelvis vs back at rest, <= 4 deg). Tests PASS: stance, smoke.

## 0.26.0 (12 Dec 2026): the run fixed: no belly-first, no "about to fall", lighter steps
Problems (measured): the stock run clips tip the pelvis 23 deg (jog) / 43 deg (sprint) forward; 0.21 straightened only
the spine above it, bending the lower back backwards ("belly first") with an upright chest over trailing legs ("about
to fall"); the head tipped 22 deg forward at a sprint; the hips bounced 24 cm per jog step (real: ~6-10 cm), the heavy,
choppy stomp; standing, the head sat 9 cm behind the feet.
- **Lean as one mass from the pelvis** (`world/style.js` POSTURE): the pelvis is turned to the wanted lean (thighs turned
  back so the legs keep their motion; the leg IK re-plants the feet), the back gets the same lean, straight; the head
  sits in line. Pelvis / back: jog 9 / 9 deg, sprint 16 / 16 deg (was 23 / 5 and 43 / 7), up to ~6 deg more while
  speeding up. The ankle lean and the run-tall lift are gone; a slightly lower centre at a sprint.
- **Counter-twist:** the shoulders turn with the arm swinging forward (in step, ~4-6 cm each way), not a stiff block.
- **Lighter steps** (`world/feet.js`): only 40% of the clips' hip bounce is kept at a run: hip bob jog 24 -> 10 cm,
  sprint 14 -> 6 cm; head shake (vertical acceleration) about halved.
- **Standing balance:** the head now sits over the feet (was 9 cm behind): rest feet 4 cm further back, a touch of lean.
- `tests/stance.py` checks all of it: balance, one-mass hinge (<= 8 deg), hip bob, twist timing. Scenery hidden in shots.
- Tests PASS: stance, aim, smoke, play, anime, feet.

## 0.25.0 (12 Dec 2026): arms clear of the hips
- The arm controller keeps the elbow and the hand outside the torso and hips (this body is broad: ~20 cm from the middle
  to the side of the waist), so the hanging gun arm no longer sinks into the hip. Applies at rest, walking and running.

## 0.24.0 (12 Dec 2026): a simple T-shirt and shorts
- The hero wears a deep red T-shirt (short sleeves, square-ish neck) and near-black shorts to mid-thigh: his red + black
  palette. Painted onto the base body's regions (`tools/build_char.mjs BARE=1 TEE=1`), so no extra meshes or draw calls.
- Clean hems: new `tools/hard_regions.mjs` cuts the triangles along the straight hem lines (waist, neck, shoulders,
  sleeves, thighs), so the edges are crisp instead of smeared or zig-zag (~1.3k extra triangles).
- Pipeline: build_char (BARE=1 TEE=1 FACE=1, empty outfit) -> strip_tex -> hard_regions -> toon bake -> public/hero_tee.glb
  (a new file name per look, so browsers can't show a cached old one).

## 0.23.0 (12 Dec 2026): aim down sights on every device, a proper two-handed grip, no gun in the leg
- **Aim (ADS), industry-standard bindings:** right mouse held (CoD / Fortnite / Apex default "hold"), LT / L2 held on a
  controller, and an AIM toggle button on touch (CoD Mobile style). Aiming zooms in (~1.4x, FOV 1.0 -> 0.72 rad), pulls
  the camera in over the shoulder (2.9 -> 1.7 m), slows you to a careful walk (2.2 m/s, sprint cancelled), scales look
  sensitivity with the zoom (tan of half the FOV, so aiming doesn't feel faster) and tightens the shots to dead-on
  standing. Eases in over ~0.2 s, like a pistol's ADS time.
- **Hip fire stays:** shoot without aiming and the gun snaps up from the carry; hip shots spread a little (more when moving).
  The crosshair opens and closes with the spread, so accuracy is visible.
- **Two-handed grip:** whenever the gun is up (hip fire and aiming) the left hand wraps the gun hand (isosceles grip),
  by 2-bone IK, elbow down and out. Measured: hands 6-7 cm apart. Aiming raises the gun level to the eye line and dips the
  head to the sights.
- **Shots come from the gun:** muzzle flash and tracer start at the pistol's barrel (they started from a fixed point in
  the air). Aimed shots kick less than hip shots.
- **No gun in the thigh:** at rest the pistol is held out from the leg (centre 16 cm from the thigh, was inside it); the
  carry at a walk and jog sits further out too.
- **Bug fixed (mouse):** buttons now come from mousedown / mouseup. Pointer events send no second "down" while another
  button is held, so aim-then-fire (right held, then left) would never have fired.
- New test `tests/aim.py` (rest clearance, hip grip + muzzle, ADS zoom/camera/speed/crosshair, release, mouse buttons
  incl. aim-then-fire). Tests PASS: aim, stance, smoke, play, anime.

## 0.22.0 (12 Dec 2026): the hero back to the plain base body
- Hero is the Superhero Male base (Universal Base Characters, CC0) with no clothes, painted gear, scarf, cape or gauntlet;
  eyes, brows and buzzed hair kept. Built by `tools/build_char.mjs` with `BARE=1 FACE=1` (new BARE option: all skin) and
  an empty outfit, then the toon bake. `?gear=1` shows the old gear.
- Dark skin is the default (`?skin=light` for the lighter tone); the dark tone is deeper (#4a2e22, was #6b4430).

## 0.21.0 (12 Dec 2026): how he stands and carries himself
Khaya: the stance was wide ("nobody stands like that"), the gun was always up, the run looked like a generic demo
character and the free hand swung back toward his backside. One job: stance, gun at rest, run posture, arm pump.
Research: figure drawing and classical sculpture (contrapposto), sprint coaching and sprint biomechanics studies (arm
action, trunk lean), Call of Duty's tac sprint (kept).
- **Rest stance** (`world/feet.js`, `world/style.js`): feet about hip width, left foot a little forward (the relaxed, ready
  stance of a right-handed fighter). The clip's idle stood at 1.9x hip width; now 1.06x. He gets there with SETTLE STEPS
  after he stops: one foot, then the other (never both at once), small and calm.
- **Contrapposto**: weight on one leg, that hip up and the hips over that foot; shoulders tilt the other way; the leg IK
  straightens the standing leg and softens the free knee. He stands tall (chest up, no slouch), breathes (~15 a minute)
  and shifts his weight to the other leg every 6-11 s.
- **Gun at rest**: 1.5 s after the last shot the pistol comes down to his side, muzzle low; at a walk or jog it's carried
  low and swings with the stride. Fire and it snaps up (measured: hand from 0.97 m to 1.4 m within 0.2 s); the shot
  itself never waits. Reload, melee and pulse keep their own arms. (Replaces the two-handed low-ready jog and the
  always-aiming idle.) Crouch and the tac sprint keep their own arms.
- **Straight back, lean from the ankles** (`game/player.js`, `world/style.js`): the old running "hunch" is gone. The whole
  body tilts as one line from the feet (about 3 deg at a jog, 6 at a sprint, up to 7 more while speeding up), and a
  posture controller measures the back each frame and keeps it straight (lower and upper back within a degree or two),
  head in line. At a sprint, hips-to-neck lean 50 deg (folded at the waist) -> 15 deg, with the back itself straight at 7 deg. The hips ride ~3.5 cm higher at a run (run tall).
- **Arm pump** (`world/style.js` arm controller): both arms are placed by angle and 2-bone aim: the upper arm swings from
  the shoulder, front to back; elbow ~90 deg in front, opening on the backswing; the hand travels from the hip to about
  chin height and never crosses the body (stays 12-21 cm out from the middle). Measured: arms swing in opposition to the
  legs (left hand peak 190 deg from the left foot's; 180 = perfect). The old pump swung the forearm behind the hips.
- **Knees always bend forward** (`world/feet.js`): at toe-off the IK could flick a knee backwards for 2 frames. Fixed;
  foot slide also dropped (walk 0.08 -> 0.02 m/s, stop-and-go 0.24 -> 0.17).
- New test `tests/stance.py` (rest, stop, jog, sprint, fire; fixed 60 FPS clock on the open map, scenery hidden):
  ankle gap, weight foot, gun height, gun-up time, hand path, arm timing, back lean and straightness.
- Note: in the test renderer (swiftshader) the picture can turn black for good some time into a session (0.20 does the
  same); the tests use a fresh page per section. Not seen on real devices so far.

## 0.20.0 (12 Dec 2026): mouse + camera, tactical sprint, shoes on the ground, snappier
- **Mouse look fixed** (`game/input.js`): look only comes from a locked mouse (the old fallback read the free cursor, which stops at the screen edge: "I can't look 360"). A CLICK TO PLAY screen shows whenever the mouse is free (first load, Esc, alt-tab); the lock asks for raw mouse movement (no Windows acceleration) and falls back to a normal lock; the first click only locks, it doesn't fire. `[` / `]` change sensitivity (saved on the device). Touch and controllers never see the screen.
- **Camera**: `X` swaps the camera shoulder (slides smoothly). The spring arm and sprint FOV were already in.
- **Tactical sprint** replaces the Naruto run (Call of Duty's tac sprint): gun hand up by the shoulder, muzzle to the sky, free arm pumping in time with the legs. Fire mid-sprint and it snaps to the aim (run-and-gun); shots spread ~3 degrees at a sprint, a little when running fast, none walking or standing.
- **Shoes on the ground**: the shoe soles sat 7 cm under the floor (measured from the skinned mesh). The model is lifted by that, each planted foot finds the ground height under itself, and the foot tilts to the slope.
- **Snappier**: run speed in ~0.35 s (was ~0.65), quicker turns (15 rad/s, was 9), clip blends settle in ~0.15 s (was ~0.25), and jump / dash presses are buffered for 0.15 s so they're never lost.
- Tests: smoke, play, move (new speed-up target), anime (tac sprint), feet, hero, explore, flash, trav PASS.

## 0.19.0 (12 Dec 2026): Animation step 1: feet that grip the ground
Khaya: animation only until it feels right. Step 1 = no foot sliding. New file `world/feet.js` (hero).
- **Stride warping** (Epic's method in Lyra / Fortnite): each frame the game compares how fast the clips' planted foot slides back with how fast the body really moves, and stretches or shortens the stride with leg IK. The step rate stays natural. Shorter strides also lift the foot less, so the jog is a real jog, not a bound.
- **Foot locking**: when the toe joint touches down (read from the animation) its spot is pinned and 2-bone leg IK keeps it there; the heel still rolls up naturally before the foot lifts. Knees always bend the way the animation bends them.
- **Hip drop**: if a leg can't reach its spot, the hips lower a little instead of the knee snapping straight.
- **Catch-up steps** (our extra): standing or turning on the spot, a foot left behind takes a quick little arc step instead of sliding; planted feet keep their angle while you turn.
- Off (eased out) in the air, dash, slide, hero landing, climbing and gliding.
- Measured (tests/feet.py, fixed 60 FPS clock), planted-foot slide before -> after: walk 0.63 -> 0.05 m/s, jog 2.63 -> 0.16, sprint 2.3 -> 0.16, stop-and-go 1.29 -> 0.25, turning 0.43 -> 0.10. No over-stretched legs, no backwards knees.
- New tools: tests/_feet.py (measures the clips' feet), tests/feet.py (slide test), tests/feet_film.py (side-view filmstrip, old vs new).
- Tests: feet, smoke, play, move, anime, hero, explore, flash PASS.

## 0.18.0 (12 Dec 2026): The Island, step 2b: detail pass + "the island listens"
- **Trees with character** (`explore/puffs.js`): crowns are lopsided (off-centre, mixed puff sizes, gaps), with a fringe of small leaf clumps breaking the outline and 2-3 branches poking out with their own tufts. Pines get drooping tips per tier; the grove is a leaning old tree that forks into limbs.
- **Bark**: trunks twist, flare into lobed roots at the base, and carry painted vertical grooves.
- **Rocks** are procedural now: chunky carved facets, layered shelves, chips and cracks, moss on the upward faces, pebbles at the foot.
- **Our twist, "the island listens"**: teal Signal veins run up some trunks (every grove tree) and through some rocks, faint by day and glowing at dusk and night; ~1 in 5 rocks grows glowing Signal crystals; veins glow brighter near the nearest signal you haven't found, so the world points the way.
- **Nature reacts**: crowns sway in the wind; a Signal pulse makes nearby crowns shiver; grass parts around you as you move through it.
- Cost: no new textures or downloads; the glow mask rides in the vertex colour alpha; one shared material, one draw per template.
- Tests: look (day, dusk, night), smoke, play, explore, trav, anime, hero PASS. (Swiftshader FPS means nothing; Motorola check is step 5.)

## 0.17.0 (12 Dec 2026): The Island, step 2: one look
- **Bubbly trees** (`explore/puffs.js`): round trees, pines, the twisted grove and bushes are now procedural PUFF crowns (lumpy rounded shapes, no leaf cards), shaded as one shape with sphere normals (the standard stylised-foliage trick: Polycount / Unreal forums / 80.lv), coloured by height from deep canopy to sage. Near and far detail levels; one draw per template for the whole island; 3 subdivisions on laptops, 2 on phones. Kit grass cards removed (the real blades stay); ferns become small bushes.
- **Signal Coast ground**: grass, earth, sand, rock, roads re-picked to the palette (sage grass, warm sand, slate rock; the violet slate is gone).
- **Town painted further**: city kit textures simplified more (bigger colour shapes, less photo detail) so it matches the nature.
- **HALCYON amber**: enemy visors and accents are #FFB020, so enemies read instantly; red stays the hero's.
- Grass blade tips less lime.
- Tests: look (day, dusk), smoke, play, explore, trav, anime, hero PASS.

## 0.16.0 (12 Dec 2026): The Island, step 1: lighting and sky
Plan: MILESTONE_ISLAND.md (palette "Signal Coast"). Khaya: "Its too dark all around, it feels like I messed up the lighting settings."
- **Day cycle** (`style/daycycle.js`): four moods blended smoothly, one loop ~17.5 min: morning, midday (default, most of the loop), **Signal Hour** (our own dusk: apricot, ember coral, deep teal) and night (deep-sea blue, bright cool moon). Each mood drives sky, sun/moon, fill light, haze colour and distance, painted shadow and light tones, foliage ambient, exposure and colour grade; the PBR sky light is repainted every 2.5 s. `?tod=morning|day|dusk|night` locks a mood, `?cycle=60` makes a loop take 60 s.
- **Sky** (`world/sky.js`): colours are uniforms now; fluffy cumulus clouds lit on the sun side with bright thin edges, crisper far away (Sea of Thieves, SIGGRAPH 2018); the **Signal aurora** (teal-mint ribbons at night, a hint at dusk); stars; a softer moon disc.
- **Brighter, truer colour** (`style/post.js`): Khronos PBR Neutral tone curve instead of ACES (ACES crushed darks and drained colour), no extra contrast, no vignette, a softer glow on bright things; grade shadows lean teal.
- **Shadows coloured, never black**: painted shadow tone lifted to teal-grey (~70% bright); the city and nature kits now share it (they had their own violet one).
- Night foliage no longer glows: the foliage light floor follows the mood's ambient.
- Tests: new `tests/look.py` (each time of day x 3 views, before/after vs an older build); smoke, play, explore, trav, anime PASS.
- Next (step 2): one look: grass and leaves are still a bright lime that doesn't match the palette.

## 0.15.0 (12 Dec 2026): anime moves
Khaya: "What kind of anime moves can we use that would also work well as game animations... make it smooth, playable and cool."
How: hand-made KEY POSES layered on the clips (`world/style.js` POSES), the way anime animators work: strong silhouettes the body snaps into and out of with a fast ease (sharp, never a hard cut). Guilty Gear Xrd's "limited animation" is the reference for clear key poses (GDC 2015).
- **Ninja run** (sprint): torso folded forward, head up on the target, both arms swept straight back, scarf flat behind. The arms sit on the aim base so nothing pumps against the pose.
- **Flash step** (replaces the roll; Q / RB / DASH): ~4.5 m in a blink (0.13 s) in the direction you push, afterimage smears from the head, chest and hips (Babylon TrailMesh), a crouched brake pose, then you come out at a run. Once in the air per jump, 0.6 s cooldown. Movement is sub-stepped so a dash can't pass through walls.
- **Akira slide**: the body swings side-on to the slide, leans back, lead leg out and back knee down (held key pose of the kneel clip), free hand dragging with an ember spark trail, gun arm out. Slide friction is now steady (a longer, smoother glide) instead of a fast stop.
- **Three-point landing**: big falls land on one knee with the fist planted, chest down; held ~0.75 s with the dust ring and camera shake; jump / dash cancels.
- **The pistol is real now**: Kenney Blaster Kit "blaster-a" (CC0), painted gunmetal, in the right hand (`world/fx.js`, `public/pistol.glb`, texture stripped by `tools/strip_tex.mjs`). Reloads start with a two-turn **gun twirl**.
- **Cool idle**: after 4 s standing without shooting, weight shifts onto one hip, head tilts.
- Engine fixes found on the way: holding a clip on a frame now uses a crawl speed (Babylon threw a clip back to frame 0 when speed was set to 0 right after a jump); key poses jump straight to their frame through the blend; clip clocks use the real animation time step.
- Tests: new `tests/anime.py` (each move triggers; sheet of shots), `tests/poses.py` and `tests/_gun.py` (tuning tools). All PASS: anime, flash, move, style, smoke, play, fire, explore, trav, hero.

## 0.14.0 (12 Dec 2026): the Runner moves like a hero
Khaya: "the character just looks like a normal guy... more sleek and cool while doing his actions. Do it all, with taste."
Research used: Overwatch's animators break poses on purpose for strong, readable silhouettes, inspired by anime (GDC 2016, David Gibson), and keep heroes "poised to attack" in their idle (Blizzard, 2025); poses are built in layers of additive adjustments (Crysis 2 / CryENGINE docs, Naughty Dog "additive" layers, Overwatch springs, GDC 2017); lean belongs in the spine (Vulkan glTF tutorial, procedural lean); Guilty Gear Xrd's held key poses ("limited animation", GDC 2015).
- **Style layer** (`world/style.js`): after the clips, small bends around the body's own axes, eased per move:
  - running: a runner's forward line that grows with speed, head kept level on the target;
  - standing: chest up, chin down (combat-ready);
  - turns: the lean now bends the spine (the whole body only tips a little);
  - shots: a short chest and gun-arm recoil on a spring;
  - head leads into turns.
- **Low ready:** running without shooting, the gun comes down to a ready carry; it snaps up the moment you fire and stays up 1.5 s. Standing still he holds aim.
- **Power slide:** lead leg out, back knee down (held key pose from the kneel clip, legs only), torso leaning back, free arm trailing, gun up.
- **Hero landing:** a real fall (not a normal jump, not at a sprint) lands on one knee, held for a beat (key pose), with a dust ring and a small camera shake; jump or roll cancels it.
- **New moves** from the free animation library (Khaya's copy has 43 clips; 19 were used): `tools/build_anims_x.mjs` -> `public/anims_x.glb` (89 KB), NEXT only, so the first build's `assets/anims.glb` is untouched.
  - **Signal pulse** (F / controller Y / PULSE button): the gauntlet throws a cone shockwave, 14 m, 60 damage, staggers, 5 s cooldown; runes flash; teal ring; ready chip / button dims while recharging.
  - **Melee** (V / R3 / MELEE): jab-cross combo with a short lunge, 2.4 m, 50 damage.
  - **Hit-stop:** pulse and melee hits freeze all animation for ~70 ms (the classic action-game impact trick); movement and input keep going.
- Pose fix: holding a clip at a frame now plays fast into the pose and stops there (a direct jump to a frame didn't stick).
- Tests: new `tests/style.py` (side shots of every move, PASS); flash, move, smoke, play, fire, explore, trav, hero, anim PASS; pulse and melee damage checked (100 -> 40 -> dead).

## 0.13.0 (12 Dec 2026): natural movement: walk into a run, shorter steps, running jumps, weight
Khaya: "The movement feels very stiff... a jump while running is a leap. His steps are too wide. Implement a walk to run mechanism. Way smoother and natural, think about every corner case."
- **Walk -> run:** speed now builds up instead of jumping to full. A tap of W is a step; holding it walks, then runs (run speed after ~0.65 s). Braking is quicker than speeding up; a sharp turn or reversal plants and pushes off. Caps Lock toggles walking; a half-pushed stick (phone or controller) walks; Shift sprints. Moving backwards is 30% slower.
- **Shorter, quicker steps:** the step rate now comes from the speed, using real human cadence (walk ~1.8 steps/s, jog ~2.8, sprint ~3.3), instead of the clips' own slow rates, which gave ~2 m strides at a jog. Feet stay in step across the blend (0.11).
- **Running jump:** goes straight into the air pose. The standing jump's crouch-and-spring is what made it look like a leap. A standing jump still springs, a bit quicker so the feet leave with the body.
- **Landing:** moving = flow straight back into the stride with a knee dip (a damped spring, deeper for harder landings); only a big drop while standing still plays the full landing clip.
- **Kerbs and bumps** no longer flick the legs into the jump pose: the air pose needs a real jump, rising, or more than 0.16 s in the air. Plus 0.1 s "coyote time" to still jump just after running off an edge.
- **Weight:** the body leans into speed-ups (forward), against braking (back) and into turns (sideways), from the real acceleration, small angles, eased.
- **Turning on the spot:** feet stay planted while the torso follows your aim (up to ~60 degrees); past that the body steps round with a few slow steps. When moving, the body turns at a capped rate instead of snapping.
- New `tests/move.py` checks the ramp, lean direction, running vs standing jump and turn-in-place. All tests PASS (flash, move, smoke, play, fire, explore, trav, hero, anim).

## 0.12.0 (12 Dec 2026): no more flash to the default pose
Khaya: "every animation that's invoked flashes in the default pose for a split second. Fix that and make it smooth."
- **Found it with a new test** (`tests/flash.py`): it plays every move with real keys and mouse, records every bone each frame, and measures how close the body is to the rest (default) pose. Before: the whole body snapped to the rest pose for one frame when a shot, a reload and a roll started (distance from rest dropped from ~50 degrees to 0-13).
- **Cause 1 (the flash):** to restart a clip we jumped it to its first frame. By default Babylon writes that frame straight onto the bones, skipping the blend, which knocked the whole pose for that frame. Now the jump goes through the blend (`goToFrame(frame, true)`).
- **Cause 2 (a pop at the end of shots and reloads):** clips loop underneath, so a finished one-shot wrapped back to its first frame while it was still fading out. One-shots now freeze on their last frame (speed 0) and fade out from there. The death pose uses the same hold (it also used a direct jump before).
- **Cause 3 (fingers and twist bones):** only the named arm and spine bones were in the upper-body layer, so fingers and the rest sat in the rest pose and popped whenever a full-body clip (roll, hit) played. The upper layer is now every bone that isn't a leg bone.
- **Smooth, steady cross-fades:** blends now run by time (about a quarter second to settle) instead of per frame, so they feel the same on a 20 FPS phone as at 60 FPS. They used to snap almost instantly at low frame rates.
- Tests: flash (no frame near the rest pose), smoke, play, fire, explore, trav, hero, anim: PASS.

## 0.11.0 (12 Dec 2026): less grain on phones, smoother legs, camera stays out of walls
Khaya (on his phone): "The game looks really grainy... it needs to be better than Free Fire and PUBG, keeping light too. The animation needs work, it needs to be smooth."
- **Phone path (all phone tiers):** draw straight to the screen with the GPU's own 4x MSAA, no post-process chain (no FXAA, no render-to-texture copy). Phone GPUs are tile-based, so screen MSAA resolves inside the tile, while a post chain costs a full-screen read and write every frame (Arm Mali GPU best-practices guide). Tone mapping and the colour grade now run inside the materials. Cleaner edges, less work.
- **Sharper:** phones now start at about 62% resolution instead of 50% (made affordable by dropping the post chain); adaptive resolution still steps down if the frame rate falls.
- **Anti-aliased paint noise:** every noise layer in the painted shader (ground grain, brush strokes, paint grain) fades out once it gets finer than about 2 pixels at that distance. Before, sub-pixel noise turned into flickering salt-and-pepper, worst at phone resolution. (Frequency clamping, Inigo Quilez / GPU Gems 2 ch. 26, done with distance.)
- **Leaf textures bled:** the see-through pixels of the nature kit's leaf textures held dark junk colour that filtering pulled into every leaf edge (dark speckled fringe). `tools/bleed_leaves.mjs` fills them with the leaf colour once, offline. Shapes unchanged.
- **Smooth legs (1D blend space + foot sync):** idle / walk / jog / sprint are blended by real speed instead of swapped at thresholds, and all gait clips are phase-locked to one stride clock, lined up where the feet pass (measured from the clips with `tests/_phase.py`). Blends never mix a left step with a right step. Stride speed matches ground speed (less foot sliding). Speed is eased, so tapping a key doesn't pop.
- **No flicker on thresholds:** dead zones on backpedal (diagonals) and on the sprint arms.
- **Spring-arm camera:** the camera never goes inside a wall or a box; it pulls in fast and eases back out. The shoulder offset shrinks when you hug a wall on the right.
- Tried and left off (documented in nature.js): two-sided leaf lighting (made back faces dark) and alpha-to-coverage leaves (screen-door pattern on test hardware; to retry on a real phone).
- Tests: smoke, play, fire (hold now 2.5 s: at 2 FPS in the test browser 1.2 s was only two frames), explore, trav, hero, anim: PASS.
- **Needs Khaya's phone:** real FPS and how the picture looks; test FPS here means nothing.
## 0.10.0 (12 Dec 2026): the art style gets a home, and the hero becomes the Signal Runner
Khaya: "the art style really does not have a home" and "he looks like a normal cop... he has to be the mascot". Agreed direction: **painted anime** (IDENTITY.md §7b) and the **Signal Runner** (§7c).
- **One world, one look (`style/paintkit.js`).** The city and nature kits were near-photo PBR next to a painted terrain and an anime hero. Every textured kit material is now converted to the same painted shader as the terrain, with its texture **simplified into colour fields**: the texture's own average (its tiniest mip, free) plus a softened, reduced version of its detail. Background-painting style: big shapes stay, photo noise goes.
  - **Glass stays glossy PBR.** Leaves stay cut-out, decals stay blended, everything else is solid.
  - **Kit shadows** get the lifted violet shadow (textured albedos are darker than the terrain's).
  - **Foliage:** no self-shadowing, plus a light floor, so leaf cards facing away don't go black. Trees are lit as a mass, the way painted trees are.
- **Painted mountains.** The grey slabs become rock **strata**: warm sandstone and violet slate bands following the height, grass breaking unevenly into rock, and a clean snow cap that sits thicker on ledges.
- **The Signal Runner** (`world/runner.js`, about 2.5k triangles, built in code and fitted to the body at load):
  - **Base:** black hood-and-short-jacket; the old vest becomes the jacket's bulky body panel. Warm charcoal cargos, black boots, crimson accents (`SCHEMES.RUNNER`).
  - **One crimson cloth:** a rolled **scarf** on the collar, a **shoulder mantle** over the left shoulder, and **two tails** down the back.
  - **Moving tails:** they trail behind your motion, flutter in a travelling wave and lift when you fall or glide. All in the vertex shader, driven by the root's smoothed velocity.
  - **Signal gauntlet** on the right forearm, the FMA-style asymmetry: dark metal bracer over the sleeve, three gold rings, **rune dashes** that glow signal-teal. They wake within 40 m of an unfound signal and while gliding, and bloom on laptops. The same runes run along the mantle's hem.
  - Each piece is parented to the bone it rides on (neck, upper spine, left clavicle, right forearm), so the animation carries it with no skinning cost.
- **HALCYON troopers go cold:** gunmetal, slate, an ice-white helmet, an orange visor. Red on screen now only ever means the hero.
- **Bugs found on the way:**
  - Extra `AddUniform` values in the diffuse step never reached the shader, which zeroed the colour. Values are now written into each material's shader as constants.
  - Kit textures are sRGB-decoded by the GPU already, so the gamma maths doubled the darkness.
  - Leaf textures are black where transparent, and blurring dragged that into the leaf colour (whole bushes went black). Colour is now divided by alpha.
  - Tube parts were wound inside-out and invisible. The builder now checks winding.
- **First try that didn't work:** a long half-cape stood out like a red wing in aim poses and fought the arm. It became the short mantle.
- Tests: smoke, play, fire, explore, trav, anim, hero all PASS at 0.10.0, phone tier included.

## 0.9.0 (11 Dec 2026): anime characters, an identity of its own, opacity audit
Khaya: "make sure all things that are opaque are opaque to the right level... capitalize on the anime angle slightly more, in a good way, don't make it look cheap... give it its own uniqueness, same depth as the Teki Solves site."
- **Bug fixed: the hero and troopers were drawn see-through.** Their vertex colours carry an alpha channel, so Babylon put them in the alpha-blended pass, which doesn't depth-sort a mesh against itself. In close-ups the black vest drew *over* the hero's face. Characters are now forced opaque; the alpha stays as shader data only.
- **Opacity audit** (every material with alpha, on HIGH and LOW; script in the 0.9.0 notes):

  | Thing | Mode |
  |---|---|
  | Characters, bark, rocks, trunks | **opaque**. Bark had a pointless alpha-test; a `discard` turns off the GPU's early depth test, which costs the most on phones |
  | Leaves, flowers, ferns, far leaf cards | **alpha-test (cut-out)**, never blended: no sorting problems, no see-through |
  | Window glass, road decals, beacon beams | **blended** (they really are see-through) |
  | Water | blended on MID/HIGH, **solid on LOW** (cheaper; the sky reflection still sells it) |

- **Anime character shading** (`style/toon.js`, after Guilty Gear Xrd, GDC 2015). Not a cheap 2-tone filter:
  - **Offline bake** (`tools/bake_toon.py` + `tools/toon_io.mjs`, about 3 s per character, zero cost on the phone):
    - smoothed shading normals per garment
    - a rounded face (normals bent toward a sphere, so the face shades cleanly, not with nose and cheek blotches)
    - an AO mask for folds (proximity obscurance, 9 cm)
    - the eyebrows split into their own part
  - **Shader:**
    - one crisp light/shadow edge, anti-aliased with `fwidth` to one pixel at any distance
    - folds forced into shadow
    - skin shadows warm rose, cloth shadows cool violet, a thin warm band where light turns on skin
    - a rim on the lit side (warm for the hero, cold for HALCYON)
  - **Outlines:** width per body part, carried in the normal's length (Babylon's outline pushes along the normal; lighting re-normalises it). Eyes and brows 0 (the "rings" are gone), face .4, hair .55, hands .7, body 1.
  - Troopers use a toon-baked copy, `public/trooper_m.glb`. The first build's `assets/char_m.glb` is untouched.
- **VANTA ZONE identity, `IDENTITY.md`:**
  - **Idea and principles:** "light is earned", plus three principles: silhouette first, light is earned, ma then the cut.
  - **Palette:** vanta, bone, ash, signal, ember, halo.
  - **Type:** Saira Condensed, Zen Kaku Gothic New for one real Japanese line under titles, JetBrains Mono. Self-hosted and subset to 8–18 KB each.
  - **Shape and motion:** the slash shape; motion = a fast cut, a held pause, a slow leave.
  - **Voice, and a "not us" list.** Teki / Solves appears only as a maker's mark.
  - Tokens are in `style/identity.js`. Every Japanese phrase is listed with reading and meaning.
- **In the game now:**
  - **Loading screen:** wordmark, katakana, a searching signal line, the maker's mark.
  - **Zone banner:** zone number with drawn lines, condensed name with a slash wipe, the Japanese line a beat later.
  - **Signal banner:** slash panel with a signal edge.
  - **Compass:** ember north, signal beacons, mono distances.
  - **Badges** for signals and kills, the map, the stamina ring.
  - **Touch controls untouched**, as agreed.
- **LOW:** real kit trees within 18 m (the old low-detail pines read as shards up close). A handful of trees, one draw per tree part.
- Tests: smoke, play, fire, explore, trav, anim, hero all PASS; look shots on HIGH and LOW, no errors.

## 0.8.1 (11 Dec 2026): graphics pass, part 2: one light for the whole world
Khaya: "we can still improve the character and the environment". Research report first, then piece 1 of 5: sky light and one colour grade.
- **Sky light (image-based lighting), new `src/style/light.js`:**
  - The city and near-tree kits use PBR materials, which expect an environment map ([docs](https://doc.babylonjs.com/features/featuresDeepDive/materials/using/HDREnvironment)). We had none, so they looked flat and plastic, and their shade sides went near black.
  - At load, a small cube map (6 × 32 × 32) is painted from our own sky colours. Babylon's spherical-harmonics tool turns it into soft all-round light. No download, no per-frame cost, plain 8-bit so phones and WebGL1 are fine.
  - PBR materials get the sky light, and the flat fill light is switched off for them so it isn't counted twice.
  - The fill light used by the painted materials (terrain, hero, landmarks) takes the same sky colours from above and below.
  - PBR sun strength is matched to the painted shader (`directIntensity .6`). At full strength the kit came out about twice as bright in sun; the plaza looked washed out.
  - The water reflects the sky (fresnel: strong at low angles).
- **Sky, haze and fog are one palette.** The sky colours now live in `SKY` in `world/sky.js`, shared by the dome, the light map and the fog. The fog is the horizon colour averaged all the way round, and the bottom of the sky blends into it, so far land fades into the sky with no line. Haze starts further out (HIGH 110 m, MID 95 m, LOW 55 m).
- **Colour grade, every tier:** a painter's split-tone with Babylon ColorCurves ([docs](https://doc.babylonjs.com/features/featuresDeepDive/materials/using/imageProcessing)): cool shadows, warm highlights, a little richer mids. Saturation lift reduced (it made the grass neon).
- **Ground greens** pulled toward sage and olive so they sit with the kit's deep tree greens.
- **Bug fixed: far trees were floating scraps.** Two causes:
  - The far tree models mark their leaf cards in the vertex alpha. The mesh had vertex alpha switched off, and Babylon then forces it to 1, so no card was treated as a leaf. Every card drew as a solid green quad with gaps. Alpha is on again; the material is forced opaque, so there's no blending cost.
  - Far away, blurred mip levels thin the leaf alpha. It's now boosted with distance (the first build's fix).
- **Known, next:** the far *pine* model (first build's low-detail pine) still looks thin, most on LOW where it's used up close. That goes with the trees and wind piece.
- Tests: smoke, play, fire, explore, trav, anim, hero all PASS; look shots at HIGH, MID and LOW with no errors.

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
