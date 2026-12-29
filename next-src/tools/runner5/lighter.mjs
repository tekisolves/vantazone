// A LIGHTER RUNNER FOR PHONES: the same points, pictures and bones, with fewer triangles between them. Writes public/runner5/lo.bin (triangle lists) and lo.json (where each part's list is,
// and each garment's runs in the new list, like garments.json). Run after garments.py:  npm i --no-save meshoptimizer && node tools/runner5/lighter.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready; const D = new URL('../../public/runner5/', import.meta.url), b = readFileSync(new URL('runner5.glb', D)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), B = b.subarray(28 + n), G = JSON.parse(readFileSync(new URL('garments.json', D)));
// how many triangles to keep, and how far (share of his size) a surface may move
const KEEP = { outfit: 14500, locs: 5200, head: 3000, scarf: 2000, crest: 500, shades: 500 }, ERR = .012;
const T = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, C = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], t = T[a.componentType], c = C[a.type], o = (v.byteOffset || 0) + (a.byteOffset || 0), s = v.byteStride || c * t.BYTES_PER_ELEMENT, r = new t(a.count * c); for (let k = 0; k < a.count; k++) for (let q = 0; q < c; q++) r[k * c + q] = t === Float32Array ? B.readFloatLE(o + k * s + q * 4) : t === Uint16Array ? B.readUInt16LE(o + k * s + q * 2) : B.readUInt32LE(o + k * s + q * 4); return r; };
const out = [], info = {}; let at = 0;
for (const nd of j.nodes) { if (nd.mesh === undefined || !KEEP[nd.name]) continue; const p = j.meshes[nd.mesh].primitives[0], P = acc(p.attributes.POSITION), N = acc(p.attributes.NORMAL), U = acc(p.attributes.TEXCOORD_0), I = Uint32Array.from(acc(p.indices)), at5 = new Float32Array(P.length / 3 * 5); for (let k = 0; k < P.length / 3; k++) at5.set([N[k * 3], N[k * 3 + 1], N[k * 3 + 2], U[k * 2], U[k * 2 + 1]], k * 5);
  const e = { locs: .05, crest: .05 }[nd.name] || ERR, cut = (ix, want) => { const r = S.simplifyWithAttributes(ix, P, 3, at5, 5, e > ERR ? [.05, .05, .05, .05, .05] : [.35, .35, .35, .8, .8], null, Math.max(3, Math.floor(want) * 3), e, [])[0]; return nd.name === 'crest' ? S.simplifySloppy(ix, P, 3, null, KEEP.crest * 3, .08)[0] : r; };
  const all = I.length / 3, k = KEEP[nd.name] / all, runs = {}; let list = [];
  if (nd.name === 'outfit') for (const g in G) { const ix = Uint32Array.from(G[g].runs.flatMap(([a, c]) => Array.from(I.subarray(a, a + c)))), r = cut(ix, ix.length / 3 * k * (g === 'gloves' || g === 'skin' ? 1.5 : 1)); runs[g] = { runs: [[list.length, r.length]], color: G[g].color }; list = list.concat(Array.from(r)); }
  else list = Array.from(cut(I, KEEP[nd.name]));
  info[nd.name] = { at, count: list.length, ...(nd.name === 'outfit' ? { garments: runs } : {}) }; out.push(Uint16Array.from(list)); at += list.length; console.log(nd.name, all, '->', list.length / 3); if (P.length / 3 > 65535) throw new Error('too many points for 16 bits'); }
const buf = Buffer.concat(out.map(a => Buffer.from(a.buffer))); writeFileSync(new URL('lo.bin', D), buf); writeFileSync(new URL('lo.json', D), JSON.stringify(info)); console.log('lo.bin', buf.length);
