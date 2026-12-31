// CLOTH THAT FLIES (0.45): scarves and capes, simulated point by point (Verlet, as in world/coat.js), with the air
// pushing on the FACE of the cloth, which is what makes it billow, roll and settle like fabric. Each fabric has its own
// numbers, because a silk scarf and a heavy war cape must not move alike:
//   drag     how hard the air catches its face (light cloth: a lot)
//   gravity  how quickly it falls back          damp   how soon its swinging dies (heavy: soon)
//   bend     how much it resists folding        gust   how much the island's breeze moves it
//   dead     1 = what bumps into it moves it but never throws it (thick cloth has no bounce)      rise   how far it may climb above the place it hangs from (m)
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { toon } from '../style/toon.js';
import { wind } from './coat.js';

export const FABRIC = {
  silk: { drag: 3.2, gravity: 8, damp: .025, bend: .05, gust: .8, flutter: .9, push: 14 },
  // thick silk velvet: heavy, so it falls in a few deep folds, starts late, swings once and comes to rest. The air barely lifts it; only his own speed does
  velvet: { drag: .80, gravity: 15 /* 0.127: he falls at 22 m/s2 in this world; at 9.8 his cape came down like paper */, damp: .046, bend: .46, gust: .16, flutter: .06, push: 7.5, dead: 1, rise: .07 },
  wool: { drag: 1.4, gravity: 9.8, damp: .055, bend: .3, gust: .45, flutter: .25, push: 8 },
};
// when is a cape caught? far: share of its length away from where it should hang; wait: for how long (s); calm: he has been slow for this long (s); stretch: or pulled this much too long. slide: how briskly it goes home
export const SNAG = { far: .46, wait: .40, calm: .35, stretch: 1.45, slide: 7 };
const STEP = 1 / 60;
let mats = new WeakMap();
// 0.99 also: lengths(u) (how long each part is, u = 0 one edge .. 1 the other), hold (how many rows from the top are fixed to him),
//       fray (loose threads along the hem), z(u, v) (how far behind the top row each point is cut), over (it lies on his coat and the rifle)
// spec: { bone, top: [[x,y,z],..] (points it hangs from, in the body's standing space), length, widen, rows, fabric, outer, inner, ragged }
export function makeCape(ch, spec) {
  const scene = ch.root.getScene(), F = FABRIC[spec.fabric], cols = spec.top.length, rows = spec.rows, N = cols * rows, HELD = cols * (spec.hold || 1);
  const body = ch.meshes.find(m => m.skeleton && !m.name.startsWith('outfit')), bone = body.skeleton.bones.find(b => b.name.startsWith(spec.bone)), node = ch.nodes[spec.bone + '_' + ch.tag];
  const n = k => ch.nodes[k + '_' + ch.tag];
  const caps = [['spine_01', 'neck_01', spec.torso || .19], ['thigh_l', 'calf_l', spec.over ? .135 : .115], ['thigh_r', 'calf_r', spec.over ? .135 : .115], ['calf_l', 'foot_l', .085], ['calf_r', 'foot_r', .085]].map(([a, b, r]) => ({ a: n(a), b: n(b), r, A: new Vector3(), B: new Vector3() }));
  const rest = new Float32Array(N * 3), p = new Float32Array(N * 3), o = new Float32Array(N * 3), nor = new Float32Array(N * 3);
  const mid = spec.top.reduce((s, q) => s + q[0], 0) / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const t = spec.top[c], v = r / (rows - 1), i = (r * cols + c) * 3, hem = spec.ragged && r === rows - 1 ? (c % 2 ? -.09 : .03) : 0;
    rest[i] = mid + (t[0] - mid) * (1 + (spec.widen - 1) * v) + (spec.slant || 0) * v * c / (cols - 1); rest[i + 1] = t[1] - spec.length * v * (spec.lengths ? spec.lengths(c / (cols - 1)) : 1) + hem; if (spec.flare) { const out = 1 + spec.flare * v, l = Math.hypot(t[0], t[2]) || 1, pl = (spec.pleat || 0) * Math.min(1, v * 2.2) * Math.sin(c / (cols - 1) * Math.PI * 2 * spec.pleats); rest[i] = t[0] * out + t[0] / l * pl; rest[i + 2] = t[2] * out + t[2] / l * pl; continue; }
    rest[i + 2] = t[2] - (spec.z ? spec.z(c / (cols - 1), v) : .05 * v); }
  const cutLen = new Float32Array(N); for (let j = cols; j < N; j++) { const i = j * 3, u = i - cols * 3; cutLen[j] = Math.hypot(rest[i] - rest[u], rest[i + 1] - rest[u + 1], rest[i + 2] - rest[u + 2]); }
  // links: along, across (keep the length), diagonals (keep the shape), every second point (resist folding)
  const links = [], add = (a, b, k) => links.push([a, b, k, Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2])]);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c;
    if (c < cols - 1) add(i, i + 1, 1); if (r < rows - 1) add(i, i + cols, 1);
    if (c < cols - 1 && r < rows - 1) { add(i, i + cols + 1, .5); add(i + 1, i + cols, .5); }
    if (r < rows - 2) add(i, i + cols * 2, F.bend); if (c < cols - 2) add(i, i + 2, F.bend); }
  // the mesh: two skins, outside and lining, each lit from its own side
  const idx = [], back = [];
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1; idx.push(a, d, b, b, d, e); }
  for (let t = 0; t < idx.length; t += 3) back.push(idx[t] + N, idx[t + 2] + N, idx[t + 1] + N);
  const lin = h => Color3.FromHexString(h).toLinearSpace(), out = lin(spec.outer), inn = lin(spec.inner), col = [];
  // (0.99 darker where it comes out from under the fur, and a dark line along the hem, like a pen's)
  for (const k of [inn, out]) for (let i = 0; i < N; i++) { const r = (i / cols) | 0, s = spec.fray && r === rows - 1 ? .62 : 1, ao = spec.hold ? Math.min(1, .35 + r * .22) * (spec.fold ? .70 + .30 * spec.fold((i % cols) / (cols - 1)) : 1) : 1; col.push(k.r * s, k.g * s, k.b * s, .45 * ao); }
  // 0.99 THE FRAYED EDGE: thin loose threads hanging off the last row, each a single triangle seen from both sides, hanging on in the direction the cloth
  // above it hangs. thread = [the two points of the hem it sits between, where between them, half width, length]
  const threads = []; if (spec.fray) { let q = 5; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let c = 0; c < cols - 1; c++) for (let k = 0; k < spec.fray; k++) threads.push([(rows - 1) * cols + c, (k + .25 + rnd() * .5) / spec.fray,   .035 + rnd() * .03, .022 + rnd() * .040, rnd() - .5]); }
  const NT = threads.length * 3; for (let t = 0; t < threads.length; t++) { const a = N * 2 + t * 3; idx.push(a, a + 1, a + 2); back.push(a, a + 2, a + 1); for (let k = 0; k < 3; k++) col.push(out.r * .72, out.g * .72, out.b * .72, .45); }
  const positions = new Float32Array(N * 6 + NT * 3), normals = new Float32Array(N * 6 + NT * 3);
  const m = new Mesh('cape' + ch.tag, scene), vd = new VertexData(); vd.positions = positions; vd.indices = idx.concat(back); vd.normals = normals; vd.colors = col; vd.applyToMesh(m, true);
  const fine = spec.material ? smoothCloth(m, spec, cols, rows, rest) : null;
  if (!fine) m.setVerticesData('lightN', new Float32Array(N * 8 + NT * 4), false, 4);
  if (!fine) { if (!mats.has(scene)) mats.set(scene, toon(scene, 'capeMat')); m.material = mats.get(scene); m.hasVertexAlpha = true; } else m.material = spec.material;
  m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.receiveShadows = true; ch.meshes.push(m);

  const W = new Matrix(), v = new Vector3(), anchor = Array.from({ length: HELD }, () => new Vector3()), last = new Vector3(1e9, 0, 0);
  let aside = 0, raised = 0; const asideDir = new Vector3(), bodyU = new Vector3(), bodyR = new Vector3(), arm1 = new Vector3(), arm2 = new Vector3();
  let acc = 0, time = Math.random() * 9, ready = false, hasWrap = false; const behind = spec.over ? new Vector3() : null;
  // 0.125 AN ARM UNDER THE CLOTH. Whatever the arm does, the cloth lies on its outside. Which side is that? Arm down: away from his body. Arm held OUT, away from him: on top, as cloth lies on a rail
  // C.up is worked out once a frame (dress(), below). A = the points, i = which, most = how far it may be moved at once
  // deep = how far the wrong side of the arm a point may be and still belong on top of it: the cloth over his arm, a long way; the part that hangs down his back, only if it touches
  const over = c => c <= cols * .58 ? -.34 : -.045;
  function lift(A, i, C, k, most, O, deep) {
    const abx = C.B.x - C.A.x, aby = C.B.y - C.A.y, abz = C.B.z - C.A.z, t = Math.max(0, Math.min(1, ((A[i] - C.A.x) * abx + (A[i + 1] - C.A.y) * aby + (A[i + 2] - C.A.z) * abz) / (abx * abx + aby * aby + abz * abz || 1)));
    const x = A[i] - C.A.x - abx * t, y = A[i + 1] - C.A.y - aby * t, z = A[i + 2] - C.A.z - abz * t, u = C.up, h = x * u.x + y * u.y + z * u.z, R = C.r * k, side = Math.max(0, x * x + y * y + z * z - h * h); if (side >= R * R || h < deep) return 0;
    const need = Math.sqrt(R * R - side) - h; if (need <= 0) return 0; const f = Math.min(need, most); A[i] += u.x * f; A[i + 1] += u.y * f; A[i + 2] += u.z * f; if (O) { O[i] += u.x * f * soft; O[i + 1] += u.y * f * soft; O[i + 2] += u.z * f * soft; } return f; }
  // legs, hips, the satchel: straight out of them, the shortest way
  function clear(A, i, C, k) { const abx = C.B.x - C.A.x, aby = C.B.y - C.A.y, abz = C.B.z - C.A.z, t = Math.max(0, Math.min(1, ((A[i] - C.A.x) * abx + (A[i + 1] - C.A.y) * aby + (A[i + 2] - C.A.z) * abz) / (abx * abx + aby * aby + abz * abz || 1))), x = A[i] - C.A.x - abx * t, y = A[i + 1] - C.A.y - aby * t, z = A[i + 2] - C.A.z - abz * t, d = Math.hypot(x, y, z), R = C.r * k; if (d < R && d > 1e-5) { const f = (R - d) / d; A[i] += x * f; A[i + 1] += y * f; A[i + 2] += z * f; } }
  function dress(C) { const ax = C.B.x - C.A.x, ay = C.B.y - C.A.y, az = C.B.z - C.A.z, l = Math.hypot(ax, ay, az) || 1, flat = Math.hypot(ax, az) / l; let ox = (C.A.x + C.B.x) / 2 - C.wrap.x, oz = (C.A.z + C.B.z) / 2 - C.wrap.z; const ol = Math.hypot(ox, oz) || 1, w = Math.max(0, Math.min(1, (flat - .35) / .5)) * Math.max(0, Math.min(1, (ol - .36) / .16));   // (ol: how far from his body. A forearm across his belt is flat too, but there the cloth falls past it, it doesn't pile up on it)
    ox *= (1 - w) / ol; oz *= (1 - w) / ol; let oy = w;
    // 0.127 THE ARM COMES OUT FROM UNDER IT. That is right for an arm that hangs. Lift the arm, or lie flat in the air, and real cloth slides BEHIND it, over the shoulder: so there the
    // cloth's side is his back, whichever way up he is. Upper arm, forearm and hand share one answer (aside, worked out in tick), or the cloth would be asked to be on two sides at once
    if (aside > .001) { const B = asideDir, s = aside; ox += (B.x - ox) * s; oy += (B.y - oy) * s; oz += (B.z - oz) * s; }
    const d = (ox * ax + oy * ay + oz * az) / l / l; ox -= ax * d; oy -= ay * d; oz -= az * d; const n = Math.hypot(ox, oy, oz) || 1, e = C.up ? .35 : 1; C.up ||= new Vector3(ox / n, oy / n, oz / n); C.up.set(C.up.x + (ox / n - C.up.x) * e, C.up.y + (oy / n - C.up.y) * e, C.up.z + (oz / n - C.up.z) * e).normalize();
 }
  // 0.126 IT NEVER STAYS CAUGHT. Cloth can end up somewhere it can't fall back from by itself: hooked over a hand, behind a holster, in front of the arm it belongs behind. A point that hangs far from
  // where it was cut to hang, while he is NOT moving fast enough to hold it there, is caught. After SNAG.wait it stops touching things, slides home at SNAG.slide, and is cloth again. A stretched one goes at once
  const home = new Float32Array(N * 3), caught = new Float32Array(N); let calm = 0;
  function unsnag(h, k) { const lim = spec.length * SNAG.far * k; for (let j = HELD; j < N; j++) { const i = j * 3, dx = home[i] - p[i], dy = home[i + 1] - p[i + 1], dz = home[i + 2] - p[i + 2], d = Math.hypot(dx, dy, dz), u = i - cols * 3, r = (j / cols) | 0, cut = Math.hypot(rest[i] - rest[u], rest[i + 1] - rest[u + 1], rest[i + 2] - rest[u + 2]) * k, len = Math.hypot(p[i] - p[u], p[i + 1] - p[u + 1], p[i + 2] - p[u + 2]);
      if (caught[j] > 9) { const f = Math.min(1, h * SNAG.slide); p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f; o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2]; if (d < .10 * k) caught[j] = 0; continue; }      // (over 9 = on its way home)
      const bad = len > cut * SNAG.stretch, stuck = calm > SNAG.calm && d > lim * Math.sqrt(r / (rows - 1)); caught[j] = bad ? caught[j] + h * 4 : stuck ? caught[j] + h : Math.max(0, caught[j] - h * 2); if (caught[j] > SNAG.wait) { caught[j] = 10; m.snags = (m.snags || 0) + 1; } } }
  const Qp = new Float32Array(3), soft = F.dead ? 1 : .8;
  // the points are a hand's width apart, so a finger could slip between them: the middle of every patch is tested too, and carries its four corners with it
  function between(k) { for (const C of caps) { if (!C.wrap) continue; for (let r = 1; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const U = C.up, a = (r * cols + c) * 3, b = a + 3, d = a + cols * 3, e = d + 3; for (let q = 0; q < 3; q++) Qp[q] = (p[a + q] + p[b + q] + p[d + q] + p[e + q]) / 4; const f = lift(Qp, 0, C, k, .05, null, over(c + .5)); if (f) for (const j of [a, b, d, e]) if (j >= HELD * 3) { p[j] += U.x * f; p[j + 1] += U.y * f; p[j + 2] += U.z * f; o[j] += U.x * f * soft; o[j + 1] += U.y * f * soft; o[j + 2] += U.z * f * soft; } } } }
  // 0.127 AND IF AN ARM IS THROUGH IT ALL THE SAME (a fast arm can jump a whole patch between two pictures): found by asking it straight, does the line of the arm cut this patch? All four corners then
  // go round to the right side of the arm. The first third of the upper arm is left out: there the cloth is sewn to his shoulder
  const cuts = (p, a, b, s, i, j, l) => { const e1x = p[j] - p[i], e1y = p[j + 1] - p[i + 1], e1z = p[j + 2] - p[i + 2], e2x = p[l] - p[i], e2y = p[l + 1] - p[i + 1], e2z = p[l + 2] - p[i + 2], ox = a.x + (b.x - a.x) * s, oy = a.y + (b.y - a.y) * s, oz = a.z + (b.z - a.z) * s, dx = b.x - ox, dy = b.y - oy, dz = b.z - oz;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-9) return false; const f = 1 / det, tx = ox - p[i], ty = oy - p[i + 1], tz = oz - p[i + 2], u = (tx * px + ty * py + tz * pz) * f; if (u < 0 || u > 1) return false;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = (dx * qx + dy * qy + dz * qz) * f; if (w < 0 || u + w > 1) return false; const t = (e2x * qx + e2y * qy + e2z * qz) * f; return t > -.02 && t < 1.02; };
  function untangle(A, O, nc, nr, held, k) { for (let go = 0; go < 4; go++) { let n = 0; for (const C of caps) { if (!C.wrap) continue; const s = C === caps[caps.mine] ? .30 : 0, U = C.up, R = C.r * k * .9;
      for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const a = (r * nc + c) * 3, b = a + 3, d = a + nc * 3, e = d + 3; if (!cuts(A, C.A, C.B, s, a, d, b) && !cuts(A, C.A, C.B, s, b, d, e)) continue; n++;
        for (const j of [a, b, d, e]) { if (j < held * 3) continue; const h = (A[j] - C.A.x) * U.x + (A[j + 1] - C.A.y) * U.y + (A[j + 2] - C.A.z) * U.z; if (h >= R) continue; const f = Math.min(R - h, .30); A[j] += U.x * f; A[j + 1] += U.y * f; A[j + 2] += U.z * f; if (O) { O[j] += U.x * f; O[j + 1] += U.y * f; O[j + 2] += U.z * f; } } } } if (!n) break; } }
  function step(h, k) {
    time += h;
    // the normal of each point, from its neighbours
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, l = c ? i - 3 : i, rr = c < cols - 1 ? i + 3 : i, u = r ? i - cols * 3 : i, d = r < rows - 1 ? i + cols * 3 : i;
      const ax = p[rr] - p[l], ay = p[rr + 1] - p[l + 1], az = p[rr + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, s = Math.hypot(x, y, z) || 1; nor[i] = x / s; nor[i + 1] = y / s; nor[i + 2] = z / s; }
    const keep = 1 - F.damp;
    for (let j = HELD; j < N; j++) {
      const i = j * 3, c = j % cols, deep = ((j / cols) | 0) / (rows - 1);
      const fl = (Math.sin(time * 7.3 + c * 1.9 + deep * 5) + Math.sin(time * 4.1 - c * 1.1 + deep * 8)) * F.flutter * deep;
      const vx = (p[i] - o[i]) / h, vy = (p[i + 1] - o[i + 1]) / h, vz = (p[i + 2] - o[i + 2]) / h;
      const rx = wind.x * F.gust + nor[i] * fl - vx, ry = -vy, rz = wind.z * F.gust + nor[i + 2] * fl - vz;   // the air as the cloth feels it
      let face = (rx * nor[i] + ry * nor[i + 1] + rz * nor[i + 2]) * F.drag; face = Math.max(-F.push, Math.min(F.push, face));
      const x = p[i], y = p[i + 1], z = p[i + 2];
      p[i] += (x - o[i]) * keep + nor[i] * face * h * h; p[i + 1] += (y - o[i + 1]) * keep + (nor[i + 1] * face - F.gravity) * h * h; p[i + 2] += (z - o[i + 2]) * keep + nor[i + 2] * face * h * h;
      o[i] = x; o[i + 1] = y; o[i + 2] = z; }
    for (let it = 0; it < 4; it++) {
      for (const [a, b, s, len] of links) {
        const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.hypot(dx, dy, dz) || 1e-6, wa = a < HELD ? 0 : 1, wb = b < HELD ? 0 : 1; if (!(wa + wb)) continue;
        const f = (d - len * k) / d * s / (wa + wb); p[i] += dx * f * wa; p[i + 1] += dy * f * wa; p[i + 2] += dz * f * wa; p[j] -= dx * f * wb; p[j + 1] -= dy * f * wb; p[j + 2] -= dz * f * wb; }
      // no point may get further from where it hangs than the cloth is long (so it never stretches like rubber at a sprint)
      for (let j = HELD; j < N; j++) { const i = j * 3, a = (j % cols) * 3, r = (j / cols) | 0, max = (rest[a + 1] - rest[i + 1] + .03) * k * 1.04, dx = p[i] - p[a], dy = p[i + 1] - p[a + 1], dz = p[i + 2] - p[a + 2], d = Math.hypot(dx, dy, dz); if (d > max && r) { const f = max / d; p[i] = p[a] + dx * f; p[i + 1] = p[a + 1] + dy * f; p[i + 2] = p[a + 2] + dz * f; } }
      if (F.rise) for (let j = HELD; j < N; j++) { const i = j * 3, a = (j % cols) * 3, over = p[i + 1] - p[a + 1] - F.rise; if (over > 0) { p[i + 1] -= over * .5; o[i + 1] += (p[i + 1] - o[i + 1]) * .6; } }      // (its own weight wins: it never stands up over his shoulder)
      if (it > 1 && hasWrap) between(k);
      // never inside the body
      // 0.99 it stays BEHIND him: no point comes past his sides to the front, and on a long fall it billows up to about head height and streams back from there,
      // instead of standing straight up over him (the rule animators keep for capes: always read the figure first)
      if (behind) for (let j = HELD; j < N; j++) { const i = j * 3, a = (j % cols) * 3, down = ((j / cols) | 0) / (rows - 1), h = (p[i] - p[a]) * behind.x + (p[i + 1] - p[a + 1]) * behind.y + (p[i + 2] - p[a + 2]) * behind.z, need = -.05 * down * k; if (h < need) { const f = (need - h) * .6; p[i] += behind.x * f; p[i + 1] += behind.y * f; p[i + 2] += behind.z * f; }
        const top = p[a + 1] + (.08 + .22 * down) * k; if (p[i + 1] > top) { const f = (p[i + 1] - top) * .5; p[i + 1] -= f; p[i] += behind.x * f; p[i + 2] += behind.z * f; o[i + 1] -= f * .5; } }
      // 0.99 things that lie UNDER the cloth on his back (the coat's skirt, the rifle): a point over one of them is lifted off it, always outward, never in
      if (it === 3) for (const C of caps) { if (!C.out || !C.r) continue; const O = C.out, abx = C.B.x - C.A.x, aby = C.B.y - C.A.y, abz = C.B.z - C.A.z, bb = abx * abx + aby * aby + abz * abz || 1;
        for (let j = HELD; j < N; j++) { const i = j * 3; let x = p[i] - C.A.x, y = p[i + 1] - C.A.y, z = p[i + 2] - C.A.z; const t = Math.max(0, Math.min(1, (x * abx + y * aby + z * abz) / bb)); x -= abx * t; y -= aby * t; z -= abz * t;
          const h = x * O.x + y * O.y + z * O.z; if (h > C.lift * k || h < -.35) continue; x -= O.x * h; y -= O.y * h; z -= O.z * h; const l = Math.sqrt(x * x + y * y + z * z) / (C.r * k); if (l > 1) continue;
          const up = (C.lift * k - h) * Math.min(1, (1 - l) * 2.2); p[i] += O.x * up; p[i + 1] += O.y * up; p[i + 2] += O.z * up; o[i] += O.x * up * .8; o[i + 1] += O.y * up * .8; o[i + 2] += O.z * up * .8; } }
      for (let j = HELD; j < N; j++) { const i = j * 3; for (const C of caps) { if (C.out || caught[j] > 9) continue;
        // an arm UNDER the cloth: whatever the arm does, the cloth lies on its outside, never between arm and body
        if (C.wrap) { lift(p, i, C, k, .05, o, over(j % cols)); continue; }
        const abx = C.B.x - C.A.x, aby = C.B.y - C.A.y, abz = C.B.z - C.A.z, t = Math.max(0, Math.min(1, ((p[i] - C.A.x) * abx + (p[i + 1] - C.A.y) * aby + (p[i + 2] - C.A.z) * abz) / (abx * abx + aby * aby + abz * abz || 1)));
        const x = p[i] - C.A.x - abx * t, y = p[i + 1] - C.A.y - aby * t, z = p[i + 2] - C.A.z - abz * t, d = Math.hypot(x, y, z), R = C.r * k;
        if (d < R && d > 1e-5) { const f = (R - d) / d; p[i] += x * f; p[i + 1] += y * f; p[i + 2] += z * f; o[i] += x * f * .7; o[i + 1] += y * f * .7; o[i + 2] += z * f * .7; } } }
    }
    // 0.127 cloth SLIDES DOWN a raised arm and gathers at the shoulder: near the arm, nothing of it stays further along than a hand's width
    if (raised > .05) { const A = caps[caps.mine].A; for (let j = HELD; j < N; j++) { const i = j * 3, x = p[i] - A.x, y = p[i + 1] - A.y, z = p[i + 2] - A.z, t = x * arm1.x + y * arm1.y + z * arm1.z; if (t < .07 * k) continue; const side = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)), f = (t - .07 * k) * raised * Math.max(0, Math.min(1, (.42 * k - side) / .12)); if (f <= 0) continue; p[i] -= arm1.x * f; p[i + 1] -= arm1.y * f; p[i + 2] -= arm1.z * f; o[i] -= arm1.x * f; o[i + 1] -= arm1.y * f; o[i + 2] -= arm1.z * f; } }
    // 0.127 IT DOES NOT STRETCH. Four rounds of the links above can't hold eleven rows at a sprint: it grew half as long again, and unsnag() dragged it home, over and over: that was the jitter.
    // One pass from the seam down: nobody is further from the point above than the cloth between them is long (Muller et al. 2012, "Fast simulation of inextensible hair and fur")
    for (let j = HELD; j < N; j++) { const i = j * 3, u = i - cols * 3, dx = p[i] - p[u], dy = p[i + 1] - p[u + 1], dz = p[i + 2] - p[u + 2], d = Math.hypot(dx, dy, dz), max = cutLen[j] * k * 1.05; if (d > max) { const f = max / d - 1, q = .92; p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f; o[i] += dx * f * q; o[i + 1] += dy * f * q; o[i + 2] += dz * f * q; } }
    if (spec.free) unsnag(h, k);      // (last: asked before the cloth had followed his shoulders, every fast frame looked like a snag)
  }
  // (0.99 right before the camera draws, after he has moved and his bones are posed. It ran before that, so at 45 m/s the cloth hung most of a metre behind his shoulders)
  const tick = scene.onBeforeCameraRenderObservable.add(() => {
    const cam = scene.activeCamera, far = !cam || Vector3.DistanceSquared(cam.globalPosition, ch.root.position) > 48 * 48, off = far || !ch.root.isEnabled() || m.vzOff;
    m.setEnabled(!off); if (off) { ready = false; return; }
    node.computeWorldMatrix(true); bone.getAbsoluteInverseBindMatrix().multiplyToRef(node.getWorldMatrix(), W);
    const k = ch.root.scaling.y;
    if (spec.over) { spec.over(caps, ch); ch.root.getDirectionToRef(Vector3.Forward(), behind); behind.scaleInPlace(-1);
      // (bent over, in a slide or the Rush, "behind him" is mostly UP: half the way his back faces, half the way he is going from)
      const L = n('upperarm_l').getAbsolutePosition().subtract(n('upperarm_r').getAbsolutePosition()), U = n('neck_01').getAbsolutePosition().subtract(n('spine_03').getAbsolutePosition()); behind.addInPlace(Vector3.Cross(L, U).normalize()).normalize(); }
    anchor.forEach((_, c) => { v.set(rest[c * 3], rest[c * 3 + 1], rest[c * 3 + 2]); Vector3.TransformCoordinatesToRef(v, W, anchor[c]); const r = spec.ride?.(c % cols); if (r) anchor[c].addInPlaceFromFloats(r[0], r[1], r[2]); });
    for (const C of caps) if (C.a) { C.a.computeWorldMatrix(true); C.b.computeWorldMatrix(true); C.A.copyFrom(C.a.getAbsolutePosition()); C.B.copyFrom(C.b.getAbsolutePosition()); }
    if (spec.free) { const at = q => n(q).getAbsolutePosition(); at('neck_01').subtractToRef(at('pelvis'), bodyU); bodyU.normalize(); at('upperarm_r').subtractToRef(at('upperarm_l'), bodyR); bodyR.normalize(); Vector3.CrossToRef(bodyU, bodyR, asideDir);      // (up x right = his back)
      ch.root.getDirectionToRef(Vector3.Forward(), v); if (Vector3.Dot(asideDir, v) > 0) asideDir.scaleInPlace(-1); asideDir.scaleInPlace(.88).addInPlace(v.copyFrom(bodyU).scaleInPlace(.40)).normalize();
      at('lowerarm_l').subtractToRef(at('upperarm_l'), arm1); arm1.normalize(); at('hand_l').subtractToRef(at('lowerarm_l'), arm2); arm2.normalize(); const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, up1 = -Vector3.Dot(arm1, bodyU), up2 = -Vector3.Dot(arm2, bodyU); raised += (ease((-.05 - up1) / .45) - raised) * .3;
      const want = Math.max(ease((.80 - up1) / .30), ease((.35 - up2) / .45), ease((.80 - bodyU.y) / .25)); aside += (want - aside) * (1 - Math.exp(-Math.min(.05, scene.getEngine().getDeltaTime() / 1000) / (want > aside ? .05 : .22))); }      // (out at once, back over the arm in its own time)
    spec.under?.(caps, ch); hasWrap = false; for (const C of caps) if (C.wrap) { dress(C); hasWrap = true; }
    if (spec.free) { const go = Vector3.Distance(last, anchor[0]) / Math.max(.008, scene.getEngine().getDeltaTime() / 1000); calm = go < 1.6 ? calm + scene.getEngine().getDeltaTime() / 1000 : 0; for (let j = HELD; j < N; j++) { v.set(rest[j * 3], rest[j * 3 + 1], rest[j * 3 + 2]); Vector3.TransformCoordinatesToRef(v, W, v); home[j * 3] = v.x; home[j * 3 + 1] = v.y; home[j * 3 + 2] = v.z; } }
    if (!ready || Vector3.DistanceSquared(last, anchor[0]) > 36) { caught.fill(0);      // just arrived: hang it the way it was cut
      for (let j = 0; j < N; j++) { v.set(rest[j * 3], rest[j * 3 + 1], rest[j * 3 + 2]); Vector3.TransformCoordinatesToRef(v, W, v); p[j * 3] = o[j * 3] = v.x; p[j * 3 + 1] = o[j * 3 + 1] = v.y; p[j * 3 + 2] = o[j * 3 + 2] = v.z; } ready = true; acc = 0; }
    const dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000); acc = Math.min(acc + dt, STEP * 3);
    const steps = Math.floor(acc / STEP), from = anchor.map((a, c) => new Vector3(p[c * 3], p[c * 3 + 1], p[c * 3 + 2]));
    for (let s = 1; s <= steps; s++) { anchor.forEach((a, c) => { const f = s / steps; p[c * 3] = from[c].x + (a.x - from[c].x) * f; p[c * 3 + 1] = from[c].y + (a.y - from[c].y) * f; p[c * 3 + 2] = from[c].z + (a.z - from[c].z) * f; }); step(STEP, k); }
    if (hasWrap) untangle(p, o, cols, rows, HELD, k);
    acc -= steps * STEP; last.copyFrom(anchor[0]);
    if (!Number.isFinite(p[N * 3 - 1] + p[HELD * 3 - 1])) { ready = false; return; }        // (the very first frame, before the bones are posed)
    if (fine) { fine(p, hasWrap ? g => { for (const C of caps) if (C.wrap) for (let i = 0; i < g.length; i += 3) lift(g, i, C, k * .97, 1, null, over((i / 3 % (cols * 2 - 1)) / 2)); else if (!C.out) for (let i = 0; i < g.length; i += 3) clear(g, i, C, k * .97); untangle(g, null, cols * 2 - 1, g.length / 3 / (cols * 2 - 1), (cols * 2 - 1) * 2, k); } : null); return; }
    positions.set(p); positions.set(p, N * 3); VertexData.ComputeNormals(positions.subarray(0, N * 3), idx, normals.subarray(0, N * 3)); for (let i = 0; i < N * 3; i++) normals[N * 3 + i] = -normals[i];
    for (let t = 0; t < threads.length; t++) { const [j, u, w, len, lean] = threads[t], a = j * 3, b = a + 3, up = a - cols * 3, o3 = N * 6 + t * 9; let dx = p[a] - p[up], dy = p[a + 1] - p[up + 1], dz = p[a + 2] - p[up + 2]; const d = len * k / (Math.hypot(dx, dy, dz) || 1); dx *= d; dy *= d; dz *= d;
      for (let q = 0; q < 3; q++) { const e = p[b + q] - p[a + q], m0 = p[a + q] + e * u; positions[o3 + q] = m0 - e * w; positions[o3 + 3 + q] = m0 + e * w; positions[o3 + 6 + q] = m0 + (q ? q > 1 ? dz : dy : dx) + e * lean * .3; for (let s = 0; s < 3; s++) normals[o3 + s * 3 + q] = normals[N * 3 + a + q]; } }
    m.updateVerticesData(VertexBuffer.PositionKind, positions); m.updateVerticesData(VertexBuffer.NormalKind, normals);
  });
  m.cloth = { p, o, home, caught, N, HELD };      // (for tests)
  m.onDisposeObservable.add(() => scene.onBeforeCameraRenderObservable.remove(tick));
  return m;
}
// THICK CLOTH: the simulated points are few (a phone has to move them), so what you see is a smooth sheet laid through them, twice as fine each way, with real thickness and a rolled hem
function smoothCloth(m, spec, cols, rows, rest) {
  const C = cols * 2 - 1, R = rows * 2 - 1, n = C * R, th = (spec.thick || .008) / 2, g = new Float32Array(n * 3), a = new Float32Array(cols * R * 3), nr = new Float32Array(n * 3), idx = [], uv = [], one = [];
  const row = (r, c) => r * C + c; for (let r = 0; r < R - 1; r++) for (let c = 0; c < C - 1; c++) { const i = row(r, c); one.push(i, i + C, i + 1, i + 1, i + C, i + C + 1); }
  for (const i of one) idx.push(i); for (let t = 0; t < one.length; t += 3) idx.push(one[t] + n, one[t + 2] + n, one[t + 1] + n);
  const rim = []; for (let r = 0; r < R; r++) rim.push(row(r, 0)); for (let c = 1; c < C; c++) rim.push(row(R - 1, c)); for (let r = R - 2; r >= 0; r--) rim.push(row(r, C - 1)); for (let k = 0; k < rim.length - 1; k++) { const i = rim[k], j = rim[k + 1]; idx.push(i, i + n, j, j, i + n, j + n); }
  let wide = 0; for (let c = 1; c < cols; c++) wide += Math.hypot(rest[c * 3] - rest[c * 3 - 3], rest[c * 3 + 2] - rest[c * 3 - 1]); wide *= 1.2;
  for (let s = 0; s < 2; s++) for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const u = c / (C - 1), l = spec.length * (spec.lengths ? spec.lengths(u) : 1); uv.push(u * wide + (s ? 100 : 0), (1 - r / (R - 1)) * l); }      // (the inside is marked with +100: nothing is sewn there)
  spec.wide = wide;      // (in metres: round him, and up from the hem)
  const P = new Float32Array(n * 6), Nn = new Float32Array(n * 6), v = new VertexData(); v.positions = P; v.normals = Nn; v.uvs = uv; v.indices = idx; m.setVerticesData?.('color', null); v.applyToMesh(m, true); m.useVertexColors = false;
  const at = (A, i, w, q, k, s, last) => k & 1 ? (() => { const j = k >> 1, b = A[i + j * s + q], d = A[i + (j + 1) * s + q], a0 = j ? A[i + (j - 1) * s + q] : 2 * b - d, e = j + 2 <= last ? A[i + (j + 2) * s + q] : 2 * d - b; return (9 * (b + d) - a0 - e) / 16; })() : A[i + (k >> 1) * s + q];
  return (p, solid) => { for (let c = 0; c < cols; c++) for (let r = 0; r < R; r++) for (let q = 0; q < 3; q++) a[(r * cols + c) * 3 + q] = at(p, c * 3, 0, q, r, cols * 3, rows - 1);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (let q = 0; q < 3; q++) g[(r * C + c) * 3 + q] = at(a, r * cols * 3, 0, q, c, 3, cols - 1);
    solid?.(g);      // (and what you see is tested once more, point by point: no finger through the velvet)
    VertexData.ComputeNormals(g, one, nr); const S = spec.side || 1; for (let i = 0; i < n * 3; i++) { P[i] = g[i] + nr[i] * th; P[n * 3 + i] = g[i] - nr[i] * th; Nn[i] = nr[i]; Nn[n * 3 + i] = -nr[i]; }
    m.updateVerticesData(VertexBuffer.PositionKind, P); m.updateVerticesData(VertexBuffer.NormalKind, Nn); };
}
// THE LONG END OF THE CRIMSON SCARF (Runner v5): comes out from under the winding, over his left shoulder: covers that arm whole, and the emblem on his back. Weight first: see FABRIC.velvet
export const runnerScarf = (ch, top, material, drape, seat) => { const n = k => ch.nodes[k + '_' + ch.tag];
  const spec = { bone: 'spine_03', top, length: .80, lengths: u => .80 + .26 * Math.sin(Math.min(1, u * 1.25) * Math.PI * .5) * (1 - .12 * u), widen: 1, flare: .46, pleat: .021, pleats: 5.5, rows: 11, hold: 2, fabric: 'velvet', outer: '#7a0f1c', inner: '#5a0c16', torso: .195, material, thick: .009, free: true, ride: drape && (c => drape.at(...seat[c])),      // (sewn to the winding: where that goes, this goes)
   
    under(caps, me) { if (!caps.mine) { caps.mine = caps.length; caps.push({ wrap: new Vector3(), a: n('upperarm_l'), b: n('lowerarm_l'), r: .090, A: new Vector3(), B: new Vector3() }, { wrap: new Vector3(), a: n('lowerarm_l'), b: n('hand_l'), r: .078, A: new Vector3(), B: new Vector3() }, { r: .108, A: new Vector3(), B: new Vector3() }, { wrap: new Vector3(), r: .072, A: new Vector3(), B: new Vector3() }, { r: .062, A: new Vector3(), B: new Vector3() }, { a: n('upperarm_r'), b: n('lowerarm_r'), r: .082, A: new Vector3(), B: new Vector3() }, { a: n('lowerarm_r'), b: n('hand_r'), r: .066, A: new Vector3(), B: new Vector3() }); for (const C of caps.slice(caps.mine, caps.mine + 2)) { C.A.copyFrom(C.a.getAbsolutePosition()); C.B.copyFrom(C.b.getAbsolutePosition()); } }
      const S = caps[caps.mine + 2], H = caps[caps.mine + 3], D = caps[caps.mine + 4], P = n('pelvis').getAbsolutePosition(), T = n('spine_02').getAbsolutePosition(), f = me.root.getDirection(Vector3.Forward()), l = Vector3.Cross(f, Vector3.Up()).scaleInPlace(-1);      // the satchel on his hip, and the open hand
      for (const C of caps) C.wrap?.copyFrom(T); S.A.copyFrom(P).addInPlace(f.scale(-.15)).addInPlace(l.scale(.20)); S.B.copyFrom(S.A); D.A.copyFrom(P).addInPlace(f.scale(-.150)).addInPlace(l.scale(.10)); D.B.copyFrom(D.A).addInPlace(l.scale(-.29)); D.A.y += .075; D.B.y += .075; S.A.y += .02; S.B.y -= .16; const h = n('hand_l').getAbsolutePosition(), e = n('lowerarm_l').getAbsolutePosition(); H.A.copyFrom(h); { const f = me.hands?.l, q = n('hand_l').getDirection(Vector3.UpReadOnly).normalize(); H.B.copyFrom(f?.ok ? f.tip('middle') : h.add(q.scale(.19))); H.B.subtractToRef(h, q); const l = q.length() || 1; H.B.addInPlace(q.scaleInPlace(.02 / l)); } /* (to his fingertips, open or shut: it used to go straight on from the forearm) */ } }; const m = makeCape(ch, spec); m.wide = spec.wide; return m; };
// who wears what. The hero: two light silk scarf tails, his crimson. The Warden: a long heavy cape, torn at the hem
const row = (x0, x1, n, y, z, bow = 0) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return [x0 + (x1 - x0) * u, y, z + bow * Math.pow(u * 2 - 1, 2)]; });
export const heroScarf = ch => [
  makeCape(ch, { bone: 'spine_03', top: row(.015, .1, 3, 1.53, -.185), length: .86, widen: 1.5, rows: 11, fabric: 'silk', outer: '#a8283a', inner: '#761a28' }),
  makeCape(ch, { bone: 'spine_03', top: row(-.085, -.01, 3, 1.52, -.19), length: .62, widen: 1.4, rows: 8, fabric: 'silk', outer: '#b5303c', inner: '#761a28' }),
];
// 0.99 THE RUNNER'S CAPE (the approved design sheet): the crimson scarf's long end. It comes out from under the fur, lies on his back under the chest
// strap, and falls to his right: short on his left (waist), long behind (back of the knee), longest at the right corner. Heavier than silk, so it hangs
// in a few big folds, and lifts in a run. It lies OVER the coat's skirt and the rifle on his back: `over` tells it where those are.
FABRIC.runner = { drag: 2.0, gravity: 9.4, damp: .04, bend: .16, gust: .55, flutter: .45, push: 11 };
const fall = u => .45 + .50 * Math.min(1, Math.max(0, (u - .10) / .16)) + .20 * Math.max(0, (u - .72) / .28);          // u: 0 = his left edge .. 1 = his right
const pleat = u => Math.sin(u * 17 + .6);                                                                              // where its big folds are: +1 a ridge, -1 a valley (painted darker)
const overCoat = (caps, ch) => {
  const body = 5; if (caps.length === body) for (let i = 0; i < 13; i++) caps.push({ r: .10, lift: .022, out: new Vector3(), A: new Vector3(), B: new Vector3() });   // 4 coat strings x 3 pieces, and the rifle
  const T = ch.tails, back = ch.root.getDirection(Vector3.Forward()).scaleInPlace(-1); for (let s = 0; s < 4; s++) for (let r = 0; r < 3; r++) { const C = caps[body + s * 3 + r]; C.out.copyFrom(back); C.r = T ? .10 : 0; if (T) { C.A.copyFrom(T.pos[T.back[s]][r]); C.B.copyFrom(T.pos[T.back[s]][r + 1]); } }
  const G = caps[body + 12], seat = ch.holster?.seats?.rifle, on = seat && ch.gear?.guns?.rifle?.root.parent === seat; G.r = on ? (ch.look.body === 'runner' ? .20 : .15) : 0; G.lift = ch.look.body === 'runner' ? .110 : .055; if (on) { const S = ch.nodes['spine_03_' + ch.tag].getAbsolutePosition(); seat.computeWorldMatrix(true); const M = seat.getWorldMatrix(); Vector3.TransformCoordinatesFromFloatsToRef(0, -.26, 0, M, G.A); Vector3.TransformCoordinatesFromFloatsToRef(0, .52, 0, M, G.B); const U = ch.nodes['neck_01_' + ch.tag].getAbsolutePosition().subtract(S).normalize(); G.out.copyFrom(back).subtractInPlace(U.scale(Vector3.Dot(back, U))).normalize(); }
};
// (v2, the broader Runner: a jacket that hangs straight from the shoulder blades, so his back is flatter, wider and 2.5 cm further out)
export const runnerCape = ch => { const red = ch.look.cape, big = ch.look.body === 'runner', n = 11, top = Array.from({ length: n }, (_, c) => { const u = c / (n - 1), x = big ? .195 - .43 * u : .165 - .375 * u; return big ? [x, 1.435, -.216 + 3.2 * Math.max(0, Math.abs(x) - .13) ** 2] : [x, 1.435, -.190 + 2.6 * Math.max(0, Math.abs(x) - .06) ** 2]; });
  return [makeCape(ch, { bone: 'spine_03', top, torso: big ? .212 : .192, length: .94, lengths: fall, widen: 1.42, rows: 13, hold: 2, z: (u, v) => .012 + .06 * v - .044 * pleat(u) * Math.min(1, v * 1.6), fold: pleat, slant: -.12, fabric: 'runner', outer: red.outer, inner: red.inner, fray: 6, over: overCoat })]; };
export const wardenCape = ch => [makeCape(ch, { bone: 'spine_03', top: row(-.25, .25, 9, 1.5, -.29, .13), torso: .285, length: 1.22, widen: 1.85, rows: 13, fabric: 'wool', outer: '#3a0f1a', inner: '#6e1f1c', ragged: true })];
