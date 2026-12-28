// SIGNAL RUSH FX (0.59). What you see when the hero holds the Rush, and what a Signal burst looks like.
// The Signal is kinetic force, not fire: it doesn't burn. Where it touches air it condenses into a faint glowing steam, so
// every layer is light, not flame. Colour: one blue-green (#6FF2DE) shifting to white at the hot core, nothing else.
//
// LAYERS, from the body outward (each one is its own system, so it can be tuned or switched off on its own):
//  1. CORE: a soft glowing steam shell round the torso. Puffs drift off it and rise, as warm air does off a body in cold weather.
//  2. FISTS AND FEET: tight white-blue sparks at the striking limbs, more when the power is on them. The power is WHERE the
//     body hits, so these follow the hands and feet (the clips' own bones), not a fixed point.
//  3. WAKE: steam kicked up behind him at a Rush, thickest at speed and at the feet. It is pushed back by his motion, so it
//     trails the way air does past a moving thing, and it expands as it cools (steam spreads: 0.6 m to 1.6 m over its life).
//  4. LANE: the ground streak he burns into the road under his feet. It is a thin hot core with a soft edge, not a scorch.
//  5. SHOCKWAVE: a ring that spreads outward over the ground when the Rush starts or a charged jump lands. It moves fast at
//     first and slows as it spreads (air drag), and it thins as it goes. Its strength sets its size.
//  6. ARCS: short crackles between the limbs at full charge, redrawn 25 times a second (the way lightning moves).
//  7. LOCKS: his hair takes the charge (style/toon.js, uniform 'charge').
//  8. SPEED LINES: the anime focus lines at the screen edge (CSS, no 3D cost).
//  9. IN THE AIR (0.86): the glide and the flight wear the same power, not wings. The lane becomes a ribbon of light behind his feet that faces
//     you, the wake is steam he drags along (it nearly keeps up with him, so it stays a short torn cone and never fills the lens), the arcs
//     crawl over his body, and a boost cracks a ring open across his path: once as he goes, once more as he reaches full speed.
// The whole thing is drawn after his pose and place are final (draw(), just before the camera), so nothing hangs behind him at 78 m/s.
// All of it costs nothing when he isn't rushing: the systems are stopped and the meshes are hidden.
// References: the steam and kinetic light of Dragon Ball's ki (no flame), the shockwave ring of Naruto's Rasengan and
// One Punch Man's impact frames, the smear and speed lines of TV anime (Korra's bending, Naruto's dashes), the ground
// streak as a cousin of the Flash's lightning trail. Shockwave timing: fast out, slow settle (the same ease as a dropped stone's ripple).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { jagged, strip, puffTexture, brushTexture, ARC_LIGHT } from '../style/brush.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CAPS } from '../style/caps.js';
import { Color4 } from '@babylonjs/core/Maths/math.color';

const S = Effect.ShadersStore;
// lane: uv.x = when this sample was laid (s), uv.y = across (-1..1). A hot core and a soft edge, fading with age.
// (0.86 near: it fades out just before the lens, so flying with the camera behind him never puts a bar of light across the screen)
S.rushStreakVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 viewProjection;varying vec2 q;varying float near;void main(){q=uv;gl_Position=viewProjection*vec4(position,1.);near=clamp((gl_Position.w-1.2)/2.4,0.,1.);}';
S.rushStreakFragmentShader = `precision highp float;varying vec2 q;varying float near;uniform float now,life,ice;uniform sampler2D brush;void main(){float age=(now-q.x)/life;if(age<0.||age>1.)discard;
 float x=abs(q.y),core=1.-smoothstep(.0,.18,x),edge=1.-smoothstep(.15,1.,x);float fl=.9+.1*sin(q.x*90.+now*26.);
 float f=pow(1.-age,2.);vec3 c=mix(vec3(.12,.78,.84),vec3(.92,1.,.98),core*(1.-age*.7));vec4 air=vec4(c*(core*1.1+edge*.32)*f*fl*near,0.);
 // the sheet he skates on: a pale slab with an edge the brush tore, streaks along it, and the two cuts his blades leave. It thaws from the sides in
 vec3 n=texture2D(brush,vec2(q.x*1.7,q.y*.33)).rgb,m=texture2D(brush,vec2(q.x*.45,q.y*.9+.3)).rgb;float w=(.97-.62*age*age)*(.66+.62*(n.r-.2)+.22*(n.b-.5)),on=1.-smoothstep(w-.07,w,x),rim=smoothstep(w-.24,w-.05,x)*on;
 float cut=1.-smoothstep(.012,.045,abs(x-.27+.03*(m.r-.5))),gl=smoothstep(.55,.72,m.g);vec3 s=mix(vec3(.20,.53,.62),vec3(.62,.86,.90),gl*.7+rim*.8);s=mix(s,vec3(.95,1.,1.),cut*(1.-age));
 float a=on*(.62+.25*rim+.3*cut)*(1.-smoothstep(.62,1.,age))*near;gl_FragColor=mix(air,vec4(s*a,a),ice);}`;
// arcs: uv.y across the strip, uv.x = brightness of that arc
S.rushArcVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 q;void main(){q=uv;gl_Position=worldViewProjection*vec4(position,1.);}';   // (0.86 the points are measured from his hips and the mesh rides on them: between two redraws the lightning stays ON him)
S.rushArcFragmentShader = 'precision highp float;varying vec2 q;void main(){' + ARC_LIGHT + '}';
// shockwave: a flat disc on the ground. q = -1..1 across the disc. t = 0..1 through its life, amp = strength.
S.rushShockVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 q;void main(){q=uv*2.-1.;gl_Position=worldViewProjection*vec4(position,1.);}';
S.rushShockFragmentShader = `precision highp float;varying vec2 q;uniform float t,amp;void main(){float r=length(q);if(r>1.)discard;
 float R=mix(.05,1.,1.-pow(1.-t,3.));float w=mix(.085,.018,t);
 float ring=1.-smoothstep(0.,w,abs(r-R));float halo=(1.-smoothstep(0.,w*3.5,abs(r-R)))*.3;
 float fade=pow(1.-t,1.6)*amp;vec3 c=mix(vec3(.12,.80,.86),vec3(.90,1.,.97),ring*ring);
 gl_FragColor=vec4(c*(ring+halo)*fade,1.);}`;

// Soft steam: a few seeded, blurred blobs, so each puff has a wispy edge and no two look the same.
function steamTex(scene, name, seed = 7) {
  const N = 128, t = new DynamicTexture(name, { width: N, height: N }, scene, false), g = t.getContext();
  g.clearRect(0, 0, N, N);
  let k = seed; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) {
    const x = N / 2 + (rnd() - .5) * N * .42, y = N / 2 + (rnd() - .5) * N * .42, r = N * (.13 + rnd() * .14);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(.5, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
  }
  g.globalCompositeOperation = 'destination-in';
  const e = g.createRadialGradient(N / 2, N / 2, N * .18, N / 2, N / 2, N / 2);
  e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(0, 0, N, N);
  g.globalCompositeOperation = 'source-over';
  t.hasAlpha = true; t.update(false); return t;
}
// A hot spark: a small white core in a cyan halo.
function sparkTex(scene, name) {
  const N = 64, t = new DynamicTexture(name, { width: N, height: N }, scene, false), g = t.getContext();
  g.clearRect(0, 0, N, N);
  const gr = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(230,255,250,.9)'); gr.addColorStop(.45, 'rgba(111,242,222,.35)'); gr.addColorStop(1, 'rgba(111,242,222,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N); t.hasAlpha = true; t.update(false); return t;
}

export const RUSH_COLOUR = '#6FF2DE';   // INK.signal: the same blue-green as the flash step's smear and the push
const C = (r, g, b, a) => new Color4(r, g, b, a);

export function makeRushFx(scene, ch, groundAt, tier = {}) {
  const phone = !!tier.phone;
  const mat = (n, vs, fs, u, samplers = []) => { const m = new ShaderMaterial(n, scene, { vertex: vs, fragment: fs }, { attributes: ['position', 'uv'], uniforms: u, samplers, needAlphaBlending: true });
    m.alphaMode = 1; m.backFaceCulling = false; m.disableDepthWrite = true; return m; };   // (additive light: it glows on anything, never darkens)
  const node = n => ch.nodes[n + '_' + ch.tag];

  // ---- 3. LANE: the ground streak
  const N = phone ? 72 : 120, LIFE = 1.6, WIDE = .55;
  const sp = new Float32Array(N * 2 * 3), su = new Float32Array(N * 2 * 2), idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < N * 2; i++) { su[i * 2] = -99; su[i * 2 + 1] = i % 2 ? 1 : -1; }
  const streak = new Mesh('rushStreak', scene), vd = new VertexData(); vd.positions = sp; vd.uvs = su; vd.indices = idx; vd.applyToMesh(streak, true);
  const sm = mat('rushStreak', 'rushStreak', 'rushStreak', ['viewProjection', 'now', 'life', 'ice'], ['brush']); streak.material = sm; sm.zOffset = -4; sm.alphaMode = 7; sm.setTexture('brush', brushTexture(scene)); let iceK = 1;   // (painted over the ground, not only added to it. In the air it is still a ribbon of light)
  streak.isPickable = false; streak.alwaysSelectAsActiveMesh = true; streak.alphaIndex = 28;
  const ring = []; let head = null, now = 0, broken = true, dirty = false;
  sm.onBindObservable.add(() => { const e = sm.getEffect(); if (e) { e.setFloat('now', now); e.setFloat('life', LIFE); e.setFloat('ice', iceK); } });

  // ---- 6. ARCS
  const K = phone ? 4 : 6, SEG = phone ? 9 : 17, ap = new Float32Array(K * SEG * 2 * 3), au = new Float32Array(K * SEG * 2 * 2), ai = [];
  for (let k = 0; k < K; k++) for (let s = 0; s < SEG - 1; s++) { const a = (k * SEG + s) * 2; ai.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < K * SEG * 2; i++) au[i * 2 + 1] = i % 2 ? 1 : -1;
  const arcs = new Mesh('rushArcs', scene), av = new VertexData(); av.positions = ap; av.uvs = au; av.indices = ai; av.applyToMesh(arcs, true);
  arcs.material = mat('rushArc', 'rushArc', 'rushArc', ['worldViewProjection', 'now']); arcs.isPickable = false; arcs.alwaysSelectAsActiveMesh = true; arcs.alphaIndex = 29; arcs.setEnabled(false);
  const LIMBS = ['Head', 'spine_03', 'pelvis', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'foot_l', 'foot_r', 'calf_l', 'calf_r'].map(node).filter(Boolean);
  const ENDS = ['Head', 'hand_l', 'hand_r', 'foot_l', 'foot_r'].map(node).filter(Boolean);
  let arcT = 0, arcOn = 0; const hip = new Vector3();

  // ---- 1, 2, 3: particle systems (steam core, fist/foot sparks, wake)
  const steam = steamTex(scene, 'rushSteam', 7), steam2 = steamTex(scene, 'rushSteam2', 91), spark = sparkTex(scene, 'rushSpark');
  const base = (name, cap, tex) => { const p = new ParticleSystem(name, phone ? Math.ceil(cap / 2) : cap, scene); p.particleTexture = tex;
    p.blendMode = ParticleSystem.BLENDMODE_ADD; p.emitRate = 0; p.updateSpeed = 1 / 60; p.isLocal = false; p.start(); return p; };
  const core = base('rushCore', 320, steam);
  core.emitter = node('spine_02') || node('pelvis') || node('spine_03'); core.createSphereEmitter(.38, 1);
  core.minLifeTime = .5; core.maxLifeTime = 1.0; core.minSize = .14; core.maxSize = .34; core.minEmitPower = .25; core.maxEmitPower = .7;
  core.minAngularSpeed = -.6; core.maxAngularSpeed = .6; core.gravity = new Vector3(0, .9, 0);
  core.addSizeGradient(0, .45); core.addSizeGradient(.6, .9); core.addSizeGradient(1, 1.3);
  core.addColorGradient(0, C(.6, 1, .95, .0)); core.addColorGradient(.15, C(.6, 1, .95, .34)); core.addColorGradient(.5, C(.43, .95, .87, .18));   // (0.65: a breath of it, not a cloud: he disappeared inside his own power)
  core.addColorGradient(1, C(.1, .55, .55, 0));

  const fists = ['hand_l', 'hand_r', 'foot_l', 'foot_r'].map(n => { const p = base('rushSpark_' + n, 90, spark); p.emitter = node(n);
    p.createSphereEmitter(.05, 1); p.minLifeTime = .14; p.maxLifeTime = .3; p.minSize = .06; p.maxSize = .14; p.minEmitPower = .6; p.maxEmitPower = 1.6;
    p.gravity = new Vector3(0, -1.2, 0); p.addColorGradient(0, C(1, 1, 1, 1)); p.addColorGradient(.4, C(.43, .95, .87, .8)); p.addColorGradient(1, C(.1, .5, .5, 0)); return p; });

  const wakeAnchor = new TransformNode('rushWake', scene);
  const wake = base('rushWake', phone ? 150 : 260, steam2); wake.emitter = wakeAnchor; wake.createBoxEmitter(new Vector3(0, .2, 0), new Vector3(0, .6, 0), new Vector3(-.4, 0, -.4), new Vector3(.4, .12, .4));
  wake.minLifeTime = .6; wake.maxLifeTime = 1.15; wake.minSize = .5; wake.maxSize = .9; wake.minEmitPower = .4; wake.maxEmitPower = 1.2; wake.gravity = new Vector3(0, .25, 0);
  wake.minAngularSpeed = -.8; wake.maxAngularSpeed = .8;
  wake.addSizeGradient(0, .6); wake.addSizeGradient(1, 1.7);
  wake.addColorGradient(0, C(.6, 1, .95, 0)); wake.addColorGradient(.2, C(.6, 1, .95, .42)); wake.addColorGradient(1, C(.12, .5, .5, 0));

  // ---- 5. SHOCKWAVE: a ring on the ground
  const disc = CreatePlane('rushShock', { size: 2 }, scene); disc.rotation.x = Math.PI / 2; disc.isPickable = false; disc.setEnabled(false);
  disc.material = mat('rushShock', 'rushShock', 'rushShock', ['worldViewProjection', 't', 'amp']); disc.material.zOffset = -6; disc.alphaIndex = 30;
  let shockT = -1, shockAmp = 1, shockLife = .6;
  // 0.86 the same ring standing in the air, across his path
  const boom = CreatePlane('rushBoom', { size: 2 }, scene); boom.isPickable = false; boom.setEnabled(false); boom.alphaIndex = 30;
  boom.material = mat('rushBoom', 'rushShock', 'rushShock', ['worldViewProjection', 't', 'amp']); let boomT = -1, boomAmp = 1, boomLife = .5;
  // one-off puffs of steam, out from a point, for a burst
  const burstAt = (p, n, s) => { wake.emitter = wakeAnchor; wakeAnchor.position.copyFrom(p); wake.manualEmitCount = Math.round(n * (phone ? .6 : 1) * (.6 + .4 * s)); };

  // ---- 8. speed lines (screen edge)
  const lines = document.createElement('div');
  lines.style.cssText = 'position:fixed;inset:-10%;pointer-events:none;z-index:2;opacity:0;transition:opacity .18s;' +
    'background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(225,245,255,.55) 0deg .35deg,transparent .35deg 4.2deg);' +
    '-webkit-mask:radial-gradient(ellipse 62% 58% at 50% 50%,transparent 58%,#000 100%);mask:radial-gradient(ellipse 62% 58% at 50% 50%,transparent 58%,#000 100%)';
  document.body.appendChild(lines);
  let lineRot = 0;

  function writeStreak() {
    const off = ring.length - N;
    for (let i = 0; i < N; i++) {
      const s = ring[off + i], a = i * 2, W = WIDE * (iceK > .5 ? Math.min(1, .45 + (N - 1 - i) * .2) : .6);   // (its front runs out to a point)
      if (!s) { const f = ring[Math.max(0, off)] || { x: 0, y: -50, z: 0 };   // (no sample yet: fold the strip onto its oldest point)
        for (const v of [a, a + 1]) { sp[v * 3] = f.x; sp[v * 3 + 1] = f.y; sp[v * 3 + 2] = f.z; su[v * 2] = -99; } continue; }
      sp[a * 3] = s.x + s.nx * W; sp[a * 3 + 1] = s.y + s.ny * W; sp[a * 3 + 2] = s.z + s.nz * W;
      sp[a * 3 + 3] = s.x - s.nx * W; sp[a * 3 + 4] = s.y - s.ny * W; sp[a * 3 + 5] = s.z - s.nz * W;
      su[a * 2] = su[a * 2 + 2] = s.t;
    }
    streak.updateVerticesData('position', sp); streak.updateVerticesData('uv', su);
  }
  function jag(a, b, k, bright, cam) {   // one bolt from a to b (style/brush.js: big bends with small ones on them, a point at each end)
    const len = Vector3.Distance(a, b); if (len < 1e-3) return; jagged(a, b, SEG, len * .34); strip(ap, k * SEG, SEG, bright > .8 ? .11 : .075, cam.globalPosition, hip);
    for (let s = 0; s < SEG; s++) { const v = (k * SEG + s) * 2; au[v * 2] = au[v * 2 + 2] = bright; } }
  // how the wake steam behaves on the ground, and dragged along through the air
  let wakeAir = null; const wakeMode = air => { if (air === wakeAir) return; wakeAir = air;
    wake.minLifeTime = air ? .16 : .6; wake.maxLifeTime = air ? .30 : 1.15; wake.minSize = air ? .30 : .5; wake.maxSize = air ? .62 : .9; wake.minEmitPower = air ? 1 : .4; wake.maxEmitPower = air ? 1 : 1.2; wake.gravity.y = air ? 0 : .25; };
  const n3 = new Vector3(), back3 = new Vector3();
  return {
    // k: how much he is rushing (0..1, eased). ground: feet on the ground. dt: seconds. vx, vz: velocity (the wake trails it).
    // aura: the shared Signal charge (player.js P.signal: Rush, flash step, charged jump, push).
    // air (0.86): { vy, glide } when he is flying or gliding: the lane and the wake then follow him through the air.
    update(dt, k, ground, pos, vx, vz, aura = k, air = null) {
      const A = Math.max(k, aura || 0);
      now += dt; const vy = air ? air.vy : 0;
      if (A > .02 || arcOn > .02) for (const n of ENDS) ch.limbs?.refresh(n);   // (this frame's body, not the last one's)
      // 3 LANE: lay a sample every 22 cm while he rushes on the ground, or (0.86) goes hard through the air
      iceK += ((air ? 0 : 1) - iceK) * (1 - Math.exp(-dt / .12));
      if (k > .35 && (ground || air)) {
        const fl = node('foot_l')?.getAbsolutePosition(), fr = node('foot_r')?.getAbsolutePosition();
        const x = fl && fr ? (fl.x + fr.x) / 2 : pos.x, z = fl && fr ? (fl.z + fr.z) / 2 : pos.z, sp2 = Math.hypot(vx, vz) || 1, ya = air ? (fl && fr ? (fl.y + fr.y) / 2 : pos.y) : 0;
        if (!head || broken || Math.hypot(x - head.x, air ? ya - head.y : 0, z - head.z) > .22) {
          const ah = air ? 0 : .75, s = { x: x + vx / sp2 * ah, z: z + vz / sp2 * ah, y: groundAt(x + vx / sp2 * ah, z + vz / sp2 * ah) + .035,   /* (the sheet grows out a step ahead of him) */ nx: vz / sp2, ny: 0, nz: -vx / sp2, t: now };
          if (air) { const c = scene.activeCamera.globalPosition, l = Math.hypot(vx, vy, vz) || 1; n3.set(vx / l, vy / l, vz / l); back3.set(c.x - x, c.y - ya, c.z - z); Vector3.CrossToRef(n3, back3, n3);   // (a ribbon that faces the camera)
            const m = n3.length() || 1; s.y = ya; s.nx = n3.x / m * .55; s.ny = n3.y / m * .55; s.nz = n3.z / m * .55; }
          if (broken && ring.length) ring.push({ ...ring[ring.length - 1], t: -99 }, { ...s, t: -99 });
          ring.push(s); head = s; broken = false; dirty = true; if (ring.length > N + 4) ring.splice(0, ring.length - N - 4); }
      } else broken = true;
      const live = ring.length && now - (head?.t ?? -99) < LIFE;
      streak.setEnabled(!!live); if (live && dirty) { writeStreak(); dirty = false; }

      // 1 CORE: the steam shell round the torso, thicker with the charge
      core.emitRate = (phone ? .5 : 1) * A * (16 + 50 * k);   // (0.65 the thick steam belongs to the Rush, where he outruns it; standing still only wisps)
      if (A > .05 && !core.isStarted()) core.start();
      if (A <= .02 && core.emitRate === 0) core.stop();
      // 2 FISTS AND FEET: sparks, on the striking limbs, more at full power
      for (const p of fists) p.emitRate = (phone ? 6 : 12) * A * A;

      // 3 WAKE: steam behind him, at the feet, when he rushes on the ground
      if (air && k > .12) { wakeMode(true); const l = Math.hypot(vx, vy, vz), fl = node('foot_l')?.getAbsolutePosition(), fr = node('foot_r')?.getAbsolutePosition();
        if (fl && fr) wakeAnchor.position.copyFrom(fl).addInPlace(fr).scaleInPlace(.5); else wakeAnchor.position.copyFrom(pos);
        const u = Math.min(1, 20 / Math.max(l, 1)), a = 1 - u * .95, b = 1 - u * .45, w = 1.2 + 1.6 * k;   // (it falls behind him at 9-19 m/s, whatever his own speed)
        wake.direction1.set(vx * a - w, vy * a - w, vz * a - w); wake.direction2.set(vx * b + w, vy * b + w, vz * b + w);
        wake.emitRate = (phone ? 46 : 110) * Math.min(1, k) * Math.min(1, l / 14) * (CAPS.shed ? .5 : 1); if (!wake.isStarted()) wake.start();
      } else if (k > .2 && ground) { wakeMode(false);
        const fl = node('foot_l')?.getAbsolutePosition(), fr = node('foot_r')?.getAbsolutePosition();
        if (fl && fr) wakeAnchor.position.copyFrom(fl.add(fr).scaleInPlace(.5)); else wakeAnchor.position.copyFrom(pos);
        const sp3 = Math.hypot(vx, vz), back = sp3 > .1 ? -1 / sp3 : 0;
        wake.direction1.set(vx * back * 1.2 - .2, .15, vz * back * 1.2 - .2); wake.direction2.set(vx * back * 2.4 + .2, .9, vz * back * 2.4 + .2);
        wake.emitRate = (phone ? 40 : 90) * Math.min(1, k) * Math.min(1, sp3 / 8);
        if (!wake.isStarted()) wake.start();
      } else wake.emitRate = 0;

      // 5 SHOCKWAVE: spreads over ~0.6 s
      if (shockT >= 0) { shockT += dt; const t = shockT / shockLife;
        if (t >= 1) { shockT = -1; disc.setEnabled(false); }
        else { disc.material.setFloat('t', t); disc.material.setFloat('amp', shockAmp); } }

      if (boomT >= 0) { boomT += dt / boomLife; if (boomT >= 1) { boomT = -1; boom.setEnabled(false); } else { boom.material.setFloat('t', boomT); boom.material.setFloat('amp', boomAmp); } }

      // 6 ARCS: on while rushing, and a short crackle after (the charge bleeding off)
      arcOn = A > .3 ? Math.max(arcOn * (A < arcOn ? Math.exp(-dt * 3) : 1), A) : Math.max(0, arcOn - dt * 2.2);
      arcs.setEnabled(arcOn > .02 && LIMBS.length > 3);
      if (arcs.isEnabled()) hip.copyFrom((node('pelvis') ?? node('spine_03')).getAbsolutePosition()), arcs.position.copyFrom(hip);
      if (arcs.isEnabled() && (arcT -= dt) <= 0) {
        arcT = .04; const cam = scene.activeCamera;
        for (let i = 0; i < K; i++) {
          const live2 = Math.random() < .35 + .6 * arcOn, toGround = i < 2 && ground;
          if (!live2) { for (let s = 0; s < SEG * 2; s++) au[((i * SEG) * 2 + s) * 2] = 0; continue; }
          const a = LIMBS[(Math.random() * LIMBS.length) | 0].getAbsolutePosition();
          let b;
          if (toGround) { const g = (i ? node('foot_r') : node('foot_l'))?.getAbsolutePosition() ?? pos; const r = .4 + Math.random() * .7, an = Math.random() * 6.283; b = new Vector3(g.x + Math.cos(an) * r, 0, g.z + Math.sin(an) * r); b.y = groundAt(b.x, b.z); }
          else b = LIMBS[(Math.random() * LIMBS.length) | 0].getAbsolutePosition();
          if (Vector3.Distance(a, b) < .25) b = a.add(new Vector3(Math.random() - .5, Math.random() - .3, Math.random() - .5).scale(.7));
          jag(a, b, i, (.55 + Math.random() * .45) * arcOn, cam);
        }
        arcs.updateVerticesData('position', ap); arcs.updateVerticesData('uv', au);
      }
      // 7 LOCKS
      const w = ch.outfit?.worn; if (w) { w.charge = (w.charge ?? 0) + (Math.min(1, A * 1.15) - (w.charge ?? 0)) * (1 - Math.exp(-dt / (A > (w.charge ?? 0) ? .12 : .9))); w.chargeT = now; }
      // 8 SPEED LINES
      lineRot = (lineRot + dt * 23) % 360; lines.style.opacity = (Math.max(0, k - .2) * .55).toFixed(3);
      if (k > .2) lines.style.transform = `rotate(${(Math.random() * 4).toFixed(2)}deg)`;
    },
    // a moment of power: a shockwave ring on the ground at p (strength s, 0..1), a steam burst, and the arcs at full for a beat.
    // Called at the Rush start (s ~ .6) and when a charged jump lands (s = how charged it was).
    crackle(t = .35, p = null, s = .6) {
      arcOn = Math.max(arcOn, 1);
      const at = p ?? (node('pelvis')?.getAbsolutePosition() ?? Vector3.Zero());
      const gy = groundAt(at.x, at.z) + .04;
      disc.position.set(at.x, gy, at.z); disc.scaling.setAll(3.2 + 3.2 * Math.min(1, s)); disc.setEnabled(true);
      shockT = 0; shockAmp = .55 + .45 * Math.min(1, s); shockLife = .5 + .25 * Math.min(1, s);
      burstAt(new Vector3(at.x, gy + .1, at.z), 36 + 60 * s, s);
    },
    // 0.86 a crack in the air across his path (p = where, d = which way he goes, s = how hard)
    crack(p, d, s = 1) { arcOn = Math.max(arcOn, 1); boom.position.copyFrom(p); boom.lookAt(p.add(d)); boom.scaling.setAll(3.5 + 4 * s); boom.setEnabled(true); boomT = 0; boomAmp = .5 + .5 * s; boomLife = .4 + .2 * s; },
    dispose() {
      boom.dispose(); streak.dispose(); arcs.dispose(); disc.dispose(); lines.remove();
      for (const p of [core, wake, ...fists]) p.dispose();
      wakeAnchor.dispose(); steam.dispose(); steam2.dispose(); spark.dispose();
    },
  };
}
