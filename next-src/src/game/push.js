// THE REFUSAL (0.44): the pulse, grown up. He opens one hand and everything around him is pushed away. Our own take on the "almighty push"
// idea: his is a word of the old language, EN ("not", LANGUAGE.md). He doesn't attack, he declines.
// What you see, in order (combat.js calls start(), the arm is in world/style.js):
//   gather   .34 s  a ring of light closes in on him, dust lifts, the coat is drawn in
//   release         a clear shell of air grows out of him to 13 m, the ground ring runs under it, the grass lies down, the coat flies out
//   settle   1.2 s  dust hangs and drifts
// All of it is three small meshes and one shader. Nothing here is loaded.
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const S = Effect.ShadersStore, HEAD = 'precision highp float;uniform mat4 world,viewProjection;uniform vec3 eye;uniform float k,fade,time;';
// the shell: only its rim shows, like the edge of a soap bubble, with thin bands sliding up it
S.pushShellVertexShader = HEAD + 'attribute vec3 position,normal;varying vec3 n,w;void main(){vec4 p=world*vec4(position,1.);w=p.xyz;n=normalize(mat3(world)*normal);gl_Position=viewProjection*p;}';
S.pushShellFragmentShader = HEAD + `varying vec3 n,w;void main(){vec3 v=normalize(eye-w);float f=1.-abs(dot(normalize(n),v));float rim=pow(f,3.2);float band=.5+.5*sin(w.y*5.-time*26.);
 float a=(rim*1.5+pow(f,9.)*1.1+rim*band*.5+.05+.04*band)*fade;vec3 c=mix(vec3(.30,.95,.85),vec3(1.,1.,.96),pow(f,7.));gl_FragColor=vec4(c*a,1.);}`;
// 0.56 the HELD sphere: the same rim, plus a faint body and slow lines of force running over it, so it still reads when it fills the
// screen (seen face-on a rim alone is invisible)
S.pushHoldVertexShader = S.pushShellVertexShader;
S.pushHoldFragmentShader = HEAD + `varying vec3 n,w;void main(){vec3 v=normalize(eye-w);float f=1.-abs(dot(normalize(n),v));float rim=pow(f,3.);
 float L=pow(abs(sin(w.y*6.-time*4.)),22.)+.7*pow(abs(sin((w.x+w.z)*4.3+time*2.6+sin(w.y*3.))),26.)+.5*pow(abs(sin((w.x-w.z)*5.1-time*3.1)),30.);
 float a=(rim*1.4+pow(f,9.)*.9+.07+L*(.22+.25*k))*fade;vec3 c=mix(vec3(.30,.95,.85),vec3(1.,1.,.96),pow(f,7.)*.8+L*.3);gl_FragColor=vec4(c*a,1.);}`;
// the ground: his own mark (the open ring with its stem) draws itself, then the ring runs outward and leaves a scar of light
S.pushRingVertexShader = HEAD + 'attribute vec3 position;varying vec2 q;void main(){q=position.xz;gl_Position=viewProjection*world*vec4(position,1.);}';
S.pushRingFragmentShader = HEAD + `varying vec2 q;uniform float gather;void main(){float r=length(q)*2.;float an=atan(q.x,q.y);float a=0.;
 float open=smoothstep(.30,.34,abs(an));                                                  // the gap in the ring
 a+=gather*(1.-smoothstep(.0,.006,abs(r-.155*(1.6-.6*gather))-.004))*open;a+=gather*(1.-smoothstep(0.,.003,abs(q.x)-.0012))*step(q.y,-.02)*step(-.112,q.y);a+=gather*(1.-smoothstep(.0,.05,r))*.55;
 float e=r-k;a+=fade*(smoothstep(-.20,0.,e)*.55*step(e,0.)+ (1.-smoothstep(0.,.02,abs(e)))*1.1);a+=fade*.25*step(r,k)*smoothstep(.6,1.,sin(an*36.+r*30.)*.5+.5)*smoothstep(k-.5,k,r);
 if(r>1.)a=0.;gl_FragColor=vec4(mix(vec3(.30,.95,.85),vec3(1.),a*.5)*a,1.);}`;
// the dust: puffs that start on the ring and are carried out with it, then hang
S.pushDustVertexShader = HEAD + `attribute vec3 position;attribute vec2 corner;varying vec2 q;varying float a;uniform vec3 at;uniform float reach;void main(){float s=position.y,an=position.x;float go=1.-pow(1.-clamp(k*(.75+.5*s),0.,1.),2.4);float r=reach*(.10+.82*go)*(.75+.35*position.z);
 vec3 c=at+vec3(cos(an)*r,.25+.5*position.z+1.5*s*go+.35*sin(time*1.3+an*3.)*go,sin(an)*r);vec3 f=normalize(eye-c),x=normalize(cross(vec3(0.,1.,0.),f)),y=cross(f,x);float z=(.35+1.25*position.z)*(.4+.9*go);q=corner;a=fade*smoothstep(0.,.06,k)*smoothstep(1.5,4.,distance(eye,c));gl_Position=viewProjection*vec4(c+x*corner.x*z+y*corner.y*z*.7,1.);}`;
S.pushDustFragmentShader = HEAD + 'varying vec2 q;varying float a;uniform vec3 tint;void main(){float d=1.-length(q);gl_FragColor=vec4(tint,smoothstep(0.,.75,d)*a*.75);}';

export const PUSH = { reach: 16, grow: .55 };   // 0.56: a tap push reaches 16 m (was 13); a full Almighty 38 (combat.js ALMIGHTY)
export function makePush(scene, tier, groundAt = () => 0) {
  const mat = (n, o) => { const m = new ShaderMaterial(n, scene, { vertex: n, fragment: n }, { attributes: ['position', 'normal', 'corner'], uniforms: ['world', 'viewProjection', 'eye', 'k', 'fade', 'time', 'gather', 'at', 'reach', 'tint'], needAlphaBlending: true }); m.backFaceCulling = false; m.disableDepthWrite = true; if (o) m.alphaMode = 1; return m; };
  const shell = CreateSphere('pushShell', { diameter: 2, segments: tier.phone ? 14 : 24 }, scene); shell.material = mat('pushShell', 1);
  const ring = CreateGround('pushRing', { width: 1, height: 1, subdivisions: tier.phone ? 20 : 32, updatable: true }, scene); ring.material = mat('pushRing', 1); ring.scaling.set(PUSH.reach * 2, 1, PUSH.reach * 2); ring.material.zOffset = -6;
  const n = tier.phone ? 22 : 44, P = [], C = [], I = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .2, s = Math.random(), z = Math.random(); for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(a, s, z); C.push(...c); } const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const dust = new Mesh('pushDust', scene), vd = new VertexData(); vd.positions = P; vd.indices = I; vd.applyToMesh(dust); dust.setVerticesData('corner', C, false, 2); dust.material = mat('pushDust');
  const all = [shell, ring, dust]; for (const m of all) { m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); m.farSee = true; } dust.alphaIndex = 30; shell.alphaIndex = 31;
  // the light lies ON the ground, hills included: once per push every corner of the ring's grid is set to the height of the land under it
  const gp = ring.getVerticesData('position'); const drape = yaw => { const c = Math.cos(yaw), s = Math.sin(yaw), W = R * 2; ring.rotation.y = yaw; ring.scaling.set(W, 1, W);
    for (let i = 0; i < gp.length; i += 3) { const x = gp[i] * W, z = gp[i + 2] * W, wx = at.x + x * c + z * s, wz = at.z - x * s + z * c; gp[i + 1] = Math.max(-3, Math.min(3, groundAt(wx, wz) - at.y)); } ring.updateVerticesData('position', gp); };
  // 0.56 THE ALMIGHTY SPHERE: while PULSE is held, a second shell of the same clear air stands round him, breathing, its bands running
  // faster as it fills. Same shader as the blast's shell, so the held sphere and the push read as one power.
  const orbShell = CreateSphere('pushHold', { diameter: 2, segments: tier.phone ? 16 : 28 }, scene); orbShell.material = mat('pushHold', 1); orbShell.isPickable = false; orbShell.alwaysSelectAsActiveMesh = true; orbShell.setEnabled(false); orbShell.alphaIndex = 32; orbShell.farSee = true;
  let holdK = 0, holdR = 0, holdOn = false; const holdAt = new Vector3();
  const at = new Vector3(); let t = -1, hit = .34, T = 0, R = PUSH.reach;   // (R: this push's reach; 0.46 a Rush push goes further)
  // the grass and the crowns read this: where, how far the wave has run (m), how strong it still is
  const wave = { at: new Vector3(0, -999, 0), k: new Vector3(0, 0, 0) };
  let shown = 0;
  function holdUpdate(dt) { shown += ((holdOn ? 1 : 0) - shown) * (1 - Math.exp(-dt / (holdOn ? .07 : .05)));
    if (shown < .01) { orbShell.setEnabled(false); return; } orbShell.setEnabled(true);
    const breathe = 1 + .025 * Math.sin(T * 5.2) + .012 * Math.sin(T * 13.7) * holdK; orbShell.position.copyFrom(holdAt); orbShell.scaling.setAll(Math.max(.05, holdR * breathe * (.55 + .45 * shown)));
    const M = orbShell.material; M.setVector3('eye', scene.activeCamera.globalPosition); M.setFloat('time', T * (.35 + .65 * holdK)); M.setFloat('fade', shown * (.45 + .5 * holdK)); M.setFloat('k', holdK); }
  return { wave, get busy() { return t >= 0; },
    start(pos, when, yaw = 0, reach = PUSH.reach) { R = reach; at.copyFrom(pos); drape(yaw); hit = when; t = 0; ring.setEnabled(true); },
    // at = the sphere's centre (null = let go), r = its radius (m), k = its charge 0..1
    hold(c, r = 0, k = 0) { if (c) { holdAt.copyFrom(c); holdR = r; holdK = k; holdOn = true; } else holdOn = false; },
    get holding() { return holdOn; },
    follow(pos) { if (t >= 0 && t < hit) at.copyFrom(pos); },                             // (he may still be walking while he gathers)
    update(dt) { T += t < 0 ? dt : 0; holdUpdate(dt); if (t < 0) { wave.k.y = Math.max(0, wave.k.y - dt * .8); return; } t += dt; T += dt; const g = Math.min(1, t / hit), k = Math.max(0, (t - hit) / PUSH.grow), e = 1 - Math.pow(1 - Math.min(1, k), 3), out = Math.max(0, 1 - Math.max(0, t - hit) / 1.25);
      const eye = scene.activeCamera.globalPosition, go = t >= hit; ring.position.set(at.x, at.y + .07, at.z); shell.position.set(at.x, at.y + .9, at.z); shell.scaling.setAll(Math.max(.01, e * R)); shell.setEnabled(go && k < 1.5); dust.setEnabled(go && out > 0);
      for (const m of all) { const M = m.material; M.setVector3('eye', eye); M.setFloat('time', T); } shell.material.setFloat('fade', Math.max(0, 1 - k / 1.4) ** 1.5 * .9); ring.material.setFloat('k', e); ring.material.setFloat('fade', go ? Math.max(0, 1 - k / 1.5) : 0); ring.material.setFloat('gather', go ? Math.max(0, 1 - k * 1.6) : g * g * (3 - 2 * g));
      dust.material.setFloat('k', Math.min(1, k / 1.8)); dust.material.setFloat('fade', out); dust.material.setFloat('reach', R * .8); dust.material.setVector3('at', at); const f = scene.fogColor; dust.material.setColor3('tint', { r: f.r * .55 + .32, g: f.g * .52 + .28, b: f.b * .45 + .22 });
      wave.at.copyFrom(at); wave.k.x = e * R; wave.k.y = go ? Math.max(0, 1 - Math.max(0, k - .6) / 2.2) : 0;
      if (t > hit + 1.4) { t = -1; for (const m of all) m.setEnabled(false); } } };
}
