# VANTA ZONE NEXT (Babylon.js rebuild)

The game is being rebuilt on **Babylon.js** (free, open source) to reach a Fortnite / CoD / Arcane-style look.
The current game (`../index.html`) stays live and untouched until this version beats it.

- **Play:** https://tekisolves.github.io/vantazone/next/
- **Source:** this folder. **Built site:** `../next` (committed, so GitHub Pages serves it free with no CI).

## Work on it
```
cd next-src
npm install        # once
npm run dev        # live preview while editing
npm run build      # writes ../next; commit both folders
```
Tests (server on :8765 at the repo root): `python3 next-src/tests/smoke.py` (laptop + phone profile) and
`python3 next-src/tests/play.py` (walk, jump, aim, shoot until a trooper drops), `fire.py` (real quick clicks), `anim.py` (every move, side view), `explore.py` (Explore load + sprint/slide), `trav.py` (climb, glider, beacons, map), `hits.py` (0.47 hit reactions), `soak.py` (0.48: long random play, nothing piles up, survives a broken system and a graphics reset; slow: `soak.py 1500` for a quick run).
Run several: `sh next-src/tests/run.sh smoke play fire explore trav`. 0.46: `rush` (hold the dash), `rush_devices`, `foes` (enemy roles), `parkour`. 0.85: `flight` (glide physics, flight, air combat, joint smoothness; `_flight_film.py` films it). No errors allowed. Changes: `CHANGES.md`.

## Layout
- `src/main.js` engine, frame loop, HUD.
- `src/quality.js` quality tiers + adaptive resolution (keeps the low-end phone smooth). `?q=low|mid|high` forces a tier.
- `src/slice.js` step 3 playable slice (default): `world/street.js`, `world/sky.js`, `world/chars.js`, `game/input.js`, `game/player.js`, `game/combat.js`.
- `src/lookScene.js` step 2 look test (`?look`). `src/testScene.js` step 1 (`?test`).
- `src/style/painterly.js` the painted-light shader. `src/style/post.js` grade, vignette, painterly filter.
- `ART_BIBLE.md` the style rules and the phone budget.

## Feedback to handle (Khaya, 11 Dec 2026)
- Add SLIDING: done (0.6.0).
- Animations GLITCHY: speed blend space + foot sync + dead zones (0.11.0). Next: inertialization, IK feet.
- Main character reads BLACK: fixed (0.7.1).
- (12 Dec) Phone picture GRAINY, must beat Free Fire / PUBG and stay light: phone path, AA noise, leaf bleed (0.11.0). Waiting on a phone check.
- (12 Dec) Animation must be SMOOTH: 0.11.0 legs; more to come.

## Plan (Khaya reviews each step)
1. Setup: done (0.1.0).
2. Art bible + look test: done (0.2.0).
3. First slice: done (0.3.0). Walk, sprint, jump, shoot HALCYON troopers; keyboard+mouse, touch, controller.
3b. Animation layers: done (0.4.0). Legs + upper body separate, aim up/down, directional legs + torso twist, backpedal, crouch, roll, jump start/land, reload, hit reactions.
3c. Real textured street: done (0.5.0). Downtown City MegaKit road, sidewalks, buildings, props; `?flat` = old flat street.
4. Port the rest: controls, weapons, bots, parkour, IRIS, loadout, modes, Explore.
5. Swap over when it beats the old game.

## Assets (all free)
- `public/city.glb`: Quaternius **Downtown City MegaKit** (Standard, CC0), packed by `tools/build_city.sh`
  (road slices, sidewalks, 3 buildings, props, decals; meshes thinned to ~40%, textures 1024 px WebP). 6 MB.
- `../assets/char_m.glb`, `anims.glb`, `world.glb`: Quaternius Universal Base Characters / Universal Animation Library /
  city + nature kits (CC0), shared with the current game.
