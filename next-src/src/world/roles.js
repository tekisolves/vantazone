// HALCYON ROLES (0.46): three troopers with one trick each, so a fight is a puzzle and not a shooting gallery. Every trick
// is TOLD before it happens (the fair-fight rule from 0.45: a beat to react, a clear sign, a way out), and each has an answer
// in the hero's kit. Telegraphs are ember (danger); the gear itself stays in HALCYON's cold colours, so red stays his.
//
//   LANCER   a light trooper with a lance on his back. Sees you within ~20 m: drops low, the lance lights, a line burns
//            along the ground where he will go (0.8 s), then he charges in a straight line. Get hit: knocked flying, 18
//            damage. Step aside (flash step, Rush, a jump): he runs past and STUMBLES, open for 1.3 s (takes 1.5x).
//   BULWARK  a heavy with a hex shield of hard light in front. Bullets from the front stop on it. Go round it, shoot it
//            until it cracks (it shows), or push: the Refusal shatters it and stuns him. It comes back 7 s later.
//   SEER     stays far back. Marks you with a long, bright line for 1.35 s, then one heavy, fast shot (22). Break the
//            line (cover, a dash) before it fires. He moves after every shot.
// The gear is built from simple shapes in code (no files), parented to his bones or his root.
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';

export const ROLE_STATS = {
  trooper: {},
  lancer:  { near: 9, far: 18, run: 4.2, burst: 2, lanceCd: 2 },
  bulwark: { near: 6, far: 13, run: 2.5, burst: 5, rate: .14 },
  voice:   { hp: 1400, near: 9, far: 16, run: 3.4 },   // 0.75 the First Voice (game/choir.js, game/mission.js)
  cantor:  { hp: 220, near: 11, far: 19, run: 3.6 },   // 0.73 the Hollow Choir (game/choir.js)
  hollow:  { hp: 280, near: 1.6, far: 3, run: 5 },
  seer:    { near: 26, far: 40, run: 3.4, burst: 1, rate: .3, windup: 1.35, dmg: 22 },
};
// which role each new trooper gets, in order (combat.js)
export const ROLE_ORDER = ['trooper', 'lancer', 'bulwark', 'seer', 'trooper', 'lancer'];

// the hard-light shield: a curved plate, hexagon cells, bright at its rim, flickering as it takes hits (hurt) and cracking (crack)
Effect.ShadersStore.hexShieldVertexShader = 'precision highp float;attribute vec3 position,normal;attribute vec2 uv;uniform mat4 world,viewProjection;varying vec3 w,n;varying vec2 q;void main(){vec4 p=world*vec4(position,1.);w=p.xyz;n=normalize(mat3(world)*normal);q=uv;gl_Position=viewProjection*p;}';
Effect.ShadersStore.hexShieldFragmentShader = `precision highp float;varying vec3 w,n;varying vec2 q;uniform vec3 eye;uniform float hurt,crack,time,on;
 float hex(vec2 p){p.x*=1.1547;p.y+=mod(floor(p.x),2.)*.5;p=abs(fract(p)-.5);return abs(max(p.x*1.5+p.y,p.y*2.)-1.);}
 void main(){vec3 v=normalize(eye-w);float f=1.-abs(dot(normalize(n),v));vec2 c=q*vec2(8.,6.5);float edge=smoothstep(.0,.08,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));float h=1.-smoothstep(.0,.08,hex(c));
  float scan=.5+.5*sin(q.y*40.-time*6.);float rim=1.-edge;float a=(.08+.35*pow(f,2.5)+h*(.22+.3*hurt)+scan*.04+rim*.7)*on*(.3+.7*edge+rim);
  float cr=step(1.-crack,fract(sin(dot(floor(c),vec2(12.9,78.2)))*43758.5));a*=1.-cr*.85;
  vec3 col=mix(vec3(.62,.78,.95),vec3(1.,.95,.9),hurt);gl_FragColor=vec4(col*a,1.);}`;

export function equip(scene, f, role) {
  const node = n => f.nodes[n + '_' + f.tag];
  const glow = (name, hex, a = 1) => { const m = new StandardMaterial(name, scene); m.disableLighting = true; m.emissiveColor = Color3.FromHexString(hex); m.alpha = a; return m; };
  const g = { role };
  if (role === 'cantor' || role === 'hollow' || role === 'voice') { g.parts = []; g.show = () => {}; return g; }
  if (role === 'lancer') {
    // the lance on his back: a dark shaft with a pale blade; the blade lights ember when he winds up
    const shaft = CreateCylinder('lanceShaft', { height: 1.25, diameter: .045, tessellation: 6 }, scene), blade = CreateCylinder('lanceBlade', { height: .42, diameterTop: 0, diameterBottom: .11, tessellation: 4 }, scene);
    const sm = new StandardMaterial('lanceS', scene); sm.diffuseColor = Color3.FromHexString('#2a2d35'); sm.specularColor = Color3.Black(); shaft.material = sm;
    const bm = glow('lanceB', '#a9b6c8'); blade.material = bm; blade.parent = shaft; blade.position.y = .82;
    const back = node('spine_03'); shaft.parent = back; shaft.position.set(0, .05, -.17); shaft.rotation.set(0, 0, .6);
    for (const m of [shaft, blade]) { m.isPickable = false; }
    // the ground line: where he is about to run
    const path = CreateBox('lancePath', { width: 1, height: .02, depth: 1 }, scene); path.material = glow('lanceP', '#ff5a2c', .5); path.isPickable = false; path.setEnabled(false);
    g.lance = { shaft, blade, bm, path };
    g.glow = k => { bm.emissiveColor.copyFrom(Color3.Lerp(Color3.FromHexString('#a9b6c8'), Color3.FromHexString('#ff6a3a'), k)); };
    g.showPath = (from, to, k) => { if (!to) { path.setEnabled(false); return; } const d = to.subtract(from); d.y = 0; const l = d.length();
      path.position.set(from.x + d.x / 2, Math.max(from.y, to.y) + .06, from.z + d.z / 2); path.scaling.set(.55 + .25 * k, 1, l); path.rotation.y = Math.atan2(d.x, d.z);
      path.material.alpha = .25 + .45 * k * (.6 + .4 * Math.sin(performance.now() / 45)); path.setEnabled(true); };
    g.parts = [shaft, blade];
  }
  if (role === 'bulwark') {
    // a curved plate: a patch of a 1.3 m sphere, +-55 degrees across, -40..+50 up and down, facing +z (his front)
    const sh = new Mesh('shield', scene), P = [], N = [], UV = [], IX = [], nu = 10, nv = 8, Rr = 1.3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i / nu - .5) * 1.92, e = -.7 + j / nv * 1.57, x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e);
      P.push(x * Rr, y * Rr, z * Rr); N.push(x, y, z); UV.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; IX.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); }
    const vd = new VertexData(); vd.positions = P; vd.normals = N; vd.uvs = UV; vd.indices = IX; vd.applyToMesh(sh);
    const m = new ShaderMaterial('hexShield', scene, { vertex: 'hexShield', fragment: 'hexShield' }, { attributes: ['position', 'normal', 'uv'], uniforms: ['world', 'viewProjection', 'eye', 'hurt', 'crack', 'time', 'on'], needAlphaBlending: true });
    m.alphaMode = 1; m.backFaceCulling = false; m.disableDepthWrite = true; sh.material = m;
    sh.parent = f.root; sh.position.set(0, .95, -.45);   // (the plate stands about an arm's length in front of him)
     sh.metadata = { shield: f }; sh.isPickable = false; sh.alphaIndex = 27;
    let t = 0; m.onBindObservable.add(() => { const e = m.getEffect(); if (!e) return; const c = scene.activeCamera.globalPosition; e.setFloat3('eye', c.x, c.y, c.z); e.setFloat('time', t); e.setFloat('hurt', g.hurtK || 0); e.setFloat('crack', 1 - Math.max(0, g.hp) / g.max); e.setFloat('on', g.upK || 0); });
    Object.assign(g, { shield: sh, hp: 160, max: 160, down: 0, upK: 0, hurtK: 0, tick(dt, up) { t += dt; g.hurtK = Math.max(0, g.hurtK - dt * 4);
      if (g.down > 0) { g.down -= dt; if (g.down <= 0) g.hp = g.max; }
      const want = up && g.down <= 0 && g.hp > 0 ? 1 : 0; g.upK += (want - g.upK) * (1 - Math.exp(-dt / (want ? .18 : .06)));
      sh.setEnabled(g.upK > .02); sh.isPickable = g.upK > .5; sh.scaling.set(.55 + .45 * g.upK, .8 + .2 * g.upK, 1); } });
    g.parts = [sh];
  }
  if (role === 'seer') {
    // a slim mast over one shoulder with a lens that blinks cold, and burns ember while he marks you
    const mast = CreateCylinder('seerMast', { height: .7, diameter: .03, tessellation: 5 }, scene), lens = CreateSphere('seerLens', { diameter: .09, segments: 6 }, scene);
    const mm = new StandardMaterial('seerM', scene); mm.diffuseColor = Color3.FromHexString('#2a2d35'); mm.specularColor = Color3.Black(); mast.material = mm;
    const lm = glow('seerL', '#cfe6ff'); lens.material = lm; lens.parent = mast; lens.position.y = .37;
    mast.parent = node('spine_03'); mast.position.set(.14, .32, -.12); mast.rotation.z = -.12;
    for (const m of [mast, lens]) m.isPickable = false;
    g.lensM = lm; g.parts = [mast, lens];
    let t = Math.random() * 3; g.tick = (dt, marking) => { t += dt; lens.scaling.setAll(marking ? 1.5 + .3 * Math.sin(t * 30) : 1);
      lm.emissiveColor.copyFrom(marking ? Color3.FromHexString('#ff5a2c') : Color3.FromHexString('#cfe6ff').scale(Math.sin(t * 2.2) > .85 ? 1 : .45)); };
  }
  g.show = on => { for (const m of g.parts || []) if (m.isVisible !== on) m.isVisible = on; };
  return g;
}
