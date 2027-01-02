# The Watch, made light

A painted watchman is 150,000 triangles. The game draws him with 4,000, 1,200 or 260.

1. `light_watch.py <who>`: takes him apart (body, arms, legs, what he carries), shrink-wraps and thins each part on its own so he never tears, and bakes his colours and folds onto the small one. Needs the big ones (`crew/<who>_duty.blend`, built by `crew.py` on the `warden-concept` branch) and his joints (`crew/J_<who>.json`).
2. `lw_tex.py <who...>`: turns the baked layers into his picture (light from above, dark in the folds).
3. `lw_rig.py`: hangs everyone on the game's skeleton, writes the moves (walk, nod, stop, write, call, sit, doze...) and saves `next-src/public/watch/`.
4. `lw_view.py`, `lw_film.py`: contact sheets to look at.

Who: guard, halla, miro, zeku, dovi, tall, small, courier. Python needs bpy, pymeshlab, xatlas, fast-simplification, scipy, opencv, pillow. Paths at the top of each file point at the work folder.
