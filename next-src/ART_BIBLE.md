# VANTA ZONE: art bible (v0.3, painted ink)

## 0. PAINTED INK (chosen by Khaya, 28 Dec 2026, after the one-street test). Where this section and an older one disagree, this one wins.
**One line:** a serious painted world in a low sun. Reference for the FEEL: Blue Eye Samurai, and only that. Nothing of theirs is copied.

| Rule | How | Where |
|---|---|---|
| Two lights | low warm sun, cool grey-blue shade. Big shadow shapes, brushed edges, never black | `WASH` in `style/inkwash.js` |
| Quiet colour | bone, ash, clay, ink-blue. Crimson = people and the Watch. Vanta blue = vanta. Lamp gold = home. Nothing else is bright | `PAL` |
| One brush | every surface reads one brushwork picture: washes, dry brush, the pen | `public/wash.webp` |
| Air | far things sink into haze: warm toward the sun, cool away from it | `WASH.air` |
| Shape before detail | deep eaves, frames, banners, things on the ground. No big blank walls, no empty runway roads | `explore/dress.js` |
| Rests | leave parts of a wall plain. A wall full of windows is a pattern, not a house | `wall()` in `dress.js` |
| Realistic people | real proportions, painted light, thin ink | `style/painted.js` |

- **Places are built to be played.** Ropes, beams, lines and runnable walls that belong there (a hoist, a market roof, a lantern line), at three heights: street, shop roofs, rooftops. The next hold is in sight before he lands. Pale scuffs mark a wall that can be run. High ground has two ways up. Something is hidden off the path. Every hold is proven by `tests/routes.py`.
- **Full standard, colours and pictures:** Google Drive, "VANTA ZONE: ART DIRECTION, Painted Ink (THE STANDARD...)".
- **Low poly is a budget, not the style.** Twelve times more triangles on the same street looked nearly the same.
- **Detail goes where players look:** his face, hands and hair first.
- **Phone limit:** 320k triangles and 260 draws in view (section 7 is the old limit). The town's shadow is drawn once, then only read.
- **Status:** one street, sandbox only (`next/?street`, branch look-test). The island, people, enemies, effects and beasts still use the older rules below.

---
# Older rules (v0.2), still true for whatever has not been repainted yet

**One line:** a painted city you can fight in. Fortnite's bold, readable shapes, CoD's real-world scale and weight,
and Arcane's painted light, kept light enough for a low-end phone.

Live look test: https://tekisolves.github.io/vantazone/next/ (`?q=low|mid|high` to compare quality tiers).

## 1. Pillars
1. **Painted, not computed.** Arcane paints light and shadow onto its 3D models by hand. We repaint Babylon's light
   in the shader (`src/style/painterly.js`): three tones, brush-broken edges, paint grain. No textures needed.
2. **Readable first** (Valorant / Fortnite rule). An enemy must read at a glance: silhouette, value contrast against
   the background, one hostile accent colour. Style never hides gameplay.
3. **Grounded scale** (CoD). Everything is in real metres: 1.8 m people, 15 cm kerbs, 3 m storeys, 10 m roads.

## 2. Light and shading
- **Three tones:** cool shadow (blue-violet, never black), a neutral mid tone, and warm light. Painters use the same rule.
- The edge between tones is broken up with stretched noise, so it reads like brush strokes. Characters get calmer strokes.
- **Rim light** on silhouettes, warm, on the lit side only.
- **Key light:** late-afternoon sun, low and warm, so shadows are long. The sky fill is cool. One shadow map.
- **One light source of truth (0.8.1):** the sky colours in `world/sky.js` (`SKY`) drive the sky dome, the sky light map for PBR kits (`style/light.js`), the fill light colours and the fog. Change the sky and everything follows. One colour grade over everything (cool shadows, warm highlights, `style/post.js`).

## 2b. Characters (0.9.0): anime finish
Characters do NOT use the painted world shader. They use `style/toon.js` on models baked by `tools/bake_toon.py`: smooth normals, a rounded face, an AO mask, one crisp anti-aliased light edge, rose skin shadows and violet cloth shadows, and a rim (warm for the hero, cold for enemies). Full rules: IDENTITY.md §7.
Re-bake after any change to a character model:
- `node tools/toon_io.mjs dump in.glb /tmp/c.json`
- `python3 tools/bake_toon.py /tmp/c.json`
- `node tools/toon_io.mjs apply in.glb /tmp/c.json out.glb`

Raw hero: `tools/char/hero_m.raw.glb`.

## 3. Lines
- **Characters and key props get an inked outline** (the inverted-hull method used in Guilty Gear). It's thin and dark warm-violet, not pure black.
- **Buildings and ground get no outline.** Shading alone gives their shape, which keeps the city calm behind the action.

## 4. Colour
- **World:** warm and muted (brick, sandstone, asphalt, greenery). Saturation is lifted slightly in the grade.
- **HALCYON (the enemy):** cold slate uniforms, plus one red-orange accent (armband or visor) and amber goggles.
- **The Green Line (the resistance, with IRIS):** mint and teal tags, plus solar amber.
- **The hero:** the schemes from the current game (STREET, VANGUARD, ARCTIC, DUNE, URBAN, FOREST), unchanged.
- **Value rule:** a character's brightest part must contrast with the wall behind it. Test every scheme in the look test.

## 5. Screen (updated 0.8.0: Kuwahara removed, see CHANGES.md; FXAA all tiers, + sharpen/bloom MID+, + MSAA/SSAO HIGH)
- **All tiers:** ACES tone mapping, slight extra contrast.
- **MID and HIGH:** a saturation lift and a soft cool vignette.
- **HIGH only:** a light Kuwahara filter, the classic painterly filter. Flat areas become brush patches while edges stay sharp.

## 6. Shapes and detail
- **Low poly with chunky, simple silhouettes.** Detail comes from shading and colour, not polygons.
- **Assets we own (CC0, Quaternius):** Downtown City, Modular Sci-Fi, Sci-Fi Essentials, Stylized Nature, Universal Base Characters and the Universal Animation Library, plus the Kenney kits. The look test uses only these.
- **The honest gap:** there is no good free hand-painted modern-city kit. Our shader does the painting for now. Later, key assets (hero, HALCYON troopers, landmarks) can be hand-painted in Blender (free) and layered on top.

## 6b. The world, painted (0.113 to 0.121, 28 Dec 2026)
| Part | Rule | Where |
|---|---|---|
| Trees | a coat of leaf clumps that face the camera, lit as ONE round crown, three greens in dabs, dark heart and light tips | `COAT` in `explore/puffs.js` |
| Shade | never black: the sun goes, the cool sky stays. Phones paint it (`world/shade.js`), laptops cast it | `SHADE_IN` in `style/painterly.js` |
| Ground | laid down in flat dabs with their own edge. A path is worn pale in the middle, with a dark lip where the turf ends | `PATHS` in `explore/terrain.js` |
| Houses | worn plaster in six muted colours, never the same as next door, pale stone trim. NEVER candy | `COATS` in `explore/town.js` |
| Stone | two flat tones, few cracks (a pen line, one width), light on what faces up, moss with a clean edge | `stone()` in `style/painterly.js` |
| Light | a hot heart and a soft wide halo. Warm = people, teal = vanta, ember = the Watch, violet = the Choir. On from dusk | `HALO` in `world/halo.js` |
| Depth | near: full colour and contrast. Middle: cooler, paler shadows. Far: haze | `DEPTH` in `style/painterly.js` |
| Water | pale shallows, white lip, a wave every nine seconds, a road of light under a low sun | `explore/water.js` |

## 7. Phone budget (Motorola, LOW tier)
| Item | Budget |
|---|---|
| Draw calls on screen | 60 or fewer (look test: 58) |
| Triangles on screen | 150k or fewer |
| Hero / enemy triangles | 12k or fewer / 4k or fewer |
| Shadows | off on LOW, one 1024 map on MID, one 2048 map on HIGH |
| Resolution | adaptive, 50–100%, aiming for 60 FPS |
| Textures (later) | 1024 px or smaller, compressed (KTX2) |
| Post | LOW: tone map only. MID: + grade and vignette. HIGH: + painterly filter |

## 8. Known issues (fixed in step 3)
- The old character files have stacked cloth layers, which show as streaks on the carrier. They need a clean export.
- The first floors of the kit buildings are plain. Shopfronts, signs and story (HALCYON vs the Green Line) come with district dressing.
- No sky gradient yet. That and a day-time tint come with step 3.
