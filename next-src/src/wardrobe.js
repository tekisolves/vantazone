// THE DRESSING ROOM (next/?wardrobe, 0.122): him, live, on a painted terrace over the sea. The front door (/index.html) shows this page behind Customise and Loadout and talks to it:
//   to here    { vz: 'look', look }          wear this now (world/custom.js)          { vz: 'focus', on: 'body' }   which part of him to look at (FOCUS)
//              { vz: 'gun', name, parts }    hold this gun up on its own, dressed      { vz: 'form', i }             stand like this (game/duel.js FORMS), i = -1 stops
//              { vz: 'side', x }             where he stands in the picture: -1 far left .. 1 far right
//   from here  { vz: 'ready' }
// Only the page that holds it, on the same site, is listened to. Everything is the game's own: his body, his stance, his guns. So what you see is what you play.
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { buildPines } from './style/pine.js';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { setPaintLite } from './style/painterly.js';
import { makeWash, washSky, WASH, PAL, lin } from './style/inkwash.js';
import { tryPacks } from './style/packs.js';
import { loadCharKit } from './world/chars.js';
import { Hero } from './world/character.js';
import { makePlayer } from './game/player.js';
import { makeInput } from './game/input.js';
import { makeGun, GUNS } from './world/gun.js';
import { blow } from './world/coat.js';
import { guard } from './safety.js';
import { makeAudio } from './game/audio.js';
import { stats } from './game/arsenal.js';
import { FORMS } from './game/duel.js';

// [round him in degrees (0 = his face), camera height, how far off, the height it looks at]
export const FOCUS = {
  body: [22, 1.30, 4.15, .94], head: [20, 1.68, 1.05, 1.60], chest: [18, 1.42, 1.65, 1.28], back: [205, 1.45, 2.7, 1.12], hands: [46, 1.05, 1.5, .98], legs: [30, .80, 2.1, .58], feet: [48, .42, 1.25, .16], fight: [58, 1.2, 3.6, .95],
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export async function wardrobe(engine, tier) {
  setPaintLite(!!tier.phone); const Q = new URLSearchParams(location.search), canvas = engine.getRenderingCanvas(), scene = new Scene(engine), low = !tier.shadows;
  scene.clearColor = new Color4(.6, .65, .7, 1); scene.skipPointerMovePicking = true; await tryPacks(scene, tier);
  const fill = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); fill.intensity = .8; fill.diffuse.set(.62, .74, .92); fill.groundColor.set(.46, .40, .36);
  const key = new DirectionalLight('key', WASH.sun.clone(), scene); key.intensity = 2.4; key.diffuse = new Color3(1, .80, .58); key.position = WASH.sun.scale(-24); key.autoUpdateExtends = false; key.shadowFrustumSize = 14; key.shadowMinZ = 1; key.shadowMaxZ = 60;
  const sg = new ShadowGenerator(low ? 1024 : 2048, key); sg.usePercentageCloserFiltering = true; sg.bias = .003; sg.normalBias = .02; const cast = m => sg.addShadowCaster(m, false);

  // ---- the terrace: worn slabs, a low wall, two gateposts, a line of cloth, the sea of air below. Colours sit on the corners (style/inkwash.js, kind 'flat')
  const W = makeWash(scene, { ground: 0 }), flat = W.paint('terrace', 'flat'), cloth = W.paint('terrace_cloth', 'flat', { twoSide: true, thin: .5 }), sky = washSky(scene, W.wash);
  const colour = (m, hex, a = 1, k = 1) => { const c = lin(hex).map(v => v * k), n = m.getTotalVertices(), d = new Float32Array(n * 4); for (let i = 0; i < n; i++) d.set([...c, a], i * 4); m.setVerticesData('color', d); m.material = flat; m.receiveShadows = true; m.isPickable = false; cast(m); return m; };
  const box = (w, h, d, x, y, z, hex, a = 1, r = 0) => { const m = colour(CreateBox('set', { width: w, height: h, depth: d }, scene), hex, a); m.position.set(x, y, z); m.rotation.y = r; m.freezeWorldMatrix(); return m; };
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, F = Math.atan2(-WASH.sun.x, -WASH.sun.z) + .95, F2 = F + FOCUS.body[0] * Math.PI / 180, S = Math.sin(F2), C = Math.cos(F2), at = (r, f) => [r * C + f * S, -r * S + f * C];      // (he faces F: the light on his face. The set faces the camera, F2. at(right, forward))
  for (let i = -13; i <= 13; i++) for (let j = -2; j <= 1; j++) { const [x, z] = at(i * .46, j * 3.6 + (i & 1) * 1.7 - .6), m = box(.445, .3, 3.58, x, -.15 - rnd() * .010, z, PAL.timber, .6, F2); colour(m, '#5f564d', .6, .55 + rnd() * .5); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const [x, z] = at(s * (2.7 + i * 1.3), -7.2); box(1.27, .62 + rnd() * .04, .42, x, .31, z, '#6f6a62', 1, F2); box(1.30, .09, .54, x, .67, z, '#5c5852', 1, F2); }
  // THE RING: old iron with the Watch's instruments let into it. The one piece of machinery up here, and the only light that isn't fire
  { const [x, z] = at(0, -3.1), ring = (d, t, hex, a, y = 1.72) => { const m = colour(CreateTorus('ring', { diameter: d, thickness: t, tessellation: 72 }, scene), hex, a); m.rotation.set(Math.PI / 2, F2, 0, 'YXZ'); m.position.set(x, y, z); m.scaling.y = .55; m.freezeWorldMatrix(); return m; };
    ring(3.9, .20, PAL.iron, 1); ring(3.52, .035, PAL.vanta, 0); ring(4.28, .05, '#8a7040', 1);
    for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2, r = 2.05, [px, pz] = at(Math.sin(t) * r, -3.0), long = i % 6 === 0, m = colour(CreateBox('tick', { width: long ? .10 : .035, height: long ? .30 : .13, depth: .12 }, scene), long ? '#8a7040' : PAL.bone, 1); m.rotation.set(0, F2, -t); m.position.set(px, 1.72 + Math.cos(t) * r, pz); m.freezeWorldMatrix(); }
    for (const s of [-1, 1]) { const [a, b] = at(s * 1.35, -3.1); box(.5, .42, .7, a, .21, b, '#6f6a62', 1, F2); } }
  const flags = []; for (const [r, w, h, hex] of [[-3.35, .70, 2.6, PAL.indigo], [3.35, .70, 2.6, PAL.crimson]]) { const [px, pz] = at(r - Math.sign(r) * .42, -4.3); box(.09, 4.3, .09, px, 2.15, pz, PAL.timber, .6, F2); const [bx, bz] = at(r, -4.3); box(1.0, .07, .07, bx, 4.05, bz, PAL.timber, .6, F2); const [x, z] = at(r + Math.sign(r) * .02, -4.26), m = CreateGround('flag', { width: w, height: h, subdivisions: 10, updatable: true }, scene); m.bakeTransformIntoVertices(Matrix.RotationX(-Math.PI / 2).multiply(Matrix.Translation(0, -h / 2, 0))); colour(m, hex); m.material = cloth; m.receiveShadows = false; sg.removeShadowCaster(m); m.position.set(x, 4.0, z); m.rotation.y = F2; flags.push({ m, p: m.getVerticesData('position').slice(), h, k: r * 3 }); }
  for (const [r, f] of [[-2.55, -2.2], [2.7, -2.9]]) { const [x, z] = at(r, f); box(.44, .5, .44, x, .25, z, '#6f6a62', 1, F2 + .3); box(.27, .32, .27, x, .66, z, '#c98a4a', .2, F2 + .3); box(.52, .09, .52, x, .87, z, PAL.tile, .8, F2 + .3); }
  for (const m of buildPines(scene, W, [[...at(-4.7, -5.4), 1.5], [...at(4.9, -6.0), 1.9]].map(([x, z, s]) => [x, -.1, z, s]), { low, seed: 91 })) { m.receiveShadows = true; cast(m); }

  // ---- him
  const world = { sun: key, sg, cols: [], groundAt: () => 0, cast, hangs: [] }, kit = await loadCharKit(scene, '../assets/', tier, { duel: true }), hero = new Hero(kit, { skin: 'dark' }); await hero.arm(); for (const m of hero.meshes) cast(m);
  const input = makeInput(canvas), P = makePlayer(scene, world, hero, input, { tier, start: { x: 0, y: 0, z: 0 }, yaw: F, traversal: true, sound() {}, bounds: { min: -50, max: 50 } }); P.bodyYaw = F; P.cam.maxZ = 400; hero.holster?.snap?.(true); if (hero.holster) hero.holster.auto = false; for (const g of Object.values(hero.gear?.guns || {})) g.root.setEnabled(false);
  input.poll = function () { for (const k in input) if (input[k] === true) input[k] = false; input.move.x = input.move.y = input.mag = 0; }; input.consumeLook = () => ({ dx: 0, dy: 0 });
  // ---- the gun, on its own, where he stood
  const rack = new TransformNode('rack', scene), guns = {}; rack.position.y = 1.2; rack.setEnabled(false);
  async function gun(name, parts) { if (!Object.hasOwn(GUNS, name)) return; S1.gun = name; if (!guns[name]) { const h = new TransformNode('rack_' + name, scene), i = new TransformNode('in_' + name, scene); h.parent = rack; i.parent = h; const g = await makeGun(scene, i, name), D = g.def; h.rotation.x = Math.PI / 2; h.scaling.z = -1; i.position.set(-D.muzzle[0], -(D.long ? .20 : .10), -.05); guns[name] = { g, h }; for (const m of g.root.getChildMeshes()) { m.receiveShadows = false; cast(m); } }
    for (const k in guns) guns[k].h.setEnabled(k === S1.gun); guns[name].g.setParts(parts || {}); mode('gun'); }
  function mode(m) { S1.mode = m; hero.root.setEnabled(m !== 'gun'); rack.setEnabled(m === 'gun'); for (const c of hero.capes || []) if (c.vzOff !== true) c.setEnabled(m !== 'gun'); if (m !== 'gun') { hero.whole?.custom.set(hero.whole.custom.look); } S1.cut = true; }

  // ---- the camera: drag to turn, pinch or wheel to come closer; it glides from part to part
  const S1 = { mode: 'body', on: 'body', yaw: 0, tilt: 0, zoom: 1, side: +(Q.get('side') || 0), gun: null, t: 0, cut: true, idle: 0 }, now = { a: FOCUS.body[0], h: FOCUS.body[1], r: FOCUS.body[2], y: FOCUS.body[3], s: S1.side, yaw: 0 }, touch = new Map(); let pinch = 0;
  canvas.style.touchAction = 'none'; canvas.addEventListener('pointerdown', e => { e.stopImmediatePropagation(); canvas.setPointerCapture?.(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; }, true);
  addEventListener('pointermove', e => { const p = touch.get(e.pointerId); if (!p) return; if (touch.size === 1) { S1.yaw -= (e.clientX - p[0]) * .009; S1.tilt = clamp(S1.tilt + (e.clientY - p[1]) * .005, -.35, .8); S1.idle = 0; } p[0] = e.clientX; p[1] = e.clientY; if (touch.size === 2) { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) S1.zoom = clamp(S1.zoom * pinch / d, .5, 1.6); pinch = d; } }, true);
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { touch.delete(e.pointerId); pinch = 0; }, true); canvas.addEventListener('wheel', e => { S1.zoom = clamp(S1.zoom * (1 + e.deltaY * .001), .5, 1.6); e.preventDefault(); }, { passive: false });
  scene.onBeforeRenderObservable.add(() => { const dt = Math.min(.05, engine.getDeltaTime() / 1000), cam = P.cam; S1.t += dt; S1.idle += dt; blow(dt); W.tick(dt); sky.tick(dt); fill.intensity = .8;
    P.pos.set(0, 0, 0); P.vx = P.vz = 0; P.yaw = F; guard('player', () => P.update(dt));
    for (const f of flags) { const p = f.m.getVerticesData('position'); for (let i = 0; i < p.length; i += 3) { const u = -f.p[i + 1] / f.h; p[i + 2] = f.p[i + 2] + u * (Math.sin(S1.t * 1.5 + f.k - u * 2.6 + f.p[i] * 2) * .13 + .07); } f.m.updateVerticesData('position', p); }
    const g = S1.mode === 'gun', f = g ? null : FOCUS[S1.on] || FOCUS.body, long = S1.gun === 'rifle', A = g ? 90 : f[0], H = g ? 1.28 : f[1], tall = clamp(innerHeight / innerWidth, .55, 1.7), R = g ? (long ? 1.5 : .62) * (.72 + .55 * tall) : f[2] * (S1.on === 'body' || S1.on === 'fight' || S1.on === 'back' ? 1 : 1 + .35 * Math.max(0, tall - 1)), Y = g ? 1.2 : f[3], e = S1.cut ? 1 : 1 - Math.exp(-dt * 5.5); S1.cut = false;
    now.a += (A - now.a) * e; now.h += (H - now.h) * e; now.r += (R - now.r) * e; now.y += (Y - now.y) * e; now.s += (S1.side - now.s) * e; now.yaw += (S1.yaw - now.yaw) * (1 - Math.exp(-dt * 14));
    if (g) rack.rotation.y = F + Math.PI + Math.sin(S1.t * .35) * .22;
    const a = F + now.a * Math.PI / 180 + now.yaw + (S1.idle > 4 && !g ? Math.sin(S1.t * .2) * .10 : 0), up = innerHeight > innerWidth, r = now.r * S1.zoom * (up ? g ? 1.15 : f === FOCUS.body || f === FOCUS.fight || f === FOCUS.back ? 1.95 : 1.55 : 1), el = Math.atan2(now.h - now.y, now.r) + S1.tilt; cam.fov = .62;
    cam.position.set(Math.sin(a) * Math.cos(el) * r, Math.max(.08, now.y + Math.sin(el) * r), Math.cos(a) * Math.cos(el) * r); cam.setTarget(new Vector3(0, now.y, 0)); cam.computeWorldMatrix(true);
    const wide = Math.tan(cam.fov / 2) * r * innerWidth / innerHeight; cam.position.addInPlace(cam.getDirection(Vector3.Right()).scale(-now.s * wide)); if (up) cam.position.addInPlace(cam.getDirection(Vector3.Up()).scale(-Math.tan(cam.fov / 2) * r * .50)); cam.computeWorldMatrix(true); });
  scene.activeCamera = P.cam;

  // LIVE AMMO: the trigger and the cell, with the numbers this gun really has (game/arsenal.js). { vz: 'fire', on } holds or lets go of the trigger, { vz: 'reload' } changes the cell
  const A = { left: 0, mag: 0, on: false, wait: 0, load: 0, s: null }, audio = makeAudio(), tell = () => { if (parent !== window) parent.postMessage({ vz: 'ammo', left: A.left, mag: A.mag, load: A.load > 0 }, location.origin); };
  const fill_ = (name, parts, keep) => { const s = stats(name, parts || {}); A.s = s; if (!keep || A.mag !== s.mag) { A.left = s.mag; A.load = 0; } A.mag = s.mag; tell(); };
  scene.onBeforeRenderObservable.add(() => { if (S1.mode !== 'gun') return; const dt = Math.min(.05, engine.getDeltaTime() / 1000), G = guns[S1.gun]?.g; if (!G || !A.s) return; A.wait -= dt;
    if (A.load > 0) { A.load -= dt; const T = A.s.reload[A.empty ? 1 : 0]; G.reload = G.reloadAt(Math.min(1, 1 - A.load / T), A.empty); if (A.load <= 0) { G.reload = null; A.left = A.mag; G.lock(false); audio.play('cellin'); tell(); } }
    else if (A.on && A.wait <= 0) { if (A.left > 0) { A.left--; A.wait = A.s.rate; G.fire(); audio.play(A.s.sound, 1); kick = 1; if (S1.gun === 'pistol') A.on = false; if (!A.left) G.lock(true); tell(); } else { A.on = false; TO.reload(); } }
    G.level = A.left / A.mag; G.update(dt); kick *= Math.exp(-dt * 16); rack.position.y = 1.2 + kick * .006; rack.rotation.z = kick * (A.s.kick[0] * 3.2); }); let kick = 0;
  const TO = { fire: d => { A.on = !!d.on; if (d.on && A.load > 0) A.on = false; }, reload: () => { if (A.load > 0 || A.left >= A.mag || !A.s) return; A.empty = !A.left; A.load = A.s.reload[A.empty ? 1 : 0]; audio.play('cellout'); tell(); },
    look: d => hero.whole?.custom.set(d.look), focus: d => { if (S1.mode === 'gun') mode('body'); S1.on = Object.hasOwn(FOCUS, d.on) ? d.on : 'body'; S1.yaw = S1.tilt = 0; S1.zoom = 1; }, gun: async d => { await gun(d.name, d.parts); fill_(d.name, d.parts, S1.last === d.name); S1.last = d.name; }, side: d => { S1.side = clamp(+d.x || 0, -1, 1); if (d.now) S1.cut = true; },
    form: d => { const f = FORMS[d.i]; hero.restF = f ? f[1] : null; P.stance = !!f; hero.clearFull?.(); if (f && S1.on !== 'fight') TO.focus({ on: 'fight' }); } };
  addEventListener('message', e => { if (e.origin !== location.origin || e.source !== parent || !e.data || !Object.hasOwn(TO, e.data.vz)) return; TO[e.data.vz](e.data); });
  document.getElementById('hud').style.display = 'none'; const css = document.createElement('style'); css.textContent = '#ar,.vbtn,#help,#vrot,#hud2,#hud{display:none!important}'; document.head.appendChild(css);
  scene.executeWhenReady(() => { if (parent !== window) parent.postMessage({ vz: 'ready' }, location.origin); });
  scene.wardrobe = { TO, S: S1, hero, player: P, guns }; return scene;
}
