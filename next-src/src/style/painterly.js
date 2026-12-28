// THE LOOK (art bible §2): painted light instead of computed light.
// Arcane paints light and shadow into the textures; we get close in real time, for free, with one shader trick:
// take Babylon's normal lighting result and REPAINT it as 3 tones (cool shadow, mid, warm light), with the edge between
// them broken up by brush-stroke noise in world space, plus a soft rim of light on the silhouettes and a little paint
// grain. Shadows are never black (always cool blue-violet), highlights are warm: the colour rule of painters.
// Works on every mesh (buildings, props, characters, skinned or not), keeps Babylon's shadows and fog.
// Cost: a handful of maths per pixel, no textures. Same shader on LOW (no extra passes).
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { COMIC } from './ink.js';
import { CAPS } from './caps.js';
import { shade } from '../world/shade.js';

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
vec2 pNoise2(vec2 p){return vec2(pNoise(vec3(p.x,0.,p.y)),pNoise(vec3(p.x+37.,5.,p.y+11.)));}   // two noises at once
// (the tone uniforms pShadow/pMid/pLight/pRim/pStroke are declared by AddUniform below)
`;
// at this point the standard shader has: diffuseBase (all light + shadows reaching the pixel), baseColor * diffuseColor
// (the albedo), normalW, viewDirectionW, vPositionW, and color (its own result, which we replace)
// 0.43 PHONES: the same noise as ONE texture read instead of 8 hashes and 7 blends (the ground alone used 7 noises = 56 hashes
// for every pixel on screen). A 64 x 64 random picture, smoothly sampled, IS value noise.
let LITE = false; export const setPaintLite = on => { LITE = on; };
const DEFS_LITE = `float pNoise(vec3 x){return texture2D(pTex,(x.xz+x.y*vec2(.73,.41)+.5)/64.).r;}
float pFade(float freq,float dist){return 1.-smoothstep(.25,.5,freq*dist*pPx);}
vec2 pNoise2(vec2 p){return texture2D(pTex,(p+.5)/64.).rg;}
`;
const noiseTex = new WeakMap();
export function noise(scene) { if (!noiseTex.has(scene)) { const d = new Uint8Array(64 * 64 * 4); let r = 9; for (let i = 0; i < d.length; i++) { r = r * 16807 % 2147483647; d[i] = r & 255; }
  const t = RawTexture.CreateRGBATexture(d, 64, 64, scene, false, false, 2); t.wrapU = t.wrapV = 1; noiseTex.set(scene, t); } return noiseTex.get(scene); }
// 0.43 INK on round things (trees, rocks, hills): the last pixels before a surface turns away from you are drawn in ink. No
// extra triangles. (A coarse shape can show you a sliver of its far side: ink stops there instead of flooding it black.) Same rules as the pen in ink.js: heavier on the shaded side, finer with distance, lost in the haze.
const INK = `{float iv=dot(normalW,viewDirectionW),iw=max(fwidth(iv),1e-4),is=.5-.5*dot(normalW,vec3(.32,.82,.47));
 float ip=mix(2.9,1.1,clamp(pD/55.,0.,1.))*(.45+1.15*is)*(.8+.4*pNoise(vPositionW*3.));
 color.rgb=mix(color.rgb,color.rgb*vec3(.38,.34,.40),(1.-smoothstep(ip*.55,ip,iv/iw))*smoothstep(-ip*1.3-1.5,-ip*.7,iv/iw)*pInk*(1.-smoothstep(pGround>0.?70.:130.,pGround>0.?120.:220.,pD)));}
`;
const REPAINT = `
{vec3 alb=baseColor.rgb*diffuseColor;
 float pD=distance(vPositionW,vEyePosition.xyz);
 if(pGround>0.){                                               // GROUND detail (0.8): no textures, just layered world-space noise
  vec3 w=vPositionW;
  float macro=pNoise(w*vec3(.035,0.,.035))*.6+pNoise(w*vec3(.11,0.,.11))*.4;      // big patches: lusher / drier ground
  // 0.115 DABS, not blur: two sizes of brush dab, each a flat patch with its own edge (a third of a tone lighter or darker), so the ground
  // looks laid down by hand. (It used to be a soft criss-cross noise, which on a phone smeared into streaks.)
  vec2 da=pNoise2(w.xz*.42),db1=pNoise2(w.xz*1.9+da*1.3); float aw=.02+pD*pPx*1.6,bw=.03+pD*pPx*6.;
  float big=smoothstep(.56-aw,.56+aw,da.x)-smoothstep(.44+aw,.44-aw,da.x),dab=(smoothstep(.62-bw,.62+bw,db1.x)-smoothstep(.36+bw,.36-bw,db1.x))*pFade(1.9,pD);
  alb*=(.70+.60*macro)*(1.+.12*big)*(1.+.10*dab);
  alb=mix(alb,alb*vec3(1.06,1.02,.86),smoothstep(.55,.8,macro)*pGround);        // dry patches turn warmer
  /*WOODS*/
 }
 /*ROCK*/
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
 /*DEPTH*/
 /*INK*/
 /*HATCH*/}
`;
// 0.114 the painted shadows of phones (world/shade.js): what lies in the shade loses the sun and keeps the cool light of the sky. Only things
// that face up and lie no higher than `top` wear them (a street does, the roof above it doesn't)
const SHADE_IN = top => ` {vec2 su=(vPositionW.xz-shBox.xy)*shBox.z,se=abs(su-.5);float sh=texture2D(shMap,su).r*(1.-smoothstep(.40,.495,max(se.x,se.y)))*smoothstep(.35,.6,abs(normalize(vNormalW).y))*shBox.w${top === true ? '' : `*step(vPositionW.y,${top.toFixed(2)})`};db=mix(db,max(db*vec3(.32,.38,.46),vec3(.22,.28,.33)*pAmb.x),sh);}   // (never black: the art bible's cool shade is the floor)
`;
// 0.119 THREE GROUNDS, the oldest trick in landscape painting (Leonardo called it the perspective of colour; Ghibli backgrounds are built on it):
//   NEAR    where the fight is: full colour, a touch richer and a touch more contrast
//   MIDDLE  cooler, paler in the shadows, less colour: it steps back behind a fighter, so a person always stands out
//   FAR     the haze does that already (the fog)
// It is a tint worked out from the distance, inside the paint that was running anyway. aNear / aFar = where the middle ground begins and ends (m)
const DEPTH = `{float af=smoothstep(16.,85.,pD),an=1.-smoothstep(5.,24.,pD),al=dot(color.rgb,vec3(.299,.587,.114));
  color.rgb=mix(vec3(al),color.rgb,1.+.12*an-.26*af);                                      // colour: more near, less further back
  color.rgb*=mix(1.,.94+.12*smoothstep(.12,.6,al),an);                                      // contrast: only near
  color.rgb=mix(color.rgb,color.rgb*vec3(.90,1.,1.10)+vec3(.030,.052,.070)*pAmb.x*(1.-smoothstep(.1,.7,al)),af);}`;   // air: shadows lift toward blue
// 0.118 STONE, the way it is inked and painted by hand: flat planes in two tones, a few cracks (a dark line that wanders and runs dry, with a thin
// lit lip under it), light on whatever faces up, and moss with a clean edge where rain would sit. All worked out from where the point is.
//   size = how big the features are (1 = a boulder, .2 = a mountain)   gate = GLSL: how much this point is stone (0..1)   moss = how much of it
export const stone = (size, gate, moss = 1) => `{float gt=${gate};if(gt>.01){vec3 sw=vPositionW*${size.toFixed(3)};float ff=${size.toFixed(3)}*pD*pPx,na=1.-smoothstep(.10,.30,ff*2.);
  float s1=pNoise(sw*vec3(.9,1.5,.9)+3.),s2=pNoise(sw*vec3(.55,.35,.55)+9.),s3=pNoise(sw*2.1+s2*1.6);float sa=.02+ff*2.;
  alb*=1.+gt*(.13*(smoothstep(.55-sa,.55+sa,s1)-.5)+.10*(smoothstep(.60-sa,.60+sa,s3)-.5)*na);                                   // planes, dabbed in
  float px=pD*pPx,cr=abs(s2-.5)/max(fwidth(s2),1e-5)*px,run=smoothstep(.46,.62,s3),cw=${(.034 / size ** .72).toFixed(3)}*(.5+s1);             // (cr = metres to the line, so a crack is as thin as a pen however the stone lies)
  float ck=(1.-smoothstep(cw,cw+px*1.5,cr))*run,lp=(1.-smoothstep(cw*2.4,cw*3.4+px,cr))*run*(1.-ck),fine=1.-smoothstep(cw*1.5,cw*5.,px);
  alb*=1.-gt*fine*(.50*ck-.13*lp);                                                                                                  // cracks, and the lit lip beside them
  float upw=smoothstep(.30,.85,normalW.y);alb*=1.+gt*.20*upw;alb=mix(alb,alb*vec3(1.05,1.01,.93),gt*upw);
  float ms=smoothstep(.60,.66+sa,s1*.62+upw*.52-.10)*upw*gt*${moss.toFixed(2)};alb=mix(alb,vec3(.33,.46,.27)*(.85+.4*s3),ms);}}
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
  const inked = opts.ink ?? 1; m.AddUniform('pInk', 'float', inked); if (LITE) m.AddUniform('pTex', 'sampler2D', noise(scene));
  m.Fragment_Definitions((LITE ? DEFS_LITE : DEFS) + COMIC); const hatch = CAPS.lowp ? 0 : opts.hatch ?? (inked && !opts.ground ? 1 : 0);   // 0.49 comic hatching deep in the shade (style/ink.js COMIC); not on the ground or grass
  const sm = opts.shade && shade(); if (sm) { m.AddUniform('shMap', 'sampler2D', sm.tex); m.AddUniform('shBox', 'vec4', sm.box); }
  const PAINT = REPAINT.replace(' float L=clamp(', (sm ? SHADE_IN(opts.shade) : '') + ' float L=clamp(').replace('/*HATCH*/', hatch ? 'color.rgb=comicInk(color.rgb,normalW,normalW,vPositionW*.22,1.-smoothstep(.12,.55,L),normalW,pD,.8,1.);' : '').replace('/*INK*/', inked ? INK : '').replace('/*WOODS*/', opts.woods || '').replace('/*ROCK*/', opts.rock || '').replace('/*DEPTH*/', opts.depth === 0 ? '' : DEPTH);
  // opts.floor: the least light a surface gets from its own facing (foliage: leaf cards face every way; painted trees are
  // lit as one mass, so no card goes black just because it points away from the sun)
  m.Fragment_Before_Fog(opts.floor ? PAINT.replace('float L=clamp(dot(db,vec3(.299,.587,.114)),0.,1.6);', `float L=max(${opts.floor.toFixed(2)}*pAmb.x,clamp(dot(db,vec3(.299,.587,.114)),0.,1.6));`) : PAINT);
  return m;
}
