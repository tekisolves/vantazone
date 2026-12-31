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
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import '@babylonjs/core/Meshes/instancedMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { painterly, setPaintLite } from './style/painterly.js';
import { tryPacks } from './style/packs.js';
import { INKED } from './style/caps.js';
import { inkLight, inkFinish, inkAir } from './style/beastink.js';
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
import '@babylonjs/core/Culling/ray';
import { makeFire } from './world/skreeFire.js';
import { Wind } from './world/mount/Wind.js';
import { Life } from './skreeLife.js';
import { ink } from './style/toon.js';
import { Rescue } from './world/mount/Rescue.js';
import { RESCUES } from './skreeRescues.js';
import { Reins } from './world/mount/Reins.js';
import { glide, clamp, smooth, near } from './world/mount/spring.js';
import { makeAura, makeTrails, makeSpeedLines } from './world/skreeAura.js';

const V = (x, y, z) => new Vector3(x, y, z);
const MEADOW = { x: -24, z: 111, r: 13 }, MAST = V(40, 0, -3);            // where he walks, what he strikes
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
  ...Object.fromEntries(Object.entries({ ledge: 'Ledge rescue', land: 'Land rescue', water: 'Water rescue', fall: 'Falling rescue', flight: 'Flight rescue' }).map(([k, say]) => [k, { say, rescue: true }])),
};
const GROUND = { stand: ['Stand', 'Idle', 0], annoyed: ['Annoyed', 'Idle', 0], rear: ['Rear up', 'Idle', 0], roar: ['Roar', 'Roar', 0], sit: ['Sit', 'Idle', 0], walk: ['Walk', 'Idle', 3.4], run: ['Run', 'Idle', 13] };
const LIFE = { bond: 'Bond', follow: 'Follow', stay: 'Stay', sleep: 'Sleep' };                                     // on the ground, with a will of his own (skreeLife.js)
const SHOW = [['rear', 5.5], ['takeoff'], ['fly'], ['bank'], ['dive'], ['speed'], ['strike'], ['ledge'], ['water'], ['fall'], ['bond', 19], ['stay', 34], ['sleep', 58], ['soar', 9]];

export async function skreeShow(engine, tier, { assets = '../assets/', glb = 'skree.glb', sfx = './sfx/' } = {}) {
  setPaintLite(!!tier.phone); const scene = new Scene(engine); scene.clearColor = new Color4(.86, .78, .70, 1); scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 150; scene.fogEnd = 640; scene.skipPointerMovePicking = true; await tryPacks(scene, tier);
  const fill = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); fill.intensity = 1.15; fill.diffuse = new Color3(.78, .85, 1); fill.groundColor = new Color3(.62, .54, .50);
  const sun = new DirectionalLight('sun', new Vector3(.55, -.62, .42), scene); sun.diffuse = new Color3(1, .88, .72); sun.intensity = 2.7; sun.autoUpdateExtends = false; sun.shadowFrustumSize = 60; sun.shadowMinZ = 1; sun.shadowMaxZ = 260;
  const sg = tier.shadows ? new ShadowGenerator(tier.name === 'HIGH' ? 2048 : 1024, sun) : null; if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .003; sg.normalBias = .02; }
  const cast = m => sg?.addShadowCaster(m, false), island = buildIsland(scene, { cols: [], cast }), dome = makeSky(scene, sun, tier); scene.fogColor = Color3.FromArray(dome.haze()); if (INKED) { sun.direction.set(.62, -.50, .50); inkLight(scene, { sun, fill, dome }); inkAir(scene, sun, !!tier.phone, { dome, sea: scene.getMeshByName('cloudsea') }); }
  const cam = new ArcRotateCamera('cam', 1, 1.3, 26, Vector3.Zero(), scene); cam.attachControl(engine.getRenderingCanvas(), true); cam.lowerRadiusLimit = 3; cam.upperRadiusLimit = 70; cam.minZ = .15; cam.maxZ = 1400; cam.fov = .85; cam.panningSensibility = 0; cam.wheelDeltaPercentage = cam.pinchDeltaPercentage = .01; cam.lowerBetaLimit = .15; cam.upperBetaLimit = 2.5;

  // ---- WHO'S IN IT
  const skree = await loadSkree(scene, tier, glb), fly = new FlightPath(), mind = new Mind(fly.motion), body = new SkreeBody(skree, fly.motion, mind), carry = new TransformNode('skreeCarry', scene), aura = makeAura(scene, skree, tier), fire = makeFire(scene, skree, tier), trails = makeTrails(scene, skree.tips), lines = makeSpeedLines(scene, tier.phone ? 40 : 80);
  skree.root.parent = carry; carry.rotationQuaternion = fly.q; cast(skree.hide);
  const kit = await loadCharKit(scene, assets, tier), hero = new Hero(kit, { skin: 'dark' }); if (hero.look.cape) hero.capes = runnerCape(hero); for (const m of hero.meshes) cast(m); hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop');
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
    const src = c.createBufferSource(); src.buffer = b; src.loop = true; const f = snd.f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .5; const g = snd.wind = c.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(out); const lf = c.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 210; const fg = snd.beat = c.createGain(); fg.gain.value = 0; src.connect(lf).connect(fg).connect(out); const pf = c.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 130; const pg = c.createGain(), pw = c.createOscillator(), pd = c.createGain(); pg.gain.value = .5; pw.frequency.value = 23; pd.gain.value = .5; pw.connect(pd).connect(pg.gain); pw.start(); const pv = snd.purr = c.createGain(); pv.gain.value = 0; src.connect(pf).connect(pg).connect(pv).connect(out); src.start();   // (the last part is his purr: low noise that flutters 23 times a second)
   
    for (const [k, file] of [['roar', 'skree_roar.mp3'], ['hit', 'boom.mp3'], ['burn', 'rushgo.mp3'], ['gather', 'gather.mp3'], ['clink', 'clink0.mp3'], ['cellin', 'cellin.mp3'], ['cellout', 'cellout.mp3'], ['land', 'land.mp3'], ['jump', 'jump.mp3']]) { const data = typeof sfx === 'string' ? await (await fetch(sfx + file)).arrayBuffer() : sfx[file].slice(0); snd[k] = await c.decodeAudioData(data); } } catch (e) { console.warn('no sound', e); } };
  const play = (k, vol = 1, rate = 1) => { if (!snd[k]) return; const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = snd[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(snd.out); s.start(); };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, { once: true });

  // ---- FLYING. How far he leans back from the way he moves, so claws or feet arrive first (degrees)
  const TILT = { strike: 62, snatch: 10, low: 10, brake: 30, climb: 6 }; fly.onPose = pose => { if (body.name !== pose) { body.go(pose); if (pose === 'gather') windUp(); if (pose === 'burst') burstOut(); } };
  // THE BURST, wherever it comes from (the Speed move, or the Power button in the middle of anything): wind up, then let go
  const go = { fire: false, coil: 0, push: 1, v: {}, kick: 0 }, windUp = () => { go.fire = false; go.coil = 1; play('gather', .8, .85); after(.25, () => rider.do('nudge')); }, burstOut = () => { go.fire = true; go.coil = 0; go.kick = 1; shake = .4; play('burn', .7, .8); play('land', .5, .6); burst(fly.p, false, 15); };
  const charge = () => { if (!fly.on || res || MOVES[S.move]?.burn) { if (S.power) burstOut(); return; } windUp(); body.want.coil = 1; after(.75, () => { body.want.coil = 0; if (S.power) burstOut(); else go.coil = 0; }); }; const send = path => fly.go(path);
  const sit = () => { const off = new Vector3(0, HIGH, 0).applyRotationQuaternion(fly.q); carry.position.set(fly.p.x - off.x, fly.p.y - off.y - Math.cos(body.phase) * body.now.beat * .012 * body.effort, fly.p.z - off.z); };   // (he turns round his middle, and rides up and down on his own wing beat)

  // WHAT HE CAN NOTICE: how much it pulls at him, and how long before it's interesting again
  const place = (name, x, y, z, pull, every) => mind.world.push({ name, at: () => V(x, y, z), pull, every }); place('mast', MAST.x, 5, MAST.z, 1.1, 9); place('tower', 112, 50, 32, .8, 14); place('falls', 65, -6, 22, .7, 16); place('canal', 8, 0, 60, .5, 20); place('yard', -81, 4, 26, 1, 12); place('hill', 14, 46, 168, .6, 18);
  mind.world.push({ name: 'rider', at: () => hero.root.getAbsolutePosition().add(V(0, 1.5, 0)), pull: .95, every: 13, behind: true });

  // ---- ON THE GROUND: she stands where she stands, or goes round a circle in the meadow. (Same paws and same ground as in her own life: skreeLife.js)
  const walk = { v: 0 }; const meadow = dt => { const b = life.beast, speed = GROUND[S.move]?.[2] ?? 0; if (speed) { const a = Math.atan2(b.p.z - MEADOW.z, b.p.x - MEADOW.x) + .8; b.go(V(MEADOW.x + Math.cos(a) * MEADOW.r, 0, MEADOW.z + Math.sin(a) * MEADOW.r), { speed, stop: 0 }); } else b.halt();
    b.tick(dt); walk.v = b.v; life.gait.want = ['crouch', 'rear', 'open'].includes(body.name) ? 0 : 1; if (life.gait.k < .02) life.gait.place(b); life.ground(dt); };

  // ---- WHERE THE RUNNER IS: in the saddle, or on his own feet, or in between (the leap)
  const wind = new Wind('breeze'), gale = V(0, 0, 0);
  const ride = { state: 'ride', t: 0, from: V(0, 0, 0), show: true };
  const people = dt => { hero.root.setEnabled(ride.show); reins.tick(false); if (!ride.show && !life.on) return; hero.root.setEnabled(true); ride.t += dt; hero.update(dt); if (life.on) { life.people(dt); return; }
    if (ride.state === 'ride') { rider.tick(dt, 1); reins.tick(true); }
    // GETTING ON: wherever he is, one run and one leap into the saddle. The further, the faster
    else if (ride.state === 'mount') { const u = clamp(ride.t / ride.long), e = smooth(u), R = hero.root, seat = skree.seat.getAbsolutePosition().add(V(0, -.93, 0).applyRotationQuaternionInPlace(fly.q.clone())); Vector3.LerpToRef(ride.from, seat, e, R.position); R.position.y += ride.high * Math.sin(Math.PI * smooth(clamp(u * 1.15 - .15))); Quaternion.SlerpToRef(ride.q, fly.q, e, R.rotationQuaternion); if (u > .3) rider.tick(dt, ((u - .3) / .7) ** 2); if (u >= 1) { ride.state = 'ride'; hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); play('land', .3, 1.1); } }
    else if (res && res.tick(dt)) saved(); if (ride.state === 'ride' && res) res.t += dt; };
  // THE ARMOUR: the Runner touches the console, the plates answer. Skree shakes his head once when the mask closes, the way a horse does with a new bridle
  skree.armour.onClick = k => play('clink', .35, .8 + k * .35); const suit = (g, on = !skree.armour.wears(g)) => { if (skree.armour.wears(g) === on) return; if (ride.state === 'ride' && ride.show) rider.do('tap'); after(.28, () => { skree.armour.wear(g, on); play(on ? 'cellin' : 'cellout', .5, .8); }); if (g === 'mask' && on) after(1.15, () => { body.shake = 1; flash = .5; }); ui.mark(S.move); };
  // small things that happen a moment later
  const later = []; const after = (s, f) => later.push([s, f]);

  // DROPS of water: thrown up, they fall back and are gone. One small shape drawn many times
  const drop = CreateIcoSphere('drop', { radius: .16, subdivisions: 1 }, scene), dm = new StandardMaterial('drop', scene); dm.disableLighting = true; dm.emissiveColor = new Color3(.86, .95, .98); drop.material = dm; drop.isVisible = false; const drops = Array.from({ length: 36 }, (_, i) => { const m = drop.createInstance('drop' + i); m.setEnabled(false); return { m, v: V(0, 0, 0), t: 9 }; }); let nextDrop = 0;
  const splash = (p, big, y = 0) => { for (let i = 0; i < 10 + 14 * big; i++) { const d = drops[nextDrop++ % drops.length], a = Math.random() * Math.PI * 2, s = (1 + Math.random() * 2.5) * Math.sqrt(big); d.y = y; d.m.position.set(p.x + Math.cos(a) * .5, y + .15, p.z + Math.sin(a) * .5); d.v.set(Math.cos(a) * s + 5 * Math.max(0, big - 1), (3 + Math.random() * 5) * Math.sqrt(big), Math.sin(a) * s); d.t = 0; d.m.scaling.setAll(.5 + Math.random() * .8); } if (!y) play('land', .3 * big, 1.5); };
  const wet = dt => { for (const d of drops) { if (d.t > 2) continue; d.t += dt; d.v.y -= 14 * dt; d.m.position.addInPlace(d.v.scale(dt)); d.m.setEnabled(d.t < 2 && d.m.position.y > d.y); if (d.m.position.y <= d.y) d.t = 9; } };
  // ---- THE RESCUES. Which one is playing, and what its plan may use
  let res = null; const claws = () => { const [a, b] = skree.claws.map(n => n.getAbsolutePosition()); return a.add(b).scaleInPlace(.5); };
  const rescue = name => { const p = RESCUES[name]; go.push = 1; go.v = {}; go.fire = false; go.coil = 0; ride.show = true; ride.state = 'rescue'; hero.limbs.force = null; res = new Rescue(p, { hero, rider, fly, body, seat: skree.seat, claws, say, play, splash, shake: k => { shake = k; }, onHold: who => { play(who === 'claws' ? 'land' : 'jump', .5); } });
    trails.clear(); mend(); fly.place(V(...p.fly.from.slice(0, 3)), V(...p.fly.from.slice(3))); fly.go(p.fly.path); body.go(p.fly.path[0][7]); body.snap(); res.tick(.001); mind.watch('rider', res.seated); };
  const saved = () => { ride.state = 'ride'; play('land', .7); shake = .35; say(res.plan.end || 'Got you.'); hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); after(1.1, () => rider.do('pat')); after(1.5, () => mind.watch('rider', 1.6)); };

  // ---- WHAT'S PLAYING
  const S = { move: 'stand', power: false, rider: true, close: false, show: null, t: 0, hold: 0 }; let flash = 0, shake = 0, power = 0, hush = 0, holdCam = null, captionT = 0; const ui = makeUi();
  const say = (text, long = 1.8) => { ui.caption.textContent = text; captionT = long; };
  const puff = (p, k) => { splash(V(p.x, 0, p.z), k * .6, groundAt(p.x, p.z) + .01); }, purr = k => { if (snd.purr) snd.purr.gain.setTargetAtTime(k * .5, snd.ctx.currentTime, .4); };
  const life = new Life({ scene, skree, body, fly, carry, mind, hero, rider, hareMat: painterly(scene, 'hare'), ink: ink(scene, '#17131a'), say: (t, s) => say(t, s), play, purr, puff, bump: k => { shake = Math.max(shake, k); } }); life.onMode = m => { S.move = m; ui.mark(m); };
  const cut = () => { ui.white.style.transition = 'none'; ui.white.style.opacity = 1; requestAnimationFrame(() => { ui.white.style.transition = 'opacity .5s'; ui.white.style.opacity = 0; }); };
  let camSnap = true; const toStand = () => { skree.now = null; skree.play('Idle'); };
  const HOME = V(-24, 0, 104), climb = () => { ride.state = 'mount'; ride.t = 0; ride.from.copyFrom(hero.root.position); ride.q = hero.root.rotationQuaternion.clone(); const far = Vector3.Distance(ride.from, skree.seat.getAbsolutePosition()); ride.long = .7 + far * .013; ride.high = 1.1 + far * .05; hero.limbs.force = null; hero.lower('Jump_Loop', 1); hero.upper('Jump_Loop'); play('jump', .35); };
  // HOW ONE THING BECOMES ANOTHER. Nothing here cuts: from the ground she jumps, from the air she flies home and lands, and the Runner gets on and off by himself.
  // (Only a rescue is a new scene. And the tests may ask for a hard start: press(m, true))
  // the leap: out over the island, whichever way she faces, and straight on into the move that was asked for
  const jump = () => { const then = S.then; S.then = null; fly.on = true; life.over = null; fly.v.copyFrom(fly.face).scaleInPlace(4.5).addInPlaceFromFloats(0, 6, 0); fly.fresh = false; fly.spring = {}; fly.right.setAll(0); const p = fly.p, f = fly.face.add(V(-p.x, 0, 20 - p.z).normalize().scaleInPlace(.55)).normalize(), way = [[p.x + f.x * 24, p.y + 17, p.z + f.z * 24, f.x, .75, f.z, 18, 'climb'], [p.x + f.x * 62, p.y + 40, p.z + f.z * 62, f.x, .25, f.z, 28, 'fly']]; shake = .4; play('land', .6, .7); puff(p, 1.2);
    if (then && then !== 'takeoff') { S.move = then; S.t = 0; fly.go([...way, ...MOVES[then].path()]); moveBegins(then, fly.legs[0].T + fly.legs[1].T); ui.mark(then); } else fly.go([...way, [40, 60, 20, -.7, 0, -.8, 24, 'soar']]); };
  const moveBegins = (m, wait = 0) => { if (m === 'strike') { mend(); S.hit = false; after(wait + 1.6, () => mind.watch('mast', 9)); after(wait + 3.4, () => rider.do('brace')); } if (m === 'fly') after(wait + .5, () => rider.do('nudge')); };
  const landing = () => { const y = groundAt(HOME.x, HOME.z) + HIGH; return [[-122, 48, 82, .85, -.1, .3, 36, 'fly'], [-76, 27, 100, 1, -.3, .06, 21, 'soar'], [-43, y + 5, HOME.z, 1, -.32, 0, 11, 'brake'], [HOME.x, y, HOME.z, 1, -.10, 0, 3.4, 'brake']]; };
  const crouchAndGo = (m, wait) => { toStand(); body.go('crouch'); S.then = m; S.move = 'takeoff'; S.jump = wait; after(.12, () => rider.do('nudge')); };
  // what she does once she stands there
  const onGround = m => { const g = GROUND[m]; body.go({ annoyed: 'annoyed', rear: 'rear', roar: 'open', sit: 'sit' }[m] || 'stand'); if (skree.now !== skree.clips[g[1]]) { skree.now = null; skree.play(g[1], m !== 'roar', 1); }
    if (m === 'rear') { play('roar', .9, 1.05); mind.startle(.8); rider.do('brace'); } if (m === 'annoyed') { play('roar', .26, .46); mind.startle(.7); rider.do('look'); after(1.6, () => play('roar', .16, .42)); } if (m === 'roar') { rider.do('brace'); play('roar', 1); shake = 1.1; hush = 1.6; } };
  function start(m, hard = false) { const wasLife = life.on, loose = wasLife || ride.state !== 'ride'; if (!LIFE[m] && life.on) life.stop(); S.move = m; S.then = null; if (!S.power) go.fire = false; go.coil = 0; S.t = 0; later.length = 0; S.jump = 0; userT = 0; res = null; ui.mark(m); ride.show = S.rider;
    if (hard) return scene_(m); const M = MOVES[m]; if (M?.rescue) { cut(); fly.on = true; rescue(m); camSnap = true; return; }
    if (loose && !LIFE[m]) climb();
    if (fly.on) { if (m === 'takeoff') return; if (M) { send(M.path()); moveBegins(m); return; } S.move = 'settle'; S.then = m === 'settle' ? null : m; send(landing()); return; }
    if (M || m === 'takeoff') { crouchAndGo(m, loose ? Math.max(.55, ride.long + .1) : .55); return; }
    if (LIFE[m]) { skree.play('Idle'); life.start(m, { seat: hero.root.position, q: hero.root.rotationQuaternion }); return; }
    if (m === 'settle') { S.move = 'stand'; onGround('stand'); ui.mark('stand'); return; } onGround(m); }
  // a hard start: a cut, and she's there. For the tests, and for the first frame
  const scene_ = m => { ride.state = 'ride'; hero.lower('Idle_Loop', 1); hero.upper('Idle_Loop'); life.over = null; const down = () => { fly.on = false; trails.clear(); body.go('stand'); body.snap(); camSnap = true; life.beast.put(-24, 98, Math.PI / 2); life.gait.place(life.beast); }, up = () => { if (fly.on) return; fly.on = true; fly.place(V(-60, 40, -50), V(20, 1, -3)); trails.clear(); body.go('soar'); body.snap(); camSnap = true; };
    if (m === 'takeoff') { if (!fly.on) crouchAndGo(m, .55); return; } if (m === 'settle') { if (fly.on) send(landing()); return; }
    if (LIFE[m]) { down(); skree.now = null; skree.play('Idle'); life.on = false; life.start(m); return; } if (GROUND[m]) { if (fly.on || !life.beast.placed) down(); life.beast.placed = true; onGround(m); return; }
    if (MOVES[m].rescue) { fly.on = true; rescue(m); camSnap = true; return; } up(); send(MOVES[m].path()); moveBegins(m); };
  const press = (m, hard) => { S.show = null; start(m, hard); say(MOVES[m]?.say || GROUND[m]?.[0] || LIFE[m] || '', 1.2); };
  const nextInShow = () => { const n = SHOW[S.show]; if (!n) { S.show = null; ui.mark(S.move); return; } if (RESCUES[n[0]]) S.rider = true; S.rider = !(S.show < 2);                                     // (the show opens with her alone; the Runner is on her back from the take-off on)
    ui.mark(); start(n[0]); S.hold = n[1] || 0; say(MOVES[n[0]]?.say || GROUND[n[0]]?.[0] || LIFE[n[0]] || 'Take off', 1.4); };

  // ---- THE CAMERA: follows him by itself. Drag to look round him; it drifts back when you let go
  let userT = 0; const canvas = engine.getRenderingCanvas(), c = { yaw: 0, off: 0, beta: 1.3, r: 26, at: V(0, 0, 0), up: .6, a: 0 }, cv = {}; let dragging = false; canvas.addEventListener('pointerdown', () => { dragging = true; }); addEventListener('pointerup', () => { dragging = false; }); canvas.addEventListener('wheel', () => { userT = 5; }, { passive: true });
  const camera = dt => {
    if (dragging) userT = 5; else userT = Math.max(0, userT - dt); const flat = Math.hypot(fly.face.x, fly.face.z), tall = innerHeight > innerWidth ? 1.65 : 1; if (flat > .25) { const y = Math.atan2(-fly.face.z, -fly.face.x); let d = y - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (camSnap) { c.yaw = y; cv.yaw = 0; } else glide(c, cv, 'yaw', c.yaw + d, 3.4, dt); }
    if (camSnap) c.up = S.move === 'rear' ? 2.4 : .6; glide(c, cv, 'up', S.move === 'rear' ? 2.4 : .6, 4, dt); let w = !fly.on ? (S.move === 'rear' ? [122, 88, 21] : S.move === 'roar' ? [148, 90, 17] : [128, 80, 20]) : S.move === 'takeoff' ? [140, 88, 24] : S.move === 'settle' ? [150, 84, 24] : MOVES[S.move]?.cam || [118, 82, 27], at = V(fly.p.x, fly.p.y + c.up, fly.p.z);
    // a burst: the camera creeps in while he winds up, and is left behind when he goes
    if (w && fly.on) w = [w[0], w[1], w[2] - 6 * fly.motion.coil + 9 * go.kick];
    // the rider's camera: close behind his shoulder, a little above, so you see his hands, the reins and Skree's head answering
    if (S.close && ride.state === 'ride' && ride.show && !(res && res.t < res.seated + .6)) { const h = skree.seat.getAbsolutePosition(), u = V(0, .75, 0).applyRotationQuaternion(fly.q); at = h.add(u); w = [26, 57, 5.6 / tall * (tall > 1 ? 1.25 : 1)]; }
    // a rescue has its own camera (plan.cam: [looks at x, y, z,  angle round, height angle, distance]); once he's in the saddle it becomes the usual one
    if (res) { const q = res.plan.cam(res), on = smooth((res.t - res.seated + .25) / 1.1); w = on > .3 ? [118, 80, 23] : null; at = Vector3.Lerp(V(q[0], q[1], q[2]), at, on); if (!w && userT <= 0) { cam.alpha = q[3]; cam.beta = q[4]; cam.radius = q[5] * tall; } }
    if (life.on) { const L = life.cam(); if (camSnap) c.soft = L.at.clone(); c.soft = c.soft || c.at.clone(); for (const k of ['x', 'y', 'z']) glide(c.soft, (c.softV = c.softV || {}), k, L.at[k], 5, dt); at = c.soft; w = L.w; } else c.soft = null;
    c.at.copyFrom(at); cam.target.copyFrom(at);
    if (w && userT <= 0) { const a = c.yaw + w[0] * Math.PI / 180; let d = a - cam.alpha; d = Math.atan2(Math.sin(d), Math.cos(d)); if (camSnap) { cam.alpha = a; cam.beta = w[1] * Math.PI / 180; cam.radius = w[2] * tall; cv.alpha = cv.beta = cv.radius = 0; } else { const to = cam.alpha + d; glide(cam, cv, 'alpha', to, 3.6, dt); glide(cam, cv, 'beta', w[1] * Math.PI / 180, 3.2, dt); glide(cam, cv, 'radius', w[2] * tall, 3.2, dt); } }
    const v = fly.on ? fly.v.length() : 0; cam.fov += (.85 + clamp((v - 30) / 90) * .34 + power * .05 - cam.fov) * near(dt, 3); shake *= Math.exp(-dt * 3.2); const j = shake * .35 + power * clamp((v - 50) / 60) * .05; if (j > .002) cam.target.addInPlaceFromFloats((Math.random() - .5) * j, (Math.random() - .5) * j, (Math.random() - .5) * j);
    const y = c.at.y + Math.cos(cam.beta) * cam.radius, gx = c.at.x + Math.cos(cam.alpha) * Math.sin(cam.beta) * cam.radius, gz = c.at.z + Math.sin(cam.alpha) * Math.sin(cam.beta) * cam.radius, g = groundAt(gx, gz) + 1; if (y < g) cam.beta = Math.acos(clamp((g - c.at.y) / cam.radius, -1, 1)); camSnap = false; };

  // ---- EVERY FRAME
  const frame = dt => {
    S.t += dt; island.update(dt); for (let i = later.length; i--;) if ((later[i][0] -= dt) <= 0) later.splice(i, 1)[0][1](); if (S.jump > 0 && (S.jump -= dt) <= 0) jump(); skree.grounded = fly.on || life.on ? 0 : 1 - life.gait.k; const wantPower = (S.power && go.fire) || (fly.on && MOVES[S.move]?.burn && go.fire) || (S.show !== null && S.move === 'dive' && body.name !== 'climb' && S.t > 3) || hush > 0 ? 1 : go.coil * .32; if (wantPower === 1 && power < .02 && !waveLock) { play('burn', .6, .8); burst(fly.p, false, 13); waveLock = true; } if (!wantPower && power < .05) waveLock = false; hush = Math.max(0, hush - dt); power += (wantPower - power) * near(dt, wantPower ? 2.3 : 1.25); flash = Math.max(0, flash - dt * 1.1); skree.power = Math.max(power, flash); body.power = power;
    if (fly.on) { const wants = S.power && go.fire && !res && S.move !== 'settle' && S.move !== 'strike' ? 1.45 : S.show !== null && !res && S.move !== 'takeoff' ? 1.3 : 1; glide(go, go.v, 'push', S.power && go.coil ? .72 : wants, go.fire ? 5 : 4, dt); go.kick *= Math.exp(-dt * 1.5); if (fly.move(dt * go.push)) { if (S.move === 'settle') { const then = S.then; fly.on = false; life.beast.put(fly.p.x, fly.p.z, Math.atan2(fly.face.x, fly.face.z)); life.alight(); S.move = 'stand'; body.go('crouch', { fold: 0 }); after(.38, () => { if (!fly.on) body.go('stand'); }); if (then) after(.75, () => { start(then); }); toStand(); shake = .5; play('land', .8, .7); if (!then) { after(1.4, () => rider.do('pat')); after(1.7, () => mind.watch('rider', 1.8)); } ui.mark(then || 'stand'); } else if (S.show !== null && !MOVES[S.move]?.loop) { S.show++; nextInShow(); } else if (MOVES[S.move]?.loop) send(MOVES[S.move].path()); else { S.move = 'soar'; res = null; ui.mark('soar'); send(MOVES.soar.path()); } } if (fly.on) { fly.aim(dt, TILT[body.name] || 0, body.rock); sit(); } } else if (life.on) life.tick(dt); else meadow(dt);
    if (S.show !== null && S.hold && S.t > S.hold && !S.then && S.move !== 'settle' && !(S.move === 'stand' && later.length)) { S.show++; S.hold = 0; nextInShow(); }
    if (S.move === 'roar' && S.t > 2.4 && S.show === null) { S.move = 'stand'; body.go('stand'); skree.play('Idle'); ui.mark('stand'); }
    { wind.tick(dt); wind.at(fly.p, gale); const v = fly.on ? fly.v : fly.face.scale(life.on ? life.beast.v : walk.v); body.air.copyFrom(gale).subtractInPlace(v).applyRotationQuaternionInPlace(Quaternion.Inverse(fly.q)); body.air.x *= -1; }                     // (the air SHE feels: the wind, less her own way through it)
    mind.think(dt, skree.head.getAbsolutePosition(), fly.q); skree.rest(dt); wet(dt); skree.armour.feel(body.thrown || V(0, 0, 0), clamp(body.now.reach + body.now.claws * .8 + body.now.rear * .5 + body.ruffle * .8 - body.now.slip)); skree.armour.tick(dt); body.tick(dt); skree.crouch = body.now.crouch; { const z = body.sleepy || 0; skree.lids = body.lids || 0; skree.dim = 1 - z * (.62 - .22 * Math.sin(body.t * 1.25)) + (life.dream || 0) * .5 * Math.abs(Math.sin(body.t * 11) * Math.sin(body.t * 4.3)); } skree.tick(dt); carry.computeWorldMatrix(true); if (!fly.on) life.feet(); for (const n of [...skree.root.getDescendants(false)]) if (n.getTotalVertices === undefined) n.computeWorldMatrix(true); people(dt);
    // the strike lands: the mast breaks, the ground answers
    if (S.move === 'strike' && !S.hit && fly.on && fly.p.x > MAST.x - 3.6 && fly.p.y < 16) { S.hit = true; broken = .01; shake = 1.6; play('hit', 1); burst(V(MAST.x, .15, MAST.z), true, 15); for (const b of bits) { b.v.set(14 + Math.random() * 12, 2 + Math.random() * 9, (Math.random() - .5) * 16); b.s.set(Math.random() * 9 - 4, Math.random() * 9 - 4, Math.random() * 9 - 4); } }
    if (broken) { broken += dt; for (const b of bits) { b.v.y -= 20 * dt; b.m.position.addInPlace(b.v.scale(dt)); const g = groundAt(b.m.position.x, b.m.position.z) + .25; if (b.m.position.y < g && g > -100) { b.m.position.y = g; b.v.y *= -.32; b.v.x *= .7; b.v.z *= .7; b.s.scaleInPlace(.6); } b.m.rotation.addInPlace(b.s.scale(dt)); } if (broken > 9) mend(); }
    if (waveT < .8) { waveT += dt; const k = waveT / .8; wave.setEnabled(k < 1); wave.scaling.setAll(.5 + waveBig * (1 - Math.pow(1 - k, 3))); wm.alpha = .7 * (1 - k) ** 1.6; }
    const v = fly.on ? fly.v.length() : 0; camera(dt); const vel = fly.on ? fly.v : fly.face.scale(life.on ? life.beast.v : walk.v); const past = vel.subtract(gale); aura.tick(dt, power, past); fire.tick(dt, power, body.now.bristle * (1 - power), past); trails.tick(dt, fly.on ? clamp((v - 24) / 26) * (body.now.beat < 20 ? 1 : .3) : 0, power); lines.tick(dt, clamp((v - 42) / 45), vel, power); sun.position.set(Math.round(fly.p.x / 2) * 2, Math.round(fly.p.y / 2) * 2, Math.round(fly.p.z / 2) * 2).subtractInPlace(sun.direction.scale(110));
    if (snd.wind) { const now = snd.ctx.currentTime; snd.wind.gain.setTargetAtTime(fly.on ? .03 + clamp(v / 100) * .32 : .004 + gale.length() * .006, now, .15); snd.f.frequency.setTargetAtTime(300 + v * 16, now, .15); snd.beat.gain.setTargetAtTime(Math.max(0, -Math.cos(body.phase)) * clamp(body.now.beat * body.effort / 36) * .9, now, .04); }
    if ((captionT -= dt) < 0) ui.caption.style.opacity = 0; else ui.caption.style.opacity = 1; };
  let waveLock = false; scene.onBeforeRenderObservable.add(() => { if (!scene.manual) frame(clamp(engine.getDeltaTime() / 1000, .001, .05)); });

  // ---- THE BUTTONS
  function makeUi() { const css = document.createElement('style'); css.textContent = `#sk{position:fixed;left:0;right:0;bottom:0;padding:0 0 max(10px,env(safe-area-inset-bottom));z-index:9;font:600 15px/1 system-ui,sans-serif;color:#ece7df;pointer-events:none}#sk .row{display:flex;gap:6px;justify-content:safe center;overflow-x:auto;padding:3px 12px;pointer-events:auto;scrollbar-width:none}
#sk button{flex:none;min-height:42px;padding:0 13px;border:0;border-radius:3px;background:#1d1a1dd9;color:inherit;font:inherit;cursor:pointer}#sk button[aria-pressed=true]{background:#ece7df;color:#1d1a1d}#sk .hot[aria-pressed=true],#sk .play{background:#c3142b;color:#fff}#sk button:focus-visible{outline:3px solid #ff5a4a;outline-offset:-3px}
#skcap{text-align:center;font-size:clamp(20px,4vw,30px);color:#fff;text-shadow:0 1px 10px #000a,0 0 2px #000;padding-bottom:12px;opacity:0;transition:opacity .3s}#skwhite{position:fixed;inset:0;background:#f3ece4;opacity:0;pointer-events:none;z-index:8}`; document.head.appendChild(css);
    const box = document.createElement('div'), white = document.createElement('div'); box.id = 'sk'; white.id = 'skwhite'; const btn = (id, text, cls = '') => `<button id="sk-${id}" class="${cls}" aria-pressed="false">${text}</button>`;
    box.innerHTML = `<div id="skcap" role="status"></div><div class="row">${btn('play', 'Play the show', 'play')}${btn('power', 'Power', 'hot')}${btn('rider', 'Rider', '')}${btn('close', 'Rider view', '')}${btn('mask', 'Mask', '')}${btn('armour', 'Armour', '')}${btn('wind', 'Wind: breeze', '')}${btn('sound', 'Sound', '')}</div><div class="row">${Object.entries(MOVES).filter(e => !e[1].rescue).map(([k, m]) => btn(k, m.say)).join('')}${btn('settle', 'Land')}</div><div class="row">${Object.entries(MOVES).filter(e => e[1].rescue).map(([k, m]) => btn(k, m.say)).join('')}</div><div class="row">${Object.entries(GROUND).map(([k, g]) => btn(k, g[0])).join('')}${btn('takeoff', 'Take off')}</div><div class="row">${Object.entries(LIFE).map(([k, t]) => btn(k, t)).join('')}</div>`; document.body.append(white, box);
    const on = (id, v) => box.querySelector('#sk-' + id).setAttribute('aria-pressed', v), list = [...Object.keys(MOVES), ...Object.keys(GROUND), ...Object.keys(LIFE), 'settle', 'takeoff'];
    for (const id of list) box.querySelector('#sk-' + id).onclick = () => press(id);
    box.querySelector('#sk-play').onclick = () => { S.show = 0; S.power = false; start('stand', true); on('power', false); nextInShow(); }; box.querySelector('#sk-power').onclick = () => { S.power = !S.power; on('power', S.power); if (S.power) charge(); else { go.fire = !!MOVES[S.move]?.burn && go.fire; go.coil = 0; } }; box.querySelector('#sk-rider').onclick = () => { S.rider = !S.rider; ride.show = S.rider; on('rider', S.rider); on('mask', skree.armour.wears('mask')); on('armour', skree.armour.wears('body')); }; box.querySelector('#sk-wind').onclick = e => { const k = { calm: 'breeze', breeze: 'strong', strong: 'calm' }[wind.kind]; wind.set(k); e.currentTarget.textContent = 'Wind: ' + k; }; box.querySelector('#sk-mask').onclick = () => suit('mask'); box.querySelector('#sk-armour').onclick = () => suit('body'); box.querySelector('#sk-close').onclick = () => { S.close = !S.close; if (S.close && !S.rider) { S.rider = ride.show = true; on('rider', true); } on('close', S.close); userT = 0; camSnap = true; }; box.querySelector('#sk-sound').onclick = () => { snd.on = !snd.on; if (snd.out) snd.out.gain.value = snd.on ? .8 : 0; on('sound', snd.on); }; on('rider', true); on('sound', true);
    return { caption: box.querySelector('#skcap'), white, mark(m) { for (const id of list) on(id, id === m); on('rider', S.rider); } }; }

  // TAP the ground: the Runner goes there (only in Follow and Stay). A drag still turns the camera
  function addTap() { let from = null; canvas.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY, performance.now()]; }); canvas.addEventListener('pointerup', e => { if (!from || !life.on || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9 || performance.now() - from[2] > 400) return; const r = canvas.getBoundingClientRect(), ray = scene.createPickingRay((e.clientX - r.left) * engine.getRenderWidth() / r.width * engine.getHardwareScalingLevel(), (e.clientY - r.top) * engine.getRenderHeight() / r.height * engine.getHardwareScalingLevel(), Matrix.Identity(), cam); let y = 0, p = null; for (let i = 0; i < 4; i++) { if (ray.direction.y > -.01) return; p = ray.origin.add(ray.direction.scale((y - ray.origin.y) / ray.direction.y)); y = Math.max(0, groundAt(p.x, p.z)); } const to = life.tap(p); if (to) { userT = 0; burst(V(to.x, groundAt(to.x, to.z) + .15, to.z), true, 1.6); } }); }
  { const post = setupPost(scene, cam, tier); if (INKED) inkFinish(scene, tier, post); } addTap(); scene.show = { wind, fire, life, S, start, press: m => press(m, true), go: press, frame, body, skree, fly, ride, rider, mind, reins, hero, carry, cam, MOVES, credit: SKREE.credit, get power() { return power; } };
  // everything he may need is prepared while the loading words are still up, so nothing stutters the first time he burns or dives
  await Promise.race([Promise.all([aura.mesh, fire.mesh, fire.streamers, trails.mesh, lines.mesh, wave].map(m => m.material.forceCompilationAsync(m).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]);
  fly.on = false; start('stand', true); meadow(.001); start('soar', true); return scene;
}
