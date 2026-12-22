// DAMAGE (0.70, was the block rubble of 0.59): what a wall, a road or a hillside does when his power hits it.
//
// Three things make a break read as real, and all three are measured facts about broken masonry and soil, not decoration:
//   MANY SMALL, FEW BIG   fragment sizes follow a power law (Grady & Kipp; Turcotte: N(>r) ~ r^-D, D about 2.5). Equal blocks look like toys.
//   SMALL IS FAST         light pieces leave quicker and fly further, big ones drop near the wall and lie in a pile at its foot.
//   A HOLE HAS A SHAPE    the break follows the material: brick lets go course by course (a stepped edge), concrete and rock in shells with
//                         cracks running out from the middle, earth in a bowl with its rim thrown up in tilted slabs.
// The colour of every piece is the colour of the thing that broke. Dust comes in two parts: a fast burst, then a slow cloud that drifts.
//
//   hit(p, n, energy, dir)   a blow on a building's face (a Rush into it, a charged strike, the push)
//   blast(at, r, energy)     something went off here: every face within r breaks, and the ground under it
//   ground(p, k)             the ground breaks: a crater, tilted slabs, clods
//   mark(p, n, k)            a bolt: a small glowing pock that cools to a scorch, chips and a puff
//   nick(p, n)               a footstep that cracks the wall (running up it in the Rush)
// 0.88 The big things live next door: this file passes every blow on to world/wreck.js (craters, trees, buildings, cliffs). The pieces now
// stay where they fell while you are near, big ones hang in the air for a beat before they drop (the anime beat), every one has its edges
// drawn in ink, and they come up off the ground round him while he gathers his power (lift).
// Cost: 5 fragment shapes drawn as thin instances (5 draws for up to 150 pieces), one mesh for all pocks, a pool of 14 holes.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { groundCol, T, CITY } from '../explore/land.js';

const G = 14, BOUNCE = .28, GRIP = .62;      // gravity (m/s2, scaled for game feel), speed kept per bounce, sideways speed kept
const HOLD = [7, 12];                        // seconds a small chip stays (anything bigger stays until you have gone: wreck.js MEND)
const KIND = {                               // colour of the pieces, colour of the broken inside, how it breaks (which hole picture)
  brick:    { out: [.50, .42, .36], inn: [.52, .34, .27], hole: 0, dust: [.80, .68, .60] },
  concrete: { out: [.62, .60, .56], inn: [.76, .74, .70], hole: 1, dust: [.82, .80, .76] },
  metal:    { out: [.36, .38, .42], inn: [.52, .55, .60], hole: 2, dust: [.60, .60, .60] },
  wood:     { out: [.42, .30, .20], inn: [.70, .54, .36], hole: 2, dust: [.66, .56, .44] },
};

let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);

// a rough stone: a ball of 42 points pushed about, then sliced flat by a few planes, so it has faces and edges like something that broke
function shard(scene, name, slices, flat) {
  const t = (1 + Math.sqrt(5)) / 2, P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]],
    F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const V = P.map(p => new Vector3(...p).normalize().scale(rr(.42, .62)));
  for (let i = 0; i < slices; i++) { const n = new Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), d = rr(.16, .32); for (const v of V) { const k = Vector3.Dot(v, n) - d; if (k > 0) v.subtractInPlace(n.scale(k)); } }
  for (const v of V) v.y *= flat;
  return facets(scene, name, V, F); }
// flat faces, each with how far every point is from its edges (bary), so the shader can draw the edge in ink. An edge between two faces that lie flat together isn't an edge
function facets(scene, name, V, F) {
  const nrm = f => { const [a, b, c] = f.map(i => V[i]), n = Vector3.Cross(b.subtract(a), c.subtract(a)).normalize(); return Vector3.Dot(n, a.add(b).addInPlace(c)) < 0 ? n.scaleInPlace(-1) : n; }, FN = F.map(nrm), bary = [], flat = (i, a, b) => F.some((h, j) => j !== i && h.includes(a) && h.includes(b) && Vector3.Dot(FN[i], FN[j]) > .94);
  const pos = [], nor = [], col = []; for (const [fi, f] of F.entries()) { const [a, b, c] = f.map(i => V[i]), n = Vector3.Cross(b.subtract(a), c.subtract(a)).normalize(); if (Vector3.Dot(n, a) < 0) n.scaleInPlace(-1);
    const l = rr(.82, 1.1), e0 = flat(fi, f[1], f[2]) ? 1 : 0, e1 = flat(fi, f[0], f[2]) ? 1 : 0, e2 = flat(fi, f[0], f[1]) ? 1 : 0; bary.push(1, e1, e2, e0, 1, e2, e0, e1, 1); for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(l, l, l, 1); } }
  const m = new Mesh(name, scene), vd = new VertexData(); vd.positions = pos; vd.normals = nor; vd.colors = col; vd.indices = pos.map((_, i) => i).slice(0, pos.length / 3); vd.applyToMesh(m); m.setVerticesData('bary', bary, false, 3); return m; }
// a chiselled block: a box with its corners knocked about and one or two broken off (brickwork and concrete come away like this, not like pebbles)
function block(scene, name, x, y, z, rough) { const V = []; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const c = rnd() < .22 ? rr(.55, .8) : 1; V.push(new Vector3(i * x * c * rr(1 - rough, 1), j * y * c * rr(1 - rough, 1), k * z * c * rr(1 - rough, 1))); }
  const Q = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], F = []; for (const q of Q) F.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); return facets(scene, name, V, F); }

// THE HOLES, drawn once: 0 brick (stepped along the courses), 1 concrete (a shell with cracks), 2 metal / wood (a torn dent), 3 earth (a bowl)
function holes(scene) {
  const N = 256, t = new DynamicTexture('holes', { width: N * 2, height: N * 2 }, scene, true), g = t.getContext(); g.clearRect(0, 0, N * 2, N * 2);
  const crack = (x, y, a, l, w, col) => { g.strokeStyle = col; g.lineCap = 'round'; while (l > 0) { const s = rr(5, 13); g.lineWidth = Math.max(.6, w); g.beginPath(); g.moveTo(x, y); x += Math.cos(a) * s; y += Math.sin(a) * s; g.lineTo(x, y); g.stroke(); if (rnd() < .22 && w > 1.2) crack(x, y, a + (rnd() < .5 ? .8 : -.8), l * .5, w * .6, col); a += rr(-.5, .5); l -= s; w *= .9; } };
  for (let k = 0; k < 4; k++) { const cx = N * (k % 2) + N / 2, cy = N * (k >> 1) + N / 2; g.save(); g.beginPath(); g.rect(cx - N / 2, cy - N / 2, N, N); g.clip();
    // pale dust knocked off round it
for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, r = 44 + 62 * Math.pow(rnd(), 1.7), q = rr(.6, 3.4) * (1.25 - r / 118); g.fillStyle = k === 3 ? `rgba(70,52,36,${rr(.3, .7)})` : `rgba(214,206,194,${rr(.24, .42)})`; g.beginPath(); g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, q * 1.6, q, a, 0, 7); g.fill(); }   // (dabs, thick at the edge of the hole, thin further out)
    for (let i = 0; i < (k === 1 ? 11 : 7); i++) { const a = i / (k === 1 ? 11 : 7) * 6.283 + rr(-.25, .25); crack(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, a, rr(34, 78), rr(2, 3.6), 'rgba(24,19,18,.85)'); }
    // the edge of the hole
    const pts = []; if (k === 0) { const R = 58, H = 14; for (let y = -4; y < 4; y++) { const w = Math.sqrt(Math.max(0, R * R - ((y + .5) * H) ** 2)); pts.push([y, Math.round((w + rr(-12, 14)) / 10) * 10, Math.round((w + rr(-12, 14)) / 10) * 10]); }
      const path = d => { g.beginPath(); for (const [y, l, r] of pts) g.rect(cx - l + d, cy + y * H + d * .7, l + r, H + .5); }; path(0); g.fillStyle = '#5b3a2d'; g.fill();
      g.save(); path(0); g.clip(); for (let y = -5; y < 5; y++) for (let x = -5; x < 5; x++) { const c = rr(70, 118); g.fillStyle = `rgb(${c + 16},${c * .80 | 0},${c * .68 | 0})`; g.fillRect(cx + x * 22 + (y & 1 ? 11 : 0) + 1.5, cy + y * H + 1.5, 19, H - 3); }   // (the next layer of brick, further in)
      const sh = g.createLinearGradient(0, cy - 58, 0, cy + 52); sh.addColorStop(0, 'rgba(12,8,10,.93)'); sh.addColorStop(.45, 'rgba(14,9,10,.62)'); sh.addColorStop(1, 'rgba(20,12,10,.18)'); g.fillStyle = sh; g.fillRect(cx - 80, cy - 70, 160, 140);   // (light falls in from above: the top of the hole is dark, its floor is lit)
      g.restore(); g.fillStyle = 'rgba(244,214,190,.75)'; for (const [y, l, r] of pts) if (y > 0) g.fillRect(cx - l, cy + (y + 1) * H - 2, l + r, 2); }
    else { const n = 22, R = k === 2 ? 40 : 54; for (let i = 0; i < n; i++) { const a = i / n * 6.283; const r = R * rr(.72, 1.12); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * (k === 3 ? 1 : .96)]); }
      const path = s => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](cx + (x - cx) * s, cy + (y - cy) * s)); g.closePath(); };
      const inn = ['', ['#a39e95', '#6f6a63', '#3b3735'], ['#6d6f74', '#43454b', '#1d1c22'], ['#6a4f37', '#4a3626', '#2a1e17']][k];
      [1, .76, .48].forEach((s, i) => { path(s); const sh = g.createLinearGradient(0, cy - R * s, 0, cy + R * s); sh.addColorStop(0, inn[2]); sh.addColorStop(.55, inn[1]); sh.addColorStop(1, inn[i ? 1 : 0]); g.fillStyle = sh; g.fill(); });
      path(1); g.lineWidth = 2; g.strokeStyle = 'rgba(20,16,16,.8)'; g.stroke(); g.save(); g.translate(0, 2); path(1); g.lineWidth = 1.6; g.strokeStyle = k === 3 ? 'rgba(150,118,84,.7)' : 'rgba(240,234,224,.7)'; g.setLineDash([9, 5]); g.stroke(); g.restore();
      if (k === 1) for (let i = 0; i < 4; i++) { const y = cy - 30 + i * 18; g.strokeStyle = 'rgba(96,58,40,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - rr(18, 40), y); g.quadraticCurveTo(cx, y + rr(-6, 6), cx + rr(18, 40), y + rr(-5, 5)); g.stroke(); } }   // (the steel bars inside)
    g.restore(); }
  t.hasAlpha = true; t.update(true); return t; }

function dustTex(scene) { const N = 64, t = new DynamicTexture('rubbleDust', { width: N, height: N }, scene, false), g = t.getContext(); g.clearRect(0, 0, N, N);
  for (let i = 0; i < 9; i++) { const x = N / 2 + rr(-13, 13), y = N / 2 + rr(-13, 13), r = rr(9, 19), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, N, N); }
  t.hasAlpha = true; t.update(false); return t; }

export function makeRubble(scene, world, groundAt, opt = {}) {
  const phone = !!opt.phone, MAXP = phone ? 90 : 270, MAXH = phone ? 14 : 22, MAXM = phone ? 24 : 48;
  const dead = new Matrix(); dead.reset(); const mt = new Matrix();
  // ---- the pieces
  const stone = new CustomMaterial('rubble', scene); stone.AddAttribute('bary'); stone.Vertex_Definitions('attribute vec3 bary;varying vec3 vBary;varying float vNear;'); stone.Vertex_MainEnd('vBary=bary;vNear=clamp(gl_Position.w*.05,.0,1.);'); stone.Fragment_Definitions('varying vec3 vBary;varying float vNear;'); stone.Fragment_Before_FragColor('{float e=min(vBary.x,min(vBary.y,vBary.z));float w=mix(.07,.16,vNear)*(.75+.5*sin(vPositionW.x*9.+vPositionW.y*13.));color.rgb*=mix(.16,1.,smoothstep(w*.45,w,e));}'); stone.diffuseColor = new Color3(1, 1, 1); stone.specularColor = new Color3(.03, .03, .03); stone.ambientColor = new Color3(1, 1, 1);
  const SH = 6, per = Math.ceil(MAXP / SH), shapes = [], pieces = [];
  for (let i = 0; i < SH; i++) { const m = i === 5 ? block(scene, 'rubble5', .07, .62, .10, .5) : i === 0 ? block(scene, 'rubble0', .5, .34, .4, .22) : i === 1 ? block(scene, 'rubble1', .42, .42, .42, .3) : shard(scene, 'rubble' + i, 3 + (i % 3), i === 4 ? .38 : rrr(i)); m.material = stone; m.isPickable = false; m.receiveShadows = !phone; m.alwaysSelectAsActiveMesh = true; m.useVertexColors = true;
    const buf = new Float32Array(per * 16), col = new Float32Array(per * 4).fill(1); m.thinInstanceSetBuffer('matrix', buf, 16, false); m.thinInstanceSetBuffer('color', col, 4, false); m.setEnabled(false); if (!phone) world.cast?.(m); shapes.push({ m, buf, col, used: 0 }); }
  function rrr(i) { return [.72, .9, .6, .8][i % 4]; }
  for (let i = 0; i < MAXP; i++) pieces.push({ on: false, s: i % SH, i: (i / SH) | 0, p: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3(), home: new Vector3(), hq: new Quaternion(), size: 1, state: 0, t: 0, hold: 0, floor: 0 });
  let nextP = 0, live = 0;
  const fits = (c, kind) => kind === 'slab' ? c.s === 4 : kind === 'splint' ? c.s === 5 : c.s < 4;
  const take = kind => { for (let k = 0; k < MAXP; k++) { const c = pieces[nextP = (nextP + 1) % MAXP]; if (!c.on && fits(c, kind)) return c; } let old = null; for (const c of pieces) if (fits(c, kind) && (!old || c.t > old.t)) old = c; return old; };
  function throwOut(p, v, size, rgb, slab) { const c = take(slab); if (!c.on) live++; c.on = true; c.state = 0; c.t = 0; c.size = size; c.p.copyFrom(p); c.home.copyFrom(p); c.v.copyFrom(v); c.hold = size > .16 ? 1e9 : rr(...HOLD); c.hang = 0; c.up = false; c.still = false; c.slab = false; c.age = 0;
    c.w.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).scaleInPlace(Math.min(16, (3 + v.length()) / (.35 + size * 2))); Quaternion.RotationYawPitchRollToRef(rr(0, 6), rr(0, 6), rr(0, 6), c.q); c.hq.copyFrom(c.q); c.floor = null; c.home2 = false;
    const l = rr(.78, 1.12); shapes[c.s].col.set([rgb[0] * l, rgb[1] * l, rgb[2] * l, 1], c.i * 4); shapes[c.s].dirty = true; shapes[c.s].m.setEnabled(true); return c; }

  // ---- the holes
  const tex = holes(scene), hm = new StandardMaterial('holes', scene); hm.diffuseTexture = tex; hm.useAlphaFromDiffuseTexture = true; hm.specularColor = Color3.Black(); hm.zOffset = -6; hm.zOffsetUnits = -6; hm.backFaceCulling = false; hm.transparencyMode = 3; hm.alphaCutOff = .2; hm.forceDepthWrite = true;   // (cut and blended, and it writes depth: window glass behind a hole must not be drawn over it)
  const hp = []; for (let i = 0; i < MAXH; i++) { const m = CreatePlane('hole', { size: 1, updatable: true }, scene); m.material = hm; m.isPickable = false; m.setEnabled(false); m.receiveShadows = !phone; m.rotationQuaternion = new Quaternion(); m.alphaIndex = 5; hp.push({ m, t: 99, hold: 0, size: 1, kind: 0 }); }
  let nextH = 0;
  function hole(p, n, size, kind) { const h = hp[nextH]; nextH = (nextH + 1) % MAXH; h.t = 0; h.out = 0; h.hold = 1e8; h.size = size; h.m.setEnabled(true); h.m.visibility = 1; h.m.scaling.setAll(size * .4);
    const u = kind % 2 * .5, v = (kind >> 1) * .5; h.m.updateVerticesData('uv', [u, 1 - v - .5, u + .5, 1 - v - .5, u + .5, 1 - v, u, 1 - v]);
    h.m.position.copyFrom(p).addInPlace(n.scale(.03)); face(n, h.m.rotationQuaternion, Math.abs(n.y) > .6 ? rr(0, 6) : 0); return h; }
  const X = new Vector3(), Y = new Vector3(), Z = new Vector3();
  function face(n, q, roll = 0) { Z.copyFrom(n).scaleInPlace(-1).normalize(); const up = Math.abs(n.y) > .9 ? Vector3.Right() : Vector3.Up(); Vector3.CrossToRef(up, Z, X); X.normalize(); Vector3.CrossToRef(Z, X, Y); Matrix.FromXYZAxesToRef(X, Y, Z, mt); Quaternion.FromRotationMatrixToRef(mt, q); if (roll) q.multiplyInPlace(Quaternion.RotationAxis(Vector3.Forward(), roll)); }

  // ---- the pocks: where bolts land. One mesh, thin instances; the colour goes from white-hot to a scorch
  const pt = new DynamicTexture('pock', { width: 64, height: 64 }, scene, true), pg = pt.getContext(); pg.clearRect(0, 0, 64, 64);
  { const g = pg.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.32, 'rgba(255,255,255,.95)'); g.addColorStop(.5, 'rgba(210,210,210,.45)'); g.addColorStop(1, 'rgba(160,160,160,0)'); pg.fillStyle = g; pg.fillRect(0, 0, 64, 64); pg.strokeStyle = 'rgba(255,255,255,.85)'; pg.lineWidth = 1.6; for (let i = 0; i < 7; i++) { const a = i * .9 + rr(-.2, .2); pg.beginPath(); pg.moveTo(32 + Math.cos(a) * 8, 32 + Math.sin(a) * 8); pg.lineTo(32 + Math.cos(a + .2) * rr(17, 28), 32 + Math.sin(a + .2) * rr(17, 28)); pg.stroke(); } }
  pt.hasAlpha = true; pt.update(true);
  const pm = new StandardMaterial('pock', scene); pm.diffuseTexture = pt; pm.useAlphaFromDiffuseTexture = true; pm.disableLighting = true; pm.emissiveColor = new Color3(1, 1, 1); pm.zOffset = -8; pm.zOffsetUnits = -8; pm.backFaceCulling = false; pm.disableDepthWrite = true;
  const pocks = CreatePlane('pocks', { size: 1 }, scene); pocks.material = pm; pocks.isPickable = false; pocks.alwaysSelectAsActiveMesh = true; pocks.hasVertexAlpha = true; pocks.alphaIndex = 6; pocks.setEnabled(false);
  const pb = new Float32Array(MAXM * 16), pc = new Float32Array(MAXM * 4), pk = []; for (let i = 0; i < MAXM; i++) pk.push({ t: 99, rgb: [1, 1, 1] });
  pocks.thinInstanceSetBuffer('matrix', pb, 16, false); pocks.thinInstanceSetBuffer('color', pc, 4, false); let nextM = 0, hot = 0;

  // ---- dust: a fast burst and a slow cloud
  const dt0 = dustTex(scene), mk = (n, cap, life, size, pow, grav, a) => { const d = new ParticleSystem(n, cap, scene); d.particleTexture = dt0; d.emitRate = 0; d.minLifeTime = life[0]; d.maxLifeTime = life[1]; d.minSize = size[0]; d.maxSize = size[1]; d.minEmitPower = pow[0]; d.maxEmitPower = pow[1]; d.gravity = new Vector3(0, grav, 0);
    d.minAngularSpeed = -.5; d.maxAngularSpeed = .5; d.minInitialRotation = 0; d.maxInitialRotation = 6.28; d.addSizeGradient(0, .5); d.addSizeGradient(1, 1.9); d.blendMode = ParticleSystem.BLENDMODE_STANDARD; d.updateSpeed = 1 / 60; d.emitter = new Vector3(); d.colorDead = new Color4(.6, .58, .55, 0); d.a = a; d.start(); return d; };
  const burst = mk('dustBurst', phone ? 40 : 90, [.25, .6], [.3, .8], [3, 8], -3, .55), cloud = mk('dustCloud', phone ? 26 : 70, [1.6, 3.4], [1, 2.2], [.3, 1.3], .12, .34);
  function dust(p, n, rgb, k) { const base = opt.noDust ? 0 : phone ? .5 : 1; for (const [d, c] of [[burst, 26], [cloud, 16]]) { d.emitter.copyFrom(p).addInPlace(n.scale(.3)); const s = d === burst ? .55 : 1.1; d.direction1.set(n.x - s, n.y - s * .3, n.z - s); d.direction2.set(n.x + s, n.y + s * 1.2, n.z + s); const e = .3 + .9 * k; d.minEmitBox.set(-e, -e * .5, -e); d.maxEmitBox.set(e, e, e);
      d.color1 = new Color4(rgb[0], rgb[1], rgb[2], d.a); d.color2 = new Color4(rgb[0] * .85, rgb[1] * .85, rgb[2] * .85, d.a * .7); d.manualEmitCount = Math.max(0, d.manualEmitCount) + Math.round(c * base * (.25 + k)); } }

  // 0.89 THE DUST WALL: when something really big comes down the air itself moves. Few, huge, painted billows with a lit top and a shaded belly
  // (drawn once), rolling out along the ground and up
  const bt = new DynamicTexture('billow', { width: 128, height: 128 }, scene, false), bg = bt.getContext(); bg.clearRect(0, 0, 128, 128);
  for (const [lit, dy, k] of [['150,140,130', 7, 1], ['205,196,184', 0, .93], ['250,244,234', -9, .72]]) for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283, r = (i % 2 ? 30 : 36) * k, x = 64 + Math.cos(a) * r * .85, y = 64 + dy + Math.sin(a) * r * .7, q = rr(15, 22) * k, g = bg.createRadialGradient(x, y - 2, q * .35, x, y, q); g.addColorStop(0, `rgba(${lit},.95)`); g.addColorStop(.72, `rgba(${lit},.8)`); g.addColorStop(1, `rgba(${lit},0)`); bg.fillStyle = g; bg.beginPath(); bg.arc(x, y, q, 0, 7); bg.fill(); }
  bt.hasAlpha = true; bt.update(false);
  const wave = mk('dustWall', phone ? 26 : 80, [2.2, 4.6], [3.2, 6.5], [1, 1], .25, .8); wave.particleTexture = bt; wave.removeSizeGradient(0); wave.removeSizeGradient(1); wave.addSizeGradient(0, 2.4, 3.6); wave.addSizeGradient(.25, 5, 7.5); wave.addSizeGradient(1, 7.5, 11); wave.minAngularSpeed = -.25; wave.maxAngularSpeed = .25; wave.minInitialRotation = -.5; wave.maxInitialRotation = .5; wave.addVelocityGradient(0, 1); wave.addVelocityGradient(.3, .32); wave.addVelocityGradient(1, .1);
  wave.addColorGradient(0, new Color4(1, 1, 1, 0)); wave.addColorGradient(.08, new Color4(1, 1, 1, .85)); wave.addColorGradient(.45, new Color4(1, 1, 1, .6)); wave.addColorGradient(1, new Color4(1, 1, 1, 0));
  function roll(p, r, n, rgb = [.86, .80, .72], out = 9) { wave.emitter.copyFrom(p); wave.minEmitBox.set(-r, 0, -r); wave.maxEmitBox.set(r, r * .35, r); wave.direction1.set(-out, .4, -out); wave.direction2.set(out, out * .42, out); wave.color1 = new Color4(rgb[0], rgb[1], rgb[2], 1); wave.color2 = new Color4(rgb[0] * .86, rgb[1] * .85, rgb[2] * .86, 1); wave.manualEmitCount = Math.max(0, wave.manualEmitCount) + Math.round(n * (phone ? .4 : 1)); }

  // which building face a point is on
  function faceAt(p, m = .3) { let best = null, bd = 1e9; for (const c of world.cols) { if (c.circ) continue; if (p.x < c.x0 - m || p.x > c.x1 + m || p.z < c.z0 - m || p.z > c.z1 + m || p.y > c.top + .3 || p.y < (c.bot ?? groundAt(p.x, p.z)) - .5) continue;
      for (const [ax, plane, sg, d] of [['x', c.x0, -1, Math.abs(p.x - c.x0)], ['x', c.x1, 1, Math.abs(p.x - c.x1)], ['z', c.z0, -1, Math.abs(p.z - c.z0)], ['z', c.z1, 1, Math.abs(p.z - c.z1)]]) if (d < bd) { bd = d; best = { c, ax, plane, sg }; } } return best; }
  const inCity = (x, z) => x > CITY.x0 * T && x < CITY.x1 * T && z > CITY.y0 * T && z < CITY.y1 * T;
  const kindOf = (c, p) => c.kind ? KIND[c.kind] : c.top - groundAt(p.x, p.z) < 2.2 ? KIND.wood : inCity(p.x, p.z) ? KIND.brick : KIND.concrete;
  // a size from the power law: many chips, a few blocks (m)
  const sizeOf = (lo, hi) => Math.min(hi, lo * Math.pow(Math.max(.02, rnd()), -1 / 1.9));

  function hit(p, n, energy = .6, dir = null) {
    const f = faceAt(p); if (!f) return false; const e = Math.max(0, Math.min(1, energy)), out = f.ax === 'x' ? new Vector3(f.sg, 0, 0) : new Vector3(0, 0, f.sg), K = kindOf(f.c, p), gy = groundAt(p.x + out.x * .5, p.z + out.z * .5);
    const R = Math.min(.55 + 1.25 * e, Math.max(.4, (f.c.top - gy) * .6)), at = p.clone(); if (f.ax === 'x') at.x = f.plane; else at.z = f.plane; at.y = Math.max(gy + R * .75, Math.min(f.c.top - R * .8, at.y));
    if (f.c.b && api.world?.wall(f.c.b, at, e, dir || out.scale(-1))) return true;   // (0.89 that piece of the building is gone: explore/ruin.js throws its own rubble)
    hole(at, out, R * 3.4, K.hole);
    const side = Vector3.Cross(Vector3.Up(), out), n0 = Math.round((phone ? 9 : 17) + (phone ? 11 : 26) * e);
    for (let i = 0; i < n0; i++) { const r = R * Math.sqrt(rnd()) * .85, a = rnd() * 6.283, s = sizeOf(.09, .3 + .42 * e), light = Math.min(1.6, Math.pow(.24 / s, .5));
      const from = at.add(side.scale(Math.cos(a) * r)).addInPlace(new Vector3(0, Math.sin(a) * r, 0)).addInPlace(out.scale(s * .4));
      const v = out.scale((1 + 3.4 * e) * light * rr(.5, 1.2)).addInPlace(side.scale(Math.cos(a) * r / R * (1 + 3 * e) * light)).addInPlace(new Vector3(0, (.4 + 3.6 * e * rnd()) * light + Math.sin(a) * 1.4 * e, 0)); if (dir) v.addInPlace(dir.scale(rr(-.6, .4) * e));
      const q = throwOut(from, v, s, rnd() < .55 ? K.out : K.inn); if (e > .6 && s > .22) { q.v.y += 3 * e; q.hang = rr(.12, .34) * e; } }
    dust(at, out, K.dust, .35 + .65 * e); return true; }

  // the ground: earth in a bowl, a road in slabs. k 0..1
  function ground(p, k = .5) { k = Math.max(0, Math.min(1, k)); const gy = groundAt(p.x, p.z), d = .6, n = new Vector3(groundAt(p.x - d, p.z) - groundAt(p.x + d, p.z), 2 * d, groundAt(p.x, p.z - d) - groundAt(p.x, p.z + d)).normalize(), town = inCity(p.x, p.z);
    if (opt.waterY !== undefined && gy < opt.waterY + .05) return false;
    const slope = Math.min(2, Math.hypot(n.x, n.z) / Math.max(.2, n.y)), c = town ? [.42, .42, .44] : groundCol(p.x / T, p.z / T, gy / T, slope).map(v => v * .95), dirt = town ? [.56, .54, .50] : [.42, .32, .23], at = new Vector3(p.x, gy, p.z); let R = .5 + 1.5 * k;
    const deep = api.world?.ground(at, k); if (deep) R = deep.r; else hole(at, n, R * 3, town ? 1 : 3);   // (0.88 a real hole in the land where it can be: explore/scars.js)
    // the rim: flat plates of the surface, pushed up and leaning out
    const plates = Math.round((phone ? 4 : 6) + (phone ? 3 : 7) * k); for (let i = 0; i < plates; i++) { const a = i / plates * 6.283 + rr(-.25, .25), r = R * rr(.72, 1.05), s = rr(.35, .55) + .55 * k * rnd(), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, q = throwOut(new Vector3(x, groundAt(x, z) - .1, z), Vector3.Zero(), s, i % 3 ? c : dirt, 'slab');
      q.state = 3; q.lift = rr(.10, .24) * (.5 + k); Quaternion.RotationAxisToRef(new Vector3(Math.cos(a), 0, -Math.sin(a)), -rr(.35, .85), q.q); q.q.multiplyInPlace(Quaternion.RotationAxis(Vector3.Up(), rnd() * 6)); }
    const clods = Math.round((phone ? 5 : 9) + (phone ? 8 : 20) * k); for (let i = 0; i < clods; i++) { const a = rnd() * 6.283, s = sizeOf(.06, .16 + .2 * k), l = Math.min(1.5, Math.pow(.14 / s, .5)), u = rr(.4, 1) * (1.5 + 3.4 * k) * l; throwOut(at.add(new Vector3(Math.sin(a) * R * .5, .15, Math.cos(a) * R * .5)), new Vector3(Math.sin(a) * u, (2 + 5 * k * rnd()) * l, Math.cos(a) * u), s, rnd() < .4 ? c : dirt).hang = k > .55 && s > .16 ? rr(.12, .4) * k : 0; }
    dust(at, n, town ? KIND.concrete.dust : [.62, .52, .40], .3 + .6 * k); return true; }

  function blast(at, r, energy = .6) { api.world?.blast(at, r, energy); const done = []; for (const c of world.cols) { if (c.circ || at.y > c.top + 1) continue; const x = Math.max(c.x0, Math.min(at.x, c.x1)), z = Math.max(c.z0, Math.min(at.z, c.z1)), d = Math.hypot(x - at.x, z - at.z); if (d < r && d > .01) done.push([d, new Vector3(x, Math.min(c.top - .3, at.y + rr(-.2, .8)), z)]); }
    done.sort((a, b) => a[0] - b[0]); let n = 0; for (const [d, p] of done.slice(0, phone ? 2 : 4)) { const e = energy * (1 - .75 * d / r); if (e > .08 && hit(p, null, e)) n++; } return n; }

  function mark(p, n, k = 1, rgb = [1, .78, .5]) { const m = pk[nextM]; const i = nextM; nextM = (nextM + 1) % MAXM; m.t = 0; m.rgb = rgb; hot = 1; const q = new Quaternion(); face(n, q, 0); const s = (.16 + .12 * rnd()) * k; Matrix.ComposeToRef(new Vector3(s, s, s), q, p.add(n.scale(.012)), mt); mt.copyToArray(pb, i * 16); pocks.thinInstanceBufferUpdated('matrix'); pocks.setEnabled(true);
    const f = faceAt(p, .15), c = f ? kindOf(f.c, p).inn : p.y < groundAt(p.x, p.z) + .4 ? groundCol(p.x / T, p.z / T, p.y / T, .1) : [.6, .58, .55];
    for (let j = 0; j < (phone ? 2 : 4); j++) throwOut(p.add(n.scale(.05)), n.scale(rr(1, 3)).addInPlace(new Vector3(rr(-1, 1), rr(.4, 2), rr(-1, 1))), rr(.03, .075), c).hold = 3;
    dust(p, n, [c[0] * 1.1, c[1] * 1.1, c[2] * 1.1], -.12); }

  function nick(p, n) { const f = faceAt(p, .4); if (!f) return; const K = kindOf(f.c, p), at = p.clone(); if (f.ax === 'x') at.x = f.plane; else at.z = f.plane; const h = hole(at, n, rr(.7, 1.05), 1); h.hold = 5; for (let j = 0; j < (phone ? 2 : 4); j++) throwOut(at.add(n.scale(.1)), n.scale(rr(1, 3)).addInPlace(new Vector3(rr(-1, 1), rr(-1, 1.5), rr(-1, 1))), sizeOf(.05, .14), K.out).hold = 4; }

  // 0.88 long splinters of wood, the way the trunk went
  function splinters(at, dir, r, n) { n = Math.round(n * (phone ? .55 : 1)); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, s = sizeOf(.16, .5 + r), l = Math.min(1.5, Math.pow(.3 / s, .5)); const c = throwOut(at.add(new Vector3(Math.sin(a) * r * .7, rr(-.3, .4), Math.cos(a) * r * .7)), new Vector3(Math.sin(a) * rr(1, 4) - dir.x * rr(0, 3), rr(1.5, 6), Math.cos(a) * rr(1, 4) - dir.z * rr(0, 3)).scaleInPlace(l), s, rnd() < .6 ? KIND.wood.inn : KIND.wood.out, 'splint'); if (s < .3) c.hold = rr(...HOLD); } dust(at, dir.scale(-1), KIND.wood.dust, .25 + .3 * r); }
  // a thing that bursts where it stood
  function burstOut(at, dir, r, n, a, b) { n = Math.round(n * (phone ? .6 : 1)); for (let i = 0; i < n; i++) { const q = rnd() * 6.283, s = sizeOf(.12, .34 + .55 * r), l = Math.min(1.5, Math.pow(.26 / s, .5)); throwOut(at.add(new Vector3(Math.sin(q) * r * .5 * rnd(), rr(-.3, .4) * r, Math.cos(q) * r * .5 * rnd())), new Vector3(Math.sin(q) * rr(1, 3) + dir.x * rr(1, 5), rr(1, 5), Math.cos(q) * rr(1, 3) + dir.z * rr(1, 5)).scaleInPlace(l), s, rnd() < .6 ? a : b); } dust(at, dir, KIND.concrete.dust, .4 * r); }
  // 0.88 THE GROUND ANSWERS HIM: while he gathers (k 0..1) stones come up off the ground and turn slowly round him; let go, and they are thrown or dropped
  const held = []; let lastK = -1;
  function lift(dt, k, at) { if (k > .15) { const want = Math.min(phone ? 9 : 24, Math.round((k - .1) * (phone ? 11 : 28))), gy = groundAt(at.x, at.z), low = at.y - gy < 1.5;
      if (low && held.length < want && (liftT -= dt) < 0) { liftT = .05; const a = rnd() * 6.283, r = rr(1.1, 3.4), x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r, s = sizeOf(.07, .16 + .26 * k), g = inCity(x, z) ? [.55, .53, .50] : groundCol(x / T, z / T, groundAt(x, z) / T, .3), c = throwOut(new Vector3(x, groundAt(x, z), z), Vector3.Zero(), s, rnd() < .4 ? g : [.46, .40, .34]); c.state = 5; c.a = a; c.r0 = r; c.h0 = rr(.35, 1.9) * Math.min(1.3, Math.pow(.2 / s, .35)); c.sp = rr(-1, 1); c.w.normalize(); held.push(c); }
      for (const c of held) { c.want = Math.min(1, k * 1.15); c.cx = at.x; c.cz = at.z; } lastK = k; }
    else if (held.length) { for (const c of held) if (c.state === 5) { c.state = 0; c.t = 0; c.hold = rr(...HOLD); const d = c.p.subtract(at); d.y = 0; d.normalize(); c.v.copyFrom(d.scale(rr(2, 5) * (1 + 2.2 * lastK))); c.v.y = rr(.5, 3); c.w.scaleInPlace(8); } held.length = 0; } }
  let liftT = 0;
  // the marks on a piece of wall go with it
  function unhole(p, r) { for (const h of hp) if (h.m.isEnabled() && Vector3.Distance(h.m.position, p) < r) h.m.setEnabled(false); }
  function mend(far, after) { for (const c of pieces) if (c.on && c.state === 1 && (c.age = (c.age || 0) + 1) > after && far(c.p.x, c.p.z)) c.hold = 0; for (const h of hp) if (h.t < 1e8 && h.m.isEnabled() && h.t > after && far(h.m.position.x, h.m.position.z)) h.hold = 0; }

  const dq = new Quaternion(), sc = new Vector3(), one = new Quaternion();
  function update(dt0) { const dt = dt0 * (api.world?.impact.pace ?? 1);
    if (live) for (const c of pieces) { if (!c.on) continue; c.t += dt; const S = shapes[c.s]; let vis = 1;
      if (c.state === 0) {                                      // flying
        // 0.88 THE BEAT: near the top of its flight a big piece hangs for a moment, then drops
        if (c.hang > 0 && c.v.y < 2.2) { c.hang -= dt; const k = Math.exp(-dt * 7); c.v.scaleInPlace(k); c.w.scaleInPlace(Math.exp(-dt * 3)); c.v.y += (.25 - c.v.y) * (1 - k); } else
        c.v.y -= G * dt; c.p.addInPlaceFromFloats(c.v.x * dt, c.v.y * dt, c.v.z * dt); const w = c.w.length(); if (w > .01) { Quaternion.RotationAxisToRef(c.w.scale(1 / w), w * dt, dq); dq.multiplyToRef(c.q, c.q); }
        const g = (c.v.y > 0 && c.floor !== null ? c.floor : (c.floor = groundAt(c.p.x, c.p.z))) + c.size * .24;
        if (c.p.y < g) { c.p.y = g; const im = -c.v.y; if (im > 1.1) { c.v.y = im * BOUNCE; c.v.x *= GRIP; c.v.z *= GRIP; const roll = Math.hypot(c.v.x, c.v.z) / (c.size * .5); c.w.set(c.v.z, 0, -c.v.x).normalize().scaleInPlace(Math.min(14, roll)); }   // (it rolls the way it is going)
          else { // out of bounces: slide to a stop, or roll on down a steep slope
            const d = .4, sx = groundAt(c.p.x + d, c.p.z) - groundAt(c.p.x - d, c.p.z), sz = groundAt(c.p.x, c.p.z + d) - groundAt(c.p.x, c.p.z - d), st = Math.hypot(sx, sz) / (2 * d); c.v.y = 0; if (st > .55 && c.t < 5) { c.v.x -= sx * 4 * dt * 10; c.v.z -= sz * 4 * dt * 10; const k = Math.exp(-dt * 1.5); c.v.x *= k; c.v.z *= k; } else { const k = Math.exp(-dt * 9); c.v.x *= k; c.v.z *= k; c.w.scaleInPlace(k); if (c.v.x * c.v.x + c.v.z * c.v.z < .01) { c.state = 1; c.t = 0; } } } }
        if (c.t > 7) { c.state = 1; c.t = 0; } }
      else if (c.state === 5) { const k = c.want; c.a += dt * (.5 + .5 * c.sp); const r0 = c.r0 * (1 - .15 * k), tx = c.cx + Math.sin(c.a) * r0, tz = c.cz + Math.cos(c.a) * r0, g = groundAt(tx, tz), ty = g + c.h0 * k + Math.sin(c.t * 2.2 + c.a) * .08 * k, e = 1 - Math.exp(-dt * 6); c.p.x += (tx - c.p.x) * e; c.p.z += (tz - c.p.z) * e; c.p.y += (ty - c.p.y) * e; Quaternion.RotationAxisToRef(c.w, dt * (.6 + 2 * k), dq); dq.multiplyToRef(c.q, c.q); }   // (0.88 held up by his power)
      else if (c.state === 3) { const k = Math.min(1, c.t / .09), up = c.lift * (1 - (1 - k) * (1 - k)); c.p.y = c.home.y + up; if (c.t > .12) { c.state = 1; c.t = 0; c.slab = true; } }   // (a plate of ground: thrown up in a tenth of a second, then it stays)
      else if (c.state === 1) { if (c.t > c.hold) { c.state = 2; c.t = 0; } else if (c.t < .02 || c.still) continue; }
      else { const k = Math.min(1, c.t / 1.1), e = k * k * (3 - 2 * k); if (c.slab || c.size < .1) vis = 1 - e; else { Vector3.LerpToRef(c.p, c.home, 1 - Math.exp(-dt * 5), c.p); vis = 1 - Math.max(0, k - .75) * 4; }   // back where it came from (small ones just sink away)
        if (k >= 1) { c.on = false; c.slab = false; live--; dead.copyToArray(S.buf, c.i * 16); S.mv = true; continue; } }
      sc.setAll(c.size * vis); Matrix.ComposeToRef(sc, c.q, c.p, mt); mt.copyToArray(S.buf, c.i * 16); S.mv = true; }
    for (const S of shapes) { if (S.mv) { S.m.thinInstanceBufferUpdated('matrix'); S.mv = false; } if (S.dirty) { S.m.thinInstanceBufferUpdated('color'); S.dirty = false; } }
    if (!live) for (const S of shapes) if (S.m.isEnabled()) S.m.setEnabled(false);
    for (const h of hp) { if (!h.m.isEnabled()) continue; h.t += dt; if (h.t < .07) h.m.scaling.setAll(h.size * (.4 + .6 * h.t / .07)); else if (h.t < .2) h.m.scaling.setAll(h.size); if (h.t > h.hold) { h.out = (h.out || 0) + dt; const k = h.out / 1.4; h.m.scaling.setAll(h.size * Math.max(.01, 1 - k * k)); if (k >= 1) { h.m.setEnabled(false); h.t = 99; } } }
    if (hot) { let any = 0; for (let i = 0; i < MAXM; i++) { const m = pk[i]; if (m.t > 20) { pc[i * 4 + 3] = 0; continue; } m.t += dt; any = 1; const h = Math.exp(-m.t * 2.6), a = Math.min(1, (20 - m.t) / 2); for (let j = 0; j < 3; j++) pc[i * 4 + j] = .07 + (Math.min(1, m.rgb[j] * (.5 + h)) - .07) * Math.min(1, h * 1.5); pc[i * 4 + 3] = a * .92; } pocks.thinInstanceBufferUpdated('color'); if (!any) { hot = 0; pocks.setEnabled(false); } }
  }
  const api = { hit, ground, blast, mark, nick, update, splinters, unhole, roll, burst: burstOut, lift, mend, puff: (p, k, rgb) => dust(p, Vector3.UpReadOnly, rgb, k), world: null, get count() { return live; }, pieces, holes: hp,
    dispose() { for (const S of shapes) S.m.dispose(); for (const h of hp) h.m.dispose(); pocks.dispose(); burst.dispose(); cloud.dispose(); } };
  return api;
}
