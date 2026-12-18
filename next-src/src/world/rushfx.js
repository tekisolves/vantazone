// SIGNAL RUSH FX (0.46): what you see while the hero holds the dash.
//  - THE STREAK: a ribbon of signal blue burnt into the ground under his feet. It follows every curve he carves, hugs hills,
//    breaks where he leaves the ground, and cools from white-blue to nothing in 1.6 s. One mesh, 2 points a sample.
//  - ARCS: small lightning that jumps between his limbs and from his feet to the ground. Re-drawn 25 times a second
//    (lightning never moves smoothly: it is there, then somewhere else). Camera-facing strips, one mesh.
//  - HIS LOCKS take the charge: they fade to signal blue, brightest at the tips (style/toon.js, uniform 'charge').
//  - SPEED LINES: a ring of thin lines at the edge of the screen (CSS, no 3D cost), the anime "focus lines".
// All of it costs nothing when he isn't rushing: the meshes are hidden and the lines have opacity 0.
// References: smear frames and speed lines in TV anime (The Legend of Korra's bending, Naruto's dashes); the ground
// streak is a cousin of the Flash's lightning trail. Colours: INK.signal (#6FF2DE), the blue of his flash step and his push, not his red.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const S = Effect.ShadersStore;
// streak: uv.x = when this sample was laid (s), uv.y = across (-1..1). Core line + soft glow, fading with age, flickering a little.
S.rushStreakVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 q;void main(){q=uv;gl_Position=viewProjection*vec4(position,1.);}';
S.rushStreakFragmentShader = `precision highp float;varying vec2 q;uniform float now,life;void main(){float age=(now-q.x)/life;if(age<0.||age>1.)discard;
 float x=abs(q.y),core=1.-smoothstep(.0,.22,x),glow=1.-smoothstep(.1,1.,x);float fl=.85+.15*sin(q.x*140.+now*40.);
 float f=pow(1.-age,1.6);vec3 c=mix(vec3(.12,.80,.86),vec3(.88,1.,.97),core*(1.-age));gl_FragColor=vec4(c*(core*1.4+glow*.55)*f*fl,1.);}`;
// arcs: uv.y across the strip, uv.x = brightness of that arc
S.rushArcVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 q;void main(){q=uv;gl_Position=viewProjection*vec4(position,1.);}';
S.rushArcFragmentShader = 'precision highp float;varying vec2 q;void main(){float x=abs(q.y),core=1.-smoothstep(0.,.35,x),glow=1.-x;vec3 c=mix(vec3(.30,.95,.88),vec3(1.),core);gl_FragColor=vec4(c*(core*1.3+glow*.45)*q.x,1.);}';

export const RUSH_COLOUR = '#6FF2DE';   // INK.signal: the same blue-green as the flash step's smear and the push
export function makeRushFx(scene, ch, groundAt, tier = {}) {
  const phone = !!tier.phone;
  const mat = (n) => { const m = new ShaderMaterial(n, scene, { vertex: n, fragment: n }, { attributes: ['position', 'uv'], uniforms: ['viewProjection', 'now', 'life'], needAlphaBlending: true });
    m.alphaMode = 1; m.backFaceCulling = false; m.disableDepthWrite = true; return m; };   // (additive light: it glows on anything, never darkens)
  // ---- the streak
  const N = phone ? 72 : 120, LIFE = 1.6, W = .32;
  const sp = new Float32Array(N * 2 * 3), su = new Float32Array(N * 2 * 2), idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < N * 2; i++) { su[i * 2] = -99; su[i * 2 + 1] = i % 2 ? 1 : -1; }
  const streak = new Mesh('rushStreak', scene), vd = new VertexData(); vd.positions = sp; vd.uvs = su; vd.indices = idx; vd.applyToMesh(streak, true);
  const sm = mat('rushStreak'); streak.material = sm; sm.zOffset = -4; streak.isPickable = false; streak.alwaysSelectAsActiveMesh = true; streak.alphaIndex = 28;
  // samples live in a ring; each frame they are written out oldest -> newest, so the strip is always in order
  const ring = []; let head = null, now = 0, broken = true, dirty = false;
  sm.onBindObservable.add(() => { const e = sm.getEffect(); if (e) { e.setFloat('now', now); e.setFloat('life', LIFE); } });
  // ---- the arcs
  const K = phone ? 4 : 7, SEG = 6, ap = new Float32Array(K * SEG * 2 * 3), au = new Float32Array(K * SEG * 2 * 2), ai = [];
  for (let k = 0; k < K; k++) for (let s = 0; s < SEG - 1; s++) { const a = (k * SEG + s) * 2; ai.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < K * SEG * 2; i++) au[i * 2 + 1] = i % 2 ? 1 : -1;
  const arcs = new Mesh('rushArcs', scene), av = new VertexData(); av.positions = ap; av.uvs = au; av.indices = ai; av.applyToMesh(arcs, true);
  arcs.material = mat('rushArc'); arcs.isPickable = false; arcs.alwaysSelectAsActiveMesh = true; arcs.alphaIndex = 29; arcs.setEnabled(false);
  const node = n => ch.nodes[n + '_' + ch.tag];
  const LIMBS = ['Head', 'spine_03', 'pelvis', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'foot_l', 'foot_r', 'calf_l', 'calf_r'].map(node).filter(Boolean);
  let arcT = 0, arcOn = 0;
  // ---- speed lines (screen edge)
  const lines = document.createElement('div');
  lines.style.cssText = 'position:fixed;inset:-10%;pointer-events:none;z-index:2;opacity:0;transition:opacity .18s;' +
    'background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(225,245,255,.55) 0deg .35deg,transparent .35deg 4.2deg);' +
    '-webkit-mask:radial-gradient(ellipse 62% 58% at 50% 50%,transparent 58%,#000 100%);mask:radial-gradient(ellipse 62% 58% at 50% 50%,transparent 58%,#000 100%)';
  document.body.appendChild(lines);
  let lineRot = 0;

  function writeStreak() {
    const off = ring.length - N;
    for (let i = 0; i < N; i++) {
      const s = ring[off + i], a = i * 2;
      if (!s) { const f = ring[Math.max(0, off)] || { x: 0, y: -50, z: 0 };   // (no sample yet: fold the strip onto its oldest point, so no triangle stretches off to nowhere)
        for (const v of [a, a + 1]) { sp[v * 3] = f.x; sp[v * 3 + 1] = f.y; sp[v * 3 + 2] = f.z; su[v * 2] = -99; } continue; }
      sp[a * 3] = s.x + s.nx * W; sp[a * 3 + 1] = s.y; sp[a * 3 + 2] = s.z + s.nz * W;
      sp[a * 3 + 3] = s.x - s.nx * W; sp[a * 3 + 4] = s.y; sp[a * 3 + 5] = s.z - s.nz * W;
      su[a * 2] = su[a * 2 + 2] = s.t;
    }
    streak.updateVerticesData('position', sp); streak.updateVerticesData('uv', su);
  }
  function jag(a, b, k, bright, cam) {   // one bolt from a to b: SEG points, kinked sideways, a strip facing the camera
    const d = b.subtract(a), len = d.length(); if (len < 1e-3) return;
    const side = Vector3.Cross(d, cam.globalPosition.subtract(a)).normalize(), up = Vector3.Cross(side, d).normalize();
    for (let s = 0; s < SEG; s++) {
      const t = s / (SEG - 1), mid = s > 0 && s < SEG - 1 ? 1 : 0, amp = len * .22 * mid;
      const p = a.add(d.scale(t)).addInPlace(side.scale((Math.random() - .5) * amp)).addInPlace(up.scale((Math.random() - .5) * amp));
      const w = (.012 + .02 * (1 - Math.abs(t - .5) * 2)) * (bright > .8 ? 1.4 : 1), v = (k * SEG + s) * 2;
      ap[v * 3] = p.x + side.x * w; ap[v * 3 + 1] = p.y + side.y * w; ap[v * 3 + 2] = p.z + side.z * w;
      ap[v * 3 + 3] = p.x - side.x * w; ap[v * 3 + 4] = p.y - side.y * w; ap[v * 3 + 5] = p.z - side.z * w;
      au[v * 2] = au[v * 2 + 2] = bright;
    }
  }
  return {
    // k: how much he is rushing (0..1, eased). ground: feet on the ground. dt: seconds. vel: his velocity (for the streak's direction)
    // aura (0.52): the shared Signal charge (player.js P.signal: Rush, flash step, charged jump, push). Arcs and locks follow it; the streak
    // and speed lines stay the Rush's own
    update(dt, k, ground, pos, vx, vz, aura = k) {
      const A = Math.max(k, aura || 0);
      now += dt;
      // the streak: lay a sample every 22 cm while he rushes on the ground
      if (k > .35 && ground) {
        const fl = node('foot_l')?.getAbsolutePosition(), fr = node('foot_r')?.getAbsolutePosition();
        const x = fl && fr ? (fl.x + fr.x) / 2 : pos.x, z = fl && fr ? (fl.z + fr.z) / 2 : pos.z, sp2 = Math.hypot(vx, vz) || 1;
        if (!head || broken || Math.hypot(x - head.x, z - head.z) > .22) {
          const s = { x, z, y: groundAt(x, z) + .035, nx: vz / sp2, nz: -vx / sp2, t: now };
          if (broken && ring.length) ring.push({ ...ring[ring.length - 1], t: -99 }, { ...s, t: -99 });   // (a break: two dark samples between strokes)
          ring.push(s); head = s; broken = false; dirty = true; if (ring.length > N + 4) ring.splice(0, ring.length - N - 4); }
      } else broken = true;
      const live = ring.length && now - (head?.t ?? -99) < LIFE;
      streak.setEnabled(!!live); if (live && dirty) { writeStreak(); dirty = false; }
      // arcs: on while rushing, and a short crackle after (the charge bleeding off)
      arcOn = A > .3 ? Math.max(arcOn * (A < arcOn ? Math.exp(-dt * 3) : 1), A) : Math.max(0, arcOn - dt * 2.2);   // (0.52: follows the charge down too, not only up)
      arcs.setEnabled(arcOn > .02 && LIMBS.length > 3);
      if (arcs.isEnabled() && (arcT -= dt) <= 0) {
        arcT = .04; const cam = scene.activeCamera;
        for (let i = 0; i < K; i++) {
          const live2 = Math.random() < .35 + .6 * arcOn, toGround = i < 2 && ground;
          if (!live2) { for (let s = 0; s < SEG * 2; s++) au[((i * SEG) * 2 + s) * 2] = 0; continue; }
          const a = LIMBS[(Math.random() * LIMBS.length) | 0].getAbsolutePosition();
          let b;
          if (toGround) { const g = (i ? node('foot_r') : node('foot_l'))?.getAbsolutePosition() ?? pos; const r = .4 + Math.random() * .7, an = Math.random() * 6.283; b = new Vector3(g.x + Math.cos(an) * r, 0, g.z + Math.sin(an) * r); b.y = groundAt(b.x, b.z) + .02; jag(g, b, i, .9 * arcOn, cam); continue; }
          b = LIMBS[(Math.random() * LIMBS.length) | 0].getAbsolutePosition();
          if (Vector3.Distance(a, b) < .25) b = a.add(new Vector3(Math.random() - .5, Math.random() - .3, Math.random() - .5).scale(.7));
          jag(a, b, i, (.55 + Math.random() * .45) * arcOn, cam);
        }
        arcs.updateVerticesData('position', ap); arcs.updateVerticesData('uv', au);
      }
      // his locks
      const w = ch.outfit?.worn; if (w) { w.charge = (w.charge ?? 0) + (Math.min(1, A * 1.15) - (w.charge ?? 0)) * (1 - Math.exp(-dt / (A > (w.charge ?? 0) ? .12 : .9))); w.chargeT = now; }
      // speed lines
      lineRot = (lineRot + dt * 23) % 360; lines.style.opacity = (Math.max(0, k - .2) * .55).toFixed(3);
      if (k > .2) lines.style.transform = `rotate(${(Math.random() * 4).toFixed(2)}deg)`;
    },
    // a burst for a one-off moment (rush start, rush pulse): arcs at full for a beat
    crackle(t = .35) { arcOn = Math.max(arcOn, 1); },
    dispose() { streak.dispose(); arcs.dispose(); lines.remove(); },
  };
}
