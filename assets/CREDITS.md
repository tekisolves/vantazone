# Asset credits

| File | Source | Licence |
|---|---|---|
| char_m.glb, char_f.glb, char_lo_m.glb, char_lo_f.glb | Quaternius, "Universal Base Characters" (Standard), quaternius.com | CC0 1.0 |
| anims.glb | Quaternius, "Universal Animation Library" (Standard), quaternius.com | CC0 1.0 |
| char_m.glb, char_f.glb: the outfit (2.9) | MakeHuman community clothes, fitted to our operators by tools/fit_outfit.py: "MC SkinSuit 2022" by MatCreator, "Cargo pants" by Cortu, "Hero/heroine hood 1" by CulturaLibre (all CC0 1.0); "Tactical vest male/female", "Biker boots male/female", "Helmet KZ45" by **Mindfront (Sweden)** | CC0 1.0 / **CC BY 4.0** (Mindfront: credit required) |
| char_m.glb, char_f.glb: the STREET outfit (2.10) | MakeHuman community clothes, fitted by tools/fit_outfit.py (OUTSET=street): "Knitted Sweater 01" and "Tactical vest male/female" by **Mindfront (Sweden)**, "Comfortable sneakers" by **punkduck**, "Cargo pants" by Cortu (CC0), "Hero/heroine hood 1" by CulturaLibre (CC0) | **CC BY 4.0** (Mindfront, punkduck: credit required) / CC0 1.0 |
| next/hero_m.glb (NEXT hero) | the STREET outfit without the balaclava, plus the body's own eyes and brows and "Hair_Buzzed" from Quaternius **Universal Base Characters** | CC0 1.0 |
| next/anims_fly.glb: Fly_Hover, Fly_Power, Fly_Dart, Fly_Super, Fly_Land | Mesh2Motion (Scott Petrovic), github.com/Mesh2Motion/mesh2motion-app, some human clips by Quaternius; packed by next-src/tools/build_anims_fly.mjs | CC0 1.0 |
| next/anims_v5.glb: parkour and movement clips (M_*) | Mesh2Motion (Scott Petrovic), github.com/Mesh2Motion/mesh2motion-app; packed by next-src/tools/build_anims_v5.mjs | CC0 1.0 |
| next/runner5/*: the Runner v5's body parts, changed | Microsoft Rocketbox Avatar Library, github.com/microsoft/Microsoft-Rocketbox | MIT |
| next/watch/*: the Watch's faces and the cloth under their armour, changed | Microsoft Rocketbox Avatar Library, github.com/microsoft/Microsoft-Rocketbox | MIT |
| next/anims_fly.glb: Fly_Cruise | Mixamo "Flying" (Adobe), retargeted by next-src/tools/retarget_mixamo.mjs | Mixamo, free to use in games |
| (fitting reference) | MakeHuman base mesh, default skeleton and weights, makehumancommunity.org | CC0 1.0 |
| next/trooper_m.glb (NEXT troopers) | char_m.glb above, toon-baked (smooth normals, rounded head, AO mask) by tools/bake_toon.py | as char_m.glb |
| next/fonts/display-*.woff2 | **Saira Condensed** by Omnibus-Type, via Google Fonts (@expo-google-fonts), subset by tools/subset_fonts.py | SIL Open Font License 1.1 |
| next/fonts/jp-*.woff2 | **Zen Kaku Gothic New** by Yoshimichi Ohira, via Google Fonts (@expo-google-fonts), subset | SIL Open Font License 1.1 |
| next/fonts/mono-*.woff2 | **JetBrains Mono** by JetBrains, via Google Fonts (@expo-google-fonts), subset | SIL Open Font License 1.1 |
| teki-diamond.png | Teki Solves logo | Teki Solves |
| world.glb, leaves.png | Quaternius: "Downtown City MegaKit", "Stylized Nature MegaKit", "Modular SciFi MegaKit" (Standard) and the "Cyberpunk Game Kit" (street lights, antennas, roof units, fences), quaternius.com | CC0 1.0 |
| stars.jpg | "Clarens Night 01" HDRI by Poly Haven (polyhaven.com), tone-mapped and cut down | CC0 1.0 |
| ../fonts/barlow-*.woff2, barlow-condensed-*.woff2 | Barlow by Jeremy Tribby, via Fontsource | SIL Open Font License 1.1 (fonts/OFL-Barlow.txt) |
| ../fonts/space-grotesk-700 | Space Grotesk by Florian Karsten, via Fontsource (Teki Solves billboard only) | SIL Open Font License 1.1 |
| ../fonts/dm-mono-*.woff2 | DM Mono by Colophon Foundry, via Fontsource | SIL Open Font License 1.1 |
| ../vendor/GLTFLoader.js, SkeletonUtils.js | three.js r128 examples | MIT |

The game files are rebuilt from the original packs with `tools/build_char.mjs`, `tools/build_anims.mjs` and `tools/build_world.mjs`
(see tools/README.md). CC0 needs no credit; it's listed here so anyone can trace where things came from. The Mindfront pieces are CC BY 4.0:
the credit above is that attribution (https://creativecommons.org/licenses/by/4.0/). They were refitted, decimated and recoloured.
