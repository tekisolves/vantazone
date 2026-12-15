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
// Per vertex (uv2): x = gloss, y = metal (tints the reflections with its own colour). Gloss 0 = a glowing sight dot.
// Cost: one texture, about 40 lines of maths on the few pixels a gun covers. Same on every tier.
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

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
 if(gl<.02)c=alb*1.45;                                               // sight dots glow
 color.rgb=c;}
`;
export function gunPaint(scene, name, file) {
  const m = new CustomMaterial(name, scene);
  m.diffuseTexture = new Texture(file, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);   // (invertY off: glTF texture layout)
  m.diffuseTexture.anisotropicFilteringLevel = 4;
  m.diffuseColor = new Color3(1, 1, 1); m.specularColor = new Color3(0, 0, 0);
  const sunDir = new Vector3(0, -1, 0), sunCol = new Color3(1, 1, 1), sky = new Color3(.8, .9, 1), ground = new Color3(.5, .5, .4);
  m.AddUniform('gSunDir', 'vec3', sunDir); m.AddUniform('gSunCol', 'vec3', sunCol); m.AddUniform('gSky', 'vec3', sky); m.AddUniform('gGround', 'vec3', ground);
  m.AddAttribute('uv2');
  m.Vertex_Definitions('#ifndef UV2\nattribute vec2 uv2;\n#endif\nvarying vec2 vGun;'); m.Vertex_MainEnd('vGun=uv2;');
  m.Fragment_Definitions('varying vec2 vGun;'); m.Fragment_Before_Fog(SHADE);
  // follow the world's own sun and sky light (the day cycle moves them)
  scene.onBeforeRenderObservable.add(() => { for (const l of scene.lights) {
    if (l.getClassName() === 'DirectionalLight') { sunDir.copyFrom(l.direction).normalize(); l.diffuse.scaleToRef(Math.min(1, l.intensity / 2.4), sunCol); }
    else if (l.getClassName() === 'HemisphericLight') { l.diffuse.scaleToRef(Math.min(1, l.intensity / 1.25), sky); l.groundColor.scaleToRef(Math.min(1, l.intensity / 1.25) * .8, ground); } } });
  return m;
}
