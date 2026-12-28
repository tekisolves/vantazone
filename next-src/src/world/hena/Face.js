// HER FACE. The rule comes from the people who animated the dragons in Game of Thrones: a feeling you can read, but still an animal. So:
//   - the eyes change first, the brows follow, the mouth comes last and least
//   - she never smiles with her teeth, never pulls a face, and never moves her lips to speak: she talks inside your head
//   - most of it is lids. A lid that comes down a finger's width says more than any mouth
//   - left and right are never exactly the same, and she blinks slowly at someone she trusts
//   face.feel(MOODS.calm.face)   face.look(point)   face.blink()   face.speak(seconds)   face.breathe(0..1) opens her mouth for the fire
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { glide, clamp, smooth, wander } from '../mount/spring.js';
const QUICK = { open: 8, low: 7, tilt: 6, pupil: 5, brow: 4.2, wing: 4.6, lip: 3.8, smile: 3.2, jaw: 5 };

export class Face {
  constructor(eye) { this.eye = eye; this.now = { open: .7, low: .1, tilt: 0, brow: 0, wing: 0, lip: 0, smile: 0, pupil: .3, jaw: 0 }; this.want = { ...this.now }; this.v = {}; this.t = 0; this.next = 2.5; this.shut = 0; this.blinkT = 9; this.slow = 1; this.talk = 0; this.fire = 0; this.fireV = {}; this.gaze = [new Vector3(...eye.out), new Vector3(-eye.out[0], eye.out[1], eye.out[2])]; this.dart = [0, 0]; this.dartT = 0; this.target = null; this.sleep = 0; this.sleepK = 0; this.sv = {}; }
  feel(f) { Object.assign(this.want, f); }
  look(p) { this.target = p; }
  blink(slow = 1) { this.blinkT = 0; this.slow = slow; }
  speak(s) { this.talk = s; }
  breathe(k) { this.fireWant = k; }
  tick(dt, head) { this.t += dt; const n = this.now, w = this.want, T = this.t; for (const k in n) glide(n, this.v, k, w[k], QUICK[k], dt); glide(this, this.fireV, 'fire', this.fireWant || 0, 5, dt); glide(this, this.sv, 'sleepK', this.sleep, 1.6, dt); this.talk = Math.max(0, this.talk - dt);
    this.next -= dt; if (this.next < 0) { this.blink(Math.random() < .3 ? 2.2 : 1); this.next = 3 + Math.random() * 5; } this.blinkT += dt; const b = this.blinkT / (.26 * this.slow), shut = b < 1 ? Math.sin(Math.min(1, b * 1.25 > 1 ? .5 + (b - .4) / 1.2 : b * 1.25) * Math.PI) : 0;       // down fast, up slower
    // small live things: a breath in the lids, a listening twitch, light in the eyes when she talks
    const say = this.talk > 0 ? .5 + .5 * Math.sin(T * 5.3) * Math.sin(T * 2.1 + 1) : 0, open = (clamp(n.open + .025 * wander(T, 1) + say * .06) * (1 - this.fire * .25)) * (1 - this.sleepK);
    const L = clamp(open * (1 - shut)), R = clamp((open + .03 * wander(T * .7, 4)) * (1 - shut));
    this.lids = [L, R, clamp(n.low + this.fire * .25 + this.sleepK * .5), n.tilt + this.fire * .12]; this.mv = [clamp(n.lip + this.fire * .8 + .03 * wander(T, 6), 0, 1) + this.fire * 1.2 * +(this.fire > .3), n.brow + .10 * wander(T * .8, 2) + this.fire * .35 + say * -.12, n.wing + .10 * wander(T * .8, 3) + say * .15, n.smile + this.fire * .5]; this.jaw = -.045 + n.jaw * .5 + this.fire * .62 + .012 * (1 + Math.sin(T * 1.1)); this.pupil = clamp(n.pupil + .05 * wander(T * .6, 8) + say * .05 - this.fire * .2, .04, 1);
    // EYES: they jump to a thing and stay dead still on it. Each has its own angle, and can only turn so far
    this.dartT -= dt; if (this.dartT < 0) { this.dart = [(Math.random() - .5) * .10, (Math.random() - .5) * .05]; this.dartT = .7 + Math.random() * 2.2; }
    const inv = Matrix.Invert(head); [1, -1].forEach((sd, i) => { const out = new Vector3(this.eye.out[0] * sd, this.eye.out[1], this.eye.out[2]).normalize(); let g = out.clone(); if (this.target) { g = Vector3.TransformCoordinates(this.target, inv).subtractInPlace(new Vector3(this.eye.at[0] * sd, this.eye.at[1], this.eye.at[2])).normalize(); } g.x += this.dart[0]; g.y += this.dart[1]; g.normalize(); const d = Vector3.Dot(g, out), max = Math.cos(.62); if (d < max) { const side = g.subtract(out.scale(d)); if (side.length() < .01) side.set(0, 0, 1); side.normalize(); g = out.scale(max).addInPlace(side.scaleInPlace(Math.sin(.62))); } Vector3.LerpToRef(this.gaze[i], g, 1 - Math.exp(-dt * 22), this.gaze[i]); this.gaze[i].normalize(); }); }
}
