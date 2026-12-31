// HINGES (0.126): elbows and knees only fold one way.
//
// WHY IT WAS NEEDED. The arm solvers (world/limbs.js reach, world/style.js armIK) put the hand and the elbow on their spots, but they turn the
// upper arm there by the shortest way round. Nothing asked (1) whether a shoulder can put an elbow there, or (2) which way the elbow's hinge
// faces once it is there. In the dash, in jumps, on walls and drawing the gun his elbows folded up to 120 degrees the wrong way.
//
// WHAT IT DOES, on the finished pose. The hand never moves (2 mm at most, when the arm was locked):
//   1. SIDE    the elbow may swing round the line from shoulder to hand only as far as a shoulder allows. Its easy place: under a hand held out in
//              front, behind a hanging hand, above a hand swept back. From there LIMIT.out degrees outward, LIMIT.in degrees across the body
//   2. HINGE   upper arm and forearm are rolled so the crease of the elbow faces the bend. In this skeleton every elbow and knee hinges on its bone's own X
//   3. SOFT    never dead straight: an athlete's arm stops short of the lock
// A captured blow (M_...) was a real man's arm: only 3 is asked of it.
import { beatDt } from './beat.js';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Space } from '@babylonjs/core/Maths/math.axis';

export const LIMIT = { out: 100, in: 45, elbow: 9, knee: 5, roll: 80, ease: .045 };   // degrees (roll: how far the upper arm may turn about itself in the shoulder; past it the sleeve wrings like a sweet wrapper, and no shoulder does it), and the seconds a correction takes to come and go
const RAD = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), V = Vector3, Y = new V(0, 1, 0), X = new V(1, 0, 0);

// THE KIP AND THE TAP, as a gymnast swings a bar: at the back end the legs hang behind him, knees soft; he comes down with them held back and his chest open (the bow is drawn);
// just past the bottom they whip through and up in front, and that kick is what lifts the swing; then he lets them sink and draws them under him on the way back.
// [where on the circle, thigh ahead of the trunk, bend of the knee (degrees), curl of each spine joint (rad, + = hollow)]
export const PUMP = [[-90, -24, 62, -.05], [-45, -34, 40, -.09], [-8, -14, 14, -.06], [28, 52, 12, .07], [62, 74, 20, .10], [100, 50, 26, .05], [145, 14, 14, .01], [185, -6, 22, -.02], [230, -16, 54, -.04]];
const pump = d => { const K = PUMP, n = K.length; d = ((d + 90) % 360 + 360) % 360 - 90; let i = n - 1; while (i > 0 && K[i][0] > d) i--; const g = j => { const q = Math.floor(j / n), r = K[((j % n) + n) % n]; return [r[0] + 360 * q, r[1], r[2], r[3]]; }, p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), h = p2[0] - p1[0], u = (d - p1[0]) / h, u2 = u * u, u3 = u2 * u;
  return [1, 2, 3].map(c => { const a = (p2[c] - p0[c]) / (p2[0] - p0[0]) * h, b = (p3[c] - p1[c]) / (p3[0] - p1[0]) * h; return (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * a + (3 * u2 - 2 * u3) * p2[c] + (u3 - u2) * b; }); };      // (a smooth closed curve through the drawings)

export class Hinges {
  constructor(limbs) { this.L = limbs; const ch = limbs.ch, n = b => ch.nodes[b + '_' + ch.tag]; this.on = true; this.n = n; this.c = { l: 0, r: 0 }; this.q = {}; this.w = 1; this.stats = { fixed: 0, roll: 0 }; this.rest = {};
    this.legs3 = ['l', 'r'].map(s => [n('thigh_' + s), n('calf_' + s), n('foot_' + s)]); }
  // his own right, up and front, from his shoulders and spine (so it holds upside down and on a wall)
  frame() { const n = this.n, r = n('upperarm_r').getAbsolutePosition().subtract(n('upperarm_l').getAbsolutePosition()).normalize(), u = n('neck_01').getAbsolutePosition().subtract(n('spine_02').getAbsolutePosition()); u.subtractInPlace(r.scale(V.Dot(u, r))).normalize(); return { r, u, f: V.Cross(r, u) }; }
  // the easy place for the elbow, for a hand in direction h
  easy(h, B, out) { const p = V.Cross(B.r, h).addInPlace(B.f.scale(-.22)).addInPlace(B.u.scale(-.12)).addInPlace(out.scale(.25)); p.subtractInPlace(h.scale(V.Dot(p, h))); return p.normalize(); }
  // lay a two-bone limb down: elbow on side p of the line S -> H, hinge facing the bend, the end bone's turn kept
  lay(a, S, h, d, Lu, Lf, p, sg) { const L = this.L, c = clamp((Lu * Lu + d * d - Lf * Lf) / (2 * Lu * d), -1, 1), E = S.add(h.scale(Lu * c)).addInPlace(p.scale(Lu * Math.sqrt(1 - c * c))), H = S.add(h.scale(d)), x = V.Cross(h, p).scaleInPlace(sg), [up, lo, end] = a, keep = end.getWorldMatrix().clone();
    L.orientNode(up, Y, X, E.subtract(S).normalize(), x, 1); L.refresh(lo); L.orientNode(lo, Y, X, H.subtract(E).normalize(), x, 1); L.refresh(end); this.keep(end, keep); }
  keep(end, M) { const m = Matrix.Invert(end.parent.getWorldMatrix()), q = end.rotationQuaternion.clone(); M.multiply(m).decompose(undefined, q); if (Number.isFinite(q.x + q.y + q.z + q.w)) end.rotationQuaternion.copyFrom(q); end.computeWorldMatrix(true); }
  // how far (rad, signed) the upper arm is rolled in its shoulder with the elbow on side p: against the arm of the T-pose swung there the straight way
  roll(a, s, m, p) { const C = a[0].parent.getWorldMatrix(), r = this.rest[s] ||= { u: a[1].position.clone().normalize(), q: this.L._restOf?.(a[0]) }, c = clamp((m.Lu * m.Lu + m.d * m.d - m.Lf * m.Lf) / (2 * m.Lu * m.d), -1, 1), u = m.h.scale(c).addInPlace(p.scale(Math.sqrt(1 - c * c))).normalize();
    const q = r.q, u0 = V.TransformNormal(Y.applyRotationQuaternion(q), C).normalize(), x0 = V.TransformNormal(X.applyRotationQuaternion(q), C).normalize(), k = V.Cross(u0, u), t = V.Dot(u0, u);      // (Rodrigues: the straight turn from u0 to u, put on the hinge)
    const x = x0.scale(t).addInPlace(V.Cross(k, x0)).addInPlace(k.scale(V.Dot(k, x0) / Math.max(.05, 1 + t))), w = V.Cross(m.h, p); return Math.atan2(V.Dot(V.Cross(x, w), u), V.Dot(x, w)); }
  // -> null when there is nothing to work with
  measure([up, lo, end]) { if (!end?.rotationQuaternion) return null; this.L.refresh(end); const S = up.getAbsolutePosition().clone(), E = lo.getAbsolutePosition(), H = end.getAbsolutePosition(), Lu = V.Distance(S, E), Lf = V.Distance(E, H), h = H.subtract(S), d = h.length(); if (!(d > .04) || !(Lu > .02)) return null; h.scaleInPlace(1 / d);
    const p = E.subtract(S); p.subtractInPlace(h.scale(V.Dot(p, h))); const off = p.length() / Lu; if (off > 1e-4) p.normalize(); return { S, h, d, Lu, Lf, p, off }; }
  arms() {
    if (!this.on) return; const L = this.L, dt = beatDt(L.ch, L.scene), e = 1 - Math.exp(-dt / LIMIT.ease), B = this.frame(); let most = 0, big = 0;
    for (const s of ['l', 'r']) { const a = L.arm[s].map(x => x.node), m = this.measure(a); if (!m) continue; const out = s === 'r' ? B.r : B.r.scale(-1), sg = s === 'r' ? 1 : -1;
      const n = this.easy(m.h, B, out), b = V.Cross(m.h, n); if (V.Dot(b, out) < 0 && Math.abs(V.Dot(m.h, B.r)) < .9 || sg * V.Dot(b, V.Cross(m.h, V.Cross(B.r, m.h))) < 0) b.scaleInPlace(-1);
      // how far round from its easy place the elbow is (+ outward). An arm that is nearly straight has no side: it takes the easy one
      let t = m.off > 1e-4 ? Math.atan2(V.Dot(m.p, b), V.Dot(m.p, n)) / RAD : 0; if (t < -(LIMIT.in + 180 - LIMIT.out) / 2 - 90 + LIMIT.out / 2) t += 360; t *= clamp((m.off - .06) / .16);
      const fix = clamp(t, -LIMIT.in, LIMIT.out) - t; this.c[s] += (fix - this.c[s]) * (Math.abs(fix) > Math.abs(this.c[s]) ? Math.max(e, .5) : e); most = Math.max(most, Math.abs(fix));
      const side = q => n.scale(Math.cos(q)).addInPlace(b.scale(Math.sin(q))).normalize(), turn = q => this.roll(a, s, m, side(q));
      // the shoulder's own limit: rolled too far, the elbow comes round until it isn't
      let q = (t + this.c[s]) * RAD; { const R = LIMIT.roll * RAD; let w = turn(q); for (let i = 0; i < 2 && Math.abs(w) > R; i++) { let g = turn(q + .1) - w; if (g > 3) g -= 2 * Math.PI; if (g < -3) g += 2 * Math.PI; q -= (w - Math.sign(w) * R) * (g < 0 ? -1 : 1); w = turn(q); }
        q = Math.atan2(Math.sin(q), Math.cos(q)); const o = this.q[s] ?? q; let j = q - o; j = Math.atan2(Math.sin(j), Math.cos(j)); q = this.q[s] = o + j * (1 - Math.exp(-dt / .03)); big = Math.max(big, Math.abs(w) / RAD); }      // (and it travels there, it never jumps)
      const p = side(q), full = Math.sqrt(m.Lu * m.Lu + m.Lf * m.Lf + 2 * m.Lu * m.Lf * Math.cos(LIMIT.elbow * RAD));
      this.lay(a, m.S, m.h, Math.min(m.d, full), m.Lu, m.Lf, p, 1); }
    this.stats.fixed = most; this.stats.roll = big;
  }
  // HANGING FROM A BAR OR A ROPE (0.126). The captured swing runs on its own clock, so he sat in an L while the bar threw him the other way. His legs are his engine, as any
  // gymnast's: they trail on the way back, whip through under the bar (the 'tap'), and kick up in front of him. They follow the real pendulum (game/swing.js), whatever it does
  hang(w, dt) { const ch = this.L.ch, G = ch.hang; this.hw = (this.hw ?? 0) + ((G?.on ? 1 : 0) - (this.hw ?? 0)) * (1 - Math.exp(-dt / .08)); if (!G || !(this.hw * w > .02)) return; const k = this.hw * w, B = this.frame(), d = B.u.scale(-1), amp = .45 + .55 * G.big;
    // 0.127 HE PUMPS. Where he is on the circle of the swing (-90 the back end, 0 the bottom going forward, 90 the front end, 180 the bottom going back) picks the drawing
    const at = Math.atan2(G.x, G.v) / RAD, a0 = pump(at), bend = a0[2] * amp * k; for (const b of ['spine_01', 'spine_02', 'spine_03']) this.n(b)?.rotate(B.r, bend, Space.WORLD);      // (the chest answers the legs: open while they trail, hollow over the kick)
    this.legs3.forEach((a, i) => { const m = this.measure(a); if (!m) return; const P = pump(at - (i ? 5 : 0)), flex = (6 + (P[0] - 6) * amp) * RAD, kn = (14 + (P[1] - 14) * amp + (i ? 5 : 0)) * RAD;      // (the right leg a breath behind the left: two legs, not one)
      const h = d.scale(Math.cos(flex)).addInPlace(B.f.scale(Math.sin(flex))).addInPlace(B.r.scale((i ? 1 : -1) * .045)).normalize(), len = Math.sqrt(m.Lu * m.Lu + m.Lf * m.Lf + 2 * m.Lu * m.Lf * Math.cos(kn)); V.LerpToRef(m.h, h, k, h); h.normalize();
      const p = V.Cross(h, B.r); p.subtractInPlace(h.scale(V.Dot(p, h))).normalize(); if (V.Dot(p, B.f.scale(Math.cos(flex)).subtractInPlace(d.scale(Math.sin(flex)))) < 0) p.scaleInPlace(-1);
      const o = this.keepLocal(a[2]); this.lay(a, m.S, h, m.d + (len - m.d) * k, m.Lu, m.Lf, p, 1); a[2].rotationQuaternion.copyFrom(o); a[2].computeWorldMatrix(true); });   // (the foot turns with its shin)
  }
  keepLocal(n) { return n.rotationQuaternion.clone(); }
  // the knees, after the feet have been placed (world/guard.js, the last layer of all)
  legs() {
    if (!this.on) return; const B = this.frame(), clip = /^M_/.test(this.L.ch.state.F || '');
    for (const a of this.legs3) { const m = this.measure(a); if (!m) continue; const full = Math.sqrt(m.Lu * m.Lu + m.Lf * m.Lf + 2 * m.Lu * m.Lf * Math.cos(LIMIT.knee * RAD)), ahead = V.Cross(m.h, B.r); ahead.subtractInPlace(m.h.scale(V.Dot(ahead, m.h)));
      const wrong = !clip && m.off > .01 && ahead.length() > .3 && V.Dot(m.p, ahead) < 0; if (!wrong && m.d <= full) continue; if (ahead.length() < .1) continue; ahead.normalize();
      this.lay(a, m.S, m.h, Math.min(m.d, full), m.Lu, m.Lf, wrong || m.off < .03 ? ahead : m.p, 1); }
    // a captured punch locked out: the same soft elbow, on the side it already had
    if (clip) for (const s of ['l', 'r']) { const a = this.L.arm[s].map(x => x.node), m = this.measure(a); if (!m) continue; const full = Math.sqrt(m.Lu * m.Lu + m.Lf * m.Lf + 2 * m.Lu * m.Lf * Math.cos(LIMIT.elbow * RAD)); if (m.d <= full) continue;
      const x = a[0].getDirection(X), p = m.off > .02 ? m.p : V.Cross(x, m.h); p.subtractInPlace(m.h.scale(V.Dot(p, m.h))); if (p.length() < .1) continue; this.lay(a, m.S, m.h, full, m.Lu, m.Lf, p.normalize(), 1); }
  }
}
