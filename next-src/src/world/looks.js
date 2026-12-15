// LOOKS (0.42): everything anyone can wear, and who wears what. Plain data on purpose: a future "change your outfit" screen
// only has to read ITEMS and write a look like the ones below.
//
// SLOT   where on the body. One item per slot.
// layer  what lies over what. A higher layer shades the one below it and hides what it covers (wardrobe.js works that out
//        for ANY combination, so a new item never needs a special fix for every other item).
// zones  which colours an item has: base, second, third, and trim (piping, stripes). pattern 0..1 = how strongly the woven
//        pattern shows through it.
// New item = model it in tools/cloth, give it a line here, done.
export const ITEMS = {
  dreads:     { slot: 'hair',   layer: 7, name: 'Faded dreads' },
  hood:       { slot: 'head',   layer: 8, name: 'HALCYON hood and mask', zones: ['base', 'second', 'third'] },
  tee:        { slot: 'top',    layer: 2, name: 'Boxy tee', zones: ['base', 'trim'] },
  jacket:     { slot: 'top',    layer: 2, name: 'Field jacket', zones: ['base', 'trim'] },
  vest:       { slot: 'outer',  layer: 5, name: 'Eclipse vest', zones: ['base', 'second', 'trim'] },            // second = its lining
  harness:    { slot: 'outer',  layer: 5, name: 'Chest harness', zones: ['base', 'second', 'third'] },
  sash:       { slot: 'waist',  layer: 4, name: 'Wound sash', zones: ['base'] },
  belt:       { slot: 'waist',  layer: 4, name: 'Duty belt', zones: ['base', 'second', 'third'] },
  trousers:   { slot: 'legs',   layer: 1, name: 'Gathered trousers', zones: ['base', 'trim'] },
  thighstrap: { slot: 'thigh',  layer: 3, name: 'Thigh pouch', zones: ['base', 'second', 'third'] },
  pads:       { slot: 'knees',  layer: 3, name: 'Knee pads', zones: ['base', 'second'] },
  wraps:      { slot: 'shins',  layer: 1, name: 'Shin wraps', zones: ['base'] },
  gaiters:    { slot: 'shins',  layer: 2, name: 'Gaiters', zones: ['base', 'second'] },
  shoes:      { slot: 'feet',   layer: 2, name: 'High-tops', zones: ['base', 'second', 'trim'] },                // second = the sole
  wristwrap:  { slot: 'wristL', layer: 1, name: 'Forearm wrap', zones: ['base'] },
  bracer:     { slot: 'wristR', layer: 1, name: 'Leather cuff', zones: ['base', 'second'] },
};

// colours are what you see in full light
export const LOOKS = {
  // THE HERO: warm, worn, layered by hand. One loud colour (crimson) framed by near-black, gold where the eye should stop,
  // bone-white wraps so the moving parts (shins, forearm) read from far away. Nothing is symmetrical on purpose.
  hero: { wears: {
    hair: { item: 'dreads' },
    top: { item: 'tee', base: '#8e2f38', trim: '#5f1f2a' },
    outer: { item: 'vest', base: '#2d2829', second: '#a87b34', trim: '#c79a45', pattern: .5 },
    waist: { item: 'sash', base: '#c08a35', pattern: .35 },
    legs: { item: 'trousers', base: '#4c4d42', trim: '#2f3029' },
    thigh: { item: 'thighstrap', base: '#5a3d2b', second: '#6d4a33', third: '#c79a45' },
    shins: { item: 'wraps', base: '#b8ad97' },
    feet: { item: 'shoes', base: '#3a3232', second: '#c4b9a4', trim: '#b8ad97' },
    wristL: { item: 'wristwrap', base: '#b8ad97' },
    wristR: { item: 'bracer', base: '#5a3d2b', second: '#c79a45' },
  } },
  // HALCYON: issued, not chosen. Cold slate, buckled tight, symmetrical, no skin anywhere; only the visor and the buckles glow amber.
  halcyon: { gloves: '#2c2d31', skin: '#2c2d31', wears: {
    head: { item: 'hood', base: '#4b4f56', second: '#bfc4c5', third: '#ffb020' },
    top: { item: 'jacket', base: '#8b9096', trim: '#c6caca' },
    outer: { item: 'harness', base: '#2c2d31', second: '#43464c', third: '#e0962a' },
    waist: { item: 'belt', base: '#2c2d31', second: '#43464c', third: '#e0962a' },
    legs: { item: 'trousers', base: '#4e5259', trim: '#33363b' },
    knees: { item: 'pads', base: '#a6abae', second: '#2c2d31' },
    shins: { item: 'gaiters', base: '#6a6e74', second: '#2c2d31' },
    feet: { item: 'shoes', base: '#33353a', second: '#1b1c1f', trim: '#4b4f56' },
  } },
};
