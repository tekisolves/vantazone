// THE LANCE, what happens and when (0.105). Hold MELEE: he draws himself like a bow and gathers vanta. Let go: hips, back, shoulder, hand, and a focused
// beam leaves the blade of it. Press again as it leaves and keep holding: he anchors and the beam goes on while his Signal lasts. Two beams that meet
// push against each other: tap to push. One Lance belongs to one fighter, hero or trooper (game/combat.js makes them); the look is world/lancefx.js.
//
//   draw  ->  hold  ->  strike  ->  beam  ->  back to his stance
//   .55 s     as long    .10 s to     .32 s, or as long as
//             as he likes  the snap    it is held and fed
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';

export const LANCE = {
  full: 1.0,            // s from the first moment to full
  beamAt: .30,          // fuller than this, the strike sends a beam (less: a hard knife-hand strike)
  snap: .10,            // s from letting go to the hand being out
  burst: [.22, .42],    // s the beam runs by itself, just enough -> full
  grace: .22,           // s after the snap in which a second press, held, keeps it going
  feed: .30,            // Signal (0..1) a held beam eats in a second
  cost: .10,            // Signal to send one
  reach: 34, fast: 150, // m, and how quickly it gets there (m/s)
  turn: .55,            // rad/s he can still turn while it runs: it is heavy
  dmg: [70, 210],       // the first touch, empty -> full
  tick: [.12, 14],      // while it stays on somebody: every so many s, this much
  wide: .55,            // m from its middle that it hits
  // two beams: where they meet runs from 0 (his hand) to 1 (theirs)
  clash: { tap: .062, them: [.15, .27], lean: .5, max: 5 },   // what one tap wins, what the other side takes back in a second, how much harder it is near the end, s before it is decided
};
const lerp = (a, b, t) => a + (b - a) * t;

// where two beams that meet stand. Pure numbers, tested in tests/unit/duel.mjs
export function makeClash(rand = Math.random) {
  let s = .5, t = 0; const them = lerp(...LANCE.clash.them, rand());
  return { get s() { return s; }, get t() { return t; }, tap() { s += LANCE.clash.tap * (1 - LANCE.clash.lean * Math.max(0, s - .5)); },
    // -> 'won' | 'lost' | null
    step(dt) { t += dt; s -= them * dt * (1 + .35 * Math.sin(t * 5)); if (s >= .92) return 'won'; if (s <= .08) return 'lost'; return t > LANCE.clash.max ? (s >= .5 ? 'won' : 'lost') : null; } };
}

// O, the fighter: { hands(): [front, back], foot(): Vector3, aim(): { from, dir } (unit), play(clip, loop), done(), hit(targets, dmg, first, at), trace(from, dir, max): { len, hits, solid },
//                   sound(name, v, at), shake(v), snap() } and fx (world/lancefx.js)
export class Lance {
  constructor(O, fx) { this.O = O; this.fx = fx; this.st = null; this.k = 0; this.t = 0; this.len = 0; this.tickT = 0; this.slideT = 0; this.held = false; this.end = 0; this.dir = new Vector3(0, 0, 1); this.meet = null; this.runs = 0; }
  get loading() { return this.st === 'draw' || this.st === 'hold'; }
  get beaming() { return this.st === 'beam'; }
  begin() { if (this.st) return false; this.st = 'draw'; this.t = 0; this.k = 0; this.slideT = 0; this.O.play('M_Art_Draw'); this.O.sound('lanceDraw', 1); return true; }
  // he lets go
  loose() { if (!this.loading) return; this.st = 'strike'; this.t = 0; this.power = this.k; this.O.play('M_Art_Strike'); this.O.sound('lanceSnap', 1); }
  // something stops him: hit, thrown, off his feet
  cancel() { if (!this.st) return; const was = this.st; this.st = null; this.k = 0; this.held = false; this.meet = null; this.fx.stop(); this.O.sound('lanceStop'); if (was === 'beam') this.O.sound('lanceEnd', .6); this.O.done(was); }
  update(dt, keep = false) {   // keep: the button is being held (or his mind is made up)
    const O = this.O, fx = this.fx, foot = O.foot(); this.t += dt;
    if (!this.st) { fx.update(dt, foot, null); return; }
    if (this.loading) { this.k = Math.min(1, this.t / LANCE.full); const [L, R] = O.hands(), a = O.aim(); this.dir.copyFrom(a.dir); if (this.t > .10) fx.gather(L, R, a.dir, foot, Math.max(0, (this.k - .10) / .90));
      if (this.st === 'draw') { if (this.t > .10 && this.t < .45 && (this.slideT -= dt) <= 0) { this.slideT = .09; for (const f of O.feet?.() || []) fx.slide(f.at, f.v, .34); } if (this.t >= .51) { this.st = 'hold'; O.play('M_Art_Hold_Loop', true); } }
      if (this.k >= 1 && !this.told) { this.told = true; O.sound('lanceFull', .9); O.shake(.16); } if (this.k > .4) O.shake(.05 + .07 * this.k); fx.update(dt, foot, 'load'); return; }
    this.told = false;
    if (this.st === 'strike') { if (this.t < LANCE.snap) { fx.update(dt, foot, 'load'); return; }
      // THE SNAP
      const a = O.aim(); this.dir.copyFrom(a.dir); this.t = 0; this.len = 0; this.tickT = 0; this.touched = new Set(); this.held = false; this.runs = 0; fx.release(this.power); O.snap(this.power); const near = O.trace(a.from, a.dir, this.power < LANCE.beamAt ? 1.9 : 1.4);
      if (this.power < LANCE.beamAt) { if (near.hits.length) O.hit(near.hits, lerp(LANCE.dmg[0], LANCE.dmg[1], this.power), true, a.from); this.st = 'after'; this.left = .72; fx.stop(); return; }
      this.st = 'beam'; this.end = lerp(...LANCE.burst, (this.power - LANCE.beamAt) / (1 - LANCE.beamAt)); O.sound('lanceBeam', .6 + .4 * this.power); }
    if (this.st === 'after') { fx.update(dt, foot, null); if (this.t > this.left) { this.st = null; O.done('strike'); } return; }
    // ---- THE BEAM
    if (keep && this.t < this.end + LANCE.grace && !this.held && this.power > LANCE.beamAt) { this.held = true; O.play('M_Art_Beam_Loop', true); }
    this.runs += dt; const a = O.aim(), D = this.dir; { const cur = Math.atan2(D.x, D.z), w = Math.atan2(a.dir.x, a.dir.z), d = Math.atan2(Math.sin(w - cur), Math.cos(w - cur)), m = LANCE.turn * dt, y = cur + Math.max(-m, Math.min(m, d)), p = D.y + Math.max(-m, Math.min(m, a.dir.y - D.y)), h = Math.sqrt(Math.max(0, 1 - p * p)); D.set(Math.sin(y) * h, p, Math.cos(y) * h); }
    this.len = Math.min(LANCE.reach, this.len + LANCE.fast * dt); let end = a.from.add(D.scale(this.len)), hits = [], solid = false;
    if (this.meet) end = this.meet.clone(); else { const r = O.trace(a.from, D, this.len); hits = r.hits; solid = r.solid; if (r.len < this.len) { this.len = r.len; end = a.from.add(D.scale(r.len)); } }
    this.tip = end; fx.beamTo(a.from, end, this.power); fx.update(dt, foot, 'beam'); O.shake(.10 + .10 * this.power); O.running?.(end, solid || hits.length > 0 || !!this.meet, dt);
    if (hits.length) { const first = !this.touched.has(hits[0]); if (first || (this.tickT -= dt) <= 0) { this.touched.add(hits[0]); this.tickT = LANCE.tick[0]; O.hit(hits, first ? lerp(LANCE.dmg[0], LANCE.dmg[1], this.power) : LANCE.tick[1], first, end); } }   // (0.108 everyone it reaches takes the full first touch, once: swept across a group it is worth it)
    const go = this.meet || (this.held ? keep && O.feed(LANCE.feed * dt) : this.t < this.end); if (!go) { const held = this.held; this.st = 'after'; this.left = held ? .40 : Math.max(.05, .82 - LANCE.snap - this.t); this.t = 0;   // (left: what remains of the strike's clip: he comes back to his stance on its last frame)
      this.held = false; fx.stop(); O.sound('lanceEnd', .5 + .4 * this.power); O.play('M_Art_Strike', false, held ? .46 : null); O.hush?.(); }
  }
}
