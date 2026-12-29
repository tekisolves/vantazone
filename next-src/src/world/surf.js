// SURF (0.52): the hero's body in the Signal Rush (hold Q / RB / SLIDE), and the arms of the flash step.
//
// The look Khaya asked for: "a Naruto run crossed with the Silver Surfer, without the board". So at Rush speed (3x the old one) his
// legs stop running (no human cadence reads at 45 m/s; anime cuts to a held pose for exactly this) and he RIDES the Signal:
//   LEGS   a surfer's stance: lead (left) foot forward and turned a little in, back foot behind and turned out, knees bent, hips low,
//          skimming a few cm over the ground. Steering is a CARVE: the whole body leans into the turn the way a surfer, skier or
//          motorbike rider does (lean angle = atan(sideways acceleration / g), real physics), pivoting on the feet, so the inside
//          knee folds and the outside leg pushes long; braking sits him back, speeding up drives him forward. The feet tip onto
//          their edges with the lean, and the stance widens when the turn gets hard. A small, never-repeating sway on top (three
//          slow waves) keeps him alive: balance is never perfectly still.
//   ARMS   swept back behind him (the Naruto run), almost straight, palms up, fingers long; but BALANCING, not frozen: leaning into
//          a turn the outside arm rises and opens and the inside arm drops (a body counters its own lean, the tightrope walker's
//          rule), braking brings both out to the sides, speeding up lets them trail higher. Fingers flutter in the wind with speed
//          and spread when he fights for balance. Same arms for the flash step's blink.
//   HEAD   up, eyes on the crosshair (where the camera looks, which is where he is going): the chest takes a little of the turn,
//          the neck more, the head the rest. Holding the head on target while the body leans is what makes a fast body read as
//          in control (every skater, every Naruto run).
// SKATED (28 Dec 2026): the stance is a speed skater's now, on a sheet of Vanta he lays down himself. From what skating coaches and the studies of the skating push agree on: he sits
//   deep and folds forward till his back is nearly flat, all his weight over ONE foot; the other pushes out to the SIDE, not behind, runs out to a long straight leg, and comes back
//   low past the heel. Getting up to speed he pushes stroke after stroke, arms swinging against the legs; fast enough he stops pushing and just glides, still and low, one hand
//   on the small of his back. In a turn the whole body goes over, the outside leg holds him out on its edge, and the inside hand runs along the ice.
//   LOAD (game/skate.js): the start. Low, one foot turned out behind him, weight forward, both hands drawn back.
// References: Silver Surfer (Marvel) for the stance; Naruto's ninja run for the arms; Marvel's Spider-Man and Sonic Frontiers for
// "speed reads through lean, not legs"; Ghost of Tsushima / Uncharted's look-at layering (spine -> neck -> head) for the head.
// Called by world/limbs.js (act()), hero only. All of it is a few IK solves a frame: nothing measurable on a phone.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Space } from '@babylonjs/core/Maths/math.axis';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const SURF = {
  fold: .46, foldFast: .12,                      // the back: how far he folds forward (rad), and how much more at full speed
  stroke: { hz: [1.55, .95], out: .46, back: .20, lift: .05, over: .10, until: [.45, .85] },   // the push: strokes a second (setting off, at speed); how far out and back the pushing foot runs, how high it comes home (m); hips over the gliding foot (m); from this share of full speed to this one it fades into a glide
  drop: .15, dropFast: .06, dropCharge: .06,   // hips lower (m): always, more at full speed, more while a jump charges
  lead: .30, back: .32, width: .11,             // feet: lead forward, back behind, apart sideways (m)
  hover: .06,                                    // skim height (m)
  leanMax: .92, leanK: .30,                      // body lean into a turn (rad max; share of the real physics angle)
  hips: .34,                                     // hips turned side-on (rad); the chest turns back to face the way he goes
  armDown: .30, armOut: .22,                     // arms behind: angle below the horizontal, angle out from the body (rad)
  // 0.126 FOUR BEATS (Khaya: Pain skating against the Nine-Tails, Starkiller's Force dash). He used to sit in one crouch, feet under him, from the first metre to the last
  launch: { t: .42, fold: .34, back: .30, lead: .06, low: .05 },              // 1. thrown: chest down, the back leg one long line behind him (rad, m)
  long: { lead: .30, back: .20, low: .13, hips: .50, fold: -.06, sit: .05 },  // 2. gliding: feet far apart along the way he goes, low, side-on
  carve: { from: .22, full: .55, low: .07, twist: .35, hand: .50 },           // 3. a hard turn: lower still, chest into it, the inside hand on the ground this far out (m)
  skid: { lead: .34, low: -.05, sit: .13, back: .16 },                         // 4. stopping: the front leg shot out ahead, sat back over the other one, chest away from it (rad)
  look: 1.25,                                    // the most the head turns off the chest's line to hold the crosshair (rad)
};
const SV = new Vector3(), SM = new Matrix();

export class Surf {
  constructor(L) {
    this.L = L; const ch = L.ch, n = b => ch.nodes[b + '_' + ch.tag];
    this.pel = n('pelvis'); this.spine = ['spine_01', 'spine_02', 'spine_03'].map(n); this.neck = n('neck_01'); this.head = n('Head');
    this.leg = {}; for (const s of ['l', 'r']) this.leg[s] = { up: n('thigh_' + s), lo: n('calf_' + s), ft: n('foot_' + s), ball: n('ball_' + s) };
    // each leg bone's rest turn (bind pose): the leg is solved from here every frame, not from whatever the clip did, so the answer is
    // the same whatever clip is under it (a kneel, a run, an idle) and can't flip; then blended over the clip by weight
    const skel = ch.meshes.find(m => m.skeleton)?.skeleton, rest = nd => { const b = skel?.bones.find(x => x._linkedTransformNode === nd), q = new Quaternion(); if (b) b.getRestPose().decompose(undefined, q); else if (nd?.rotationQuaternion) q.copyFrom(nd.rotationQuaternion); return q; };
    for (const s of ['l', 'r']) { const g = this.leg[s]; g.rest = [g.up, g.lo, g.ft].map(rest); g.clip = [new Quaternion(), new Quaternion(), new Quaternion()]; }
    // the same for the arms (swept back from whatever the arm was doing: a forward swing is ~180 deg from behind, where a turn from the
    // pose itself has no clear axis and the forearm flipped)
    this.armRest = {}; for (const s of ['l', 'r']) { const B = L.arm[s].map(a => a.node); this.armRest[s] = { B, rest: B.map(rest), clip: B.map(() => new Quaternion()) }; }
    // the ankle's height over the ground when he stands (bind pose: the model stands on y = 0)
    const sk = ch.meshes.find(m => m.skeleton)?.skeleton, fb = sk?.bones.find(b => b.name.startsWith('foot_l'));
    this.ankle = fb ? Math.max(.04, Math.min(.14, fb.getAbsoluteInverseBindMatrix().clone().invert().m[13])) : .08;
    // each foot's own axes, from the bind pose: toward the ball, and up
    this.foot = {}; for (const s of ['l', 'r']) { const b = sk?.bones.find(x => x.name.startsWith('foot_' + s)), bb = sk?.bones.find(x => x.name.startsWith('ball_' + s));
      if (b && bb) { const ib = b.getAbsoluteInverseBindMatrix(), hb = bb.getAbsoluteInverseBindMatrix().clone().invert();
        this.foot[s] = { toe: Vector3.TransformCoordinates(new Vector3(hb.m[12], hb.m[13], hb.m[14]), ib).normalize(), up: Vector3.TransformNormal(new Vector3(0, 1, 0), ib).normalize() }; } }
    this.w = 0; this.wv = 0; this.sw = 0; this.swv = 0;   // weights: surf body, swept arms (and their spring speeds)
    this.v = new Vector3(); this.a = new Vector3(); this.prev = null; this.lean = new Vector3(); this.T = Math.random() * 20;
    this.hipSign = 0; this.hf = null; this.ft = {}; this.lw = 0; this.lwv = 0; this.effort = 0; this.speedK = 0; this.side = 0;
  }
  spring(k, kv, goal, half, dt) { const y = 2 * Math.LN2 / half, j0 = this[k] - goal, j1 = this[kv] + j0 * y, e = Math.exp(-y * dt); this[k] = e * (j0 + j1 * dt) + goal; this[kv] = e * (this[kv] - j1 * y * dt); }

  // motion from where he is each frame (so it is right whatever moved him: the Rush, a jump, a slope)
  sense(dt, s) {
    const p = s.pos; if (!p) return;
    if (!this.prev || Vector3.DistanceSquared(this.prev, p) > 16) { this.prev = p.clone(); this.v.setAll(0); this.a.setAll(0); return; }   // (a teleport is not a speed)
    const vx = (p.x - this.prev.x) / dt, vz = (p.z - this.prev.z) / dt, kv = 1 - Math.exp(-dt / .05), ka = 1 - Math.exp(-dt / .12);
    const ax = (vx - this.v.x) / dt, az = (vz - this.v.z) / dt;
    this.v.x += (vx - this.v.x) * kv; this.v.z += (vz - this.v.z) * kv;
    if (Number.isFinite(ax + az)) { this.a.x += (clamp(ax, -140, 140) - this.a.x) * ka; this.a.z += (clamp(az, -140, 140) - this.a.z) * ka; }
    this.prev.copyFrom(p);
  }

  // ---- the body (legs, hips, lean) and the head; returns nothing, poses the bones in place
  update(dt, s, F, R, U) {
    this.dt = dt;
    this.T += dt; this.sense(dt, s);
    this.loadE = (this.loadE ?? 0) + ((s.load || 0) - (this.loadE ?? 0)) * (1 - Math.exp(-dt / .05));
    const rushing = (!!s.rush || (s.load || 0) > .05 || (!!s.skid && s.ground)) && !s.climb && !s.wall && !s.knocked;   // (the skid stop too: he carves to a halt in the stance)
    // (a move that brings its own whole-body clip - climb, wall run, knocked down, the skid on one knee - takes over at once: easing
    //  the stance out over it would bend his legs through the clip's pose)
    const cut = s.climb || s.wall || s.knocked || s.glide;
    this.spring('w', 'wv', rushing ? 1 : 0, rushing ? .09 : cut ? .025 : .13, dt); this.w = clamp(this.w, 0, 1);
    this.spring('sw', 'swv', (s.rush || (s.load || 0) > .05 || s.dash || (s.skid && s.ground)) && !cut ? 1 : 0, s.rush || (s.load || 0) > .05 || s.dash ? .05 : cut ? .03 : .14, dt);   // (through the skid stop too: the trailing arm stays back, the other goes to the ground) this.sw = clamp(this.sw, 0, 1.05);
    const sp = Math.hypot(this.v.x, this.v.z); this.speedK = clamp(sp / (s.rushTop || 45));
    // lean: the real angle a body takes to hold a turn or a speed change (atan(a / g)), a share of it, capped; eased
    const g = 9.81; let tx = this.a.x / g * SURF.leanK, tz = this.a.z / g * SURF.leanK; const tl = Math.hypot(tx, tz); if (tl > 1e-4) { const k = SURF.leanMax * Math.tanh(tl / SURF.leanMax) / tl; tx *= k; tz *= k; }   // (runs softly up to the most a body can lean, never into a stop)
    const kl = 1 - Math.exp(-dt / .1);
    this.lean.x += (tx - this.lean.x) * kl; this.lean.z += (tz - this.lean.z) * kl; this.lean.y = 0;
    { const f = Vector3.Dot(this.lean, F); if (f > .14) this.lean.subtractInPlace(F.scale((f - .14) * .6)); }   // (speeding up he is folded forward already: tipping the whole of him as well would lay him on the ground)
    const side = Vector3.Dot(this.lean, R), fwd = Vector3.Dot(this.lean, F);   // + = leaning to his right / forward
    this.side = side; this.fwd = fwd;
    const ka = 1 - Math.exp(-dt / .12); this.sideA = (this.sideA ?? 0) + (side - (this.sideA ?? 0)) * ka; this.fwdA = (this.fwdA ?? 0) + (fwd - (this.fwdA ?? 0)) * ka;   // (the arms answer a beat later: smoother)
    // the stroke: which foot is pushing now, and how much he pushes at all
    { const K = SURF.stroke, [a, b] = K.until, gl = clamp((this.speedK - a) / (b - a)), want = s.rush && s.ground ? (1 - .88 * gl) * (1 - clamp(Math.abs(side) * 1.9)) : 0; this.str = (this.str ?? 0) + (want - (this.str ?? 0)) * (1 - Math.exp(-dt / .16));
      if (!s.rush) this.ph = .25; else this.ph = ((this.ph ?? .25) + dt * (K.hz[0] + (K.hz[1] - K.hz[0]) * this.speedK) / 1) % 1; this.glide = gl; }
    // the four beats, as weights
    if (s.rush && !this.wasRush) this.goT = 0; this.wasRush = !!s.rush; this.goT = (this.goT ?? 9) + dt; { const t = this.goT / SURF.launch.t; this.go = s.rush && t < 1 ? Math.sin(Math.PI * Math.min(1, t * 1.6 < .5 ? t * 1.6 : .5 + (t - .3125) * .727)) : 0; }
    { const want = s.rush && s.ground ? clamp((this.speedK - .35) / .35) : 0; this.lng = (this.lng ?? 0) + (want - (this.lng ?? 0)) * (1 - Math.exp(-dt / .22)); }
    { const C = SURF.carve, x = clamp((Math.abs(side) - C.from) / (C.full - C.from)), want = s.rush && s.ground ? x * x * (3 - 2 * x) : 0; this.crv = (this.crv ?? 0) + (want - (this.crv ?? 0)) * (1 - Math.exp(-dt / .08)); }
    this.effort = clamp(Math.abs(side) * 1.6 + Math.max(0, -fwd) * 2);       // how hard he works to stay up (arms and fingers show it)
    if (!this.hf && this.head && s.ground && (s.speed ?? 9) < .3 && !s.rush && !s.dash) {   // (the face's own forward, in head space: once, standing facing ahead)
      this.L.refresh(this.head); this.head.getWorldMatrix().invertToRef(SM); this.hf = Vector3.TransformNormal(F, SM).normalize(); }
    if (this.w > .003) this.body(dt, s, F, R, U, side, fwd);
    if (this.sw > .003) this.look(s, F, U);
  }

  body(dt, s, F, R, U, side, fwd) {
    const DT = dt;
    const L = this.L, w = Math.min(1, this.w), root = L.ch.root.position, T = this.T;
    // 1. hips low, turned side-on (surfer's stance), then the lean: the whole body tips about the point between his feet
    this.stop = (this.stop ?? 0) + ((s.skid ? 1 : 0) - (this.stop ?? 0)) * (1 - Math.exp(-dt / .08));   // the skid stop: turned side-on, sat low, heels dug in (a hockey stop)
    const go = this.go || 0, crv = this.crv || 0, lng = (this.lng || 0) * (1 - this.stop) * (1 - .5 * go);
    const load = this.loadE, sw_ = Math.sin(this.ph * Math.PI * 2), over = SURF.stroke.over * sw_ * this.str * w;   // (sw_ > 0: gliding on the left foot, pushing with the right)
    const drop = (SURF.drop + SURF.dropFast * this.speedK + SURF.dropCharge * (s.charge || 0) + (.24 + SURF.skid.low) * this.stop + .10 * load + .03 * this.str * Math.abs(sw_) + SURF.launch.low * go + SURF.long.low * lng + SURF.carve.low * crv + (lng + this.stop) * .010 * Math.sin(T * 2.6)) * w;
    // (where the clip and the feet layer put each ankle, before anything here moves: while the stance eases in or out the foot goes
    //  between THAT spot and the stance spot, so it never sinks into the ground when the hips are partly lowered)
    for (const sd of ['l', 'r']) { L.refresh(this.leg[sd].ft); (this.leg[sd].was || (this.leg[sd].was = new Vector3())).copyFrom(this.leg[sd].ft.getAbsolutePosition()); }
    L.refresh(this.pel); const P0 = this.pel.getAbsolutePosition().clone();
    const lSide = Math.sign(Vector3.Dot(this.leg.l.up.getAbsolutePosition().subtract(this.leg.r.up.getAbsolutePosition()), R)) || -1;
    this.pel.setAbsolutePosition(P0.subtract(U.scale(drop)).addInPlace(R.scale(lSide * over)).addInPlace(F.scale(.10 * load * w - .05 * w - SURF.long.sit * lng * w - SURF.skid.sit * this.stop * w + .06 * go * w)));
    if (!this.hipSign) {   // (which way is 'lead hip forward' on this rig: try it, keep the answer)
      const a0 = Vector3.Dot(this.leg.l.up.getAbsolutePosition(), F); this.pel.rotate(U, .2, Space.WORLD); L.refresh(this.leg.l.up);
      const a1 = Vector3.Dot(this.leg.l.up.getAbsolutePosition(), F); this.pel.rotate(U, -.2, Space.WORLD); this.hipSign = a1 > a0 ? 1 : -1; }
    const hip = (SURF.hips + .75 * this.stop + SURF.long.hips * lng * (1 - .6 * crv) - .22 * go) * w * this.hipSign; this.pel.rotate(U, hip, Space.WORLD);
    { const into = SURF.carve.twist * crv * Math.sign(side) * w; for (const sp of this.spine) sp?.rotate(U, -hip / 3 * (1 - .35 * lng) + into / 3, Space.WORLD); }           // (the chest turns back to face the way he goes)
    // the fold: from the hips first, the rest along the spine, so the back stays one long line; and the shoulders rock over the gliding foot
    { const fold = ((SURF.fold + SURF.foldFast * this.speedK + .10 * load + SURF.launch.fold * go + SURF.long.fold * lng) * (1 - .8 * this.stop) * (1 - .35 * clamp(-fwd * 2)) - SURF.skid.back * this.stop) * w; if (!this.foldSign) { L.refresh(this.spine[2]); const a0 = Vector3.Dot(this.spine[2].getAbsolutePosition(), F); this.pel.rotate(R, .15, Space.WORLD); L.refresh(this.spine[2]); this.foldSign = Vector3.Dot(this.spine[2].getAbsolutePosition(), F) > a0 ? 1 : -1; this.pel.rotate(R, -.15, Space.WORLD); }
      this.pel.rotate(R, this.foldSign * fold * .62, Space.WORLD); for (const sp of this.spine) sp?.rotate(R, this.foldSign * fold * .38 / 3, Space.WORLD);
      const rock = .16 * sw_ * this.str * w * lSide; for (const sp of this.spine) { sp?.rotate(F, -rock / 3, Space.WORLD); sp?.rotate(U, rock * .5, Space.WORLD); } }
    const tilt = this.lean.scale(w), ang = tilt.length();
    if (ang > 1e-4) {
      const axis = Vector3.Cross(U, tilt).normalize(), pivot = new Vector3(root.x, root.y, root.z);
      L.refresh(this.pel); const pp = this.pel.getAbsolutePosition().subtract(pivot);
      const q = Quaternion.RotationAxis(axis, ang); pp.rotateByQuaternionToRef(q, SV); this.pel.setAbsolutePosition(pivot.add(SV)); this.pel.rotate(axis, ang, Space.WORLD);
    }
    L.refresh(this.pel);
    // 2. feet on the stance spots, skimming; the stance widens in a hard carve; knees forward and a little out
    const wide = 1 + .5 * Math.min(1, Math.abs(side) * 2), sway = .012 * Math.sin(T * 2.3) + .008 * Math.sin(T * 3.7 + 1) + .006 * Math.sin(T * 6.1 + 2);
    const sgn = { l: Math.sign(Vector3.Dot(this.leg.l.up.getAbsolutePosition().subtract(this.leg.r.up.getAbsolutePosition()), R)) || -1 }; sgn.r = -sgn.l;
    const edge = U.add(this.lean.scale(.6)).normalize();
    for (const sd of ['l', 'r']) {
      const lead = sd === 'l', K = SURF.stroke, q = lead ? this.ph + .5 : this.ph, t = ((q % 1) + 1) % 1, push = t < .5 ? Math.sin(Math.PI * t) ** 1.3 : 0, home = t > .30 && t < .75 ? Math.sin(Math.PI * (t - .30) / .45) : 0;   // (push: out to the side and back again; home: the foot off the ice on its way in)
      const outside = clamp(-side * sgn[sd] * 1.6), inside = clamp(side * sgn[sd] * 1.6), g1 = 1 - .55 * this.str;                       // (in a turn the outside leg goes long, the inside one folds under him)
      const f = (lead ? SURF.lead + SURF.long.lead * lng + SURF.launch.lead * go + SURF.skid.lead * this.stop : -SURF.back - SURF.long.back * lng - SURF.launch.back * go + .16 * this.stop) * (1 + .1 * this.speedK) * g1 * (1 - .4 * outside) - K.back * push * this.str - (lead ? 0 : .12 * load), lat = sgn[sd] * (SURF.width * wide * (1 - .55 * this.str) * (1 - .35 * lng) + K.out * push * this.str + .30 * outside - .05 * inside + (lead ? 0 : .10 * load));
      const hover = (SURF.hover + (lead ? sway : -sway * .7)) * (1 - .8 * load) + (s.ground ? 0 : .08) + K.lift * home * this.str * 1.6;
      const Tg = root.add(F.scale(f)).addInPlace(R.scale(lat)).addInPlace(U.scale(this.ankle + hover));
      // over rolling ground each foot skims ITS ground (a rise under the lead foot lifts it); over water or off a ledge the land is far
      // below: then his own level. Kept within what a leg can reach from the hips
      if (s.ground && s.world?.groundAt) {
        // on a steep bank the ground beside him can be far above or below his hips: bring that foot in toward his middle (a narrower,
        // shorter stance, the way anyone stands across a slope) until its ground is within what a leg can reach
        let gy = Math.max(s.world.groundAt(Tg.x, Tg.z), s.waterY ?? -1e9);
        for (let k = 0; k < 4 && (gy > root.y + .42 || gy < root.y - .3); k++) { Tg.x = root.x + (Tg.x - root.x) * .55; Tg.z = root.z + (Tg.z - root.z) * .55; gy = Math.max(s.world.groundAt(Tg.x, Tg.z), s.waterY ?? -1e9); }
        Tg.y = clamp(gy, root.y - .35, root.y + .6) + this.ankle + hover; }   // (a knee can fold that far: on a side slope the uphill foot comes right up)
      // (each foot's spot is eased a touch, kept relative to his body so it never lags at 45 m/s: a step in the ground reads as a
      //  quick lift, never a one-frame jerk of the knee)
      if (w < .999) Vector3.LerpToRef(this.leg[sd].was, Tg, w, Tg);   // (easing in or out: between the clip's spot and the stance spot)
      const o = this.ft[sd] || (this.ft[sd] = Tg.subtract(root)); const ko = 1 - Math.exp(-dt / .035); o.x += (Tg.x - root.x - o.x) * ko; o.y += (Tg.y - root.y - o.y) * ko; o.z += (Tg.z - root.z - o.z) * ko;
      if (this.w < .02) o.copyFrom(Tg.subtract(root)); Tg.copyFrom(root).addInPlace(o);
      const pole = F.scale(1).addInPlace(R.scale(sgn[sd] * .3)).normalize();
      const g = this.leg[sd], B = [g.up, g.lo, g.ft]; if (B.some(b => !b?.rotationQuaternion)) continue;
      B.forEach((b, i) => { g.clip[i].copyFrom(b.rotationQuaternion); b.rotationQuaternion.copyFrom(g.rest[i]); }); L.refresh(g.ft);
      this.solve(g, Tg, pole, 1);
      // the foot: lead points ahead, turned in a touch; back foot turned out (the surfer's stance); both tip onto their edges with the lean
      const turn0 = lead ? -.25 * sgn[sd] : .95 * sgn[sd], turn = turn0 + (1.35 * sgn.r - turn0) * this.stop, fd = F.scale(Math.cos(turn)).addInPlace(R.scale(Math.sin(turn))).normalize();
      if (this.foot[sd]) L.orientNode(g.ft, this.foot[sd].toe, this.foot[sd].up, fd, edge, .9 * w);
      // over the clip, by weight (shortest way round)
      B.forEach((b, i) => { const q = b.rotationQuaternion; if (!Number.isFinite(q.w + q.x + q.y + q.z)) q.copyFrom(g.clip[i]); else if (i === 2 && w < .999) Quaternion.SlerpToRef(g.clip[i], q, w, q); }); L.refresh(g.ft);   // (thigh and calf: always the solve, to the blended spot; the foot's turn blends)
    }
  }
  // 2-bone IK for a leg (thigh -> calf -> foot), the same maths as the arms (limbs.js)
  solve(g, T, pole, w) {
    const L = this.L, S = g.up.getAbsolutePosition().clone(), K = g.lo.getAbsolutePosition(), A = g.ft.getAbsolutePosition();
    const Lu = Vector3.Distance(S, K), Lf = Vector3.Distance(K, A), D = T.subtract(S); let d = D.length(); if (!(d > 1e-4)) return;
    const dir = D.scale(1 / d); d = clamp(d, .1, (Lu + Lf) * .995);
    // (never ask a bone to swing round more than ~130 deg in one go: near 180 the turn has no clear axis and the knee flips)
    const pl = pole.subtract(dir.scale(Vector3.Dot(pole, dir))); if (pl.lengthSquared() < 1e-6) return; pl.normalize();
    const c = clamp((Lu * Lu + d * d - Lf * Lf) / (2 * Lu * d), -1, 1), sn = Math.sqrt(1 - c * c);
    L.aim(g.up, g.lo, S.add(dir.scale(Lu * c)).addInPlace(pl.scale(Lu * sn)), w); L.aim(g.lo, g.ft, S.add(dir.scale(d)), w);
  }

  // ---- 0.54 THE RUNNING LEAP: a jump at a run keeps RUNNING in the air (a long jumper's hitch-kick, the air-run in Fortnite's and
  // anime's big leaps): the legs cycle, knee driving forward and the foot coming up behind, and the arms swing high and wide in big
  // opposite circles, the way a long jumper keeps the body from tipping forward. It eases in just after take-off and out just before the
  // landing, so the landing clip takes it. Legs solved from their rest pose like the stance (no flips). leap: 0..1 (how much of a run)
  leap(dt, s, F, R, U, sgn, armW) {
    const want = !s.ground && (s.leap || 0) > .3 && !s.rush && !s.wall && !s.vault && !s.climb && !s.glide && !s.dash && (s.height ?? 9) > (s.vy < 0 ? .55 : .15);
    this.spring('lw', 'lwv', want ? 1 : 0, want ? .07 : .05, dt); this.lw = clamp(this.lw ?? 0, 0, 1);
    if (this.lw < .003) { this.lph = 0; return 0; }
    const L = this.L, w = this.lw, root = L.ch.root.position;
    this.lph = (this.lph ?? 0) + dt * Math.PI * 2 * 1.7;   // ~1.7 cycles a second
    for (const sd of ['l', 'r']) {
      const g = this.leg[sd], B = [g.up, g.lo, g.ft]; if (B.some(b => !b?.rotationQuaternion)) continue;
      L.refresh(g.ft); (g.was || (g.was = new Vector3())).copyFrom(g.ft.getAbsolutePosition());
      const th = this.lph + (sd === 'l' ? 0 : Math.PI), hip = g.up.getAbsolutePosition().clone(), c = Math.cos(th), sn = Math.sin(th);
      // the foot's loop under the hip: forward and low (reaching), up behind (heel toward the seat), knee driving through
      const T = hip.add(F.scale(.36 * c)).addInPlace(U.scale(-.78 + (sn > 0 ? .30 * sn : .08 * sn) + (c < 0 ? .12 * -c : 0))).addInPlace(R.scale(sgn[sd] * .04));
      Vector3.LerpToRef(g.was, T, w, T);
      B.forEach((b, i) => { g.clip[i].copyFrom(b.rotationQuaternion); b.rotationQuaternion.copyFrom(g.rest[i]); }); L.refresh(g.ft);
      this.solve(g, T, F.add(U.scale(.1)).normalize(), 1);
      B.forEach((b, i) => { const q = b.rotationQuaternion; if (!Number.isFinite(q.w + q.x + q.y + q.z)) q.copyFrom(g.clip[i]); else if (i === 2) Quaternion.SlerpToRef(g.clip[i], q, w, q); }); L.refresh(g.ft);
    }
    // arms: big, high, opposite circles (each arm against the leg on its own side)
    for (const sd of ['l', 'r']) { const ww = w * (armW[sd] ?? 1); if (ww < .003) continue;
      const th = this.lph + (sd === 'l' ? Math.PI : 0), S = L.arm[sd][0].node.getAbsolutePosition();
      const T = S.add(U.scale(.30 + .22 * Math.sin(th))).addInPlace(F.scale(.26 * Math.cos(th))).addInPlace(R.scale(sgn[sd] * (.28 + .06 * Math.sin(th))));
      L.reach(sd, T, R.scale(sgn[sd] * .7).addInPlace(F.scale(-.4)).addInPlace(U.scale(-.3)).normalize(), ww); }
    return w;
  }

  // ---- the arms behind him (Rush and flash step), balancing. armW: how much each arm may do (the gun arm less while aiming)
  arms(s, F, R, U, sgn, armW, gunR = false) {
    const L = this.L, w = Math.min(1, this.sw); if (w < .003) return;
    const T = this.T, side = this.sideA ?? 0, fwd = this.fwdA ?? 0;
    for (const sd of ['l', 'r']) {
      const ww = w * armW[sd]; if (ww < .003) continue;
      const inside = side * sgn[sd];                                          // + = this arm is on the inside of the lean
      const k = sd === 'l' ? 0 : 1.9, wob = .05 * Math.sin(T * 1.7 + k) + .03 * Math.sin(T * 4.3 + k * 2);
      let down = SURF.armDown + .4 * Math.max(0, inside) - .32 * Math.max(0, -inside) + wob - .25 * Math.max(0, fwd) * this.speedK;
      let out = SURF.armOut + .28 * Math.max(0, -inside) + .4 * Math.max(0, -fwd) + .03 * Math.sin(T * 2.6 + k);
      // the stroke swings them: the arm on the side that pushes goes forward and across, the other one flies back and up. Loading, both are drawn back and low
      const sg = Math.sin(this.ph * Math.PI * 2) * (sd === 'l' ? -1 : 1), swing = (this.str || 0) * sg, fore = clamp(swing); down += .55 * clamp(swing) - .45 * clamp(-swing); out += .22 * Math.abs(swing); down += .30 * (this.loadE || 0); out += .10 * (this.loadE || 0);
      const ch = s.charge || 0; down -= .45 * ch; out += .15 * ch;   // (0.54 a charging Rush jump: the arms load up and back behind him, ready to throw him up)
      down = clamp(down, -.5, 1.1); out = clamp(out, .05, 1.2);
      const dir = F.scale(-Math.cos(down) * Math.cos(out)).addInPlace(U.scale(-Math.sin(down))).addInPlace(R.scale(sgn[sd] * Math.sin(out) * Math.cos(down))).normalize();
      const arm = L.arm[sd], S = arm[0].node.getAbsolutePosition(), len = (Vector3.Distance(S, arm[1].node.getAbsolutePosition()) + Vector3.Distance(arm[1].node.getAbsolutePosition(), arm[2].node.getAbsolutePosition())) * .95;
      const A = this.armRest[sd]; if (A.B.some(b => !b?.rotationQuaternion)) continue;
      A.B.forEach((b, i) => { A.clip[i].copyFrom(b.rotationQuaternion); if (!(gunR && sd === 'r' && i === 2)) b.rotationQuaternion.copyFrom(A.rest[i]); }); L.refresh(A.B[2]);
      const to = S.add(dir.scale(len)); if (fore > .01) Vector3.LerpToRef(to, S.add(F.scale(.30)).addInPlace(U.scale(-.36)).addInPlace(R.scale(-sgn[sd] * .10)), fore, to);
      // (0.126 gliding: the front arm bent across him, a guard; the back one low and long behind, fingertips just over the ground. In a hard turn the inside hand goes down ON the ground)
      const lng = (this.lng || 0) * (1 - (this.stop || 0)) * (1 - (this.go || 0)) * (1 - (this.str || 0) * .7) * (1 - (s.charge || 0)), gd = s.world?.groundAt ? Math.max(s.world.groundAt(L.ch.root.position.x, L.ch.root.position.z), s.waterY ?? -1e9) : L.ch.root.position.y, base = Math.abs(gd - L.ch.root.position.y) < .5 ? gd : L.ch.root.position.y;
      const guard = sd === 'l' ? lng : 0, trail = sd === 'r' ? lng : 0, touch = s.ground ? (this.crv || 0) * clamp((inside - .1) / .2) : 0, rest = 0;
      if (guard > .01) Vector3.LerpToRef(to, S.add(F.scale(.27 + .02 * Math.sin(T * 2.1))).addInPlace(U.scale(-.20 + .015 * Math.sin(T * 2.6))).addInPlace(R.scale(-sgn[sd] * .16)), guard * (1 - touch), to);
      if (trail > .01) { const q = S.add(F.scale(-.40)).addInPlace(R.scale(sgn[sd] * .16)); q.y = Math.max(base + .10 + .03 * Math.sin(T * 5.3), S.y - .50); Vector3.LerpToRef(to, q, trail * (1 - touch), to); }
      if (touch > .01) { const q = L.ch.root.position.add(R.scale(sgn[sd] * (SURF.carve.hand + .30 * Math.abs(side)))).addInPlace(F.scale(.02)); q.y = base + .05; Vector3.LerpToRef(to, q, touch, to); }
      L.reach(sd, to, U.scale(-.75 + 1.0 * touch).addInPlace(R.scale(sgn[sd] * (.45 + .5 * guard))).addInPlace(F.scale(.15 - .5 * touch)), 1);
      // palms up and a little in, fingers long and trailing a touch upward in the wind
      if (!(gunR && sd === 'r')) L.orient(sd, (touch > .3 ? F.scale(-.75).addInPlace(U.scale(-.35)).addInPlace(R.scale(sgn[sd] * .4)) : guard > .4 ? U.scale(.75).addInPlace(F.scale(.35)).addInPlace(R.scale(-sgn[sd] * .5)) : dir.add(U.scale(.2 - .25 * trail))).normalize(),   // (a gun hand keeps its grip's turn: the pistol just trails)
        (touch > .3 ? U.scale(-.9).addInPlace(F.scale(.3)) : guard > .4 ? F.scale(.9).addInPlace(R.scale(sgn[sd] * .2)) : U.scale(.8 - 1.6 * trail).addInPlace(R.scale(-sgn[sd] * .45)).addInPlace(F.scale(.1))).normalize(), .85);
      A.B.forEach((b, i) => { const q = b.rotationQuaternion; if (!Number.isFinite(q.w + q.x + q.y + q.z)) q.copyFrom(A.clip[i]); else if (ww < .999) Quaternion.SlerpToRef(A.clip[i], q, ww, q); }); L.refresh(A.B[2]);
    }
  }

  // ---- the head on the crosshair: chest a little, neck more, head the rest
  look(s, F, U, max = SURF.look) {
    const L = this.L, w = Math.min(1, this.sw); if (!this.head || !this.neck) return;
    L.refresh(this.head);
    if (!this.hf) return;
    const tgt = this.aimAt || s.aimPt ||   // (aimAt: tests point the head somewhere fixed)
      this.head.getAbsolutePosition().add(F.scale(30)), steps = [[this.spine[2], .2], [this.neck, .4], [this.head, 1]];
    let total = 0;
    for (const [nd, frac] of steps) {
      if (!nd) continue; L.refresh(this.head);
      const hp = this.head.getAbsolutePosition(), fd = Vector3.TransformNormal(this.hf, this.head.getWorldMatrix()).normalize(), dd = tgt.subtract(hp).normalize();
      const axis = Vector3.Cross(fd, dd), sn = axis.length(); if (sn < 1e-4) break; axis.scaleInPlace(1 / sn);
      let ang = Math.atan2(sn, Vector3.Dot(fd, dd)) * frac; ang = Math.min(ang, Math.max(0, max - total)); total += ang;
      nd.rotate(axis, ang * w, Space.WORLD);
    }
    L.refresh(this.head);
  }
}
