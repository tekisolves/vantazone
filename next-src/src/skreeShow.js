// SKREE'S SHOWCASE (next/?skree): every move on a button, and one button that plays the whole show over the story's island.
// It only shows him. Explore and the campaign never load this file. It borrows the campaign's island, the real Runner, and the game's light.
//   MOVES     each button: where he flies (a list of points), how he holds himself (POSES in world/mount/SkreeBody.js), where the camera sits
// The foundation is in src/world/mount and knows nothing about this page:
//   FlightPath  points -> one smooth flight, and how it feels (Motion)        Mind   what he notices and wants to look at
//   BeastBody -> SkreeBody  how he moves                                      Rider, Reins   anyone who can ride, on anything with a saddle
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
import { SkreeBody } from './world/mount/SkreeBody.js';
import { FlightPath } from './world/mount/FlightPath.js';
import { Mind } from './world/mount/Mind.js';
import { Rider } from './world/mount/Rider.js';
import { Reins } from './world/mount/Reins.js';
import { glide, clamp, smooth, near } from './world/mount/spring.js';
import { makeAura, makeTrails, makeSpeedLines } from './world/skreeAura.js';

const V = (x, y, z) => new Vector3(x, y, z);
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
  speed:  { say: 'Speed', cam: [138, 86, 24], burn: true, path: () => [[-206, -24, -68, .95, -.15, .05, 40, 'dive'], [-172, -30, -63, 1, -.04, .05, 19, 'gather'], [-66, -34, -57, 1, 0, .02, 112, 'burst'], [70, -32, -50, 1, 0, .1, 116, 'speed'], [196, -26, -14, .7, .1, .6, 106, 'speed'], [214, 0, 92, -.2, .3, .9, 82, 'speed'], [140, 50, 190, -.9, .2, .1, 46, 'fly'], [40, 60, 200, -1, 0, -.1, 30, 'soar']] },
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
  const cam = new ArcRotateCamera('cam', 1, 1.3, 26, Vector3.Zero(), scene); cam.attachControl(engine.getRenderingCanvas(), true); cam.lowerRadiusLimit = 3; cam.upperRadiusLimit = 70; cam.minZ = .15; cam.maxZ = 1400; cam.fov = .85; cam.panningSensibility = 0; cam.wheelDeltaPercentage = cam.pinchDeltaPercentage = .01; cam.lowerBetaLimit = .15; cam.upperBetaLimit = 2.5;

  // ---- WHO'S IN IT
  const skree = await loadSkree(scene, tier, glb), fly = new FlightPath(), mind = new Mind(fly.motion), body = new SkreeBody(skree, fly.motion, mind), carry = new TransformNode('skreeCarry', scene), aura = makeAura(scene, skree, tier), trails = makeTrails(scene, skree.tips), lines = makeSpeedLines(scene, tier.phone ? 40 : 80);
  skree.root.parent = carry; carry.rotationQuaternion = fly.q; cast(skree.hide);
  const kit = await loadCharKit(scene, assets, tier), hero = new Hero(kit, { skin: 'dark' }); hero.capes = runnerCape(hero); for (const m of hero.meshes) cast(m); hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop');
  const mount = { q: fly.q, motion: fly.motion, ...skree.marks }, rider = new Rider(hero).ride(mount), reins = new Reins(scene, rider, mount);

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
    for (const [k, file] of [['roar', 'skree_roar.mp3'], ['hit', 'boom.mp3'], ['burn', 'rushgo.mp3'], ['gather', 'gather.mp3'], ['land', 'land.mp3']]) { const data = typeof sfx === 'string' ? await (await fetch(sfx + file)).arrayBuffer() : sfx[file].slice(0); snd[k] = await c.decodeAudioData(data); } } catch (e) { console.warn('no sound', e); } };
  const play = (k, vol = 1, rate = 1) => { if (!snd[k]) return; const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = snd[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(snd.out); s.start(); };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, { once: true });

  // ---- FLYING. How far he leans back from the way he moves, so claws or feet arrive first (degrees)
  const TILT = { strike: 62, brake: 30, climb: 6 }; fly.onPose = pose => { if (body.name !== pose) { body.go(pose); if (pose === 'gather') windUp(); if (pose === 'burst') burstOut(); } };
  // THE BURST, wherever it comes from (the Speed move, or the Power button in the middle of anything): wind up, then let go
  const go = { fire: false, coil: 0, push: 1, v: {}, kick: 0 }, windUp = () => { go.fire = false; go.coil = 1; play('gather', .8, .85); after(.25, () => rider.do('nudge')); }, burstOut = () => { go.fire = true; go.coil = 0; go.kick = 1; shake = .7; play('burn', .7, .8); play('land', .5, .6); burst(fly.p, false, 15); };
  const charge = () => { if (!fly.on || res || MOVES[S.move]?.burn) { if (S.power) burstOut(); return; } windUp(); body.want.coil = 1; after(.75, () => { body.want.coil = 0; if (S.power) burstOut(); else go.coil = 0; }); }; const send = path => fly.go(path);
  const sit = () => { const off = new Vector3(0, HIGH, 0).applyRotationQuaternion(fly.q); carry.position.set(fly.p.x - off.x, fly.p.y - off.y - Math.cos(body.phase) * body.now.beat * .012 * body.effort, fly.p.z - off.z); };   // (he turns round his middle, and rides up and down on his own wing beat)

  // WHAT HE CAN NOTICE: how much it pulls at him, and how long before it's interesting again
  const place = (name, x, y, z, pull, every) => mind.world.push({ name, at: () => V(x, y, z), pull, every }); place('mast', MAST.x, 5, MAST.z, 1.1, 9); place('tower', 112, 50, 32, .8, 14); place('falls', 65, -6, 22, .7, 16); place('canal', 8, 0, 60, .5, 20); place('yard', -81, 4, 26, 1, 12); place('hill', 14, 46, 168, .6, 18);
  mind.world.push({ name: 'rider', at: () => hero.root.getAbsolutePosition().add(V(0, 1.5, 0)), pull: .95, every: 13, behind: true });

  // ---- ON THE GROUND: he goes round a circle in the meadow, or stands on it
  const walk = { a: -Math.PI / 2, v: 0 }, look = new Quaternion(); const meadow = dt => { const w = GROUND[S.move]?.[2] ?? 0, m = fly.motion; walk.v += (w - walk.v) * near(dt, 3); walk.a += walk.v / MEADOW.r * dt; const x = MEADOW.x + Math.cos(walk.a) * MEADOW.r, z = MEADOW.z + Math.sin(walk.a) * MEADOW.r; carry.position.set(x, groundAt(x, z), z);
    fly.face.set(-Math.sin(walk.a), 0, Math.cos(walk.a)); Quaternion.RotationQuaternionFromAxisToRef(Vector3.Cross(Vector3.Up(), fly.face), Vector3.Up(), fly.face, look); Quaternion.SlerpToRef(fly.q, look, camSnap ? 1 : near(dt, 7), fly.q); fly.p.set(x, carry.position.y + HIGH, z); fly.v.copyFrom(fly.face).scaleInPlace(Math.max(2, walk.v)); fly.a.setAll(0); fly.roll = fly.tilt = 0;
    const e = near(dt, 5); m.air = 0; m.speed = walk.v; for (const [k, to] of [['turn', walk.v > .5 ? .25 : 0], ['ahead', walk.v > .5 ? .22 : 0], ['climb', 0], ['rollRate', 0], ['load', 1], ['surge', 0]]) m[k] += (to - m[k]) * e; m.stride = S.t * (S.move === 'run' ? 12 : 5); };

  // ---- WHERE THE RUNNER IS: in the saddle, or on his own feet, or in between (the leap)
  const ride = { state: 'ride', t: 0, from: V(0, 0, 0), show: true };
  const people = dt => { hero.root.setEnabled(ride.show); reins.tick(false); if (!ride.show) return; ride.t += dt; hero.update(dt);
    if (ride.state === 'ride') { rider.tick(dt, 1); reins.tick(true); }
    else if (ride.state === 'leap') { const u = clamp(ride.t / RES.leap), k = smooth((u - .35) / .65), s = skree.seat.getAbsolutePosition(), o = new Vector3(0, -.93, 0).applyRotationQuaternion(fly.q), g = V(ride.from.x, ride.from.y + 5.4 * ride.t - 4.9 * ride.t * ride.t, ride.from.z - 7.6 * ride.t);
      hero.root.position.set(g.x + (s.x + o.x - g.x) * k, g.y + (s.y + o.y - g.y) * k, g.z + (s.z + o.z - g.z) * k); Quaternion.SlerpToRef(hero.root.rotationQuaternion, fly.q, near(dt, 3 + 9 * k), hero.root.rotationQuaternion); rider.tick(dt, k * k);
      if (u >= 1) { ride.state = 'ride'; ride.t = .36; play('land', .7); shake = .35; say('Got you.'); after(1.1, () => rider.do('pat')); after(1.5, () => mind.watch('rider', 1.6)); } } };
  // small things that happen a moment later
  const later = []; const after = (s, f) => later.push([s, f]);

  // ---- THE RESCUE, second by second. He calls, runs, and jumps off the edge of the island before he can see whether anyone is coming
  const RES = { call: .5, run: 1.15, edge: 2.55, leap: 1.05 }; let res = null;
  const rescue = () => { res = { t: 0 }; ride.show = true; ride.state = 'ground'; ride.t = 0; hero.limbs.force = null; hero.root.position.copyFrom(LEDGE); hero.root.rotationQuaternion.copyFrom(Quaternion.RotationAxis(Vector3.Up(), Math.PI)); hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); hero.root.computeWorldMatrix(true);
    const T = RES.edge + RES.leap; trails.clear(); fly.place(V(-232, 70, -84), V(40, -10, 14)); fly.go([[-138, 6, -34, 46, -22, 16, 55, 'dive', T * .6], [-80, -5.3, -11.4, 27, 2, 0, 27, 'catch', T * .4], [-34, -4, -34, .8, .35, -.45, 27, 'fly'], [14, 22, -62, .9, .42, -.1, 27, 'climb'], [84, 48, -60, .9, .2, .3, 25, 'fly']]); body.snap(); mind.watch('rider', T); };
  const rescueTick = dt => { const r = res; r.t += dt; if (r.t > RES.call && !r.called) { r.called = 1; hero.upper('Spell_Simple_Enter'); say('“Skree!”'); play('roar', .5, 1.12); }
    if (ride.state === 'ground') { if (r.t > RES.run) { if (!r.ran) { r.ran = 1; hero.lower('Sprint_Loop', 1.05); hero.upper('Sprint_Loop'); } hero.root.position.z = LEDGE.z * (1 - Math.pow(clamp((r.t - RES.run) / (RES.edge - RES.run)), 1.25)); } if (r.t > RES.edge) { ride.state = 'leap'; ride.t = 0; ride.from.copyFrom(hero.root.position); hero.lower('Jump_Loop', 1); hero.upper('Jump_Loop'); } }
    if (ride.state === 'ride' && !r.away) { r.away = 1; hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); } };

  // ---- WHAT'S PLAYING
  const S = { move: 'stand', power: false, rider: true, close: false, show: null, t: 0, hold: 0 }; let shake = 0, power = 0, hush = 0, holdCam = null, captionT = 0; const ui = makeUi();
  const say = (text, long = 1.8) => { ui.caption.textContent = text; captionT = long; };
  const cut = () => { ui.white.style.transition = 'none'; ui.white.style.opacity = 1; requestAnimationFrame(() => { ui.white.style.transition = 'opacity .5s'; ui.white.style.opacity = 0; }); };
  const toGround = () => { if (!fly.on) return; cut(); fly.on = false; res = null; trails.clear(); body.go('stand'); body.snap(); walk.v = 0; camSnap = true; };
  const toAir = () => { if (fly.on) return; cut(); fly.on = true; fly.place(V(-60, 40, -50), V(20, 1, -3)); trails.clear(); body.go('soar'); body.snap(); camSnap = true; };
  let camSnap = true; const toStand = () => { skree.now = null; skree.play('Idle'); };
  const jump = () => { fly.p.y -= 1.2; fly.v.copyFrom(fly.face).scaleInPlace(8).addInPlaceFromFloats(0, 11, 0); fly.fresh = false; fly.spring = {}; const f = fly.face, p = fly.p; send([[p.x + f.x * 24, p.y + 17, p.z + f.z * 24, f.x, .75, f.z, 17, 'climb'], [p.x + f.x * 60 - 10, p.y + 41, p.z + f.z * 40 - 30, f.x * .6, .3, -.8, 23, 'fly'], [40, 60, 20, -.7, 0, -.8, 24, 'soar']]); shake = .4; play('land', .6, .7); };
  function start(m) { S.move = m; if (!S.power) go.fire = false; go.coil = 0; S.t = 0; later.length = 0; S.jump = 0; userT = 0; if (!res || m !== 'rescue') { res = null; } if (ride.state !== 'ride') { ride.state = 'ride'; ride.t = 1; } hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); ride.show = S.rider; ui.mark(m);
    if (m === 'takeoff') { if (!fly.on) { toStand(); body.go('crouch'); S.jump = .55; after(.12, () => rider.do('nudge')); } return; }                                        // down first, then up (the jump is in frame())
    if (m === 'land') { if (fly.on) { walk.a = -Math.PI / 2; const y = groundAt(MEADOW.x, MEADOW.z - MEADOW.r) + HIGH; send([[-118, 46, 78, .8, -.1, .4, 24, 'soar'], [-72, 26, 94, 1, -.3, .06, 18, 'soar'], [-42, y + 5, 98, 1, -.32, 0, 11, 'brake'], [MEADOW.x, y, MEADOW.z - MEADOW.r, 1, -.10, 0, 3.4, 'brake']]); } return; }
    if (GROUND[m]) { toGround(); const g = GROUND[m]; body.go(m === 'rear' ? 'rear' : m === 'roar' ? 'open' : 'stand'); skree.now = null; skree.play(g[1], m !== 'roar', m === 'run' ? .82 : 1); if (m === 'rear') play('roar', .9, 1.05); if (m === 'rear') { mind.startle(.8); rider.do('brace'); } if (m === 'roar') { rider.do('brace'); play('roar', 1); shake = 1.1; hush = 1.6; } return; }
    const M = MOVES[m]; if (m === 'rescue') { cut(); rescue(); camSnap = true; return; } toAir(); send(M.path()); if (m === 'strike') { mend(); S.hit = false; after(1.6, () => mind.watch('mast', 9)); after(3.4, () => rider.do('brace')); } if (m === 'fly') after(.5, () => rider.do('nudge')); }
  const press = m => { S.show = null; start(m); say(MOVES[m]?.say || GROUND[m]?.[0] || '', 1.2); };
  const nextInShow = () => { const n = SHOW[S.show]; if (!n) { S.show = null; ui.mark(S.move); return; } if (n[0] === 'rescue') S.rider = true; if (n[0] === 'rear') { S.rider = false; toAir(); } else if (n[0] !== 'takeoff' || S.show > 1) S.rider = n[0] !== 'takeoff' && n[0] !== 'rescue' ? true : S.rider; ui.mark(); start(n[0]); S.hold = n[1] || 0; say(MOVES[n[0]]?.say || GROUND[n[0]]?.[0] || 'Take off', 1.4); };

  // ---- THE CAMERA: follows him by itself. Drag to look round him; it drifts back when you let go
  let userT = 0; const canvas = engine.getRenderingCanvas(), c = { yaw: 0, off: 0, beta: 1.3, r: 26, at: V(0, 0, 0), up: .6, a: 0 }, cv = {}; let dragging = false; canvas.addEventListener('pointerdown', () => { dragging = true; }); addEventListener('pointerup', () => { dragging = false; }); canvas.addEventListener('wheel', () => { userT = 5; }, { passive: true });
  const camera = dt => {
    if (dragging) userT = 5; else userT = Math.max(0, userT - dt); const flat = Math.hypot(fly.face.x, fly.face.z), tall = innerHeight > innerWidth ? 1.65 : 1; if (flat > .25) { const y = Math.atan2(-fly.face.z, -fly.face.x); let d = y - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (camSnap) { c.yaw = y; cv.yaw = 0; } else glide(c, cv, 'yaw', c.yaw + d, 3.4, dt); }
    if (camSnap) c.up = S.move === 'rear' ? 2.4 : .6; glide(c, cv, 'up', S.move === 'rear' ? 2.4 : .6, 4, dt); let w = !fly.on ? (S.move === 'rear' ? [122, 88, 21] : S.move === 'roar' ? [148, 90, 17] : [128, 80, 20]) : S.move === 'takeoff' ? [140, 88, 24] : S.move === 'land' ? [150, 84, 24] : MOVES[S.move]?.cam || [118, 82, 27], at = V(fly.p.x, fly.p.y + c.up, fly.p.z);
    // a burst: the camera creeps in while he winds up, and is left behind when he goes
    if (w && fly.on) w = [w[0], w[1], w[2] - 6 * fly.motion.coil + 9 * go.kick];
    // the rider's camera: close behind his shoulder, a little above, so you see his hands, the reins and Skree's head answering
    if (S.close && ride.state === 'ride' && ride.show && !(res && res.t < RES.edge + RES.leap + .6)) { const h = skree.seat.getAbsolutePosition(), u = V(0, .75, 0).applyRotationQuaternion(fly.q); at = h.add(u); w = [26, 57, 5.6 / tall * (tall > 1 ? 1.25 : 1)]; }
    // the rescue is filmed from the east, out over the drop: he runs and jumps from right to left, and Skree comes straight at you
    if (res) { const T = RES.edge + RES.leap, h = hero.root.position, k = smooth((res.t - .7) / 2), after = smooth((res.t - T + .25) / 1.1); w = after > .3 ? [118, 80, 23] : null; at = Vector3.Lerp(V(h.x - 2.5 * k, h.y + 1.2 + .6 * k, h.z - 3 * k), at, after); if (!w && userT <= 0) { cam.alpha = .50 - .72 * k; cam.beta = 1.42 - .10 * k; cam.radius = (6.5 + 8 * k) * tall; } }
    c.at.copyFrom(at); cam.target.copyFrom(at);
    if (w && userT <= 0) { const a = c.yaw + w[0] * Math.PI / 180; let d = a - cam.alpha; d = Math.atan2(Math.sin(d), Math.cos(d)); if (camSnap) { cam.alpha = a; cam.beta = w[1] * Math.PI / 180; cam.radius = w[2] * tall; cv.alpha = cv.beta = cv.radius = 0; } else { const to = cam.alpha + d; glide(cam, cv, 'alpha', to, 3.6, dt); glide(cam, cv, 'beta', w[1] * Math.PI / 180, 3.2, dt); glide(cam, cv, 'radius', w[2] * tall, 3.2, dt); } }
    const v = fly.on ? fly.v.length() : 0; cam.fov += (.85 + clamp((v - 30) / 90) * .34 + power * .05 - cam.fov) * near(dt, 3); shake *= Math.exp(-dt * 3.2); const j = shake * .35 + power * clamp((v - 50) / 60) * .05; if (j > .002) cam.target.addInPlaceFromFloats((Math.random() - .5) * j, (Math.random() - .5) * j, (Math.random() - .5) * j);
    const y = c.at.y + Math.cos(cam.beta) * cam.radius, gx = c.at.x + Math.cos(cam.alpha) * Math.sin(cam.beta) * cam.radius, gz = c.at.z + Math.sin(cam.alpha) * Math.sin(cam.beta) * cam.radius, g = groundAt(gx, gz) + 1; if (y < g) cam.beta = Math.acos(clamp((g - c.at.y) / cam.radius, -1, 1)); camSnap = false; };

  // ---- EVERY FRAME
  const frame = dt => {
    S.t += dt; island.update(dt); for (let i = later.length; i--;) if ((later[i][0] -= dt) <= 0) later.splice(i, 1)[0][1](); if (S.jump > 0 && (S.jump -= dt) <= 0) jump(); skree.grounded = !fly.on; const wantPower = (S.power && go.fire) || (fly.on && MOVES[S.move]?.burn && go.fire) || (S.show !== null && S.move === 'dive' && body.name !== 'climb' && S.t > 3) || hush > 0 ? 1 : go.coil * .32; if (wantPower === 1 && power < .02 && !waveLock) { play('burn', .6, .8); burst(fly.p, false, 13); waveLock = true; } if (!wantPower && power < .05) waveLock = false; hush = Math.max(0, hush - dt); power += (wantPower - power) * near(dt, wantPower ? 3.2 : 1.8); skree.power = power;
    if (res) rescueTick(dt);
    if (fly.on) { const wants = S.power && go.fire && !res && S.move !== 'land' && S.move !== 'strike' ? 1.45 : S.show !== null && !res && S.move !== 'takeoff' ? 1.3 : 1; glide(go, go.v, 'push', S.power && go.coil ? .72 : wants, go.fire ? 5 : 4, dt); go.kick *= Math.exp(-dt * 1.5); if (fly.move(dt * go.push)) { if (S.move === 'land') { fly.on = false; walk.v = 0; S.move = 'stand'; body.go('crouch', { fold: 0 }); after(.38, () => { if (!fly.on) body.go('stand'); }); toStand(); shake = .5; play('land', .8, .7); after(1.4, () => rider.do('pat')); after(1.7, () => mind.watch('rider', 1.8)); ui.mark('stand'); } else if (S.show !== null && !MOVES[S.move]?.loop) { S.show++; nextInShow(); } else if (MOVES[S.move]?.loop) send(MOVES[S.move].path()); else { S.move = 'soar'; res = null; ui.mark('soar'); send(MOVES.soar.path()); } } if (fly.on) { fly.aim(dt, TILT[body.name] || 0, body.rock); sit(); } } else meadow(dt);
    if (S.show !== null && S.hold && S.t > S.hold) { S.show++; S.hold = 0; nextInShow(); }
    if (S.move === 'roar' && S.t > 2.4 && S.show === null) { S.move = 'stand'; body.go('stand'); skree.play('Idle'); ui.mark('stand'); }
    mind.think(dt, skree.head.getAbsolutePosition(), fly.q); skree.rest(dt); body.tick(dt); skree.crouch = body.now.crouch; skree.tick(dt); carry.computeWorldMatrix(true); for (const n of [...skree.root.getDescendants(false)]) if (n.getTotalVertices === undefined) n.computeWorldMatrix(true); people(dt);
    // the strike lands: the mast breaks, the ground answers
    if (S.move === 'strike' && !S.hit && fly.on && fly.p.x > MAST.x - 3.6 && fly.p.y < 16) { S.hit = true; broken = .01; shake = 1.6; play('hit', 1); burst(V(MAST.x, .15, MAST.z), true, 15); for (const b of bits) { b.v.set(14 + Math.random() * 12, 2 + Math.random() * 9, (Math.random() - .5) * 16); b.s.set(Math.random() * 9 - 4, Math.random() * 9 - 4, Math.random() * 9 - 4); } }
    if (broken) { broken += dt; for (const b of bits) { b.v.y -= 20 * dt; b.m.position.addInPlace(b.v.scale(dt)); const g = groundAt(b.m.position.x, b.m.position.z) + .25; if (b.m.position.y < g && g > -100) { b.m.position.y = g; b.v.y *= -.32; b.v.x *= .7; b.v.z *= .7; b.s.scaleInPlace(.6); } b.m.rotation.addInPlace(b.s.scale(dt)); } if (broken > 9) mend(); }
    if (waveT < .8) { waveT += dt; const k = waveT / .8; wave.setEnabled(k < 1); wave.scaling.setAll(.5 + waveBig * (1 - Math.pow(1 - k, 3))); wm.alpha = .7 * (1 - k) ** 1.6; }
    const v = fly.on ? fly.v.length() : 0; camera(dt); const vel = fly.on ? fly.v : fly.face.scale(walk.v); aura.tick(dt, power, vel); trails.tick(dt, fly.on ? clamp((v - 24) / 26) * (body.now.beat < 20 ? 1 : .3) : 0, power); lines.tick(dt, clamp((v - 42) / 45), vel, power); sun.position.set(Math.round(fly.p.x / 2) * 2, Math.round(fly.p.y / 2) * 2, Math.round(fly.p.z / 2) * 2).subtractInPlace(sun.direction.scale(110));
    if (snd.wind) { const now = snd.ctx.currentTime; snd.wind.gain.setTargetAtTime(fly.on ? .03 + clamp(v / 100) * .32 : .012, now, .15); snd.f.frequency.setTargetAtTime(300 + v * 16, now, .15); snd.beat.gain.setTargetAtTime(Math.max(0, -Math.cos(body.phase)) * clamp(body.now.beat * body.effort / 36) * .9, now, .04); }
    if ((captionT -= dt) < 0) ui.caption.style.opacity = 0; else ui.caption.style.opacity = 1; };
  let waveLock = false; scene.onBeforeRenderObservable.add(() => { if (!scene.manual) frame(clamp(engine.getDeltaTime() / 1000, .001, .05)); });

  // ---- THE BUTTONS
  function makeUi() { const css = document.createElement('style'); css.textContent = `#sk{position:fixed;left:0;right:0;bottom:0;padding:0 0 max(10px,env(safe-area-inset-bottom));z-index:9;font:600 15px/1 system-ui,sans-serif;color:#ece7df;pointer-events:none}#sk .row{display:flex;gap:6px;justify-content:safe center;overflow-x:auto;padding:3px 12px;pointer-events:auto;scrollbar-width:none}
#sk button{flex:none;min-height:42px;padding:0 13px;border:0;border-radius:3px;background:#1d1a1dd9;color:inherit;font:inherit;cursor:pointer}#sk button[aria-pressed=true]{background:#ece7df;color:#1d1a1d}#sk .hot[aria-pressed=true],#sk .play{background:#c3142b;color:#fff}#sk button:focus-visible{outline:3px solid #ff5a4a;outline-offset:-3px}
#skcap{text-align:center;font-size:clamp(20px,4vw,30px);color:#fff;text-shadow:0 1px 10px #000a,0 0 2px #000;padding-bottom:12px;opacity:0;transition:opacity .3s}#skwhite{position:fixed;inset:0;background:#f3ece4;opacity:0;pointer-events:none;z-index:8}`; document.head.appendChild(css);
    const box = document.createElement('div'), white = document.createElement('div'); box.id = 'sk'; white.id = 'skwhite'; const btn = (id, text, cls = '') => `<button id="sk-${id}" class="${cls}" aria-pressed="false">${text}</button>`;
    box.innerHTML = `<div id="skcap" role="status"></div><div class="row">${btn('play', 'Play the show', 'play')}${btn('power', 'Power', 'hot')}${btn('rider', 'Rider', '')}${btn('close', 'Rider view', '')}${btn('sound', 'Sound', '')}</div><div class="row">${Object.entries(MOVES).map(([k, m]) => btn(k, m.say)).join('')}${btn('land', 'Land')}</div><div class="row">${Object.entries(GROUND).map(([k, g]) => btn(k, g[0])).join('')}${btn('takeoff', 'Take off')}</div>`; document.body.append(white, box);
    const on = (id, v) => box.querySelector('#sk-' + id).setAttribute('aria-pressed', v), list = [...Object.keys(MOVES), ...Object.keys(GROUND), 'land', 'takeoff'];
    for (const id of list) box.querySelector('#sk-' + id).onclick = () => press(id);
    box.querySelector('#sk-play').onclick = () => { S.show = 0; S.power = false; on('power', false); nextInShow(); }; box.querySelector('#sk-power').onclick = () => { S.power = !S.power; on('power', S.power); if (S.power) charge(); else { go.fire = !!MOVES[S.move]?.burn && go.fire; go.coil = 0; } }; box.querySelector('#sk-rider').onclick = () => { S.rider = !S.rider; ride.show = S.rider; on('rider', S.rider); }; box.querySelector('#sk-close').onclick = () => { S.close = !S.close; if (S.close && !S.rider) { S.rider = ride.show = true; on('rider', true); } on('close', S.close); userT = 0; camSnap = true; }; box.querySelector('#sk-sound').onclick = () => { snd.on = !snd.on; if (snd.out) snd.out.gain.value = snd.on ? .8 : 0; on('sound', snd.on); }; on('rider', true); on('sound', true);
    return { caption: box.querySelector('#skcap'), white, mark(m) { for (const id of list) on(id, id === m); on('rider', S.rider); } }; }

  setupPost(scene, cam, tier); scene.show = { S, start, press, frame, body, skree, fly, ride, rider, mind, reins, hero, carry, cam, MOVES, credit: SKREE.credit, get power() { return power; } };
  // everything he may need is prepared while the loading words are still up, so nothing stutters the first time he burns or dives
  await Promise.race([Promise.all([aura.mesh, trails.mesh, lines.mesh, wave].map(m => m.material.forceCompilationAsync(m).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]);
  fly.on = false; meadow(.001); toAir(); start('soar'); return scene;
}
