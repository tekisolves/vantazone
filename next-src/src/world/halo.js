// HALOS (0.117): the soft bloom round a light, for every device. A laptop gets some bloom from its post effects; a phone draws straight to the
// screen and has none, so its lamps were flat yellow boxes. Bloom is really just a soft round glow added over a light, so that is what this
// draws: one little camera-facing picture per lamp, and at night a pool of light on the ground under the big ones. All of them are ONE draw.
//   addHalo(x, y, z, size, colour, { pool, day })   say it while you build the lamp   (size = radius in m; pool = radius of its light on the
//                                                    ground, 0 = none; day = how much shows in daylight; blink = seconds, 0 = steady)
//   makeHalos(scene, world)                          once, when everything stands
// Kept light on purpose: they fade out with distance and are never drawn when you stand inside one (a screenful of glow is what costs a phone).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

let L = [];
export const HALO = { teal: [.42, .96, .86], warm: [1, .74, .40], ember: [1, .42, .20], violet: [.62, .42, 1], pale: [.82, .94, 1] };
export function addHalo(x, y, z, r, c, { pool = 0, day = .16, blink = 0 } = {}) { L.push({ x, y, z, r, c, pool, day, blink }); }
Effect.ShadersStore.haloVertexShader = `precision highp float;attribute vec3 position;attribute vec4 at;attribute vec3 tint;attribute vec3 how;uniform mat4 viewProjection;uniform vec3 eye,cr,cu;uniform float time,night,reach;varying vec2 q;varying vec3 c;varying float pool;
void main(){vec3 e=eye-at.xyz;float d=max(length(e),.01);pool=how.x;q=position.xy;
 float k=(1.-smoothstep(reach*.55,reach,d))*smoothstep(.8,3.2,d/max(at.w,.6))*mix(how.y,1.,night);k*=how.z>0.?step(fract(time/how.z),.32):.93+.07*sin(time*2.3+at.x+at.z);
 k*=step(.01,at.w);vec3 p=pool>.5?at.xyz+vec3(position.x,0.,position.y)*at.w:at.xyz+(cr*position.x+cu*position.y)*at.w+e/d*.35;c=tint*k*(pool>.5?night*.85:mix(.60,1.15,night));
 gl_Position=k<.01?vec4(0.,0.,2.,1.):viewProjection*vec4(p,1.);}`;
// two rings, the way anime draws light: a small hot heart with a soft wide halo round it
Effect.ShadersStore.haloFragmentShader = `precision mediump float;varying vec2 q;varying vec3 c;varying float pool;void main(){float r=length(q);if(r>=1.)discard;float s=1.-r;float a=pool>.5?s*s*.9:s*s*s*.75+smoothstep(.30,.0,r)*.55;gl_FragColor=vec4(c*a,1.);}`;
export function makeHalos(scene, world, { reach = 150 } = {}) {
  const S = L; L = []; if (!S.length) return null;
  const pos = [], at = [], tint = [], how = [], idx = [], quad = (x, y, z, r, c, pool, day, blink) => { const o = pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(a, b, 0); at.push(x, y, z, r); tint.push(...c); how.push(pool, day, blink); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const h of S) { quad(h.x, h.y, h.z, h.r * 1.75, h.c, 0, h.day, h.blink); if (h.pool) quad(h.x, world.groundAt(h.x, h.z) + .07, h.z, h.pool * 1.35, h.c, 1, 0, 0); }
  const m = new Mesh('halos', scene), v = new VertexData(); v.positions = pos; v.indices = idx; v.applyToMesh(m); const live = Float32Array.from(at); m.setVerticesData('at', live, true, 4); m.setVerticesData('tint', tint, false, 3); m.setVerticesData('how', how, false, 3);
  const mt = new ShaderMaterial('halo', scene, { vertex: 'halo', fragment: 'halo' }, { attributes: ['position', 'at', 'tint', 'how'], uniforms: ['viewProjection', 'eye', 'cr', 'cu', 'time', 'night', 'reach'], needAlphaBlending: true });
  mt.alphaMode = 1; mt.backFaceCulling = false; mt.disableDepthWrite = true; mt.zOffset = -1; m.material = mt; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.farSee = true; m.freezeWorldMatrix();
  const r = new Vector3(), u = new Vector3(); let t = 0;
  // lights in this box go out (a house came down), or come back
  function under(c, on) { for (let i = 0; i < at.length; i += 4) if (at[i] > c.x0 - 1.6 && at[i] < c.x1 + 1.6 && at[i + 2] > c.z0 - 1.6 && at[i + 2] < c.z1 + 1.6) live[i + 3] = on ? 0 : at[i + 3]; m.updateVerticesData('at', live); }
  return { mesh: m, count: S.length, under, update(dt, mood) { t += dt; const c = scene.activeCamera; if (!c) return; c.getDirectionToRef(Vector3.RightReadOnly, r); c.getDirectionToRef(Vector3.UpReadOnly, u);
    mt.setVector3('eye', c.globalPosition); mt.setVector3('cr', r); mt.setVector3('cu', u); mt.setFloat('time', t % 1000); mt.setFloat('reach', Math.min(reach, scene.fogEnd)); mt.setFloat('night', Math.max(0, Math.min(1, (1 - (mood?.amb ?? 1)) * 1.9))); } };
}
