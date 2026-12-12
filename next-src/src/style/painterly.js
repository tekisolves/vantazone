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
// 0.10 ANTI-ALIASED NOISE: a noise pattern finer than a pixel turns into flickering salt-and-pepper ("grainy", worst at
// phone resolution). So every noise layer fades out once its features get smaller than ~2 pixels at that distance
// (the classic "frequency clamping" from Inigo Quilez / GPU Gems 2 ch. 26, done with distance, no derivatives needed).
// pPx = how big one pixel is per metre of distance (set from the screen, see setPixelFootprint).
float pFade(float freq,float dist){return 1.-smoothstep(.25,.5,freq*dist*pPx);}
// (the tone uniforms pShadow/pMid/pLight/pRim/pStroke are declared by AddUniform below)
`;
// at this point the standard shader has: diffuseBase (all light + shadows reaching the pixel), baseColor * diffuseColor
// (the albedo), normalW, viewDirectionW, vPositionW, and color (its own result, which we replace)
const REPAINT = `
{vec3 alb=baseColor.rgb*diffuseColor;
 float pD=distance(vPositionW,vEyePosition.xyz);
 if(pGround>0.){                                               // GROUND detail (0.8): no textures, just layered world-space noise
  vec3 w=vPositionW;
  float macro=pNoise(w*vec3(.035,0.,.035))*.6+pNoise(w*vec3(.11,0.,.11))*.4;      // big patches: lusher / drier ground
  float mid=mix(.5,pNoise(w*vec3(.6,0.,.6)),pFade(.6,pD));                         // clumps
  float blade=mix(.5,pNoise(w*vec3(5.5,0.,1.4))*.5+pNoise(w*vec3(1.4,0.,5.5))*.5,pFade(5.5,pD));   // criss-cross grain, like grass blades
  alb*=(.70+.60*macro)*(.90+.20*mid)*(.92+.16*blade)*pGround+(1.-pGround);
  alb=mix(alb,alb*vec3(1.06,1.02,.86),smoothstep(.55,.8,macro)*pGround);        // dry patches turn warmer
 }
 // light is normalised so full sun + sky = about 1.3 and sky-only shade = about 0.35 (Babylon's light sum is ~3.9 in full sun)
 vec3 db=diffuseBase*pLScale;
 float L=clamp(dot(db,vec3(.299,.587,.114)),0.,1.6);
 // brush strokes: stretched noise (long along the surface, short across) so the light edge looks painted, not computed
 vec3 sp=vPositionW*vec3(2.2,5.5,2.2);
 float n=mix(.5,pNoise(sp),pFade(5.5,pD))*.65+mix(.5,pNoise(sp*3.7),pFade(20.,pD))*.35;
 float e=L+(n-.5)*pStroke;
 // 0.8: SOFT tones (wide bands) mixed with the REAL light, so texture detail, shadow shapes and the sky fill survive.
 // (0.7 forced everything into 3 flat tones, which threw away the detail of the textured kits and looked cheap.)
 vec3 tone=mix(pShadow,pMid,smoothstep(.16,.58,e));
 tone=mix(tone,pLight,smoothstep(.72,1.2,e));
 vec3 real=db*vec3(.97,.97,1.)+pShadow*.1;
 vec3 lit=mix(tone,real,pReal);
 float rim=pow(1.-clamp(dot(normalW,viewDirectionW),0.,1.),3.)*smoothstep(.2,.6,L);
 color.rgb=alb*lit+pRim*rim*alb*1.4;
 color.rgb*=1.+(pNoise(vPositionW*26.)-.5)*.05*pFade(26.,pD);}  // paint grain, only up close where it reads as texture
`;
// pixel footprint shared by every painted material: 2*tan(fov/2) / rendered screen height (pixels)
const PX = { v: .002, mats: [] };
export function setPixelFootprint(fov, heightPx) { PX.v = 2 * Math.tan(fov / 2) / Math.max(200, heightPx);
  for (const m of PX.mats) if (m._newUniformInstances) m._newUniformInstances['float-pPx'] = PX.v; }
export const TONES = {
  shadow: new Color3(.64, .73, .77),   // 0.16: Signal Coast teal-grey, ~70% bright: you see into every shadow (the day cycle moves it per mood)
  mid:    new Color3(.86, .85, .89),
  light:  new Color3(1.32, 1.18, .98), // warm sun
  rim:    new Color3(.95, .85, .70),
  amb:    new Color3(1, 1, 1),         // (0.16) x: ambient level for the foliage light floor, set by the day cycle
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
  m.AddUniform('pReal', 'float', opts.real ?? .5);       // how much of the real (computed) light shows through the painted tones
  m.AddUniform('pGround', 'float', opts.ground ?? 0);
  m.AddUniform('pLScale', 'float', opts.lscale ?? .34);  // light normaliser (see REPAINT)    // 1 = ground detail noise (terrain)
  m.AddUniform('pPx', 'float', PX.v); PX.mats.push(m);
  m.AddUniform('pAmb', 'vec3', TONES.amb);   // 0.16: x = how much of the 'floor' light foliage keeps (the day cycle lowers it at night)
  m.Fragment_Definitions(DEFS);
  // opts.floor: the least light a surface gets from its own facing (foliage: leaf cards face every way; painted trees are
  // lit as one mass, so no card goes black just because it points away from the sun)
  m.Fragment_Before_Fog(opts.floor ? REPAINT.replace('float L=clamp(dot(db,vec3(.299,.587,.114)),0.,1.6);', `float L=max(${opts.floor.toFixed(2)}*pAmb.x,clamp(dot(db,vec3(.299,.587,.114)),0.,1.6));`) : REPAINT);
  return m;
}
