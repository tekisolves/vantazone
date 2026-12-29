// THE LIVING FACE (0.124): he blinks, looks, feels and talks.
//
// Three rules, from people who do this for a living and people who measure it:
//   1. THE EYES FIRST. A face that only moves its mouth looks dead. Eyes jump (never glide), hold, and jump again; they go before the head does; a big jump brings a blink.
//   2. THE BROW BEFORE THE MOUTH. A feeling arrives at the top of the face a beat before the bottom, comes quicker than it leaves, and is never the same on both sides.
//   3. LIPS CLOSE ON P, B AND M. Players forgive nearly everything else in lip sync (JALI, SIGGRAPH 2016: jaw and lips are two separate things, and how hard someone speaks scales them).
// He is reserved: calm with the start of a smile. So every feeling below is small, and only a blow, a charge or a hit opens his face up.
//
// FROM ANYWHERE:   ch.face.say('I made that jump look easy.')         lips, brows and nods for the words. With a recording: say(text, { seconds: clip.duration })
//                  ch.face.mood('sad')   ch.face.mood()               a feeling that stays until it is taken away (story scenes)
//                  ch.face.flash('surprise', .8)                      a feeling that passes by itself
//                  ch.face.lookAt(point)   ch.face.lookAt()           his eyes on something
// Everything else (fighting, aiming, charging, flying, being hit) he does by himself: sense() below reads what his body is already being told.
//
// COST: the shapes are added up here, about 3,000 points at most, and only when something moved AND the camera can see his face. Walking about behind him costs nothing.
// The shapes come from tools/runner5/face.py. Settings: FACE. Feelings: MOODS.
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';

export const FACE = {
  strength: 1,                         // how much his face moves altogether
  blink: [2.2, 5.6], shut: .055, open: .13,   // seconds between blinks, to close, to open
  dart: [.5, 2.4], eyes: .018,         // seconds his eyes rest on one spot; how fast they jump (half-life, s)
  brow: .055, mouth: .085, leave: 2.4, // how fast a feeling reaches brow and mouth (half-life, s); how many times slower it leaves
  far: 16, farPhone: 9,                // metres: further off nobody can read a face, so it rests
};
const both = (n, a, b = a) => ({ [n + 'L']: a, [n + 'R']: b });
// what each feeling is made of (0..1 per muscle). Left and right differ a little on purpose
export const MOODS = {
  calm:       { ...both('smile', .16, .10), ...both('squint', .08) },
  focus:      { ...both('browDown', .42, .50), ...both('squint', .40, .55), ...both('press', .22) },
  ready:      { ...both('browDown', .50, .42), ...both('squint', .32, .26), ...both('press', .30, .22), jawFwd: .12 },
  effort:     { ...both('browDown', .85, .95), ...both('squint', .62), ...both('sneer', .50, .62), ...both('upper', .42, .50), ...both('low', .60), ...both('stretch', .42), ...both('cheek', .4), jaw: .30 },
  strain:     { ...both('browDown', .80, .70), ...both('squint', .72), ...both('sneer', .35), ...both('upper', .25, .32), ...both('low', .50), ...both('stretch', .55), ...both('cheek', .5), jaw: .06 },
  pain:       { ...both('browDown', .60), browIn: .55, ...both('blink', .72, .55), ...both('cheek', .7), ...both('sneer', .45), ...both('upper', .45), ...both('stretch', .60, .45), ...both('low', .35), jaw: .22 },
  thrill:     { ...both('smile', .55, .42), ...both('cheek', .35), ...both('squint', .30), ...both('browUp', .25), jaw: .06 },
  smile:      { ...both('smile', .62, .48), ...both('cheek', .40), ...both('squint', .22), ...both('dimple', .25) },
  laugh:      { ...both('smile', .90, .82), ...both('cheek', .85), ...both('squint', .45), ...both('upper', .30), jaw: .42, browIn: .15 },
  surprise:   { ...both('browUp', .95, .85), browIn: .80, ...both('wide', 1), jaw: .34 },
  fear:       { browIn: 1, ...both('browUp', .45), ...both('browDown', .25), ...both('wide', .95), ...both('stretch', .45), jaw: .16 },
  sad:        { browIn: .95, ...both('browDown', .15), ...both('frown', .75), ...both('squint', .18), ...both('blink', .16) },
  hurt:       { browIn: .75, ...both('browDown', .30), ...both('frown', .45), ...both('press', .40), ...both('squint', .30) },     // (hurt by someone, not by a blow)
  doubt:      { browUpL: .80, browDownR: .50, squintR: .32, ...both('press', .22), smileL: .14 },
  stern:      { ...both('browDown', .75, .80), ...both('squint', .34), ...both('frown', .28), ...both('press', .40), jawFwd: .2 },
  tired:      { ...both('blink', .30, .34), browIn: .22, ...both('frown', .18), jaw: .05 },
};
const UPPER = /^(brow|blink|squint|wide|cheek)/, EYES = /^(up|down|in|out)[LR]$/;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), rnd = ([a, b]) => a + Math.random() * (b - a), ease = (dt, half) => 1 - Math.exp(-dt * Math.LN2 / half);
const bump = (a, b, c, d, t) => t <= a || t >= d ? 0 : t < b ? (x => x * x * (3 - 2 * x))((t - a) / (b - a)) : t <= c ? 1 : (x => x * x * (3 - 2 * x))((d - t) / (d - c));

// ---- WORDS TO MOUTH SHAPES. English spelling, read well enough for lips: [letters, shape, seconds, how open the jaw goes, vowel?]
const SOUNDS = [['tion', 'CH', .10, .12], ['igh', 'I', .13, .30, 1], ['ough', 'O', .13, .35, 1], ['th', 'TH', .08, .15], ['sh', 'CH', .10, .12], ['ch', 'CH', .09, .12], ['ph', 'FF', .08, .06], ['wh', 'U', .07, .10], ['ck', 'KK', .06, .15], ['ng', 'KK', .07, .15], ['qu', 'U', .08, .1],
  ['oo', 'U', .13, .16, 1], ['ou', 'O', .14, .42, 1], ['ow', 'O', .14, .40, 1], ['oa', 'O', .13, .38, 1], ['oi', 'O', .14, .36, 1], ['ee', 'I', .12, .16, 1], ['ea', 'I', .12, .18, 1], ['ai', 'E', .13, .30, 1], ['ay', 'E', .13, .30, 1], ['au', 'O', .13, .40, 1],
  ['p', 'PP', .075, 0], ['b', 'PP', .075, 0], ['m', 'PP', .085, 0], ['f', 'FF', .08, .05], ['v', 'FF', .07, .05], ['t', 'DD', .055, .12], ['d', 'DD', .055, .13], ['k', 'KK', .06, .16], ['g', 'KK', .06, .16], ['c', 'KK', .06, .15], ['x', 'SS', .08, .08], ['s', 'SS', .08, .07], ['z', 'SS', .08, .07], ['j', 'CH', .08, .12],
  ['n', 'nn', .06, .12], ['l', 'nn', .06, .16], ['r', 'RR', .06, .15], ['w', 'U', .07, .10], ['a', 'aa', .12, .58, 1], ['e', 'E', .10, .32, 1], ['i', 'I', .10, .24, 1], ['o', 'O', .12, .45, 1], ['u', 'U', .11, .26, 1], ['y', 'I', .09, .18, 1]];
// -> { len, sounds: [{ t, d, shape, jaw, k }], beats: [{ t, k }] (the words that matter), ask: when the voice goes up }
export function mouthFor(text, seconds = 0) {
  const out = [], beats = []; let t = .06, ask = 0;
  for (const part of text.toLowerCase().match(/[a-z']+|[.,;:!?…\u2014-]+/g) || []) {
    if (!/[a-z]/.test(part)) { if (/\?/.test(part)) ask = t; t += /[.!?…]/.test(part) ? .38 : .20; continue; }
    const w = part.replace(/'/g, '').replace(/([^aeiou])\1/g, '$1').replace(/^kn/, 'n').replace(/^wr/, 'r').replace(/([aeiouy][a-z]*[^aeiou])e$/, '$1'), strong = w.length > 4; let i = 0, first = true;
    if (strong && (!beats.length || t - beats[beats.length - 1].t > .55)) beats.push({ t, k: .6 + Math.random() * .4 });
    while (i < w.length) { const s = SOUNDS.find(s => w.startsWith(s[0], i)); if (!s) { i++; continue; }
      const k = s[4] ? (first ? 1 : .72) : 1; out.push({ t, d: s[2] * (s[4] && first && strong ? 1.25 : 1), shape: 'v_' + s[1], jaw: s[3] * k, k }); t += out[out.length - 1].d; if (s[4]) first = false; i += s[0].length; }
    t += .035; }
  const q = seconds > 0 ? seconds / t : 1; for (const s of [...out, ...beats]) { s.t *= q; if (s.d) s.d *= q; } return { len: t * q, sounds: out, beats, ask: ask * q };
}

export async function loadFace(dir) { const [info, bin] = await Promise.all([fetch(dir + 'face.json').then(r => r.json()), fetch(dir + 'face.bin').then(r => r.arrayBuffer())]); return { info, bin }; }

export class Face {
  // from: which of the file's points this mesh kept (the phone's lighter head), or nothing for all of them
  constructor(scene, ch, mesh, data, from, tier) {
    this.scene = scene; this.ch = ch; this.mesh = mesh; this.far = tier?.name === 'LOW' ? FACE.farPhone : FACE.far; this.slow = tier?.name === 'LOW'; const to = from && new Map(from.map((a, i) => [a, i])), S = this.shapes = {};
    for (const [name, at, n, ps, ns] of data.info.shapes) { const id = new Uint16Array(data.bin, at, n), p = new Int8Array(data.bin, at + n * 2, n * 3), q = new Int8Array(data.bin, at + n * 5, n * 3), on = [], dp = [], dn = [];
      for (let i = 0; i < n; i++) { const k = to ? to.get(id[i]) : id[i]; if (k === undefined) continue; on.push(k * 3); for (let a = 0; a < 3; a++) { dp.push(p[i * 3 + a] * ps); dn.push(q[i * 3 + a] * ns); } }
      S[name] = { on: Uint16Array.from(on), dp: Float32Array.from(dp), dn: Float32Array.from(dn), w: 0, want: 0, drawn: 0 }; }
    this.P0 = Float32Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)); this.N0 = Float32Array.from(mesh.getVerticesData(VertexBuffer.NormalKind)); this.P = this.P0.slice(); this.N = this.N0.slice();
    this.names = Object.keys(S); this.head = ch.nodes['Head_' + ch.tag]; this.T = 0; this.blinkT = 9; this.nextBlink = 1.5; this.dart = { t: 0, x: 0, y: 0 }; this.eye = { x: 0, y: 0 }; this.at = null; this.still = null; this.now = ''; this.flashes = [];
    this.talk = null; this.nod = { x: 0, y: 0, z: 0 }; this.talking = 0; this.fight = 0; this.air = 0; this.yaw = 0; this.turn = 0; this.n = { drawn: 0, blinks: 0 }; this.lastFire = -9; this.wasHit = 0;
    scene.onBeforeRenderObservable.add(() => { const dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000); if (dt > 0 && ch.root.isEnabled()) this.update(dt); });
  }
  mood(name = null, k = 1) { this.still = name && MOODS[name] ? { name, k } : null; return this; }
  flash(name, s = .6, k = 1) { const f = this.flashes.find(f => f.name === name); if (f) { f.t = Math.min(f.t, .06); f.s = s; f.k = Math.max(k, f.k * .8); } else this.flashes.push({ name, s, k, t: 0 }); return this; }
  lookAt(p = null) { this.at = p; return this; }
  say(text, { seconds = 0, mood = null, force = 1 } = {}) { this.talk = { ...mouthFor(text, seconds), t: 0, force }; if (mood) this.flash(mood, this.talk.len + .4, .8); this.ch.gesture?.talk(text, this.talk.len, mood || this.still?.name || 'calm'); return this.talk.len; }   // force: .5 a whisper, 1 talking, 1.5 a shout
  hush() { this.talk = null; this.ch.gesture?.stop(); }
  get speaking() { return !!this.talk; }

  // what his body is going through, as a feeling. The strongest wins; everything here is already known to world/limbs.js
  sense(dt) {
    const ch = this.ch, s = ch.limbs?.s || {}, F = ch.state?.F || '', st = ch.style || {}, blow = /^M_(Jab|Punch|Combo|Hook|Roundhouse|Kick|Knee|Low_Kick|Low_Sweep|Art_Strike|Kick_Spin|Burst|Blast)|^Punch_/.test(F), taken = /Hit_|Stunned|Knock/.test(F);
    this.fight = blow || taken || /Stance|Block|Art/.test(F) || s.aiming ? 4 : Math.max(0, this.fight - dt);
    if (blow && F !== this.lastF) this.flash('effort', .34, .95); this.lastF = blow ? F : '';
    const hit = Math.abs(st.flinch || 0); if (hit > .05 && this.wasHit <= .05 || taken && !this.wasTaken) this.flash('pain', .55, 1); this.wasHit = hit; this.wasTaken = taken;
    const lf = ch.limbs?.lastFire; if (lf !== undefined && lf !== this.lastFire) { if (this.lastFire !== -9) this.flash('recoil', .10, 1); this.lastFire = lf; }
    const hold = Math.max(s.wardK ?? -1, s.coilK ?? -1, s.boltK ?? -1, s.charge || 0, s.load || 0, /Power_Up|Art_(Draw|Hold|Beam)/.test(F) ? .7 : 0); if (hold > .04) return ['strain', .45 + .55 * clamp(hold)];
    if ((st.burst ?? -1) >= 0 && st.burst < .7) return ['strain', 1];
    if (s.knocked) return ['pain', .7];
    this.air = s.ground === false && !s.glide && !s.climb && !s.onWall ? this.air + dt : 0; if (this.air > .5 && (s.vy ?? 0) < -13) return ['fear', clamp((-s.vy - 13) / 14) * .6];
    if (s.aiming) return ['focus', 1];
    if (s.glide) return ['thrill', .8];
    if (s.dashing || s.rush) return ['ready', 1];
    if (this.fight > 0) return ['ready', clamp(this.fight / 1.5)];
    if ((s.speed || 0) > 6) return ['ready', .45];
    return ['calm', 1];
  }

  update(dt) {
    this.T += dt; const S = this.shapes, W = {}, add = (o, k) => { for (const n in o) W[n] = (W[n] || 0) + o[n] * k; }, [felt, how] = this.sense(dt); let main = this.still ? this.still.name : felt, k = this.still ? this.still.k : how; this.now = main;
    // feelings that pass push the lasting one aside while they last
    let over = 0; for (const f of this.flashes) { f.t += dt; f.w = bump(0, Math.min(.07, f.s * .25), f.s * .55, f.s, f.t) * f.k; if (f.name !== 'recoil') over = Math.max(over, f.w); } this.flashes = this.flashes.filter(f => f.t < f.s);
    add(MOODS[main], k * (1 - .85 * over)); for (const f of this.flashes) add(f.name === 'recoil' ? { blinkL: .30, blinkR: .42, cheekL: .3, cheekR: .4, browDownL: .3, browDownR: .3 } : MOODS[f.name] || {}, f.w);

    // out of breath: his mouth opens with it, long after the running has stopped
    const puff = clamp((this.ch.limbs?.effort || 0) - .25, 0, .75); this.puff = (this.puff || 0) + (puff - (this.puff || 0)) * ease(dt, puff > (this.puff || 0) ? .8 : 2.5); if (this.puff > .02 && !this.talk) { const b = .5 + .5 * Math.sin(this.T * (3.2 + 4 * this.puff)); add({ jaw: .30, lowL: .25, lowR: .25, upperL: .12, upperR: .12 }, this.puff * (.45 + .55 * b)); }

    // ---- TALKING: each sound swells before its moment and runs into the next. P, B and M shut the lips whatever comes after
    const N = { x: 0, y: 0, z: 0 }; let shut = 0, jaw = 0; if (this.talk) { const T = this.talk, t = T.t += dt; if (t > T.len + .15) this.talk = null; else {
      for (const m of ['smile', 'press', 'stretch', 'frown', 'upper', 'low']) for (const c of ['L', 'R']) if (W[m + c]) W[m + c] *= .55;   // (the words need his mouth: the feeling stays round it)
      for (const s of T.sounds) { if (s.t > t + .1) break; if (s.t + s.d + .09 < t) continue; const lips = s.shape === 'v_PP', w = bump(s.t - (lips ? .05 : .07), s.t + s.d * .3, s.t + s.d * .7, s.t + s.d + (lips ? .05 : .075), t); if (lips) shut = Math.max(shut, w); add({ [s.shape]: (lips ? 1 : .85) * s.k * Math.sqrt(T.force) }, w); jaw = Math.max(jaw, s.jaw * w); }
      jaw *= (1 - .95 * shut) * T.force * .55; if (shut > 0) for (const n in W) if (n[0] === 'v' && n !== 'v_PP' || n === 'jaw') W[n] *= 1 - .9 * shut; W.jaw = (W.jaw || 0) * .6 + jaw;
      for (const b of T.beats) { const w = bump(b.t - .08, b.t + .08, b.t + .14, b.t + .46, t) * b.k; if (w) { add({ browUpL: .42, browUpR: .32, browIn: .16 }, w); N.x += .055 * w; } }                    // the word that matters: brows up, head down
      if (T.ask) { const w = bump(T.ask - .5, T.ask - .1, T.ask + .1, T.ask + .5, t); add({ browIn: .5, browUpL: .45, browUpR: .35 }, w); N.z += .06 * w; N.x -= .03 * w; }
      N.y += .035 * Math.sin(t * 1.9) ; N.z += .025 * Math.sin(t * 1.3 + 1); } }
    this.talking += ((this.talk ? 1 : 0) - this.talking) * ease(dt, .10); for (const a in N) this.nod[a] += (N[a] - this.nod[a]) * ease(dt, .05);

    // ---- EYES: they jump, rest, and jump. In a turn they are there before the head. On something: they stay on it, with small jumps round it
    const m = this.head.getWorldMatrix(), fwd = this.ch.root.getDirection(Vector3.Forward()), yaw = Math.atan2(fwd.x, fwd.z), dy = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) / dt; this.yaw = yaw; this.turn += (clamp(dy, -6, 6) - this.turn) * ease(dt, .05);
    const cam = this.scene.activeCamera, hp = this.head.getAbsolutePosition(), busy = main === 'focus' || main === 'strain'; let p = this.at, wide = busy ? .25 : 1; const D = this.dart;
    const cx = cam.globalPosition.x - hp.x, cy = cam.globalPosition.y - hp.y - .06, cz = cam.globalPosition.z - hp.z, cd = Math.hypot(cx, cy, cz), front = (cx * fwd.x + cz * fwd.z) / (Math.hypot(cx, cz) || 1);
    if ((D.t -= dt) <= 0) { D.t = rnd(FACE.dart) * (busy ? 1.6 : this.talk ? .8 : 1); const x = (Math.random() - .5), y = (Math.random() - .5); D.you = !p && cd < 5 && front > .55 && Math.random() < .72;   /* (close, in front of him: mostly he looks back at you) */ D.x = x * (p || D.you ? .10 : .62) * wide; D.y = y * (p || D.you ? .06 : .24) * wide; if (Math.hypot(D.x - this.eye.x, D.y - this.eye.y) > .30 && this.blinkT > .6 && Math.random() < .6) this.nextBlink = 0; }
    let ex = D.x + clamp(this.turn * .10, -.4, .4), ey = D.y; if (!p && D.you) p = cam.globalPosition;
    if (p) { const f = this.look(m, p); if (Math.abs(f.x) < 1.2) { ex = clamp(f.x, -.55, .55) + D.x; ey = clamp(f.y, -.30, .30) + D.y; } }
    this.eye.x += (ex - this.eye.x) * ease(dt, FACE.eyes); this.eye.y += (ey - this.eye.y) * ease(dt, FACE.eyes); const X = clamp(this.eye.x / .48, -1, 1), Y = clamp(this.eye.y / .26, -1, 1);   // X + = to his right, Y + = up
    W.outR = W.inL = Math.max(0, X); W.outL = W.inR = Math.max(0, -X); W.upL = W.upR = Math.max(0, Y); W.downL = W.downR = Math.max(0, -Y); W.blinkL = (W.blinkL || 0) + .30 * W.downL; W.blinkR = (W.blinkR || 0) + .30 * W.downR;   // (the lid follows the eye down)

    // ---- BLINK: shut fast, open slower, now and then twice. Hardly ever down the sights
    this.blinkT += dt; if ((this.nextBlink -= dt) <= 0 && !(main === 'focus' && this.blinkT < 7)) { this.blinkT = 0; this.n.blinks++; this.nextBlink = Math.random() < .12 ? .28 : rnd(FACE.blink) * (this.talk ? .7 : 1); }
    const shutE = bump(0, FACE.shut, FACE.shut + .03, FACE.shut + .03 + FACE.open, this.blinkT);

    // ---- EVERY MUSCLE goes to where it is wanted: brow first, mouth after, quick to come and slow to leave
    let moved = 0; for (const n of this.names) { const s = S[n]; let want = clamp((W[n] || 0) * (EYES.test(n) ? 1 : FACE.strength), 0, 1); const fast = EYES.test(n) || n[0] === 'v', h = fast ? .012 : UPPER.test(n) ? FACE.brow : FACE.mouth;
      s.w += (want - s.w) * ease(dt, (n === 'jaw' && this.talk ? .02 : h) * (want < s.w && !fast && !this.talk ? FACE.leave : 1)); if (s.w < .002) s.w = 0; s.now = n === 'blinkL' || n === 'blinkR' ? Math.max(s.w, shutE) : s.w; if (n === 'wideL' || n === 'wideR' || n === 'squintL' || n === 'squintR') s.now = s.w * (1 - shutE); moved = Math.max(moved, Math.abs(s.now - s.drawn)); }
    // seen? close enough, his face toward the camera, and something really moved
    this.skip = (this.skip || 0) + 1; if (moved < .004 || cd > this.far || front < -.35 && cd > 1 || !this.mesh.isVisible || !this.mesh.isEnabled() || this.skip < (cd > this.far * .5 ? 3 : this.slow ? 2 : 1)) return; this.skip = 0; this.draw();
  }
  // where a point is from his head, as angles: x + = to his right, y + = up. (His head's own axes, whichever way the bone is turned: measured from the body's while he stands straight)
  look(m, p) { const h = this.head.getAbsolutePosition(), up = this.axis(m, 'u'), f = this.axis(m, 'f'), r = this.axis(m, 'r'), d = p.subtract(h); d.subtractInPlace(up.scale(.075)); const z = Vector3.Dot(d, f); return { x: Math.atan2(Vector3.Dot(d, r), z), y: Math.atan2(Vector3.Dot(d, up), Math.hypot(z, Vector3.Dot(d, r))) }; }
  axis(m, k) { if (!this.ax) { const skin = this.mesh.skeleton, b = skin.bones.find(b => /^Head/.test(b.name)), inv = b.getAbsoluteInverseBindMatrix(), g = (x, y, z) => Vector3.TransformNormal(new Vector3(x, y, z), inv).normalize(); this.ax = { u: g(0, 1, 0), f: g(0, 0, 1), r: g(-1, 0, 0) }; } return Vector3.TransformNormal(this.ax[k], m).normalize(); }
  draw() { const { P, N, P0, N0 } = this; P.set(P0); N.set(N0);
    for (const n of this.names) { const s = this.shapes[n], w = s.drawn = s.now; if (!w) continue; const { on, dp, dn } = s; for (let i = 0, a = 0; i < on.length; i++, a += 3) { const o = on[i]; P[o] += dp[a] * w; P[o + 1] += dp[a + 1] * w; P[o + 2] += dp[a + 2] * w; N[o] += dn[a] * w; N[o + 1] += dn[a + 1] * w; N[o + 2] += dn[a + 2] * w; } }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, P, false, false); this.mesh.updateVerticesData(VertexBuffer.NormalKind, N, false, false); this.n.drawn++; }
}
