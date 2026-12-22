// HUMAN (0.92): how he says a word with his whole body, and everything he does that nobody asked him to.
//
// CASTING. Until now a power was a straight line from "arm down" to "arm out" with a buzz on top. A real gesture is an arc, and it starts from the
// ground: the hips turn, the chest follows, then the shoulder, the elbow, and the hand arrives last and keeps going after the word has left
// (Laban's effort work; Disney's arcs, anticipation and follow-through; every martial art). So each word has its own path through the air:
//   yari  EMBER      drawn from across the body, a backhand flick, open to the sky     (throwing sparks off his fingers)
//   situ  THREAD     reaches, closes, and hauls it back to the hip                     (a man on a rope)
//   tave  STILLNESS  the hand climbs, then presses the air down, slowly, and stays     (hush)
//   en    NO         palm gathered at the heart, then set against the world            (stop)
// And the held ones never freeze: the hands turn round what they hold, the weight goes from foot to foot, the breath goes on.
//
// REACTIONS. The rule is calm: the bigger the thing, the less he makes of it. But he is a person, so his body gets there first and his cool a beat after.
//   something breaks near him   an arm up before his face, head turned from it, a step's worth of lean; then he looks to see what it was
//   he broke it himself         he only leans into the wind of it
//   he runs into what won't go  he bounces, arms windmilling, catches himself, and walks on as if nothing happened (and rubs the shoulder)
//   he lands or runs badly      now and then a foot slips: two frames of windmill and he has it. Never in a fight, never costing you control
//   he punches a mountain       he shakes the hand out. Once.
//   afterwards, alone           he brushes the dust off his shoulder
//   after the Almighty          one long breath out
// Feel: HUMAN below. Cost: the hero only, a few turns and one arm a frame; nothing at all when nothing is going on.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Space } from '@babylonjs/core/Maths/math.axis';

export const HUMAN = {
  slip: { chance: .22, every: 24, calm: 6 },   // how often a hard landing or a crater's edge catches his foot; not twice in `every` s; only after `calm` s without a fight
  dust: { after: 1.6, dirty: .5 },             // stands still this long, this dirty: he brushes himself off
  shield: .30,                                 // how hard the world must shake for the arm to come up
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), S = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); }, bell = (a, b, c, d, x) => S(a, b, x) * (1 - S(c, d, x));
// three slow waves that never line up: a hand that is held up is never still, and never loops
const drift = (t, s) => (Math.sin(t * 1.1 + s) + Math.sin(t * 1.73 + s * 2.3) * .6 + Math.sin(t * 2.9 + s * 4.1) * .25) / 1.85;
// a smooth path through its points (Catmull-Rom). A key = [time, out, up, forward] from the shoulder, in metres
function along(K, t, o) { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], u = clamp((t - b[0]) / (c[0] - b[0])), u2 = u * u, u3 = u2 * u;
  for (let k = 1; k < 4; k++) o[k - 1] = .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u3); return o; }

// the words. path: his left hand. turn: how far the chest winds away (+) and through (-), when. bow: forward (+). sink: knees (m). palm: where it faces before and after [out, up, fwd]
const WORD = {
  yari: { end: .85, path: [[0, .06, -.42, .12], [.08, -.34, -.34, .20], [.15, -.05, -.05, .50], [.27, .42, .16, .30], [.50, .34, -.12, .20], [.85, .12, -.44, .08]], turn: [.30, -.42], hit: .14, bow: [.05, -.06], sink: .05, f: [[-.6, -.2, .7], [.5, .7, .4]], p: [[-.2, .9, .2], [-.2, .5, .8]] },
  situ: { end: .95, path: [[0, .05, -.40, .14], [.07, .02, -.14, .30], [.14, .0, .02, .57], [.24, .0, .0, .55], [.42, .16, -.30, -.06], [.66, .16, -.32, -.04], [.95, .10, -.44, .06]], turn: [-.22, .46], hit: .30, bow: [.10, -.05], sink: .09, f: [[0, .1, 1], [-.3, .2, .9]], p: [[-1, 0, 0], [-.3, .9, 0]] },
  tave: { end: 1.25, path: [[0, .06, -.40, .12], [.10, .10, .12, .28], [.17, .10, .25, .30], [.55, .06, -.16, .46], [.95, .05, -.20, .46], [1.25, .10, -.44, .08]], turn: [.12, -.10], hit: .30, bow: [-.06, .10], sink: .10, f: [[0, 1, .3], [-.1, .15, 1]], p: [[0, 0, 1], [0, -1, .15]] },
  en:   { end: .90, path: [[0, .05, -.40, .12], [.09, -.12, -.16, .14], [.16, -.04, .02, .55], [.34, -.04, .03, .58], [.56, .04, -.10, .40], [.90, .10, -.44, .08]], turn: [.26, -.36], hit: .15, bow: [-.05, .09], sink: .08, f: [[0, .95, .2], [0, .97, .25]], p: [[-.8, 0, .5], [0, 0, 1]] },
};

export class Human {
  constructor(limbs) { this.L = limbs; const n = b => limbs.ch.nodes[b + '_' + limbs.ch.tag]; this.sp = ['spine_01', 'spine_02', 'spine_03'].map(n); this.neck = n('neck_01'); this.head = n('Head'); this.cl = { l: n('clavicle_l'), r: n('clavicle_r') };
    this.T = 0; this.word = null; this.wt = 9; this.own = 0; this.calm = 9; this.dirty = 0; this.still = 0; this.sink = 0; this.o = [0, 0, 0];
    this.shield = { t: 9, k: 0, yaw: 0 }; this.look = { t: 9, yaw: 0, w: 0 }; this.mill = { t: 9, k: 0, f: 1 }; this.rub = 9; this.shake = 9; this.dust = 9; this.sigh = 9; this.slipT = 0; this.n = { shield: 0, look: 0, slip: 0, bonk: 0, shake: 0, dust: 0, sigh: 0 }; }
  // ---- what happens to him (called by the game)
  say(w) { if (WORD[w]) { this.word = WORD[w]; this.wt = 0; } }
  // the world shook: k = how hard here (0..1), yaw = which way it came from
  shock(k, yaw) { if (this.own > 0 || k < HUMAN.shield * .5) { this.dirty = Math.min(1, this.dirty + k * .5); return; } this.dirty = Math.min(1, this.dirty + k);
    if (k >= HUMAN.shield && this.shield.t > 1.1) { Object.assign(this.shield, { t: 0, k: clamp(k * 1.4, .5, 1), yaw }); this.n.shield++; } if (this.look.t > 2.5) { Object.assign(this.look, { t: k >= HUMAN.shield ? -.55 : 0, yaw }); this.n.look++; } }
  // he ran into something that didn't move
  bonk(v) { this.mill.t = 0; this.mill.k = clamp(v / 40, .6, 1); this.mill.f = -1; this.rub = -1.0; this.dirty = 1; this.n.bonk++; }
  // a foot slips (only when nobody is shooting at him)
  slip(force) { if (!force && (this.slipT > 0 || this.calm < HUMAN.slip.calm || Math.random() > HUMAN.slip.chance)) return false; this.slipT = HUMAN.slip.every; this.mill.t = 0; this.mill.k = .75; this.mill.f = 1; this.n.slip++; return true; }
  ouch() { if (this.shake > 6) { this.shake = -.35; this.n.shake++; } }
  relief() { this.sigh = -.9; this.n.sigh++; }

  get busy() { return !!(this.word && this.wt < this.word.end) || this.shield.t < 1.2 || this.mill.t < .9 || this.rub > 0 && this.rub < 1.5 || this.dust < 1.9; }   // (his left hand is taken)
  // ---- once a frame, from world/limbs.js act(). c = { F, R, U, at, pole, sgn, free, gunUp }
  update(dt, s, c) {
    const { F, R, U, at, pole, sgn, free, gunUp } = c, L = this.L, st = L.ch.style, rot = (b, a, r) => { if (b && Math.abs(r) > 1e-4) b.rotate(a, r, Space.WORLD); }; this.T += dt; const T = this.T;
    for (const k of ['rub', 'shake', 'dust', 'sigh', 'wt']) this[k] += dt; this.shield.t += dt; this.look.t += dt; this.mill.t += dt; this.slipT -= dt;
    const power = s.wardK >= 0 || s.coilK >= 0 || s.strikeT > 0 || st.push >= 0 || L.ch.clipHold > .1; this.own = power ? 1.1 : this.own - dt; this.calm = power || s.aiming || Math.abs(st.flinch || 0) > .05 || this.wt < 1 ? 0 : this.calm + dt;
    this.still = s.ground && s.speed < .4 && !power && !s.aiming ? this.still + dt : 0; let sink = 0;
    const chest = (yaw, bow, side = 0) => { const w = [.22, .33, .45]; this.sp.forEach((b, i) => { rot(b, U, yaw * w[i]); rot(b, R, bow * w[i]); rot(b, F, side * w[i]); }); rot(this.neck, U, -yaw * .4); rot(this.head, U, -yaw * .5); rot(this.head, R, -bow * .6); L.refresh(L.arm.l[2].node); L.refresh(L.arm.r[2].node); };

    // ---- A WORD: hips first (the knees), chest a beat later, the hand last, and it runs on after the word has gone
    if (this.word && this.wt < this.word.end) { const W = this.word, t = this.wt, w = bell(0, .07, W.end - .32, W.end, t), h = W.hit, wind = bell(0, h * .7, h * .75, h + .09, t), thru = bell(h * .7, h + .12, h + .20, W.end - .05, t);
      sink = W.sink * bell(0, h, h + .15, W.end, t); chest(sgn.l * (W.turn[0] * wind + W.turn[1] * thru), W.bow[0] * wind + W.bow[1] * thru);
      const o = along(W.path, t, this.o), P = at('l', o[0], o[1] + .012 * drift(T * 2, 1), o[2]), g = S(h * .6, h + .1, t), v = (a, b) => { const x = a.map((q, i) => q + (b[i] - q) * g); return R.scale(sgn.l * x[0]).addInPlace(U.scale(x[1])).addInPlace(F.scale(x[2])).normalize(); };
      L.reach('l', P, pole('l', .55, -.65, .25), w); L.orient('l', v(W.f[0], W.f[1]), v(W.p[0], W.p[1]), w * .9);
      if (free.r > .5) L.reach('r', at('r', .16 + .10 * thru, -.40 + .10 * thru, -.08 - .12 * thru + .16 * wind), pole('r', .6, -.3, .6), w * .7 * free.r); }   // (the other arm swings against it: that is where the balance comes from)

    // ---- HOLDING: the coil and the Almighty breathe and turn (their arms are placed in limbs.js / style.js)
    const held = Math.max(s.wardK, s.coilK); this.hw = (this.hw || 0) + ((held >= 0 ? 1 : 0) - (this.hw || 0)) * (1 - Math.exp(-dt / .18));
    if (this.hw > .01) { const k = clamp(held), a = this.hw * (1 - .45 * k); chest(.07 * drift(T * .9, 2) * a, .030 * Math.sin(T * 2.1) * a, .055 * drift(T * .7, 5) * a); sink += .022 * (1 + drift(T * .8, 3)) * a; }

    // ---- SHIELD: the arm before his face, away from it
    const Y = yaw => { const d = yaw - s.yaw; return Math.atan2(Math.sin(d), Math.cos(d)); };
    if (this.shield.t < 1.2 && !s.aiming && !power) { const t = this.shield.t, w = bell(0, .17, .42 + .25 * this.shield.k, 1.0, t) * this.shield.k * (1 - gunUp) * (this.wt < .8 ? 0 : 1), y = Y(this.shield.yaw), f = Math.cos(y), sd = Math.sin(y);
      if (w > .01) { chest(-.16 * sd * w, (f > 0 ? .16 : .10) * w, -sd * .12 * w); rot(this.head, U, -Math.sign(sd || 1) * .38 * w); rot(this.head, R, .20 * w); sink += .07 * w; for (const k of ['l', 'r']) rot(this.cl[k], F, (k === 'l' ? 1 : -1) * .14 * w);
        if (!s.rush && !s.flight && !s.climb && !s.onWall) { L.reach('l', at('l', -.20 + .10 * sd * sgn.l, .24, .27), pole('l', .8, -.1, -.3), w); L.orient('l', R.scale(-sgn.l * .85).addInPlace(U.scale(.5)).normalize(), F.scale(.9).addInPlace(U.scale(.2)).normalize(), w * .8); } } }
    // ---- and then he looks. Unhurried
    { const G = this.look, on = G.t > 0 && G.t < 1.5 && !s.aiming && !power && !s.rush && this.word === null | this.wt > .8 ? bell(0, .30, 1.0, 1.5, G.t) : 0; if (on > .01) { const y = clamp(Y(G.yaw), -1.1, 1.1); rot(this.neck, U, y * .35 * on); rot(this.head, U, y * .5 * on); rot(this.sp[2], U, y * .15 * on); } }

    // ---- WINDMILL: a slip (forward) or a bounce (backward). Fast circles that die out, then the shoulders settle
    if (this.mill.t < .95) { const M = this.mill, t = M.t, w = bell(0, .13, .36, .80, t) * M.k, a = 13 * t - 3.2 * t * t, back = M.f < 0; chest(.16 * Math.sin(t * 17) * w, (back ? -.34 : .42) * bell(0, .08, .16, .55, t) * M.k, .15 * Math.sin(t * 14 + 1) * w); sink += .13 * bell(0, .10, .2, .6, t) * M.k;
      if (!s.aiming) for (const [sd, ph] of [['l', 0], ['r', 2.2]]) { const q = a * (back ? 1 : -1) + ph; L.reach(sd, at(sd, .40, .10 + .30 * Math.sin(q), .06 + .26 * Math.cos(q)), pole(sd, .3, -.8, .4), w * (sd === 'l' ? 1 : Math.max(free.r, .4))); } }
    // ---- RUB: the shoulder that took it. Head tipped to it, one roll
    if (this.rub > 0 && this.rub < 1.5 && !power && !s.aiming && s.ground && !s.rush) { const t = this.rub, w = bell(0, .28, 1.0, 1.5, t); chest(0, .05 * w, 0); rot(this.head, F, -sgn.r * .16 * w); rot(this.cl.r, U, .12 * Math.sin(t * 7) * w);
      L.reach('l', at('l', -.33 + .03 * Math.sin(t * 9), -.02 + .025 * Math.cos(t * 9), .20), pole('l', .35, -.75, -.3), w * (1 - gunUp)); }
    // ---- OUCH: the hand that hit the mountain, shaken loose from the wrist
    if (this.shake > 0 && this.shake < 1.1 && !power && !s.aiming && free.r > .4) { const t = this.shake, w = bell(0, .14, .62, 1.1, t), z = Math.sin(t * 34) * (1 - t * .7); L.reach('r', at('r', .12 + .035 * z, -.34 + .05 * Math.abs(z), .24), pole('r', .5, -.6, .5), w * free.r); L.orient('r', F.scale(.7).addInPlace(U.scale(-.5 + .8 * z)).normalize(), U.scale(-1).addInPlace(F.scale(.5 * z)).normalize(), w * free.r); rot(this.head, R, .20 * w); rot(this.head, U, sgn.r * .22 * w); }
    // ---- DUST: alone and still again, he brushes his right shoulder. Three strokes, a glance at it, eyes front
    if (this.dirty > HUMAN.dust.dirty && this.still > HUMAN.dust.after && this.calm > 2 && this.rub > 2 && this.shake > 2 && this.sigh > 2) { this.dust = 0; this.dirty = 0; this.n.dust++; }
    if (this.dust < 1.9) { if (power || s.aiming || s.speed > 2.5 || !s.ground) this.dust = Math.max(this.dust, 1.62); const t = this.dust, w = bell(0, .32, 1.35, 1.9, t), z = Math.sin(clamp((t - .3) / 1.1) * Math.PI * 6);
      rot(this.head, U, sgn.r * .42 * bell(.05, .3, .95, 1.35, t)); rot(this.head, R, .16 * bell(.05, .3, .95, 1.35, t)); rot(this.cl.r, F, -.10 * w); L.refresh(L.arm.l[2].node); L.reach('l', at('l', -.36 - .035 * z, .02 - .03 * z, .16 + .03 * z), pole('l', .3, -.7, -.45), w * (1 - gunUp)); L.orient('l', R.scale(-sgn.l * .9).addInPlace(U.scale(.3)).normalize(), U.scale(-.8).addInPlace(F.scale(-.4)).normalize(), w * .8 * (1 - gunUp)); }
    else this.dirty = Math.max(0, this.dirty - dt * .02);
    // ---- the long breath after the Almighty: up, held, and all of it out
    if (this.sigh > 0 && this.sigh < 2.6 && !power) { const t = this.sigh, i = bell(0, .7, .8, 1.3, t), o = bell(.85, 1.6, 1.7, 2.6, t); chest(0, -.07 * i + .10 * o); for (const k of ['l', 'r']) rot(this.cl[k], F, (k === 'l' ? 1 : -1) * (.10 * i - .07 * o)); rot(this.head, R, .10 * o); sink += .03 * o; }
    this.sink = Number.isFinite(sink) ? sink : 0;
  }
}
