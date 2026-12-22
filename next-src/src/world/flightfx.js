// VANTA WINGS (0.85): what holds him up. Not a glider and not fire: INK. The Vanta comes out of his own shoulder blades as a few long
// brush strokes, black at the heart, a violet bloom at the ragged edge and one thin Signal line where the light is caught in it.
//   glide     the strokes fan open into two torn wings, and cup the air when he pulls up
//   hover     they hang half folded and breathe
//   flight    they fold back; in a boost they stream off him as one long torn cloak
//   hands, feet: the same ink trails off them, so a turn is WRITTEN in the air behind him (his language is written too: LANGUAGE.md)
// THE LOOK: drawn, not simulated. The ragged edge is redrawn 12 times a second ("on twos", as in hand-drawn anime and Spider-Verse) while
// his body moves at full rate, so it reads as a drawing that is alive.
// SCALES WITH STYLE: one mesh, one draw call, one shader for everything, a few hundred points moved by hand. A phone draws fewer, broader
// strokes (a quicker sketch of the same wing, not a blurrier one); when the quality director sheds load (style/caps.js) the feet go first.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CAPS } from '../style/caps.js';

const S = Effect.ShadersStore;
// uv: x = along the stroke 0 (his body) .. 1 (the tip), y = across -1..1. ink: x = its own seed, y = how solid
S.vantaInkVertexShader = 'precision highp float;attribute vec3 position;attribute vec2 uv;attribute vec2 ink;uniform mat4 viewProjection;varying vec2 q;varying vec2 k;void main(){q=uv;k=ink;gl_Position=viewProjection*vec4(position,1.);}';
S.vantaInkFragmentShader = `precision highp float;varying vec2 q;varying vec2 k;uniform float t12,power;
float h(float n){return fract(sin(n)*437.5);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){float s=k.x*17.,x=abs(q.y),a=q.x;
 float rag=n1(a*9.+s+t12)*.55+n1(a*23.+s*2.-t12*1.7)*.45;                      // the torn edge, more torn toward the tip
 float edge=1.-(.12+.62*a)*rag;float body=1.-smoothstep(edge-.10,edge,x);
 float dry=smoothstep(.35,1.,a)*step(.52,n1((q.y+1.)*7.+s)*.6+n1(a*14.+s-t12)*.4);   // a brush running dry: streaks open up in it
 float f=body*(1.-dry*.85)*k.y*(1.-smoothstep(.82,1.,a));if(f<.02)discard;
 float rim=smoothstep(edge-.42,edge-.05,x);
 vec3 c=mix(vec3(.030,.024,.050),vec3(.23,.13,.42),rim*.85);                     // violet-black to a violet bloom
 float line=(1.-smoothstep(.03,.13+.05*power,abs(q.y+.18*sin(a*5.+s))))*(1.-a)*(.35+.65*n1(a*5.-t12*2.+s));   // the one line of Signal in it
 c+=vec3(.36,.95,.87)*line*(.22+.75*power);
 gl_FragColor=vec4(c,f*(.93-.25*rim));}`;

export function makeFlightFx(scene, ch, tier = {}) {
  const lite = tier.phone || tier.name === 'LOW', W = lite ? 4 : 6, WS = lite ? 6 : 9, TR = 4, TS = lite ? 11 : 20, node = n => ch.nodes[n + '_' + ch.tag];
  const strokes = []; let n = 0; const idx = [];
  const add = (seg, o) => { const s = { ...o, seg, o: n }; for (let i = 0; i < seg - 1; i++) { const a = n + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } n += seg * 2; strokes.push(s); return s; };
  for (const sd of [-1, 1]) for (let i = 0; i < W; i++) add(WS, { wing: true, sd, i, u: i / (W - 1), tip: new Vector3(), tv: new Vector3() });
  for (const b of ['hand_l', 'hand_r', 'foot_l', 'foot_r']) add(TS, { b, pts: [], foot: b.startsWith('foot') });
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), ink = new Float32Array(n * 2);
  strokes.forEach((s, j) => { for (let i = 0; i < s.seg; i++) for (const e of [0, 1]) { const v = s.o + i * 2 + e; uv[v * 2] = i / (s.seg - 1); uv[v * 2 + 1] = e ? 1 : -1; ink[v * 2] = (j * .618) % 1; } });
  const mesh = new Mesh('vantaInk', scene), vd = new VertexData(); vd.positions = pos; vd.uvs = uv; vd.indices = idx; vd.applyToMesh(mesh, true); mesh.setVerticesData('ink', ink, true, 2);
  const mat = new ShaderMaterial('vantaInk', scene, { vertex: 'vantaInk', fragment: 'vantaInk' }, { attributes: ['position', 'uv', 'ink'], uniforms: ['viewProjection', 't12', 'power'], needAlphaBlending: true });
  mat.backFaceCulling = false; mat.disableDepthWrite = true; mesh.material = mat; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.alphaIndex = 27; mesh.setEnabled(false);
  // the crack of a boost: the same shockwave ring the Rush uses, standing in the air across his path
  const ring = CreatePlane('vantaRing', { size: 2 }, scene), rm = new ShaderMaterial('vantaRing', scene, { vertex: 'rushShock', fragment: 'rushShock' }, { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 't', 'amp'], needAlphaBlending: true });
  rm.alphaMode = 1; rm.backFaceCulling = false; rm.disableDepthWrite = true; ring.material = rm; ring.isPickable = false; ring.alphaIndex = 30; ring.setEnabled(false); let ringT = -1;
  const up = new Vector3(), R = new Vector3(), front = new Vector3(), root = new Vector3(), dir = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), seg = new Vector3(), side = new Vector3(), cam = new Vector3(), v = new Vector3(), tmp = new Vector3();
  let k = 0, kv = 0, open = 0, ov = 0, T = 0, acc = 0, live = 0;
  const strip = (s, i, p, d, w, solid) => { Vector3.CrossToRef(d, tmp.copyFrom(cam).subtractInPlace(p), side); const l = side.length() || 1; side.scaleInPlace(w / l); const near = (tmp.length() - 1.3) / 2.6; solid *= near < 0 ? 0 : near > 1 ? 1 : near;   // (never a bar of ink across the lens)
    const q = s.o + i * 2;
    pos[q * 3] = p.x - side.x; pos[q * 3 + 1] = p.y - side.y; pos[q * 3 + 2] = p.z - side.z; pos[q * 3 + 3] = p.x + side.x; pos[q * 3 + 4] = p.y + side.y; pos[q * 3 + 5] = p.z + side.z; ink[q * 2 + 1] = ink[q * 2 + 3] = solid; };
  const spring = (x, vel, goal, w, z, dt) => { vel += ((goal - x) * w * w - vel * 2 * z * w) * dt; return [x + vel * dt, vel]; };
  return {
    mesh, strokes,
    burst(p, d) { ring.position.copyFrom(p); ring.lookAt(p.add(d)); ring.setEnabled(true); ringT = 0; },
    // F = game/flight.js (what he is doing), P = the player; run after his pose is final
    update(dt, F, P) {
      T += dt; if (ringT >= 0) { ringT += dt / .55; if (ringT >= 1) { ringT = -1; ring.setEnabled(false); } else { rm.setFloat('t', ringT); rm.setFloat('amp', .9); ring.scaling.setAll(6.5); } }
      const n0 = Math.max(1, Math.ceil(dt / .017)); for (let i = 0; i < n0; i++) { [k, kv] = spring(k, kv, F.on ? 1 : 0, F.on ? 11 : 13, F.on ? .72 : 1, dt / n0); [open, ov] = spring(open, ov, F.spread, 10, .6, dt / n0); }   // (they unfold with a snap and settle)
      live = F.on ? .7 : live - dt; if (live <= 0) { if (mesh.isEnabled()) { mesh.setEnabled(false); k = kv = 0; for (const s of strokes) { if (s.pts) s.pts.length = 0; s.set = false; } } return; }
      mesh.setEnabled(true); cam.copyFrom(scene.activeCamera.globalPosition); const fp = P.fps?.k ?? 0, K = Math.max(0, k);
      const chest = node('spine_03').getAbsolutePosition(), pel = node('pelvis').getAbsolutePosition(); chest.subtractToRef(pel, up); up.normalize();
      ch.root.getDirectionToRef(Vector3.RightReadOnly, R); R.normalize(); Vector3.CrossToRef(R, up, front); front.normalize(); Vector3.CrossToRef(up, front, R); R.normalize();
      v.set(P.vx, P.vy, P.vz); const sp = v.length(), fast = Math.min(1, sp / 60), o = Math.max(0, open), beat = Math.sin(T * 2.1) * (1 - fast);
      for (const s of strokes) if (s.wing) {
        // where this feather points: fanned out from the shoulder when open, back along him when folded
        const an = -.30 + s.u * (1.55 - .25 * F.dive) + .05 * beat, fold = 1.16 + .30 * s.u, A = fold + (an - fold) * o, back = .30 - .10 * o + .10 * beat + .3 * F.brake;
        dir.copyFrom(R).scaleInPlace(s.sd * Math.cos(A)).addInPlace(tmp.copyFrom(up).scaleInPlace(-Math.sin(A))).addInPlace(tmp.copyFrom(front).scaleInPlace(-back)).normalize();
        const len = K * ((1.62 - .7 * s.u) * o + (.8 + .3 * s.u + 1.0 * F.boostK + .45 * fast) * (1 - o)) * (1 + .06 * Math.sin(T * 1.7 + s.i * 1.9 + s.sd));
        root.copyFrom(chest).addInPlace(tmp.copyFrom(R).scaleInPlace(s.sd * (.075 + .02 * s.u))).addInPlace(tmp.copyFrom(front).scaleInPlace(-.115)).addInPlace(tmp.copyFrom(up).scaleInPlace(.10 - .14 * s.u));
        // the tip trails: a spring in his own frame (so speed itself never stretches it), pushed back by the air and by his turns
        const air = (.10 + .34 * (1 - o)) * Math.min(1, sp / 30) * len; b.copyFrom(dir).scaleInPlace(len); if (sp > .5) b.addInPlace(tmp.copyFrom(v).scaleInPlace(-air / sp)); b.addInPlace(tmp.copyFrom(R).scaleInPlace(-F.turn * .10 * len));
        const fl = (.03 + .05 * fast) * len; b.x += Math.sin(T * 7 + s.i * 2.1) * fl; b.y += Math.sin(T * 8.3 + s.i * 1.3 + s.sd) * fl;
        if (!s.set) { s.tip.copyFrom(b); s.tv.setAll(0); s.set = true; }
        const w0 = 13 - 4 * s.u, h = Math.min(dt, .033); for (const x of ['x', 'y', 'z']) { s.tv[x] += ((b[x] - s.tip[x]) * w0 * w0 - s.tv[x] * 1.25 * w0) * h; s.tip[x] += s.tv[x] * h; }
        // a curved stroke: out along the feather first, then bending to the trailing tip
        c.copyFrom(dir).scaleInPlace(len * .55); const W0 = (lite ? .20 : .155) * (.75 + .25 * o + .35 * F.boostK * (1 - o)) * Math.min(1, K);
        for (let i = 0; i < WS; i++) { const t = i / (WS - 1), u = 1 - t; a.set(root.x + 2 * u * t * c.x + t * t * s.tip.x, root.y + 2 * u * t * c.y + t * t * s.tip.y, root.z + 2 * u * t * c.z + t * t * s.tip.z);
          seg.set(2 * u * c.x + 2 * t * (s.tip.x - c.x), 2 * u * c.y + 2 * t * (s.tip.y - c.y), 2 * u * c.z + 2 * t * (s.tip.z - c.z)); if (seg.lengthSquared() < 1e-6) seg.copyFrom(dir);
          strip(s, i, a, seg, W0 * (.35 + 1.5 * t * (1 - .62 * t)), Math.min(1, K * 1.2) * (1 - fp)); }
      } else {
        // the written line: where the hand or foot has been this last moment
        const p = node(s.b).getAbsolutePosition(), on = F.on && !(CAPS.shed && s.foot), P0 = s.pts, step = Math.max(.10, sp * (lite ? .022 : .013));
        if (!P0.length || Vector3.DistanceSquared(P0[0], p) > step * step) { if (P0.length > TS) P0.pop(); P0.unshift(p.clone()); }
        s.k = (s.k ?? 0) + ((on ? Math.min(1, Math.max(0, sp - 7) / 22) : 0) - (s.k ?? 0)) * (1 - Math.exp(-dt / .12));
        for (let i = 0; i < TS; i++) { const q = i === 0 ? p : P0[Math.min(i, P0.length - 1)], r = P0[Math.min(i + 1, P0.length - 1)]; q.subtractToRef(r, seg); if (seg.lengthSquared() < 1e-6) seg.copyFrom(sp > .1 ? v : up);
          const t = i / (TS - 1); strip(s, i, q, seg, (s.foot ? .04 : .05) * (lite ? 1.25 : 1) * (1 + 1.2 * t * (1 - t)) * (1 - .5 * t), s.k * .8 * (1 - fp * (i < 3 ? 1 : 0)) * (i < P0.length ? .9 : 0)); }
      }
      mesh.updateVerticesData('position', pos); mesh.updateVerticesData('ink', ink);
      if ((acc += dt) > 1 / 12) { acc %= 1 / 12; mat.setFloat('t12', (Math.floor(T * 12) * .73) % 97); }
      mat.setFloat('power', Math.min(1, .25 + F.boostK * .75 + (P.signal ?? 0) * .4));
    },
  };
}
