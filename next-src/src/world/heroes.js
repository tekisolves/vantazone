// HEROES: every version of the hero, kept as he was. Nothing here is ever deleted or overwritten: a new version is a new entry.
//   SWITCH       change the name in WEARS below (one line for each part of the game)
//   JUST LOOK    add &hero=v2 (or start, coat, signal) to the address. It lasts for that visit only
//   ADD ONE      copy an entry, give it a new name, change the copy, point WEARS at it
// Only the clothes, body and face of the one being worn are downloaded, so keeping the others costs a phone nothing.
// body: 'runner' = the broad v2 body with the drawn face; without it, the first body. face: 'bare' = the short fade and no beard he had up to 0.98
export const HEROES = {
  // v2 (23 Dec 2026, Khaya's two new sheets): broad and solid, crown dreads over a razor-lined fade, short black suede jacket worn open, plain sleeves,
  // deep fur mane, crimson scarf and cape, thigh holster and back rack. shades.eyes = how high the drawn eyes sit from the glasses' first guess (m)
  v2: { body: 'runner', gloves: '#2a292b', fingerless: true, cape: { outer: '#84464a', inner: '#572b2f' }, shades: { w: .053, h: .028, square: 5, bridge: .015, rim: .0042, eyes: .0065 }, wears: {
    hair: { item: 'r2_dreads' },
    top: { item: 'r2_tee', base: '#37373b', second: '#2a2a2d', third: '#1d1d20' },
    legs: { item: 'r2_trousers', base: '#4d4d4c', second: '#383837', third: '#242424' },
    outer: { item: 'r2_jacket', base: '#363637', second: '#262627', third: '#131314' },
    waist: { item: 'r2_gear', base: '#46302a', second: '#533930', third: '#7c7c7d' },
    thighR: { item: 'r2_holster', base: '#2d2c2f', second: '#3a3638', third: '#8f7a4a' },
    hands: { item: 'r2_gloves', base: '#2a292b', short: .655 },
    feet: { item: 'r2_boots', base: '#363436', second: '#1f1e20', third: '#b5ad99' },
    collar: { item: 'r2_mane', base: '#aaa596', second: '#989384', third: '#b9b5a7' },
    neck: { item: 'r2_cowl', base: '#7c4044' },
    ear: { item: 'r2_ring', base: '#8f9092' },
  } },
  // coat (0.99, Drive: 'The Runner - APPROVED design sheet'): long black suede coat, pale fur, crimson scarf and cape, brown leather, grey trousers,
  // bandage wraps, black boots. cape = the moving cloth (world/cape.js runnerCape)
  coat: { gloves: '#26262b', fingerless: true, cape: { outer: '#84464a', inner: '#572b2f' }, wears: {
    hair: { item: 'r_locs' },
    top: { item: 'r_coat', base: '#393638', second: '#232123', third: '#8d8a86' },
    cuffs: { item: 'r_cuffs', base: '#70393d' },
    hands: { item: 'gloves', base: '#26262b', short: .655 },
    waist: { item: 'r_leather', base: '#5e4536', second: '#a08259', third: '#8f9092' },
    legs: { item: 'r_slacks', base: '#54524f' },
    feet: { item: 'r_boots', base: '#363436', second: '#232224', third: '#b5ad99' },
    collar: { item: 'r_mane', base: '#a09f97', second: '#7d7c75' },
    neck: { item: 'r_cowl', base: '#743f42' },
    ear: { item: 'r_ring', base: '#26262b' },
  } },
  // signal (0.51 to 0.98): second-skin suit with lines of Signal light, duty belt, thigh holster, joggers, bone runners, round gold glasses.
  // roll = where the sleeve stops, short = keep only the cuff beyond this (m from the middle in the made-in T pose)
  signal: { gloves: '#2a2a31', fingerless: true, scarf: false, skin: '#6f4b3f', hair: '#2b2626', face: 'bare', shades: { w: .039, h: .037, square: 2, rim: .0058, bridge: .018, frame: '#cdb98c' }, wears: {
    hair: { item: 'dreads' },
    top: { item: 'suit', base: '#3d3a3a', trim: '#8ff5e4', glow: ['trim'], roll: .545 },
    hands: { item: 'gloves', base: '#2a2a31', short: .655 },
    waist: { item: 'belt', base: '#2c2a2c', second: '#3a3636', third: '#c79a45' },
    thighR: { item: 'drop', base: '#2a2a31', second: '#3a3636', third: '#c79a45' },
    legs: { item: 'trousers', base: '#4a4745', trim: '#97928a' },
    feet: { item: 'shoes', base: '#c9c1b2', second: '#d8d0c2', third: '#a12c3a', trim: '#8ff5e4', glow: ['trim'] },
    wristL: { item: 'focus', base: '#2c2a2e', third: '#8ff5e4', trim: '#c79a45', glow: ['third'] },
  } },
};
// v3 (28 Dec 2026, Khaya: early thirties, calm and far stronger than he lets on). A short tight cut with a drawn fade, short blue jacket, black hoodie under it, pale fur,
// WHITE gloves (the old ones the other way round, index and middle finger bare), low black trainers with vanta blue under the sole, and his gadgets on top of every layer.
// He borrows v2's trousers, fur, glove cuffs and thigh holster. extras: small things that ride on a bone (world/extras.js): the ring, the light his soles throw.
// Tools: tools/cloth/runner3_kit.py, runner3_face.py. See him on his own page: next/?runner
const VANTA_BLUE = '#1fc8ff';                                                          // (the same blue as Hena's fire)
HEROES.v3a = { body: 'runner', faceArt: 'face3_paint', hair: '#1b1615', hairGlow: .12, gloves: '#efebe2', fingerless: ['index', 'middle'], scarf: false, extras: { ring: '#1b1c22', light: VANTA_BLUE }, shades: HEROES.v2.shades, wears: {
  hair: { item: 'r3a_crop' },
  legs: { ...HEROES.v2.wears.legs, base: '#33343a', second: '#292a2f', third: '#191a1d' },
  top: { item: 'r3a_hoodie', base: '#2b2b30', second: '#232327', third: '#131316' },
  hood: { item: 'r3a_hood', base: '#2f2f35', second: '#1d1d21', third: '#8f9092' },
  outer: { item: 'r3a_jacket', base: '#33548c', second: '#22395f', third: '#101b33' },
  zip: { item: 'r3a_zip', base: '#8f949c' },
  waist: { item: 'r3a_gear', base: '#26262b', second: '#3a3b43', third: '#8f949c' },
  lights: { item: 'r3a_lights', third: VANTA_BLUE, glow: ['third'] },
  thighR: { item: 'r2_holster', base: '#26262b', second: '#3a3b43', third: '#8f949c' },
  hands: { item: 'r2_gloves', base: '#efebe2', short: .655 },
  feet: { item: 'r3a_trainers', base: '#35353b', second: '#5a5b66', third: '#6a6c75' },
  sole: { item: 'r3a_sole', third: VANTA_BLUE, glow: ['third'] },
  collar: { item: 'r2_mane', base: '#b9b4a6', second: '#a09b8c', third: '#cbc7ba' },
  ear: { item: 'r3a_ear', base: '#1b1b1f' },
} };
// ROUND 2 (28 Dec 2026, Khaya: his limbs, and the clothes looked dated). Arms of the right length (tools/cloth/runner3_body.py), shoulders 3% out instead of 11.
// Clothes recut for now: straight shell with black shoulders and cuffs, wide trousers that break over the shoe, a short shearling collar, flat glove straps, holsters that hang from the belt.
HEROES.v3 = { ...HEROES.v3a, bodyFile: 'hero_r3.glb', broad: .03, hand: 'fighter', leather: '#24242a', wears: {
  hair: { item: 'r3_crop' },
  legs: { item: 'r3_trousers', base: '#45464d', second: '#37383f', third: '#1b1c20' },
  top: { item: 'r3_hoodie', base: '#26262b', second: '#1f1f23', third: '#121214' },
  hood: { item: 'r3_hood', base: '#2a2a2f', second: '#1b1b1f', third: '#8f9092' },
  outer: { item: 'r3_jacket', base: '#38578a', second: '#20232d', third: '#0e1220' },
  zip: { item: 'r3_zip', base: '#8f949c' },
  waist: { item: 'r3_gear', base: '#222328', second: '#33343b', third: '#8f949c' },
  lights: { item: 'r3_lights', third: VANTA_BLUE, glow: ['third'] },
  thighR: { item: 'r3_holster', base: '#222328', second: '#33343b', third: '#8f949c' },
  hands: { item: 'r3_gloves', base: '#efebe2', second: '#26262b', third: '#8f949c' },
  feet: { item: 'r3_trainers', base: '#35353b', second: '#5a5b66', third: '#6a6c75' },
  sole: { item: 'r3_sole', third: VANTA_BLUE, glow: ['third'] },
  collar: { item: 'r3_fur', base: '#b5ab98', second: '#877d6b', third: '#cdc5b4' },
  ear: { item: 'r3_ear', base: '#1b1b1f' },
} };
// v4 (28 Dec 2026, Khaya): the jacket goes, everything is black and loose, and one thread of Vanta runs through him from the chest to the hands and shoes. It drifts when he is
// calm and burns when he draws on the power (flow). Crimson velvet round the shins is the only colour. v3 with the blue jacket stays as it is. Tools: tools/cloth/runner4_kit.py
HEROES.v4 = { ...HEROES.v3, flow: 1, wears: {
  hair: { item: 'r4_crop' }, ear: { item: 'r4_ear', base: '#1b1b1f' },
  legs: { item: 'r4_trousers', base: '#3d3b3d', second: '#2d2b2d', third: '#141416' },
  top: { item: 'r4_hoodie', base: '#3a383a', second: '#262527', third: '#121214' },
  hood: { item: 'r4_hood', base: '#424043', second: '#262527', third: '#8f9092' },
  shins: { item: 'r4_wraps', base: '#8a1a2c', second: '#6c1222' },
  feet: { item: 'r4_shoes', base: '#302f31', second: '#4b4a4e', third: '#6b6a70' },
  waist: { item: 'r4_gear', base: '#2a2a2d', second: '#46464c', third: '#8f949c' },
  lights: { item: 'r4_lights', third: VANTA_BLUE, glow: ['third'] },
  thighR: { item: 'r4_holster', base: '#1d1d21', second: '#2e2f36', third: '#8f949c' },
  bag: { item: 'r4_satchel', base: '#2c2c30', second: '#4b4b52', third: '#8a1a2c' },
  hands: { item: 'r4_gloves', base: '#efebe2', second: '#26262b', third: '#8f949c' },
  lines: { item: 'r4_lines', third: VANTA_BLUE, glow: ['third'] },
} };
// v5 (28 Dec 2026, Khaya: "that's him"): a finished person made from real parts (tools/runner5), worn over the game's own body (world/wholebody.js), so he has every move and power.
// What is in `wears` is never seen: it tells the game he has a holster (and where a gun hangs), nothing more. All that he wears is part of him.
// build (0.126): how much bigger his hands are than life, and how much thicker his forearms and upper arms (world/wholebody.js)
HEROES.v5 = { ...HEROES.v4, whole: 'runner5', build: { hand: 1.17, forearm: 1.15, arm: 1.07 }, extras: { light: VANTA_BLUE }, wears: { hair: HEROES.v4.wears.hair, thighR: HEROES.v4.wears.thighR } };
// v5 IN THE STORY (0.122): the same man on his first day. What he has to earn is not on him yet (locked: world/custom.js), and like `start` he has nowhere to carry a gun
HEROES.v5start = { ...HEROES.v5, stow: true, locked: ['scarf', 'crest', 'gear'], wears: { hair: HEROES.v4.wears.hair } };
// THE STORY'S START BEFORE 0.122: the same v2 man before he has earned anything. A tee, his work trousers, his boots and gloves, and a courier's satchel.
// stow: he has no holster, so any gun is put away out of sight and his hands are empty (without it the game would put one in his hand)
HEROES.start = { ...HEROES.v2, cape: null, scarf: false, stow: true, wears: {
  hair: HEROES.v2.wears.hair, legs: HEROES.v2.wears.legs, hands: HEROES.v2.wears.hands, feet: HEROES.v2.wears.feet, ear: HEROES.v2.wears.ear,
  top: { item: 'r2s_tee', base: '#37373b', second: '#2a2a2d', third: '#1d1d20' },
  bag: { item: 'r2s_satchel', base: '#573a2c', second: '#6e4a35', third: '#8f9092' },
} };
// WHAT HE EARNS. The rest of the v2 outfit, in pieces, waiting for the chapter that gives it to him. To give him one: add its name to HAS below
// (or try it: ?campaign&has=jacket,scarf). wears = the slots it fills, off = the slots it empties, cape = the moving cloth
const V = HEROES.v2.wears;
export const EARNED = {
  jacket:  { wears: { outer: V.outer, collar: V.collar, top: V.top, waist: V.waist }, off: ['bag'] },   // with its fur, belt, chest strap and pouch
  scarf:   { wears: { neck: V.neck }, cape: HEROES.v2.cape },                                            // with the long red cape
  holster: { wears: { thighR: V.thighR } },                                                              // on his thigh
  // the pen: v2 has no pen of its own yet. The one made for 0.99 is kept in 'coat' (r_leather)
};
export const HAS = [];   // what he has earned so far (Chapter 1: nothing)
// who he is in each part of the game
// 0.122 (Khaya: "set that character as the default character"): v5 everywhere. Before: { campaign: 'start', explore: 'coat', ring: 'v2', other: 'coat' }
export const WEARS = { campaign: 'v5start', explore: 'v5', ring: 'v5', other: 'v5' };
const Q = new URLSearchParams(globalThis.location?.search || ''), asked = Q.get('hero') || (Q.has('runner') || Q.has('street') || Q.has('skree') || Q.has('hena') || globalThis.VZ_RUNNER ? 'v5' : null);   // (next/?runner = his own page: src/runnerShow.js)
for (const name of Q.has('has') ? Q.get('has').split(',') : HAS) { const e = Object.hasOwn(EARNED, name) && EARNED[name], h = HEROES.start; if (!e) continue; Object.assign(h.wears, e.wears); for (const slot of e.off || []) delete h.wears[slot]; if (e.cape) h.cape = e.cape;
  const v = HEROES.v5start; v.locked = v.locked.filter(k => k !== { jacket: 'gear', scarf: 'scarf', holster: 'crest' }[name]); if (name === 'holster') { v.wears.thighR = HEROES.v4.wears.thighR; v.stow = false; } }
export const HERO = Object.hasOwn(HEROES, asked || '') ? asked : WEARS[Q.has('ring') ? 'ring' : Q.has('campaign') ? 'campaign' : Q.has('explore') ? 'explore' : 'other'];
