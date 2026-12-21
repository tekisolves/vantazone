// WEAPON LOOK (0.40): how the painted guns are lit. The brush strokes, the worn edges and the soft light are already IN
// the texture (tools/gun/paint.py, the way Arcane's models are textured); this shader adds the part that has to move.
// After Valve's "Illustrative Rendering in Team Fortress 2" (Mitchell, Francke, Eng, NPAR 2007):
//  - WARPED DIFFUSE: the sun's light goes through our painted ramp: cool violet shade, a warm band where light turns to
//    shadow, warm light. Same tones as the hero's shader (toon.js), so gun and hero belong together
//  - SPECULAR driven by the paint: a tight highlight + a broad soft one; where the paint is bright it shines more, so
//    the shine breaks up along the brush strokes instead of sliding over them like plastic
//  - RIM light by Fresnel, (1 - n.v)^4, stronger on faces that point up (the sky)
//  - SKY REFLECTION: metal only looks like metal when it reflects something. Two colours and a horizon line stand in for
//    the world (the scene's own sky and ground light, so it follows the time of day)
// Per vertex (uv2): x = gloss, y = metal (tints the reflections with its own colour). Gloss 0 = light: metal 0 a sight dot, .7 the Vanta in the
// CELL (it empties from the top, boils, and goes from teal through gold to white hot as you spend it), 1 the CHANNEL it runs along (0.71): a
// steady glow, and with every shot a pulse of light that you can follow from the cell to the muzzle. A hot barrel glows by itself.
// Cost: one texture, about 40 lines of maths on the few pixels a gun covers. Same on every tier.
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';

const SHADE = `
{vec3 alb=baseColor.rgb, N=normalW, V=viewDirectionW;
 const vec3 LUM=vec3(.299,.587,.114);
 float L=dot(diffuseBase*.34,LUM);                                   // how lit this pixel is (sun x shadow + sky)
 float band=smoothstep(.40,.78,L), gl=vGun.x, me=vGun.y;
 vec3 sh=alb*vec3(.72,.71,.80)*clamp(L/.38,.35,1.1);                  // shade: cool, never black
 vec3 c=mix(sh,alb*vec3(1.10,1.05,.97)*clamp(L,.8,1.2),band);
 c+=alb*vec3(.26,.10,.02)*(1.-abs(band*2.-1.))*.45;                   // warm band where light turns to shadow
 float paint=dot(alb,LUM), g=gl*mix(.45,1.3,smoothstep(.12,.7,paint));   // gloss comes from the paint
 vec3 tint=mix(vec3(1.),min(alb*1.9,vec3(1.3)),me);
 float nv=clamp(dot(N,V),0.,1.), F=pow(1.-nv,4.), dim=clamp(L,.3,1.);
 vec3 R=reflect(-V,N);                                               // what the metal 'sees': ground, horizon, sky
 vec3 env=mix(gGround,gSky,smoothstep(-.22,.30,R.y))*.5+gSky*.45*exp(-pow((R.y-.10)/.13,2.));
 c=mix(c,c*.78+env*tint*dim*.52,g*(.25+.45*me));
 c+=env*F*g*.45*dim;
 vec3 H=normalize(V-gSunDir); float nh=max(dot(N,H),0.);              // the sun's highlight: tight + broad
 c+=gSunCol*tint*band*g*(smoothstep(.30,.70,pow(nh,mix(18.,80.,gl)))*.75+pow(nh,9.)*.16);
 c+=vec3(1.05,.92,.74)*smoothstep(.30,.75,F)*(.35+.65*clamp(N.y,0.,1.))*(alb*.7+.15)*mix(.45,1.,band);   // rim
 float hot=gHeat.x*gHeat.x*smoothstep(gHeat.y,gHeat.z,vGp.y)*smoothstep(.030,.010,length(vGp.xz-vec2(-.032,.0905)));
 c+=vec3(1.5,.42,.08)*hot*(.6+.4*me);                                 // the barrel, after a long burst
 if(gl<.02){ if(me<.3)c=alb*1.45;                                    // sight dots glow
  else{ vec3 enC=gEn.rgb; float t=gHeat.w;
   if(me>.9){ float d=vGp.y-gPulse.x, run=exp(-d*d/(d>0.?.0004:.0060))*gPulse.y;   // a bright head, a tail behind it
    float br=.80+.20*sin(vGp.y*70.-t*5.); c=enC*(.28+1.05*gEn.a*br)+vec3(1.,.97,.9)*run*1.7+enC*run*2.; }
   else{ float top=mix(gCell.x,gCell.y,gEn.a), w=.0016*sin(vGp.y*260.+t*7.)+.0012*sin(vGp.x*310.-t*5.), full=smoothstep(.0014,-.0014,vGp.z-top-w);   // how full it is, with a surface that moves
    float boil=.5+.5*sin(vGp.z*190.-t*(6.+16.*gHeat.x)+sin(vGp.y*150.+t*3.)*2.);
    vec3 dreg=mix(vec3(.05,.035,.09),vec3(1.5,.50,.12),gHeat.x);       // what is left when it is spent: dark glass, or embers
    c=mix(dreg*(.7+.5*boil),enC*(1.05+.5*boil)+.12,full)+enC*exp(-abs(vGp.z-top)*420.)*.8; c*=(.75+.35*nv); c+=vec3(1.)*pow(1.-nv,3.)*.25; } } }
 color.rgb=c;}
`;
export function gunPaint(scene, name, file) {
  const m = new CustomMaterial(name, scene);
  m.diffuseTexture = new Texture(file, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);   // (invertY off: glTF texture layout)
  m.diffuseTexture.anisotropicFilteringLevel = 4;
  m.diffuseColor = new Color3(1, 1, 1); m.specularColor = new Color3(0, 0, 0);
  const sunDir = new Vector3(0, -1, 0), sunCol = new Color3(1, 1, 1), sky = new Color3(.8, .9, 1), ground = new Color3(.5, .5, .4);
  m.AddUniform('gSunDir', 'vec3', sunDir); m.AddUniform('gSunCol', 'vec3', sunCol); m.AddUniform('gSky', 'vec3', sky); m.AddUniform('gGround', 'vec3', ground);
  // the energy, set by world/gun.js: gEn colour + how full, gHeat heat / where the barrel starts and ends / time, gPulse where the pulse is + how bright, gCell bottom and top of the glass
  const en = { colour: new Color4(.44, .95, .87, 1), heat: new Vector4(0, .1, .24, 0), pulse: new Vector2(9, 0), cell: new Vector2(-.075, .03) }; m.energy = en;
  m.AddUniform('gEn', 'vec4', new Vector4(.44, .95, .87, 1)); m.AddUniform('gHeat', 'vec4', en.heat); m.AddUniform('gPulse', 'vec2', en.pulse); m.AddUniform('gCell', 'vec2', en.cell);
  m.onBindObservable.add(() => { const e = m.getEffect(); if (!e) return; e.setFloat4('gEn', en.colour.r, en.colour.g, en.colour.b, en.colour.a); e.setFloat4('gHeat', en.heat.x, en.heat.y, en.heat.z, en.heat.w); e.setFloat2('gPulse', en.pulse.x, en.pulse.y); e.setFloat2('gCell', en.cell.x, en.cell.y); });
  m.AddAttribute('uv2');
  m.Vertex_Definitions('#ifndef UV2\nattribute vec2 uv2;\n#endif\nvarying vec2 vGun;varying vec3 vGp;'); m.Vertex_MainEnd('vGun=uv2;vGp=position;');
  m.Fragment_Definitions('varying vec2 vGun;varying vec3 vGp;'); m.Fragment_Before_Fog(SHADE);
  // follow the world's own sun and sky light (the day cycle moves them)
  scene.onBeforeRenderObservable.add(() => { for (const l of scene.lights) {
    if (l.getClassName() === 'DirectionalLight') { sunDir.copyFrom(l.direction).normalize(); l.diffuse.scaleToRef(Math.min(1, l.intensity / 2.4), sunCol); }
    else if (l.getClassName() === 'HemisphericLight') { l.diffuse.scaleToRef(Math.min(1, l.intensity / 1.25), sky); l.groundColor.scaleToRef(Math.min(1, l.intensity / 1.25) * .8, ground); } } });
  return m;
}
