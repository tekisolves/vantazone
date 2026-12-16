// EXPLORE TERRAIN: the height field as square CHUNKS (so the camera only draws the ones in view) with painted ground
// colours baked into the vertices (no textures: cheap on phones). Step = vertices every N tiles: 1 on laptops, 2 on LOW.
// Plus the river: one water plane at the river height with a soft painted look.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { painterly } from '../style/painterly.js';
import { waterMaterial } from './water.js';
import { noise } from '../style/painterly.js';
import { T, EXW, X0, WATER, TILE_TH, groundCol, tileToM, CITY, WOODS, mountAt } from './land.js';

// 0.44 WOODLIGHT: the forest floor lives in shade, with coins of sunlight that came through the leaves. They drift a little, as if the
// crowns above were moving. (The same noise slid along the sun's direction, so the light falls the way the sun stands.)
const G = (a, b) => `vec2(${a.toFixed(3)},${b.toFixed(3)})`;
const WOODLIGHT = `{vec2 q=(w.xz/${T.toFixed(1)}-${G(WOODS.x, WOODS.y)})/${G(WOODS.rx, WOODS.ry)};float fk=smoothstep(1.02,.62,length(q)+(pNoise(w*.055)-.5)*.35);
 if(fk>.01){vec3 s=w*vec3(.42,0.,.42)+vec3(wTime*.05,0.,wTime*.03);float coin=smoothstep(.60,.74,pNoise(s)*.62+pNoise(s*2.7+4.)*.38);
  alb*=mix(1.,.62,fk);alb+=alb*vec3(1.9,1.65,.95)*coin*fk*pAmb.x*pAmb.x;}}`;
// 0.44 MOUNTAIN PAINT: carved planes (each face catches the light as one facet, softened), and its own air: the haze never hides it, it
// turns the far side blue and lets the snow stand out over it, the way painters push a mountain back
function mountainMaterial(scene) {
  const m = painterly(scene, 'mountain', null, { stroke: .10, real: .5, ink: 0 }); const c = { x: 0, y: 0, z: 0 };
  m.AddUniform('mHaze', 'vec3', null); m.AddUniform('mFog', 'vec3', null);
  m.Fragment_Before_Lights?.('vec3 fN=normalize(cross(dFdx(vPositionW),dFdy(vPositionW)));if(dot(fN,normalW)<0.)fN=-fN;normalW=normalize(mix(normalW,fN,.38));');
  m.Fragment_Before_FragColor('{float md=distance(vPositionW,vEyePosition.xyz);float a=smoothstep(mFog.x,mFog.y*2.6,md)*mix(.86,.42,smoothstep(6.,95.,vPositionW.y));color.rgb=mix(color.rgb,mHaze,a);}');
  m.onBindObservable.add(() => { const e = m.getEffect(), f = scene.fogColor; if (!e) return; e.setFloat3('mHaze', f.r, f.g, f.b); e.setFloat3('mFog', scene.fogStart * .6, scene.fogEnd, 0); });
  return m;
}

export function buildTerrain(scene, tier) {
  const CH = 32;   // chunk = 32 x 32 tiles (86 m)
  const mat = painterly(scene, 'land', null, { stroke: .14, ground: 1, real: .55, woods: WOODLIGHT }); mat.AddUniform('wTime', 'float', 0);   // (ground: 1 = layered detail noise, 0.8) mat.backFaceCulling = true;
  const mmat = mountainMaterial(scene), chunks = [];
  const tall = (cx, cy) => { let h = 0; for (let y = cy; y <= cy + CH; y += 2) for (let x = cx; x <= cx + CH; x += 2) h = Math.max(h, mountAt(x, y)); return h > 3; };
  // one chunk at a given grid step (1 = every tile corner)
  function chunk(cx, cy, step, name) {
    const n = CH / step + 1, pos = [], col = [], idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = Math.min(EXW, cx + i * step), y = Math.min(EXW, cy + j * step), h = TILE_TH(x, y);
      const hl = TILE_TH(x - 1, y), hr = TILE_TH(x + 1, y), hu = TILE_TH(x, y - 1), hd = TILE_TH(x, y + 1);
      const slope = Math.hypot(hr - hl, hd - hu) / 2;
      const inCity = x > CITY.x0 && x < CITY.x1 && y > CITY.y0 && y < CITY.y1;   // the town kit sits on the plateau: sink the ground under it
      pos.push(tileToM(x), h * T - (inCity ? .4 : 0), tileToM(y));
      // CAVITY light (0.8, free): hollows a touch darker, crests a touch lighter, so the land shows its shape even
      // where the sun is flat. (avg of the 4 neighbours minus this height = how much of a hollow this point sits in)
      const cav = Math.max(-1, Math.min(1, ((hl + hr + hu + hd) / 4 - h) * 1.6));
      const c = groundCol(x, y, h, slope), k = 1 - cav * .14 - Math.min(.12, slope * .1); col.push(c[0] * k, c[1] * k, c[2] * k, 1);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }   // (winding: front faces point up in Babylon's left-handed space)
    // SKIRT (0.46, for the LOD): a strip hanging down from every edge, so where a coarse chunk meets a fine one no crack of sky shows
    if (step > 1 || name.includes('_lod')) { const ring = []; for (let i = 0; i < n; i++) ring.push(i); for (let j = 1; j < n; j++) ring.push(j * n + n - 1); for (let i = n - 2; i >= 0; i--) ring.push((n - 1) * n + i); for (let j = n - 2; j > 0; j--) ring.push(j * n);
      const base = pos.length / 3; for (const v of ring) { pos.push(pos[v * 3], pos[v * 3 + 1] - 2.5 * step, pos[v * 3 + 2]); col.push(col[v * 4], col[v * 4 + 1], col[v * 4 + 2], 1); }
      for (let r = 0; r < ring.length; r++) { const a = ring[r], b2 = ring[(r + 1) % ring.length], c = base + r, d = base + (r + 1) % ring.length; idx.push(a, c, b2, b2, c, d, a, b2, c, b2, d, c); } }   // (both sides: it can't be seen from behind)
    const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.colors = col;
    const nor = []; VertexData.ComputeNormals(pos, idx, nor); vd.normals = nor;
    const m = new Mesh(name, scene); vd.applyToMesh(m); return m;
  }
  // 0.46 LEVELS OF DETAIL (Babylon's mesh LOD, chosen by distance each frame): the high range is now three times the size, so a
  // chunk far away is drawn with a quarter (and further, a sixteenth) of its triangles. The silhouette against the sky barely
  // changes at that distance; the phone's triangle budget does. Near the hero every chunk keeps its full detail.
  const phone = tier.name === 'LOW', LOD = phone ? [[95, 2], [190, 4]] : tier.name === 'MID' ? [[150, 2], [300, 4]] : [[220, 2], [420, 4]];
  for (let cy = X0; cy < EXW; cy += CH) for (let cx = X0; cx < EXW; cx += CH) {
    const mt = tall(cx, cy), step = phone && !mt ? 2 : 1;   // (the mountains keep their detail up close on every phone)
    const m = chunk(cx, cy, step, 'land_' + cx + '_' + cy); m.material = mt ? mmat : mat; if (mt) { m.applyFog = false; m.farSee = true; } m.receiveShadows = true; m.isPickable = true;
    m.freezeWorldMatrix(); chunks.push(m);
    for (const [dist, st] of LOD) if (st > step) { const l = chunk(cx, cy, st, m.name + '_lod' + st); l.material = m.material; l.applyFog = m.applyFog; l.farSee = m.farSee; l.isPickable = false; l.receiveShadows = true; l.freezeWorldMatrix(); m.addLODLevel(dist, l); }
  }
  // the river: one plane at water height (the valley floor is below it, the banks above)
  const water = CreateGround('water', { width: 2400, height: 2400 }, scene);
  water.position.set(tileToM((EXW + X0) / 2), WATER, tileToM((EXW + X0) / 2));
  water.material = waterMaterial(scene); water.isPickable = false; water.freezeWorldMatrix();   // (explore/water.js)
  let t = 0; mat.onBindObservable.add(() => mat.getEffect()?.setFloat('wTime', t)); scene.onBeforeRenderObservable.add(() => { t += scene.getEngine().getDeltaTime() / 1000; });
  return { chunks, water };
}
