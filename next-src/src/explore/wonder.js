// WONDER (0.45): the myth in the science fiction. None of it is explained.
//   SILVER FIELDS  tall pale plume grass in great drifts, rolling in the wind, parting round you
//   LEAVES         red leaves turning in the air around the twisted grove; a few gold motes of seed elsewhere
//   THE OLD RING   a broken ring the size of a village, standing beyond the western hills
//   STONES         rock that forgot to fall, turning slowly over the grove and Relay Hill
//   DRIFTERS       three great sky creatures, wider than a house, circling the island
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { painterly } from '../style/painterly.js';
import { WIND } from '../world/wind.js';
import { CAPS } from '../style/caps.js';
import { T, EXW, X0, heightM, roadD, polyD, RIVER, CITY, rectD, inRect, FARM, SOLAR, BEACONS, SCARS } from './land.js';

const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) ^ 1274126177; h = (h ^ (h >>> 13)) * 1103515245; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const FIELDS = [[103, 62, 11], [52, 40, 12], [98, 118, 12], [126, 40, 8], [60, 62, 9], [40, 104, 10]];   // tiles: x, y, radius
const inField = (tx, ty) => { let best = 0; for (const [x, y, r] of FIELDS) { const wob = 1 + .25 * Math.sin(tx * .9 + ty * .4) * Math.sin(ty * .7 - tx * .3); best = Math.max(best, 1 - Math.hypot(tx - x, ty - y) / (r * wob)); } return best; };
const open = (tx, ty) => tx > 2 && ty > 2 && tx < EXW - 2 && ty < EXW - 2 && roadD(tx, ty) > 2 && polyD(tx, ty, RIVER) > 4.5 && rectD(tx, ty, CITY) > 2 && !inRect(tx, ty, FARM, 1) && !inRect(tx, ty, SOLAR, 1);

function tuft() {   // five stems, each ending in a soft feathered plume
  const P = [], C = [], I = [], N = [];
  const tri = (a, b, c, ca, cb, cc) => { const o = P.length / 3; P.push(...a, ...b, ...c); C.push(...ca, 1, ...cb, 1, ...cc, 1); for (let k = 0; k < 3; k++) N.push(0, 1, 0); I.push(o, o + 1, o + 2); };
  const root = [.34, .40, .34], stem = [.58, .60, .50], head = [1.0, .97, .90], tip = [1.12, 1.08, 1.0];
  for (let b = 0; b < 7; b++) {
    const a = b * 1.31 + .4, r = .04 + (b % 3) * .1, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .46 + (b * 29 % 7) / 7 * .3, lx = Math.cos(a) * .14, lz = Math.sin(a) * .14, px = -Math.sin(a), pz = Math.cos(a);
    const top = [x + lx, h, z + lz];
    tri([x - px * .011, 0, z - pz * .011], [x + px * .011, 0, z + pz * .011], top, root, root, stem);
    // the plume: a slim nodding spindle with two loose wisps
    const nod = [top[0] + lx * .8, h + .17, top[2] + lz * .8], w = .026, mid = [top[0] + lx * .3, h + .085, top[2] + lz * .3];
    tri([top[0], h - .04, top[2]], [mid[0] + px * w, mid[1], mid[2] + pz * w], nod, stem, head, tip);
    tri([top[0], h - .04, top[2]], nod, [mid[0] - px * w, mid[1], mid[2] - pz * w], stem, tip, head);
    for (const k of [-1, 1]) tri(top, [mid[0] + px * w * .5 * k, mid[1], mid[2] + pz * w * .5 * k], [mid[0] + lx * .5 + px * .055 * k, mid[1] + .015, mid[2] + lz * .5 + pz * .055 * k], stem, head, tip);
  }
  const v = new VertexData(); v.positions = P; v.colors = C; v.indices = I; v.normals = N; return v;
}

// 0.49 how thick the silver (tall) grass is at a world point, 0..1 (world/limbs.js uses it: the hero's hand brushes it)
export function tallGrass(x, z) { const tx = x / T, ty = z / T; return open(tx, ty) ? Math.min(1, inField(tx, ty) * 2.2) : 0; }
export function buildWonder(scene, tier, world) {
  let time = 0; const gP = new Vector3(0, -999, 0), gH = new Vector3(0, -999, 0);   // (0.49 gH: the hero's brushing hand, world/limbs.js)
  if (world) { world.tallGrass = tallGrass; world.brush = p => p ? gH.copyFrom(p) : gH.set(0, -999, 0); }
  // ---- SILVER FIELDS ----
  const R = tier.name === 'HIGH' ? 48 : tier.name === 'MID' ? 34 : 22, SP = tier.name === 'HIGH' ? .85 : tier.name === 'MID' ? 1.05 : 1.65;   // (0.46: a phone lays them a little sparser)
  const grass = new Mesh('silver', scene); tuft().applyToMesh(grass);
  const mat = painterly(scene, 'silver', null, { stroke: .06, real: .4, ink: 0, floor: .7 }); mat.backFaceCulling = false;
  mat.AddUniform('sTime', 'float', 0); mat.AddUniform('sPlayer', 'vec3', gP); mat.AddUniform('sHand', 'vec3', gH); const sW = new Vector3(1, .5, 0); mat.AddUniform('sWind', 'vec3', sW);
  mat.Vertex_After_WorldPosComputed(`
    float sh=clamp(position.y,0.,1.2); float wave=pow(.5+.5*sin(dot(worldPos.xz,sWind.xz)*.19-sTime*1.5),2.)*(.5+.6*sWind.y);   // (0.50 one wind)
    worldPos.xz+=(sWind.xz*wave*.36+vec2(sin(sTime*1.6+worldPos.x*.5+worldPos.z*.3)*.07,cos(sTime*1.3+worldPos.z*.5)*.05))*sh*sh; worldPos.y-=wave*.1*sh;
    vec2 sd=worldPos.xz-sPlayer.xz; float sl=length(sd)+.001, sk=(1.-smoothstep(.4,2.0,sl))*sh*step(abs(worldPos.y-sPlayer.y),3.);
    worldPos.xz+=sd/sl*sk*.7; worldPos.y-=sk*.25;
    vec3 hd=worldPos.xyz-sHand; float hl=length(hd.xz)+.001, hk=(1.-smoothstep(.05,.42,hl))*smoothstep(.25,.9,sh)*step(abs(hd.y),.45);
    worldPos.xz+=hd.xz/hl*hk*.16; worldPos.y-=hk*.12;`);   // 0.49 the plumes bend away under his hand as it brushes them
  mat.onBindObservable.add(() => { mat.getEffect()?.setFloat('sTime', WIND.t); sW.set(WIND.dir.x, WIND.k, WIND.dir.z); });
  grass.material = mat; grass.isPickable = false; grass.receiveShadows = true; grass.alwaysSelectAsActiveMesh = true; grass.hasVertexAlpha = false;
  const max = Math.ceil(Math.PI * R * R / (SP * SP)) + 16, mats = new Float32Array(max * 16), cols = new Float32Array(max * 4);
  grass.thinInstanceSetBuffer('matrix', mats, 16, false); grass.thinInstanceSetBuffer('color', cols, 4, false);
  const m = new Matrix(), q = new Quaternion(), sc = new Vector3(), tr = new Vector3(); let cx = 1e9, cz = 1e9;
  function lay(px, pz) {
    cx = px; cz = pz; let n = 0;
    for (let i = Math.floor((px - R) / SP); i <= (px + R) / SP; i++) for (let j = Math.floor((pz - R) / SP); j <= (pz + R) / SP; j++) {
      const r1 = hash(i, j), r2 = hash(j, i + 3), x = (i + r1) * SP, z = (j + r2) * SP, d = Math.hypot(x - px, z - pz); if (d > R) continue;
      const tx = x / T, ty = z / T, f = inField(tx, ty); if (f <= 0 || !open(tx, ty) || hash(i + 9, j) > .25 + f * 2 || SCARS.some(s => Math.hypot(x - s.x, z - s.z) < s.r * 1.3)) continue;
      if (CAPS.shed && hash(i + 5, j - 2) < .45) continue;   // (0.50 a hot, slow phone: fewer plumes)
      const s = (.7 + hash(i - 4, j + 8) * .6) * Math.min(1, (R - d) / (R * .25)) * Math.min(1, .45 + f * 2);
      Quaternion.FromEulerAnglesToRef(0, r1 * 6.28, 0, q); sc.set(s, s * (.85 + r2 * .35), s); tr.set(x, heightM(x, z) - .04, z); Matrix.ComposeToRef(sc, q, tr, m); m.copyToArray(mats, n * 16);
      const v = .86 + hash(i, j + 5) * .26, warm = hash(i + 1, j + 1) < .18; cols[n * 4] = .74 * v; cols[n * 4 + 1] = (warm ? .62 : .72) * v; cols[n * 4 + 2] = (warm ? .50 : .72) * v; cols[n * 4 + 3] = 1;
      if (++n >= max) break;
    }
    grass.thinInstanceBufferUpdated('matrix'); grass.thinInstanceBufferUpdated('color'); grass.thinInstanceCount = n; grass.setEnabled(n > 0);
  }

  // ---- things in the air, coloured INTO the sky: flat paint mixed with the haze, so they read as huge and far ----
  const skyPaint = [];
  const air = (name, hex, haze) => { const s = new StandardMaterial(name, scene); s.disableLighting = true; s.fogEnabled = false; s.backFaceCulling = false; skyPaint.push({ s, c: Color3.FromHexString(hex), haze }); return s; };
  const mesh = (name, P, I, material) => { const M = new Mesh(name, scene), v = new VertexData(); v.positions = P; v.indices = I; v.applyToMesh(M, true); M.material = material; M.isPickable = false; return M; };

  // THE OLD RING: an arc of great blocks, broken, with a thread of Signal light round its inner edge
  {
    const P = [], I = [], P2 = [], I2 = [], P3 = [], I3 = [], Rr = 92, seg = 46;
    const box = (P, I, a0, a1, r0, r1, z0, z1) => { const o = P.length / 3; for (const [a, r, z] of [[a0, r0, z0], [a1, r0, z0], [a1, r1, z0], [a0, r1, z0], [a0, r0, z1], [a1, r0, z1], [a1, r1, z1], [a0, r1, z1]]) P.push(Math.cos(a) * r, Math.sin(a) * r, z);
      for (const f of [[0, 2, 1, 0, 3, 2], [4, 5, 6, 4, 6, 7], [0, 1, 5, 0, 5, 4], [3, 7, 6, 3, 6, 2], [1, 2, 6, 1, 6, 5], [0, 4, 7, 0, 7, 3]]) for (const k of f) I.push(o + k); };
    for (let i = 0; i < seg; i++) { if ([9, 10, 11, 27, 41].includes(i)) continue; const a0 = i / seg * 6.2832, a1 = a0 + 6.2832 / seg * .93, t = 1 + .22 * hash(i, 3);
      box(P, I, a0, a1, Rr - 7 * t, Rr + 5 * t, -5 * t, 5 * t); box(P2, I2, a0, a1, Rr - 2, Rr + 1, -6.4 * t, -5.2 * t); box(P3, I3, a0 + .01, a1 - .01, Rr - 8.6 * t, Rr - 7.4 * t, -1.2, 1.2); }
    for (let i = 0; i < 9; i++) { const a = 9.3 / seg * 6.2832 + i * .045, r = Rr + (hash(i, 1) - .5) * 26, s = 1.2 + hash(i, 2) * 3; box(P, I, a, a + s / r, r, r + s, -s, s); }   // pieces still falling from the break
    for (const [p, ix, mm, nm] of [[P, I, air('ringStone', '#3b4a5c', .48), 'ring'], [P2, I2, air('ringFace', '#8e98a2', .5), 'ringface'], [P3, I3, air('ringLight', '#6ff2de', .18), 'ringlight']]) {
      const M = mesh(nm, p, ix, mm); M.position.set(X0 * T - 70, 46, EXW * T * .42); M.rotation.set(0, Math.PI / 2 - .35, .12); M.alwaysSelectAsActiveMesh = false; }
  }

  // STONES that hang in the air
  const stones = [];
  {
    const rockM = painterly(scene, 'skyrock', Color3.FromHexString('#77726c'), { stroke: .35, ink: .8 }), glowM = air('skyrune', '#6ff2de', .1);
    const shape = seed => { const P = [], I = [], n = 7; for (let j = 0; j <= 5; j++) for (let i = 0; i < n; i++) { const v = j / 5, y = v < .35 ? -1.5 + v * 4.3 : (v - .35) * 1.15, rr = j === 0 ? .03 : j === 5 ? .5 : v < .35 ? v * 2.6 : 1, a = i / n * 6.2832 + j * .4, k = .75 + hash(seed + i, j) * .5; P.push(Math.cos(a) * rr * k, y * (.85 + hash(seed, i + j) * .3), Math.sin(a) * rr * k); }
      for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; I.push(a, b, d, a, d, c); }
      const top = P.length / 3; P.push(0, P[5 * n * 3 + 1] + .15, 0); for (let i = 0; i < n; i++) I.push(5 * n + i, 5 * n + (i + 1) % n, top); return [P, I]; };
    for (const [bi, count, high] of [[1, 9, 22], [0, 5, 16]]) { const b = BEACONS[bi], X = b.x * T, Z = b.y * T, Y = heightM(X, Z);
      for (let i = 0; i < count; i++) { const [P, I] = shape(bi * 31 + i * 7), N = []; VertexData.ComputeNormals(P, I, N);
        const M = mesh('skystone', P, I, rockM); M.setVerticesData(VertexBuffer.NormalKind, N); M.convertToFlatShadedMesh();
        const a = i * 2.4, r = 10 + hash(i, bi) * 26, s = i === 0 ? 6 : 1 + hash(i, bi + 1) * 3; M.scaling.set(s, s * .9, s);
        const rune = mesh('skyrune', [-.5, 0, 0, 0, .09, 0, .5, 0, 0, 0, -.09, 0], [0, 1, 2, 0, 2, 3], glowM); rune.parent = M; rune.position.set(0, -.2, 1.05);
        stones.push({ M, x: X + Math.cos(a) * r, y: Y + high + hash(i + 2, bi) * 14 + (i === 0 ? 8 : 0), z: Z + Math.sin(a) * r, ph: a, spin: (hash(i, 9) - .5) * .12 }); }
    }
  }

  // DRIFTERS: a broad wing that beats slowly, a long tail, a line of light along the belly
  const drifters = [];
  {
    const skin = air('drifter', '#233348', .34), light = air('drifterLight', '#6ff2de', .15), NX = 9, NZ = 5;
    for (const [rad, high, speed, size, ph] of [[170, 66, .030, 1.0, 0], [235, 92, -.019, 1.5, 2.2], [110, 54, .041, .55, 4.1]]) {
      const P = [], I = [], base = [];
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const u = i / (NX - 1) * 2 - 1, v = j / (NZ - 1), span = u * 13, sweep = -Math.pow(Math.abs(u), 1.6) * 5.5, chord = (1 - Math.pow(Math.abs(u), .7)) * 8 + .25;
        base.push([span, (1 - Math.abs(u)) * Math.sin(v * Math.PI) * 1.3, sweep + 3.4 - v * chord, u]); P.push(0, 0, 0); }
      for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; I.push(a, a + 1, a + NX + 1, a, a + NX + 1, a + NX); }
      const o = P.length / 3; P.push(-.35, 0, -3.6, .35, 0, -3.6, 0, 0, -17); I.push(o, o + 1, o + 2);
      const body = mesh('drifter', P, I, skin), line = mesh('drifterline', [-.16, -.2, 3, .16, -.2, 3, .08, -.2, -6, -.08, -.2, -6], [0, 1, 2, 0, 2, 3], light); line.parent = body; body.scaling.setAll(size); body.alwaysSelectAsActiveMesh = true;
      drifters.push({ body, base, P: new Float32Array(P), rad, high, speed, ph, a: ph });
    }
  }

  // ---- LEAVES AND SEEDS round you ----
  const LN = tier.phone ? 90 : 260, leaf = mesh('leaf', [-.09, 0, 0, 0, .012, .05, .09, 0, 0, 0, -.012, -.05], [0, 1, 2, 0, 2, 3], (() => { const s = new StandardMaterial('leafM', scene); s.disableLighting = true; s.emissiveColor = new Color3(1, 1, 1); s.backFaceCulling = false; return s; })());
  const lm = new Float32Array(LN * 16), lc = new Float32Array(LN * 4), leaves = Array.from({ length: LN }, (_, i) => ({ x: (hash(i, 1) - .5) * 44, y: hash(i, 2) * 12, z: (hash(i, 3) - .5) * 44, ph: hash(i, 4) * 6.28, s: .7 + hash(i, 5) * .8 }));
  leaf.thinInstanceSetBuffer('matrix', lm, 16, false); leaf.thinInstanceSetBuffer('color', lc, 4, false); leaf.alwaysSelectAsActiveMesh = true;
  const grove = { x: BEACONS[1].x * T, z: BEACONS[1].y * T }; let red = 0, lastP = null;

  return {
    drifters, stones, again() { cx = 1e9; },
    update(dt, pos, mood) {
      time += dt; gP.copyFrom(pos); if (Math.hypot(pos.x - cx, pos.z - cz) > 7) lay(pos.x, pos.z);
      const fog = scene.fogColor, night = mood ? mood.stars || 0 : 0;
      for (const { s, c, haze } of skyPaint) { const h = haze, d = c === undefined ? 1 : 1 - night * (haze > .3 ? .55 : 0); s.emissiveColor.set(c.r * d * (1 - h) + fog.r * h, c.g * d * (1 - h) + fog.g * h, c.b * d * (1 - h) + fog.b * h); }
      for (const st of stones) { st.M.position.set(st.x, st.y + Math.sin(time * .35 + st.ph) * 1.2, st.z); st.M.rotation.y += st.spin * dt; st.M.rotation.z = Math.sin(time * .2 + st.ph) * .07; }
      for (const d of drifters) {
        d.a += d.speed * dt; const c = EXW * T / 2; d.body.position.set(c + Math.cos(d.a) * d.rad, d.high + Math.sin(time * .21 + d.ph) * 5, c + Math.sin(d.a) * d.rad);
        d.body.rotation.set(0, -d.a + (d.speed > 0 ? 0 : Math.PI), Math.sign(d.speed) * -.14);
        const beat = time * .9 + d.ph; d.base.forEach(([x, y, z, u], i) => { d.P[i * 3] = x; d.P[i * 3 + 1] = y + Math.sin(beat - Math.abs(u) * 1.7) * Math.pow(Math.abs(u), 1.5) * 4.2; d.P[i * 3 + 2] = z; });
        d.P[d.P.length - 2] = Math.sin(beat - 2.4) * 1.6; d.body.updateVerticesData(VertexBuffer.PositionKind, d.P);
      }
      // leaves: red near the grove, pale gold seed elsewhere
      const near = Math.max(0, Math.min(1, (110 - Math.hypot(pos.x - grove.x, pos.z - grove.z)) / 50)); red += (near - red) * Math.min(1, dt * .8);
      const n = Math.round(LN * (.22 + .78 * red)), wx = 1.6 + Math.sin(time * .23) * 1.1, wz = .7, jump = !lastP || Math.hypot(pos.x - lastP.x, pos.z - lastP.z) > 20;
      for (let i = 0; i < n; i++) { const l = leaves[i];
        l.x += (wx + Math.sin(time * 1.7 + l.ph) * .9) * dt; l.z += (wz + Math.cos(time * 1.3 + l.ph * 2) * .8) * dt; l.y -= (.45 + Math.sin(time * 3 + l.ph) * .35) * dt;
        let dx = l.x - (jump ? l.x : pos.x), dz = l.z - (jump ? l.z : pos.z);
        if (jump) { l.x = pos.x + (hash(i, 7) - .5) * 44; l.z = pos.z + (hash(i, 8) - .5) * 44; l.y = pos.y + hash(i, 2) * 12; }
        else { if (dx > 22) l.x -= 44; else if (dx < -22) l.x += 44; if (dz > 22) l.z -= 44; else if (dz < -22) l.z += 44; if (l.y < pos.y - .5 || l.y < heightM(l.x, l.z)) l.y = pos.y + 7 + hash(i, (time * 7) | 0) * 5; }
        const s = l.s * (red > .4 ? 1 : .42); Quaternion.FromEulerAnglesToRef(time * 2 * l.s + l.ph, l.ph + time, time * 1.3 + l.ph, q); sc.set(s, s, s); tr.set(l.x, l.y, l.z); Matrix.ComposeToRef(sc, q, tr, m); m.copyToArray(lm, i * 16);
        const k = 1 - night * .5, mixr = hash(i, 12) < red; lc[i * 4] = (mixr ? .62 + l.s * .2 : .92) * k; lc[i * 4 + 1] = (mixr ? .10 + hash(i, 13) * .2 : .80) * k; lc[i * 4 + 2] = (mixr ? .10 : .45) * k; lc[i * 4 + 3] = 1;
      }
      lastP = { x: pos.x, z: pos.z }; leaf.thinInstanceCount = n; leaf.thinInstanceBufferUpdated('matrix'); leaf.thinInstanceBufferUpdated('color');
    } };
}
