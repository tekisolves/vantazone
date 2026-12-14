// SHADES (0.36, reworked 0.36.1): the hero's dark glasses, part of his own look (calm, sharp, unreadable eyes).
// Original design: slim, sharp near-black lenses that wrap a little round the face, a straight brow bar along the top,
// thin hinges and arms that run back along the head to the ears, a faint teal Signal sheen on the glass.
// ~25 tiny boxes (~300 triangles). Placement is measured once from the head bone (face = the body's forward).
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';

// where the eyes sit from the head bone, in metres (up, forward), the lens size and the head's half-width at the temples.
// Tuned on close-up renders (front, 3/4, side, back: tests/shades.py).
export const SHADES = { up: .09, fwd: .124, gap: .036, w: .06, h: .034, wrap: .14, temple: .083,
  ear: .108,       // how far behind the lenses the top of the ear is (side render)
  hook: [.03, .03] // the tip bends down behind the ear: back, down (m)
};

export function makeShades(scene, ch) {
  const head = ch.nodes['Head_' + ch.tag]; if (!head) return null;
  const frame = new StandardMaterial('shadesFrame', scene); frame.diffuseColor = new Color3(.03, .03, .035); frame.specularColor = new Color3(.4, .4, .4);
  const lens = new StandardMaterial('shadesLens', scene); lens.diffuseColor = new Color3(.015, .02, .025);
  lens.specularColor = new Color3(1, 1, 1); lens.specularPower = 128; lens.emissiveColor = new Color3(.015, .06, .06);   // glossy, a hint of teal
  const g = new TransformNode('shades', scene), parts = [];
  const add = (m, mat) => { m.material = mat; m.parent = g; m.isPickable = false; parts.push(m); return m; };
  // a frame piece from point A to point B (x right, y up, z forward, metres), t = thickness
  const seg = (A, B, t) => { const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dy, dz);
    const m = add(CreateBox('frame', { width: t, height: t, depth: 1 }, scene), frame);
    m.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); m.scaling.z = L + t;
    m.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0); return m; };
  const W = SHADES.w / 2, H = SHADES.h / 2, c = Math.cos(SHADES.wrap), sn = Math.sin(SHADES.wrap);
  for (const sd of [-1, 1]) {
    // a point on this lens's plane: u across (outward), v up; the lens turns back by `wrap` toward the outer edge
    const P = (u, v) => [sd * (SHADES.gap + u * c), v, -u * sn];
    // LENS: bigger, a bit taller than before
    const l = add(CreateBox('lens', { width: SHADES.w, height: SHADES.h, depth: .004 }, scene), lens);
    l.position.set(sd * SHADES.gap, 0, 0); l.rotation.y = -sd * SHADES.wrap;
    // FULL RIM: a clearly drawn frame all round each lens, heavier along the top (the brow line)
    seg(P(-W, H), P(W, H), .008);                 // top (brow)
    seg(P(-W, -H), P(W, -H), .005);               // bottom
    seg(P(-W, -H), P(-W, H), .005);               // inner side (by the nose)
    seg(P(W, -H), P(W, H), .006);                 // outer side
    // HINGE -> ARM -> EAR HOOK: out to the temple, straight back along the head to the top of the ear, then the tip
    // bends down BEHIND the ear (that's what holds real glasses on)
    const o = P(W, H * .6), hg = [sd * SHADES.temple, H * .6, o[2] - .012], top = [sd * (SHADES.temple + .002), H * .6 - .01, -SHADES.ear];
    const tip = [sd * (SHADES.temple - .008), top[1] - SHADES.hook[1], -SHADES.ear - SHADES.hook[0]];
    seg(o, hg, .006); seg(hg, top, .005); seg(top, tip, .005);
  }
  seg([-SHADES.gap + W * c, H * .55, -W * sn * 0], [SHADES.gap - W * c, H * .55, 0], .005);   // bridge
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
