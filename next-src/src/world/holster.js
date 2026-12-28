// HOLSTER (0.51): the pistol goes into the drop-leg holster on his right thigh, and comes out again.
//
// How it works, simply:
//   - A "seat" (an empty node) is fixed to the right thigh bone, right where the holster's pocket is. It is found once, from the
//     holster garment's own shape (world/wardrobe.js items.drop), so if the holster moves on the leg the seat moves with it.
//   - The gun's root node normally hangs off the right hand. Holstering: the hand reaches down to the seat, and at the moment it
//     gets there the gun is handed over to the seat (re-parented). Drawing is the same thing backwards, faster.
//   - The seat is placed so the gun sits muzzle down along the thigh, top of the slide facing forward, grip back and up, ready for
//     the hand. Because the gun's root is in the hand's own space, "the hand on the gun in the holster" = the hand exactly at the seat.
//   - world/style.js asks this class two things each frame: `reach` (how far the right hand is pulled to the holster, 0..1, with
//     `target()` for where) and `bare` (0..1, how far the right arm should move like an empty hand).
//
// States: 'hand' (drawn) -> 'out' (putting it away) -> 'in' (holstered) -> 'draw' (taking it out) -> 'hand'.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { painterly } from '../style/painterly.js';

const OUT = .50, OUT_SWAP = .24;     // putting it away: whole move (s), when the hand is on the holster and lets go
const DRAW = .32, DRAW_SWAP = .13;   // drawing is quicker, like a trained draw: hand on the grip at .13 s, gun up by .32 s
// where the gun sits, in the holster garment's own (made-in) space, metres: x = his left (+) / right (-), y = up, z = forward.
// TOP = the hand's point (the gun's root = his wrist when holding it), just above the holster's mouth, on the outside of the thigh.
const TOP = { out: .012, up: .03, fwd: -.08 };   // (the barrel runs ~9 cm in front of the wrist point, so the wrist point sits that far back)
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

export class Holster {
  // ch: the hero (needs ch.gear from arm(), and the drop holster worn on thighR)
  constructor(ch) {
    this.ch = ch; this.scene = ch.scene; this.state = 'hand'; this.t = 0; this.auto = true;   // (auto: he holsters it himself when he folds his arms; tests of the gun hold turn it off)
    this.reach = 0; this.bare = 0; this.seat = null;
    this.low = !!ch.look?.cape; this.hides = ch.gearOf?.('hides').length > 0 || !!ch.look?.stow && !ch.gearOf?.('holds').length; this.seats = {}; this.homes = {}; this.then = null; this.fast = 1; this.bind(ch.gear.name);
    this._p = new Vector3(); this._d = new Vector3(); this._f = new Vector3();
  }
  get inHand() { return this.gun.parent !== this.seat || !this.seat; }
  get ready() { return this.state === 'hand'; }                     // gun out and settled: may aim, fire, reload
  get holstered() { return this.state === 'in'; }
  // 0.71 TWO GUNS: the pistol lives on his thigh, the rifle across his back. The one he isn't using is always there. swap(name) = put this
  // one away and draw the other, in one quick move
  bind(name) { this.name = name; this.gun = this.ch.gear.guns[name].root; this.home = this.homes[name] ??= { parent: this.ch.gear.guns[name].spin, pos: this.gun.position.clone() }; this.seat = this.seats[name] || null; }
  stow(name) { const cur = this.name; this.bind(name); if (this.build()) this.give(this.seat); this.bind(cur); return !!this.seats[name]; }
  swap(name) { if (name === this.name) { this.draw(); return; } this.fast = 1.7; if (this.state === 'in') { this.ch.gear.use(name); this.bind(name); this.draw(); } else { this.then = name; if (this.state === 'draw') { this.state = 'hand'; if (!this.inHand) this.give(null); } this.put(); if (this.state !== 'out') { this.then = null; this.give(this.seat); this.ch.gear.use(name); this.bind(name); this.state = 'in'; this.draw(); } } }
  put() { if (this.state === 'hand' && this.build()) { this.state = 'out'; this.t = 0; } }
  draw() { if (this.state === 'in') { this.state = 'draw'; this.t = 0; } else if (this.state === 'out' && this.t < OUT_SWAP && !this.then) { this.state = 'hand'; } }   // (caught before it was let go: just keep it)
  toggle() { this.state === 'hand' ? this.put() : this.draw(); }
  // straight to holstered / drawn with no animation (respawn, tests)
  snap(inside) { if (inside) { if (!this.build()) return; this.give(this.seat); this.state = 'in'; this.bare = 1; } else { this.give(null); this.state = 'hand'; this.bare = 0; } this.reach = 0; this.t = 0; }

  // the seat, made once: everything is measured on the holster garment and the thigh bone in the pose the clothes were made in
  build() {
    if (this.seat) return true;
    if (this.name === 'rifle') return this.buildBack();
    const ch = this.ch, sk = ch.meshes.find(m => m.skeleton)?.skeleton, thigh = sk?.bones.find(b => b.name.startsWith('thigh_r')), calf = sk?.bones.find(b => b.name.startsWith('calf_r'));
    const P = ch.whole?.holster || ch.kit?.wear?.items?.[ch.look?.wears?.thighR?.item || 'drop']?.position, node = thigh?._linkedTransformNode;
    if (!P || !node || !calf) return false;
    // the holster's outer pocket: its points out past the thigh's middle (x < -.2), their top and their middle front-to-back
    let top = -9, x = 0, z = 0, n = 0, side = 0; for (let v = 0; v < (P?.length || 0); v += 3) side = Math.min(side, P[v]);   // (side: how far out the holster reaches; the pocket is its outer 5 cm)
    for (let v = 0; v < P.length / 3; v++) if (P[v * 3] < (ch.look?.body === 'runner' ? side + .05 : -.2)) { top = Math.max(top, P[v * 3 + 1]); x += P[v * 3]; z += P[v * 3 + 2]; n++; }
    if (!n) return false;
    const T = new Vector3(x / n - TOP.out, top + TOP.up, z / n + TOP.fwd);               // the wrist point, made-in space
    const at = b => Vector3.TransformCoordinates(Vector3.Zero(), b.getAbsoluteInverseBindMatrix().clone().invert());
    const D = at(calf).subtract(at(thigh)).normalize(), F0 = new Vector3(0, 0, 1);          // down the thigh; forward (+z on this body)
    const F = F0.subtract(D.scale(Vector3.Dot(F0, D))).normalize();
    // the gun's axes must keep the handedness they have in his hand (this rig is mirrored somewhere between made-in space and the
    // world): build the seat, compare its world handedness with the gun's as it hangs now, and flip the side axis if they differ
    const det = W => { const a = Vector3.TransformNormal(Vector3.Right(), W), b = Vector3.TransformNormal(Vector3.Up(), W), c = Vector3.TransformNormal(Vector3.Forward(), W); return Math.sign(Vector3.Dot(a, Vector3.Cross(b, c))) || 1; };
    this.gun.computeWorldMatrix(true); const want = det(this.gun.getWorldMatrix());
    const seat = new TransformNode('holsterSeat', this.scene); seat.parent = node;
    for (const side of [1, -1]) {
      // made-in (mesh) space rows: x' = side * (D x F), y' (barrel) = D, z' (top of the slide) = F, then the wrist point T.
      // Into the thigh bone's own space through its inverse bind matrix (mesh and skeleton share a parent on this body)
      const X = Vector3.Cross(D, F).scale(side), M = Matrix.FromValues(X.x, X.y, X.z, 0, D.x, D.y, D.z, 0, F.x, F.y, F.z, 0, T.x, T.y, T.z, 1);
      const s = new Vector3(), q = new Quaternion(), p = new Vector3(); M.multiply(thigh.getAbsoluteInverseBindMatrix()).decompose(s, q, p);
      seat.position.copyFrom(p); seat.rotationQuaternion = q; seat.scaling.copyFrom(s); seat.computeWorldMatrix(true);
      if (det(seat.getWorldMatrix()) === want) break;
    }
    this.seat = this.seats[this.name] = seat; return true;
  }
  // the rifle's place: flat against his back, muzzle down to his left hip, stock over the right shoulder (measured from the spine bone, in the
  // pose he is in when it is first asked for: the chest is upright then)
  // 0.99 low: with the fur mane, the locs and the cape on, it rides lower, across the small of his back and UNDER the cape (world/cape.js lies over it)
  buildBack() {
    const ch = this.ch, sp = ch.nodes['spine_03_' + ch.tag], ne = ch.nodes['neck_01_' + ch.tag], ar = ch.nodes['upperarm_r_' + ch.tag]; if (!sp || !ne || !ar) return false;
    for (const n of [ch.root, sp, ne, ar]) n.computeWorldMatrix(true); const m = ch.root.getWorldMatrix(), F = Vector3.TransformNormal(Vector3.Forward(), m).normalize(), U = ne.getAbsolutePosition().subtract(sp.getAbsolutePosition()).normalize(), R = Vector3.Cross(U, F).normalize();
    if (Vector3.Dot(R, ar.getAbsolutePosition().subtract(ne.getAbsolutePosition())) < 0) R.scaleInPlace(-1); F.subtractInPlace(U.scale(Vector3.Dot(U, F))).normalize();
    const D = U.scale(-.80).subtractInPlace(R.scale(.60)).normalize(), B = F.scale(-1), at = sp.getAbsolutePosition().add(F.scale(this.ch.look?.body === 'runner' ? -.247 : this.low ? -.212 : -.205)).addInPlace(U.scale(this.low ? -.13 : .10)).addInPlace(R.scale(this.low ? .03 : .06));   // (barrel; the gun's flat side lies on the back)
    this.gun.computeWorldMatrix(true); const det = W => { const a = Vector3.TransformNormal(Vector3.Right(), W), b = Vector3.TransformNormal(Vector3.Up(), W), c = Vector3.TransformNormal(Vector3.Forward(), W); return Math.sign(Vector3.Dot(a, Vector3.Cross(b, c))) || 1; }, want = det(this.gun.getWorldMatrix());
    const Z0 = Vector3.Cross(B, D).normalize(), Zz = Vector3.Dot(Z0, R) < 0 ? Z0.scale(-1) : Z0, hand = Math.sign(Vector3.Dot(B, Vector3.Cross(D, Zz))), X = hand === want ? B : B.scale(-1), k = ch.root.scaling.x || 1, mid = X.scale(.032 * k);   // (the model's middle plane is 3.2 cm to one side of the hand)
    const M = Matrix.FromValues(X.x * k, X.y * k, X.z * k, 0, D.x * k, D.y * k, D.z * k, 0, Zz.x * k, Zz.y * k, Zz.z * k, 0, at.x + mid.x, at.y + mid.y, at.z + mid.z, 1), s = new Vector3(), q = new Quaternion(), p = new Vector3(), par = Matrix.Invert(sp.getWorldMatrix());
    const seat = new TransformNode('backSeat', this.scene); seat.parent = sp; M.multiply(par).decompose(s, q, p); seat.position.copyFrom(p); seat.rotationQuaternion = q; seat.scaling.copyFrom(s); seat.computeWorldMatrix(true);
    this.seat = this.seats.rifle = seat; this.buildRack(seat, hand === want ? -1 : 1, sp); return true;
  }
  // 0.78 THE BACK RACK: a real holster for the rifle, the way a game rifle on the back is really carried (a sling or a mount on a
  // harness, never a gun glued to the shirt): a dark plate on a harness between his shoulder blades, two clamps that OPEN as his hand
  // comes for the gun (or brings it back) and SNAP SHUT on it when it lets go, and a thread of Signal light down the plate.
  // Built in the seat's own space, so it always fits the gun exactly: x = out of his back (side `inS` = toward his body),
  // y = along the barrel (stock below 0, muzzle at +.62), z = the top of the gun. ~150 triangles in all.
  buildRack(seat, inS, sp) {
    if (this.rack) return; const sc = this.scene, dark = painterly(sc, 'rackDark', Color3.FromHexString('#24242b')), trim = painterly(sc, 'rackTrim', Color3.FromHexString('#8a6a34'));
    const glow = new StandardMaterial('rackGlow', sc); glow.disableLighting = true; glow.emissiveColor = Color3.FromHexString('#6ff2de');
    const part = (w, h, d, x, y, z, m, par = seat) => { const b = CreateBox('rack', { width: w, height: h, depth: d }, sc); b.material = m; b.parent = par; b.position.set(x, y, z); b.isPickable = false; b.receiveShadows = true; return b; };
    const gx = -.032, face = gx + inS * .028;                                   // the gun's middle plane, the plate's face (between gun and back)
    const plate = part(.016, .50, .11, face + inS * .008, .20, .004, dark); part(.004, .36, .010, face - inS * .0005, .20, .004, glow, plate.parent);   // the plate, and its Signal line
    part(.018, .05, .13, face + inS * .009, -.04, .004, trim); part(.018, .05, .13, face + inS * .009, .44, .004, trim);   // two gold bands where the clamps sit
    // the clamps: a jaw over the top edge and one under the bottom edge of the gun at each, hinged at the plate
    this.jaws = [];
    for (const [y, top, bot] of [[-.04, .040, -.050], [.44, .036, -.030]]) for (const [z, sg] of [[top, 1], [bot, -1]]) {
      const hinge = new TransformNode('rackHinge', sc); hinge.parent = seat; hinge.position.set(face, y, z);
      const j = part(.062, .040, .012, -inS * .031, 0, 0, dark, hinge); part(.010, .040, .022, -inS * .060, 0, -sg * .008, trim, hinge);   // the jaw and its lip that hooks over the gun
      this.jaws.push({ hinge, sg, inS });
    }
    // (a sling band across the chest was tried and taken out: laid on a body that bends, a rigid strap floats off it. A real one
    // would be a garment in world/wardrobe.js, skinned like his clothes. The plate is fixed to his chest bone, which holds it well)
    this.rack = plate; this.shut = 1;
  }
  // the clamps: they open as the hand comes for the rifle (or brings it back), shut on it as the hand lets go, and rest shut when empty
  rackUpdate(dt) {
    if (!this.jaws) return; const r = this.name === 'rifle', busy = r && ((this.state === 'out' && this.inHand && this.t > OUT_SWAP * .4) || (this.state === 'draw' && this.t < DRAW_SWAP + .06));
    const want = busy ? 0 : 1, was = this.shut; this.shut += (want - this.shut) * (1 - Math.exp(-dt / (want ? .035 : .06)));
    for (const j of this.jaws) j.hinge.rotation.y = j.sg * j.inS * (1 - this.shut) * 1.1;   // (open = swung 63 deg away from the gun)
    if (was < .5 && this.shut >= .5) this.onShut?.();
  }
  // hand the gun to the seat (or back to the hand: where = null)
  give(where) {
    const g = this.gun;
    if (where) { g.parent = where; g.position.setAll(0); g.rotationQuaternion = Quaternion.Identity(); g.rotation.setAll(0); }
    else { g.parent = this.home.parent; g.position.copyFrom(this.home.pos); g.rotationQuaternion = null; g.rotation.setAll(0); }
    g.computeWorldMatrix(true);
  }
  // where the right hand goes to hold the gun in the holster (world): position, barrel direction, top direction
  target() {
    const s = this.seat; s.computeWorldMatrix(true); const W = s.getWorldMatrix();
    W.getTranslationToRef(this._p); Vector3.TransformNormalToRef(Vector3.Up(), W, this._d); Vector3.TransformNormalToRef(Vector3.Forward(), W, this._f);
    return { pos: this._p, barrel: this._d.normalize(), top: this._f.normalize() };
  }
  // once a frame (world/style.js calls it before posing the arms)
  update(dt) {
    this.t += dt * this.fast;
    if (!this.rack && this.ch.gear.guns.rifle && !this.seats.rifle) { const cur = this.name; this.bind('rifle'); this.build(); this.bind(cur); }   // (the rack is on his back from the start, gun in it or not)
    this.rackUpdate(dt);
    if (this.hides) { const p = this.ch.gear.guns.pistol?.root; if (p) p.setEnabled(p.parent !== this.seats.pistol); }   // (0.99 the pistol goes under the skirt of his coat: out of sight until he draws it)
    if (this.state === 'out') {
      if (this.t >= OUT_SWAP && this.inHand) this.give(this.seat);
      this.reach = this.t < OUT_SWAP ? smooth(this.t / OUT_SWAP) : 1 - smooth((this.t - OUT_SWAP) / (OUT - OUT_SWAP));
      if (this.t >= OUT || (this.then && this.t >= OUT_SWAP + .02)) { this.state = 'in'; this.reach = 0; if (this.then) { const n = this.then; this.then = null; if (this.inHand) this.give(this.seat); this.ch.gear.use(n); this.bind(n); this.draw(); } }
    } else if (this.state === 'draw') {
      if (this.t >= DRAW_SWAP && !this.inHand) this.give(null);
      this.reach = this.t < DRAW_SWAP ? smooth(this.t / DRAW_SWAP) : 1 - smooth((this.t - DRAW_SWAP) / (DRAW - DRAW_SWAP));
      if (this.t >= DRAW) { this.state = 'hand'; this.reach = 0; this.fast = 1; }
    } else this.reach = 0;
    // the arm swings like an empty hand while the gun is away; eased so the arm never snaps
    this.bare += ((this.inHand ? 0 : 1) - this.bare) * (1 - Math.exp(-dt / .09));
  }
}
