// PACKED TEXTURES (0.93): the same pictures, a quarter to an eighth of the graphics memory.
// Why: a WebP is small to download but the graphics chip can't read it, so every picture is unpacked to full size first (1024 x 1024 = 5.3 MB each).
// The island held 188 MB that way, on a phone that may have 2 GB for everything. Running out of memory is what closes a game on a cheap phone.
// KTX2 (Khronos, Basis Universal) stays packed: the chip reads it as it is. The files are made by tools/pack_textures.mjs; the readers in
// public/ktx/ are Babylon's own, served by us, so nothing is asked of another website and it can work offline.
// Safety: before the first real picture a tiny one is tried. If this browser can't do it, everything loads the WebP version instead (packs.ok = false).
//   ?webp in the link forces the old way (tests/packs.py compares the two pictures)
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2';
import '@babylonjs/core/Materials/Textures/Loaders/ktxTextureLoader';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';

const at = f => new URL('./ktx/' + f, document.baseURI).href;
KhronosTextureContainer2.URLConfig = { jsDecoderModule: at('decoder.js'), jsMSCTranscoder: at('msc_basis_transcoder.js'), wasmMSCTranscoder: at('msc_basis_transcoder.wasm'), wasmUASTCToASTC: at('uastc_astc.wasm'), wasmUASTCToBC7: at('uastc_bc7.wasm'),
  wasmUASTCToRGBA_UNORM: at('uastc_rgba8_unorm_v2.wasm'), wasmUASTCToRGBA_SRGB: at('uastc_rgba8_srgb_v2.wasm'), wasmUASTCToR8_UNORM: at('uastc_r8_unorm.wasm'), wasmUASTCToRG8_UNORM: at('uastc_rg8_unorm.wasm'), wasmZSTDDecoder: at('zstddec.wasm') };
KhronosTextureContainer2.DefaultNumWorkers = Math.min(2, KhronosTextureContainer2.DefaultNumWorkers || 1);   // (each worker holds its own reader in memory: two are plenty)

export const packs = { ok: false, tried: null, small: false };   // small: the phone's lighter pictures
// can this device read them? (asked once, at the start: explore.js / slice.js)
export function tryPacks(scene, tier) {
  packs.small = tier?.name === 'LOW';
  return packs.tried || (packs.tried = new Promise(done => { const c = scene.getEngine().getCaps(), q = new URLSearchParams(location.search);
    if (q.has('webp') || globalThis.VZ_RUNNER || !(c.astc || c.bptc || c.s3tc || c.etc2)) return done(false);   // (no packed format at all: a WebP is better than unpacking it by hand)
    let t = null; const end = ok => { clearTimeout(limit); packs.ok = ok; setTimeout(() => t?.dispose(), 0); done(ok); }, limit = setTimeout(() => end(false), 8000);
    try { t = new Texture('./cloth_pattern.ktx2', scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, () => end(true), () => end(false)); } catch (e) { end(false); } })); }
// a single picture: 'rifle' -> rifle.ktx2 or rifle.webp. small = the name of the half-size version for phones, if there is one
export const pic = (name, small = null) => packs.ok ? './' + (small || name) + '.ktx2' : './' + name + '.webp';
// a model kit with its pictures inside: 'city_lo' -> city_lo_k.glb or city_lo_c.glb. If the packed one fails half way, the other is tried
export async function loadKit(name, scene) {
  if (packs.ok) try { return await LoadAssetContainerAsync('./' + name + '_k.glb', scene); } catch (e) { console.warn('packed kit failed, using the plain one', name, e); }
  return LoadAssetContainerAsync('./' + name + '_c.glb', scene);
}
// a small model used many times (every trooper's pistol): the file is asked for once
const once = new Map();
export async function loadOnce(url, scene) { if (!once.has(url)) once.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); })); let b; try { b = await once.get(url); } catch (e) { once.delete(url); throw e; } return LoadAssetContainerAsync(new Uint8Array(b), scene, { pluginExtension: '.glb' }); }
