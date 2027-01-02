// EXPLORE (M1): the first build's open map, rebuilt in Babylon. 518 m square: river valley, the forest in the
// north-west, Relay Hill, the twisted grove, the farm, solar field, wind turbines and the city plateau.
// This file only puts the parts together; land.js = the layout, terrain.js = the ground, nature.js = trees and rocks.
import { buildStrongholds } from './strongholds.js';
import { buildWatchBases, TERRACE, CLOUD } from './watchBases.js';
import { makeWatch } from './theWatch.js';
import { loadWatchfolk } from '../world/watchfolk.js';
import { guard } from '../safety.js';
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { makeSky } from '../world/sky.js';
import { loadCharKit } from '../world/chars.js';
import { makeInput } from '../game/input.js';
import { Hero } from '../world/character.js';
import { makePlayer } from '../game/player.js';
import { makeHud } from '../game/hud.js';
import { makeGunsmith } from '../game/gunsmith.js';
import { makeMagic } from '../game/magic.js';
import { makeSpellBook } from '../game/spellbook.js';
import { makeCombat } from '../game/combat.js';
import { makeMission } from '../game/mission.js';
import { makeAudio } from '../game/audio.js';
import { makeTitle } from '../game/title.js';
import { makeDayCycle } from '../style/daycycle.js';
import { blow } from '../world/coat.js';
import { makeBlobs } from '../world/blob.js';
import { makeHalos } from '../world/halo.js';
import { openShade, makeShade } from '../world/shade.js';
import { setupPost } from '../style/post.js';
import { makeWorldLight } from '../style/light.js';
import { buildTerrain } from './terrain.js';
import { buildNature } from './nature.js';
import { buildGrass } from './grass.js';
import { buildTown } from './town.js';
import { buildLandmarks } from './landmarks.js';
import { makeExploreHud } from './hud.js';
import { buildDream } from './dream.js';
import { buildCityLife } from './citylife.js';
import { buildAir } from './air.js';
import { makeWreck } from '../world/wreck.js';
import { buildWonder } from './wonder.js';
import { tryPacks } from '../style/packs.js';
import { setPaintLite } from '../style/painterly.js';
import { makePerf } from '../perf.js';
import { INKED } from '../style/caps.js';
import { inkTown } from './inkTown.js';
import { SIGNAL } from './puffs.js';
import { T, SPAWN, heightM, EXW, X0, WATER } from './land.js';

const ASSETS = '../assets/';
export async function explore(engine, tier) {
  setPaintLite(!!tier.phone);
  const scene = new Scene(engine);
  scene.clearColor = new Color4(.86, .78, .70, 1);   // (fog + clear colour are set from the sky's horizon by makeWorldLight below)
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = tier.name === 'LOW' ? 55 : tier.name === 'MID' ? 95 : 110; scene.fogEnd = tier.name === 'LOW' ? 180 : tier.name === 'MID' ? 300 : 360;   // (0.8.1: starts further out: the brighter sky-coloured haze was washing out the town)   // the haze hides the draw distance (and gives depth: far = paler)
  scene.skipPointerMovePicking = true;
  if (!tier.shadows) openShade(scene);   // 0.114 phones: the painted shadows (before any ground is made: it reads them)
  await tryPacks(scene, tier);   // 0.93 can this device read packed textures? (style/packs.js)

  // light: warm low sun + cool sky fill (golden-hour read, like the slice)
  const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
  sky.intensity = 1.15; sky.diffuse = new Color3(.78, .85, 1); sky.groundColor = new Color3(.50, .42, .32);   // (0.8: less flat fill, so the sun gives shape)
  const sun = new DirectionalLight('sun', new Vector3(.55, -.7, .35), scene);
  sun.diffuse = new Color3(1, .88, .72); sun.intensity = 2.7;
  // shadows only in a 70 m box that follows you (the whole map at once would be blurry and slow)
  if (tier.name !== 'HIGH') { sun.autoUpdateExtends = false; sun.shadowFrustumSize = 70; sun.shadowMinZ = 1; sun.shadowMaxZ = 160; }   // (MID: one box that follows you)
  // HIGH (0.8): CASCADED shadows: 3 maps, sharp near you and still there 180 m out (one 70 m box ended in a hard line).
  // MID: the single box that follows you. LOW: none (blob shadows come later).
  const csm = tier.name === 'HIGH';
  const sg = !tier.shadows ? null : csm ? new CascadedShadowGenerator(1024, sun) : new ShadowGenerator(1024, sun);
  if (csm) { sg.numCascades = 3; sg.lambda = .85; sg.shadowMaxZ = 180; sg.stabilizeCascades = true; sg.cascadeBlendPercentage = .1; sg.usePercentageCloserFiltering = true; sg.bias = .003; sg.normalBias = .02; sg.depthClamp = true; }
  else if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .002; sg.normalBias = .02; }
  const cast = m => { if (sg) sg.addShadowCaster(m, false); };

  const land = buildTerrain(scene, tier);
  // 0.124 the island ends at its rim. Past it there is nothing to stand on but the ledge of the Low Keep, and the cloud
  const IN = X0 * T, OUT = EXW * T, off = (x, z) => x < IN || x > OUT || z < IN || z > OUT, landAt = (x, z) => off(x, z) ? (x > TERRACE.x0 && x < TERRACE.x1 && z > TERRACE.z0 && z < TERRACE.z1 ? TERRACE.y : CLOUD - 30) : heightM(x, z);
  const world = { sun, sg, cols: [], groundAt: landAt, cast, wet: (x, z) => !off(x, z) && heightM(x, z) < WATER - .25 };
  const town = await buildTown(scene, world, INKED && tier.phone ? { ...tier, near: 46 } : tier);   // (0.123 a phone: the far houses are painted too now, so they can take over sooner: a third fewer triangles in the streets)
  const life = buildCityLife(scene, world, tier, town);          // 0.44: stalls, awnings, bunting, washing, signs, birds
  const ink = INKED ? inkTown(scene, { town, world, tier, cast }) : null; if (ink) { const u = life.under; life.under = (c, on) => { u?.(c, on); ink.under(c, on); }; }   // 0.123 the painted street, in the real town (explore/inkTown.js)
  const nature = await buildNature(scene, tier, world);
  const marks = buildLandmarks(scene, world);
  const holds = buildStrongholds(scene, world, tier);   // 0.74: the two sides' camps and the bosses' lairs (explore/strongholds.js)
  const bases = buildWatchBases(scene, world, tier);   // 0.124 the Watch's posts, masts, locks and lifts, the rim, and what hangs under it (explore/watchBases.js)
  const grass = buildGrass(scene, tier);   // (0.8: real grass blades around you)
  if (sg) for (const m of scene.meshes) if (m.thinInstanceCount !== undefined && m.name !== 'water' && !m.name.startsWith('land_') && m.getTotalVertices() && m.name !== 'sky') sg.addShadowCaster(m, false);
  const skyDome = makeSky(scene, sun, tier);
  const env = makeWorldLight(scene, sun, { hemi: sky });   // 0.8.1: the sky lights the world (PBR kits get sky light, fill + haze take the sky's colours, water reflects it)

  const kit = await loadCharKit(scene, ASSETS, tier, { duel: true });   // 0.108 duel: the low blows, the stances and the Lance come with him
  const light = new URLSearchParams(location.search).get('skin') === 'light';   // (?skin=light: the lighter tone; a menu option later)
  const hero = new Hero(kit, { skin: light ? 'light' : 'dark' });   // 0.42: world/character.js
  await hero.arm();
  for (const m of hero.meshes) cast(m);
  const input = makeInput(engine.getRenderingCanvas());
  const sx = SPAWN.x * T, sz = SPAWN.y * T;
  const player = makePlayer(scene, world, hero, input, { tier, start: { x: sx, y: heightM(sx, sz), z: sz }, yaw: -Math.PI / 2, traversal: true, waterY: WATER, waterAt: (x, z) => off(x, z) ? -1e9 : WATER, sound: (n, v) => audio.play(n, v), inWater: (x, z) => !off(x, z) && world.groundAt(x, z) < WATER - .25 });   // facing west, down the road
  player.cam.maxZ = 700;
  // HALCYON: a small pool of troopers that holds the Signals (game/mission.js)
  const hud = makeHud(input, player);   // 0.43: one HUD for phone, laptop and controller (game/hud.js)
  const audio = makeAudio();
  const combat = makeCombat(scene, world, kit, player, input, hud, { tier, duel: true, sound: audio.play, origin: { x: 96 * T, z: 52 * T - 20 } });
  const blobs = tier.shadows ? null : makeBlobs(scene, world, player, combat.foes);   // (phones: world/blob.js)
  const shade = tier.shadows ? null : makeShade(scene, { nature, world, player, sun });   // 0.114 trees and houses cast shadows on a phone too (world/shade.js)
  const post = setupPost(scene, player.cam, tier); if (INKED) { post.ssao?.dispose(true); const ip = scene.imageProcessingConfiguration; if (!tier.phone) ip.contrast = 1.12; ip.vignetteWeight = 2; ip.vignetteColor.set(.10, .12, .20, 0); if (ip.colorCurves) { const c = ip.colorCurves; c.shadowsDensity = c.midtonesDensity = 0; c.shadowsSaturation = c.highlightsSaturation = 0; } }   // (painted ink has its own shade in the folds: the extra pass that darkened corners is off, and the laptop gets that time back)
  // 0.16 (The Island): the day cycle drives sky, sun/moon, fill light, haze, shadow tone and grade (style/daycycle.js)
  const day = makeDayCycle(scene, { sun: sun, fill: sky, sky: skyDome, env, tier, wash: INKED });
  const hud2 = makeExploreHud(marks.beacons, player, hud, input, combat);
  const smith = makeGunsmith({ arms: combat.arms, combat, input, player, sound: audio.play }); hud.smith = smith; hud.onSmith = () => smith.toggle(true); input.onSmith = () => smith.toggle(true);   // 0.72 the loadout (game/gunsmith.js)
  const magic = makeMagic({ scene, player, combat, world, tier, hud, sound: audio.play }); hud.magicOn = input.magicOn = magic.on; input.onTouchUI = () => hud.spell(magic.spell);   // 0.66 EMBER, THREAD, STILLNESS (game/magic.js)
  const book = makeSpellBook({ scene, player, combat, world, magic, input, hud, sound: audio.play });   // 0.67 change a spell's code (game/spellbook.js)
  player.vitals.onHurt = (n, from) => { hud.hurt(n, from); audio.play('hurt'); }; player.vitals.onDown = () => { audio.play('down'); magic.clear(); hud2.banner('DOWN', 'GET UP', 'some'); setTimeout(() => { mission.respawn(); player.vitals.reset(); combat.brain.rest(combat.foes); }, 2600); };
  const mission = makeMission({ scene, world, player, combat, beacons: marks.beacons, banner: hud2.banner, sound: audio.play });
  // 0.124 THE WATCH: 300 of them, on the island (explore/theWatch.js). The same people fight: a trooper is dressed as one of them (and costs a tenth of what he did)
  const folk = await loadWatchfolk(scene); for (const w of ['guard', 'halla', 'miro', 'dovi', 'zeku', 'tall', 'small']) folk.kind(w);   // (ready before you play: no hitch the first time you meet one)
  for (const f of mission.pool) folk.dress(f, 'guard');
  const watch = world.watch = makeWatch({ scene, world, player, combat, mission, bases, folk, beacons: marks.beacons, hud, banner: hud2.banner, input, day, tier, magic, sound: audio.play });
  let signals = marks.beacons.filter(b => b.found).length, rolled = false;
  for (const f of combat.foes) for (const m of f.ch.meshes) cast(m);
  const dream = buildDream(scene, tier, marks.beacons, heightM);   // 0.32 DREAM MOOD: heart motes + glass circles (explore/dream.js)

  const halos = makeHalos(scene, world);   // 0.117 every lamp said where it is while it was built: now they glow (world/halo.js)
  if (halos && life.under) { const u = life.under; life.under = (c, on) => { u(c, on); halos.under(c, on); }; }   // (a house that falls takes its lights with it)
  const wonder = buildWonder(scene, tier, world);   // 0.45: silver fields, the old ring, sky creatures (explore/wonder.js)
  const air = buildAir(scene, tier, nature.trees, sun);           // 0.44: sunrays, clouds round the peaks
  const perf = makePerf(scene, tier, player);
  const wreck = makeWreck({ scene, engine, world, town, life, land, nature, grass, wonder, player, combat, tier, sound: audio.play });   // 0.88 everything that can break (world/wreck.js)
  const edge = -120, far = EXW * T - edge, near = X0 * T + edge; let wasOff = false;   // (0.124 you can go over the rim: 120 m of open air, then the edge)
  player.opt && (player.opt.bounds = { min: near, max: far });   // (0.48 the movement knows where the edge is)   // (0.46: the island starts at X0 now)
  const title = makeTitle(input, audio), gate = document.getElementById('clickplay'); let paused = false, titleA = 1.3;
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(.05, engine.getDeltaTime() / 1000);
    // 0.45 PAUSE: the title, the options or the click-to-play screen is up: the island keeps breathing, the fight holds still
    title.poll(); if (title.open || hud.open) book.want = input.bookTap = false; const reading = book.update(dt); input.mute = book.trying; const hold = title.open || hud.open || reading || (!book.trying && gate?.style.display === 'flex');
    if (hold !== paused) { paused = hold; scene.animationTimeScale = hold ? .25 : 1; }
    blow(dt); blobs?.update(); day.update(dt); guard('shade', () => shade?.update(dt)); hud.update(dt);
    if (title.open) { const c = scene.activeCamera, a = (titleA += dt * .03), h = player.pos;   // (the island turns slowly behind the name, seen from high up)
      c.position.set(h.x + Math.sin(a) * 60, h.y + 62, h.z + Math.cos(a) * 60); c.setTarget(new Vector3(h.x - Math.sin(a) * 60, h.y + 20, h.z - Math.cos(a) * 60)); }
    if (hold) { input.poll(dt); input.consumeLook(); }
    // 0.48 each system in its own safety net (safety.js): if one ever fails, it skips a frame and the rest of the game goes on
    else { guard('player', () => player.update(dt)); guard('vitals', () => player.vitals.update(dt)); if (!book.trying) guard('mission', () => mission.update(dt));
      guard('combat', () => combat.update(dt)); guard('magic', () => magic.update(dt, input)); }
    guard('heroSane', () => player.sane?.());   // (0.48 NaN guard: puts the hero back to his last good state if any number went bad)
    guard('audio', () => audio.update(dt, { ear: { x: player.pos.x, z: player.pos.z, yaw: player.yaw },
      // 0.68 the held powers, straight from the state of the game: nothing to hear when it is paused
      powers: hold ? { still: false } : { ...player.lanceHum, rush: player.rush ? Math.max(.05, Math.min(1, Math.hypot(player.vx, player.vz) / 45)) : player.flight.boostK > .05 ? player.flight.boostK * Math.min(1, player.flight.v / 70) : 0, charge: Math.max(0, player.coilK ?? 0, player.blocking === 'charge' ? player.chargeK ?? 0 : 0, player.charge ?? 0), ward: player.wardK >= 0 ? Math.max(.02, player.wardK) : 0,
        thread: magic.fx.taut(), burn: magic.fx.blaze(), still: !!magic.fx.still && player.timeAt(player.pos) < .5 }, rush: !!player.rush, speed: Math.hypot(player.vx, player.vz), air: player.flight.on, airK: Math.min(1, player.flight.v / 78), ground: player.ground, night: (day.mood?.stars || 0) > .5, fight: combat.foes.some(f => !f.dead && f.mind !== 'patrol' && f.mind !== 'return') }));
    if (player.rollT > 0 && !rolled) audio.play('dash'); rolled = player.rollT > 0;
    const n = marks.beacons.reduce((s, b) => s + (b.found ? 1 : 0), 0); if (n > signals) audio.play('signal'); signals = n;
    // map edge. 0.48: the speed INTO the edge is taken away too. Before, only the position was held, so at the west edge (which runs
    // through the river) he kept 'running' at 4 m/s into nothing: legs going, going nowhere, for as long as you held forward
    { const P = player, x0 = P.pos.x, z0 = P.pos.z; P.pos.x = Math.max(near, Math.min(far, x0)); P.pos.z = Math.max(near, Math.min(far, z0));
      if (P.pos.x !== x0 && P.vx * (x0 - P.pos.x) > 0) P.vx = 0; if (P.pos.z !== z0 && P.vz * (z0 - P.pos.z) > 0) P.vz = 0;
      // 0.124 under the rim is rock: from outside and below you can't come in through it
      const o = off(P.pos.x, P.pos.z); if (!o && wasOff && P.pos.y < Math.min(WATER, heightM(P.pos.x, P.pos.z)) - 1) { const a = [P.pos.x - IN, OUT - P.pos.x, P.pos.z - IN, OUT - P.pos.z], i = a.indexOf(Math.min(...a)); if (i === 0) P.pos.x = IN - .4; else if (i === 1) P.pos.x = OUT + .4; else if (i === 2) P.pos.z = IN - .4; else P.pos.z = OUT + .4; if (i < 2) P.vx = 0; else P.vz = 0; } else wasOff = o; }
    if (hero.runner) {   // the gauntlet runes wake up near a signal you haven't found (within 40 m) and while gliding
      let near = 0; for (const b of marks.beacons) if (!b.found) near = Math.max(near, 1 - Math.hypot(b.x - player.pos.x, b.z - player.pos.z) / 40);
      hero.runner.glow = Math.max(near, player.flight.on ? .8 : 0); }
    // 0.18 THE ISLAND LISTENS: Signal veins in bark and rock glow with the night (faint by day), brighter near the
    // nearest signal you haven't found; the clock drives the crowns' sway and the pulse shiver (puffs.js)
    SIGNAL.clock.x += dt; SIGNAL.clock.y += dt;
    const m = day.mood; SIGNAL.glow.x = .06 + (m ? m.stars : 0) * .85; SIGNAL.glow.y = .55;
    let bd = 1e9; SIGNAL.beacon.set(0, -999, -9999);
    for (const b of marks.beacons) if (!b.found) { const d = Math.hypot(b.x - player.pos.x, b.z - player.pos.z); if (d < bd) { bd = d; SIGNAL.beacon.set(b.x, 0, b.z); } }
    guard('ink', () => ink?.update(dt, player.pos, (n, all) => { audio.play('signal'); hud.feed(`FOUND ${n} OF ${all}`, true); })); guard('nature', () => nature.update(dt, player.pos, player.yaw, player.flight)); guard('wreck', () => wreck.update(dt)); guard('grass', () => grass.update(player.pos, player.flight)); guard('marks', () => marks.update(dt)); guard('holds', () => holds.update(dt, player.pos)); guard('bases', () => bases.update(dt, day.mood)); if (!hold) guard('watch', () => watch.update(dt)); guard('land', () => land.water.material.paint(dt, day.mood)); guard('dream', () => dream.update(dt, player.pos, day.mood)); guard('air', () => air.update(dt, player.pos, day.mood)); guard('wonder', () => wonder.update(dt, player.pos, day.mood)); guard('halos', () => halos?.update(dt, day.mood)); guard('life', () => life.update(dt, day.mood)); guard('hud', () => hud2.update(dt));
    if (!csm) sun.position.copyFrom(player.pos).subtractInPlace(sun.direction.scale(90));   // the shadow box follows you, wherever the sun / moon is (cascades follow the camera on their own)
  });
  return Object.assign(scene, { watch, bases, folk, ink, shade, halos, wreck, damage: world.damage, town, holds, title, wonder, audio, mission, life, air, perf, magic, book, gameHud: hud, day, player, hero, combat, input, nature, grass, land, town, marks, dream, hud: hud2, worldCols: world.cols, worldGround: (x, z) => world.groundAt(x, z) });   // (worldCols / worldGround: for tests)
}
