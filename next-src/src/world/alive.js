// ALIVE (0.61): the movement between the big movements. It is what a toy lacks and a person never stops doing.
//
// Measured on 0.59 (tests/stiffness.py): the wrists turned 0 degrees in every gait, the collar bones 1-2, the lower back 1. Each arm was a
// rod on a hinge. Why the wrist never moved: the follow-through springs (limbs.js) chase each bone's turn ON ITS PARENT, and the hand's turn
// on the forearm is constant while he walks, so there was nothing to chase. A real hand hangs behind the FOREARM as it swings through space.
//
//   1. SPINE WAVE      each stride is a turn and a side bend that starts at the waist and arrives at the shoulders a little later. The neck and
//                      head take it back out, so his eyes stay level. (Successive breaking of joints, Richard Williams.)
//   2. SHOULDERS       the collar bones carry the arm forward and back and ride up at both ends of the swing. A SIGGRAPH 2016 study (Hoyet et
//                      al.) found shoulder motion has a strong effect on how natural a character looks, for almost no cost.
//   3. LOOSE WRISTS    each hand chases where the forearm has just been, inside what a wrist can do, firm when he grips, aims or strikes.
//   4. NEVER TWICE     every stride is a few percent bigger, smaller, earlier or later than the last, and the arms don't match each other.
//   5. STANDING        the breath reaches the shoulders and hands; now and then he rolls a shoulder or turns a wrist. Small, and never in a loop.
//
// Used by world/limbs.js for the hero and for troopers near enough to see. Cost: ~12 small turns and 2 springs per character per frame.
// Change the feel: ALIVE below. Each row is [speed m/s, value], blended in between.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Space } from '@babylonjs/core/Maths/math.axis';

export const ALIVE = {
  yaw:    [[0, 0], [.6, .07], [1.6, .10], [4.4, .075], [8, .06], [16, .05]],   // spine turn, waist to shoulders (rad), on top of the style layer's own
  roll:   [[0, 0], [.6, .025], [1.6, .035], [4.4, .045], [8, .04], [16, .03]],  // side bend: the shoulder over the standing leg drops
  nod:    [[0, 0], [.6, .012], [1.6, .02], [4.4, .03], [16, .02]],              // the chest gives on each footfall (twice a stride)
  clav:   [[0, 0], [.6, .06], [1.6, .10], [4.4, .17], [8, .2], [16, .2]],       // collar bone forward and back with its arm
  shrug:  [[0, 0], [1.6, .03], [4.4, .06], [16, .06]],                          // and up at each end of the swing
  wrist:  [[0, .10], [1.6, .085], [4.4, .042], [8, .032], [16, .026]],          // how far behind the hand hangs (s, half-life)
  limit: .5,            // the most a wrist gives (rad): it leans into the limit softly, never hits it
  vary: .11,            // how much one stride's swing differs from the next (share)
};
const at = (T, v) => { if (v <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (v - a) / (b - a); } return T[T.length - 1][1]; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const PHASE = .75;      // the stride clock's offset: sin > 0 = left arm forward (the same clock as world/style.js)
const Qc = new Quaternion(), Qi = new Quaternion(), Qg = new Quaternion(), Qd = new Quaternion(), Qh = new Quaternion(), Q0 = Quaternion.Identity(), Fw = new Vector3(), Rt = new Vector3(), Up = new Vector3(0, 1, 0);

export class Alive {
  constructor(limbs, springQ) {
    const ch = limbs.ch, n = b => ch.nodes[b + '_' + ch.tag]; this.L = limbs; this.springQ = springQ; this.on = true;
    this.spine = ['spine_01', 'spine_02', 'spine_03'].map(n); this.neck = n('neck_01'); this.head = n('Head'); this.clav = { l: n('clavicle_l'), r: n('clavicle_r') };
    this.wr = {}; for (const s of ['l', 'r']) this.wr[s] = { chain: [...this.spine, this.clav[s], limbs.arm[s][0].node, limbs.arm[s][1].node], hand: limbs.arm[s][2].node, q: null, v: new Vector3() };
    this.w = 0; this.v = 0; this.T = Math.random() * 40; this.side = -1;
    this.vary = { l: 1, r: 1, y: 1, late: 0 }; this.goal = { l: 1, r: 1, y: 1, late: 0 };   // this stride's differences, eased
    this.act = { t: 3 + Math.random() * 4, k: 0, kind: 0, s: 'l' };                             // the small idle acts
  }
  reset() { for (const s of ['l', 'r']) { this.wr[s].q = null; this.wr[s].v.setAll(0); } this.w = 0; }

  // ---- before the follow-through springs: the spine, the shoulders. free = how much the body is his own (0 while aiming or in a captured clip)
  body(dt, speed, free, moving) {
    const ch = this.L.ch; this.T += dt; this.v += (speed - this.v) * (1 - Math.exp(-dt / .12)); this.w += ((this.on ? free : 0) - this.w) * (1 - Math.exp(-dt / .09));
    if (this.w < .004) return; const w = this.w, v = this.v, ph = ch.state.phase || 0, go = moving ? 1 : 0, rnd = a => (Math.random() * 2 - 1) * a;
    // NEVER TWICE: a new stride rolls new differences; they are eased in over ~0.2 s, so nothing jumps
    const half = ph < .5 ? 0 : 1; if (half !== this.side) { this.side = half; const V = ALIVE.vary; if (half) this.goal.l = 1 + rnd(V); else this.goal.r = 1 + rnd(V); this.goal.y = 1 + rnd(V * 1.6); this.goal.late = rnd(.16); }
    for (const k in this.vary) this.vary[k] += (this.goal[k] - this.vary[k]) * (1 - Math.exp(-dt / .12));
    if (ch.style) { ch.style.varyL = this.vary.l; ch.style.varyR = this.vary.r; ch.style.late = this.vary.late; }   // (world/style.js placeArm reads these)
    ch.root.getDirectionToRef(Vector3.Forward(), Fw); Fw.y = 0; Fw.normalize(); ch.root.getDirectionToRef(Vector3.Right(), Rt); Rt.normalize();
    const phi = (ph + PHASE) * Math.PI * 2 + this.vary.late, rot = (b, ax, a) => { if (b && Math.abs(a) > 1e-4) b.rotate(ax, a, Space.WORLD); };
    // SPINE WAVE: every vertebra a beat after the one under it
    if (go) { const Y = at(ALIVE.yaw, v) * this.vary.y * w, R = at(ALIVE.roll, v) * w, N = at(ALIVE.nod, v) * w; let y = 0, r = 0;
      for (let i = 0; i < 3; i++) { const p = phi - i * .32, a = Math.sin(p) * Y * [.24, .34, .42][i], b = Math.cos(p) * R * [.3, .35, .35][i]; y += a; r += b; rot(this.spine[i], Up, a); rot(this.spine[i], Fw, b); rot(this.spine[i], Rt, (.5 + .5 * Math.cos(2 * p)) * N * .5); }
      rot(this.neck, Up, -y * .4); rot(this.head, Up, -y * .45); rot(this.neck, Fw, -r * .45); rot(this.head, Fw, -r * .4); rot(this.neck, Rt, -N * .5); rot(this.head, Rt, -(.5 + .5 * Math.cos(2 * phi - 1.4)) * N * .6);
      // SHOULDERS
      const C = at(ALIVE.clav, v) * w, S = at(ALIVE.shrug, v) * w;
      for (const s of ['l', 'r']) { const sg = s === 'l' ? 1 : -1, k = Math.sin(phi - .25) * sg * this.vary[s]; rot(this.clav[s], Up, sg * C * k); rot(this.clav[s], Fw, sg * S * k * k); } }
    // STANDING: the breath in the shoulders (two slow waves that never line up, so it never loops), and the small acts
    else { const T = this.T, b = Math.sin(T * 1.55) * .5 + .5, d = Math.sin(T * .43 + 1), A = this.act;
      for (const s of ['l', 'r']) { const sg = s === 'l' ? 1 : -1; rot(this.clav[s], Fw, sg * (.022 * b + .008 * d) * w); rot(this.clav[s], Up, sg * -.014 * b * w); }
      rot(this.spine[1], Rt, -.012 * b * w); rot(this.spine[2], Rt, -.016 * b * w); rot(this.neck, Rt, .02 * b * w); rot(this.spine[1], Fw, .012 * d * w); rot(this.head, Fw, -.014 * d * w); rot(this.head, Up, .02 * Math.sin(T * .31) * w);
      if ((A.t -= dt) <= 0) { A.k = 1e-3; A.kind = Math.random() < .5 ? 0 : 1; A.s = Math.random() < .6 ? 'l' : 'r'; A.t = 6 + Math.random() * 6; }
      if (A.k > 0) { A.k += dt / (A.kind ? 1.1 : 1.35); if (A.k >= 1) A.k = 0; else { const e = Math.sin(A.k * Math.PI), sg = A.s === 'l' ? 1 : -1, c = A.k * Math.PI * 2;
        if (A.kind === 0) { rot(this.clav[A.s], Fw, sg * .13 * e * (.6 - .4 * Math.cos(c)) * w); rot(this.clav[A.s], Up, sg * .11 * e * Math.sin(c) * w); rot(this.neck, Fw, -sg * .05 * e * w); } } } }   // (a slow roll of one shoulder)
  }
  // ---- after the follow-through springs: the hands. loose.l / loose.r = how slack each wrist is (0 = held firm)
  wrists(dt, loose, moving) {
    const half = at(ALIVE.wrist, this.v), A = this.act, T = this.T;
    for (const s of ['l', 'r']) { const W = this.wr[s], h = W.hand?.rotationQuaternion, k = this.on ? clamp(loose[s]) * this.w : 0; if (!h) continue;
      // where the hand would be if it were glued to the forearm: the chain of turns from the waist down (all local, so the model's mirror can't flip it)
      Qc.copyFrom(W.chain[0].rotationQuaternion); for (let i = 1; i < W.chain.length; i++) Qc.multiplyToRef(W.chain[i].rotationQuaternion, Qc); Qc.multiplyToRef(h, Qg);
      if (!W.q || k < .004 || !Number.isFinite(Qg.w)) { if (Number.isFinite(Qg.w)) { W.q = (W.q || new Quaternion()).copyFrom(Qg); W.v.setAll(0); } continue; }
      this.springQ(W.q, W.v, Qg, half, dt); if (!Number.isFinite(W.q.w + W.v.x)) { W.q.copyFrom(Qg); W.v.setAll(0); continue; }
      Quaternion.InverseToRef(Qc, Qi); Qi.multiplyToRef(W.q, Qh); Quaternion.InverseToRef(h, Qi); Qh.multiplyToRef(Qi, Qd); if (Qd.w < 0) Qd.scaleInPlace(-1);   // (the give, as a turn at the wrist)
      const a = 2 * Math.acos(clamp(Qd.w, -1, 1)); if (a > 1e-4) { const lim = ALIVE.limit, b = lim * Math.tanh(a / lim) * k; Quaternion.SlerpToRef(Q0, Qd, b / a, Qd); Qd.multiplyToRef(h, Qh); h.copyFrom(Qh);
        if (a > 1.2) { Quaternion.SlerpToRef(W.q, Qg, 1 - 1.2 / a, W.q); W.v.scaleInPlace(.6); } }
      if (!moving) { const e = A.kind === 1 && A.s === s && A.k > 0 ? Math.sin(A.k * Math.PI) * .3 : 0;                      // (standing: a drift nobody notices, and now and then a turn of the wrist)
        Quaternion.RotationAxisToRef(Vector3.RightReadOnly, (.035 * Math.sin(T * .9 + (s === 'l' ? 0 : 2)) + e * Math.sin(A.k * 6.28)) * k, Qd); h.multiplyToRef(Qd, h); Quaternion.RotationAxisToRef(Vector3.UpReadOnly, (.03 * Math.sin(T * .7 + (s === 'l' ? 1 : 3)) + e) * k, Qd); h.multiplyToRef(Qd, h); }
      if (!Number.isFinite(h.w)) h.copyFrom(Q0); W.hand.computeWorldMatrix(true); }
  }
}
