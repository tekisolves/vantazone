// THE PERFECT STRIKE'S MARK (0.103): a burst of torn black ink edged in crimson, drawn fresh every twelfth of a second like an animator's
// impact frames. Six flat shards, two draws, no texture, no light. Ours: his scarf's crimson and the ink every line in this world is made of.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';

const SHARDS = 6, JOINTS = 6, LIFE = .30, STEP = 1 / 12;           // (JOINTS: how many times each shard changes its mind)
export function makeInkStrike(scene) {
  const make = (name, colour, order) => { const m = new Mesh(name, scene), P = new Float32Array(SHARDS * JOINTS * 2 * 3), I = [];
    for (let s = 0; s < SHARDS; s++) for (let j = 0; j < JOINTS - 1; j++) { const a = (s * JOINTS + j) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const v = new VertexData(); v.positions = P; v.indices = I; v.applyToMesh(m, true);
    const mt = new StandardMaterial(name, scene); mt.disableLighting = true; mt.emissiveColor = colour; mt.backFaceCulling = false; mt.fogEnabled = false; mt.disableDepthWrite = true;
    mt.alpha = .999; m.material = mt; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.alphaIndex = order; m.setEnabled(false); return { m, P }; };
  const red = make('fxInkRed', Color3.FromHexString('#D0122C'), 50), ink = make('fxInkBlack', Color3.FromHexString('#08070B'), 51);
  let t = -1, redraw = 0, size = 1, turn = 0;
  function draw() {   // each shard runs out from the middle, jagging as it goes, thick at the heart and gone at the tip
    const k = t / LIFE, grow = 1 - (1 - Math.min(1, k * 3)) ** 2, thin = 1 - k * k;
    for (let s = 0; s < SHARDS; s++) { const a = turn + s / SHARDS * 6.283 + (Math.random() - .5) * .5, L = size * (s % 2 ? .65 : 1.15) * grow * (.85 + .3 * Math.random()), c = Math.cos(a), d = Math.sin(a);
      for (let j = 0; j < JOINTS; j++) { const u = j / (JOINTS - 1), r = L * (.10 + .90 * u), side = j && j < JOINTS - 1 ? (Math.random() - .5) * .30 * size : 0, w = size * .085 * (1 - u) ** .7 * thin * (.7 + .6 * Math.random()) + .002;
        for (const [g, wide] of [[ink, 1], [red, 1.9]]) { const W = w * wide + (g === red ? .008 * size : 0), i = (s * JOINTS + j) * 6, x = c * r - d * side, y = d * r + c * side;
          g.P[i] = x - d * W; g.P[i + 1] = y + c * W; g.P[i + 3] = x + d * W; g.P[i + 4] = y - c * W; } } }
    for (const g of [ink, red]) g.m.updateVerticesData(VertexBuffer.PositionKind, g.P);
  }
  return {
    get live() { return t >= 0; },
    strike(at, r = 1) { t = 0; redraw = 0; size = r; turn = Math.random() * 6; const c = scene.activeCamera.globalPosition, d = c.subtract(at), l = d.length() || 1;
      for (const g of [ink, red]) { g.m.position.copyFrom(at).addInPlace(d.scale(Math.min(.6, l * .25) / l)); g.m.setEnabled(true); } draw(); },
    update(dt) { if (t < 0) return; t += dt; if (t >= LIFE) { t = -1; ink.m.setEnabled(false); red.m.setEnabled(false); return; }
      const c = scene.activeCamera.globalPosition; for (const g of [ink, red]) g.m.lookAt(g.m.position.scale(2).subtract(c)); if ((redraw += dt) >= STEP) { redraw = 0; draw(); } },
  };
}
