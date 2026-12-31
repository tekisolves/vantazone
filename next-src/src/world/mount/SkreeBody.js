// SKREE'S BODY. (Skree is a SHE; older notes here still say "he".) Everything below is about her: how a griffin holds, beats, folds, runs and balances. What any beast needs is in BeastBody.js.
// Nothing here is a clip. Every frame his bones are worked out from a handful of plain numbers (POSES), each number eases to its new value, so any move flows
// into any other. What real animals do, and what we take from them:
//   - WINGS (birds): the hand of the wing lags behind the arm, so the beat runs outward like a wave; the wing half closes on the way up; in a stoop it pulls in to an M
//   - GALLOP (horses, cheetahs): four separate beats, never two legs together: hind, other hind, then the forelegs, the LEADING one last. He leads with the leg on the inside
//     of the turn and changes lead when the turn changes, as a horse does. Back stretched and back curled take turns (Hildebrand 1959; Kamimura 2021, Scientific Reports)
//   - EFFORT (birds again): he runs and beats hard when he climbs or speeds up, then rests on open wings for a while. Nobody runs like a machine
//   - SPEED (birds that 'bound'): the faster they go, the more they alternate a few hard beats with the wings shut tight, to slip through the air (Tobalske 1999, J. Exp. Biology).
//     And before any burst he winds up, as a cat does before it springs: slower, curled, wings high. Then everything goes at once
//   - TAIL (cheetahs): it swings first, against the lean, to start and to catch a turn (Patel 2016, Biology Open: the fur works on the air like a brake), then settles behind him
//   - HIND LEGS (birds of prey): the inside one drops out into the wind to brake that side, the other tucks away. Both swing forward to stop
// Want to change a pose? POSES is the only place with numbers. Angles in degrees.
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { BeastBody } from './BeastBody.js';
import { Quills } from './Quills.js';
import { Hackles } from './Hackles.js';
import { aim } from './Gait.js';
import { rot, mul, wander, clamp, smooth, glide, X, Y, Z } from './spring.js';

// air: 0 standing (clips move the legs), 1 flying.   fold: 0 open wing, 1 closed on his back.   beat: size of the wing beat, rate: beats per second
// up: how high the wings are held.   sweep: wings back.   elbow: how bent (the M).   tip: wingtips up (+) or down (-).   aoa: wing tilted to brake
// legs: tuck | claws | reach (landing), 0..1 each.   rear: up on his hind legs.   neck: head down (-) up (+).   tail: up (+)   arch: back bent
// gallop: how much of his whole body runs on the air, 0..1.   crouch: down on bent legs.   coil: winding up in the air before a burst, 0..1.   slip: wings shut tight at speed, 0..1
// ON THE GROUND.  bow: head right down to someone small.   prowl: belly low, shoulders up.   wiggle: the hips, just before a pounce.   shelter: left wing held out over someone.   tilt: head on one side (what was that?)
// bristle: how cross she is, soft: how content (both show in her feathers: Hackles.js)
// spread: fingers of the wing open (+1) or closed (-1).   ASLEEP.  lie: down on her belly, 0..1.   curl: round to the left, nose to tail.   tuck_: head down on her paws.   stretch: long and low in front, like a cat getting up
const ZERO = { air: 0, fold: 0, beat: 0, rate: 1, up: 8, sweep: 0, elbow: 0, tip: 6, aoa: 0, tuck: 0, claws: 0, reach: 0, rear: 0, neck: 0, tail: 0, arch: 0, jaw: 0, gallop: 0, crouch: 0, coil: 0, slip: 0, bow: 0, prowl: 0, wiggle: 0, shelter: 0, tilt: 0, spread: 0, lie: 0, curl: 0, stretch: 0, bristle: 0, soft: 0, sit: 0 };
export const POSES = {
  stand:  { soft: .12, fold: 1 },
  crouch: { fold: .55, up: 30, crouch: 1, neck: -8 },                                                 // the breath before a jump: down on his legs, wings loosening                                                                              // wings closed, recorded clips do the rest
  open:   { bristle: 1, fold: 0, up: 34, tip: 14, elbow: 12 },                                                    // standing, wings half up (the roar)
  soar:   { spread: 0.9, air: 1, gallop: 0.22, beat: 5, rate: .42, up: 9, tip: 13, sweep: 2, elbow: 6, tuck: 1, tail: 4 },       // held wide on the air, fingers up at the tips
  fly:    { spread: 0.15, air: 1, gallop: 1, beat: 36, rate: 1.0, up: 10, tip: 4, elbow: 8, tuck: 1, arch: 1 },               // strong slow beats
  catch:  { spread: 1, air: 1, gallop: .1, beat: 5, rate: .42, up: 24, tip: 13, sweep: 22, elbow: 26, tuck: 1, tail: 4 },   // slow and steady under someone who is falling towards him
  climb:  { spread: 0.4, air: 1, gallop: 1, beat: 46, rate: 1.5, up: 12, tip: 2, elbow: 8, tuck: .8, aoa: 8, neck: 8, arch: 1 },
  bank:   { spread: 1, air: 1, gallop: 0.45, beat: 3, rate: .4, up: 7, tip: 18, sweep: 6, elbow: 10, tuck: 1, tail: 8 },
  dive:   { spread: -0.5, air: 1, gallop: 0.1, beat: 0, up: 12, sweep: 26, elbow: 58, tip: -6, tuck: 1, neck: 2, tail: 0 },      // the stoop
  speed:  { spread: -0.5, air: 1, gallop: 1, beat: 20, rate: 1.9, up: 4, sweep: 20, elbow: 32, tip: 2, tuck: 1, neck: -2 },    // short fast beats, wings swept
  gather: { spread: 0.8, air: 1, coil: 1, beat: 6, rate: .8, up: 16, tip: 14, elbow: 10, tuck: .6, neck: -6, tail: 10 },   // the breath before the burst
  burst:  { spread: 0.3, air: 1, beat: 60, rate: 1.35, up: 4, sweep: 4, elbow: 6, tip: 4, tuck: 1, neck: 4, gallop: .5 },   // one enormous beat, all of him behind it
  bullet: { spread: -1, air: 1, beat: 0, slip: 1, up: -14, sweep: 74, elbow: 14, tip: -5, tuck: 1, neck: 6, tail: -4 },              // wings shut tight along his sides: an arrow
  strike: { bristle: .9, spread: 1.2, air: 1, beat: 6, rate: 1.4, up: 44, sweep: -6, elbow: 14, tip: 16, aoa: 34, claws: 1, neck: -14, tail: -26, jaw: 1 },   // wings thrown up and back, claws first
  snatch: { bristle: .3, spread: 1, air: 1, beat: 8, rate: 1.2, up: 38, elbow: 12, tip: 14, aoa: 14, claws: .3, reach: .7, neck: -12, tail: -12 },         // skimming low, claws down, to pick something up like a fish eagle
  low:    { spread: 1, air: 1, gallop: .5, beat: 10, rate: 1.7, up: 40, tip: 10, elbow: 14, aoa: 14, reach: .55, tail: -6 },     // slow, just over the ground, wings held up so someone can run beside him
  brake:  { spread: 1.2, air: 1, gallop: 0.25, beat: 30, rate: 1.6, up: 26, tip: 10, aoa: 26, reach: 1, tail: -18, neck: -6 },   // landing
  bow:    { soft: .7, fold: 1, bow: 1 },
  prowl:  { fold: 1, prowl: 1 },
  wiggle: { fold: .9, up: 20, prowl: 1.12, wiggle: 1 },
  shelter: { soft: .5, spread: .7, fold: 1, up: 20, tip: -14, elbow: 26, shelter: 1 },
  warn:   { bristle: 1, spread: 1.2, fold: .45, up: 44, tip: 12, elbow: 16, prowl: .35, jaw: .5 },                              // wings half up, big as he can make himself: come no closer
  sit:    { fold: 1, sit: 1, soft: .45 },                                                                  // on her haunches, forelegs straight, tail round her feet
  annoyed: { bristle: 1, fold: .93, up: 16, prowl: .42, jaw: .30 },                                      // head low, everything up: leave it
  lie:    { soft: 1, fold: 1, lie: 1 },
  sleep:  { soft: 1, fold: 1, lie: 1, curl: 1 },
  stretch: { fold: .15, up: 40, tip: 10, elbow: 8, spread: 1.2, stretch: 1 },                               // front down, wings wide: good morning
  yawn:   { fold: .8, up: 24, neck: 8, jaw: 1 },
  pounce: { bristle: .6, spread: 0.8, air: 1, claws: .45, reach: .55, fold: .30, up: 52, tip: 12, elbow: 18, tail: 14, neck: -6 },
  rear:   { bristle: .85, spread: 1, fold: 0, rear: 1, beat: 14, rate: 1.1, up: 40, tip: 14, elbow: 16, sweep: 8, neck: -10, jaw: .8 },
};
// how quickly each number gets there (higher = quicker)
const EASE = { air: 5.4, fold: 5.8, beat: 5, rate: 5, up: 6, sweep: 7, elbow: 7, tip: 7, aoa: 7.5, tuck: 6, claws: 10, reach: 7, rear: 6, neck: 7, tail: 5, arch: 5, jaw: 13, gallop: 5, crouch: 9, coil: 6.5, slip: 7, bow: 3.4, prowl: 4.5, wiggle: 9, shelter: 3, tilt: 6, spread: 5, lie: 2.1, curl: 1.7, stretch: 3, bristle: 7, soft: 1.6, sit: 2.6 };
// AT SPEED: how long he beats, then how long he slips through the air with his wings shut (seconds, a little different every time)
const BOUND = { beat: 1.25, slip: 1.5 };
// WHEN each leg does its part, as a share of one stride. Leading with the right: left hind, right hind, left fore, right fore. Leading left is the mirror
const BEATS = { Hind: [0, .16], Front: [.05, .23] };                     // [the trailing leg, the leading leg]

// asleep: which way each joint of the tail points as it comes round to the nose (degrees: 180 = straight back, 90 = out to the left, 0 = forwards)
const SIT = { back: 20, drop: 3.05 };                         // sitting: how far she leans back (degrees), how far her body comes down (metres)
const CURL = [158, 128, 96, 64, 36, 14];
// the turn that takes the three directions (a1, b1, c1) to (a2, b2, c2)
const frame = (a, b, c) => Matrix.FromValues(a.x, a.y, a.z, 0, b.x, b.y, b.z, 0, c.x, c.y, c.z, 0, 0, 0, 0, 1), turnTo = (f1, f2) => Quaternion.FromRotationMatrix(Matrix.Transpose(f1).multiply(f2)), mirror = q => new Quaternion(q.x, -q.y, -q.z, q.w);

export class SkreeBody extends BeastBody {
  constructor(skree, motion, mind) {
    super(skree.root, motion, mind, { zero: ZERO, poses: POSES, ease: EASE, start: 'stand', tail: ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6'] });
    this.lead = 1; this.rest = 0; this.quills = new Quills(this.bones, skree.quills); this.hackles = new Hackles(this.bones, skree.quills); this.power = 0; this.air = Vector3.Zero();                                      // air: the wind she feels, in her own directions (left, up, forwards), set from outside every frame
    this.ruffle = 0; this.sleepy = 0; this.drowsy = 0; this.lids = 0;
    // the left wing as it was modelled: along the bone, towards the trailing edge, and the top of it
    const along = this.bone('Wing_Fore_L').position.clone().normalize(), up = Vector3.Cross(new Vector3(0, -.1, -1), along).normalize(); if (up.y < 0) up.scaleInPlace(-1); const back = Vector3.Cross(along, up).normalize(); if (back.z > 0) back.scaleInPlace(-1);
    const own = frame(along, back, up), bs = Vector3.Dot(Vector3.Cross(up, along), back) > 0 ? 1 : -1, ls = Vector3.Dot(Vector3.Cross(back, along), up) > 0 ? 1 : -1;
    this.flat = turnTo(own, frame(X, new Vector3(0, 0, -1), Y)); this.bend = d => rot(up, d * bs); this.lift = d => rot(back, d * ls);                                  // flat = straight out to the side
    // shut = the arm points up and back, feathers hang down along his flank. (The third direction must follow from the first two, or the wing gets squashed)
    const fa = new Vector3(.17, .40, -.90).normalize(), fb = new Vector3(.22, -.88, -.42); fb.subtractInPlace(fa.scale(Vector3.Dot(fb, fa))).normalize(); const shut = turnTo(own, frame(fa, fb, Vector3.Cross(fa, fb)));
    // folding follows a fixed half-way pose. Without it the wing could flip to the other way round for one frame
    const like = (q, r) => Quaternion.Dot(q, r) < 0 ? q.scale(-1) : q; this.like = like; this.half = Quaternion.Slerp(like(mul(rot(Z, 30), rot(Y, 40), this.flat), shut), shut, .5); this.shut = like(shut, this.half);
  }
  foldTo(open, k) { return k < .0005 ? open : Quaternion.Slerp(Quaternion.Slerp(this.like(open, this.half), this.half, k), Quaternion.Slerp(this.half, this.shut, k), k); }

  go(name, more) { super.go(name, more); this.since = 0; this.shutFor = 0; if (name === 'burst') this.phase = (Math.ceil(this.phase / (Math.PI * 2) - .25) + .25) * Math.PI * 2; }                        // (a burst always starts with the wings at the top)
  // fast flying is a rhythm, not a pose: the big beat -> shut; then a few beats -> shut -> a few beats ...
  bound(dt) { this.since += dt; const n = this.name; if (n !== 'burst' && n !== 'speed') return; const shut = n === 'burst' ? this.since > .50 : this.shutFor > 0;
    if (n === 'burst') { if (shut && !this.arrow) this.hold('bullet'); }
    else if (shut) { if ((this.shutFor -= dt) <= 0) { this.since = 0; this.hold('speed'); } } else if (this.since > BOUND.beat * (1 + .25 * wander(this.t, 7)) && Math.abs(this.motion.ahead) < .55) { this.shutFor = BOUND.slip * (1 + .3 * wander(this.t, 8)); this.hold('bullet'); }     // (not in a hard turn: there he needs his wings)
    this.arrow = n === 'burst' ? shut : this.shutFor > 0; }
  hold(pose) { Object.assign(this.want, this.zero, this.poses[pose]); }

  // ---- called by BeastBody once a frame, after the clips
  shape(dt) { this.bound(dt); this.decide(dt); this.weigh(dt); this.wings(dt); if (this.now.air > .001) this.fly(dt); if (this.now.rear > .001) this.rearUp(); if (this.now.crouch > .001) this.crouchDown(); if (this.now.air < .999) this.onFoot(); this.crest(); this.feelings(dt); this.eyes(dt); }

  // ---- HER FEATHERS SAY IT FIRST. Cross, startled or burning: up, from the head down. Hunting or fast: flat. Content: soft and round. (power is set from outside: 0..1)
  feelings(dt) { const n = this.now, m = this.motion, fast = clamp((m.speed - 25) / 70) * n.air, fright = clamp((this.mind?.fear || 0) * 1.1 - .25); this.hackles.tick(dt, { air: this.air, raise: clamp(Math.max(n.bristle, this.power * .95, fright * .8, this.ruffle * .55)), puff: clamp(n.soft * (1 - n.air) + this.ruffle), sleek: clamp(Math.max(n.prowl * (1 - n.bristle), fast, n.slip)), shiver: Math.max(n.bristle, this.power * .6) }); }

  // ---- EYES. She blinks when she feels like it (often when something startles her). drowsy: 0 awake .. 1 asleep. slowBlink(): what a cat does to someone it trusts
  slowBlink() { this.slow = 1.5; }
  eyes(dt) { this.nextBlink = (this.nextBlink ?? 2) - dt; if (this.nextBlink < 0) { this.nextBlink = 2.4 + Math.random() * 4.5; this.blink = .19; } this.blink = Math.max(0, (this.blink || 0) - dt); this.slow = Math.max(0, (this.slow || 0) - dt); glide(this, this.vel, 'sleepy', this.drowsy || 0, 2.2, dt); this.lids = clamp(Math.max(this.sleepy || 0, Math.sin(Math.PI * this.blink / .19), smooth(Math.min(1.5 - this.slow, this.slow) / .5) * (this.slow > 0 ? 1 : 0))); }

  // what her weight feels: how hard she is being thrown about, seen from herself (metres a second, every second). Feathers and armour answer to it. heave = the up and down part
  weigh(dt) { const p = this.root.parent.getAbsolutePosition(), a = this.was || (this.was = { p: p.clone(), v: Vector3.Zero(), a: Vector3.Zero() }), v = p.subtract(a.p).scaleInPlace(1 / dt); let g = v.subtract(a.v).scaleInPlace(1 / dt); if (g.length() > 160) g = Vector3.Zero(); a.p.copyFrom(p); a.v.copyFrom(v); a.a.addInPlace(g.subtractInPlace(a.a).scaleInPlace(1 - Math.exp(-dt * 14))); const back = Quaternion.Inverse(this.root.parent.absoluteRotationQuaternion); this.thrown = a.a.applyRotationQuaternion(back); this.thrown.x *= -1; this.heave = this.thrown.y; }

  // how hard he works, which leg leads, where the stride is
  decide(dt) { const n = this.now, m = this.motion, want = this.want;
    // a few strides of work, then a rest on open wings. Climbing, speeding up or being asked for more ends the rest at once
    const need = clamp(m.climb * 2.2 + Math.max(0, m.surge) * 1.6 + (this.name === 'speed' || this.name === 'climb' ? 1 : 0)), mood = smooth(.5 + wander(this.t * .62, 3) * 1.5); glide(this, this.vel, 'effort', this.name === 'fly' ? clamp(.30 + .70 * mood + need) : 1, 2.6, dt); m.effort = this.effort * n.gallop;
    if (Math.abs(m.ahead) > .2) this.side = Math.sign(m.ahead); glide(this, this.vel, 'lead', this.side || 1, 3, dt);                                                     // the inside leg leads
    this.phase += dt * n.rate * Math.PI * 2 * (.86 + .14 * this.effort + .05 * wander(this.t, 9)); m.stride = this.phase; m.gallop = n.gallop * this.effort * (1 - n.coil); m.coil = n.coil; m.slip = n.slip; }

  // ---- WINGS. The beat starts at the shoulder and runs outward: arm, elbow, wrist, then every feather by itself (Quills.js). s = the arm's place in the beat.
  // DOWN: quick, reaching forward, the whole wing open.   UP: slower, the elbow comes in and the wrist folds first, so the wing is drawn up like a hand out of a sleeve
  wings(dt) { const n = this.now, m = this.motion, p = this.phase + .22 * Math.sin(this.phase - .5), beat = n.beat * (.35 + .65 * this.effort) * (1 - .85 * n.coil), s = Math.sin(p), c = Math.cos(p), big = Math.min(1, beat / 30), up = x => Math.max(0, Math.cos(p - x)) ** 1.6 * big, fold1 = up(-.25), fold2 = up(.15), elbow = Math.sin(p - .55), hand = Math.sin(p - 1.30), heavy = clamp(m.load - 1, -.8, 2.2) * n.air, t = this.t, glide_ = n.air * (1 - big), gull = glide_ * clamp(1 - Math.abs(n.sweep) / 26) * (1 - n.claws);                    // gull: the soft M of a big bird at rest on the air: shoulder up, forearm down, tips up
    this.ruffle *= Math.exp(-dt * 2.2);
    for (const o of [1, -1]) { const S = o > 0 ? 'L' : 'R', breath = n.lie * Math.sin(t * 1.25) * .012, shut = clamp(n.fold - (o > 0 ? n.shelter * .62 : 0) - (this.gait?.gallop || 0) * .10 * (1 - n.air) - this.ruffle * .10 * (1 + Math.sin(t * 15 + o)) - breath), T = m.turn * o, trim = wander(t * 1.5, 20 + o) * 1.6 * n.air - m.rollRate * o * 5 * n.air;                                 // each wing trims itself all the time, and works against the lean to catch it
      // on open wings she is never still: elbow and wrist give and take with the air, each side for itself
      const feel = wander(t * 1.1, 24 + o) * 5 * glide_, wrist = wander(t * 1.4, 27 + o) * 6 * glide_;
      const spread = mul(rot(Z, n.up + gull * 9 + n.coil * 34 + s * beat - T * 7 + trim + heavy * 5), rot(Y, n.sweep + c * beat * .20 + fold1 * 8 + T * 5 + feel * .4), rot(X, -n.aoa - c * beat * .34 + trim), this.flat);
      const fore = mul(this.bend(-n.elbow - n.coil * 16 - fold1 * 40 - Math.max(0, T) * 7 - feel), this.lift(n.tip * .5 - gull * 19 + elbow * beat * .62 + heavy * 5 + feel * .5)), tip = mul(this.bend(n.elbow * 1.15 + fold2 * 62 + Math.max(0, T) * 9 + feel * .8 + wrist), this.lift(n.tip + gull * 9 + hand * beat * .85 + heavy * 7 + wrist * .7));                       // pulling out of a dive bends the tips up
      const q = [mul(rot(Y, -o * n.curl * 40), this.foldTo(spread, shut)), Quaternion.Slerp(fore, mul(this.bend(68), this.lift(2)), shut), Quaternion.Slerp(tip, mul(this.bend(10), this.lift(-4)), shut)];                      // (curled up, the shoulders turn: the wings stay along her sides)
      ['Wing_Arm_', 'Wing_Fore_', 'Wing_Hand_'].forEach((b, i) => this.bone(b + S).rotationQuaternion.copyFrom(o > 0 ? q[i] : mirror(q[i])));
      this.bone('Wing_Arm_' + S).scaling.setAll(1 - .40 * shut); this.bone('Wing_Hand_' + S).scaling.setAll(1 - .16 * shut); (this.closed = this.closed || {})[o] = shut; }                                             // closed wings get smaller: her real feathers would slide under each other
    this.quills.tick(dt, o => ({ push: lag => -Math.cos(p - lag) * beat, rising: fold2, load: heavy + 1.5 * n.air * (1 - clamp((m.speed - 45) / 40)), shut: this.closed[o], spread: n.spread - fold2 * .5, wind: n.air * clamp((m.speed - 20) / 60), jolt: clamp(-this.heave * .5, -9, 9), ruffle: this.ruffle, air: clamp(this.air.length() / 12), lift: clamp(this.air.z * 1.2, 0, 14) * this.closed[o] })); }

  // ---- THE BODY IN THE AIR
  fly(dt) { const n = this.now, m = this.motion, a = n.air, G = m.gallop, p = this.phase, T = m.turn, beat = n.beat * (.35 + .65 * this.effort), at = o => Math.cos(p - 3.9 - o), back = G * at(0) - n.coil * 1.15, dip = -Math.cos(p) * beat * .10, yaw = d => rot(Y, T * d), heavy = clamp(m.load - 1, -.8, 2.2);
    this.rock = G * 3.2 * at(.9);
    // the back curls and stretches; the wave runs from the hips to the shoulders. In a turn the hips swing out a little and he bends round the inside leg, like a horse
    this.put('Hips', mul(yaw(-6), rot(Z, m.rollRate * -3), rot(X, dip * .3 + n.arch * 2 + back * 15 - G * 2 + heavy * 2)), a); this.put('Spine', mul(yaw(6), rot(Z, m.rollRate * 2), rot(X, -dip * .3 - back * 18 + G * 2)), a); this.put('Chest', mul(yaw(9), rot(X, -dip * .3 - G * 12 * at(.35))), a);
    // neck: pumps with the stride, but the head stays level (BeastBody.gaze puts the looking on top)
    const nod = -n.neck - n.coil * 14 + m.climb * 14 + dip * .8 + G * 14 * at(.6); this.put('Neck1', rot(X, 10 + nod * .4), a); this.put('Neck2', rot(X, 8 + nod * .3), a); this.put('Head', rot(X, -10 + nod * .4), a);
    this.legs(a, G, p, m); this.tailFly(dt, a, G, p, beat, m); }

  legs(a, G, p, m) { const n = this.now, k = n.claws, l = n.reach, w = Math.max(0, 1 - k - l), mix = (tuck, claw, reach) => tuck * w + claw * k + reach * l, c = n.coil * w, R = Math.max(G * w, c), slow = smooth(-m.surge * 1.1) * w, pull = smooth((m.load - 1.1) * .8) * w, tight = clamp((m.speed - 40) / 40) * w * (1 - R);
    for (const o of [1, -1]) { const S = o > 0 ? 'L' : 'R', x = Math.max(0, m.turn * o), inside = x * x / (x + .22) * 1.2 * w, idle = seed => wander(this.t * .8, seed + o) * 6 * (1 - R * .6), leads = .5 + .5 * this.lead * o;
      const when = ([trail, lead], seed) => (trail + (lead - trail) * leads) * Math.PI * 2 + wander(this.t * .9, seed + o * 1.7) * .16, stretch = seed => 1 + wander(this.t * .7, seed + o) * .13;       // no two strides are quite the same
      // FORELEGS: f = reaching (+1) or pulled back (-1), fs = how fast it swings forward (it folds while it does)
      const wf = when(BEATS.Front, 41), at = x => Math.cos(p - 3.9 - x), f = (at(wf) * stretch(43)) * (1 - c) - .95 * c, fs = Math.max(0, at(wf + 1.57)) ** 2, fl = at(wf + .62), run = (still, go) => still + (go - still) * R;
      this.put('Front_Upper_' + S, mul(rot(Z, o * mix(2, 10, 4) + o * inside * 5), rot(X, run(mix(-38, -44, -44) + idle(50), -26 - f * 48) + pull * 10)), a); this.put('Front_Lower_' + S, rot(X, run(mix(96, -8, 8) + idle(52), 34 - fl * 26 + fs * 50)), a); this.put('Front_Pastern_' + S, rot(X, run(mix(38, -34, -10), 16 - fl * 24 + fs * 32)), a); this.put('Front_Paw_' + S, rot(X, run(mix(20, -38, -8) + idle(54), 14 - fl * 28)), a);
      // HIND LEGS: h = gathered under him (+1) or kicked out behind (-1). On top of that they steer: the inside one hangs out in the wind, both swing forward to brake,
      // both drop when he pulls up, both press together and point back at speed, and they swing against every lean
      const wh = when(BEATS.Hind, 61), hx = (-at(wh) * stretch(63)) * (1 - c) + .95 * c, hs = Math.max(0, at(wh + 1.57 + Math.PI)) ** 2, hl = -at(wh + .55), out = o * (mix(3, 9, 4) + inside * 17 - tight * 3) - m.rollRate * 11, fwd = inside * 34 + slow * 40 + pull * 20;
      this.put('Hind_Upper_' + S, mul(rot(Z, out), rot(X, run(mix(46, -30, -14) + idle(70) + tight * 8, 14 - hx * 50) - fwd)), a); this.put('Hind_Lower_' + S, rot(X, run(mix(-4, 22, 4) + idle(72), 14 + hl * 20 + hs * 32) + fwd * .45), a);
      this.put('Hind_Pastern_' + S, rot(X, run(mix(26, -34, -6), 6 - hl * 26 - hs * 16) - fwd * .5), a); this.put('Hind_Paw_' + S, rot(X, run(mix(44, -30, 4) + idle(74), 22 - hl * 32) - fwd * .8), a); } }                                           // (toes open where he brakes)

  // the tail: aims where it's needed, then the chain in BeastBody makes every joint follow the one before
  tailFly(dt, a, G, p, beat, m) { const n = this.now, swing = m.rollRate * 26 + (m.ahead - m.turn) * 22 - m.turn * 8, lift = n.tail * .5 - m.climb * 10 - clamp(m.load - 1, -1, 2) * 9 - clamp(-m.surge) * 16 + Math.sin(p - .5) * beat * .14 + G * 10 * Math.cos(p - 5.1);
    this.tail(dt, a, { yaw: clamp(swing, -38, 38) + wander(this.t * .8, 80) * 5, pitch: lift, base: 46, curve: [8, 8, -12, -12, -12], curl: wander(this.t * .5, 82) * 5, quick: 9 }); }

  // ---- UP ON HIS HIND LEGS, like a horse. The hips turn, the hind legs turn back by the same amount so his feet stay put, the forelegs paw the air in turn
  rearUp() { const r = this.now.rear, t = this.t, up = 52 + Math.sin(t * 2.4) * 3; this.put('Hips', mul(rot(Y, wander(t, 90) * 5), rot(X, -up)), r); this.put('Spine', rot(X, -6), r); this.put('Chest', mul(rot(Y, wander(t, 91) * 7), rot(X, 4)), r); this.put('Neck1', rot(X, 14), r); this.put('Neck2', rot(X, 14), r); this.put('Head', mul(rot(Y, Math.sin(t * 3.1) * 8), rot(X, 16)), r);
    for (const o of [1, -1]) { const S = o > 0 ? 'L' : 'R', q = t * 6.2 + (o > 0 ? 0 : 2.6), paw = Math.sin(q), late = Math.sin(q - .7), step = wander(t * 1.4, 95 + o) * 5;                                                                    // (the forelegs strike one after the other, not like a clock)
      this.put('Hind_Upper_' + S, mul(rot(Z, o * 6), rot(X, up - 14 + step)), r); this.put('Hind_Lower_' + S, rot(X, 6 - step), r); this.put('Hind_Pastern_' + S, rot(X, 6), r); this.put('Hind_Paw_' + S, rot(X, 4), r);
      this.put('Front_Upper_' + S, mul(rot(Z, o * 7), rot(X, -34 + paw * 22)), r); this.put('Front_Lower_' + S, rot(X, 52 - late * 34), r); this.put('Front_Pastern_' + S, rot(X, 22 - late * 14), r); this.put('Front_Paw_' + S, rot(X, 18 - late * 10), r); }
    for (let i = 1; i < 7; i++) this.put('Tail' + i, mul(rot(Y, Math.sin(t * 3.3 - i * .7) * 7), rot(X, i === 1 ? 74 : i < 4 ? 6 : -10 + Math.sin(t * 5 - i) * 5)), r); }
  // ---- DOWN on bent legs: before a jump, and to soak up a landing (skree.js lowers him to meet the ground)
  crouchDown() { const k = this.now.crouch; for (const S of 'LR') { this.add('Front_Upper_' + S, rot(X, 24), k); this.add('Front_Lower_' + S, rot(X, -46), k); this.add('Front_Pastern_' + S, rot(X, 24), k); this.add('Hind_Upper_' + S, rot(X, -26), k); this.add('Hind_Lower_' + S, rot(X, 44), k); this.add('Hind_Pastern_' + S, rot(X, -20), k); } this.add('Neck1', rot(X, 10), k); }
  // ---- ON FOOT. The paws belong to Gait.js; this is everything above them: the back works with the stride, and he can go low, bow, wiggle and tilt his head
  get drop() { const n = this.now, g = this.gait; return (n.prowl * 1.35 + n.bow * 1.0 + n.lie * (3.45 + Math.sin(this.t * 1.25) * .06) + n.stretch * .9 + n.sit * SIT.drop + (g ? g.gallop * (.62 + .26 * Math.sin(g.cycle * Math.PI * 2 - 1.2)) + (this.way || 0) * .34 : 0)) * (1 - n.air); }                      // how far his body comes down (metres)
  onFoot() { const n = this.now, g = this.gait, k = 1 - n.air, c = (g?.cycle || 0) * Math.PI * 2, go = (g?.moving || 0) * (g?.k || 0), run = (g?.gallop || 0) * go, walk = go - run, t = this.t, B = n.bow, P = n.prowl, C = n.curl, H = n.stretch, L = n.lie * n.curl, air = Math.sin(t * 1.25);
    this.way = (this.way || 0) + (go - (this.way || 0)) * .12; const w = this.way * (1 - run);
    const own = k * (g?.k || 0);                      // (hips and spine: no clip moves them on foot, so they are set, not added to)
    this.put('Hips', mul(rot(Y, w * 3.2 * Math.sin(c) + n.wiggle * Math.sin(t * 19) * 5 - C * 12), rot(Z, w * 2.4 * Math.sin(c + .6) + C * 7), rot(X, run * 9 * Math.cos(c + .5) + B * 9 - P * 3 + H * 13 - n.sit * SIT.back)), own); this.put('Spine', mul(rot(Y, w * -4 * Math.sin(c) + C * 18), rot(X, run * -11 * Math.cos(c + .9) + B * 5)), own); this.add('Chest', mul(rot(Y, w * -2 * Math.sin(c) + C * 20), rot(X, run * -4 * Math.cos(c + 1.6) + B * 6 + P * 5 + H * 5 + air * 1.6 * n.lie)), k);
    const nod = w * 3.5 * Math.sin(c * 2) + run * 7 * Math.cos(c + 1.3); if (n.sit > .01) { this.add('Neck1', rot(X, 11 * n.sit), k); this.add('Head', rot(X, 11 * n.sit), k); } this.add('Neck1', mul(rot(Y, C * 34), rot(X, L * 62 + H * 6 + air * L * 1.2)), k); this.add('Neck2', mul(rot(Y, C * 36), rot(X, L * 46)), k); this.add('Head', mul(rot(Y, C * 16), rot(X, L * -52 - H * 10)), k); this.add('Neck1', rot(X, B * 44 + P * 34 + nod + run * 16), k); this.add('Neck2', rot(X, B * 34 + P * 14 + nod * .4 + run * 6), k); this.add('Head', mul(rot(Z, n.tilt * 26), rot(X, -B * 40 - P * 44 - nod * .8 - run * 16)), k);
    // cross: the tail lashes, like any cat's
    if (n.bristle > .01) this.tailBones.forEach((b, i) => this.add(b, rot(Y, Math.sin(t * 4.6 - i * .75) * (3 + i * 3.4) * n.bristle), k));
    // the tail: low and quiet when he creeps, only the tip can't keep still
    if (P + n.wiggle > .01) this.tailBones.forEach((b, i) => this.add(b, mul(rot(Y, Math.sin(t * (n.wiggle > .3 ? 11 : 5) - i * .8) * i * i * (.35 + n.wiggle * .5) * P), rot(X, i === 0 ? 10 * P : 0)), k)); }
  // ---- THE TAIL OFF THE GRASS the rest of the time: a joint whose far end would go into the ground is turned up just enough to skim it, whatever the slope
  liftTail(ground, k) { if (k < .01) return; const line = []; for (let n = this.bone('Tail1').parent; n; n = n.parent) line.unshift(n); for (const b of line) b.computeWorldMatrix(true);
    this.tailBones.forEach((name, i) => { const b = this.bone(name), next = this.bone(this.tailBones[i + 1]), own = next ? next.position.clone() : new Vector3(0, -.03, -.42); b.computeWorldMatrix(true); const p = b.getAbsolutePosition(), e = Vector3.TransformCoordinates(own, b.getWorldMatrix()), low = ground(e.x, e.z) + .72 - i * .06; if (e.y >= low) return; const was = b.rotationQuaternion.clone(), y = clamp((low - p.y) / Vector3.Distance(p, e), -.95, .8), f = Math.sqrt(1 - y * y) / (Math.hypot(e.x - p.x, e.z - p.z) || 1); aim(b, own, new Vector3((e.x - p.x) * f, y, (e.z - p.z) * f)); if (k < 1) Quaternion.SlerpToRef(was, b.rotationQuaternion, k, b.rotationQuaternion); b.computeWorldMatrix(true); }); }
  // ---- THE TAIL ON THE GRASS, when she curls up. Called after the paws (skreeLife.js): each joint is pointed along the ground, so it can't sink in, whatever the slope
  layTail(w, ground) { const k = smooth(Math.max(this.now.curl, this.now.sit)); if (k < .99) this.liftTail(ground, (1 - k) * (1 - this.now.air)); if (k < .01) return; let n = this.bone('Tail1').parent; const line = []; for (; n; n = n.parent) line.unshift(n); for (const b of line) b.computeWorldMatrix(true);
    this.tailBones.forEach((name, i) => { const b = this.bone(name), was = b.rotationQuaternion.clone(), next = this.bone(this.tailBones[i + 1]), own = next ? next.position.clone() : this.bone(name).position.clone(); b.computeWorldMatrix(true); const p = b.getAbsolutePosition(), a = w.yaw - (CURL[i] + 4 * Math.sin(this.t * .7 + i)) * Math.PI / 180, long = own.length() * 5, x = Math.sin(a), z = Math.cos(a), low = ground(p.x + x * long, p.z + z * long) + .62 - i * .05, y = clamp((low - p.y) / long, -.85, .5), f = Math.sqrt(1 - y * y); aim(b, own, new Vector3(x * f, y, z * f)); if (k < 1) Quaternion.SlerpToRef(was, b.rotationQuaternion, k, b.rotationQuaternion); b.computeWorldMatrix(true); }); }
  // ---- THE CREST shows his mind: flat in the wind, up when something has his attention
  crest() { const n = this.now, m = this.motion, up = 26 * Math.max(n.bristle, this.power) - 10 - 16 * clamp(m.speed / 60) * n.air + 20 * (this.mind?.alert ?? 0) + 8 * n.rear; for (const o of [1, -1]) this.put('Ear_' + (o > 0 ? 'L' : 'R'), mul(rot(Z, o * (up * -.35)), rot(X, up * .8 + wander(this.t * 2.2, 100 + o) * (.5 + 4 * clamp(this.air.length() / 24)) - clamp(this.air.z * -.5, -14, 10))), 1);
    if (n.jaw > .01) this.put('Jaw', rot(X, 26), Math.min(1, n.jaw * (this.name === 'yawn' || this.name === 'warn' || this.name === 'annoyed' ? 1 : Math.max(n.air, n.rear)))); }
}
