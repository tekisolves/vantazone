// THE RUNNER'S OWN PAGE (next/?runner): look at him from every side, try his moves on a button, take his clothes on and off, or play as him.
// It is the big ring (ring/arena.js) with a camera that goes round him and somebody else pressing his buttons. So every move here is the real one, from the real game.
//   MOVES   what is being pressed, second by second. Add one = one more entry
//   WEAR    what can come on and off, and which slots of the outfit it is (world/heroes.js)
import { arena } from './ring/arena.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HEROES, HERO } from './world/heroes.js';
import { MOODS } from './world/face.js';
import { goPage } from './pages.js';
import { INK, TYPE } from './style/identity.js';

const V = (x, y, z) => new Vector3(x, y, z), TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// cam: [round him in degrees (0 = his face), height of the camera, how far off, height it looks at]. press(t, i, P): t = seconds since it began, i = his controls
// round: he runs in a circle this wide, so he never reaches the edge
const LINES = [['You have to sign.', 'calm'], ['Go in, Lumo.', 'stern'], ['I know. I\'m sorry. I know.', 'hurt'], ['Lumo. It\'s all right.', 'sad'], ['Nobody knows where he is. There\'s a reward.', 'doubt'], ['That place is empty. It\'s been falling down for a year.', 'calm'], ['How long have you known that?', 'doubt'], ['You\'ve got two hundred people looking for him.', 'smile']];
const again = (me, t, P, act, every) => { const q = P.ch.style?.presence; if (!q || t < (me.at ?? 1.0)) return; q.force = act; q.act = null; me.at = t + every; me.odd = !me.odd; };
export const MOVES = {
  stand:  { say: 'Stand',  cam: [24, 1.35, 3.1, .98], press() {} },
  face:   { say: 'Face',   cam: [22, 1.70, .92, 1.63], press() {} },
  // 0.124 his own lines (Chapter 4, What It Costs), each with what is under it. Then every feeling, one after the other
  talk:   { say: 'Talk',   cam: [20, 1.58, 1.65, 1.46], press(t, i, P) { const f = P.ch.face; if (!f) return; this.k ??= 0; if (t > (this.at ?? .6)) { const [line, mood] = LINES[this.k++ % LINES.length]; const s = f.mood(mood).say(line); i.caption?.(line, s + .9); this.at = t + s + 1.1; } } },
  feel:   { say: 'Feelings', cam: [18, 1.70, .80, 1.63], press(t, i, P) { const f = P.ch.face; if (!f) return; const names = Object.keys(MOODS), k = Math.floor(t / 1.7) % names.length; if (k !== this.k) { this.k = k; f.mood(names[k]); i.caption?.(names[k], 1.6); } } },
  // 0.127 the three new things he does when nobody asks anything of him (world/presence.js), one at a time
  fixes:  { say: 'Scarf slips', cam: [14, 1.45, 2.2, 1.28], press(t, i, P) { again(this, t, P, 'scarf', 8.5); } },
  gear:   { say: 'Gear check', cam: [20, 1.35, 2.6, 1.12], press(t, i, P) { again(this, t, P, 'gear', 6.2); } },
  light:  { say: 'Vanta light', cam: [30, 1.50, 1.75, 1.36], press(t, i, P) { again(this, t, P, this.odd ? 'thread' : 'write', this.odd ? 7.4 : 8.6); } },
  back:   { say: 'Back',   cam: [196, 1.35, 2.7, 1.12], press() {} },
  shoes:  { say: 'Boots', cam: [58, .34, 1.15, .13], press() {} },
  walk:   { say: 'Walk',   cam: [38, 1.2, 3.5, .95], round: 9, press(t, i) { i.move.y = .4; } },
  run:    { say: 'Run',    cam: [52, 1.2, 4.2, .95], round: 22, press(t, i) { i.move.y = 1; } },
  dash:   { say: 'Dash',   cam: [128, 1.5, 5.4, .95], round: 52, press(t, i) { i.move.y = 1; i.sprint = true; i.rollHeld = t > .5; i.roll = t > .5 && !this.done; if (i.roll) this.done = true; } },
  jump:   { say: 'Jump',   cam: [60, 1.4, 5.0, 1.1], round: 26, press(t, i) { i.move.y = 1; i.sprint = true; i.jump = t % 1.9 > .9 && t % 1.9 < .98; } },
  fight:  { say: 'Fight',  cam: [74, 1.35, 4.2, 1.0], foe: 1, press(t, i) { const u = t % 5.4; for (const [a, low] of [[.6, 0], [1.05, 0], [1.5, 1], [2.1, 0], [2.6, 0]]) if (u > a && u < a + .05) { i.melee = true; i.meleeHeld = true; i.crouch = !!low; } } },
  lance:  { say: 'Lance',  cam: [62, 1.3, 4.4, 1.0], foe: 1, press(t, i) { const u = t % 7; if (u > .5 && u < 2.3 || u > 2.75 && u < 4.4) { i.meleeHeld = true; if (!this.was) i.melee = true; this.was = true; } else this.was = false; } },
  power:  { say: 'Power',  cam: [30, 1.1, 4.6, 1.05], at: [12, 14], press(t, i) { const u = t % 6; if (u > .5 && u < 2.6) { i.pulseHeld = true; if (!this.was) i.pulse = true; this.was = true; } else this.was = false; } },
  shoot:  { say: 'Shoot',  cam: [194, 1.72, 2.7, 1.42], foe: 1, off: 9, press(t, i) { const u = t % 6; i.fire = u > .9 && u < 3.4 && u % .42 < .06; i.aim = u > 2 && u < 3.6; i.reload = u > 4 && u < 4.05; } },
  course: { say: 'Parkour', cam: [104, 2.2, 7.2, 1.0], at: [24, -9.6], high: 2.6, yaw: 0, press(t, i, P) { const S = P.swing, z = P.pos.z; i.move.y = 1; P.yaw = Math.atan2(24 - P.pos.x, 6); if (z > 39 || P.pos.y < 1 && t > 1 && P.ground || t > 26) return this.again = true;
    if (P.mode === 'swing') { const last = z > 4.2, rope = S.on.kind === 'rope'; i.move.y = Math.abs(S.w) < .1 ? 1 : Math.sign(S.w); if (!last && !rope) i.move.y = 1; i.jump = (last || rope) && S.t > .6 && S.th > (rope ? .62 : .55) && S.w > .4 && !(S.hop > 0); }
    else if (P.mode === 'line') i.sprint = z > 31; else if (P.ground) { i.sprint = z < 0; i.jump = z > -6.5 && z < -5; } } },
  wall:   { say: 'Wall run', cam: [150, 1.9, 6.4, 1.0], at: [-17, 44.55], yaw: Math.PI / 2, press(t, i, P) { const x = P.pos.x; i.move.y = 1; i.sprint = true; P.yaw = Math.PI / 2; if (P.mode === 'wall') { this.on = true; i.jump = x > 7; } else { i.jump = P.ground && x > -13 && x < -11.6 && !this.on; if (x > 17 || t > 9) this.again = true; if (this.on) i.sprint = false; } } },
  climb:  { say: 'Up the wall', cam: [118, -.4, 7.5, .5], at: [0, -49], yaw: Math.PI, press(t, i, P) { P.yaw = Math.PI; i.move.y = P.mode === 'walk' && P.pos.y > 20 ? 0 : 1; i.sprint = P.pos.y > 9; if (P.pos.y > 20 && P.ground) this.done ??= t; if (t > (this.done ?? 30) + 2) this.again = true; } },
  loose:  { say: 'Knocked loose', cam: [70, 1.3, 8, .8], at: [-10, 8], high: 24, yaw: 0, press(t, i, P) { if (!this.hit) { this.hit = true; P.mode = 'wall'; P.knock(0, 1, 5, 5); } if (t > 1.35 && t < 1.5) i.roll = !this.r, this.r = true; if (P.ground && t > .5) this.g ??= t; if (t > (this.g ?? 9) + 1.6) this.again = true; } },
  fly:    { say: 'Fly',    cam: [140, 1.2, 6.0, .8], round: 60, air: 34, press(t, i, P) { const m = P.mode; if (m === 'walk') { i.jump = t % .3 > .2; this.up = t; } else if (m === 'glide') i.roll = t % .3 > .2; else { i.move.y = t > this.up + 1.2 ? 1 : 0; i.rollHeld = t > this.up + 2.6; } P.rushE = 1; } },
};
const HOME = [-13, 4];                                                  // (where he stands: out of the tower's shadow)
const NOW = HEROES[HERO];                                              // (whoever is on the page: only what he owns gets a button)
export const WEAR = {
  hoodup: { say: 'Hood up', off: { hood: NOW.wears.hood }, on: { hood: { ...NOW.wears.hood, item: (NOW.wears.hood?.item || 'r4_hood') + 'up' } } },
  jacket: { say: 'Jacket', slots: ['outer', 'zip'], start: true },
  fur:    { say: 'Fur', slots: ['collar'], start: true },
  satchel:{ say: 'Satchel', slots: ['bag'], start: true },
  tools:  { say: 'Gadgets', slots: ['waist', 'lights', 'thighR'], start: true },
  rifle:  { say: 'Rifle', set() {} },
  night:  { say: 'Night', set(ch, on) { ch.scene.arena?.hour(on ? 'night' : 'dusk'); } },
  scarf:  { say: 'Scarf', start: true, set(ch, on) { ch.whole?.scarfOn?.(on); } },
  shades: { say: 'Glasses', start: !NOW.whole, set(ch, on) { if (ch.whole) ch.whole.shadesOn(on); else ch.scene.getTransformNodeByName('shades')?.setEnabled(on); } },
};

for (const k in WEAR) if (WEAR[k].slots && NOW.whole || k === 'hoodup' && !NOW.wears.hood || WEAR[k].slots && !WEAR[k].slots.some(x => NOW.wears[x])) delete WEAR[k];

export async function runnerShow(engine, tier) {
  const scene = await arena(engine, tier, { yard: true }), { player: P, hero, input, combat } = scene, canvas = engine.getRenderingCanvas(), S = { move: 'stand', t: 0, play: false, clean: false, yaw: 0, tilt: 0, zoom: 1, cut: true };
  const real = { poll: input.poll, look: input.consumeLook }, FLAGS = ['jump', 'roll', 'rollHeld', 'sprint', 'fire', 'aim', 'pulse', 'pulseHeld', 'melee', 'meleeHeld', 'guardHeld', 'magic', 'magicHeld', 'magicNext', 'crouch', 'crouchHeld', 'crouchTap', 'reload', 'shoulder', 'holster', 'gun', 'bookTap', 'pending', 'walk'];
  hero.holster?.snap?.(true); if (hero.holster) hero.holster.auto = false; scene.arena.set.endless = true;
  const worn = Object.fromEntries(Object.entries(WEAR).map(([k, w]) => [k, !!w.start])), kept = { ...NOW.wears };
  let run = {}; const light = scene.lights.find(l => l.name === 'sun').direction, FACE = Math.atan2(-light.x, -light.z) + .45;   // (he stands with the light on his face)
  // what he is saying, written above the buttons
  const words = document.createElement('p'); let wordsT = 0; words.className = 'say'; input.caption = (t, s) => { words.textContent = t; words.style.opacity = t ? 1 : 0; wordsT = s; }; scene.onBeforeRenderObservable.add(() => { if (wordsT > 0 && (wordsT -= engine.getDeltaTime() / 1000) <= 0) words.style.opacity = 0; });
  // somebody else presses his buttons
  input.poll = function (dt) { if (S.play) return real.poll.call(input, dt); for (const k of FLAGS) input[k] = false; input.move.x = 0; input.move.y = 0; S.t += dt; if (S.next) { if ((S.wait -= dt) <= 0) start(S.next, true); input.mag = 0; return; } const M = MOVES[S.move]; M.press.call(run, S.t, input, P); if (run.again) { start(S.move, true); return; } input.mag = Math.min(1, Math.hypot(input.move.x, input.move.y));
    if (M.round) { const a = Math.atan2(P.pos.x, P.pos.z), out = clamp((Math.hypot(P.pos.x, P.pos.z) - M.round) / M.round, -.9, .9); P.yaw = a + Math.PI / 2 + out * .9; } };
  input.consumeLook = function (...a) { const r = real.look.apply(input, a); return S.play ? r : r && typeof r === 'object' ? Object.assign(r, { dx: 0, dy: 0 }) : r; };
  function start(m, now) { if (!now && S.move === 'power' && (S.next || run.was)) { S.wait = S.next ? S.wait : 1.1; S.next = m; ui.mark(); return; } S.next = null;      // (a gathered blast goes off where he stands, and then he goes)
    const M = MOVES[m], was = MOVES[S.move]; S.move = m; S.t = 0; run = {}; S.yaw = S.tilt = 0; S.zoom = 1; S.cut = true; ui.mark(); P.ch.face?.mood(); P.ch.face?.hush(); input.caption('', 0);
    if (M.foe) { if (scene.arena.set.who !== 'DUMMIES' || scene.arena.set.men !== 1) { scene.arena.set.men = 1; scene.arena.change('who', 'DUMMIES'); } } else scene.arena.empty();
    if (M.foe || M.round || M.at || was.round || was.foe || was.at) { hero.clearFull?.(); P.vx = P.vy = P.vz = 0; const [x, z] = M.at || [M.round || HOME[0], M.round ? 0 : HOME[1]]; if (P.mode !== 'walk') { P.swing.on = null; P.mode = 'walk'; } P.pos.set(x, M.air || M.high || 0, z); P.prevJump = false; P.yaw = P.bodyYaw = M.yaw ?? (M.round ? Math.PI : FACE); P.ground = !M.air; P.air = M.air ? .5 : 0; hero.holster?.snap?.(true); if (M.foe) { scene.arena.wave(); const f = scene.arena.team[0]; if (f) { const far = M.off || 1.45; f.lane.x = P.pos.x + Math.sin(FACE) * far; f.lane.z = P.pos.z + Math.cos(FACE) * far; f.z = f.off2 = 0; } } } P.rushE = 1; if (hero.holster) hero.holster.auto = m === 'shoot'; }

  // ---- THE CAMERA goes round him. Drag to turn it, pinch or scroll to come closer. It sits on the game's own camera, after the game has moved it
  const c = { at: V(0, 1, 0), a: 0 }, touch = new Map(); let pinch = 0;
  const down = e => { if (S.play) return; e.stopImmediatePropagation(); canvas.setPointerCapture?.(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; }, up = e => { touch.delete(e.pointerId); pinch = 0; if (!S.play && S.clean) { S.clean = false; ui.mark(); } };
  const drag = e => { const p = touch.get(e.pointerId); if (S.play || !p) return; e.stopImmediatePropagation(); if (touch.size === 1) { S.yaw -= (e.clientX - p[0]) * .008; S.tilt = clamp(S.tilt + (e.clientY - p[1]) * .006, -.5, 1.1); } p[0] = e.clientX; p[1] = e.clientY; if (touch.size === 2) { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) S.zoom = clamp(S.zoom * pinch / d, .28, 2.2); pinch = d; } };
  addEventListener('pointerdown', e => { if (e.target === canvas) down(e); }, true); addEventListener('pointermove', drag, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, up, true); canvas.addEventListener('wheel', e => { if (!S.play) { S.zoom = clamp(S.zoom * (1 + e.deltaY * .001), .28, 2.2); e.preventDefault(); } }, { passive: false });
  for (const k of ['touchstart', 'touchmove', 'mousedown']) canvas.addEventListener(k, e => { if (!S.play) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  scene.onBeforeRenderObservable.add(() => { if (S.play) return; const dt = Math.min(.05, engine.getDeltaTime() / 1000), M = MOVES[S.move], cam = P.cam, tall = clamp(innerHeight / innerWidth, 1, 2.1), [side, high, far, look] = M.cam;
    hero.holster?.seats?.rifle?.setEnabled(worn.rifle); const r = hero.root.position, still = !M.round && !M.foe && S.move !== 'back'; let d = Math.atan2(Math.sin(P.bodyYaw - c.a), Math.cos(P.bodyYaw - c.a)); c.a += S.cut ? d : still ? 0 : d * (1 - Math.exp(-dt * 5));
    c.at.set(r.x, r.y + look, r.z); const small = S.move === 'face' || S.move === 'feel' || S.move === 'shoes', R = far * S.zoom * (small ? 1 + (tall - 1) * .35 : 1 + (tall - 1) * .5), a = c.a + side * Math.PI / 180 + S.yaw + (still && !small ? Math.sin(S.t * .16) * .35 : 0), el = Math.atan2(high - look, far) + S.tilt; S.cut = false;
    cam.position.set(c.at.x + Math.sin(a) * Math.cos(el) * R, Math.max(.06, c.at.y + Math.sin(el) * R), c.at.z + Math.cos(a) * Math.cos(el) * R); cam.setTarget(c.at.add(V(0, small ? 0 : -.06 - .36 * (tall - 1), 0))); cam.fov = .72; cam.computeWorldMatrix(true);
    // (a phone on its side: the buttons take the left, he stands on the right)
    const aside = innerHeight <= 480 && innerWidth > innerHeight && !S.clean; if (aside) { const rt = cam.getDirection(V(1, 0, 0)).scale(-R * .36 * Math.tan(cam.fov / 2) * innerWidth / innerHeight); cam.position.addInPlace(rt); cam.computeWorldMatrix(true); } });

  // ---- BUTTONS
  const ui = makeUi();
  function wear(k, on = !worn[k]) { const w = WEAR[k]; worn[k] = on; if (w.set) w.set(hero, on); else hero.wear(w.slots ? Object.fromEntries(w.slots.map(s => [s, on ? kept[s] : null])) : on ? w.on : w.off); if (k === 'tools') for (const g of Object.values(hero.gear?.guns || {})) g.root.setEnabled(on); ui.mark(); }
  function play(on) { S.play = on; S.next = null; document.body.classList.toggle('rs-play', on); if (on) { P.swing.on = null; P.mode = 'walk'; if (P.flight.on) P.flight.leave(); P.knocked = 0; hero.clearFull?.(); hero.holster?.seats?.rifle?.setEnabled(true); if (hero.holster) hero.holster.auto = true; P.pos.set(0, 0, -6); P.vx = P.vy = P.vz = 0; P.ground = true; P.cam.fov = 1; scene.arena.set.men = 1; scene.arena.change('who', 'FISTS'); } else { if (hero.holster) hero.holster.auto = false; start('stand', true); } ui.mark(); }
  function makeUi() {
    const css = document.createElement('style'); css.textContent = `#rs{position:fixed;inset:auto 0 0 0;z-index:30;padding:0 10px max(12px,env(safe-area-inset-bottom));font:600 14px/1 ${TYPE.display};letter-spacing:.03em;color:${INK.bone};display:grid;gap:6px;justify-items:center;pointer-events:none}#rs .row{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;pointer-events:auto;max-width:860px}
      #rs button{min-height:42px;padding:0 13px;border:0;background:rgba(11,14,24,.82);color:inherit;font:inherit;letter-spacing:inherit;cursor:pointer;border-radius:3px;touch-action:manipulation}#rs button[aria-pressed=true]{background:${INK.bone};color:#0b0e18}#rs .wear button{background:rgba(11,14,24,.5)}#rs .wear button[aria-pressed=true]{background:#1b3468;color:${INK.bone};box-shadow:inset 0 -3px #1fc8ff}#rs .go{background:#1fc8ff;color:#06131c}#rs button:focus-visible{outline:3px solid #1fc8ff;outline-offset:2px}
      #rs .say{position:fixed;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 32px);margin:0;padding:9px 16px;background:#0b0e18e6;font:500 18px/1.35 ${TYPE.display};letter-spacing:.01em;border-radius:3px;opacity:0;transition:opacity .18s;text-align:center}.rs-play #rs .say{display:none}@media(max-height:480px) and (orientation:landscape){#rs .say{left:73%;top:auto;bottom:max(14px,env(safe-area-inset-bottom));max-width:48vw;font-size:16px}}
      #rs small{font-size:10px;opacity:.75;color:#0b0e18;letter-spacing:0;text-align:center}.rs-play #rs small{display:none}#rs.clean{display:none}body:not(.rs-play) #hud2,body:not(.rs-play) #ar,body:not(.rs-play) #hud,body:not(.rs-play) .vbtn,body:not(.rs-play) #help,body:not(.rs-play) #vrot{display:none!important}.rs-play #rs{inset:max(8px,env(safe-area-inset-top)) auto auto max(10px,env(safe-area-inset-left));padding:0}.rs-play #rs .row:not(.top),.rs-play #rs [data-k=clean],.rs-play #rs [data-k=skree],.rs-play #rs [data-k=hena]{display:none}@media(max-width:480px),(max-height:480px){#rs button{min-height:40px;padding:0 10px;font-size:13px}}@media(max-height:480px){body:not(.rs-play) #rs{inset:0 auto 0 0;width:44vw;align-content:center;padding:0 8px 0 max(10px,env(safe-area-inset-left))}}`; document.head.appendChild(css);
    const el = document.createElement('div'); el.id = 'rs'; const b = (k, t, c = '') => `<button data-k="${k}" class="${c}">${t}</button>`; el.innerHTML = `<div class="row">${Object.entries(MOVES).map(([k, m]) => b('m-' + k, m.say)).join('')}</div><div class="row wear">${Object.entries(WEAR).map(([k, w]) => b('w-' + k, w.say)).join('')}</div><div class="row top">${b('play', 'Play as him', 'go')}${b('skree', 'Ride Skree')}${b('hena', 'Ride Hena')}${b('clean', 'Hide buttons')}</div><small>Voices in the fight sounds: Heather Barnett, Anders Lankford, Garth Comira (LibriSpeech, CC BY 4.0, changed). Body parts: Microsoft Rocketbox (MIT)</small>`; el.prepend(words); document.body.appendChild(el);
    el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('click', e => { const k = e.target.dataset?.k; if (!k) return; e.target.blur(); if (k === 'play') play(!S.play); else if (k === 'skree' || k === 'hena') goPage(k); else if (k === 'clean') { S.clean = true; ui.mark(); } else if (k[0] === 'm') start(k.slice(2)); else wear(k.slice(2)); });
    return { mark() { el.classList.toggle('clean', S.clean); for (const x of el.querySelectorAll('button')) { const k = x.dataset.k; if (k[0] === 'm') x.setAttribute('aria-pressed', (S.next || S.move) === k.slice(2)); else if (k[1] === '-') x.setAttribute('aria-pressed', !!worn[k.slice(2)]); else if (k === 'play') x.textContent = S.play ? 'Back to looking' : 'Play as him'; } } };
  }
  if (!new URLSearchParams(location.search).has('tod')) scene.arena.hour('dusk');
  start('stand'); P.pos.set(HOME[0], 0, HOME[1]); P.yaw = P.bodyYaw = FACE; S.cut = true; wear('rifle', false); ui.mark();
  scene.runner = { S, start, wear, play, worn, MOVES, WEAR, HERO }; return scene;
}
