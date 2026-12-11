# VANTA ZONE roadmap

Logged from Khaya's requests. We focus on the current milestone until it feels finished, then move on.

## Platforms (keep it cross-platform)
- **Web (this repo):** the free, light, play-anywhere version: phone, laptop, controller. Stays the main build.
- **Roblox:** a second platform, rebuilt in Roblox Studio (Luau). Roblox reaches Xbox and PlayStation. It's free to
  publish to players 16+. All ages needs 2FA plus 2 months of Roblox Plus/Premium or a refundable 1,000 Robux fee, and
  a mild content rating. Do it after the current milestone.

## MILESTONE 1.8 "Finished feel" (requested 9 Dec 2026): SHIPPED as 1.8.0 (see CHANGES_v1.8.md). Waiting on play-test feedback.
Feedback from Khaya and a friend who plays shooters:
1. **Controls spaced out and ergonomic**, especially FIRE and JUMP on phones.
2. **Parkour:** jump, vault and climb smoothly on every control scheme.
3. **AI enemies use parkour too.** Keep it challenging.
4. **Elevated, sleek, finished look** that builds on the current style and stays lightweight. Minimal, less is more.
5. **Sleeker controls and HUD** that fit the game, especially on mobile.
6. **A female AI narrator:** realistic, normal pitch (not high), free, with helpful, engaging, pleasant dialogue.
7. **Standards ("m0ve"):** smooth on the low-end Motorola and on laptop, simple commented code, fill gaps, test,
   document.

## MILESTONE 1.9 (requested 9 Dec 2026): SHIPPED as 1.9.0 (see CHANGES_v1.9.md)
Camera fully open + camera settings, third person, Quaternius characters on the player and enemies, sleeker menus in the
Teki Solves style, Teki Solves branding (splash, billboard, patch). **Still to do from this request:** the voice upgrade
(Kokoro, pre-recorded lines). Needs `kokoro-v1.0.onnx` + `voices-v1.0.bin` from the kokoro-onnx GitHub releases page.

## REBUILD ON BABYLON.JS (decided 11 Dec 2026): see next-src/README.md
Goal: Fortnite / CoD / Arcane art style, done properly, free, web. Lives in this repo at /next/; the current game stays
live until the new one beats it. Steps: 1 setup (0.1.0 done), 2 art bible, 3 first slice, 4 port everything, 5 swap.
The environment chunks below carry over into the rebuild.

## ENVIRONMENT PASS (requested 11 Dec 2026): in chunks, Khaya reviews each one
1. Map layout (hand-made, three lanes, fair spawns): SHIPPED as 2.11.0.
2. Streets: raised sidewalks and kerbs, asphalt vs paving, the bus islands as real buses, street furniture.
3. District identity: one look and one landmark per district, using the Quaternius kits in Downloads.
4. Story on the walls: HALCYON (the corporation, the enemies) vs the Green Line (solar co-op, IRIS).
5. Explore: the same treatment for the open world.
6. Fun pass: pacing, spawns, sound cues.

## Open issue
- Laptop: couldn't look around / aim. 1.7.1 added free-mouse aim and 1.7.2 added INPUT CHECK (?check). Waiting on a
  screenshot from Khaya's Chrome. Likely an old cached copy or the Windows touchpad-while-typing setting.

## Later
- Story Level 2: loops (hack every camera at once), functions (save your own "spells"), events.
- Roblox version.
- Sound 1.7-plan: positional gunfire, echoes, footsteps by surface.
- Enterable buildings, squads.
