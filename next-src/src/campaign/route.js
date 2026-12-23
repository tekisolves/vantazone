// CAMPAIGN ROUTE: Chapter 1, "Special Delivery", scenes 1, 4 and 5, as grey boxes. What happens, in order, and the few words on screen.
// Words come from the approved script (Drive: Chapter 1 script). The whisper is small and plain, with no name. No cinematics:
// he can always move. Falling off costs nothing: the cloud turns white and he is back where he last stood safely.
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { INK, TYPE } from '../style/identity.js';
import { START, ROOFS, ORU, DOOR, LETTER, TOWER, YARD, CLOUD, BOXES, onLand, groundAt } from './island.js';

const CSS = `
#cmp{position:fixed;inset:0;pointer-events:none;z-index:12;color:${INK.bone};font-family:${TYPE.display}}
#cmp .goal{position:absolute;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);text-align:center;font:700 clamp(14px,2.1vw,19px) ${TYPE.display};letter-spacing:.14em;text-shadow:0 1px 3px #000a;white-space:nowrap}
#cmp .goal small{display:block;font:500 11px ${TYPE.mono};letter-spacing:.1em;color:${INK.signal};margin-top:3px}
#cmp .way{position:absolute;left:0;top:0;width:14px;height:14px;margin:-7px;background:${INK.signal};transform:rotate(45deg);box-shadow:0 0 0 2px #0b0a1088}
#cmp .say{position:absolute;left:50%;bottom:21%;transform:translateX(-50%);max-width:min(640px,64vw);text-align:center;font:600 clamp(16px,2.5vw,22px)/1.35 ${TYPE.display};letter-spacing:.03em;text-shadow:0 1px 2px #000,0 0 12px #000b;opacity:0;transition:opacity .18s}
#cmp .say b{color:${INK.halo};font-weight:700;letter-spacing:.12em;font-size:.72em;display:block}
#cmp .low{position:absolute;left:50%;bottom:33%;transform:translateX(-50%);font:italic 500 clamp(17px,2.6vw,23px) Georgia,serif;text-shadow:0 1px 3px #000,0 0 14px #000a;opacity:0;transition:opacity .7s}
#cmp .key{position:absolute;left:50%;bottom:12%;transform:translateX(-50%);font:700 13px ${TYPE.display};letter-spacing:.14em;background:${INK.panel};padding:7px 14px;opacity:0;transition:opacity .25s;white-space:nowrap}
#cmp .on{opacity:1}#cmp .white{position:absolute;inset:0;background:#f4ede2;opacity:0}
#cmp .end{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(11,10,16,.72);pointer-events:auto;text-align:center}
#cmp .end h1{margin:0;font:800 clamp(30px,6.4vw,64px)/1 ${TYPE.display};letter-spacing:.12em}#cmp .end p{margin:0;font:500 14px ${TYPE.mono}}
#cmp .end button{margin-top:12px;min-height:46px;padding:0 28px;border:0;background:${INK.signal};color:${INK.vanta};font:800 17px ${TYPE.display};letter-spacing:.2em;cursor:pointer}
body.campaign .vbtn:not(.jump):not(.crouch):not(.view){display:none!important}
body.campaign #hud2 #wep,body.campaign #hud2 #mov,body.campaign #hud2 #vit,body.campaign #hud2 #mini,body.campaign #hud2 #obj,body.campaign #hud2 #xh{display:none!important}
@media (max-height:430px){#cmp .say{bottom:15%}#cmp .low{bottom:34%}#cmp .key{bottom:5%}}`;

export function makeRoute({ scene, player, input, hero, day, sound }) {
  document.body.classList.add('campaign'); const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const ui = document.createElement('div'); ui.id = 'cmp'; ui.innerHTML = `<div class="white"></div><div class="goal"></div><div class="way"></div><div class="low"></div><div class="say"></div><div class="key"></div><div class="end"><h1>SPECIAL DELIVERY</h1><p class="t"></p><p>Grey-box test. Skree comes next.</p><button>AGAIN</button></div>`; document.body.appendChild(ui);
  const $ = c => ui.querySelector('.' + c), goal = $('goal'), way = $('way'), low = $('low'), say = $('say'), key = $('key'), white = $('white'), end = $('end');

  // ---- stand-ins: a light to run to, Oru, the letter, the dark arch and what opens in it
  const flat = (n, c, a = 1) => { const m = new StandardMaterial(n, scene); m.disableLighting = true; m.emissiveColor = Color3.FromHexString(c); m.alpha = a; return m; };
  const beam = CreateCylinder('cmpBeam', { height: 60, diameter: 1.1, tessellation: 12 }, scene); beam.material = flat('cmpBeamM', INK.signal, .28); beam.applyFog = false; beam.isPickable = false;
  const matt = (n, c) => { const m = new StandardMaterial(n, scene); m.diffuseColor = Color3.FromHexString(c); m.specularColor = Color3.Black(); return m; };
  const oru = CreateCapsule('cmpOru', { height: 1.55, radius: .27, tessellation: 12 }, scene); oru.material = matt('cmpOruM', '#6C4661'); oru.position.set(DOOR.x + .9, .3 + .78, 5.4);
  const door = CreateBox('cmpDoor', { width: 1.1, height: 2.1, depth: .08 }, scene); door.material = matt('cmpDoorM', '#3E8F8A'); door.position.set(100, 1.35, ORU.z0 - .02);
  const letter = CreateBox('cmpLetter', { width: .24, height: .16, depth: .012 }, scene); letter.material = matt('cmpLetterM', '#EDE7DC'); letter.setEnabled(false);
  const arch = CreateBox('cmpArch', { width: .1, height: 5.4, depth: 5.2 }, scene); arch.material = flat('cmpArchM', '#0b0a10'); arch.position.set(-88.97, 2.7, 33);
  const eyes = [-.75, .75].map(o => { const e = CreateSphere('cmpEye', { diameter: .42, segments: 8 }, scene); e.material = flat('cmpEyeM' + o, INK.ember); e.position.set(-88.8, 3.4, 33 + o); e.scaling.setAll(.001); return e; });

  // ---- the words
  const pad = () => input.touch ? 0 : input.device === 'pad' ? 1 : 2, K = { jump: ['JUMP', 'A', 'SPACE'], down: ['CROUCH', 'B', 'C'] }, k = n => K[n][pad()];
  let queue = [], sayT = 0, lowT = 0, keyT = 0;
  const talk = (...l) => queue.push(...l), whisper = (t, s = 3.4) => { low.textContent = t; low.classList.add('on'); lowT = s; }, tip = (t, s = 6) => { key.textContent = t; key.classList.add('on'); keyT = s; };
  function words(dt) {
    if (sayT > 0) { if ((sayT -= dt) <= .25) say.classList.remove('on'); } else if (queue.length) { const [who, t] = queue.shift(); say.innerHTML = `<b>${who}</b>${t}`; say.classList.add('on'); sayT = 1.5 + t.length * .055; }
    if (lowT > 0 && (lowT -= dt) <= 0) low.classList.remove('on'); if (keyT > 0 && (keyT -= dt) <= 0) key.classList.remove('on'); }

  // ---- the steps. go: where to (the light stands there). done: when is it over. in: what happens as it starts
  const P = player, d2 = (x, z) => Math.hypot(P.pos.x - x, P.pos.z - z), onTop = b => P.pos.x > b.x0 - .5 && P.pos.x < b.x1 + .5 && P.pos.z > b.z0 - .5 && P.pos.z < b.z1 + .5 && P.pos.y > b.top - .3;
  const last = ROOFS[ROOFS.length - 1];
  const STEPS = [
    { id: 'wall', in: () => { whisper('Look.', 5); }, done: t => t > 5 || (t > 1.5 && Math.hypot(P.vx, P.vz) > 2) },
    { id: 'roofs', time: 60, text: 'TO THE WIDOW ORU', go: [ROOFS[0].x0 + 3, ROOFS[0].top, 21.5], in: () => { sound('signal'); tip(['PUSH FORWARD PAST THE RING TO SPRINT', 'CLICK THE LEFT STICK TO SPRINT', 'SHIFT TO SPRINT'][pad()], 5); }, done: () => ROOFS.some(onTop) || P.pos.x > 88 },
    { id: 'gaps', time: 180, text: 'TO THE WIDOW ORU', go: [last.x1 + 2, last.top, 24], in: () => { whisper('Higher.'); tip(`SPRINT, THEN ${k('jump')} AT THE EDGE`); }, done: () => onTop(last) || P.pos.x > 88 },
    { id: 'chasm', time: 240, text: 'TO THE WIDOW ORU', go: [DOOR.x, 0, DOOR.z], in: () => tip(`${k('jump')} OFF THE PLANK, THEN ${k('jump')} AGAIN IN THE AIR TO GLIDE`, 12), done: () => d2(DOOR.x, DOOR.z) < 3.2 && P.ground && P.pos.y < 2 },
    { id: 'oru', time: 300, in: () => { key.classList.remove('on'); talk(['ORU', 'You’re thin.'], ['RUNNER', 'I’m working.'], ['ORU', 'Those can both be true.'], ['ORU', 'You’ll go past the wall.'], ['RUNNER', 'I go past the wall.']); }, done: () => !queue.length && sayT <= .3 },
    { id: 'letter', time: 420, text: 'LET THE LETTER GO', go: [LETTER.x, 0, LETTER.z], done: () => d2(LETTER.x, LETTER.z) < 1.8 && P.ground },
    { id: 'fall', in: () => { letter.position.set(LETTER.x, P.pos.y + 1.25, LETTER.z - 1.4); letter.setEnabled(true); fallV = 0; talk(['ORU', 'Do they get them, do you think?'], ['RUNNER', 'Nobody’s sent one back.']); }, done: () => !queue.length && sayT <= .3 },
    { id: 'thanks', in: () => whisper('Thank you.'), done: t => t > 1.6 },
    { id: 'tower', time: 560, text: 'THE YARD, BY THE TOWER', go: [TOWER.x0 + 2, TOWER.top, 33], in: () => tip('RUN INTO A WALL TO RUN UP IT', 8), done: () => onTop(TOWER) || inYard() },
    { id: 'home', time: 705, text: 'THE YARD', go: [-79, 0, 26], in: () => tip(`GLIDE HOME. LOOK DOWN TO GO FASTER. ${k('down')} TO LET GO`, 9), done: () => inYard() && P.ground },
    { id: 'quiet', in: () => { whisper('Don’t run.', 5); }, done: t => { const g = Math.max(0, Math.min(1, (t - 1.6) / .5)); for (const e of eyes) e.scaling.setAll(Math.max(.001, g * g * (3 - 2 * g))); return t > 4.6; } },
    { id: 'end', in: () => { const s = Math.round(clock); $('t').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}  ·  ${falls} ${falls === 1 ? 'fall' : 'falls'}`; end.style.display = 'flex'; document.exitPointerLock?.(); }, done: () => false },
  ];
  const inYard = () => P.pos.x > YARD.x0 && P.pos.x < YARD.x1 && P.pos.z > YARD.z0 && P.pos.z < YARD.z1 && P.pos.y < 3;

  let n = -1, t = 0, clock = 0, falls = 0, fallV = 0, fade = 0, caught = false; const safe = { x: START.x, y: START.y, z: START.z + 1.5, yaw: 0 };
  function start(i) { n = i; t = 0; const s = STEPS[n]; goal.innerHTML = ''; R.step = s.id; s.in?.(); beam.setEnabled(!!s.go); way.style.display = s.go ? '' : 'none'; if (s.go) beam.position.set(s.go[0], s.go[1] + 30, s.go[2]); }
  function put(x, y, z, yaw) { P.flight.leave(); if (P.mode !== 'walk') { P.mode = 'walk'; if (P.ww) P.ww.s = null; } hero.clearFull?.(); P.pos.set(x, y + .05, z); P.prevY = P.pos.y; P.vx = P.vy = P.vz = 0; P.ground = true; if (yaw !== undefined) P.yaw = P.bodyYaw = yaw; }
  function reset() { end.style.display = 'none'; queue = []; sayT = lowT = keyT = 0; for (const e of [say, low, key]) e.classList.remove('on'); letter.setEnabled(false); for (const e of eyes) e.scaling.setAll(.001); clock = falls = fade = 0; caught = false; put(START.x, START.y, START.z, START.yaw); P.pitch = .28; day.time = 5; Object.assign(safe, { x: START.x, y: 0, z: START.z + 1.5, yaw: 0 }); start(0); if (!input.touch) input.showGate?.(); }
  ui.querySelector('.end button').addEventListener('click', reset);

  // the last place he stood with ground all round him: that is where the cloud gives him back
  const standing = (x, z) => { let h = groundAt(x, z); for (const b of BOXES) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h = Math.max(h, b.top); return h; };
  const firm = () => { const { x, y, z } = P.pos; for (const [a, b] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) if (Math.abs(standing(x + a, z + b) - y) > 1) return false; return true; };
  let safeT = 0; const v = new Vector3();
  function arrow(s) { const e = scene.getEngine(), W = innerWidth, H = innerHeight; v.set(s.go[0], s.go[1] + 1.6, s.go[2]); const d = Math.round(Vector3.Distance(v, P.pos)); goal.innerHTML = `${s.text}<small>${d} m</small>`;
    const q = Vector3.Project(v, Matrix.IdentityReadOnly, scene.getTransformMatrix(), scene.activeCamera.viewport.toGlobal(e.getRenderWidth(), e.getRenderHeight())); let x = q.x / e.getRenderWidth() * W, y = q.y / e.getRenderHeight() * H; const cam = scene.activeCamera, back = Vector3.Dot(v.subtract(cam.globalPosition), cam.getDirection(Vector3.Forward())) < 0;
    if (back) { x = W - x; y = H * .8; } x = Math.max(26, Math.min(W - 26, x)); y = Math.max(64, Math.min(H - 40, y)); if (back) x = x < W / 2 ? 26 : W - 26; way.style.transform = `translate(${x}px,${y}px) rotate(45deg)`; }

  const R = { step: '', get clock() { return clock; }, get falls() { return falls; }, reset, start: id => start(STEPS.findIndex(s => s.id === id)), steps: STEPS.map(s => s.id), safe,
    update(dt) {
      const s = STEPS[n]; t += dt; if (s.id !== 'end') clock += dt; words(dt);
      // the day moves on with the story: morning, midday, orange light by the yard
      const want = s.time ?? day.time; if (day.time < want) day.time = Math.min(want, day.time + dt * Math.max(22, (want - day.time) * .5));
      if (letter.isEnabled()) { fallV += 9 * dt; letter.position.y -= fallV * dt; if (letter.position.y < CLOUD) letter.setEnabled(false); }   // (straight down, as if it knew the way)
      if ((safeT += dt) > .3) { safeT = 0; if (P.ground && P.mode === 'walk' && firm()) Object.assign(safe, { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw }); }
      if (P.pos.y < CLOUD + 26 && !caught) { caught = true; falls++; }
      if (caught) { fade = Math.min(1, fade + dt * 3.2); if (fade >= 1) { put(safe.x, safe.y, safe.z, safe.yaw); caught = false; } } else if (fade > 0) fade = Math.max(0, fade - dt * 1.8); white.style.opacity = fade;
      if (s.go && scene.activeCamera) { arrow(s); beam.material.alpha = .16 + .14 * Math.min(1, d2(s.go[0], s.go[2]) / 40); }
      if (s.done(t) && n < STEPS.length - 1) start(n + 1);
    } };
  reset(); return R;
}
