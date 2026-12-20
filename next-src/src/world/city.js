// THE STREET, real assets (0.5): built from Quaternius' Downtown City MegaKit (CC0), packed by tools/build_city.sh into
// public/city.glb: textured road slices with kerbs and markings, sidewalks, three real buildings (brick, trim, metal,
// windows with fake interiors), props. Everything is placed as INSTANCES (one draw per material for all copies).
// Same plan as the slice: a 4-lane road (12 m) along z, 6 m sidewalks, buildings lining both sides, the bus island
// and crate cover in the road. Returns the light, shadows and colliders, like street.js did.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import '@babylonjs/core/Materials/Textures/Loaders/envTextureLoader';
import { painterly } from '../style/painterly.js';
import { paintKit } from '../style/paintkit.js';

const hex = h => Color3.FromHexString(h);
export const CITY = { road: 6, walk: 12, len: 108 };            // road half-width, building line, street length (m)

export async function buildCity(scene, tier, base) {
  const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
  sky.diffuse = hex('#d4e0f5'); sky.groundColor = hex('#8a7663'); sky.intensity = 1.6;   // (PBR materials get their ambient from this sky fill)
  const sun = new DirectionalLight('sun', new Vector3(.55, -.7, .35), scene);
  sun.position = new Vector3(-40, 60, -25); sun.diffuse = hex('#ffdcb0'); sun.intensity = 3.2;
  const sg = tier.shadows ? new ShadowGenerator(tier.name === 'HIGH' ? 2048 : 1024, sun) : null;
  if (sg) { sg.usePercentageCloserFiltering = true; sg.bias = .001; sg.normalBias = .03; }
  const cast = m => sg && sg.addShadowCaster(m);
  const cols = [];
  const solidBox = (x0, x1, z0, z1, top) => cols.push({ x0, x1, z0, z1, top });

  const kit = await LoadAssetContainerAsync(base + 'city.glb', scene);
  kit.addAllToScene();
  // every piece: hidden source mesh; copies are instances. The kit is authored for a right-handed engine, so each copy
  // is mirrored back on z (Babylon is left-handed; the loader normally does this on a parent node).
  const src = {};
  for (const m of kit.meshes) {
    if (!m.getTotalVertices || !m.getTotalVertices()) continue;
    const name = m.name.replace(/_primitive\d+$/, '').replace(/\.\d+$/, '');
    m.setParent(null); m.position.setAll(0); m.rotationQuaternion = null; m.rotation.setAll(0); m.scaling.set(1, 1, -1); m.computeWorldMatrix(true);   // (mirrored like its copies, so they're drawn together: see explore/town.js)
   
    m.isVisible = false; m.receiveShadows = true; m.isPickable = false;
    m.useVertexColors = false;   // the kit keeps a WEAR mask in its vertex colours (for its own shaders): never paint it on
    if (m.material && m.material.getClassName() === 'PBRMaterial') m.material.metallic = 0;   // brick, concrete, trim: not metal
    (src[name] = src[name] || []).push(m);
  }
  for (const n of kit.transformNodes) n.setEnabled(false);
  // road markings sit exactly on the surface: pull them toward the camera in depth so they never flicker (z-fighting)
  for (const mat of kit.materials) if (/Decal/i.test(mat.name)) { mat.zOffset = -2; mat.zOffsetUnits = -2; }
  paintKit(scene, kit.materials, { walls: true, detail: .32, blur: 1.6, sat: .78 });   // 0.17: painted further (big colour shapes, less photo detail) so the town matches the bubbly nature   // 0.10: painted, like Explore
  function put(name, x, z, ry = 0, { shadow = true, pick = true, y = 0 } = {}) {
    const parts = src[name]; if (!parts) { console.warn('missing piece', name); return []; }
    return parts.map(p => { const i = p.createInstance(name); i.position.set(x, y, z); i.rotation.y = ry; i.scaling.set(1, 1, -1);
      i.isPickable = pick; if (shadow) cast(i); return i; });
  }

  // ROAD: 6 m slices along z (each slice is 4 lanes + kerbs + 3 m sidewalks), then a second 3 m row of sidewalk
  const L = CITY.len;
  for (let z = -L / 2 + 3; z < L / 2; z += 6) {
    put('Street_4Lane', 0, z, Math.PI / 2, { shadow: false });
    for (const s of [-1, 1]) for (const dz of [-1.5, 1.5]) put('Sidewalk_Straight_3m', s * 10.5, z + dz, 0, { shadow: false, y: 0 });
  }
  const ground = CreateGround('base', { width: 260, height: 260 }, scene); ground.position.y = -.16;
  ground.material = painterly(scene, 'yard', hex('#6f6a62')); ground.receiveShadows = true;
  // markings + street dressing
  for (const z of [-30, 18]) put('Decal_Crosswalk', 0, z, Math.PI / 2, { shadow: false, pick: false, y: .005 });
  put('Decal_Stop', -3, -26, 0, { shadow: false, pick: false, y: .005 });
  for (let z = -48; z <= 48; z += 8) for (const s of [-1, 1]) {
    put('Prop_Bollard', s * 6.5, z + 2, 0, { shadow: false }); put('Prop_Drain', s * 5.4, z, 0, { shadow: false, pick: false });
  }
  for (let z = -44; z <= 44; z += 16) for (const s of [-1, 1]) { put('Prop_Planter_Single', s * 10.2, z, 0); solidBox(s * 10.2 - 1, s * 10.2 + 1, z - 1, z + 1, .6); }
  put('Prop_ManholeCover', 2.5, -8, 0, { shadow: false, pick: false, y: .005 });

  // BUILDINGS: fronts on the building line (x = +-12), facing the road; real footprints become colliders
  const B = [['Building_Medium_2', 15.1, .57, 12.5], ['Building_Large_2', 20.7, .32, 16.3], ['Building_Small_1', 12.5, 2.31, 12.2]];
  for (const s of [-1, 1]) {
    let z = -L / 2 + 2, k = s > 0 ? 1 : 0;
    while (z < L / 2 - 8) {
      const [name, w, front, depth] = B[k++ % 3], cz = z + w / 2;
      // mirrored copy: its front points along -z locally; turn that toward the road
      const ry = s < 0 ? -Math.PI / 2 : Math.PI / 2, x = s * (CITY.walk + front);
      put(name, x, cz, ry);
      solidBox(s < 0 ? x - depth : x - front, s < 0 ? x + front : x + depth, cz - w / 2, cz + w / 2, 30);
      z += w + .4;
    }
  }

  // COVER from the map plan: the stalled bus island + crate stacks + a barrier (painted boxes for now)
  // (cover uses the kit's own textured materials, so it belongs to the same world: concrete blocks, a dark-trim bus)
  const kmat = n => kit.materials.find(m => m.name === n);
  const box = (name, w, h, d, x, y, z, col, km) => { const b = CreateBox(name, { width: w, height: h, depth: d, wrap: true }, scene);
    b.position.set(x, y + h / 2, z); b.material = (km && kmat(km)) || painterly(scene, name, hex(col)); b.receiveShadows = true; cast(b); return b; };
  box('bus', 2.6, 3.1, 10, .4, 0, 4, '#c8a34a', 'MI_Trim_Dark'); solidBox(-.9, 1.7, -1, 9, 3.1);
  box('busWin', 2.64, .9, 8.6, .4, 1.6, 4.2, '#2a3340');
  for (const [x, z] of [[-3.6, -14], [3.8, 22], [-3.4, 30]]) { box('crate', 1.4, 1.4, 1.4, x, 0, z, '#8a6a44', 'MI_Concrete'); solidBox(x - .7, x + .7, z - .7, z + .7, 1.4); }
  box('crate', 1.2, 1.2, 1.2, -3.6, 1.4, -14, '#7a5c3a', 'MI_Concrete');
  box('barrier', 3.2, 1.05, .6, 2.6, 0, -24, '#a69d90', 'MI_Concrete'); solidBox(1, 4.2, -24.3, -23.7, 1.05);
  for (const z of [-L / 2, L / 2]) { box('end', 30, 3, 1, 0, 0, z, '#8a8378', 'MI_Concrete'); solidBox(-15, 15, z - .5, z + .5, 3); }

  // ground height: sidewalks are 15 cm up from the asphalt (the road surface is at -0.15 in this kit)
  const groundAt = (x, z) => Math.abs(x) < CITY.road ? -.15 : 0;
  // 0.59: the facade material (chunks broken off a building wear the same concrete the building does)
  const facade = kit.materials.find(m => m.name === 'MI_Concrete') || null;
  return { sun, sg, cols, groundAt, cast, facade };
}
