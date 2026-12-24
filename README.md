# VANTA ZONE

**© 2026 Teki Solves. All rights reserved.** Free to play, not open source: see [LICENSE.md](LICENSE.md). Free work by other people is listed in [assets/CREDITS.md](assets/CREDITS.md).

A landscape, last-one-standing shooter (first or third person) that runs in a phone browser, built to play smoothly on low-end Android phones. A Teki Solves game. The game is one HTML file plus a bundled copy of three.js r128 (`vendor/`), the free Quaternius characters and animations (`assets/`, CC0, about 660 KB) and two bundled fonts. Everything else (the city, gear, effects and sound) is generated in code.

![Preview](docs/preview.png)

## Play
**Play now: https://tekisolves.github.io/vantazone/** (GitHub Pages, deployed from `main`). Hold the phone in landscape.

On Android, use **Add to Home screen** in the browser menu: it then opens full screen in landscape like an app, and works offline after the first visit. You can also open `index.html` from a local web server.

**Phone:** left thumb moves · right thumb swipes to look (or a stick: ⚙ LOOK STYLE) · FIRE · AIM (tap = scope on/off) · drag from FIRE or AIM to aim while using them · SPRINT · RELOAD · SWAP (or TAKE a gun from a crate) · II pauses.

**Laptop:** WASD · mouse look · left click fire · right click scope · Shift sprint · R reload · 1 / 2 / wheel swap · F take a gun · Esc or P pause · Enter deploys.

**Controller (PlayStation/Xbox):** sticks move/look · R2 fire · L2 scope · L3 sprint · Square/X reload · Triangle/Y or R1 swap · Options pause · Cross/A starts from the menus.

The game detects the device and sets controls, quality and aim help to match.

**Camera:** look up and down almost fully on every device. Settings → CAMERA has first / third person, field of view, look speeds, smoothing and head bob.

**First match:** a short tutorial walks you through the controls (skip it or replay it from ⚙ Settings).

**Tune your aim:** set MODE to RANGE, play 12 targets, and follow the tip on the results screen.

## Story: code is your magic
MODE → **LEVEL 1: THE LAB**. Walk up to locks, cameras, turrets and terminals and HACK them: you see their real code, tap a value, RUN, and the world obeys. Level 1 teaches variables, types, reading an `if`, and `==`.

## What keeps it fresh
- **A new 40x40 city every match**, in five districts (Container Yard, Old Town, The Ruins, Rail Depot, Central Plaza), each with its own cover and a landmark to navigate by. The storm closes toward a different spot each time.
- **Three guns**: VX-9 Assault, KR-12 Breacher (shotgun), LR-7 Marksman. Weapon crates (sky-blue beams) hold the ones you didn't bring.
- **Loadout**: your starting GUN plus one PERK (Plated, Lightfoot, Scavenger, Steady Hands).
- **Ranks and XP** saved on your device: 10 ranks, starting-gun unlocks, gun finishes, personal records.
- **Daily challenge** for bonus XP.

## Art direction — "stylised grit"
Clear, simplified shapes and colours (like Fortnite or Valorant), with the grit in the surfaces: one generated grime texture (rain streaks, rust, stains, cracks), half-Lambert light, a cool-shadow/warm-light grade and dust haze. Dark enemies with one hostile red-orange accent. Colour = meaning (mint = you, red-orange = enemy, violet = storm, amber = armour, green = health, sky blue = weapon crate). Hard surfaces crisp, organic shapes smooth, everything grounded with baked ambient occlusion. Full rules are at the top of `index.html`.

## Performance budget
Scenery is a few chunk meshes with light baked in (the outside world built once, the city rebuilt per match behind the fade), skipped when off-screen or past the haze (thicker on LOW) · all shadows in one mesh · each enemy is ONE skinned mesh (~2k-triangle body + gear), animated only while you can see them · bullet holes, sparks, dust and shell casings are one draw call each · no real-time shadows · 30 FPS cap with auto resolution · fixed 1/60 s game logic · nothing allocated per frame. Turn on `FPS: ON` in ⚙ Settings to measure.

## Changelog
- [2.11.0](docs/CHANGES_v2.0.md) — hand-made match map: three lanes per spawn, no spawn-to-spawn sightlines, plaza gates (environment chunk 1)
- [2.10.0](docs/CHANGES_v2.0.md) — street operator (oversized sweater, baggy cargos, sneakers, balaclava), thick plate carrier, muted schemes, foe rim
- [2.9.3](docs/CHANGES_v2.0.md) — solar arrays and roof gardens, ivy, Old Town light strips, a glowing stone circle
- [2.9.2](docs/CHANGES_v2.0.md) — climb any building onto its roof, inertialization (no animation pops), cloth designs, calmer loadout
- [2.9.1](docs/CHANGES_v2.0.md) — calmer near-monochrome UI and thin crosshair, soft-edge scenery, wind-blown leaves and gusts, real mountains, first-person sleeve fix
- [2.9.0](docs/CHANGES_v2.0.md) — real fitted outfit (no poke-through), distinct garment colours, loadout duplicate fix, locomotion blend space, slide + thruster hop
- [2.8.0](docs/CHANGES_v2.0.md) — real long-gun hold: gun shouldered, support hand solved under the handguard (exact contact, every frame), true first-person framing, open sights
- [2.7.0](docs/CHANGES_v2.0.md) — first person shows your real character: same hands, grip and gun as third person
- [2.6.0](docs/CHANGES_v2.0.md) — solved power grip (fingers wrap the grip, index on the trigger), detailed hands, upright gun built around the grip, clean hero body (gear removed)
- [2.5.0](docs/CHANGES_v2.0.md) — loadout showcase screen (categories, 3D studio stage, stat bars, all devices), everything unlocked, 60/30/10 operator colour schemes, 2 new finishes, cel-shaded guns
- [2.4.0](docs/CHANGES_v2.0.md) — gripping hands (baked grip pose, free), lean into turns, heads/chests follow the aim, foot IK on Explore slopes
- [2.3.0](docs/CHANGES_v2.0.md) — fitted gear grown from the body (no blocks, nothing sticking out, real boots, flat plates), soft cel shading + rim light + thin outline for a serious stylised finish
- [2.2.0](docs/CHANGES_v2.0.md) — the hero "VANTA": new default operator designed by the book (silhouette, shape language, 60/30/10 colour, value hierarchy, covered face, heroic proportions)
- [2.1.0](docs/CHANGES_v2.0.md) — smoother and more filmic with no post-processing passes: MSAA on all devices (with a safety net), alpha-to-coverage leaves, ACES filmic tone mapping, sun-lit fog, dithered LOD fades, contact shadows, night lamp glows
- [2.0.0](docs/CHANGES_v2.0.md) — EXPLORE mode (open world: hills, river, forest, farms, turbine ridge, city; 8 beacons), day/night + weather in every mode (real star sky, clouds, rain, fog, storms with lightning), new tac map + full-screen map (M), Barlow type system, Quaternius city/nature/sci-fi kits
- [1.9.1](docs/CHANGES_v1.9.md) — enemy torso spin fixed; every keyboard, mouse and controller control remappable in Settings → CONTROLS; first/third person on V, D-pad up and the pause menu
- [1.9.0](docs/CHANGES_v1.9.md) — rigged, animated characters for you and every enemy (Quaternius, CC0), third-person view, camera opened up (85° up/down, FOV, smoothing, head bob, aim-assist level), menus rebuilt in the Teki Solves style (tabs, settings rows, staged end screen), Teki Solves splash, billboard and shoulder patch
- [1.8.0](docs/CHANGES_v1.8.md) — IRIS narrator (free device voice, subtitles, VOICE setting) + quieter, cleaner HUD
- [1.8.0-b](docs/CHANGES_v1.8.md) — parkour: climb containers / crates / barriers with JUMP, coyote time + jump buffer, 3D bullets over cover; enemies climb too, marksmen take high ground
- [1.8.0-a](docs/CHANGES_v1.8.md) — controls: spaced thumb-arc phone layout (THUMBS / CLAW), button editor, icon buttons, rebindable keys, controller radial dead zone + BUMPER JUMPER + PAD LOOK
- [1.7.2](docs/CHANGES_v1.7.md) — version shown on the menu, page always re-checked (no stale version), INPUT CHECK (⚙ or ?check) with touchpad detection
- [1.7.1](docs/CHANGES_v1.7.md) — laptop: free-mouse aim when a browser refuses mouse capture (you could not look/aim)
- [1.7](docs/CHANGES_v1.7.md) — Story Level 1 "The Lab": break into a lab by hacking its real code (variables, types, if, ==); hack panel on phone/laptop/controller; cameras, sentry turret, security doors
- [1.6](docs/CHANGES_v1.6.md) — controls rebuilt the PUBG Mobile / Free Fire way: stick sprint + auto-run lock, left fire, scope, jump, crouch; PUBG PC keys; Xbox/PlayStation layout with matching button names and rumble
- [1.5.1](docs/CHANGES_v1.5.md) — swipe look on phones (default), drag from FIRE/AIM to look, AIM taps on/off, laptop click-to-recapture fixed, clean input between matches, pause on portrait
- [1.5](docs/CHANGES_v1.5.md) — "Grit": 40x40 city in five districts with buildings and landmarks, new every match, stylised-grit look (grime texture, half-Lambert, grade, haze), perks, district names, more enemies/loot, chunked view-distance culling
- [1.4](docs/CHANGES_v1.4.md) — new arena every match, moving storm, 3 guns + weapon crates, ranks/XP/unlocks, daily challenge, records, tutorial, simpler menu, enemy callouts, bullet holes/casings/storm wall/ground graphics, laptop control fixes, install-to-home-screen + offline, bundled three.js
- [1.3](docs/CHANGES_v1.3.md) — enemy brain: patrol, hunt last known position, cover and peek, flanking, hearing, fair spawns, SPOTTED callouts
- [1.2](docs/CHANGES_v1.2.md) — firing range with aim measurements and tuning tips, turn boost, tracking assist
- [1.1](docs/CHANGES_v1.1.md) — phone/laptop detection, controller support, golden-hour graphics, 10/16 enemies, laser-sight marksman, line-of-sight culling
- [1.0](docs/CHANGES_v1.0.md) — art direction, feedback/juice, armour plates, stats, live menu
- [0.6](docs/CHANGES_v0.6.md) — human enemies with natural movement, realistic low-poly shapes
- [0.5](docs/CHANGES_v0.5.md) — performance pass for low-end phones
