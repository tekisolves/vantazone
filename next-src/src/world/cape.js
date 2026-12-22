// CLOTH THAT FLIES (0.45): scarves and capes, simulated point by point (Verlet, as in world/coat.js), with the air
// pushing on the FACE of the cloth, which is what makes it billow, roll and settle like fabric. Each fabric has its own
// numbers, because a silk scarf and a heavy war cape must not move alike:
//   drag     how hard the air catches its face (light cloth: a lot)
//   gravity  how quickly it falls back          damp   how soon its swinging dies (heavy: soon)
//   bend     how much it resists folding        gust   how much the island's breeze moves it
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { toon } from '../style/toon.js';
import { wind } from './coat.js';

export const FABRIC = {
  silk: { drag: 3.2, gravity: 8, damp: .025, bend: .05, gust: .8, flutter: .9, push: 14 },
  wool: { drag: 1.4, gravity: 9.8, damp: .055, bend: .3, gust: .45, flutter: .25, push: 8 },
};
const STEP = 1 / 60;
let mats = new WeakMap();
// spec: { bone, top: [[x,y,z],..] (points it hangs from, in the body's standing space), length, widen, rows, fabric, outer, inner, ragged }
export function makeCape(ch, spec) {
  const scene = ch.root.getScene(), F = FABRIC[spec.fabric], cols = spec.top.length, rows = spec.rows, N = cols * rows;
  const body = ch.meshes.find(m => m.skeleton && !m.name.startsWith('outfit')), bone = body.skeleton.bones.find(b => b.name.startsWith(spec.bone)), node = ch.nodes[spec.bone + '_' + ch.tag];
  const n = k => ch.nodes[k + '_' + ch.tag];
  const caps = [['spine_01', 'neck_01', spec.torso || .19], ['thigh_l', 'calf_l', .115], ['thigh_r', 'calf_r', .115], ['calf_l', 'foot_l', .085], ['calf_r', 'foot_r', .085]].map(([a, b, r]) => ({ a: n(a), b: n(b), r, A: new Vector3(), B: new Vector3() }));
  const rest = new Float32Array(N * 3), p = new Float32Array(N * 3), o = new Float32Array(N * 3), nor = new Float32Array(N * 3);
  const mid = spec.top.reduce((s, q) => s + q[0], 0) / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const t = spec.top[c], v = r / (rows - 1), i = (r * cols + c) * 3, hem = spec.ragged && r === rows - 1 ? (c % 2 ? -.09 : .03) : 0;
    rest[i] = mid + (t[0] - mid) * (1 + (spec.widen - 1) * v); rest[i + 1] = t[1] - spec.length * v + hem; rest[i + 2] = t[2] - .05 * v; }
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
  for (const k of [inn, out]) for (let i = 0; i < N; i++) col.push(k.r, k.g, k.b, .45);
  const positions = new Float32Array(N * 6), normals = new Float32Array(N * 6);
  const m = new Mesh('cape' + ch.tag, scene), vd = new VertexData(); vd.positions = positions; vd.indices = idx.concat(back); vd.normals = normals; vd.colors = col; vd.applyToMesh(m, true);
  m.setVerticesData('lightN', new Float32Array(N * 8), false, 4);
  if (!mats.has(scene)) mats.set(scene, toon(scene, 'capeMat'));
  m.material = mats.get(scene); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.hasVertexAlpha = true; m.receiveShadows = true; ch.meshes.push(m);

  const W = new Matrix(), v = new Vector3(), anchor = spec.top.map(() => new Vector3()), last = new Vector3(1e9, 0, 0);
  let acc = 0, time = Math.random() * 9, ready = false;
  function step(h, k) {
    time += h;
    // the normal of each point, from its neighbours
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, l = c ? i - 3 : i, rr = c < cols - 1 ? i + 3 : i, u = r ? i - cols * 3 : i, d = r < rows - 1 ? i + cols * 3 : i;
      const ax = p[rr] - p[l], ay = p[rr + 1] - p[l + 1], az = p[rr + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, s = Math.hypot(x, y, z) || 1; nor[i] = x / s; nor[i + 1] = y / s; nor[i + 2] = z / s; }
    const keep = 1 - F.damp;
    for (let j = cols; j < N; j++) {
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
        const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.hypot(dx, dy, dz) || 1e-6, wa = a < cols ? 0 : 1, wb = b < cols ? 0 : 1; if (!(wa + wb)) continue;
        const f = (d - len * k) / d * s / (wa + wb); p[i] += dx * f * wa; p[i + 1] += dy * f * wa; p[i + 2] += dz * f * wa; p[j] -= dx * f * wb; p[j + 1] -= dy * f * wb; p[j + 2] -= dz * f * wb; }
      // no point may get further from where it hangs than the cloth is long (so it never stretches like rubber at a sprint)
      for (let j = cols; j < N; j++) { const i = j * 3, a = (j % cols) * 3, r = (j / cols) | 0, max = (rest[a + 1] - rest[i + 1] + .03) * k * 1.04, dx = p[i] - p[a], dy = p[i + 1] - p[a + 1], dz = p[i + 2] - p[a + 2], d = Math.hypot(dx, dy, dz); if (d > max && r) { const f = max / d; p[i] = p[a] + dx * f; p[i + 1] = p[a + 1] + dy * f; p[i + 2] = p[a + 2] + dz * f; } }
      // never inside the body
      for (let j = cols; j < N; j++) { const i = j * 3; for (const C of caps) {
        const abx = C.B.x - C.A.x, aby = C.B.y - C.A.y, abz = C.B.z - C.A.z, t = Math.max(0, Math.min(1, ((p[i] - C.A.x) * abx + (p[i + 1] - C.A.y) * aby + (p[i + 2] - C.A.z) * abz) / (abx * abx + aby * aby + abz * abz || 1)));
        const x = p[i] - C.A.x - abx * t, y = p[i + 1] - C.A.y - aby * t, z = p[i + 2] - C.A.z - abz * t, d = Math.hypot(x, y, z), R = C.r * k;
        if (d < R && d > 1e-5) { const f = (R - d) / d; p[i] += x * f; p[i + 1] += y * f; p[i + 2] += z * f; o[i] += x * f * .7; o[i + 1] += y * f * .7; o[i + 2] += z * f * .7; } } }
    }
  }
  const tick = scene.onBeforeRenderObservable.add(() => {
    const cam = scene.activeCamera, far = !cam || Vector3.DistanceSquared(cam.globalPosition, ch.root.position) > 48 * 48, off = far || !ch.root.isEnabled();
    m.setEnabled(!off); if (off) { ready = false; return; }
    node.computeWorldMatrix(true); bone.getAbsoluteInverseBindMatrix().multiplyToRef(node.getWorldMatrix(), W);
    const k = ch.root.scaling.y;
    spec.top.forEach((t, c) => { v.set(t[0], t[1], t[2]); Vector3.TransformCoordinatesToRef(v, W, anchor[c]); });
    for (const C of caps) { C.a.computeWorldMatrix(true); C.b.computeWorldMatrix(true); C.A.copyFrom(C.a.getAbsolutePosition()); C.B.copyFrom(C.b.getAbsolutePosition()); }
    if (!ready || Vector3.DistanceSquared(last, anchor[0]) > 36) {      // just arrived: hang it the way it was cut
      for (let j = 0; j < N; j++) { v.set(rest[j * 3], rest[j * 3 + 1], rest[j * 3 + 2]); Vector3.TransformCoordinatesToRef(v, W, v); p[j * 3] = o[j * 3] = v.x; p[j * 3 + 1] = o[j * 3 + 1] = v.y; p[j * 3 + 2] = o[j * 3 + 2] = v.z; } ready = true; acc = 0; }
    const dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000); acc = Math.min(acc + dt, STEP * 3);
    const steps = Math.floor(acc / STEP), from = anchor.map((a, c) => new Vector3(p[c * 3], p[c * 3 + 1], p[c * 3 + 2]));
    for (let s = 1; s <= steps; s++) { anchor.forEach((a, c) => { const f = s / steps; p[c * 3] = from[c].x + (a.x - from[c].x) * f; p[c * 3 + 1] = from[c].y + (a.y - from[c].y) * f; p[c * 3 + 2] = from[c].z + (a.z - from[c].z) * f; }); step(STEP, k); }
    acc -= steps * STEP; last.copyFrom(anchor[0]);
    if (!Number.isFinite(p[N * 3 - 1] + p[cols * 3])) { ready = false; return; }        // (the very first frame, before the bones are posed)
    positions.set(p); positions.set(p, N * 3); VertexData.ComputeNormals(positions.subarray(0, N * 3), idx, normals.subarray(0, N * 3)); for (let i = 0; i < N * 3; i++) normals[N * 3 + i] = -normals[i];
    m.updateVerticesData(VertexBuffer.PositionKind, positions); m.updateVerticesData(VertexBuffer.NormalKind, normals);
  });
  m.onDisposeObservable.add(() => scene.onBeforeRenderObservable.remove(tick));
  return m;
}
// who wears what. The hero: two light silk scarf tails, his crimson. The Warden: a long heavy cape, torn at the hem
const row = (x0, x1, n, y, z, bow = 0) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return [x0 + (x1 - x0) * u, y, z + bow * Math.pow(u * 2 - 1, 2)]; });
export const heroScarf = ch => [
  makeCape(ch, { bone: 'spine_03', top: row(.015, .1, 3, 1.53, -.185), length: .86, widen: 1.5, rows: 11, fabric: 'silk', outer: '#a8283a', inner: '#761a28' }),
  makeCape(ch, { bone: 'spine_03', top: row(-.085, -.01, 3, 1.52, -.19), length: .62, widen: 1.4, rows: 8, fabric: 'silk', outer: '#b5303c', inner: '#761a28' }),
];
export const wardenCape = ch => [makeCape(ch, { bone: 'spine_03', top: row(-.25, .25, 9, 1.5, -.29, .13), torso: .285, length: 1.22, widen: 1.85, rows: 13, fabric: 'wool', outer: '#3a0f1a', inner: '#6e1f1c', ragged: true })];
