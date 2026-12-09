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

## 1.8.0-b: Parkour (you and the enemies)

### You
- Containers (1.0 high), crates (0.94) and low barriers (1.15) can now be climbed and stood on.
  Buildings, the border, landmarks, lab walls and doors can't.
- One button on every device: press JUMP near a ledge and you climb it. Press JUMP in the open and you hop.
  Hold forward into a ledge in mid-air and you grab it. Walk off an edge and you drop.
- Feel, from platformer design practice (GDC "Building a Better Jump"):
  - coyote time: you can still jump 0.1 s after running off an edge
  - jump buffer: a press up to 0.14 s before landing still counts
  - ledge forgiveness: your feet hang on an edge a little before you fall
  - a harder landing dip after a longer fall
  - a little more air steering
- Bullets and sight are now 3D over low cover: from high ground you can shoot over a container,
  and enemies can see you up there.
- New tutorial step: Climb.

### Enemies
- They use the same climb. Their paths count container tops as walkable; climbing up costs more than
  walking round, so they climb when it is really a shortcut (Dial's bucket queue, cheap on a phone).
- Marksmen look for high ground near them with a view of your last known spot ("HIGH GROUND" tag).
- They can't shoot while climbing, which gives you a window. Climb pose: lean in, knees up.

### Fixes
- The border wall could count as climbable in one check; it can't now.

### Tests (0 errors)
- park.py: climbing, dropping, air grab, coyote time, buildings not climbable, 3D rays, lab walls not climbable.
- botpark.py: enemy climbs and drops, shooting an enemy on a container, 15 s match with no enemy stuck in a wall.
- All older tests pass.
- FPS on the throttled phone test is the same as 1.7.2: 24.5 vs 24.2 (city), 28.5 vs 28.4 (lab).

## 1.8.0: Narrator + sleeker HUD (milestone done)

### IRIS, the narrator
- A woman's voice in your ear, free and offline: the Web Speech API with the voices already on the device.
- Picks the most natural female English voice the device has:
  - Windows: Aria, Jenny, Sonia, Libby
  - Chrome: Google UK English Female
  - Apple: Samantha, Karen, Moira, Tessa, Serena
  - Android: the female Google voices
- Normal pitch and pace (pitch 1, rate 1). Short lines.
- She speaks for: hello at the start, the tutorial steps, being spotted, low health, the storm, kills and headshots,
  enemies left, new guns, your first climb, a marksman taking high ground, and lab hacks and alarms.
- She never talks over herself. There are at least 3 s between lines, and each kind of line has a cool-down so she doesn't nag.
- Subtitles show every line.
- Settings → VOICE: ON / QUIET / TEXT ONLY / OFF. Tapping it plays a sample.
- Phones only allow speech after a tap, so speech is unlocked inside the DEPLOY tap.

### Look
- Quieter, cleaner HUD, pure CSS so it costs nothing:
  - no italics, borderless glass pills
  - thinner health and armour bars, tabular ammo digits
  - lighter minimap ring, slimmer kill feed
  - one colour per meaning (mint = you, amber = armour / direction, coral = danger, violet = storm)

### Tests (0 errors)
- nar.py: voice picker prefers the natural female voice; lines, subtitles, spam guard, TEXT ONLY / OFF / QUIET.
- All earlier tests pass.
- FPS on the throttled phone test: 24.5 (1.7.2: 24.2).

### Still open
- The laptop look issue report (waiting on a ?check screenshot).
- Piper TTS (better voice, ~20 MB download) is a possible later upgrade.
