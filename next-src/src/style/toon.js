// CHARACTER LOOK (0.9.0): anime cel shading, done the way the good ones do it (Guilty Gear Xrd, GDC 2015), not the cheap way.
// The cheap way is a hard 2-tone step on raw normals: jagged, blotchy shadows that crawl over every fold and polygon.
// Ours:
//  - the light falls on SMOOTHED normals, with a ROUNDED face (baked offline: tools/bake_toon.py), so shadows come
//    in big, clean, readable shapes
//  - ONE crisp light/shadow edge, anti-aliased with the screen-space derivative (fwidth): sharp at any distance, never
//    jagged, never blurry
//  - the baked AO mask FORCES shadow into folds, armpits, under the collar: the shapes an artist would paint
//  - shadow colour is a HUE, not black: skin shadows go warm rose (light scattering in skin), cloth shadows go cool
//    violet (the sky). A thin warm band where light meets shadow on skin, like anime and Arcane
//  - a clean rim of light on the lit side of the silhouette: the character always separates from the background
//    (Riot's VALORANT clarity rule)
// Vertex colours: rgb = the character's real colours (made from the region scheme in chars.js),
//                 alpha = AO packed with a skin flag: skin .55 + ao * .45, everything else ao * .45.
// Cost: about the same as the painted world shader. No textures. Same on every tier.
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const SHADE = `
{vec3 alb=baseColor.rgb*diffuseColor;
 float a=vColor.a, skin=step(.5,a), ao=skin>.5?(a-.55)/.45:a/.45;
 vec3 db=diffuseBase*tLScale;
 float L=dot(db,vec3(.299,.587,.114));                          // how lit this pixel is (sun x shadow + sky)
 float e=min(L,mix(.15,1.6,smoothstep(.4,.75,ao)));               // folds are forced into shadow
#if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
 float w=max(fwidth(e)*.9,.012);                                  // anti-aliased edge: exactly one pixel wide at any distance
#else
 float w=.03;
#endif
 float band=smoothstep(tEdge-w,tEdge+w,e);
 float core=smoothstep(tEdge-.32,tEdge,e)*(1.-band);              // a soft lift just inside the shadow edge (depth, not flatness)
 vec3 tint=mix(tShadowCloth,tShadowSkin,skin);
 float amb=clamp(L/.38,.35,1.1);                                  // in a dark place the shadow side gets darker too
 vec3 sh=alb*tint*amb*(1.+core*.18);
 vec3 li=alb*tLit*clamp(L,.75,1.25);
 vec3 c=mix(sh,li,band);
 c+=alb*vec3(.30,.07,.0)*skin*(1.-abs(band*2.-1.))*.35;            // warm skin band at the light edge
 float f=1.-clamp(dot(normalW,viewDirectionW),0.,1.);
 c+=tRim*smoothstep(.58,.70,f)*mix(.4,1.,band)*(alb*.8+.12);      // rim light: full on the lit side, softer in shadow, so a character in shade still has an edge (silhouette first)
 c*=mix(.82,1.,ao);                                               // a whisper of the AO everywhere, so folds have weight even in sun
 color.rgb=c;}
`;
// opts: shadowCloth / shadowSkin / lit / rim (Color3), edge (where light turns to shadow), lscale (light normaliser, as painterly.js)
export function toon(scene, name, opts = {}) {
  const m = new CustomMaterial(name, scene);
  m.diffuseColor = new Color3(1, 1, 1); m.specularColor = new Color3(0, 0, 0);
  m.AddUniform('tShadowCloth', 'vec3', opts.shadowCloth || new Color3(.56, .58, .78));
  m.AddUniform('tShadowSkin', 'vec3', opts.shadowSkin || new Color3(.84, .68, .68));
  m.AddUniform('tLit', 'vec3', opts.lit || new Color3(1.06, 1.02, .95));
  m.AddUniform('tRim', 'vec3', opts.rim || new Color3(1.0, .86, .66));
  m.AddUniform('tEdge', 'float', opts.edge ?? .62);
  m.AddUniform('tLScale', 'float', opts.lscale ?? .34);
  m.Fragment_Before_Fog(SHADE);
  m.Fragment_Before_FragColor('color.a=1.;');   // (the AO/skin data in the vertex alpha must never reach the screen)
  m.transparencyMode = 0;                       // OPAQUE. Vertex alpha used to make Babylon draw characters as see-through (alpha-blended)
  return m;
}
