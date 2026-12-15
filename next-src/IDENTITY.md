# VANTA ZONE: identity

This is who the game is, so every screen, model, sound and line of text comes out as one thing.
The Teki / Solves site has its own system: lime on dark green, a chamfered corner, decoding text, "Clear beats clever".
This is VANTA ZONE's, built to the same depth and made to be its own. Code tokens: `src/style/identity.js`.
Art rules for 3D: `ART_BIBLE.md`.

## 1. The idea: light is earned

*Vanta* is the blackest black: it swallows light. A *zone* is a place with rules.
VANTA ZONE is a dark, quiet, beautiful world where **light means something**:
- the signal you're hunting
- the enemy you need to see
- the hero you play

Everything else stays calm. The interface starts from near-black and bone white. Colour arrives only when it carries meaning.

The feel is grounded realism with a hint of the future in every object and a hint of old magic in nature. It's finished like an anime: clean shapes, coloured shadows, held moments, sudden action.
- **References:** *Arcane* (painted light), *Legend of Hei* (calm, then explosive), *Blade Runner* (silhouette in haze), *Naruto* (the snap of a move), *Warzone* and *Zero Build* (structure and readability).

## 2. Three principles
1. **Silhouette first.** If you can't read it as a black shape, it isn't finished: a player, a doorway, an icon, a word. Riot's VALORANT rule: the darkest value of a character still separates from a dark wall. This is why characters have outlines, rim light and the warmest colours on screen.
2. **Light is earned.** Colour is a signal, not decoration. About 90% of any screen is vanta, bone and the world's own muted colours, 8% is ash, and at most 2% is accent. When everything glows, nothing does.
3. **Ma, then the cut.** *Ma* is the Japanese idea of the meaningful pause. Things arrive fast, like a blade stroke, then **hold**, then leave slowly. In motion, layout and sound. Empty space is a design element, not a gap to fill.

## 3. Colour

| Token | Hex | Role | Never |
|---|---|---|---|
| **Vanta** | `#0B0A10` | the base: panels, loading, the dark the light is set against | pure `#000` |
| **Bone** | `#EDE7DC` | text and lines; warm off-white | pure `#FFF` |
| **Ash** | `#8C8794` | secondary text, inactive marks | body text on a light background |
| **Signal** | `#6FF2DE` | objectives: beacons, waypoints, "go here"; the only cool accent | decoration |
| **Ember** | `#FF5A36` | danger: enemies, HALCYON, low stamina, north | anything friendly |
| **Halo** | `#FFD36A` | **you**: your map arrow, headshots, rare rewards | enemies |

- **World colours** (sky, haze, fog, light) come from one palette in `world/sky.js`, so the world is also "one light" (ART_BIBLE).
- **Shadows** are a hue, never black: cool violet for cloth and the world, warm rose for skin.
- **Teki / Solves**: its lime and gold never appear in the game. Teki is present only as a maker's mark ("A TEKI / SOLVES GAME" on the loading screen), the way a studio signs its work.

## 4. Type
Three roles, all SIL Open Font License, self-hosted and cut down to the characters we use (`tools/subset_fonts.py`, 8–18 KB each):
- **Display: Saira Condensed** 600/700/800. Tall and condensed, slightly sharp, like stencils on equipment. Titles, zone names, big numbers. Upper case, letter-spacing .06–.16em.
- **Vantic** (0.43, `LANGUAGE.md`): the island's own invented language, in its own letters (`public/fonts/vantic.woff2`). One short line **under** an English title, smaller and quieter. Never replaces English, never random decoration: every phrase is real and is in the word list. (It replaced the Japanese line.)
- **Data: JetBrains Mono** 500/700. Distances, counts, versions, small labels. Letter-spacing .14–.3em.

Word list, letters and grammar: `LANGUAGE.md`.

## 5. Shape: the slash
Teki / Solves cuts a corner. VANTA ZONE **slashes**: panels are parallelograms whose sides lean forward at about 12°, like a single blade stroke (`slash(k)` in identity.js, k = the cut in px).
- **Used on:** banners, badges (signals, kills), the small mark beside labels, the signal edge on banners.
- **Never:** rounded pill buttons, drop-shadow cards, glassmorphism blur (expensive on phones and anonymous).
- **Lines** are 1 px, bone at about 22%, and they **draw** in rather than appear.

## 6. Motion
- **Cut in:** `cubic-bezier(.16,1,.3,1)` in about 220 ms. A wipe from the left (clip-path), a line drawing outward.
- **Hold:** about 2.2 s for a zone name. Nothing moves while it holds.
- **Leave:** fade only, about 700 ms, `cubic-bezier(.4,0,.6,1)`.
- **Vantic line:** arrives about 140 ms after the English, a beat behind, like a subtitle.
- **No bounces, no wobble, no constant pulsing.** The only looping motion is the loading signal line, which is searching.

## 7. Characters (anime finish, not a cheap toon filter)
- **Clean light shapes:** smoothed shading normals and a rounded face, baked offline (`tools/bake_toon.py`, after Guilty Gear Xrd, GDC 2015).
- **One crisp edge** between light and shadow, anti-aliased to one pixel at any distance (`style/toon.js`).
- **Folds forced into shadow** by a baked AO mask.
- **Coloured shadows:** skin rose, cloth violet. A thin warm band on skin where light turns.
- **Outlines:** ink-violet `#16131D`, thick on the silhouette, thin on the face, none on the eyes or brows.
- **The hero** is always the warmest read: warm rim. **HALCYON** troopers get a cold rim and colder shadows.

## 7b. The art style's home: painted anime
Anime characters in a world that looks like an anime background painting, the way *Genshin*, *Zenless Zone Zero* and *Arcane*'s painted sets work, with Fortnite's chunky readable shapes and CoD's grounded objects.
- **One way light falls:** the same banded light and coloured shadows on everything. Crisp on characters (`toon.js`), softer and brushed on the world (`painterly.js`).
- **No photo textures:** kit textures are simplified into painted colour fields (`paintkit.js`). Only glass may look glossy.
- **Shapes:** chunky and readable. Mountains are painted in strata, not left as blobs.
- **Detail where you stand** (grass, flowers, stones); simple in the distance.
- **Zones keep a key colour** under one sky: the city warm stone and dusk, the forest deep green, the farmland gold.

## 7c. The hero: the Signal Runner
The mascot: a courier who hunts signals in the vanta.
- **Base and shape:** black hood and short jacket, grounded streetwear and light kit, real proportions and a painted face (Arcane). One deep-crimson cloth: scarf, left-shoulder mantle, and two tails that stream when he moves (the anime flow).
- **The signature:** a signal gauntlet on the right forearm, Edward Elric's asymmetry. Its runes glow signal-teal near a signal and while gliding: light is earned, on his body.
- **Colours:** black and charcoal, crimson (`#9B1F2B`, his colour alone), teal only in the glow, and a touch of halo gold on the rings.
- **Enemies are cold**, so red always means him.

## 8. Voice
- Short and upper case for labels; numbers in mono. "SIGNAL FOUND", not "You found a signal!"
- No exclamation marks, no jokes in the UI, no filler. The world can be playful; the interface is calm.
- Name things like places on a map, not like features: **THE CITY**, **RELAY HILL**.

## 9. Not us
- **Neon everywhere.** It's cyberpunk's cliché and breaks "light is earned".
- **Pure black and pure white.**
- **Rounded friendly bubbles.** Borderlands-style thick ink and hatching.
- **Meaningless Vantic**, or any real language used as decoration.
- **Effects a low-end phone can't afford.** The phone gets the same identity at lower cost: everything in sections 3–8 is free except a few CSS transitions.
