// THE SCARF ON HIS SHOULDERS (0.125): the wound part, not the long end (that is world/cape.js). It was a stiff shell that rode on his chest: arms went through it and it never moved.
//
// Now a net of 96 points lies in it (24 round him, 4 from the neck to the hem). Each hangs on its own place on him by a spring, and the cloth you see is carried by the net.
//   WEIGHT      thick velvet, wound twice. It starts late, dips on every footfall, swings through once when he stops and is still. Tight at the neck, freer toward the hem (LAYERS)
//   GRAVITY     is real gravity: bend him over, hang him upside down or lay him flat in flight and it falls the other way, as far as the winding lets it
//   ARMS        a shoulder that rises lifts the cloth over it, and a hand laid on the scarf presses it in. The dent spreads to the cloth beside it, never a spike
//   JACKET      it lies on the real thing: about 200 points of the jacket, harness and sleeves under it are followed, and the cloth stays on top of every one
//   HEAD        his chin and jaw push the winding down instead of cutting through it
// Whatever hangs from it (the half cape) asks at(point) and rides along.
// Cost: 96 small springs and one pass over the scarf's points a frame; past DRAPE.far, or unseen, nothing. Settings: DRAPE.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';

const LAYERS = [{ hz: 4.2, calm: .75, give: .010 }, { hz: 2.9, calm: .60, give: .024 }, { hz: 2.2, calm: .50, give: .042 }, { hz: 1.8, calm: .44, give: .058 }];   // neck .. hem: how quickly it swings back, how soon it is still (1 = no swing), how far it may go (m)
export const DRAPE = { load: .40, air: .018, share: .30, thick: .013, far: 26, farPhone: 14, fore: .056, hand: .046, chin: .078, sink: .004, lift: .15, gap: .007, wide: .085, slip: [.075, .140, .030] };   // slip: how far off his shoulder it slides: out, down, back (m)
const A = 24, L = LAYERS.length, N = A * L, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2;

export function makeDrape(ch, mesh, tier, coat) {
  const P0 = Float32Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)), P = P0.slice(), J = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind), W = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind), n = P0.length / 3, scene = mesh.getScene();
  const sk = mesh.skeleton, tag = '_' + ch.tag, nodeOf = i => ch.nodes[sk.bones[i].name.replace(/_c\d+$/, '') + tag], far = tier?.name === 'LOW' ? DRAPE.farPhone : DRAPE.far;
  let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += P0[i * 3] / n; cz += P0[i * 3 + 2] / n; }
  // how far up and down the cloth goes, each way round
  const top = new Float32Array(A).fill(-9), low = new Float32Array(A).fill(9), turn = (x, z) => (Math.atan2(x - cx, z - cz) / TAU + 1) % 1 * A; for (let i = 0; i < n; i++) { const a = Math.round(turn(P0[i * 3], P0[i * 3 + 2])) % A, y = P0[i * 3 + 1]; for (const k of [a, (a + 1) % A, (a + A - 1) % A]) { top[k] = Math.max(top[k], y); low[k] = Math.min(low[k], y); } }
  const deep = (a, y) => { const i = Math.floor(a) % A, j = (i + 1) % A, u = a - Math.floor(a), t = top[i] + (top[j] - top[i]) * u, b = low[i] + (low[j] - low[i]) * u; return clamp((t - y) / (t - b || 1), 0, 1) * (L - 1); };
  const place = (x, y, z) => { const a = turn(x, z), d = deep(a, y), i = Math.floor(a) % A, k = Math.min(L - 2, Math.floor(d)), u = a - Math.floor(a), v = d - k; return [k * A + i, k * A + (i + 1) % A, (k + 1) * A + i, (k + 1) * A + (i + 1) % A, (1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]; };
  const ref = new Uint16Array(n * 4), share = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const q = place(P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]); for (let k = 0; k < 4; k++) { ref[i * 4 + k] = q[k]; share[i * 4 + k] = q[4 + k]; } }
  // the net: each point sits on the OUTSIDE of the cloth nearest to it, and hangs on the same bones
  const net = []; for (let k = 0; k < L; k++) for (let a = 0; a < A; a++) { const s = [], id = k * A + a; for (let i = 0; i < n; i++) for (let q = 0; q < 4; q++) if (ref[i * 4 + q] === id && share[i * 4 + q] > .2) { s.push([Math.hypot(P0[i * 3] - cx, P0[i * 3 + 2] - cz), i]); break; }
    s.sort((x, y) => y[0] - x[0]); const best = s.slice(0, Math.max(1, Math.ceil(s.length / 3))), b = {}, c = [0, 0, 0]; for (const [, i] of best) { for (let q = 0; q < 3; q++) c[q] += P0[i * 3 + q] / best.length; for (let q = 0; q < 4; q++) if (W[i * 4 + q] > 0) b[J[i * 4 + q]] = (b[J[i * 4 + q]] || 0) + W[i * 4 + q] / best.length; }
    net.push(best.length && s.length ? { c, b: Object.entries(b).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([i, w]) => [+i, w]) } : null); }
  for (let i = 0; i < N; i++) if (!net[i]) { const near = net.map((q, j) => [q ? Math.min(Math.abs(j % A - i % A), A - Math.abs(j % A - i % A)) + 3 * Math.abs((j / A | 0) - (i / A | 0)) : 99, q]).sort((x, y) => x[0] - y[0])[0][1]; net[i] = { c: [...near.c], b: near.b }; }
  for (const q of net) { const s = q.b.reduce((x, y) => x + y[1], 0); q.b = q.b.map(([i, w]) => [i, w / s]); }
  // outward at every point: across the cloth, away from his neck
  net.forEach((q, i) => { const a = i % A, k = i / A | 0, l = net[k * A + (a + A - 1) % A].c, r = net[k * A + (a + 1) % A].c, u = net[Math.max(0, k - 1) * A + a].c, d = net[Math.min(L - 1, k + 1) * A + a].c, e = Vector3.Cross(new Vector3(r[0] - l[0], r[1] - l[1], r[2] - l[2]), new Vector3(d[0] - u[0], d[1] - u[1], d[2] - u[2])).normalize(); const out = new Vector3(q.c[0] - cx, .10, q.c[2] - cz).normalize(); if (Vector3.Dot(e, out) < 0) e.scaleInPlace(-1); q.n = e.addInPlace(out.scale(.6)).normalize(); });
  // what lies under it: points of the jacket spread evenly, near the winding or on the upper sleeves, each with the room it has when he stands (never asked for more than that)
  const under = [], grain = tier?.name === 'LOW' ? .044 : .034; { const Q = coat.getVerticesData(VertexBuffer.PositionKind), K = coat.getVerticesData(VertexBuffer.NormalKind), CJ = coat.getVerticesData(VertexBuffer.MatricesIndicesKind), CW = coat.getVerticesData(VertexBuffer.MatricesWeightsKind), seen = new Set(), hem = Math.min(...low);
    for (let i = 0; i < Q.length / 3; i++) { const x = Q[i * 3], y = Q[i * 3 + 1], z = Q[i * 3 + 2]; if (y < hem - .10 || y > 1.60 || Math.abs(x) > .40) continue; const key = `${Math.round(x / grain)},${Math.round(y / grain)},${Math.round(z / grain)}`; if (seen.has(key)) continue;
      let d = 9; for (const q of net) d = Math.min(d, Math.hypot(q.c[0] - x, q.c[1] - y, q.c[2] - z)); if (d > .10) continue; const out = K[i * 3] * (x - cx) + K[i * 3 + 1] * .1 + K[i * 3 + 2] * (z - cz); if (out < 0) continue; seen.add(key);
      const b = []; for (let q = 0; q < 4; q++) if (CW[i * 4 + q] > .04) b.push([CJ[i * 4 + q], CW[i * 4 + q]]); const s = b.reduce((a, w) => a + w[1], 0); under.push({ c: [x, y, z], b: b.map(([j, w]) => [j, w / s]), at: new Float32Array(3) }); } }
  // which net points each of them could ever touch is not fixed (sleeves move), but how close they lie at rest is known
  // (each of them only ever meets the cloth round where it lies: `near`, about 20 points instead of 96)
  const near = under.map(u => Uint8Array.from(net.map((q, j) => [Math.hypot(q.c[0] - u.c[0], q.c[1] - u.c[1], q.c[2] - u.c[2]), j]).filter(q => q[0] < .19).map(q => q[1])));
  const room = under.map((u, s) => Array.from(near[s], j => net[j]).map(q => { const dx = q.c[0] - u.c[0], dy = q.c[1] - u.c[1], dz = q.c[2] - u.c[2], h = dx * q.n.x + dy * q.n.y + dz * q.n.z, side = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - h * h)); return side < DRAPE.wide ? Math.min(DRAPE.gap, h) : DRAPE.gap; }));
  const X = new Float32Array(N * 3), V = new Float32Array(N * 3), pin = new Float32Array(N * 3), was = new Float32Array(N * 3), vel = new Float32Array(N * 3), acc = new Float32Array(N * 3), nor = new Float32Array(N * 3), T = new Float32Array(N * 3), used = [...new Set([...net, ...under].flatMap(q => q.b.map(b => b[0])))], M = {}; for (const i of used) M[i] = new Matrix();
  const main = sk.bones.findIndex(b => /^spine_03/.test(b.name)), inv = new Matrix(), nd = k => ch.nodes[k + tag], caps = [...['l', 'r'].flatMap(s => [['lowerarm_' + s, 'hand_' + s, DRAPE.fore], ['hand_' + s, null, DRAPE.hand]]), ['Head', null, DRAPE.chin]].map(([a, b, r]) => ({ a: nd(a), b: b && nd(b), r, A: new Vector3(), B: new Vector3(), clear: null, head: a === 'Head', fore: b ? null : nd(a.replace('hand', 'lowerarm')) })), tmp = new Vector3(), down = new Vector3();
  if (!M[main]) M[main] = new Matrix(); let ready = false, still = 0; const D = { mesh, X, net, under, pin, nor, room, caps, on: true, hits: 0, at, n: 0, slip: 0 };
  // 0.127 THE SLIP. One turn of it can work loose and slide off his left shoulder (slip 0..1, world/presence.js): how much each point goes with it (the shoulder all the way, his neck and his right side not at
  // all; the hem more than the edge at his neck), and where to: out, down, and a little back. The half cape is sewn to it, so it goes too
  const LEFT = Math.sign(sk.bones.find(b => /^upperarm_l/.test(b.name)).getAbsoluteInverseBindMatrix().clone().invert().m[12] - cx) || 1;
  const off = new Float32Array(N * 3), goes = net.map((q, i) => { const x = Math.max(0, Math.min(1, ((q.c[0] - cx) * LEFT - .015) / .13)); return x * x * (3 - 2 * x) * (.45 + .55 * (i / A | 0) / (L - 1)); });
  function at(x, y, z) { const q = place(x, y, z), o = [0, 0, 0]; for (let k = 0; k < 4; k++) for (let a = 0; a < 3; a++) o[a] += (X[q[k] * 3 + a] + off[q[k] * 3 + a]) * q[4 + k]; return o; }      // (how far the cloth has moved at a point of his standing shape, in the world)

  D.tick = scene.onBeforeCameraRenderObservable.add(() => {
    const cam = scene.activeCamera; if (!mesh.isEnabled() || !ch.root.isEnabled() || !cam || Vector3.DistanceSquared(cam.globalPosition, ch.root.position) > far * far) { if (ready) { X.fill(0); ready = false; } return; }
    const dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000); if (!(dt > 0)) return;
    for (const i in M) { const nodeI = nodeOf(i); nodeI.computeWorldMatrix(true); sk.bones[i].getAbsoluteInverseBindMatrix().multiplyToRef(nodeI.getWorldMatrix(), M[i]); }
    net.forEach((q, i) => { let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0; for (const [j, w] of q.b) { const m = M[j].m; x += (q.c[0] * m[0] + q.c[1] * m[4] + q.c[2] * m[8] + m[12]) * w; y += (q.c[0] * m[1] + q.c[1] * m[5] + q.c[2] * m[9] + m[13]) * w; z += (q.c[0] * m[2] + q.c[1] * m[6] + q.c[2] * m[10] + m[14]) * w; a += (q.n.x * m[0] + q.n.y * m[4] + q.n.z * m[8]) * w; b += (q.n.x * m[1] + q.n.y * m[5] + q.n.z * m[9]) * w; c += (q.n.x * m[2] + q.n.y * m[6] + q.n.z * m[10]) * w; }
      const l = Math.hypot(a, b, c) || 1; i *= 3; pin[i] = x; pin[i + 1] = y; pin[i + 2] = z; nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l; });
    if (D.slip || off[N * 3 - 1] || D.slid) { const r = ch.root.getDirection(Vector3.Right()), b = ch.root.getDirection(Vector3.Forward()), s = D.slip; D.slid = Math.abs(s) > .001; for (let i = 0; i < N; i++) { const g = goes[i] * s, j = i * 3; off[j] = (-r.x * DRAPE.slip[0] - b.x * DRAPE.slip[2]) * g; off[j + 1] = -DRAPE.slip[1] * g * (.4 + .6 * Math.abs(s)); off[j + 2] = (-r.z * DRAPE.slip[0] - b.z * DRAPE.slip[2]) * g; pin[j] += off[j]; pin[j + 1] += off[j + 1]; pin[j + 2] += off[j + 2]; } }
    if (!Number.isFinite(pin[0] + pin[N * 3 - 1])) return; if (!ready || Math.hypot(pin[0] - was[0], pin[1] - was[1], pin[2] - was[2]) > 4) { was.set(pin); vel.fill(0); acc.fill(0); X.fill(0); V.fill(0); ready = true; }
    for (const C of caps) { C.a.computeWorldMatrix(true); C.A.copyFrom(C.a.getAbsolutePosition()); if (C.b) { C.b.computeWorldMatrix(true); C.B.copyFrom(C.b.getAbsolutePosition()); } else if (C.head) { const f = ch.face ? ch.face.axis(C.a.getWorldMatrix(), 'f') : ch.root.getDirection(Vector3.Forward()); C.A.addInPlace(f.scale(.035)); C.B.copyFrom(C.A).addInPlace(f.scale(.03)); } else C.B.copyFrom(C.A).addInPlace(C.A.subtractToRef(C.fore.getAbsolutePosition(), tmp).normalize().scaleInPlace(.17)); }
    for (const u of under) { let x = 0, y = 0, z = 0; for (const [j, w] of u.b) { const m = M[j].m; x += (u.c[0] * m[0] + u.c[1] * m[4] + u.c[2] * m[8] + m[12]) * w; y += (u.c[0] * m[1] + u.c[1] * m[5] + u.c[2] * m[9] + m[13]) * w; z += (u.c[0] * m[2] + u.c[1] * m[6] + u.c[2] * m[10] + m[14]) * w; } u.at[0] = x; u.at[1] = y; u.at[2] = z; }
    // gravity as the cloth feels it: what is left when the pull he was dressed under is taken away (nothing, while he stands straight)
    const mm = M[main].m; down.set(-mm[4], -mm[5], -mm[6]).normalize(); const gx = -down.x * 9.8, gy = -9.8 - down.y * 9.8, gz = -down.z * 9.8, e = 1 - Math.exp(-dt / .030);
    for (let i = 0; i < N * 3; i++) { const v = (pin[i] - was[i]) / dt, o = vel[i]; vel[i] += (v - o) * e; acc[i] += ((vel[i] - o) / dt - acc[i]) * .6; was[i] = pin[i]; }
    const steps = Math.max(1, Math.ceil(dt / .012)), h = dt / steps; D.hits = 0;
    for (let s = 0; s < steps; s++) { for (let k = 0; k < L; k++) { const Y = LAYERS[k], w = Y.hz * TAU, kk = w * w, cc = 2 * Y.calm * w, own = DRAPE.load * (.35 + .65 * k / (L - 1)); for (let a = 0; a < A; a++) { const i = (k * A + a) * 3, l = (k * A + (a + A - 1) % A) * 3, r = (k * A + (a + 1) % A) * 3, u = k ? i - A * 3 : i, d = k < L - 1 ? i + A * 3 : i, sp = Math.min(30, Math.hypot(vel[i], vel[i + 1], vel[i + 2]));
          for (let q = 0; q < 3; q++) { const g = q === 0 ? gx : q === 1 ? gy : gz, f = (clamp(-acc[i + q], -45, 45) + g - vel[i + q] * sp * DRAPE.air) * own, m = (X[l + q] + X[r + q] + X[u + q] + X[d + q]) / 4; V[i + q] += (f - kk * X[i + q] - cc * V[i + q] + (m - X[i + q]) * kk * DRAPE.share * 2) * h; T[i + q] = X[i + q] + V[i + q] * h; }
          // as far as the winding lets it, softly; and never into his chest
          const len = Math.hypot(T[i], T[i + 1], T[i + 2]), lim = Y.give; if (len > lim * .5) { const to = lim * (.5 + .5 * Math.tanh((len - lim * .5) / (lim * .5))), c = to / len; for (let q = 0; q < 3; q++) { T[i + q] *= c; if (len > lim) V[i + q] *= .9; } }
          const n0 = T[i] * nor[i] + T[i + 1] * nor[i + 1] + T[i + 2] * nor[i + 2]; if (n0 < -DRAPE.sink) for (let q = 0; q < 3; q++) T[i + q] -= nor[i + q] * (n0 + DRAPE.sink); } } X.set(T); }
    solid(); if (!DRAPE.light) rests(); fold(); rests();
    const m = inv; M[main].invertToRef(m); const o = m.m, B = T; let big = 0; for (let i = 0; i < N * 3; i += 3) { const x = X[i] + off[i], y = X[i + 1] + off[i + 1], z = X[i + 2] + off[i + 2]; B[i] = x * o[0] + y * o[4] + z * o[8]; B[i + 1] = x * o[1] + y * o[5] + z * o[9]; B[i + 2] = x * o[2] + y * o[6] + z * o[10]; big = Math.max(big, Math.abs(x) + Math.abs(y) + Math.abs(z)); }
    if (big < 4e-4 && still++ > 3) return; if (big >= 4e-4) still = 0;
    for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 4; k++) { const j = ref[i * 4 + k] * 3, w = share[i * 4 + k]; x += B[j] * w; y += B[j + 1] * w; z += B[j + 2] * w; } P[i * 3] = P0[i * 3] + x; P[i * 3 + 1] = P0[i * 3 + 1] + y; P[i * 3 + 2] = P0[i * 3 + 2] + z; }
    mesh.updateVerticesData(VertexBuffer.PositionKind, P, false, false); D.n++;
  });
  // nothing goes through it. A part UNDER the cloth lifts it off along its own outside; a part lying ON it presses it in
  function solid() { for (const [ci, C] of caps.entries()) { const bx = C.B.x - C.A.x, by = C.B.y - C.A.y, bz = C.B.z - C.A.z, bb = bx * bx + by * by + bz * bz || 1, R = C.r + DRAPE.thick;
      for (let j = 0; j < N; j++) { const i = j * 3, x = pin[i] + X[i], y = pin[i + 1] + X[i + 1], z = pin[i + 2] + X[i + 2], t = clamp(((x - C.A.x) * bx + (y - C.A.y) * by + (z - C.A.z) * bz) / bb, 0, 1), px = x - C.A.x - bx * t, py = y - C.A.y - by * t, pz = z - C.A.z - bz * t, d2 = px * px + py * py + pz * pz;
        if (d2 >= R * R) continue; const nx = nor[i], ny = nor[i + 1], nz = nor[i + 2], up = px * nx + py * ny + pz * nz, side = d2 - up * up, reach = Math.sqrt(Math.max(0, R * R - side)); D.hits++;
        // is the part under the cloth or on top of it? (measured from where the cloth would lie by itself)
        const over = (C.A.x + bx * t - pin[i]) * nx + (C.A.y + by * t - pin[i + 1]) * ny + (C.A.z + bz * t - pin[i + 2]) * nz, press = over > .02 && !C.head; let f = press ? -Math.min(reach + up, .030) : Math.min(reach - up, DRAPE.lift);
        const k = j / A | 0; if (k === 0) f *= .4; X[i] += nx * f; X[i + 1] += ny * f; X[i + 2] += nz * f; const v = V[i] * nx + V[i + 1] * ny + V[i + 2] * nz; if (v * f < 0) { V[i] -= nx * v; V[i + 1] -= ny * v; V[i + 2] -= nz * v; } } }
  }
  // on top of the jacket, wherever the jacket has gone
  function rests() { for (let s = 0; s < under.length; s++) { const u = under[s].at, rm = room[s], nr = near[s]; for (let e = 0; e < nr.length; e++) { const i = nr[e] * 3, dx = u[0] - pin[i] - X[i], dy = u[1] - pin[i + 1] - X[i + 1], dz = u[2] - pin[i + 2] - X[i + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > .030) continue; const h = dx * nor[i] + dy * nor[i + 1] + dz * nor[i + 2], up = h + rm[e]; if (up <= 0) continue;
        const side = Math.sqrt(Math.max(0, d2 - h * h)); if (side > DRAPE.wide) continue; const f = Math.min(up, DRAPE.lift) * (side < .05 ? 1 : (DRAPE.wide - side) / (DRAPE.wide - .05)); X[i] += nor[i] * f; X[i + 1] += nor[i + 1] * f; X[i + 2] += nor[i + 2] * f; const v = V[i] * nor[i] + V[i + 1] * nor[i + 1] + V[i + 2] * nor[i + 2]; if (v < 0) { V[i] -= nor[i] * v; V[i + 1] -= nor[i + 1] * v; V[i + 2] -= nor[i + 2] * v; } } } }
  // the cloth beside a lifted point comes up with it: a fold, not a spike
  function fold() {
    T.set(X); for (let k = 0; k < L; k++) for (let a = 0; a < A; a++) { const i = (k * A + a) * 3, l = (k * A + (a + A - 1) % A) * 3, r = (k * A + (a + 1) % A) * 3, u = k ? i - A * 3 : i, d = k < L - 1 ? i + A * 3 : i; for (let q = 0; q < 3; q++) { const m = (T[l + q] + T[r + q] + T[u + q] + T[d + q]) / 4; if (Math.abs(m) > Math.abs(T[i + q]) || m * T[i + q] < 0) X[i + q] += (m - T[i + q]) * .35; } } }
  mesh.onDisposeObservable.add(() => scene.onBeforeCameraRenderObservable.remove(D.tick)); return D;
}
