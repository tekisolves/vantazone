// ONE STREET, TWO LOOKS (next/?street, 28 Dec 2026). A sandbox to judge the art direction: the town's main street as it is NOW, and the same street in PAINTED INK, on one button.
// Nothing here is in the game. The street is the game's own (explore/town.js, explore/citylife.js), so NOW is honest; PAINTED INK is:
//   style/inkwash.js   the paint, the two lights, the air and the sky      explore/dress.js   eaves, windows, doors, banners, gatehouse, carts
// Left out of BOTH looks, to keep the page light: the island's trees and grass, people, enemies.
// The houses are the phone's lighter models on every device, so the page is half the size (a laptop in the real game loads the heavy ones: 4 million triangles, nearly the same picture).
//   VIEWS   where the camera stands. Add one = one more line. [camera from the plaza's middle: x, height, z], [what it looks at], him: [where he stands, x, z, which way he faces]
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { setPaintLite } from './style/painterly.js';
import { makeWash, washSky, washFar, WASH, PAL, lin } from './style/inkwash.js';
import { dressStreet } from './explore/dress.js';
import { tryPacks } from './style/packs.js';
import { buildTerrain } from './explore/terrain.js';
import { heightM } from './explore/land.js';
import { buildSkyline } from './explore/skyline.js';
import { buildTown } from './explore/town.js';
import { buildCityLife } from './explore/citylife.js';
import { makeHalos, addHalo } from './world/halo.js';
import { openShade, makeShade } from './world/shade.js';
import { makeSky } from './world/sky.js';
import { makeWorldLight } from './style/light.js';
import { makeDayCycle, START } from './style/daycycle.js';
import { setupPost } from './style/post.js';
import { loadCharKit } from './world/chars.js';
import { Hero } from './world/character.js';
import { makePlayer } from './game/player.js';
import { makeInput } from './game/input.js';
import { makeBlobs } from './world/blob.js';
import { blow } from './world/coat.js';
import { guard } from './safety.js';
import { INK, TYPE } from './style/identity.js';

export const VIEWS = {
  street: { say: 'Street', cam: [-39.6, 2.2, -3.3], look: [-22, 3.1, .3], him: [-33.2, -1.7, Math.PI / 2] },
  walls:  { say: 'Walls',  cam: [-12.4, 1.9, 7.6], look: [19, 7.2, -21], him: [-8.2, 3.0, 2.2] },
  gate:   { say: 'Gate',   cam: [10.5, 2.0, 3.4], look: [40, 5.6, -.6], him: [18.5, 1.6, Math.PI / 2] },
  back:   { say: 'Look back', cam: [33, 2.2, 3.4], look: [2, 4.4, -1.6], him: [25.6, 1.4, -Math.PI / 2] },
  above:  { say: 'Above', cam: [-52, 27, -9], look: [2, 3, 3], him: [-33.2, -1.7, Math.PI / 2] },
  him:    { say: 'Him',    cam: [-31.0, 1.62, -.95], look: [-33.2, 1.36, -1.75], him: [-33.2, -1.7, 1.32] },
};

export async function streetShow(engine, tier) {
  setPaintLite(!!tier.phone); const Q = new URLSearchParams(location.search), canvas = engine.getRenderingCanvas(), scene = new Scene(engine), low = !tier.shadows;
  scene.clearColor = new Color4(.6, .65, .7, 1); scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogStart = 110; scene.fogEnd = 360; scene.skipPointerMovePicking = true; if (low) openShade(scene); await tryPacks(scene, tier);
  // ---- NOW: the game's own light, exactly as Explore sets it up
  const fill = new HemisphericLight('sky', new Vector3(0, 1, 0), scene), sun = new DirectionalLight('sun', new Vector3(.55, -.7, .35), scene); sun.autoUpdateExtends = false; sun.shadowFrustumSize = 90; sun.shadowMinZ = 1; sun.shadowMaxZ = 200;
  const sg = low ? null : new ShadowGenerator(2048, sun); if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .002; sg.normalBias = .02; } const cast = m => { sg?.addShadowCaster(m, false); };
  const land = buildTerrain(scene, tier), world = { sun, sg, cols: [], groundAt: heightM, cast }, town = await buildTown(scene, world, { ...tier, kit: 'city_lo', near: low ? 70 : 170 }), { CX, CZ, H, PLAZA } = town, life = buildCityLife(scene, world, tier, town), colsNow = world.cols.slice(), halos = makeHalos(scene, world);
  const skyDome = makeSky(scene, sun, tier), env = makeWorldLight(scene, sun, { hemi: fill });
  const kit = await loadCharKit(scene, '../assets/', tier, { duel: true }), hero = new Hero(kit, { skin: 'dark' }); await hero.arm(); for (const m of hero.meshes) cast(m);
  const input = makeInput(canvas), P = makePlayer(scene, world, hero, input, { tier, start: { x: CX - 33, y: H, z: CZ - 2 }, yaw: Math.PI / 2, traversal: true, sound() {}, bounds: { min: -1e3, max: 1e3 } }); P.cam.maxZ = 1500; hero.holster?.snap?.(true); if (hero.holster) hero.holster.auto = false;
  for (const g of Object.values(hero.gear?.guns || {})) g.root.setEnabled(false);      // (the rifle stays home, as on his own page)
  if (low) for (const m of hero.root.getChildMeshes()) if (/locs/.test(m.name)) m.renderOutline = false;      // (a phone: his hair is not drawn twice)
  const blobs = low ? makeBlobs(scene, world, P, []) : null, shade = low ? makeShade(scene, { nature: { trees: [], small: [] }, world, player: P, sun }) : null, post = setupPost(scene, P.cam, tier), day = makeDayCycle(scene, { sun, fill, sky: skyDome, env, tier });
  // WHOLE HOUSES: in the game each PART of a house decides on its own when it is too far to draw, so near that distance a house can lose its walls and keep its windows. Here the house decides, once, for all its parts
  for (const n in town.src) for (const p of town.src[n]) if (n.startsWith('Building')) p.removeLODLevel(null); const homes = town.bld.map(b => ({ x: (b.col.x0 + b.col.x1) / 2, z: (b.col.z0 + b.col.z1) / 2, parts: b.insts, on: true })), NEAR = { now: town.near, ink: low ? 40 : 130 };
  const nearHomes = () => { const c = P.cam.globalPosition, r = (S.ink ? NEAR.ink : NEAR.now) + 4; for (const h of homes) { const on = Math.hypot(c.x - h.x, c.z - h.z) < r; if (on !== h.on) { h.on = on; for (const i of h.parts) i.setEnabled(on); } } };
  { const g = CreateGround('land_far', { width: 2400, height: 2400 }, scene); g.position.set(CX, -2.5, CZ); g.material = new StandardMaterial('land_far', scene); g.material.disableLighting = true; g.material.specularColor = Color3.Black(); g.material.emissiveColor = Color3.FromHexString('#93b06c'); g.isPickable = false; g.freezeWorldMatrix(); }
  if (!Q.has('tod')) { day.time = START.day + 31; }
  const nowMeshes = scene.meshes.slice(), mats = new Map(), isHero = new Set(); { const all = new Set(); for (const m of hero.root.getChildMeshes()) all.add(m); for (const m of [...hero.meshes, ...all]) isHero.add(m); }

  // ---- PAINTED INK. The light: one low sun. The town never moves, so its shadow is drawn ONCE and only read after that (a phone can afford it); he has a small shadow of his own on a laptop
  const key = new DirectionalLight('key', WASH.sun.clone(), scene); key.intensity = 2.4; key.diffuse = new Color3(1, .80, .58); key.autoUpdateExtends = false; key.shadowFrustumSize = 150; key.position = new Vector3(CX + 5, H, CZ).subtract(WASH.sun.scale(110)); key.shadowMinZ = 1; key.shadowMaxZ = 260;
  const ks = new ShadowGenerator(low ? 2048 : 4096, key); ks.usePercentageCloserFiltering = true; ks.filteringQuality = low ? ShadowGenerator.QUALITY_LOW : ShadowGenerator.QUALITY_HIGH; ks.bias = .0012; ks.normalBias = .03; ks.getShadowMap().refreshRate = 0;
  let own = null, og = null; if (!low) { own = new DirectionalLight('own', WASH.sun.clone(), scene); own.intensity = 2.4; own.diffuse = key.diffuse; own.autoUpdateExtends = false; own.shadowFrustumSize = 9; own.shadowMinZ = 1; own.shadowMaxZ = 60; og = new ShadowGenerator(1024, own); og.usePercentageCloserFiltering = true; og.bias = .004; for (const m of isHero) if (m.getTotalVertices?.()) { og.addShadowCaster(m, false); own.excludedMeshes.push(m); } }
  // the footprints of the houses, and which of their walls is the shop front
  const FR = b => { const f = town.fronts.find(f => { const s = Math.abs(Math.sin(f.r)) > .5; return s ? Math.abs(f.z - (b.z0 + b.z1) / 2) < 1 && f.x > b.x0 - 1 && f.x < b.x1 + 1 && Math.min(Math.abs(f.x - b.x0), Math.abs(f.x - b.x1)) < 4 : Math.abs(f.x - (b.x0 + b.x1) / 2) < 1 && f.z > b.z0 - 1 && f.z < b.z1 + 1 && Math.min(Math.abs(f.z - b.z0), Math.abs(f.z - b.z1)) < 4; }); if (!f) return null; const s = Math.sin(f.r), c = Math.cos(f.r); return Math.abs(s) > .5 ? (s > 0 ? 'x+' : 'x-') : c > 0 ? 'z+' : 'z-'; };
  const blocks = town.bld.map(b => ({ x0: b.col.x0, x1: b.col.x1, z0: b.col.z0, z1: b.col.z1, top: b.col.top, front: FR(b.col) }));
  // (the models stand a little beside their own footprints: these are where the walls really are, measured from the kit. [left, right, back] in the model's own metres)
  const REAL = { Building_Large_2: [-9.05, 11.05, -16.05], Building_Medium_2: [-7.1, 7.1, -12.05], Building_Small_1: [-7.1, 5.2, -12.1] };
  town.bld.forEach((b, i) => { const r = REAL[b.nm], m = b.insts[0]?.getWorldMatrix(); if (!r || !m) return; const a = Vector3.TransformCoordinates(new Vector3(r[0], 0, .1), m), c = Vector3.TransformCoordinates(new Vector3(r[1], 0, r[2]), m); Object.assign(blocks[i], { x0: Math.min(a.x, c.x), x1: Math.max(a.x, c.x), z0: Math.min(a.z, c.z), z1: Math.max(a.z, c.z), y0: H - .2 }); });
  // a small map of the town seen from above: whose wall is this (its colour), and how far is the nearest wall (dirt and shade gather there)
  const N = 256, X0 = CX - 96, Z0 = CZ - 96, SZ = 192, hd = new Uint8Array(N * N * 4), cols = blocks.map((b, i) => lin(PAL.walls[(i * 5 + (i / 7 | 0)) % PAL.walls.length]).map(v => Math.sqrt(v) * 255));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + .5) * SZ / N, z = Z0 + (j + .5) * SZ / N; let best = 1e9, c = 0; blocks.forEach((b, k) => { const q = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)); if (q < best) { best = q; c = k; } }); hd.set([...cols[c], Math.min(255, best / 16 * 255)], (j * N + i) * 4); }
  const house = RawTexture.CreateRGBATexture(hd, N, N, scene, false, false, 2); house.wrapU = house.wrapV = 0;
  // the thread: a line of vanta laid in the middle of the road, the only thing on the ground that glows
  const thread = `{float zc=P.z-${CZ.toFixed(2)},on=step(hy,-.05);float ch=smoothstep(.34,.30,abs(zc))*on;alb=mix(alb,vec3(.030,.034,.042),ch);float ln=smoothstep(.055,.03,abs(zc))*on*smoothstep(.2,.32,abs(fract(P.x/3.)-.5)+.05);gl=ln*(.55+.45*sin(P.x*.5-wT*1.6));}`;
  const W = makeWash(scene, { ground: H, roadZ: CZ, house, houseBox: [X0, Z0, 1 / SZ], thread }), paint = W.paint;
  const wc = world.cols.map(c => { const i = town.bld.findIndex(b => b.col === c), b = blocks[i]; return b ? { ...c, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 } : c; }), dress = dressStreet(scene, { blocks, CX, CZ, H, PLAZA, paint, cols: wc, low, halo: (p, r) => addHalo(p[0], p[1], p[2], r, [1, .60, .28], { day: .34 }) }); const halosInk = makeHalos(scene, world);
  const sky2 = washSky(scene, W.wash), INKED = [...dress.all, sky2.mesh, ...(halosInk ? [halosInk.mesh] : [])];
  // the same models, repainted: every material of the kit gets its twin
  const tone = { MetalConcrete: ['trim', PAL.stone], Trim_Dark: ['trim', '#4a4d57'], Ornament: ['trim', PAL.stone], Concrete: ['trim', PAL.stone], InteriorWall: ['wall'], Asphalt: ['ground', PAL.paving], InteriorFloor: ['ground', PAL.paving], Dirt: ['ground', '#6d5b48'], Glass: ['glass'], FakeInterior: ['room'] }, made = new Map();
  const twin = mat => { if (!mat) return null; if (made.has(mat)) return made.get(mat); const n = mat.name, k = Object.keys(tone).find(k => k === 'Concrete' ? /MI_Concrete/.test(n) : n.includes(k)); let r = null; if (k) { const [kind, t] = tone[k]; r = paint(n, kind, { tone: t, map: mat.diffuseTexture || mat.albedoTexture || null, glow: kind === 'ground' ? PAL.vanta : PAL.lamp }); r.backFaceCulling = mat.backFaceCulling; } made.set(mat, r); return r; };
  const gone = paint('gone', 'gone'), flat = paint('clutter', 'flat'), landInk = paint('land', 'land', { tone: '#857a66' }), HIDE = new Set(['cl_cloth', 'cl_sign', 'cl_ink', 'birds', 'halos', 'sky', 'water']);
  for (const m of nowMeshes) { if (isHero.has(m) || !m.getTotalVertices?.() || m.sourceMesh) continue; const n = m.name, mn = m.material?.name || '';
    if (n === 'skyline') { const f = buildSkyline(scene, blocks, { near: NEAR.ink }); f.material = washFar(scene, { near: NEAR.ink, cull: m.material.backFaceCulling }, [X0, Z0, 1 / SZ], house); INKED.push(f); mats.set(m, null); } else if (/Decal/.test(mn)) mats.set(m, gone); else if (HIDE.has(n) || n.startsWith('sky') && m.infiniteDistance) mats.set(m, null); else if (/^cl_solid/.test(n)) mats.set(m, flat); else if (n === 'yard') mats.set(m, paint('yard', 'ground', { tone: PAL.paving })); else if (/^land|mount/i.test(n)) mats.set(m, landInk); else { const t = twin(m.material); if (t) mats.set(m, t); } }
  const awn = (() => { const v = scene.getMeshByName('cl_cloth'); if (!v) return null; const p = v.getVerticesData('position'), nn = v.getVerticesData('normal'), c = v.getVerticesData('color'), ix = v.getIndices(), I = [], q = Float32Array.from(c), pal = [PAL.crimson, PAL.indigo, PAL.bone, '#6d5b48'].map(lin), bone = lin(PAL.bone);      // (the stalls' own awnings, in the quiet colours; the bunting and the washing overhead stay home)
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3; if (p[a + 1] < H + 3.4 && Math.abs(p[a] - CX) < PLAZA && Math.abs(p[a + 2] - CZ) < PLAZA) I.push(ix[i], ix[i + 1], ix[i + 2]); }
    for (let i = 0; i < q.length; i += 4) { const l = c[i] * .3 + c[i + 1] * .6 + c[i + 2] * .1, k = l > .72 ? bone : pal[Math.round(p[i / 4 * 3] / 8) & 1]; q[i] = k[0]; q[i + 1] = k[1]; q[i + 2] = k[2]; }
    const m = new Mesh('dress_awn', scene), d = new VertexData(); d.positions = p; d.normals = nn; d.colors = q; d.indices = I; d.applyToMesh(m); m.hasVertexAlpha = false; m.material = dress.cloth.material; m.isPickable = false; m.freezeWorldMatrix(); m.receiveShadows = true; dress.all.push(m); INKED.push(m); return m; })();
  const was = new Map(); for (const m of mats.keys()) was.set(m, [m.material, m.isEnabled(false), m.receiveShadows]); const calm = new Map();
  { const v = scene.getMeshByName('cl_solid'), c = v?.getVerticesData('color'); if (c) { const q = Float32Array.from(c); for (let i = 0; i < q.length; i += 4) { const g = (q[i] * .3 + q[i + 1] * .6 + q[i + 2] * .1), k = .42; for (let j = 0; j < 3; j++) q[i + j] = Math.pow(Math.max(0, g + (q[i + j] - g) * k), 2.2) * .72; q[i + 3] = 1; } calm.set(v, [c, q]); } }
  { const p = [], ix = [], nn = []; for (const b of blocks) { const o = p.length / 3, e = .12; for (const y of [H - .5, b.top - .4]) for (const [x, z] of [[b.x0 + e, b.z0 + e], [b.x1 - e, b.z0 + e], [b.x1 - e, b.z1 - e], [b.x0 + e, b.z1 - e]]) { p.push(x, y, z); nn.push(0, 1, 0); } ix.push(...[0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7].map(i => i + o)); }      // (the houses throw their shadow as plain blocks: 10 triangles each, and no light leaks through)
    const m = new Mesh('dress_block', scene), d = new VertexData(); d.positions = p; d.indices = ix; d.normals = nn; d.applyToMesh(m); m.material = gone; m.isPickable = false; m.freezeWorldMatrix(); INKED.push(m); for (const c of [m, scene.getMeshByName('cl_solid'), ...dress.all]) if (c && !dress.ropes.includes(c)) ks.addShadowCaster(c, false); ks.forceBackFacesOnly = false; }
  for (const m of dress.all) m.receiveShadows = true; for (const m of isHero) m.receiveShadows = true;

  // the pen strokes: a phone draws them only on the houses round this street
  const pens = low ? nowMeshes.filter(m => /^ink_/.test(m.name) && m.thinInstanceCount).map(m => { const w = m.thinInstanceGetWorldMatrices(), pick = q => { const b = new Float32Array(q.length * 16); q.forEach((x, i) => x.copyToArray(b, i * 16)); return b; }; return [m, pick(w), pick(w.filter(x => Math.abs(x.m[14] - CZ) < 20 && Math.abs(x.m[12] - CX) < 62))]; }) : [];

  // ---- THE SWITCH
  const ip = scene.imageProcessingConfiguration, S = { ink: null, view: 'street', walk: false, yaw: 0, tilt: 0, zoom: 1, t: 0 };
  const sparksReady = () => { try { return sparks; } catch (e) { return []; } };
  function look(ink) { if (S.ink === ink) return; S.ink = ink; scene.blockMaterialDirtyMechanism = false;
    sun.setEnabled(!ink); fill.setEnabled(true); key.setEnabled(ink); own?.setEnabled(ink);
    for (const q of sparksReady()) q.m.setEnabled(ink && !q.got); for (const [m, t] of mats) { const [mat, on, rs] = was.get(m); if (ink && !t) m.setEnabled(false); else { m.setEnabled(on); m.material = ink ? t : mat; m.receiveShadows = ink ? true : rs; } }
    for (const [m, [a, b]] of calm) m.setVerticesData('color', ink ? b : a); for (const m of INKED) m.setEnabled(ink);
    world.cols.length = 0; world.cols.push(...(ink ? wc : colsNow)); world.hangs = ink ? dress.hangs : []; if (post.pipeline) post.pipeline.grain.intensity = ink ? 2 : 4; ip.contrast = ink && !tier.phone ? 1.16 : 1; if (ink) { ip.exposure = tier.phone ? 1 : 1.16; ip.vignetteWeight = 2.2; ip.vignetteColor.set(.10, .12, .20, 0); const c = ip.colorCurves; c.globalSaturation = 0; c.shadowsDensity = c.midtonesDensity = c.highlightsDensity = 0; c.shadowsSaturation = c.highlightsSaturation = 0; ks.getShadowMap().resetRefreshCounter(); }
    else { ip.vignetteWeight = 1.6; ip.vignetteColor.set(.42, .32, .58, 0); const c = ip.colorCurves; c.shadowsDensity = 18; c.midtonesDensity = 4; c.highlightsDensity = 8; c.shadowsSaturation = 10; c.highlightsSaturation = -5; }
    if (post.ssao) { const m = scene.postProcessRenderPipelineManager; ink ? m.detachCamerasFromRenderPipeline('ao', P.cam) : S.once && m.attachCamerasToRenderPipeline('ao', P.cam); S.once = true; } for (const [m, all, few] of pens) { const b = ink ? few : all; m.thinInstanceSetBuffer('matrix', b, 16, true); } ui?.mark(); }

  // ---- THE CAMERA: it stands where VIEWS says and breathes a little; drag to look round, pinch or scroll to come closer. Walk = the game's own controls
  const G = (x, y, z) => new Vector3(CX + x, H + y, CZ + z), touch = new Map(); let pinch = 0;
  const pts = () => [...touch.values()], stop = e => { if (!S.walk) e.stopImmediatePropagation(); };
  addEventListener('pointerdown', e => { if (e.target !== canvas || S.walk) return; stop(e); touch.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; }, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { touch.delete(e.pointerId); pinch = 0; }, true);
  addEventListener('pointermove', e => { const p = touch.get(e.pointerId); if (S.walk || !p) return; stop(e); if (touch.size === 1) { S.yaw = Math.max(-1.1, Math.min(1.1, S.yaw - (e.clientX - p[0]) * .0035)); S.tilt = Math.max(-.30, Math.min(.42, S.tilt + (e.clientY - p[1]) * .003)); } p[0] = e.clientX; p[1] = e.clientY; if (touch.size === 2) { const [a, b] = pts(), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) S.zoom = Math.max(.45, Math.min(1.25, S.zoom * pinch / d)); pinch = d; } }, true);
  for (const k of ['touchstart', 'touchmove', 'mousedown', 'click']) canvas.addEventListener(k, stop, { capture: true, passive: true }); canvas.addEventListener('wheel', e => { if (!S.walk) S.zoom = Math.max(.45, Math.min(1.25, S.zoom * (1 + e.deltaY * .0008))); }, { passive: true });
  const real = input.poll, realLook = input.consumeLook, FL = ['jump', 'roll', 'rollHeld', 'sprint', 'fire', 'aim', 'pulse', 'pulseHeld', 'melee', 'meleeHeld', 'guardHeld', 'magic', 'magicHeld', 'crouch', 'crouchHeld']; input.poll = function (dt) { const r = real.call(input, dt); if (S.run) pilot(input); else if (!S.walk) { for (const k of FL) input[k] = false; input.move.x = input.move.y = 0; input.mag = 0; } else for (const k of ['fire', 'aim', 'pulse', 'pulseHeld', 'melee', 'meleeHeld', 'magic', 'magicHeld']) input[k] = false; return r; };
  input.consumeLook = function (...a) { const r = realLook.apply(input, a); return S.walk || !r || typeof r !== 'object' ? r : Object.assign(r, { dx: 0, dy: 0 }); };
  function view(k) { S.view = k; S.yaw = S.tilt = 0; S.zoom = 1; if (S.walk) walk(false, k); const h = VIEWS[k].him; stand(h); ui?.mark(); }
  function stand([x, z, yaw]) { P.pos.set(CX + x, world.groundAt(CX + x, CZ + z), CZ + z); P.vx = P.vy = P.vz = 0; P.yaw = P.bodyYaw = yaw; P.mode = 'walk'; P.ground = true; }
  function walk(on, k = S.view) { S.walk = on; S.run = null; document.body.classList.toggle('st-walk', on); if (on) { stand([-40, -1.5, Math.PI / 2]); P.pitch = .02; P.cam.fov = 1; } else { document.exitPointerLock?.(); S.view = k; stand(VIEWS[k].him); } ui?.mark(); }
  scene.onBeforeRenderObservable.add(() => { const dt = Math.min(.05, engine.getDeltaTime() / 1000); S.t += dt; blow(dt); nearHomes(); W.tick(dt); sky2.tick(dt);
    if (!S.ink) { day.update(dt); if (!Q.has('tod')) day.time = START.day + 31; land.water.material.paint(dt, day.mood); halos?.update?.(dt, day.mood); life.update(dt, day.mood); guard('shade', () => shade?.update(dt)); } else { life.update(dt, { stars: .35 }); fill.intensity = .8; fill.diffuse.set(.62, .74, .92); fill.groundColor.set(.46, .40, .36); halosInk?.update(dt, { amb: .62, stars: .4 }); }
    guard('player', () => P.update(dt)); P.sane?.(); blobs?.update();
    if (!S.walk) { const v = VIEWS[S.view], c = P.cam, at = G(...v.look), from = G(...v.cam), d = from.subtract(at), R = d.length() * S.zoom, a = Math.atan2(d.x, d.z) + S.yaw * .8 + Math.sin(S.t * .16) * .012, el = Math.max(-.12, Math.asin(d.y / d.length()) + S.tilt + Math.sin(S.t * .23) * .004), tall = innerHeight / innerWidth;
      c.rotationQuaternion = null; c.position.set(at.x + Math.sin(a) * Math.cos(el) * R, Math.max(H + .35, at.y + Math.sin(el) * R), at.z + Math.cos(a) * Math.cos(el) * R); c.setTarget(at); c.fov = S.view === 'him' ? .62 : Math.min(1.25, tall > 1 ? .80 * Math.pow(tall, .45) : .80); }
    if (S.ink && own) own.position = P.pos.subtract(WASH.sun.scale(20));
  });
  scene.activeCamera = P.cam;

  // ---- THE RUN: he shows one way through on his own (also how tests/routes.py proves every hold can be reached). Each leg: where to look, when to jump, when it is done
  const at = () => [P.pos.x - CX, P.pos.y - H, P.pos.z - CZ], face = (x, z) => { const [a, , c] = at(); P.yaw = Math.atan2(x - a, z - c); };
  const swingOn = (i, want = .55) => { const s = P.swing; i.move.y = Math.abs(s.w) < .1 ? 1 : Math.sign(s.w); i.jump = s.t > .5 && s.th > want && s.w > .4; };
  const LEGS = [
    { say: 'Up the stacked goods', go(i, [x, y, z]) { face(-46, -11.1); i.move.y = 1; i.jump = P.ground && !this.air && x > -36.4 && (x < -31.2 && y < .3 || x < -33.1 && y < 1.1 || x < -34.6 && y < 2 || x < -36.0); this.air = !P.ground; }, done: ([x, y]) => x < -44 && y > 3.3 },
    { say: 'Across the lantern line', go(i, [x, y, z]) { if (P.mode === 'line') { face(-41, 12); i.sprint = true; } else face(z < 0 ? -44.6 : -40.8, z < 0 ? -8.6 : 12); i.move.y = 1; }, done: ([x, y, z]) => z > 10.3 && y > 3 && P.ground },
    { say: 'The hoist', go(i, [x]) { if (P.mode === 'swing') { swingOn(i, .5); return; } face(x + 2.2, 10.8); i.move.y = 1; i.sprint = false; i.jump = P.ground && x > -38.2 && x < -36; }, done: ([x, y]) => x > -27 && P.ground && y > 4 },
    { say: 'The market beams', go(i, [x]) { face(x + 3, 10.8); i.move.y = 1; if (P.mode === 'swing') { i.jump = x > -12 && P.swing.t > .3 && P.swing.th > .45 && P.swing.w > .4 && P.swing.hop <= 0; return; } i.jump = P.ground && x > -23.2; }, done: () => P.mode === 'line' },
    { say: 'The plank', go(i, [x]) { face(x + 3, 10.8); i.move.y = 1; if (P.mode === 'line') { i.sprint = true; i.jump = x > 7.0; } else if (P.mode === 'swing') i.jump = x > 17.8 && P.swing.t > .3 && P.swing.th > .5 && P.swing.w > .4 && P.swing.hop <= 0; }, done: ([x, y]) => x > 21.8 && P.ground && y > 4 },
    { say: 'On to the east roofs', go(i, [x]) { face(x + 3, 10.9); i.move.y = 1; i.jump = P.ground && x > 24.2 && x < 25; }, done: ([x]) => x > 36.2 && P.ground },
    { say: 'Up the wall and over the eaves', go(i, [x, y, z]) { face(36.55, 30); i.move.y = 1; i.sprint = P.mode === 'wall'; }, done: ([x, y]) => y > 24.2 && P.ground },
    { say: 'Down the line to the gatehouse', go(i, [x, y, z]) { if (P.mode === 'line') { face(46.6, 3.2); i.sprint = true; } else if (y > 20) { if (z > 11.6 && x > 39.6) { } face(x < 39.0 && z > 11.8 ? 39.3 : 40.6, x < 39.0 && z > 11.8 ? 11.6 : 9.9); } else face(47, 0); i.move.y = y < 18.5 && Math.abs(z) < .6 ? 0 : 1; }, done: ([x, y, z]) => y > 16 && y < 18.6 && Math.abs(z) < .8 && P.ground },
  ];
  function pilot(i) { const r = S.run, leg = LEGS[r.k]; if (!leg) return; const p = at(); r.t += 0; for (const k of FL) i[k] = false; i.move.x = 0; i.move.y = 0; if (leg.done(p)) { r.log.push(leg.say); r.k++; r.t = 0; if (r.k >= LEGS.length) { S.run = null; S.ran = r.log; ui?.mark(); } return; } r.mem ??= {}; leg.go.call(r.mem[r.k] ??= {}, i, p); i.mag = Math.abs(i.move.y); if (i.jump) { r.j = (r.j || 0) + 1; if (r.j % 16 > 12) i.jump = false; } else r.j = 0; /* (a thumb that taps again, not one that leans on the button) */ }
  const RUN0 = [-29.6, -10.95, -Math.PI / 2];
  function run(on) { S.run = on ? { k: 0, t: 0, log: [] } : null; S.ran = null; if (on) { look(true); S.walk = true; document.body.classList.add('st-walk'); stand(RUN0); P.pitch = .06; P.cam.fov = 1; } ui?.mark(); }
  // ---- THE FINDS: five sparks of vanta off the obvious path
  const sparks = dress.finds.map((p, i) => { const m = CreatePolyhedron('dress_spark', { type: 1, size: .16 }, scene), v = m.getTotalVertices(), c = new Float32Array(v * 4), b = lin(PAL.vanta); for (let k = 0; k < v; k++) c.set([b[0] * 1.4, b[1] * 1.4, b[2] * 1.4, 0], k * 4); m.setVerticesData('color', c); m.hasVertexAlpha = false; m.material = flat; m.position.copyFrom(p); m.scaling.y = 1.7; m.isPickable = false; INKED.push(m); return { m, p, got: false }; });
  scene.onBeforeRenderObservable.add(() => { if (!S.ink) return; for (const s of sparks) { if (s.got) continue; s.m.rotation.y = S.t * 1.4; s.m.position.y = s.p.y + Math.sin(S.t * 1.8 + s.p.x) * .12; if (Vector3.Distance(P.pos.add(new Vector3(0, P.mode === 'wall' && P.ww.s?.ax === 'y' ? -1 : 1, 0)), s.m.position) < 1.35) { s.got = true; s.m.setEnabled(false); S.found = sparks.filter(q => q.got).length; } } });

  // ---- BUTTONS
  let n = 0; const ui = makeUi();
  function makeUi() { const css = document.createElement('style'); css.textContent = `#st{position:fixed;inset:auto 0 0 0;z-index:30;padding:0 10px max(12px,env(safe-area-inset-bottom));font:600 14px/1 ${TYPE.display};letter-spacing:.03em;color:${INK.bone};display:grid;gap:7px;justify-items:center;pointer-events:none}#st .row{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;pointer-events:auto}
      #st button{min-height:44px;padding:0 14px;border:0;background:rgba(11,14,24,.82);color:inherit;font:inherit;letter-spacing:inherit;cursor:pointer;border-radius:3px;touch-action:manipulation}#st button[aria-pressed=true]{background:${INK.bone};color:#0b0e18}#st .two{background:rgba(11,14,24,.82);border-radius:4px;padding:4px;gap:4px;flex-wrap:nowrap}#st .two button{background:none;min-height:48px;min-width:132px;font-size:17px}#st .two button[aria-pressed=true]{background:#8c1f2a;color:#fff}#st .two [data-k=now][aria-pressed=true]{background:${INK.bone};color:#0b0e18}#st button:focus-visible{outline:3px solid #1fc8ff;outline-offset:2px}
      #stN{position:fixed;left:max(10px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));z-index:30;font:500 12px/1.3 ${TYPE.mono || 'monospace'};color:#fff;background:rgba(11,14,24,.62);padding:5px 8px;border-radius:3px;pointer-events:none}#hud,#hud2,#help,#vrot,body:not(.st-walk) #ar,body:not(.st-walk) .vbtn,body:not(.st-walk) #clickplay{display:none!important}.st-walk #st .views button:not([data-k=walk]){display:none}.st-walk #st{inset:max(8px,env(safe-area-inset-top)) 0 auto auto;justify-items:end}#ar,.vbtn.fire,.vbtn.fire2,.vbtn.aim,.vbtn.holster,.vbtn.view,.vbtn.gun,.vbtn.reload,.vbtn.melee,.vbtn.pulse,.vbtn.magic,.vbtn.swap{display:none!important}@media(max-height:480px){body:not(.st-walk) #st .two{position:fixed;top:max(8px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right))}#st{gap:4px;padding-bottom:6px}#st button{min-height:40px;padding:0 10px;font-size:13px}#st .two button{min-height:42px;min-width:104px;font-size:15px}}`; document.head.append(css);
    const el = document.createElement('div'), note = document.createElement('div'); el.id = 'st'; note.id = 'stN'; el.innerHTML = `<div class="row two"><button data-k="now">Now</button><button data-k="ink">Painted ink</button></div><div class="row views">${Object.entries(VIEWS).map(([k, v]) => `<button data-k="v-${k}">${v.say}</button>`).join('')}<button data-k="walk">Walk</button><button data-k="run">Watch the run</button></div>`; document.body.append(el, note);
    el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('click', e => { const k = e.target.dataset?.k; if (!k) return; e.target.blur(); if (k === 'now' || k === 'ink') look(k === 'ink'); else if (k === 'walk') walk(!S.walk); else if (k === 'run') run(true); else view(k.slice(2)); });
    addEventListener('keydown', e => { if (e.code === 'Tab' || e.code === 'KeyC') { e.preventDefault(); look(!S.ink); } });
    setInterval(() => { note.textContent = `${engine.getFps().toFixed(0)} fps, ${Math.round(scene.getActiveIndices() / 3000)}k triangles${S.found ? `, ${S.found} of ${sparks.length} sparks` : ''}${S.run ? '. ' + LEGS[S.run.k]?.say : ''}`; }, 500);
    return { mark() { for (const b of el.querySelectorAll('button')) { const k = b.dataset.k; b.setAttribute('aria-pressed', k === 'now' ? !S.ink : k === 'ink' ? !!S.ink : k === 'walk' ? S.walk : k === 'run' ? !!S.run : !S.walk && k === 'v-' + S.view); if (k === 'walk') b.textContent = S.walk ? 'Stop' : 'Walk'; } } }; }
  look(false); look(Q.get('street') !== 'now'); view(VIEWS[Q.get('view')] ? Q.get('view') : 'street');
  scene.street = { S, look, view, walk, run, VIEWS, LEGS, sparks, input, dress, W, ks, WASH, P, town }; scene.player = P;
  // from the menu: straight into walking, in painted ink, and the first time with the lesson (lesson.js)
  if (Q.has('walk')) { walk(true); if (Q.has('lesson')) (await import('./lesson.js')).lesson(scene, { P, S, input, sparks, engine }); } return scene;
}
