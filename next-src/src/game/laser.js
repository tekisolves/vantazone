// THE SHOT (0.71): what you see leave the gun, and what comes out of it when it is spent.
//   BOLTS    a short, thick line of light with a white heart, like a film blaster: it leaves at the barrel and crosses to the point that was
//            hit. The hit itself is decided at once (what you aimed at is what you hit); the bolt is only how it looks, and it is fast (190 m/s).
//   STEAM    off the fins after a long burst, and pouring out of a spent cell
//   CELLS    the spent cell is thrown clear: it glows, steams, bounces, and goes dark on the ground over a few seconds
// Cost: one mesh for all bolts (thin instances), one particle system, two thrown cells per gun.
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/thinInstanceMesh';

Effect.ShadersStore.laserVertexShader = `precision highp float;attribute vec3 position;attribute vec4 world0;attribute vec4 world1;attribute vec4 world2;attribute vec4 world3;attribute vec4 tint;uniform mat4 viewProjection;uniform vec3 eye;varying vec2 q;varying vec4 c;
 void main(){vec3 a=world3.xyz,d=world2.xyz;vec3 p=a+d*position.z;vec3 s=normalize(cross(d,eye-p)+vec3(1e-5));float w=length(world0.xyz);p+=s*position.x*w;q=vec2(position.x*2.,position.z);c=tint;gl_Position=viewProjection*vec4(p,1.);}`;
Effect.ShadersStore.laserFragmentShader = `precision highp float;varying vec2 q;varying vec4 c;void main(){float x=abs(q.x),z=q.y;float body=(1.-smoothstep(.10,.34,x)),glow=pow(max(0.,1.-x),2.4);float tip=smoothstep(-.5,-.1,z)*(1.-smoothstep(.36,.5,z));vec3 col=mix(c.rgb*1.35,vec3(1.),body*.92);float a=(body+glow*.62)*tip*c.a;gl_FragColor=vec4(col*a,a*.85);}`;

export function makeLaser(scene, world, tier = {}) {
  const N = 12, SPEED = 190, LEN = 3.4;
  const m = CreateBox('laserfx', { size: 1 }, scene); { const p = [-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, .5]; m.setVerticesData('position', p, true); m.setIndices([0, 1, 2, 0, 2, 3]); }
  const mat = new ShaderMaterial('laser', scene, { vertex: 'laser', fragment: 'laser' }, { attributes: ['position', 'world0', 'world1', 'world2', 'world3', 'tint'], uniforms: ['viewProjection', 'eye'], needAlphaBlending: true });
  mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = 7; m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.alphaIndex = 30; m.setEnabled(false);
  mat.onBindObservable.add(() => { const e = mat.getEffect(); if (e) { const c = scene.activeCamera.globalPosition; e.setFloat3('eye', c.x, c.y, c.z); } });
  const mb = new Float32Array(N * 16), tb = new Float32Array(N * 4); m.thinInstanceSetBuffer('matrix', mb, 16, false); m.thinInstanceSetBuffer('tint', tb, 4, false);
  const B = Array.from({ length: N }, () => ({ on: false, a: new Vector3(), d: new Vector3(), l: 0, s: 0, w: .1, c: [1, 1, 1] })); let next = 0, live = 0;
  // from the muzzle to where it lands
  function fire(a, b, rgb, w = .1, speed = SPEED) { const q = B[next]; next = (next + 1) % N; if (!q.on) live++; q.on = true; q.a.copyFrom(a); b.subtractToRef(a, q.d); q.l = q.d.length(); q.d.scaleInPlace(1 / (q.l || 1)); q.s = 0; q.w = w; q.v = speed; q.c = rgb.slice(); m.setEnabled(true); }

  const tx = new DynamicTexture('steam', { width: 64, height: 64 }, scene, false), g = tx.getContext(); g.clearRect(0, 0, 64, 64); for (const [x, y, r] of [[30, 34, 22], [38, 26, 16], [24, 24, 15]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } tx.hasAlpha = true; tx.update(false);
  const st = new ParticleSystem('steamfx', tier.phone ? 34 : 80, scene); st.particleTexture = tx; st.emitRate = 0; st.minLifeTime = .35; st.maxLifeTime = .95; st.minSize = .03; st.maxSize = .09; st.minEmitPower = .25; st.maxEmitPower = .8; st.gravity = new Vector3(0, 1.1, 0); st.emitter = new Vector3(); st.minEmitBox.setAll(-.012); st.maxEmitBox.setAll(.012); st.addSizeGradient(0, .018, .034); st.addSizeGradient(1, .10, .19); st.minAngularSpeed = -2; st.maxAngularSpeed = 2; st.maxInitialRotation = 6.28;
  st.direction1.set(-.35, .6, -.35); st.direction2.set(.35, 1.2, .35); st.color1 = new Color4(.96, .97, 1, .42); st.color2 = new Color4(.86, .9, .96, .25); st.colorDead = new Color4(.9, .9, .95, 0); st.blendMode = ParticleSystem.BLENDMODE_STANDARD; st.updateSpeed = 1 / 60; st.start();
  let steamN = 0; const steam = (at, n) => { steamN += n; const k = Math.floor(steamN); if (k < 1) return; steamN -= k; st.emitter.copyFrom(at); st.manualEmitCount = Math.min(12, Math.max(0, st.manualEmitCount) + k); };

  // ---- thrown cells: copies of the gun's own cell mesh with their own colour
  const cells = [], hot = new Color3(), q0 = new Quaternion(), s0 = new Vector3(), p0 = new Vector3();
  function toss(gun, vel, up) { const src = gun.cellMesh(); src.computeWorldMatrix(true);
    let c = cells.find(x => x.name === gun.name + src.name && x.t > 6); if (!c) { if (cells.length > 5) { const o = cells.shift(); o.m.dispose(); }
      const k = src.clone('cellfx', null); k.parent = null; k.isPickable = false; k.renderOutline = true; const mt = new StandardMaterial('cellfx', scene); mt.diffuseTexture = src.material.diffuseTexture; mt.diffuseColor = new Color3(.8, .8, .85); mt.specularColor = Color3.Black(); k.material = mt; c = { name: gun.name + src.name, m: k, mt, t: 99, v: new Vector3(), w: new Vector3(), q: new Quaternion(), p: new Vector3(), o: src.getBoundingInfo().boundingBox.center.clone() }; cells.push(c); }
    src.getWorldMatrix().decompose(s0, q0, p0); c.scale = s0.clone(); c.q.copyFrom(q0); Vector3.TransformCoordinatesToRef(c.o, src.getWorldMatrix(), c.p); c.v.copyFrom(vel); c.w.set(Math.random() * 6 - 3, Math.random() * 8 - 4, 7 + Math.random() * 5); c.t = 0; c.m.setEnabled(true); c.m.isVisible = true; c.m.rotationQuaternion = c.q; c.m.scaling.copyFrom(c.scale); c.bounce = 0; }
  const off = new Vector3(), dq = new Quaternion(), M = new Matrix(), one = Vector3.One(), I0 = Quaternion.Identity();
  function update(dt) {
    if (live) { for (let i = 0; i < N; i++) { const q = B[i], o = i * 16; if (!q.on) { mb.fill(0, o, o + 16); tb[i * 4 + 3] = 0; continue; } q.s += q.v * dt; const head = Math.min(q.l, q.s + LEN * .5), tail = Math.max(0, Math.min(q.l, q.s - LEN * .5)), L = head - tail;
        if (tail >= q.l - .01) { q.on = false; live--; mb.fill(0, o, o + 16); continue; } const c = (head + tail) / 2;
        mb[o] = q.w; mb[o + 1] = mb[o + 2] = mb[o + 3] = 0; mb[o + 4] = 0; mb[o + 5] = 1; mb[o + 6] = mb[o + 7] = 0; mb[o + 8] = q.d.x * L; mb[o + 9] = q.d.y * L; mb[o + 10] = q.d.z * L; mb[o + 11] = 0; mb[o + 12] = q.a.x + q.d.x * c; mb[o + 13] = q.a.y + q.d.y * c; mb[o + 14] = q.a.z + q.d.z * c; mb[o + 15] = 1; tb.set([q.c[0], q.c[1], q.c[2], 1], i * 4); }
      m.thinInstanceBufferUpdated('matrix'); m.thinInstanceBufferUpdated('tint'); if (!live) m.setEnabled(false); }
    for (const c of cells) { if (c.t > 6) continue; c.t += dt; if (c.bounce < 9) { c.v.y -= 12 * dt; c.p.addInPlace(c.v.scale(dt)); const w = c.w.length(); if (w > .01) { Quaternion.RotationAxisToRef(c.w.scale(1 / w), w * dt, dq); dq.multiplyToRef(c.q, c.q); }
        const y = world.groundAt(c.p.x, c.p.z) + .03; if (c.p.y < y) { c.p.y = y; if (c.v.y < -1) { c.v.y *= -.36; c.v.x *= .55; c.v.z *= .55; c.w.scaleInPlace(.5); c.bounce++; hooks.clink?.(c.p); } else { c.bounce = 9; } } }
      Vector3.TransformNormalToRef(c.o.multiply(c.scale), Matrix.FromQuaternionToRef(c.q, M), off); c.m.position.copyFrom(c.p).subtractInPlace(off);
      const h = Math.exp(-c.t * .8); c.mt.emissiveColor.set(1.0 * h, .36 * h * h + .1 * h, .07 * h); if (c.t < 2.6) steam(c.p, dt * (tier.phone ? 9 : 24) * h); if (c.t > 6) c.m.setEnabled(false); }
  }
  const hooks = { fire, steam, toss, update, clink: null, get live() { return live; } };
  return hooks;
}
