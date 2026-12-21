// GLOW (0.60): one soft round light for every small sprite of power (the motes in flow.js, the bolt, the spells). A flat plane with no
// texture draws as a hard square, which is what the fist glow was until 0.60. Two rings on purpose, the way anime draws light: a crisp
// hot core with a clear edge, then a soft halo that falls away to nothing before the edge of the sprite. Made once, shared by everybody.
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const texs = new WeakMap(), mats = new WeakMap();
export function glowTexture(scene) {
  if (texs.has(scene)) return texs.get(scene);
  const N = 64, c = N / 2, t = new DynamicTexture('softGlow', { width: N, height: N }, scene, true), g = t.getContext();
  g.clearRect(0, 0, N, N); const r = g.createRadialGradient(c, c, 0, c, c, c);
  for (const [at, a] of [[0, 1], [.2, .95], [.3, .5], [.55, .16], [.8, .035], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, N, N); t.update(); t.hasAlpha = true; texs.set(scene, t); return t; }

// an additive, unlit, camera-facing glow material in one colour (one per colour per scene)
export function glowMaterial(scene, hex, k = 1.6) {
  let M = mats.get(scene); if (!M) mats.set(scene, M = new Map()); const key = hex + k; if (M.has(key)) return M.get(key);
  const m = new StandardMaterial('glow' + hex, scene); m.disableLighting = true; m.emissiveColor = Color3.FromHexString(hex).scale(k);
  m.opacityTexture = glowTexture(scene); m.alphaMode = 1; m.disableDepthWrite = true; m.backFaceCulling = false; m.fogEnabled = false; M.set(key, m); return m; }
