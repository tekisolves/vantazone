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
