// EXPLORE TERRAIN: the height field as square CHUNKS (so the camera only draws the ones in view) with painted ground
// colours baked into the vertices (no textures: cheap on phones). Step = vertices every N tiles: 1 on laptops, 2 on LOW.
// Plus the river: one water plane at the river height with a soft painted look.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { painterly } from '../style/painterly.js';
import { T, EXW, WATER, TH, groundCol, tileToM, CITY } from './land.js';

export function buildTerrain(scene, tier) {
  const W = EXW + 1, step = tier.name === 'LOW' ? 2 : 1, CH = 32;   // chunk = 32 x 32 tiles (86 m)
  const mat = painterly(scene, 'land', null, { stroke: .14, ground: 1, real: .55 });   // (ground: 1 = layered detail noise, 0.8) mat.backFaceCulling = true;
  const chunks = [];
  for (let cy = 0; cy < EXW; cy += CH) for (let cx = 0; cx < EXW; cx += CH) {
    const n = CH / step + 1, pos = [], col = [], idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = Math.min(EXW, cx + i * step), y = Math.min(EXW, cy + j * step), h = TH[y * W + x];
      const hl = TH[y * W + Math.max(0, x - 1)], hr = TH[y * W + Math.min(EXW, x + 1)], hu = TH[Math.max(0, y - 1) * W + x], hd = TH[Math.min(EXW, y + 1) * W + x];
      const slope = Math.hypot(hr - hl, hd - hu) / 2;
      const inCity = x > CITY.x0 && x < CITY.x1 && y > CITY.y0 && y < CITY.y1;   // the town kit sits on the plateau: sink the ground under it
      pos.push(tileToM(x), h * T - (inCity ? .4 : 0), tileToM(y));
      // CAVITY light (0.8, free): hollows a touch darker, crests a touch lighter, so the land shows its shape even
      // where the sun is flat. (avg of the 4 neighbours minus this height = how much of a hollow this point sits in)
      const cav = Math.max(-1, Math.min(1, ((hl + hr + hu + hd) / 4 - h) * 1.6));
      const c = groundCol(x, y, h, slope), k = 1 - cav * .14 - Math.min(.12, slope * .1); col.push(c[0] * k, c[1] * k, c[2] * k, 1);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }   // (winding: front faces point up in Babylon's left-handed space) }
    const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.colors = col;
    const nor = []; VertexData.ComputeNormals(pos, idx, nor); vd.normals = nor;
    const m = new Mesh('land_' + cx + '_' + cy, scene); vd.applyToMesh(m); m.material = mat; m.receiveShadows = true; m.isPickable = true;
    m.freezeWorldMatrix(); chunks.push(m);
  }
  // the river: one plane at water height (the valley floor is below it, the banks above)
  const water = CreateGround('water', { width: tileToM(EXW + 40), height: tileToM(EXW + 40) }, scene);
  water.position.set(tileToM(EXW / 2), WATER, tileToM(EXW / 2));
  const wm = new StandardMaterial('water', scene); wm.diffuseColor = new Color3(.22, .40, .48); wm.specularColor = new Color3(.5, .55, .6); wm.specularPower = 48;
  wm.alpha = tier.name === 'LOW' ? 1 : .82;   // (0.9.0: LOW draws the water solid: no blending over the riverbed, cheaper on phones; the sky reflection still sells it) wm.emissiveColor = new Color3(.05, .09, .12); water.material = wm; water.isPickable = false; water.freezeWorldMatrix();
  return { chunks, water };
}
