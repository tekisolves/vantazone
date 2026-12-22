// INK (0.43): the drawn outline, one pen for the whole world. What manga and comic inkers do, as rules:
//   - the line is THIN where the light falls and HEAVY on the shaded underside (that alone makes a shape feel solid)
//   - close things get a bold line, far things a fine one, and the haze eats it in the end (depth)
//   - 0.44: an ACCENT, not a border: fine, and a darker shade of the thing it goes round (a red coat gets a wine line), never black
//   - no ruler: the weight wanders a little along the line, like a nib
// How it's drawn (Guilty Gear Xrd's way for characters, so it's free to vary at every point):
//   characters, gear, landmarks: a slightly bigger dark copy, seen only where it sticks out behind (an "inverted hull")
//   trees, rocks, hills:         the paint shader itself darkens the last pixels before a round shape turns away (painterly.js)
//   buildings:                   drawn strokes along their edges, crossing a little at the corners like an architect's sketch
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/outline.vertex';
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { HAIR_SWAY, WIND, wind } from '../world/wind.js';
const ZERO3 = Vector3.Zero();

// 0.49 COMIC INK, after Spider-Verse (Sony Imageworks: ink lines inside the shapes, not only round them, and hatching that IS
// the shading; "Linework in Spider-Man: Across the Spider-Verse", SIGGRAPH 2023), kept to a light touch:
//   INNER LINES  where a surface turns away from you inside a shape (the side of the nose, a cheekbone, a knuckle, a fold, the
//                edge of a sleeve over the chest), drawn with the same pen rules: heavier in shade, finer far away
//   CREASES      where the real surface folds sharper than its smoothed light (eyelids, lips, knuckles, cloth folds)
//   HATCHING     parallel pen strokes, only in the deepest shade, laid on the SURFACE (so they move with it, never swim
//                across it), thinning out with distance until they vanish
// All in the colour of the thing itself, darker (the 0.44 rule: an accent, never black). COMIC_K below is the one knob.
export const COMIC_K = { lines: 1, hatch: 1 };
// GLSL: c = colour so far (linear), Ng = the true surface normal, V = to the eye, P = a point on the surface that moves with it,
// shd = 0 in full light .. 1 in full shade, Nl = the smoothed light normal (or Ng), d = distance to the eye, k = strength
export const COMIC = `
vec3 comicInk(vec3 c,vec3 Ng,vec3 V,vec3 P,float shd,vec3 Nl,float d,float k,float hatchOn){
 float near=1.-smoothstep(8.,26.,d);
 float iv=dot(Ng,V),iw=max(fwidth(iv),1e-4),px=mix(.8,1.7,shd)*(.6+.4*near);
 float inner=(1.-smoothstep(px*.6,px*1.25,iv/iw))*smoothstep(-px*1.6-1.5,-px*.7,iv/iw)*near;
 float cr=1.-dot(Ng,Nl),crw=max(fwidth(cr),1e-4),crease=smoothstep(.18,.34,cr)*(1.-smoothstep(.0,1.,crw*6.))*near*.8;
 float hu=dot(P,vec3(.55,.75,.36))*95.,hw=fwidth(hu),tri=abs(fract(hu)-.5)*2.,wl=.42*smoothstep(.58,.92,shd);
 float hatch=(1.-smoothstep(wl-hw,wl+hw,tri))*step(.001,wl)*(1.-smoothstep(.22,.5,hw))*hatchOn;
 float a=max(max(inner,crease)*.9,hatch*.5)*k;
 return mix(c,c*vec3(.40,.34,.43),clamp(a,0.,1.));}
`;
// the pen: how wide (m) the line is, for a surface facing `n`, at distance `d` from the camera. `p` = any point on the model (for the wander)
export const PEN = `
float inkPen(vec3 n,float d,vec3 p){
 float shade=.5-.5*dot(n,vec3(.32,.82,.47));
 float wander=.88+.24*fract(sin(dot(floor(p*23.),vec3(12.99,78.23,37.72)))*43758.5);
 return min(.0020*pow(clamp(d,.35,60.),.78),.020)*(.40+1.05*shade)*wander;}
`;
// Babylon's own outline (used by the body, the gun, landmarks) draws with the same pen. mesh.outlineWidth = 1 is the normal line
{ const K = 'outlineVertexShader', s = ShaderStore.ShadersStore[K];
  if (!s.includes('inkPen')) ShaderStore.ShadersStore[K] = s.replace('void main(void)', PEN + 'void main(void)')
    .replace('vec4 worldPos=finalWorld*vec4(offsetPosition,1.0);gl_Position=viewProjection*worldPos;',
      `vec4 worldPos=finalWorld*vec4(positionUpdated,1.0);vec3 inkN=mat3(finalWorld)*normalUpdated;float inkL=length(inkN);inkN/=max(inkL,1e-5);
worldPos.xyz+=inkN*inkPen(inkN,(viewProjection*worldPos).w,positionUpdated)*offset*min(1.,length(normalUpdated));gl_Position=viewProjection*worldPos;`); }

// the outline of clothes: same pen, and it swings with the cloth (toon.js FOLLOW-THROUGH)
// 0.52 THE BACKDROP: how bright the world behind a character is, looking up (sky) and looking down (land). Written each frame by
// style/toon.js updateCharacterLight from the world's own lights; read by the clothes' outline below
export const BACKDROP = { sky: .8, ground: .45 };
export function inkCloth(scene) {
  const m = new CustomMaterial('inkCloth', scene); m.disableLighting = true; m.diffuseColor = m.specularColor = Color3.Black(); m.emissiveColor = new Color3(.17, .155, .19)   /* (times the cloth's own colour) */; m.sideOrientation = 0;   // (the copy shows its far walls only)
  for (const n of ['lagT', 'lagL', 'lagR', 'lagH', 'cHead', 'cWind']) m.AddUniform(n, 'vec3', Vector3.Zero()); m.AddUniform('cTime', 'float', 0); m.AddUniform('cSurge', 'float', 0);   // (0.50 the line sways with the hair; 0.57 and lifts with it)
  // 0.52 OUTLINE AGAINST THE BACKDROP: the pen line round clothes is a DARK shade of the cloth where the world behind is bright (day sky,
  // sunlit ground) and a LIGHT shade of it where the world behind is dark (night, deep shade), so every garment's edge separates from
  // what is behind it, the way Arcane and Spider-Verse rim a figure against its background. Always the garment's own hue: the palette
  // doesn't change, only how far the line steps from it. The backdrop is read along the line of sight (up = sky, down = land)
  m.AddUniform('bgSky', 'float', .8); m.AddUniform('bgGround', 'float', .45);
  m.Fragment_Before_FragColor(`{vec3 vd=normalize(vPositionW-vEyePosition.xyz);float bg=mix(bgGround,bgSky,smoothstep(-.12,.08,vd.y));
 #ifdef VERTEXCOLOR
 vec3 own=vColor.rgb;
 #else
 vec3 own=vec3(.4);
 #endif
 float y=dot(own,vec3(.2126,.7152,.0722));vec3 lite=mix(own/max(y,.02)*.34,vec3(.55),.12)*(.8+.2*bg);   /* a quiet light shade of the cloth, never chalk white */
 color.rgb=mix(lite,color.rgb,smoothstep(.22,.42,bg));}`);
  m.AddAttribute('cloth'); m.AddAttribute('lightN'); m.Vertex_Definitions('attribute vec3 cloth;attribute vec4 lightN;' + PEN);
  m.Vertex_After_WorldPosComputed('worldPos.xyz+=(cloth.y<-.5?lagL:cloth.y>.5?lagR:lagT)*cloth.x;' + HAIR_SWAY + ' vec3 ikN=normalize(mat3(finalWorld)*lightN.xyz+1e-6); worldPos.xyz+=ikN*inkPen(ikN,(viewProjection*worldPos).w,position)*(lightN.w<.5||lightN.w>1.985?1.:0.);');   // (the thin part of the fade is skin: no line round it)
  const base = m.AttachAfterBind; m.AttachAfterBind = (mesh, effect) => { base.call(m, mesh, effect); effect.setFloat('bgSky', BACKDROP.sky); effect.setFloat('bgGround', BACKDROP.ground); const w = mesh && mesh.worn; if (w) { effect.setFloat('cSurge', w.charge ?? 0);  effect.setVector3('lagH', w.H ? w.H.lag : ZERO3); effect.setVector3('cHead', w.head || ZERO3); effect.setVector3('cWind', w.air || wind); effect.setFloat('cTime', WIND.t); effect.setVector3('lagT', w.T.lag); effect.setVector3('lagL', w.L.lag); effect.setVector3('lagR', w.R.lag); } };
  return m;
}

// INK STROKES along edges (buildings). data: Float32Array of segments [ax,ay,az, bx,by,bz] in the model's own space.
// Each stroke = 2 quads: it starts thin, swells, and ends thin, a little past the corner.
Effect.ShadersStore.inkStrokeVertexShader = `precision highp float;attribute vec3 position;attribute vec3 other;attribute vec3 pen;
#include<instancesDeclaration>
uniform mat4 viewProjection;uniform vec3 eye;uniform float far;uniform vec2 res;varying float vFog;
void main(){
#include<instancesVertex>
 vec3 a=(finalWorld*vec4(position,1.)).xyz,b=(finalWorld*vec4(other,1.)).xyz,v=eye-a;float d=length(v);
 a+=v/d*(.03+d*.004);b+=normalize(eye-b)*(.03+d*.004);                 // a touch toward you, so the wall never swallows the line
 vec4 A=viewProjection*vec4(a,1.),B=viewProjection*vec4(b,1.);vec2 s=normalize((B.xy/max(B.w,.05)-A.xy/max(A.w,.05))*res+1e-5);
 float px=mix(1.7,.8,clamp(d/45.,0.,1.))*pen.y;                        // pixels on a 720-high screen
 A.xy+=vec2(-s.y,s.x)*pen.x*pen.z*px/res*A.w*(res.y/720.);gl_Position=A;vFog=clamp(1.-d/far,0.,1.);}`;
Effect.ShadersStore.inkStrokeFragmentShader = `precision highp float;varying float vFog;uniform vec3 ink;void main(){gl_FragColor=vec4(ink,smoothstep(0.,.5,vFog)*.5);}`;
let strokeMat = null;
export function inkStrokes(scene, name, data, far = 130) {
  if (!strokeMat || strokeMat.getScene() !== scene) { strokeMat = new ShaderMaterial('inkStroke', scene, { vertex: 'inkStroke', fragment: 'inkStroke' }, { attributes: ['position', 'other', 'pen'], uniforms: ['world', 'viewProjection', 'eye', 'far', 'res', 'ink'], needAlphaBlending: true });
    strokeMat.backFaceCulling = false; strokeMat.disableDepthWrite = true; strokeMat.setVector3('ink', new Vector3(.055, .045, .055));
    strokeMat.onBindObservable.add(() => { const e = strokeMat.getEffect(), g = scene.getEngine(); e.setVector3('eye', scene.activeCamera.globalPosition); e.setFloat('far', far); e.setFloat2('res', g.getRenderWidth(), g.getRenderHeight()); }); }
  const P = [], O = [], W = [], I = []; let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < data.length; i += 6) { const a = [data[i], data[i + 1], data[i + 2]], b = [data[i + 3], data[i + 4], data[i + 5]], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, u = [0, 1, 2].map(k => (b[k] - a[k]) / L), over = Math.min(.22, L * .06) * (.4 + rnd()), fat = .75 + rnd() * .6;
    const at = t => [0, 1, 2].map(k => a[k] + u[k] * (t * L) + (t === 0 ? -u[k] * over : t === 1 ? u[k] * over : 0)), q = [at(0), at(.35 + rnd() * .3), at(1)], o = P.length / 3;
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { P.push(...q[k]); O.push(...(k < 2 ? q[k + 1] : q[1])); W.push(k < 2 ? s : -s, fat, k === 1 ? 1 : .3); }
    I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4); }
  const m = new Mesh(name, scene), v = new VertexData(); v.positions = P; v.indices = I; v.applyToMesh(m); m.setVerticesData('other', O, false, 3); m.setVerticesData('pen', W, false, 3);
  m.material = strokeMat; m.isPickable = false; m.noInk = true; return m;
}
