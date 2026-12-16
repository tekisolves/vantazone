// FIGHT FX (0.46): the two effects the new fight needs, both pooled, both one mesh each.
//  - BOLTS: lightning between two points (the pulse jumping from one trooper to the next, a Rush shoulder-check, a shield
//    breaking). Each bolt is a jagged strip that faces the camera and is re-drawn 20 times a second while it lives: real
//    lightning flickers between shapes, it never slides. Core white, edges the signal's blue-green.
//  - SHARDS: pieces of a trooper's exo-frame breaking off when the push kills him or a shield shatters. Small wedges with
//    a spin, thrown out, falling, bouncing once and shrinking away. Thin instances: one draw call for all of them.
// The kill reads as broken armour, never as gore. Cost when idle: nothing drawn.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import '@babylonjs/core/Meshes/thinInstanceMesh';

Effect.ShadersStore.zapVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 q;void main(){q=uv;gl_Position=viewProjection*vec4(position,1.);}';
Effect.ShadersStore.zapFragmentShader = 'precision highp float;varying vec2 q;void main(){float x=abs(q.y),core=1.-smoothstep(0.,.3,x),glow=1.-x;vec3 c=mix(vec3(.30,.95,.88),vec3(1.),core);gl_FragColor=vec4(c*(core*1.5+glow*.5)*q.x,1.);}';

export function makeZap(scene, tier = {}) {
  const NB = tier.phone ? 5 : 8, SEG = 9;
  const P = new Float32Array(NB * SEG * 2 * 3), U = new Float32Array(NB * SEG * 2 * 2), I = [];
  for (let b = 0; b < NB; b++) for (let s = 0; s < SEG - 1; s++) { const a = (b * SEG + s) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < NB * SEG * 2; i++) U[i * 2 + 1] = i % 2 ? 1 : -1;
  const mesh = new Mesh('zaps', scene), vd = new VertexData(); vd.positions = P; vd.uvs = U; vd.indices = I; vd.applyToMesh(mesh, true);
  const m = new ShaderMaterial('zap', scene, { vertex: 'zap', fragment: 'zap' }, { attributes: ['position', 'uv'], uniforms: ['viewProjection'], needAlphaBlending: true });
  m.alphaMode = 1; m.backFaceCulling = false; m.disableDepthWrite = true; mesh.material = m; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.alphaIndex = 32; mesh.setEnabled(false);
  const bolts = Array.from({ length: NB }, () => ({ a: new Vector3(), b: new Vector3(), life: 0, max: 1, w: 1, redraw: 0 }));
  function draw(i) {
    const B = bolts[i], cam = scene.activeCamera, d = B.b.subtract(B.a), len = d.length() || 1e-3, k = Math.max(0, B.life / B.max);
    const side = Vector3.Cross(d, cam.globalPosition.subtract(B.a)).normalize(), up = Vector3.Cross(side, d).normalize();
    for (let s = 0; s < SEG; s++) {
      const t = s / (SEG - 1), mid = Math.sin(t * Math.PI), amp = Math.min(1.2, len * .16) * mid;
      const p = B.a.add(d.scale(t)).addInPlace(side.scale((Math.random() - .5) * amp)).addInPlace(up.scale((Math.random() - .5) * amp));
      const w = (.025 + .04 * mid) * B.w, v = (i * SEG + s) * 2;
      P[v * 3] = p.x + side.x * w; P[v * 3 + 1] = p.y + side.y * w; P[v * 3 + 2] = p.z + side.z * w;
      P[v * 3 + 3] = p.x - side.x * w; P[v * 3 + 4] = p.y - side.y * w; P[v * 3 + 5] = p.z - side.z * w;
      U[v * 2] = U[v * 2 + 2] = (.6 + .4 * Math.random()) * Math.min(1, k * 2.5);
    }
  }
  // ---- shards
  const NS = tier.phone ? 28 : 56;
  const sh = new Mesh('shards', scene), sv = new VertexData();
  sv.positions = [0, .06, 0, -.05, -.03, .03, .05, -.03, .03, 0, -.02, -.06]; sv.indices = [0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2];
  sv.normals = []; VertexData.ComputeNormals(sv.positions, sv.indices, sv.normals); sv.applyToMesh(sh);
  const smat = new StandardMaterial('shardM', scene); smat.diffuseColor = new Color3(1, 1, 1); smat.specularColor = new Color3(0, 0, 0); smat.emissiveColor = new Color3(.18, .18, .2); sh.material = smat;
  sh.isPickable = false; sh.alwaysSelectAsActiveMesh = true;
  const mats = new Float32Array(NS * 16), cols = new Float32Array(NS * 4), parts = Array.from({ length: NS }, () => ({ p: new Vector3(), v: new Vector3(), r: new Vector3(), w: new Vector3(), life: 0, s: 1, g: 0 }));
  for (let i = 0; i < NS; i++) Matrix.Scaling(0, 0, 0).copyToArray(mats, i * 16);
  sh.thinInstanceSetBuffer('matrix', mats, 16, false); sh.thinInstanceSetBuffer('color', cols, 4, false); sh.setEnabled(false);
  const q = new Quaternion(), sc = new Vector3(), M = new Matrix();
  let groundAt = () => -99, live = 0;
  return {
    setGround(f) { groundAt = f; },
    // a bolt from a to b, for t seconds; w = width (1 = normal)
    bolt(a, b, t = .28, w = 1) { const B = bolts.reduce((x, y) => (y.life < x.life ? y : x)); B.a.copyFrom(a); B.b.copyFrom(b); B.life = B.max = t; B.w = w; B.redraw = 0; mesh.setEnabled(true); },
    // n pieces of armour from `at`, flung away from `from` (or all round), coloured like his frame
    shatter(at, from, n = 10, power = 1, tint = [[.86, .82, .74], [.24, .26, .31]]) {
      for (let k = 0; k < n; k++) { const s = parts.reduce((x, y) => (y.life < x.life ? y : x)), a = Math.random() * 6.283;
        let dx = Math.cos(a), dz = Math.sin(a); if (from) { const d = at.subtract(from); d.y = 0; const l = d.length() || 1; dx = dx * .55 + d.x / l; dz = dz * .55 + d.z / l; }
        s.p.copyFrom(at).addInPlaceFromFloats((Math.random() - .5) * .4, (Math.random() - .2) * .8, (Math.random() - .5) * .4);
        const sp = (3 + Math.random() * 5) * power; s.v.set(dx * sp, 2.5 + Math.random() * 4.5 * power, dz * sp);
        s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.w.set((Math.random() - .5) * 18, (Math.random() - .5) * 18, (Math.random() - .5) * 18);
        s.life = 1.6 + Math.random() * .8; s.s = .7 + Math.random() * 1.4; s.g = 0;
        const c = tint[Math.random() < .55 ? 0 : 1], i = parts.indexOf(s); cols.set([c[0], c[1], c[2], 1], i * 4); }
      sh.thinInstanceBufferUpdated('color'); sh.setEnabled(true); live = 2.6;
    },
    update(dt) {
      let any = false;
      for (let i = 0; i < NB; i++) { const B = bolts[i]; if (B.life <= 0) { if (U[(i * SEG) * 4] !== 0) for (let s = 0; s < SEG * 2; s++) U[((i * SEG) * 2 + s) * 2] = 0; continue; }
        B.life -= dt; any = true; if ((B.redraw -= dt) <= 0) { B.redraw = .05; draw(i); } }
      if (mesh.isEnabled()) { mesh.updateVerticesData('position', P); mesh.updateVerticesData('uv', U); if (!any) mesh.setEnabled(false); }
      if (live > 0) { live -= dt;
        for (let i = 0; i < NS; i++) { const s = parts[i]; if (s.life <= 0) { Matrix.Scaling(0, 0, 0).copyToArray(mats, i * 16); continue; }
          s.life -= dt; s.v.y -= 16 * dt; s.p.addInPlace(s.v.scale(dt)); s.r.addInPlace(s.w.scale(dt));
          const g = groundAt(s.p.x, s.p.z) + .03; if (s.p.y < g) { s.p.y = g; if (s.v.y < -1.5 && s.g < 1) { s.v.y *= -.32; s.v.x *= .5; s.v.z *= .5; s.w.scaleInPlace(.5); s.g++; } else { s.v.set(s.v.x * .8, 0, s.v.z * .8); s.w.scaleInPlace(.8); } }
          Quaternion.RotationYawPitchRollToRef(s.r.y, s.r.x, s.r.z, q); const k = s.s * Math.min(1, s.life / .5); sc.set(k, k, k);
          Matrix.ComposeToRef(sc, q, s.p, M); M.copyToArray(mats, i * 16); }
        sh.thinInstanceBufferUpdated('matrix'); if (live <= 0) sh.setEnabled(false); }
    },
  };
}
