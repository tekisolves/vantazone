# VANTA ZONE tests

Playwright scripts with real WebGL (SwiftShader).

## Run
1. Serve the game: `python3 -m http.server 8765` in the repo root.
2. Run a script: `python3 tests/<script>.py`.

Each script prints its results and `errs []` when there are no page errors.
They expect Chrome at `/usr/bin/google-chrome`; change `executable_path` if yours is elsewhere.

## Main scripts
- **2.9.2:** climb.py (wall climb onto roofs, drop, kick-off, bots stay off roofs), inert.py (animation pop filter).
- **2.9:** lodup.py (loadout duplicate), move29.py (slide, thruster hop, locomotion blend).
- **Controls:** ctl.py (phone, controller, laptop), look2.py, hud18.py (button layout, editor, keys), pad18.py (controller).
- **Gameplay:** func.py, park.py (player parkour), botpark.py (enemy parkour).
- **Lab level:** lab.py, lab2.py.
- **Narrator:** nar.py.
- **Performance:** perf3.py `<page> <level>` runs with the CPU slowed 6x. Compare it back to back with the previous version, because timings vary between runs.
- **2.0:** ex20.py (Explore: build, look at 8 spots by time/weather, walk, quit back to a city; add `phone` for the phone profile).
- **1.9.1:** spin19.py (enemy chest angle; run with `python3 tests/spin19.py "window.X=0"`), ctl19.py (keyboard, mouse and controller remapping, view switch).
- **1.9:** chars19.py (characters, third person, full look range), ui19.py (menus, settings, billboard, end screen; phone + laptop).
- **Code check:** swallow.py `<index.html>` finds `//` comments that accidentally swallow code.
