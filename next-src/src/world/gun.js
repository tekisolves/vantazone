// THE GUNS (0.40, rebuilt 0.71): models, moving parts, the Vanta in them, how they sit in his hands, and how a reload goes.
//
// The guns are OUR OWN models, built and painted by tools/gun/ (guns.py, paint.py; see its README). Everything there is in the RIGHT HAND's
// own space, because the grip was shaped around his real hand mesh and the trigger was put where his trigger finger already bends. So a gun
// needs no position or rotation here: it's parented to the hand as it is. In hand space: x = right, y = along the barrel, z = up (metres).
//
// A gun is a set of GROUPS (one mesh each): the frame, the slide or bolt, the cell, the heat fins, and every sight, muzzle, stock and grip
// it can wear. `setParts({ sight: 'holo', ... })` shows the ones you chose (the loadout, game/arsenal.js).
// THE CELL is a glass cartridge of Vanta. It empties as you fire and burns hotter: teal, gold, white. When it is spent it comes out steaming.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { loadOnce, pic, packs } from '../style/packs.js';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/loaders/glTF';
import { gunPaint } from '../style/gunpaint.js';
import { ink } from '../style/toon.js';

const V = (x, y, z) => new Vector3(x, y, z), n = (x, y, z) => new Vector3(x, y, z).normalize();
// ---- the two guns: every number a hand, an eye or a moving part needs. sights: the point that goes on the eye line. support: where the LEFT
// hand goes: wrist position, finger direction, thumb side (pistol: solved by tools/gun/support_hand.py; rifle: palm up under the handguard)
export const GUNS = {
  pistol: {
    file: 'pistol', long: false, muzzle: [-.032, .24, .0905], trigger: [-.032, .142, .042],
    sights: { irons: V(-.032, .04, .117), holo: V(-.032, .069, .131) },
    support: { pos: V(-.1083, .0068, -.0073), fingers: V(.3473, .7284, -.5906), thumb: V(-.2161, .6750, .7055) },
    slide: { group: 'slide', travel: .026, back: .035, home: .085 },           // 2.6 cm back in 35 ms, home again in 85 ms
    channel: [.05, .25], barrel: [.12, .23], cell: { bottom: -.075, top: -.058, x: [-.101, -.084] },
    grab: { pos: V(-.088, .030, -.142), fingers: n(.62, .50, .60), thumb: n(-.55, .82, -.10) },          // the left hand under the grip, on the cell's foot
    rack: { pos: V(-.128, .020, .052), fingers: n(.74, .22, .64), thumb: n(-.30, .95, .05) },          // over the back of the slide
    cellIn: V(-.018, -.055, -.130), reload: [1.25, 1.6],                                                 // which way the cell slides out (m), seconds: still charged / empty
    muzzles: { std: 0, brake: .045, sup: .105 },
  },
  rifle: {
    file: 'rifle', long: true, muzzle: [-.032, .616, .0905], trigger: [-.032, .142, .042],
    sights: { irons: V(-.032, -.010, .1485), holo: V(-.032, .094, .157), scope: V(-.032, .040, .160) },
    support: { pos: V(-.103, .262, .020), fingers: n(.78, .60, .17), thumb: n(-.60, .78, .12) },
    supports: { gripV: { pos: V(-.098, .300, -.022), fingers: n(.72, .66, -.22), thumb: n(-.30, .02, .95) }, gripA: { pos: V(-.103, .275, -.004), fingers: n(.76, .64, .10), thumb: n(-.62, .70, .36) } },
    slide: { group: 'bolt', travel: .042, back: .030, home: .055 },
    channel: [-.02, .60], barrel: [.27, .56], cell: { bottom: -.062, top: .006 }, cellLong: { bottom: -.098, top: .006 },
    grab: { pos: V(-.092, .175, -.105), fingers: n(.66, .55, .51), thumb: n(-.52, .84, -.14) },
    rack: { pos: V(-.108, .128, -.008), fingers: n(.40, .50, .77), thumb: n(-.52, .80, -.28) },
    cellIn: V(-.012, -.022, -.150), reload: [1.55, 2.15],
    muzzles: { claws: 0, brake: .004, sup: .09 },
  },
};
export const HOLD = { barrel: V(0, 1, 0), up: V(0, 0, 1) };
// which groups each choice shows
const SHOW = { sight: { irons: ['irons'], holo: ['holo'], scope: ['scope'] }, muzzle: { std: [], claws: ['claws'], brake: ['brake'], sup: ['sup'] }, cell: { cell: ['cell'], long: ['cellX'], quick: ['cell'] },
  grip: { none: [], gripV: ['gripV'], gripA: ['gripA'] }, stock: { stock: ['stock'], light: ['stockL'] } };
const ALWAYS = new Set(['frame', 'slide', 'bolt', 'vents']);
// the Vanta's colour as it is spent: Signal teal, Halo gold, then white hot
const COOL = [.44, .95, .87], WARM = [1, .80, .36], HOT = [1, .46, .16];
export function burn(k, out = [0, 0, 0]) { const a = k < .6 ? k / .6 : 1, b = k < .6 ? 0 : (k - .6) / .4; for (let i = 0; i < 3; i++) { const c = COOL[i] + (WARM[i] - COOL[i]) * a * a; out[i] = c + (HOT[i] - c) * b; } return out; }
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, span = (k, a, b) => smooth((k - a) / (b - a));

export async function makeGun(scene, hand, name = 'pistol') {
  const D = GUNS[name], box = await loadOnce('./' + D.file + '.glb', scene); box.addAllToScene();
  const spin = new TransformNode('gunspin', scene); spin.parent = hand; spin.position.set(...D.trigger); spin.scaling.setAll(1 / (hand.scaling?.x || 1));   // (0.126 a bigger hand does not make a bigger gun)
     // the twirl turns this
  const root = new TransformNode('gun', scene); root.parent = spin; root.position.set(-D.trigger[0], -D.trigger[1], -D.trigger[2]);
  const mat = gunPaint(scene, 'gun', pic(D.file, D.file === 'rifle' && packs.small ? 'rifle_s' : null)), part = {}, E = mat.energy;
  for (const m of box.meshes) { if (!m.getTotalVertices || !m.getTotalVertices()) continue;
    m.parent = root; m.position.setAll(0); m.rotationQuaternion = null; m.rotation.setAll(0); m.scaling.setAll(1);
    m.material = mat; m.isPickable = false; m.receiveShadows = true;
    m.renderOutline = !packs.small; m.outlineWidth = .5; m.outlineColor = ink(scene);   // (thinner than his body's: small parts)
    part[m.name.replace(/^gun_/, '').replace(/_primitive\d+$/, '')] = m; }
  box.meshes.find(m => m.name === '__root__')?.dispose(true);
  const muzzle = new TransformNode('muzzle', scene); muzzle.parent = root; muzzle.position.set(...D.muzzle);
  E.heat.y = D.barrel[0]; E.heat.z = D.barrel[1];
  const hold = { ...HOLD, long: D.long, sight: D.sights.irons, support: D.support, grab: D.grab, rack: D.rack }, slide = part[D.slide.group];
  let t = 9, open = 0, pulse = 9, T = 0, cellMesh = part.cell, parts = {}; const col = [0, 0, 0];
  const G = {
    name, root, spin, muzzle, hold, part, mat, def: D, level: 1, heat: 0, reload: null, get parts() { return parts; },
    fire() { t = 0; pulse = 0; G.heat = Math.min(1, G.heat + (D.long ? .045 : .07)); },
    lock(on) { if (open && !on) t = D.slide.back; open = on ? 1 : 0; },          // empty cell: the slide stays open until he has reloaded
    // choose what it wears: { sight, muzzle, cell, grip, stock }
    setParts(p) { parts = { sight: 'irons', muzzle: D.long ? 'claws' : 'std', cell: 'cell', grip: 'none', stock: 'stock', ...p }; const on = new Set(ALWAYS); for (const k in SHOW) for (const g of SHOW[k][parts[k]] || []) on.add(g); if (!D.long) { on.add('slide'); }
      for (const g in part) part[g].setEnabled(on.has(g)); cellMesh = part[parts.cell === 'long' ? 'cellX' : 'cell'];
      hold.sight = D.sights[parts.sight] || D.sights.irons; hold.support = D.supports?.[parts.grip] || D.support; muzzle.position.set(D.muzzle[0], D.muzzle[1] + (D.muzzles[parts.muzzle] || 0), D.muzzle[2]);
      const c = parts.cell === 'long' && D.cellLong ? D.cellLong : D.cell; E.cell.x = c.bottom - (parts.cell === 'long' && !D.long ? .026 : 0); E.cell.y = c.top; return G; },
    cellMesh: () => cellMesh,
    // ---- THE RELOAD (k: 0..1). Charge left: cell out, cell in. Empty: that, then he pulls the bolt and lets it go.
    // out .13 hand on the foot, .20 it slides out, .30 thrown clear (steaming), .52 a fresh one comes up from the belt, .70 it goes home
    reloadAt(k, empty) { const e = empty ? .78 : 1, q = k / e; const out = span(q, .16, .27), back = span(q, .52, .72);
      const r = { k, q, empty, out: q < .33 ? out : 1 - back, held: q >= .13 && q < .33, gone: q >= .33 && q < .46, fresh: q >= .46, home: q >= .72, rack: empty ? span(k, .80, .87) * (1 - span(k, .895, .915)) : 0, rackHand: empty ? span(k, .72, .80) * (1 - span(k, .91, 1)) : 0 }; return r; },
    // where the left hand goes during it, in hand space: [pos, fingers, thumb]
    leftHand(r, o) { const S = hold.support, A = D.grab, B = D.rack, on = span(r.q, 0, .13) * (1 - span(r.q, .76, r.empty ? .84 : 1)), belt = span(r.q, .29, .42) * (1 - span(r.q, .46, .60));
      o.pos.copyFrom(S.pos).scaleInPlace(1 - on).addInPlace(A.pos.scale(on)).addInPlace(D.cellIn.scale(r.out * on * (r.q < .33 ? .85 : 1))); o.pos.addInPlaceFromFloats(-.10 * belt, -.16 * belt, -.16 * belt);
      o.f.copyFrom(S.fingers).scaleInPlace(1 - on).addInPlace(A.fingers.scale(on)); o.t.copyFrom(S.thumb).scaleInPlace(1 - on).addInPlace(A.thumb.scale(on));
      if (r.rackHand > 0) { const w = r.rackHand; Vector3.LerpToRef(o.pos, B.pos.add(new Vector3(0, -D.slide.travel * r.rack, 0)), w, o.pos); Vector3.LerpToRef(o.f, B.fingers, w, o.f); Vector3.LerpToRef(o.t, B.thumb, w, o.t); }
      o.f.normalize(); o.t.normalize(); return o; },
    update(dt) {
      T += dt; t += dt; const S = D.slide, k = t < S.back ? t / S.back : Math.max(0, 1 - (t - S.back) / S.home), e = t < S.back ? 1 - (1 - k) * (1 - k) : k * k * (3 - 2 * k), r = G.reload;
      const hold0 = r?.empty && r.k < .80 || (open && !r) ? 1 : 0; slide.position.y = -S.travel * Math.max(hold0 && t > S.back ? 1 : e, r ? r.rack : 0);
      if (part.holo && !D.long) part.holo.position.y = slide.position.y;                                        // (the pistol's glass rides on the slide)
      // the cell moves with the hand that holds it
      if (r) { cellMesh.position.copyFrom(D.cellIn).scaleInPlace(r.out); const vis = !r.gone; if (cellMesh.isVisible !== vis) cellMesh.isVisible = vis; } else { if (!cellMesh.isVisible) cellMesh.isVisible = true; if (cellMesh.position.lengthSquared()) cellMesh.position.setAll(0); }
      // the light: pulse, colour, heat
      pulse += dt; const [c0, c1] = D.channel, run = c0 + (c1 - c0) * (pulse / .085); E.pulse.x = run; E.pulse.y = pulse < .13 ? 1 - .5 * pulse / .13 : 0;
      if (r?.home && !G.surged) { G.surged = true; G.surgeT = 0; } if (!r) G.surged = false; if (G.surgeT !== undefined && G.surgeT < .5) { G.surgeT += dt; if (pulse > .13) { E.pulse.x = c0 + (c1 - c0) * G.surgeT / .38; E.pulse.y = Math.max(0, 1 - G.surgeT / .5) * .9; } }   // (a fresh cell: the light floods the gun once, slowly)
      G.heat = Math.max(0, G.heat - dt * (r ? .5 : .22)); E.heat.x = G.heat; E.heat.w = T;
      const spent = r ? (r.fresh ? 0 : 1 - G.level) : 1 - G.level; burn(spent * (D.long ? .95 : .9), col); E.colour.r = col[0]; E.colour.g = col[1]; E.colour.b = col[2]; const lv = r?.fresh ? 1 : G.level; E.colour.a += (lv - E.colour.a) * (1 - Math.exp(-dt / .05));
      if (part.vents) { G.vent = (G.vent ?? 0) + ((G.heat > .45 || (r && !r.home) ? 1 : 0) - (G.vent ?? 0)) * (1 - Math.exp(-dt / .07)); part.vents.position.z = .0085 * G.vent; }
    },
  };
  return G.setParts({});
}

// MUZZLE FLASH: a drawn shape, not a glowing ball: a spiky star facing along the barrel and two flame tongues crossed
// along it, white-hot in the middle, then the colour of the cell, see-through at the tips. A new roll and size for every shot.
export function makeFlash(scene) {
  const P = [], C = [], I = [], HOTc = [1, 1, 1, 1], MID = [.86, .86, .86, .95], TIP = [.55, .55, .55, 0];
  const fan = (pts, at) => {                                             // a spiky outline filled from its middle, in 2 rings
    const c = P.length / 3, n = pts.length; P.push(...at(0, 0)); C.push(...HOTc);
    for (const k of [.45, 1]) for (const p of pts) { P.push(...at(p[0] * k, p[1] * k)); C.push(...(k < 1 ? MID : TIP)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = c + 1 + i, b = c + 1 + j; I.push(c, a, b, a, a + n, b + n, a, b + n, b); } };
  const star = []; for (let i = 0; i < 14; i++) { const r = i % 2 ? .035 : [.12, .075, .10, .065, .125, .08, .07][i / 2], a = i / 14 * Math.PI * 2; star.push([Math.cos(a) * r, Math.sin(a) * r]); }
  fan(star, (x, y) => [x, y, .012]);
  const tongue = [[-.02, 0], [.015, .032], [.07, .030], [.10, .055], [.135, .026], [.19, .034], [.205, .014], [.29, 0], [.205, -.016], [.18, -.036], [.13, -.024], [.095, -.050], [.07, -.030], [.015, -.030]];
  fan(tongue, (x, y) => [0, y, x]); fan(tongue, (x, y) => [y, 0, x]);
  const m = new Mesh('flash', scene), v = new VertexData(); v.positions = P; v.indices = I; v.colors = C; v.applyToMesh(m);
  const mat = new StandardMaterial('flash', scene); mat.disableLighting = true; mat.emissiveColor = new Color3(1, 1, 1); mat.backFaceCulling = false; mat.fogEnabled = false; mat.alphaMode = 2;   // (2 = painted over: adding light disappears against a bright sky)
  m.material = mat; m.hasVertexAlpha = true; m.isPickable = false; m.setEnabled(false);
  m.pop = (pos, dir, rgb = [1, .8, .4], k = 1) => { mat.emissiveColor.set(.35 + .8 * rgb[0], .35 + .8 * rgb[1], .35 + .8 * rgb[2]); m.position.copyFrom(pos); m.lookAt(pos.add(dir)); m.rotate(Vector3.Forward(), Math.random() * 6.28); m.scaling.setAll((.85 + Math.random() * .4) * k); m.setEnabled(true); };
  return m;
}
