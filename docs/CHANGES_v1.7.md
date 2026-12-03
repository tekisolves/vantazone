# 1.7.2: see what's happening with your controls

Aiming still failed on the laptop after 1.7.1. There are two likely causes this release tackles:

1. **An old version was still loading.** GitHub Pages lets browsers keep the page for about 10 minutes, and the
   offline helper (service worker) went through that same cache.
   - **Fix:** the page is now always re-checked with the server.
   - **New:** the menu shows the **version** (bottom left, e.g. v1.7.2), so you can see what you're running.
2. **A laptop touchpad.** By default, Windows switches the touchpad off for a moment after each key press, so while
   you hold W A S D the view can't move. A web page can't change this.
   - **Fix:** in Windows, Settings → Bluetooth & devices → Touchpad → Taps → Touchpad sensitivity: "Most sensitive",
     or use a mouse.

**New: INPUT CHECK** (⚙ settings, or open the game with `?check` on the end of the address). It shows live:
- the version and device type
- whether the mouse is captured, in free-mouse aim, or not captured
- how many mouse movements arrived, and when
- which keys are held
- the view angle
- any controller
- touch state on phones

If you hold a move key and no mouse movement arrives, it points at the touchpad setting. It works on phone, laptop and
controller, so any future control problem can be seen instead of guessed.

# 1.7.1: you can always aim on a laptop

**Found by testing on Khaya's laptop:** some browsers refuse to capture the mouse. These include embedded browser
windows (it happened in the browser pane on his Windows laptop), pages inside iframes, and some privacy settings. The
game then waited on "CLICK TO AIM" forever, and moving the mouse did nothing, so you couldn't look around or aim.

**Fix: free-mouse aim.** When the browser refuses, the game switches automatically and tells you once:
- The view follows your mouse movement, with the cursor hidden over the game.
- Resting the cursor near the left or right edge keeps turning, so you can always spin round.
- Left click fires, right click scopes, and the wheel swaps, as normal.
- Every click quietly retries the real capture, in case the browser allows it later.

Browsers that allow capture work exactly as before. Phones and controllers never use mouse capture, so they're
unaffected.

**Tested:**
- **Real failure:** reproduced on the laptop (two refusals, mouse movement ignored).
- **Fix, with capture forced to fail:**
  - moving the mouse turns and pitches the view
  - left click fires, right click scopes
  - resting at an edge turns about 1.2–1.4 rad per second
  - Esc pauses
- **Normal capture path:** still recaptures on click.
- **Regression:** the phone and controller tests and the Level 1 playthrough passed with 0 errors.

# VANTA ZONE 1.7: Story, Level 1 "The Lab" (code is your magic)

The first story level. A private lab is building a weapon that runs on code, and you break in by **rewriting the lab's
own code**. Walk up to a lock, camera, turret or terminal and press HACK. You see its real code (JavaScript), tap a
value to change it, press RUN, and the world obeys. Players learn coding by using it to survive, before anyone tells
them it's a lesson.

**How to play:** menu → MODE → **LEVEL 1: THE LAB** (a ✓ appears once you've beaten it).

## The level
You start outside the south fence and work north:

| Area | What's there | Hack | Teaches |
|---|---|---|---|
| Outer fence | cover by the fence | SECURITY GATE: `gate.locked = true` → `false` | **Variables:** a name that holds a value |
| The yard | containers, 4 guards, 3 sweeping cameras (red view cones on the floor; if one sees you, ALARM: every guard learns where you are) | — | stealth |
| Lab door | — | `labDoor.locked` and `labDoor.alarm = "on"`. Unlock it with the alarm still on and the guards come; switch the alarm off first and you walk in silently | **Types:** true/false vs "text" |
| Courtyard | a sentry turret that shreds you in the open | its terminal, behind a low wall: `turret.team = "lab"` → `"you"`, and it turns on the guards. The code shows `if (target.team != turret.team) fire(target);` | **Reading an if** |
| Core door | — | `core.pin` must `== code` | **== compares** |
| Server core | the NEXUS weapon core | `virus.armed = false`, so `if (virus.armed) launch(...)` never runs | **Putting it together** |

Win: **LAB INFILTRATED**, with the usual stats and XP. The top-right pill shows guards down instead of a storm timer,
and an objective line keeps you on track. The area name shows as you enter each part.

## The hack panel
- **Opening it:**
  - Phone: walk up to the thing and the HACK button appears; tap it.
  - Laptop: press **F**.
  - Controller: press **LB / L1**.
- **Changing values:**
  - Phone: tap a value to cycle it.
  - Laptop: click it, or use the arrows plus Space.
  - Controller: d-pad picks a value, ✕/A changes it.
- **Running:** RUN, Enter or □/X.
- **Closing:** CLOSE, Esc or ○/B.
- **The world slows to 20% while it's open.** It's tense (the turret is still shooting), but fair on a phone, where
  tapping takes longer than typing.
- Each panel opens with a one-line lesson (VARIABLES, TYPES, IF, ==).
- A wrong value tells you why, in code terms: `core.pin == code is false (1234 is not 1984)`. That feedback is the
  teaching.

## Look
- Clean white lab blocks gone grimy, with red light strips (red = hostile, the game's colour language), dark server
  racks with LEDs, and tiled floors.
- Security doors with hazard bands and a status light (red = locked, mint = open) that slide away when hacked.
- Hazard stripes in front of every door, and a comms dish on the core roof as the level's landmark.

Same rules and budget as the city: one chunked mesh with baked light and the shared grit texture. Doors, cameras, the
turret and the core are a handful of small meshes.

## Fixes found while building
- **Esc on laptop no longer pauses the game** when you use it to close the hack panel.
- **The storm ring and timer are hidden** in story levels.
- **No bullet holes on lab doors**, since they slide away.

## Tested
Real WebGL, an emulated phone with touch, a laptop with keyboard and mouse, and an emulated Xbox pad.
- **Full phone playthrough:**
  - a wrong RUN explains itself
  - the gate opens
  - a camera spots you and raises the alarm
  - the silent lab door works
  - the turret hurts you
  - hacking the turret's team makes it kill 2 guards
  - the core pin opens the door
  - disarming the weapon wins (LAB INFILTRATED, ✓ saved)
- **Laptop:** F opens the panel, click + Enter runs it, and the mouse is re-captured.
- **Controller:** L1, then ✕, d-pad, ✕, □ opens the lab door silently.

The full regression (city, range, tutorial, controls) passed with 0 errors. On the emulated phone (CPU slowed 6x,
software GPU), the lab runs at 26.3 FPS on average with about 33k triangles, lighter than the city.

## Next for the story
More levels on the ladder: **loops** (`for` every camera at once), **functions** (save a combo as your own spell and
cast it with one tap), **events** (`on alarm → lights out`). Plus a short intro and outro around Level 1.
