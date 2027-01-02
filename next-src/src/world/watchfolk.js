// THE PEOPLE OF THE WATCH (0.124): the painted watchman, made light enough to draw by the hundred (tools/watch/README.md: how he was thinned).
//   - three sizes of everyone: 4,000 triangles up close, 1,200 in the middle, 260 far away
//   - nobody has bones of his own. Every move was worked out beforehand, is written into one picture per person, and the graphics chip reads
//     his pose out of it (a "vertex animation texture", the way big crowds are done). So sixty of them cost about ten draws and hardly any processor time
//   - dress(foe, who): the same man over one of the fighters (world/character.js Enemy). He keeps every move and every rule of the fight, and costs 4,000 triangles, not 41,000
// draw(who, size, x, y, z, yaw, scale, frame) between begin() and end(), every frame, for everyone who is in sight.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Engine } from '@babylonjs/core/Engines/engine';
import { BakedVertexAnimationManager } from '@babylonjs/core/BakedVertexAnimation/bakedVertexAnimationManager';
import { ToHalfFloat } from '@babylonjs/core/Misc/textureTools';
import { painterly } from '../style/painterly.js';

const MAX = [14, 40, 220];                       // the most of one person's kind at each size
export async function loadWatchfolk(scene, dir = './watch/') {
  const [I, bin] = await Promise.all([fetch(dir + 'people.json').then(r => r.json()), fetch(dir + 'people.bin').then(r => r.arrayBuffer())]);
  const view = (T, [at, n]) => new T(bin, at, n), NB = I.bones.length, turns = view(Int16Array, I.turns), pelvis = view(Float32Array, I.pelvis), frames = turns.length / (NB * 4), PEL = I.bones.indexOf('pelvis');
  const qa = new Quaternion(), va = new Vector3(), one = new Vector3(1, 1, 1);
  const poseOf = (P, b) => Matrix.Compose(one, qa.set(P.pose[b * 7], P.pose[b * 7 + 1], P.pose[b * 7 + 2], P.pose[b * 7 + 3]), va.set(P.pose[b * 7 + 4], P.pose[b * 7 + 5], P.pose[b * 7 + 6]));
  const folk = {}, mats = {};

  // his moves, written out: for every frame and every bone, where it takes the skin. (x is turned round: the game's world is left-handed)
  function film(P) {
    const out = new Float32Array((NB + 1) * 16 * frames), inv = P.bones0 || (P.bones0 = I.bones.map((_, b) => Matrix.Invert(poseOf(P, b)))), G = I.bones.map(() => new Matrix()), M = new Matrix(), leg = P.pose[PEL * 7 + 5] / .8772;
    const p = I.bones.map(() => new Vector3()), R = I.bones.map(() => new Matrix());
    for (let f = 0; f < frames; f++) {
      for (let b = 0; b < NB; b++) { const o = (f * NB + b) * 4; Matrix.FromQuaternionToRef(qa.set(turns[o] / 32767, turns[o + 1] / 32767, turns[o + 2] / 32767, turns[o + 3] / 32767).normalize(), R[b]);
        va.set(P.loc[b * 3], P.loc[b * 3 + 1], P.loc[b * 3 + 2]); const a = I.par[b]; if (a < 0) p[b].copyFrom(va); else Vector3.TransformCoordinatesToRef(va, R[a], p[b]).addInPlace(p[a]); }
      const dx = P.pose[PEL * 7 + 4] + pelvis[f * 3] * leg - p[PEL].x, dy = P.pose[PEL * 7 + 5] + pelvis[f * 3 + 1] * leg - p[PEL].y + P.lift[f], dz = P.pose[PEL * 7 + 6] + pelvis[f * 3 + 2] * leg - p[PEL].z;
      for (let b = 0; b < NB; b++) { G[b].copyFrom(R[b]); G[b].setTranslationFromFloats(p[b].x + dx, p[b].y + dy, p[b].z + dz); inv[b].multiplyToRef(G[b], M); const m = M.m, o = (f * (NB + 1) + b) * 16;
        for (let i = 0; i < 16; i++) out[o + i] = (i % 4 === 0) !== (i < 4) ? -m[i] : m[i]; }
      for (let i = 0; i < 16; i += 5) out[(f * (NB + 1) + NB) * 16 + i] = 1; }
    const half = new Uint16Array(out.length); for (let i = 0; i < out.length; i++) half[i] = ToHalfFloat(out[i]);   // (half the memory, and every phone can read it)
    const t = new RawTexture(half, (NB + 1) * 4, frames, Engine.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Engine.TEXTURETYPE_HALF_FLOAT); t.name = 'watchFilm'; return t;
  }
  function paint(who, l) { const k = who + l; if (mats[k]) return mats[k];
    const m = painterly(scene, 'watch_' + k, null, { stroke: .12, real: .5, brush: .35, hatch: 0, depth: 0, floor: .46, lscale: .42, ink: l < 2 ? 1 : 0 }); const t = new Texture(dir + who + '_' + l + '.webp', scene, l < 0, true, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = 0; m.diffuseTexture = t; m.backFaceCulling = true; return mats[k] = m; }
  function shape(who, l, mirror) { const P = I.who[who], L = P.lod[l], pos = Float32Array.from(view(Float32Array, L.pos)), n8 = view(Int8Array, L.nor), u16 = view(Uint16Array, L.uv), idx = Array.from(view(Uint16Array, L.idx)), nor = new Float32Array(n8.length), uv = new Float32Array(u16.length), w8 = view(Uint8Array, L.w), w = new Float32Array(w8.length);
    for (let i = 0; i < nor.length; i++) nor[i] = n8[i] / 127; for (let i = 0; i < uv.length; i++) uv[i] = u16[i] / 65535; for (let i = 0; i < w.length; i++) w[i] = w8[i] / 255;
    if (mirror) { for (let i = 0; i < pos.length; i += 3) { pos[i] = -pos[i]; nor[i] = -nor[i]; } } else for (let i = 0; i < idx.length; i += 3) { const a = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = a; }
    const v = new VertexData(); v.positions = pos; v.normals = nor; v.uvs = uv; v.indices = idx; v.matricesIndices = Array.from(view(Uint8Array, L.j)); v.matricesWeights = w; return v; }
  // one person's kind: made the first time he is seen
  function kind(who) { if (folk[who]) return folk[who]; const P = I.who[who], sk = new Skeleton('watchBones_' + who, 'watchBones_' + who, scene); for (let b = 0; b < NB; b++) new Bone(I.bones[b], sk, null, Matrix.Identity());
    const man = new BakedVertexAnimationManager(scene); man.texture = film(P);
    const K = { who, man, lod: [0, 1, 2].map(l => { const m = new Mesh('watch_' + who + '_' + l, scene); shape(who, l, true).applyToMesh(m, false); m.skeleton = sk; m.numBoneInfluencers = 4; m.material = paint(who, l); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.bakedVertexAnimationManager = man; m.receiveShadows = l < 2;
      const n = who === 'guard' ? MAX[l] : 4, mat = new Float32Array(n * 16), set = new Float32Array(n * 4); m.thinInstanceSetBuffer('matrix', mat, 16, false); m.thinInstanceSetBuffer('bakedVertexAnimationSettingsInstanced', set, 4, false); m.thinInstanceCount = 0; m.setEnabled(false); m.vzTri = P.lod[l].idx[1] / 3; return { m, mat, set, n: 0, max: n }; }) };
    return folk[who] = K; }
  const F = { I, folk, kind, frames, tris: 0, drawn: [0, 0, 0],
    clip: n => I.clips[n],
    // the frame of a move at a moment: loops go round, the others stop on their last frame
    at(n, t) { const c = I.clips[n], len = c[1] - c[0] + 1, f = Math.floor(t * I.fps); return c[0] + (c[2] ? ((f % len) + len) % len : Math.max(0, Math.min(len - 1, f))); }, long: n => (I.clips[n][1] - I.clips[n][0] + 1) / I.fps,
    begin() { for (const k in folk) for (const L of folk[k].lod) L.n = 0; F.tris = 0; F.drawn = [0, 0, 0]; },
    draw(who, l, x, y, z, yaw, s, frame) { const L = kind(who).lod[l]; if (L.n >= L.max) return false; const o = L.n * 16, m = L.mat, c = Math.cos(yaw) * s, n = Math.sin(yaw) * s;
      m[o] = c; m[o + 1] = 0; m[o + 2] = -n; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = s; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = n; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
      const q = L.n * 4; L.set[q] = L.set[q + 1] = frame; L.set[q + 2] = L.set[q + 3] = 0; L.n++; F.tris += L.m.vzTri; F.drawn[l]++; return true; },
    end() { for (const k in folk) for (const L of folk[k].lod) { const on = L.n > 0; if (L.m.isEnabled() !== on) L.m.setEnabled(on); if (on) { L.m.thinInstanceCount = L.n; L.m.thinInstanceBufferUpdated('matrix'); L.m.thinInstanceBufferUpdated('bakedVertexAnimationSettingsInstanced'); } } },
    // ---- over a fighter
    dress(foe, who = 'guard') {
      const has = foe.folk || (foe.folk = {}); if (!has[who]) {
        const body = has.body || (has.body = foe.meshes.find(m => m.skeleton && !m.name.startsWith('outfit'))), P = I.who[who]; P.bones0 = P.bones0 || I.bones.map((_, b) => Matrix.Invert(poseOf(P, b)));
        const src = body.skeleton, sk = src.clone('folk_' + who + foe.tag, 'folk_' + who + foe.tag), at = {}; sk.bones.forEach((b, i) => { const n = src.bones[i].name.replace(/_c\d+$/, ''), q = I.bones.indexOf(n); at[n] = src.bones[i]._index ?? i; if (q >= 0) b._absoluteInverseBindMatrix = P.bones0[q].clone(); });
        has[who] = [0, 1].map(l => { const m = new Mesh('folk_' + who + l + '_' + foe.tag, scene), v = shape(who, l, false); v.matricesIndices = v.matricesIndices.map(j => at[I.bones[j]] ?? 0); v.applyToMesh(m, false); m.parent = body.parent; m.position.copyFrom(body.position); m.rotationQuaternion = body.rotationQuaternion?.clone() || null; m.scaling.copyFrom(body.scaling);
          m.skeleton = sk; m.numBoneInfluencers = 4; m.material = paint(who, l); m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = false; m.setEnabled(false); return m; });
        if (!has.hid) { has.hid = true; const mine = new Set(Object.values(has).flat()); const guns = new Set(foe.gear?.root ? foe.gear.root.getChildMeshes() : []); for (const m of foe.root.getChildMeshes()) if (!mine.has(m) && !guns.has(m) && (m.skeleton || /outfit|male|armour/.test(m.name))) { m.setEnabled(false); m.isVisible = false; } foe.armour = null; }   // (his old clothes, and their lighter versions)
      }
      has.on = who; F.size(foe, 0); return foe; },
    // near or far: the smaller body past 13 m
    size(foe, d) { const H = foe.folk; if (!H) return; for (const w in I.who) { const L = H[w]; if (!L) continue; L[0].setEnabled(H.on === w && d < 13); L[1].setEnabled(H.on === w && d >= 13); } },
  };
  return F;
}
