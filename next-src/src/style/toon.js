// CHARACTER LIGHT (0.41): one MATTE light for everything on a character: skin, clothes, hair, glasses. No shine anywhere.
// What the big stylised shooters do, and what we take from each:
//  - A SOFT PAINTED RAMP, not a hard cartoon step. Riot's VALORANT calls it "Gradient Lambert": take how much the surface
//    faces the light, stretch it to 0..1 (so the light reaches a little round the corner) and read the tone off a ramp
//  - SKIN: light sinks into skin and comes out redder and further round. So red gets its own, wider ramp that turns
//    into shadow later than green and blue (the idea of Penner's pre-integrated skin, SIGGRAPH 2011, as 3 smoothsteps)
//  - SKY AND GROUND LIGHT: what the sun doesn't reach is lit by the sky from above and the ground from below, in the
//    time of day's own colours. This is what makes shade look like shade and not like black paint
//  - LIGHT NORMALS: light doesn't fall on the model's small triangles but on a smoothed copy of its shape
//    (style/lightnormals.js), so it comes in big clean masses, as in Guilty Gear Xrd (GDC 2015)
//  - BAKED FOLDS push the ramp toward shadow (also Xrd): armpits, under the chin, between the fingers
//  - a CHARACTER KEY: the sun is lowered a bit and leans toward the camera, so the side you look at always has form
//  - he catches shadows from the WORLD (trees, walls) but not from himself: his hair and glasses no longer smear
//    blotches over his face. Trick: for him the shadow lookup starts 0.7 m nearer the sun, outside his own body
//  - the edge light is now only a breath of sky on faces that point up. (It used to be a bright hard band, which lit up
//    the edges of his polygons: that was most of the "shine")
// The sums are done in linear light (so light adds up the way it does in life). Vertex colour: rgb = colour, alpha = baked AO packed with the old skin flag
// (skin .55 + ao * .45, the rest ao * .45). Attribute lightN: xyz = light normal, w = material: 0 cloth, 1 skin, 2 hair, 3 prop.
// Cost: no textures, about 30 lines of maths, no loops. Cheaper than before on phones; same look on every tier.
import { INKED } from './caps.js';
import { pic, packs } from './packs.js';
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { COMIC, BACKDROP } from './ink.js';
import { CAPS } from './caps.js';
import { HAIR_SWAY, WIND, wind } from '../world/wind.js';
const ZERO3 = Vector3.Zero();

const SELF = .7;                                                       // (m) how far toward the sun the shadow lookup starts
const shadowLift = X => { const depth = i => ` #ifdef USE_REVERSE_DEPTHBUFFER
 vDepthMetric${X}${i}=(-vPositionFromLight${X}${i}.z+light${X}.depthValues.x)/light${X}.depthValues.y;
 #else
 vDepthMetric${X}${i}=(vPositionFromLight${X}${i}.z+light${X}.depthValues.x)/light${X}.depthValues.y;
 #endif
`, from = `vec4(worldPos.xyz-cSun*${SELF.toFixed(2)},1.)`; return `
#if defined(SHADOWCSM${X})
 for(int i=0;i<SHADOWCSMNUM_CASCADES${X};i++){vPositionFromLight${X}[i]=lightMatrix${X}[i]*${from};
${depth('[i]')} }
#elif defined(SHADOW${X}) && !defined(SHADOWCUBE${X})
 vPositionFromLight${X}=lightMatrix${X}*${from};
${depth('')}#endif
`; };
const VERT = `
 vLit=dot(lightN.xyz,lightN.xyz)<.01?vec4(vNormalW,lightN.w):vec4(normalize(mat3(finalWorld)*lightN.xyz),lightN.w);
${shadowLift(0)}${shadowLift(1)}`;

// CLOTH (0.42): two small pictures made by tools/cloth (the real folds of draped cloth, and their paint), plus a pattern.
// (no semicolons in comments inside shader text: Babylon cuts lines there. No #if __VERSION__ either: Babylon says 200 for WebGL2, so >= 300 quietly removes the code)
const CLOTH = `
 if(abs(vLit.w-1.5)>1.){                                               // (cloth and shoes only, hair and scalp skip this)
  vec2 q=texture2D(clothN,vClothUV).xy*2.-1.;                           // the fold's own direction, turned from texture to world
  vec3 T=normalize(vClothT.xyz-N*dot(vClothT.xyz,N)), B=cross(N,T)*sign(vClothT.w);
  N=normalize(N*sqrt(max(.05,1.-dot(q,q)))+(T*q.x+B*q.y)*1.7);
  vec4 pt=texture2D(clothP,vClothUV); float tr=smoothstep(.25,.75,(1.-pt.a)*2.), gl=floor(abs(vClothT.w)+.5)-1.; alb=mix(alb,vTrim,tr);${INKED?' alb=alb*1.25+vec3(.026,.030,.040)*(1.-smoothstep(.02,.22,dot(alb,vec3(.333))));':''}
  lum=gl>2.5?1.:gl>1.5?1.-tr:gl>.5?tr:0.; lamp=alb;                       // light lines and lamps (looks.js glow): 1 = the trim, 2 = this zone, 3 = both   // piping, stripes and the mark on his back: painted in the item's own trim colour
  float paint=pt.r/.72; alb*=pow(vec3(paint),vec3(.8,.82,.74));       // valleys go a little cooler (0.52: about half as strong: cloth, not a painting of cloth)
  // GANKUTSUOU: the weave doesn't follow the folds; it stands still behind the garment, as if he were cut out of it
  vec3 d=vPositionW-cAnchor; gk=texture2D(clothG,vec2(dot(d,cRight),dot(d,cUp))*2.6).r*vCloth.z;
 }
`;
// THE FADE (0.43), painted straight onto his skin, so it has no edge to lift, tear or poke through and costs no triangles.
// vHead = the point on his head in his resting pose (metres: x across, y up, z forward). 0 = skin, 1 = full hair.
// (0.99: the taper is gone under the long locs: full hair down to just above the ear and to the nape.)
// A LOW TAPER: full all round, thinning out only over the last two fingers above the ear, at the sideburn and down the nape, with
// a sharp line-up at the front. Close up it breaks into stubble. (Same shape as amount() in tools/cloth/hair.py.)
const FADE = `
 if(vLit.w>1.05&&vLit.w<1.5&&vHead.y>1.56){
  float hx=abs(vHead.x),hy=vHead.y,hz=vHead.z,hb=smoothstep(-.050,-.098,hz);
  float hf=mix(smoothstep(1.688,1.714,hy),smoothstep(1.606,1.634,hy),hb);
  float he=smoothstep(.026,.062,length(vec2(hy-1.694,(hz+.030)*.9)));hf*=max(he,smoothstep(1.712,1.742,hy));
  float ha=max(fwidth(hy),.0006);
  if(hz>.02)hf*=smoothstep(-ha,ha,hy-1.764+.35*max(hz-.080,0.))*(hy<1.764?smoothstep(ha,-ha,hz-.050+.9*max(hx-.062,0.)):1.);
  else hf*=1.;
  if(hz>.02&&hy<1.764)hf=max(hf,smoothstep(1.672,1.726,hy)*smoothstep(ha,-ha,hz-.050+.9*max(hx-.062,0.))*he);
  vec2 sv=floor(vec2(atan(vHead.x,-hz)*95.,hy*900.));float st=fract(sin(dot(sv,vec2(12.9898,78.233)))*43758.5453);
  float nearK=1.-smoothstep(.5,1.4,fwidth(hy)*900.);hf=clamp(hf+(st-.5)*.34*nearK*hf*(1.-hf)*4.,0.,1.);
  alb=mix(alb,vec3(.0135,.0105,.0105),hf*.96);
  // 0.99 THE BEARD (approved sheet): a light moustache, a chin beard and the small patch under the lip. Painted like the hairline: no triangles
  if(hz>.035&&hy<1.66){
   float bm=(1.-smoothstep(.0022,.0052,abs(hy-1.6415+hx*.16)))*(1.-smoothstep(.024,.033,hx))*smoothstep(.0008,.0045,hx+.001);
   float bc=1.-smoothstep(.62,1.12,length(vec2(hx/.0225,(hy-1.5915)/.0165)));
   float bp=.8*(1.-smoothstep(.5,1.1,length(vec2(hx/.0070,(hy-1.6135)/.0060))));
   float bd=max(max(bm*.80,bc*.88),bp);bd=clamp(bd+(st-.5)*.5*nearK*bd*(1.-bd)*4.,0.,1.);
   alb=mix(alb,vec3(.0160,.0115,.0105),bd*.86);}}
`;
// the face he had up to 0.98 (world/heroes.js 'signal'): a higher, softer taper and no beard. The same code with the old numbers and the beard cut off
const BARE = FADE.replace('smoothstep(1.688,1.714,hy),smoothstep(1.606,1.634,hy)', 'smoothstep(1.664,1.722,hy),smoothstep(1.590,1.652,hy)').replace(/\/\/ 0\.99 THE BEARD[\s\S]*$/, '}\n');
// THE DRAWN FACE (tools/cloth/runner2_body.py paints it): one picture, his face from the front in its left half, his head from the side in its right half. It is laid
// on the head by position, in its resting pose, so it never slides. Colour comes with how solid it is, so the skin tone stays free to change.
const FACE = `
 if(vLit.w>1.05&&vLit.w<1.5&&vHead.y>1.50){
  vec3 hp=(vHead-vec3(0.,1.600,-.017))/1.045+vec3(0.,1.600,-.017);
  vec2 uF=vec2((hp.x+.13)/.52,(1.825-hp.y)/.26),uS=vec2(.5+(hp.z+.14)/.52,uF.y);
  float side=max(smoothstep(.0575,.0625,abs(hp.x)+.10*max(0.,.055-hp.z)),1.-smoothstep(.036,.044,hp.z));
  vec4 fF=texture2D(facePaint,clamp(uF,vec2(.002),vec2(.498,.998))),fS=texture2D(facePaint,clamp(uS,vec2(.502,.002),vec2(.998)));
  vec4 fp=mix(fF,fS,side);if(hp.y<1.566)fp.a=0.;
  alb=mix(alb,pow(fp.rgb,vec3(2.2)),fp.a);}
`;
// 0.49 SHADE ends with the comic ink (style/ink.js COMIC): inner lines everywhere; hatching deep in shade (only a whisper on skin, none
// on hair); creases on clothes and hands but not on skin (on a face they read as scars)
const SHADE = `
{vec3 alb=baseColor.rgb*diffuseColor, N=normalize(vLit.xyz); float gk=0.,lum=0.; vec3 lamp=vec3(0.);
/*FADE*/
/*CLOTH*/
 float a=vColor.a, ao=a>.5?(a-.55)/.45:a/.45; ao=clamp(ao,0.,1.);
 float skin=1.-min(1.,abs(vLit.w-1.)), hair=1.-min(1.,abs(vLit.w-2.));
 float sun=clamp(1.-numLights*(1.-aggShadow),0.,1.);                   // the world's shadow on him (1 = in the sun)
 float h=dot(N,cKey)*.5+.5-(1.-ao)*.30;                                // facing the light, 0..1, folds pushed toward shade
 vec3 edge=mix(vec3(.60),vec3(.55,.60,.615),skin), wide=mix(vec3(.17),vec3(.25,.19,.17),skin);   // red reaches further on skin
 wide=mix(wide,vec3(.30),hair);                                        // hair: the softest ramp, one mass
 vec3 key=smoothstep(edge-wide,edge+wide,vec3(h))*sun;
 key*=mix(.66,1.08,smoothstep(.58,1.,h));                                // a little more light where it faces the sun square on
 alb*=1.+gk*mix(1.1,.28,key.g);                                        // the pattern glows out of the shade, quiet in the light
 float up=N.y*.5+.5;
 vec3 amb=mix(cGround,cSky,up*up*(3.-2.*up));
 vec3 fold=pow(vec3(max(ao,.02)),mix(vec3(.85),vec3(.55,.9,1.),skin)); // light bouncing inside a fold of skin stays red
 vec3 c=alb*(amb*mix(vec3(.45),vec3(1.),fold)+cSunCol*key);
 c+=alb*cSunCol*(1.-key.g)*.42*cView*(1.-smoothstep(.35,.9,distance(vPositionW,vEyePosition.xyz)));   // 0.77 first person: his own hands and gun never sink into his shadow (a viewmodel fill, as every FPS lights its hands)
 float f=1.-clamp(dot(N,viewDirectionW),0.,1.);
 c+=cSky*(alb*.5+.012)*f*f*f*clamp(N.y+.25,0.,1.)*.35*(1.-.6*hair);    // a breath of sky on the top edges, never a line
 c=mix(c,lamp*1.15,lum);                                              // (a lamp keeps its own colour in any shadow, at any hour)
 /*CHARGE*/
 c=comicInk(c,normalize(vNormalW),viewDirectionW,vHead,1.-key.g,mix(N,normalize(vNormalW),skin),distance(vPositionW,vEyePosition.xyz),cInk,(1.-.7*skin)*(1.-hair)*cHatch);
 color.rgb=pow(max(c,vec3(0.)),vec3(.4545));}                           // back to screen values, which is what the rest of the game's shaders hand on
`;
// the light every character shares, worked out once per frame from the world's own sun, sky and camera
const L = { right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0), sun: new Vector3(0, -1, 0), key: new Vector3(0, 1, 0), sunCol: new Color3(1, 1, 1), sky: new Color3(1, 1, 1), ground: new Color3(1, 1, 1) };
export const WORLD_LIGHT = L;   // (style/painted.js reads it: the Runner v5 stands in the same light as everybody else)
const luma = c => c.r * .2126 + c.g * .7152 + c.b * .0722, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// keep a light's hue at `keep` strength and set its brightness
function tone(out, c, keep, level) { const y = luma(c) || 1; out.set((1 + (c.r / y - 1) * keep) * level, (1 + (c.g / y - 1) * keep) * level, (1 + (c.b / y - 1) * keep) * level); }
// 0.77 how much first person is on (game/fps.js sets it): the fill light for the hands near the eye
export const VIEW = { k: 0 };
export function updateCharacterLight(scene) {
  const cam = scene.activeCamera; if (!cam) return;
  if (cam.getDirection) { L.right.copyFrom(cam.getDirection(Vector3.Right())); L.up.copyFrom(cam.getDirection(Vector3.Up())); }
  for (const l of scene.lights) { if (!l.isEnabled()) continue;   // (a light that is off lights nobody: streetShow.js keeps two suns and uses one)
    if (l.getClassName() === 'DirectionalLight') {
      L.sun.copyFrom(l.direction).normalize();
      const f = cam.getForwardRay ? cam.getDirection(Vector3.Forward()) : L.sun;
      L.key.set(-L.sun.x - f.x * .3, -L.sun.y * .72 - f.y * .1, -L.sun.z - f.z * .3).normalize();
      tone(L.sunCol, l.diffuse, .4, .78 * clamp(l.intensity / 2.6, .22, 1));
    } else if (l.getClassName() === 'HemisphericLight') {
      const b = clamp(luma(l.diffuse) * l.intensity / 1.1, INKED ? .74 : .42, 1);     // (never darker than .42: you can always read a character, VALORANT's clarity rule)
      tone(L.sky, l.diffuse, .55, .40 * b); tone(L.ground, l.groundColor, .55, .25 * b);
      BACKDROP.sky = clamp(luma(l.diffuse) * l.intensity, 0, 1.2); BACKDROP.ground = clamp(luma(l.groundColor) * l.intensity * 1.4, 0, 1);   // (0.52 for the clothes' outline, style/ink.js)
    }
  }
}
const CLOTH_VERT = '\n#ifndef UV1\nattribute vec2 uv;\n#endif\nattribute vec3 cloth; attribute vec4 clothT; attribute vec3 trimC; varying vec3 vTrim; varying vec2 vClothUV; varying vec3 vCloth; varying vec4 vClothT;';   // cloth: looseness, which spring (-1 left leg, 0 top, 1 right leg), pattern strength
export const LIGHT_VERT = 'attribute vec4 lightN; varying vec4 vLit; varying vec3 vHead;';
// 0.46 SIGNAL CHARGE: while he rushes his locks fill with the signal's blue-green (INK.signal), from the tips up (vHead.y: the tips hang lowest), with a
// faint current running along them. charge 0..1 comes from world/rushfx.js through mesh.worn.charge.
// FLOW (hero v4): what glows on him is one current. A pulse leaves his chest and runs out to the hands and shoes (vHead is where a point sits on the resting body, arms
// straight out, so |x| + |height from the chest| is how far the light has come). Calm it drifts; the more power he draws the quicker, the brighter and the whiter it runs
const FLOW = ` if(flow>.001&&lum>.5){float way=abs(vHead.x)+abs(vHead.y-1.36),q=way*5.2-cTime*1.55,p=pow(.5+.5*sin(q),5.),p2=pow(.5+.5*sin(way*11.-cTime*21.),3.);
  float br=.50+.62*p+max(charge,vanta)*(1.15+.75*p2);lamp=mix(lamp,vec3(.86,1.,1.),clamp(max(charge,vanta)*.62+.22*p,0.,.8))*br*flow+lamp*(1.-flow);}
`;
const CHARGE = `
 float ch0=max(charge,vanta),red=step(.001,vanta);if(ch0>.001&&abs(vLit.w-2.)<.5){float tip=1.-smoothstep(1.30,1.70,vHead.y),run=.82+.18*sin(vHead.y*70.-chargeT*24.);
  float k=clamp(ch0*(1.25*tip+.35),0.,1.)*hairGlow;vec3 blue=mix(vec3(.03,.62,.62),vec3(.78,.03,.06),red)*(.55+1.1*tip)*run;c=mix(c,blue,k*.88)+mix(vec3(.02,.20,.18),vec3(.24,.02,.02),red)*k*k*tip;}
 // 0.52 THE AURA: past a third of the charge a rim of signal light outlines his clothes and hair (the edge facing away from you), flickering like
 // current, growing with the charge: the same power whether he rushes, gathers a jump or pushes
 if(ch0>.33){float rimA=pow(f,3.4)*(ch0-.33)*.75*(1.-.72*flow)*(.72+.28*sin(chargeT*37.+vPositionW.y*11.)*sin(chargeT*13.+vPositionW.x*7.));c+=mix(vec3(.10,.85,.76),vec3(1.,.14,.16),red)*rimA;}
`;
const seen = new WeakSet();
// opts.cloth: the clothes' version (pictures, pattern, follow-through). One material for every garment, shoe and hair.
export function toon(scene, name, opts = {}) {
  const m = new CustomMaterial(name, scene), C = opts.cloth;
  m.diffuseColor = new Color3(1, 1, 1); m.specularColor = new Color3(0, 0, 0);
  for (const [n, v] of [['cSun', L.sun], ['cKey', L.key], ['cSunCol', L.sunCol], ['cSky', L.sky], ['cGround', L.ground]]) m.AddUniform(n, 'vec3', v);
  m.AddAttribute('lightN');
  m.Vertex_Definitions(LIGHT_VERT + (C ? CLOTH_VERT : '')); m.Vertex_MainEnd(VERT + 'vHead=position;' + (C ? 'vClothUV=uv;vCloth=cloth;vTrim=trimC;vClothT=vec4(mat3(finalWorld)*clothT.xyz,clothT.w*sign(determinant(mat3(finalWorld))));if(abs(cloth.y-.25)<.1){vec3 tw=cross(cRight,cUp)*.055;vec4 a=viewProjection*vec4(worldPos.xyz+tw,1.),b=viewProjection*vec4(worldPos.xyz-tw,1.);vec4 n=a.w<b.w?a:b;gl_Position.z=n.z/max(n.w,.05)*gl_Position.w;}'   /* (0.44: the outside of a coat tail is drawn as if it were 5 cm nearer to you, so a knee pressing into it never shows through: a classic trick for game coats) */ : ''));
  if (opts.face) { const t = new Texture(pic(opts.face, packs.small ? opts.face + '_s' : null), scene, false, false, Texture.TRILINEAR_SAMPLINGMODE); t.anisotropicFilteringLevel = 8; t.wrapU = t.wrapV = 0; m.AddUniform('facePaint', 'sampler2D', t); }
  if (C) {
    const tex = (f, wrap) => { const t = new Texture(f, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE); t.anisotropicFilteringLevel = 4; if (!wrap) t.wrapU = t.wrapV = 0; return t; }, s = C.small ? '_s' : '';
    m.AddUniform('clothP', 'sampler2D', tex(pic('cloth_paint' + s))); m.AddUniform('clothN', 'sampler2D', tex(pic('cloth_normal' + s))); m.AddUniform('clothG', 'sampler2D', tex(pic('cloth_pattern'), true));
    m.AddUniform('cRight', 'vec3', L.right); m.AddUniform('cUp', 'vec3', L.up);
    for (const n of ['lagT', 'lagL', 'lagR', 'cAnchor', 'lagH', 'cHead', 'cWind']) m.AddUniform(n, 'vec3', Vector3.Zero()); m.AddUniform('cTime', 'float', 0); m.AddUniform('cSurge', 'float', 0);   // (0.57 cSurge: the power lifting his locks) (0.50 lagH, cHead, cWind, cTime: hair sway, world/wind.js)
    m.AddUniform('charge', 'float', 0); m.AddUniform('flow', 'float', 0); m.AddUniform('hairGlow', 'float', 1);   /* how much of the light goes into his hair: a short cut must not turn into a cap (heroes.js hairGlow) */ m.AddUniform('vanta', 'float', 0);   /* 0.105 the same light in vanta's crimson (the Lance) */ m.AddUniform('chargeT', 'float', 0);   // (0.46 the Rush: his locks go blue)
    m.AddAttribute('cloth'); m.AddAttribute('clothT'); m.AddAttribute('trimC'); m.AddAttribute('uv');
    // FOLLOW-THROUGH: loose cloth (and the hanging dreads) trail behind the body a little: world/wardrobe.js works out how
    // far for the top and each leg, every point moves by how loose it is there
    m.Vertex_After_WorldPosComputed('worldPos.xyz+=(cloth.y<-.5?lagL:cloth.y>.5?lagR:lagT)*cloth.x;' + HAIR_SWAY);   // 0.50 + the hair's own sway
    const base = m.AttachAfterBind; m.AttachAfterBind = (mesh, effect) => { base.call(m, mesh, effect); const w = mesh && mesh.worn; if (w) { effect.setVector3('lagH', w.H ? w.H.lag : ZERO3); effect.setVector3('cHead', w.head || ZERO3); effect.setVector3('cWind', w.air || wind); effect.setFloat('cSurge', w.charge ?? 0); effect.setFloat('cTime', WIND.t); effect.setVector3('lagT', w.T.lag); effect.setVector3('lagL', w.L.lag); effect.setVector3('lagR', w.R.lag); effect.setVector3('cAnchor', w.anchor); effect.setFloat('charge', w.charge || 0); effect.setFloat('hairGlow', w.hairGlow ?? 1); effect.setFloat('flow', w.flow ?? 0); effect.setFloat('vanta', w.vanta ?? 0); effect.setFloat('chargeT', w.chargeT || 0); } };
  }
  m.AddUniform('cView', 'float', 0); m.onBindObservable.add(() => m.getEffect()?.setFloat('cView', VIEW.k));
  m.AddUniform('cInk', 'float', 1); m.AddUniform('cHatch', 'float', CAPS.lowp ? 0 : 1);   // (0.50 cHatch: no hatching on low-precision chips: style/caps.js)
  m.Fragment_Definitions(COMIC + 'varying vec4 vLit; varying vec3 vHead;' + (C ? 'varying vec2 vClothUV; varying vec3 vCloth; varying vec4 vClothT; varying vec3 vTrim;' : '')); m.Fragment_Before_Fog(SHADE.replace('/*CLOTH*/', C ? CLOTH + FLOW : '').replace('/*FADE*/', C ? '' : opts.face ? FACE : opts.bare ? BARE : FADE).replace('/*CHARGE*/', C ? CHARGE : ''));
  m.Fragment_Before_FragColor('color.a=1.;');   // (the AO data in the vertex alpha must never reach the screen)
  m.transparencyMode = 0;                       // OPAQUE. Vertex alpha used to make Babylon draw characters as see-through (alpha-blended)
  if (!seen.has(scene)) { seen.add(scene); scene.onBeforeCameraRenderObservable.add(() => updateCharacterLight(scene)); }
  return m;
}
// INK: the outline's colour. 0.41: on laptops the picture is brightened for the screen at the very end, and Babylon's
// outlines skipped the step that prepares for it: near-black ink came out pale violet, a glow round him and every lock
// of hair. So there we hand it over already prepared. (Phones finish each material on its own: plain colour.)
// (Characters are made before the laptop's screen pass exists, so this waits for the first frame to know which it is.)
export function ink(scene, hex = '#2e2328') { const c = Color3.FromHexString(hex);
  scene.onBeforeRenderObservable.addOnce(() => { if (scene.imageProcessingConfiguration.applyByPostProcess) c.toLinearSpaceToRef(c); }); return c; }
