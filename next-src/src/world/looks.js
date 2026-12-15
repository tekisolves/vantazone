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
  tee:        { slot: 'top',       layer: 2, name: 'Fitted tee', zones: ['base', 'trim'] },
  vest:       { slot: 'outer',     layer: 5, name: 'Eclipse vest', zones: ['base', 'second', 'trim'] },            // second = its lining
  cuirass:    { slot: 'outer',     layer: 5, name: 'Chest armour', zones: ['base', 'third', 'trim'], gear: { armour: 50 } },
  pauldrons:  { slot: 'shoulders', layer: 6, name: 'Shoulder plates', zones: ['base', 'second', 'trim'], gear: { armour: 15 } },
  belt:       { slot: 'waist',     layer: 4, name: 'Duty belt', zones: ['base', 'second', 'third'], gear: { carry: 2 } },
  sash:       { slot: 'waist',     layer: 4, name: 'Wound sash', zones: ['base'] },
  hip:        { slot: 'hip',       layer: 6, name: 'Hip holster', zones: ['base', 'second'], gear: { holds: 'sidearm' } },
  trousers:   { slot: 'legs',      layer: 1, name: 'Cargo joggers', zones: ['base', 'trim'] },
  drop:       { slot: 'thighR',    layer: 3, name: 'Drop-leg holster', zones: ['base', 'second', 'third'], gear: { holds: 'sidearm' } },
  thighstrap: { slot: 'thighL',    layer: 3, name: 'Thigh pouch', zones: ['base', 'second', 'third'], gear: { carry: 1 } },
  greaves:    { slot: 'shins',     layer: 3, name: 'Knee and shin plates', zones: ['base', 'second'], gear: { armour: 15 } },
  wraps:      { slot: 'shins',     layer: 1, name: 'Shin wraps', zones: ['base'] },
  shoes:      { slot: 'feet',      layer: 2, name: 'High-tops', zones: ['base', 'second', 'trim'] },                // second = the sole
  forearms:   { slot: 'arms',      layer: 3, name: 'Forearm plates', zones: ['base', 'second'], gear: { armour: 10 } },
  focus:      { slot: 'wristL',    layer: 3, name: 'Focus cuff', zones: ['base', 'third', 'trim'], gear: { focus: true } },   // the casting hand (game/magic.js)
  wristwrap:  { slot: 'wristL',    layer: 3, name: 'Forearm wrap', zones: ['base'] },
  bracer:     { slot: 'wristR',    layer: 3, name: 'Leather cuff', zones: ['base', 'second'] },
};

// colours are what you see in full light
export const LOOKS = {
  // THE HERO: one sleek layer, one loose one. A second skin with thin lines of Signal light, a crimson vest open over it, slim
  // joggers, white high-tops. Gold only where the eye should stop.
  hero: { wears: {
    hair: { item: 'dreads' },
    top: { item: 'suit', base: '#3d3a3a', trim: '#8ff5e4', glow: ['trim'] },
    outer: { item: 'vest', base: '#93303a', second: '#26242a', trim: '#c9b48a' },
    waist: { item: 'belt', base: '#2c2a2c', second: '#3a3636', third: '#c79a45' },
    legs: { item: 'trousers', base: '#4a4745', trim: '#97928a' },
    thighR: { item: 'drop', base: '#2c2a2c', second: '#3d3531', third: '#c79a45' },
    feet: { item: 'shoes', base: '#bdb4a4', second: '#cbc3b4', trim: '#3a3a3e' },
    wristL: { item: 'focus', base: '#2c2a2e', third: '#8ff5e4', trim: '#c79a45', glow: ['third'] },
    wristR: { item: 'bracer', base: '#5a3d2b', second: '#c79a45' },
  } },
  // HALCYON: sealed, matte, identical. Black plates on a black suit, one bone-white face, amber where it's awake.
  halcyon: { gloves: '#25262a', skin: '#25262a', wears: {
    head: { item: 'helmet', base: '#4b4d52', second: '#bdb9ac', third: '#ffb437', trim: '#b8452e', glow: ['third'] },
    top: { item: 'suit', base: '#34353a', trim: '#ffb437', glow: ['trim'] },
    outer: { item: 'cuirass', base: '#505257', third: '#ffb437', trim: '#bdb9ac', glow: ['third'] },
    waist: { item: 'belt', base: '#26272b', second: '#33353a', third: '#8a6a34' },
    legs: { item: 'trousers', base: '#3b3c41', trim: '#2a2b30' },
    thighR: { item: 'drop', base: '#26272b', second: '#33353a', third: '#8a6a34' },
    arms: { item: 'forearms', base: '#505257', second: '#2c2d31' },
    feet: { item: 'shoes', base: '#33353a', second: '#1f2024', trim: '#4b4e55' },
  } },
};
// the HEAVY: the same soldier in full plate, a head taller (Enemy, character.js)
LOOKS.heavy = { ...LOOKS.halcyon, scale: 1.12, wears: { ...LOOKS.halcyon.wears,
  shoulders: { item: 'pauldrons', base: '#505257', second: '#3b3c41', trim: '#bdb9ac' },
  shins: { item: 'greaves', base: '#505257', second: '#bdb9ac' },
  thighL: { item: 'thighstrap', base: '#26272b', second: '#33353a', third: '#8a6a34' } } };
