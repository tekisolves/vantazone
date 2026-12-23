// CAMPAIGN BUILD: turns the layout (island.js) into things to look at. Grey-box stage: one picture of a 1 m grid on everything, so sizes
// and jumps can be judged by eye. The land is one mesh, the boxes one mesh, the cliffs one mesh: about 10 draw calls in all.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Effect } from '@babylonjs/core/Materials/effect';
import { painterly } from '../style/painterly.js';   // the same paint as the rest of the game, so light and shade already read right
import { LANDS, BOXES, CANAL, FALLS, CLOUD, hillAt } from './island.js';

const TINT = { plain: [.62, .62, .66], path: [.86, .82, .74], key: [.80, .70, .62] };   // scenery cool grey, the way warm, story places clay
const rnd = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

// 1 m grid, a stronger line every 4 m
function gridMaterial(scene, name) {
  const t = new DynamicTexture(name + 'T', 256, scene, true), g = t.getContext(); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(40,34,60,.16)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 2, 256); g.fillRect(0, i * 64, 256, 2); }
  g.fillStyle = 'rgba(40,34,60,.34)'; g.fillRect(0, 0, 4, 256); g.fillRect(0, 0, 256, 4); t.update(); t.wrapU = t.wrapV = 1; t.anisotropicFilteringLevel = 4;
  const m = painterly(scene, name, null, { stroke: .06, real: .6, ink: 0, hatch: 0 }); m.diffuseTexture = t; return m; }
function mesh(scene, name, d, mat) { const m = new Mesh(name, scene), v = new VertexData(); v.positions = d.p; v.indices = d.i; v.colors = d.c; if (d.u) v.uvs = d.u;
  if (!d.n) { d.n = []; VertexData.ComputeNormals(d.p, d.i, d.n); } v.normals = d.n; v.applyToMesh(m); m.material = mat; m.receiveShadows = true; m.freezeWorldMatrix(); return m; }

// the outline of a piece of land as evenly spaced points (about one every 5 m)
function rim(out) { const r = []; out.forEach(([ax, az], k) => { const [bx, bz] = out[(k + 1) % out.length], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 5)); for (let i = 0; i < n; i++) r.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n]); }); return r; }

export function buildIsland(scene, world) {
  const grid = gridMaterial(scene, 'greybox'), rock = painterly(scene, 'greyrock', null, { stroke: .12, real: .55, ink: 0, hatch: 0 });

  // THE LAND: rings from the middle out to the rim, so the edge you see is exactly the edge you fall off
  const L = { p: [], i: [], c: [], u: [] }, K = { p: [], i: [], c: [] };
  for (const { c: [cx, cz], out } of LANDS) { const R = rim(out), n = R.length, rings = 40, b = L.p.length / 3;
    for (let r = 0; r <= rings; r++) for (const [x, z] of R) { const k = r / rings, X = cx + (x - cx) * k, Z = cz + (z - cz) * k, h = hillAt(X, Z), g = Math.min(1, h / 24); L.p.push(X, h, Z); L.u.push(X / 4, Z / 4); L.c.push(.56 + .10 * g, .63 - .03 * g, .52 + .12 * g, 1); }
    for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) { const a = b + r * n + i, d = b + r * n + (i + 1) % n; L.i.push(a, a + n, d, d, a + n, d + n); }
    // THE CLIFFS: from the rim down and in, to a point lost in the cloud
    const rows = [[0, 1], [-2.5, 1.006], [-9, .985], [-20, .90], [-36, .70], [-54, .42], [-78, .10]], kb = K.p.length / 3, ki = K.i.length;
    rows.forEach(([y, s], j) => R.forEach(([x, z], i) => { const w = j > 1 ? 1 + (rnd(i, j) - .5) * .10 : 1, q = .92 + .16 * rnd(i, j + 9), d = 1 - j * .05; K.p.push(cx + (x - cx) * s * w, (j ? y + (rnd(j, i) - .5) * (j > 1 ? 5 : .8) : hillAt(x, z)), cz + (z - cz) * s * w); K.c.push(.52 * q * d, .49 * q * d, .55 * q * d, 1); }));
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = kb + j * n + i, d = kb + j * n + (i + 1) % n; K.i.push(a, a + n, d, d, a + n, d + n); }
    turn(K, ki, (x, y, z, nx, ny, nz) => nx * (x - cx) + nz * (z - cz) > 0); }   // (each piece faces out from its own middle)
  turn(L, 0, (x, y, z, nx, ny) => ny > 0);
  const land = mesh(scene, 'land_campaign', L, grid), cliffs = mesh(scene, 'campaignCliffs', K, rock);

  // THE BOXES
  const B = { p: [], i: [], c: [], u: [], n: [] };
  for (const q of BOXES) { const { x0, x1, z0, z1, top } = q, y0 = -.05, t = TINT[q.kind], j = .95 + .1 * rnd(x0, z0);
    const face = (P, N, U, dark) => { const b = B.p.length / 3; P.forEach((p, i) => { B.p.push(...p); B.n.push(...N); B.u.push(U[i][0] / 4, U[i][1] / 4); B.c.push(t[0] * j * dark, t[1] * j * dark, t[2] * j * dark, 1); }); const [a, c, d] = P, nx = (c[1] - a[1]) * (d[2] - a[2]) - (c[2] - a[2]) * (d[1] - a[1]), ny = (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]), nz = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
      if (nx * N[0] + ny * N[1] + nz * N[2] < 0) B.i.push(b, b + 1, b + 2, b, b + 2, b + 3); else B.i.push(b, b + 2, b + 1, b, b + 3, b + 2); };   // (whichever way round faces out)
    face([[x0, top, z0], [x1, top, z0], [x1, top, z1], [x0, top, z1]], [0, 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 1.08);
    for (const [z, s] of [[z0, -1], [z1, 1]]) face([[x0, y0, z], [x1, y0, z], [x1, top, z], [x0, top, z]], [0, 0, s], [[x0, 0], [x1, 0], [x1, top], [x0, top]], .94);
    for (const [x, s] of [[x0, -1], [x1, 1]]) face([[x, y0, z0], [x, y0, z1], [x, top, z1], [x, top, z0]], [s, 0, 0], [[z0, 0], [z1, 0], [z1, top], [z0, top]], .86);
    world.cols.push(q); }
  const boxes = mesh(scene, 'campaignBoxes', B, grid); world.cast(boxes);

  const time = { t: 0 }, mats = water(scene, time); cloud(scene, time);
  return { land, cliffs, boxes, update: dt => { time.t += dt; }, mats };
}
// make every triangle face the way `ok` says
function turn(d, from, ok) { const { p, i } = d; for (let k = from; k < i.length; k += 3) { const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
  // (Babylon is left-handed: the side a triangle shows is the other way from the usual cross product)
  if (!ok(p[a], p[a + 1], p[a + 2], -(uy * vz - uz * vy), -(uz * vx - ux * vz), -(ux * vy - uy * vx))) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } } }

// WATER: the canal, and sheets that pour off the rim and fade into the cloud. One material, no pictures
function water(scene, time) {
  Effect.ShadersStore.fallVertexShader = `precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 world,viewProjection;varying vec2 u;varying vec3 w;void main(){vec4 p=world*vec4(position,1.);w=p.xyz;u=uv;gl_Position=viewProjection*p;}`;
  Effect.ShadersStore.fallFragmentShader = `precision highp float;varying vec2 u;varying vec3 w;uniform float t;uniform vec3 fog,eye;uniform vec2 far;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
  void main(){float drop=step(1.,u.x),x=fract(u.x)*6.,s=drop>.5?mix(9.,5.,.5):1.4;float a=n(vec2(x*1.7,u.y*(drop>.5?.35:.5)-t*s*.35));float b=n(vec2(x*4.,u.y*.9-t*s*.8));float f=smoothstep(.52,.74,a*.6+b*.4);
  vec3 c=mix(vec3(.38,.62,.72),vec3(.93,.97,.98),f*(drop>.5?.95:.45)+drop*.25);float edge=smoothstep(0.,.12,fract(u.x))*smoothstep(1.,.88,fract(u.x));
  float al=drop>.5?mix(.92,.0,smoothstep(12.,58.,u.y))*mix(edge,1.,.25):.9;float d=smoothstep(far.x,far.y,distance(w,eye));gl_FragColor=vec4(mix(c,fog,d),al*(1.-d*.6));}`;
  const m = new ShaderMaterial('fall', scene, { vertex: 'fall', fragment: 'fall' }, { attributes: ['position', 'uv'], uniforms: ['world', 'viewProjection', 't', 'fog', 'eye', 'far'], needAlphaBlending: true }); m.backFaceCulling = false;
  m.onBindObservable.add(() => { const e = m.getEffect(), f = scene.fogColor, c = scene.activeCamera.globalPosition; if (!e) return; e.setFloat('t', time.t); e.setFloat3('fog', f.r, f.g, f.b); e.setFloat3('eye', c.x, c.y, c.z); e.setFloat2('far', scene.fogStart, scene.fogEnd * 1.6); });
  const d = { p: [], i: [], c: [], u: [], n: [] }, quad = (P, U) => { const b = d.p.length / 3; P.forEach((p, k) => { d.p.push(...p); d.u.push(...U[k]); d.n.push(0, 1, 0); d.c.push(1, 1, 1, 1); }); d.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const { x0, x1, z0, z1 } = CANAL; quad([[x0, .05, z0], [x1, .05, z0], [x1, .05, z1], [x0, .05, z1]], [[0, 0], [.999, 0], [.999, z1 - z0], [0, z1 - z0]]);
  // a fall: straight down from the rim, bulging out a little first
  for (const [x, z, w] of FALLS) { const l = LANDS.reduce((a, q) => Math.hypot(x - q.c[0], z - q.c[1]) < Math.hypot(x - a.c[0], z - a.c[1]) ? q : a), dx = x - l.c[0], dz = z - l.c[1], k = Math.hypot(dx, dz), nx = dx / k, nz = dz / k, tx = -nz * w / 2, tz = nx * w / 2; let py = .06, po = -1.2;
    for (const [y, o] of [[.02, .5], [-1.2, 1.5], [-5, 2.3], [-20, 3], [-60, 3.4]]) { const at = (s, yy, oo) => [x + nx * oo + tx * s, yy, z + nz * oo + tz * s]; quad([at(-1, py, po), at(1, py, po), at(1, y, o), at(-1, y, o)], [[1, -py], [1.999, -py], [1.999, -y], [1, -y]]); py = y; po = o; } }
  const w = mesh(scene, 'campaignWater', d, m); w.receiveShadows = false; w.isPickable = false; return m;
}

// THE CLOUD: a sea of it under everything, out to the haze. Only ever cloud (Khaya: not darkness)
function cloud(scene, time) {
  Effect.ShadersStore.cloudseaVertexShader = `precision highp float;attribute vec3 position;uniform mat4 world,viewProjection;varying vec3 w;void main(){vec4 p=world*vec4(position,1.);w=p.xyz;gl_Position=viewProjection*p;}`;
  Effect.ShadersStore.cloudseaFragmentShader = `precision highp float;varying vec3 w;uniform float t;uniform vec3 fog,eye,sun;
  float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
  float c(vec2 p){return n(p)*.55+n(p*2.3+4.)*.29+n(p*5.1+9.)*.16;}
  void main(){vec2 p=w.xz*.013+vec2(t*.006,t*.003);float a=c(p),b=c(p+normalize(sun.xz+.001)*.22);float lit=clamp(.62+(a-b)*2.6,0.,1.);
  vec3 col=mix(fog*vec3(.70,.68,.86),min(vec3(1.),fog*1.05+.16),smoothstep(.22,.80,a*.62+lit*.42));float d=smoothstep(120.,640.,distance(w,eye));gl_FragColor=vec4(mix(col,fog,d),1.);}`;
  const m = new ShaderMaterial('cloudsea', scene, { vertex: 'cloudsea', fragment: 'cloudsea' }, { attributes: ['position'], uniforms: ['world', 'viewProjection', 't', 'fog', 'eye', 'sun'] });
  const sun = scene.lights.find(l => l.getClassName() === 'DirectionalLight');
  m.onBindObservable.add(() => { const e = m.getEffect(), f = scene.fogColor, c = scene.activeCamera.globalPosition; if (!e) return; e.setFloat('t', time.t); e.setFloat3('fog', f.r, f.g, f.b); e.setFloat3('eye', c.x, c.y, c.z); e.setFloat3('sun', -sun.direction.x, -sun.direction.y, -sun.direction.z); });
  const g = CreateGround('cloudsea', { width: 2600, height: 2600 }, scene); g.position.set(0, CLOUD, 60); g.material = m; g.isPickable = false; g.freezeWorldMatrix(); g.alwaysSelectAsActiveMesh = true; return g;
}
