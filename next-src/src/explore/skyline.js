// THE FAR CITY (0.81): past a certain distance a building is no longer the textured kit model (thousands of triangles each) but a
// MONOLITH: one plain block of its exact size, standing where it stands, in the colour of the haze-blue stone the city turns to at
// a distance. A few of its windows are lit (Signal teal, and the warm gold of someone still up), more of them as the light goes.
// This is how painters handle distance (aerial perspective: Leonardo's notes on it, the Hudson River painters, Kazuo Oga's Ghibli
// backgrounds): far things lose their detail and keep their SHAPE and their LIGHTS. The city on the horizon becomes a skyline of
// dark slabs with a few windows burning, which is quieter, stranger and more mysterious than a sharp copy of the near streets.
// Cost: all the monoliths together are ONE draw and 12 triangles a building. The kit models past that distance aren't drawn at all.
// The switch happens inside the haze, and the monolith fades in over 8 m as the building fades out, so there's no pop.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';

Effect.ShadersStore.monoVertexShader = `precision highp float;
attribute vec3 position; attribute vec3 normal; attribute vec3 center; attribute vec3 coat; attribute vec2 uv; varying vec3 vCoat;
uniform mat4 viewProjection; uniform vec3 eye; uniform float near;
varying vec3 vN; varying vec2 vUv; varying float vD; varying float vSeed; varying float vH; varying float vTop; attribute float top;
void main(){ vCoat=coat; vTop=top-center.y; float d=distance(eye.xz,center.xz); vD=d; vN=normal; vUv=uv; vH=position.y-center.y; vSeed=fract(sin(dot(center.xz,vec2(12.9898,78.233)))*43758.5453);
  vec3 p=position; float k=smoothstep(near-4.,near+4.,d); p=mix(center,p,k);   // (nearer than 'near': folded to a point, the real building is there)
  gl_Position=viewProjection*vec4(p,1.); }`;
Effect.ShadersStore.monoFragmentShader = `precision highp float;
varying vec3 vN; varying vec2 vUv; varying float vD; varying float vSeed; varying float vH;
uniform vec3 haze; uniform vec2 fog; uniform vec3 sunDir; uniform float night; uniform vec3 stone;
varying float vTop; varying vec3 vCoat;
void main(){
  // stone: lit tops, a shaded side and a lit side (one sun)
  float l=.62+.38*max(0.,dot(normalize(vN),-sunDir)); if(vN.y>.5) l=1.05;
  vec3 wall=mix(stone,vCoat*(.42+stone*1.1),.72); vec3 c=wall*l;   // (0.116 the plaster colour of the house it stands for, cooled by the distance)
  if(vN.y<.5){ vec2 cell=floor(vUv); vec2 f=fract(vUv);
    // the building's bones, the way a far tower still shows them: a dark line at every floor, a pilaster every other bay
    c*=1.-.16*(1.-smoothstep(.0,.08,f.y))-.12*step(.5,fract(cell.x*.5))*(1.-smoothstep(.0,.12,abs(f.x-.5)-.38));
    // the glass: each window cell a dark pane that holds a little sky by day
    float pane=step(.22,f.x)*step(f.x,.78)*step(.28,f.y)*step(f.y,.72)*step(1.2,vH);
    float r=fract(sin(dot(cell+vSeed*17.,vec2(41.3,289.1)))*45758.5);
    c=mix(c,mix(wall*.55,haze*.85,.3+.35*fract(r*3.1))*(1.-night*.6),pane*mix(.5,.85,night));
    // a few of them lit (more as the light goes), teal (the Signal) or gold (someone still up)
    float lit=pane*step(1.-mix(.05,.24,night),r); vec3 w=mix(vec3(.43,.95,.87),vec3(1.,.78,.42),step(.5,fract(r*7.3)));
    // a thread of Signal light along the roof edge
    float roof=smoothstep(.35,.0,abs(vH-vTop+.25))*step(.5,vSeed);
    vec3 glow=w*(1.+night*.8)*lit*mix(.55,1.,night)+vec3(.43,.95,.87)*roof*mix(.35,1.,night);
    float h=clamp((vD-fog.x)/(fog.y-fog.x),0.,1.); h=h*h*(3.-2.*h);
    // the haze takes the stone, but never all of it (the far city stays a SILHOUETTE), and the lights hold out longer
    c=mix(c,haze,h*.62)+glow*(1.-h*.4); }
  else { float h=clamp((vD-fog.x)/(fog.y-fog.x),0.,1.); h=h*h*(3.-2.*h); c=mix(c,haze,h*.62); }
  gl_FragColor=vec4(c,1.); }`;

// blocks: [{ x0, x1, z0, z1, y0, top }] the buildings' real footprints and heights (axis-aligned)
export function buildSkyline(scene, blocks, { near = 90, floor = 3.4, bay = 3.2 } = {}) {
  const P = [], N = [], C = [], U = [], I = [], TP = [], CO = [];
  for (const b of blocks) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, cy = b.y0, w = b.x1 - b.x0, d = b.z1 - b.z0, h = b.top - b.y0;
    // 5 faces (no bottom): [normal, 4 corners]; uv = window grid (bays across, floors up)
    const F = [[[0, 0, -1], [[b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.top, b.z0], [b.x0, b.top, b.z0]], w],
      [[0, 0, 1], [[b.x1, b.y0, b.z1], [b.x0, b.y0, b.z1], [b.x0, b.top, b.z1], [b.x1, b.top, b.z1]], w],
      [[-1, 0, 0], [[b.x0, b.y0, b.z1], [b.x0, b.y0, b.z0], [b.x0, b.top, b.z0], [b.x0, b.top, b.z1]], d],
      [[1, 0, 0], [[b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x1, b.top, b.z1], [b.x1, b.top, b.z0]], d],
      [[0, 1, 0], [[b.x0, b.top, b.z0], [b.x0, b.top, b.z1], [b.x1, b.top, b.z1], [b.x1, b.top, b.z0]], w]];
    for (const [n, q, len] of F) { const v0 = P.length / 3;
      q.forEach((p, i) => { P.push(...p); N.push(...n); C.push(cx, cy, cz); TP.push(b.top); CO.push(...(b.coat || [.5, .55, .62])); U.push((i === 1 || i === 2 ? 1 : 0) * len / bay, (i >= 2 ? 1 : 0) * h / floor); });
      I.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); }
  }
  const m = new Mesh('skyline', scene), vd = new VertexData(); vd.positions = P; vd.normals = N; vd.indices = I; vd.uvs = U; vd.applyToMesh(m); m.setVerticesData('center', C, false, 3); m.setVerticesData('top', TP, false, 1); m.setVerticesData('coat', CO, false, 3);
  const mat = new ShaderMaterial('monolith', scene, { vertex: 'mono', fragment: 'mono' }, { attributes: ['position', 'normal', 'center', 'uv', 'top', 'coat'], uniforms: ['viewProjection', 'eye', 'near', 'haze', 'fog', 'sunDir', 'night', 'stone'] });
  const sun = scene.lights.find(l => l.getClassName() === 'DirectionalLight');
  mat.onBindObservable.add(() => { const e = mat.getEffect(), cam = scene.activeCamera, f = scene.fogColor; if (!e || !cam) return;
    e.setVector3('eye', cam.globalPosition); e.setFloat('near', near); e.setFloat3('haze', f.r, f.g, f.b); e.setFloat2('fog', scene.fogStart, scene.fogEnd);
    const s = sun?.direction; e.setFloat3('sunDir', s ? s.x : 0, s ? s.y : -1, s ? s.z : 0);
    const lum = f.r * .3 + f.g * .59 + f.b * .11; e.setFloat('night', Math.max(0, Math.min(1, (.55 - lum) / .35)));   // (a dark sky: more windows lit)
    e.setFloat3('stone', .17 + f.r * .14, .19 + f.g * .14, .25 + f.b * .14); });   // (slate blue stone, leaning to the sky's colour: dark enough to stand against the haze)
  m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.farSee = true; m.freezeWorldMatrix();
  return m;
}
