// THE TRAINING RING (next/?ring): one opponent, a floor and a sky. The place where hand to hand is built and felt before it goes into the island.
// It shares the Runner, the controls and the fight itself (game/combat.js with duel: true) with Explore, and none of its map, so it loads fast
// and nothing done here can break the game. Links: ?ring  ?ring&foe=calm (he only guards)  ?ring&foe=still (a dummy)  ?ring&hero=coat
import { guard } from '../safety.js';
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { painterly } from '../style/painterly.js';
import { makeSky } from '../world/sky.js';
import { loadCharKit } from '../world/chars.js';
import { makeInput } from '../game/input.js';
import { Hero } from '../world/character.js';
import { makePlayer } from '../game/player.js';
import { makeCombat } from '../game/combat.js';
import { FORMS } from '../game/duel.js';
import { makeHud } from '../game/hud.js';
import { makeAudio } from '../game/audio.js';
import { makeDayCycle } from '../style/daycycle.js';
import { tryPacks } from '../style/packs.js';
import { setPaintLite } from '../style/painterly.js';
import { INK, TYPE } from '../style/identity.js';
import { blow } from '../world/coat.js';
import { makeBlobs } from '../world/blob.js';
import { setupPost } from '../style/post.js';
import { makeWorldLight } from '../style/light.js';

const R = 13, FOE_HP = 900;
// only his body here: guns, spells and the big powers stay out of the ring
const LOCKED = ['fire', 'pending', 'aim', 'pulse', 'pulseHeld', 'reload', 'magic', 'magicHeld', 'magicNext', 'holster', 'gun', 'bookTap'];
const HOW = {
  kbm: [['V', 'high blow'], ['C + V', 'low blow'], ['hold V', 'draw the Lance'], ['let go of V', 'let it fly'], ['V again, held', 'keep the beam going'], ['hold R', 'guard high'], ['C + R', 'guard low'], ['R at the last moment', 'parry'], ['V as your blow lands', 'perfect strike'], ['H', 'change your stance'], ['A D', 'walk round him'], ['Q', 'dash']],
  pad: [['R3', 'high blow'], ['B + R3', 'low blow'], ['hold R3', 'draw the Lance'], ['let go of R3', 'let it fly'], ['R3 again, held', 'keep the beam going'], ['hold X / Square', 'guard high'], ['B + X', 'guard low'], ['X at the last moment', 'parry'], ['R3 as your blow lands', 'perfect strike'], ['D-pad down', 'change your stance'], ['left stick', 'walk round him'], ['RB', 'dash']],
  touch: [['MELEE', 'high blow'], ['MELEE, slide down', 'low blow'], ['hold MELEE', 'draw the Lance'], ['let go', 'let it fly'], ['MELEE again, held', 'keep the beam going'], ['hold GUARD', 'guard high'], ['GUARD, slide down', 'guard low'], ['GUARD at the last moment', 'parry'], ['MELEE as your blow lands', 'perfect strike'], ['STANCE', 'change your stance'], ['left thumb', 'walk round him'], ['SLIDE', 'dash']],
};

export async function ring(engine, tier) {
  setPaintLite(!!tier.phone); const mood = new URLSearchParams(location.search).get('foe');
  const scene = new Scene(engine); scene.clearColor = new Color4(.86, .78, .70, 1); scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 40; scene.fogEnd = 140; scene.skipPointerMovePicking = true;
  await tryPacks(scene, tier);
  const fill = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); fill.intensity = 1.15; fill.diffuse = new Color3(.78, .85, 1); fill.groundColor = new Color3(.50, .42, .32);
  const sun = new DirectionalLight('sun', new Vector3(.55, -.7, .35), scene); sun.diffuse = new Color3(1, .88, .72); sun.intensity = 2.7; sun.position = new Vector3(-25, 32, -16);
  sun.autoUpdateExtends = false; sun.shadowFrustumSize = 30; sun.shadowMinZ = 1; sun.shadowMaxZ = 90;
  const sg = tier.shadows ? new ShadowGenerator(1024, sun) : null; if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .003; sg.normalBias = .02; }
  const cast = m => { if (sg) sg.addShadowCaster(m, false); };
  const paint = (name, hex) => { const m = painterly(scene, name, null, { stroke: .10, real: .55, ink: 0, hatch: 0 }); m.diffuseColor = Color3.FromHexString(hex); return m; };
  const flat = (name, r, hex, y) => { const d = CreateDisc(name, { radius: r, tessellation: 64 }, scene); d.rotation.x = Math.PI / 2; d.position.y = y; d.material = paint(name, hex); d.receiveShadows = true; d.isPickable = false; return d; };
  flat('land_far', 150, '#8b8f86', -.02); flat('land_ring', R, '#a39d92', 0); const mark = flat('land_mark', 2.2, '#8e887e', .004); mark.receiveShadows = true;
  const rim = CreateTorus('land_rim', { diameter: R * 2, thickness: .16, tessellation: 72 }, scene); rim.material = paint('rim', '#1a1820'); rim.isPickable = false;

  const groundAt = () => 0, world = { sun, sg, cols: [], groundAt, cast };
  const sky = makeSky(scene, sun, tier), env = makeWorldLight(scene, sun, { hemi: fill });
  const kit = await loadCharKit(scene, '../assets/', tier, { duel: true }), hero = new Hero(kit, { skin: 'dark' }); await hero.arm(); for (const m of hero.meshes) cast(m);
  const input = makeInput(engine.getRenderingCanvas()), audio = makeAudio();
  const player = makePlayer(scene, world, hero, input, { tier, start: { x: 0, y: 0, z: -2.4 }, yaw: 0, sound: (n, v) => audio.play(n, v) });
  hero.holster?.snap?.(true); if (hero.holster) hero.holster.auto = false;
  const poll = input.poll; input.poll = dt => { poll.call(input, dt); input.stance = input.holster; for (const k of LOCKED) if (input[k]) input[k] = false; };
  const hud = makeHud(input, player); hud.S.hints = false;
  const combat = makeCombat(scene, world, kit, player, input, hud, { tier, duel: true, only: [[0, 1.6, 'trooper']], sound: (n, v, at) => audio.play(n, v, at) });
  const foe = combat.foes[0]; for (const m of foe.meshes) cast(m);
  const fresh = () => { foe.lane = { x: 0, z: 0 }; foe.spawn(world, foe.lane, 1.6); foe.hp = FOE_HP; foe.form = FORMS[Math.floor(Math.random() * FORMS.length)][1]; foe.clearFull(); foe.yaw = Math.PI; foe.noGun = true; };

  // HIS FOOTWORK: he comes to you, stops an arm and a step away, and circles, now one way and now the other (combat.js decides when he strikes)
  let side = 1, sideT = 0; if (mood) foe.passive = mood; const face = p => Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
  foe.brain = Object.assign(Object.create(combat.brain), { alert() {}, think(f, dt) {
    const p = f.root.position, dx = player.pos.x - p.x, dz = player.pos.z - p.z, d = Math.hypot(dx, dz) || 1; f.turn(face(p), dt, 9); f.mind = 'fight'; const near = d < 3.4; f.restF = near ? f.form : null; if (near ? !f.state.F : /^M_Stance/.test(f.state.F || '')) f.clearFull();   // (0.104 close, he is in his stance and world/feet.js steps for him)
    if (mood === 'still') { f.gait(0); return true; }
    if ((sideT -= dt) <= 0) { sideT = 1 + Math.random() * 1.8; side = Math.random() < .3 ? 0 : -side || 1; }
    const close = d > 1.95 ? Math.min(2.6, (d - 1.95) * 2.4) : d < 1.35 ? -1.4 : 0, s = d < 3 ? side * .75 : 0; const e = 1 - Math.exp(-dt / .11); f.wx = (f.wx || 0) + ((dx * close + dz * s) / d - (f.wx || 0)) * e; f.wz = (f.wz || 0) + ((dz * close - dx * s) / d - (f.wz || 0)) * e;   // (he gathers speed and loses it: nobody changes direction in a frame)
    f.moveBy(f.wx * dt, f.wz * dt); f.gait(Math.abs(close) > .3 ? close : Math.abs(s)); return true; } });
  fresh(); foe.lancer = !mood || mood === 'lance';

  const blobs = tier.shadows ? null : makeBlobs(scene, world, player, combat.foes); setupPost(scene, player.cam, tier);
  const day = makeDayCycle(scene, { sun, fill, sky, env, tier });
  const unlock = () => audio.start?.(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock);

  // ---- on screen: how much he has left, which way his blow is coming, and the controls (tap them away)
  const css = document.createElement('style'); css.textContent = `#rg{position:fixed;inset:0;pointer-events:none;z-index:7;font:600 12px/1.35 ${TYPE.display};color:${INK.bone};letter-spacing:.05em}
    #rg .bar{position:absolute;left:58%;top:calc(14px + env(safe-area-inset-top,0px));width:min(44vw,360px);height:9px;transform:translateX(-50%);background:${INK.vanta};clip-path:polygon(7px 0,100% 0,calc(100% - 7px) 100%,0 100%)}#rg .bar i{display:block;height:100%;width:100%;background:#D0122C;transform-origin:0 50%}
    #rg .tell{position:absolute;left:50%;top:21%;transform:translateX(-50%);font:800 21px/1 ${TYPE.display};letter-spacing:.12em;-webkit-text-stroke:4px ${INK.vanta};paint-order:stroke fill;opacity:0}#rg .tell.on{opacity:1}
    #rg .how{position:absolute;left:calc(16px + env(safe-area-inset-left,0px));top:calc(14px + env(safe-area-inset-top,0px));background:rgba(11,10,16,.78);padding:9px 13px;pointer-events:auto;cursor:pointer;touch-action:none}#rg .how div{display:flex;gap:10px;justify-content:space-between}#rg .how span{opacity:.75;font-weight:500}#rg .how.shut div:not(:first-child){display:none}
    #hud2 #xh,#hud2 #obj,#hud2 #ammo,#hud2 #wep{display:none!important}.vbtn.fire,.vbtn.fire2,.vbtn.aim,.vbtn.pulse,.vbtn.gun,.vbtn.view,.vbtn.magic,.vbtn.swap{display:none!important}`; document.head.appendChild(css);
  const ui = document.createElement('div'); ui.id = 'rg'; ui.innerHTML = '<div class="bar"><i></i></div><div class="tell"></div><div class="how"></div>'; document.body.appendChild(ui);
  const bar = ui.querySelector('.bar i'), tell = ui.querySelector('.tell'), how = ui.querySelector('.how'); how.addEventListener('pointerdown', e => { e.stopPropagation(); how.classList.toggle('shut'); });
  let shown = null, hpWas = -1, told = '';
  function screen() {
    const dev = input.touch ? 'touch' : input.device === 'pad' ? 'pad' : 'kbm';
    if (dev !== shown) { shown = dev; how.innerHTML = '<div><b>THE RING</b><span>tap to hide</span></div>' + HOW[dev].map(([k, v]) => `<div><b>${k}</b><span>${v}</span></div>`).join(''); if (dev === 'touch') input.ringLayout?.(); }
    if (foe.hp !== hpWas) { hpWas = foe.hp; bar.style.transform = `scaleX(${Math.max(0, foe.hp / FOE_HP)})`; }
    const m = foe.fighter?.move, now = combat.duel.clash ? 'TAP ' + (dev === 'touch' ? 'MELEE' : dev === 'pad' ? 'R3' : 'V') + '!' : foe.lance?.loading ? 'LANCE' : m && foe.told ? (m.heavy ? 'HEAVY' : m.height === 'low' ? 'LOW' : 'HIGH') : ''; if (now !== told) { told = now; if (now) { tell.textContent = now; tell.style.color = now === 'HEAVY' || now === 'LANCE' || now.startsWith('TAP') ? '#ff5a4a' : now === 'LOW' ? '#ffc46b' : INK.bone; } tell.classList.toggle('on', !!now); }
  }
  player.vitals.onHurt = (n, from) => hud.hurt(n, from); let downT = 0; player.vitals.onDown = () => { downT = 1.6; hud.feed?.('HE GOT YOU. AGAIN.', true); };

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(.05, engine.getDeltaTime() / 1000);
    guard('blow', () => blow(dt)); guard('player', () => player.update(dt));
    const l = Math.hypot(player.pos.x, player.pos.z); if (l > R - .6) { player.pos.x *= (R - .6) / l; player.pos.z *= (R - .6) / l; }                 // the rim holds them both in
    { const x = foe.lane.x + foe.off2, z = foe.lane.z + foe.z, q = Math.hypot(x, z); if (q > R - .8 && !foe.dead) { foe.off2 = x * (R - .8) / q - foe.lane.x; foe.z = z * (R - .8) / q - foe.lane.z; } }
    guard('vitals', () => player.vitals.update(dt)); guard('combat', () => combat.update(dt)); guard('hud', () => hud.update(dt)); guard('ring', screen); guard('blobs', () => blobs?.update());
    if (foe.gear?.root?.isEnabled()) foe.gear.root.setEnabled(false);                                     // (fists only)
    if (foe.dead && foe.dead < 2.2) fresh(); if (downT > 0 && (downT -= dt) <= 0) { player.vitals.reset(); player.pos.set(0, 0, -2.4); fresh(); }
    guard('heroSane', () => player.sane?.()); guard('day', () => day.update(0));
    guard('audio', () => audio.update(dt, { ear: { x: player.pos.x, z: player.pos.z, yaw: player.yaw }, powers: { still: false, charge: Math.max(0, player.artK ?? 0) }, rush: player.rush, speed: Math.hypot(player.vx, player.vz), air: false, ground: player.ground, night: false, fight: true }));
  });
  return Object.assign(scene, { audio, day, player, hero, input, combat, gameHud: hud, worldCols: world.cols, worldGround: groundAt, mission: { update() {} }, fresh });
}
