// THE AIR (0.44): sunrays in the woods and the clouds that sit round the mountain tops. Both are the cheap classic every mobile game
// uses: a few soft see-through sheets, faded out wherever they would give themselves away. One draw call each.
//   RAYS    stand where the crowns leave a gap, lie along the real direction of the sun (or moon), always turn their flat side to you,
//           fade at both ends, when you walk into them, and with distance. Brighter when you look toward the light, like real haze.
//   CLOUDS  big lumps of cloud built from circles, lit from the sun's side, drifting slowly round the peaks
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { noise } from '../style/painterly.js';
import { T, heightM, forestK, PEAKS, roadD } from './land.js';

const S = Effect.ShadersStore;
S.sunrayVertexShader = `precision highp float;attribute vec3 position;
#include<instancesDeclaration>
uniform mat4 viewProjection;uniform vec3 eye,sun;uniform float reach;varying vec2 q;varying vec2 k;
void main(){
#include<instancesVertex>
 vec3 foot=finalWorld[3].xyz;float len=finalWorld[0][0],wid=finalWorld[1][1],seed=finalWorld[2][2];
 vec3 toE=eye-foot;vec3 side=normalize(cross(sun,toE)+1e-5);float v=position.y;
 vec3 p=foot-sun*len*v+side*wid*position.x*(1.25-.5*v);float d=distance(eye,p);
 q=vec2(position.x*2.,v);float away=length(toE.xz);
 k=vec2(smoothstep(reach,reach*.62,away)*smoothstep(1.5,7.,d),seed);gl_Position=viewProjection*vec4(p,1.);}`;
S.sunrayFragmentShader = `precision highp float;varying vec2 q;varying vec2 k;uniform vec3 col;uniform float time;uniform sampler2D nz;
void main(){float e=1.-q.x*q.x;float s=texture2D(nz,vec2(q.x*.055+k.y,time*.0025+k.y)).r*.6+texture2D(nz,vec2(q.x*.16+k.y*3.,time*.004)).r*.4;
 float a=e*e*smoothstep(.34,.72,s)*smoothstep(0.,.22,q.y)*smoothstep(1.,.55,q.y)*k.x;gl_FragColor=vec4(col*a,1.);}`;
S.peakCloudVertexShader = `precision highp float;attribute vec3 position;
#include<instancesDeclaration>
uniform mat4 viewProjection;uniform vec3 eye;uniform float time;varying vec2 q;varying vec2 k;
void main(){
#include<instancesVertex>
 vec3 c=finalWorld[3].xyz;float w=finalWorld[0][0],h=finalWorld[1][1],seed=finalWorld[2][2];c.x+=sin(time*.011+seed*40.)*9.;c.z+=cos(time*.009+seed*23.)*9.;
 vec3 f=normalize(eye-c);vec3 r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r);vec3 p=c+r*position.x*w+u*position.y*h;
 q=position.xy;k=vec2(seed,smoothstep(25.,70.,distance(eye,c)));gl_Position=viewProjection*vec4(p,1.);}`;
S.peakCloudFragmentShader = `precision highp float;varying vec2 q;varying vec2 k;uniform vec3 lit,shade,haze;uniform float time,thin;uniform vec2 sunS;uniform sampler2D nz;
void main(){float a=-1.;vec2 hN=vec2(0.);                                    // the lump: six circles along a flat base, melted together
 for(int i=0;i<6;i++){float t=float(i)/5.;float hh=fract(sin(k.x*91.+float(i)*12.9)*4375.5);vec2 c=vec2((t-.5)*.66,-.16+.16*hh*sin(t*3.14));float r=.13+.11*sin(t*3.14)+.05*hh;
  float s=1.-length((q-c)*vec2(1.,1.25))/r;if(s>a){a=s;hN=(q-c)/r;}}
 float n=texture2D(nz,q*.11+k.x+time*.0006).r-.5;a+=n*.55;float al=smoothstep(.0,.42,a)*k.y;if(al<.01)discard;
 float l=clamp(dot(hN,sunS)*.55+.55+hN.y*.2+n*.25,0.,1.);vec3 c=mix(shade,lit,smoothstep(.2,.8,l));gl_FragColor=vec4(mix(c,haze,.18),al*thin);}`;

function sheet(scene, name, y0) { const m = new Mesh(name, scene), v = new VertexData(); v.positions = [-.5, y0, 0, .5, y0, 0, .5, y0 + 1, 0, -.5, y0 + 1, 0]; v.indices = [0, 1, 2, 0, 2, 3]; v.applyToMesh(m); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.farSee = true; return m; }
const put = (b, i, x, y, z, a, c, s) => { b.fill(0, i * 16, i * 16 + 16); b[i * 16] = a; b[i * 16 + 5] = c; b[i * 16 + 10] = s; b[i * 16 + 12] = x; b[i * 16 + 13] = y; b[i * 16 + 14] = z; b[i * 16 + 15] = 1; };

export function buildAir(scene, tier, trees, sun) {
  const low = tier.name === 'LOW', attr = ['position', 'world0', 'world1', 'world2', 'world3'];
  // ---- RAYS. Where do they stand? In the woods, at the spots furthest from any big trunk (= the gaps in the roof)
  const N = low ? 12 : tier.name === 'MID' ? 22 : 34, reach = low ? 46 : 64, big = trees.filter(t => t.k === 'giant'), spots = [];
  let sd = 77; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 5200 && spots.length < 420; i++) { const x = 3 + R() * 78, y = 34 + R() * 78; if (forestK(x, y) < .35) continue; const X = x * T, Z = y * T; let d = 1e9; for (const t of big) { d = Math.min(d, Math.hypot(t.x - X, t.z - Z)); if (d < 3.4) break; }
    if (d < 3.4 || spots.some(p => Math.hypot(p.x - X, p.z - Z) < 5.2)) continue; spots.push({ x: X, z: Z, y: heightM(X, Z), w: 1.3 + R() * 2.6 + (d > 5 ? 1.2 : 0), l: 17 + R() * 9, s: R() }); }
  const rm = new ShaderMaterial('sunray', scene, { vertex: 'sunray', fragment: 'sunray' }, { attributes: attr, uniforms: ['world', 'viewProjection', 'eye', 'sun', 'reach', 'col', 'time'], samplers: ['nz'], needAlphaBlending: true, defines: ['#define INSTANCES', '#define THIN_INSTANCES'] });
  rm.alphaMode = 1; rm.backFaceCulling = false; rm.disableDepthWrite = true; rm.setTexture('nz', noise(scene)); rm.setFloat('reach', reach);          // (additive: light only ever adds)
  const rays = sheet(scene, 'sunrays', 0); rays.material = rm; rays.alphaIndex = 20; const rb = new Float32Array(N * 16); rays.thinInstanceSetBuffer('matrix', rb, 16, false); rays.thinInstanceCount = 0;
  // ---- CLOUDS round the tops
  const cl = [], C = low ? 9 : 16; for (let i = 0; i < C; i++) { const p = PEAKS[i % 3 === 2 ? 1 + (i % 2) : 0], a = i * 2.4 + R(), r = p[3] * T * (.16 + R() * .34), cx = p[0] * T + Math.cos(a) * r, cz = p[1] * T + Math.sin(a) * r, h = Math.max(p[2] * T * (.50 + R() * .30), heightM(cx, cz) + 26); cl.push([cx, h, cz, 62 + R() * 58, 30 + R() * 22, R()]); }
  const cm = new ShaderMaterial('peakCloud', scene, { vertex: 'peakCloud', fragment: 'peakCloud' }, { attributes: attr, uniforms: ['world', 'viewProjection', 'eye', 'lit', 'shade', 'haze', 'time', 'thin', 'sunS'], samplers: ['nz'], needAlphaBlending: true, defines: ['#define INSTANCES', '#define THIN_INSTANCES'] });
  cm.backFaceCulling = false; cm.disableDepthWrite = true; cm.setTexture('nz', noise(scene));
  const clouds = sheet(scene, 'peakClouds', -.5); clouds.material = cm; clouds.alphaIndex = 5; const cb = new Float32Array(C * 16); clouds.thinInstanceSetBuffer('matrix', cb, 16, false); clouds.thinInstanceCount = C;
  let t = 0, pick = 0, sortT = 0; const col = new Color3(), lit = new Color3(), shade = new Color3(), L = new Vector3(), V = { x: 0, y: 0 };
  return { rays, clouds, spots,
    update(dt, pos, mood) { t += dt; const cam = scene.activeCamera, eye = cam.globalPosition, f = cam.getDirection(Vector3.Forward()); L.copyFrom(sun.direction).normalize();
      // a low sun would lay the rays flat: keep them at least ~35 degrees steep so they still come through the roof
      if (L.y > -.58) { const k = Math.sqrt((1 - .58 * .58) / Math.max(1e-4, L.x * L.x + L.z * L.z)); L.x *= k; L.z *= k; L.y = -.58; }
      const day = 1 - (mood?.stars || 0), toward = Math.max(0, -(f.x * L.x + f.y * L.y + f.z * L.z)), low_ = Math.max(0, 1 + sun.direction.y * 1.25);           // strongest at morning and dusk
      const inten = (.15 + .17 * low_) * (.65 + 1.1 * toward * toward) * (.35 + .65 * day) * (low ? 1.15 : 1);
      const sc = mood?.glow || [1, .9, .7]; col.set((.35 + sc[0] * .65) * inten, (.30 + sc[1] * .66) * inten, (.20 + sc[2] * .6) * inten);
      if ((pick -= dt) < 0) { pick = .3; const near = spots.filter(p => Math.hypot(p.x - pos.x, p.z - pos.z) < reach).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z)).slice(0, N);
        near.forEach((p, i) => put(rb, i, p.x, p.y - .3, p.z, p.l, p.w, p.s)); rays.thinInstanceCount = near.length; rays.setEnabled(near.length > 0); rays.thinInstanceBufferUpdated('matrix'); }
      rm.setFloat('time', t); rm.setVector3('eye', eye); rm.setVector3('sun', L); rm.setColor3('col', col);
      if ((sortT -= dt) < 0) { sortT = 1; cl.sort((a, b) => Math.hypot(b[0] - eye.x, b[2] - eye.z) - Math.hypot(a[0] - eye.x, a[2] - eye.z)); cl.forEach((c, i) => put(cb, i, c[0], c[1], c[2], c[3], c[4], c[5])); clouds.thinInstanceBufferUpdated('matrix'); }   // (far ones first, so they overlap properly)
      const a = mood?.cloudLit || [1, 1, 1], b = mood?.cloudShade || [.8, .85, .9]; lit.set(...a); shade.set(...b); const r = cam.getDirection(Vector3.Right()); V.x = -(L.x * r.x + L.z * r.z); V.y = -L.y;
      cm.setFloat('time', t); cm.setVector3('eye', eye); cm.setColor3('lit', lit); cm.setColor3('shade', shade); cm.setColor3('haze', scene.fogColor); cm.setFloat('thin', .88 - .4 * (mood?.stars || 0)); cm.setVector2('sunS', V); } };
}
