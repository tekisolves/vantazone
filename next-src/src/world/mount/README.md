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

## Folding armour
`new Armour(plates, meshes)`, then `armour.wear('mask', true)` and `armour.tick(dt)`. A plate only needs: its group, when it moves, where it hides and how it folds. Works on a person too.

## Rescues
`new Rescue(plan, world)`, then `rescue.tick(dt)` until it is done. A plan says where the person is while nobody has him (`free`), how the beast flies (`fly`), who holds him and when (`holds`: claws, saddle), what happens on the way (`beats`) and where the camera is (`cam`). See `src/skreeRescues.js`.

## Life on the ground
- `Gait.js`: give it any four legs and it plants the paws. The beast only needs `legs` (see the end of `src/world/skree.js`).
- `Walker.js`: where someone is, which way they face, how fast they go. For beasts, people and hares.
- `Will.js`: a behaviour is a generator you read from top to bottom. See `src/skreeLife.js` for bond, follow, guard, hunt and play. A new beast can use the same ones.

## Soft wings
`new Quills(bones, list)` and `quills.tick(dt, wing)`. The list comes from the model file (see `quill(...)` in `tools/beast/sculpt.py`). `FEEL` at the top says how far feathers bend and how springy they are.

## Feathers (or fur) with a mood
`new Hackles(bones, list)` and `hackles.tick(dt, { raise, puff, sleek, shiver, air })`, all 0 to 1, except `air`: the wind as the beast feels it, in its own directions, metres a second. `ZONE` says how far each part of the body goes. The rows follow each other from the head down.

## Wind
`const wind = new Wind('breeze')`, `wind.tick(dt)`, `wind.at(point)` gives metres a second. What a beast feels is that, less its own speed, turned into its own directions (see `body.air` in `src/skreeShow.js`). One wind for the whole scene: grass, cloth or another beast can ask the same object.
