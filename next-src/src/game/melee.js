// 0.57 MELEE: one framework for every fighter (the hero now, troopers of the dark path, any NPC later, and every learnt path).
//
// What it borrows from the best (research notes in the project: claude/vantazone-melee-research.md):
//  - each move is ANTICIPATION -> HIT -> RECOVERY, written as times in its clip (the retarget tool found the frames where the fist or
//    foot is furthest out: src/game/moves_data.json "peaks");
//  - a CANCEL WINDOW after the hit: a press during a move is buffered and the next move starts the moment the window opens, so a
//    combo flows into itself (Ninja Storm, Devil May Cry: post-hit cancels); a press before the window is never lost;
//  - HIT-STOP sized per move (a jab 2-3 frames, a finisher 5+), the reaction matched to the hit (light flinch, heavy stagger,
//    stun, launch), and the power visibly carried by the limb that lands it.
// A PATH is just a table of moves + a combo order. SIGNAL (below) is the base kit every player has; a learnt path will be another
// table with the same fields (its own clips, damage, reactions, the colour of its power), and the dark path is the troopers' one.
import DATA from './moves_data.json';

const LEN = { ...Object.fromEntries(Object.entries(DATA).map(([k, v]) => [k, v.length])), M_Low_Kick: .95, M_Low_Sweep: 1.25, M_Low_Block: 1, M_Stance_Loop: 2.4, M_Stance2_Loop: 2, M_Stance3_Loop: 3, M_Art_Draw: .55, M_Art_Hold_Loop: 1, M_Art_Strike: .9, M_Art_Beam_Loop: .6, M_Hit_Leg: .8 };   // (0.103 the M_Low ones: tools/make_low_moves.py)

// times are in the CLIP's own seconds. from: where the move starts in the clip (skips a slow wind-up); speed: play rate; hits: the
// near: 0.64 how far from his target he should stand as it lands (m): the step in is worked out from this (combat.js REACH IN)
// clip times it lands (one or several); cancel: from this clip time a buffered press starts the next move; end: the move is over
// (the stance takes back). lunge: m/s forward at the start (the body goes with the blow). stop: hit-stop (s). react: what it does
// to whoever it hits. limb: the bone that lands it (the power is drawn flowing down that arm or leg).
export const SIGNAL = {
  name: 'signal', colour: '#6FF2DE',
  combo: ['jab', 'cross', 'flurry', 'sweep'],
  low: ['shin', 'shin', 'legsweep', 'legsweep'],   // 0.103 the same four beats, low (game/duel.js): high and low mix freely in one combo
  moves: {
    jab:    { near: .84, clip: 'M_Jab', from: .20, speed: 1.7, hits: [.40], cancel: .47, end: .78, limb: ['hand_l'], dmg: [38], reach: 2.5, cone: .45, lunge: 3.5, stop: [.04], react: ['light'] },
    cross:  { near: .84, clip: 'M_Punch', from: .10, speed: 1.5, hits: [.37], cancel: .45, end: .70, limb: ['hand_r'], dmg: [44], reach: 2.6, cone: .45, lunge: 4, stop: [.05], react: ['light'] },
    flurry: { near: .76, clip: 'M_Combo', from: 1.44, speed: 1.3, hits: [1.66, 1.89], cancel: 1.98, end: 2.25, limb: ['hand_l', 'hand_r'], dmg: [30, 36], reach: 2.6, cone: .4, lunge: 3, stop: [.035, .055], react: ['light', 'heavy'] },
    sweep:  { near: 1.12, clip: 'M_Roundhouse', from: .42, speed: 1.35, hits: [1.0], cancel: 1.3, end: 1.55, limb: ['foot_l'], dmg: [80], reach: 3.0, cone: .2, lunge: 5, stop: [.09], react: ['launch'] },
    shin:   { near: .92, clip: 'M_Low_Kick', from: .06, speed: 1.6, hits: [.40], cancel: .52, end: .88, limb: ['foot_r'], dmg: [36], reach: 2.5, cone: .4, lunge: 3, stop: [.05], react: ['leg'], height: 'low' },
    legsweep: { near: 1.0, clip: 'M_Low_Sweep', from: .08, speed: 1.5, hits: [.54], cancel: 1.0, end: 1.22, limb: ['foot_r'], dmg: [70], reach: 2.7, cone: .1, lunge: 3, stop: [.08], react: ['trip'], height: 'low' },
    // 0.103 he is hit himself: no blow in it, he just has to take it (game/combat.js, duels only)
    ouchHigh: { clip: 'M_Hit_Head2', from: 0, speed: 1.7, hits: [], cancel: .55, end: .7, lunge: -2.5 },
    ouchLow:  { clip: 'M_Hit_Leg', from: .02, speed: 1.35, hits: [], cancel: .5, end: .74, lunge: -1.2 },
    ouchHeavy: { clip: 'M_Hit_Rib', from: 0, speed: 1.3, hits: [], cancel: .8, end: 1.0, lunge: -5 },
    // the charged strike (hold MELEE): the coil is drawn by the limbs layer, the release is this clip; combat.js scales it with the charge
    heavy:  { near: .86, clip: 'M_Punch', from: .16, speed: 1.8, hits: [.37], cancel: .55, end: .78, limb: ['hand_r'], dmg: [70], reach: 3.2, cone: .55, lunge: 6, stop: [.07], react: ['launch'] },
    // the flying knee (running into a trooper in the Rush): knee, elbow, a last punch; he loses his speed doing it
    knee:   { near: .74, clip: 'M_Knee', from: .14, speed: 1.4, hits: [.37, .83, 1.33], cancel: 1.45, end: 1.62, limb: ['foot_r', 'hand_r', 'hand_l'], dmg: [50, 35, 70], reach: 2.8, cone: .3, lunge: 7, stop: [.06, .04, .09], react: ['heavy', 'light', 'launch'] },
    dodge:  { clip: 'M_Dodge_Back', from: .42, speed: 1.8, hits: [], cancel: 1.05, end: 1.35, lunge: -8 },
    kip:    { clip: 'M_Kip_Up', from: .12, speed: 1.45, hits: [], cancel: 1.6, end: 1.9, lunge: 4 },
    // the Almighty let go (2H area attack: both palms out); the push itself is combat.js's
    almighty: { clip: 'M_Area', from: .45, speed: 1.25, hits: [], cancel: 1.1, end: 1.4, lunge: 0 },
  },
};

// THE DARK PATH (HALCYON's troopers): slower, heavier, and always the same tell, so a player can learn them: the fist goes dark
// violet and a low hum starts TELL seconds before the blow lands. Block it, step out of it, or hit first.
export const DARK = {
  name: 'dark', colour: '#7A3CFF', tell: .45,
  strings: [['jab'], ['shin'], ['jab', 'hook'], ['jab', 'shin'], ['shin', 'hook'], ['kick']],   // 0.103 what he throws in a duel (the kick is his heavy)
  combo: ['jab', 'hook'],
  moves: {
    jab:  { clip: 'M_Jab', from: .05, speed: 1.15, hits: [.40], cancel: .62, end: .95, limb: ['hand_l'], dmg: [12], reach: 2.1, cone: .5, lunge: 2, stop: [.03], react: ['light'] },
    hook: { clip: 'M_Hook', from: .45, speed: 1.1, hits: [1.0], cancel: 1.2, end: 1.5, limb: ['hand_r'], dmg: [20], reach: 2.2, cone: .45, lunge: 3, stop: [.05], react: ['heavy'] },
    kick: { clip: 'M_Kick', from: .75, speed: 1.15, hits: [1.16], cancel: 1.5, end: 1.8, limb: ['foot_r'], dmg: [24], reach: 2.6, cone: .35, lunge: 2, stop: [.06], react: ['heavy'], heavy: true },
    shin: { clip: 'M_Low_Kick', from: .02, speed: .78, hits: [.40], cancel: .55, end: .92, limb: ['foot_r'], dmg: [14], reach: 2.2, cone: .5, lunge: 2, stop: [.04], react: ['leg'], height: 'low' },
  },
};

// 0.96 THE BEAT OF A BLOW. Every clip used to run at one speed from end to end: a machine's punch. In the best fight animation (and in Ninja Storm) the time
// goes: held, HELD, gone, there, and settling. So each stretch of a move has its own curve: slow off the mark and then a snap into the contact; quick out of
// it and easing to rest. Every stretch still takes exactly as long as before, so blows land, combos open and tells last the same: only the eye is told more.
const BEAT = {
  wind: x => .30 * x + .70 * x * x * x,                       // loads slowly, arrives at 2.4 times the speed
  next: x => .42 * x + .58 * x ** 2.5,                        // from one blow into the next
  out:  x => .35 * x + .65 * (1 - (1 - x) ** 2.2),            // follow-through: past the target fast, then it dies away
  rest: x => .45 * x + .55 * x * x * (3 - 2 * x),             // and home
};
// a move player for one character. hooks: onStart(m), onHit(m, i), onEnd(m). ch must have play(clip, fromFrac, speed) + clearFull()
export function makeFighter(ch, path, hooks = {}) {
  let cur = null, name = null, t = 0, hitI = 0, queued = null, line = [], seg = 0, el = 0, fresh = false;
  // where in the clip he is, `ahead` seconds from now
  const at = ahead => { let i = seg, e = el + ahead; if (!line[i]) return t; while (i < line.length - 1 && e >= line[i].d) e -= line[i++].d; const s = line[i]; return s.a + (s.b - s.a) * BEAT[s.k](Math.min(1, e / s.d)); };
  const F = {
    path,
    get move() { return cur; }, get name() { return name; }, get t() { return t; },
    get busy() { return !!cur; },
    get open() { return !cur || t >= cur.cancel; },            // in the cancel window (or idle): a new move may start
    get active() { return !!cur && hitI < cur.hits.length; },  // a blow still to land
    get landed() { return hitI; },   // 0.109 how many of this move's blows have landed
    // seconds (game time) until the next blow lands, or -1
    get toHit() { if (!cur || hitI >= cur.hits.length) return -1; let s = -el; for (let i = seg; i <= hitI && i < line.length; i++) s += line[i].d; return Math.max(0, s); },
    start(n, opt = {}) { const m = (opt.path || path).moves[n]; if (!m) return false; const sp = m.speed * (opt.speed || 1);
      cur = { ...m, speed: sp }; name = n; t = m.from; hitI = 0; queued = null; seg = 0; el = 0; fresh = true;
      { const P = [m.from, ...m.hits, m.cancel, m.end].filter((x, i, A) => i === 0 || x > A[i - 1]), h = m.hits.length; line = P.slice(1).map((b, i) => ({ a: P[i], b, d: (b - P[i]) / sp, k: i < h ? (i ? 'next' : 'wind') : i === P.length - 2 ? 'rest' : 'out' })); }
      ch.play(m.clip, m.from / (LEN[m.clip] || 1), sp); hooks.onStart?.(cur, n); return true; },
    // press during a move: kept, and started when the cancel window opens
    queue(n) { if (!cur || t >= cur.cancel) return F.start(n); queued = n; return false; },
    stop() { if (cur) { cur = null; name = null; queued = null; ch.clearFull(); } },
    update(dt) {
      if (!cur) return;
      el += dt; while (seg < line.length - 1 && el >= line[seg].d) { el -= line[seg].d; seg++; } t = el >= line[seg].d - 1e-6 && seg === line.length - 1 ? cur.end : Math.max(t, at(0));
      if (fresh) fresh = false;                                   // (the frame he starts on: touching the clip's speed now would show its raw pose for one frame, before the blend)
      else if (dt > 1e-4) ch.beatRate?.(cur.clip, Math.max(.05, (at(dt) - at(0)) / dt));
      { const me = cur; while (cur === me && hitI < cur.hits.length && t >= cur.hits[hitI]) hooks.onHit?.(cur, hitI++, name); if (cur !== me) return; }   // (0.103 the blow itself may end the move: a parry stops the man who threw it)
      if (queued && t >= cur.cancel) { const q = queued; queued = null; F.start(q); return; }
      if (t >= cur.end) { const m = cur, n = name; cur = null; name = null; if (ch.state.F === m.clip) ch.clearFull(); hooks.onEnd?.(m, n); }
    },
  };
  return F;
}
