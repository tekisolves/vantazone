// A WHOLE BODY (Runner v5): a finished person (skin, clothes, shoes and hair made together, tools/runner5) who takes over from the game's own body.
//   - the game's body stays, unseen, and does all the work: every clip, power, punch, grip, climb and ride moves ITS bones, fingers included
//   - the new one has bones of his own that hang on the same moving joints. He keeps the shape he was made in: match.json says, bone by bone, how his resting
//     place maps onto the game's (tools/runner5/build/tomatch.py). So nothing had to be animated twice, and any new move works on him at once
//   - first person, shadows and dressing up see him as ordinary meshes of the hero
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { runnerScarf } from './cape.js';
import { makeCustom } from './custom.js';
import { Face, loadFace } from './face.js';
import { Gesture } from './gesture.js';
import { makeDrape } from './drape.js';
import { makeLocs, loadLocs } from './locs.js';
import { painted, outline, PAINT, moveCloths, moveLimbCloths } from '../style/painted.js';

// the emblem of the Voice's order on the back of the half cape (build/emblem/voice.py): at = [how far round the cloth from its front edge 0..1, metres up from the hem], size in metres
export const VOICE = { at: [.695, .485], size: .60 };
export async function loadWhole(scene, name, tier) {
  const dir = './' + name + '/', lite = tier?.name === 'LOW', small = tier && tier.name !== 'HIGH' ? '_s' : '', [box, fit, garments] = await Promise.all([LoadAssetContainerAsync(dir + name + '.glb', scene), fetch(dir + 'match.json').then(r => r.json()), fetch(dir + 'garments.json').then(r => r.json())]);
  // a phone gets the same man with a third of the triangles (tools/runner5/lighter.mjs): new triangle lists over the same points
  const [living, strands] = await Promise.all([loadFace(dir).catch(() => null), loadLocs(dir).catch(() => null)]);                 // his face's moving shapes (world/face.js). Without the file he is as he was: a still face
  const lo = lite ? await Promise.all([fetch(dir + 'lo.json').then(r => r.json()), fetch(dir + 'lo.bin').then(r => r.arrayBuffer())]).then(([info, bin]) => ({ info, bin })).catch(() => null) : null;
  const pic = (n, wrap) => { const t = new Texture(dir + n + '.webp', scene, false, false, Texture.TRILINEAR_SAMPLINGMODE); t.anisotropicFilteringLevel = small ? 4 : 8; if (!wrap) t.wrapU = t.wrapV = 0; return t; };
  const cloth = { color: pic('o_color' + small), normal: pic('o_normal' + small), mix: pic('o_mix' + small) }, face = { color: pic('h_color' + small), normal: pic('h_normal'), mix: pic('h_mix') }, locs = { color: pic('l_color', 1), normal: pic('l_normal', 1), mix: pic('l_mix', 1) };
  const seam = { w: 0 }; function velvet(lie, sway) { const c = pic('s_color', 1), n = pic('s_normal', 1), x = pic('s_mix', 1); for (const t of [c, n]) t.uScale = t.vScale = 7; return painted(scene, lie ? 'v5scarf' : 'v5cape', { color: c, normal: n, mix: x, bump: .55, world: 1, velvet: 1, sway, sewn: lie ? null : { color: pic('voice'), mask: pic('voice_a'), wide: () => seam.w, at: VOICE.at, size: VOICE.size } }); }
  const M = { outfit: painted(scene, 'v5cloth', { ...cloth, skin: 1, lining: 2, world: 1, sway: 1, dyed: 1 }), head: painted(scene, 'v5skin', { ...face, skin: 1, world: 1 }), locs: painted(scene, 'v5hair', { ...locs, world: 1 }), shades: painted(scene, 'v5glass', { ...cloth, world: 1 }), crest: painted(scene, 'v5crest', { color: pic('crest'), mix: pic('crest_mix'), world: 1, sway: 1 }), scarf: velvet(1, 0), cape: velvet(0, 0) };
  M.cape.vzCull = true;
  for (const m of Object.values(M)) { m.backFaceCulling = !!m.vzCull; m.twoSidedLighting = !m.vzCull && m !== M.scarf; }
  const LINE = { outfit: .0019, head: .0011, locs: .0009, shades: .0007, crest: .0005, scarf: .0021 }, parts = [];
  for (const a of box.animationGroups) a.stop();
  for (const m of box.meshes) if (m.getTotalVertices()) { const g = k => m.getVerticesData(k), names = m.skeleton.bones.reduce((o, b) => { o[b._index ?? m.skeleton.bones.indexOf(b)] = fit.names[b.name] || 'Head'; return o; }, []);
    parts.push({ name: m.name.replace(/_primitive.*/, ''), names, d: { positions: g('position'), normals: g('normal'), uvs: g('uv'), tangents: g('tangent') || undefined, matricesIndices: Array.from(g('matricesIndices')), matricesWeights: g('matricesWeights'), indices: Array.from(m.getIndices()) } }); }
  if (lo) for (const p of parts) { const f = lo.info[p.name]; if (!f) continue; const ix = new Uint16Array(lo.bin, f.at * 2, f.count), to = new Map(), from = [], list = new Array(f.count); for (let i = 0; i < f.count; i++) { let k = to.get(ix[i]); if (k === undefined) { k = from.length; to.set(ix[i], k); from.push(ix[i]); } list[i] = k; }
    const pick = (a, n) => { if (!a) return a; const o = new Float32Array(from.length * n); for (let i = 0; i < from.length; i++) for (let q = 0; q < n; q++) o[i * n + q] = a[from[i] * n + q]; return o; }, d = p.d; p.from = from; p.d = { positions: pick(d.positions, 3), normals: pick(d.normals, 3), uvs: pick(d.uvs, 2), tangents: pick(d.tangents, 4), matricesIndices: Array.from(pick(d.matricesIndices, 4)), matricesWeights: pick(d.matricesWeights, 4), indices: list }; }      // (points nobody uses any more are left out)
  const cloths = lo?.info.outfit?.garments || garments;
  box.dispose(); let geo = null;

  // put him over `ch`: called once per person, after his (unseen) game body has been dressed
  return function put(ch) {
    if (ch.whole) return hide();
    const body = ch.meshes.find(m => m.skeleton && !m.name.startsWith('outfit')), src = body.skeleton, sk = src.clone('whole_' + ch.tag, 'whole_' + ch.tag), at = {};
    // his own resting place for every bone, then the game's
    sk.bones.forEach((b, i) => { const n = src.bones[i].name.replace(/_c\d+$/, ''), t = fit.bones[n]; at[n] = src.bones[i]._index ?? i; if (t) b._absoluteInverseBindMatrix = Matrix.FromArray(t).multiply(src.bones[i].getAbsoluteInverseBindMatrix()); });
    // 0.126 THE HANDS OF SOMEONE WHO FIGHTS WITH THEM. His hand was life-size (20.6 cm, a real man of 1.87 m has 20.2), but his head is drawn 12% larger than life and his sleeves are thick, so it read as a child's.
    // The hand itself grows, every joint with it, so grips, fists and reaches still close where they should. Wrist and forearm only get thicker: his reach stays the same
    if (ch.look?.build) { const Bd = ch.look.build, D = new Matrix(); for (const s of ['l', 'r']) { ch.nodes['hand_' + s + '_' + ch.tag].scaling.setAll(Bd.hand);
      for (const [b, end, k] of [['lowerarm_' + s, 'hand_' + s, Bd.forearm], ['upperarm_' + s, 'lowerarm_' + s, Bd.arm]]) { const i = src.bones.findIndex(q => q.name.replace(/_c\d+$/, '') === b), j = src.bones.findIndex(q => q.name.replace(/_c\d+$/, '') === end), A = Matrix.Invert(src.bones[i].getAbsoluteInverseBindMatrix()).getTranslation(), E = Matrix.Invert(src.bones[j].getAbsoluteInverseBindMatrix()).getTranslation(), u = E.subtract(A).normalize(), c = [u.x, u.y, u.z], M = []; for (let r = 0; r < 3; r++) M.push(...[0, 1, 2].map(q => (r === q ? k : 0) + (1 - k) * c[r] * c[q]), 0); Matrix.FromValuesToRef(...M, 0, 0, 0, 1, D);      // (wider across, the same along)
        const fat = Matrix.Translation(-A.x, -A.y, -A.z).multiply(D).multiply(Matrix.Translation(A.x, A.y, A.z)); sk.bones[i]._absoluteInverseBindMatrix = Matrix.FromArray(fit.bones[b]).multiply(fat).multiply(src.bones[i].getAbsoluteInverseBindMatrix()); } } }
    const out = {}; for (const p of parts) { const m = new Mesh('whole_' + p.name + '_' + ch.tag, scene), v = new VertexData(); Object.assign(v, p.d); v.matricesIndices = p.d.matricesIndices.map((j, k) => p.d.matricesWeights[k] > 0 ? at[p.names[j]] ?? 0 : 0); v.applyToMesh(m, p.name === 'head' || p.name === 'scarf' || p.name === 'locs');   /* (these points move: his face, and the velvet on his shoulders) */
      m.parent = body.parent; m.position.copyFrom(body.position); m.rotationQuaternion = body.rotationQuaternion?.clone() || null; m.scaling.copyFrom(body.scaling);
      m.skeleton = sk; m.numBoneInfluencers = 4; m.material = M[p.name]; m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = true; outline(m, LINE[p.name]); if (lite && /locs|crest|shades/.test(p.name)) m.renderOutline = false; ch.meshes.push(m); out[p.name] = m; }
    if (living) ch.gesture = new Gesture(ch, dir), ch.face = new Face(scene, ch, out.head, living, parts.find(p => p.name === 'head').from, tier);
    if (strands) ch.locs = makeLocs(ch, out.locs, strands, parts.find(p => p.name === 'locs').from, tier);
    out.shades.setEnabled(false); ch.whole = { ...out, skeleton: sk, holster: fit.holster, shadesOn: v => out.shades.setEnabled(v) };
    // the scarf: what is wound round him, and its long end, which is real moving cloth. Both come off together
    if (out.scarf && fit.scarfTop) { const T = Matrix.FromArray(fit.bones.spine_03), top = fit.scarfTop.map(q => Vector3.TransformCoordinates(Vector3.FromArray(q), T).asArray()), drape = ch.drape = makeDrape(ch, out.scarf, tier, out.outfit), end = runnerScarf(ch, top, M.cape, drape, fit.scarfTop); seam.w = end.wide; outline(end, .0021); ch.capes = [...(ch.capes || []), out.scarf, end]; ch.whole.end = end; ch.whole.scarfOn = v => { out.scarf.setEnabled(v); end.vzOff = !v; }; }
    makeCustom(ch, M, cloths, ch.look?.locked);                     // (his dyes and what he has on: world/custom.js)
    const restOf = {}, rest = b => { const i = src.bones.findIndex(q => q.name.replace(/_c\d+$/, '') === b), M = restOf[b] ||= new Matrix(); sk.bones[i].getAbsoluteInverseBindMatrix().multiplyToRef(ch.nodes[b + '_' + ch.tag].getWorldMatrix(), M); return M; };
    const was = new Vector3(), vel = new Vector3(), acc = new Vector3(), now = new Vector3(), chest = ch.nodes['spine_02_' + ch.tag]; let first = true;
    scene.onBeforeRenderObservable.add(() => { const dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000); if (!(dt > 0) || !ch.root.isEnabled()) return; now.copyFrom(chest.getAbsolutePosition()); if (first || Vector3.DistanceSquared(now, was) > 25) { first = false; was.copyFrom(now); vel.setAll(0); return; }
      const e = 1 - Math.exp(-dt / .035), vx = (now.x - was.x) / dt, vy = (now.y - was.y) / dt, vz = (now.z - was.z) / dt, ox = vel.x, oy = vel.y, oz = vel.z; vel.x += (vx - vel.x) * e; vel.y += (vy - vel.y) * e; vel.z += (vz - vel.z) * e; was.copyFrom(now);
      acc.set((vel.x - ox) / dt + vel.x * .9, (vel.y - oy) / dt + vel.y * .9, (vel.z - oz) / dt + vel.z * .9);      // (how hard he is pushed, and the air he runs into)
      const f = ch.root.getDirection(Vector3.Forward()), u = ch.root.getDirection(Vector3.Up()), r = ch.root.getDirection(Vector3.Right()); moveLimbCloths(ch, rest, dt); moveCloths(Vector3.Dot(acc, r), Vector3.Dot(acc, u), Vector3.Dot(acc, f), dt); });
    // the power he draws on lights the thread that runs through him
    scene.onBeforeRenderObservable.add(() => { const w = ch.outfit?.worn, dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000), want = Math.min(1, Math.max(w?.charge || 0, w?.vanta || 0, ch.whole?.idleGlow || 0)); PAINT.t += dt; PAINT.power += (want - PAINT.power) * (1 - Math.exp(-dt / .09)); });
    hide();
    function hide() { for (const m of ch.meshes) if (!m.name.startsWith('whole_') && m.skeleton) m.isVisible = false; for (const m of ch.outfit?.extra || []) m.isVisible = false; }
  };
}
