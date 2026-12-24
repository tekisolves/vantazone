// THE WATCH FIGHTS BACK (0.112). They keep the Signal locked away, and they fight like it: straight lines, bars, a beat you can count. His answer to them is a bow and
// a river; theirs is a gate. Same weight as the Runner's own two moves, nothing shared in the look or the feel. Ember is theirs (the violet Lance stays the Choir's).
//
//   THE VERDICT   (their Lance)  he braces behind a broken ring of light. The ring CLOSES: that is your clock, you can see how long you have. Then three straight bars
//                                go through it, one for each punch, on an even beat. Step off the line three times, guard them, parry one and it is over, or hit him first
//   THE MARCH     (their dash)   the ground shows his line first. Then three hard steps, each one lands like a stamp and leaves a bar of light standing where he was.
//                                The first two may bend toward you, the last one can't. It ends at arm's length with a blow, in front of you or at your side
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Lance, LANCE } from './art.js';

export const EMBER = '#FF5A36';
export const VERDICT = {
  close: 1.05,          // s until the ring is closed and the first bar goes
  bars: 3, beat: .50,   // how many, and s from one to the next
  snap: .09,            // s from the punch starting to the bar being out
  commit: .20,          // s before each punch he stops following you: that is when you step off the line
  live: .13,            // s each bar stands
  turn: 3.2,            // rad/s he can follow you between two bars (never during one)
  dmg: [13, 13, 22],    // each bar
  moves: [['M_Jab', .10], ['M_Hook', .22], ['M_Art_Strike', 0]],   // the punch behind each bar, and where in it to start
};
export const MARCH = {
  tell: .30,            // s his line lies on the ground before he goes
  steps: 3, step: 2.5,  // how many, m each at the most
  beat: .135,           // s each
  bend: .45,            // rad the line may turn toward you at the start of a step (not the last)
  near: 3.9, far: 11,   // m: from how close, from how far
  stop: 1.45,           // m from you where it ends
  side: .4,             // how often it ends at your side instead of in front of you
  rest: [4.5, 9],       // s between two of them
};
const lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// The Lance's clockwork with another blow in it: O and fx are the same two things Lance takes (game/art.js, world/lancefx.js), so guards, parries, hits, sounds and beams that meet all work as they do there.
export class Verdict extends Lance {
  begin() { if (this.st) return false; this.st = 'draw'; this.t = 0; this.k = 0; this.n = 0; this.O.brace(); this.O.sound('lanceDraw', .9); return true; }
  loose() { if (!this.loading) return; this.power = 1; this.n = 0; this.punch(); }
  punch() { this.st = 'strike'; this.t = 0; const [clip, from] = VERDICT.moves[this.n % VERDICT.moves.length]; this.O.play(clip, false, from); this.O.sound('lanceSnap', .8); }
  update(dt) {
    const O = this.O, fx = this.fx, foot = O.foot(), a = this.st ? O.aim(this.n) : null; this.t += dt;
    if (!this.st) { fx.update(dt, foot, null); return; }
    if (this.loading) { this.k = Math.min(1, this.t / VERDICT.close); if (this.t < VERDICT.close - VERDICT.commit) this.dir.copyFrom(a.dir); const [L, R] = O.hands(); fx.gather(L, R, a.dir, foot, this.k); if (this.t > .4) this.st = 'hold'; if (this.k >= 1 && !this.told) { this.told = true; O.sound('lanceFull', .9); } if (this.k > .5) O.shake(.08 * this.k); fx.update(dt, foot, 'load'); return; }
    this.told = false;
    if (this.st === 'strike') { if (this.t < VERDICT.snap) { fx.update(dt, foot, this.n ? 'beam' : 'load'); return; }
      this.t = 0; this.len = 0; this.touched = new Set(); this.st = 'beam'; if (!this.n) { fx.release(.55); O.snap(1); } else O.snap(.5); O.sound('lanceBeam', .55 + .15 * this.n); }
    if (this.st === 'after') { fx.update(dt, foot, null); if (this.t > this.left) { this.st = null; O.done('strike'); } return; }
    if (this.st === 'wait') { if (this.t < VERDICT.beat - VERDICT.live - VERDICT.snap - VERDICT.commit) this.follow(a.dir, dt); fx.update(dt, foot, null, true); if (this.t >= VERDICT.beat - VERDICT.live - VERDICT.snap) this.punch(); return; }
    // ---- one bar: it goes out and stands there. It never bends
    this.len = Math.min(LANCE.reach, this.len + LANCE.fast * dt); let end = a.from.add(this.dir.scale(this.len)), hits = [], solid = false;
    if (this.meet) end = this.meet.clone(); else { const r = O.trace(a.from, this.dir, this.len); hits = r.hits; solid = r.solid; if (r.len < this.len) { this.len = r.len; end = a.from.add(this.dir.scale(r.len)); } }
    this.tip = end; fx.beamTo(a.from, end, .55 + .2 * this.n); fx.update(dt, foot, 'beam'); O.running?.(end, solid || hits.length > 0 || !!this.meet, dt);
    if (hits.length && !this.touched.has(hits[0])) { this.touched.add(hits[0]); O.hit(hits, VERDICT.dmg[this.n], true, end); if (this.st !== 'beam') return; }   // (parried: the hit itself ended it)
    if (this.meet || this.t < VERDICT.live) return;
    this.t = 0; if (++this.n < VERDICT.bars) this.st = 'wait'; else { this.st = 'after'; this.left = .55; fx.stop(); O.sound('lanceEnd', .7); O.hush?.(); }
  }
  follow(to, dt) { const D = this.dir, cur = Math.atan2(D.x, D.z), m = VERDICT.turn * dt, y = cur + Math.max(-m, Math.min(m, wrap(Math.atan2(to.x, to.z) - cur))), h = Math.sqrt(Math.max(0, 1 - to.y * to.y)); D.set(Math.sin(y) * h, to.y, Math.cos(y) * h); }
}

// One march belongs to nobody: it is kept on the man who does it (fo.march). marks = the pictures (world/watchfx.js), free(x, z, y) = may he stand there
export function makeMarch(player, { free = () => true, marks = null, sound = () => {}, dice = Math.random } = {}) {
  const M = {
    get who() { return M.on; }, on: null,
    can(fo) { const p = fo.root.position, d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z); return !M.on && d > MARCH.near && d < MARCH.far && Math.abs(player.pos.y - p.y) < 1; },
    start(fo) { const p = fo.root.position, a = Math.atan2(player.pos.x - p.x, player.pos.z - p.z); M.on = fo; fo.march = { t: -MARCH.tell, i: -1, yaw: a, side: dice() < MARCH.side ? (dice() < .5 ? 1 : -1) : 0, len: 0, gone: 0 };
      aim(fo, fo.march, 9); fo.restF = null; fo.pose('M_Art_Draw', .30); sound('warnBlow', .9, p); marks?.line(p, fo.march.yaw, Math.min(MARCH.steps * MARCH.step, fo.march.left)); },
    stop(fo) { if (!fo?.march) return; fo.march = null; if (M.on === fo) M.on = null; fo.root.rotation.x = 0; marks?.line(null); },
    // -> true while he is at it, 'there' on the frame he arrives
    update(fo, dt) { const m = fo.march, p = fo.root.position; if (!m) return false; m.t += dt; fo.meleeT = .1; fo.blockT = 0;
      if (m.t < 0) { fo.yaw += wrap(m.yaw - fo.yaw) * (1 - Math.exp(-dt * 16)); return true; }
      const i = Math.floor(m.t / MARCH.beat); if (i !== m.i) { if (i >= MARCH.steps || m.left < .15) { M.stop(fo); fo.gait(0); fo.yaw = Math.atan2(player.pos.x - p.x, player.pos.z - p.z); return 'there'; }
        if (m.i < 0) { fo.clearFull(); marks?.line(null); } m.i = i; if (i && i < MARCH.steps - 1) aim(fo, m, MARCH.bend); m.len = Math.min(MARCH.step, m.left / (MARCH.steps - i)); m.left -= m.len; marks?.bar(p, m.yaw); sound('slide', .55, p); sound('lanceSnap', .35, p); }
      // each step is a stamp: most of it is over in the first half of its beat
      const u = m.t / MARCH.beat - i, v = m.len / MARCH.beat * (1.7 - 1.4 * u), x = Math.sin(m.yaw), z = Math.cos(m.yaw); if (!free(p.x + x * .5, p.z + z * .5, p.y)) { M.stop(fo); fo.gait(0); return 'there'; }
      fo.moveBy(x * v * dt, z * v * dt); fo.yaw += wrap(m.yaw - fo.yaw) * (1 - Math.exp(-dt * 30)); fo.gait(Math.max(6, m.len / MARCH.beat)); fo.root.rotation.x = .30; return true; },
  };
  // where he is going: a point at arm's length from you, in front or at your side; m.yaw turns toward it by at most `most`
  function aim(fo, m, most) { const p = fo.root.position, dx = p.x - player.pos.x, dz = p.z - player.pos.z, a = Math.atan2(dx, dz) + m.side * 1.25, x = player.pos.x + Math.sin(a) * MARCH.stop, z = player.pos.z + Math.cos(a) * MARCH.stop; m.yaw += Math.max(-most, Math.min(most, wrap(Math.atan2(x - p.x, z - p.z) - m.yaw))); m.left = Math.min((MARCH.steps - Math.max(0, m.i)) * MARCH.step, Math.hypot(x - p.x, z - p.z)); }
  return M;
}
