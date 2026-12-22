// PERF (0.43): what keeps the frame short on the Motorola. Measured first, then fixed (tests/perf.py holds the line):
//   1. DON'T EVEN LOOK at what the haze hides. Babylon walks every object in the world each frame to ask "can the camera see
//      you?" (1,160 of them: a fifth of the frame). Now it only walks the ones near enough to be seen; the list is refreshed
//      three times a second.
//      0.87 And of those, only the BLOCKS of the island in front of the camera: fixed things are sorted into 32 m blocks, and a block
//      behind you is skipped in one question instead of a hundred.
//   2. Materials stop re-checking themselves once they're ready.
//   3. Fighters far away use a light version of their outfit (world/wardrobe.js) and, beyond the haze, stop animating.
// The other big ones live elsewhere: the phone's graphics tier (quality.js), one-read noise (style/painterly.js), and the
// lighter city (tools/city_lo.py).
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { Plane } from '@babylonjs/core/Maths/math.plane';

export function makePerf(scene, tier, player) {
  const reach = () => scene.fogEnd + 12, near = { data: [], length: 0 }, view = { data: [], length: 0 }, CELL = 32, planes = Array.from({ length: 6 }, () => new Plane(0, 0, 0, 0)); let t = 0, total = -1, blocks = [], loose = [];
  const statics = new WeakMap();                                         // where each fixed thing is: worked out once
  function refresh() {
    const c = player.cam.globalPosition, R = reach(), out = near.data, grid = new Map(); let n = 0; loose = [];
    for (const m of scene.meshes) {
      if (m.isWorldMatrixFrozen && !m.hasThinInstances && !m.skeleton) {
        let b = statics.get(m); if (!b) { const s = m.getBoundingInfo().boundingSphere; b = [s.centerWorld.x, s.centerWorld.y, s.centerWorld.z, s.radiusWorld]; statics.set(m, b); }
        if (Math.hypot(b[0] - c.x, b[1] - c.y, b[2] - c.z) - b[3] > R && !m.farSee) continue;
        if (m.alwaysSelectAsActiveMesh || m.farSee || m.infiniteDistance || b[3] > CELL) loose.push(m);
        else { const k = Math.floor(b[0] / CELL) * 4096 + Math.floor(b[2] / CELL); let g = grid.get(k); if (!g) grid.set(k, g = { m: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }); g.m.push(m);
          g.x0 = Math.min(g.x0, b[0] - b[3]); g.x1 = Math.max(g.x1, b[0] + b[3]); g.y0 = Math.min(g.y0, b[1] - b[3]); g.y1 = Math.max(g.y1, b[1] + b[3]); g.z0 = Math.min(g.z0, b[2] - b[3]); g.z1 = Math.max(g.z1, b[2] + b[3]); } }
      else loose.push(m);
      out[n++] = m; }
    blocks = [...grid.values()]; near.length = n; total = scene.meshes.length; }
  // is any corner of this block's box on the right side of every edge of the picture?
  const inView = g => { for (const p of planes) if (p.normal.x * (p.normal.x > 0 ? g.x1 : g.x0) + p.normal.y * (p.normal.y > 0 ? g.y1 : g.y0) + p.normal.z * (p.normal.z > 0 ? g.z1 : g.z0) + p.d < 0) return false; return true; };
  const all = scene.getActiveMeshCandidates.bind(scene);
  scene.getActiveMeshCandidates = () => {
    if (!near.length) return all(); if (tier.shadows || scene.activeCamera !== player.cam) return near;   // (a shadow can fall into view from something behind you: those devices keep the full list)
    Frustum.GetPlanesToRef(scene.getTransformMatrix(), planes); const out = view.data; let n = 0; for (const m of loose) out[n++] = m; for (const g of blocks) if (inView(g)) for (const m of g.m) out[n++] = m; view.length = n; return view; };
  scene.onBeforeRenderObservable.add(() => { if ((t -= scene.getEngine().getDeltaTime() / 1000) < 0 || total !== scene.meshes.length) { t = .33; refresh(); } });
  scene.executeWhenReady(() => setTimeout(() => { for (const m of scene.materials) m.checkReadyOnlyOnce = true; }, 1500));
  return { refresh, get near() { return near.length; }, get view() { return view.length; } };
}
