// PAINT KIT (0.10.0): the art style's HOME is "painted anime" (IDENTITY.md §7b): one way light falls, no photo textures.
// The city and nature kits come with PBR materials and near-photo textures (brick, concrete, bark). This turns each one
// into the SAME painted material as the terrain and landmarks (style/painterly.js), keeping its texture but SIMPLIFIED
// into colour fields, the way a background painter would paint brick: big shapes kept, fine noise gone.
//   painted = average colour of the texture  +  (slightly blurred texture - average) * detail
// The average is the texture's tiniest mipmap (free: the GPU already has it); the blur is a mip bias. No extra textures.
// Cut-out leaves stay cut-out (alpha test), glass stays PBR (it's the only thing that should look glossy).
import { painterly, TONES } from './painterly.js';
import { Color3 } from '@babylonjs/core/Maths/math.color';

// (values are written into each material's shader as constants: extra AddUniform values in the diffuse step didn't
//  reach the shader and turned everything black. The kit textures are sRGB-decoded by the GPU already: no gamma maths.)
const SIMPLIFY = (detail, blur, sat) => `
#ifdef DIFFUSE
{vec2 pu=vDiffuseUV+uvOffset;
 vec4 t4=texture2D(diffuseSampler,pu,${blur.toFixed(2)}), a4=texture2D(diffuseSampler,pu,9.);   // (bias 9 = the 1-2 px mip: the texture's average)
 // leaf textures are black where they're transparent, and blurring/mips drag that black into the leaf colour (small
 // leaves are nearly all edge, so whole bushes went black): divide by alpha to get the true colour back (opaque: no change)
 vec3 t=t4.rgb/max(t4.a,.08), av=a4.rgb/max(a4.a,.08);
 vec3 c=pow(max(av+(t-av)*${detail.toFixed(2)},vec3(0.)),vec3(.62));   // onto the same brightness scale the painted world's colours were picked on (they're picked by eye, not in raw light units)
 baseColor.rgb=mix(vec3(dot(c,vec3(.299,.587,.114))),c,${sat.toFixed(2)});}
#endif
`;
// opts per kit: detail (0 = flat colour, 1 = full texture), blur (mip bias), sat (1 = texture's own saturation), stroke, real (see painterly.js)
export function paintKit(scene, materials, opts = {}) {
  const map = new Map();
  for (const src of materials) {
    if (!/PBR/.test(src.getClassName()) || !src.albedoTexture) continue;
    if (/Glass/i.test(src.name)) continue;                                  // glass stays glossy PBR (blended)
    const leaf = /Leaves|Flower|Fern|Grass|Plant/i.test(src.name), decal = /Decal/i.test(src.name);
    const m = painterly(scene, 'paint_' + src.name, src.albedoColor ? src.albedoColor.clone() : new Color3(1, 1, 1),
      { stroke: opts.stroke ?? .16, real: opts.real ?? .32, shadow: opts.shadow || TONES.shadow, floor: leaf ? .55 : 0 });   // (0.16: the shared, day-cycle-driven shadow tone)   // (lifted violet shadow: textured albedos are darker than the terrain's, and shaded walls went black)
    m.diffuseTexture = src.albedoTexture;
    m.Fragment_Custom_Diffuse(SIMPLIFY(leaf ? .85 : (opts.detail ?? .5), opts.blur ?? 1.2, opts.sat ?? .85));
    const gain = (opts.gain || {})[Object.keys(opts.gain || {}).find(k => src.name.includes(k))] || 1;   // per-material brightness (dark source textures)
    if (gain !== 1) m.diffuseColor.scaleInPlace(gain);
    m.foliage = leaf;                                                        // (nature.js: foliage doesn't take shadows from itself)
    m.backFaceCulling = src.backFaceCulling; m.twoSidedLighting = !src.backFaceCulling;
    if (leaf || src.transparencyMode === 1) { m.diffuseTexture.hasAlpha = true; m.transparencyMode = 1; m.alphaCutOff = .4; }   // cut-out, never blended
    else if (decal) { m.diffuseTexture.hasAlpha = true; m.useAlphaFromDiffuseTexture = true; m.transparencyMode = 2; m.zOffset = -2; m.zOffsetUnits = -2; }
    else m.transparencyMode = 0;                                             // solid: bark, brick, concrete, asphalt
    map.set(src, m);
  }
  for (const me of scene.meshes) if (map.has(me.material)) me.material = map.get(me.material);
  return map;
}
