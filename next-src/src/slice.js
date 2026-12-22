// STEP 3: THE FIRST PLAYABLE SLICE. One street of the new map, in the new style: walk, sprint, jump, shoot
// HALCYON troopers. Everything is put together here; each part lives in its own file.
import { guard } from './safety.js';
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { buildStreet } from './world/street.js';
import { buildCity } from './world/city.js';
import { makeSky } from './world/sky.js';
import { loadCharKit } from './world/chars.js';
import { makeInput } from './game/input.js';
import { Hero } from './world/character.js';
import { makePlayer } from './game/player.js';
import { makeHud } from './game/hud.js';
import { makeMagic } from './game/magic.js';
import { makeCombat } from './game/combat.js';
import { makeDayCycle } from './style/daycycle.js';
import { tryPacks } from './style/packs.js';
import { setPaintLite } from './style/painterly.js';
import { blow } from './world/coat.js';
import { makeBlobs } from './world/blob.js';
import { setupPost } from './style/post.js';
import { makeWorldLight } from './style/light.js';

const ASSETS = '../assets/';
export async function slice(engine, tier) {
  setPaintLite(!!tier.phone);
  const scene = new Scene(engine);
  scene.clearColor = new Color4(.86, .78, .70, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 35; scene.fogEnd = 130; scene.fogColor = new Color3(.80, .76, .74);   // warm haze, matches the sky's horizon
  scene.skipPointerMovePicking = true;
  await tryPacks(scene, tier);   // 0.93 can this device read packed textures? (style/packs.js)

  // 0.5: the textured Downtown City kit street (?flat = 0.4's flat-colour street)
  const world = new URLSearchParams(location.search).has('flat') ? await buildStreet(scene, tier, ASSETS) : await buildCity(scene, tier, './');
  const skyDome = makeSky(scene, world.sun, tier);
  const env = makeWorldLight(scene, world.sun, { hemi: scene.getLightByName('sky') });   // 0.8.1: same sky light as Explore
  const kit = await loadCharKit(scene, ASSETS, tier);
  const light = new URLSearchParams(location.search).get('skin') === 'light';   // (?skin=light: the lighter tone; a menu option later)
  const hero = new Hero(kit, { skin: light ? 'light' : 'dark' });   // 0.42: world/character.js
  await hero.arm();
  for (const m of hero.meshes) world.cast(m);
  const input = makeInput(engine.getRenderingCanvas());
  const player = makePlayer(scene, world, hero, input);
  const hud = makeHud(input, player);
  const combat = makeCombat(scene, world, kit, player, input, hud, { tier });
  const magic = makeMagic({ scene, player, combat, world, tier, hud }); hud.magicOn = input.magicOn = magic.on;
  player.vitals.onHurt = (n, from) => hud.hurt(n, from); player.vitals.onDown = () => setTimeout(() => player.vitals.reset(), 2600);
  for (const f of combat.foes) for (const m of f.ch.meshes) world.cast(m);
  const blobs = tier.shadows ? null : makeBlobs(scene, world, player, combat.foes);   // (phones: world/blob.js)
  setupPost(scene, player.cam, tier);
  // 0.16 (The Island): the day cycle drives sky, sun/moon, fill light, haze, shadow tone and grade (style/daycycle.js)
  const day = makeDayCycle(scene, { sun: world.sun, fill: scene.getLightByName('sky'), sky: skyDome, env, tier });

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(.05, engine.getDeltaTime() / 1000);    // (a long hitch never becomes a huge jump)
    // 0.48 each system in its own safety net (safety.js)
    guard('blow', () => blow(dt)); guard('player', () => player.update(dt)); guard('heroSane', () => player.sane?.()); guard('vitals', () => player.vitals.update(dt)); guard('combat', () => combat.update(dt));
    guard('magic', () => magic.update(dt, input)); guard('hud', () => hud.update(dt)); guard('blobs', () => blobs?.update()); guard('day', () => day.update(dt));
  });
  return Object.assign(scene, { magic, gameHud: hud, day, player, combat, input });
}
