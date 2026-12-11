// THE STREET (first slice): one road arm of the 2.11 map, in the new style. Real metres.
// Road 10 m, raised sidewalks with kerbs, buildings lining both sides, street furniture, and the map's cover:
// a stalled bus island in the middle of the road and crate stacks offset lane by lane (no long open sightline).
// Returns the light, the shadow generator and the COLLIDERS (boxes in x/z with a top height) used by movement.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { painterly } from '../style/painterly.js';

const hex = h => Color3.FromHexString(h);
export const STREET = { half: 5, walk: 10, len: 120 };          // road half-width, sidewalk outer edge, length (m)

export async function buildStreet(scene, tier, assets) {
  const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
  sky.diffuse = hex('#b9cdf0'); sky.groundColor = hex('#5e4c3e'); sky.intensity = .5;
  const sun = new DirectionalLight('sun', new Vector3(.6, -.75, .3), scene);
  sun.position = new Vector3(-30, 45, -15); sun.diffuse = hex('#ffd9a8'); sun.intensity = 1.25;
  const sg = tier.shadows ? new ShadowGenerator(tier.name === 'HIGH' ? 2048 : 1024, sun) : null;
  if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .0015; sg.normalBias = .02; }
  const cast = m => sg && sg.addShadowCaster(m);
  const cols = [];                                                // colliders: {x0,x1,z0,z1,top}
  const solid = (m, pad = 0) => { m.computeWorldMatrix(true); m.refreshBoundingInfo?.(); const b = m.getBoundingInfo().boundingBox;
    cols.push({ x0: b.minimumWorld.x - pad, x1: b.maximumWorld.x + pad, z0: b.minimumWorld.z - pad, z1: b.maximumWorld.z + pad, top: b.maximumWorld.y }); };
  const box = (name, w, h, d, x, y, z, col, o = {}) => { const b = CreateBox(name, { width: w, height: h, depth: d }, scene);
    b.position.set(x, y + h / 2, z); b.material = o.mat || painterly(scene, name, hex(col), o); b.receiveShadows = true; if (o.cast !== false) cast(b); return b; };

  // ground
  const L = STREET.len;
  const road = CreateGround('road', { width: STREET.half * 2, height: L }, scene); road.material = painterly(scene, 'asphalt', hex('#3f4045'), { stroke: .3 }); road.receiveShadows = true;
  const base = CreateGround('base', { width: 240, height: 240 }, scene); base.position.y = -.02; base.material = painterly(scene, 'yard', hex('#7d776c')); base.receiveShadows = true;
  for (const s of [-1, 1]) {
    box('pave', 5, .15, L, s * 7.5, 0, 0, '#9c9486', { cast: false });
    box('kerb', .25, .17, L, s * 5.1, 0, 0, '#b9b3a6', { cast: false });
  }
  const line = CreateBox('line', { width: .15, height: .01, depth: 2.5 }, scene); line.material = painterly(scene, 'paint', hex('#d8d2c2'));
  for (let z = -55; z < 55; z += 5) if (Math.abs(z - 4) > 8) { const l = line.createInstance('l'); l.position.set(0, .006, z); }

  // COVER (from the 2.11 map plan): the stalled bus island + offset crate stacks + a low concrete barrier
  const bus = box('bus', 2.6, 3.1, 10, .4, 0, 4, '#c8a34a'); solid(bus);
  box('busWin', 2.64, .9, 8.6, .4, 1.6, 4.2, '#2a3340', { cast: false });                 // window band
  for (const [x, z] of [[-3.6, -14], [3.8, 22], [-3.4, 30]]) { const c = box('crate', 1.4, 1.4, 1.4, x, 0, z, '#8a6a44'); solid(c); }
  { const c = box('crate', 1.2, 1.2, 1.2, -3.6, 1.4, -14, '#7a5c3a'); }
  { const w = box('barrier', 3.2, 1.05, .6, 2.6, 0, -24, '#a69d90'); solid(w); }

  // the city kit: each piece measured, then placed as cheap instances scaled to real metres
  const kit = await LoadAssetContainerAsync(assets + 'world.glb', scene); kit.addAllToScene();
  const SIZE = { bld_m: 15, bld_s: 9, lamp: 5, planter: .7, bollard: .9, tree3: 7 }, src = {};
  for (const m of kit.meshes) {
    if (!SIZE[m.name]) { if (m.getTotalVertices && m.getTotalVertices()) m.setEnabled(false); continue; }
    const P = m.getVerticesData(VertexBuffer.PositionKind); let lo = 1e9, hi = -1e9;
    for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
    if (m.name.startsWith('tree')) {                               // leaves are stored white: paint them green
      const C = m.getVerticesData(VertexBuffer.ColorKind);
      if (C) { for (let v = 0; v < C.length; v += 4) if (C[v] > .7 && C[v + 1] > .7) { const k = C[v + 1]; C[v] = .30 * k; C[v + 1] = .47 * k; C[v + 2] = .22 * k; } m.setVerticesData(VertexBuffer.ColorKind, C, false, 4); }
    }
    m.material = painterly(scene, 'kit_' + m.name, null, { stroke: .14 }); m.receiveShadows = true; m.isVisible = false; m.isPickable = false;
    src[m.name] = { m, s: SIZE[m.name] / (hi - lo), lo };
  }
  const put = (name, x, z, ry = 0, out = true) => { const k = src[name]; if (!k) return null; const i = k.m.createInstance(name);
    i.scaling.setAll(k.s); i.position.set(x, -k.lo * k.s, z); i.rotation.y = ry; i.isPickable = true; if (out) cast(i); return i; };
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const b = put((i + (s > 0 ? 1 : 0)) % 2 ? 'bld_s' : 'bld_m', s * 10.6, -54 + i * 18, s > 0 ? -Math.PI / 2 : Math.PI / 2); if (b) solid(b);
  }
  for (let z = -48; z < 50; z += 12) for (const s of [-1, 1]) {
    const lp = put('lamp', s * 5.6, z, s > 0 ? Math.PI : 0); if (lp) cols.push({ x0: s * 5.6 - .15, x1: s * 5.6 + .15, z0: z - .15, z1: z + .15, top: 5 });
    const t = put('tree3', s * 8.4, z + 6); if (t) cols.push({ x0: s * 8.4 - .3, x1: s * 8.4 + .3, z0: z + 5.7, z1: z + 6.3, top: 7 });
    put('planter', s * 9.2, z + 2.5, 0, false);
  }
  // the ends of the street are closed (the rest of the map comes in step 4)
  for (const z of [-L / 2, L / 2]) { const w = box('end', 22, 3, 1, 0, 0, z, '#8a8378'); solid(w); }

  // ground height: sidewalks + kerbs are a 15 cm step, everything else is 0 (boxes you can stand on are in cols)
  const groundAt = (x, z) => Math.abs(x) > STREET.half && Math.abs(x) < STREET.walk && Math.abs(z) < L / 2 ? .15 : 0;
  return { sun, sg, cols, groundAt, cast };
}
