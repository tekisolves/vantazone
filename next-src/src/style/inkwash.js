// PAINTED INK (28 Dec 2026, sandbox only: next/?street). One way to paint the whole world, with Blue Eye Samurai as the one reference for the FEEL
// (muted colour, big shadow shapes, thin ink, air you can see). Nothing of theirs is copied.
//   - TWO LIGHTS ONLY: low warm sun, cool grey-blue shade. The edge between them is a brush edge, never a ruler line
//   - the paint itself comes from ONE picture (public/wash.webp, made by tools/street/paint.py): washes, dry brush, the pen
//   - every wall is a big quiet colour first; dirt where rain runs and where feet kick; ink only in cracks and joints
//   - AIR: far things sink into the haze, warm toward the sun and cool away from it
// Everything you may want to turn is in WASH (light and air) and PAL (colours).
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { noise } from './painterly.js';
import { shade as shadeOf } from '../world/shade.js';

export const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));      // '#rrggbb' -> the light values the shader counts in
const C3 = h => new Color3(...lin(h));
export const WASH = {
  sun: new Vector3(-.60, -.56, .57).normalize(),            // which way the light travels
  warm: new Color3(2.05, 1.52, 1.02), cool: new Color3(.34, .41, .53), under: new Color3(.27, .235, .22),
  hazeCool: C3('#8d9aa6'), hazeWarm: C3('#e3bf93'), air: new Vector4(235, .016, 0, 0),                    // (x = metres until it is mostly air, y = how fast the air thins with height, z = ground height)
};
// the town's colours: bone, ash, clay, ink-blue. Worn and quiet, so crimson and vanta blue can speak
export const PAL = { walls: ['#a89b84', '#6c737d', '#8a6552', '#8d8a86', '#595f6b', '#97866f', '#745247', '#a2968a'], stone: '#a39c90', timber: '#3b302b', iron: '#2b2e36', tile: '#3d434e', crimson: '#7d1620', indigo: '#2f3b54', bone: '#c9bda6', moss: '#4c5742', lamp: '#ffb765', vanta: '#39b8ff', paving: '#8c8579' };

// what the kinds are for: wall (the kit's brick), trim (its stone and iron), ground (paving), flat (vertex colours: everything the sandbox adds), glass, room (lit rooms behind glass), cloth
const SHADE = `
{vec3 P=vPositionW,N=normalize(vNormalW),V=viewDirectionW;if(!gl_FrontFacing&&twoSide>.5)N=-N;float D=distance(P,vEyePosition.xyz),hy=P.y-wAir.z;vec3 aN=abs(N);
 vec2 q=aN.y>.6?P.xz:(aN.x>aN.z?P.zy:P.xy);
 vec3 p1=texture2D(washT,q/9.).rgb,p2=texture2D(washT,q/2.7+.37).rgb;float near=1.-smoothstep(18.,60.,D),mid=1.-smoothstep(50.,130.,D);
 vec3 alb=vec3(.3);float ao=1.,gl=0.,sh=0.,wet=0.;
 #KIND
 // the light: is it in the sun, and does it face it. Both edges are brushed
 float vis=clamp(1.-numLights*(1.-aggShadow),0.,1.);/*SHADE*/vis=smoothstep(.30,.70,vis+(p2.r-.5)*.55*vis*(1.-vis)*4.+(p2.g-.5)*.22*vis*(1.-vis)*4.);
 float nl=dot(N,-wSun),a=smoothstep(-.02,.16,nl+(p2.g-.5)*.20+(p1.r-.5)*.10),b=smoothstep(.30,.85,nl);a=mix(a,1.,thin*.55);
 float lit=a*vis;
 alb*=1.+(p1.r-.5)*.46*mid+(p2.g-.5)*.26*near*rough;                                                      // washes, then the dry brush
 vec3 amb=mix(wUnder,wCool,N.y*.5+.5);amb*=mix(.36,1.,ao);amb+=wWarm*.055*max(dot(N,wSun),0.);            // (light thrown back from the sunny side)
 vec3 c=alb*(amb+wWarm*lit*(.62+.38*b)*mix(.6,1.,ao));
 c+=alb*wWarm*.10*exp(-pow((lit-.5)*3.4,2.))*vec3(1.,.45,.25);                                            // the edge of a shadow glows a little: watercolour does this
 float rim=pow(1.-clamp(dot(N,V),0.,1.),4.)*max(dot(-V,-wSun),0.);c+=wWarm*rim*.10*vis*(.3+alb);
 c=mix(c,vec3(sh>0.?1.:0.)*wCool*.55+c*.35,sh*.6);c+=glowC*gl;
 // the air
 float f=1.-exp(-pow(D/wAir.x,1.35)*1.5);f*=mix(.62,1.,exp(-max(hy,0.)*wAir.y));float to=max(dot(-V,-wSun),0.);vec3 hz=mix(wHazeC,wHazeW,.18+.82*pow(to,2.2));
 c+=wWarm*wet*vis*pow(max(dot(reflect(-V,normalize(N+vec3((p2.g-.5)*.10,0.,(p2.r-.5)*.10))),-wSun),0.),22.)*.38;
 c=mix(c,hz,clamp(f,0.,1.)*(1.-.55*min(gl,1.)));
 c=c*1.06/(1.+max(max(c.r,c.g),c.b)*.10);float g=dot(c,vec3(.25,.6,.15));c=mix(c,c*vec3(.94,1.,1.10),smoothstep(.16,.0,g));
 color.rgb=pow(max(c,vec3(0.)),vec3(.4545));}
`;
const KINDS = {
  // the kit's walls: the picture only says light or dark; the colour is the house's own (houseT: a small map of the town, colour + how far the nearest wall is)
  wall: `vec4 ho=texture2D(houseT,(P.xz-N.xz*1.2-houseB.xy)*houseB.z);float cl=dot(baseColor.rgb,vec3(.3,.6,.1));alb=ho.rgb*ho.rgb*(.80+cl*1.25);
   float st=smoothstep(.50,.80,texture2D(washT,vec2(q.x/4.3,q.y/46.)).r);alb*=1.-.30*st*mid;                                       // where rain ran down
   float lay=smoothstep(.60,.66,p1.r+(p2.r-.5)*.25);vec2 br=vec2(q.x/.62+.5*mod(floor(q.y/.27),2.),q.y/.27),fb=abs(fract(br)-.5);
   float jo=max(smoothstep(.41,.46,fb.y),smoothstep(.45,.48,fb.x));alb=mix(alb,alb*vec3(.66,.60,.57)*(.86+.3*fract(sin(dot(floor(br),vec2(12.9,78.2)))*437.5)),lay*near);alb*=1.-.40*jo*lay*near;   // plaster gone, brick behind it
   alb*=mix(vec3(.60,.62,.62),vec3(1.),smoothstep(-.1,2.4+p2.r*1.6,hy));alb*=1.+.012*hy;ao=mix(.55,1.,smoothstep(0.,2.2,hy));alb*=1.-.55*p2.b*near;`,
  trim: `float cl=dot(baseColor.rgb,vec3(.3,.6,.1));vec3 t0=mix(TONE*.50,TONE*1.12,smoothstep(.02,.42,cl));alb=t0;ao=mix(.6,1.,smoothstep(0.,1.6,hy))*mix(.62,1.,smoothstep(-.9,.15,N.y));alb*=1.-.22*smoothstep(.55,.8,texture2D(washT,vec2(q.x/3.1,q.y/30.)).r);`,
  // the ground: courses of worn stone, each one its own tone; the middle is polished by feet, dirt sits along the walls
  ground: `vec4 ho=texture2D(houseT,(P.xz-houseB.xy)*houseB.z);float wd=ho.a*16.;vec2 e=P.xz;float ro=abs(e.y-houseB.w);bool walk=hy>-.06&&N.y>.5;vec2 k=walk?vec2(1.30,.86):vec2(.74,.43);vec2 u=vec2(e.x/k.x+.5*mod(floor(e.y/k.y),2.)+.16*sin(floor(e.y/k.y)*5.3),e.y/k.y);vec2 id=floor(u),fu=abs(fract(u)-.5);
   float r1=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5),aa=.5*fwidth(u.y)+.0001;float jo=max(smoothstep(.455-aa,.475+aa,fu.y),smoothstep(.470-aa*.7,.485+aa*.7,fu.x));jo*=1.-smoothstep(.10,.34,aa*2.);
   alb=TONE*(walk?1.12:.80)*(.80+.40*r1*mix(1.,.3,smoothstep(.1,.4,aa)));alb=mix(alb,alb*vec3(1.05,.98,.88),step(.72,r1));alb*=1.-.52*jo*mix(.6,1.,p1.g);alb*=mix(.72,1.10,smoothstep(.30,.62,p1.r+.10*smoothstep(5.,0.,ro)));
   alb=mix(alb,MOSS*.7,(1.-smoothstep(.4,2.2+p2.r*2.,wd))*.55);ao=mix(.45,1.,smoothstep(0.,3.4,wd));alb*=1.-.4*p2.b*near;if(N.y<.5)alb*=.62;wet=(.35+.65*smoothstep(.45,.75,1.-p1.r))*(1.-jo)*N.y;
   /*THREAD*/`,
  land: `alb=mix(MOSS*1.0,TONE*.85,smoothstep(.45,.75,p1.r))*(.8+.4*texture2D(washT,q/41.).r);`,
  // what the sandbox builds: the colour is on the corners, vColor.a says what it is: 1 plain, .8 roof tile, .6 timber, .4 dark window, .2 lit window, 0 vanta light
  flat: `alb=vColor.rgb;float k=vColor.a;ao=mix(.62,1.,smoothstep(-.95,.1,N.y))*mix(.7,1.,smoothstep(0.,1.2,hy));
   if(k>.7&&k<.9){float ru=aN.x>aN.z?P.z:P.x,rv=length(vec2(aN.x>aN.z?P.x:P.z,P.y));float w=fwidth(ru/.34);float rib=abs(fract(ru/.34)-.5)*2.;alb*=mix(.55+.75*smoothstep(.05,.75,rib),.95,smoothstep(.35,1.,w));float cw=fwidth(rv/.46);alb*=1.-.30*smoothstep(.36,.48,abs(fract(rv/.46)-.5))*(1.-smoothstep(.3,.8,cw));alb*=.75+.55*p1.r;alb=mix(alb,MOSS,smoothstep(.62,.72,p2.r)*.40*mid);}
   else if(k>.5&&k<.7){vec2 g=aN.y>.6?P.xz:vec2(q.y,q.x);alb*=.72+.56*texture2D(washT,vec2(g.x/3.1,g.y/1.1)).g;}
   else if(k>.3&&k<.5){alb*=.6+.6*p1.r;sh=pow(1.-clamp(dot(N,V),0.,1.),2.)*.50+.03;}
   else if(k>.1&&k<.3){gl=(.55+.5*p2.r)*mix(.8,1.,near);}
   else if(k<.1){gl=1.6;}`,
  glass: `alb=vec3(.020,.026,.036);sh=.16+.7*pow(1.-clamp(dot(N,V),0.,1.),2.);`,
  room: `vec3 rc=floor(P/vec3(3.6,3.4,3.6)+.5);float on=step(.66,fract(sin(dot(rc,vec3(12.99,78.23,37.72)))*43758.5));alb=mix(vec3(.026,.031,.041),vec3(.30,.15,.06),on)*(.5+dot(baseColor.rgb,vec3(.6)));gl=on*(.18+dot(baseColor.rgb,vec3(.8)));sh=(1.-on)*(.05+.5*pow(1.-clamp(dot(N,V),0.,1.),2.));`,
  leaf: `vec2 lu=vDiffuseUV-.5;float lr=length(lu)*2.;if(lr>.62+.75*(texture2D(washT,vDiffuseUV*.23+vec2(vColor.a*3.1,.2)).g-.42))discard;alb=vColor.rgb*(.65+.7*p2.g);ao=mix(.55,1.,smoothstep(-.4,.5,lu.y+.3));N=normalize(mix(N,vec3(0.,1.,0.),.75));`,
  gone: `if(P.y>-1e6)discard;`,                                              // (asked, not ordered: a shader that always discards has no colour left to give, and the chip complains)
  cloth: `alb=pow(baseColor.rgb,vec3(2.2))*vColor.rgb;ao=.92;alb*=.80+.40*texture2D(washT,q.yx/1.7).g;`,
};
const NOTES = /\/\/.*$/gm, v3 = a => `vec3(${a.map(n => n.toFixed(4)).join(',')})`;

export function makeWash(scene, { ground = 0, roadZ = 0, house = null, houseBox = [0, 0, 1], thread = '', shade: phone = false } = {}) {
  const sh = phone && shadeOf();      // (a phone in the open world: shadows come from world/shade.js, one small picture that follows you)
  const wash = new Texture('./wash.webp', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE); wash.anisotropicFilteringLevel = 4; WASH.air.z = ground; const box = new Vector4(houseBox[0], houseBox[1], houseBox[2], roadZ), T = { v: 0 };
  function paint(name, kind, { tone = PAL.stone, map = null, glow = PAL.lamp, twoSide = false, thin = 0, rough = 1, wind = false } = {}) {
    const m = new CustomMaterial('wash_' + name, scene); m.specularColor = new Color3(0, 0, 0); m.fogEnabled = false; if (map) m.diffuseTexture = map; m.backFaceCulling = !twoSide; if (twoSide) m.twoSidedLighting = true;
    m.AddUniform('washT', 'sampler2D', wash); if (sh) { m.AddUniform('shMap', 'sampler2D', sh.tex); m.AddUniform('shBox', 'vec4', sh.box); } if (/wall|ground/.test(kind)) { m.AddUniform('houseT', 'sampler2D', house); m.AddUniform('houseB', 'vec4', box); }
    for (const [n, v] of [['wSun', WASH.sun], ['wWarm', WASH.warm], ['wCool', WASH.cool], ['wUnder', WASH.under], ['wHazeC', WASH.hazeCool], ['wHazeW', WASH.hazeWarm]]) m.AddUniform(n, 'vec3', v); m.AddUniform('wAir', 'vec4', WASH.air); m.AddUniform('wT', 'float', 0);
    m.Fragment_Definitions(`const float twoSide=${twoSide ? '1.' : '0.'},thin=${thin.toFixed(2)},rough=${rough.toFixed(2)};`); const g = lin(glow);
    m.Fragment_Before_Fog(SHADE.replace('#KIND', KINDS[kind]).replace(NOTES, '').replace('/*THREAD*/', thread).replace('/*SHADE*/', sh ? '{vec2 su=(P.xz-shBox.xy)*shBox.z,se=abs(su-.5);vis*=1.-texture2D(shMap,su).r*(1.-smoothstep(.40,.495,max(se.x,se.y)))*smoothstep(.35,.6,abs(N.y))*step(hy,6.);}' : '').replaceAll('glowC*gl', kind === 'flat' ? '(vColor.a<.1?vColor.rgb*1.5:' + v3(g) + ')*gl' : v3(g) + '*gl').replaceAll('TONE', v3(lin(tone))).replaceAll('MOSS', v3(lin(PAL.moss))));
    if (wind) m.Vertex_After_WorldPosComputed('{float sw=1.-color.a;float g=.55+.45*sin(wT*.5+worldPos.x*.06);worldPos.x+=sin(wT*1.3+worldPos.x*.5+worldPos.y*.9)*.22*sw*g;worldPos.z+=(sin(wT*1.7+worldPos.y*1.1+worldPos.x*.3)*.24+.12)*sw*g;}');
    m.onBindObservable.add(() => m.getEffect().setFloat('wT', T.v)); m.transparencyMode = 0; return m; }
  return { paint, wash, tick(dt) { T.v = (T.v + dt) % 10000; } };
}

// THE SKY as a wash on paper: pale and warm round a low sun, grey-blue above, a few long brushed clouds, and three ranges of hills, each paler than the one before it
Effect.ShadersStore.washSkyVertexShader = `precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 d;void main(){d=position;vec4 p=worldViewProjection*vec4(position,1.);gl_Position=p.xyww;}`;
Effect.ShadersStore.washSkyFragmentShader = `precision highp float;varying vec3 d;uniform vec3 sun,hc,hw;uniform sampler2D wash,uN;uniform float t;
float n(float x){return texture2D(uN,vec2(x,.5)/64.).r;}
void main(){vec3 v=normalize(d);float az=atan(v.x,v.z),h=v.y,to=max(dot(v,-sun),0.);
 vec3 lo=mix(hc,hw,.18+.82*pow(to,2.2)),hi=vec3(.115,.165,.235);vec3 c=mix(lo,hi,smoothstep(-.02,.95,pow(max(h,0.),.72)));
 vec2 u=vec2(az*1.9,h*2.6);vec3 w=texture2D(wash,u*.42+vec2(t*.0006,0.),2.5).rgb,w2=vec3(texture2D(uN,vec2(u.x*.9+t*.006,u.y*3.6+u.x*.25)/64.).r*.62+texture2D(uN,vec2(u.x*2.3+t*.01,u.y*11.)/64.).g*.38,0.,0.);c*=.93+.14*w.r;
 float cl=smoothstep(.52,.68,w2.r+.30*(w.g-.5))*smoothstep(.02,.12,h)*(1.-smoothstep(.45,.95,h));vec3 cc=mix(vec3(.36,.39,.43),vec3(1.05,.80,.58),clamp(pow(to,1.4)+.18*w.g,0.,1.));c=mix(c,cc*(.86+.25*w.g),cl*.50);
 float s=smoothstep(.99885,.99915,to);c=mix(c,vec3(1.5,1.22,.92),s);c+=vec3(.55,.36,.20)*pow(to,26.)*.55+vec3(.30,.19,.10)*pow(to,5.)*.30;
 float px=fwidth(h)*1.2;for(int i=0;i<3;i++){float k=float(i),x=az*(5.+k*3.2)+k*17.+40.;float r=(n(x)*.60+n(x*2.3+9.)*.27+n(x*6.1+3.)*.10+n(x*15.)*.03);float top=.235-.060*k*1.05+(r-.5)*(.24-.045*k);
  vec3 m=mix(lo,vec3(.17,.21,.265),.30+.20*k);m=mix(m,lo,.60*smoothstep(top,-.02,h));m*=.92+.16*texture2D(wash,vec2(az*2.2,h*7.)+k*.3).g;c=mix(c,m,smoothstep(px,-px,h-top));}
 c=c*1.06/(1.+max(max(c.r,c.g),c.b)*.10);gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
// THE FAR HOUSES (explore/skyline.js draws them as plain blocks): the same blocks in this paint. House colour, a tiled brow, a few lit rooms, a lot of air
export function washFar(scene, old, box, house) {
  Effect.ShadersStore.monoInkVertexShader = Effect.ShadersStore.monoVertexShader.replace('varying vec3 vCoat;', 'varying vec3 vCoat;varying vec3 vP;').replace('gl_Position=', 'vP=p;gl_Position=');
  Effect.ShadersStore.monoInkFragmentShader = `precision highp float;varying vec3 vN,vP;varying vec2 vUv;varying float vD,vSeed,vH,vTop;uniform vec3 eye,sun,warm,cool,hc,hw;uniform vec4 air,box;uniform sampler2D houseT;
void main(){vec3 N=normalize(vN),V=normalize(eye-vP);vec3 h=texture2D(houseT,(vP.xz-N.xz*1.2-box.xy)*box.z).rgb;vec3 a=h*h*.92;vec2 f=fract(vUv),id=floor(vUv);float r=fract(sin(dot(id+floor(vSeed*997.+.5)*.017,vec2(41.3,289.1)))*45758.5);
 float side=step(N.y,.5),pane=step(.30,f.x)*step(f.x,.70)*step(.26,f.y)*step(f.y,.70)*step(1.2,vH)*side*step(.18,r);a*=1.-.25*(1.-smoothstep(0.,.07,f.y))*side;a=mix(a,vec3(.035,.042,.055),pane);a=mix(a,vec3(.05,.06,.08),smoothstep(vTop-1.5,vTop-1.3,vH));
 float l=smoothstep(-.02,.16,dot(N,-sun))*smoothstep(.35,.62,vH/vTop+(vSeed-.5)*.4);vec3 c=a*(cool*.95+warm*l*.8);float gl=pane*step(.80,r);c+=vec3(1.,.46,.14)*gl*.55;
 float D=distance(vP,eye),q=1.-exp(-pow(D/air.x,1.35)*1.5);q*=mix(.62,1.,exp(-max(vH,0.)*air.y));vec3 z=mix(hc,hw,.18+.82*pow(max(dot(-V,-sun),0.),2.2));c=mix(c,z,clamp(q,0.,1.)*(1.-.5*gl));c=c*1.06/(1.+max(max(c.r,c.g),c.b)*.10);gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`;
  const m = new ShaderMaterial('monoInk', scene, { vertex: 'monoInk', fragment: 'monoInk' }, { attributes: ['position', 'normal', 'center', 'coat', 'uv', 'top'], uniforms: ['viewProjection', 'eye', 'near', 'sun', 'warm', 'cool', 'hc', 'hw', 'air', 'box'], samplers: ['houseT'] });
  m.setTexture('houseT', house); m.setVector4('box', new Vector4(...box, 0)); m.setVector3('sun', WASH.sun); m.setColor3('warm', WASH.warm); m.setColor3('cool', WASH.cool); m.setColor3('hc', WASH.hazeCool); m.setColor3('hw', WASH.hazeWarm); m.setVector4('air', WASH.air); m.setFloat('near', old.near); m.backFaceCulling = old.cull;
  m.onBindObservable.add(() => m.getEffect().setVector3('eye', scene.activeCamera.globalPosition)); return m;
}
export function washSky(scene, wash) {
  const m = CreateSphere('washSky', { diameter: 2, segments: 12, sideOrientation: 1 }, scene), s = new ShaderMaterial('washSky', scene, { vertex: 'washSky', fragment: 'washSky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sun', 'hc', 'hw', 't'], samplers: ['wash', 'uN'] });
  s.setTexture('wash', wash); s.setTexture('uN', noise(scene)); s.setVector3('sun', WASH.sun); s.setColor3('hc', WASH.hazeCool); s.setColor3('hw', WASH.hazeWarm); s.setFloat('t', 0); s.backFaceCulling = false; s.disableDepthWrite = true; m.material = s; m.isPickable = false; m.infiniteDistance = true; m.alwaysSelectAsActiveMesh = true; m.scaling.setAll(300); m.applyFog = false; let t = 0;
  return { mesh: m, tick(dt) { s.setFloat('t', t += dt); } };
}
