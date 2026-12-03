# VANTA ZONE 1.6: controls rebuilt the PUBG Mobile / Free Fire way

Phone shooters have converged on one control style that millions of players already know. 1.6 adopts it on every
device, so the game feels familiar straight away.

## Phone
- **Sprint with the move stick.** Push it past its ring (roughly forward) to sprint. A RUN hint appears above your thumb.
  Hold it there for about 0.6 s and it locks (**AUTO-RUN**), so you can let go and keep running. Touching the stick
  again stops. Scoping or crouching cancels it. The SPRINT button is gone, which frees space.
- **Second FIRE button on the left** (PUBG's left fire), so your right thumb never stops aiming.
  ⚙ **LEFT FIRE** turns it off.
- **SCOPE** (was AIM) sits above FIRE. Tap for on/off, hold for while-held, and drag from it to aim.
- **JUMP:** a quick hop for dodging, as in Free Fire. Enemies hit you less in the air, but your own shots spread
  more. It can't clear walls.
- **CROUCH** (tap on/off): lowers you behind cover, steadies your aim by 30%, slows you, quiets your footsteps, and
  makes you 25% harder to hit when you're still. Sprinting stands you up.
- RELOAD and SWAP moved into the same thumb cluster as FIRE.
- ⚙ **SCOPE SPEED** (slow / med / fast): your look speed while scoped, separate from normal LOOK, as in PUBG.

## Laptop (PUBG PC keys)
| Key | Action |
|---|---|
| W A S D | move |
| Shift | sprint |
| **Space** | **jump** (it used to fire) |
| **C** | crouch on/off |
| **Ctrl** | crouch while held |
| R | reload |
| F | take a gun |
| 1 / 2 / wheel | swap |
| Left click | fire |
| **Right click** | scope: tap = on/off, hold = while held |
| Esc | pause |

Q and E no longer turn the camera (PUBG players expect lean there). The arrow keys still turn, for accessibility.

## Controller (Xbox and PlayStation, PUBG console layout)

| Xbox | PlayStation | Action |
|---|---|---|
| Left stick | Left stick | move |
| Click LS | L3 | sprint |
| Right stick | Right stick | look |
| RT | R2 | fire |
| LT | L2 | scope |
| A | ✕ | jump |
| B (or click RS) | ○ (or R3) | crouch |
| X | □ | reload |
| Y or RB | △ or R1 | swap / take gun |
| Menu | Options | pause |

- **Detects which controller you have.** It shows "PlayStation controller connected" or "Xbox …", and the help and
  tutorial show ✕○□△ / L2 R2 or A B X Y / LT RT to match.
- **Rumble** on shots and hits, using the controller's vibration motors where the browser supports it.
- The touch buttons hide while you use a controller on a phone or tablet, and come back the moment you touch the
  screen.

## Tutorial
It now speaks to whatever you're holding (controller, phone or laptop) and has two new steps: **Sprint** and
**Jump and crouch**.

## Tested
Real WebGL, real touch events, a real keyboard and mouse, and an emulated DualSense. Results:

| Test | Result |
|---|---|
| Stick inside the ring | walk |
| Stick past the ring | sprint (3.4) |
| Letting go while locked | AUTO-RUN at 3.4 |
| Touching the stick again | stops |
| Left FIRE | fires |
| Jump | 0.3 high, lands cleanly |
| Crouch | eye height 0.40, slower walk; sprinting stands you up |
| SCOPE | toggles on tap |
| DualSense | ✕ jump, ○ crouch, R2 fires with rumble, right stick turns, touch buttons hide |
| Laptop Space | jumps, doesn't fire |
| Laptop C / Ctrl | crouch toggles / holds |
| Laptop Shift+W | sprints |
| Laptop right click | tap toggles scope, hold works |

The full 1.5.1 regression passed with 0 errors. Phone FPS matched 1.5.1 back-to-back (23.3 / 23.1 vs 24.2 / 22.1,
CPU slowed 6x, software GPU).
