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
