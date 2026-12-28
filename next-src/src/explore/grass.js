// GRASS (0.8 graphics pass): a field of real blades around you, the single biggest fix for "the ground looks flat".
// How it stays cheap (the standard trick in Ghost of Tsushima, Fortnite and most open-world games, scaled down):
//  - ONE small clump mesh (7 tapered blades = 7 triangles) drawn thousands of times as THIN INSTANCES: one draw call
//  - only around you (HIGH 30 m, MID 22 m, LOW 14 m), re-laid when you've moved 6 m; blades shrink to nothing at the edge
//    of the circle, so there is no visible ring
//  - each clump takes the ground colour under it (same rules as the terrain paint), so grass and ground are one surface
//  - WIND is done on the GPU: the tip of each blade sways with a travelling gust wave; the base stays put
//  - none on roads, water, the town, the farm or solar fields, steep rock or snow
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { painterly } from '../style/painterly.js';
import { WIND } from '../world/wind.js';
import { CAPS } from '../style/caps.js';
import { T, EXW, X0, heightM, groundCol, roadD, polyD, RIVER, CITY, rectD, inRect, FARM, SOLAR, TILE_TH, SCARS, vnoise } from './land.js';

function clump(fat = 1) {   // 7 blades in a loose tuft, base darker, tips lighter (vertex colour)
  const pos = [], col = [], idx = [], nor = [];
  for (let b = 0; b < 7; b++) {
    const a = b * 2.4 + .3, r = .04 + (b % 3) * .05, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .2 + ((b * 37) % 11) / 11 * .22, w = .032 * fat;
    const lean = .08 + (b % 2) * .06, tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    const o = pos.length / 3;
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, tx, h, tz);
    col.push(.72, .74, .74, 1, .72, .74, .74, 1, 1.0, 1.0, .96, 1);   // (0.17: tips a touch less bright: they read lime-yellow)
    for (let k = 0; k < 3; k++) nor.push(0, 1, 0);   // (normals point up: blades light like the ground they grow from)
    idx.push(o, o + 1, o + 2);
  }
  const vd = new VertexData(); vd.positions = pos; vd.colors = col; vd.indices = idx; vd.normals = nor; return vd;
}
// can grass grow here? (tile units; same rules the first build used)
function grassy(x, y) {
  if (x < X0 + 2 || y < X0 + 2 || x > EXW - 2 || y > EXW - 2) return 0;
  for (const s of SCARS) if (Math.hypot(x * T - s.x, y * T - s.z) < s.r * 1.3) return 0;   // (0.88 bare earth where the ground broke)
  const h = TILE_TH(Math.round(x), Math.round(y));
  if (h < -.15 || h > 8.5 || roadD(x, y) < 1.7 || polyD(x, y, RIVER) < 4.2 || rectD(x, y, CITY) < 1.5 || inRect(x, y, FARM, 1) || inRect(x, y, SOLAR, 1)) return 0;
  const s = Math.abs(TILE_TH(Math.round(x) + 1, Math.round(y)) - h) + Math.abs(TILE_TH(Math.round(x), Math.round(y) + 1) - h);
  return s > .8 ? 0 : 1;
}

export function buildGrass(scene, tier) {
  const R = tier.name === 'HIGH' ? 30 : tier.name === 'MID' ? 22 : 14, SP = tier.name === 'HIGH' ? .55 : tier.name === 'MID' ? .68 : .80;   // radius, spacing (m)
  const mesh = new Mesh('grass', scene); clump(tier.name === 'LOW' ? 1.45 : 1).applyToMesh(mesh);   // (0.115 phones: twice the tufts, with broader blades)
  const mat = painterly(scene, 'grass', null, { stroke: .1, real: .55, ink: 0, shade: true }); mat.backFaceCulling = false;
  // wind: the higher up the blade (position.y), the more it moves; a slow gust band rolls across the field
  mat.AddUniform('gTime', 'float', 0); const gW = new Vector3(1, .5, 0); mat.AddUniform('gWind', 'vec3', gW);   // (0.50 xz: wind direction, y: how hard: world/wind.js)
  const gP = new Vector3(0, -999, 0); mat.AddUniform('gPlayer', 'vec3', gP);   // 0.18: grass parts around you as you move through it
  mat.Vertex_After_WorldPosComputed(`
    float gh=clamp(position.y*2.4,0.,1.);
    float gust=pow(.5+.5*sin(dot(worldPos.xz,gWind.xz)*.23-gTime*1.3),3.)*(.5+.6*gWind.y);   // (0.50 the island's one wind: the waves roll downwind)
    worldPos.xz+=gWind.xz*gust*.13*gh+vec2(sin(gTime*2.1+worldPos.x*.7+worldPos.z*.4)*.05,cos(gTime*1.7+worldPos.z*.6)*.04)*gh;
    vec2 gd=worldPos.xz-gPlayer.xz; float gl=length(gd)+.001, gk=(1.-smoothstep(.35,1.6,gl))*gh*step(abs(worldPos.y-gPlayer.y),2.);
    worldPos.xz+=gd/gl*gk*.38; worldPos.y-=gk*.14;`);
  mat.onBindObservable.add(() => { mat.getEffect()?.setFloat('gTime', WIND.t); gW.set(WIND.dir.x, WIND.k, WIND.dir.z); });
  mesh.material = mat; mesh.isPickable = false; mesh.receiveShadows = true; mesh.alwaysSelectAsActiveMesh = true;
  mesh.hasVertexAlpha = false;

  const max = Math.ceil(Math.PI * R * R / (SP * SP)) + 64;
  let mats = new Float32Array(max * 16), cols = new Float32Array(max * 4);
  mesh.thinInstanceSetBuffer('matrix', mats, 16, false); mesh.thinInstanceSetBuffer('color', cols, 4, false);
  const m = new Matrix(), q = new Quaternion(), sc = new Vector3(), tr = new Vector3();
  const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) ^ 1274126177; h = (h ^ (h >>> 13)) * 1103515245; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  let cx = 1e9, cz = 1e9;
  // 0.115 what grows in a cell never changes (until the ground breaks), so it is worked out once: walking on only has to think about the new cells
  const known = new Map(), cell = (i, j, tx, ty) => { const k = i * 65536 + j; let c = known.get(k); if (c !== undefined) return c;
    if (known.size > 9000) known.clear(); if (!grassy(tx, ty)) c = null; else { const p = vnoise(tx / 1.7 + 9, ty / 1.7), g = groundCol(tx, ty, TILE_TH(Math.round(tx), Math.round(ty)), 0); c = [heightM(tx * T, ty * T), g[0], g[1], g[2], .62 + p * .95]; }   // (last: how lush this spot is, so grass stands in drifts, tall here, short there)
    known.set(k, c); return c; };
  function lay(px, pz) {   // every cell of a world-aligned grid within R of you (fixed per cell, so grass doesn't shuffle as you walk)
    cx = px; cz = pz; let n = 0;
    const i0 = Math.floor((px - R) / SP), i1 = Math.ceil((px + R) / SP), j0 = Math.floor((pz - R) / SP), j1 = Math.ceil((pz + R) / SP);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const r1 = hash(i, j), r2 = hash(j, i + 7), x = (i + r1) * SP, z = (j + r2) * SP, d = Math.hypot(x - px, z - pz);
      if (d > R) continue;
      const tx = x / T, ty = z / T, C = cell(i, j, tx, ty); if (!C) continue;
      if (hash(i + 3, j - 5) < (CAPS.shed ? .45 : .08)) continue;                 // little gaps: grass is never a carpet (0.50: a hot, slow phone: far fewer)
      const edge = Math.min(1, (R - d) / (R * .3));                                // shrink toward the edge of the circle
      const s = (.75 + hash(i - 9, j + 2) * .7) * edge * C[4];
      Quaternion.FromEulerAnglesToRef(0, r1 * 6.28, 0, q); sc.set(s, s * (.8 + r2 * .5), s); tr.set(x, C[0] - .03, z);
      Matrix.ComposeToRef(sc, q, tr, m); m.copyToArray(mats, n * 16);
      const v = .9 + hash(i, j + 11) * .22;
      cols[n * 4] = C[1] * v; cols[n * 4 + 1] = C[2] * v * 1.04; cols[n * 4 + 2] = C[3] * v; cols[n * 4 + 3] = 1;
      if (++n >= max) break;
    }
    mesh.thinInstanceBufferUpdated('matrix'); mesh.thinInstanceBufferUpdated('color'); mesh.thinInstanceCount = n;
    mesh.setEnabled(n > 0);   // (no grass here, e.g. snow or town: switch the mesh off; with 0 instances Babylon built a shader without the instance-colour input and it failed)
  }
  return {
    mesh, again() { cx = 1e9; known.clear(); },   // (0.88 the ground changed: lay it afresh)
    get count() { return mesh.thinInstanceCount; },
    // (0.85 high up the tufts are a pixel each: not drawn, not laid. Flying low and fast they are laid less often)
    update(pos, fl) { gP.copyFrom(pos); if (fl?.on && fl.alt > 32) { if (mesh.isEnabled()) mesh.setEnabled(false); cx = 1e9; return; } if (Math.hypot(pos.x - cx, pos.z - cz) > (fl?.on ? 6 + Math.min(8, fl.v * .14) : 6)) lay(pos.x, pos.z); },
  };
}
