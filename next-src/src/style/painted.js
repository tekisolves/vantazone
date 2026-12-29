// PAINTED LIGHT for a character with real pictures on him (the Runner v5): the calm, painted look of a hand-drawn film, not plastic and not a hard cartoon.
//   - two soft tones: warm where the light falls, cool blue-grey where it doesn't, with a brushed edge between them
//   - skin lets red through at the edge of the shade, leather gets one soft highlight, cloth none
//   - a cool light from behind draws his outline against a dark place, and thin ink closes the shape (outline(), below)
//   - the thread of Vanta: one current that leaves his chest and runs out to hands and shoes. power 0..1 makes it brighter and quicker
// Pictures: color (sRGB), normal, and one mix picture: red = baked shade in the folds, green = how matte it is, blue = where the thread glows.
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Rendering/outlineRenderer';
import { WORLD_LIGHT, VIEW, updateCharacterLight } from './toon.js';
// everybody shares one light: change it here (or per place) and all characters follow
// how each cloth answers: hz = how quickly it swings back, calm = how soon it stops (1 = no swing at all), give = how far it may go (metres), per = metres for each m/s2
const cloth = (hz, calm, give, per) => ({ hz, calm, give, per, x: new Vector3(), v: new Vector3() });
export const CLOTHS = { velvet: cloth(1.5, .42, .034, .0016), jacket: cloth(3.1, .55, .012, .0006), trousers: cloth(2.3, .50, .017, .0009) };
// 0.125 EACH SLEEVE AND EACH TROUSER LEG BY ITSELF. They all used to shake together, from what his chest did. Now each is moved by its own arm or leg: it is left behind when the limb
// starts, runs on when it stops, and hangs DOWN off a raised thigh or arm, because cloth has weight. Thick cotton legs swing wide and slow, the rolled leather-bound sleeves barely
// hz, calm, give as above; per = metres for each m/s2 of the limb itself; sag = metres it hangs when the limb lies flat
const limb = (bone, end, hz, calm, give, per, sag) => ({ bone, end, hz, calm, give, per, sag, x: new Vector3(), v: new Vector3(), p: null, u: new Vector3() });
export const LIMB_CLOTH = { legL: limb('calf_l', 'thigh_l', 2.2, .46, .030, .00042, .016), legR: limb('calf_r', 'thigh_r', 2.2, .46, .030, .00042, .016), armL: limb('lowerarm_l', 'upperarm_l', 3.6, .62, .011, .00013, .006), armR: limb('lowerarm_r', 'upperarm_r', 3.6, .62, .011, .00013, .006) };
// TIGHTNESS (0.126): where a strap goes round his thigh (0.64 and 0.755 m up) the cloth is tied down and hardly moves; between the straps and over the shin it is free. `tie` in the shader below
// rest(bone) = the matrix that puts his standing shape on that bone, in the world (world/wholebody.js)
export function moveLimbCloths(ch, rest, dt) { for (const c of Object.values(LIMB_CLOTH)) { const a = ch.nodes[c.bone + '_' + ch.tag].getAbsolutePosition(), x = a.x, y = a.y, z = a.z; if (!c.p || Math.abs(x - c.p.x) + Math.abs(z - c.p.z) + Math.abs(y - c.p.y) > 4) { c.p = new Vector3(x, y, z); c.u.setAll(0); c.x.setAll(0); c.v.setAll(0); continue; }
  const e = 1 - Math.exp(-dt / .03), ux = (x - c.p.x) / dt, uy = (y - c.p.y) / dt, uz = (z - c.p.z) / dt, ax = (ux - c.u.x) * e / dt, ay = (uy - c.u.y) * e / dt, az = (uz - c.u.z) * e / dt; c.u.x += (ux - c.u.x) * e; c.u.y += (uy - c.u.y) * e; c.u.z += (uz - c.u.z) * e; c.p.copyFromFloats(x, y, z);
  const M = rest(c.end).m, s = c.per, wx = -ax * s, wy = -ay * s, wz = -az * s, gx = -M[1] * c.sag, gy = (-M[5] + 1) * c.sag, gz = -M[9] * c.sag, T = [wx * M[0] + wy * M[1] + wz * M[2] + gx, wx * M[4] + wy * M[5] + wz * M[6] + gy, wx * M[8] + wy * M[9] + wz * M[10] + gz];   // (turned into his standing shape, where the shader works. The gravity part is nothing while the limb hangs straight)
  const w = 6.283 * c.hz, far = Math.hypot(T[0], T[1], T[2]), to = far > 1e-6 ? c.give * Math.tanh(far / c.give) / far : 1, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let k = 0; k < n; k++) for (const [i, q] of [[0, 'x'], [1, 'y'], [2, 'z']]) { c.v[q] += ((T[i] * to - c.x[q]) * w * w - c.v[q] * 2 * c.calm * w) * h; c.x[q] += c.v[q] * h; }
  if (!Number.isFinite(c.x.x + c.x.y + c.x.z)) { c.x.setAll(0); c.v.setAll(0); } } }
export function moveCloths(ax, ay, az, dt) { for (const c of Object.values(CLOTHS)) { const w = 6.283 * c.hz, k = w * w, tx = [-ax * c.per, -ay * c.per * .7, -az * c.per], q = ['x', 'y', 'z']; for (let i = 0; i < 3; i++) { const n = q[i], goal = Math.max(-c.give, Math.min(c.give, tx[i])); let t = dt; while (t > 0) { const h = Math.min(t, .012); c.v[n] += ((goal - c.x[n]) * k - c.v[n] * 2 * c.calm * w) * h; c.x[n] += c.v[n] * h; t -= h; } c.x[n] = Math.max(-c.give, Math.min(c.give, c.x[n])); } } }
export const PAINT = { key: new Vector3(-.55, .72, .62).normalize(), rim: new Vector3(.55, .35, -.80).normalize(), warm: new Color3(1.62, 1.44, 1.24), cool: new Color3(.40, .50, .70), under: new Color3(.30, .27, .30), rimCol: new Color3(.62, .86, 1.25), power: 0, t: 0, vantaLow: new Vector3(.05, .42, 1.55), vantaHigh: new Vector3(.55, 1.1, 1.9) };
const NONE = [0, 0, 0, 0];
const LIGHT = `
{vec3 alb=pow(max(baseColor.rgb,vec3(0.)),vec3(2.2)),N=normalize(normalW),G=normalize(vNormalW),V=viewDirectionW;vec3 mx=texture2D(mixTex,vMixUV).rgb;
 if(lining>.5&&(gl_FrontFacing==(lining>1.5))&&(vHome.y<.45||(vHome.y>1.50&&abs(vHome.x)<.2)||V.y<-.12)){alb=vec3(.150,.0050,.0105)*(.75+.5*mx.r);mx=vec3(.72,.85,0.);}      // the inside of his clothes: crimson
 float ao=mix(1.,mx.r,.9),matte=mx.g,skin=isSkin*smoothstep(.02,.07,alb.r-alb.b);
 // HIS DYES (world/custom.js): a = 1 the cloth's own light and dark in a new colour, 2 = a skin tone (it follows the painting, so lips, scars and brows stay)
 {vec4 dy=pDye;/*D*/dy=vDye;/*d*/float bare=smoothstep(.02,.07,alb.r-alb.b)*step(alb.r,.62);/*D*/if(dy.a<1.5&&alb.g>.045&&pTone.a>1.)alb=mix(alb,alb*pTone.rgb,bare*isSkin);/*d*/
  if(dy.a>1.5)alb=mix(alb,min(alb*dy.rgb,vec3(1.)),bare);else if(dy.a>.5){float l=dot(alb,vec3(.3,.59,.11)),mid=dy.a-1.;vec3 to=dy.rgb*mix(l,mid*1.6,smoothstep(1.4,5.,l/mid)*.7);alb=mix(to,alb,/*D*/isSkin*bare*step(.045,alb.g)*step(dy.a,1.5)+/*d*/0.);}}
 float sun=inWorld>.5?clamp(1.-numLights*(1.-aggShadow),0.,1.):clamp(shadow,0.,1.);                                                                         // his own hood, hair and arms shade him
 float br=(texture2D(mixTex,vMixUV*3.7).r-.8)*.05;                                                      // (the brush: the edge of the shade is never a ruler line)
 float h=dot(N,pKey)*.5+.5-(1.-ao)*.22+br;h=min(h,mix(.36,1.,sun)+.04*skin);
 float a=smoothstep(.40,.62,h),b=smoothstep(.70,.96,h);float lit=a*.74+b*.26;                         // shade, light, and a little more where it faces the light
 vec3 k=vec3(lit),k3=vec3(lit);k.r=mix(k.r,smoothstep(.35,.635,h)*.74+b*.26,skin);
 vec3 amb=mix(pUnder,pCool,N.y*.5+.5)*mix(.35,1.,ao)*mix(1.,1.25,skin);
 vec3 c=alb*(amb+pWarm*k);
 c+=vec3(.0035,.0042,.0062)*(1.-skin)*(.4+.6*ao)*(.5+.5*N.y);                                           // black cloth is never a hole
 vec3 H=normalize(pKey+V);float g=pow(max(dot(N,H),0.),mix(60.,10.,matte));c+=pWarm*g*a*mix(.16,.004,smoothstep(.40,.82,matte))*mix(1.,.45,skin);
 float f=1.-clamp(dot(N,V),0.,1.),r=max(dot(N,pRim),0.);c+=pRimC*pow(f,2.6)*r*(.05+alb*1.1)*ao*mix(1.,.8,skin);
 float way=abs(vHome.x)*1.1+abs(vHome.y-1.40),p=pow(.5+.5*sin(way*5.2-pTime*(1.5+3.*pPower)),4.);
 /*V*/if(velvet>.5){vec2 q=vMixUV;float inside=step(50.,q.x);q.x-=100.*inside;float side=capeW>0.?min(q.x,capeW-q.x):9.;vec2 sewn=vec2(0.);if(sewAt.z>0.)sewn=(q-sewAt.xy)/sewAt.z+.5;q.y=min(q.y,side);float nap=texture2D(mixTex,q*7.).r;float edge=smoothstep(.030,.026,q.y),line=smoothstep(.0022,.0010,abs(q.y-.0325));                     // VELVET: dark where you look straight into the pile, light along every fold's shoulder. A satin hem, and one bronze thread along it
  vec3 vb=vec3(.118,.0032,.0085),vs=vec3(.17,.012,.022),vc=vec3(.10,.014,.030);if(pDye.a>.5){vec3 w=pDye.rgb*max(pDye.a-1.,.004);vb=w*.72;vs=w*1.05+.006;vc=w*.55+.008;}
  vec3 deep=vb*(.72+.56*nap);deep*=mix(.50,1.12,pow(f,.8));vec3 v=deep*(amb*1.05+pWarm*k)+pWarm*vs*pow(f,2.6)*(.25+.75*a)*ao+pCool*vc*pow(f,3.);
  vec3 sat=vb*.64*(amb+pWarm*k)+pWarm*vec3(.22,.05,.05)*pow(max(dot(N,H),0.),26.)*a;v=mix(v,sat,edge);v=mix(v,vec3(.36,.20,.085)*(amb+pWarm*k)+pWarm*vec3(.5,.34,.18)*pow(max(dot(N,H),0.),18.)*a*.6,line*smoothstep(.012,.004,fwidth(q.y)));
  if(sewAt.z>0.&&inside<.5&&sewn.x>0.&&sewn.x<1.&&sewn.y>0.&&sewn.y<1.){vec2 su=vec2(sewn.x,1.-sewn.y);float k=texture2D(sewMask,su).r;float up=texture2D(sewMask,su+vec2(-.004,-.004)).r,dn=texture2D(sewMask,su+vec2(.004,.004)).r;
   vec3 t=pow(texture2D(sewCol,su).rgb,vec3(2.2));float gold=smoothstep(.10,.35,t.r-t.b);float st=(sewn.x*.82+sewn.y*.57)*230.;float sw=fwidth(st);float rows=mix(.5+.5*sin(st*6.283),.5,smoothstep(.25,.7,sw));
   vec3 th=t*(amb*1.1+pWarm*k3)*(.74+.40*rows);th+=pWarm*mix(vec3(.10,.11,.12),vec3(.75,.50,.20),gold)*pow(max(dot(N,H),0.),mix(14.,22.,gold))*(.35+.65*rows)*a;th*=1.+.55*clamp(k-dn,-1.,1.)-.45*clamp(k-up,-1.,1.);
   v*=1.-.35*smoothstep(0.,.5,k)*(1.-smoothstep(.5,1.,k));v=mix(v,th,smoothstep(.35,.65,k));}
  c=v+pRimC*pow(f,3.)*r*(vs*1.6+.03)*ao;}/*v*/
 float glow=smoothstep(.16,.62,mx.b)*(1.-step(.5,velvet));vec3 van=mix(pVanL,pVanH,clamp(p*.6+pPower*.5,0.,1.));
 c=c*(1.-.8*glow)+van*glow*(.55+.75*p+1.3*pPower);
 // THE DRAWING (28 Dec 2026): what a pencil and a brush pen leave behind. Two layers of slanted strokes that sit ON him (they move with the cloth, they never swim over the screen),
 // closest together where the shade is deepest; ink gathers in the folds. Strokes thinner than a pixel fade out by themselves, so far off he is clean
 if(velvet<.5){vec3 q=vHome;float wob=sin(q.y*61.+q.x*37.)*.12+sin(q.x*23.-q.z*41.)*.16;float s1=(q.x*.62+q.y*.78+q.z*.35)*(skin>.5?330.:250.)+wob*2.,s2=(q.x*-.70+q.y*.60+q.z*.30)*230.+wob*2.;
  float w1=fwidth(s1),w2=fwidth(s2);float l1=smoothstep(.30-w1*.6,.42+w1*.6,abs(fract(s1)-.5)),l2=smoothstep(.34-w2*.6,.45+w2*.6,abs(fract(s2)-.5));
  float brk=smoothstep(.25,.6,.5+.5*sin(q.y*97.+q.x*53.+floor(s1)*2.4));float dk=1.-lit;
  float ha=l1*brk*smoothstep(.35,.9,dk)*(1.-smoothstep(.45,1.1,w1)),hb=l2*smoothstep(.75,1.15,dk+(1.-ao)*.7)*(1.-smoothstep(.45,1.1,w2));
  float bl=smoothstep(.10,.02,dot(alb,vec3(.33)));                                                     // (black cloth: the strokes are light, like chalk on black paper; skin and crimson: dark ink)
  c=mix(c*(1.-(.34*ha+.26*hb)*(1.-.45*skin)),c+vec3(.0060,.0072,.0098)*(ha+.7*hb)*ao,bl);
  c*=1.-.55*smoothstep(.55,.20,ao)*(1.-glow);}
 color.rgb=pow(max(c,vec3(0.)),vec3(.4545));}
`.replace(/\/\/.*$/gm, '');      // (the notes are for people: a ; inside one would cut the shader in two)
export function painted(scene, name, { color, normal, mix, skin = 0, bump = 1, lining = 0, world = 0, velvet = 0, sway = 0, sewn = null, dyed = 0 }) {
  const m = new CustomMaterial(name, scene); m.diffuseTexture = color; if (normal) { m.bumpTexture = normal; normal.level = bump; } m.specularColor = new Color3(0, 0, 0); m.useAlphaFromDiffuseTexture = false;
  m.AddUniform('mixTex', 'sampler2D', mix); const P = world ? inWorld(scene) : PAINT; for (const [n, v] of [['pKey', P.key], ['pRim', P.rim], ['pWarm', P.warm], ['pCool', P.cool], ['pUnder', P.under], ['pRimC', P.rimCol]]) m.AddUniform(n, 'vec3', v);
  m.AddUniform('pDye', 'vec4', new Vector4(0, 0, 0, 0)); m.AddUniform('pTone', 'vec4', new Vector4(0, 0, 0, 0)); m.AddUniform('pVanL', 'vec3', PAINT.vantaLow); m.AddUniform('pVanH', 'vec3', PAINT.vantaHigh);
  for (const n of ['pPower', 'pTime', 'isSkin', 'lining', 'inWorld', 'velvet']) m.AddUniform(n, 'float', 0);
  if (dyed) m.AddAttribute('dye'); m.Vertex_Definitions('varying vec3 vHome;varying vec2 vMixUV;' + (dyed ? 'attribute vec4 dye;varying vec4 vDye;' : '')); m.Vertex_MainEnd('vHome=position;vMixUV=uv;' + (dyed ? 'vDye=dye;' : '')); m.Fragment_Definitions('varying vec3 vHome;varying vec2 vMixUV;' + (dyed ? 'varying vec4 vDye;' : ''));
  const L = dyed ? LIGHT : LIGHT.replace(/\/\*D\*\/[\s\S]*?\/\*d\*\//g, ''); m.Fragment_Before_Fog(velvet ? L : L.replace(/\/\*V\*\/[\s\S]*?\/\*v\*\//, '')); m.onBindObservable.add(() => { const e = m.getEffect(); e.setFloat('pPower', PAINT.power); e.setFloat('pTime', PAINT.t); e.setFloat('isSkin', skin); e.setFloat('lining', lining); e.setFloat('inWorld', world); e.setFloat('velvet', velvet); const d = m.vzDye, t = m.vzSkin; e.setFloat4('pDye', ...(d || NONE)); e.setFloat4('pTone', ...(t || NONE)); });
  // something embroidered on the velvet (sewn: { color, mask, wide(), at: [share of the way round, metres up from the hem], size }): raised silk and gold thread, stitched in rows
  if (velvet) { m.AddUniform('sewCol', 'sampler2D', sewn?.color || color); m.AddUniform('sewMask', 'sampler2D', sewn?.mask || mix); m.AddUniform('sewAt', 'vec4', new Vector4(0, 0, 0, 0)); m.AddUniform('capeW', 'float', 0); m.onBindObservable.add(() => { const e = m.getEffect(), w = sewn?.wide() || 0; e.setFloat('capeW', w); e.setFloat4('sewAt', sewn ? sewn.at[0] * w : 0, sewn ? sewn.at[1] : 0, sewn && w ? sewn.size : 0, 0); }); }
  // HIS CLOTHES HAVE WEIGHT: when he starts, stops, turns or lands, each cloth is left behind a little and settles, at its own pace (CLOTHS, updated in world/wholebody.js)
  if (sway) { const one = sway === 2, N = one ? ['swayA'] : ['swayA', 'legL', 'legR', 'armL', 'armR']; for (const n of N) m.AddUniform(n, 'vec3', new Vector3()); m.onBindObservable.add(() => { const e = m.getEffect(); e.setVector3('swayA', one ? CLOTHS.velvet.x : CLOTHS.jacket.x); if (!one) for (const n in LIMB_CLOTH) e.setVector3(n, LIMB_CLOTH[n].x); });
    m.Vertex_Before_PositionUpdated(one ? 'positionUpdated+=swayA*smoothstep(1.58,1.34,positionUpdated.y);' : 'float hy=positionUpdated.y,hx=abs(positionUpdated.x),lf=smoothstep(-.02,.02,positionUpdated.x),tie=1.-.82*exp(-pow((hy-.64)/.030,2.))-.82*exp(-pow((hy-.755)/.036,2.));positionUpdated+=swayA*smoothstep(1.32,1.02,hy)*step(.93,hy)*step(hx,.27)*.8+mix(armR,armL,lf)*smoothstep(.27,.36,hx)*smoothstep(1.12,1.24,hy)*smoothstep(1.44,1.34,hy)+mix(legR,legL,lf)*tie*smoothstep(.31,.45,hy)*smoothstep(.93,.66,hy)*step(hx,.30);'); }
  return m;
}
// in the game his light is the place's own sun, sky and ground (toon.js works them out once a frame), in the same painted tones. The edge light comes from behind whatever you look from
const placed = new WeakMap();
function inWorld(scene) { if (placed.has(scene)) return placed.get(scene); const W = WORLD_LIGHT, P = { key: W.key, rim: new Vector3(), warm: new Color3(), cool: new Color3(), under: new Color3(), rimCol: new Color3() }; placed.set(scene, P);
  scene.onBeforeCameraRenderObservable.add(() => { updateCharacterLight(scene); W.sunCol.scaleToRef(1.55 + .35 * VIEW.k, P.warm); W.sky.scaleToRef(1.05, P.cool); W.ground.scaleToRef(1.15, P.under); W.sky.scaleToRef(2.1, P.rimCol); const c = scene.activeCamera; if (c?.getDirection) { const f = c.getDirection(Vector3.Forward()), r = W.right; P.rim.set(f.x * .8 - r.x * .5, .35, f.z * .8 - r.z * .5).normalize(); } });
  return P; }
// thin ink round the shape: hair-thin close up, never thicker than a line far off
export function outline(mesh, width = .0016, hex = '#0b0a10') { mesh.renderOutline = true; mesh.outlineWidth = width; mesh.outlineColor = Color3.FromHexString(hex); }
