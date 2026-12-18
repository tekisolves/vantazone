// SKIN FIX (0.52): one bend curve for skin AND clothes at every limb joint.
//
// What was wrong (measured 18 Dec, tests/joints.py): the body and the clothes were weighted by different tools, so they bent on
// different curves. At the elbow the skin handed over from upper arm to forearm in ~6 cm, the sleeve over ~24 cm; at the shoulder
// 6 cm against 14 cm; at the knee 10 cm against 24 cm. Bend the arm and the sleeve and the arm under it part ways (the rolled cuff
// slides off the forearm, the shoulder of the shirt sinks while the arm rises): "his arm looks like it snaps off the joint".
//
// The fix is the rule every rigger follows (linear blend skinning, the GPU skinning every engine uses): the hand-over between two
// bones is a smooth ramp centred on the joint, about as wide as the limb is thick, and every layer that sits on that joint uses the
// SAME ramp, so skin and cloth stay glued however far it bends. Here the ramp is a function of position along the bone only (a
// smoothstep), so it is the same for the body and for any garment, made now or later. Only the share between the two bones of a
// joint is changed: whatever weight a vertex has on other bones (spine, pelvis) stays as it is.
//
// Run once at load (body: chars.js; clothes: wardrobe.js). No cost while playing.
//
// JOINTS: [parent bone, child bone, the child's child (for the bone's direction), ramp half-width (m)]
//  - widths: about half the limb's thickness at that joint (shoulder ~12 cm deep, elbow ~9, wrist ~6, knee ~11, ankle ~8)
//  - the hip and the neck are left as they are: their weights are spread over the pelvis / spine on purpose (buttocks, trapezius)
export const JOINTS = [
  ['clavicle', 'upperarm', 'lowerarm', .055],
  ['upperarm', 'lowerarm', 'hand', .045],
  ['lowerarm', 'hand', null, .028],
  ['thigh', 'calf', 'foot', .05],
  ['calf', 'foot', 'ball', .035],
];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// P: positions (x,y,z,...), J: bone indices (4 per vertex), W: weights (4 per vertex), all in the mesh's bind (T-pose) space.
// bone(name) -> { index, head: [x,y,z] } or null. Changes J and W in place; returns how many vertices were re-weighted.
export function smoothJoints(P, J, W, bone) {
  let changed = 0;
  for (const side of ['l', 'r']) for (const [pa, ch, nx, r] of JOINTS) {
    const A = bone(pa + '_' + side), B = bone(ch + '_' + side), N = nx ? bone(nx + '_' + side) : null; if (!A || !B) continue;
    // the child bone's direction: toward its own child; for the hand, the way the forearm points
    let d = N ? [N.head[0] - B.head[0], N.head[1] - B.head[1], N.head[2] - B.head[2]] : [B.head[0] - A.head[0], B.head[1] - A.head[1], B.head[2] - A.head[2]];
    const L = Math.hypot(d[0], d[1], d[2]); if (!(L > 1e-6)) continue; d = d.map(x => x / L);
    for (let v = 0, n = P.length / 3; v < n; v++) {
      let wa = 0, wb = 0;
      for (let k = 0; k < 4; k++) { const j = J[v * 4 + k], w = W[v * 4 + k]; if (!(w > 0)) continue; if (j === A.index) wa += w; else if (j === B.index) wb += w; }
      const s = wa + wb; if (s < 1e-4) continue;
      const t = (P[v * 3] - B.head[0]) * d[0] + (P[v * 3 + 1] - B.head[1]) * d[1] + (P[v * 3 + 2] - B.head[2]) * d[2];
      if (t > r * 1.5 && wa < 1e-4) continue;            // (far down the limb and already all child: nothing to do)
      if (t < -r * 1.5 && wb < 1e-4) continue;           // (far up and all parent: nothing to do)
      const nb = s * smooth(-r, r, t), na = s - nb;
      // rebuild the vertex's four influences: the other bones as they were, these two with their new shares; strongest four kept
      const list = [];
      for (let k = 0; k < 4; k++) { const j = J[v * 4 + k], w = W[v * 4 + k]; if (w > 0 && j !== A.index && j !== B.index) list.push([j, w]); }
      if (na > 1e-4) list.push([A.index, na]); if (nb > 1e-4) list.push([B.index, nb]);
      list.sort((x, y) => y[1] - x[1]); list.length = Math.min(4, list.length);
      const sum = list.reduce((a, x) => a + x[1], 0) || 1;
      for (let k = 0; k < 4; k++) { J[v * 4 + k] = list[k] ? list[k][0] : 0; W[v * 4 + k] = list[k] ? list[k][1] / sum : 0; }
      changed++;
    }
  }
  return changed;
}

// bone lookup for a Babylon skeleton: index and head position in bind space (from the inverse bind matrix)
export function skeletonBones(sk) {
  const map = new Map();
  sk.bones.forEach((b, i) => { const M = b.getAbsoluteInverseBindMatrix().clone().invert(); map.set(b.name, { index: b._index ?? i, head: [M.m[12], M.m[13], M.m[14]] }); });
  return name => map.get(name) || null;
}
