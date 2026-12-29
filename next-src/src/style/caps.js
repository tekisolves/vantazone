// WHAT THIS DEVICE'S GRAPHICS CHIP CAN DO (0.50), filled in by main.js before any material is made.
//   lowp  the chip has no high-precision maths in pixel shaders (some cheap phone GPUs). Fine patterns made from big numbers, like the
//         comic hatching (a fraction of a position times ~100), break up into flicker there: low-precision shader maths is "a frequent
//         source of bugs even in professionally developed WebGL" (Patrick Cozzi). So on those chips the hatching is switched off.
//   shed  0 or 1: the phone has stayed slow for a while even at the lowest resolution (heat): grass and plumes thin out (quality.js)
export const CAPS = { lowp: false, shed: 0 };
// 0.80 the quality director's haze (quality.js): 1 = the art bible's normal reach, less = the haze comes in, more = it opens up
export const QV = { haze: 1, hazeTarget: 1 };

// 0.123 PAINTED INK EVERYWHERE (Khaya, 29 Dec 2026: "deploy that style everywhere"). true = the light, the colours and the air of the painted street, on everything that is painted.
// ?ink=off shows the old look, to compare
export const INKED = new URLSearchParams(globalThis.location?.search || '').get('ink') !== 'off';
