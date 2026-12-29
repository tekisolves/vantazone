// HIS LOCS (0.125): 103 of them, each hanging from its own root. They were one solid piece with his skull.
//   WEIGHT    a loc is a rope of hair, not a strand: it swings slowly, the long ones slower than the short, and stops by itself. It bends, it never stretches
//   WIND      the island's one wind (world/wind.js). A gust runs ACROSS his head, loc after loc, never all at the same moment
//   SPEED     running, dashing, falling and flying press them back along the way the air goes; braking throws them forward; a turn carries them round
//   GRAVITY   is real: upside down they hang from his head the other way
//   POWER     lifts them, and they tremble in it
//   EACH OTHER, HIS SKULL   neighbours pull each other along, so they move as a head of hair; none goes into his head
// In every move, clip, ride and power, because it reads only where his head really is. Cost: 103 springs and one pass over the hair's points; nothing when far off or unseen.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { WIND, wind } from './wind.js';
import { PAINT } from '../style/painted.js';

export const LOCS = { hz: 2.9, calm: .34, load: .62, wind: 2.6, gust: .55, air: .050, most: 26, bend: .62, crowd: .30, lift: 13, far: 26, farPhone: 12 };
// hz: swings a second for a 10 cm loc; calm: how soon it stops (1 = no swing); load: how much a jolt throws it; wind, gust: how hard the wind gets hold, and how uneven it is; air: his own speed; most: the hardest the air pushes (m/s2); bend: how far a tip may go (share of its length)
export async function loadLocs(dir) { const [info, bin] = await Promise.all([fetch(dir + 'hair.json').then(r => r.json()), fetch(dir + 'hair.bin').then(r => r.arrayBuffer())]); return { info: info.locs, bin: new Uint8Array(bin) }; }

export function makeLocs(ch, mesh, data, from, tier) {
  const P0 = Float32Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)), P = P0.slice(), n = P0.length / 3, scene = mesh.getScene(), L = data.info, N = L.length, own = new Uint8Array(n), along = new Float32Array(n), curl = new Float32Array(n), far = tier?.name === 'LOW' ? LOCS.farPhone : LOCS.far;
  for (let i = 0; i < n; i++) { const k = from ? from[i] : i, s = data.bin[k * 2 + 1] / 255; own[i] = data.bin[k * 2]; along[i] = s ** 1.45; curl[i] = s * s; }      // (it bends from the root, more and more toward the tip)
  const C = [0, 1, 2].map(a => L.reduce((s, l) => s + l[a], 0) / N), loc = L.map((l, i) => { const ax = [l[3] - l[0], l[4] - l[1], l[5] - l[2]], q = Math.hypot(...ax) || 1, out = [l[3] - C[0], l[4] - C[1] + .02, l[5] - C[2]], o = Math.hypot(...out) || 1, w = Math.PI * 2 * LOCS.hz * Math.sqrt(.10 / Math.max(.05, l[6] || .1)) * (.9 + .2 * ((i * 7919) % 13) / 13); return { len: l[6], ax: ax.map(v => v / q), out: out.map(v => v / o), w, ph: l[3] * 31 + l[4] * 17 + l[5] * 23 + i }; });
  const near = L.map((a, i) => L.map((b, k) => [k === i || !b[6] ? 9 : Math.hypot(a[3] - b[3], a[4] - b[4], a[5] - b[5]), k]).sort((x, y) => x[0] - y[0]).slice(0, 3).map(x => x[1]));
  const X = new Float32Array(N * 3), V = new Float32Array(N * 3), was = new Float32Array(N * 3), vel = new Float32Array(N * 3), acc = new Float32Array(N * 3), B = new Float32Array(N * 4), sk = mesh.skeleton, hb = sk.bones.find(b => /^Head/.test(b.name)), node = ch.nodes['Head_' + ch.tag], M = new Matrix(), I = new Matrix(); let ready = false, t = 0, still = 0; const D = { X, loc, n: 0, mesh };
  D.tick = scene.onBeforeCameraRenderObservable.add(() => { const cam = scene.activeCamera, off = !mesh.isEnabled() || !mesh.isVisible || !ch.root.isEnabled() || !cam || Vector3.DistanceSquared(cam.globalPosition, ch.root.position) > far * far; if (off) { ready = false; return; } const dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000); if (!(dt > 0)) return; t += dt;
    node.computeWorldMatrix(true); hb.getAbsoluteInverseBindMatrix().multiplyToRef(node.getWorldMatrix(), M); const m = M.m; M.invertToRef(I); const v = I.m; if (!Number.isFinite(m[12])) return;
    const start = !ready || Math.hypot(m[12] - D.x, m[13] - D.y, m[14] - D.z) > 4; D.x = m[12]; D.y = m[13]; D.z = m[14]; ready = true; const e = 1 - Math.exp(-dt / .022), g = [m[4] * 9.8, -9.8 + m[5] * 9.8, m[6] * 9.8], pw = PAINT.power, steps = Math.max(1, Math.ceil(dt / .0125)), h = dt / steps; let big = 0;
    for (let i = 0; i < N; i++) { const l = L[i], j = i * 3, K = loc[i]; if (!K.len) continue; for (let a = 0; a < 3; a++) { const p = l[3] * m[a] + l[4] * m[4 + a] + l[5] * m[8 + a] + m[12 + a]; if (start) { was[j + a] = p; vel[j + a] = acc[j + a] = X[j + a] = V[j + a] = 0; continue; } const u = (p - was[j + a]) / dt, o = vel[j + a]; vel[j + a] += (u - o) * e; acc[j + a] += ((vel[j + a] - o) / dt - acc[j + a]) * .7; was[j + a] = p; } }
    if (start) return;
    for (let s = 0; s < steps; s++) for (let i = 0; i < N; i++) { const K = loc[i]; if (!K.len) continue; const j = i * 3, sp = Math.hypot(vel[j], vel[j + 1], vel[j + 2]), late = (was[j] * WIND.dir.x + was[j + 2] * WIND.dir.z) * 9, gu = LOCS.wind * (1 - LOCS.gust * .5 + LOCS.gust * (.6 * Math.sin(WIND.t * 5.1 - late + K.ph * .15) + .4 * Math.sin(t * 9.7 + K.ph))), c1 = Math.min(LOCS.air, LOCS.most / Math.max(1, sp * sp)) * sp, up = pw * pw * LOCS.lift * (1 + .35 * Math.sin(t * 24 + K.ph)), k = K.w * K.w, c = 2 * LOCS.calm * K.w, flap = sp > 7 ? Math.min(6, (sp - 7) * .35) * Math.sin(t * 17 + K.ph * 2.1) : 0, q = near[i];
        const f = [0, 1, 2].map(a => Math.max(-55, Math.min(55, -acc[j + a])) * LOCS.load + g[a] * .7 - vel[j + a] * c1 + (a === 1 ? up : 0)); f[0] += wind.x * gu; f[2] += wind.z * gu; const O = K.out, ox = O[0] * m[0] + O[1] * m[4] + O[2] * m[8], oy = O[0] * m[1] + O[1] * m[5] + O[2] * m[9], oz = O[0] * m[2] + O[1] * m[6] + O[2] * m[10]; f[0] += ox * flap; f[1] += oy * flap; f[2] += oz * flap;
        for (let a = 0; a < 3; a++) { const mid = (X[q[0] * 3 + a] + X[q[1] * 3 + a] + X[q[2] * 3 + a]) / 3; V[j + a] += (f[a] - k * X[j + a] - c * V[j + a] + (mid - X[j + a]) * k * LOCS.crowd) * h; X[j + a] += V[j + a] * h; }
        // it can't grow longer, and it can't go through his skull
        const A = K.ax, ax = A[0] * m[0] + A[1] * m[4] + A[2] * m[8], ay = A[0] * m[1] + A[1] * m[5] + A[2] * m[9], az = A[0] * m[2] + A[1] * m[6] + A[2] * m[10]; let d = X[j] * ax + X[j + 1] * ay + X[j + 2] * az; if (d > 0) { X[j] -= ax * d; X[j + 1] -= ay * d; X[j + 2] -= az * d; }
        d = X[j] * ox + X[j + 1] * oy + X[j + 2] * oz + .006; if (d < 0) { X[j] -= ox * d; X[j + 1] -= oy * d; X[j + 2] -= oz * d; const u = V[j] * ox + V[j + 1] * oy + V[j + 2] * oz; if (u < 0) { V[j] -= ox * u; V[j + 1] -= oy * u; V[j + 2] -= oz * u; } }
        const len = Math.hypot(X[j], X[j + 1], X[j + 2]), lim = K.len * LOCS.bend; if (len > lim * .6) { const to = lim * (.6 + .4 * Math.tanh((len - lim * .6) / (lim * .4))), r = to / len; X[j] *= r; X[j + 1] *= r; X[j + 2] *= r; if (len > lim) { V[j] *= .85; V[j + 1] *= .85; V[j + 2] *= .85; } } }
    for (let i = 0; i < N; i++) { const j = i * 3, x = X[j], y = X[j + 1], z = X[j + 2], b = i * 4; B[b] = x * v[0] + y * v[4] + z * v[8]; B[b + 1] = x * v[1] + y * v[5] + z * v[9]; B[b + 2] = x * v[2] + y * v[6] + z * v[10]; const d2 = x * x + y * y + z * z; B[b + 3] = loc[i].len ? d2 / (2 * loc[i].len) : 0; big = Math.max(big, d2); }      // (a bent rope reaches less far)
    if (!Number.isFinite(big)) { ready = false; return; } if (big < 4e-7 && still++ > 2) return; if (big >= 4e-7) still = 0;
    for (let i = 0; i < n; i++) { const b = own[i] * 4, s = along[i]; if (!s) continue; const A = loc[own[i]].ax, k = B[b + 3] * curl[i], j = i * 3; P[j] = P0[j] + B[b] * s - A[0] * k; P[j + 1] = P0[j + 1] + B[b + 1] * s - A[1] * k; P[j + 2] = P0[j + 2] + B[b + 2] * s - A[2] * k; }
    mesh.updateVerticesData(VertexBuffer.PositionKind, P, false, false); D.n++; });
  mesh.onDisposeObservable.add(() => scene.onBeforeCameraRenderObservable.remove(D.tick)); return D;
}
