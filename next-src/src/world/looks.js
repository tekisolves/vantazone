import { HEROES, HERO } from './heroes.js';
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
  // the start of the story (tools/cloth/runner2_start.py)
  r2s_tee:    { slot: 'top',       layer: 3, name: 'Whole black tee', zones: ['base', 'second', 'third'], solid: true },
  r2s_satchel:{ slot: 'bag',       layer: 5, name: "Courier's satchel", zones: ['base', 'second', 'third'], solid: true },
  // v3's first round (kept, never erased): hero=v3a
  r3a_crop:    { slot: 'hair',      layer: 8, name: 'First v3: Short cut', loose: true },
  r3a_hoodie:  { slot: 'top',       layer: 3, name: 'First v3: Black hoodie', zones: ['base', 'second', 'third'] },
  r3a_hood:    { slot: 'hood',      layer: 7.5, name: 'First v3: Hood, down', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r3a_hoodup:  { slot: 'hood',      layer: 7.5, name: 'First v3: Hood, up', zones: ['base', 'second'], solid: true, loose: true },
  r3a_jacket:  { slot: 'outer',     layer: 4, name: 'First v3: Short blue jacket', zones: ['base', 'second', 'third'], solid: true },
  r3a_zip:     { slot: 'zip',       layer: 4.2, name: 'First v3: Jacket zip', zones: ['base'], solid: true, loose: true },
  r3a_gear:    { slot: 'waist',     layer: 5, name: 'First v3: Belt, strap and gadgets', zones: ['base', 'second', 'third'], solid: true, loose: true, gear: { carry: 3 } },
  r3a_lights:  { slot: 'lights',    layer: 5.5, name: 'First v3: Gadget lights', zones: ['third'], solid: true, loose: true },
  r3a_trainers:{ slot: 'feet',      layer: 3, name: 'First v3: Low black trainers', zones: ['base', 'second', 'third'], solid: true },
  r3a_sole:    { slot: 'sole',      layer: 3, name: 'First v3: Light under the sole', zones: ['third'], solid: true, loose: true },
  r3a_ear:     { slot: 'ear',       layer: 8, name: 'First v3: Black earrings', zones: ['base'], solid: true, loose: true },
  // THE RUNNER v4 (tools/cloth/runner4_kit.py): all black and loose, crimson wraps, one thread of Vanta. `lines` is the thread (it flows and brightens: style/toon.js FLOW)
  r4_crop:    { slot: 'hair',      layer: 8, name: 'Short cut', loose: true },
  r4_ear:     { slot: 'ear',       layer: 8, name: 'Black earrings', zones: ['base'], solid: true, loose: true },
  r4_hoodie:  { slot: 'top',       layer: 3, name: 'Baggy black hoodie', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r4_hood:    { slot: 'hood',      layer: 7.5, name: 'Hood, down', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r4_hoodup:  { slot: 'hood',      layer: 7.5, name: 'Hood, up', zones: ['base', 'second'], solid: true, loose: true },
  r4_trousers:{ slot: 'legs',      layer: 2, name: 'Baggy black trousers', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r4_wraps:   { slot: 'shins',     layer: 3.5, name: 'Crimson velvet wraps', zones: ['base', 'second'], solid: true, loose: true },
  r4_shoes:   { slot: 'feet',      layer: 3, name: 'Black high tops', zones: ['base', 'second', 'third'], solid: true },
  r4_gloves:  { slot: 'hands',     layer: 3, name: 'White gloves', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r4_holster: { slot: 'thighR',    layer: 5, name: 'Hip holster', zones: ['base', 'second', 'third'], solid: true, loose: true, gear: { holds: 'sidearm' } },
  r4_gear:    { slot: 'waist',     layer: 5, name: 'Belt, strap and gadgets', zones: ['base', 'second', 'third'], solid: true, loose: true, gear: { carry: 3 } },
  r4_lights:  { slot: 'lights',    layer: 5.5, name: 'Gadget lights', zones: ['third'], solid: true, loose: true },
  r4_satchel: { slot: 'bag',       layer: 5.2, name: "Runner's satchel", zones: ['base', 'second', 'third'], solid: true, loose: true },
  r4_lines:   { slot: 'lines',     layer: 5.6, name: 'Thread of Vanta', zones: ['third'], solid: true, loose: true },
  // THE RUNNER v3 (tools/cloth/runner3_kit.py). hoodup takes the hood's slot: wear one or the other
  r3_crop:    { slot: 'hair',      layer: 8, name: 'Short cut', loose: true },
  r3_hoodie:  { slot: 'top',       layer: 3, name: 'Black hoodie', zones: ['base', 'second', 'third'] },
  r3_hood:    { slot: 'hood',      layer: 7.5, name: 'Hood, down', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r3_hoodup:  { slot: 'hood',      layer: 7.5, name: 'Hood, up', zones: ['base', 'second'], solid: true, loose: true },
  r3_jacket:  { slot: 'outer',     layer: 4, name: 'Short blue jacket', zones: ['base', 'second', 'third'], solid: true },
  r3_trousers:{ slot: 'legs',      layer: 2, name: 'Wide technical trousers', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r3_fur:     { slot: 'collar',    layer: 6, name: 'Shearling collar', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r3_gloves:  { slot: 'hands',     layer: 3, name: 'White gloves', zones: ['base', 'second', 'third'], solid: true, loose: true },
  r3_holster: { slot: 'thighR',    layer: 5, name: 'Hip holster', zones: ['base', 'second', 'third'], solid: true, loose: true, gear: { holds: 'sidearm' } },
  r3_zip:     { slot: 'zip',       layer: 4.2, name: 'Jacket zip', zones: ['base'], solid: true, loose: true },
  r3_gear:    { slot: 'waist',     layer: 5, name: 'Belt, strap and gadgets', zones: ['base', 'second', 'third'], solid: true, loose: true, gear: { carry: 3 } },
  r3_lights:  { slot: 'lights',    layer: 5.5, name: 'Gadget lights', zones: ['third'], solid: true, loose: true },
  r3_trainers:{ slot: 'feet',      layer: 3, name: 'Low black trainers', zones: ['base', 'second', 'third'], solid: true },
  r3_sole:    { slot: 'sole',      layer: 3, name: 'Light under the sole', zones: ['third'], solid: true, loose: true },
  r3_ear:     { slot: 'ear',       layer: 8, name: 'Black earrings', zones: ['base'], solid: true, loose: true },
  focus:      { slot: 'wristL',    layer: 4, name: 'Focus cuff', zones: ['base', 'third', 'trim'], gear: { focus: true } },   // the casting hand (game/magic.js)
  gloves:     { slot: 'hands',     layer: 3, name: 'Folded gloves', zones: ['base'] },                                // 0.44: the cuffs. The hands themselves take `gloves` (a colour) on the look
};

// colours are what you see in full light
export const LOOKS = {
  // THE HERO: every version of him is kept in heroes.js, and this is the one being worn now
  hero: HEROES[HERO],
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
