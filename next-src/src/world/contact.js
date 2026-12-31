// CONTACT (0.127): whatever he holds or stands on, he TOUCHES. Khaya: "make sure he actually makes contact ... his hands should grip and keep gripping in an anatomically correct way".
// Before: on a bar it was his WRISTS that sat on it (his fists closed on air 18 cm away), his fingertips went 14 cm into a wall, his feet ran between 10 cm in it and 17 cm off it.
//
// This is the last word on the finished pose, after every clip and layer. It never invents a move: it takes the hand or foot the move already put near something, and puts it ON it.
//   BAR    an overhand grip, as anyone hangs: the bar lies across the root of the fingers (not in the wrist, not at the tips), the fingers go over it and the thumb comes round from
//          below to meet them (thumb under the bar holds best in a straight-arm hang: Gabbard, Patterson & Elledge 1981). The wrist hangs straight under the hand, in line with the pull
//   ROPE   one hand above the other, the rope running aslant through the palm, thumbs up
//   ACROSS from one bar to the next: the back hand lets go, the other is already reaching
//   WALL   the palm flat on it. Strolling, it stays where it was put until he has passed it, then takes a new hold; at a run it skims, and never leaves the wall
//   FEET   on a wall, a tightrope or a beam: a foot that comes close is on it, none goes in
// How far the fingers close is not guessed: each finger is bent until it meets the bar (closeOn, world/limbs.js), once for each thickness.
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';

export const CONTACT = {
  apart: .235,                    // half the distance between his hands on a bar (m): shoulder width
  rope: [.085, -.085], slant: .80, // on a rope: how far each hand is above or below the hold (m), and how much the hand leans along it (rad)
  root: .93, palm: .021,          // where the bar crosses the hand: share of the way from the wrist to the knuckles; half the thickness of the palm (m, before his hand's own size)
  thumb: [.42, 1.05, .62, .50],   // the thumb round the other side, its tip toward the first two fingers
  straight: .965,                 // how straight he hangs: share of the arm's full length
  reach: .16,                     // a foot nearer than this to its surface is standing on it (m)
  sole: .045,                     // the ball of the foot over the ground under it when the shoe is flat (m)
  in: .045, out: .07,             // seconds to take hold and to let go
};
const V = Vector3, UP = new V(0, 1, 0), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };

export class Contact {
  constructor(limbs, closeOn) { this.L = limbs; this.closeOn = closeOn; this.w = { l: 0, r: 0 }; this.shapes = new Map(); this.want = { l: null, r: null }; this.wall = {}; this.on = true; }
  size(sd) { const m = this.L.hands[sd].node.getWorldMatrix().m; return Math.hypot(m[0], m[1], m[2]); }      // (his hands are drawn larger than the skeleton's)
  knuckle(sd) { return this.L.hands[sd].j.middle[0].position.y; }                                             // wrist to knuckles, in the hand's own measure
  // the shape of a hand closed round something `r` thick that crosses it at `lean` (0 = straight across): found by touch, kept
  shape(sd, r, lean) { const key = sd + r.toFixed(3) + lean.toFixed(2); if (this.shapes.has(key)) return this.shapes.get(key); const h = this.L.hands[sd]; if (!h?.ok) return null; this.L.refresh(h.node);
    const k = this.size(sd), R = r / k, c = new V(h.pn * (R + CONTACT.palm), this.knuckle(sd) * CONTACT.root, 0), ax = new V(0, Math.sin(lean), Math.cos(lean)), s = V.Cross(ax, new V(1, 0, 0)).normalize(), t = V.Cross(ax, s), pts = [];
    for (let i = -14; i <= 14; i++) for (let a = 0; a < 16; a++) { const q = a / 16 * 6.2832; pts.push(c.add(ax.scale(i * .006)).addInPlace(s.scale(Math.cos(q) * R)).addInPlace(t.scale(Math.sin(q) * R))); }
    const o = this.closeOn(h, pts, Matrix.Invert(h.node.getWorldMatrix()), true); o.thumb = CONTACT.thumb.slice(); this.shapes.set(key, o); return o; }
  // where the wrist goes so that a thing of thickness r at C lies in the hand. fd: the way the fingers point, pd: the way the palm faces
  wrist(sd, C, r, fd, pd) { const k = this.size(sd); return C.subtract(fd.scale(this.knuckle(sd) * CONTACT.root * k)).subtractInPlace(pd.scale(r + CONTACT.palm * k)); }
  // put the wrist at W and turn the hand; w = how much
  place(sd, W, fd, pd, w) { if (w < .01) return 9; const L = this.L, a = L.arm[sd].map(x => x.node), m = L.hinge.measure(a); if (!m) return 9; const now = m.S.add(m.h.scale(m.d)), T = V.Lerp(now, W, w), D = T.subtract(m.S), d = cl(D.length(), .12, (m.Lu + m.Lf) * .992); D.normalize();
    let p = m.p.subtract(D.scale(V.Dot(m.p, D))); if (p.length() < .08) { const B = L.hinge.frame(); p = B.f.scale(.5).addInPlace(B.r.scale(sd === 'r' ? .6 : -.6)); p.subtractInPlace(D.scale(V.Dot(p, D))); } L.hinge.lay(a, m.S, D, d, m.Lu, m.Lf, p.normalize(), 1); L.orient(sd, fd, pd, w); return V.Distance(m.S.add(D.scale(d)), W); }

  // ---- the hands on a bar or a rope. S = game/swing.js, live
  hang(dt) {
    const L = this.L, S = L.s?.swing, h = S?.on, real = h && (h.kind === 'bar' || h.kind === 'rope') && L.s.mode === 'swing', B = real || this.w.l + this.w.r > .01 ? L.hinge.frame() : null;
    for (const sd of ['l', 'r']) { this.want[sd] = null; const i = sd === 'l' ? 0 : 1, sg = sd === 'r' ? 1 : -1; let hold = real ? 1 : 0, near = S?.grip, other = h;
      // across: this hand is on the old bar at first, or on the new one at the end; in between it is reaching
      const u = real && S.hop > 0 ? 1 - S.hop / S.hopT : -1; if (u >= 0) { const lead = (S.leadHand || 'r') === sd; if (lead) { near = S.to; other = S.nextBar; hold = sm((u - .30) / .4); } else if (u < .40) near = S.from; else { near = S.to; other = S.nextBar; hold = sm((u - .62) / .38); } }
      const w = this.w[sd] += (hold - this.w[sd]) * (1 - Math.exp(-dt / (hold > this.w[sd] ? CONTACT.in : CONTACT.out))); if (!real || w < .01) continue;
      const sh = L.arm[sd][0].node.getAbsolutePosition(), r = other.r ?? .041; let C, fd, pd, lean = 0;
      if (h.kind === 'bar') { const a = other.b.subtract(other.a).normalize(); if (V.Dot(a, B.r) < 0) a.scaleInPlace(-1); C = near.add(a.scale(CONTACT.apart * sg)); fd = C.subtract(sh); fd.subtractInPlace(a.scale(V.Dot(fd, a))).normalize(); pd = V.Cross(a, fd).normalize(); if (V.Dot(pd, B.f) < 0) pd.scaleInPlace(-1); }
      else { const a = h.at.subtract(near).normalize(), inn = B.r.scale(-sg); inn.subtractInPlace(a.scale(V.Dot(inn, a))).normalize(); C = near.add(a.scale(CONTACT.rope[i])); lean = CONTACT.slant; fd = a.scale(Math.sin(lean)).addInPlace(inn.scale(Math.cos(lean))).normalize(); pd = V.Cross(a, inn).normalize(); if (V.Dot(pd, B.f) > 0) pd.scaleInPlace(-1); }      // (on a rope the palms face him)
      const miss = this.place(sd, this.wrist(sd, C, r, fd, pd), fd, pd, w); this.miss = this.miss || {}; this.miss[sd] = miss;
      if (miss < .10) this.want[sd] = this.shape(sd, r, lean); } }

  // ---- the near hand on a wall. Asked for by limbs.js (wallHand, wallGrip)
  onWall(dt) {
    const L = this.L, s = L.s, sd = L.wallHand, W = this.wall; if (!s?.onWall || !s.wallN || !(L.wallW > .25) || !sd || !(L.wallGrip > 0)) { W.at = null; return; }
    const n = s.wallN, node = L.arm[sd][2].node; L.refresh(node); const at = node.getAbsolutePosition(), k = this.size(sd), off = V.Dot(at.subtract(s.pos), n), flat = CONTACT.palm * k + .004, slow = (s.speed ?? 0) < 3;
    const T = at.subtract(n.scale(off - flat)); if (slow) { if (!W.at || W.sd !== sd || V.Distance(W.at, T) > .34) { W.from = W.at ? W.at.clone() : T.clone(); W.to = T.clone(); W.t = W.at && W.sd === sd ? 0 : 1; W.sd = sd; W.at = T.clone(); } W.t = Math.min(1, W.t + dt / .22); const u = sm(W.t); V.LerpToRef(W.from, W.to, u, W.at); W.now = W.at.add(n.scale(.07 * Math.sin(Math.PI * u))); W.at.copyFrom(W.t < 1 ? W.to : W.at); } else { W.at = null; W.now = T; }
    // (never further along the wall than the arm is long: it was, once a stride, and the hand came off)
    { const S = L.arm[sd][0].node.getAbsolutePosition(), E = L.arm[sd][1].node.getAbsolutePosition(), len = (V.Distance(S, E) + V.Distance(E, at)) * .985, d = V.Dot(S.subtract(W.now), n), along = W.now.subtract(S).addInPlace(n.scale(d)), most = Math.sqrt(Math.max(.0004, len * len - d * d)), l = along.length(); if (l > most) W.now.subtractInPlace(along.scaleInPlace(1 - most / l)); }
    const fd = node.getDirection(UP); fd.subtractInPlace(n.scale(V.Dot(fd, n))); if (fd.length() < .2) fd.copyFrom(UP); this.place(sd, W.now, fd.normalize(), n.scale(-1), cl((L.wallW - .25) / .4)); }

  // ---- the feet on whatever is not the ground (the ground has world/feet.js)
  feet() {
    const L = this.L, s = L.s, G = L.surf?.leg, line = s?.mode === 'line' && s.swing?.on; if (!G || !s || !(line || s.onWall && s.wallN)) return; const n = line ? UP : s.wallN, P = s.pos, d = line ? s.swing.dir : null, side = d && new V(d.z, 0, -d.x), F = L.ch.root.getDirection(Vector3.Forward());
    for (const sd of ['l', 'r']) { const g = G[sd]; if (!g.ball || !g.ft) continue; L.refresh(g.ball); const b = g.ball.getAbsolutePosition(), a = g.ft.getAbsolutePosition().clone(), h = V.Dot(b.subtract(P), n) - CONTACT.sole, on = 1 - sm(h / CONTACT.reach), to = h <= 0 ? 0 : h * (1 - on), mv = n.scale(to - h);
      if (side) mv.addInPlace(side.scale(-V.Dot(b.subtract(P), side) * on)); if (mv.length() < .003) continue; const turn = g.ft.getWorldMatrix().clone(); L.surf.solve(g, a.add(mv), F, 1); L.refresh(g.ft); L.hinge.keep(g.ft, turn); } }

  apply(dt) { if (!this.on || !this.L.hero) return; this.hang(dt); this.onWall(dt); this.feet(); }
  // (a palm flat on a wall: the fingers bent back a little at the knuckles, so the pads lie on it and don't go in)
  static FLAT = { thumb: [-.15, -.55, 0, 0], index: [-.24, .02, .04, .16], middle: [-.25, .02, .04, .04], ring: [-.24, .02, .04, -.10], pinky: [-.21, .03, .05, -.24] };
  // the fingers (called where all the other wishes for them are): nothing else has a say while he holds on
  fingers(H) { for (const sd of ['l', 'r']) if (this.want[sd]) { H[sd].want(this.want[sd], 90 * this.w[sd]); H[sd].loose = 0; H[sd].speed = 2.5; } }
}
