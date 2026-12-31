// SKREE, the Warden's griffin. (Skree is a SHE. Older notes in these files still say "he".) Loads her, gives him the game's own character light and ink, and makes his seals and eyes breathe.
//   const skree = await loadSkree(scene, tier);  skree.play('Walk');  skree.tick(dt) every frame;  skree.power = 0..1 (calm .. about to roar)
// Want to change something? Start here
//   his shape, colours, feathers, harness   tools/beast/sculpt.py (then dump, sculpt, build: see tools/beast/README.md)
//   how the feathers and fur are inked      INKED below
//   how brightly his power glows            GLOW below
// Cost: about 15,000 triangles, no pictures at all, 3 draw calls (his body, its outline, his glow).
// Base model: "Griffin" by vinish.dev, CC BY 4.0. That line must stay in the game's credits.
import { INKED as PAINTED } from '../style/caps.js';
import { BRUSH } from '../style/beastink.js';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import '@babylonjs/core/Rendering/outlineRenderer';
import '@babylonjs/core/Animations/animatable';
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Armour } from './mount/Armour.js';
import { CAPS } from '../style/caps.js';
import { toon, ink } from '../style/toon.js';

export const SKREE = { scale: 5, back: .346, credit: '"Griffin" by vinish.dev, CC BY 4.0, changed' };   // scale 5 = metres for each unit. back = how much was added to her back (tools/beast/longer.mjs BACK: keep the two the same)
export const GLOW = { calm: .42, full: 2.1, breath: .16, speed: 1.5 };                       // resting light, roaring light, how much it breathes, how fast

// vBeast = across the feather (-1..1), along it (0..1), what it is: 0 fur, 1 feather, 2 hard (iron, horn, leather)
const INKED = `
 if(vBeast.z<.5){                                                      // FUR: long dry-brush strokes that run back along his body
  vec3 q=vHead*vec3(95.,95.,17.);vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
  #define HB(o) fract(sin(dot(i+o,vec3(12.9898,78.233,37.719)))*43758.5453)
  float n=mix(mix(mix(HB(vec3(0.,0.,0.)),HB(vec3(1.,0.,0.)),f.x),mix(HB(vec3(0.,1.,0.)),HB(vec3(1.,1.,0.)),f.x),f.y),mix(mix(HB(vec3(0.,0.,1.)),HB(vec3(1.,0.,1.)),f.x),mix(HB(vec3(0.,1.,1.)),HB(vec3(1.,1.,1.)),f.x),f.y),f.z);
  float seen=1.-smoothstep(.35,1.1,fwidth(vHead.y)*95.);alb*=mix(1.,.74+.52*n,seen*.75);
 }else if(vBeast.z<1.5){                                               // FEATHERS: a dark root, a pale edge, one quill line, a few splits
  float e=abs(vBeast.x),v=vBeast.y,aw=max(fwidth(vBeast.x),.001),dk=1.-smoothstep(.02,.12,dot(alb,vec3(.33)));
  alb*=mix(.42,1.,smoothstep(.0,.42,v));
  float quill=(1.-smoothstep(.035,.035+aw*1.5,e))*(1.-smoothstep(.2,.7,aw)),rim=smoothstep(.80-aw,.86,e)*(1.-smoothstep(.25,.8,aw));
  float split=smoothstep(.93,.98,fract(v*7.-e*1.6))*smoothstep(.35,.6,e)*(1.-smoothstep(.12,.4,aw));
  alb=mix(alb,mix(alb*.45,alb*2.1+.006,dk),clamp(rim*.75+quill*.6,0.,1.));alb*=1.-split*.5;
 }
`;
// PAINTED INK (style/beastink.js). DYE: her black is ink you can see feathers in, her white is old bone, her crimson keeps its strength. LIGHT: warm sun or cool shade with a brushed edge between them
const DYE = ` {float al=dot(alb,vec3(.3,.59,.11)),red=smoothstep(.02,.10,alb.r-max(alb.g,alb.b)*1.6);
  float ws=bkWash(vHead*3.1),dr=bkDry(vec2(vHead.x*2.+vHead.y*3.,vHead.z*1.6));
  vec3 bone=vec3(.60,.515,.395)*(al*1.18+.02),inkc=mix(vec3(al),alb,.25)*.42+vec3(.0085,.0140,.0285)*(vBeast.z>1.5?.8:1.);
  vec3 dyed=mix(inkc,bone,smoothstep(.05,.30,al));alb=mix(dyed,alb*vec3(.86,.80,.80),red);alb*=1.+ws*.46+(dr-.5)*.42;}
`;
const TWO_LIGHTS = `float bk=(bkDry(vec2(vHead.x*3.+vHead.y*2.,vHead.z*2.4))-.5)*.17+bkWash(vHead*4.3)*.12,ka=smoothstep(.47,.585,h+bk)*sun,kb=smoothstep(.70,.98,h);
 vec3 warm=cSunCol*vec3(2.35,1.72,1.12),cool=mix(cGround*vec3(1.05,.92,.86),cSky*vec3(.92,1.06,1.30),N.y*.5+.5);
 vec3 c=alb*(cool*mix(.34,1.,ao)*1.12+warm*ka*(.66+.34*kb)*mix(.55,1.,ao));key=vec3(ka);
 c+=alb*warm*vec3(1.,.42,.22)*.15*exp(-pow((ka-.5)*3.4,2.));`;
export async function loadSkree(scene, tier, url = 'skree.glb') {
  const box = await LoadAssetContainerAsync(url, scene, typeof url === 'string' ? undefined : { pluginExtension: '.glb' }); box.addAllToScene();
  const root = box.rootNodes[0], meshes = box.meshes.filter(m => m.getTotalVertices() > 0), hide = meshes.find(m => m.material?.name === 'skree_hide'), glow = meshes.find(m => m.material?.name === 'skree_glow');
  const plate = meshes.find(m => m.material?.name === 'skree_armour'), plateGlow = meshes.find(m => m.material?.name === 'skree_armourglow');
  root.scaling.scaleInPlace(SKREE.scale); for (const m of meshes) { m.isPickable = false; m.alwaysSelectAsActiveMesh = false; }

  // unpack: the light normal and the drawing guide travelled in the file as "tangent" and "uv"
  const unpack = (hide, uvs = true) => { const T = hide.getVerticesData('tangent'), U = hide.getVerticesData('uv'), n = T.length / 4, L = new Float32Array(n * 4), B = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { L[i * 4] = T[i * 4]; L[i * 4 + 1] = T[i * 4 + 1]; L[i * 4 + 2] = T[i * 4 + 2]; L[i * 4 + 3] = 0; B[i * 3] = uvs ? U[i * 2] : 0; B[i * 3 + 1] = uvs ? U[i * 2 + 1] : 0; B[i * 3 + 2] = T[i * 4 + 3]; }
  hide.removeVerticesData('tangent'); hide.setVerticesData('lightN', L, false, 4); hide.setVerticesData('beast', B, false, 3);
  const C = hide.getVerticesData('color'); for (let i = 3; i < C.length; i += 4) C[i] *= .45; hide.setVerticesData('color', C, false, 4); return U; };
  unpack(hide); const plateOf = unpack(plate, false), glowOf = plateGlow.getVerticesData('uv'); plateGlow.removeVerticesData('tangent');   // folds, packed the way toon.js expects them (not skin)

  // the same light, hatching and outline as the Runner, plus the feathers
  const mat = toon(scene, 'skree'), part = mat.CustomParts; mat.AddAttribute('beast');
  part.Vertex_Definitions = (part.Vertex_Definitions || '') + 'attribute vec3 beast;varying vec3 vBeast;'; part.Vertex_MainEnd += 'vBeast=beast;';
  part.Fragment_Definitions = (part.Fragment_Definitions || '') + 'varying vec3 vBeast;'; part.Fragment_Before_Fog = part.Fragment_Before_Fog.replace(' float a=vColor.a', INKED + (PAINTED ? DYE : '') + ' float a=vColor.a');
  if (PAINTED) { const was = part.Fragment_Before_Fog; part.Fragment_Definitions += BRUSH; part.Fragment_Before_Fog = was.replace(' vec3 c=alb*(amb*mix(vec3(.45),vec3(1.),fold)+cSunCol*key);', () => TWO_LIGHTS); if (part.Fragment_Before_Fog === was) throw new Error('toon.js changed: where does the light go?'); }
  mat.onBindObservable.add(() => mat.getEffect()?.setFloat('cHatch', CAPS.lowp ? 0 : .4));   // lighter hatching than on people: he is mostly black and white already
  // when he burns: a red rim on every edge of him that turns away from you, and an under-light from the fire
  mat.AddUniform('burnK', 'float', 0); mat.AddUniform('burnT', 'float', 0);
  part.Fragment_Before_Fog = part.Fragment_Before_Fog.replace(' color.rgb=pow(max(c', ` if(burnK>.01){if(vBeast.z>.5&&vBeast.z<1.5){float hd=length((vHead-vec3(0.,1.12,.28))*vec3(1.,1.,.8)),fr=burnK*4.9-.2,on=smoothstep(0.,.35,fr-hd),line=exp(-pow((hd-fr)*7.,2.))*step(burnK,.985),y=vBeast.y,x=abs(vBeast.x);
   float vein=(1.-smoothstep(.05,.05+max(fwidth(vBeast.x),.02)*2.,x))*smoothstep(.05,.3,y),tip=smoothstep(.58,1.,y+.10*sin(burnT*1.6+hd*7.)),rim=smoothstep(.62,.95,x)*smoothstep(.3,.8,y),br=.80+.20*sin(burnT*2.1-hd*5.);
   c=mix(c,c*vec3(.30,.05,.05),on*clamp(tip*1.1+rim*.6,0.,1.));c+=(vec3(.56,.0025,.015)*(tip*tip*.95+rim*.34)+vec3(1.,.045,.045)*vein*.45)*on*br+vec3(1.,.10,.09)*line*.8;}
  float q=pow(f,3.2)*(.75+.25*sin(burnT*23.+vPositionW.y*2.)*sin(burnT*9.+vPositionW.x*1.7));c+=vec3(.85,.02,.03)*(q*.8+.035*max(0.,-N.y))*burnK;}
 color.rgb=pow(max(c`);
  if (PAINTED) for (const [a, b] of [['vec3(.56,.0025,.015)', 'vec3(.30,.0050,.0110)'], ['vec3(1.,.045,.045)', 'vec3(.55,.040,.036)'], ['vec3(1.,.10,.09)', 'vec3(.70,.075,.060)'], ['vec3(.85,.02,.03)', 'vec3(.34,.0090,.0140)']]) part.Fragment_Before_Fog = part.Fragment_Before_Fog.replace(a, b);      // (his fire on his own feathers: the same crimson as the brush strokes)
  mat.onBindObservable.add(() => { const e = mat.getEffect(); e?.setFloat('burnK', me.power); e?.setFloat('burnT', me.t); });
  hide.material = mat; hide.renderOutline = true; hide.outlineWidth = 1.5; hide.outlineColor = ink(scene, '#17131a'); hide.receiveShadows = true;

  // his power: eyes, forehead seals and the lines in the harness. Lit by itself, at any hour
  const g = new CustomMaterial('skreeGlow', scene); g.disableLighting = true; g.emissiveColor = Color3.White(); g.AddUniform('burn', 'float', 1);
  const eyeAt = new Vector3();
  // THE EYES. Calm: a dark eye with a pale ring and a bright white pupil. With his power up the whole eye burns red. (vColor.a = how far from the middle)
  { const p = glow.getVerticesData('position'), c = glow.getVerticesData('color'); let lo = 9, hi = -9, z = 0, n = 0; for (let i = 0; i < p.length / 3; i++) if (c[i * 4 + 3] < .95) { lo = Math.min(lo, p[i * 3 + 1]); hi = Math.max(hi, p[i * 3 + 1]); z += p[i * 3 + 2]; n++; } eyeAt.set((lo + hi) / 2, (hi - lo) / 2, z / n); }
  g.AddUniform('lids', 'float', 0); g.AddUniform('eyeAt', 'vec3', eyeAt); g.Vertex_Definitions('varying vec3 vEyeP;'); g.Fragment_Definitions('varying vec3 vEyeP;'); g.Vertex_MainEnd('vEyeP=position;');
  g.AddUniform('hot', 'float', 0); g.Fragment_Before_Fog(`vec3 gc=vColor.rgb*burn;if(vColor.a<.95){float r=(vColor.a-.1)/.7;
 vec3 calm=mix(vec3(1.),vec3(.012,.010,.014),smoothstep(.27,.33,r));calm=mix(calm,vec3(.30,.29,.31),smoothstep(.40,.46,r)*(1.-smoothstep(.70,.80,r)));calm=mix(calm,vec3(.01),smoothstep(.80,.92,r));
 vec3 fire=mix(vec3(1.6,.75,.45),vec3(1.5,.05,.05),smoothstep(.05,.42,r));fire=mix(fire,vec3(.35,.0,.01),smoothstep(.72,1.,r));gc=mix(calm,fire,hot);
 float ey=(vEyeP.y-eyeAt.x)/eyeAt.y+.18*abs(vEyeP.z-eyeAt.z)/eyeAt.y,lid=1.15-2.3*lids,low=-1.15+.35*lids;                    // THE LIDS: the upper one comes down over the eye, a pale line at its edge
 if(ey>lid||ey<low)gc=mix(vec3(.030,.027,.030),vec3(.42,.40,.38),step(abs(ey-lid),.13)*step(lids,.98)+step(.98,lids)*step(abs(ey+1.0),.16));}
 color.rgb=pow(max(gc,vec3(0.)),vec3(.4545));color.a=1.;`); g.transparencyMode = 0; g.backFaceCulling = false;
  const me = { root, hide, glow, meshes, power: 0, t: 0, clips: Object.fromEntries(box.animationGroups.map(a => [a.name, a])), now: null, burn: 1, lids: 0, dim: 1 };
  g.onBindObservable.add(() => { const e = g.getEffect(); e?.setFloat('burn', me.burn); e?.setFloat('lids', me.lids); e?.setVector3('eyeAt', eyeAt); e?.setFloat('hot', Math.min(1, me.power * 1.4)); }); glow.material = g; plate.material = mat; plateGlow.material = g; plate.receiveShadows = true; plate.renderOutline = !tier?.phone; plate.outlineWidth = 1.2; plate.outlineColor = hide.outlineColor;
  me.armour = new Armour(hide.parent.metadata?.gltf?.extras?.plates || [], [[plate, plateOf], [plateGlow, glowOf]]);

  me.quills = hide.parent.metadata?.gltf?.extras?.quills || [];                     // the feathers' own bones (world/mount/Quills.js)

  // change clip with a short cross-fade, so he never snaps from one pose to the next
  for (const a of box.animationGroups) { a.stop(); a.enableBlending = true; a.blendingSpeed = .06; }
  // (some moves say nothing about some bones, the tail mostly: those drift back to rest instead of staying bent from the last move)
  const bones = new Map(); for (const a of box.animationGroups) for (const x of a.targetedAnimations) if (x.animation.targetProperty === 'rotationQuaternion' && !bones.has(x.target)) bones.set(x.target, Quaternion.Identity());
  let idle = [];
  me.play = (name, loop = true, speed = 1) => { const a = me.clips[name]; if (!a || (a === me.now && loop)) return; me.now?.stop(); me.now = a; a.start(loop, speed, a.from, a.to); const used = new Set(a.targetedAnimations.map(x => x.target)); idle = [...bones].filter(([b]) => !used.has(b)); };
  // FEET ON THE GROUND: some of the borrowed moves were made for smaller paws, so the lowest toe or heel sets his height. me.grounded = false in the air
  const paws = ['Front_Paw_L', 'Front_Paw_R', 'Hind_Paw_L', 'Hind_Paw_R'].map(n => root.getDescendants().find(x => x.name === n)), SOLE = [new Vector3(0, -.088, .38), new Vector3(0, -.095, .12), new Vector3(0, -.09, -.09)], at = new Vector3(); let lift = 0; me.grounded = 1; me.crouch = 0;
  const settle = () => { let low = 1e9; for (const p of paws) { const m = p.computeWorldMatrix(true); for (const s of SOLE) low = Math.min(low, Vector3.TransformCoordinatesToRef(s, m, at).y); } return low - root.getAbsolutePosition().y; };
  let t = 0; me.rest = dt => { for (const [b, rest] of idle) Quaternion.SlerpToRef(b.rotationQuaternion, rest, 1 - Math.exp(-dt * 6), b.rotationQuaternion); };   // (call it BEFORE the body's tick, or the two pull the tail two ways)
  me.tick = dt => { t += dt; me.t = t; const low = me.grounded ? -settle() : 0, want = (Math.max(0, low) + Math.min(0, low) * me.crouch) * me.grounded;   // (crouch: he comes DOWN to his bent legs)
    lift += (want - lift) * (1 - Math.exp(-dt * 14)); for (const m of meshes) m.parent.position.y = lift / SKREE.scale; me.burn = GLOW.calm + (GLOW.full - GLOW.calm) * me.power + Math.sin(t * GLOW.speed) * GLOW.breath * (1 - me.power * .5); me.burn *= me.dim; };
  const mark = n => root.getDescendants().find(x => x.name === n), pair = n => [mark(n + '_L'), mark(n + '_R')];   // the points things hold on to (tools/beast/sculpt.py MARKS)
  me.marks = { seat: mark('Seat'), pat: mark('Pat'), pegs: pair('Peg'), reins: pair('Rein'), guides: pair('Guide') }; me.seat = me.marks.seat; me.tips = pair('Tip'); me.head = mark('Head'); me.beak = mark('Beak'); me.claws = pair('Front_Paw');
  // his four legs, for world/mount/Gait.js: where each paw stands when he's still [sideways, forwards], and how high the ankle joint sits (metres)
  me.legs = ['Front', 'Hind'].flatMap(e => ['L', 'R'].map(s => ({ bones: ['Upper', 'Lower', 'Pastern', 'Paw'].map(b => mark(`${e}_${b}_${s}`)), home: e === 'Front' ? [.92, 2.38] : [1.0, -4.40 - SKREE.back * SKREE.scale], tall: .46, side: s === 'L' ? 1 : -1, hind: e === 'Hind' })));
  me.play('Idle'); return me;
}
