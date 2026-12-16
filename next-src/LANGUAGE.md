# VANTIC, the island's first language (start, 0.43)

Nobody on the island speaks it any more. It is carved, painted and wired into everything, and the Signal still uses it.
"Vanta Zone" is what later people heard when the old machines said **vanta zoni**.

## Sounds
Twelve consonants: `r t h n m k l s v d z y`. Five vowels: `a e i o u` (as in Spanish or Zulu). Nothing else, so every player can say
every word. Stress the first syllable.

## Writing
A consonant is a body. The vowel after it is a small mark above. So *rilu* is two shapes: `ri` `lu`.
A word that starts with a vowel puts its mark on a bare stem. A consonant with no mark has no vowel (the `n` in *vanta*).
The shapes come from the game's own signs: the open ring and stem (`r`) is the mark on the hero's back.
The font is `public/fonts/vantic.woff2`, made by `tools/vantic/font.py`. In code, type the word in plain letters and use
`vt('rilu dasu')` from `src/style/identity.js`.

## Grammar (five rules)
1. The thing first, then what it is like: *moru vesu*, "ridge wind" = the windy ridge.
2. More than one: add **-ni**. *siva* tree, *sivani* trees, a forest.
3. Doing words end in **-u**: *dasu* to find. There is no past or future: *rilu dasu* = a signal is / was / will be found.
   (The Signal doesn't see time the way we do. That is a story clue, keep it.)
4. Not: **en** in front. *en dasu* = not found, lost.
5. Asking: end with **ya**. *vanta keru ya* = does the dark hear?

## Words
| Vantic | Meaning | Used in the game |
|---|---|---|
| vanta | the dark that listens | title |
| zoni | a place, ground you stand on | title, Highlands, Open country |
| rilu | signal, a call still being made | signals, PULSE |
| en | not, no: refusal | the push (the Refusal), said with an open hand |
| dasu | to find, be found | signal found |
| ota | all, whole | all signals |
| yenu | to wake, to start | loading |
| hena | life, breath | health |
| some | to fall, to rest | when you go down |
| zeku | to cut through, to step between | SLIDE |
| mise | the pull, magic | magic slot (locked) |
| tahen | city, many lights | The City |
| moru | hill, ridge | Relay Hill, Turbine Ridge |
| kelu | to carry on, to relay | Relay Hill |
| siva / sivani | tree / forest | The Forest, Twisted Grove |
| deri | twisted, turning | Twisted Grove |
| nata | field | Farmland, Solar Field |
| sahe | sun, day | Solar Field |
| vesu | wind (it "goes about") | Turbine Ridge |
| dovi | low ground, valley | River Valley |
| neru | river, to flow | River Valley |
| kadi | high | Highlands |
| olo | open, empty, sky | Open Country |
| olori | the ringed world in the sky | (not used yet) |
| situ | the thread of light on the horizon | (not used yet) |
| keru | to hear | |
| yari | fire, spell "Ember" | magic |
| tave | still, spell "Stillness" | magic |
| lumo | far, space | |
| en | not | |
| ya | asks a question | |
