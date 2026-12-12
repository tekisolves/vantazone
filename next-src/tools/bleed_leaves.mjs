// LEAF EDGE FIX (0.10): cut-out leaf textures store junk (mostly dark) colour in their see-through pixels. Texture
// filtering and mipmaps blend that junk into the leaf edge, so every leaf gets a dark, speckled fringe: a big part of
// the "grainy" look. Fix, done once offline: "bleed" the leaf colour outward into the see-through pixels (the standard
// texture-padding / dilation step game pipelines use). Alpha is untouched, so shapes don't change.
// usage (from a folder with @gltf-transform/core + sharp installed): node bleed_leaves.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const [, , IN, OUT] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(IN);
let n = 0;
for (const tex of doc.getRoot().listTextures()) {
  const img = tex.getImage(); if (!img) continue;
  const { data, info } = await sharp(Buffer.from(img)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, px = W * H;
  let hasCut = 0; for (let i = 0; i < px; i++) if (data[i * 4 + 3] < 128) { hasCut = 1; break; }
  if (!hasCut) continue;
  // push-pull: repeatedly fill each see-through pixel with the average of its solid neighbours
  const rgb = new Float32Array(px * 3), ok = new Uint8Array(px);
  for (let i = 0; i < px; i++) { ok[i] = data[i * 4 + 3] >= 128 ? 1 : 0; for (let c = 0; c < 3; c++) rgb[i * 3 + c] = data[i * 4 + c]; }
  for (let pass = 0; pass < 24; pass++) {
    const add = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (ok[i]) continue;
      let r = 0, g = 0, b = 0, k = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx;
        if (ok[j]) { r += rgb[j * 3]; g += rgb[j * 3 + 1]; b += rgb[j * 3 + 2]; k++; } }
      if (k) add.push([i, r / k, g / k, b / k]); }
    if (!add.length) break;
    for (const [i, r, g, b] of add) { rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b; ok[i] = 1; }
  }
  const out = Buffer.alloc(px * 4);
  for (let i = 0; i < px; i++) { for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(rgb[i * 3 + c]); out[i * 4 + 3] = data[i * 4 + 3]; }
  const enc = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 85, alphaQuality: 100 }).toBuffer();
  tex.setImage(new Uint8Array(enc)).setMimeType('image/webp'); n++;
  console.log('bled', tex.getName() || tex.getURI() || '(texture)', W + 'x' + H);
}
await io.write(OUT, doc);
console.log('done,', n, 'textures');
