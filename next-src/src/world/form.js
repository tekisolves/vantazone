import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Space } from '@babylonjs/core/Maths/math.axis';
// FORM (0.125): how his body makes power. What athletes do and he didn't: a shot putter, a boxer and a man throwing a medicine ball all
//   LOAD   sit back into the hips, chest over the knees, elbows close, wrists firm. The strong muscles are stretched and nothing sticks out
//   FIRE   from the ground up: legs, hips, chest, shoulder, elbow, hand, each starting as the one below is at its quickest (Ellenbecker & Aoki 2020, Curr Rev Musculoskelet Med;
//          a cross in boxing: Dinu et al. 2020). The legs, hips and trunk give a little over half of the energy, so the arms may never go first, or alone
//   HOLD   he stops dead at the end of the reach, braced, before anything relaxes. Limp wrists and a pose that melts at once are what read as flimsy
// Used by world/style.js (bones), world/limbs.js (fingers), game/player.js (legs and hips). Metres and radians.
export const GATHER = {
  lean: [.10, .08],        // chest over the knees: at once, and more as it fills
  hinge: .30,              // the whole trunk tips from the hips
  wind: [.10, .12],        // chest wound toward his right hip
  at: [-.13, .33],         // where he holds it, from his upper chest: down, forward (the pit of the stomach: where you hold something heavy)
  wide: [.105, .055],      // from the middle to each palm: empty, and more when full
  down: .07,               // shoulders pulled down
  turn: .30,               // the hands turn round it a little while there is room; full, they are locked
  shake: .0028,            // full, the effort shows in the forearms
};
export const BURST = {
  legs: .00, step: .022, arm: [.045, .125], palm: [.075, .140],   // s: when the legs go, how much later each next part starts, the arms from-to, the wrists from-to
  hold: .62, end: 1.35,    // braced until; back at rest
  lean: .34,               // the whole trunk behind it
  reach: .16,              // shoulder blades forward
  at: [.125, .02, .60],    // palms: out from the middle, up, forward of his upper chest (all but straight: a locked elbow is a hurt elbow)
  shake: .0035,
};
const S = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// where every part is, t seconds after he lets go. on = how much of the pose this is; seg(i) = chest bone i; hold = 1 at the end of the reach, dying away
export function burstAt(t) { if (t < 0) return { on: 0, arm: 0, palm: 0, hold: 0, seg: () => 0 }; const B = BURST, home = S(B.hold, B.end, t), snap = (a, b) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return 1 - (1 - k) ** 3; };
  return { on: S(0, .035, t) * (1 - S(B.hold + .10, B.end, t)), arm: snap(...B.arm) * (1 - .25 * home), palm: snap(...B.palm) * (1 - .6 * home), hold: S(.10, .15, t) * Math.exp(-Math.max(0, t - .14) * 5), seg: i => snap(B.legs + B.step * (i + 1), B.legs + B.step * (i + 1) + .10) * (1 - home) }; }

// A BLOW WITH A BODY BEHIND IT (0.126). The captured punches are sparring: true, and small. Every fighting game pushes them further than life, because on a screen a small true movement is not
// seen (Sakurai on Kazuya; Cartwright on Skullgirls, GDC 2014: clear key poses, then a hold). So as a fist goes out, everything behind it goes with it: the chest turns that shoulder in, the shoulder
// blade slides forward, the trunk goes after it, the other fist comes back to the ribs, and the eyes never leave him. Nothing is timed by hand: it grows out of how far the fist already is, so
// it fits every punch there is and every one still to come. A kick: the trunk leans off it, the arms open against it
export const BLOW = { from: .46, full: .84, turn: .24, blade: .22, lean: .13, back: .30, kick: { from: .55, lean: .20, open: .26 } };
const Rt = new Vector3(), Up = new Vector3(0, 1, 0), Fd = new Vector3(), Dv = new Vector3();
export class BlowForm {
  constructor(ch) { const n = b => ch.nodes[b + '_' + ch.tag]; this.ch = ch; this.sp = ['spine_01', 'spine_02', 'spine_03'].map(n); this.neck = n('neck_01'); this.head = n('Head'); this.arm = {}; for (const s of ['l', 'r']) this.arm[s] = { clav: n('clavicle_' + s), up: n('upperarm_' + s), lo: n('lowerarm_' + s), hand: n('hand_' + s), hip: n('thigh_' + s), knee: n('calf_' + s), foot: n('foot_' + s), k: 0, q: 0 }; this.sign = null; }
  apply(w, F, dt) { const ch = this.ch, blow = /^M_(Jab|Punch|Combo|Hook|Kick|Roundhouse|Low_Kick|Knee)/.test(F), punch = /^M_(Jab|Punch|Combo|Hook)/.test(F), B = BLOW, e = 1 - Math.exp(-dt / .03), S = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }; if (!blow && !Object.values(this.arm).some(a => a.k > .01 || a.q > .01)) return;
    ch.root.getDirectionToRef(Vector3.Forward(), Fd); ch.root.getDirectionToRef(Vector3.Right(), Rt); const rot = (b, ax, a) => { if (b && Math.abs(a) > 1e-4) b.rotate(ax, a, Space.WORLD); }, pos = b => (b.computeWorldMatrix(true), b.getAbsolutePosition()), fresh = b => { const c = []; while (b) { c.unshift(b); b = b.parent; } for (const x of c) x.computeWorldMatrix(true); };
    // which way round a turn goes on this (mirrored) skeleton: tried once, not guessed
    if (!this.sign) { const A = this.arm.l, t = b => { fresh(A.up); const f0 = Vector3.Dot(pos(A.up), Fd); rot(b, Up, .1); fresh(A.up); const d = Vector3.Dot(pos(A.up), Fd) - f0; rot(b, Up, -.1); return d > 0 ? 1 : -1; }, chest = t(this.sp[2]), blade = t(A.clav); fresh(this.neck); const n0 = Vector3.Dot(pos(this.neck), Fd); rot(this.sp[0], Rt, .1); fresh(this.neck); const lean = Vector3.Dot(pos(this.neck), Fd) > n0 ? 1 : -1; rot(this.sp[0], Rt, -.1); fresh(A.hand); this.sign = { chest, blade, lean }; }
    const s = this.sign; for (const k of ['l', 'r']) { const A = this.arm[k], out = (a, b, c) => { pos(b).subtractToRef(pos(a), Dv); const L = Vector3.Distance(a.getAbsolutePosition(), c.getAbsolutePosition()) + Vector3.Distance(c.getAbsolutePosition(), b.getAbsolutePosition()); return Vector3.Dot(Dv, Fd) / (L || 1); }; fresh(A.hand); fresh(A.foot); A.k += ((punch ? S(B.from, B.full, out(A.up, A.hand, A.lo)) : 0) * w - A.k) * e; A.q += ((blow && !punch ? S(B.kick.from, .9, out(A.hip, A.foot, A.knee)) : 0) * w - A.q) * e; }
    const l = this.arm.l.k, r = this.arm.r.k, kick = Math.max(this.arm.l.q, this.arm.r.q), turn = (l - r) * B.turn * s.chest, lean = Math.max(l, r) * B.lean * s.lean - kick * B.kick.lean * s.lean; if (Math.abs(turn) + Math.abs(lean) + kick < 1e-3) return;
    this.sp.forEach((b, i) => { rot(b, Up, turn * [.2, .35, .45][i]); rot(b, Rt, lean * [.4, .35, .25][i]); }); rot(this.neck, Up, -turn * .45); rot(this.head, Up, -turn * .5); rot(this.neck, Rt, -lean * .4); rot(this.head, Rt, -lean * .5);
    rot(this.arm.l.clav, Up, l * B.blade * s.blade); rot(this.arm.r.clav, Up, -r * B.blade * s.blade); rot(this.arm.l.up, Rt, r * B.back + kick * B.kick.open * .6); rot(this.arm.r.up, Rt, l * B.back + kick * B.kick.open * .6);
    fresh(this.arm.l.hand); fresh(this.arm.r.hand); this.n = (this.n || 0) + 1; }
}
