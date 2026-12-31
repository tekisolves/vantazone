// LIMBS (0.49): arms and hands that act, for every character. Runs last each frame, on top of the clips, the style layer
// (world/style.js) and the feet, so it sees the finished pose and only adds what was missing:
//
//   1. FOLLOW-THROUGH (all characters). Each arm bone follows its pose through a critically damped spring, the hand a little
//      later than the forearm and the forearm a little later than the upper arm. That delay down the chain is what animators
//      call overlapping action / follow-through (Disney's 12 principles; Richard Williams, "The Animator's Survival Kit":
//      "the hand drags behind the forearm"). Without it every joint arrives at the same instant: the action-figure look.
//      Springs after Daniel Holden ("Spring-It-On", 2021): exact, so they feel the same at 20 FPS on a phone and at 144.
//      Never while the gun is up: the sights must stay exactly where the aim put them.
//   2. ARM ACTING (the hero). Placed by 2-bone IK on top of the pose, eased in and out:
//      JUMP   take-off: both arms drive up (the arm swing that powers a real jump); the top: arms open wide for balance;
//             a high or risky drop: arms up and out, fingers spread; just before landing: arms reach forward to take it.
//             Everything scales with how big the jump is, so a hop stays a hop and a cliff jump is a moment.
//      DASH / RUSH  the arms sweep back with flat "blade" hands and trail on springs; carving hard, the inside hand reaches
//             for the ground; the skid stop on one knee puts the free hand flat on the ground, fingers spread to take it.
//      GRASS  walking or running through the tall silver grass, the free hand drifts out and the fingertips brush the
//             plumes, which bend under it; leaving the grass the hand comes back in and closes (Ghost of Tsushima).
//   3. HANDS (world/hands.js): the right shape for each moment (gun grip, trigger discipline, support grip, running hand,
//      knife-hand sprint, spread in the air, flat on the ground), with the closing roll and finger drag done there.
//
// Used by world/character.js: every Character gets `this.limbs = new Limbs(this, { hero })`; player.js calls limbs.feel({...}).
import { Palms } from './palms.js';
import { beatDt } from './beat.js';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Space } from '@babylonjs/core/Maths/math.axis';
import { Hand, FINGER_NAMES, SHAPES } from './hands.js';
import { Smooth } from './smooth.js';
import { Anatomy } from './anatomy.js'; import { Hinges } from './hinge.js'; import { Contact } from './contact.js'; import { Tips } from './tips.js';
import { Surf } from './surf.js';
import { Alive } from './alive.js';
import { Human } from './human.js';
import { BlowForm } from './form.js';
const SIGN_UP = 1;   // (0.56: a world rotation of the chest about his right axis by + bends him forward, as the skid-stop lean below; - lifts the chest)

// how long each arm bone takes to get half way to its pose (s). Small on purpose: at a sprint the arms swing 1.7 times a
// second, and a lag much longer than this would eat the swing instead of adding a whip to it
const LAG = { upperarm: .016, lowerarm: .028, hand: .042 };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;

// critically damped spring on a rotation (Holden): q moves toward goal, v = angular velocity (scaled axis-angle)
const _d = new Quaternion(), _e = new Quaternion(), _i = new Quaternion(), _v = new Vector3(), _j1 = new Vector3(), _t = new Vector3();
function toAA(q, out) { const w = clamp(q.w, -1, 1), s = Math.sqrt(Math.max(0, 1 - w * w)), a = 2 * Math.acos(w); if (s < 1e-6) return out.set(q.x * 2, q.y * 2, q.z * 2); return out.set(q.x / s * a, q.y / s * a, q.z / s * a); }
function fromAA(v, out) { const a = v.length(); if (a < 1e-8) return out.set(v.x / 2, v.y / 2, v.z / 2, 1).normalize(); const s = Math.sin(a / 2) / a; return out.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); }
function springQ(q, v, goal, half, dt) {
  const y = 2 * Math.LN2 / half, e = Math.exp(-y * dt);
  Quaternion.InverseToRef(goal, _i); q.multiplyToRef(_i, _d); if (_d.w < 0) _d.scaleInPlace(-1);   // (shortest way round)
  toAA(_d, _v);                                                     // j0 = how far off, as an angle about an axis
  _v.scaleToRef(y, _t); _j1.copyFrom(v).addInPlace(_t);            // j1 = v + j0 y   (0.50: scratch vectors, no garbage)
  _j1.scaleToRef(dt, _t); _v.addInPlace(_t).scaleInPlace(e); fromAA(_v, _e); _e.multiplyToRef(goal, q);
  _j1.scaleToRef(y * dt, _t); v.subtractInPlace(_t).scaleInPlace(e);
}

// scratch objects (0.50: no new objects every frame)
const SM = new Matrix(), SV1 = new Vector3(), SV2 = new Vector3(), SV3 = new Vector3(), SQ = new Quaternion(), QI = Quaternion.Identity();

// 0.60 what the hands do in each captured clip (M_...)
const CLIP_HANDS = [[/^M_(Swing|Hang)/, 'grip'], [/^M_(Backflip|Tumble)/, 'run'],   /* 0.127 round the bar: his hands hung open on it */ [/^M_Stance2/, 'run'], [/^M_Stance3/, 'blade'], /* (0.106 the interceptor's hands are loose, the open hand's are knives) */ [/^M_(Jab|Punch|Combo|Hook|Roundhouse|Kick|Knee|Block|Power_Up|Low|Stance)/, 'fist'], [/^M_Art/, 'blade'], [/^M_Area/, 'spread'], [/^M_(Dodge|Kip)/, 'open'], [/^M_(Hit|Stunned)/, 'spread']];
export const clipHands = F => CLIP_HANDS.find(([r]) => r.test(F))?.[1] || null;

// 0.127 HIS BODY ON A WALL. level: how much of the chest's side to side rocking goes (running on the ground too) | steady: how much of the hips' bounce is taken out (1 = all), settle: s for their average | arm: the outer arm, for balance:
// out, up, ahead = its direction (out = straight off the wall), long = share of its full length (1 = locked), tip = how far it tips up and down, sweep = forward and back (rad), hz = how often
export const WALL_BODY = { level: .7, steady: .82, settle: .35, twist: .012, arm: { out: 1, up: .10, ahead: -.10, long: .985, tip: .075, sweep: .06, hz: .85 } };

export class Limbs {
  constructor(ch, { hero = false } = {}) {
    this.ch = ch; this.hero = hero; this.scene = ch.scene;
    const n = b => ch.nodes[b + '_' + ch.tag];
    this.hands = { l: new Hand(ch, 'l'), r: new Hand(ch, 'r') }; ch.hands = this.hands;
    this.arm = {}; for (const s of ['l', 'r']) this.arm[s] = ['upperarm', 'lowerarm', 'hand'].map(b => ({ node: n(b + '_' + s), half: LAG[b], q: null, v: new Vector3() }));
    this.chest = n('spine_03'); this.neck = n('neck_01'); this.pel = n('pelvis');
    // 0.50 TORSO FOLLOW-THROUGH: the chest settles a beat after the hips, the neck after the chest, the head last ("successive breaking
    // of joints", Richard Williams). Tiny lags: weight, not wobble
    this.torso = [['spine_03', .018], ['neck_01', .026], ['Head', .034]].map(([b, half]) => ({ node: n(b), half, q: null, v: new Vector3() }));
    this.clav = [n('clavicle_l'), n('clavicle_r')];
    this.effort = 0; this.breath = Math.random() * 6;   // 0.50 EFFORT BREATHING (see breathe())
    this.s = {};                        // what the player told us this frame (feel)
    this.w = { air: 0, grass: 0, plant: 0, carve: 0, rush: 0, lagBoost: 0, startle: 0, clench: 0, gripL: 0, bolt: 0, throw: 0, ward: 0, coil: 0, strike: 0, hook: 0, guard: 0, fly: 0, lead: 0, wing: 0 };   // eased weights
    this.vel = {};
    this.force = null;                  // (tests: { l: 'fist', r: 'open' } forces hand shapes)
    this.grip = null; this.support = null;   // gun grip shapes, solved once the gun is in the hand
    this.lastFire = -9; this.T = 0; this.prevYaw = null; this.wasGrass = 0;
    if (hero) this.contact = new Contact(this, closeOn);   // 0.127 hands and feet that touch what they hold and stand on (world/contact.js)
    this.hinge = new Hinges(this);                 // 0.126 elbows and knees fold one way only (world/hinge.js)
    this.anatomy = new Anatomy(this);              // 0.52 shoulder rhythm + forearm twist, last (world/anatomy.js)
    this.human = hero ? new Human(this) : null; this.alive = new Alive(this, springQ);         // 0.61 loose wrists, shoulders, the wave up the spine, no two strides the same (world/alive.js)
    if (hero) this.palms = new Palms(this);        // his free hands push him along (world/palms.js)
    if (hero) this.surf = new Surf(this);          // 0.52 the Rush body: surf stance, carve lean, balancing arms, head on the crosshair (world/surf.js)
    this.scene.onAfterAnimationsObservable.add(() => { try { this.tick(); } catch (e) { this.err = e; throw e; } });
  }
  // 0.50 forget all motion memory at once (world/guard.js, after a bad pose)
  reset() { this.smooth?.reset(); this.ch.hips?.reset(); for (const b of [...(this._lim || []), ...(this._limL || [])]) b.q = null; for (const a of [...this.arm.l, ...this.arm.r, ...this.torso]) { a.q = null; a.v.setAll(0); } this.effort = 0; this.alive?.reset(); this.hands.l.reset(); this.hands.r.reset(); for (const k in this.vel) this.vel[k] = 0; this.prevYaw = null; }
  // player.js, every frame (hero only): { ground, vy, height, speed, rush, dash, skid, slide, grass, aiming, carry, stow, yaw, world, pos }
  feel(s) { this.s = s; }
  // a shot: the trigger finger presses (combat.js / gun.fire())
  fired() { this.hands.r.squeeze = 1; this.lastFire = this.T; }
  // ---- 2-bone IK (shoulder -> elbow -> hand), worked in each bone's PARENT space so the glTF mirror can't flip it
  aim(bone, child, P, w) {
    bone.parent.getWorldMatrix().invertToRef(SM); P.subtractToRef(bone.getAbsolutePosition(), SV1); Vector3.TransformNormalToRef(SV1, SM, SV2); SV2.normalize();
    child.position.rotateByQuaternionToRef(bone.rotationQuaternion, SV3).normalize();
    if (SV2.lengthSquared() < .5 || SV3.lengthSquared() < .5) return;   // (0.50: no turn toward a zero-length direction: that is how bad numbers are born)
    Quaternion.FromUnitVectorsToRef(SV3, SV2, SQ); if (w < .999) Quaternion.SlerpToRef(QI, SQ, w, SQ);
    SQ.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion); this.refresh(child);
  }
  _restOf(node) { const sk = this.ch.meshes.find(m => m.skeleton)?.skeleton, b = sk?.bones.find(x => x._linkedTransformNode === node), q = new Quaternion(); if (b) b.getRestPose().decompose(undefined, q); else q.copyFrom(node.rotationQuaternion); return q; }
  refresh(x) { const c = this._chain || (this._chain = []); c.length = 0; while (x) { c.push(x); x = x.parent; } for (let i = c.length - 1; i >= 0; i--) c[i].computeWorldMatrix(true); }
  // 0.52: solved from the arm's REST turn at full weight, then laid over the pose by weight. Solving from the pose itself (as before)
  // took the shortest turn from wherever the clip had the arm; for a target on the far side (arm swinging forward, target behind,
  // ~180 deg) that turn has no clear axis and the forearm could flip over in one frame (seen landing a 9 m charged jump)
  reach(side, T, pole, w) {
    if (w < .003) return; const [up, lo, ha] = this.arm[side].map(a => a.node);
    if (this.clipReach) return this.reachFrom(up, lo, ha, T, pole, w);   // (tests: the old way, to compare)
    if (!this._rest) { const sk = this.ch.meshes.find(m => m.skeleton)?.skeleton; this._rest = {}; for (const sd of ['l', 'r']) this._rest[sd] = this.arm[sd].slice(0, 2).map(a => { const b = sk?.bones.find(x => x._linkedTransformNode === a.node), q = new Quaternion(); if (b) b.getRestPose().decompose(undefined, q); else q.copyFrom(a.node.rotationQuaternion); return q; }); this._clip = [new Quaternion(), new Quaternion()]; }
    if (!up?.rotationQuaternion || !lo?.rotationQuaternion) return;
    this._clip[0].copyFrom(up.rotationQuaternion); this._clip[1].copyFrom(lo.rotationQuaternion);
    up.rotationQuaternion.copyFrom(this._rest[side][0]); lo.rotationQuaternion.copyFrom(this._rest[side][1]); this.refresh(ha);
    const hq = ha.rotationQuaternion;   // (the hand keeps its own turn on the forearm)
    this.reachFrom(up, lo, ha, T, pole, 1);
    for (const [i, b] of [[0, up], [1, lo]]) { const q = b.rotationQuaternion; if (!Number.isFinite(q.w + q.x + q.y + q.z)) q.copyFrom(this._clip[i]); else if (w < .999) Quaternion.SlerpToRef(this._clip[i], q, w, q); }
    this.refresh(ha); return hq;
  }
  reachFrom(up, lo, ha, T, pole, w, full = .985) {
    const S = up.getAbsolutePosition().clone(), Lu = Vector3.Distance(S, lo.getAbsolutePosition()), Lf = Vector3.Distance(lo.getAbsolutePosition(), ha.getAbsolutePosition());
    const D = T.subtract(S); let d = D.length(); const dir = D.scale(1 / Math.max(d, 1e-4)); d = clamp(d, .12, (Lu + Lf) * full);
    const pl = pole.subtract(dir.scale(Vector3.Dot(pole, dir))); if (pl.lengthSquared() < 1e-6) return; pl.normalize();   // (0.50: a pole straight along the arm has no answer: skip)
    const c = clamp((Lu * Lu + d * d - Lf * Lf) / (2 * Lu * d), -1, 1), s = Math.sqrt(1 - c * c);
    this.aim(up, lo, S.add(dir.scale(Lu * c)).addInPlace(pl.scale(Lu * s)), w); this.aim(lo, ha, S.add(dir.scale(d)), w);
  }
  // turn the hand so its fingers point along `fdir` and its palm faces `pdir` (world), by weight. Worked in the parent's space
  // with two directions at once (a frame), so the second never undoes the first
  orient(side, fdir, pdir, w) { this.orientNode(this.arm[side][2].node, new Vector3(0, 1, 0), new Vector3(side === 'r' ? -1 : 1, 0, 0), fdir, pdir, w); }
  // 0.52 the same for any bone: turn `nd` so its local axis `a` points along world `fdir` and local `b` toward world `pdir`, by weight
  orientNode(nd, a, b, fdir, pdir, w) {
    if (w < .003 || !nd?.rotationQuaternion) return; nd.computeWorldMatrix(true); const inv = Matrix.Invert(nd.parent.getWorldMatrix()), hw = nd.getWorldMatrix();
    const P = v => Vector3.TransformNormal(v, inv).normalize();
    const frame = (a, b) => { const x = a.normalize(), y = b.subtract(x.scale(Vector3.Dot(b, x))).normalize(), z = Vector3.Cross(x, y); return Matrix.FromValues(x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, 0, 0, 0, 1); };
    const A = frame(P(Vector3.TransformNormal(a, hw)), P(Vector3.TransformNormal(b, hw))), B = frame(P(fdir), P(pdir));
    const Rm = A.transpose().multiply(B), q = Quaternion.FromRotationMatrix(Rm);   // (row vectors: v A^T B takes A's frame onto B's)
    if (!Number.isFinite(q.w + q.x + q.y + q.z)) return;
    Quaternion.SlerpToRef(Quaternion.Identity(), q, w, q); q.multiplyToRef(nd.rotationQuaternion, nd.rotationQuaternion); this.refresh(nd);
  }
  ease(k, v, tau, dt) { this.w[k] += (v - this.w[k]) * (1 - Math.exp(-dt / tau)); }
  // critically damped ease for a weight (starts and lands softly)
  spring(k, v, half, dt) { const y = 2 * Math.LN2 / half, j0 = this.w[k] - v, j1 = (this.vel[k] || 0) + j0 * y, e = Math.exp(-y * dt); this.w[k] = e * (j0 + j1 * dt) + v; this.vel[k] = e * ((this.vel[k] || 0) - j1 * y * dt); }

  tick() {
    const ch = this.ch; if (ch.off || ch.parked || ch.beat?.skip) return;
    const dt = beatDt(ch, this.scene) * (this.scene.animationTimeScale ?? 1); this.T += dt;
    if (dt <= 0) return;
    const st = ch.style, dead = ch.state.F === 'Death01' || (ch.dead > 0);
    // far troopers (beyond the detail range: a few pixels) keep their last hand pose: no work
    if (!this.hero && ch.det === false) return;
    if (this.hero && st && !dead) { this.act(dt); this.breathe(dt); }
    const lv = dead ? null : this.lively(); if (lv) { this.alive.body(dt, lv.v, lv.free, lv.moving); if (this.hero) this.alive.momentum(dt, this.s?.pos, lv.loose); }
    if (lv && this.hero) this.levelTrunk(dt, lv.free);
    this.followThrough(dt, dead);
    if (lv && this.hero) this.alive.level(dt);
    if (lv) this.alive.wrists(dt, lv.loose, lv.moving);
    this.shapeHands(dt, dead);
    if (!dead) { if (!/^M_/.test(this.ch.state.F || '')) this.hinge.arms(); this.anatomy.apply(); }   // 0.52: gives every hand back exactly where it was
    if (!dead) this.limitArms(Math.min(dt, .034));      // 0.52 safety net: no arm bone swings more than ~40 deg in one frame (60 FPS) unless the gun is up
    if (this.hero && !dead) { this.noPops(Math.min(dt, .05)); this.onTheGround(); if (!(ch.clipHold > .02)) this.contact.apply(dt); }
  }
  // 0.127 A HAND ON THE GROUND IS ON IT, NOT IN IT. The skid stop, a hard dash turn and the landing on one knee put a hand down, but the spine is still moved after
  // that (and his hands grew 17%), so the fingers sank 10 cm. Asked last, on the finished pose: is a fingertip under the ground below it? Then the wrist comes up by that much
  onTheGround() {
    const s = this.s, w = s?.world; if (!w || !s.ground || s.onWall || Math.max(this.w.plant, Math.abs(this.w.carve)) < .1) return;
    for (const sd of ['l', 'r']) { const h = this.hands[sd]; if (!h?.ok) continue; let up = 0;
      for (const f of ['index', 'middle', 'ring', 'pinky']) { const t = h.tip(f); up = Math.max(up, w.groundAt(t.x, t.z) + .012 - t.y); }
      if (up < .002 || up > .5) continue; const a = this.arm[sd].map(x => x.node), m = this.hinge.measure(a); if (!m || m.off < 1e-4) continue;
      const D = m.S.add(m.h.scale(m.d)); D.y += up; D.subtractInPlace(m.S); const d = Math.min(D.length(), (m.Lu + m.Lf) * .985); D.normalize();
      const p = m.p.subtract(D.scale(Vector3.Dot(m.p, D))); if (p.length() > .05) this.hinge.lay(a, m.S, D, d, m.Lu, m.Lf, p.normalize(), 1); }
  }
  // 0.127 A TRUNK THAT DOESN'T ROCK. Clips and layers together tipped his chest 10 degrees from side to side with every stride. Most of what it strays from its own average is
  // taken out at the waist (a lean into a turn IS the average, so it stays). The shoulders still turn against the hips: that is power, rocking is not
  levelTrunk(dt, free) {
    const s = this.s || {}, T = this.trunkL || (this.trunkL = { k: 0, avg: null, sg: 0 }), on = s.ground && !s.rush && !s.dash && !s.skid && (s.speed ?? 0) > 2 ? Math.max(free, s.onWall ? 1 : 0) * clamp(((s.speed ?? 0) - 2) / 1.5) : 0; T.k += (on - T.k) * (1 - Math.exp(-dt / .10)); if (T.k < .02) { T.avg = null; return; }
    const m = this.ch.root.getWorldMatrix(), F = Vector3.TransformNormal(Vector3.Forward(), m).normalize(), R = Vector3.TransformNormal(Vector3.Right(), m).normalize(), U = Vector3.TransformNormal(Vector3.Up(), m).normalize();
    const lean = () => { this.refresh(this.neck); const v = this.neck.getAbsolutePosition().subtract(this.pel.getAbsolutePosition()); return Math.atan2(Vector3.Dot(v, R), Vector3.Dot(v, U)); }, b = ['spine_01', 'spine_02'].map(n => this.ch.nodes[n + '_' + this.ch.tag]), tip = a => { for (const n of b) n?.rotate(F, a / 2, Space.WORLD); };
    const now = lean(); if (!T.sg) { tip(.1); T.sg = lean() > now ? 1 : -1; tip(-.1); this.refresh(this.neck); }      // (which way is right on this rig: tried once)
    T.avg = T.avg === null ? now : T.avg + (now - T.avg) * (1 - Math.exp(-dt / .40)); tip(T.sg * (T.avg - now) * 1.15 * WALL_BODY.level * T.k); this.refresh(this.arm.l[2].node); this.refresh(this.arm.r[2].node);
  }
  // 0.127 HIPS THAT TRAVEL IN A LINE on a wall. The stock run clips under him there bounce the hips 10 cm; a wall runner is held on by speed and glides along it.
  // What the hips stray from their own average is taken out, and the feet are put back exactly where they were: the legs do the work, the trunk doesn't show it
  steadyHips(k, dt, F) {
    const H = this.steadyH || (this.steadyH = { at: null, now: new Vector3(), k: 0 }); H.k += (k - H.k) * (1 - Math.exp(-dt / .10)); if (H.k < .02) { H.at = null; return; }
    const m = this.ch.root.getWorldMatrix(), L = this.surf?.leg; this.refresh(this.pel); Vector3.TransformCoordinatesToRef(this.pel.getAbsolutePosition(), Matrix.Invert(m), H.now);
    if (!H.at) H.at = H.now.clone(); else Vector3.LerpToRef(H.at, H.now, 1 - Math.exp(-dt / WALL_BODY.settle), H.at);
    const feet = L && ['l', 'r'].map(s => { this.refresh(L[s].ft); return L[s].ft.getAbsolutePosition().clone(); }), turn = L && ['l', 'r'].map(s => L[s].ft.getWorldMatrix().clone());
    const off = Vector3.TransformNormal(H.at.subtract(H.now), m).scaleInPlace(WALL_BODY.steady * H.k); this.pel.setAbsolutePosition(this.pel.getAbsolutePosition().add(off)); this.refresh(this.pel);
    if (L) ['l', 'r'].forEach((s, i) => { this.refresh(L[s].ft); this.surf.solve(L[s], feet[i], F, 1); this.refresh(L[s].ft); this.hinge.keep(L[s].ft, turn[i]); });
    this.refresh(this.arm.l[2].node); this.refresh(this.arm.r[2].node);
  }
  // 0.107 truly last: a joint that is about to jump keeps its momentum instead (world/smooth.js)
  noPops(dt) {
    const ch = this.ch, st = ch.style, s = this.s || {}, n = b => ch.nodes[b + '_' + ch.tag], S = this.smooth || (this.smooth = new Smooth({ body: ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'clavicle_r'].map(n),
      legs: ['thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'].map(n), arms: ['upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r'].map(n) }));
    const act = (ch.clipHold || 0) > .02 || ch.state.F === 'fly', gun = (st?.ads || 0) > .05 || (st?.supportW || 0) > .05 || (st?.push ?? -1) >= 0 || (st?.burst ?? -1) >= 0 || s.wardK >= 0 || s.coilK >= 0 || s.strikeT > 0 || (ch.holster && ch.holster.reach > .01), eyes = (this.fpK || 0) > .02;
    this.quickT = s.dash ? .3 : Math.max(0, (this.quickT || 0) - dt); if (ch.feet) ch.feet.quick = this.quickT > 0 || s.ground === false;   // the flash step: his legs really are that fast there, and holding them back put both in front of him, as if he sat. In the air: a foot that kept its place in the world trailed under him on a straight leg
    const pace = clamp((s.speed ?? 0) / 9), air = s.ground === false ? .6 : 0; S.update(dt, Math.max(pace, air, this.w.rush || 0) * (1 + .9 * (ch.stride?.k || 0) * pace), { body: !act && !gun && !eyes, legs: !act && !(this.quickT > 0), arms: !act && !gun && !eyes }, ch.feet?.pinned?.()); ch.feet?.see?.();
  }

  // 0.52 ARM SPEED LIMIT (the idea of Unreal's inertialization / a max angular speed): layers that each make sense can still hand over
  // in one frame (a support hand letting go of the gun after a skid swung the forearm 107 deg in a frame). Each arm bone may turn at
  // most 42 rad/s (~40 deg a frame at 60 FPS); faster, it is carried the rest of the way over the next frames. Off while the gun is up
  // or going up, so the aim is never late. Remembered per bone; wiped by reset().
  limitArms(dt) {
    const st = this.ch.style, up = st && (st.ads || 0) > .3;   // (only aiming down the sights is exempt: the sight must never lag)
    const L = this._lim || (this._lim = [...this.arm.l, ...this.arm.r].map(a => ({ node: a.node, q: null })));
    // (and the legs, past 9 m/s: the stock sprint clip played at a 16 m/s turnover swings a thigh 50 deg in a frame; foot pinning is off there)
    const legs = this._limL || (this._limL = ['thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'].map(b => ({ node: this.ch.nodes[b + '_' + this.ch.tag], q: null })));
    if (this.hero) this.fastT = (this.s?.speed ?? 0) > 2.6 || this.s?.rush ? .35 : Math.max(0, (this.fastT || 0) - dt); const fastLegs = this.fastT > 0;   // (and for a moment after he slows down: letting go of the limit was itself a snap)
      // (0.63: from a jog up, was 9 m/s: a leg that goes straight can whip round when it folds)
      // (0.54: in the Rush too: take-off and landing of a Rush jump switch the feet between ground and air in a frame)
    const MAX = 42 * dt;
    for (const b of L) { const q = b.node?.rotationQuaternion; if (!q) continue;
      if (!b.q || up || !Number.isFinite(q.w)) { b.q = (b.q || new Quaternion()).copyFrom(q); continue; }
      const d = Math.min(1, Math.abs(Quaternion.Dot(b.q, q))), ang = 2 * Math.acos(d);
      if (ang > MAX) { Quaternion.SlerpToRef(b.q, q, MAX / ang, q); b.node.computeWorldMatrix(true); }
      b.q.copyFrom(q); }
    const MAXL = 38 * dt;   // (legs: a little under the arms' limit)
    for (const b of legs) { const q = b.node?.rotationQuaternion; if (!q) continue;
      if (!b.q || !fastLegs || !Number.isFinite(q.w)) { b.q = (b.q || new Quaternion()).copyFrom(q); continue; }
      const d = Math.min(1, Math.abs(Quaternion.Dot(b.q, q))), ang = 2 * Math.acos(d);
      if (ang > MAXL) { Quaternion.SlerpToRef(b.q, q, MAXL / ang, q); b.node.computeWorldMatrix(true); }
      b.q.copyFrom(q); }
  }

  // 0.61 how much of the body is free to be alive right now, and how slack each wrist is (world/alive.js). Nothing here while he aims, plays a
  // captured clip or holds a power: those are exact. A hand that is DOING something (on the ground, in the grass, round the orb) is firm.
  lively() {
    const ch = this.ch, st = ch.style, s = this.s || {}, w = this.w, clip = ch.clipHold || (ch.state.F ? 1 : 0);
    if (!this.hero) { const v = ch.state.L === 'Jog_Fwd_Loop' ? 4.4 : ch.state.L === 'Walk_Loop' ? 1.6 : 0, up = ch.state.U === 'aim' || ch.state.U === 'Pistol_Shoot' ? 1 : 0; return { v, free: (1 - clip) * (up ? .35 : .8), moving: false, loose: { l: up ? 0 : .7, r: up ? 0 : .35 } }; }
    const up = clamp((st.supportW || 0) * 1.4), power = clamp(Math.max(w.ward, w.coil, w.strike, w.guard, w.bolt, w.throw)), walk = ch.state.L === 'loco' && s.ground;
    const free = (1 - clip) * (1 - .9 * up) * (1 - power) * (walk ? s.onWall ? .3 : 1 : .0) * (1 - clamp(w.rush * 1.2)), gun = ch.gear?.gun && (!ch.holster || ch.holster.inHand), busy = clamp(Math.max(w.plant, power, (st.present || 0) * .8, st.easeH || 0, st.push >= 0 ? 1 : 0, ch.holster?.reach || 0));
    return { v: s.speed ?? 0, free, moving: (s.speed ?? 0) > .25, loose: { l: (1 - busy) * (1 - w.grass) * (1 - up), r: (1 - busy) * (1 - up) * (gun ? .3 : 1) } };
  }

  // ---- 0.64 A BLOW HAS WEIGHT. When it lands, his own body takes it: the striking shoulder is driven back, the chest checks, the head nods, and
  // all of it springs home in ~0.2 s. (Every action pushes back; an animator calls it the settle.) k = how hard, limb = 'hand_l' | 'foot_r' ...
  jolt(limb, k = 1) { const J = this.J || (this.J = { x: 0, v: 0, s: 'r' }); J.s = limb.endsWith('_l') ? 'l' : 'r'; J.foot = limb.startsWith('foot'); J.v += 9 * k; }
  // runs after a captured clip has been put on the body (world/chars.js): the layers above were made before it, so they are laid on again here
  afterClip(w) {
    if (w < .02) return; const dt = Math.min(.05, this.scene.getEngine().getDeltaTime() / 1000), J = this.J;
    if (J && Math.abs(J.x) + Math.abs(J.v) > 1e-3) { const w0 = 24, n = Math.max(1, Math.ceil(dt / .01)), h = dt / n; for (let i = 0; i < n; i++) { J.v += (-J.x * w0 * w0 - J.v * 2 * .5 * w0) * h; J.x += J.v * h; } const x = .34 * Math.tanh(J.x / .34) * w;
      const root = this.ch.root, R = root.getDirection(Vector3.RightReadOnly), sg = J.s === 'l' ? 1 : -1, U = Vector3.UpReadOnly, turn = (b, a, t) => b?.rotate(a, t, Space.WORLD);
      turn(this.chest, U, -sg * x * (J.foot ? .25 : .5)); turn(this.chest, R, -x * .28); turn(this.neck, R, x * .3); turn(this.ch.nodes['Head_' + this.ch.tag], R, x * .22); if (!J.foot) turn(J.s === 'l' ? this.clav[0] : this.clav[1], U, -sg * x * .45); }
    const on = this.anatomy.on, r = on.rhythm; on.rhythm = false; this.anatomy.apply(); on.rhythm = r;   // (the captured moves have their own shoulders: only the forearm twist is missing)
    if (this.hero) this.hinge.hang(w, dt);
    (this.blow ||= new BlowForm(this.ch)).apply(w, this.ch.state.F || '', dt);   // 0.126 the body behind the blow (world/form.js). Everybody who fights has it: him, the Watch, the Choir
  }

  // reach(), blended so an arm can swing from behind him to in front of him (~180 deg) without ever flipping to the other way round: which way
  // it is going is remembered from frame to frame, where a plain blend picks the shorter way afresh each frame
  sweep(sd, T, pole, w, pose = null) {
    const M = this._sw || (this._sw = {}), m = M[sd] || (M[sd] = { on: 0, c: [0, 0, 0].map(() => new Quaternion()), q: [0, 0, 0].map(() => new Quaternion()) }), B = this.arm[sd].slice(0, 2).map(a => a.node);
    if (w < .004) return; const fresh = this.T - m.on > .1; m.on = this.T;
    const same = (q, last) => { if (!fresh && Quaternion.Dot(q, last) < 0) q.scaleInPlace(-1); last.copyFrom(q); return last; };
    const clip = B.map((b, i) => same(b.rotationQuaternion.clone(), m.c[i])); if (pose) B.forEach((b, i) => b.rotationQuaternion.copyFrom(pose[i])); else this.reach(sd, T, pole, 1);
    B.forEach((b, i) => { const q = b.rotationQuaternion; if (fresh && Quaternion.Dot(q, clip[i]) < 0) q.scaleInPlace(-1); same(q, m.q[i]);
      const c = clip[i], d = clamp(Quaternion.Dot(c, q), -1, 1), th = Math.acos(d), s = Math.sin(th); if (s < 1e-3) return; const a = Math.sin((1 - w) * th) / s, e = Math.sin(w * th) / s;
      q.set(c.x * a + q.x * e, c.y * a + q.y * e, c.z * a + q.z * e, c.w * a + q.w * e).normalize(); });
    this.refresh(this.arm[sd][2].node); }

  // ---- 0.85 FLIGHT: what the clips can't know. Arms spread on the air in a glide, swept back as he gains speed (0.86); one fist leading a boost with the other arm swept back;
  // the spine curling into a turn while the legs swing out behind it; the eyes on where he is going. All on the body's own axes (he may be lying flat)
  flight(s, F, R, U, sgn, at, armW, gunHand, gunUp, dt) {
    const f = s.flight, power = f ? clamp(Math.max(this.w.ward, this.w.coil, this.w.strike, this.w.guard, this.w.bolt, this.w.throw, this.ch.clipHold || 0, this.ch.style.push >= 0 ? 1 : 0)) : 0;
    this.ease('fly', f ? f.k * (1 - power) * (f.stand ? 0 : 1) : 0, .06, dt); const w = this.w.fly; if (!f || w < .004) { this.flyGlide = this.flyLead = 0; return; }
    const P0 = this.pel.getAbsolutePosition(), up = this.chest.getAbsolutePosition().subtract(P0).normalize(), front = Vector3.Cross(R, up).normalize(), T = this.T, turn = clamp(f.turn / 2.2, -1, 1) * f.h;
    // the turn runs through him: chest first into it, hips and legs a beat behind and outside it
    if (!this.turnSign) { const a = this.chest.getAbsolutePosition().clone(), sh = this.arm.r[0].node, b0 = sh.getAbsolutePosition().subtract(a); this.chest.rotate(U, .2, Space.WORLD); this.refresh(sh); const b1 = sh.getAbsolutePosition().subtract(a); this.chest.rotate(U, -.2, Space.WORLD); this.refresh(sh); this.turnSign = Vector3.Cross(b0, b1).y > 0 ? 1 : -1; }   // (which way is clockwise on this rig: tried once)
    this.turnE = (this.turnE ?? 0) + (turn - (this.turnE ?? 0)) * (1 - Math.exp(-dt / .14)); const lag = this.turnE - turn;
    if (Math.abs(turn) + Math.abs(this.turnE) > .01) { this.chest.rotate(U, this.turnSign * .26 * turn * w, Space.WORLD);
      for (const sd of ['l', 'r']) { const n = this.ch.nodes['thigh_' + sd + '_' + this.ch.tag]; n?.rotate(U, this.turnSign * (-.22 * this.turnE + .3 * lag) * w, Space.WORLD); } this.refresh(this.arm.l[2].node); this.refresh(this.arm.r[2].node); }
    // 0.86 THE IGNITION: a tenth of a second folded up like a spring, then the whole body cracks open like a whip: chest arched, legs driven
    // back past the line, and settling. (Anticipation, then overshoot: what makes a drawn hero look strong.) At full speed the air shakes him.
    { const t = f.kick, crunch = t < .16 ? Math.sin(Math.PI * t / .16) : 0, u = t - .1, snap = u > 0 && u < 1 ? Math.exp(-u * 5) * Math.sin(Math.min(u, .8) * 11) : 0, sp = clamp((f.v - 40) / 38) * f.h, ride = f.h * (.034 * Math.sin(T * 1.9) + .016 * Math.sin(T * 3.3 + 1)), trail = f.h * .055 * Math.sin(T * 1.9 - 1.1), /* 0.126 he RIDES the air: a slow wave from the chest down, the legs a beat behind. He lay in it like a plank */ buzz = sp * (.012 * Math.sin(T * 71) + .009 * Math.sin(T * 47 + 1));
      const arch = (-.42 * crunch + .40 * snap + .10 * f.gl * (1 - f.dive) + .06 * f.boostK + buzz + ride) * w; if (Math.abs(arch) > .003) {
        for (const [b, k] of [['spine_02', .4], ['spine_03', .6]]) this.ch.nodes[b + '_' + this.ch.tag]?.rotate(R, -SIGN_UP * arch * k, Space.WORLD);
        for (const [sd, k] of [['l', 1], ['r', .72]]) this.ch.nodes['thigh_' + sd + '_' + this.ch.tag]?.rotate(R, (-.62 * crunch * k * SIGN_UP + .30 * snap * SIGN_UP * k + (sd === 'l' ? 1 : -1) * (buzz * 1.4 + f.h * .03 * Math.sin(T * 2.6)) + trail * SIGN_UP) * w, Space.WORLD);
        this.refresh(this.arm.l[2].node); this.refresh(this.arm.r[2].node); } }
    // legs answer the brakes: pulling up, the feet swing forward under him
    if (f.brake > .02) for (const [sd, k] of [['l', 1], ['r', .6]]) this.ch.nodes['thigh_' + sd + '_' + this.ch.tag]?.rotate(R, -SIGN_UP * .5 * k * f.brake * w, Space.WORLD);
    const T3 = (sd, out, u, fr) => this.arm[sd][0].node.getAbsolutePosition().add(R.scale(sgn[sd] * out)).addInPlace(up.scale(u)).addInPlace(front.scale(fr));
    this.spring('lead', f.fly && f.boost && gunHand ? 1 : 0, f.boost ? .13 : .16, dt); this.spring('wing', f.gl > .5 ? 1 - f.dive : 0, .14, dt); const gl = clamp(this.w.wing) * w, lead = clamp(this.w.lead) * f.h * (1 - gl) * w; this.flyGlide = gl; this.flyLead = lead; const ls = gunHand ? 'l' : 'r';
    if (gl > .01) /* (never dead straight: a soft elbow is a wing, a locked one is a plank, and the shoulder layer needs to see which way it bends) */ for (const sd of ['l', 'r']) { const inside = turn * sgn[sd], br = f.brake, sw = clamp((f.v - 14) / 26) * (1 - br);   // (sw: the faster he goes the further the arms sweep back)
        // + = the inside of the turn: that arm dips and draws in, the outside one reaches
      this.sweep(sd, T3(sd, .43 - .07 * Math.max(0, inside) - .05 * br - .13 * sw, .06 - .16 * inside - .24 * sw + .02 * Math.sin(T * 2.1 + (sd === 'l' ? 0 : 1.3)) + .14 * br, -.05 + .10 * inside + .22 * br - .07 * sw), R.scale(-sgn[sd] * .1).addInPlace(up.scale(-1)).addInPlace(front.scale(-.25)).normalize(), gl * armW[sd]);
      this.orient(sd, R.scale(sgn[sd]).addInPlace(up.scale(-.15)).normalize(), front, gl * armW[sd] * .8); }
    if (lead > .01) { const sd = ls, A = this.leadPose || (this.leadPose = {}), p = A[sd] || (A[sd] = ['upperarm_', 'lowerarm_'].map(b => this.ch.clipPose?.('Fly_Super', b + sd))); if (p[0] && p[1]) this.sweep(sd, null, null, lead * (gunHand ? 1 : armW[sd]), p);   // (the arm of the captured 'flying forward, super' clip)
      this.orient(sd, up, front, lead * .85); }
    if (this.surf?.hf) { const o = this.surf.sw; this.surf.sw = w * .92; this.surf.look(s, F, U, 1.0); this.surf.sw = o; }
  }

  // ---- 1. FOLLOW-THROUGH
  followThrough(dt, dead) {
    const st = this.ch.style, up = st ? (st.support || st.holdDbg ? 1 : 0) * Math.max(st.supportW || 0, st.holdDbg && st.supportW > .02 ? 1 : 0)   /* (0.52: only while the gun is going UP or held up: as it comes down the arms get their follow-through at once, so the release flows instead of snapping) */ : (this.ch.mind === 'aim' || this.ch.mind === 'fire' ? 1 : 0);
    // while the gun is up the gun arm must be exact; the support arm too (it holds the gun)
    const k = 1 - clamp(up * 1.5);
    this.ease('lagBoost', 0, .25, dt);
    for (const a of [...this.arm.l, ...this.arm.r, ...this.torso]) {
      const nd = a.node; if (!nd?.rotationQuaternion) continue;
      if (!a.q || k <= .001 || dead) { a.q = (a.q || new Quaternion()).copyFrom(nd.rotationQuaternion); a.v.setAll(0); continue; }
      if (!isFinite(nd.rotationQuaternion.w)) continue;   // (the first frames after loading can hand us a bad pose: never take it in)
      springQ(a.q, a.v, nd.rotationQuaternion, a.half * (1 + this.w.lagBoost), dt);
      if (!isFinite(a.q.w) || !isFinite(a.v.x)) { a.q.copyFrom(nd.rotationQuaternion); a.v.setAll(0); }
      // never more than ~35 deg behind: a sudden key pose (the dash) drags the arm along with it instead of leaving it behind
      // (and a teleport or respawn can't start a long slow swing). Pulled along the way, not snapped: no pop
      const dq = Math.abs(Quaternion.Dot(a.q, nd.rotationQuaternion)), ang = 2 * Math.acos(Math.min(1, dq)), MAX = .61;
      if (ang > MAX) { Quaternion.SlerpToRef(a.q, nd.rotationQuaternion, 1 - MAX / ang, a.q); a.v.scaleInPlace(.5); }
      if (k < .999) Quaternion.SlerpToRef(nd.rotationQuaternion, a.q, k, nd.rotationQuaternion); else nd.rotationQuaternion.copyFrom(a.q);
    }
  }

  // ---- 2. ARM ACTING (hero)
  act(dt) {
    const s = this.s, st = this.ch.style; if (!s || s.ground === undefined) return;
    const m = this.ch.root.getWorldMatrix(), F = Vector3.TransformNormal(Vector3.Forward(), m).normalize(), R = Vector3.TransformNormal(Vector3.Right(), m).normalize(), U = s.onWall ? Vector3.TransformNormal(Vector3.Up(), m).normalize() : Vector3.Up();
    // which side of the body each arm is on (measured, so the mirror can't fool us)
    this.refresh(this.neck);
    const sideOf = sd => Math.sign(Vector3.Dot(this.arm[sd][0].node.getAbsolutePosition().subtract(this.neck.getAbsolutePosition()), R)) || (sd === 'r' ? 1 : -1);
    const sgn = { l: sideOf('l'), r: sideOf('r') };
    const gunUp = clamp((st.supportW || 0) * 1.4), gunHand = this.ch.gear?.gun && (st.stow ?? 0) < .5 && (!this.ch.holster || this.ch.holster.inHand);   // gun in the right hand?
    const armW = { l: 1, r: gunHand ? (this.ch.air?.on && this.ch.air.free ? .9 : .55) * (1 - gunUp) : 1 - gunUp };   // how much each arm may act (the gun arm less, never while aiming)
    // shoulder-frame target: out (along the arm's side), up, forward, in metres of reach
    const at = (sd, out, up, fwd) => this.arm[sd][0].node.getAbsolutePosition().add(R.scale(sgn[sd] * out)).addInPlace(U.scale(up)).addInPlace(F.scale(fwd));
    const pole = (sd, out, up, back) => R.scale(sgn[sd] * out).addInPlace(U.scale(up)).addInPlace(F.scale(-back)).normalize();

    // ---------- 0.52 THE RUSH BODY (world/surf.js): stance, lean, head; arms below, after the jump arms
    const sw = this.surf ? (this.surf.update(dt, s, F, R, U), Math.min(1, this.surf.sw)) : 0;
    // ---------- JUMP / FALL
    const inAir = !s.ground && !s.dash && !s.wall && !s.vault && !s.climb && !s.glide;
    // how big a moment this is: a sprint leap is already a show (0.5), a high jump or a long drop adds the rest
    const big = clamp(.5 * clamp((s.speed - 4) / 3.5) + .6 * clamp(((s.peak ?? 0) - 1) / 2.2) + .5 * clamp((-s.vy - 6) / 8));
    this.ease('air', inAir && !s.knocked ? 1 : 0, inAir ? .07 : .05, dt);
    this.bigE = inAir ? Math.max(this.bigE ?? 0, big) : mix(this.bigE ?? 0, 0, 1 - Math.exp(-dt / .12));   // (once big, the jump stays big till he lands)
    if (this.w.air > .003) {
      const rise = clamp(s.vy / 5), fall = clamp(-s.vy / 7), tl = s.vy < -.5 ? s.height / -s.vy : 9, land = clamp(1 - (tl - .06) / .2) * (s.height < 1.6 ? 1 : 0);
      const b = this.bigE, wa = this.w.air * Math.max(.15 + .85 * b, this.ch.air?.on ? .85 : 0) * (1 - sw);             // a step off a kerb: a touch; a jump: the whole show
      for (const sd of ['l', 'r']) {
        // three key poses (top, rising, falling) blended by vertical speed, then the landing reach on top. Slightly
        // different per arm (the left leads, the right a beat behind and lower: never twins, it reads as alive)
        // 0.97 the arms belong to the same four drawings as the legs (world/air.js): thrown up with the stretch, folding in over the knees (on the run the
        // arm across from the front leg goes forward, the other one back), spread by the fall, down and forward for the ground. They used to hang by his ears.
        const k = sd === 'l' ? 1 : .88, A = this.ch.air, W = A?.w, L = A ? A.leap : 0, fr = A ? ((A.side > 0) === (sd === 'l') ? 1 : -1) : 1, o = [0, 0, 0];
        const add = (w, a, r) => { if (w > .001) for (let i = 0; i < 3; i++) o[i] += w * mix(a[i], r[i], L); };
        if (W && A.on) { add(W.stretch, [.20, .02 * k, .28], fr > 0 ? [.16, -.12, .34] : [.22, -.34, -.18]); add(W.gather, [.26, -.24 * k, .26], fr > 0 ? [.20, -.18, .32] : [.28, -.30, -.18]);
          add(W.open, [.36, -.12 * k + .05 * b, .10], fr > 0 ? [.32, -.12, .20] : [.35, -.18, -.12]); add(W.reach, [.28, -.22 * k, .28], fr > 0 ? [.28, -.22, .22] : [.28, -.24, .08]); this.airO = this.airO || {}; this.airO[sd] = o; }
        else { const l = this.airO?.[sd] || [.32, -.14, .34]; o[0] = l[0]; o[1] = l[1]; o[2] = l[2]; }
        this.reach(sd, at(sd, o[0], o[1], o[2]), pole(sd, .5, -.5, .6), wa * armW[sd]);
      }
      this.airSpread = clamp(b * 1.2 + fall * .6) * this.w.air * (1 - land);
    } else this.airSpread = 0;

    // ---------- RUSH / DASH: carving hard, the inside hand goes to the ground; blade hands; a whip after the flash step
    const yaw = s.yaw ?? 0, yr = this.prevYaw == null ? 0 : Math.atan2(Math.sin(yaw - this.prevYaw), Math.cos(yaw - this.prevYaw)) / dt; this.prevYaw = yaw;
    this.ease('rush', s.rush || s.dash ? 1 : 0, .08, dt);
    if (s.dash) this.w.lagBoost = 1.2;                                   // the arms trail behind the blink and whip through after it
    this.ease('carve', s.rush && s.ground ? clamp(Math.abs(yr) / 2.6) * Math.sign(yr) : 0, .1, dt);
    if (Math.abs(this.w.carve) > .02) {
      const sd = this.w.carve > 0 ? (sgn.l > 0 ? 'l' : 'r') : (sgn.l < 0 ? 'l' : 'r');   // the hand on the inside of the turn
      const g = s.world ? s.world.groundAt(s.pos.x, s.pos.z) : 0, H = at(sd, .42, 0, -.1); H.y = Math.max(g + .06, H.y - .9 * Math.abs(this.w.carve));
      this.reach(sd, H, pole(sd, .8, .2, .4), Math.abs(this.w.carve) * armW[sd] * (1 - sw * clamp(1.6 - Math.abs(this.w.carve) * 2)));   // (0.52 swept back: only a hard carve drops the inside hand to the ground)
      this.carveHand = sd;
    } else this.carveHand = null;

    // ---------- 0.54 RUNNING LEAP: air-run legs and high arm circles (world/surf.js leap); the jump arms above step aside for it
    const lw = this.surf ? this.surf.leap(dt, s, F, R, U, sgn, { l: 1 - gunUp, r: gunHand ? .6 * (1 - gunUp) : 1 - gunUp }) : 0;
    this.flight(s, F, R, U, sgn, at, armW, gunHand, gunUp, dt);   // 0.85
    // ---------- 0.52 SWEPT-BACK ARMS (Rush, flash step), balancing; the gun arm too unless the gun is up
    // (the left arm leaves the sweep for the ground in the skid stop: two IKs on one arm at full weight fought every frame)
    const plantNow = (s.skid || s.kneel) && s.ground ? 1 : 0;
    // 0.54 the Signal bolt owns the left arm while it gathers and throws
    this.spring('bolt', (s.boltK ?? -1) >= 0 ? 1 : 0, (s.boltK ?? -1) >= 0 ? .06 : .1, dt);
    this.spring('throw', (s.boltThrow ?? 0) > 0 ? 1 : 0, (s.boltThrow ?? 0) > 0 ? .02 : .09, dt);
    const boltArm = clamp(Math.max(this.w.bolt, this.w.throw));
    if (this.surf && sw > .003) this.surf.arms(s, F, R, U, sgn, { l: (1 - this.w.plant * (plantNow || this.w.plant > .5 ? 1 : 0)) * (1 - gunUp) * (1 - boltArm), r: 1 - gunUp }, gunHand);
    // ---------- 0.54 SIGNAL BOLT: THE GATHER, THE THROW
    // gather: the left hand drawn back low by the hip, palm up, cupped round the orb; the more it charges the further back and the more
    // the shoulders coil away from the target (the wind-up of any throw: load, then release). Throw: the arm drives straight out to the
    // crosshair, palm open toward it, in ~1/20 s, then floats back.
    if (this.w.bolt > .003 && this.w.throw < .5) { const k = Math.max(0, s.boltK ?? 0), ww = this.w.bolt * (1 - this.w.throw);
      this.chest?.rotate(U, sgn.l * .22 * k * ww, Space.WORLD); this.refresh(this.arm.l[2].node);   // (shoulders turn away from the target with the charge)
      this.reach('l', at('l', .22 + .08 * k, -.4 + .06 * k, -.12 - .16 * k), pole('l', .7, -.3, .2), ww);
      this.orient('l', F.scale(.75).addInPlace(R.scale(sgn.l * .15)).addInPlace(U.scale(.2)).normalize(), U.scale(.85).addInPlace(F.scale(.2)).normalize(), ww * .9); }
    if (this.w.throw > .003) { const sh = this.arm.l[0].node.getAbsolutePosition(), d = (s.boltDir || F).clone(); d.normalize();
      const len = Vector3.Distance(sh, this.arm.l[1].node.getAbsolutePosition()) + Vector3.Distance(this.arm.l[1].node.getAbsolutePosition(), this.arm.l[2].node.getAbsolutePosition());
      this.reach('l', sh.add(d.scale(len * .96)), U.scale(-.8).addInPlace(R.scale(sgn.l * .4)).normalize(), this.w.throw);
      this.orient('l', U.scale(.75).addInPlace(d.scale(.25)).normalize(), d, this.w.throw * .9); }
    // ---------- 0.56 THE ALMIGHTY: both hands come in before his chest, palms facing, the Signal held between them. The fuller it is, the
    // wider the hands are forced apart, the higher the chest lifts and the stiller he gets (power reads as calm); the fingers spread and
    // tremble against it. Pain's held push, his own way: an old word held in the hands.
    const free = { l: 1, r: gunHand ? 0 : 1 - gunUp };   // (the right hand joins once the gun is in the holster: combat.js puts it away)
    this.spring('ward', (s.wardK ?? -1) >= 0 ? 1 : 0, (s.wardK ?? -1) >= 0 ? .09 : .07, dt);
    // (the arms themselves are placed by world/style.js, 0.56 THE ALMIGHTY; this layer shapes the hands, below)
    // ---------- 0.56 THE COIL: one fist chambered at the hip, knuckles down, elbow driven back; the shoulders wound away from the target;
    // the other hand out in front as a guard, open, a karate stance under a street fighter's weight. It shakes as it fills.
    this.spring('coil', (s.coilK ?? -1) >= 0 ? 1 : 0, (s.coilK ?? -1) >= 0 ? .07 : .04, dt);
    const cs = s.coilSide === 'l' ? 'l' : 'r', co = cs === 'l' ? 'r' : 'l';
    if (this.w.coil > .003) { const k = Math.max(0, s.coilK ?? 0), wc = clamp(this.w.coil), T = this.T || 0, sh = .002 + .007 * k * k, arc = Math.sin(Math.min(1, wc) * Math.PI), cr = .022 * (1 - .5 * k);   // (0.92 the fist loops out and back into the hip, and keeps turning over there: a held thing is never still)
     
      this.chest?.rotate(U, sgn[cs] * (.18 + .22 * k) * wc, Space.WORLD); this.chest?.rotate(R, .06 * k * wc * SIGN_UP, Space.WORLD); this.refresh(this.arm.l[2].node); this.refresh(this.arm.r[2].node);
      const jit = new Vector3(Math.sin(T * 31) * sh, Math.sin(T * 27 + 1) * sh, Math.sin(T * 23 + 2) * sh).addInPlace(U.scale(cr * Math.sin(T * 2.6))).addInPlace(F.scale(cr * Math.cos(T * 2.6)));
      this.reach(cs, at(cs, .07 + .20 * arc, -.46 + .03 * k + .12 * arc, -.10 - .10 * k).addInPlace(jit), pole(cs, .45, -.2, .9), wc * free[cs]);
      this.orient(cs, F.scale(.9).addInPlace(U.scale(-.2)).normalize(), U.scale(1).addInPlace(R.scale(-sgn[cs] * .2)).normalize(), wc * free[cs] * .9);
      this.reach(co, at(co, -.04 + .025 * Math.sin(T * 1.7), -.04 + .02 * Math.sin(T * 2.3 + 1) - .10 * arc, .38 + .03 * k - .10 * arc), pole(co, .7, -.4, .3), wc * free[co] * .85);
      this.orient(co, U.scale(.8).addInPlace(F.scale(.3)).normalize(), F.scale(1).addInPlace(R.scale(-sgn[co] * .25)).normalize(), wc * free[co] * .8); }
    // ---------- 0.56 THE GUARD: between strikes of a combo both fists come up by the chin, elbows in, the way any boxer or karateka
    // holds between punches (hands never drop to the sides mid-fight); the striking arm leaves it and comes back to it
    this.spring('guard', (s.guardT ?? 0) > 0 && (s.coilK ?? -1) < 0 ? 1 : 0, (s.guardT ?? 0) > 0 ? .06 : .16, dt);
    if (this.w.guard > .003) { const wg = clamp(this.w.guard);
      for (const sd of ['l', 'r']) { const lead = sd === 'l' ? 1 : 0;   // (the lead hand a little further out)
        this.reach(sd, at(sd, -.07, -.1 + .02 * lead, .2 + .08 * lead), pole(sd, .5, -.8, .2), wg * free[sd] * .95);
        this.orient(sd, U.scale(.75).addInPlace(F.scale(.35)).normalize(), F.scale(-.2).addInPlace(R.scale(-sgn[sd] * .9)).normalize(), wg * free[sd] * .8); } }
    // ---------- 0.56 THE STRIKE: the coil lets go. The shoulders unwind past square and the fist drives straight down the line to the
    // crosshair, the arm all but locked at the end; the guard hand snaps back to the hip (the pull that powers every straight punch).
    this.spring('strike', (s.strikeT ?? 0) > .12 ? 1 : 0, (s.strikeT ?? 0) > .12 ? .022 : .07, dt);   // (out in ~1/20 s, back in ~1/8: a punch snaps out and is pulled back)
    const ss = s.strikeSide === 'l' ? 'l' : 'r', so = ss === 'l' ? 'r' : 'l';
    if (this.w.strike > .003) { const wk = clamp(this.w.strike), d = (s.strikeDir || F).clone(); d.normalize();
      this.chest?.rotate(U, -sgn[ss] * (.26 + .12 * (s.strikeK ?? 1)) * wk, Space.WORLD);   // (the shoulder drives through: a quick jab a little, a full strike all the way)
      this.refresh(this.arm.l[2].node); this.refresh(this.arm.r[2].node);
      const sh = this.arm[ss][0].node.getAbsolutePosition(), len = Vector3.Distance(sh, this.arm[ss][1].node.getAbsolutePosition()) + Vector3.Distance(this.arm[ss][1].node.getAbsolutePosition(), this.arm[ss][2].node.getAbsolutePosition());
      this.reach(ss, sh.add(d.scale(len * (.95 + .04 * (s.strikeK ?? 1)))), U.scale(-.6).addInPlace(R.scale(sgn[ss] * .6)).normalize(), wk * free[ss]);
      this.orient(ss, d, U.scale(-1).addInPlace(R.scale(-sgn[ss] * .3)).normalize(), wk * free[ss] * .9);
      this.reach(so, at(so, .06, -.34, -.1), pole(so, .45, -.2, .9), wk * free[so] * .8); }
    // ---------- 0.56 THE HOOK (the third strike of the combo): the lead arm swings round flat, elbow up at shoulder height, the fist
    // travelling from out wide across to his centre line, the hips and shoulders turning it through
    this.spring('hook', (s.hookT ?? 0) > .04 ? 1 : 0, (s.hookT ?? 0) > .04 ? .03 : .08, dt);
    if (this.w.hook > .003) { const wh = clamp(this.w.hook), u = clamp(1 - (s.hookT ?? 0) / .3), e = u * u * (3 - 2 * u);
      this.chest?.rotate(U, sgn.l * (.3 - .65 * e) * wh, Space.WORLD); this.refresh(this.arm.l[2].node);
      this.reach('l', at('l', .36 - .42 * e, -.02 + .03 * Math.sin(e * 3.14), .12 + .2 * e), R.scale(sgn.l * .85).addInPlace(U.scale(.35)).addInPlace(F.scale(-.2)).normalize(), wh);   // (elbow out to the side at shoulder height, not up)
      this.orient('l', F.scale(.4 + .6 * e).addInPlace(R.scale(-sgn.l * (.8 - .5 * e))).normalize(), U.scale(-.3).addInPlace(F.scale(-.9)).normalize(), wh * .9);
      this.reach('r', at('r', .02, -.08, .26), pole('r', .7, -.4, .4), wh * free.r * .7); }
    // ---------- THE HAND ON THE WALL (28 Dec): running along a wall, the near hand goes up and along it for grip, letting go and catching again with every other step.
    // Standing still there he holds on with it. (Prince of Persia; and what traceurs do when they run a wall)
    if (this.hero) this.steadyHips(s.onWall && !s.rush && !s.dash && (s.speed ?? 0) > 1 ? 1 : 0, dt, F);   // (first: both hands are placed from where his shoulders end up)
    { const on = s.wallN && s.wallLean > .3 && Math.abs(s.wallN.y) < .5; this.wallW = (this.wallW || 0) + ((on ? s.wallLean : 0) - (this.wallW || 0)) * (1 - Math.exp(-dt / .09));
      if (this.wallW > .01 && (s.wallN || this.wallLast)) { const n = this.wallLast = (s.wallN || this.wallLast), into = n.scale(-1), up = Vector3.Up(), sd = Vector3.Dot(R, into) * sgn.l > 0 ? 'l' : 'r', run = clamp((s.speed ?? 0) / 5);
        this.wallPh = ((this.wallPh || 0) + dt * (1.1 + .5 * run)) % 1; const ph = this.wallPh, hold = ph < .68, u = hold ? ph / .68 : (ph - .68) / .32, slide = run * (hold ? .24 - .46 * u : -.22 + .46 * (u * u * (3 - 2 * u))), off = 0;   // (caught in front, let go behind)
        const sh = this.arm[sd][0].node.getAbsolutePosition(), dist = Math.max(.08, Vector3.Dot(sh.subtract(this.ch.root.position), n)), w = this.wallW * (sd === 'r' ? 1 - gunUp : 1) * (sd === 'r' && gunHand ? 0 : 1);
        if (w > .01) { const at2 = sh.add(into.scale(dist - .045 - off)).addInPlace(up.scale(.30 - .06 * run)).addInPlace(F.scale(slide + .06)); this.sweep(sd, at2, up.scale(-.8).addInPlace(F.scale(-.45)).addInPlace(n.scale(.3)).normalize(), w); this.orient(sd, up.scale(.8).addInPlace(F.scale(.55)).normalize(), into, w * .95); this.wallHand = sd; this.wallGrip = w * (hold ? 1 : .3); } else this.wallGrip = 0; } else this.wallGrip = 0;
      // 0.126 THE REST OF HIM ON A WALL (Prince of Persia, Assassin's Creed; and real traceurs, who throw the arms where they want to go).
      //   onto it: both arms thrown up and ahead for a third of a second, the chest opens. Along it: the outer arm is flung wide off the wall and beats with the stride,
      //   the chest turns to it and back. Up it: chest down to the climb, one arm at a time reaching high and pulling past the hip
      const wasOn = this.onW; this.onW = !!s.onWall; if (this.onW && !wasOn) this.wallT = 0; this.wallT = (this.wallT ?? 9) + dt;
      const go = this.onW && this.wallT < .42 && (s.speed ?? 0) > 3 ? Math.sin(Math.PI * Math.min(1, this.wallT / .42)) : 0, upW = clamp(s.wallUp || 0), run = clamp(((s.speed ?? 0) - 2) / 4) * this.wallW, ph = (this.ch.state.phase || 0) * Math.PI * 2, gunR = gunHand ? 0 : 1 - gunUp;
      if (this.wallW > .02 && s.wallN && s.onWall) { const n = s.wallN, o = this.wallHand === 'l' ? 'r' : 'l', sd = o === 'l' ? 1 : -1, beat = Math.sin(ph) * sd, S0 = this.arm[o][0].node.getAbsolutePosition(), up = Vector3.Up(), w = run * (o === 'r' ? gunR : 1);
        for (const b of ['spine_01', 'spine_02', 'spine_03']) { const nd = this.ch.nodes[b + '_' + this.ch.tag]; nd?.rotate(R, .07 * run, Space.WORLD); nd?.rotate(U, WALL_BODY.twist * beat * run, Space.WORLD); } this.refresh(this.arm[o][2].node);
        if (w > .02) { // 0.127 held straight out, like a man on a wire: only small, slow corrections. (It used to beat with the stride, 8 to 157 degrees off its line, and read as dangling)
          const A = WALL_BODY.arm, q = this.T * A.hz * Math.PI * 2, tip = A.tip * (Math.sin(q) + .35 * Math.sin(q * 2.3 + 1)), sweep = A.sweep * Math.sin(q * .7 + .6), len = Vector3.Distance(S0, this.arm[o][1].node.getAbsolutePosition()) + Vector3.Distance(this.arm[o][1].node.getAbsolutePosition(), this.arm[o][2].node.getAbsolutePosition());
          const dir = n.scale(A.out).addInPlace(up.scale(A.up + tip)).addInPlace(F.scale(A.ahead + sweep)).normalize(); this.sweep(o, S0.add(dir.scale(len * A.long)), up.scale(-.8).addInPlace(F.scale(-.5)).normalize(), w);
          this.orient(o, dir.add(up.scale(.12 - tip * 1.5)).normalize(), up.scale(-1).addInPlace(F.scale(.15)).normalize(), w * .9); this.wallFree = o; this.wallFreeW = w; } }
      else this.wallFreeW = 0;
      if (upW > .02 && s.onWall) { const w = upW * (1 - .75 * clamp(((s.speed ?? 0) - 12) / 8)); for (const b of ['spine_01', 'spine_02', 'spine_03']) this.ch.nodes[b + '_' + this.ch.tag]?.rotate(R, .10 * w, Space.WORLD);
        this.refresh(this.arm.l[2].node); this.refresh(this.arm.r[2].node);
        for (const a of ['l', 'r']) { const b = Math.sin(ph) * (a === 'l' ? 1 : -1), hi = clamp(b), lo = clamp(-b), S0 = this.arm[a][0].node.getAbsolutePosition(), ww = w * (a === 'r' ? gunR : 1); if (ww < .02) continue;
          const T = S0.add(F.scale(.26 + .27 * hi - .42 * lo)).addInPlace(U.scale(-.14 + .20 * hi - .24 * lo)).addInPlace(R.scale(sgn[a] * (.07 + .06 * lo))); this.sweep(a, T, U.scale(-.8).addInPlace(R.scale(sgn[a] * .5)).normalize(), ww); if (hi > .3) this.orient(a, F.scale(.9).addInPlace(U.scale(.35)).normalize(), U.scale(-.9).addInPlace(F.scale(.35)).normalize(), ww * hi * .8); } }
      if (go > .02) for (const a of ['l', 'r']) { const ww = go * (a === 'r' ? gunR : 1); if (ww < .02 || this.wallW > .5) continue; const S0 = this.arm[a][0].node.getAbsolutePosition(); this.sweep(a, S0.add(F.scale(.30)).addInPlace(Vector3.Up().scale(.42)).addInPlace(R.scale(sgn[a] * .12)), R.scale(sgn[a] * .7).addInPlace(U.scale(-.4)).normalize(), ww); } }
    this.palms?.act(dt, s, { F, R, U, sgn, gunHand, gunUp, power: clamp(Math.max(this.w.ward, this.w.coil, this.w.strike, this.w.guard, this.w.hook, this.w.bolt, this.w.throw, this.ch.clipHold || 0, st.push >= 0 ? 1 : 0)) });
    this.human?.update(dt, s, { F, R, U, at, pole, sgn, free, gunUp });   // 0.92 the words' own gestures, and everything he does without being asked (world/human.js)
    // ---------- SKID STOP / landing on one knee: the free hand flat on the ground beside him, the other out for balance
    this.spring('plant', (s.skid || s.kneel) && s.ground ? 1 : 0, (s.skid || s.kneel) ? .07 : .12, dt);
    if (this.w.plant > .003) {
      // the chest leans over toward that hand (a body reaching for the floor bends at the waist, it doesn't stretch the arm)
      const sh = this.arm.l[0].node.getAbsolutePosition().subtract(this.chest.getAbsolutePosition()), lean = -Math.sign(Vector3.Cross(F, sh).y) || 1;
      for (const b of ['spine_02', 'spine_03']) { const nd = this.ch.nodes[b + '_' + this.ch.tag]; nd?.rotate(F, lean * .4 * this.w.plant, Space.WORLD); nd?.rotate(R, .2 * this.w.plant, Space.WORLD); }
      this.refresh(this.arm.l[2].node);
      const g = s.world ? s.world.groundAt(s.pos.x, s.pos.z) : this.ch.root.position.y;
      const H = this.arm.l[0].node.getAbsolutePosition().add(R.scale(sgn.l * .24)).addInPlace(F.scale(.12)); H.y = g + .03;
      this.reach('l', H, pole('l', .6, .3, .5), this.w.plant * armW.l);
      // fingers angled down to the ground and spread, the heel of the hand up: the way a sprinter's hand touches down in a slide
      this.orient('l', F.scale(.5).addInPlace(R.scale(sgn.l * .3)).addInPlace(U.scale(-.8)).normalize(), U.scale(-.5).addInPlace(F.scale(-.6)).normalize(), this.w.plant * .9);
      this.reach('r', at('r', .5, .05, .05), pole('r', .5, -.5, .4), this.w.plant * armW.r * .7 * (1 - sw));   // (0.52: while the arms are swept back, the right one stays back: swinging it across from behind flipped the elbow)
    }

    // ---------- TALL GRASS: the free hand drifts out and brushes the tops (Ghost of Tsushima)
    const brushOK = !this.human?.busy && s.ground && s.grass > .15 && s.speed > .6 && s.speed < 7.5 && !s.rush && !s.aiming && gunUp < .1 && !s.skid;
    this.ease('grass', brushOK ? clamp(s.grass * 1.6) : 0, brushOK ? .32 : .22, dt);
    if (this.wasGrass > .5 && this.w.grass < .5) this.w.clench = 1;       // leaving the grass: the hand comes in and closes
    this.wasGrass = this.w.grass; this.ease('clench', 0, .35, dt);
    if (this.w.grass > .003) {
      const sd = 'l', ph = (this.ch.state.phase || 0) * Math.PI * 2, top = (s.world ? s.world.groundAt(s.pos.x, s.pos.z) : 0) + (s.grassTop ?? .82);
      const H = at(sd, .3 + .05 * Math.sin(ph), 0, -.05 + .06 * Math.sin(ph + 1)); H.y = Math.max(top - .02 + .025 * Math.sin(ph * 2), H.y - .7);
      this.reach(sd, H, pole(sd, .7, -.2, .5), this.w.grass * armW[sd]);
      // the palm faces down and back, the fingers trail behind the hand (the stalks comb through them)
      this.orient(sd, F.scale(-.55).addInPlace(U.scale(-.55)).addInPlace(R.scale(sgn[sd] * .3)).normalize(), U.scale(-.8).addInPlace(F.scale(-.3)).normalize(), this.w.grass * .85);
      this.brushAt = this.hands.l.tip('middle');
    } else this.brushAt = null;
    s.world?.brush?.(this.brushAt);
  }

  // ---- 0.50 EFFORT BREATHING. The style layer breathes only when he stands still. Real breathing follows effort: The Last of Us Part II
  // uses six levels "from small breathing all the way up to exhausted". Here: effort climbs while he sprints, rushes and jumps (a few
  // seconds of sprint = out of breath) and falls slowly once he stops; the breath gets faster (15 -> 44 a minute) and deeper (the chest
  // lifts, the shoulders rise and fall, the head bobs a touch the other way). Quieter while aiming: a shooter holds the breath steady.
  breathe(dt) {
    const s = this.s, st = this.ch.style, hard = s.rush ? 1 : !s.ground ? .6 : clamp((s.speed - 4.5) / 3.5);
    this.effort += (hard - this.effort) * (1 - Math.exp(-dt / (hard > this.effort ? 2.2 : 7)));
    const e = this.effort, rate = .25 + .48 * e; this.breath += dt * rate * Math.PI * 2;
    if (e < .04) return;
    const b = Math.sin(this.breath), inhale = Math.max(0, b), quiet = 1 - .7 * clamp((st.supportW || 0) * 1.5), k = e * quiet;
    const R = this.ch.root.getDirection(Vector3.RightReadOnly), F = this.ch.root.getDirection(Vector3.Forward());
    this.chest?.rotate(R, -.05 * b * k, Space.WORLD);                                   // chest opens and closes
    this.clav[0]?.rotate(F, .045 * inhale * k, Space.WORLD); this.clav[1]?.rotate(F, -.045 * inhale * k, Space.WORLD);   // shoulders ride up on each breath
    this.neck?.rotate(R, .02 * b * k, Space.WORLD);                                    // head stays level
  }

  // ---- 3. HAND SHAPES
  shapeHands(dt, dead) {
    const ch = this.ch, st = ch.style, H = this.hands, s = this.s || {};
    if (!H.l.ok || !H.r.ok) return;
    if (!this.grip && ch.gear?.gun) this.solveGrip();
    if (this.supportPending && st && st.supportW > .97 && (st.leftErr ?? 0) < .015) this.solveSupport();
    const gunOn = ch.gear?.gun && ch.gear.gun.isEnabled(false) && (!ch.holster || ch.holster.inHand);   // (0.51: holstered = an empty hand)
    if (this.force) { H.l.want(this.force.l); H.r.want(this.force.r); }
    else if (dead) { H.l.want('relaxed'); H.r.want(gunOn && this.grip ? this.grip.carry : 'relaxed'); H.l.want('open', .6); H.r.want('open', .3); }
    else {
      const v = this.hero ? (s.speed ?? 0) : ch.state.L === 'Jog_Fwd_Loop' ? 4.4 : ch.state.L === 'Walk_Loop' ? 1.5 : 0, run = clamp((v - 2.2) / 2.4), sprint = clamp((v - 6.4) / 1.6);
      // RIGHT: the gun. Finger along the frame when carrying (trigger discipline, what every instructor teaches), on the
      // trigger when the gun is up or just fired; no gun: the same hand as the left
      const up = st ? (st.supportW || 0) : (ch.mind === 'aim' || ch.mind === 'fire' ? 1 : 0), hot = clamp(up * 1.5) || (this.T - this.lastFire < .6 ? 1 : 0);
      if (gunOn && this.grip) { H.r.want(this.grip.carry, 1 - hot); H.r.want(this.grip.trigger, hot); }
      else this.freeHand(H.r, v, run, sprint, 1);
      // LEFT: support grip on the gun, or free
      const sup = st ? clamp((st.supportW || 0) * 1.25) : 0;
      if (sup > .01 && this.support) H.l.want(this.support, sup);
      if (sup < .99) this.freeHand(H.l, v, run, sprint, 1 - sup);
      if (this.w.grass > .02) { H.l.want('brush', this.w.grass * 3); H.l.flutter = this.w.grass * clamp(v / 2); }
      if (this.w.clench > .05) H.l.want('fist', this.w.clench * 1.5);
      if (this.w.plant > .02) H.l.want('plant', this.w.plant * 4);
      if (this.carveHand) H[this.carveHand].want('plant', Math.abs(this.w.carve) * 3);
      if (st && st.push >= 0) { const t = st.push; H.l.want(t < .3 ? 'open' : 'spread', 4); }   // the Refusal: the hand opens, then spreads as the blast leaves it
      if (st && (st.easeH || 0) > .3) { H.r.want('open', st.easeH * 1.4); H.r.want('relaxed', st.easeH * .6); H.l.want('relaxed', st.easeH * 1.5); }   // 0.54 at ease: the hip hand lies flat-ish on the belt, the hanging one loose
      if (this.hero && this.airSpread > .02) for (const sd of gunOn ? ['l'] : ['l', 'r']) { H[sd].want('open', this.airSpread * 2); H[sd].want('spread', this.airSpread * .8); }   // (0.127 ready, not splayed)
      if (this.hero && this.w.rush > .05) { H.l.want('blade', this.w.rush * 2.5); H.l.flutter = Math.max(H.l.flutter, this.w.rush * .5); if (!gunOn) H.r.want('blade', this.w.rush * 2.5); }
      // 0.52 swept back: long fingers that flutter in the wind with speed, and spread as he fights for balance (the inside hand of a hard lean most)
      if (this.w.bolt > .05) { H.l.want('relaxed', this.w.bolt * 2); H.l.want('open', this.w.bolt * 2); H.l.flutter = Math.max(H.l.flutter, this.w.bolt * .35 * Math.max(0, s.boltK ?? 0)); }   // 0.54 cupped round the orb, fingers twitching with the charge
      if (this.w.throw > .05) H.l.want('spread', this.w.throw * 6);   // (thrown: the hand flies open)
      // 0.56 the Almighty: open hands, fingers spread hard against what they hold; the coil: a fist that tightens as it fills, the guard open;
      // the strike: fist; the hook: fist
      if (this.w.ward > .05) { const k = Math.max(0, s.wardK ?? 0); for (const sd of ['l', 'r']) { if (sd === 'r' && gunOn) continue; H[sd].want('clutch', this.w.ward * 14); H[sd].flutter = Math.max(H[sd].flutter, this.w.ward * .10 * k); } }
      if ((st?.burst ?? -1) >= 0) { const w = st.burst < .7 ? 18 : 18 * Math.max(0, 1 - (st.burst - .7) / .5); for (const sd of ['l', 'r']) if (!(sd === 'r' && gunOn)) H[sd].want(st.burst < .05 ? 'clutch' : 'drive', w); }
      if (this.w.coil > .05) { const cs = s.coilSide === 'l' ? 'l' : 'r', co = cs === 'l' ? 'r' : 'l'; if (!(cs === 'r' && gunOn)) H[cs].want('fist', this.w.coil * 6); if (!(co === 'r' && gunOn)) H[co].want('blade', this.w.coil * 3); }
      if (this.w.strike > .05) { const ss = s.strikeSide === 'l' ? 'l' : 'r'; if (!(ss === 'r' && gunOn)) H[ss].want('fist', this.w.strike * 8); const so = ss === 'l' ? 'r' : 'l'; if (!(so === 'r' && gunOn)) H[so].want('fist', this.w.strike * 3); }
      if (this.w.hook > .05) H.l.want('fist', this.w.hook * 8);
      if (this.w.guard > .05) for (const sd of ['l', 'r']) { if (sd === 'r' && gunOn) continue; H[sd].want('fist', this.w.guard * 4); }
      // 0.60 FISTS. Since 0.57 the blows are captured clips, and those have no finger tracks: every punch landed with a loose open hand. The
      // clip that is playing now says what the hands do: closed hard for a blow or a guard, loose and open to balance a dodge or a flip,
      // spread wide to let the Almighty go. Quick on purpose: the jab lands 0.12 s after it starts.
      const act = ch.state.F && (ch.clipHold || 0) > .2 ? clipHands(ch.state.F) : null;
      if (act) { for (const sd of ['l', 'r']) if (!(sd === 'r' && gunOn)) H[sd].want(act, 40 * ch.clipHold); }
      if (st && st.support && sup > .6 && this.support && !act && !(st.push >= 0)) H.l.want(this.support, 60 * sup);   // 0.71 holding a gun is all that hand does: no brushing the grass on the side
      const sf = this.surf; if (sf && sf.sw > .05 && this.w.bolt < .5 && this.w.throw < .5) { const e = sf.effort, wind = .25 + .75 * sf.speedK;
        for (const sd of ['l', 'r']) { if (sd === 'r' && gunOn) continue; const h = H[sd]; h.want('blade', sf.sw * 2.5 * (1 - e)); h.want('spread', sf.sw * 3 * e); h.flutter = Math.max(h.flutter, sf.sw * wind * .9); } }
      // 0.85 flight: wing hands spread flat on the air in a glide, long blades in flight, a closed fist at the point of a boost, loose in a hover
      if (this.w.fly > .02 && s.flight) { const f = s.flight, w = this.w.fly, ls = gunOn ? 'l' : 'r'; for (const sd of ['l', 'r']) { if (sd === 'r' && gunOn) continue; const h = H[sd]; h.want('spread', 3 * (this.flyGlide || 0) + 2 * f.brake * w); h.want('blade', 3 * w * f.h * (1 - f.gl) * (sd === ls ? 1 - (this.flyLead || 0) : 1)); if (sd === ls) h.want('fist', 8 * (this.flyLead || 0)); h.want('relaxed', 1.5 * w * (1 - f.h)); h.flutter = Math.max(h.flutter, w * (.2 + .7 * Math.min(1, f.v / 60))); } }
      if (st && Math.abs(st.flinch || 0) > .05) { H.l.want('spread', Math.abs(st.flinch) * 4); }   // hit: the free hand flies open (a startle)
      if (!this.hero && (ch.kb || ch.air)) { H.l.want('spread', 3); }    // thrown by the push (troopers). (0.126 the hero got a `ch.air` of his own in 0.97, world/air.js, and from that day his left hand stood wide open in everything he did)
    }
    // 0.54 hands that answer the body: landing from a jump the fingers splay to take it, then settle; and never perfectly still at rest
    // (a slow, small drift of every finger: a live hand, not a statue)
    if (!dead) { const air = s.ground === false; if (this.wasAir && !air) this.w.land = Math.min(1, .35 + Math.abs(this.lastVy || 0) / 12); this.wasAir = air; this.lastVy = s.vy ?? 0;
      this.w.land = Math.max(0, (this.w.land || 0) - dt / .3);
      if (this.w.land > .02) { H.l.want('spread', this.w.land * 2.5); if (!gunOn) H.r.want('spread', this.w.land * 2.5); }
      // 0.102 loose = nothing in the hand and nothing being done with it: it hangs by its own weight and drifts slowly (world/hands.js HAND_LIFE)
      const F = ch.state.F && clipHands(ch.state.F) ? 1 : 0, busy = Math.max(F, this.w.coil || 0, this.w.strike || 0, this.w.guard || 0, this.w.hook || 0, this.w.ward || 0, this.w.plant || 0, this.w.clench || 0, this.force ? 1 : 0);
      const sup = st ? clamp((st.supportW || 0) * 1.25) : 0; H.l.loose = clamp(1 - Math.max(busy, sup)); H.r.loose = gunOn ? 0 : clamp(1 - busy); } else H.l.loose = H.r.loose = .5;
    { const pr = st?.presence?.hands; if (this.hero && !dead && pr && pr.e > .02) for (const sd of ['l', 'r']) { const q = pr[sd], h = H[sd], w = 30 * pr.e; h.want(q.a, w * (1 - q.m)); h.want(q.b, w * q.m); h.wave = q.wave * pr.e; h.loose *= .45; } }
    if (this.wallGrip > .05 && this.wallHand) H[this.wallHand].want(Contact.FLAT, this.wallGrip * 12);
    if (this.hero && this.wallFreeW > .05 && s.onWall) { const h = H[this.wallFree]; h.want('open', this.wallFreeW * 6); h.want('spread', this.wallFreeW * (3.5 + 1.5 * Math.sin(this.T * 3.1))); h.flutter = Math.max(h.flutter, this.wallFreeW * .22); }   // 0.127 long fingers that feel for his balance
    if (!dead) this.palms?.shape(H);
    if (!dead) this.contact?.fingers(H);
    H.l.speed = H.r.speed = this.contact?.want.l || this.contact?.want.r || ch.state.F && clipHands(ch.state.F) === 'fist' ? 3 : this.w.rush > .3 ? 1.6 : 1;   // (0.60 a fist snaps shut)
    H.l.update(dt); H.r.update(dt);
    if (this.hero) { const pr = !dead && st?.presence, q = pr && pr.k > .02 ? pr : null; if (q?.light || q?.write || this.tips) (this.tips ||= new Tips(this)).update(dt, q?.light, q?.write); }   // 0.127 (world/tips.js)
  }
  // a hand with nothing in it: relaxed standing and walking, a loose sprinter's hand at a run, the same hand opened by the speed at a full sprint (0.102: it was flat)
  freeHand(h, v, run, sprint, w) {
    if (w <= .001) return;
    h.want('relaxed', w * (1 - run)); h.want('run', w * run * (1 - sprint)); h.want('sprint', w * sprint * .75); h.want('run', w * sprint * .25);
    if (this.ch.look?.hand === 'fighter') h.want('fist', w * (.10 + .55 * run * (1 - .4 * sprint)));   // his own hand is never quite open: half a fist on the run
  }

  // ---- THE GRIP: close each finger of the gun hand until it touches the gun (GraspIt!-style auto-grasp), once. The index
  // gets two answers: resting straight along the frame (carry) and wrapped on the trigger (aim, fire)
  solveGrip() {
    const ch = this.ch, gun = ch.gear.gun, hand = this.hands.r; if (!hand.ok) return;
    const key = gun.getChildMeshes().filter(m => m.isEnabled(false)).map(m => m.getTotalVertices()).join('/');
    if (GRIPS.has(key)) { this.grip = GRIPS.get(key); this.supportPending = !!this.hero && !this.grip.support; this.support = this.grip.support || null; return; }
    this.refresh(hand.node);
    const toHand = Matrix.Invert(hand.node.getWorldMatrix()), pts = gunPoints(gun, toHand);
    this.grip = { carry: closeOn(hand, pts, toHand, false), trigger: closeOn(hand, pts, toHand, true), pts: pts.length, support: null };
    GRIPS.set(key, this.grip); this.supportPending = !!this.hero;
  }
  // the support hand (left): the first time it is fully on the gun (aiming), close its fingers round the gun AND the gun hand
  solveSupport() {
    this.supportPending = false; const L = this.hands.l, R = this.hands.r, gun = this.ch.gear?.gun; if (!L.ok || !gun) return;
    this.refresh(L.node); const toHand = Matrix.Invert(L.node.getWorldMatrix()), pts = gunPoints(gun, toHand);
    for (const f of FINGER_NAMES) for (let i = 0; i < 3; i++) { const b = R.j[f][i]; b.computeWorldMatrix(true); const len = i < 2 ? R.j[f][i + 1].position.y : .02;
      for (let k = 0; k <= 4; k++) { const p = Vector3.TransformCoordinates(new Vector3(0, len * k / 4, 0), b.getWorldMatrix().multiply(toHand)); if (p.length() < .16) pts.push(p); } }
    // and the back of the gun hand (its palm box)
    { const m = R.node.getWorldMatrix().multiply(toHand); for (let y = 0; y <= .1; y += .01) for (let z = -.04; z <= .045; z += .01) pts.push(Vector3.TransformCoordinates(new Vector3(.016, y, z), m)); }
    this.support = closeOn(L, pts, toHand, true);
    // 0.77 a long gun: the palm is up under the handguard and the THUMB lies along its side pointing at the target, the way a
    // rifleman holds one (the auto-grasp left it pointing at the sky: clear of the gun, but no hand does that)
    if (this.ch.gear?.name === 'rifle') this.support.thumb = [.5, .3, .4, .3];
    if (this.grip) this.grip.support = this.support;
  }
}
const GRIPS = new Map();   // the grip for each gun model, solved once and shared by everyone holding one
// points on a gun's surface (corners, edge middles and centres of its triangles), in a hand's space, kept only near the hand
// and thinned to one per 4 mm cell (enough to stop a finger, a few thousand at most)
function gunPoints(gun, toHand) {
  const pts = [], seen = new Set();
  for (const mesh of gun.getChildMeshes()) { if (!mesh.isEnabled(false)) continue;
    const P = mesh.getVerticesData(VertexBuffer.PositionKind), I = mesh.getIndices(); if (!P || !I) continue;
    mesh.computeWorldMatrix(true); const m = mesh.getWorldMatrix().multiply(toHand);
    const add = (x, y, z) => { const p = Vector3.TransformCoordinates(new Vector3(x, y, z), m); if (p.length() > .16) return; const k = Math.round(p.x / .004) + ',' + Math.round(p.y / .004) + ',' + Math.round(p.z / .004); if (!seen.has(k)) { seen.add(k); pts.push(p); } };
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      add(P[a], P[a + 1], P[a + 2]); add((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3);
      add((P[a] + P[b]) / 2, (P[a + 1] + P[b + 1]) / 2, (P[a + 2] + P[b + 2]) / 2); }
  }
  return pts;
}

// close a hand's fingers onto a point cloud (in that hand's space). For each finger, bend the knuckle (with the other two
// joints following the way a real finger does: middle ~1.1x, tip ~0.7x of it) until a point of the finger touches the
// gun, then bend the middle and the tip joint on their own until they touch too. Thumb last, wrapping the other side.
function closeOn(hand, pts, toHand, triggerFinger) {
  const shape = {}, save = {}; for (const f of FINGER_NAMES) save[f] = hand.cur[f].slice();
  // how many sample points along the finger touch the gun (0 = clear)
  const contacts = (f, r) => {
    hand.write(f); const J = hand.j[f]; let n = 0;
    for (let i = 0; i < 3; i++) J[i].computeWorldMatrix(true);
    const len = f === 'thumb' ? [.036, .030, .026] : null;
    for (let i = f === 'thumb' ? 1 : 0; i < 3; i++) {   // (the thumb's root sits in the ball of the hand, which presses on the grip anyway)
      const m = J[i].getWorldMatrix().multiply(toHand), L = i < 2 ? J[i + 1].position.y : (len ? len[2] : .02);
      for (let k = 1; k <= 3; k++) { const p = Vector3.TransformCoordinates(new Vector3(0, L * k / 3, 0), m);
        for (const q of pts) if (Vector3.DistanceSquared(p, q) < r * r) { n++; break; } }
    }
    return n;
  };
  const touches = (f, r) => contacts(f, r) > 0;
  for (const f of FINGER_NAMES) {
    const a = hand.cur[f]; a.fill(0); const r = f === 'thumb' ? .012 : .0105;
    if (f === 'index' && !triggerFinger) { a.splice(0, 4, .12, .08, .05, .02); shape[f] = a.slice(); continue; }   // straight along the frame
    // the thumb: often it starts INSIDE the grip (the grip fills the space a relaxed thumb hangs in), so search its base for the
    // most wrapped place that is clear (swung furthest round the front, then bent most), then curl its two joints to touch
    if (f === 'thumb') {
      let best = null, bestN = 99;
      for (let o = 1.4; o >= -.8; o -= .1) for (let b = 1.0; b >= -.3; b -= .1) { a[0] = b; a[1] = o; a[2] = a[3] = 0; const n = contacts(f, r); if (n < bestN) { bestN = n; best = [b, o]; } if (n === 0) break; }
      [a[0], a[1]] = best;
      const base = contacts(f, r);
      for (const j of [2, 3]) { for (let k = 0; k < 30; k++) { a[j] += .04; if (contacts(f, r) > base) { a[j] -= .04; break; } } }
      shape[f] = a.slice(); continue;
    }
    // knuckle with the others following
    let t = 0; for (; t < 1.7; t += .04) { if (f === 'thumb') { a[0] = t * .6; a[1] = t * .8; a[2] = t * .5; a[3] = t * .3; } else { a[0] = t; a[1] = t * 1.1; a[2] = t * .7; } if (touches(f, r)) break; }
    t = Math.max(0, t - .04); if (f === 'thumb') { a[0] = t * .6; a[1] = t * .8; a[2] = t * .5; a[3] = t * .3; } else { a[0] = t; a[1] = t * 1.1; a[2] = t * .7; }
    // then the middle and tip joints on their own
    for (const j of f === 'thumb' ? [2, 3] : [1, 2]) { for (let k = 0; k < 30; k++) { a[j] += .04; if (touches(f, r)) { a[j] -= .04; break; } } }
    shape[f] = a.slice();
  }
  for (const f of FINGER_NAMES) { hand.cur[f] = save[f]; hand.write(f); }
  return shape;
}
