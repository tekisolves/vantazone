// HIS LOOK, HEAD TO TOE (0.122). What you choose in the menu (vz_look) is what he wears in every mode.
//   the lists (garments, ready-made looks) are in world/lookdata.js; tools/runner5/garments.py found which triangles belong to which garment
//   makeCustom he is one skinned mesh, so nothing new is drawn: every vertex carries the dye of its garment, and a piece that is off is left out of the index list
// Dye keeps the cloth: the picture's folds, stitches and wear stay, only the colour under them changes.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PAINT } from '../style/painted.js';

import { GARMENTS, PRESETS, clean, readLook } from './lookdata.js';
export { GARMENTS, PRESETS, clean, readLook, saveLook, KEY } from './lookdata.js';

const lin = h => Color3.FromHexString(h).toLinearSpace(), lum = c => c.r * .3 + c.g * .59 + c.b * .11;
// dye as four numbers for the shader: the wanted colour divided by how light the cloth's own picture is. a: 1 + how light the cloth is = dyed, 2 = skin tone (keeps the painting's reds and shadows), 0 = as made
const mixFor = (g, hex) => { if (!hex || hex.toLowerCase() === GARMENTS[g].own) return [0, 0, 0, 0]; const c = lin(hex), o = lin(GARMENTS[g].own); if (g === 'skin') return [c.r / o.r, c.g / o.g, c.b / o.b, 2]; const l = Math.max(.004, lum(o)); return [c.r / l, c.g / l, c.b / l, 1 + Math.min(.45, l)]; };

// ch.whole = { outfit, head, locs, scarf, crest, shades ... } (world/wholebody.js); mats = its materials; map = garments.json. locked = what the story has not given him yet
export function makeCustom(ch, mats, map, locked = []) {
  const W = ch.whole, all = Array.from(W.outfit.getIndices()), n = W.outfit.getTotalVertices(), of = new Array(n), data = new Float32Array(n * 4), NAMES = Object.keys(map);
  for (const g of NAMES) for (const [a, c] of map[g].runs) for (let i = a; i < a + c; i++) of[all[i]] = g;
  W.outfit.setVerticesData('dye', data, true, 4); let last = null, cut = '';
  function set(look = readLook()) {
    last = look = clean(look); const dye = { ...PRESETS[look.preset].dye, ...look.dye }, off = new Set([...look.off, ...locked]);
    const T = {}; for (const g of NAMES) T[g] = g === 'skin' ? mixFor('skin', dye.skin) : g === 'lining' ? [0, 0, 0, 0] : GARMENTS[g] ? mixFor(g, dye[g]) : [0, 0, 0, 0];
    for (let i = 0; i < n; i++) { const t = T[of[i]] || T.gear; data[i * 4] = t[0]; data[i * 4 + 1] = t[1]; data[i * 4 + 2] = t[2]; data[i * 4 + 3] = t[3]; } W.outfit.updateVerticesData('dye', data);
    // his own hands show between the gloves' fingers: the shader finds skin by colour there, so a glove dye also needs the skin tone
    mats.outfit.vzSkin = mats.head.vzDye = mixFor('skin', dye.skin); mats.locs.vzDye = mixFor('hair', dye.hair); mats.scarf.vzDye = mats.cape.vzDye = mixFor('scarf', dye.scarf);
    const key = NAMES.filter(g => off.has(g)).join(); if (key !== cut) { cut = key; const keep = []; for (const g of NAMES) if (!off.has(g)) for (const [a, c] of map[g].runs) for (let i = a; i < a + c; i++) keep.push(all[i]); W.outfit.setIndices(keep); }
    W.scarfOn?.(!off.has('scarf')); W.crest?.setEnabled(!off.has('crest')); W.shadesOn(!!look.shades);
    const v = lin(dye.vanta || GARMENTS.vanta.own), m = Math.max(v.r, v.g, v.b); PAINT.vantaLow.set(v.r / m * 1.45 + .02, v.g / m * .75, v.b / m * 1.5); if (!dye.vanta) PAINT.vantaLow.set(.05, .42, 1.55);
    PAINT.vantaHigh.set(.55 + v.r / m * 1.2, .7 + v.g / m * .8, .55 + v.b / m * 1.35); if (!dye.vanta) PAINT.vantaHigh.set(.55, 1.1, 1.9);
  }
  set(); W.custom = { set, get look() { return last; }, get off() { return cut.split(','); }, locked }; return W.custom;
}
