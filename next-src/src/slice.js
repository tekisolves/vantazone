// STEP 3: THE FIRST PLAYABLE SLICE. One street of the new map, in the new style: walk, sprint, jump, shoot
// HALCYON troopers. Everything is put together here; each part lives in its own file.
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { buildStreet } from './world/street.js';
import { buildCity } from './world/city.js';
import { makeSky } from './world/sky.js';
import { loadCharKit } from './world/chars.js';
import { makeInput } from './game/input.js';
import { makeGear } from './world/fx.js';
import { makePlayer } from './game/player.js';
import { makeCombat } from './game/combat.js';
import { makeDayCycle } from './style/daycycle.js';
import { setupPost } from './style/post.js';
import { makeWorldLight } from './style/light.js';

const ASSETS = '../assets/';
export async function slice(engine, tier) {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(.86, .78, .70, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 35; scene.fogEnd = 130; scene.fogColor = new Color3(.80, .76, .74);   // warm haze, matches the sky's horizon
  scene.skipPointerMovePicking = true;
  const hud = document.getElementById('hud2');

  // 0.5: the textured Downtown City kit street (?flat = 0.4's flat-colour street)
  const world = new URLSearchParams(location.search).has('flat') ? await buildStreet(scene, tier, ASSETS) : await buildCity(scene, tier, './');
  const skyDome = makeSky(scene, world.sun);
  const env = makeWorldLight(scene, world.sun, { hemi: scene.getLightByName('sky') });   // 0.8.1: same sky light as Explore
  const kit = await loadCharKit(scene, ASSETS);
  const hero = kit.make('RUNNER', { idle: 'Pistol_Idle_Loop', skin: new URLSearchParams(location.search).get('skin') === 'light' ? 'light' : 'dark' });   // 0.22: dark skin by default (?skin=light for the lighter tone; a menu option later)
  hero.gear = await makeGear(scene, hero);   // 0.15: the pistol in his hand, dash smears, slide sparks
  for (const m of hero.meshes) world.cast(m);
  const input = makeInput(engine.getRenderingCanvas(), hud);
  const player = makePlayer(scene, world, hero, input);
  const combat = makeCombat(scene, world, kit, player, input, hud);
  for (const f of combat.foes) for (const m of f.ch.meshes) world.cast(m);
  setupPost(scene, player.cam, tier);
  // 0.16 (The Island): the day cycle drives sky, sun/moon, fill light, haze, shadow tone and grade (style/daycycle.js)
  const day = makeDayCycle(scene, { sun: world.sun, fill: scene.getLightByName('sky'), sky: skyDome, env, tier });

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(.05, engine.getDeltaTime() / 1000);    // (a long hitch never becomes a huge jump)
    player.update(dt); combat.update(dt); day.update(dt);
  });
  return Object.assign(scene, { day, player, combat, input });
}
