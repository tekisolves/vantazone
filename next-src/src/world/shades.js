// SHADES (0.36): the hero's dark glasses, part of his own look (calm, sharp, unreadable eyes). Original design: slim
// rounded-rectangle lenses, a thin bridge and arms, near-black with a faint teal Signal sheen on the lenses.
// Built from 5 tiny boxes/cylinders (a few dozen triangles), parented to the head bone so they follow every move.
// Placement: measured once from the head bone in the first rendered frame (face = the body's forward direction), then
// parented keeping that world position, so it doesn't depend on how this rig's head bone axes point.
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';

// where the eyes sit from the head bone, in metres (up, forward) and the lens size. Tuned on close-up renders.
export const SHADES = { up: .095, fwd: .115, gap: .034, w: .05, h: .032 };

export function makeShades(scene, ch) {
  const head = ch.nodes['Head_' + ch.tag]; if (!head) return null;
  const frame = new StandardMaterial('shadesFrame', scene); frame.diffuseColor = new Color3(.04, .04, .05); frame.specularColor = new Color3(.3, .3, .3);
  const lens = new StandardMaterial('shadesLens', scene); lens.diffuseColor = new Color3(.02, .03, .04);
  lens.specularColor = new Color3(.9, .9, .9); lens.specularPower = 96; lens.emissiveColor = new Color3(.02, .07, .07);   // glossy, a hint of teal
  const g = new TransformNode('shades', scene), parts = [];
  for (const sd of [-1, 1]) {                                   // two lenses: short flat cylinders squashed into rounded rectangles
    const l = CreateCylinder('lens', { diameter: 1, height: .006, tessellation: 12 }, scene);
    l.rotation.x = Math.PI / 2; l.scaling.set(SHADES.w, 1, SHADES.h); l.position.set(sd * SHADES.gap, 0, 0); l.material = lens; parts.push(l);
    const arm = CreateBox('arm', { width: .005, height: .005, depth: .11 }, scene);   // the arms, back over the ears
    arm.position.set(sd * (SHADES.gap + SHADES.w / 2 + .004), .006, -.055); arm.material = frame; parts.push(arm);
  }
  const bridge = CreateBox('bridge', { width: SHADES.gap * 2 - SHADES.w + .006, height: .006, depth: .006 }, scene);
  bridge.position.set(0, .008, 0); bridge.material = frame; parts.push(bridge);
  for (const p of parts) { p.parent = g; p.isPickable = false; }
  g.setEnabled(false);
  // fit once the skeleton has been posed (first frame after the clips run)
  const ob = scene.onAfterRenderObservable.add(() => {
    scene.onAfterRenderObservable.remove(ob);
    head.computeWorldMatrix(true); ch.root.computeWorldMatrix(true);
    const m = ch.root.getWorldMatrix(), F = Vector3.TransformNormal(Vector3.Forward(), m).normalize(), U = Vector3.Up();
    const P = head.getAbsolutePosition().add(U.scale(SHADES.up)).add(F.scale(SHADES.fwd));
    g.position.copyFrom(P); g.rotationQuaternion = Quaternion.FromLookDirectionLH(F, U);
    g.setParent(head); g.setEnabled(true);
  });
  return { node: g, parts };
}
