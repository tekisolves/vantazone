// GROUND CRACKS (0.54): the base power breaking the ground. The longer the Rush is held the harder he hits the ground: cracks start as
// hairlines and grow into wide, branching breaks with the Signal's light in their depths; a charging jump splits the ground under his
// feet, a Signal bolt's burst leaves a star. 0.70: the light dies in under a second and what stays is a real crack, dark with a lit lip, that closes after ~11 s.
// Pooled: one mesh for every crack, re-written only where a new one is laid. Jagged by a seeded random walk, never the same twice.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';

Effect.ShadersStore.crackVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 q;void main(){q=uv;gl_Position=viewProjection*vec4(position,1.);}';
// uv.x = when it was laid (s) + 1000 * its size (0..1), uv.y = across the crack (-1..1)
Effect.ShadersStore.crackFragmentShader = `precision highp float;varying vec2 q;uniform float now,life,red;void main(){float k=floor(q.x/1000.)/100.,born=q.x-floor(q.x/1000.)*1000.;
 float age=clamp((now-born)/(life*(.6+.6*k)),0.,1.),x=abs(q.y),core=1.-smoothstep(.0,.45,x),edge=1.-smoothstep(.3,1.,x);
 float f=smoothstep(1.,.75,age)*step(.001,born),hot=exp(-(now-born)*2.4)*(.35+.65*k);
 float lip=smoothstep(.45,.75,q.y)*(1.-smoothstep(.8,1.,q.y));vec3 deep=vec3(.035,.028,.026),c=mix(deep,vec3(.62,.56,.48),lip*.55);
 c=mix(c,mix(mix(vec3(.10,.85,.76),vec3(.95,.08,.12),red),vec3(1.,.96,.94),core),core*hot);gl_FragColor=vec4(c,(core*.92+edge*.30+lip*.35)*f);}`;

export function makeCracks(scene, groundAt, tier = {}) {
  const N = tier.phone ? 22 : 44, BR = 7, SEG = 6, Q = N * BR * SEG, LIFE = 11;   // cracks, branches each, segments each
  const P = new Float32Array(Q * 4 * 3), U = new Float32Array(Q * 4 * 2), I = []; for (let i = 0; i < Q; i++) { const o = i * 4; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const mesh = new Mesh('cracks', scene), vd = new VertexData(); vd.positions = P; vd.uvs = U; vd.indices = I; vd.applyToMesh(mesh, true);
  const mat = new ShaderMaterial('crack', scene, { vertex: 'crack', fragment: 'crack' }, { attributes: ['position', 'uv'], uniforms: ['viewProjection', 'now', 'life', 'red'], needAlphaBlending: true });
  mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.zOffset = -4; mesh.material = mat; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.setEnabled(false); mesh.alphaIndex = 28;
  let now = 0, next = 0, lastT = -99, seed = 9;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  mat.onBindObservable.add(() => { const e = mat.getEffect(); if (e) { e.setFloat('now', now % 900); e.setFloat('life', LIFE); e.setFloat('red', api.red); } });
  const api = { red: 0,   // (0.105 1 = the light in them is vanta's crimson, not the Signal's: game/combat.js, the Lance)
    // lay one: at a point, size k (0..1), along a heading (radians) or all round (undefined)
    add(at, k = .5, heading) {
      k = Math.max(0, Math.min(1, k)); const c = next; next = (next + 1) % N; lastT = now;
      const len = .5 + 2.4 * k, w = .03 + .1 * k, tag = (now % 900) + .001 + 1000 * Math.round(k * 100);   // (time kept under 900 s so it packs with the size: a crack laid as the clock wraps just closes early)
      for (let b = 0; b < BR; b++) {
        const along = heading !== undefined && b < 2, a0 = along ? heading + (b ? Math.PI : 0) + (rnd() - .5) * .5 : (b / BR) * 6.283 + rnd() * .9;
        let x = at.x, z = at.z, a = a0; const L = len * (along ? 1.3 : .55 + .6 * rnd()) * (b < 3 ? 1 : .6);
        for (let s = 0; s < SEG; s++) {
          const q = ((c * BR + b) * SEG + s) * 4, l = L / SEG, nx = x + Math.sin(a) * l, nz = z + Math.cos(a) * l, ww = w * (1 - s / SEG * .85) * (b < 3 ? 1 : .55) * (.6 + .8 * rnd());
          const px = Math.cos(a) * ww, pz = -Math.sin(a) * ww, y0 = groundAt(x, z) + .025, y1 = groundAt(nx, nz) + .025;
          P.set([x - px, y0, z - pz, x + px, y0, z + pz, nx - px * .6, y1, nz - pz * .6, nx + px * .6, y1, nz + pz * .6], q * 3);
          U.set([tag, -1, tag, 1, tag, -1, tag, 1], q * 2);
          x = nx; z = nz; a += (rnd() - .5) * 1.5; }
      }
      mesh.updateVerticesData('position', P); mesh.updateVerticesData('uv', U); mesh.setEnabled(true);
    },
    update(dt) { now += dt; if (mesh.isEnabled() && now - lastT > LIFE * 1.3) mesh.setEnabled(false); },
    // 0.92 the land moved under them (a crater opened or healed): lay the cracks near it down again, or they hang in the air where the ground used to be
    drape(x, z, r) { if (!mesh.isEnabled()) return; const r2 = r * r; for (let i = 0; i < Q * 4; i++) { if (!U[i * 2]) continue; const px = P[i * 3], pz = P[i * 3 + 2]; if ((px - x) ** 2 + (pz - z) ** 2 < r2) P[i * 3 + 1] = groundAt(px, pz) + .03; } mesh.updateVerticesData('position', P); },
    count: () => N, mesh,
  };
  return api;
}
