// SKY: one dome with a painted gradient (warm haze at the horizon, deep blue overhead) and a soft sun glow.
// One draw call, no textures. Follows the camera so it never clips.
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

Effect.ShadersStore.skyVertexShader = `precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vDir;
void main(){vDir=position;vec4 p=worldViewProjection*vec4(position,1.);gl_Position=p.xyww;}`;   // (z = w: always at the far plane)
Effect.ShadersStore.skyFragmentShader = `precision highp float;varying vec3 vDir;uniform vec3 sunDir;uniform float time;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n2(p);p=p*2.03+vec2(17.,9.);a*=.5;}return v;}
void main(){vec3 d=normalize(vDir);float h=clamp(d.y,0.,1.);
 vec3 horizon=vec3(.95,.84,.72),mid=vec3(.58,.71,.88),top=vec3(.22,.38,.68);
 vec3 c=mix(horizon,mid,smoothstep(0.,.22,h));c=mix(c,top,smoothstep(.22,.95,h));
 float s=max(dot(d,-sunDir),0.);
 // CLOUDS (0.8): soft fbm noise on a flat layer above you, drifting slowly; lit warm on the sun side, grey-blue underneath
 if(d.y>.02){vec2 uv=d.xz/(d.y+.12)*.9+vec2(time*.004,time*.0015);
  float cl=smoothstep(.48,.78,fbm(uv*1.3));float sh=smoothstep(.45,.9,fbm(uv*1.3+vec2(.05,.03)));
  vec3 cc=mix(vec3(1.,.96,.9),vec3(.70,.74,.84),sh*.6)+vec3(1.,.8,.55)*pow(s,6.)*.35;
  c=mix(c,cc,cl*smoothstep(.02,.16,d.y)*.88);}
 c+=vec3(1.,.82,.55)*(pow(s,8.)*.32+pow(s,500.)*1.6);                                  // glow + disc
 if(d.y<0.)c=mix(horizon,vec3(.46,.44,.40),smoothstep(0.,-.2,d.y));                     // below the horizon: ground haze
 gl_FragColor=vec4(c,1.);}`;

export function makeSky(scene, sun) {
  const dome = CreateSphere('sky', { diameter: 400, segments: 16, sideOrientation: 1 }, scene);   // inside faces
  const m = new ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sunDir', 'time'] });
  m.backFaceCulling = false; m.disableDepthWrite = true; m.fogEnabled = false;
  m.setVector3('sunDir', sun.direction.normalizeToNew());
  let t = 0; scene.onBeforeRenderObservable.add(() => { t += scene.getEngine().getDeltaTime() / 1000; m.setFloat('time', t); });   // clouds drift
  dome.material = m; dome.isPickable = false; dome.infiniteDistance = true; dome.renderingGroupId = 0; dome.applyFog = false;
  return dome;
}
export const SKY_HAZE = new Vector3(.86, .78, .70);   // fog colour that matches the horizon
