// WORLD LIGHT (0.8.1): one light for the whole world, built from our own sky.
//
// Why: the city buildings and the near trees use the kits' textured PBR materials (physically based). PBR expects an
// ENVIRONMENT map: a picture of the sky all around, which gives the soft light from every direction (blue from above,
// warm bounce from the ground) and the faint sky reflection on surfaces. Without one, Babylon's PBR only gets the sun
// and a flat fill, so the kits looked flat and plastic and didn't match the painted terrain and hero.
// Docs: https://doc.babylonjs.com/features/featuresDeepDive/materials/using/HDREnvironment
//       https://doc.babylonjs.com/features/featuresDeepDive/materials/using/introToPBR
//
// What this does, once, at load (no per-frame cost, no download):
//  1. Paints a small cube map (6 faces x 32x32) with skyColor() from world/sky.js: the same colours the sky dome draws.
//  2. Works out the soft "irradiance" light from it (spherical harmonics, Babylon's own tool) for the PBR ambient.
//  3. Sets it as the scene's environment: every PBR material is lit by it. The flat sky fill light is switched off
//     for PBR meshes so the ambient isn't counted twice.
//  4. Gives the flat fill light (used by the painted materials: terrain, hero, landmarks) the sky's own colours from
//     above and below, so painted and PBR things get the same light.
//  5. The water reflects it (cheap: one cube lookup).
// Phones: plain 8-bit texture (works everywhere, WebGL1 too), mipmaps for blurry reflections on rough surfaces.
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture';
import { CubeMapToSphericalPolynomialTools } from '@babylonjs/core/Misc/HighDynamicRange/cubemapToSphericalPolynomial';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import '@babylonjs/core/Materials/Textures/baseTexture.polynomial';
import { skyColor, hazeColor } from '../world/sky.js';

// the six faces, in the GPU's order (+X, -X, +Y, -Y, +Z, -Z), with the world axes each face's pixel x and y run along
// (the same table Babylon uses to read cube maps, so the texture and the light from it agree)
const FACES = [
  ['right', [1, 0, 0], [0, 0, -1], [0, -1, 0]], ['left', [-1, 0, 0], [0, 0, 1], [0, -1, 0]],
  ['up', [0, 1, 0], [1, 0, 0], [0, 0, 1]], ['down', [0, -1, 0], [1, 0, 0], [0, 0, -1]],
  ['front', [0, 0, 1], [1, 0, 0], [0, -1, 0]], ['back', [0, 0, -1], [-1, 0, 0], [0, -1, 0]]];
const lum = c => Array.isArray(c) ? c[0] * .299 + c[1] * .587 + c[2] * .114 : c.r * .299 + c.g * .587 + c.b * .114;   // (array or Color3)

// opts.env = strength of the sky light on PBR (1 = as painted), opts.hemi = the flat fill light to recolour
// opts.direct = how much of the sun PBR gets. The painted shader normalises its light (see painterly.js pLScale), PBR
// doesn't, so at full strength the textured kits came out about twice as bright in sun as the painted ground.
export function makeWorldLight(scene, sun, { hemi = null, env = 1.45, direct = .6, size = 16 } = {}) {
  // paint the sky picture (and the light from above / below) for a sun direction
  function paint(sd) {
    const info = { size, format: 5, type: 1, gammaSpace: false }, bytes = [], up = [0, 0, 0], down = [0, 0, 0];
    for (const [name, n, ax, ay] of FACES) {
      const f = new Float32Array(size * size * 4), b = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = (x + .5) / size * 2 - 1, v = (y + .5) / size * 2 - 1;
        let dx = n[0] + ax[0] * u + ay[0] * v, dy = n[1] + ax[1] * u + ay[1] * v, dz = n[2] + ax[2] * u + ay[2] * v;
        const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
        const c = skyColor(dx, dy, dz, sd), i = (y * size + x) * 4;
        f[i] = c[0]; f[i + 1] = c[1]; f[i + 2] = c[2]; f[i + 3] = 1;
        for (let k = 0; k < 3; k++) b[i + k] = Math.round(Math.pow(Math.min(1, c[k]), 1 / 2.2) * 255);   // gamma-encoded: more precision in the darks
        b[i + 3] = 255;
        const w = 1 / (l * l * l);                                  // solid angle of this pixel (roughly)
        for (let k = 0; k < 3; k++) { up[k] += c[k] * Math.max(0, dy) * w; down[k] += c[k] * Math.max(0, -dy) * w; }
      }
      info[name] = f; bytes.push(b);
    }
    return { info, bytes, up, down };
  }
  const sd = sun.direction.normalizeToNew();
  const { info, bytes, up, down } = paint(sd);
  const tex = new RawCubeTexture(scene, bytes, size, 5, 0, true, false, 3);   // RGBA, bytes, mipmaps, trilinear
  tex.name = 'skyEnv'; tex.gammaSpace = true;
  tex.sphericalPolynomial = CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial(info);
  scene.environmentTexture = tex;

  // PBR materials (city kit, nature kit): sky light on, flat fill off. Later materials (loaded after this) too.
  const pbr = m => m && /PBR/.test(m.getClassName());
  const setMat = m => { if (pbr(m)) { m.environmentIntensity = env; m.directIntensity = direct; } };
  scene.materials.forEach(setMat); scene.onNewMaterialAddedObservable.add(setMat);
  if (hemi) {
    const skip = () => { for (const me of scene.meshes) if (pbr(me.material) && !hemi.excludedMeshes.includes(me)) hemi.excludedMeshes.push(me); };
    skip(); scene.onNewMeshAddedObservable.add(me => setTimeout(skip, 0));   // (a new mesh gets its material just after it's added)
    // the fill light's colours come from the same sky: same brightness as before, the sky's hue
    const ku = lum(hemi.diffuse) / lum(up), kd = lum(hemi.groundColor) / lum(down);
    hemi.diffuse = new Color3(up[0] * ku, up[1] * ku, up[2] * ku); hemi.groundColor = new Color3(down[0] * kd, down[1] * kd, down[2] * kd);
  }
  // the haze (fog) is the sky's horizon colour, so the far land fades into the sky
  const hz = hazeColor(sd); scene.fogColor = new Color3(hz[0], hz[1], hz[2]); scene.clearColor.set(hz[0], hz[1], hz[2], 1);
  // water: the sky reflected, strong at low angles, faint looking straight down (fresnel)
  const water = scene.getMaterialByName('water');
  if (water) { water.reflectionTexture = tex; const fp = new FresnelParameters(); fp.bias = .08; fp.power = 3; fp.leftColor = Color3.White(); fp.rightColor = Color3.Black(); water.reflectionFresnelParameters = fp; }
  // 0.16: the day cycle repaints the picture every few seconds as the sky changes (6 x 32x32 pixels: ~1 ms)
  function update(sunLight) {
    const p = paint(sunLight.direction.normalizeToNew());
    tex.update(p.bytes, 5, 0, false); tex.sphericalPolynomial = CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial(p.info);
  }
  return { tex, up, down, update };
}
