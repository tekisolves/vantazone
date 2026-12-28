// THE DASH, SKATED (28 Dec 2026). Khaya: "a mix of Frozone and sliding on his ice at high speed, leaning on turns smoothly like speed skaters, crouching, using his hands on
// turns. Hold it to charge a more powerful one. The longer you run the quicker, not so quick that the player can't control him. Make everything around him slower."
// He lays the Vanta down like ice and skates on it (the body: world/surf.js; the sheet: world/rushfx.js). This file is the rules, player.js plays by them:
//
//   LOAD      standing still, hold the dash: he sinks into a skater's start and the power gathers. Let go and he is thrown forward. A tap is still the flash step, and
//             pushing the stick while you press still dashes at once: nothing you already do got slower
//   BUILD     every second he keeps it going he gets a little faster, up to `more`. A hard turn gives some of it back. He steers exactly as sharply at the top as at the bottom
//             (turn rate, not turning circle), which is what keeps it in your hands
//   THE WORLD past `slowFrom` the others get only a share of time (fo.slow, the same thing his Stillness spell uses): bolts hang, men turn like in water, and it is easier to steer
//             between them. ONLY THEIRS, never the clock of the game. In a match with real people set SKATE.solo = false: for them time must run as it does for everybody
export const SKATE = {
  tap: .17, full: .95,                 // LOAD: shorter than this is a tap; this long is a full load (s)
  start: [20, 58], keep: [.7, 1.3],    // the speed it throws him out at, from a small load to a full one (m/s), and how long he keeps going without a finger on anything (s)
  more: .36, over: 6.5, late: 1.0,     // BUILD: 36% faster in the end, reached this many seconds after the first `late`
  lose: 1.6,                           // how fast a hard turn gives it back (seconds of build per second)
  save: .6,                            // at full build the dash costs this much less power, or it would end just when it gets good
  slow: .42, slowFrom: 34, slowTo: 60, // THE WORLD: the share of time the others get at the top; from this speed to this one (m/s)
  solo: true,
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const built = t => { const k = clamp(((t || 0) - SKATE.late) / SKATE.over); return k * (2 - k); };                  // 0..1, quick at first, then easing off
export const topOf = (speed, t) => speed * (1 + SKATE.more * built(t));
export const timeForOthers = v => SKATE.solo ? 1 - (1 - SKATE.slow) * clamp((v - SKATE.slowFrom) / (SKATE.slowTo - SKATE.slowFrom)) : 1;
