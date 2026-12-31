// CHARACTERS: loads the body + animation library once, then makes as many characters as needed.
// Each character: its own copy of the skeleton nodes, real colours from a scheme, the painted material, an inked
// outline, and its own copies of the animation clips (retargeted by bone name), blended by weight.
import { makeGait, strideRate } from './gait.js';
import { LOOKS } from './looks.js';
import { SmoothHips } from './smooth.js';
import { addBeat, beatDt } from './beat.js';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import '@babylonjs/core/Rendering/outlineRenderer';
import { toon, ink } from '../style/toon.js';
import { lightNormals } from '../style/lightnormals.js';
import { loadWardrobe } from './wardrobe.js';
import { loadWhole } from './wholebody.js';
import { dressRunner, RUNNER } from './runner.js';
import { makeStyle } from './style.js';
import { makeFeet, SOLE } from './feet.js';
import { makeAir } from './air.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { AnimationGroupMask } from '@babylonjs/core/Animations/animationGroupMask';
import { Axis, Space } from '@babylonjs/core/Maths/math.axis';
import { makeInertia } from './inertia.js';
import { HandBuilder, HAND_FIGHTER } from './hands.js';
import { smoothJoints, skeletonBones } from './skinfix.js';
import { roomy } from './guard.js';
const TWIST_SIGN = 1;                                           // (flip if the torso turns the wrong way)

const hex = h => Color3.FromHexString(h);
// schemes (art bible §4). Index = body region: 0 mask, 1 top, 2 trousers, 3 carrier, 4 gloves, 5 shoes, 6 accent, 7 gear, 8 helmet
// HERO READABILITY (Khaya: "the main character reads as black"). Three causes, three fixes:
//  1. the old game's colours were stored dark (it lifted them 1.6x in its own lighting); here they're used as they look
//  2. characters get their OWN painted tones: a lifted shadow (never below ~55% of the colour) and a stronger warm rim,
//     the Valorant clarity rule: a character's darkest value still separates from a dark wall
//  3. the hero shows a FACE: skin, eyes, brows and hair (hero_m.glb, tools/build_char.mjs FACE=1), and bare hands
// Regions 13-16 (hero only): hair / brows, eye white, iris, pupil.
// 0.41: the hero's colours are now the colours you SEE in full light (they used to come out much brighter and more orange
// than written). A deep, neutral brown; the light does the warming.
export const SKINS = { light: '#d9ad8c', dark: '#7d5547' };   // (0.99 a little lighter and warmer: the medium brown of the approved sheet)
export const HAIR = { light: '#211f20', dark: '#211f20' };   // 0.38.1: black hair and brows for both skins (Khaya)
const FACE = ['#141011', '#d8d0c6', '#4a3020', '#15110f'];   // 13 hair (replaced per skin), 14 eye white, 15 iris, 16 pupil
// ANIMATION LAYERS (the way shooters do it): the LOWER body (legs, hips) runs the locomotion, the UPPER body (spine up,
// arms, head) aims / shoots / reloads, independently. FULL-body clips (death, hit, roll) take over both for a moment.
// Each layer eases between clips by weight (no pops). Upper-body aim = a blend of the real aim-up / neutral / down poses.
const UPPER = ['spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'];
const LOWER = ['root', 'pelvis', 'spine_01', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const LOWER_CLIPS = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land'];
// 0.63 RECORDED ARMS. Until now the upper body played the standing clip while the legs ran: every bit of the run above the waist was drawn by code.
// Now the captured walk / jog / sprint plays up there too, in step with the legs, this much of it (the rest is the calm upright carriage), and the
// style layer's swing is laid over it (ARMS_OVER there) instead of replacing it. Real capture has what code leaves out: the arm turning in its
// socket, the elbow drifting out, the ribs giving.
const RECORDED = .5;
const UPPER_CLIPS = ['Jog_Fwd_Loop', 'Pistol_Aim_Neutral', 'Pistol_Aim_Up', 'Pistol_Aim_Down', 'Pistol_Shoot', 'Pistol_Reload', 'Pistol_Idle_Loop', 'Sprint_Loop', 'Walk_Loop', 'Idle_Loop', 'Crouch_Idle_Loop'];
const FULL_CLIPS = ['Death01', 'Hit_Chest', 'Hit_Head', 'Hit_Knockback', 'Roll', 'Sprint_Loop', 'Jump_Loop'];   // (sprint = climbing arms, jump loop = gliding; 0.47: Hit_Knockback = thrown off his feet, Universal Animation Library 2, CC0)
// 0.10 SMOOTH LOCOMOTION: walk / jog / sprint are BLENDED by speed (a 1D blend space, like Unreal or Unity) instead of
// swapped at thresholds, and kept IN STEP: every gait clip is phase-locked to one shared stride clock, lined up at the
// moment the feet pass each other (measured from the clips by tests/_phase.py). So blending never mixes a left step
// with a right step (that mismatch is the "glitchy legs" look). v = the speed the clip was authored for (m/s),
// c = where in the clip (0..1) the left foot passes the right.
const GAIT = { Walk_Loop: { v: 1.6, c: .275, k: 1.39 }, Jog_Fwd_Loop: { v: 4.4, c: .13, k: 5.22 }, Sprint_Loop: { v: 6.8, c: .15, k: 5.74 } };
// k (0.19) = how far the planted foot slides back over one cycle of the clip, played at its own speed (m), measured by
// tests/_feet.py. With the play speed it tells world/feet.js how fast the feet "think" the body moves, so it can
// stretch or shorten the stride to the REAL speed (stride warping).
// cycles per second (1 cycle = 2 steps) for a speed in m/s; straight lines between measured points, gentle above sprint
function cadence(v, crouch) {
  if (!crouch && v > .5) return strideRate(v);   // 0.110 one clock for the new legs (world/gait.js), the arms and what is left of the clips
  const P = crouch ? [[0, .55], [2, .8], [3, .95]] : [[0, .82], [1.6, 1.0], [4.4, 1.42], [6.8, 1.62], [10, 1.8], [16, 2.05]];   // (0.52: sprint is 16 m/s now: a superhuman turnover, the stride warping (up to 1.5x) does the rest)
  if (v <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) if (v <= P[i][0]) { const [a, ra] = P[i - 1], [b, rb] = P[i]; return ra + (rb - ra) * (v - a) / (b - a); }
  return P[P.length - 1][1];
}
const CROUCH_GAIT = { Crouch_Fwd_Loop: { v: 2.0, c: .27, k: 1.36 } };
// "hold" speed: a clip that must stay on one frame runs at a crawl instead of 0. (Babylon: setting speed 0 right after a
// frame jump threw the clip back to its first frame. A crawl keeps the frame and still counts as playing, so it keeps
// its share of the blend; at 1/1000 speed it drifts about one frame a minute.)
const HOLD = 1e-3;
const HOLD_END = /Death01|Hit_Knockback|M_Knocked|M_Fall_Flat|Fly_Land/;   // 0.47 one-shots that stay on their last frame (on the ground) until the game moves on
const ONCE = /Jump_Start|Jump_Land|Pistol_Shoot|Pistol_Reload|Death|Hit_|Roll|Spell_|Punch_|Fixing_|Fly_Land|^M_(?!.*_Loop$)/;
const M_NPC = /^M_(Jab|Hook|Kick|Block|Hit_Head2|Hit_Body|Hit_Rib|Stunned|Low_Kick|Low_Block|Hit_Leg|Stance\d?_Loop|Art_\w+)$/;   // (0.57: what a trooper of the dark path fights and falls with)   // played once, then the layer falls back

export async function loadCharKit(scene, assets, tier, extra = {}) {
  const wear = await loadWardrobe(scene, tier);   // 0.42: clothes, shoes, hoods, hair (world/wardrobe.js)
  const heroBody = await LoadAssetContainerAsync('./hero_tee.glb', scene);        // 0.42: THE body, for hero and enemies alike (before, enemies had their own). Base body with a face (0.24; each new look gets a new file name so browsers can't show a cached old one)
  // THE RUNNER'S OWN BODY AND HEAD (tools/cloth/runner2_body.py): same skeleton, broader build, a new head. The troopers keep the old one
  const whole = LOOKS.hero.whole ? await loadWhole(scene, LOOKS.hero.whole, tier) : null;   // the Runner v5: a finished person over the game's body (world/wholebody.js)
  const v2 = LOOKS.hero.body === 'runner', runnerBody = v2 ? await LoadAssetContainerAsync('./' + (LOOKS.hero.bodyFile || 'hero_r.glb'), scene) : null;   // (only downloaded when he is the one being worn: world/heroes.js)
  // 0.49 REAL HANDS: the sculpted fixed-grip hands are cut off and rebuilt with 15 finger bones each (world/hands.js), once,
  // on the loaded model, so every character made from it (hero and troopers) has hands that move
  for (const box of [heroBody, runnerBody].filter(Boolean)) { const body = box.meshes.find(m => m.skeleton && m.getTotalVertices() > 0), C = body.getVerticesData(VertexBuffer.ColorKind);
    loadCharKit.hands = new HandBuilder(body, v => Math.round(C[v * 4] * 255), tier?.name === 'LOW' ? 5 + (box === runnerBody && LOOKS.hero.hand ? 1 : 0) : 8, box === runnerBody && LOOKS.hero.hand === 'fighter' ? HAND_FIGHTER : null).build();    // (phones: lighter hands, 5-sided fingers)
    // 0.52 ONE BEND CURVE: the skin hands over from bone to bone on the same smooth ramp the clothes use (world/skinfix.js), so a
    // bent arm or knee keeps its sleeve and trouser leg glued on. Once, at load: nothing to pay while playing
    const P = body.getVerticesData(VertexBuffer.PositionKind), J = Array.from(body.getVerticesData(VertexBuffer.MatricesIndicesKind)), W = Array.from(body.getVerticesData(VertexBuffer.MatricesWeightsKind));
    loadCharKit.joints = smoothJoints(P, J, W, skeletonBones(body.skeleton));
    body.setVerticesData(VertexBuffer.MatricesIndicesKind, J, false, 4); body.setVerticesData(VertexBuffer.MatricesWeightsKind, W, false, 4); }
  const anims = await LoadAssetContainerAsync(assets + 'anims.glb', scene);
  // 0.14: extra clips for NEXT only (signal pulse, melee, kneel for the hero landing): tools/build_anims_x.mjs
  const animsX = await LoadAssetContainerAsync('./anims_x.glb', scene);
  // 0.28: the ninja jump (start / in the air / land) from Universal Animation Library 2 (CC0), same build tool, KEEP=...
  const animsX2 = await LoadAssetContainerAsync('./anims_x3.glb', scene);   // (0.47: + Hit_Knockback; new name so no browser keeps the old file)
  // 0.57: melee, power and hit-reaction clips (Mixamo, retargeted onto this rig by tools/retarget_mixamo.mjs; names start M_)
  const animsM = await LoadAssetContainerAsync('./anims_m.glb', scene);
  // 0.103 the low kick, the sweep, the low guard and the leg giving way (tools/make_low_moves.py): only fetched where a duel can happen
  if (extra.duel) animsM.animationGroups.push(...(await LoadAssetContainerAsync('./anims_low.glb', scene)).animationGroups);
  // 0.85: flight (Mesh2Motion CC0 + Mixamo 'Flying', tools/build_anims_fly.mjs; names start Fly_)
  // 28 Dec 2026 parkour (Mesh2Motion, CC0; tools/build_anims_v5.mjs): wall run, hang, climb over, swing, tightrope, tumble, back flip, the three-point landing
  if (LOOKS.hero.whole) animsM.animationGroups.push(...(await LoadAssetContainerAsync('./anims_v5.glb', scene)).animationGroups);
  const animsF = await LoadAssetContainerAsync('./anims_fly.glb', scene);
  for (const g of [...anims.animationGroups, ...animsX.animationGroups, ...animsX2.animationGroups, ...animsM.animationGroups, ...animsF.animationGroups]) g.stop();
  // 0.9: anime cel shading (style/toon.js) on models baked with smooth normals, a rounded face and an AO mask (tools/bake_toon.py)
  // 0.41: matte, one shared light for hero and troopers (style/toon.js); they stay apart by their colours, not by a glow
  const heroMat = toon(scene, 'hero', { bare: LOOKS.hero.face === 'bare' }), faceMat = v2 ? toon(scene, 'heroFace', { face: LOOKS.hero.faceArt || 'face_paint' }) : null;
  const smooth = new Map();   // light normals per body model (worked out once, shared by every trooper)
  let n = 0;
  // look: { skin, gloves, ... } (world/character.js LOOKS). opts.npc: an enemy (fewer clips, no style / feet layers)
  function make(look, opts = {}) {
    const tag = 'c' + (n++);
    const src = look.body === 'runner' ? runnerBody : heroBody;
    const inst = src.instantiateModelsToScene(x => x + '_' + tag, false, { doNotInstantiate: true });
    // glTF -> Babylon flips the model with its root node (a turn + a mirror): keep that intact and move/turn a holder above it
    const gl = inst.rootNodes[0], root = new TransformNode('char_' + tag, scene); gl.parent = root;
    // 0.20 SOLES ON THE GROUND: on this body the bottom of the shoe sits 7 cm under the skeleton's root (measured from the
    // skinned mesh in the idle pose), so every character stood ankle-deep in the floor. Lift the model by that much.
    gl.position.y += SOLE;
    const meshes = gl.getChildMeshes();
    // 0.42: the whole body is skin now (clothes are real meshes on top); regions: 4 hands, 13 + 17 hair and brows, 14-16 eyes
    const pal = []; for (let i = 0; i < 18; i++) pal[i] = hex(i === 4 && look.gloves ? look.gloves : i === 13 || i === 17 ? look.hair || '#2b2626' : i > 13 ? FACE[i - 13] : look.skin).toLinearSpace();
    let regions = null;
    for (const m of meshes) {
      m.makeGeometryUnique?.();
      const C = m.getVerticesData(VertexBuffer.ColorKind); if (!C) continue;
      // the body's vertex colours carry REGION (red) + SHADE (green), not colour: turn them into real colours
      const out = new Float32Array(C.length);
      // blue = the baked AO (0..1); alpha carries AO + a skin flag for the toon shader (see style/toon.js)
      // OUTLINE WIDTH per part: Babylon's outline pushes the copy out along the normal, so the normal's LENGTH is the
      // width (lighting re-normalises, so shading doesn't change). Eyes 0 (no rings), face thin, hair and hands medium.
      const N = m.getVerticesData(VertexBuffer.NormalKind), P0 = m.getVerticesData(VertexBuffer.PositionKind); regions = regions || Array.from({ length: C.length / 4 }, (_, i) => Math.round(C[i * 4] * 255));
      // 0.41 LIGHT NORMALS: clothes and limbs smooth over ~3.5 cm, the face ~1 cm, the hands ~6 mm (so fingers stay fingers)
      const rg = v => Math.round(C[v * 4] * 255), key = (look.body || '') + m.name.replace(/_c\d+$/, '');
      if (!smooth.has(key)) { const Ps = m.getVerticesData(VertexBuffer.PositionKind), S = lightNormals(Ps, N, m.getIndices(), v => { const r = rg(v); return r === 4 ? .006 : Ps[v * 3 + 1] > 1.58 ? .012 : .035; }, v => rg(v) === 4 ? .35 : .15);
        const L = new Float32Array(C.length); for (let v = 0; v < C.length / 4; v++) { L[v * 4] = S[v * 3]; L[v * 4 + 1] = S[v * 3 + 1]; L[v * 4 + 2] = S[v * 3 + 2]; const r = rg(v); L[v * 4 + 3] = r < 13 ? 1 : r === 13 || r === 17 ? 2 : r > 13 ? 3 : 0; }
        smooth.set(key, L); }
      // 0.43: w = 1.1 tells the shader "this head has a fade" (style/toon.js paints it on). Gloves and the skin under armour are
      // cloth (0), so a trooper's hands don't go red in the shade the way real skin does
      const LN = look.hair || opts.npc ? smooth.get(key).slice() : smooth.get(key); if (LN !== smooth.get(key)) for (let v = 3; v < LN.length; v += 4) if (LN[v] === 1) LN[v] = opts.npc ? 0 : 1.1;
      m.setVerticesData('lightN', LN, false, 4);
      // 0.77 FINGERLESS GLOVES (the hero): the glove stops at the middle knuckle, the last two joints of each finger are bare skin.
      // Real fingers read in first person (knuckles, the bend of each joint) where a black mitten read as a blob
      const bare = new Uint8Array(C.length / 4);
      if (look.fingerless && m.skeleton) { const BI = m.getVerticesData(VertexBuffer.MatricesIndicesKind), BW = m.getVerticesData(VertexBuffer.MatricesWeightsKind), cut = Array.isArray(look.fingerless) ? new RegExp(`^fh_(${look.fingerless.join('|')})[23]`) : /^fh_(index|middle|ring|pinky)[23]|^fh_thumb3/, tip = m.skeleton.bones.map(b => cut.test(b.name));   // (a list = only those fingers are bare)
        if (BI && BW) for (let v = 0; v < bare.length; v++) { let w = 0; for (let k = 0; k < 4; k++) if (tip[BI[v * 4 + k]]) w += BW[v * 4 + k]; bare[v] = w > .5 ? 1 : 0; } }
      const skinC = hex(look.skin || '#6b4a3a').toLinearSpace(); const leatherC = hex(look.leather || '#222').toLinearSpace();   // (the black parts of his gloves: world/hands.js HAND_FIGHTER)
      for (let v = 0, j = 0; v < C.length; v += 4, j += 3) {
        const r = Math.round(C[v] * 255), finger = r === 4 && bare[v / 4], hide = r === 4 && !finger && look.leather && C[v + 1] < .2, c = finger ? skinC : hide ? leatherC : pal[r] || pal[1], s = finger || hide ? 1 : Math.min(1.15, C[v + 1]), ao = C[v + 2] || 1;
        // 0.41 a painter's gradient from head to foot (Team Fortress 2, Overwatch): the eye goes to the face, the legs sit back
        const gy = P0[j + 1], gr = .74 + .30 * Math.min(1, Math.max(0, gy / 1.55));
        const skin = r < 13;
        out[v] = c.r * s * gr; out[v + 1] = c.g * s * gr; out[v + 2] = c.b * s * gr; out[v + 3] = skin ? .55 + ao * .45 : ao * .45;
        const ow = r >= 13 ? 0 : r === 4 ? .7 : .5;   // (14-17: eyes and brows: none)
        if (N) { N[j] *= ow; N[j + 1] *= ow; N[j + 2] *= ow; }
      }
      m.setVerticesData(VertexBuffer.ColorKind, out, false, 4); if (N) m.setVerticesData(VertexBuffer.NormalKind, N, false, 3);
      m.hasVertexAlpha = true;                                    // (the shader needs the alpha; the material is forced OPAQUE, so no see-through)
      m.material = look.body === 'runner' ? faceMat : heroMat; m.renderOutline = true; m.outlineWidth = 1.5; m.outlineColor = ink(scene);
      m.isPickable = false; m.receiveShadows = true;
      roomy(m, opts.npc ? .55 : 1.15); if (!opts.npc) m.alwaysSelectAsActiveMesh = true;   // 0.50 never judged off-screen by a T-pose box (world/guard.js); the hero is always drawn. Troopers: a 1.1 m deep box (was 0.28), not
      // the hero's 2.3 m, which made phones draw troopers standing just off the edge of the screen (+116k triangles at the river)
    }
    const nodes = {}; for (const x of gl.getChildTransformNodes(false)) nodes[x.name] = x;
    // the Runner's shoulders are broader than the skeleton's: each arm hangs 2.3 cm further out (nothing in the clips moves these joints, they only turn)
    // Behind a gun, real shoulders roll in round it, and the arms are only just long enough for the grip: `squeeze` (0..1, game/player.js) draws them back in
    const broad = look.body === 'runner' ? ['l', 'r'].map(s => { const n = nodes['upperarm_' + s + '_' + tag]; return { n, at: n.position.clone() }; }) : null;
    const squeeze = k => { if (broad) for (const b of broad) b.at.scaleToRef(1 + (look.broad ?? .11) * (1 - k), b.n.position); }; squeeze(0);
    const masks = { L: new AnimationGroupMask(LOWER.map(n => n + '_' + tag)), U: new AnimationGroupMask(Object.keys(nodes).filter(n => !LOWER.includes(n.slice(0, -tag.length - 1)))), F: null };   // (0.12: upper = EVERY bone that isn't a leg bone: fingers, twist bones etc. used to sit in the rest pose unless a full-body clip played, then pop back)
    const layers = { L: {}, U: {}, F: {} };
    const add = (layer, name) => {
      const g = anims.animationGroups.find(a => a.name === name) || animsX.animationGroups.find(a => a.name === name) || animsX2.animationGroups.find(a => a.name === name) || animsM.animationGroups.find(a => a.name === name) || animsF.animationGroups.find(a => a.name === name); if (!g) return;
      const c = g.clone(name + '_' + layer + '_' + tag, t => nodes[t.name + '_' + tag] || t);
      if (masks[layer]) { c.mask = masks[layer]; c.removeUnmaskedAnimations(); }   // legs-only clips drop their arm tracks (and back): half the work
      const fps = c.targetedAnimations[0]?.animation.framePerSecond || 30;
      c.loopAnimation = !ONCE.test(name); c.start(true, 1, c.from, c.to); c.weight = 0;   // all clips run; weights choose
      layers[layer][name] = { g: c, w: 0, t: 0, dur: (c.to - c.from) / fps, f0: c.from, f1: c.to, fly: /^Fly_(?!Land)/.test(name), awake: false };
    };
    // troopers (opts.npc) only get the clips they use: walk, jog, idle, aim, shoot, hits, death (fewer clips = less work per frame)
    const want = n => !opts.npc || /Walk|Jog|Idle|Death|Hit|Pistol_Aim|Pistol_Shoot/.test(n);   // (Hit covers Hit_Knockback too)
    LOWER_CLIPS.filter(want).forEach(n => add('L', n)); UPPER_CLIPS.filter(want).forEach(n => add('U', n)); FULL_CLIPS.filter(want).forEach(n => add('F', n)); if (opts.npc) add('F', 'Fixing_Kneeling');   // (0.44: troopers get back up over one knee after the push)
    // 0.57 MELEE: every M_ clip on the full-body layer for the hero; troopers get what the dark path fights and falls with
    for (const g of animsM.animationGroups) if (!opts.npc || M_NPC.test(g.name)) add('F', g.name);
    if (!opts.npc) { for (const n of ['Spell_Simple_Shoot', 'Punch_Cross', 'Punch_Jab']) add('U', n); add('F', 'Fixing_Kneeling'); add('L', 'Fixing_Kneeling');
      for (const g of animsF.animationGroups) add('F', g.name); add('L', 'Fly_Hover'); for (const n in layers.F) if (/^Fly_/.test(n) && n !== 'Fly_Land') layers.F[n].g.pause();   // (0.85 the flight clips sleep until he flies: nothing to pay on the ground)
      for (const n of ['NinjaJump_Start', 'NinjaJump_Idle_Loop', 'NinjaJump_Land']) { add('L', n); add('U', n); } }   // (legs-only kneel = the slide's leg pose: one knee down, the other leg out front)   // hero-only moves (0.14)
    const state = { L: opts.lower || 'Idle_Loop', U: opts.upper || 'aim', F: null, pitch: 0, twist: 0, fallL: 'Idle_Loop', fallU: 'aim' };
    // blend-space weights for the current speed, and the phase lock (a soft PLL: each clip's speed is nudged so its
    // stride phase matches the shared clock; never a jump to a frame, which would freeze the pose)
    let phase = 0;
    let kick = -1;                                  // 0.110 the dash step: which point of the stride clock it starts from
    const frameOf = c => { const a = c.g.animatables[0]; return a ? ((a.masterFrame - c.g.from) / (c.g.to - c.g.from)) : 0; };
    const upOn = () => !opts.npc && state.L === 'loco' && !state.lcrouch && state.U === 'Idle_Loop';   // 0.63 walking or running with the arms free
    function locoWeights(dt) {
      const out = {}; if (state.L !== 'loco') return out;
      const G = state.lcrouch ? CROUCH_GAIT : GAIT, idle = state.lcrouch ? 'Crouch_Idle_Loop' : 'Idle_Loop', v = state.lv;
      const pts = [[idle, 0], ...Object.entries(G).map(([n, g]) => [n, g.v])]; for (const [n] of pts) out[n] = 0;   // (0.107 every one of them has a weight, 0 too: a clip that was missing here, the idle as he sets off, was cut from 62% to 1% in one frame instead of fading)
      if (v > .7 && v < pts[1][1]) { out[pts[1][0]] = 1; } else if (v <= .7) { out[idle] = 1 - v / .7; out[pts[1][0]] = v / .7; }   // (0.44: a slow walk is a whole walk with small steps, not half a walk mixed with standing)
      else
      if (v >= pts[pts.length - 1][1]) out[pts[pts.length - 1][0]] = 1;
      else for (let i = 0; i < pts.length - 1; i++) { const [a, va] = pts[i], [b, vb] = pts[i + 1];
        if (v < vb) { const t = Math.max(0, (v - va) / (vb - va)); out[a] = 1 - t; out[b] = t; break; } }
      // shared stride clock (0.13): the STEP RATE comes from the speed, using real human cadence, not from the clips.
      // The clips' own rates gave long, floaty strides ("his steps are too wide"): the jog took ~2 m per step.
      // Walking ~1.8 steps/s, jogging ~2.8, sprinting ~3.3 (two steps per cycle). Faster pace = shorter, quicker steps.
      const R = cadence(v, state.lcrouch);
      if (kick >= 0) { phase = kick; kick = -1; } phase = (phase + R * dt * state.ldir + 10) % 1; state.phase = phase;
      const c0 = Object.values(G)[0].c;
      for (const n in G) for (const c of upOn() ? [layers.L[n], layers.U[n]] : [layers.L[n]]) { if (!c) continue;   // (0.63 the upper body's own copies run on the same clock)
        let err = ((phase + G[n].c - c0) % 1 + 1) % 1 - frameOf(c); err -= Math.round(err);      // wrapped phase error
        c.g.speedRatio = state.ldir * R * c.dur * (1 + Math.max(-.35, Math.min(.35, err * 3 * state.ldir))); }
      if (layers.L[idle]) layers.L[idle].g.speedRatio = 1;
      return out;
    }
    // jump a clip to a key pose (through the blend: useWeight) and hold it there; the weights fade it in smoothly
    // 0.52 HOLD THE SHOWN POSE: start() / goToFrame() write the clip's frame onto the bones straight away. Called from the game update,
    // after this frame's layers (style, feet, limbs) have run, that put a raw clip frame on screen for one frame: an arm 90+ deg out
    // (seen landing a charged jump). Keep the pose that was shown; the clip's new time is used from the next frame, through every layer
    let keepQ = null; const keep = fn => { const N = keepQ || (keepQ = Object.values(nodes).filter(n => n.rotationQuaternion).map(n => [n, new Quaternion()]));
      for (const [n, q] of N) q.copyFrom(n.rotationQuaternion); fn(); for (const [n, q] of N) n.rotationQuaternion.copyFrom(q); };
    const jumpTo = (c, frac) => keep(() => jumpTo0(c, frac));
    const jumpTo0 = (c, frac) => { c.poseAt = frac; c.g.speedRatio = 1; c.g.goToFrame(c.g.from + (c.g.to - c.g.from) * frac, true); c.t = frac * c.dur; };
    const restart = (c, from, sp) => keep(() => restart0(c, from, sp));
    const restart0 = (c, from = 0, sp = 1) => { c.poseAt = null; c.g.stop(); c.g.start(true, sp, c.f0, c.f1); c.g.weight = c.w < .002 ? 0 : c.w; if (from > 0) c.g.goToFrame(c.f0 + (c.f1 - c.f0) * from, true); c.t = from * c.dur; };   // (0.28: from = where in the clip to start, 0..1; a fresh stop/start: a clip held frozen for a long time otherwise jumped on by the time it was held (one-shots started part-way through), and reset() left its rotations stuck)   // (0.12: useWeight=true. Without it Babylon writes the frame straight onto the bones, bypassing the blend: the body flashed to the rest pose for a frame on every shot, reload and roll)
    const ch = { root, meshes, tag, state, nodes, squeeze, runner: null, regions, heroMat,   // (regions: the body part of every vertex: 13 = hair; hair.js uses it)
      // lower body: a locomotion clip; speed < 0 plays it backwards (backpedal)
      lower(name, speed = 1, from = 0) { const c = layers.L[name]; if (!c) return; if (state.L !== name && ONCE.test(name)) restart(c, from, speed); else c.g.speedRatio = speed; state.L = name; },   // (0.28: speed set BEFORE the jump to the start frame; changing it after moved the clip on: it started mid-way)
      // upper body: 'aim' (aim pose blend by pitch) or a clip; one-shot clips (shoot, reload) fall back to aim afterwards
      upper(name) { const c = layers.U[name]; if (name !== 'aim' && !c) return; if (c && ONCE.test(name)) restart(c); state.U = name; },
      full(name, speed = 1) { const c = layers.F[name]; if (!c) return; if (state.F !== name || ONCE.test(name)) restart(c); c.g.speedRatio = speed; state.F = name; },        // death / hit / roll
      // hero legs: speed (m/s), dir (1 forward, -1 backpedal), crouch. Weights + stride clock are worked out in update()
      loco(v, dir = 1, crouch = false) { state.L = 'loco'; state.lv = v; state.ldir = dir; state.lcrouch = crouch; },
      // hold a full-body clip at a point (0..1): the anime "key pose" trick, used for the hero landing (0.14)
      pose(name, frac) { const c = layers.F[name]; if (!c) return; jumpTo(c, frac); state.F = name; state.posed = true; },   // (plays fast into the pose, then holds it: a jump straight to a frame doesn't stick)
      lowerPose(name, frac) { const c = layers.L[name]; if (!c) return; if (state.L !== name) jumpTo(c, frac); state.L = name; },
      beatRate(name, speed) { const c = layers.F[name]; if (c && state.F === name) c.g.speedRatio = speed; },   // 0.96 a move's own beat (game/melee.js)
      play(name, from = 0, speed = 1) { const c = layers.F[name]; if (!c) return false; restart(c, from, speed); c.g.speedRatio = speed; state.F = name; state.posed = false; return true; },   // 0.57 a full-body clip from a point in it (0..1), at a speed (game/melee.js)
      // 0.85 one bone's turn in a clip's first frame (a key pose to blend one arm toward: world/limbs.js flight)
      clipPose(clip, bone) { const g = animsF.animationGroups.find(a => a.name === clip), t = g?.targetedAnimations.find(x => x.target.name === bone && x.animation.targetProperty === 'rotationQuaternion'); return t ? t.animation.getKeys()[0].value.clone() : null; },
      // 0.85 several full-body clips at once, by weight: { Fly_Hover: .3, Fly_Cruise: .7 } (game/flight.js works out the mix every frame)
      fly(w) { state.F = 'fly'; state.posed = false; state.flyW = w; },
      // 0.104 restF: what he comes back to after a move: null = standing and walking about, 'M_Stance_Loop' = squared up to somebody. Going straight
      // from a blow to the stance, without one frame of the everyday stand between them, is what stops him popping up and down
      restF: null, clearFull() { state.F = null; state.posed = false; if (this.restF) this.full(this.restF); },
      recorded() { let r = 0; for (const n in GAIT) r += layers.U[n]?.w || 0; return r; },   // (0.63 for tests: the captured share of the upper body)
      busy(name) { return state.U === name || state.F === name; },
      // 0.110 the dash pushes off NOW, whatever his legs were doing: the clock jumps to the foot that is furthest back, still on the ground and about to push
      setStride() { const S = this.stride; if (!S) return; const lead = S.k > .3 ? (S.ph[1] < .5 ? 1 : 0) : Math.random() < .5 ? 1 : 0, D = S.row.D || .2; if (S.k > .3 && S.row.v > 7) return; kick = ((lead ? 0 : .5) + D * .7 - .38 + 2) % 1; },
      sleep(on) { for (const L of Object.values(layers)) for (const c of Object.values(L)) on ? c.g.pause() : c.g.play(c.g.loopAnimation); },   // 0.43: beyond the haze nothing moves (perf.js)
      // (0.52: wrapped in keep(): changing a clip's weight or speed here can make Babylon write that clip's frame onto the bones at once,
      //  after this frame's layers had run: a raw-clip flash for one frame, e.g. the arm swinging 85 deg on landing a charged jump)
      update(dt) { let out; keep(() => { out = this.update0(dt); }); return out; },
      update0(dt) {
        const k = Math.min(1, dt * 12), p = Math.max(-1, Math.min(1, state.pitch));
        const lw = locoWeights(dt);
        // clip clocks follow the time Babylon actually advanced the animations by (real frame time x hit-stop scale),
        // so one-shot ends and key-pose stops land on the right frame even when the game clamps a slow frame's dt
        const adt = Math.min(.25, scene.getEngine().getDeltaTime() / 1000) * (scene.animationTimeScale ?? 1) * (this.slow ?? 1);
        const slowed = (this.slow ?? 1) !== 1 || this.wasSlow; this.wasSlow = (this.slow ?? 1) !== 1;   // 0.66 STILLNESS: his clips get only his share of time
        const sumW = {};
        for (const L of ['L', 'U', 'F']) for (const nm in layers[L]) {
          const c = layers[L][nm];
          if (c.poseAt != null) {                                  // playing into a key pose: read the clip's real frame, stop on the pose
            const left = c.poseAt - frameOf(c);                   // (fraction of the clip still to go)
            if (left <= .004) { c.g.speedRatio = HOLD; c.poseAt = null; }
            else if (left * c.dur < adt * c.g.speedRatio) c.g.speedRatio = Math.max(.2, left * c.dur / Math.max(adt, 1e-3));   // ease into it
          }
          c.t += adt * Math.abs(c.g.speedRatio || 0);
          // a one-shot clip is about to finish: FREEZE it on its last frame (speed 0) and fall back. 0.12: clips loop
          // underneath, so before this a finished shot / reload wrapped back to its first frame while still fading out:
          // a visible pop. Frozen, it fades out smoothly from where it ended. (Never goToFrame to hold: see restart.)
          if (ONCE.test(nm) && c.t > c.dur - adt * 1.5 * Math.abs(c.g.speedRatio || 1)) {
            if (c.g.speedRatio !== HOLD) c.g.speedRatio = HOLD;
            if (L === 'L' && state.L === nm) state.L = nm === 'Jump_Start' ? 'Jump_Loop' : nm === 'NinjaJump_Start' ? 'NinjaJump_Idle_Loop' : state.fallL;
            if (L === 'U' && state.U === nm) state.U = state.fallU;
            if (L === 'F' && state.F === nm && !HOLD_END.test(nm)) state.F = null;   // (0.47: the knockback ends lying down: held there too, until the get-up)
          }
          let w;
          if (state.F === 'fly') { w = L === 'F' ? state.flyW[nm] || 0 : 0; }
          else if (state.F) w = L === 'F' && nm === state.F ? 1 : 0;
          else if (L === 'F') w = 0;
          else if (L === 'U' && state.U === 'aim') w = nm === 'Pistol_Aim_Up' ? Math.max(0, -p) : nm === 'Pistol_Aim_Down' ? Math.max(0, p) : nm === 'Pistol_Aim_Neutral' ? 1 - Math.abs(p) : 0;
          else if (L === 'L' && state.L === 'loco') w = lw[nm] || 0;
          else if (L === 'U' && upOn()) { let sum = 0; for (const n in GAIT) sum += lw[n] || 0; w = GAIT[nm] ? (lw[nm] || 0) * RECORDED : nm === 'Idle_Loop' ? 1 - sum * RECORDED : 0; }   // 0.63
          else w = nm === state[L] ? 1 : 0;
          c.w += (w - c.w) * (1 - Math.exp(-dt / (((L === 'L' && state.L === 'loco' && lw[nm] !== undefined) || (L === 'U' && upOn() && (GAIT[nm] || nm === 'Idle_Loop'))) && !state.F && (c.w > 0 || L === 'U' || state.wasLoco) ? .07 : .004)));   // 0.44: only the mix of walk / jog / sprint still fades; a change of move is instant and the inertia above smooths it
            // 0.12: cross-fades by TIME (0.20: ~0.15 s to settle, was ~0.25), the same on a 20 FPS phone as at 60 FPS
          if (L === 'F' && c.fly) { const awake = state.F === 'fly' || c.w > .002; if (awake !== c.awake) { c.awake = awake; awake ? c.g.play(true) : c.g.pause(); } }   // 0.85
          c.g.weight = c.w < .002 ? 0 : c.w; (sumW[L] = sumW[L] || { s: 0, c: [] }).s += c.g.weight; if (c.g.weight) sumW[L].c.push(c);                          // (0.7.0 bug: this line had slipped INTO the comment above, so no clip played: T-pose)
          if (slowed && c.g.animatables) for (const a of c.g.animatables) a.speedRatio = c.g.speedRatio * (this.slow ?? 1);
          // (finished one-shots just fade out underneath. Only the death pose is held: its clock is stopped once, at the end.
          //  Never jump a clip to a frame every frame: that applies the pose directly and freezes the whole body.)
        }
        // 0.107 THE SHARES ALWAYS ADD UP TO ONE. While clips fade they came to 132% one frame and 67% another; the engine makes up what is missing from the rest pose, and
        // adds what is over: joints and hips jolted at every start and stop. (Not while a full-body move takes over: then the lower layers are meant to go.)
        if (!state.F) for (const L of ['L', 'U']) { const S = sumW[L]; if (S && S.s > .05) for (const c of S.c) c.g.weight *= .9999 / S.s; }   // (.9999, not 1: at exactly 1 the engine divides 0 by 0 when the first two clips it meets have no share, and the pose is NaN)
        state.wasLoco = state.L === 'loco' && !state.F;
        // 0.19: how fast the clips' planted foot slides back right now (m/s): sum over gait clips of weight x (k / clip
        // length) x play speed. The idle counts as 0. world/feet.js compares this with the real speed.
        if (state.L === 'loco') { const G = state.lcrouch ? CROUCH_GAIT : GAIT; let u = 0, wt = 0;
          for (const nm in layers.L) { const c = layers.L[nm]; wt += c.w; if (G[nm]) u += c.w * G[nm].k / c.dur * Math.abs(c.g.speedRatio || 0); }
          state.u = wt > .01 ? u / wt : 0; } else state.u = 0;
      } };
    // 0.44: smooth changes between moves (world/inertia.js). Runs on the clips, before the style layer
    // 0.50 CLIP SANITY. Babylon's clip blend can hand back a bad number (NaN) for a bone on a frame where several clips share it and
    // the first two in its list both have weight 0 (their 0/0 share; seen on spine_02 right after loading). One bad frame is harmless
    // on its own, but every layer that remembers (inertia, cloth sway, coat strings) used to keep it for ever: clothes gone, the body
    // under them hidden. So: straight after the clips, any bad bone gets this bone's last good clip pose. Counted in ch.clipFixes.
    // (0.108: it now runs BEFORE the layer that holds a pose, world/beat.js, and looks at every bone. On troopers it ran after, so a bad frame was
    //  held and handed on: a shield trooper thrown while he was aiming lost his pose for a few frames)
    { const deep = n => { let d = 0; while ((n = n.parent)) d++; return d; }, watched = Object.values(nodes).filter(n => n?.rotationQuaternion).map(n => [deep(n), n]).sort((a, b) => a[0] - b[0]).map(a => a[1]), good = watched.map(n => ({ q: n.rotationQuaternion.clone(), p: n.position.clone(), s: n.scaling.clone() })), fine = v => Number.isFinite(v.x + v.y + v.z);
      ch.clipFixes = 0;
      scene.onAfterAnimationsObservable.add(() => { let n0 = 0; for (let i = 0; i < watched.length; i++) { const n = watched[i], q = n.rotationQuaternion, g = good[i];
          const l = q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w; if (l > .5 && l < 2 && fine(n.position)   /* (a real turn has length 1. Two clips handing over with almost no weight between them gave turns of length 10^33: a number, so the old check let it by) */ && fine(n.scaling)) { g.q.copyFrom(q); g.p.copyFrom(n.position); g.s.copyFrom(n.scaling); } else { q.copyFrom(g.q); n.position.copyFrom(g.p); n.scaling.copyFrom(g.s); n0++; } }
        if (!n0) for (const n of watched) { const m = n._worldMatrix.m; /* (only looked at: asking for it would mark it as worked out for this frame, and the layers after this one would build on an old one) */ if (!Number.isFinite(m[0] + m[5] + m[10] + m[12])) { n0 = 1; break; } }   // (a bad place in the world, left over from a bad frame, looks fine from the inside: it is what turned good turns bad again)
        if (n0) { ch.clipFixes += n0; for (const n of watched) n.computeWorldMatrix(true); } }); }   // (and whatever was worked out from the bad ones is worked out again, parents first)
    addBeat(scene, ch, !!opts.npc, new Set(meshes.map(m => m.skeleton).filter(Boolean)));   // 0.87 on twos (world/beat.js)
    const inertia = makeInertia(scene, root, [...LOWER, ...UPPER].map(n => nodes[n + '_' + tag]).filter(n => n?.rotationQuaternion), () => state.L + (state.lcrouch ? 'c' : '') + '|' + state.U + '|' + state.F, opts.npc ? .12 : .075, ch);
    if (!opts.npc && nodes['pelvis_' + tag]) { const hips = ch.hips = new SmoothHips(nodes['pelvis_' + tag]);   // 0.107 (world/smooth.js): after the inertia, before the style layer and the feet
      scene.onAfterAnimationsObservable.add(() => { if (ch.beat.skip) return; const s = ch.limbs?.s, v = Math.min(1, (s?.speed ?? state.lv ?? 0) / 9); hips.update(beatDt(ch, scene), Math.max(v, s?.ground === false ? .6 : 0), !(state.F && /^M_|fly/.test(state.F)) && !(ch.clipHold > .02)); }); }
    // 0.57 CLIP HOLD. The style, feet and limbs layers were built for walking and shooting: they put the arms in the gun grip, lean
    // the body and plant the feet AFTER the clips. On a melee clip (M_...) that undid the punch: the arms hung while the legs kicked.
    // So the clip's pose (after the inertia blend) is kept here, and just before drawing (onBeforeRender runs after every
    // onAfterAnimations layer) every body bone is turned back toward it by ch.clipHold: 1 while an M_ clip plays, eased in and out.
    // A power that draws on top of a clip (the coiled fist, the Almighty's hands) sets ch.clipFree = the bones it wants left alone.
    { const held = [...LOWER, ...UPPER].map(n => nodes[n + '_' + tag]).filter(n => n?.rotationQuaternion), snap = held.map(n => n.rotationQuaternion.clone()), base = held.map(n => n.name.slice(0, -tag.length - 1));
      const pel = nodes['pelvis_' + tag], pelSnap = new Vector3(), pelShown = pel ? pel.position.clone() : new Vector3(), shown = held.map(n => n.rotationQuaternion.clone()); let hw = 0, xf = 0, xfN = 0, lastM = null, slow = .075;
      ch.clipHold = 0; ch.clipFree = null;
      scene.onAfterAnimationsObservable.add(() => { if (ch.beat.skip) return; const dt = beatDt(ch, scene, .1), want = state.F && /^M_/.test(state.F) ? 1 : 0;
        hw += (want - hw) * (1 - Math.exp(-dt / (want ? .05 : .12))); ch.clipHold = hw < .003 ? 0 : hw;
        if (want && state.F !== lastM) { slow = /^M_Stance/.test(state.F) && /^M_Stance/.test(lastM || '') ? .17 : state.F === 'M_Art_Draw' ? .11 : .075;   /* (0.108 into the Lance he winds, he doesn't flick) 0.106 one stance into another: he settles into it, he doesn't drop */ xf = 1; xfN = 0; hw = 1; ch.clipHold = 1; }   // into a move, or one move into the next: fade from what was drawn (a cut is a snap)
        if (want) lastM = state.F; else lastM = null;
        if (xf === 1 && xfN === 0) xfN = 1; else if (xf) { xfN++; xf = Math.max(xf * Math.exp(-dt / slow), 1 - xfN * .22); if (xf < .02) { xf = 0; xfN = 0; } }   // (~.15 s, never quicker than 5 frames on a slow phone: the Almighty cast turns the hips ~125 deg)
        if (!ch.clipHold || !want) return; for (let i = 0; i < held.length; i++) { snap[i].copyFrom(held[i].rotationQuaternion); if (xf) Quaternion.SlerpToRef(shown[i], snap[i], 1 - xf, snap[i]); } if (pel) { pelSnap.copyFrom(pel.position); if (xf) Vector3.LerpToRef(pelSnap, pelShown, xf, pelSnap); } });   /* 0.104 the hips' HEIGHT fades from one move into the next as well: only their turn did, so he jumped up to 9 cm in one frame between two blows */   // (clip over: the last clip pose is kept and faded out of, not snapped away)
      scene.onBeforeRenderObservable.add(() => { if (ch.beat.skip) return; if (!ch.clipHold) { for (let i = 0; i < held.length; i++) shown[i].copyFrom(held[i].rotationQuaternion); if (pel) pelShown.copyFrom(pel.position); return; } const w = ch.clipHold, free = ch.clipFree;
        for (let i = 0; i < held.length; i++) { if (free && free.test(base[i])) continue; const q = held[i].rotationQuaternion; Quaternion.SlerpToRef(q, snap[i], w, q); }
        if (pel && !(free && free.test('pelvis'))) Vector3.LerpToRef(pel.position, pelSnap, w, pel.position); if (pel) pelShown.copyFrom(pel.position);
        for (let i = 0; i < held.length; i++) { shown[i].copyFrom(held[i].rotationQuaternion); held[i].computeWorldMatrix(true); }
        ch.limbs?.afterClip?.(w); ch.feet?.clip?.(w); if (w > .02) { ch.limbs?.hinge?.legs(); ch.limbs?.contact?.apply(Math.min(.05, scene.getEngine().getDeltaTime() / 1000)); } });   // 0.64 what a captured move leaves out: the jolt of the hit, forearms that twist, shoes that hold the ground
    }
    // torso twist: after the clips are applied, turn the three spine bones toward the aim (legs keep their direction)
    const spines = ['spine_01', 'spine_02', 'spine_03'].map(n => nodes[n + '_' + tag]).filter(Boolean);
    scene.onAfterAnimationsObservable.add(() => { if (ch.beat.skip || !state.twist || state.F) return; for (const sp of spines) sp.rotate(Axis.Y, state.twist / spines.length * TWIST_SIGN, Space.WORLD); });
    // 0.94 NOT A FRAME LATE. The pose is made before the player's update, which then turns the hips. While he aims the chest must not go with them, but it
    // only learned that on the next frame: at every change of direction his whole upper body jumped 14 degrees and came back. Now it is put right at once.
    let posed = 0; scene.onAfterAnimationsObservable.add(() => { if (!ch.beat.skip) posed = state.F ? null : state.twist; });
    ch.settle = () => { if (posed === null || state.F || ch.clipHold > .05) return; const d = state.twist - posed; posed = state.twist; if (Math.abs(d) > 1e-4) for (const sp of spines) sp.rotate(Axis.Y, d / spines.length * TWIST_SIGN, Space.WORLD); };
    // 0.22: the hero is the plain base body for now (no clothes, scarf, cape or gauntlet): the look gets rebuilt on it.
    // ?gear=1 brings the old gear back for comparison.
    if (!opts.npc && new URLSearchParams(location.search).get('gear') === '1') ch.runner = dressRunner(scene, ch, heroMat, { regions });
    ch.inertia = inertia;                              // (0.50 world/guard.js resets it if a pose ever goes bad)
    if (!opts.npc) ch.style = makeStyle(scene, ch);   // the hero's style layer (0.14), applied after the clips and the twist
    if (!opts.npc) ch.air = makeAir(scene, ch);       // 0.97 the body in a jump or a fall: legs and chest
    // 0.110 a trooper's stride clock, for the same legs: where his walk or run clip is, and how many strides a second it makes
    if (opts.npc) ch.clock = () => { const G = GAIT[state.L], c = G && layers.L[state.L]; if (!c || state.F) return null; clk.phase = frameOf(c) - G.c + GAIT.Walk_Loop.c; clk.rate = c.g.speedRatio / c.dur; return clk; };
    const clk = { phase: 0, rate: 1 }; ch.stepRate = (clip, v) => strideRate(Math.abs(v)) * (layers.L[clip]?.dur || 1);
    ch.stride = makeGait(scene, ch);                    // 0.110 the legs that walk and run (world/gait.js), hero and troopers. The feet below then hold them to the real ground
    if (!opts.npc || extra.duel) ch.feet = makeFeet(scene, ch);   // (0.104 in a duel the man in front of him stands on his own feet too)     // 0.19: feet that grip the ground (runs after the style layer: last word on the legs)
    return ch;
  }
  return { make, wear, scene, whole };
}
