// THE WATCH'S PLACES (0.124), built into the real island. What they say without anyone saying it: there are more of them than you were told.
//   ROAD POSTS   a hut, a bar across the road, a mast, and a round iron door in the ground. Light comes up through it, and feet go by underneath
//   MASTS        a lookout on a pole with a lamp. When the Watch calls, the light runs from mast to mast (explore/theWatch.js)
//   THE LOCKS    round every Signal: three rings that lean in and don't close, posts and chain, the stone worn smooth low down
//   LIFTS        round plates with an ember edge. They always come up full
//   THE RIM      the island ends. The sea runs over the side and falls, there is cloud a long way down, and bare rock underneath
//   THE LOW KEEP hangs under the west rim where nobody on the island can see it: five floors of lit windows, six towers hanging down, bridges, chain lifts,
//                boats, and the Well, the round hall where the other watches sleep. The lowest floor's windows are bricked up. From the inside
// All simple shapes in the painted style, welded. Cost: a post ~500 triangles, a lock ~700, the Low Keep ~4,500 (only when you are out past the rim).
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { painterly, stone, noise } from '../style/painterly.js';
import { addHalo, HALO } from '../world/halo.js';
import { weld } from '../world/weld.js';
import { T, ROADS, WATER, vnoise, heightM } from './land.js';
import { POSTS, MASTS, LOCKS, KEEP, EMBER, GATE, LOW, EDGE } from './watchPlan.js';

const hex = h => Color3.FromHexString(h), C = { plate: '#34363f', dark: '#26272d', brass: '#8f6f3a', stone: '#9a958b', worn: '#c9c2b2', red: '#7d1620', wood: '#5b4636', ember: '#ff5a36', warm: '#ffc27a' };
export const TERRACE = { x0: EDGE.min - 24, x1: EDGE.min - 2.2, z0: LOW.z - 15, z1: LOW.z + 15, y: -44 }, CLOUD = -130;   // the ledge in front of the Low Keep, and how far down the cloud is
export function buildWatchBases(scene, world, tier = {}) {
  const mats = {}, mat = c => mats[c] || (mats[c] = painterly(scene, 'wb' + c, hex(c))), still = [], under = [], g = (x, z) => world.groundAt(x, z), solid = (x0, x1, z0, z1, top, extra) => { const c = { x0, x1, z0, z1, top, ...extra }; world.cols.push(c); return c; };
  const glow = (c, a = 1) => { const k = 'g' + c + a; if (mats[k]) return mats[k]; const m = new StandardMaterial('wb' + k, scene); m.emissiveColor = hex(c); m.disableLighting = true; m.alpha = a; m.backFaceCulling = a === 1; return mats[k] = m; };
  // one paint for every colour: the colour is in the points, so a whole post is a single draw
  const paint = painterly(scene, 'watchStuff', null), flatOf = m => { const c = m.vzFlat; if (!c) return; const n = m.getTotalVertices(), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = c.r; a[i * 4 + 1] = c.g; a[i * 4 + 2] = c.b; a[i * 4 + 3] = 1; } m.setVerticesData('color', a, false, 4); m.material = paint; };
  let list = still; const keep = m => { flatOf(m); m.receiveShadows = true; if (list === still) { m.casts = true; } m.computeWorldMatrix(true); list.push(m); return m; };
  const box = (w, h, d, x, y, z, c, ry = 0, rx = 0, rz = 0) => { const b = CreateBox('wb', { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); if (typeof c === 'string') b.vzFlat = hex(c); else b.material = c; return keep(b); };
  const cyl = (rt, rb, h, x, y, z, c, tess = 8, rx = 0, ry = 0, rz = 0) => { const b = CreateCylinder('wb', { diameterTop: rt * 2, diameterBottom: rb * 2, height: h, tessellation: tess }, scene); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); if (typeof c === 'string') b.vzFlat = hex(c); else b.material = c; return keep(b); };
  // a hoop, four sides round (the game's own hoop costs a thousand triangles; this one 90 to 160). arc < 1: it doesn't close
  const hoop = (d, t, n, arc = 1) => { const m = new Mesh('wb', scene), pos = [], idx = [], nor = [], uvs = [], R = d / 2, r = t / 2, S = 4; for (let i = 0; i <= n; i++) { const a = i / n * arc * Math.PI * 2; for (let k = 0; k <= S; k++) { const b = k / S * Math.PI * 2 + Math.PI / 4, q = R + Math.cos(b) * r; pos.push(Math.sin(a) * q, Math.sin(b) * r, Math.cos(a) * q); nor.push(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); uvs.push(i / n, k / S); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const v = new VertexData(); v.positions = pos; v.normals = nor; v.uvs = uvs; v.indices = idx; v.applyToMesh(m); return m; };
  const ring = (d, t, x, y, z, c, tess = 20, rx = 0, ry = 0, rz = 0, arc = 1) => { const b = hoop(d, t, tess, arc); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); if (typeof c === 'string') b.vzFlat = hex(c); else b.material = c; return keep(b); };
  // the nearest place to (x, z) where a thing this big can stand: dry, fairly flat, nothing in the way
  function room(x, z, r = 1.5, far = 24) { for (let k = 0; k < 90; k++) { const a = k * 2.4, d = far * Math.sqrt(k / 90), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, y = g(px, pz);
      if (y < WATER + .5 || [[r, 0], [-r, 0], [0, r], [0, -r]].some(([i, j]) => Math.abs(g(px + i, pz + j) - y) > .45 + r * .22)) continue; if (world.cols.some(c => px > c.x0 - r && px < c.x1 + r && pz > c.z0 - r && pz < c.z1 + r && c.top > y + .3) || world.circlesNear?.(px, pz).some(c => Math.hypot(px - c.cx, pz - c.cz) < c.r + r)) continue; return { x: px, z: pz, y }; } return { x, z, y: g(x, z) }; }
  const roadAt = (x, z) => { let bd = 1e9, o = { dx: 0, dz: 1, x, z }; for (const R of ROADS) for (let i = 0; i < R.length - 1; i++) { const [ax, ay] = R[i], [bx, by] = R[i + 1], ux = (bx - ax) * T, uz = (by - ay) * T, L = Math.hypot(ux, uz), t = Math.max(0, Math.min(1, ((x - ax * T) * ux + (z - ay * T) * uz) / (L * L))), px = ax * T + ux * t, pz = ay * T + uz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; o = { dx: ux / L, dz: uz / L, x: px, z: pz, d }; } } return o; };

  // ---- LIFTS: a round plate with an ember edge. lift.k: 1 = up, 0 = down in the shaft
  const lifts = [], plateM = mat(C.dark);
  function lift(x, z, id, r = 1.7, y0 = null) { const y = y0 ?? g(x, z), L = { id, x, z, y, r, k: 1, want: 1, jam: 0, busy: 0 };
    ring(r * 2 + .5, .28, x, y + .04, z, C.brass, 22); ring(r * 2 + 1.1, .2, x, y + .02, z, C.plate, 22);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785; box(.28, 1.05, .28, x + Math.sin(a) * (r + .55), y + .4, z + Math.cos(a) * (r + .55), C.plate, a); }
    const pit = CreateCylinder('wlPit', { diameter: r * 2, height: .03, tessellation: 20 }, scene); pit.position.set(x, y + .05, z); pit.material = glow('#1a0d0a'); keep(pit);
    const p = CreateCylinder('wlPlate', { diameter: r * 2 - .1, height: .12, tessellation: 20 }, scene); p.material = plateM; p.position.set(x, y + .08, z); p.receiveShadows = true; p.isPickable = false; L.plate = p;
    const e = hoop(r * 2 - .16, .07, 20); e.name = 'wlEdge'; e.material = glow(C.ember); e.parent = p; e.position.y = .08; e.isPickable = false; L.edge = e;
    addHalo(x, y + .3, z, 1.1, HALO.ember, { pool: 3.2, day: .10 }); lifts.push(L); return L; }

  // ---- MASTS
  const masts = [], lampOff = glow('#6b4a30'), lampOn = glow('#ffd9a0'), lampCall = glow('#ff4a2a');
  function mast(x, z, h, id) { const y = g(x, z); cyl(.13, .2, h, x, y + h / 2, z, C.dark, 6); cyl(.5, .6, .4, x, y + .1, z, C.stone, 8); box(1.9, .12, 1.9, x, y + h - 2.1, z, C.plate); for (const [i, j, w, d] of [[0, .9, 1.9, .06], [0, -.9, 1.9, .06], [.9, 0, .06, 1.9], [-.9, 0, .06, 1.9]]) box(w, .08, d, x + i, y + h - 1.2, z + j, C.brass);
    for (let i = 0; i < Math.floor(h / .55) - 4; i++) box(.5, .04, .05, x, y + .5 + i * .55, z + .17, C.plate); box(.4, .08, .4, x, y + h + .32, z, C.dark); solid(x - .25, x + .25, z - .25, z + .25, y + h - 2.2);
    const l = CreateCylinder('wlamp', { diameterTop: .42, diameterBottom: .34, height: .5, tessellation: 8 }, scene); l.position.set(x, y + h, z); l.material = lampOn; l.freezeWorldMatrix(); l.isPickable = true; addHalo(x, y + h, z, 1.6, HALO.warm, { day: .12 });
    const M = { id, x, z, y, h, lamp: l, lit: 0, hp: 60, out: 0, deck: y + h - 2.04 }; l.metadata = { watchLamp: M }; masts.push(M); return M; }
  MASTS.forEach(([x, z], i) => { const p = room(x * T, z * T, 1.3, 40); mast(p.x, p.z, 11, 'mast' + i); });

  // ---- ROAD POSTS: on the verge, with the bar across the road
  const posts = POSTS.map(([tx, tz], i) => { const R = roadAt(tx * T, tz * T), s = i % 2 ? 1 : -1, nx = R.dz * s, nz = -R.dx * s, ry = Math.atan2(R.dx, R.dz), rx = R.x, rz = R.z;
    const h = room(rx + nx * 8.5, rz + nz * 8.5, 1.9, 9), lp = room(rx + nx * 6 - R.dx * 6, rz + nz * 6 - R.dz * 6, 2, 9), mp = room(h.x + R.dx * 3.6, h.z + R.dz * 3.6, .7, 5);
    // the hut: plank walls, a tin roof with a stovepipe, a lit slot of a window, a bench
    const P = { id: 'post' + i, x: rx, z: rz, y: g(rx, rz), ry, hut: h, n: [nx, nz], d: [R.dx, R.dz] }, W = (w, hh, d, u, v, yy, c, r = 0) => box(w, hh, d, h.x + R.dx * u + nx * v, h.y + yy, h.z + R.dz * u + nz * v, c, ry + r);
    W(.14, 2.5, 3.2, 0, 1.3, 1.1, C.wood); W(2.6, 2.5, .14, 1.6, 0, 1.1, C.wood); W(2.6, 2.5, .14, -1.6, 0, 1.1, C.wood); W(3.3, .12, 4, 0, 0, 2.45, C.plate); W(3.5, .1, .2, -1.95, 0, 2.4, C.brass); W(.5, .45, 2, 0, .9, .25, C.wood); cyl(.1, .1, 1.3, h.x + nx * 1, h.y + 3, h.z + nz * 1, C.dark, 6);
    box(1, .22, .05, h.x + nx * 1.21, h.y + 1.75, h.z + nz * 1.21, glow(C.warm), ry + Math.PI / 2); addHalo(h.x, h.y + 2, h.z, 1.2, HALO.warm, { pool: 3, day: .10 }); P.bench = { x: h.x + nx * .9, z: h.z + nz * .9, yaw: Math.atan2(-nx, -nz) };
    solid(h.x - 1.7, h.x + 1.7, h.z - 1.7, h.z + 1.7, h.y + 2.5);
    // the bar: two posts, and a striped pole that stands up until they shut the road
    for (const q of [-2.6, 2.6]) { const px = rx + nx * q, pz = rz + nz * q; box(.3, 1.3, .3, px, g(px, pz) + .5, pz, C.dark, ry); }
    const arm = new TransformNode('wbarN', scene), bar = CreateBox('wbar', { width: 5, height: .14, depth: .14 }, scene); bar.material = mat(C.red); bar.parent = arm; bar.position.x = 2.5; bar.isPickable = false; arm.position.set(rx + nx * 2.6, P.y + 1.05, rz + nz * 2.6); P.bar = arm; P.barYaw = Math.atan2(nz, -nx); P.shut = 0;   // (swings on its post)
    P.lift = lift(lp.x, lp.z, P.id, 1.7); P.mast = mast(mp.x, mp.z, 7.5, P.id);
    // the round door in the ground beside it: bars, light under them, and something passing
    const q = room(lp.x + R.dx * -4.6, lp.z + R.dz * -4.6, 1, 6); P.grate = grate(q.x, q.z); return P; });
  function grate(x, z) { const y = g(x, z) + .04, l = CreateCylinder('wgl', { diameter: 1.5, height: .02, tessellation: 16 }, scene); l.position.set(x, y, z); l.material = glow('#ffb060'); keep(l); ring(1.62, .16, x, y + .02, z, C.plate, 16); for (let i = -2; i <= 2; i++) box(Math.sqrt(.56 - (i * .26) ** 2) * 2, .07, .09, x, y + .05, z + i * .26, C.dark);
    const feet = [0, 1].map(() => { const f = CreateBox('wgf', { width: .24, height: .01, depth: .11 }, scene); f.material = glow('#2a1408'); f.isPickable = false; f.position.set(x, y + .018, z); return f; }); addHalo(x, y + .2, z, .9, HALO.warm, { pool: 2.4, day: .10 }); return { x, y, z, feet, t: Math.random() * 9 }; }
  const grates = posts.map(p => p.grate); for (const [x, z] of [[GATE[0] * T + 14, GATE[1] * T + 6.5], [KEEP[0] * T - 9, KEEP[1] * T + 20], [EMBER[0] * T - 6, EMBER[1] * T - 9]]) { const p = room(x, z, 1, 10); grates.push(grate(p.x, p.z)); }

  // ---- THE LOCKS: three rings leaning in round the Signal that never close, posts and chain, and the stone worn pale at the height of a hand
  const locks = LOCKS.map(([tx, tz], i) => { const x = tx * T, z = tz * T, y = g(x, z); [[9.4, .2, .3], [8.2, -.26, 2.4], [7, .34, 4.4]].forEach(([d, lean, a], k) => { const s = 1 / Math.cos(lean); ring(d * s, .42 - k * .05, x, y + 2.3 + k * .85, z, k === 1 ? C.brass : C.plate, tier.phone ? 22 : 34, lean, a, 0, .80); });
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + .39, px = x + Math.sin(a) * 6.3, pz = z + Math.cos(a) * 6.3, py = g(px, pz), b = k === 7; cyl(.19, .26, 1.5, px, py + .55, pz, C.stone, 6); cyl(.215, .235, .34, px, py + .62, pz, C.worn, 6); if (b) continue;
      const a2 = a + Math.PI / 4, qx = x + Math.sin(a2) * 6.3, qz = z + Math.cos(a2) * 6.3, qy = g(qx, qz); for (let j = 1; j < 6; j++) { const t = j / 6, sag = Math.sin(t * Math.PI) * .32; box(.1, .1, Math.hypot(qx - px, qz - pz) / 6.4, px + (qx - px) * t, py + (qy - py) * t + 1.05 - sag, pz + (qz - pz) * t, C.dark, Math.atan2(qx - px, qz - pz), (j - 3) * .1); } }
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + .5, px = x + Math.sin(a) * 4.7, pz = z + Math.cos(a) * 4.7; cyl(.16, .3, 2.6, px, g(px, pz) + 1.1, pz, C.plate, 6); }
    const p = room(x + 9, z + 7, 2, 12); return { i, x, z, y, lift: lift(p.x, p.z, 'lock' + i, 1.5) }; });

  // ---- the two keeps get their lifts, the city gate its own
  const keepLift = lift(KEEP[0] * T, KEEP[1] * T, 'keep', 4.2), emberLift = (p => lift(p.x, p.z, 'ember', 2))(room(EMBER[0] * T - 3, EMBER[1] * T + 3, 2.1, 12)), gateLift = (p => lift(p.x, p.z, 'gate', 1.7))(room(GATE[0] * T - 7, GATE[1] * T + 9, 2, 12));
  // the Ember Wall: a walk inside the ring to stand on, the ropes of the drill square, and supper. (Miro sends the order up every day. Nobody has asked him about the number)
  { const x = EMBER[0] * T, z = EMBER[1] * T, p = room(x + 1, z - 7, 1.4, 8); for (const k of [-1.1, 1.1]) box(.12, .9, .9, p.x + k, p.y + .4, p.z, C.wood); box(3, .1, 1.1, p.x, p.y + .9, p.z, C.wood); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) cyl(.13, .09, .5 + (i * 7 + j * 3) % 4 * .12, p.x - 1.1 + i * .55, p.y + 1.2, p.z - .25 + j * .5, C.worn, 7);
    cyl(.55, .45, .8, p.x + 2.3, p.y + .5, p.z, C.dark, 10); solid(p.x - 1.5, p.x + 1.5, p.z - .6, p.z + .6, p.y + .95); world.soup = { x: p.x, y: p.y, z: p.z }; }

  // ---- THE RIM: what the island is
  const rim = buildRim(scene, world, tier), low = buildLow();
  function buildLow() { list = under; const x = LOW.x + 20, z = LOW.z, win = (bricked) => { const t = new DynamicTexture('lowWin' + bricked, { width: 256, height: 128 }, scene, true), q = t.getContext(); q.fillStyle = '#14151a'; q.fillRect(0, 0, 256, 128);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 16; i++) { const px = i * 16 + 4, py = r * 32 + 7, h = ((i * 7 + r * 13) * 37 % 11) / 11; if (bricked) { q.fillStyle = '#3a3532'; q.fillRect(px, py, 8, 18); q.fillStyle = '#211e1d'; for (let b = 0; b < 4; b++) q.fillRect(px, py + b * 5, 8, 1); if (h > .9) { q.fillStyle = '#ff9a50'; q.fillRect(px + 3, py + 8, 1, 3); } continue; }
        q.fillStyle = h < .16 ? '#2b2520' : h < .6 ? '#ffb65e' : h < .85 ? '#ffd79a' : '#ff8a46'; q.fillRect(px, py, 8, 18); q.fillStyle = '#14151a'; q.fillRect(px + 3.5, py, 1, 18); if (h > .3 && h < .42) { q.fillStyle = '#3a2412'; q.fillRect(px + 1, py + 7, 4, 11); } } t.update(); const m = new StandardMaterial('lowWinM' + bricked, scene); m.emissiveTexture = t; m.disableLighting = true; t.wrapU = 1; return m; };
    const lit = win(false), shut = win(true), face = (w, h, px, py, pz, m, ry, u) => { const f = CreatePlane('lowF', { width: w, height: h }, scene), uv = f.getVerticesData('uv'); for (let i = 0; i < uv.length; i += 2) uv[i] *= u; f.setVerticesData('uv', uv); f.position.set(px, py, pz); f.rotation.y = ry; f.material = m; return keep(f); };
    // five floors, each smaller than the one above, hung on chains from the rock. Seen from outside: windows, windows, windows
    for (let k = 0; k < 5; k++) { const w = 96 - k * 15, d = 34 - k * 4, h = 9.4, y = -21 - k * 11.4, hall = k === 2 ? 22 : 0; if (!hall) box(d, h, w, x, y, z, '#22232a'); box(d + 2.4, 1.1, w + 2.4, x, y - h / 2 - .5, z, C.plate); box(d + 1.4, .5, w + 1.4, x, y + h / 2 + .2, z, C.brass); const m = k === 4 ? shut : lit;
      if (hall) { const s = (w - hall) / 2; for (const q of [-1, 1]) box(d, h, s, x, y, z + q * (hall / 2 + s / 2), '#22232a'); box(1, h, hall, x + d / 2, y, z, '#22232a'); }
      if (hall) { const s = (w - hall) / 2; face(s, h - 1, x - d / 2 - .05, y, z - hall / 2 - s / 2, m, Math.PI / 2, s / 26); face(s, h - 1, x - d / 2 - .05, y, z + hall / 2 + s / 2, m, Math.PI / 2, s / 26); } else face(w, h - 1, x - d / 2 - .05, y, z, m, Math.PI / 2, w / 26);
      face(d, h - 1, x, y, z - w / 2 - .05, m, 0, d / 26); face(d, h - 1, x, y, z + w / 2 + .05, m, Math.PI, d / 26); for (let i = -3; i <= 3; i++) box(1, h + 1, 1, x - d / 2 - .2, y, z + i * w / 6.4, C.dark); }
    // six towers hanging down, an ember at the tip of each
    for (const [dx, dz, r, h] of [[-12, -46, 4.4, 58], [-12, 46, 4.4, 62], [2, -30, 3.6, 74], [2, 30, 3.6, 70], [-14, -19, 3, 50], [-14, 19, 3, 54]]) { const px = x + dx, pz = z + dz, y0 = -15; cyl(r, r * .82, h * .72, px, y0 - h * .36, pz, '#2a2b32', 8); cyl(r * .82, .1, h * .28, px, y0 - h * .86, pz, C.dark, 8); for (let k = 1; k < 4; k++) ring(r * 2.06, .35, px, y0 - h * .18 * k, pz, C.brass, 8); for (let k = 0; k < 5; k++) for (let a = 0; a < 3; a++) box(.5, 1.2, .2, px - Math.cos(a - 1) * r * .97, y0 - 5 - k * h * .13, pz + Math.sin(a - 1) * r * .97, glow(C.warm), -Math.PI / 2 - (a - 1)); cyl(.3, .05, 2, px, y0 - h - 1, pz, glow(C.ember), 6); addHalo(px, y0 - h - 1, pz, 3.4, HALO.ember, { day: .5 }); }
    for (let i = -4; i <= 4; i++) { cyl(.22, .22, 14, x - 15, -11, z + i * 10.6, C.dark, 5); }                                         // the chains it hangs from
    // the ledge: where the boats tie up. You can land here
    const E = TERRACE, ex = (E.x0 + E.x1) / 2, ew = E.x1 - E.x0; box(ew, 1.2, 30, ex, E.y - .6, z, C.stone); box(ew + .8, .5, 30.8, ex, E.y - 1.4, z, C.plate); box(.3, .9, 30, E.x0 + .2, E.y + .45, z, C.plate); for (const s of [-1, 1]) { box(ew, .9, .3, ex, E.y + .45, z + s * 14.9, C.plate); for (let i = 0; i < 3; i++) { box(.25, 2.6, .25, E.x0 + 3 + i * 8, E.y + 1.3, z + s * 14.2, C.dark); box(.4, .5, .4, E.x0 + 3 + i * 8, E.y + 2.7, z + s * 14.2, glow(C.warm)); addHalo(E.x0 + 3 + i * 8, E.y + 2.7, z + s * 14.2, 1.5, HALO.warm, { day: .4 }); } }
    box(6, 1, 10, E.x1 + 2.6, E.y - .5, z, C.stone);
    // THE WELL, seen through its arch: a round hall, four rings of floor with a bed behind every rail, and the lifts going up and down the middle
    const wx = E.x1 + 15, wy = E.y; cyl(12, 12, .6, wx, wy - .35, z, '#57534c', 24); for (let k = 1; k < 2; k++) { ring(21, .7, wx, wy + k * 3.4, z, C.plate, 26); ring(19.6, .18, wx, wy + k * 3.4 + 1, z, C.brass, 26); }
    for (let i = 0; i < 14; i++) { const a = .55 + i / 13 * 2.05, px = wx + Math.sin(a) * 11.6, pz = z + Math.cos(a) * 11.6; if (Math.sin(a) < .1) continue; for (let k = 0; k < 2; k++) { box(1.7, .3, .8, px, wy + k * 3.4 + .55, pz, '#4b3a30', a + Math.PI / 2); box(1.9, 2.6, .2, px + Math.sin(a) * .7, wy + k * 3.4 + 1.3, pz + Math.cos(a) * .7, '#2a2522', a); } addHalo(px, wy + 2.4 + (i % 2) * 3.4, pz, 1, HALO.warm, { day: .5 }); }
    for (const s of [-1, 1]) { box(1.4, 7.4, 1.4, E.x1 + 3.4, wy + 3.2, z + s * 11, C.dark); } box(1.6, 1.2, 23, E.x1 + 3.4, wy + 7.2, z, C.brass); cyl(.3, .3, 30, wx, wy + 12, z, C.dark, 6);
    solid(E.x0, E.x0 + .4, E.z0, E.z1, E.y + .9, { bot: E.y - 2 }); solid(E.x0, E.x1, E.z0, E.z0 + .3, E.y + .9, { bot: E.y - 2 }); solid(E.x0, E.x1, E.z1 - .3, E.z1, E.y + .9, { bot: E.y - 2 });
    const up = lift(E.x0 + 5, z + 9, 'low', 1.7, E.y); list = still; return { up, hall: { x: wx, y: wy, z } }; }
  for (const L of lifts) { L.plate.metadata = { lift: L }; }

  const nearStuff = weld(still, { cell: 86, cast: world.cast }); for (const m of nearStuff) { m.freezeWorldMatrix(); m.name = 'watchBase'; } const underStuff = weld(under, { cell: 400 }); for (const m of underStuff) { m.freezeWorldMatrix(); m.name = 'lowKeep'; m.farSee = true; m.isPickable = true; }
  underStuff.push(rim.rock, rim.falls); const pods = [0, 1].map(i => { const b = CreateBox('lowPod', { width: 2.4, height: 3, depth: 2.4 }, scene); b.material = mat(C.brass); b.isPickable = false; underStuff.push(b); return b; });   // the chain lifts on the outside
  let t = 0, out = null;
  return { lifts, masts, posts, locks, keepLift, emberLift, gateLift, grates, low, rim, lampOff, lampOn, lampCall, room, roadAt, under: underStuff,
    update(dt, mood) { t += dt; const c = scene.activeCamera.globalPosition, night = Math.max(0, Math.min(1, (1 - (mood?.amb ?? 1)) * 1.9));
      const o = c.y < -4 || c.x < EDGE.min + 14 || c.x > EDGE.max - 14 || c.z < EDGE.min + 14 || c.z > EDGE.max - 14; if (o !== out) { out = o; for (const m of underStuff) m.setEnabled(o); }
      if (o) { rim.update(t, mood); pods.forEach((p, i) => p.position.set(LOW.x - 1.5, -18 - 24 * (.5 + .5 * Math.sin(t * .16 + i * 3.14)), LOW.z + (i ? 24 : -24))); } rim.sky(t, mood);
      for (const L of lifts) { const on = Math.hypot(L.x - c.x, L.z - c.z) < 60; if (L.plate.isEnabled() !== on) L.plate.setEnabled(on); if (Math.abs(L.want - L.k) > .001) { L.k += Math.sign(L.want - L.k) * Math.min(Math.abs(L.want - L.k), dt / 2.6); } const y = L.y + .08 - (1 - L.k) * 4; if (L.plate.position.y !== y) L.plate.position.y = y; }
      for (const m of masts) { const on = Math.hypot(m.x - c.x, m.z - c.z) < (m.lit > 0 ? 400 : 120); if (m.lamp.isEnabled() !== on) m.lamp.setEnabled(on); const w = m.out > 0 ? lampOff : m.lit > 0 ? lampCall : night > .25 || m.lit < 0 ? lampOn : lampOff; if (m.lamp.material !== w) m.lamp.material = w; }
      for (const p of posts) { const on = Math.hypot(p.x - c.x, p.z - c.z) < 80; if (p.bar.isEnabled() !== on) p.bar.setEnabled(on); if (!on) continue; const k = p.shut, a = (1 - k) * 1.35; p.barK = (p.barK ?? 0) + (a - (p.barK ?? 1.35)) * Math.min(1, dt * 3); p.bar.rotation.set(0, p.barYaw, p.barK); }
      // feet under the bars: two of them, always going the same way
      for (const q of grates) { if (Math.hypot(q.x - c.x, q.z - c.z) > 30) { if (q.on !== false) { q.on = false; for (const f of q.feet) f.setEnabled(false); } continue; } q.on = true; q.t += dt; q.feet.forEach((f, i) => { const s = (q.t * .55 + i * .22) % 1.6, on = s < 1; f.setEnabled(on); if (on) f.position.set(q.x - .7 + s * 1.4, q.y + .018, q.z + (i ? .14 : -.14)); }); } } };
}

// THE EDGE OF THE WORLD: bare rock hanging under the island, the sea running over the side, and cloud a long way down
Effect.ShadersStore.fallsVertexShader = `precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 world,viewProjection;uniform float time;varying vec2 q;varying vec3 w;void main(){vec3 p=position;vec4 P=world*vec4(p,1.);w=P.xyz;q=uv;gl_Position=viewProjection*P;}`;
Effect.ShadersStore.fallsFragmentShader = `precision highp float;varying vec2 q;varying vec3 w;uniform sampler2D nz;uniform float time,lum;uniform vec3 eye,haze;
void main(){float a=q.x,d=q.y;float s=texture2D(nz,vec2(a*.021,.3)).r*.6+texture2D(nz,vec2(a*.063,.7)).r*.4;float body=smoothstep(.44+d*.14,.56+d*.10,s);                     // where it falls, and where the rim is dry
 float r=texture2D(nz,vec2(a*.16,d*.34-time*.16)).r*.6+texture2D(nz,vec2(a*.43+.5,d*.60-time*.27)).r*.4;float str=smoothstep(.40,.62,r);float al=body*(1.-smoothstep(.45,1.,d))*(.42+.5*str)*smoothstep(0.,.02,d+.02);
 vec3 c=mix(vec3(.42,.58,.64),vec3(.96,.98,.97),str*.8+.2*(1.-d))*lum;c=mix(c,haze,smoothstep(60.,260.,distance(w,eye))*.6);if(al<.03)discard;gl_FragColor=vec4(c,al);}`;
Effect.ShadersStore.cloudSeaVertexShader = `precision highp float;attribute vec3 position;uniform mat4 world,viewProjection;varying vec3 w;void main(){vec4 P=world*vec4(position,1.);w=P.xyz;gl_Position=viewProjection*P;}`;
Effect.ShadersStore.cloudSeaFragmentShader = `precision highp float;varying vec3 w;uniform sampler2D nz;uniform float time;uniform vec3 eye,haze,lit,shade;
void main(){vec2 p=w.xz;float d=distance(w.xz,eye.xz);float a=texture2D(nz,p*.00022+time*.0004).r,b=texture2D(nz,p*.00071-time*.0007+a*.2).g,c=texture2D(nz,p*.0023+b*.15).r;float h=a*.5+b*.34+c*.16;
 vec3 o=mix(shade,lit,smoothstep(.34,.64,h));o=mix(o,lit*1.06,smoothstep(.60,.66,h)*.5);o=mix(o,haze,smoothstep(260.,900.,d));gl_FragColor=vec4(o,1.);}`;
function buildRim(scene, world, tier) {
  const A = EDGE.min, B = EDGE.max, N = tier.phone ? 22 : 40, side = [], S = B - A;      // once round the square, starting in the north-west, and which way is out
  for (let i = 0; i < N; i++) side.push([A + S * i / N, A, 0, -1]); for (let i = 0; i < N; i++) side.push([B, A + S * i / N, 1, 0]); for (let i = 0; i < N; i++) side.push([B - S * i / N, B, 0, 1]); for (let i = 0; i < N; i++) side.push([A, B - S * i / N, -1, 0]);
  const n = side.length, mx = (A + B) / 2, pos = [], idx = [], rows = [[-.9, -5], [-.8, -19], [5, -21], [26, -23], [70, -48], [150, -96], [260, -150]];
  rows.forEach(([inn, y], r) => side.forEach(([x, z, ox, oz], i) => { const at = Math.hypot(x - LOW.x, z - LOW.z), nook = ox < 0 ? Math.max(0, 1 - Math.pow(at / 82, 4)) : 0, lump = (vnoise(x * .06 + r * 7, z * .06) - .5) * (r ? 5 + r * 4 : 0), k = Math.min(.985, (inn + lump * .7 + nook * (r > 1 ? 62 : 0)) / (S / 2));
    pos.push(x + (mx - x) * k, r === 0 ? Math.min(-3.5, heightM(x, z) - .2) : y + lump * (nook ? .2 : 1) * .8 + nook * (r > 2 ? 9 + r * 0 : r > 1 ? 4 : 0), z + (mx - z) * k); }));
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); } const tip = pos.length / 3; pos.push(mx, -178, mx); for (let i = 0; i < n; i++) idx.push((rows.length - 1) * n + i, (rows.length - 1) * n + (i + 1) % n, tip);
  const rock = new Mesh('underRock', scene), v = new VertexData(), nor = []; VertexData.ComputeNormals(pos, idx, nor); v.positions = pos; v.indices = idx; v.normals = nor; v.applyToMesh(rock); rock.material = painterly(scene, 'underRock', hex('#77736e'), { ink: 0, real: .5, floor: .30, rock: stone(.12, '1.', 0) + stone(.5, '(1.-smoothstep(20.,90.,pD))*.8', 0) }); rock.material.backFaceCulling = false; rock.isPickable = false; rock.farSee = true; rock.freezeWorldMatrix();
  const fp = [], fu = [], fi = []; let run = 0; side.forEach(([x, z, ox, oz], i) => { [[-1.2, 0], [1.6, 2.2], [3.4, 13], [5, 46]].forEach(([o, dn], k) => { fp.push(x + ox * (o + 1), WATER + .02 - dn, z + oz * (o + 1)); fu.push(run, [0, .05, .3, 1][k]); }); run += S / N; }); side.slice(0, 1).forEach(([x, z, ox, oz]) => [[-1.2, 0], [1.6, 2.2], [3.4, 13], [5, 46]].forEach(([o, dn], k) => { fp.push(x - o - 1, WATER + .02 - dn, z); fu.push(run, [0, .05, .3, 1][k]); }));
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k, b = a + 4, x = side[i][0], z = side[i][1]; if (side[i][2] < 0 && Math.abs(z - LOW.z) < 58) continue; fi.push(a, b, a + 1, b, b + 1, a + 1); }   // (no water in front of the Low Keep)
  const falls = new Mesh('rimFalls', scene), w = new VertexData(); w.positions = fp; w.uvs = fu; w.indices = fi; w.applyToMesh(falls); const fm = new ShaderMaterial('falls', scene, { vertex: 'falls', fragment: 'falls' }, { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 'time', 'lum', 'eye', 'haze'], samplers: ['nz'], needAlphaBlending: true }); fm.setTexture('nz', noise(scene)); fm.backFaceCulling = false; fm.disableDepthWrite = true; falls.material = fm; falls.isPickable = false; falls.farSee = true; falls.freezeWorldMatrix();
  const sea = CreateGround('cloudSea', { width: 4200, height: 4200 }, scene); sea.position.set(mx, CLOUD, mx); const cm = new ShaderMaterial('cloudSea', scene, { vertex: 'cloudSea', fragment: 'cloudSea' }, { attributes: ['position'], uniforms: ['world', 'viewProjection', 'time', 'eye', 'haze', 'lit', 'shade'], samplers: ['nz'] }); cm.setTexture('nz', noise(scene)); sea.material = cm; sea.isPickable = false; sea.farSee = true; sea.freezeWorldMatrix(); const lit = new Color3(), shade = new Color3();
  return { rock, falls, sea, update(t, mood) { const a = mood ? 1 - (mood.stars || 0) * .68 : 1; fm.setFloat('time', t % 1000); fm.setFloat('lum', a); fm.setVector3('eye', scene.activeCamera.globalPosition); fm.setColor3('haze', scene.fogColor); },
    sky(t, mood) { if (mood) { lit.set(mood.cloudLit[0] * .92, mood.cloudLit[1] * .92, mood.cloudLit[2] * .92); shade.set(mood.cloudShade[0], mood.cloudShade[1], mood.cloudShade[2]); } cm.setColor3('lit', lit); cm.setColor3('shade', shade); cm.setFloat('time', t % 5000); cm.setVector3('eye', scene.activeCamera.globalPosition); cm.setColor3('haze', scene.fogColor); } };
}
