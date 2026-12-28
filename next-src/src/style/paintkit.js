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
// 0.43 WALLS, the way a manga background is drawn: a big plain wall isn't covered in bricks, it gets a line at each floor and a
// few bricks here and there, and your eye does the rest. Lighter toward the roof, dirtier at the foot, so it isn't one flat brown.
const WALL = `
{vec3 wn=normalize(vNormalW);float up=1.-smoothstep(.25,.5,abs(wn.y));float wd=distance(vPositionW,vEyePosition.xyz);
 if(up>.01&&wd<150.){vec2 w=vec2(abs(wn.x)>abs(wn.z)?vPositionW.z:vPositionW.x,vPositionW.y);float aa=max(fwidth(w.y),.001);
  baseColor.rgb*=mix(1.,mix(1.02,1.75,smoothstep(0.,26.,w.y))*(.90+.22*pNoise(vec3(w*.16,3.))),up);
  float fy=abs(fract(w.y/3.4+.5)-.5)*3.4;float fl=(1.-smoothstep(.022,.022+aa*1.3,fy))*smoothstep(.34,.56,pNoise(vec3(w.x*.22,floor(w.y/3.4+.5)*7.,1.)));                                        // a line at each floor, broken like a pen running dry
  vec2 cell=floor(w/vec2(3.1,1.7));float ro=fract(sin(dot(cell,vec2(12.99,78.23)))*43758.5);
  vec2 b=vec2(w.x/.52+.5*mod(floor(w.y/.24),2.),w.y/.24);vec2 f=abs(fract(b)-.5),in2=smoothstep(.5,.30,abs(fract(w/vec2(3.1,1.7)+.0*ro)-.5));
  float br=max(smoothstep(.42,.47,f.y),smoothstep(.455,.48,f.x))*step(.80,ro)*step(.45,fract(sin(dot(floor(b),vec2(3.1,7.7)))*917.3)+in2.x*in2.y*.45);   // a patch of bricks, broken at its edge
  float ink=max(fl*.55,br*.50*(1.-smoothstep(.04,.11,aa)))*up*(1.-smoothstep(60.,150.,wd));
  baseColor.rgb*=mix(vec3(1.),vec3(.46,.42,.48),ink);}}
`;
// 0.116 EVERY HOUSE ITS OWN COLOUR. The kit has one brick for the whole town. Here the brick (whatever is clearly red) is repainted in the
// plaster colour of the house it belongs to, dark ironwork is lifted to a readable slate, stone trim goes to bone. Which house: a small picture
// of the town seen from above, each house filled with its colour (town.js coats). The foot of a wall is worn, the top catches the sky
const COAT = (c, trim) => `
{vec3 hn=normalize(vNormalW);vec3 co=texture2D(coatMap,(vPositionW.xz-hn.xz*1.2-vec2(${c.x.toFixed(1)},${c.z.toFixed(1)}))/${c.size.toFixed(1)}).rgb;
 float cl=dot(baseColor.rgb,vec3(.299,.587,.114)),red=smoothstep(1.04,1.32,(baseColor.r+.02)/(baseColor.b+.02));
 float hy=vPositionW.y-${c.y.toFixed(1)};vec3 plaster=mix(co,vec3(.82,.78,.70),${trim ? '.82' : 'smoothstep(.24,.42,cl)*.85'})*(${trim ? '.62+1.3' : '.80+1.0'}*cl)*mix(.86,1.10,smoothstep(0.,22.,hy))*(.93+.14*pNoise(vec3(vPositionW.xz*.35,hy*.22)));
 plaster=mix(plaster,plaster*vec3(.74,.78,.80),smoothstep(1.9,.2,hy+pNoise(vPositionW*1.1)*1.2)*.8);
 baseColor.rgb=mix(baseColor.rgb*vec3(1.14,1.18,1.26)+vec3(.040,.048,.058),plaster,red*step(-.1,hy));}
`;
// 0.44 LIT WINDOWS: as it gets dark about half the rooms switch on a warm light (which half never changes: it's worked out from the place)
const LIT = `
{vec3 rc=floor(vPositionW/vec3(3.6,3.4,3.6)+.5);float on=step(.48,fract(sin(dot(rc,vec3(12.99,78.23,37.72)))*43758.5));baseColor.rgb*=mix(vec3(1.),mix(vec3(.8),vec3(7.5,4.9,2.2),on),smoothstep(.85,.45,pAmb.x));}
`;
// opts per kit: detail (0 = flat colour, 1 = full texture), blur (mip bias), sat (1 = texture's own saturation), stroke, real (see painterly.js)
export function paintKit(scene, materials, opts = {}) {
  const map = new Map(), coated = n => opts.coats && !/Fake|InteriorFloor|Asphalt|Street|Dirt|Glass/i.test(n);
  for (const src of materials) {
    if (!/PBR/.test(src.getClassName()) || !src.albedoTexture) continue;
    if (/Glass/i.test(src.name)) continue;                                  // glass stays glossy PBR (blended)
    const leaf = /Leaves|Flower|Fern|Grass|Plant/i.test(src.name), decal = /Decal/i.test(src.name);
    const m = painterly(scene, 'paint_' + src.name, src.albedoColor ? src.albedoColor.clone() : new Color3(1, 1, 1),
      { stroke: opts.stroke ?? .16, real: opts.real ?? .32, ink: 0, shade: leaf ? 0 : opts.shade, shadow: opts.shadow || TONES.shadow, floor: leaf ? .55 : coated(src.name) ? .46 : 0 });   // (0.16: the shared, day-cycle-driven shadow tone)   // (lifted violet shadow: textured albedos are darker than the terrain's, and shaded walls went black)
    m.diffuseTexture = src.albedoTexture;
    m.Fragment_Custom_Diffuse(SIMPLIFY(leaf ? .85 : (opts.detail ?? .5), opts.blur ?? 1.2, opts.sat ?? .85) + (opts.walls && !decal && !/Fake|InteriorFloor|Asphalt|Street|Dirt/i.test(src.name) ? (coated(src.name) ? WALL.replace('mix(1.02,1.75,smoothstep(0.,26.,w.y))*(.90+.22*pNoise(vec3(w*.16,3.)))', '1.') : WALL) : '') + (coated(src.name) && !decal ? COAT(opts.coats, /Ornament/i.test(src.name)) : '') + (/Fake/i.test(src.name) ? LIT : ''));
    const gain = (opts.gain || {})[Object.keys(opts.gain || {}).find(k => src.name.includes(k))] || 1;   // per-material brightness (dark source textures)
    if (gain.length) m.diffuseColor.copyFromFloats(...gain); else if (gain !== 1) m.diffuseColor.scaleInPlace(gain);   // (a number, or one per colour)
    if (coated(src.name) && !decal) m.AddUniform('coatMap', 'sampler2D', opts.coats.tex);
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
