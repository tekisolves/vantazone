// PAINTED LIGHT for a character with real pictures on him (the Runner v5): the calm, painted look of a hand-drawn film, not plastic and not a hard cartoon.
//   - two soft tones: warm where the light falls, cool blue-grey where it doesn't, with a brushed edge between them
//   - skin lets red through at the edge of the shade, leather gets one soft highlight, cloth none
//   - a cool light from behind draws his outline against a dark place, and thin ink closes the shape (outline(), below)
//   - the thread of Vanta: one current that leaves his chest and runs out to hands and shoes. power 0..1 makes it brighter and quicker
// Pictures: color (sRGB), normal, and one mix picture: red = baked shade in the folds, green = how matte it is, blue = where the thread glows.
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Rendering/outlineRenderer';
// everybody shares one light: change it here (or per place) and all characters follow
export const PAINT = { key: new Vector3(-.55, .72, .62).normalize(), rim: new Vector3(.55, .35, -.80).normalize(), warm: new Color3(1.62, 1.44, 1.24), cool: new Color3(.40, .50, .70), under: new Color3(.30, .27, .30), rimCol: new Color3(.62, .86, 1.25), power: 0, t: 0 };
const LIGHT = `
{vec3 alb=pow(max(baseColor.rgb,vec3(0.)),vec3(2.2)),N=normalize(normalW),G=normalize(vNormalW),V=viewDirectionW;vec3 mx=texture2D(mixTex,vMixUV).rgb;
 if(lining>.5&&(gl_FrontFacing==(lining>1.5))&&(vHome.y<.45||(vHome.y>1.50&&abs(vHome.x)<.2)||V.y<-.12)){alb=vec3(.150,.0050,.0105)*(.75+.5*mx.r);mx=vec3(.72,.85,0.);}      // the inside of his clothes: crimson
 float ao=mix(1.,mx.r,.9),matte=mx.g,skin=isSkin*smoothstep(.02,.07,alb.r-alb.b);
 float sun=clamp(shadow,0.,1.);                                                                         // his own hood, hair and arms shade him
 float br=(texture2D(mixTex,vMixUV*3.7).r-.8)*.05;                                                      // (the brush: the edge of the shade is never a ruler line)
 float h=dot(N,pKey)*.5+.5-(1.-ao)*.22+br;h=min(h,mix(.36,1.,sun)+.04*skin);
 float a=smoothstep(.40,.62,h),b=smoothstep(.70,.96,h);float lit=a*.74+b*.26;                         // shade, light, and a little more where it faces the light
 vec3 k=vec3(lit);k.r=mix(k.r,smoothstep(.35,.635,h)*.74+b*.26,skin);
 vec3 amb=mix(pUnder,pCool,N.y*.5+.5)*mix(.35,1.,ao)*mix(1.,1.25,skin);
 vec3 c=alb*(amb+pWarm*k);
 c+=vec3(.0035,.0042,.0062)*(1.-skin)*(.4+.6*ao)*(.5+.5*N.y);                                           // black cloth is never a hole
 vec3 H=normalize(pKey+V);float g=pow(max(dot(N,H),0.),mix(60.,10.,matte));c+=pWarm*g*a*mix(.16,.004,smoothstep(.40,.82,matte))*mix(1.,.45,skin);
 float f=1.-clamp(dot(N,V),0.,1.),r=max(dot(N,pRim),0.);c+=pRimC*pow(f,2.6)*r*(.05+alb*1.1)*ao*mix(1.,.8,skin);
 float way=abs(vHome.x)*1.1+abs(vHome.y-1.40),p=pow(.5+.5*sin(way*5.2-pTime*(1.5+3.*pPower)),4.);
 float glow=smoothstep(.16,.62,mx.b);vec3 van=mix(vec3(.05,.42,1.55),vec3(.55,1.1,1.9),clamp(p*.6+pPower*.5,0.,1.));
 c=c*(1.-.8*glow)+van*glow*(.55+.75*p+1.3*pPower);
 color.rgb=pow(max(c,vec3(0.)),vec3(.4545));}
`;
export function painted(scene, name, { color, normal, mix, skin = 0, bump = 1, lining = 0 }) {
  const m = new CustomMaterial(name, scene); m.diffuseTexture = color; if (normal) { m.bumpTexture = normal; normal.level = bump; } m.specularColor = new Color3(0, 0, 0); m.useAlphaFromDiffuseTexture = false;
  m.AddUniform('mixTex', 'sampler2D', mix); for (const [n, v] of [['pKey', PAINT.key], ['pRim', PAINT.rim], ['pWarm', PAINT.warm], ['pCool', PAINT.cool], ['pUnder', PAINT.under], ['pRimC', PAINT.rimCol]]) m.AddUniform(n, 'vec3', v);
  for (const n of ['pPower', 'pTime', 'isSkin', 'lining']) m.AddUniform(n, 'float', 0);
  m.Vertex_Definitions('varying vec3 vHome;varying vec2 vMixUV;'); m.Vertex_MainEnd('vHome=position;vMixUV=uv;'); m.Fragment_Definitions('varying vec3 vHome;varying vec2 vMixUV;');
  m.Fragment_Before_Fog(LIGHT); m.onBindObservable.add(() => { const e = m.getEffect(); e.setFloat('pPower', PAINT.power); e.setFloat('pTime', PAINT.t); e.setFloat('isSkin', skin); e.setFloat('lining', lining); });
  return m;
}
// thin ink round the shape: hair-thin close up, never thicker than a line far off
export function outline(mesh, width = .0016, hex = '#0b0a10') { mesh.renderOutline = true; mesh.outlineWidth = width; mesh.outlineColor = Color3.FromHexString(hex); }
