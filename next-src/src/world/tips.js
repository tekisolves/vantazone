// LIGHT AT HIS FINGERTIPS (0.127). Khaya: "when he's playing with vanta maybe his finger tips glow with that vanta light. Like neon ... Harry Potter mixed with Naruto".
// A small hot point on a fingertip, white in the middle, vanta round it, and a soft breath of the same light on the air. And with two fingers held out he can WRITE: the light stays where the
// fingertip has been, thins, and goes out (the wand and the hand sign in one). world/presence.js says which finger, how bright, and when it writes.
// One mesh for all of it: 10 points and one stroke, 100 triangles, nothing at all when it is dark. It has its own glow, so it doesn't need the laptop's bloom.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

export const TIPS = {
  size: .062, near: .010,        // how far the light round a fingertip reaches (m), and how far it sits in front of the finger, toward you
  breath: .10,                   // how much it breathes (share)
  on: .10, off: .22,             // seconds to light and to die
  ink: { keep: 1.5, wide: .0085, points: 40, step: .006 },      // the stroke: how long it stays (s), half its width (m), how many points, how far apart
};
export const FINGERS5 = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const S = Effect.ShadersStore, NP = 10;
S.tipsVertexShader = 'precision highp float;attribute vec3 position;attribute vec4 q4;uniform mat4 viewProjection;varying vec4 q;void main(){q=q4;gl_Position=viewProjection*vec4(position,1.);}';
// q.z = how bright, q.w: 0 a point (q.xy = place in it), 1 the stroke (q.x = across it)
S.tipsFragmentShader = `precision highp float;varying vec4 q;void main(){float a,h;if(q.w<.5){float r=length(q.xy);if(r>1.)discard;float s=1.-r;h=exp(-r*r*70.);a=h+.55*exp(-r*r*16.)+.20*s*s*s;}else{float r=abs(q.x);h=exp(-r*r*26.);a=h+.42*(1.-r)*(1.-r);}
 vec3 c=mix(vec3(.10,.80,.86),vec3(.90,1.,.99),clamp(h*1.15,0.,1.));gl_FragColor=vec4(c*a*q.z,0.);}`;

export class Tips {
  constructor(limbs) { this.L = limbs; this.k = { l: [0, 0, 0, 0, 0], r: [0, 0, 0, 0, 0] }; this.T = 0; this.ink = []; this.m = null; this.on = false; }
  mesh() { const sc = this.L.scene, n = NP * 4 + TIPS.ink.points * 2, P = this.P = new Float32Array(n * 3), Q = this.Q = new Float32Array(n * 4), I = []; for (let i = 0; i < NP; i++) { const a = i * 4; I.push(a, a + 1, a + 2, a, a + 2, a + 3); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], j) => { Q[(a + j) * 4] = x; Q[(a + j) * 4 + 1] = y; }); }
    for (let i = 0; i < TIPS.ink.points - 1; i++) { const a = NP * 4 + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (let i = 0; i < TIPS.ink.points; i++) for (const c of [0, 1]) { const a = (NP * 4 + i * 2 + c) * 4; Q[a] = c * 2 - 1; Q[a + 3] = 1; }
    const m = this.m = new Mesh('tipLight', sc), v = new VertexData(); v.positions = P; v.indices = I; v.applyToMesh(m, true); m.setVerticesData('q4', Q, true, 4);
    const t = m.material = new ShaderMaterial('tipLight', sc, { vertex: 'tips', fragment: 'tips' }, { attributes: ['position', 'q4'], uniforms: ['viewProjection'], needAlphaBlending: true }); t.backFaceCulling = false; t.alphaMode = 7; t.disableDepthWrite = true; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.alphaIndex = 32;
    sc.onBeforeCameraRenderObservable.add(() => this.draw()); }
  // light: { l: [thumb .. little finger], r: [...] } 0..1, write: 0..1 (the right hand's first two fingers)
  update(dt, light, write) { this.T += dt; let any = this.ink.length > 0; for (const s of ['l', 'r']) for (let i = 0; i < 5; i++) { const w = light?.[s]?.[i] || 0, k = this.k[s]; k[i] += (w - k[i]) * (1 - Math.exp(-dt / (w > k[i] ? TIPS.on : TIPS.off))); if (k[i] > .01) any = true; else if (!w) k[i] = 0; }
    this.write = write || 0; for (const q of this.ink) q.age += dt; while (this.ink.length && this.ink[0].age > TIPS.ink.keep) this.ink.shift();
    this.on = any; if (any && !this.m) this.mesh(); if (this.m) this.m.setEnabled(any); }
  draw() { if (!this.on || !this.m) return; const cam = this.L.scene.activeCamera, eye = cam.globalPosition, P = this.P, Q = this.Q, H = this.L.hands, X = cam.getDirection(Vector3.Right()), Y = cam.getDirection(Vector3.Up()); let n = 0;
    for (const s of ['l', 'r']) for (let i = 0; i < 5; i++, n++) { const k = this.k[s][i], a = n * 4; if (k < .01 || !H[s].ok) { for (let j = 0; j < 4; j++) { P[(a + j) * 3] = P[(a + j) * 3 + 1] = P[(a + j) * 3 + 2] = 0; Q[(a + j) * 4 + 2] = 0; } continue; }
        const t = H[s].tip(FINGERS5[i]), to = eye.subtract(t).normalize(); t.addInPlace(to.scaleInPlace(TIPS.near)); const r = TIPS.size * (.55 + .45 * k) * (1 + TIPS.breath * Math.sin(this.T * 3.1 + i * 1.7));
        for (let j = 0; j < 4; j++) { const x = Q[(a + j) * 4] * r, y = Q[(a + j) * 4 + 1] * r; P[(a + j) * 3] = t.x + X.x * x + Y.x * y; P[(a + j) * 3 + 1] = t.y + X.y * x + Y.y * y; P[(a + j) * 3 + 2] = t.z + X.z * x + Y.z * y; Q[(a + j) * 4 + 2] = k; } }
    if (this.write > .3 && H.r.ok) { const t = H.r.tip('index').add(H.r.tip('middle')).scaleInPlace(.5), l = this.ink.at(-1); if (!l || Vector3.Distance(l.p, t) > TIPS.ink.step) { this.ink.push({ p: t, age: 0 }); if (this.ink.length > TIPS.ink.points) this.ink.shift(); } }
    const N = TIPS.ink.points, K = this.ink; for (let i = 0; i < N; i++) { const q = K[Math.min(i, K.length - 1)], a = NP * 4 + i * 2; if (!q || K.length < 2) { for (const c of [0, 1]) { P[(a + c) * 3] = P[(a + c) * 3 + 1] = P[(a + c) * 3 + 2] = 0; Q[(a + c) * 4 + 2] = 0; } continue; }
      const f = K[Math.max(0, Math.min(i, K.length - 1) - 1)].p, g = K[Math.min(K.length - 1, i + 1)].p, d = g.subtract(f), side = Vector3.Cross(d, eye.subtract(q.p)); if (side.length() > 1e-6) side.normalize(); const life = 1 - q.age / TIPS.ink.keep, u = i / Math.max(1, K.length - 1), w = TIPS.ink.wide * (.35 + .65 * Math.sin(Math.min(1, u * 1.15 + .12) * Math.PI * .5)) * (.5 + .5 * life);
      for (const c of [0, 1]) { const z = (c * 2 - 1) * w * 2.2; P[(a + c) * 3] = q.p.x + side.x * z; P[(a + c) * 3 + 1] = q.p.y + side.y * z; P[(a + c) * 3 + 2] = q.p.z + side.z * z; Q[(a + c) * 4 + 2] = i < K.length ? life * life * (3 - 2 * life) : 0; } }
    this.m.updateVerticesData('position', P); this.m.updateVerticesData('q4', Q); }
}
