# VANTA ZONE 1.8 "Finished feel"

## 1.8.0-a: Controls and HUD

### Phone
- New button layout: a thumb arc round FIRE. Every button is at least 48px with at least 8px between buttons
  (Apple 44pt / Material 48dp touch targets; Game Accessibility Guidelines "large and well spaced"; Xbox Accessibility Guideline 107).
- JUMP sits right next to FIRE so one thumb can roll from FIRE to JUMP. Dragging from JUMP also aims (jump-shooting).
- Two preset layouts (Settings → BUTTONS):
  - THUMBS: everything on the right thumb.
  - CLAW: JUMP moves to the left thumb, so you can jump, aim and shoot at the same time.
- Button editor (Settings → EDIT BUTTONS):
  - drag any button to move it; SIZE − / + resizes; OPACITY fades the buttons
  - a red ring warns when two buttons are too close
  - saved on the phone
- Icon buttons (line icon + small label), thinner and quieter than before. They scale with screen height.
- The layout is tested on 640×360, 780×360 and 915×412 screens: no overlaps, nothing over the health/ammo bar.

### Laptop
- Every key can be changed: Settings → KEYS. Click an action, press the new key. A key already in use swaps places.
- All hints and the tutorial show your own keys.
- Arrow keys always move and turn as a backup.

### Controller (Xbox / PlayStation)
- Scaled radial dead zone on both sticks (Josh Sutphin, "Doing Thumbstick Dead Zones Right", Game Developer):
  no drift from worn sticks, and diagonals no longer snap to an axis.
- Two layouts (Settings → PAD):
  - STANDARD: PUBG console.
  - BUMPER JUMPER: jump on LB / L1, so your right thumb stays on the look stick.
- PAD LOOK: separate stick look speed (5 steps, 60% to 150%), as Xbox Accessibility Guideline 107 suggests.
- Hints show the right button for your layout and controller.

### Tests (all passing, 0 errors)
- ctl.py: phone, controller and laptop controls.
- look2.py, func.py, lab.py: existing regression tests.
- hud18.py: layout gaps, editor, saving, key rebinding.
- pad18.py: dead zone, layouts, PAD LOOK.
