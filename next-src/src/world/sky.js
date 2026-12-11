// SKY: one dome with a painted gradient (warm haze at the horizon, deep blue overhead) and a soft sun glow.
// One draw call, no textures. Follows the camera so it never clips.
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

Effect.ShadersStore.skyVertexShader = `precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vDir;
void main(){vDir=position;vec4 p=worldViewProjection*vec4(position,1.);gl_Position=p.xyww;}`;   // (z = w: always at the far plane)
Effect.ShadersStore.skyFragmentShader = `precision highp float;varying vec3 vDir;uniform vec3 sunDir;
void main(){vec3 d=normalize(vDir);float h=clamp(d.y,0.,1.);
 vec3 horizon=vec3(.93,.80,.66),mid=vec3(.55,.68,.86),top=vec3(.25,.40,.68);
 vec3 c=mix(horizon,mid,smoothstep(0.,.25,h));c=mix(c,top,smoothstep(.25,.9,h));
 float s=max(dot(d,-sunDir),0.);c+=vec3(1.,.82,.55)*(pow(s,8.)*.35+pow(s,400.)*1.2);   // glow + disc
 if(d.y<0.)c=mix(horizon,vec3(.42,.40,.38),smoothstep(0.,-.2,d.y));                    // below the horizon: ground haze
 gl_FragColor=vec4(c,1.);}`;

export function makeSky(scene, sun) {
  const dome = CreateSphere('sky', { diameter: 400, segments: 16, sideOrientation: 1 }, scene);   // inside faces
  const m = new ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sunDir'] });
  m.backFaceCulling = false; m.disableDepthWrite = true; m.fogEnabled = false;
  m.setVector3('sunDir', sun.direction.normalizeToNew());
  dome.material = m; dome.isPickable = false; dome.infiniteDistance = true; dome.renderingGroupId = 0; dome.applyFog = false;
  return dome;
}
export const SKY_HAZE = new Vector3(.86, .78, .70);   // fog colour that matches the horizon
