# VANTA ZONE 1.9: real characters, open camera, finished menus

## Camera: look everywhere, all the time
- **Up/down was capped at about 34°.** It now goes to 85° on every device: mouse, swipe, stick, gyro and free-mouse.
- **Aim assist no longer takes the camera away from you:**
  - it used to drag your view up or down toward an enemy at any angle; now it only nudges when you're already within about 15°
  - the tracking assist no longer kicks in just because you're walking (it did on phones), only while you aim or fire
- **Free-mouse mode** (when the browser won't capture the mouse) can now look up and down at the top and bottom edges.
- **New settings, under Settings → CAMERA:**
  - View: first or third person, with right or left shoulder
  - Field of view: 60–100°, as a slider
  - Up / down speed, separate from left / right
  - Camera smoothing: off / low / medium / high
  - Head bob on or off, plus screen shake, invert and look style (moved here)
- **Aim assist level** (off / light / standard) under Settings → GAME.

## Third person (new)
- **Over-the-shoulder camera** in the style of Fortnite and Gears. It slides in when a wall is behind you, so it never clips into scenery. Scoping pulls it in closer.
- **Shots still go where the crosshair points**, and tracers leave your character's gun.
- **Your character** walks, jogs, sprints, crouches and jumps. The hips turn toward where you move while the chest keeps aiming, and the chest bends with your aim.
- **Your body hides** if the camera gets squeezed right up against it.
- **The lab level stays first person**, because its corridors are too tight for a third-person camera.

## Characters for you and every enemy
- **The models:** Quaternius "Universal Base Characters" and "Universal Animation Library", both CC0 (free, commercial use OK, no credit needed). Both bodies (male and female) are used. Enemies are about 40% female.
- **Cut down to fit the Motorola:**
  - **Enemies:** about 2k triangles plus gear.
  - **You:** about 3.5k triangles plus gear.
  - **Bones:** 65 down to 23 (fingers folded into the hands).
  - **Textures:** none.
  - **Animations:** 7.6 MB down to 200 KB (19 clips).
  - **All character files together:** about 660 KB.
- **The outfits:** the bodies are bare base meshes, so the game dresses them itself:
  - **Colour regions:** shirt, pants, plate carrier, gloves, boots, belt, knee pads and an accent armband, with a different palette per kit.
  - **Gear:** helmet and visor, plate carrier with pouches, backpack, boots, knee pads, the gun, and heavy shoulder armour. Each piece is glued to a bone and baked into the same mesh, so a fully kitted soldier is **1 draw call** (the old box soldiers were 7).
- **The look:** enemies wear masks with one hostile red-orange accent. The visor still turns red just before they fire. You have mint accents and a **gold Teki Solves diamond patch** on your left shoulder.
- **Layered animation:** the legs walk, jog or sprint to match real speed (so feet don't slide), walking backwards plays the clip in reverse, and climbing uses the jump pose. Meanwhile the upper body aims, carries the gun relaxed on patrol, or flinches when hit (head or chest).
- **Deaths** play a real death animation.
- **Only enemies you can see are animated**, once per drawn frame, and far ones at half rate.
- **Fallback:** if the files can't load (very first visit offline), the old box soldiers are used.

## Menus rebuilt: same game, more finished
- **Teki Solves design language where it fits:**
  - Space Grotesk headings and DM Mono numbers and labels, bundled so they work offline
  - gold for rank, XP and victory
  - the diamond motif: slider thumbs, the "A Teki Solves game" mark, the hit marker
  - restrained square corners
- **VANTA ZONE keeps its own colour meanings:** mint for you, coral for danger, violet for the storm.
- **Main menu:**
  - tabs: PLAY (mode card with a one-line description, daily challenge), LOADOUT (gun, perk, character, finish), CAREER (rank, records), SETTINGS
  - DEPLOY sits bottom right, and the live city stays visible on the right
- **Settings:** tabbed panels (GAME / CAMERA / CONTROLS / VIDEO). Each setting is one row, with the name on the left and the value on the right, instead of a wall of buttons.
- **End of match:** a staged reveal: result, then four stat tiles, then XP, then rank, then unlocks. A gold title when you win.

## Teki Solves, kept sleek
- **Splash:** "A Teki Solves game" with the diamond logo for about 1.5 s (tap to skip).
- **Menu:** the wordmark under the title, plus a small "Teki Solves" link (top right) to tekisolves.github.io.
- **In the city:** a billboard above the north wall, "TEKI SOLVES · Keep it simple, problem solved.", readable over cover.
- **On your character:** the gold diamond shoulder patch.

## Voice
Not changed in this release. IRIS still uses the best natural voice the device has (on Windows that's "Microsoft Aria Online (Natural)"). The upgrade planned for next: record IRIS's lines once with **Kokoro**, a free open-source voice, so she sounds the same and natural on every device, at about 1 MB. That needs two files from the kokoro-onnx GitHub releases page, which this build machine can't download.

## Fixed along the way
- The mouse could stay captured when the game paused for a reason other than Esc. (Fixed in 1.4; checked again.)
- On laptops the key-hint strip overlapped the ammo counter; it's now bottom left.

## Performance (slowed-down phone test, CPU 6× slower, Standard mode, back to back)
| | 1.8.0 | 1.9.0 |
|---|---|---|
| FPS (two runs) | 24.3 / 25.4 | 23.1 / 23.8 |
| Average draw calls | 53–57 | 45 |
| Average triangles | ~43k | ~60k |

The first build ran at 15–17 FPS. Three changes brought it back:
- animating only visible enemies, once per frame
- a lighter enemy body
- plain boxes for small gear

The remaining gap is within normal run-to-run variation on this machine. The extra triangles are character vertices, which a real phone GPU handles more easily than this software renderer.

## Tested
All the existing tests pass with 0 errors: func (updated for the new menu tabs), ctl, look2, hud18, pad18, park, botpark, lab, lab2, nar, and swallow (0 suspicious comments). New tests:
- **chars19.py:** characters in a match, first and third person, looking straight up and down, death
- **ui19.py:** menus, settings, billboard and end screen, on phone and laptop sizes

Not yet tested on the real Motorola, a real controller or Safari.
