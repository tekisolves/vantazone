// THE PISTOL (0.40): model, paint, how it sits in his hands, its moving slide and its muzzle flash.
//
// The gun is OUR OWN model, built and painted by tools/gun/ (see its README): everything there is in the RIGHT HAND's own
// space, because the grip was shaped around his real hand mesh (the gap between palm and fingers) and the trigger was
// put where his trigger finger already bends. So the gun needs no position or rotation here: it's parented to the hand
// as it is. In hand space: x = right, y = along the barrel, z = up.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/loaders/glTF';
import { gunPaint } from '../style/gunpaint.js';
import { ink } from '../style/toon.js';

// the numbers the gun hold (world/style.js) needs, in hand space (metres)
export const HOLD = {
  barrel: new Vector3(0, 1, 0), up: new Vector3(0, 0, 1),   // which way it shoots, which way is its top
  sight: new Vector3(-.032, .04, .117),                     // the notch of the rear sight: this goes on the eye line
  // where the LEFT hand goes for the two-handed grip: wrist position, finger direction, thumb side. Solved by
  // tools/gun/support_hand.py (hands pulled together, pushed apart where skin would overlap)
  support: { pos: new Vector3(-.1083, .0068, -.0073), fingers: new Vector3(.3473, .7284, -.5906), thumb: new Vector3(-.2161, .6750, .7055) },
};
const MUZZLE = [-.032, .24, .0905], TRIGGER = [-.032, .142, .042];   // end of the barrel; the twirl turns round the trigger guard
const TRAVEL = .026, BACK = .035, HOME = .085;                       // the slide: 2.6 cm back in 35 ms, home again in 85 ms

export async function makeGun(scene, hand) {
  const box = await LoadAssetContainerAsync('./pistol_paint.glb', scene); box.addAllToScene();
  const spin = new TransformNode('gunspin', scene); spin.parent = hand; spin.position.set(...TRIGGER);   // the twirl turns this
  const root = new TransformNode('gun', scene); root.parent = spin; root.position.set(-TRIGGER[0], -TRIGGER[1], -TRIGGER[2]);
  const mat = gunPaint(scene, 'gun', './pistol_paint.webp'), part = {};
  for (const m of box.meshes) { if (!m.getTotalVertices || !m.getTotalVertices()) continue;
    m.parent = root; m.position.setAll(0); m.rotationQuaternion = null; m.rotation.setAll(0); m.scaling.setAll(1);
    m.material = mat; m.isPickable = false; m.receiveShadows = true;
    m.renderOutline = true; m.outlineWidth = .0016; m.outlineColor = ink(scene);   // (thinner than his body's: small parts)
    part[/slide/.test(m.name) ? 'slide' : 'frame'] = m; }
  box.meshes.find(m => m.name === '__root__')?.dispose(true);
  const muzzle = new TransformNode('muzzle', scene); muzzle.parent = root; muzzle.position.set(...MUZZLE);
  let t = 9, open = 0;
  return {
    root, spin, muzzle, hold: HOLD,
    fire() { t = 0; },
    lock(on) { if (open && !on) t = BACK; open = on ? 1 : 0; },          // empty magazine: the slide stays open until he has reloaded
    update(dt) {
      t += dt; const k = t < BACK ? t / BACK : Math.max(0, 1 - (t - BACK) / HOME), e = t < BACK ? 1 - (1 - k) * (1 - k) : k * k * (3 - 2 * k);
      part.slide.position.y = -TRAVEL * (open && t > BACK ? 1 : e);
    },
  };
}

// MUZZLE FLASH: a drawn shape, not a glowing ball: a spiky star facing along the barrel and two flame tongues crossed
// along it, white-hot in the middle, amber, then red and see-through at the tips. A new roll and size for every shot.
export function makeFlash(scene) {
  const P = [], C = [], I = [], HOT = [1, .98, .86, 1], MID = [1, .70, .22, .95], TIP = [.98, .30, .08, 0];
  const fan = (pts, at) => {                                             // a spiky outline filled from its middle, in 2 rings
    const c = P.length / 3, n = pts.length; P.push(...at(0, 0)); C.push(...HOT);
    for (const k of [.45, 1]) for (const p of pts) { P.push(...at(p[0] * k, p[1] * k)); C.push(...(k < 1 ? MID : TIP)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = c + 1 + i, b = c + 1 + j; I.push(c, a, b, a, a + n, b + n, a, b + n, b); } };
  const star = []; for (let i = 0; i < 14; i++) { const r = i % 2 ? .035 : [.12, .075, .10, .065, .125, .08, .07][i / 2], a = i / 14 * Math.PI * 2; star.push([Math.cos(a) * r, Math.sin(a) * r]); }
  fan(star, (x, y) => [x, y, .012]);
  const tongue = [[-.02, 0], [.015, .032], [.07, .030], [.10, .055], [.135, .026], [.19, .034], [.205, .014], [.29, 0], [.205, -.016], [.18, -.036], [.13, -.024], [.095, -.050], [.07, -.030], [.015, -.030]];
  fan(tongue, (x, y) => [0, y, x]); fan(tongue, (x, y) => [y, 0, x]);
  const m = new Mesh('flash', scene), v = new VertexData(); v.positions = P; v.indices = I; v.colors = C; v.applyToMesh(m);
  const mat = new StandardMaterial('flash', scene); mat.disableLighting = true; mat.emissiveColor = new Color3(1, 1, 1); mat.backFaceCulling = false; mat.fogEnabled = false; mat.alphaMode = 2;   // (2 = painted over: adding light disappears against a bright sky)
  m.material = mat; m.hasVertexAlpha = true; m.isPickable = false; m.setEnabled(false);
  m.pop = (pos, dir) => { m.position.copyFrom(pos); m.lookAt(pos.add(dir)); m.rotate(Vector3.Forward(), Math.random() * 6.28); m.scaling.setAll(.85 + Math.random() * .4); m.setEnabled(true); };
  return m;
}
