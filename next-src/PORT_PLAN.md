# VANTA ZONE NEXT: the full port (requested 11 Dec 2026)

**Goal (Khaya):** everything from the first build (index.html, v0.5 → 2.11) moved into Babylon.js, done better than the
competition, until the gameplay feels right. **Especially Explore.** Look things up, document everything.

Each milestone is shipped live at /vantazone/next/, tested (desktop + phone profile + real clicks), documented in
`CHANGES.md`, and reviewed by Khaya before the next. The old game stays live until the new one beats it.

## Inventory of the first build → where it goes
| Old system (index.html section) | New home | Milestone |
|---|---|---|
| Device / quality tiers / adaptive res (0, 18) | `quality.js` (done) | ✓ |
| Input: keyboard, mouse (free-mouse fallback), touch PUBG-style, controller, remapping, INPUT CHECK (15) | `game/input.js` | M2 (remap + check) |
| Player: movement, jump, crouch, slide, sprint, climb any building, mantle, kick-off, parkour (16) | `game/player.js` | M1 (climb/mantle/slide), M2 |
| Characters: UBC bodies, outfits, schemes, inertialization, IK grip, first person (6b) | `world/chars.js` | M3 |
| Guns: 3 weapons (VX-9 / KR-12 / LR-7), sights, recoil, spread, scope, loadout (8, 14) | `game/weapons.js` | M2 |
| Shooting: hitscan, headshots, damage falloff, hit markers, damage arc (14, 12) | `game/combat.js` | M2 |
| Enemies + brain: cover, flank, peek, parkour, callouts, HALCYON kits (6, 13c, 13b2) | `game/bots.js` | M2 |
| Pickups, armour plates, ammo (9) | `game/pickups.js` | M2 |
| Effects: tracers, sparks, blood, decals, leaves, rain (10) | `fx/` | M3 |
| Sound: generated SFX, positional (11) | `audio.js` | M3 |
| Map: hand-made 2.11 layout, districts, landmarks (1, 5) | `world/map.js` (kit pieces) | M2 |
| Sky, time of day, weather (3c) | `world/sky.js` | M1 |
| **Explore** (5b): 500 m world, river, forest, farm, ridge, solar farm, city, 8 beacons | `explore/` | **M1** |
| Game modes: match + storm, firing range, Lab story level, tutorial (13, 13b, 13d, 13c2) | `modes/` | M4 |
| IRIS narrator (voice + lines) | `iris.js` | M4 |
| Progression: ranks, unlocks, records, daily challenge (13a) | `progress.js` | M4 |
| Menus, loadout stage, settings, HUD (UI) | `ui/` | M4 |
| Service worker / offline, PWA | `public/sw.js` | M4 |

## Milestones
- **M1 Explore, rebuilt properly** (Khaya's priority) — see below.
- **M2 Combat:** 3 guns + loadout, bots with the old brain (cover, flank, parkour), pickups, the hand-made match map in
  kit pieces, storm. Slide + animation polish + hero readability (Khaya's notes).
- **M3 Feel + look:** first person, inertialization, IK grip on rifles, effects, generated sound, lighting pass (SSAO,
  window glow, grade), outfits.
- **M4 Everything else:** modes (range, Lab, tutorial), IRIS, progression, menus, settings, offline. Then swap over.

## M1: Explore design (research-backed)
Sources: Nintendo's CEDEC 2017 talk on *Breath of the Wild*'s field design (the "triangle rule" and "gravity"),
summarised by Game Developer and GMTK; Upton's GDC "landmarks, paths, edges, nodes, districts".
1. **Triangle rule:** hills, ridges and rock spires are triangles of different sizes. Each one hides what is behind it
   and invites a choice: climb over it or go round. The view opens at the top.
2. **Gravity:** landmarks you can see from far away (the relay mast, the turbines, the city towers, the grove's glow,
   beacon light beams) pull you toward them; each area has a "bowl" that brings you to its point of interest.
3. **Climb anything, see everything:** every building, rock and slope can be climbed; height is always rewarded with a
   view, and a way down that's fun (a **paraglider**: jump from any height, hold jump).
4. **Things to find (not filler):** 8 signal beacons (from the old game) + Green Line caches (story notes from IRIS) +
   HALCYON outposts (small fights you choose to take, with a reward).
5. **The world tells the story:** HALCYON fences and cameras around the city; Green Line solar farm, gardens, tags.
6. **Phone rule:** chunked terrain with distance LOD, instanced nature with near/far versions, everything streamed
   around you (as the old build did), adaptive resolution.

## M1 build order
1. Terrain: the old height field (hills, river valley, ridge, mountains), chunked meshes, painted ground colours.
2. Nature: Quaternius Stylized Nature MegaKit trees, rocks, bushes, grass (instanced, near/far).
3. The city plateau from the Downtown kit; roads, river + bridge; farm, solar farm, turbines, relay.
4. Traversal: walk on terrain, climb, mantle, slide, paraglider; collision with trees, rocks, buildings.
5. Beacons + caches + map/compass; day cycle + weather.
6. HALCYON outposts (needs M2 bots: a light version first).
