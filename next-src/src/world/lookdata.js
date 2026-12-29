// HIS LOOK AS PLAIN DATA (0.122): what can be changed, the ready-made looks, and how a look is saved. No 3D in here, so the front door (front/) can use the very same lists as the game.
export const KEY = 'vz_look';
// order = head to toe. off: can he go without it? own = its own colour, so "as made" can be shown in the menu
export const GARMENTS = {
  skin:     { say: 'Skin', own: '#94674f', tone: true },
  hair:     { say: 'Locs', own: '#1d1a1a' },
  shades:   { say: 'Glasses', own: '#1c1c1e', off: true, start: false },
  scarf:    { say: 'Scarf', own: '#6e1622', off: true },
  warmer:   { say: 'Neck and front', own: '#5d141d' },
  jacket:   { say: 'Jacket', own: '#222223' },
  crest:    { say: 'Chest mark', own: '#c9c4ba', off: true, dye: false },
  gloves:   { say: 'Gloves', own: '#b7b5b2' },
  gear:     { say: 'Straps and gadgets', own: '#2d2f33', off: true },
  trousers: { say: 'Trousers', own: '#1b1b1c' },
  wraps:    { say: 'Shin wraps', own: '#490c15', off: true },
  boots:    { say: 'Boots', own: '#161617' },
  vanta:    { say: 'Vanta', own: '#1fc8ff' },
};
export const PRESETS = {
  runner: { say: 'The Runner', note: 'As he was drawn. Black, crimson, one blue thread.', dye: {} },
  bone:   { say: 'Bone Courier', note: 'Pale cloth, dark leather. He used to deliver letters.', dye: { jacket: '#b9b0a0', trousers: '#4a4640', warmer: '#7c4a2c', scarf: '#7c4a2c', wraps: '#8a7f6c', gloves: '#3a2c22', boots: '#3a2c22', gear: '#4a3a2c' } },
  tide:   { say: 'Low Tide', note: 'The colours of the sea wall at seven in the morning.', dye: { jacket: '#2f4a55', trousers: '#252d36', warmer: '#b7a98c', scarf: '#b7a98c', wraps: '#4f7078', boots: '#20262c', gear: '#38434c' } },
  ember:  { say: 'Ember', note: 'For people who read the fire spells first.', dye: { jacket: '#5a2016', trousers: '#231c1c', warmer: '#d9772e', scarf: '#d9772e', wraps: '#8c2f1a', boots: '#1c1616', vanta: '#ff7a36' } },
  moss:   { say: 'Garden Wall', note: 'Quiet greens. Hard to see against ivy.', dye: { jacket: '#3d4a34', trousers: '#2b2a22', warmer: '#8c8458', scarf: '#8c8458', wraps: '#5a6340', boots: '#29231b', gear: '#4a4030', vanta: '#7dffb0' } },
  night:  { say: 'Night Work', note: 'Nothing that catches the light. No scarf, no straps.', dye: { jacket: '#1b2030', trousers: '#12141c', warmer: '#1f2434', wraps: '#1f2434', boots: '#101116', vanta: '#8f7dff' }, off: ['scarf', 'gear'] },
  choir:  { say: 'Hollow Cloth', note: 'Taken from someone who no longer needed it.', dye: { jacket: '#40304e', trousers: '#1d1826', warmer: '#c79a45', scarf: '#54306e', wraps: '#54306e', boots: '#1a1620', gear: '#6b5530', vanta: '#b48bff' } },
  halo:   { say: 'Gold Thread', note: 'White and gold. Wear it when you have earned it.', dye: { jacket: '#d6cfc2', trousers: '#b8b0a2', warmer: '#c79a45', scarf: '#c79a45', wraps: '#c79a45', boots: '#6e5a38', gear: '#8a7040', vanta: '#ffd36a' } },
};
const HEX = /^#[0-9a-f]{6}$/i;
// anything can be in storage (an old version, another person's code): only what we know comes out
export function clean(l) { const o = { preset: 'runner', dye: {}, off: [], shades: false }; if (!l || typeof l !== 'object') return o; if (Object.hasOwn(PRESETS, l.preset)) o.preset = l.preset; for (const k in l.dye || {}) if (Object.hasOwn(GARMENTS, k) && HEX.test(l.dye[k])) o.dye[k] = l.dye[k]; if (Array.isArray(l.off)) o.off = l.off.filter(k => Object.hasOwn(GARMENTS, k) && GARMENTS[k].off); o.shades = !!l.shades; return o; }
export function readLook() { try { return clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return clean(null); } }
export const saveLook = l => { try { localStorage.setItem(KEY, JSON.stringify(clean(l))); } catch (e) {} };

