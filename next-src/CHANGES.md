# VANTA ZONE NEXT: changes

## 0.7.0 (11 Dec 2026): Explore traversal tested and shipped
The work written in cadc943 (untested) is now built, tested and live.
- **Landmarks:** bridge, relay mast, turbines, solar field, farm, lamps, and 8 signal beacons with light beams.
- **Explore HUD:**
  - compass with beacon markers and distances
  - zone names when you enter an area, and banners
  - stamina ring
  - map on **M**, or tap/click the compass
  - found beacons are saved on the device
- **Traversal:**
  - climb any wall you push into, using stamina, then mantle onto the roof
  - kick off the wall with jump
  - glider: jump again in the air, slow sink, steer
  - wading slows you in the river
- **Bugs found by the new tests, and fixed:**
  - **16 city buildings were invisible:** `Building_Medium_2.001_primitive0` wasn't matched because the name clean-up stripped `.001` before `_primitiveN`. Their colliders had a NaN height, so they were invisible walls you couldn't climb. Fixed in town.js and city.js.
  - **Roof heights:** they skip meshes with no vertices, and fall back to 9 m.
  - **Glider never opened:** the same jump press opened it and closed it in one frame.
  - **Quick jump taps were lost:** a tap shorter than one frame (likely at 20 FPS on a phone) never registered. Jump presses are now latched until the next frame, like the fire button, on every device: keyboard, the touch JUMP button and controller A.
- **New test `tests/trav.py`** uses real key presses and checks the game state after each step:
  - climb a 9 m wall and mantle onto the roof
  - glider opens, sinks at -2.2 m/s, flies at 7.7 m/s, then lands
  - beacon found, counter and banner update, still found after a reload
  - map opens with M, closes with M, and opens from the compass
- All tests PASS: smoke, play, fire, explore, trav.
