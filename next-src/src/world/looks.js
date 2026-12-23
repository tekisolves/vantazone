// LOOKS: everything anyone can wear, and who wears what. Plain data on purpose: a future "change your outfit" screen
// only has to read ITEMS and write a look like the ones below.
//
// SLOT   where on the body. One item per slot.
// layer  what lies over what. A higher layer shades the one below it and hides what it covers (wardrobe.js works that out
//        for ANY combination, so a new item never needs a special fix for every other item).
// zones  which colours an item has: base, second, third, and trim (piping, stripes, light lines).
// glow   which of those zones give off light: ['trim'], ['third'] or both. pattern 0..1 = the woven pattern showing through.
// gear   what the item will DO later (nothing reads it yet): holds = which weapon slot it carries, armour = hit points,
//        carry = spare magazines, focus = can cast. Game code should ask Character.gear('holds'), never look at names.
// New item = model it in tools/cloth, give it a line here, done.
export const ITEMS = {
  dreads:     { slot: 'hair',      layer: 7, name: 'Tapered dreads' },
  helmet:     { slot: 'head',      layer: 8, name: 'Sealed helmet', zones: ['base', 'second', 'third', 'trim'], gear: { armour: 25 } },
  suit:       { slot: 'top',       layer: 2, name: 'Second-skin suit', zones: ['base', 'trim'] },
  coat:       { slot: 'outer',     layer: 5, name: 'Eclipse coat', zones: ['base', 'second', 'trim'], lined: true },  // 0.44: second = its lining. Moves by itself: world/coat.js
  cuirass:    { slot: 'outer',     layer: 5, name: 'Chest armour', zones: ['base', 'third', 'trim'], gear: { armour: 50 } },
  pauldrons:  { slot: 'shoulders', layer: 6, name: 'Shoulder plates', zones: ['base', 'second', 'trim'], gear: { armour: 15 } },
  belt:       { slot: 'waist',     layer: 4, name: 'Duty belt', zones: ['base', 'second', 'third'], gear: { carry: 2 } },
  cinch:      { slot: 'waist',     layer: 6, name: 'Coat belt', zones: ['base', 'second', 'third'], gear: { carry: 2 } },               // 0.44: the same belt, worn over the coat
  kama:       { slot: 'skirt',     layer: 4.5, name: 'War skirt', zones: ['base', 'second', 'trim'], lined: true },    // 0.44: the heavies' open half-skirt
  trousers:   { slot: 'legs',      layer: 1, name: 'Cargo joggers', zones: ['base', 'trim'] },
  drop:       { slot: 'thighR',    layer: 3, name: 'Drop-leg holster', zones: ['base', 'second', 'third'], gear: { holds: 'sidearm' } },
  thighstrap: { slot: 'thighL',    layer: 3, name: 'Thigh pouch', zones: ['base', 'second', 'third'], gear: { carry: 1 } },
  greaves:    { slot: 'shins',     layer: 3, name: 'Knee and shin plates', zones: ['base', 'second'], gear: { armour: 15 } },
  shoes:      { slot: 'feet',      layer: 2, name: 'Signal runners', zones: ['base', 'second', 'third', 'trim'] },       // 0.44 the runners: knit, sole + strap, carved panels, light line
  forearms:   { slot: 'arms',      layer: 3, name: 'Forearm plates', zones: ['base', 'second'], gear: { armour: 10 } },
  // 0.99 THE RUNNER, from the approved design sheet (made by tools/cloth/runner_kit.py). loose = soft stuff lying on top: it doesn't press the
  // cloth under it into its own bends. solid = its edges are closed already. hangs = its skirt moves on the strings of world/coat.js; partly = only some of it
  r_locs:     { slot: 'hair',      layer: 7, name: 'Long locs', loose: true },
  r_coat:     { slot: 'top',       layer: 2, name: 'Suede coat', zones: ['base', 'second', 'third'], lined: true, solid: true, hangs: 'runner', gear: { holds: 'sidearm', hides: true } },   // hides: the pistol sits on his thigh under the skirt
  r_cuffs:    { slot: 'cuffs',     layer: 4, name: 'Turned-back cuffs', zones: ['base'], solid: true },
  r_leather:  { slot: 'waist',     layer: 5, name: 'Belt, straps and pouch', zones: ['base', 'second', 'third'], solid: true, hangs: 'runner', partly: true, gear: { carry: 2 } },
  r_slacks:   { slot: 'legs',      layer: 1, name: 'Fitted trousers', zones: ['base'], solid: true },
  r_boots:    { slot: 'feet',      layer: 2, name: 'Ankle boots and wraps', zones: ['base', 'second', 'third'], solid: true },
  r_mane:     { slot: 'collar',    layer: 6, name: 'Fur mane', zones: ['base', 'second'], solid: true, loose: true },
  r_cowl:     { slot: 'neck',      layer: 6.5, name: 'Scarf', zones: ['base'], solid: true, loose: true },
  r_ring:     { slot: 'ear',       layer: 8, name: 'Earring', zones: ['base'], solid: true, loose: true },
  // THE RUNNER v2 (tools/cloth/runner2_kit.py): the broad build, short boxy jacket worn open. layer = the order he got dressed in
  r2_dreads:  { slot: 'hair',      layer: 8, name: 'Crown dreads', loose: true },
  r2_tee:     { slot: 'top',       layer: 1, name: 'Black tee', zones: ['base', 'second', 'third'], solid: true },
  r2_trousers:{ slot: 'legs',      layer: 2, name: 'Work trousers', zones: ['base', 'second', 'third'], solid: true },
  r2_jacket:  { slot: 'outer',     layer: 4, name: 'Boxy suede jacket', zones: ['base', 'second', 'third'], solid: true },          // second = lining and hem band, third = the ink
  r2_gear:    { slot: 'waist',     layer: 5, name: 'Belt, chest strap, pouch', zones: ['base', 'second', 'third'], solid: true, gear: { carry: 2 } },
  r2_holster: { slot: 'thighR',    layer: 5, name: 'Drop-leg holster', zones: ['base', 'second', 'third'], gear: { holds: 'sidearm' } },
  r2_gloves:  { slot: 'hands',     layer: 3, name: 'Fingerless gloves', zones: ['base'] },
  r2_boots:   { slot: 'feet',      layer: 3, name: 'Laced boots and wraps', zones: ['base', 'second', 'third'], solid: true },
  r2_mane:    { slot: 'collar',    layer: 7, name: 'Deep fur mane', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r2_cowl:    { slot: 'neck',      layer: 6, name: 'Folded scarf', zones: ['base'], solid: true, loose: true },
  r2_ring:    { slot: 'ear',       layer: 8, name: 'Earring', zones: ['base'], solid: true, loose: true },
  focus:      { slot: 'wristL',    layer: 4, name: 'Focus cuff', zones: ['base', 'third', 'trim'], gear: { focus: true } },   // the casting hand (game/magic.js)
  gloves:     { slot: 'hands',     layer: 3, name: 'Folded gloves', zones: ['base'] },                                // 0.44: the cuffs. The hands themselves take `gloves` (a colour) on the look
};

// colours are what you see in full light
export const LOOKS = {
  // THE HERO (0.44): a second skin with thin lines of Signal light, and over it a long coat the colour of the night sky that opens on
  // a crimson lining when he moves. Dark gloves pushed down in folds, slim joggers, bone-white runners. Gold only where the eye should stop.
  // 0.51: the coat is off for now so his animation reads. Suit sleeves rolled up to mid-forearm (roll: where the sleeve stops, m from the
  // middle in the made-in T pose), gloves cut down to short wrist cuffs (short: keep only beyond this), duty belt, drop-leg holster on the right thigh.
  // THE RUNNER v2 (Khaya's sheets of 23 Dec, 03:15): broad and solid, crown dreads over a razor-lined fade, short black suede jacket worn open, plain sleeves,
  // deep fur mane, crimson scarf and cape, thigh holster and back rack. shades.eyes = how high the drawn eyes sit from the glasses' first guess (m)
  hero: { body: 'runner', gloves: '#2a292b', fingerless: true, cape: { outer: '#84464a', inner: '#572b2f' }, shades: { w: .053, h: .028, square: 5, bridge: .015, rim: .0042, eyes: .0065 }, wears: {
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
  // HALCYON: sealed, matte, identical. Black plates on a black suit, one bone-white face, amber where it's awake.
  halcyon: { gloves: '#25262a', skin: '#25262a', wears: {
    head: { item: 'helmet', base: '#1f2026', second: '#bdb9ac', third: '#ff5a36', trim: '#b8452e', glow: ['third'] },
    top: { item: 'suit', base: '#202127', trim: '#ff5a36', glow: ['trim'] },
    outer: { item: 'cuirass', base: '#26272d', third: '#ff5a36', trim: '#bdb9ac', glow: ['third'] },
    waist: { item: 'belt', base: '#26272b', second: '#202127', third: '#8a6a34' },
    legs: { item: 'trousers', base: '#23242a', trim: '#2a2b30' },
    thighR: { item: 'drop', base: '#26272b', second: '#202127', third: '#8a6a34' },
    arms: { item: 'forearms', base: '#26272d', second: '#2c2d31' },
    feet: { item: 'shoes', base: '#202127', second: '#26272c', third: '#26272d', trim: '#ff5a36', glow: ['trim'] },
  } },
};
// what he wore from 0.51 to 0.97: suit, belt, thigh holster, joggers, bone runners (kept: a look is only data)
export const OLD_LOOKS = {
  // 0.99 THE RUNNER as approved (Drive: 'The Runner - APPROVED design sheet'): black suede coat, pale fur, crimson scarf and cape, brown leather,
  // grey trousers, bandage wraps, black boots. cape = the moving cloth (world/cape.js runnerCape). face = the painted beard (style/toon.js FADE)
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
  hero: { gloves: '#2a2a31', fingerless: true, scarf: false, wears: {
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
// 0.73 THE HOLLOW CHOIR: a bone mask with no mouth, a long coat the colour of a bruise with a violet lining, gold where it is sewn, violet light
// in the lines. No guns, no armour: they don't need it (game/choir.js)
LOOKS.choir = { gloves: '#1c1822', skin: '#1c1822', scale: 1.04, noFrame: true, wears: {
  head: { item: 'helmet', base: '#d9d2c3', second: '#2a2233', third: '#9b6bff', trim: '#c79a45', glow: ['third'] },
  top: { item: 'suit', base: '#17141c', trim: '#9b6bff', glow: ['trim'] },
  outer: { item: 'coat', base: '#2b2134', second: '#5b2aa8', trim: '#c79a45' },
  waist: { item: 'cinch', base: '#1d1922', second: '#2b2134', third: '#c79a45' },
  legs: { item: 'trousers', base: '#1a171f', trim: '#2b2134' },
  arms: { item: 'forearms', base: '#2b2134', second: '#c79a45' },
  feet: { item: 'shoes', base: '#1a171f', second: '#211c27', third: '#2b2134', trim: '#9b6bff', glow: ['trim'] },
} };
// 0.75 THE FIRST VOICE, who leads the Choir: the only one in bone white, gold where the others have violet, a violet light in the mask
LOOKS.voice = { ...LOOKS.choir, scale: 1.0, wears: { ...LOOKS.choir.wears,
  head: { item: 'helmet', base: '#efe6d2', second: '#2a2233', third: '#c9b3ff', trim: '#e2b85a', glow: ['third'] },
  outer: { item: 'coat', base: '#e9e1cf', second: '#5b2aa8', trim: '#e2b85a' },
  shoulders: { item: 'pauldrons', base: '#efe6d2', second: '#5b2aa8', trim: '#e2b85a' } } };
LOOKS.hollow = { ...LOOKS.choir, scale: 1.1, wears: { ...LOOKS.choir.wears, shoulders: { item: 'pauldrons', base: '#d9d2c3', second: '#2b2134', trim: '#9b6bff' }, skirt: { item: 'kama', base: '#2b2134', second: '#5b2aa8', trim: '#c79a45' } } };
// the HEAVY: the same soldier in full plate, a head taller (Enemy, character.js)
LOOKS.heavy = { ...LOOKS.halcyon, scale: 1.12, wears: { ...LOOKS.halcyon.wears,
  skirt: { item: 'kama', base: '#3d3f47', second: '#8a3a2a', trim: '#8a6a34' },
  shoulders: { item: 'pauldrons', base: '#26272d', second: '#23242a', trim: '#bdb9ac' },
  shins: { item: 'greaves', base: '#26272d', second: '#bdb9ac' },
  thighL: { item: 'thighstrap', base: '#26272b', second: '#202127', third: '#8a6a34' } } };
