// CHARACTERS: loads the body + animation library once, then makes as many characters as needed.
// Each character: its own copy of the skeleton nodes, real colours from a scheme, the painted material, an inked
// outline, and its own copies of the animation clips (retargeted by bone name), blended by weight.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import '@babylonjs/core/Rendering/outlineRenderer';
import { painterly } from '../style/painterly.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { AnimationGroupMask } from '@babylonjs/core/Animations/animationGroupMask';
import { Axis, Space } from '@babylonjs/core/Maths/math.axis';
const TWIST_SIGN = 1;                                           // (flip if the torso turns the wrong way)

const hex = h => Color3.FromHexString(h);
// schemes (art bible §4). Index = body region: 0 mask, 1 top, 2 trousers, 3 carrier, 4 gloves, 5 shoes, 6 accent, 7 gear, 8 helmet
export const SCHEMES = {
  VANGUARD: ['#12151b', '#2b3850', '#17191d', '#bfb39a', '#16181c', '#e2dfd8', '#5b84b8', '#2a2c30', '#2b3850'],
  STREET:   ['#141619', '#6a6e73', '#1c1e22', '#2c2e31', '#18191b', '#d8d4cb', '#4f8f86', '#26282c', '#3a3d40'],
  HALCYON:  ['#1b1e23', '#3a414d', '#2e343e', '#23272e', '#1e2228', '#2a2622', '#e2552f', '#1e2228', '#4a525e'],
};
// ANIMATION LAYERS (the way shooters do it): the LOWER body (legs, hips) runs the locomotion, the UPPER body (spine up,
// arms, head) aims / shoots / reloads, independently. FULL-body clips (death, hit, roll) take over both for a moment.
// Each layer eases between clips by weight (no pops). Upper-body aim = a blend of the real aim-up / neutral / down poses.
const UPPER = ['spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'];
const LOWER = ['root', 'pelvis', 'spine_01', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const LOWER_CLIPS = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land'];
const UPPER_CLIPS = ['Pistol_Aim_Neutral', 'Pistol_Aim_Up', 'Pistol_Aim_Down', 'Pistol_Shoot', 'Pistol_Reload', 'Pistol_Idle_Loop', 'Sprint_Loop', 'Walk_Loop', 'Idle_Loop', 'Crouch_Idle_Loop'];
const FULL_CLIPS = ['Death01', 'Hit_Chest', 'Hit_Head', 'Roll', 'Sprint_Loop', 'Jump_Loop'];   // (sprint = climbing arms, jump loop = gliding)
const ONCE = /Jump_Start|Jump_Land|Pistol_Shoot|Pistol_Reload|Death|Hit_|Roll/;   // played once, then the layer falls back

export async function loadCharKit(scene, assets) {
  const body = await LoadAssetContainerAsync(assets + 'char_m.glb', scene);
  const anims = await LoadAssetContainerAsync(assets + 'anims.glb', scene);
  for (const g of anims.animationGroups) g.stop();
  const mat = painterly(scene, 'char', null, { stroke: .06 });
  let n = 0;
  function make(scheme, opts = {}) {
    const tag = 'c' + (n++);
    const inst = body.instantiateModelsToScene(x => x + '_' + tag, false, { doNotInstantiate: true });
    // glTF -> Babylon flips the model with its root node (a turn + a mirror): keep that intact and move/turn a holder above it
    const gl = inst.rootNodes[0], root = new TransformNode('char_' + tag, scene); gl.parent = root;
    const meshes = gl.getChildMeshes();
    const pal = SCHEMES[scheme].map(hex);
    for (const m of meshes) {
      m.makeGeometryUnique?.();
      const C = m.getVerticesData(VertexBuffer.ColorKind); if (!C) continue;
      // the body's vertex colours carry REGION (red) + SHADE (green), not colour: turn them into real colours
      const out = new Float32Array(C.length);
      for (let v = 0; v < C.length; v += 4) { const c = pal[Math.round(C[v] * 255)] || pal[1], s = Math.min(1.15, C[v + 1]); out[v] = c.r * s; out[v + 1] = c.g * s; out[v + 2] = c.b * s; out[v + 3] = 1; }
      m.setVerticesData(VertexBuffer.ColorKind, out, false, 4);
      m.material = mat; m.renderOutline = true; m.outlineWidth = .007; m.outlineColor = hex('#14121a');
      m.isPickable = false; m.receiveShadows = true;
    }
    const nodes = {}; for (const x of gl.getChildTransformNodes(false)) nodes[x.name] = x;
    const masks = { L: new AnimationGroupMask(LOWER.map(n => n + '_' + tag)), U: new AnimationGroupMask(UPPER.map(n => n + '_' + tag)), F: null };
    const layers = { L: {}, U: {}, F: {} };
    const add = (layer, name) => {
      const g = anims.animationGroups.find(a => a.name === name); if (!g) return;
      const c = g.clone(name + '_' + layer + '_' + tag, t => nodes[t.name + '_' + tag] || t);
      if (masks[layer]) { c.mask = masks[layer]; c.removeUnmaskedAnimations(); }   // legs-only clips drop their arm tracks (and back): half the work
      const fps = c.targetedAnimations[0]?.animation.framePerSecond || 30;
      c.loopAnimation = !ONCE.test(name); c.start(true, 1, c.from, c.to); c.weight = 0;   // all clips run; weights choose
      layers[layer][name] = { g: c, w: 0, t: 0, dur: (c.to - c.from) / fps };
    };
    // troopers (opts.npc) only get the clips they use: walk, idle, hits, death (fewer clips = less work per frame)
    const want = n => !opts.npc || /Walk|Idle|Death|Hit/.test(n);
    LOWER_CLIPS.filter(want).forEach(n => add('L', n)); UPPER_CLIPS.filter(want).forEach(n => add('U', n)); FULL_CLIPS.filter(want).forEach(n => add('F', n));
    const state = { L: opts.lower || 'Idle_Loop', U: opts.upper || 'aim', F: null, pitch: 0, twist: 0, fallL: 'Idle_Loop', fallU: 'aim' };
    const restart = c => { c.g.speedRatio = 1; c.g.goToFrame(c.g.from); c.t = 0; };
    const ch = { root, meshes, tag, state, nodes,
      // lower body: a locomotion clip; speed < 0 plays it backwards (backpedal)
      lower(name, speed = 1) { const c = layers.L[name]; if (!c) return; if (state.L !== name && ONCE.test(name)) restart(c); state.L = name; c.g.speedRatio = speed; },
      // upper body: 'aim' (aim pose blend by pitch) or a clip; one-shot clips (shoot, reload) fall back to aim afterwards
      upper(name) { const c = layers.U[name]; if (name !== 'aim' && !c) return; if (c && ONCE.test(name)) restart(c); state.U = name; },
      full(name, speed = 1) { const c = layers.F[name]; if (!c) return; if (state.F !== name || ONCE.test(name)) restart(c); c.g.speedRatio = speed; state.F = name; },        // death / hit / roll
      clearFull() { state.F = null; },
      busy(name) { return state.U === name || state.F === name; },
      update(dt) {
        const k = Math.min(1, dt * 12), p = Math.max(-1, Math.min(1, state.pitch));
        for (const L of ['L', 'U', 'F']) for (const nm in layers[L]) {
          const c = layers[L][nm]; c.t += dt * Math.abs(c.g.speedRatio || 0);
          if (ONCE.test(nm) && c.t > c.dur) {                     // a one-shot clip finished: hold its last frame, fall back
            if (L === 'L' && state.L === nm) state.L = nm === 'Jump_Start' ? 'Jump_Loop' : state.fallL;
            if (L === 'U' && state.U === nm) state.U = state.fallU;
            if (L === 'F' && state.F === nm && nm !== 'Death01') state.F = null;
            if (nm === 'Death01' && state.F === nm && c.g.speedRatio !== 0) { c.g.goToFrame(c.g.to - .5); c.g.speedRatio = 0; }
          }
          let w;
          if (state.F) w = L === 'F' && nm === state.F ? 1 : 0;
          else if (L === 'F') w = 0;
          else if (L === 'U' && state.U === 'aim') w = nm === 'Pistol_Aim_Up' ? Math.max(0, -p) : nm === 'Pistol_Aim_Down' ? Math.max(0, p) : nm === 'Pistol_Aim_Neutral' ? 1 - Math.abs(p) : 0;
          else w = nm === state[L] ? 1 : 0;
          c.w += (w - c.w) * Math.min(1, dt * (state.F ? 16 : 12));   // full-body clips blend in fast but not instantly (no pops) c.g.weight = c.w < .002 ? 0 : c.w;
          // (finished one-shots just fade out underneath. Only the death pose is held: its clock is stopped once, at the end.
          //  Never jump a clip to a frame every frame: that applies the pose directly and freezes the whole body.)
        }
      } };
    // torso twist: after the clips are applied, turn the three spine bones toward the aim (legs keep their direction)
    const spines = ['spine_01', 'spine_02', 'spine_03'].map(n => nodes[n + '_' + tag]).filter(Boolean);
    scene.onAfterAnimationsObservable.add(() => { if (!state.twist || state.F) return; for (const sp of spines) sp.rotate(Axis.Y, state.twist / spines.length * TWIST_SIGN, Space.WORLD); });
    return ch;
  }
  return { make };
}
