// HE TALKS WITH HIS HANDS (0.124): real people talking and listening (motion capture, tools/runner5/gestures.py), laid over his top half while his legs stay the game's.
// Which one: it goes by what he feels and by how long the line is. A short line gets a small gesture; "no", "yes" and "I don't know" get the one everybody makes.
//   ch.gesture.play('shrug')      one of: talk1 talk2 talk3 easy eager uneasy cool | listen yes no shrug think laugh
//   ch.face.say(...)              picks and plays one by itself
// It only shows when his hands are free: a gun, a blow, a power, a climb always win. Loaded the first time he speaks. Cost: 13 small turns a frame, only while it plays.
import { Quaternion } from '@babylonjs/core/Maths/math.vector';

export const GESTURE = {
  in: .16, out: .24,                             // how soon it takes over and lets go (half-life, s)
  part: { spine: .55, neck: .6, head: .55, arm: .92 },   // how much of the capture each part takes; the rest is his own stand
  by: { calm: ['talk1', 'easy', 'cool', 'talk2'], ready: ['talk3', 'cool'], focus: ['talk3'], thrill: ['eager'], smile: ['eager', 'easy'], laugh: ['laugh'], surprise: ['eager'], fear: ['uneasy'], sad: ['easy'], hurt: ['easy', 'uneasy'], doubt: ['think', 'cool'], stern: ['talk3'], tired: ['easy'] },
  quiet: { sad: .55, hurt: .6, tired: .5, stern: .8 },      // (a heavy heart moves less)
};
const Q = new Quaternion(), A = new Quaternion(), B = new Quaternion(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
let file = null; const load = dir => file ||= Promise.all([fetch(dir + 'gestures.json').then(r => r.json()), fetch(dir + 'gestures.bin').then(r => r.arrayBuffer())]).then(([info, bin]) => ({ info, data: new Int16Array(bin) })).catch(() => null);

export class Gesture {
  constructor(ch, dir) { this.ch = ch; this.dir = dir; this.w = 0; this.t = 0; this.left = 0; this.k = 1; this.name = ''; this.T = Math.random() * 9; this.hands = null; }
  async play(name, seconds = 0, k = 1, from = 0) { const f = this.f ||= await load(this.dir); if (!f || !f.info.clips[name]) return; if (!this.nodes) this.nodes = f.info.bones.map(b => ({ n: this.ch.nodes[b + '_' + this.ch.tag], k: GESTURE.part[/^spine/.test(b) ? 'spine' : b === 'neck_01' ? 'neck' : b === 'Head' ? 'head' : 'arm'], side: b.slice(-2) }));
    const len = f.info.clips[name][1] / f.info.fps; this.name = name; this.t = Math.min(from, len - 1); this.left = seconds || len - .3; this.k = k; }
  stop() { this.left = 0; }
  // the gesture for a line
  talk(text, seconds, mood) { const s = text.toLowerCase(), k = (GESTURE.quiet[mood] || 1) * clamp(.45 + seconds * .25, .5, 1);
    if (/^(no|nope|never)\b/.test(s)) return this.play('no', Math.min(seconds, 2.6), 1); if (/^(yes|yeah|yep|right|okay|fine)\b/.test(s)) return this.play('yes', Math.min(seconds, 2.6), 1); if (/don'?t know|no idea|who knows|whatever/.test(s)) return this.play('shrug', 1.8, 1);
    const L = GESTURE.by[mood] || GESTURE.by.calm, name = L.length > 1 ? L.filter(n => n !== this.name)[Math.floor(Math.random() * (L.length - 1))] || L[0] : L[0]; return this.play(name, seconds, k, name === 'laugh' ? 0 : 1 + Math.random() * 7); }
  // called by world/style.js after his stand, before the gun and the holster. free = both hands empty and nothing else going on
  update(dt, free, one) {
    this.T += dt; this.left -= dt; const on = free && this.left > 0 && this.nodes; this.w += ((on ? 1 : 0) - this.w) * (1 - Math.exp(-dt * Math.LN2 / (on ? GESTURE.in : free ? GESTURE.out : .05))); if (this.w < .004 || !this.nodes) { this.w = 0; this.hands = null; return 0; }
    const { info, data } = this.f, [at, n] = info.clips[this.name], N = this.nodes.length; this.t += dt; const x = Math.min(n - 1.001, (this.t * info.fps) % Math.max(1, n - 1)), i = Math.floor(x), u = x - i, o = at / 2, w = this.w * this.w * (3 - 2 * this.w) * this.k;
    const tucked = this.ch.whole?.scarf?.isEnabled(false);   // (under the half cape his left hand stays in his belt: the cloth would let it through)
    this.nodes.forEach((b, k) => { if (tucked && k > 5 && b.side === '_l') return; const p = o + (i * N + k) * 4, q = p + N * 4; A.set(data[p] / 32767, data[p + 1] / 32767, data[p + 2] / 32767, data[p + 3] / 32767); B.set(data[q] / 32767, data[q + 1] / 32767, data[q + 2] / 32767, data[q + 3] / 32767); Quaternion.SlerpToRef(A, B, u, Q); Quaternion.SlerpToRef(b.n.rotationQuaternion, Q, w * b.k, b.n.rotationQuaternion); });
    // fingers: never one shape for long, and the two hands never the same
    const m = s => .5 + .5 * Math.sin(this.T * 1.7 + s) * Math.sin(this.T * .9 + s * 2); this.hands = { r: { a: 'ready', b: 'fan', m: m(0), wave: .4 }, l: tucked ? { a: 'hook', b: 'hook', m: 0, wave: 0 } : { a: 'ready', b: 'open', m: m(2.2), wave: .3 }, e: w }; return w; }
}
