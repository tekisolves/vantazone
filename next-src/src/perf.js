// PERF (0.43): what keeps the frame short on the Motorola. Measured first, then fixed (tests/perf.py holds the line):
//   1. DON'T EVEN LOOK at what the haze hides. Babylon walks every object in the world each frame to ask "can the camera see
//      you?" (1,160 of them: a fifth of the frame). Now it only walks the ones near enough to be seen; the list is refreshed
//      three times a second.
//   2. Materials stop re-checking themselves once they're ready.
//   3. Fighters far away use a light version of their outfit (world/wardrobe.js) and, beyond the haze, stop animating.
// The other big ones live elsewhere: the phone's graphics tier (quality.js), one-read noise (style/painterly.js), and the
// lighter city (tools/city_lo.py).
export function makePerf(scene, tier, player) {
  const reach = () => scene.fogEnd + 12, near = { data: [], length: 0 }; let t = 0, total = -1;
  const statics = new WeakMap();                                         // where each fixed thing is: worked out once
  function refresh() {
    const c = player.cam.globalPosition, R = reach(), out = near.data; let n = 0;
    for (const m of scene.meshes) {
      if (m.isWorldMatrixFrozen && !m.hasThinInstances && !m.skeleton) {
        let b = statics.get(m); if (!b) { const s = m.getBoundingInfo().boundingSphere; b = [s.centerWorld.x, s.centerWorld.y, s.centerWorld.z, s.radiusWorld]; statics.set(m, b); }
        if (Math.hypot(b[0] - c.x, b[1] - c.y, b[2] - c.z) - b[3] > R && !m.farSee) continue; }
      out[n++] = m; }
    near.length = n; total = scene.meshes.length; }
  const all = scene.getActiveMeshCandidates.bind(scene);
  scene.getActiveMeshCandidates = () => near.length ? near : all();
  scene.onBeforeRenderObservable.add(() => { if ((t -= scene.getEngine().getDeltaTime() / 1000) < 0 || total !== scene.meshes.length) { t = .33; refresh(); } });
  scene.executeWhenReady(() => setTimeout(() => { for (const m of scene.materials) m.checkReadyOnlyOnce = true; }, 1500));
  return { refresh, get near() { return near.length; } };
}
