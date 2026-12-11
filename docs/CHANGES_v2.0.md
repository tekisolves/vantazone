# VANTA ZONE 2.11.0: a hand-made map (environment pass, chunk 1)

**Why:** the match map used to be random every game. The roads were 6 tiles wide and ran straight from spawn to spawn
(38-tile shooting galleries), and the districts were open fields with scattered blocks. The maps players come back to
(Dust2, CoD's Crossfire, The Last of Us MP) are made by hand around a few rules. This chunk applies them.

**The rules used** (sources: Game Developer's Dust2 analysis, Ballard's Last of Us MP breakdown, CoD pro players on
GamesRadar, Upton's GDC "landmarks, paths, edges, nodes, districts")
- **Three lanes** from every spawn: the road down the middle and a flank through each neighbouring district.
- **Fair timing:** one quarter of the map is drawn by hand and turned four ways around the centre, so every spawn has
  the same routes and the same distances.
- **No spawn-to-spawn sightlines:** each road has a stalled "bus" island and crate stacks offset lane by lane.
- **Chokepoints:** the plaza is reached through gates; buildings line the streets with gaps you can push through.
- **Landmarks** stay put: the crane, the water tower, the fuel tank, the radio mast and the central monument.

**Measured** (`tools/map/metrics.py`, same layout as `MAPQ` in index.html; keep the two in sync)
- Longest open straight line: 15 tiles (was 38). No spawn can see another spawn.
- Every floor tile is reachable. About 15 tiles from any spawn to its plaza gate.
- Overhead plan: docs/map_211.png.

**Notes**
- Districts keep their own blocks: containers in the yard, buildings in Old Town and the depot, broken stumps in the
  ruins. A block on a road is a container for now (it becomes a proper bus in chunk 2, the street art pass).
- The old random generator is still in the code (`MAPFIXED=false` turns it back on).
- Explore is unchanged.

**Tests:** func, climb, botpark and map211 PASS, no errors. Bots path, climb and fight on the new layout.
Perf on the phone profile (perf3, back to back): old 13.4 vs new 13.2 FPS, which is parity (draw calls 42 vs 49).

# VANTA ZONE 2.10.0: the street operator and a thick plate carrier

**The new default look** follows the art-direction references: Pixar-style stylised realism, with oversized streetwear and muted colours.
- The outfit is an oversized knitted sweater, baggy cargo trousers, chunky off-white sneakers and a balaclava, all fitted from MakeHuman community clothes.
- The sweater and cargos are puffed out along the body's normals, so the folds never cross. The puff fades toward the cuffs and ankles, so the cuffs gather like real fabric.
- **Thick plate carrier, the CoD / Fortnite way:** the vest is turned into a real closed slab of armour, made of an outer face, an inner face and side walls on every open edge.
  - It's 1.6 cm thick, rising to 3 cm over the front and back plates.
  - It's offset along the body normal, so the vest's lining moves out with it.
  - A ray-cast push keeps it beyond the farthest layer of cloth under it, and any strap that would end up under loose cloth is hidden.
- Garment detail drawn in the shader: ribbed cuffs and hem on the sweater, cargo pockets with flaps on each thigh, and a midsole seam on the sneakers.
- **New colour schemes:** STREET (the default), VANGUARD, ARCTIC, DUNE, URBAN and FOREST. They're mostly black, charcoal, grey and off-white, with one accent colour used only on detail lines. Neighbouring garments differ in value, so they stay readable.
- The old tactical kit is still buildable: `OUTSET=tactical` in tools/fit_outfit.py.

**Readability, after Riot's "VALORANT Shaders and Gameplay Clarity"**
- **Gradient ramp:** a 4-step light ramp (highlight, midtone, soft core shadow, and never black), filtered for a soft roll-off instead of hard cel bands.
- **Foe rim:** enemies get a red rim light at their silhouette edges. It favours upward-facing edges and grows stronger with distance, so an enemy at range still reads as an enemy. Your own character has none.

**Cost:** the hero is about 12.4k triangles (it was 11.3k), still one draw call. Perf on the phone profile (perf3, back to back): old 11.5/11.8 FPS vs new 11.9/11.9, which is parity.

**Tests:** lodup, chars19, ui19, func, inert, climb, move29 and ex20 (phone) PASS.

# VANTA ZONE 2.9.3: the world's three moods

The overall style is cyberpunk, solarpunk and a touch of old magic. It is kept quiet, so the arena still reads as a real place:
- **Solarpunk:** flat roofs (now climbable) carry solar arrays tilted to the sun, and roof gardens with planters and shrubs. Ivy trails down from parapets on the street sides.
- **Cyberpunk:** in Old Town, a few slim light strips and small lit signs sit by the doors at street level, in muted teal and sodium amber. They glow more at night.
- **Old magic:** out in the field beyond the walls stands a stone circle. Seven standing stones are each cut with a thin rune line that glows faintly, around an altar stone. It is best seen from the roofs.
- Cost: a few thousand triangles, merged into the existing scenery chunks, with no new draw calls. Perf on the phone profile (perf3, back to back): old 12.1/11.3 FPS vs new 11.0/12.5, which is parity.
- **Tests:** func, climb, botpark, ui19 and city connectivity PASS, with no errors.

# VANTA ZONE 2.9.2: climb any building, smoother animation, cloth designs

**Every building can be climbed** (they still look like normal buildings)
- Jump at a building wall, or push into one in the air, and you grab it. Hold forward to climb hand over hand at 1.9 m/s. Near the top, the climb hands over to the normal mantle and you pull up onto the roof.
- Let go of forward to drop. Press jump to kick off the wall: a short backward leap with its momentum held for a third of a second.
- Roofs are real ground. You can stand, fight, and hop or mantle from roof to roof. Ruins and plaza blocks are low enough to mantle straight onto.
- Bots don't wall-climb. Their navigation still treats buildings as solid, so their paths and high-ground picks are unchanged, and roofs are a player's edge.
- Not in the Lab (it's an infiltration level). Explore's buildings come next.
- `tests/climb.py` climbs three buildings onto their roofs, then checks letting go, kicking off and a plain tap-jump (no climb). It also runs the match 20 s and checks no bot ever ends up on a building. PASS.

**Smoother animation: inertialization** (Bollo, GDC 2018; Holden, "dead blending", 2023)
- Any time a bone's rotation jumps faster than a real body can move (a clip cut, a climb starting, a landing, IK switching on), the jump is measured as an offset from the pose you were just seeing. That offset then decays to zero over 0.22 s on a smooth curve.
- The new motion starts exactly where the old one was and eases in. Nothing is filtered unless it jumps, so there is no lag the rest of the time. It costs one pose (a crossfade has to evaluate two).
- Runs on your third-person character and your first-person arms.
- `tests/inert.py`: a hard cut from Idle to Jump_Start is a 1.73 rad jump in one frame. Filtered, the first frame moves 0.03 rad and the worst frame 0.20 rad, landing exactly on the new pose (error 0.0007). PASS.

**Cloth designs** (drawn per pixel: no triangles, no textures)
- **Plate carrier:**
  - a thin ringed sigil on the right chest: two rings, three ticks and a centre point, with a faint glow (old magic);
  - three stacked chevrons on the back;
  - woven webbing bands across the lower front and back.
- **Sleeves:** a circuit trace along the top of each arm with a node every 9 cm, glowing faintly (cyberpunk). You see it on your own arms in first person.
- **Trousers:** knee-panel seams and an outer side seam.
- **Helmet:** a thin centre stripe and a ring on each side.
- **Boots:** a darker rubber sole.
- Every line uses the colour scheme's own accent colour, lifted to read on dark cloth. Lines are antialiased with screen-space derivatives, so they stay thin and clean at any distance.
- The designs are fixed to the body's bind pose, so they stay put on the cloth as it moves. They are off on LOW quality.

**Loadout, calmer:** gold highlights (selected card, EQUIPPED badges) are now warm off-white. The stage ring, glow and accent take only a hint of your finish colour instead of full neon.

**Tests:** climb, inert, lodup, ui19, chars19, func, lab, move29 and ex20 (phone) PASS. Perf on the phone profile (perf3, back to back): old 14.0/13.0 FPS vs new 13.0/13.7, which is parity.

# VANTA ZONE 2.9.1: calmer UI, soft edges, wind and mountains

**UI: less colour, more finish**
- The HUD and menus are now near-monochrome: off-white type and lines on dark glass. One muted teal accent stays. Sand and a muted red appear only where they mean something (armour, damage).
- The bright mint→amber gradients are gone from the title, HP bar and XP bar. The HP bar is off-white and the armour plates are steel blue.
- **Crosshair:** four thin (1.5 px) white ticks around a gap, with a 1 px dark halo so it reads on bright sky and snow. It was mint and 2 px thick.
- The hit marker is thinner, and headshots flash pale gold instead of orange. The minimap arrow is white. The damage vignette is a deeper, quieter red.

**Soft edges, no extra triangles**
- Every solid box-shaped piece of scenery (buildings, cover, crates, kerbs) bends its vertex normals toward its corners. The baked light then rolls smoothly into each edge, the way a slightly rounded block catches light: the soft "bubble" depth of stylised shooters, kept realistic.
- Big blocks get a subtler roll so their faces don't shade like pillows. Flat things (windows, decals, lines) are left crisp.
- Cost: none per frame. It is done once while the map is built.

**Wind you can see** (after Ghost of Tsushima)
- Gold, rust, crimson and olive leaves drift across the outdoor maps. There are 150 on phones and 420 on laptops, all in one draw call with no CPU work per leaf. The vertex shader works out each leaf's fall, drift and flutter from the time, the same way the rain does.
- **Gusts:** a slow wave travels across the map in the wind direction. Leaves inside a gust speed up and lift.
- Each leaf is cut into a pointed oval in the fragment shader. Its width follows its spin, so it seems to tumble in 3D.
- Explore's trees and grass now sway with the same gust wave, so foliage and leaves move together.
- There are fewer leaves in heavy rain and on the Range, and none in the Lab.

**Mountains instead of cones**
- The arena's ring of 5-sided white cones is now a range of soft massifs. Each is a subdivided sphere pushed out by layered ridge noise. Its normals come from the same function, so the slopes shade smoothly and the skyline is craggy but never jagged.
- Snow sits on the peaks (blended by height). The slopes are slate, darker toward the base.
- **Aerial perspective:** far scenery keeps a hazy silhouette instead of vanishing into the fog.

**First-person sleeve**
- The close-up arms are square to the sun and sky and filled the frame, so the sleeve read nearly white in daylight. Their cloth albedo is now halved in first person, and the sleeve reads as the scheme colour from every direction.

**Tests:** func, lodup, move29, ui19, lab and ex20 (phone) PASS. City connectivity is unchanged. Perf on the phone profile (perf3, back to back): old 13.0/15.1 FPS vs new 14.5/15.0, which is parity.

# VANTA ZONE 2.9: a real outfit, nothing blends, light superpowers

**Loadout bug fixed: the character duplicated.** Changing operator built a new character but removed the old one only from the arena scene, while it was standing in the loadout's stage scene. Every change added another body (measured: 1, 2, 3, 4… up to 6 after a few changes). Now it is removed from whichever scene holds it. `tests/lodup.py` checks the count stays at 1 through operator, scheme, gun and keyboard changes, and fails on 2.8.

**The outfit: real clothes, fitted properly** (`tools/fit_outfit.py`, the standard proxy-fitting pipeline)
- **The clothes:** MakeHuman community clothes (CC0, and CC BY from Mindfront). A skin suit, cargo trousers, a plate carrier, field boots, a balaclava and a KZ-45 helmet. All are made for the MakeHuman body, so they are moved onto ours in steps:
  1. **Pose and proportions.** MakeHuman's A-pose skeleton is matched bone group by bone group onto our T-pose skeleton.
  2. **Shape.** A smooth displacement field is fitted in six passes, ending at a 0.01 cm mean gap.
  3. **Offsets turn with the body.** Each clothing vertex rides on its attached base-mesh triangle, and its offset turns and scales in that triangle's own local frame. This is what keeps sleeves round when the arms go from A-pose to T-pose.
- **Layers, inside out.** Each garment is pushed out of the body and every layer under it to a minimum gap. The push is smoothed so it never creases. Soft cloth is ironed with Taubin smoothing, which irons without shrinking the garment. The skin suit is held within 1.2 cm of the body.
- **Nothing pokes through:**
  - Body and inner-layer triangles fully covered by an outer layer are deleted.
  - Feet are always inside the boots, and trousers are tucked in at each boot's own collar height.
  - The helmet is a rigid shell, grown until the head is fully under it. Everything under it rides the head bone.
- **Layers share skin weights.** An inner layer takes the outer layer's weights where they overlap. Two surfaces 7 mm apart driven by identical weights stay 7 mm apart in every pose. This is the fix for the suit showing through the vest when the body bends.
- **Clean surfaces:**
  - Winding is made consistent in each piece and faced outward, so there are no holes from back-face culling.
  - Inner surfaces (liners, pouch insides) are kept out of the outline.
  - The outline is pushed 1.5 cm away from the camera, so it shows only at real silhouettes and never slices through pockets and flaps.
- **Detail and cost.** Each garment's own texture is baked into vertex shade (blurred, so it keeps the panels and straps but not the noise). Garments are decimated to a budget. The hero is about 11k triangles in one draw call. Enemies are unchanged.

**Distinct pieces**
- One colour per garment, chosen so neighbours differ in value as well as hue (the silhouette rule). The colour schemes now colour every piece.
- The scheme panel shows each garment's swatch.
- Colours are stored at 0.62 of how they read on screen, because the toon ramp, sun and sky lift an albedo about 1.6×. This was measured on the first-person sleeve at noon.

**Movement**
- **Locomotion blend space (your character):**
  - Idle, walk, jog and sprint all play at once, weighted by speed, on one shared phase. Footfalls stay in step and the cadence matches the speed, so there is no foot sliding and no popping between clips.
  - Crouch blends in by its own amount.
  - Air time crossfades to take-off, then the jump loop, then a short knee-bend on landing.
  - The weights always sum to 1 (tested).
- **Light superpowers:**
  - **Slide:** crouch while sprinting. You drop low and glide about 0.75 s on 1.3× sprint speed with friction. Jump out of it to keep the speed (a slide-hop). 0.9 s between slides.
  - **Thruster hop:** one extra jump in the air. It can turn your momentum toward where you're pushing, and it resets when you land or climb.

**Tests:** `lodup.py` (duplication) and `move29.py` (slide, hop, blend weights).

# VANTA ZONE 2.8: a real long-gun hold, support hand under the gun

**Why the old hold couldn't work**
- The animation library only has pistol clips: the gun held at arm's length, with the left hand cupping the right fist.
- I measured it on our skeleton. The handguard sat 0.79–0.93 m from the left shoulder, but the arm (shoulder to wrist) is only 0.495 m. No hand could reach it.

**The new hold, rebuilt every frame with IK after the animation** (`longGunIK`)
- **Blade:** the upper body turns 28°, left shoulder forward, as a right-handed shooter stands. The head turns back 28° so the eyes stay on the target. The cheek drops slightly onto the stock.
- **Shouldered:**
  - The butt pad sits in the right shoulder pocket: 7 cm in from the shoulder joint, 4 cm forward, 2 cm down.
  - The gun stays upright (no cant) and keeps the animation's aim pitch, minus the clips' resting 10.4° upward tilt (measured).
  - The right arm uses two-bone IK, so the solved power grip lands exactly on the grip.
- **Support hand under the handguard:**
  - The left hand's baked support curl closes around an oval: half-depth 3.8 cm, half-width 3.0 cm, axis raked 18°.
  - Three contact rules are solved in the gun's frame:
    - the palm touches the handguard's underside
    - the line where the fingers wrap touches its right face
    - the oval's axis lies along the bore, palm up
  - Those rules fix the hand's full position and rotation.
  - Along the handguard, the hand takes the most forward spot the wrist can reach with the arm at no more than 97% of its length, so the elbow never locks straight.
- **Off** while reloading or flinching, so the clip's own hands play. It blends in and out over about 0.1 s.

**Measured** (tests/supik.py: the hand's real position, in the gun's frame)
- Every operator, every gun, enemies and first person:
  - palm to handguard underside: 0.000 cm
  - finger wrap to right face: 0.000 cm
  - oval axis to bore: 0.0°
  - palm to up: 0.0°
- Hand position along the gun: male 35–37 cm in front of the grip, female 29–30 cm.
- One near-limit case: female with the KR-12. Her hand reaches the pump at 100% arm length, beyond the 97% comfort margin.

**First person**
- At hip, the character's own eye sits at the camera, nudged into the usual bottom-right gun framing. The left arm leaves the frame cleanly.
- When aiming, the sight sits on the eye line.
- The sights are now open frames: the VX-9 red dot is a frame with a dot in your finish colour, and the LR-7 scope is an open tube.
- First-person IK runs in the rig's own space, so camera tilt never bends the body.

**Cost**
- The IK reads each arm's matrices once, works out every change directly, and does one matrix update per character.
- About 0.07–0.09 ms per character on the phone profile (6× throttled CPU).
- Throttled phone test: 12.3–13.1 FPS, against 13.1–13.2 for 2.7. That is within run-to-run noise.

# VANTA ZONE 2.7: first person shows your real hands

- **First person uses the third-person character.**
  - In first person you now see the same body, solved grip, gun and colours as in third person. It replaces the old separate viewmodel (blob hands on stick forearms).
  - Only the forearms and hands are drawn. The body is cut just above the elbow, so nothing of the torso or shoulders can poke into the camera.
  - The rig is placed so its gun lands exactly where the old viewmodel gun sat. Sway, bob, sprint tilt, reload tip, aim down sights, kick and weapon swap all carry over unchanged. The hands breathe with the idle animation around the steady gun.
  - When you aim, the sight lines up with the eye line. Muzzle flash, tracers and shell casings start from the new gun.
- **Cost.** Measured on one fixed view (phone profile, LOW quality): no difference from the old gun. On LOW the close-up arms skip the outline pass.
- **Fallback.** If the characters can't load, the old viewmodel is still there.

# VANTA ZONE 2.6: hands that really hold, a clean body

- **Solved power grip.**
  - The finger angles are no longer guessed numbers. The build tool models the gun's pistol grip as a real-world object: a raked oval, 5 cm front-to-back, 3.2 cm wide, raked 18°.
  - For each finger, a small search picks the three knuckle angles that lay the finger on that oval, touching it all the way along and never going through it. The first bone crosses the front of the grip, the middle bone runs down the far side, and the tip curls in. This is the per-weapon "grip pose" that AAA rigs author.
  - The index finger's pad rests on the trigger. The thumb wraps over the top of the grip. The left hand cups the right fist, which is the two-handed hold the animations use.
- **Hands keep their detail.** The simplifier used to fuse the fingers into paddles. Now the hero's hands keep 60% of their triangles and the rest of the body is simplified as before, in two passes with the hand-to-arm seam locked so nothing cracks. The hero body is about 4.6k triangles. Enemies stay on the old budget (~2.1k).
- **The gun now sits upright and in the hand.**
  - It used to be built with the wrong "up", so it was rolled 90° onto its side in every pose.
  - It used to float about 6 cm off the female hand.
  - Both are fixed. The gun is built around the solved grip, for each body.
  - New gun shapes: rounded grip, trigger guard and trigger, stock and butt pad. The VX-9 gets a red dot and a curved magazine, the KR-12 a barrel over a tube with a pump grip, and the LR-7 a scope and a short magazine. Muzzle points follow the new guns.
- **Hero: clean body.** All the baked-on gear (helmet, visor, plates, scarf, pouches, pack) is removed. The hero is now the base body as one bodysuit: top, legs, darker gloves and boots, and one small accent band. Proper outfits will come later as real assets. Colour schemes now show TOP / LEGS / ACCENT.
- **Cost.** Enemies are the same as before. The hero has no gear shells, so it is lighter even with the better hands.

# VANTA ZONE 2.5: the loadout, as a showcase

- **A loadout screen of its own.** It follows the layout the big shooters have settled on: category tabs across the top, items on the left, your operator on a studio stage in the middle, details and stats on the right, and button prompts at the bottom.
  - Four categories: OPERATOR (two operators and six colour schemes), WEAPON (grouped by class), FINISH (six) and PERK (four).
  - Moving the highlight previews the item on the operator. Selecting it equips it.
  - Gun stats sit in six bars: damage, fire rate, range, accuracy, control and handling. Each bar is scaled from the numbers the game actually fires with, and green or red shows the difference from what you have equipped. Damage, RPM, magazine and reload are also shown as plain numbers.
  - Picking a gun plays a reload "inspect" on the stage.
- **Everything unlocked.** All guns, finishes, schemes and perks are free from the start. Rank is now for pride only.
- **The studio stage.**
  - A tiny separate scene: dark radial backdrop, a floor disc that fades out, a ring and a soft halo in your finish colour, and 3-point lighting (warm key, cool rim, sky fill).
  - It uses the same light count and fog type as the arena, so the character shader is reused and never recompiles.
  - The camera frames the whole figure for operator and perks, and moves in to the upper body and gun for weapons and finishes.
  - The figure turns to a 3/4 front view when you open the screen or change category. A slow turntable starts after 4 s without input.
- **All devices.**
  - Keyboard: Q / E or 1–4 for categories, arrows to browse, Enter to equip, A / D to rotate, Esc to go back. L opens the loadout from the menu.
  - Mouse: hover previews, click equips, drag rotates (with inertia).
  - Touch: tap to equip, drag to rotate. On phones the layout is compact and the equipped badge becomes a gold tick.
  - Controller: LB / RB for categories, d-pad or stick to browse (with key-repeat), A to equip, B to go back, right stick to rotate. Y opens the loadout from the menu. Prompts show Xbox or PlayStation names.
  - The footer prompts change to match the device you are using.
- **Colour schemes (60/30/10).** Each scheme is about 60% base, 30% armour and 10% accent, all muted: NIGHT (default), VANGUARD, ARCTIC, DUNE, URBAN, FOREST. Your weapon finish now also colours the operator's small lights and the stripe on the gun in their hands, so the kit reads as one set.
- **Two new finishes:** COBALT and VIOLET.
- **Menu.** The PLAY tab shows a loadout summary card (gun silhouette, gun, perk, finish). One tap opens the loadout.
- **Cel finish on your guns.** The first-person guns use the same soft 3-step toon ramp as the characters. LOW quality keeps the old per-vertex material, so weak phones pay nothing extra.
- **Cost.** At match time the cost is the same as 2.4 on the phone profile (LOW quality). The stage draws one character and four flat meshes.
- **Tests:** tests/lo25.py covers keyboard, mouse, controller and touch, checks that equipped items persist, and checks that the game's character is restored afterwards.

# VANTA ZONE 2.4: hands that hold, bodies that move

- **Gripping hands.**
  - The fingers are baked into a grip pose in the build tool: each finger chain curls at its knuckles and the mesh is re-skinned into that pose, then the finger bones fold into the hand as before.
  - Hands now close round the gun, and the index finger stays a little open on the trigger.
  - Same triangle count and same bone count: free at runtime (tools/build_char.mjs, GRIP=0 to turn off).
- **Lean into turns.** A few degrees from turn rate x speed, for you and the enemies. Without it, characters look weightless running round corners.
- **Heads and chests follow the aim.** Enemies' chests and heads tilt up and down with where they aim, and on patrol their heads glance around.
- **Foot IK in Explore.**
  - On slopes, two-bone IK plants each foot on the ground under it.
  - The hips drop to let the lower leg reach, smoothed so it never snaps.
- **No drift.** Every bone the procedural layer touches is restored before each frame's animation, so nothing piles up.

# VANTA ZONE 2.3: fitted gear, stylised finish

## Gear that fits the body (VANTA and the enemies)
- **Gear grown from the body's own surface.**
  - Most gear is now a SHELL: the body's triangles in an area, pushed out by the gear's thickness, keeping the body's skin weights.
  - Pads, boots, carrier, helmet and visor hug the anatomy and bend with the joints like real kit.
  - No boxes and nothing sticking out.
- **Edges slope into the body.** Each gear edge sinks just under the skin, so a low-poly mesh never leaves torn, zigzag borders.
- **Plates are flat.** The carrier's front and back plates are flattened like real armour plates, while the sides still follow the body. It doesn't look muscle-shaped.
- **Feet are real boots.** They follow the foot's shape, with a darker sole. No more blocks.
- **Knee pads sit flush.**
- **Hardware stays separate, small and bevelled:** pouches, ear modules, antenna, pack, holster and the gun.
- **VANTA's details:**
  - a wrap visor whose lower edge glows mint
  - a fitted mask
  - a collar scarf
  - shoulder armour
  - a left-wrist display
  - the Teki diamond on the left chest
  - a slim holster
- **Enemies:** fitted helmets with side rails, amber goggle bands (red when they fire), flat carriers, belts. Their boots and pads use body colours only, so 20 of them cost no extra triangles.

## Stylised finish (stylised realism, not Borderlands)
- **Soft cel shading:** a 3-step light ramp, blended so it's smooth, not stepped.
- **A rim light** lifts characters off the background.
- **A thin dark-navy outline** (an inverted hull, a few mm). Enemies skip it on LOW quality.
- **No heavy black ink, no hatching.** Real proportions and muted colours keep it serious.

## Speed
- **Same as 2.2** on the throttled phone test (22.7/24.2 vs 21.3/23.8 FPS). Enemies are 2.8k triangles each (body 2.0k).

# VANTA ZONE 2.2: the hero, "VANTA"

Your default operator, redesigned with established character-design practice. See docs/hero_vanta.png (front, three-quarter,
side, back, silhouette).

- **Silhouette first.**
  - A V-shape: angular pauldrons, a broad plate carrier, a narrow waist.
  - One asymmetric landmark: the antenna on the left of the helmet. You read as yourself even as a black shape.
- **Shape language:** hard angles for the armour, one soft shape (a scarf) for contrast.
- **60 / 30 / 10 colour:**
  - 60% graphite (base layer, trousers, gear)
  - 30% warm bone (carrier, pauldrons, scarf)
  - 10% accents: a thin mint light under the visor, a line across the chest, a wrist display, the gold Teki diamond
- **Value hierarchy:** the helmet is the lightest value, so the eye goes to the head first. The legs are darkest, so they rest.
- **The opposite of the enemies** (dark kit with a red-orange accent), so you never mistake yourself for one in third person.
- **Face covered** (balaclava, wrap visor, mask): no uncanny low-poly face, and it reads as "operator".
- **Heroic proportions:** a touch bigger head and hands (the Fortnite trick), which reads better on a small screen.
- **Still one draw call.** The gear is baked into the skinned mesh like before.
- **Fixes:**
  - A colour-packing bug: shades above 1.0 spilled into the region bits, so some pieces rendered black. This hit the enemy gun stocks too.
  - Bright accents now have their own colour slot, so they stay small.

# VANTA ZONE 2.1: smoother, more filmic, still light

Everything here works inside the existing shaders. There are no post-processing passes: Arm's mobile guidance is that extra
full-screen passes are what slow phones down (memory bandwidth on tile-based GPUs), so the same looks are built in directly.

## Smooth edges
- **MSAA anti-aliasing on every device** (before: laptops only). On phone GPUs (Mali, Adreno), 4x MSAA drawn straight to the screen is close to free: Arm measures about 1-2%, and Google's Android team calls it "almost free on tile-based hardware". A post-process AA pass would cost far more and look softer.
- **Safety net:** if a phone is still slow at its lowest resolution for about 8 s, AA turns itself off from the next load and the game tells you.
- **Setting:** Settings → VIDEO → Anti-aliasing. It applies on the next load, because browsers only allow it at start-up.
- **Leaves and plants use alpha-to-coverage** (Ben Golus's method): MSAA smooths their cut-out edges, so foliage stops shimmering.
- **Far leaves stay full:** they get a boost so they don't thin out and vanish with distance (the mip-alpha fix).

## Film look
- **ACES filmic tone mapping** (Narkowicz's fit, the curve most AAA games use) in every shader and on three.js's own materials: deeper shadows, lifted mid-tones, highlights that roll off instead of clipping.
- **Sun-lit fog** (Inigo Quilez): the haze glows warm when you look toward the sun and stays cool away from it. That's real aerial perspective.
- **No banding in the sky:** a tiny dither stops the gradient from banding on 8-bit screens (from Meta's dithering tech note).

## No popping (Explore)
- **Dithered cross-fades:** trees blend between near and far detail with a fine dither pattern instead of snapping. The pattern is interleaved gradient noise (Jimenez, from Call of Duty: Advanced Warfare): a few instructions, no texture. Small plants and the far edge of view fade the same way.

## Grounding and night
- **Contact shadows:** a soft shadow under every nearby tree, one draw for all of them.
- **Street lights glow softly at night** (additive light sprites, one draw).
- **Glowing flowers in the twisted grove** are fuller.

## Speed (throttled phone test, matches)
- **AA off:** same speed as 2.0 (25.4 vs 26.7 FPS, within run-to-run noise). The new shader work is effectively free.
- **AA on:** the test machine draws on the CPU, where MSAA costs 4x, so it can't show a phone GPU's on-chip MSAA. That's why the safety net exists.

# VANTA ZONE 2.0: Explore, day & night, weather, a real tac map, refined type

## Explore (new mode)
- **An open world** of about 500 m x 500 m you can walk (192 x 192 tiles), with mountains beyond it:
  - rolling hills, a river valley you can wade, forest in the north-west and a twisted grove
  - farmland with field patchwork and a farmstead in the south-west
  - a ridge with wind turbines and a solar field in the south-east
  - a city in the north-east: street grid, brick walk-ups, glass towers, concrete blocks, and two full-detail landmark buildings at the plaza
- **Eight signal beacons** to find (light columns you can see from far away). Found ones are saved on your device.
- **Region names** show as you walk into an area (Relay Hill, The Forest, River Valley...).
- **No enemies, no storm.** Your gun still works.
- **Same place every visit**, so you learn the land.
- **Pick it with MODE on the PLAY tab.** Quit from the pause menu as normal.

## Real world, hint of future tech
- **Realistic tones everywhere,** with quiet tech details:
  - thin teal light strips on towers, the bridge and the solar panels
  - sleek street lights (from the Cyberpunk kit) that glow at night
  - sci-fi beacon pylons and a relay mast with a blinking light
  - wind turbines
- **Nature** comes from the Stylized Nature MegaKit, recoloured in natural greens with each tree getting its own shade. At night, flowers in the twisted grove glow softly.

## Day, night and weather (every mode)
- **One sky** draws the gradient, the sun, soft moving clouds, and at night a real star sky. It comes from your HDRI (Clarens Night 01, Poly Haven, CC0), cut down to 64 KB, moon included.
- **Weather:** clear, cloudy, fog, rain and storm.
  - In a storm you get lightning flashes and thunder, which arrives after a delay, like real thunder.
  - Rain falls as streaks around you, wets and darkens the ground, and has its own sound.
  - Fog and rain shorten the view.
- **Lights follow the time of day:** world light, fog colour, lit windows (half the city lights up at night), tech lights, and the lights on characters.
- **Explore** runs a full day (16 minutes) and changes the weather every few minutes.
- **Matches** pick a time and weather each match, always readable: night is moonlit, never black. To always play at golden hour, use Settings → GAME → Match time & weather.

## Tac map
- **The radar:**
  - **Matches:** each district's ground in its own tint, buildings shaded by height with a drop shadow, a grid, a compass ring with N.
  - **Explore:** the real terrain (hill-shaded), river, roads and buildings.
  - **Both:** a view cone, and beacon pins that sit on the rim when they're out of range.
- **Full-screen map:** press M, the controller's Back/Share button, or tap the radar. North is up, with your position and heading. In Explore, beacons are named and found ones ticked. M is remappable.

## Type
- **Space Grotesk is out.** Its quirky shapes read as playful.
- **Barlow Condensed** is in for everything you glance at: headings, HUD, numbers, buttons. It's a DIN-style condensed grotesk, the family of look CoD and Valorant use. **Barlow** covers anything you read. DM Mono stays only for tiny technical labels.
- **One size scale,** fewer weights, wider tracking only on small capitals.
- The Teki Solves billboard keeps the Teki brand face (Space Grotesk 700).

## How it stays light (the Motorola rule)
- **No textures on models.**
  - Each piece's material colour is the average of its texture, and the game's grit shader adds detail back.
  - Leaves keep their cut-out shapes through one 133 KB leaf atlas.
- **Instancing:** trees, rocks, plants, lamps and props draw one call per kind.
  - Near trees are full detail and far trees use simple versions (a quarter of the leaf cards).
  - They're re-picked about 5 times a second around you, nearest first, and only in front of you.
- **Buildings and terrain** are baked into chunk meshes like the match city. Terrain is coarser on phones.
- **Budgets per quality** (view distance, tree radius, caps, grass count): about 20k to 100k triangles per frame on the phone setting.
- **Downloads:** the world kit (2.6 MB) loads only when you first open Explore, so phones that never open it never download it.
- **Matches run at the same speed as 1.9.1** on the throttled phone test.

## Under the hood
- **The grid can change size** (40 for matches, 192 for Explore).
- **Explore collision:** terrain height, round tree trunks, the bridge deck. Walking downhill follows the slope.
- **tools/build_world.mjs** builds assets/world.glb from the packs. tools/explore_src.js is a readable copy of the Explore section.
- **New tests:** tests/ex20.py (Explore on laptop and phone: build, regions, beacons, walking, quit back to a city).

## Not in this release
- **Walk-in interiors.** The Interiors pack is 525 MB, too big to bring over in one go, so buildings are solid for now.
