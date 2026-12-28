// A WHOLE BODY (Runner v5): a finished person (skin, clothes, shoes and hair made together, tools/runner5) who takes over from the game's own body.
//   - the game's body stays, unseen, and does all the work: every clip, power, punch, grip, climb and ride moves ITS bones, fingers included
//   - the new one has bones of his own that hang on the same moving joints. He keeps the shape he was made in: match.json says, bone by bone, how his resting
//     place maps onto the game's (tools/runner5/build/tomatch.py). So nothing had to be animated twice, and any new move works on him at once
//   - first person, shadows and dressing up see him as ordinary meshes of the hero
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { painted, outline, PAINT } from '../style/painted.js';

export async function loadWhole(scene, name, tier) {
  const dir = './' + name + '/', small = tier && tier.name !== 'HIGH' ? '_s' : '', [box, fit] = await Promise.all([LoadAssetContainerAsync(dir + name + '.glb', scene), fetch(dir + 'match.json').then(r => r.json())]);
  const pic = (n, wrap) => { const t = new Texture(dir + n + '.webp', scene, false, false, Texture.TRILINEAR_SAMPLINGMODE); t.anisotropicFilteringLevel = small ? 4 : 8; if (!wrap) t.wrapU = t.wrapV = 0; return t; };
  const cloth = { color: pic('o_color' + small), normal: pic('o_normal' + small), mix: pic('o_mix' + small) }, face = { color: pic('h_color' + small), normal: pic('h_normal'), mix: pic('h_mix') }, locs = { color: pic('l_color', 1), normal: pic('l_normal', 1), mix: pic('l_mix', 1) };
  const M = { outfit: painted(scene, 'v5cloth', { ...cloth, skin: 1, lining: 2, world: 1 }), head: painted(scene, 'v5skin', { ...face, skin: 1, world: 1 }), locs: painted(scene, 'v5hair', { ...locs, world: 1 }), shades: painted(scene, 'v5glass', { ...cloth, world: 1 }) };
  for (const m of Object.values(M)) { m.backFaceCulling = false; m.twoSidedLighting = true; }
  const LINE = { outfit: .0019, head: .0011, locs: .0009, shades: .0007 }, parts = [];
  for (const a of box.animationGroups) a.stop();
  for (const m of box.meshes) if (m.getTotalVertices()) { const g = k => m.getVerticesData(k), names = m.skeleton.bones.reduce((o, b) => { o[b._index ?? m.skeleton.bones.indexOf(b)] = fit.names[b.name] || 'Head'; return o; }, []);
    parts.push({ name: m.name.replace(/_primitive.*/, ''), names, d: { positions: g('position'), normals: g('normal'), uvs: g('uv'), tangents: g('tangent') || undefined, matricesIndices: Array.from(g('matricesIndices')), matricesWeights: g('matricesWeights'), indices: Array.from(m.getIndices()) } }); }
  box.dispose(); let geo = null;

  // put him over `ch`: called once per person, after his (unseen) game body has been dressed
  return function put(ch) {
    if (ch.whole) return hide();
    const body = ch.meshes.find(m => m.skeleton && !m.name.startsWith('outfit')), src = body.skeleton, sk = src.clone('whole_' + ch.tag, 'whole_' + ch.tag), at = {};
    // his own resting place for every bone, then the game's
    sk.bones.forEach((b, i) => { const n = src.bones[i].name.replace(/_c\d+$/, ''), t = fit.bones[n]; at[n] = src.bones[i]._index ?? i; if (t) b._absoluteInverseBindMatrix = Matrix.FromArray(t).multiply(src.bones[i].getAbsoluteInverseBindMatrix()); });
    const out = {}; for (const p of parts) { const m = new Mesh('whole_' + p.name + '_' + ch.tag, scene), v = new VertexData(); Object.assign(v, p.d); v.matricesIndices = p.d.matricesIndices.map((j, k) => p.d.matricesWeights[k] > 0 ? at[p.names[j]] ?? 0 : 0); v.applyToMesh(m, false);
      m.parent = body.parent; m.position.copyFrom(body.position); m.rotationQuaternion = body.rotationQuaternion?.clone() || null; m.scaling.copyFrom(body.scaling);
      m.skeleton = sk; m.numBoneInfluencers = 4; m.material = M[p.name]; m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; outline(m, LINE[p.name]); ch.meshes.push(m); out[p.name] = m; }
    out.shades.setEnabled(false); ch.whole = { ...out, skeleton: sk, holster: fit.holster, shadesOn: v => out.shades.setEnabled(v) };
    // the power he draws on lights the thread that runs through him
    scene.onBeforeRenderObservable.add(() => { const w = ch.outfit?.worn, dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000), want = Math.min(1, Math.max(w?.charge || 0, w?.vanta || 0)); PAINT.t += dt; PAINT.power += (want - PAINT.power) * (1 - Math.exp(-dt / .09)); });
    hide();
    function hide() { for (const m of ch.meshes) if (!m.name.startsWith('whole_') && m.skeleton) m.isVisible = false; for (const m of ch.outfit?.extra || []) m.isVisible = false; }
  };
}
