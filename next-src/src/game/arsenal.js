// THE ARSENAL (0.71): what each gun does and what you can put on it. The rule every good gunsmith follows (Call of Duty's most of all): every
// part gives something and takes something, so there is no best gun, only yours. The numbers here are the whole balance: change them freely.
//
//   dmg       per shot, close; falls to `far` past range[1] (straight line between range[0] and range[1], metres)
//   head      a head shot is dmg x this
//   rate      seconds between shots.   mag: shots in a cell.   reload: seconds [charge left, empty] (times D.reload in world/gun.js)
//   hip/run   how loose it is from the hip, standing / running (radians).  ads: seconds to the sights.  move: walking speed with it (x)
//   kick      [up, side] per shot (radians).  climb: how much the kick grows over a long burst.  back: how hard it hits his shoulder
//   zoom      how much of the view is left when aiming (1 = all of it)
export const WEAPONS = {
  pistol: { name: 'ONE WORD', word: 'rilu', kind: 'PISTOL', about: 'Quick to the hand. One shot to the head ends it.',
    dmg: 25, far: 15, range: [18, 45], head: 4, rate: .14, mag: 15, reload: [1.25, 1.6], hip: .006, run: .05, ads: .07, move: 1, kick: [.018, .008], climb: .25, back: 2.2, zoom: .74, sound: 'shot',
    slots: { sight: ['irons', 'holo'], muzzle: ['std', 'brake', 'sup'], cell: ['cell', 'long', 'quick'] } },
  rifle: { name: 'YARI', word: 'yari', kind: 'ASSAULT RIFLE', about: 'Fire, held. Steady at any distance you can see a face.',
    dmg: 21, far: 15, range: [34, 80], head: 1.9, rate: .094, mag: 30, reload: [1.55, 2.15], hip: .013, run: .07, ads: .10, move: .94, kick: [.0095, .0055], climb: .9, back: 1.5, zoom: .70, sound: 'rifle',
    slots: { sight: ['irons', 'holo', 'scope'], muzzle: ['claws', 'brake', 'sup'], grip: ['none', 'gripV', 'gripA'], cell: ['cell', 'long', 'quick'], stock: ['stock', 'light'] } },
};
// x: multiply. mag: add shots. quiet: enemies hear it from this share of the distance
export const PARTS = {
  irons:  { slot: 'sight', name: 'IRON SIGHTS', say: 'Nothing between you and it.', x: {} },
  holo:   { slot: 'sight', name: 'HALO GLASS', say: 'A ring of light. Clear and quick.', x: { zoom: .96, ads: 1.08 } },
  scope:  { slot: 'sight', name: 'FAR EYE', say: 'See further. Slower to raise.', x: { zoom: .58, ads: 1.35, kick: .92 } },
  std:    { slot: 'muzzle', name: 'BARE', say: 'As it was made.', x: {} },
  claws:  { slot: 'muzzle', name: 'CLAWS', say: 'As it was made.', x: {} },
  brake:  { slot: 'muzzle', name: 'BREAKER', say: 'Holds the kick down. Loose from the hip.', x: { kick: .74, climb: .75, hip: 1.18 } },
  sup:    { slot: 'muzzle', name: 'HUSH', say: 'They hear you late. Hits softer far away.', x: { quiet: .35, range: .8, ads: 1.08 } },
  none:   { slot: 'grip', name: 'NO GRIP', say: 'Light.', x: {} },
  gripV:  { slot: 'grip', name: 'ROOT', say: 'Steady in a long burst. Slower to raise.', x: { climb: .6, side: .7, ads: 1.12 } },
  gripA:  { slot: 'grip', name: 'SLANT', say: 'Quick to the eye. Kicks a little more.', x: { ads: .78, kick: 1.08 } },
  cell:   { slot: 'cell', name: 'CELL', say: 'A full measure of Vanta.', x: {} },
  long:   { slot: 'cell', name: 'DEEP CELL', say: 'Half as much again. Heavy, slow to change.', x: { mag: 1.5, reload: 1.2, move: .97, ads: 1.08 } },
  quick:  { slot: 'cell', name: 'THIN CELL', say: 'Changes in a blink. Holds less.', x: { mag: .74, reload: .72 } },
  stock:  { slot: 'stock', name: 'FULL STOCK', say: 'Your shoulder does the work.', x: {} },
  light:  { slot: 'stock', name: 'BONE STOCK', say: 'Move like it isn\'t there. Kicks more.', x: { move: 1.05, ads: .88, kick: 1.16 } },
};
export const SLOTS = { sight: 'SIGHT', muzzle: 'MUZZLE', grip: 'GRIP', cell: 'CELL', stock: 'STOCK' };
const KEY = 'vz_loadout';
const base = id => Object.fromEntries(Object.entries(WEAPONS[id].slots).map(([s, l]) => [s, l[0]]));
// the numbers of a gun with these parts on it
export function stats(id, parts) {
  const W = WEAPONS[id], m = {}; for (const s in W.slots) for (const [k, v] of Object.entries(PARTS[parts[s]]?.x || {})) m[k] = (m[k] ?? 1) * v;
  const x = k => m[k] ?? 1;
  return { ...W, id, mag: Math.round(W.mag * x('mag')), reload: W.reload.map(r => r * x('reload')), hip: W.hip * x('hip'), run: W.run * x('hip'), ads: W.ads * x('ads'), move: W.move * x('move'), kick: [W.kick[0] * x('kick'), W.kick[1] * x('kick') * x('side')], climb: W.climb * x('climb'), back: W.back * (.5 + .5 * x('kick')),
    zoom: W.zoom * x('zoom'), range: W.range.map(r => r * x('range')), quiet: x('quiet') };
}
// 0..1 bars for the gunsmith page, all four the same scale for every gun
export function bars(s) { const c = v => Math.max(.04, Math.min(1, v)); return { POWER: c(s.dmg / s.rate / 260), RANGE: c(s.range[1] / 95), CONTROL: c(1.12 - s.kick[0] * (1 + s.climb) * 40), HANDLING: c(1.25 - s.ads * 6), MOVE: c((s.move - .85) / .2), RELOAD: c(1.28 - s.reload[1] / 2.8), SHOTS: c(s.mag / 45) }; }
export function makeArsenal() {
  let L = { cur: 'rifle', pistol: base('pistol'), rifle: base('rifle') };
  try { const s = JSON.parse(localStorage[KEY] || 'null'); if (s) { for (const id in WEAPONS) for (const slot in WEAPONS[id].slots) if (WEAPONS[id].slots[slot].includes(s[id]?.[slot])) L[id][slot] = s[id][slot]; if (WEAPONS[s.cur]) L.cur = s.cur; } } catch (e) { }
  { const q = new URLSearchParams(location.search).get('gun'); if (WEAPONS[q]) L.cur = q; }   // (?gun=pistol: start with it; the older tests are written for the pistol)
  const cache = {}, ammo = {}, A = {
    get cur() { return L.cur; }, get parts() { return L[L.cur]; }, partsOf: id => L[id], ammo,
    stats: (id = L.cur) => cache[id] ??= stats(id, L[id]),
    set(id, slot, part) { if (!WEAPONS[id].slots[slot]?.includes(part)) return; L[id][slot] = part; delete cache[id]; ammo[id] = Math.min(ammo[id] ?? 0, A.stats(id).mag); A.onChange?.(id); save(); },
    use(id) { if (WEAPONS[id]) { L.cur = id; save(); } }, other: () => L.cur === 'rifle' ? 'pistol' : 'rifle' };
  const save = () => { try { localStorage[KEY] = JSON.stringify(L); } catch (e) { } };
  for (const id in WEAPONS) ammo[id] = A.stats(id).mag;
  return A;
}
