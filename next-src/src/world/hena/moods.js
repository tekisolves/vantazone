// HENA'S MOODS, all in one table. A mood is one thing: her colours, her face, the orb, her fire and the weather all read the same row, so they can never disagree.
//   colours   back, side, belly, gold, tip (the ends of her feathers), aura, iris (light, dark), orb, fire (the orb's own three colours), blaze (the Great Cleanse: heart, body, edge. The body is ALWAYS vanta blue; the mood only burns at its edge)
//   face      open: eyelids (0 shut .. 1 wide)   low: lower lid   tilt: + is stern, - is gentle   brow: + knits the brows, - lifts the middle   wing: the outer brow lifts
//             lip: how far the lip lifts off the teeth   smile: the corner of the mouth goes back   pupil: 0 a slit .. 1 round   jaw: how far the mouth hangs open
//   body      puff: how far the mane stands out   glow: her power   pulse: how fast light runs down her
//   weather   sky: tint over the whole sky   dark: 0..1   rain, storm, wind, sun: 0..1
import { INKED } from '../../style/caps.js';
export const MOODS = {
  calm:    { say: 'Calm',    back: '#1a4f9e', side: '#cddfeb', belly: '#f6efe3', gold: '#e3ac48', tip: '#123f97', aura: '#2fb0ff', iris: ['#ffc845', '#7a3f0c'], orb: '#55bcff', fire: ['#f2ffff', '#4dc3ff', '#1246d6'], blaze: ['#f4ffff', '#1fc8ff', '#0f6dff'], face: { open: .74, low: .12, tilt: .05, brow: .0, wing: .05, lip: 0, smile: .10, pupil: .34, jaw: 0 }, puff: .85, glow: .28, weather: { sky: '#ffffff', dark: 0, rain: 0, storm: 0, wind: .25, sun: 1 } },
  curious: { say: 'Curious', back: '#2a7fc4', side: '#d8e6ea', belly: '#f8efda', gold: '#ffc65a', tip: '#e0a53c', aura: '#ffd27a', iris: ['#ffd65e', '#94500c'], orb: '#ffc85c', fire: ['#fffdf0', '#ffcf66', '#d98512'], blaze: ['#fffef2', '#35caff', '#ffb52e'], face: { open: 1, low: 0, tilt: -.05, brow: -.35, wing: .85, lip: 0, smile: .15, pupil: .80, jaw: .03 }, puff: 1.12, glow: .55, weather: { sky: '#fff8ea', dark: 0, rain: 0, storm: 0, wind: .4, sun: 1.25 } },
  fond:    { say: 'Fond',    back: '#3c78c6', side: '#dbe3ec', belly: '#fbeee4', gold: '#f0b765', tip: '#eda3a6', aura: '#ffb9a6', iris: ['#ffcb62', '#8b4a16'], orb: '#ffb3a0', fire: ['#fffaf5', '#ffbba0', '#dd6d6a'], blaze: ['#fff8f6', '#58c6ff', '#ff8aa2'], face: { open: .48, low: .42, tilt: -.16, brow: -.30, wing: .15, lip: 0, smile: .75, pupil: .68, jaw: 0 }, puff: .80, glow: .36, weather: { sky: '#ffeee6', dark: 0, rain: 0, storm: 0, wind: .18, sun: 1.15 } },
  sad:     { say: 'Sad',     back: '#a9bacd', side: '#e6ebee', belly: '#f3f2ee', gold: '#cfc29c', tip: '#8aa0ba', aura: '#e6f0ff', iris: ['#e9d9a4', '#6e6248'], orb: '#eef5ff', fire: ['#ffffff', '#dbe9ff', '#8fa9cf'], blaze: ['#ffffff', '#8fd4ff', '#6f8fd0'], face: { open: .40, low: .05, tilt: -.24, brow: -.95, wing: -.35, lip: 0, smile: -.25, pupil: .55, jaw: 0 }, puff: .55, glow: .10, weather: { sky: '#c3cedb', dark: .42, rain: .75, storm: 0, wind: .15, sun: .35 } },
  furious: { say: 'Furious', back: '#060609', side: '#131218', belly: '#1e1917', gold: '#ffb02a', tip: '#040406', aura: '#ffa01e', iris: ['#ffc02e', '#a85a00'], orb: '#ffa726', fire: ['#fff3c4', '#ffab1c', '#3a1502'], blaze: ['#ffffff', '#14b4ff', '#ffa012'], face: { open: .70, low: .30, tilt: .34, brow: .95, wing: .55, lip: .85, smile: .30, pupil: .12, jaw: .10 }, puff: 1.55, glow: 1, weather: { sky: '#6a6472', dark: .72, rain: .35, storm: 1, wind: 1, sun: .12 } },
};
// PAINTED INK (28 Dec 2026, the art direction doc): the same moods in quiet paint. White is worn pearl, blue is ink-blue, gold is old gold. What may still be bright: vanta blue, and gold when she is furious
const INK = {
  calm:    { back: '#1f3a62', side: '#8a9cab', belly: '#cbbd9f', gold: '#a67a38', tip: '#1c2c48', aura: '#39b8ff', orb: '#39b8ff', fire: ['#e4f6ff', '#39b8ff', '#143f86'], blaze: ['#d9f3ff', '#2db2ff', '#0f4aa0'] },
  curious: { back: '#34597a', side: '#9ba6a6', belly: '#cfbf9a', gold: '#b98a40', tip: '#93703a', aura: '#ffc983', orb: '#ffb765', fire: ['#fff3da', '#ffb765', '#8f5a1c'], blaze: ['#e8f6ff', '#2db2ff', '#c98a36'] },
  fond:    { back: '#435c80', side: '#a2a4a8', belly: '#d0bca4', gold: '#ad8450', tip: '#93625f', aura: '#e0a08c', orb: '#e6a084', fire: ['#fff0e4', '#e6a084', '#8d4a45'], blaze: ['#f1f4fb', '#4bb4f2', '#b8616c'] },
  sad:     { back: '#76828f', side: '#a5abac', belly: '#b7b2a6', gold: '#8f8468', tip: '#5e6a77', aura: '#c3d2e2', orb: '#c9d8e8', fire: ['#f4f7fa', '#b9cadd', '#5e7391'], blaze: ['#f2f8ff', '#6bbdea', '#4c668f'] },
  furious: { back: '#0a0a0e', side: '#17161b', belly: '#231d19', gold: '#c98c2e', tip: '#07070a', aura: '#ff9d2a', orb: '#ffa233', fire: ['#ffe9b8', '#f09a22', '#331404'], blaze: ['#e6f7ff', '#1ea9fb', '#c97f1c'] },
};
if (INKED) for (const k in INK) Object.assign(MOODS[k], INK[k]);
if (INKED) MOODS.furious.weather.sky = '#a39c9e';          // (a storm is dark, never black: you can always see the islands)
// some places have their own light, whatever she feels
export const DEEP = { sky: '#9fb2d6', dark: .74, rain: 0, storm: 0, wind: .1, sun: .30 };                               // her den, far down in the cloud
export const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);                  // (the shaders add light up the way it adds up in life)
export const KEYS = ['back', 'side', 'belly', 'gold', 'tip', 'aura'];
export const STORM = { sky: '#8593b4', dark: .60, rain: .55, storm: 0, wind: 1, sun: .22 };                          // the weather she stands in to show what her scales are for
export const GATHER = { sky: '#86a6e0', dark: .55, rain: 0, storm: 0, wind: 1, sun: .16 };                        // while she charges, she drinks the light out of the sky
