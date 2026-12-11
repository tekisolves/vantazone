// THE LOOK (art bible §2): painted light instead of computed light.
// Arcane paints light and shadow into the textures; we get close in real time, for free, with one shader trick:
// take Babylon's normal lighting result and REPAINT it as 3 tones (cool shadow, mid, warm light), with the edge between
// them broken up by brush-stroke noise in world space, plus a soft rim of light on the silhouettes and a little paint
// grain. Shadows are never black (always cool blue-violet), highlights are warm: the colour rule of painters.
// Works on every mesh (buildings, props, characters, skinned or not), keeps Babylon's shadows and fog.
// Cost: a handful of maths per pixel, no textures. Same shader on LOW (no extra passes).
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const DEFS = `
// small value noise (no texture needed)
float pHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float pNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(pHash(i),pHash(i+vec3(1,0,0)),f.x),mix(pHash(i+vec3(0,1,0)),pHash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(pHash(i+vec3(0,0,1)),pHash(i+vec3(1,0,1)),f.x),mix(pHash(i+vec3(0,1,1)),pHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
// (the tone uniforms pShadow/pMid/pLight/pRim/pStroke are declared by AddUniform below)
`;
// at this point the standard shader has: diffuseBase (all light + shadows reaching the pixel), baseColor * diffuseColor
// (the albedo), normalW, viewDirectionW, vPositionW, and color (its own result, which we replace)
const REPAINT = `
{vec3 alb=baseColor.rgb*diffuseColor;
 float L=clamp(dot(diffuseBase,vec3(.299,.587,.114)),0.,1.4);
 // brush strokes: stretched noise (long along the surface, short across) so the light edge looks painted, not computed
 vec3 sp=vPositionW*vec3(2.2,5.5,2.2);
 float n=pNoise(sp)*.65+pNoise(sp*3.7)*.35;
 float e=L+(n-.5)*pStroke;
 vec3 tone=mix(pShadow,pMid,smoothstep(.30,.40,e));          // shadow -> mid
 tone=mix(tone,pLight,smoothstep(.78,.88,e));                 // mid -> light
 float rim=pow(1.-clamp(dot(normalW,viewDirectionW),0.,1.),3.)*smoothstep(.2,.6,L);
 color.rgb=alb*tone+pRim*rim*alb*1.6;
 color.rgb*=1.+(pNoise(vPositionW*26.)-.5)*.07;}               // paint grain (fades out with fog anyway)
`;
export const TONES = {
  shadow: new Color3(.36, .40, .62),   // cool blue-violet, never black
  mid:    new Color3(.86, .85, .89),
  light:  new Color3(1.32, 1.18, .98), // warm sun
  rim:    new Color3(.95, .85, .70),
};
// albedo: a Color3 (flat colour) or null when the mesh carries its own colours (vertex colours).
export function painterly(scene, name, albedo = null, opts = {}) {
  const m = new CustomMaterial(name, scene);
  m.diffuseColor = albedo || new Color3(1, 1, 1);
  m.specularColor = new Color3(0, 0, 0);
  // (opts.shadow / mid / light / rim override the world tones: characters get a lifted shadow and a stronger rim, see chars.js)
  m.AddUniform('pShadow', 'vec3', opts.shadow || TONES.shadow); m.AddUniform('pMid', 'vec3', opts.mid || TONES.mid);
  m.AddUniform('pLight', 'vec3', opts.light || TONES.light); m.AddUniform('pRim', 'vec3', opts.rim || TONES.rim);
  m.AddUniform('pStroke', 'float', opts.stroke ?? .22);
  m.Fragment_Definitions(DEFS);
  m.Fragment_Before_Fog(REPAINT);
  return m;
}
