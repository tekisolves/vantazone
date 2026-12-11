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

const hex = h => Color3.FromHexString(h);
// schemes (art bible §4). Index = body region: 0 mask, 1 top, 2 trousers, 3 carrier, 4 gloves, 5 shoes, 6 accent, 7 gear, 8 helmet
export const SCHEMES = {
  VANGUARD: ['#12151b', '#2b3850', '#17191d', '#bfb39a', '#16181c', '#e2dfd8', '#5b84b8', '#2a2c30', '#2b3850'],
  STREET:   ['#141619', '#6a6e73', '#1c1e22', '#2c2e31', '#18191b', '#d8d4cb', '#4f8f86', '#26282c', '#3a3d40'],
  HALCYON:  ['#1b1e23', '#3a414d', '#2e343e', '#23272e', '#1e2228', '#2a2622', '#e2552f', '#1e2228', '#4a525e'],
};
export const CLIPS = ['Pistol_Idle_Loop', 'Idle_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Walk_Loop', 'Jump_Loop', 'Death01', 'Hit_Chest'];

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
    const clips = {};
    for (const name of CLIPS) {
      const g = anims.animationGroups.find(a => a.name === name); if (!g) continue;
      const c = g.clone(name + '_' + tag, t => nodes[t.name + '_' + tag] || t);
      c.loopAnimation = !/Death|Hit/.test(name); c.weight = 0; c.start(c.loopAnimation, 1, c.from, c.to); c.weight = 0;
      clips[name] = c;
    }
    // blend: weights ease toward the target clip each frame (no pops)
    let target = opts.idle || 'Idle_Loop';
    const ch = { root, meshes, clips, tag,
      play(name, restart) { if (!clips[name]) return; if (restart) { clips[name].stop(); clips[name].start(clips[name].loopAnimation, 1, clips[name].from, clips[name].to); } target = name; },
      update(dt) { const k = Math.min(1, dt * 10); for (const nm in clips) { const c = clips[nm], w = nm === target ? 1 : 0; c.weight += (w - c.weight) * k; if (c.weight < .001) c.weight = 0; } },
      get target() { return target; } };
    clips[target] && (clips[target].weight = 1);
    return ch;
  }
  return { make };
}
