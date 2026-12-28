// PALMS (28 Dec 2026): his free hands push. Whenever a hand has nothing in it, the Vanta leaves him through the palm and he steers with it: flying, braking,
// hovering, setting off on a dash. Until now they were flat hands trailing in the wind, along for the ride. Now every change of speed has a hand behind it.
//
// THE RULE: a palm always faces the way the push has to go, which is the opposite of where he is going. So the hands explain the movement before it happens:
//   HOVER    hands low and a little out, palms to the ground, always correcting (the flicker of somebody balancing on two jets)
//   CRUISE   arms down along the body, palms to his feet          BOOST  the hands come in to the ribs for a blink, then slam down and back
//   TURN     the outside hand goes out and pushes him round, the inside one tucks in          BRAKE  both hands in front, palms out, fingers up
//   DASH     both slam back as he sets off; carving, the outside palm pushes out of the turn
// WHY BOTHER GOING UNARMED: two free palms make him faster in the air and quicker off the mark on the ground (PALMS.free). With a gun in his right hand only the left
// one pushes, for show. Fly without shooting and he puts the gun away by himself (PALMS.stow).
//
// The jet is painted, not blurred: a brush stroke with a torn end (style/brush.js), one mesh for both hands, 16 triangles, nothing when it is off.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { brushTexture } from '../style/brush.js';

export const PALMS = {
  free: { air: 1.16, turn: 1.15, dash: 1.12, build: 1.35 },   // both hands empty: how much faster he flies, steers up there, dashes, and gets up to speed in a dash
  stow: .9,                                                   // boosting this long without a shot, he puts the gun away (s)
  len: .95, wide: .135,                                       // the jet at full push (m)
  half: { on: .045, off: .13, arm: .13 },                    // how quickly a jet lights and dies, and the arms get there (s)
};
const S = Effect.ShadersStore, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), N = 5;
S.palmVertexShader = 'precision highp float;attribute vec3 position;attribute vec3 uv3;uniform mat4 viewProjection;varying vec3 q;void main(){q=uv3;gl_Position=viewProjection*vec4(position,1.);}';
// q.x 0 at the palm .. 1 at the end, q.y across -1..1, q.z how hard. A white heart, a teal body, an edge the brush leaves torn. (Painted over what is behind it, not only added: light alone disappears against a bright sky)
S.palmFragmentShader = `precision highp float;varying vec3 q;uniform float t;uniform sampler2D brush;void main(){float x=abs(q.y);vec3 n=texture2D(brush,vec2(q.x*.55-t*2.6,q.y*.22+floor(q.z*7.)*.31)).rgb;
 float w=mix(.62,1.,smoothstep(0.,.35,q.x))*(1.-.35*q.x);float torn=(n.g-.5)*(.25+.9*q.x);float body=1.-smoothstep(w-.16,w,x+torn),heart=1.-smoothstep(.12,.34,x/w+q.x*.55+torn*.4);
 float tail=1.-smoothstep(.45,.95,q.x+(n.b-.5)*.55);float a=body*tail*min(1.,q.z*1.4);if(a<.02)discard;vec3 c=mix(vec3(.10,.58,.66),vec3(.93,1.,.98),heart);gl_FragColor=vec4(c*a*(.8+.35*heart),a*.82);}`;

export class Palms {
  constructor(L) { this.L = L; this.w = 0; this.k = { l: 0, r: 0 }; this.T = 0; this.kick = 9; this.rushWas = false; this.m = null; this.on = false; this.free = { l: 0, r: 0 }; this.at = {}; }
  mesh() {
    const sc = this.L.scene, P = this.P = new Float32Array(2 * N * 2 * 3), Q = this.Q = new Float32Array(2 * N * 2 * 3), I = [];
    for (let h = 0; h < 2; h++) for (let i = 0; i < N - 1; i++) { const a = (h * N + i) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const m = this.m = new Mesh('palmJets', sc), vd = new VertexData(); vd.positions = P; vd.indices = I; vd.applyToMesh(m, true); m.setVerticesData('uv3', Q, true, 3);
    const mt = m.material = new ShaderMaterial('palmJets', sc, { vertex: 'palm', fragment: 'palm' }, { attributes: ['position', 'uv3'], uniforms: ['viewProjection', 't'], samplers: ['brush'], needAlphaBlending: true });
    mt.setTexture('brush', brushTexture(sc)); mt.backFaceCulling = false; mt.alphaMode = 7; mt.disableDepthWrite = true; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.alphaIndex = 31;
    sc.onBeforeCameraRenderObservable.add(() => this.draw()); }

  // the arms, called by world/limbs.js act() after flight and the dash have placed them. A = { F, R, U, sgn, gunHand, gunUp, armW, power (a spell or a blow owns the arms) }
  act(dt, s, A) {
    if (s.flight?.w) A.power = Math.max(A.power, clamp((s.flight.w.Fly_Power || 0) * 2), s.flight.stand ? 1 : 0);   // (gathering power up there, the arms belong to that)
    const L = this.L, f = s.flight, fly = f && f.fly && !f.stand ? f.k : 0, rush = s.dashing && s.ground ? 1 : 0; this.T += dt; this.s = s;
    if (s.dashing && !this.rushWas) this.kick = 0; this.rushWas = !!s.dashing; this.kick += dt;
    const slam = rush && this.kick < .42 ? 1 : 0, want = clamp(Math.max(fly, slam)) * (1 - A.power);
    this.w += (want - this.w) * (1 - Math.exp(-dt * Math.LN2 / PALMS.half.arm)); const push = { l: 0, r: 0 };
    this.free.l = 1 - A.gunUp; this.free.r = A.gunHand ? 0 : 1 - A.gunUp; const both = this.free.r > .5;
    if (this.w > .01) {
      const pel = L.pel.getAbsolutePosition(), up = fly > .02 ? L.chest.getAbsolutePosition().subtract(pel).normalize() : A.U, R = A.R, front = fly > .02 ? Vector3.Cross(R, up).normalize() : A.F, h = f && fly > .02 ? f.h : 0, turn = f && fly > .02 ? clamp(f.turn / 2, -1, 1) * h : 0;
      const boost = f && fly > .02 ? f.boostK : 0, brake = f && fly > .02 ? clamp(f.brake * 1.5) : 0, kt = fly > .02 ? f.kick : this.kick, pull = kt < .2 ? Math.sin(Math.PI * kt / .2) * this.w * this.w : 0, hit = kt >= .1 && kt < .8 ? Math.exp(-(kt - .1) * 5) : 0;
      for (const sd of ['l', 'r']) { const ww = this.w * this.free[sd] * (sd === 'r' && !both ? 0 : 1); if (ww < .01) continue;
        const g = A.sgn[sd], T = this.T + (sd === 'l' ? 0 : 2.1), out = clamp(-turn * g), ins = clamp(turn * g), bal = (1 - h) * (.022 * Math.sin(T * 2.3) + .014 * Math.sin(T * 5.1)), buzz = boost * .007 * Math.sin(T * 63);
        // where the hand is, from the shoulder: out to his side, along the body (+ = to the head), in front
        let o = .25 - .05 * h * boost + bal, u = -.50 + bal * .8, fr = .10 - .15 * h + buzz;
        o += .22 * out - .06 * ins; u += .24 * out - .02 * ins; fr += .05 * out;                                                             // the turn: the outside arm opens
        o += (.10 - o) * pull * .6; u += (-.12 - u) * pull * .6; fr += (.16 - fr) * pull * .6;                                               // the pull in before the push
        o += (.20 - o) * brake; u += (-.02 - u) * brake; fr += (.46 - fr) * brake; o += .05 * hit;
        const e = this.at[sd] || (this.at[sd] = [o, u, fr]), ke = ww < .05 ? 1 : 1 - Math.exp(-dt / .05); e[0] += (o - e[0]) * ke; e[1] += (u - e[1]) * ke; e[2] += (fr - e[2]) * ke; [o, u, fr] = e;   // (the hand travels there, it doesn't appear there)
        const sh = L.arm[sd][0].node.getAbsolutePosition(), to = sh.add(R.scale(g * o)).addInPlace(up.scale(u)).addInPlace(front.scale(fr));
        L.sweep(sd, to, R.scale(g * .75).addInPlace(up.scale(-.15)).addInPlace(front.scale(-.55)).normalize(), ww);
        // the palm: down the body (or straight down in a hover), turned outward by a turn, forward by a brake. The fingers bend away from it, as far as a wrist goes
        const palm = up.scale(-1).addInPlace(R.scale(g * (.18 + .9 * out))).addInPlace(front.scale(.10 * h)); palm.scaleInPlace(1 - brake).addInPlace(front.scale(brake * 1.2)).normalize();
        const fin = R.scale(g * .62).addInPlace(front.scale(.46)).addInPlace(up.scale(-.12)); fin.scaleInPlace(1 - brake).addInPlace(up.scale(brake)).addInPlace(R.scale(g * brake * .25)).normalize();
        L.orient(sd, fin, palm, ww * .95);
        const flick = 1 + .12 * Math.sin(T * 37) + .08 * Math.sin(T * 61);
        push[sd] = ww * clamp((.24 + .10 * Math.abs(Math.sin(T * 2.3))) * (1 - h) + .30 * h * clamp(f ? f.v / 21 : 1) + .55 * boost + .5 * out - .3 * ins + .7 * brake + 1.1 * hit - pull, 0, 1.5) * flick; }
    }
    // carving on the ground the outside palm pushes him round, wherever the dash holds that arm
    if (rush && !A.power) { const c = L.w.carve || 0, sd = (c > 0) === (A.sgn.l > 0) ? 'r' : 'l'; if (Math.abs(c) > .25 && this.free[sd] > .5) push[sd] = Math.max(push[sd], (Math.abs(c) - .25) * .9); }
    if (!both && push.l) push.l *= .8;
    for (const sd of ['l', 'r']) this.k[sd] += (push[sd] - this.k[sd]) * (1 - Math.exp(-dt * Math.LN2 / (push[sd] > this.k[sd] ? PALMS.half.on : PALMS.half.off)));
    this.on = this.k.l > .02 || this.k.r > .02; if (this.on && !this.m) this.mesh(); if (this.m) this.m.setEnabled(this.on); }

  // the open, flexed hand of a palm that pushes
  shape(H) { for (const sd of ['l', 'r']) if (this.k[sd] > .06 && this.free[sd] > .5) { H[sd].want('push', 9 * Math.min(1, this.k[sd] * 1.6)); H[sd].flutter = Math.max(H[sd].flutter, this.k[sd] * .35); } }

  // just before the picture is taken, from the hands as they finally are
  draw() {
    if (!this.on || !this.m) return; const L = this.L, eye = L.scene.activeCamera.globalPosition, P = this.P, Q = this.Q; let j = 0;
    for (const sd of ['l', 'r']) { const nd = L.arm[sd][2].node, k = this.k[sd], pn = sd === 'r' ? -1 : 1; nd.computeWorldMatrix(true); const M = nd.getWorldMatrix(), a = Vector3.TransformCoordinates(new Vector3(pn * .022, .062, 0), M), d = Vector3.TransformNormal(new Vector3(pn, 0, 0), M).normalize();
      const side = Vector3.Cross(d, eye.subtract(a)); const l = side.length(); if (l > 1e-4) side.scaleInPlace(1 / l); const len = PALMS.len * (.25 + .75 * Math.min(1.4, k)), w = PALMS.wide * (.55 + .6 * Math.min(1.2, k));
      for (let i = 0; i < N; i++) { const t = i / (N - 1), x = a.x + d.x * len * t, y = a.y + d.y * len * t, z = a.z + d.z * len * t, v = w * (.55 + .75 * t);
        for (const c of [-1, 1]) { P[j] = x + side.x * v * c; P[j + 1] = y + side.y * v * c; P[j + 2] = z + side.z * v * c; Q[j] = t; Q[j + 1] = c; Q[j + 2] = k; j += 3; } } }
    this.m.updateVerticesData('position', P); this.m.updateVerticesData('uv3', Q); this.m.material.setFloat('t', this.T); }
}
