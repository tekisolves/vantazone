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
import { T, EXW, WATER, TH, groundCol, tileToM, CITY, WOODS, mountAt } from './land.js';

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
  const W = EXW + 1, CH = 32;   // chunk = 32 x 32 tiles (86 m)
  const mat = painterly(scene, 'land', null, { stroke: .14, ground: 1, real: .55, woods: WOODLIGHT }); mat.AddUniform('wTime', 'float', 0);   // (ground: 1 = layered detail noise, 0.8) mat.backFaceCulling = true;
  const mmat = mountainMaterial(scene), chunks = [];
  const tall = (cx, cy) => { let h = 0; for (let y = cy; y <= cy + CH; y += 2) for (let x = cx; x <= cx + CH; x += 2) h = Math.max(h, mountAt(x, y)); return h > 3; };
  for (let cy = 0; cy < EXW; cy += CH) for (let cx = 0; cx < EXW; cx += CH) {
    const mt = tall(cx, cy), step = tier.name === 'LOW' && !mt ? 2 : 1;   // (the mountains keep their detail on every phone: it's 4 squares)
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
    const m = new Mesh('land_' + cx + '_' + cy, scene); vd.applyToMesh(m); m.material = mt ? mmat : mat; if (mt) { m.applyFog = false; m.farSee = true; } m.receiveShadows = true; m.isPickable = true;
    m.freezeWorldMatrix(); chunks.push(m);
  }
  // the river: one plane at water height (the valley floor is below it, the banks above)
  const water = CreateGround('water', { width: 2400, height: 2400 }, scene);
  water.position.set(tileToM(EXW / 2), WATER, tileToM(EXW / 2));
  water.material = waterMaterial(scene); water.isPickable = false; water.freezeWorldMatrix();   // (explore/water.js)
  let t = 0; mat.onBindObservable.add(() => mat.getEffect()?.setFloat('wTime', t)); scene.onBeforeRenderObservable.add(() => { t += scene.getEngine().getDeltaTime() / 1000; });
  return { chunks, water };
}
