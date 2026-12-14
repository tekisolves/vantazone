// SHADES (0.36, reworked 0.36.1): the hero's dark glasses, part of his own look (calm, sharp, unreadable eyes).
// Original design: slim, sharp near-black lenses that wrap a little round the face, a straight brow bar along the top,
// thin hinges and arms that run back along the head to the ears, a faint teal Signal sheen on the glass.
// A dozen tiny boxes (~150 triangles). Placement is measured once from the head bone (face = the body's forward).
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';

// where the eyes sit from the head bone, in metres (up, forward), the lens size and the head's half-width at the temples.
// Tuned on close-up renders (front, 3/4, side, back: tests/shades.py).
export const SHADES = { up: .095, fwd: .124, gap: .031, w: .05, h: .024, wrap: .16, temple: .079 };

export function makeShades(scene, ch) {
  const head = ch.nodes['Head_' + ch.tag]; if (!head) return null;
  const frame = new StandardMaterial('shadesFrame', scene); frame.diffuseColor = new Color3(.035, .035, .04); frame.specularColor = new Color3(.35, .35, .35);
  const lens = new StandardMaterial('shadesLens', scene); lens.diffuseColor = new Color3(.015, .02, .025);
  lens.specularColor = new Color3(1, 1, 1); lens.specularPower = 128; lens.emissiveColor = new Color3(.015, .06, .06);   // glossy, a hint of teal
  const g = new TransformNode('shades', scene), parts = [];
  const add = (m, mat) => { m.material = mat; m.parent = g; m.isPickable = false; parts.push(m); return m; };
  for (const sd of [-1, 1]) {
    // LENS: slim and sharp (a thin box, a little wider than tall), turned back slightly to wrap round the face
    const l = add(CreateBox('lens', { width: SHADES.w, height: SHADES.h, depth: .004 }, scene), lens);
    l.position.set(sd * SHADES.gap, 0, 0); l.rotation.y = -sd * SHADES.wrap;
    // BROW BAR: a thin straight line along the top of each lens (the sharp, tailored look)
    const brow = add(CreateBox('brow', { width: SHADES.w + .004, height: .005, depth: .006 }, scene), frame);
    brow.position.set(sd * SHADES.gap, SHADES.h / 2, 0); brow.rotation.y = -sd * SHADES.wrap;
    // HINGE: from the lens's outer corner back to the side of the head
    const ox = sd * (SHADES.gap + Math.cos(SHADES.wrap) * SHADES.w / 2), oz = -Math.sin(SHADES.wrap) * SHADES.w / 2;
    const hx = sd * SHADES.temple, hz = oz - .02, hinge = add(CreateBox('hinge', { width: .005, height: .005, depth: 1 }, scene), frame);
    hinge.position.set((ox + hx) / 2, SHADES.h / 2 - .003, (oz + hz) / 2); hinge.scaling.z = Math.hypot(hx - ox, hz - oz); hinge.rotation.y = Math.atan2(hx - ox, hz - oz);
    // ARM: straight back along the side of the head to the ear, dipping a little at the end
    const arm = add(CreateBox('arm', { width: .004, height: .005, depth: .1 }, scene), frame);
    arm.position.set(hx, SHADES.h / 2 - .006, hz - .05); arm.rotation.x = .08;
  }
  const bridge = add(CreateBox('bridge', { width: SHADES.gap * 2 - SHADES.w + .004, height: .005, depth: .005 }, scene), frame);
  bridge.position.set(0, SHADES.h / 2 - .004, .002);
  g.setEnabled(false);
  // FOLLOW THE HEAD: the glasses' place relative to the head bone is measured once (first posed frame); after that,
  // every frame, glasses = that offset x the head bone's world matrix. (Not parented to the bone: this rig's bones carry
  // a mirror in their matrices from the glTF import, which bent the parts when parented: arms stuck out sideways.)
  let off = null; const tmp = new Matrix(), sc = new Vector3(), q = new Quaternion(), tr = new Vector3();
  g.rotationQuaternion = new Quaternion();
  scene.onAfterRenderObservable.addOnce(() => {
    head.computeWorldMatrix(true); ch.root.computeWorldMatrix(true);
    const m = ch.root.getWorldMatrix(), F = Vector3.TransformNormal(Vector3.Forward(), m).normalize(), U = Vector3.Up();
    const P = head.getAbsolutePosition().add(U.scale(SHADES.up)).add(F.scale(SHADES.fwd));
    // local +Z must point the way the face looks (arms run back along -Z). FromLookDirectionLH builds a VIEW rotation
    // (it maps the direction onto +Z, the inverse of what we want), so it gets the opposite direction. (Checked: the
    // glasses' forward now matches the body's forward; with F they faced backwards and the arms stuck out in front.)
    const look = Quaternion.FromLookDirectionLH(F.negate(), U);
    const want = Matrix.Compose(Vector3.One(), look, P);
    off = want.multiply(Matrix.Invert(head.getWorldMatrix()));             // glasses = off x head
    g.setEnabled(true);
  });
  // (just before the camera draws: after the player moved and the animation + style layers posed the head)
  scene.onBeforeCameraRenderObservable.add(() => {
    if (!off) return;
    head.computeWorldMatrix(true); off.multiplyToRef(head.getWorldMatrix(), tmp);
    tmp.decompose(sc, q, tr); g.position.copyFrom(tr); g.rotationQuaternion.copyFrom(q);
  });
  return { node: g, parts };
}
