// SKREE'S SHOWCASE (next/?skree): every move on a button, and one button that plays the whole show over the story's island.
// It only shows him. Explore and the campaign never load this file. It borrows the campaign's island, the real Runner, and the game's light.
//   MOVES     each button: where he flies (a list of points), how he holds himself (POSES in world/skreeBody.js), where the camera sits
//   PILOT     turns those points into one smooth flight. He leans into a turn by exactly as much as the turn is hard, like a real aircraft
//   RIDER     the Runner in the saddle: he crouches into speed, sits up in a glide
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { painterly, setPaintLite } from './style/painterly.js';
import { tryPacks } from './style/packs.js';
import { setupPost } from './style/post.js';
import { makeSky } from './world/sky.js';
import { loadCharKit } from './world/chars.js';
import { Hero } from './world/character.js';
import { runnerCape } from './world/cape.js';
import { buildIsland } from './campaign/build.js';
import { groundAt } from './campaign/island.js';
import { loadSkree, SKREE } from './world/skree.js';
import { makeBody, glide } from './world/skreeBody.js';
import { makeAura, makeTrails, makeSpeedLines } from './world/skreeAura.js';

const V = (x, y, z) => new Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, near = (dt, k) => 1 - Math.exp(-dt * k);
const MEADOW = { x: -24, z: 111, r: 13 }, MAST = V(40, 0, -3), LEDGE = V(-80, 0, 9);            // where he walks, what he strikes, where the Runner calls him from
const HIGH = 4.6;                                                                               // his middle is this far above his feet: he turns round it in the air

// ---- THE MOVES. points: [x, y, z,  direction x, y, z,  speed in m/s,  pose].  cam: [round him in degrees (0 = behind), height angle, distance]
const ring = (cx, cy, cz, r, from, to, n, v, pose, dy = 0) => Array.from({ length: n }, (_, i) => { const a = from + (to - from) * (i + 1) / n, s = Math.sign(to - from); return [cx + Math.cos(a) * r, cy + dy * (i + 1) / n, cz + Math.sin(a) * r, -Math.sin(a) * s, dy * .004, Math.cos(a) * s, v, pose]; });
export const MOVES = {
  soar:   { say: 'Soar', cam: [118, 82, 27], loop: true, path: () => ring(-10, 46, -6, 78, -2.6, -2.6 + Math.PI * 2, 10, 21, 'soar') },
  fly:    { say: 'Fly', cam: [-104, 86, 27], path: () => [[-60, 34, -30, 1, .1, .1, 24, 'fly'], [10, 42, -26, 1, .12, 0, 24, 'fly'], [80, 52, -10, .8, .1, .6, 25, 'fly'], [128, 60, 60, 0, .05, 1, 24, 'fly'], [70, 64, 120, -1, 0, .1, 24, 'soar']] },
  bank:   { say: 'Bank', cam: [-142, 70, 27], path: () => [[70, 50, -10, .9, 0, .2, 30, 'fly'], ...ring(112, 42, 32, 35, -1.7, 3.6, 8, 31, 'bank'), [60, 44, 60, -.5, 0, .9, 31, 'bank'], ...ring(30, 44, 66, 30, .2, 0, 1, 31, 'bank'), [-30, 48, 40, -1, 0, -.3, 28, 'soar']] },
  dive:   { say: 'Dive', cam: [104, 80, 27], path: () => [[-70, 120, -60, .8, .5, -.1, 26, 'climb'], [-30, 138, -64, .9, -.1, 0, 20, 'soar'], [4, 112, -66, .32, -1, 0, 46, 'dive'], [20, 20, -68, .16, -1, 0, 74, 'dive'], [44, -26, -70, 1, -.16, 0, 66, 'speed'], [120, -22, -64, 1, .15, .1, 52, 'soar'], [170, 14, -30, .5, .5, .6, 36, 'climb']] },
  strike: { say: 'Claw strike', cam: [118, 86, 25], strike: true, path: () => [[-62, 74, -30, .8, -.1, .2, 28, 'soar'], [-26, 62, -14, .8, -.6, .1, 40, 'dive'], [2, 34, -5, .72, -.66, 0, 42, 'dive'], [28, 14, -3, .84, -.5, 0, 28, 'strike'], [40, 9.8, -3, 1, .12, 0, 19, 'strike'], [68, 26, -9, .8, .6, -.2, 24, 'climb'], [110, 44, -34, .9, .3, -.2, 27, 'fly']] },
  speed:  { say: 'Speed', cam: [138, 86, 24], burn: true, path: () => [[-190, -26, -70, .9, -.2, 0, 60, 'dive'], [-90, -34, -56, 1, 0, 0, 92, 'speed'], [60, -32, -52, 1, 0, .1, 105, 'speed'], [190, -26, -20, .7, .1, .6, 100, 'speed'], [214, 0, 90, -.2, .3, .9, 80, 'speed'], [140, 50, 190, -.9, .2, .1, 46, 'fly'], [40, 60, 200, -1, 0, -.1, 30, 'soar']] },
  rescue: { say: 'Rescue', rescue: true },
};
const GROUND = { stand: ['Stand', 'Idle', 0], rear: ['Rear up', 'Idle', 0], roar: ['Roar', 'Roar', 0], sit: ['Sit', 'Sit', 0], walk: ['Walk', 'Walk', 3.4], run: ['Run', 'Run', 13] };
const SHOW = [['rear', 5.5], ['takeoff'], ['fly'], ['bank'], ['dive'], ['speed'], ['strike'], ['rescue'], ['soar', 9]];

export async function skreeShow(engine, tier, { assets = '../assets/', glb = 'skree.glb', sfx = './sfx/' } = {}) {
  setPaintLite(!!tier.phone); const scene = new Scene(engine); scene.clearColor = new Color4(.86, .78, .70, 1); scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 150; scene.fogEnd = 640; scene.skipPointerMovePicking = true; await tryPacks(scene, tier);
  const fill = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); fill.intensity = 1.15; fill.diffuse = new Color3(.78, .85, 1); fill.groundColor = new Color3(.62, .54, .50);
  const sun = new DirectionalLight('sun', new Vector3(.55, -.62, .42), scene); sun.diffuse = new Color3(1, .88, .72); sun.intensity = 2.7; sun.autoUpdateExtends = false; sun.shadowFrustumSize = 60; sun.shadowMinZ = 1; sun.shadowMaxZ = 260;
  const sg = tier.shadows ? new ShadowGenerator(tier.name === 'HIGH' ? 2048 : 1024, sun) : null; if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .003; sg.normalBias = .02; }
  const cast = m => sg?.addShadowCaster(m, false), island = buildIsland(scene, { cols: [], cast }), dome = makeSky(scene, sun, tier); scene.fogColor = Color3.FromArray(dome.haze());
  const cam = new ArcRotateCamera('cam', 1, 1.3, 26, Vector3.Zero(), scene); cam.attachControl(engine.getRenderingCanvas(), true); cam.lowerRadiusLimit = 7; cam.upperRadiusLimit = 70; cam.minZ = .15; cam.maxZ = 1400; cam.fov = .85; cam.panningSensibility = 0; cam.wheelDeltaPercentage = cam.pinchDeltaPercentage = .01; cam.lowerBetaLimit = .15; cam.upperBetaLimit = 2.5;

  // ---- WHO'S IN IT
  const skree = await loadSkree(scene, tier, glb), body = makeBody(skree), carry = new TransformNode('skreeCarry', scene), aura = makeAura(scene, skree, tier), trails = makeTrails(scene, skree.tips), lines = makeSpeedLines(scene, tier.phone ? 40 : 80);
  skree.root.parent = carry; carry.rotationQuaternion = Quaternion.Identity(); cast(skree.hide);
  const kit = await loadCharKit(scene, assets, tier), hero = new Hero(kit, { skin: 'dark' }); hero.capes = runnerCape(hero); for (const m of hero.meshes) cast(m); hero.root.rotationQuaternion = Quaternion.Identity(); hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop');
  const bone = n => hero.nodes[n + '_' + hero.tag] || Object.values(hero.nodes).find(x => x.name.startsWith(n + '_'));

  // THE MAST he strikes: a Watch training post, iron with a lit ring. It breaks, and builds itself again for next time
  const iron = painterly(scene, 'mast', Color3.FromHexString('#4a4648')), lit = new StandardMaterial('mastLit', scene); lit.disableLighting = true; lit.emissiveColor = new Color3(1, .16, .16);
  const bits = []; const bit = (m, x, y, z, mat = iron) => { m.position.set(MAST.x + x, MAST.y + y, MAST.z + z); m.material = mat; cast(m); bits.push({ m, home: m.position.clone(), v: V(0, 0, 0), s: V(0, 0, 0) }); };
  for (let i = 0; i < 5; i++) bit(CreateBox('mast', { width: .9 - .1 * i, height: 1.02, depth: .9 - .1 * i }, scene), 0, .5 + i, 0); for (const s of [-1, 1]) { bit(CreateBox('mast', { width: 1.6, height: .3, depth: .3 }, scene), s * 1.1, 4.1, 0); bit(CreateBox('mast', { width: .3, height: 1.3, depth: .3 }, scene), s * 1.8, 4.6, 0); } bit(CreateTorus('mast', { diameter: 1.7, thickness: .16, tessellation: 20 }, scene), 0, 5.7, 0, lit); bits.at(-1).m.rotation.x = Math.PI / 2;
  let broken = 0; const mend = () => { broken = 0; for (const b of bits) { b.m.position.copyFrom(b.home); b.m.rotation.set(b === bits.at(-1) ? Math.PI / 2 : 0, 0, 0); b.v.setAll(0); } };
  // a ring of force on the ground or in the air: the strike's landing, and his power waking
  const wave = CreateDisc('wave', { radius: 1, tessellation: 48 }, scene), wm = new StandardMaterial('wave', scene); wm.disableLighting = true; wm.emissiveColor = new Color3(1, .22, .2); wm.backFaceCulling = false; wm.alpha = 0; wave.material = wm; wave.setEnabled(false); let waveT = 9, waveBig = 12;
  { const P = [], I = [], n = 48; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P.push(Math.cos(a), Math.sin(a), 0, Math.cos(a) * .86, Math.sin(a) * .86, 0); const q = i * 2, w = (i + 1) % n * 2; I.push(q, w, q + 1, q + 1, w, w + 1); } wave.setVerticesData('position', P, true); wave.setVerticesData('normal', P.map((_, i) => i % 3 === 2 ? 1 : 0), true); wave.setIndices(I); }
  const burst = (p, flat, big = 12) => { wave.position.copyFrom(p); wave.rotationQuaternion = flat ? Quaternion.RotationAxis(Vector3.Right(), Math.PI / 2) : carry.rotationQuaternion.clone(); waveT = 0; waveBig = big; };

  // ---- SOUND: his own roar (Drive: Skree roar v3), wind that rises with his speed, and a push of air on every wing beat. Starts with your first tap
  const snd = { on: true, ctx: null }; const wake = async () => { if (snd.ctx) return; try { const c = snd.ctx = new AudioContext(), out = snd.out = c.createGain(); out.gain.value = snd.on ? .8 : 0; out.connect(c.destination); const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = b; src.loop = true; const f = snd.f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .5; const g = snd.wind = c.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(out); const lf = c.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 210; const fg = snd.beat = c.createGain(); fg.gain.value = 0; src.connect(lf).connect(fg).connect(out); src.start();
    for (const [k, file] of [['roar', 'skree_roar.mp3'], ['hit', 'boom.mp3'], ['burn', 'rushgo.mp3'], ['land', 'land.mp3']]) { const data = typeof sfx === 'string' ? await (await fetch(sfx + file)).arrayBuffer() : sfx[file].slice(0); snd[k] = await c.decodeAudioData(data); } } catch (e) { console.warn('no sound', e); } };
  const play = (k, vol = 1, rate = 1) => { if (!snd[k]) return; const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = snd[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(snd.out); s.start(); };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, { once: true });

  // ---- THE PILOT
  const fly = { on: false, p: V(-10, 46, -84), v: V(20, 0, 0), q: [], seg: null, a: V(0, 0, 0), roll: 0, tilt: 0, turn: 0, climb: 0, face: V(1, 0, 0), up: 0 };
  const leg = pt => { const d = V(pt[3], pt[4], pt[5]).normalize().scale(pt[6]), p1 = V(pt[0], pt[1], pt[2]), v0 = Math.max(6, fly.v.length()), T = Math.max(.35, Vector3.Distance(fly.p, p1) * 1.06 / ((v0 + pt[6]) / 2)); return { p0: fly.p.clone(), v0: fly.v.scale(T), p1, v1: d.scale(T), T, t: 0, pose: pt[7], end: d }; };
  const send = path => { fly.q = path.slice(); fly.seg = null; fly.on = true; };
  const pilot = dt => {
    if (!fly.seg) { if (!fly.q.length) return true; fly.seg = leg(fly.q.shift()); if (body.pose !== fly.seg.pose) body.go(fly.seg.pose); }
    const g = fly.seg; g.t += dt; const u = Math.min(1, g.t / g.T), u2 = u * u, u3 = u2 * u, v0 = fly.v.clone();
    for (const k of ['x', 'y', 'z']) { fly.p[k] = (2 * u3 - 3 * u2 + 1) * g.p0[k] + (u3 - 2 * u2 + u) * g.v0[k] + (3 * u2 - 2 * u3) * g.p1[k] + (u3 - u2) * g.v1[k]; fly.v[k] = ((6 * u2 - 6 * u) * g.p0[k] + (3 * u2 - 4 * u + 1) * g.v0[k] + (6 * u - 6 * u2) * g.p1[k] + (3 * u2 - 2 * u) * g.v1[k]) / g.T; }
    fly.a.x += ((fly.v.x - v0.x) / dt - fly.a.x) * near(dt, 5); fly.a.y += ((fly.v.y - v0.y) / dt - fly.a.y) * near(dt, 5); fly.a.z += ((fly.v.z - v0.z) / dt - fly.a.z) * near(dt, 5);
    if (u >= 1) { fly.v.copyFrom(g.end); fly.seg = null; } return false; };
  const look = new Quaternion(); const TILT = { strike: 62, brake: 30, climb: 6 };                      // how far he leans back from the way he is moving, so claws or feet arrive first
  const right = new Vector3(), sp = {}, side = new Vector3(), upv = new Vector3();
  const attitude = dt => {                                              // which way he points and how far he leans
    const s = fly.v.length() || 1, d = fly.v.scale(1 / s); Vector3.LerpToRef(fly.face, d, near(dt, 7), fly.face); fly.face.normalize(); const steep = Math.abs(fly.face.y);
    Vector3.CrossToRef(Vector3.Up(), fly.face, side); const level = side.length(), hold = right.subtract(fly.face.scale(Vector3.Dot(right, fly.face))).normalize(); if (level > .001) side.scaleInPlace(1 / level); if (camSnap || right.lengthSquared() < .5) hold.copyFrom(side); Vector3.LerpToRef(hold, side, camSnap ? 1 : near(dt, 7 * smooth((level - .12) / .45)), side); side.normalize(); right.copyFrom(side);
    const pull = Vector3.Dot(fly.a, side), lean = clamp(Math.atan2(pull, 9.8 * 1.15), -1.25, 1.25) * (1 - .8 * smooth((steep - .6) / .35)); glide(fly, sp, 'roll', lean, 4.6, dt); glide(fly, sp, 'turn', clamp(-pull / 16, -1, 1), 5, dt); glide(fly, sp, 'climb', fly.face.y, 6, dt);
    glide(fly, sp, 'tilt', (TILT[body.pose] || 0) * Math.PI / 180, 6.5, dt); const tilt = fly.tilt + body.rock * Math.PI / 180; Vector3.CrossToRef(fly.face, side, upv); const nose = fly.face.scale(Math.cos(tilt)).addInPlace(upv.scale(Math.sin(tilt))); Vector3.CrossToRef(nose, side, upv); const u = upv.scale(Math.cos(fly.roll)).add(side.scale(Math.sin(fly.roll))); u.normalize(); Quaternion.RotationQuaternionFromAxisToRef(Vector3.Cross(u, nose).normalize(), u, nose, look); Quaternion.SlerpToRef(carry.rotationQuaternion, look, near(dt, 12), carry.rotationQuaternion);
    const off = new Vector3(0, HIGH, 0).applyRotationQuaternion(carry.rotationQuaternion); const bob = -Math.cos(body.phase) * body.now.beat * .012; carry.position.set(fly.p.x - off.x, fly.p.y - off.y + bob, fly.p.z - off.z); };

  // ---- ON THE GROUND: he goes round a circle in the meadow, or stands on it
  const walk = { a: -Math.PI / 2, v: 0 }; const meadow = dt => { const w = GROUND[S.move]?.[2] ?? 0; walk.v += (w - walk.v) * near(dt, 3); walk.a += walk.v / MEADOW.r * dt; const x = MEADOW.x + Math.cos(walk.a) * MEADOW.r, z = MEADOW.z + Math.sin(walk.a) * MEADOW.r; carry.position.set(x, groundAt(x, z), z);
    fly.face.set(-Math.sin(walk.a), 0, Math.cos(walk.a)); Quaternion.RotationQuaternionFromAxisToRef(Vector3.Cross(Vector3.Up(), fly.face), Vector3.Up(), fly.face, look); Quaternion.SlerpToRef(carry.rotationQuaternion, look, camSnap ? 1 : near(dt, 7), carry.rotationQuaternion); fly.p.set(x, carry.position.y + HIGH, z); fly.v.copyFrom(fly.face).scaleInPlace(Math.max(2, walk.v)); fly.a.setAll(0); fly.roll = fly.turn = fly.climb = 0; };

  // ---- THE RIDER
  const ride = { state: 'ride', t: 0, from: V(0, 0, 0), low: 0, show: true }, tmp = new Matrix(), dirL = new Vector3(), cur = new Vector3(), rq = new Quaternion();
  const point = (n, c, f, u, r, k = 1) => { const b = bone(n), ch = bone(c); if (!b || !ch) return;                  // turn a bone so its child lies that way (f = Skree's forward, u = his up, r = his right)
    const q = carry.rotationQuaternion, w = new Vector3(r, u, f).applyRotationQuaternion(q); b.parent.computeWorldMatrix(true).invertToRef(tmp); Vector3.TransformNormalToRef(w, tmp, dirL); dirL.normalize(); ch.position.applyRotationQuaternionToRef(b.rotationQuaternion, cur); cur.normalize(); Quaternion.FromUnitVectorsToRef(cur, dirL, rq); if (k < 1) Quaternion.SlerpToRef(Quaternion.Identity(), rq, k, rq); rq.multiplyToRef(b.rotationQuaternion, b.rotationQuaternion); };
  const sit = k => { const L = ride.low; point('spine_01', 'spine_02', .30 + .75 * L, 1 - .5 * L, 0, k); point('spine_02', 'spine_03', .30 + .75 * L, 1 - .5 * L, 0, k); point('neck_01', 'Head', .30 + .3 * L, 1, 0, k);
    for (const [s, o] of [['l', -1], ['r', 1]]) { point('thigh_' + s, 'calf_' + s, .86, -.34, .40 * o, k); point('calf_' + s, 'foot_' + s, -.62 - .2 * L, -.80, .02 * o, k); point('upperarm_' + s, 'lowerarm_' + s, .62 + .2 * L, -.66 + .2 * L, .30 * o, k); point('lowerarm_' + s, 'hand_' + s, .92, -.12 - .1 * L, -.10 * o, k); } };
  const seatAt = new Vector3(), HIP = .93; const seat = () => { skree.seat.computeWorldMatrix(true); return seatAt.copyFrom(skree.seat.getAbsolutePosition()); };
  const rider = dt => {
    hero.root.setEnabled(ride.show); if (!ride.show) return; ride.t += dt; hero.update(dt);
    const fast = clamp((fly.v.length() - 26) / 40) * (fly.on ? 1 : 0); ride.low += (Math.max(fast, body.pose === 'dive' ? .9 : 0) - ride.low) * near(dt, 3);
    if (ride.state === 'ride') { const k = smooth(ride.t / .35); const s = seat(), o = new Vector3(0, -HIP, 0).applyRotationQuaternion(carry.rotationQuaternion); hero.root.position.set(s.x + o.x, s.y + o.y, s.z + o.z); Quaternion.SlerpToRef(hero.root.rotationQuaternion, carry.rotationQuaternion, k >= 1 ? 1 : near(dt, 14), hero.root.rotationQuaternion); hero.root.computeWorldMatrix(true); sit(k); }
    else if (ride.state === 'leap') { const T = RES.leap, u = clamp(ride.t / T), s = seat(), o = new Vector3(0, -HIP, 0).applyRotationQuaternion(carry.rotationQuaternion), g = V(ride.from.x, ride.from.y + 5.4 * ride.t - 4.9 * ride.t * ride.t, ride.from.z - 7.6 * ride.t), k = smooth((u - .35) / .65); hero.root.position.set(g.x + (s.x + o.x - g.x) * k, g.y + (s.y + o.y - g.y) * k, g.z + (s.z + o.z - g.z) * k); Quaternion.SlerpToRef(hero.root.rotationQuaternion, carry.rotationQuaternion, near(dt, 3 + 9 * k), hero.root.rotationQuaternion); hero.root.computeWorldMatrix(true); sit(k * k); if (u >= 1) { ride.state = 'ride'; ride.t = .36; play('land', .7); shake = .35; say('Got you.'); } } };

  // ---- THE RESCUE, second by second. He calls, runs, and jumps off the edge of the island before he can see whether anyone is coming
  const RES = { call: .5, run: 1.15, edge: 2.55, leap: 1.05 }; let res = null;
  const rescue = () => { res = { t: 0 }; ride.show = true; ride.state = 'ground'; ride.t = 0; hero.root.position.copyFrom(LEDGE); hero.root.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), Math.PI); hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); hero.root.computeWorldMatrix(true);
    const T = RES.edge + RES.leap, c = V(-80, -5.3, -11.4); fly.p.set(-232, 70, -84); fly.v.set(40, -10, 14); fly.face.copyFrom(fly.v).normalize(); fly.a.setAll(0); trails.clear(); body.go('dive'); body.snap(); fly.on = true;
    const mid = V(-138, 6, -34), t1 = T * .60, t2 = T - t1; fly.q = []; const s1 = { p0: fly.p.clone(), v0: fly.v.scale(t1 * 1.1), p1: mid, v1: V(46, -22, 16).scale(t1), T: t1, t: 0, pose: 'dive', end: V(46, -22, 16) }, s2 = { p0: mid, v0: V(46, -22, 16).scale(t2), p1: c, v1: V(27, 2, 0).scale(t2), T: t2, t: 0, pose: 'soar', end: V(27, 2, 0) }; fly.seg = s1; res.next = s2; };
  const rescueTick = dt => { const r = res; r.t += dt; if (!fly.seg && r.next) { fly.seg = r.next; r.next = null; body.go('soar', { sweep: 22, elbow: 26, up: 24 }); }
    if (r.t > RES.call && !r.called) { r.called = 1; hero.upper('Spell_Simple_Enter'); say('“Skree!”'); play('roar', .5, 1.12); } if (ride.state === 'ground') { if (r.t > RES.run) { if (!r.ran) { r.ran = 1; hero.lower('Sprint_Loop', 1.05); hero.upper('Sprint_Loop'); } hero.root.position.z = LEDGE.z - (LEDGE.z + 0) * Math.pow(clamp((r.t - RES.run) / (RES.edge - RES.run)), 1.25); }
      if (r.t > RES.edge) { ride.state = 'leap'; ride.t = 0; ride.from.copyFrom(hero.root.position); hero.lower('Jump_Loop', 1); hero.upper('Jump_Loop'); } }
    if (!fly.seg && !r.next && !r.away) { r.away = 1; hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); fly.q = [[-34, -4, -34, .8, .35, -.45, 27, 'fly'], [14, 22, -62, .9, .42, -.1, 27, 'climb'], [84, 48, -60, .9, .2, .3, 25, 'fly']]; } };

  // ---- WHAT'S PLAYING
  const S = { move: 'stand', power: false, rider: true, show: null, t: 0, hold: 0 }; let shake = 0, power = 0, hush = 0, holdCam = null, captionT = 0; const ui = makeUi();
  const say = (text, long = 1.8) => { ui.caption.textContent = text; captionT = long; };
  const cut = () => { ui.white.style.transition = 'none'; ui.white.style.opacity = 1; requestAnimationFrame(() => { ui.white.style.transition = 'opacity .5s'; ui.white.style.opacity = 0; }); };
  const toGround = () => { if (!fly.on) return; cut(); fly.on = false; res = null; trails.clear(); body.go('stand'); body.snap(); walk.v = 0; camSnap = true; };
  const toAir = () => { if (fly.on) return; cut(); fly.on = true; fly.p.set(-60, 40, -50); fly.v.set(20, 1, -3); fly.face.copyFrom(fly.v).normalize(); fly.a.setAll(0); trails.clear(); body.go('soar'); body.snap(); camSnap = true; };
  let camSnap = true;
  function start(m) { S.move = m; S.t = 0; userT = 0; if (!res || m !== 'rescue') { res = null; } if (ride.state !== 'ride') { ride.state = 'ride'; ride.t = 1; } hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); ride.show = S.rider; ui.mark(m);
    if (m === 'takeoff') { if (!fly.on) { fly.on = true; body.go('climb'); fly.v.copyFrom(fly.face).scaleInPlace(9).addInPlaceFromFloats(0, 9, 0); const f = fly.face, p = fly.p; send([[p.x + f.x * 24, p.y + 16, p.z + f.z * 24, f.x, .75, f.z, 17, 'climb'], [p.x + f.x * 60 - 10, p.y + 40, p.z + f.z * 40 - 30, f.x * .6, .3, -.8, 23, 'fly'], [40, 60, 20, -.7, 0, -.8, 24, 'soar']]); shake = .4; play('land', .6, .7); } return; }
    if (m === 'land') { if (fly.on) { walk.a = -Math.PI / 2; const y = groundAt(MEADOW.x, MEADOW.z - MEADOW.r) + HIGH; send([[-118, 46, 78, .8, -.1, .4, 24, 'soar'], [-72, 26, 94, 1, -.3, .06, 18, 'soar'], [-42, y + 5, 98, 1, -.32, 0, 11, 'brake'], [MEADOW.x, y, MEADOW.z - MEADOW.r, 1, -.10, 0, 3.4, 'brake']]); } return; }
    if (GROUND[m]) { toGround(); const g = GROUND[m]; body.go(m === 'rear' ? 'rear' : m === 'roar' ? 'open' : 'stand'); skree.now = null; skree.play(g[1], m !== 'roar', m === 'run' ? .82 : 1); if (m === 'rear') play('roar', .9, 1.05); if (m === 'roar') { play('roar', 1); shake = 1.1; hush = 1.6; } return; }
    const M = MOVES[m]; if (m === 'rescue') { cut(); rescue(); camSnap = true; return; } toAir(); send(M.path()); if (m === 'strike') { mend(); S.hit = false; } }
  const press = m => { S.show = null; start(m); say(MOVES[m]?.say || GROUND[m]?.[0] || '', 1.2); };
  const nextInShow = () => { const n = SHOW[S.show]; if (!n) { S.show = null; ui.mark(S.move); return; } if (n[0] === 'rescue') S.rider = true; if (n[0] === 'rear') { S.rider = false; toAir(); } else if (n[0] !== 'takeoff' || S.show > 1) S.rider = n[0] !== 'takeoff' && n[0] !== 'rescue' ? true : S.rider; ui.mark(); start(n[0]); S.hold = n[1] || 0; say(MOVES[n[0]]?.say || GROUND[n[0]]?.[0] || 'Take off', 1.4); };

  // ---- THE CAMERA: follows him by itself. Drag to look round him; it drifts back when you let go
  let userT = 0; const canvas = engine.getRenderingCanvas(), c = { yaw: 0, off: 0, beta: 1.3, r: 26, at: V(0, 0, 0), up: .6, a: 0 }, cv = {}; let dragging = false; canvas.addEventListener('pointerdown', () => { dragging = true; }); addEventListener('pointerup', () => { dragging = false; }); canvas.addEventListener('wheel', () => { userT = 5; }, { passive: true });
  const camera = dt => {
    if (dragging) userT = 5; else userT = Math.max(0, userT - dt); const flat = Math.hypot(fly.face.x, fly.face.z), tall = innerHeight > innerWidth ? 1.65 : 1; if (flat > .25) { const y = Math.atan2(-fly.face.z, -fly.face.x); let d = y - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (camSnap) { c.yaw = y; cv.yaw = 0; } else glide(c, cv, 'yaw', c.yaw + d, 3.4, dt); }
    if (camSnap) c.up = S.move === 'rear' ? 2.4 : .6; glide(c, cv, 'up', S.move === 'rear' ? 2.4 : .6, 4, dt); let w = !fly.on ? (S.move === 'rear' ? [122, 88, 21] : S.move === 'roar' ? [148, 90, 17] : [128, 80, 20]) : S.move === 'takeoff' ? [140, 88, 24] : S.move === 'land' ? [150, 84, 24] : MOVES[S.move]?.cam || [118, 82, 27], at = V(fly.p.x, fly.p.y + c.up, fly.p.z);
    // the rescue is filmed from the east, out over the drop: he runs and jumps from right to left, and Skree comes straight at you
    if (res) { const T = RES.edge + RES.leap, h = hero.root.position, k = smooth((res.t - .7) / 2), after = smooth((res.t - T + .25) / 1.1); w = after > .3 ? [118, 80, 23] : null; at = Vector3.Lerp(V(h.x - 2.5 * k, h.y + 1.2 + .6 * k, h.z - 3 * k), at, after); if (!w && userT <= 0) { cam.alpha = .50 - .72 * k; cam.beta = 1.42 - .10 * k; cam.radius = (6.5 + 8 * k) * tall; } }
    c.at.copyFrom(at); cam.target.copyFrom(at);
    if (w && userT <= 0) { const a = c.yaw + w[0] * Math.PI / 180; let d = a - cam.alpha; d = Math.atan2(Math.sin(d), Math.cos(d)); if (camSnap) { cam.alpha = a; cam.beta = w[1] * Math.PI / 180; cam.radius = w[2] * tall; cv.alpha = cv.beta = cv.radius = 0; } else { const to = cam.alpha + d; glide(cam, cv, 'alpha', to, 3.6, dt); glide(cam, cv, 'beta', w[1] * Math.PI / 180, 3.2, dt); glide(cam, cv, 'radius', w[2] * tall, 3.2, dt); } }
    const v = fly.on ? fly.v.length() : 0; cam.fov += (.85 + clamp((v - 30) / 90) * .34 + power * .05 - cam.fov) * near(dt, 3); shake *= Math.exp(-dt * 3.2); const j = shake * .35 + power * clamp((v - 50) / 60) * .05; if (j > .002) cam.target.addInPlaceFromFloats((Math.random() - .5) * j, (Math.random() - .5) * j, (Math.random() - .5) * j);
    const y = c.at.y + Math.cos(cam.beta) * cam.radius, gx = c.at.x + Math.cos(cam.alpha) * Math.sin(cam.beta) * cam.radius, gz = c.at.z + Math.sin(cam.alpha) * Math.sin(cam.beta) * cam.radius, g = groundAt(gx, gz) + 1; if (y < g) cam.beta = Math.acos(clamp((g - c.at.y) / cam.radius, -1, 1)); camSnap = false; };

  // ---- EVERY FRAME
  const frame = dt => {
    S.t += dt; island.update(dt); skree.grounded = !fly.on; const wantPower = S.power || (fly.on && MOVES[S.move]?.burn) || (S.show !== null && S.move === 'dive' && body.pose !== 'climb' && S.t > 3) || hush > 0 ? 1 : 0; if (wantPower && power < .02 && !waveLock) { play('burn', .6, .8); burst(fly.p, false, 13); waveLock = true; } if (!wantPower && power < .05) waveLock = false; hush = Math.max(0, hush - dt); power += (wantPower - power) * near(dt, wantPower ? 3.2 : 1.8); skree.power = power;
    if (res) rescueTick(dt);
    if (fly.on) { const boost = S.power && !res && S.move !== 'land' && S.move !== 'strike' ? 1.45 : S.show !== null && !res && S.move !== 'takeoff' ? 1.3 : 1; if (pilot(dt * boost)) { if (S.move === 'land') { fly.on = false; walk.v = 0; S.move = 'stand'; body.go('stand'); skree.now = null; skree.play('Idle'); shake = .5; play('land', .8, .7); ui.mark('stand'); } else if (S.show !== null && !MOVES[S.move]?.loop) { S.show++; nextInShow(); } else if (MOVES[S.move]?.loop) send(MOVES[S.move].path()); else { S.move = 'soar'; res = null; ui.mark('soar'); send(MOVES.soar.path()); } } if (fly.on) attitude(dt); } else meadow(dt);
    if (S.show !== null && S.hold && S.t > S.hold) { S.show++; S.hold = 0; nextInShow(); }
    if (S.move === 'roar' && S.t > 2.4 && S.show === null) { S.move = 'stand'; body.go('stand'); skree.play('Idle'); ui.mark('stand'); }
    skree.rest(dt); body.tick(dt, { turn: fly.turn, climb: fly.climb }); skree.tick(dt); carry.computeWorldMatrix(true); for (const n of [skree.seat, ...skree.tips]) n.computeWorldMatrix(true); rider(dt);
    // the strike lands: the mast breaks, the ground answers
    if (S.move === 'strike' && !S.hit && fly.on && fly.p.x > MAST.x - 3.6 && fly.p.y < 16) { S.hit = true; broken = .01; shake = 1.6; play('hit', 1); burst(V(MAST.x, .15, MAST.z), true, 15); for (const b of bits) { b.v.set(14 + Math.random() * 12, 2 + Math.random() * 9, (Math.random() - .5) * 16); b.s.set(Math.random() * 9 - 4, Math.random() * 9 - 4, Math.random() * 9 - 4); } }
    if (broken) { broken += dt; for (const b of bits) { b.v.y -= 20 * dt; b.m.position.addInPlace(b.v.scale(dt)); const g = groundAt(b.m.position.x, b.m.position.z) + .25; if (b.m.position.y < g && g > -100) { b.m.position.y = g; b.v.y *= -.32; b.v.x *= .7; b.v.z *= .7; b.s.scaleInPlace(.6); } b.m.rotation.addInPlace(b.s.scale(dt)); } if (broken > 9) mend(); }
    if (waveT < .8) { waveT += dt; const k = waveT / .8; wave.setEnabled(k < 1); wave.scaling.setAll(.5 + waveBig * (1 - Math.pow(1 - k, 3))); wm.alpha = .7 * (1 - k) ** 1.6; }
    const v = fly.on ? fly.v.length() : 0; camera(dt); const vel = fly.on ? fly.v : fly.face.scale(walk.v); aura.tick(dt, power, vel); trails.tick(dt, fly.on ? clamp((v - 24) / 26) * (body.now.beat < 20 ? 1 : .3) : 0, power); lines.tick(dt, clamp((v - 42) / 45), vel, power); sun.position.set(Math.round(fly.p.x / 2) * 2, Math.round(fly.p.y / 2) * 2, Math.round(fly.p.z / 2) * 2).subtractInPlace(sun.direction.scale(110));
    if (snd.wind) { const now = snd.ctx.currentTime; snd.wind.gain.setTargetAtTime(fly.on ? .03 + clamp(v / 100) * .32 : .012, now, .15); snd.f.frequency.setTargetAtTime(300 + v * 16, now, .15); snd.beat.gain.setTargetAtTime(Math.max(0, -Math.cos(body.phase)) * clamp(body.now.beat / 36) * .9, now, .04); }
    if ((captionT -= dt) < 0) ui.caption.style.opacity = 0; else ui.caption.style.opacity = 1; };
  let waveLock = false; scene.onBeforeRenderObservable.add(() => { if (!scene.manual) frame(clamp(engine.getDeltaTime() / 1000, .001, .05)); });

  // ---- THE BUTTONS
  function makeUi() { const css = document.createElement('style'); css.textContent = `#sk{position:fixed;left:0;right:0;bottom:0;padding:0 0 max(10px,env(safe-area-inset-bottom));z-index:9;font:600 15px/1 system-ui,sans-serif;color:#ece7df;pointer-events:none}#sk .row{display:flex;gap:6px;justify-content:safe center;overflow-x:auto;padding:3px 12px;pointer-events:auto;scrollbar-width:none}
#sk button{flex:none;min-height:42px;padding:0 13px;border:0;border-radius:3px;background:#1d1a1dd9;color:inherit;font:inherit;cursor:pointer}#sk button[aria-pressed=true]{background:#ece7df;color:#1d1a1d}#sk .hot[aria-pressed=true],#sk .play{background:#c3142b;color:#fff}#sk button:focus-visible{outline:3px solid #ff5a4a;outline-offset:-3px}
#skcap{text-align:center;font-size:clamp(20px,4vw,30px);color:#fff;text-shadow:0 1px 10px #000a,0 0 2px #000;padding-bottom:12px;opacity:0;transition:opacity .3s}#skwhite{position:fixed;inset:0;background:#f3ece4;opacity:0;pointer-events:none;z-index:8}`; document.head.appendChild(css);
    const box = document.createElement('div'), white = document.createElement('div'); box.id = 'sk'; white.id = 'skwhite'; const btn = (id, text, cls = '') => `<button id="sk-${id}" class="${cls}" aria-pressed="false">${text}</button>`;
    box.innerHTML = `<div id="skcap" role="status"></div><div class="row">${btn('play', 'Play the show', 'play')}${btn('power', 'Power', 'hot')}${btn('rider', 'Rider', '')}${btn('sound', 'Sound', '')}</div><div class="row">${Object.entries(MOVES).map(([k, m]) => btn(k, m.say)).join('')}${btn('land', 'Land')}</div><div class="row">${Object.entries(GROUND).map(([k, g]) => btn(k, g[0])).join('')}${btn('takeoff', 'Take off')}</div>`; document.body.append(white, box);
    const on = (id, v) => box.querySelector('#sk-' + id).setAttribute('aria-pressed', v), list = [...Object.keys(MOVES), ...Object.keys(GROUND), 'land', 'takeoff'];
    for (const id of list) box.querySelector('#sk-' + id).onclick = () => press(id);
    box.querySelector('#sk-play').onclick = () => { S.show = 0; S.power = false; on('power', false); nextInShow(); }; box.querySelector('#sk-power').onclick = () => { S.power = !S.power; on('power', S.power); }; box.querySelector('#sk-rider').onclick = () => { S.rider = !S.rider; ride.show = S.rider; on('rider', S.rider); }; box.querySelector('#sk-sound').onclick = () => { snd.on = !snd.on; if (snd.out) snd.out.gain.value = snd.on ? .8 : 0; on('sound', snd.on); }; on('rider', true); on('sound', true);
    return { caption: box.querySelector('#skcap'), white, mark(m) { for (const id of list) on(id, id === m); on('rider', S.rider); } }; }

  setupPost(scene, cam, tier); scene.show = { S, start, press, frame, body, skree, fly, ride, hero, carry, cam, MOVES, credit: SKREE.credit, get power() { return power; } };
  // everything he may need is prepared while the loading words are still up, so nothing stutters the first time he burns or dives
  await Promise.race([Promise.all([aura.mesh, trails.mesh, lines.mesh, wave].map(m => m.material.forceCompilationAsync(m).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]);
  fly.on = false; meadow(.001); toAir(); start('soar'); return scene;
}
