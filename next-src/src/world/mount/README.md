# Beasts and riders: the foundation
Skree is the first beast and the Runner the first rider. Everything they share lives here once, so the next one is mostly numbers.

| File | What it is | Knows about |
|---|---|---|
| `Motion.js` | how it feels right now: turn, climb, load, speed... | nothing |
| `FlightPath.js` | a list of points -> one smooth flight. Writes Motion | Motion |
| `Mind.js` | what he notices, where he wants to look, how alert he is. Never moves a bone | Motion |
| `BeastBody.js` | base class: poses that ease, gaze, a tail that whips | Motion, Mind |
| `SkreeBody.js` | `extends BeastBody`: a griffin's wings, gallop, hind legs, crest | BeastBody |
| `Rider.js` | anyone who can ride. `GESTURES` = small things on top | a mount (below) |
| `Reins.js` | two straps from his hands to the beast | a Rider and a mount |

**Four rules that keep it reusable**
1. They only talk through `Motion` and the mount's empty points. The rider has never heard of a griffin.
2. What everyone shares goes in the base class. What makes him *him* goes in his own class.
3. Numbers live in one table per file (`POSES`, `EASE`, `RIDING`, `GESTURES`). Change those before you change code.
4. The rider moves first, then the head, then the body. `motion.ahead` is what's asked, `motion.turn` is what's felt.

**A new beast (the dragon):** give the model the points `Seat, Pat, Peg_L/R, Rein_L/R, Guide_L/R`, then `class HenaBody extends BeastBody` with its own `POSES` and a `shape(dt)`. FlightPath, Mind, Rider and Reins work as they are.
**A new rider (the Warden):** `new Rider(warden).ride(mount)`.
**Order every frame:** `fly.move, fly.aim -> mind.think -> body.tick -> skree.tick -> rider.tick -> reins.tick`

Tests: `skree_ride` (does the right hand pull, who moves first, do the legs move in pairs), `skree_smooth` (no jerks), `skree` (the whole show).
