// EXPLORE TERRAIN: the height field as square CHUNKS (so the camera only draws the ones in view) with painted ground
// colours baked into the vertices (no textures: cheap on phones). Step = vertices every N tiles: 1 on laptops, 2 on LOW.
// Plus the river: one water plane at the river height with a soft painted look.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { painterly, stone } from '../style/painterly.js';
import { waterMaterial } from './water.js';
import { noise } from '../style/painterly.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { T, EXW, X0, SPAN, WATER, TILE_TH, groundCol, tileToM, CITY, WOODS, FARM, RIVER, mountAt, roadD, polyD, rectD, inRect, trailAt } from './land.js';

// 0.44 WOODLIGHT: the forest floor lives in shade, with coins of sunlight that came through the leaves. They drift a little, as if the
// crowns above were moving. (The same noise slid along the sun's direction, so the light falls the way the sun stands.)
const G = (a, b) => `vec2(${a.toFixed(3)},${b.toFixed(3)})`;
const WOODLIGHT = `{vec2 q=(w.xz/${T.toFixed(1)}-${G(WOODS.x, WOODS.y)})/${G(WOODS.rx, WOODS.ry)};float fk=smoothstep(1.02,.62,length(q)+(pNoise(w*.055)-.5)*.35);
 if(fk>.01){vec3 s=w*vec3(.42,0.,.42)+vec3(wTime*.05,0.,wTime*.03);float coin=smoothstep(.60,.74,pNoise(s)*.62+pNoise(s*2.7+4.)*.38);
  alb*=mix(1.,.62,fk);alb+=alb*vec3(1.9,1.65,.95)*coin*fk*pAmb.x*pAmb.x;}}`;
// 0.115 THE PATHS. The ground's colours sit on its corners, 3 to 5 metres apart, so a road used to fade out in a grey blur. Here is a small map
// of DISTANCES (one pixel per tile): how far this spot is from a road (r), from the river (g), and whether plain grass grows around it (b).
// A distance stays exact between two pixels, so the shader can draw the edge of the path as sharp as it likes, anywhere (the trick game
// fonts use to stay crisp at any size). The edge is worn and wobbly, grass creeps in, feet have beaten a pale line down the middle, and pebbles lie about
const RD = 6, WD = 12;   // the furthest distances the map can hold (tiles)
function groundMap(scene) { const W = SPAN + 1, d = new Uint8Array(W * W * 4), b = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = i + X0, y = j + X0, o = (j * W + i) * 4, rd = roadD(x, y), wd = polyD(x, y, RIVER);
    d[o] = b(rd / RD); d[o + 1] = b(wd / WD); d[o + 2] = b(Math.min(1, Math.max(0, rectD(x, y, CITY) / 3)) * (inRect(x, y, FARM, 0) ? 0 : 1) * Math.min(1, Math.max(0, (wd - 5.5) / 2)) * (TILE_TH(x, y) > .4 ? 1 : 0)); d[o + 3] = 255; }
  const t = RawTexture.CreateRGBATexture(d, W, W, scene, false, false, 2); t.wrapU = t.wrapV = 0; return t; }
// 0.120 how high the land stands over the water, one pixel per tile, -3 m to +3 m (water.js: shallows, foam, waves)
function depthMap(scene) { const W = SPAN + 1, d = new Uint8Array(W * W * 4); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4, h = TILE_TH(i + X0, j + X0) * T - WATER; d[o] = d[o + 1] = d[o + 2] = Math.max(0, Math.min(255, Math.round((h / 6 + .5) * 255))); d[o + 3] = 255; }
  const t = RawTexture.CreateRGBATexture(d, W, W, scene, false, false, 2); t.wrapU = t.wrapV = 0; return { tex: t, x: (X0 - .5) * T, z: (X0 - .5) * T, size: W * T }; }
const PATHS = `{vec4 gm=texture2D(gMap,(w.xz/${T.toFixed(1)}+${(.5 - X0).toFixed(1)})/${(SPAN + 1).toFixed(1)});float px=.02+pD*pPx*.8;
 float rd=gm.r*${RD.toFixed(1)}+(da.y-.5)*.62+(db1.y-.5)*.30;                                      // tiles to the middle of the road, with a hand's wobble
 float on=1.-smoothstep(1.22-px,1.22+px,rd),lip=(1.-smoothstep(1.40-px,1.40+px,rd))*(1.-on),near=1.-smoothstep(2.2,3.6,gm.r*${RD.toFixed(1)});
 vec3 turf=vec3(.33,.45,.31)*(.74+.55*macro)*(1.+.12*big)*(1.+.10*dab);
 alb=mix(alb,turf,near*gm.b*(1.-on));                                                              // the grey blur beside the road goes back to grass
 float beat=1.-smoothstep(.10,.78,abs(rd-.05)),rut=smoothstep(.16,.02,abs(abs(rd)-.52));
 vec3 path=mix(vec3(.45,.42,.34),vec3(.64,.60,.47),beat*.75+.18*big)*(1.+.07*dab);path*=1.-.13*rut*(1.-.6*db1.y);
 path=mix(path,turf*1.05,smoothstep(.60,.66,da.x+.22*rd-.10)*.8*step(.55,rd));                     // tufts creeping in from the side
 float isr=smoothstep(.02,.12,gm.b);alb=mix(alb,path,on*isr);alb*=mix(1.,.78,lip*isr);             // the dark lip where the turf ends, one pen stroke
 // pebbles: pale stones with a dark foot, on the path and along its edge, only near you
 float pk=pFade(9.,pD);if(pk>.02&&rd<2.1){vec2 pb=pNoise2(w.xz*7.5),pc=pNoise2(w.xz*7.5+vec2(.32,.32));float th=.875+.09*smoothstep(.4,2.,rd);
  alb*=1.-.40*smoothstep(th,th+.03,pc.x)*pk;alb=mix(alb,vec3(.74,.73,.70),smoothstep(th,th+.03,pb.x)*pk*.9);}}`;
// 0.44 MOUNTAIN PAINT: carved planes (each face catches the light as one facet, softened), and its own air: the haze never hides it, it
// turns the far side blue and lets the snow stand out over it, the way painters push a mountain back
// 0.118 its paint: stone where the ground is grey (big planes and cracks from afar, small ones under your hands), brush dabs where it is green, bare snow above
const MOUNTAIN = `{float hi=max(alb.r,max(alb.g,alb.b)),lo=min(alb.r,min(alb.g,alb.b)),grn=smoothstep(.03,.10,alb.g-alb.r),snw=smoothstep(.74,.88,lo);vec2 gd=pNoise2(vPositionW.xz*.42);
 alb*=1.+.13*grn*(smoothstep(.55,.60,gd.x)-smoothstep(.45,.40,gd.x));}
${stone(.17, '(1.-smoothstep(.02,.09,alb.g-alb.r))*(1.-smoothstep(.70,.86,min(alb.r,alb.b)))*.95', .5)}${stone(.95, '(1.-smoothstep(.02,.09,alb.g-alb.r))*(1.-smoothstep(.70,.86,min(alb.r,alb.b)))*(1.-smoothstep(12.,42.,pD))*.8', 0)}
{vec3 w=vPositionW;vec4 g0=texture2D(gMap,(w.xz/${T.toFixed(1)}+${(.5 - X0).toFixed(1)})/${(SPAN + 1).toFixed(1)});if(g0.r<.62){                                      // the road up the hill is the same painted path (PATHS)
 float macro=pNoise(w*vec3(.035,0.,.035))*.6+pNoise(w*vec3(.11,0.,.11))*.4;vec2 da=pNoise2(w.xz*.42),db1=pNoise2(w.xz*1.9+da*1.3);float big=smoothstep(.54,.58,da.x)-smoothstep(.46,.42,da.x),dab=(smoothstep(.58,.66,db1.x)-smoothstep(.40,.32,db1.x))*pFade(1.9,pD);
 ${PATHS}}}`;
function mountainMaterial(scene, gmap) {
  const m = painterly(scene, 'mountain', null, { stroke: .10, real: .5, ink: 0, shade: true, rock: MOUNTAIN }); const c = { x: 0, y: 0, z: 0 };
  m.AddUniform('gMap', 'sampler2D', gmap); m.AddUniform('mHaze', 'vec3', null); m.AddUniform('mFog', 'vec3', null);
  m.Fragment_Before_Lights?.('vec3 fN=normalize(cross(dFdx(vPositionW),dFdy(vPositionW)));if(dot(fN,normalW)<0.)fN=-fN;normalW=normalize(mix(normalW,fN,.38));');
  m.Fragment_Before_FragColor('{float md=distance(vPositionW,vEyePosition.xyz);float a=smoothstep(mFog.x,mFog.y*2.6,md)*mix(.86,.42,smoothstep(6.,95.,vPositionW.y));color.rgb=mix(color.rgb,mHaze,a);}');
  m.onBindObservable.add(() => { const e = m.getEffect(), f = scene.fogColor; if (!e) return; e.setFloat3('mHaze', f.r, f.g, f.b); e.setFloat3('mFog', scene.fogStart * .6, scene.fogEnd, 0); });
  return m;
}

export function buildTerrain(scene, tier) {
  const CH = 32;   // chunk = 32 x 32 tiles (86 m)
  const mat = painterly(scene, 'land', null, { stroke: .14, ground: 1, real: .55, shade: true, woods: PATHS + WOODLIGHT }); mat.AddUniform('wTime', 'float', 0);   // (ground: 1 = layered detail noise, 0.8) mat.backFaceCulling = true;
  const gmap = groundMap(scene); mat.AddUniform('gMap', 'sampler2D', gmap);
  const mmat = mountainMaterial(scene, gmap), chunks = [];
  // 0.88 the same two materials with round windows in them, for the pieces of ground that have a crater (explore/scars.js)
  const holes = Array.from({ length: 8 }, () => new Vector4(0, 0, -1, 0)), cutter = m => { for (let i = 0; i < 8; i++) m.AddUniform('hole' + i, 'vec4', holes[i]);
    m.Fragment_MainBegin(Array.from({ length: 8 }, (_, i) => `{vec2 hd=vPositionW.xz-hole${i}.xy;if(hole${i}.z>0.&&dot(hd,hd)<hole${i}.z*hole${i}.z)discard;}`).join('')); return m; };
  const cmat = cutter(painterly(scene, 'landCut', null, { stroke: .14, ground: 1, real: .55, shade: true, woods: PATHS + WOODLIGHT })), cmmat = cutter(mountainMaterial(scene, gmap)); cmat.AddUniform('wTime', 'float', 0); cmat.AddUniform('gMap', 'sampler2D', gmap);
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
  const byKey = new Map();
  const phone = tier.name === 'LOW', LOD = phone ? [[95, 2], [190, 4]] : tier.name === 'MID' ? [[150, 2], [300, 4]] : [[220, 2], [420, 4]];
  for (let cy = X0; cy < EXW; cy += CH) for (let cx = X0; cx < EXW; cx += CH) {
    const mt = tall(cx, cy), step = phone && !mt ? 2 : 1;   // (the mountains keep their detail up close on every phone)
    const m = chunk(cx, cy, step, 'land_' + cx + '_' + cy); m.material = mt ? mmat : mat; if (mt) { m.applyFog = false; m.farSee = true; } m.receiveShadows = true; m.isPickable = true;
    m.freezeWorldMatrix(); chunks.push(m); const ent = { cx, cy, step, mt, ms: [m] }; byKey.set(cx + '_' + cy, ent);
    for (const [dist, st] of LOD) if (st > step) { const l = chunk(cx, cy, st, m.name + '_lod' + st); l.material = m.material; l.applyFog = m.applyFog; l.farSee = m.farSee; l.isPickable = false; l.receiveShadows = true; l.freezeWorldMatrix(); ent.ms.push(l); m.addLODLevel(dist, l); }
  }
  // the river and the sea: one plane at water height (the valley floor is below it, the banks above). 0.124 it ends at the island's rim and runs over the side (watchBases.js)
  const water = CreateGround('water', { width: SPAN * T, height: SPAN * T }, scene);
  water.position.set(tileToM((EXW + X0) / 2), WATER, tileToM((EXW + X0) / 2));
  water.material = waterMaterial(scene, depthMap(scene)); water.isPickable = false; water.freezeWorldMatrix();   // (explore/water.js)
  let t = 0; for (const m of [mat, cmat]) m.onBindObservable.add(() => m.getEffect()?.setFloat('wTime', t)); scene.onBeforeRenderObservable.add(() => { t += scene.getEngine().getDeltaTime() / 1000; });
  // the ground exactly as it is drawn here: height (m) and colour, on the same triangles
  const colAt = (x, y) => { const h = TILE_TH(x, y), hl = TILE_TH(x - 1, y), hr = TILE_TH(x + 1, y), hu = TILE_TH(x, y - 1), hd = TILE_TH(x, y + 1), slope = Math.hypot(hr - hl, hd - hu) / 2, cav = Math.max(-1, Math.min(1, ((hl + hr + hu + hd) / 4 - h) * 1.6)), c = groundCol(x, y, h, slope), k = 1 - cav * .14 - Math.min(.12, slope * .1); return [h * T, c[0] * k, c[1] * k, c[2] * k]; };
  const where = (xm, zm) => { const x = xm / T, y = zm / T, cx = X0 + Math.floor((x - X0) / CH) * CH, cy = X0 + Math.floor((y - X0) / CH) * CH; return { x, y, ch: byKey.get(cx + '_' + cy) }; };
  function drawn(xm, zm) { const { x, y, ch } = where(xm, zm), st = ch?.step ?? 1, i = Math.floor((x - X0) / st) * st + X0, j = Math.floor((y - X0) / st) * st + X0, fx = (x - i) / st, fy = (y - j) / st, b = colAt(i + st, j), c = colAt(i, j + st), a = fx + fy <= 1 ? colAt(i, j) : colAt(i + st, j + st);
    const v = q => fx + fy <= 1 ? a[q] + (b[q] - a[q]) * fx + (c[q] - a[q]) * fy : a[q] + (c[q] - a[q]) * (1 - fx) + (b[q] - a[q]) * (1 - fy); return { h: v(0), c: [v(1), v(2), v(3)] }; }
  function cut(list) { holes.forEach((h, i) => list[i] ? h.copyFrom(list[i]) : h.set(0, 0, -1, 0));
    for (const e of byKey.values()) { const x0 = e.cx * T, z0 = e.cy * T, x1 = x0 + CH * T, z1 = z0 + CH * T, on = list.some(h => h.x + h.z > x0 && h.x - h.z < x1 && h.y + h.z > z0 && h.y - h.z < z1); if (on === !!e.cut) continue; e.cut = on; for (const m of e.ms) m.material = on ? (e.mt ? cmmat : cmat) : e.mt ? mmat : mat; } }
  // compiled while loading, not at the first explosion
  const warm = m => { for (const q of [cmat, cmmat, mat]) scene.executeWhenReady(() => q.forceCompilationAsync(m).catch(() => {})); };
  return { chunks, water, mat, mmat, drawn, cut, warm };
}
