// HENA, the Voice's dragon. She. White and blue, gold where her power lives. No wings: she swims through the air.
//   const hena = await loadHena(scene, tier, 'hena.bin');      hena.feel('furious');      hena.tick(dt) every frame, after her body (HenaBody.js)
// Want to change something? Start here
//   her colours, face, orb, fire and weather, per mood    moods.js   (one table)
//   how she holds herself                                 HenaBody.js   SHAPES (the curve of her body) and POSES (numbers)
//   the shape of her head, horns, teeth and paws          tools/beast/hena/sculpt.py
//   how thick she is, how many feathers, how long         SIZE and PLUMES below
//   how scales, gold and feathers are painted             skin.js
// Cost: see COST at the end of next-src/src/world/hena/README.md
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Vector3, Vector4, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Serpent } from '../mount/Serpent.js';
import { glide, clamp, smooth, near } from '../mount/spring.js';
import { Effort } from './Effort.js';
import { plates, tackle } from './harness.js';
import { wear, JOINTS, CHAIN, CHAINS, GROW, LONG, METRES, PAW } from './skin.js';
import { MOODS, KEYS, linear } from './moods.js';
import { Face } from './Face.js';
import { Limbs, LEGS } from './Limbs.js';

export const SIZE = { length: METRES, skin: .925, scalesRound: 26 };            // metres from the skull to the last feather; how much of that has skin on it
const HEAD = new Vector3(1.16 * GROW, 1.16 * GROW, 1.16 * GROW);                               // her head is a little large for her body: it gives her presence from far away
// how thick she is, 0 = neck .. 1 = tip. Slim at the throat, deep in the chest, narrow at the hips, a long taper
const PROFILE = [[0, .50], [.03, .52], [.09, .60], [.17, .76], [.26, .83], [.38, .79], [.50, .74], [.58, .73], [.68, .58], [.80, .38], [.90, .17], [.925, .09], [1, .02]];
export const thick = s => { let i = 0; while (i < PROFILE.length - 2 && PROFILE[i + 1][0] < s) i++; const [a, b] = [PROFILE[i], PROFILE[i + 1]], P = PROFILE, p0 = P[Math.max(0, i - 1)][1], p3 = P[Math.min(P.length - 1, i + 2)][1], f = clamp((s - a[0]) / (b[0] - a[0])), m0 = (b[1] - p0) * .5, m1 = (p3 - a[1]) * .5, f2 = f * f, f3 = f2 * f; return GROW * Math.max(.012, (2 * f3 - 3 * f2 + 1) * a[1] + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * b[1] + (f3 - f2) * m1); };
// the feathers: how many, how long (metres), how wide. phone = the share a phone draws
const PLUMES = { crest: 300, mane: 300, tail: 96, beard: 44, tuft: 14, phone: .46 };

async function read(url) { const buf = typeof url === 'string' ? await (await fetch(url)).arrayBuffer() : url, n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n; const part = k => { const o = {}; for (const [a, [at, count, , s]] of Object.entries(meta[k].at)) { if (a === 'i') o.i = Array.from(new Uint16Array(buf, base + at, count)); else { const q = new Int16Array(buf, base + at, count); o[a] = Float32Array.from(q, x => x / s); } } return o; }; return { meta, part }; }
function build(scene, name, data, idx) { const m = new Mesh(name, scene), vd = new VertexData(); vd.positions = data.position[0]; vd.indices = idx; if (data.normal) vd.normals = data.normal[0]; vd.applyToMesh(m); for (const [k, [arr, size]] of Object.entries(data)) if (k !== 'position' && k !== 'normal') m.setVerticesData(k, new Float32Array(arr), false, size); m.alwaysSelectAsActiveMesh = true; m.isPickable = false; return m; }

export async function loadHena(scene, tier, url = 'hena.bin') {
  const phone = !!tier.phone, { meta, part } = await read(url), root = new TransformNode('hena', scene), meshes = [], eye = meta.eye; let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // ---- BODY: rings along the curve. The scales get smaller as she gets thinner, so they always fit round her
  { const RN = Math.round((phone ? 100 : 190) * LONG), SD = phone ? 14 : 30, pos = [], ring = [], idx = []; let run = 0, last = 0;
    for (let i = 0; i <= RN; i++) { const s = SIZE.skin * i / RN, r = thick(s), step = (s - last) * SIZE.length; run += step / (r * 6.283 / SIZE.scalesRound) * .82; last = s; const slope = (thick(s + .004) - thick(Math.max(0, s - .004))) / ((s < .004 ? s + .004 : .008) * SIZE.length); for (let k = 0; k <= SD; k++) { const a = (k / SD - .5) * Math.PI * 2; pos.push(0, 0, 0); ring.push(s, a, slope, run); } }
    for (let i = 0; i < RN; i++) for (let k = 0; k < SD; k++) { const a = i * (SD + 1) + k, b = a + SD + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } meshes.push(['Body', build(scene, 'henaBody', { position: [pos, 3], ring: [ring, 4] }, idx)]); }
  // ---- HEAD, EYES
  { const h = part(phone ? 'headLite' : 'head'); meshes.push(['Head', build(scene, 'henaHead', { position: [h.p, 3], normal: [h.n, 3], a: [h.a, 4], face: [h.face, 4], part: [h.part, 3] }, h.i)]);
    const b = CreateSphere('x', { segments: 10, diameter: 2 }, scene), P = b.getVerticesData('position'), I = b.getIndices(), n = P.length / 3; b.dispose(); meshes.push(['Eye', build(scene, 'henaEyes', { position: [[...P, ...P], 3], side: [[...Array(n).fill(1), ...Array(n).fill(-1)], 1] }, [...I, ...Array.from(I, x => x + n)])]); }
  // ---- LEGS, PAWS, WHISKERS: one mesh
  { const D = { p: [], n: [], part: [], limb: [], a: [] }, idx = []; const tube = (c, kind, rows, sides, from = 0) => { const o = D.p.length / 3; for (let i = 0; i <= rows; i++) for (let k = 0; k <= sides; k++) { D.p.push(0, 0, 0); D.n.push(0, 1, 0); D.part.push(0, 0, 0); D.a.push(1, 0, 0, 0); D.limb.push(c, from + (1 - from) * i / rows, k / sides * 6.28318, kind); } for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) { const a = o + i * (sides + 1) + k, b = a + sides + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
    for (let c = 0; c < 4; c++) tube(c, 0, phone ? 14 : 22, phone ? 9 : 14); for (let c = 4; c < 6; c++) tube(c, 2, phone ? 22 : 34, 5);
    const w = part(phone ? 'pawLite' : 'paw'), n = w.p.length / 3; for (let c = 0; c < 4; c++) { const o = D.p.length / 3; D.p.push(...w.p); D.n.push(...w.n); D.part.push(...w.part); D.a.push(...w.a); for (let i = 0; i < n; i++) D.limb.push(c, 0, 0, 3); for (let i = 0; i < w.i.length; i += 3) c % 2 ? idx.push(w.i[i] + o, w.i[i + 2] + o, w.i[i + 1] + o) : idx.push(w.i[i] + o, w.i[i + 1] + o, w.i[i + 2] + o); }
    meshes.push(['Limb', build(scene, 'henaLimbs', { position: [D.p, 3], normal: [D.n, 3], part: [D.part, 3], limb: [D.limb, 4], a: [D.a, 4] }, idx)]); }
  // ---- FEATHERS: ribbons. Longest at the back of the skull, a ridge of them down her back, a great spray at the tail
  { const pos = [], fa = [], fb = [], fc = [], idx = [], K = phone ? PLUMES.phone : 1, seg = phone ? 7 : 10; const plume = (s, th, len, wide, kind, at = [0, 0, 0]) => { const sd = rnd(), o = pos.length / 3, SEG = kind === 2 ? 14 : kind === 1 ? seg + (phone ? 1 : 3) : seg; for (let i = 0; i <= SEG; i++) for (const x of [-1, 0, 1]) { pos.push(0, 0, 0); fa.push(s, th, len, sd); fb.push(x, i / SEG, wide, kind); fc.push(...at); } for (let i = 0; i < SEG; i++) for (const q of [0, 1]) { const a = o + i * 3 + q, b = a + 3; idx.push(a, a + 1, b, a + 1, b + 1, b); } };
    for (let i = 0, n = Math.round(PLUMES.crest * K * LONG); i < n; i++) { const s = .035 + .84 * (i + rnd() * .5) / n, r = thick(s), big = .55 + .75 * smooth((.22 - s) / .2) + .30 * smooth((s - .6) / .3); plume(s, (i % 5 - 2) * (.17 + .09 * rnd()), (2.1 + 1.9 * rnd()) * big * GROW, (.12 + .08 * rnd()) * (.7 + .5 * r) * GROW * .8 * (phone ? 1.25 : 1), 0); }
    const M = Math.round(PLUMES.mane * K); for (let i = 0; i < M; i++) { const layer = i % 4, crown = Math.abs((i / M * 2 - 1) * 2.25) < .40 && layer < 2; if (crown) { rnd(); rnd(); rnd(); rnd(); continue; } const a = (i / M * 2 - 1) * 2.25 + (rnd() - .5) * .22, z = [.36, .10, -.18, -.42][layer] + (rnd() - .5) * .1, up = Math.cos(a), out = Math.sin(a), rad = [.47, .53, .54, .50][layer]; plume(0, a, (3.4 + 3.4 * rnd()) * GROW * (.78 + .34 * Math.max(0, up)) * [.72, .9, 1.05, 1.15][layer], (.17 + .12 * rnd()) * GROW * (phone ? 1.35 : 1), 1, [out * rad * 1.02, .16 + up * rad * .98, z]); }
    for (let i = 0, n = Math.round(PLUMES.tail * K); i < n; i++) { const f = i / n; plume(.70 + .225 * f, i * 2.4, (3.4 + 5.6 * rnd()) * GROW * (.55 + .45 * f), (.17 + .15 * rnd()) * GROW * (phone ? 1.25 : 1), 2); }
    for (let i = 0; i < PLUMES.beard; i++) { const sd = i % 2 ? 1 : -1, chin = i < 12, f = rnd(); chin ? plume(0, 0, (.95 + .9 * rnd()) * GROW, .05 + .05 * rnd(), 3, [sd * .07 * rnd(), -.38 + .03 * rnd(), 2.14 - .30 * f]) : plume(0, 0, (1.2 + 1.5 * rnd()) * GROW, .07 + .06 * rnd(), 3, [sd * (.30 + .10 * f), -.34 + .10 * f, .75 - 1.0 * f]); }   // a tuft on the chin, and a fall from the corners of the jaw
    for (let c = 0; c < 4; c++) for (let i = 0; i < PLUMES.tuft; i++) plume(0, (i / (PLUMES.tuft - 1) - .5) * 2, (c < 2 ? 1.8 : 2.2) * GROW * (.7 + .6 * rnd()), (.11 + .06 * rnd()) * GROW, 4, [c, 0, 0]);
    meshes.push(['Feather', build(scene, 'henaFeathers', { position: [pos, 3], fa: [fa, 4], fb: [fb, 4], fc: [fc, 3] }, idx)]); }

  // ---- HER ARMOUR (she grew it) and THE HARNESS (the Voice made it)
  meshes.push(['Plate', plates(scene, thick, phone, rnd)]); { const h = part('tackle'); meshes.push(['Tackle', tackle(scene, { p: h.p, n: h.n, a: h.a, i: h.i }, thick)]); }

  // ---- DRESS HER: her paint, her ink line, her faint aura
  const mats = []; const put = (m, k, pass, ink) => { const mat = wear(scene, k, pass, ink); m.material = mat; mats.push(mat); return mat; };
  for (const [k, m] of [...meshes]) { m.parent = root; put(m, k, ''); if (k === 'Body' || k === 'Head' || k === 'Limb') { const h = k === 'Head' && phone && part('headInk'), o = h ? build(scene, 'henaHeadInk', { position: [h.p, 3], normal: [h.n, 3], a: [h.a, 4], face: [h.face, 4], part: [h.part, 3] }, h.i) : m.clone(m.name + 'Ink', root); o.parent = root; o.alwaysSelectAsActiveMesh = true;                  // (a phone's outline of her head is a lighter copy: it is only ever a thin line)
      put(o, k, 'INK', 1.15); if (h) o.material.sideOrientation = null; meshes.push([k + 'Ink', o]); } if (k === 'Body' || k === 'Head' && !phone) { const o = m.clone(m.name + 'Aura', root); o.alwaysSelectAsActiveMesh = true; o.renderingGroupId = 0; put(o, k, 'AURA'); meshes.push([k + 'Aura', o]); } }

  const spine = new Serpent(JOINTS, SIZE.length, thick), face = new Face(eye), limbs = new Limbs(spine), me = { root, meshes, mats, spine, face, limbs, eye, SIZE,
    head: { p: new Vector3(0, 0, 0), q: Quaternion.Identity(), m: Matrix.Identity(), fwd: new Vector3(0, 0, 1), up: Vector3.Up(), v: new Vector3() }, mood: 'calm', before: 'calm', sweep: 2, glow: .28, puff: .85, power: 0, t: 0, drag: new Vector3(), dv: {}, ease: {}, orb: { at: new Vector3(), col: new Vector3(.3, .6, 1), r: .385 * PAW[0] }, breath: 0, charge: { on: false, time: 3.2, p: 0, k: 0, x: 2, y: 0 }, guard: { on: false, x: -.2, y: 0 }, effort: new Effort(), crown: new Vector3(...meta.crown), hoop: new Vector3(...meta.hoop), ridge: meta.ridge,
    light: { sun: new Vector3(.4, .7, -.5), sunCol: new Vector3(1.02, .95, .84), sky: new Vector3(.42, .50, .62), ground: new Vector3(.30, .28, .30), fog: new Vector3(.8, .8, .85), fogR: new Vector4(150, 640, 1, 0), wet: 0, aura: .5, flash: 0 } };
  const table = Object.fromEntries(Object.entries(MOODS).map(([k, m]) => [k, { pal: KEYS.flatMap(c => linear(m[c])), iris: m.iris.map(linear), orb: linear(m.orb), fire: m.fire.map(linear), blaze: (m.blaze || MOODS.calm.blaze).map(linear) }])); me.table = table;
  const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k); let iris = table.calm.iris.map(x => [...x]), fury = 0; me.palette = table.calm;
  // a new mood runs down her from the nose to the tail
  me.feel = (name, now) => { if (!MOODS[name] || (name === me.mood && !now)) return; me.before = me.sweep > .7 ? me.mood : me.before; me.mood = name; me.sweep = now ? 2 : -.42; face.feel(MOODS[name].face); };
  const sp = new Float32Array(JOINTS * 4), su = new Float32Array(JOINTS * 3), ch = new Float32Array(CHAINS * CHAIN * 4), cref = new Float32Array(CHAINS * 3), pq = new Float32Array(16), curl = new Float32Array(16), limbS = Float32Array.from([LEGS[0].s, LEGS[1].s, LEGS[2].s, LEGS[3].s, -.2, -.2]);
  me.tick = (dt, wave) => { me.t += dt; const h = me.head, now = MOODS[me.mood], T = table[me.mood]; Matrix.ComposeToRef(HEAD, h.q, h.p, h.m); h.fwd = new Vector3(0, 0, 1).applyRotationQuaternion(h.q); h.up = new Vector3(0, 1, 0).applyRotationQuaternion(h.q); spine.headUp = h.up;
    const E = me.effort; E.tick(dt, me.charge.on ? me.charge.p : 0, face.fire); spine.shock = E.shock; spine.shockK = E.shockK; spine.step(dt, h, wave); limbs.tick(dt, h, me); face.tick(dt, h.m); me.sweep = Math.min(2, me.sweep + dt * (me.sweep < .1 ? .55 : .85)); glide(me, me.ease, 'glow', now.glow + me.power * .9, 2.5, dt); glide(me, me.ease, 'puff', now.puff + face.fire * .35, 2.2, dt); const kk = near(dt, 2.4); iris = iris.map((c, i) => mix(c, T.iris[i], kk)); fury += ((me.mood === 'furious' ? 1 : 0) - fury) * near(dt, 3.2); me.fury = fury;
    const want = h.v.scale(-.030); if (want.length() > .85) want.normalize().scaleInPlace(.85); want.y -= .04; { const f = h.fwd, k = E.pull * (E.pull > 0 ? .62 : .50); want.x += f.x * k; want.y += f.y * k; want.z += f.z * k; }                                                   // air going in pulls her mane forward, the blast throws it back
    for (const k of ['x', 'y', 'z']) glide(me.drag, me.dv, k, want[k], 3, dt); me.breath += dt * (.75 + .5 * me.power);
    // THE CHARGE climbs in steps, like plates lighting one by one: a step, a tiny wait, a step. Off: it drains away all at once
    { const c = me.charge; if (c.on) { c.p = Math.min(1, c.p + dt / c.time); c.k += (1 - c.k) * near(dt, 4); } else { c.k += (0 - c.k) * near(dt, 1.7); if (c.k < .01) c.p = 0; } const q = c.p * 14, step = (Math.floor(q) + smooth(Math.min(1, (q % 1) / .5))) / 14; c.x = 1.12 - 1.36 * step; c.y = c.k; }
    { const g = me.guard; if (g.on) { g.x = Math.min(1.25, g.x + dt * .62); g.y += (1 - g.y) * near(dt, 6); } else g.y += (0 - g.y) * near(dt, 1.5); }                                       // her scales: up in a wave, down all together, slowly
    spine.P.forEach((p, i) => { sp[i * 4] = p.x; sp[i * 4 + 1] = p.y; sp[i * 4 + 2] = p.z; sp[i * 4 + 3] = spine.r[i]; const u = spine.U[i]; su[i * 3] = u.x; su[i * 3 + 1] = u.y; su[i * 3 + 2] = u.z; }); limbs.write(ch, cref, pq, curl); me.palette = T; };
  const V = a => new Vector3(...a), pals = {}; const eyeAt = V(eye.at), eyeOut = V(eye.out);
  for (const m of mats) m.onBindObservable.add(() => { const e = m.getEffect(), L = me.light, h = me.head; if (!e) return; const cam = scene.activeCamera.globalPosition; e.setVector3('eye', cam); e.setFloat('t', me.t); e.setArray4('sp', sp); e.setArray3('su', su); e.setArray4('ch', ch); e.setArray3('cref', cref); e.setArray4('pq', pq); e.setArray4('curl', curl); e.setArray('limbS', limbS); e.setMatrix('head', h.m); e.setFloat4('mv', ...face.mv); e.setFloat4('lids', ...face.lids); e.setFloat('jawA', face.jaw); e.setVector3('eyeAt', eyeAt); e.setVector3('eyeOut', eyeOut); e.setFloat('eyeR', eye.r); e.setVector3('drag', me.drag); e.setFloat4('puff', me.puff, face.sleepK * -.5, me.windy || 0, 0); e.setFloat('len_', SIZE.length); e.setFloat('round_', SIZE.scalesRound); { const c = me.charge, late = smooth((c.p - .55) / .45); const E = me.effort, g_ = E.gulpK, up = E.gulp; e.setFloat2('breath', (.05 * Math.sin(me.breath * 2) + .26 * E.chest) * (1 - g_) + g_ * .30 * Math.sin(Math.min(1, up * 1.15) * Math.PI), (.20 - .15 * late * c.k * E.slam) * (1 - g_) + g_ * (.20 - .20 * up)); e.setFloat('chest', E.chest * (1 - late * E.slam * .5)); e.setFloat2('charge', c.x, c.y); e.setFloat('slam', E.slam); const g = me.guard, rest = .52 * fury; e.setFloat2('guard', g.y > rest ? g.x : 2, Math.max(g.y, rest) * (1 - .9 * E.slam * (1 - fury * .4))); }      // the last of it is a swelling that rises up her throat
    
    e.setVector3('sunDir', L.sun); e.setVector3('sunCol', L.sunCol); e.setVector3('skyCol', L.sky); e.setVector3('groundCol', L.ground); e.setVector3('fogCol', L.fog); e.setVector4('fogR', L.fogR); e.setVector3('orbAt', me.orb.at); e.setVector3('orbCol', me.orb.col); e.setFloat('sweep', me.sweep); e.setFloat('glow', me.glow); e.setFloat('wet', L.wet); e.setFloat('aura', L.aura * (.55 + .8 * me.glow)); e.setArray3('palA', table[me.before].pal); e.setArray3('palB', table[me.mood].pal); e.setFloat3('irisA', ...iris[0]); e.setFloat3('irisB', ...iris[1]); e.setVector3('gazeL', face.gaze[0]); e.setVector3('gazeR', face.gaze[1]); e.setFloat('pupil', face.pupil); e.setFloat('fury', fury); e.setFloat('shine', 1 - face.sleepK * .8); });
  me.mouth = () => Vector3.TransformCoordinates(new Vector3(0, -.12, 2.25), me.head.m); me.eyes = () => Vector3.TransformCoordinates(new Vector3(0, .4, .95), me.head.m); me.brace = (on = true) => { if (on && !me.guard.on) me.guard.x = -.2; me.guard.on = on; }; me.harness = on => meshes.find(([k]) => k === 'Tackle')[1].setEnabled(on); me.show = on => root.setEnabled(on); return me;
}
