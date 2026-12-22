// WELD (0.85): many small still things become one. A farm fence rail, a mast brace, a camp plate: each was its own object, so each cost the
// graphics chip its own draw call (up to ~250 of them round the farm and the camps, for 4k triangles). Flying shows much more of the island
// at once, so they are welded at load: same shapes, same paint, same pen line, one draw call per colour and neighbourhood.
// Only for things that never move and hang on nothing. cell = how big a neighbourhood is (m): small enough that what's off screen or in the
// haze is still skipped (perf.js).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
export function weld(list, { cell = 130, cast = null, after = null } = {}) {
  const groups = new Map(), rest = [];
  for (const m of list) { if (m.parent || !m.material || m.hasThinInstances || m.isDisposed()) { rest.push(m); continue; }
    const p = m.getAbsolutePosition(), k = [m.material.uniqueId, Math.floor(p.x / cell), Math.floor(p.z / cell), m.casts ? 1 : 0, m.renderOutline ? 1 : 0, m.receiveShadows ? 1 : 0].join('|'); (groups.get(k) || groups.set(k, []).get(k)).push(m); }
  const out = rest;
  for (const g of groups.values()) { if (g.length < 2) { out.push(g[0]); continue; }
    const a = g[0], o = { name: a.name, casts: a.casts, line: a.renderOutline, w: a.outlineWidth, c: a.outlineColor, rs: a.receiveShadows, pick: a.isPickable }; for (const m of g) { m.unfreezeWorldMatrix(); m.computeWorldMatrix(true); }
    const w = Mesh.MergeMeshes(g, true, true); if (!w) { out.push(...g); continue; }
    w.name = o.name; w.receiveShadows = o.rs; w.isPickable = o.pick; if (o.line) { w.renderOutline = true; w.outlineWidth = o.w; w.outlineColor = o.c; } if (o.casts) { w.casts = true; cast?.(w); } w.freezeWorldMatrix(); out.push(w); }
  return out;
}
