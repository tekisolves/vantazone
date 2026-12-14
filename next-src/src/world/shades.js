// SHADES (0.36, reworked 0.36.3 from Khaya's reference): the hero's sunglasses. Classic ROUND shades: oval black glossy
// lenses in thick rounded champagne acetate rims, a small keyhole bridge, sturdy arms that run back along the head and
// hook down behind the ear. Our own model of a common eyewear style (round sunglasses).
// Cheap: ~15 small parts (a few hundred triangles), one frame + one lens material.
// Placement is measured once from the head bone (face = the body's forward).
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';

// where the eyes sit from the head bone, in metres (up, forward), the lens size and the head's half-width at the temples.
// Tuned on close-up renders (front, 3/4, side, back: tests/shades.py).
export const SHADES = { up: .09, fwd: .122, gap: .032, w: .046, h: .04, rim: .0055, temple: .08,
  ear: .108,       // how far behind the lenses the top of the ear is (side render)
  hook: [.028, .03] // the tip bends down behind the ear: back, down (m)
};

export function makeShades(scene, ch) {
  const head = ch.nodes['Head_' + ch.tag]; if (!head) return null;
  // FRAME: champagne acetate (pale gold-grey, soft sheen). LENSES: black, glossy, a faint teal glint.
  const frame = new StandardMaterial('shadesFrame', scene); frame.diffuseColor = new Color3(.56, .51, .40);
  frame.specularColor = new Color3(.55, .52, .44); frame.specularPower = 48; frame.emissiveColor = new Color3(.03, .028, .022);
  const lens = new StandardMaterial('shadesLens', scene); lens.diffuseColor = new Color3(.01, .012, .015);
  lens.specularColor = new Color3(1, 1, 1); lens.specularPower = 160; lens.emissiveColor = new Color3(.01, .03, .035);
  const g = new TransformNode('shades', scene), parts = [];
  const add = (m, mat) => { m.material = mat; m.parent = g; m.isPickable = false; parts.push(m); return m; };
  // a round bar from point A to point B (x right, y up, z forward, metres), d = thickness
  const seg = (A, B, d) => { const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dy, dz);
    const m = add(CreateCylinder('bar', { diameter: d, height: 1, tessellation: 6 }, scene), frame);
    m.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); m.scaling.y = L;
    // the cylinder runs along Y: tip it onto the A->B line
    m.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), new Vector3(dx / L, dy / L, dz / L), new Quaternion()); return m; };
  for (const sd of [-1, 1]) {
    const cx = sd * SHADES.gap;
    // LENS: a flat oval disc, a touch wider than tall
    const l = add(CreateCylinder('lens', { diameter: 1, height: .003, tessellation: 20 }, scene), lens);
    l.rotation.x = Math.PI / 2; l.scaling.set(SHADES.w, 1, SHADES.h); l.position.set(cx, 0, 0);
    // RIM: a thick rounded ring round the lens (a torus squashed into the same oval)
    const r = add(CreateTorus('rim', { diameter: 1, thickness: SHADES.rim / SHADES.w, tessellation: 20 }, scene), frame);
    r.rotation.x = Math.PI / 2; r.scaling.set(SHADES.w + SHADES.rim * .6, SHADES.w, SHADES.h + SHADES.rim * .6); r.position.set(cx, 0, .001);
    // ARM: from the top outer corner of the rim, back along the head to the top of the ear, then hooked down behind it
    const o = [cx + sd * SHADES.w / 2, SHADES.h * .22, -.002], t0 = [sd * SHADES.temple, SHADES.h * .22, -.016];
    const top = [sd * (SHADES.temple + .002), SHADES.h * .22 - .008, -SHADES.ear], tip = [sd * (SHADES.temple - .008), top[1] - SHADES.hook[1], -SHADES.ear - SHADES.hook[0]];
    seg(o, t0, .006); seg(t0, top, .0045); seg(top, tip, .0045);
  }
  // KEYHOLE BRIDGE: a small raised arch between the lenses (sits on the nose)
  const bx = SHADES.gap - SHADES.w / 2, by = SHADES.h * .1;
  seg([-bx, by, 0], [-bx * .45, by + .008, .002], .0045); seg([-bx * .45, by + .008, .002], [bx * .45, by + .008, .002], .0045); seg([bx * .45, by + .008, .002], [bx, by, 0], .0045);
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
