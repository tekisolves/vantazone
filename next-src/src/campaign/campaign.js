// CAMPAIGN (next/?campaign): the story's own island. It shares the Runner, the controls, the light and the sound with Explore, and nothing of
// Explore's map, so neither can break the other. Grey-box stage: Chapter 1, the wall to Oru's house to the yard.
//   island.js   the layout (move things here)      build.js  how it is drawn      route.js  what happens, and the words
// Test links: ?campaign&step=chasm starts at a step (names in route.js), ?campaign&tod=dusk holds one time of day.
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
import { makeAudio } from '../game/audio.js';
import { makeDayCycle } from '../style/daycycle.js';
import { tryPacks } from '../style/packs.js';
import { setPaintLite } from '../style/painterly.js';
import { blow } from '../world/coat.js';
import { makeBlobs } from '../world/blob.js';
import { setupPost } from '../style/post.js';
import { makeWorldLight } from '../style/light.js';
import { START, groundAt } from './island.js';
import { buildIsland } from './build.js';
import { makeRoute } from './route.js';

// THE STORY LOCK: in Chapter 1 he has no powers and no gun. These buttons do nothing until the chapter that teaches them.
const LOCKED = ['fire', 'pending', 'aim', 'roll', 'rollHeld', 'pulse', 'pulseHeld', 'melee', 'meleeHeld', 'guardHeld', 'reload', 'magic', 'magicHeld', 'magicNext', 'holster', 'gun', 'shoulder', 'bookTap'];

export async function campaign(engine, tier) {
  setPaintLite(!!tier.phone);
  const scene = new Scene(engine); scene.clearColor = new Color4(.86, .78, .70, 1); scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 90; scene.fogEnd = 320; scene.skipPointerMovePicking = true;
  await tryPacks(scene, tier);
  const fill = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); fill.intensity = 1.15; fill.diffuse = new Color3(.78, .85, 1); fill.groundColor = new Color3(.50, .42, .32);
  const sun = new DirectionalLight('sun', new Vector3(.55, -.7, .35), scene); sun.diffuse = new Color3(1, .88, .72); sun.intensity = 2.7;
  // shadows: the same three levels as Explore (sharp cascades on laptops, one box that follows him on MID, blobs on LOW)
  const csm = tier.name === 'HIGH'; if (!csm) { sun.autoUpdateExtends = false; sun.shadowFrustumSize = 70; sun.shadowMinZ = 1; sun.shadowMaxZ = 160; }
  const sg = !tier.shadows ? null : csm ? new CascadedShadowGenerator(1024, sun) : new ShadowGenerator(1024, sun);
  if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .003; sg.normalBias = .02; if (csm) { sg.numCascades = 3; sg.lambda = .85; sg.shadowMaxZ = 180; sg.stabilizeCascades = true; sg.cascadeBlendPercentage = .1; sg.depthClamp = true; } }
  const cast = m => { if (sg) sg.addShadowCaster(m, false); };

  const world = { sun, sg, cols: [], groundAt, cast }, island = buildIsland(scene, world);
  const sky = makeSky(scene, sun, tier), env = makeWorldLight(scene, sun, { hemi: fill });

  const kit = await loadCharKit(scene, '../assets/', tier), hero = new Hero(kit, { skin: 'dark' }); await hero.arm(); for (const m of hero.meshes) cast(m);
  const input = makeInput(engine.getRenderingCanvas()), audio = makeAudio();
  const player = makePlayer(scene, world, hero, input, { tier, start: START, yaw: START.yaw, traversal: true, sound: (n, v) => audio.play(n, v) });
  player.cam.maxZ = 1400; player.flight.unlocked = false; hero.holster?.snap?.(true);
  // the buttons, after everything has been read: powers off, and jump is always a plain jump (holding it is a power too)
  const poll = input.poll; let was = false; input.poll = dt => { poll.call(input, dt); for (const k of LOCKED) if (input[k]) input[k] = false; const j = !!input.jump; input.jump = j && !was; was = j; };

  // NO GUNS AND NO VANTA YET: what he carries and the glow of his powers stay out of sight. (Number Six, his glider, comes as its own job)
  const plain = () => { const h = hero.holster; if (h && h.state === 'hand') h.snap(true); for (const m of scene.meshes) if (m.isVisible && /^(gun_|rack$|rush)/.test(m.name)) m.isVisible = false; for (const q of scene.particleSystems) if (/^rush|^steam/.test(q.name) && q.emitRate) { q.emitRate = 0; q.manualEmitCount = 0; } };
  const hud = makeHud(input, player); hud.S.hints = false;
  const blobs = tier.shadows ? null : makeBlobs(scene, world, player, []);
  setupPost(scene, player.cam, tier);
  const day = makeDayCycle(scene, { sun, fill, sky, env, tier });
  const route = makeRoute({ scene, player, input, hero, day, sound: audio.play });
  const at = new URLSearchParams(location.search).get('step'); if (at && route.steps.includes(at)) route.start(at);
  const unlock = () => audio.start?.(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock);

  const gate = document.getElementById('clickplay'); let hold = false, plainT = 0;
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(.05, engine.getDeltaTime() / 1000), h = hud.open || route.step === 'end' || gate?.style.display === 'flex';
    if (h !== hold) { hold = h; scene.animationTimeScale = h ? .25 : 1; }
    guard('blow', () => blow(dt)); guard('island', () => island.update(dt)); guard('hud', () => hud.update(dt)); guard('blobs', () => blobs?.update());
    if (hold) { input.poll(dt); input.consumeLook(); }
    else { player.signalBurst = 0; guard('player', () => player.update(dt)); guard('route', () => route.update(dt)); }
    if ((plainT -= dt) <= 0) { plainT = .5; guard('plain', plain); } for (const m of hero.meshes) if (m.worn) m.worn.charge = 0;
    guard('heroSane', () => player.sane?.()); guard('day', () => day.update(0));   // (the story moves the clock, not the time you take: route.js)
    guard('audio', () => audio.update(dt, { ear: { x: player.pos.x, z: player.pos.z, yaw: player.yaw }, powers: { still: false }, rush: false, speed: Math.hypot(player.vx, player.vz), air: player.flight.on, airK: Math.min(1, player.flight.v / 40), ground: player.ground, night: route.step === 'quiet', fight: false }));
    if (!csm) sun.position.copyFrom(player.pos).subtractInPlace(sun.direction.scale(90));
  });
  return Object.assign(scene, { route, island, audio, day, player, hero, input, gameHud: hud, worldCols: world.cols, worldGround: groundAt });
}
