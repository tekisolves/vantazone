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
// THE STORY'S START: the same v2 man before he has earned anything. A tee, his work trousers, his boots and gloves, and a courier's satchel.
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
export const WEARS = { campaign: 'start', explore: 'coat', ring: 'v2', other: 'coat' };
const Q = new URLSearchParams(globalThis.location?.search || ''), asked = Q.get('hero');
for (const name of Q.has('has') ? Q.get('has').split(',') : HAS) { const e = Object.hasOwn(EARNED, name) && EARNED[name], h = HEROES.start; if (!e) continue; Object.assign(h.wears, e.wears); for (const slot of e.off || []) delete h.wears[slot]; if (e.cape) h.cape = e.cape; }
export const HERO = Object.hasOwn(HEROES, asked || '') ? asked : WEARS[Q.has('ring') ? 'ring' : Q.has('campaign') ? 'campaign' : Q.has('explore') ? 'explore' : 'other'];
