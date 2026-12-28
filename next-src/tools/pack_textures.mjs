// PACK TEXTURES (0.93): makes the light versions of the game's textures. Nothing is painted over or redrawn.
//   1. *_c.glb   the kit with only the maps the paint style reads (style/paintkit.js uses the COLOUR map and nothing else, so the
//                normal and roughness maps were 75 MB of graphics memory for nothing). The colour pictures are copied byte for byte.
//   2. *_k.glb, *.ktx2   the same pictures in a format the graphics chip reads directly (KTX2 / Basis Universal, Khronos): it stays packed in
//                memory, 4 to 8 times smaller than a WebP, which is always unpacked to full size.
// The full kits, with every map, are kept in next-src/archive/ for later.
// usage: node tools/pack_textures.mjs      (from next-src)     needs: npm i --no-save ktx2-encoder sharp @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { encodeToKTX2 } from 'ktx2-encoder';
import { read, write } from 'ktx-parse';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), kb = n => Math.round(n / 1024) + ' KB', only = process.argv[2];
const decode = async (b, size) => { let s = sharp(b).ensureAlpha(); const m = await s.metadata(); const r4 = v => Math.ceil(v / 4) * 4, w = size || r4(m.width), h = size || r4(m.height); if (w !== m.width || h !== m.height) s = s.resize(size < 0 ? r4(m.width / -size) : w, size < 0 ? r4(m.height / -size) : h, { fit: 'fill', kernel: 'lanczos3' });
  const { data, info } = await s.raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
// always UASTC, the nearly lossless kind. (The tiny kind, ETC1S, turned grey walls slightly mauve.) lambda = how hard the FILE is squeezed; memory is the same
// Every smaller copy (mipmap) is made here, in full precision and in light (not gamma), and packed on its own: the paint style takes a surface's average
// colour from the smallest one, so it has to be exact. (Graphics chips round their own copies, usually a little up: against the WebP version a dark road
// can differ by 1-2 % of full brightness, about as much as between two phones.)
const L = Float64Array.from({ length: 256 }, (_, i) => { const x = i / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }), G = x => Math.round((x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055) * 255);
async function pack(buf, { lambda = .75, data = false, size = 0 }) {
  const d = await decode(buf, size); let w = d.width, h = d.height, f = new Float64Array(w * h * 4), whole = null; for (let i = 0; i < f.length; i++) f[i] = data || i % 4 === 3 ? d.data[i] / 255 : L[d.data[i]];
  for (let n = 0; ; n++) { const px = new Uint8Array(w * h * 4); for (let i = 0; i < px.length; i++) px[i] = data || i % 4 === 3 ? Math.round(f[i] * 255) : G(f[i]);
    const big = Math.min(w, h) >= 128, k = await encodeToKTX2(px, { isUASTC: true, generateMipmap: false, isKTX2File: true, isPerceptual: !data, isSetKTX2SRGBTransferFunc: !data, uastcLDRQualityLevel: 2, enableRDO: big && lambda > 0, rdoQualityLevel: lambda, needSupercompression: true, imageDecoder: async () => ({ data: px, width: w, height: h }) });
    const c = read(k); if (!whole) whole = c; else whole.levels.push(c.levels[0]); if (w === 1 && h === 1) break;
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), g = new Float64Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let q = 0; q < 4; q++) { const x1 = Math.min(w - 1, x * 2 + 1), y1 = Math.min(h - 1, y * 2 + 1); g[(y * W + x) * 4 + q] = (f[(y * 2 * w + x * 2) * 4 + q] + f[(y * 2 * w + x1) * 4 + q] + f[(y1 * w + x * 2) * 4 + q] + f[(y1 * w + x1) * 4 + q]) / 4; } f = g; w = W; h = H; }
  whole.levelCount = whole.levels.length; return write(whole); }
for (const [src, out, lambda] of [['city.glb', 'city', 1.6], ['city_lo.glb', 'city_lo', 1.6], ['nature.glb', 'nature', .75]]) {
  if (only && only !== out) continue; const from = existsSync('archive/' + src) ? 'archive/' + src : 'public/' + src, doc = await io.read(from);
  for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); m.setEmissiveTexture(null); }
  await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepSolidTextures: true })); await io.write(`public/${out}_c.glb`, doc);
  for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_texture_webp') e.dispose(); doc.createExtension(KHRTextureBasisu).setRequired(true);
  for (const t of doc.getRoot().listTextures()) { const a = t.getImage(), k = await pack(a, { lambda }); t.setImage(k).setMimeType('image/ktx2'); console.log('  ', t.getName(), kb(a.length), '->', kb(k.length)); }
  await io.write(`public/${out}_k.glb`, doc); console.log(out, 'was', kb(readFileSync(from).length), '| colour only', kb(readFileSync(`public/${out}_c.glb`).length), '| packed', kb(readFileSync(`public/${out}_k.glb`).length));
}
// single pictures: [file, out, is it data (not colour)?, size (0 = as it is)]
const FACE3 = [['face3_paint', 'face3_paint', false, 0], ['face3_paint', 'face3_paint_s', false, -2]];   // the Runner v3's face (on its own: pack_textures.mjs face3)
if (!only || only === 'pics' || only === 'face3') for (const [f, out, data, size] of only === 'face3' ? FACE3 : [['rifle', 'rifle', false, 0], ['rifle', 'rifle_s', false, 1024], ['pistol', 'pistol', false, 0], ['cloth_paint', 'cloth_paint', false, 0], ['cloth_paint_s', 'cloth_paint_s', false, 0], ['cloth_normal', 'cloth_normal', true, 0], ['cloth_normal_s', 'cloth_normal_s', true, 0], ['cloth_pattern', 'cloth_pattern', true, 0], ['face_paint', 'face_paint', false, 0], ['face_paint', 'face_paint_s', false, -2], ...FACE3]) {   // (size -2 = half, keeping its shape)
  const a = readFileSync(`public/${f}.webp`), k = await pack(a, { data, size }); writeFileSync(`public/${out}.ktx2`, k); console.log(out, kb(a.length), '->', kb(k.length)); }
