// DUEL (0.103): the choices inside a fist fight. High or low, guard high or low, break it, parry it, and the perfect strike.
// melee.js says how a blow MOVES. This file says what happens when it MEETS somebody. No drawing here and no Babylon, so
// tests/unit/duel.mjs can check every rule on its own.
//
// THE RULES (the whole game in five lines)
//   a HIGH blow is stopped by a high guard, a LOW blow by a low guard; the wrong guard is no guard
//   a HEAVY blow breaks any guard
//   a guard raised just before the blow lands is a PARRY: it stops anything, and he is left wide open
//   press again just as your own blow lands: a PERFECT STRIKE
//   they learn: hit the same height again and again and they will be waiting for it
// 0.106 the ways to stand: name on screen, clip. Only the look changes, never the rules. A new one: pose it in tools/make_low_moves.py and add a line
export const FORMS = [['THE RUNNER', 'M_Stance_Loop'], ['THE INTERCEPTOR', 'M_Stance2_Loop'], ['THE OPEN HAND', 'M_Stance3_Loop']];
export const DUEL = {
  parry: .17,        // s: a guard this fresh when the blow lands is a parry
  spam: .35,         // s: a guard dropped less than this ago is not fresh again (tapping guard over and over is not a parry)
  early: .09,        // s before the blow lands that a press counts as perfect
  late: .12,         // s after it
  power: 2,          // a perfect strike hits this many times as hard
  rest: 2.5,         // s before the next one is possible: it stays an event, and tapping to a steady beat doesn't string them together
  string: 6,         // hits in a row he will take before he covers up: no combo goes on for ever
  open: 1.4,         // s he reels after being parried
  broken: .6,        // s before a broken guard can be raised again
  lock: 4.5, loose: 8,   // m: the fight takes hold of him this near, and lets go this far
  look: .85,         // rad of quick looking away that lets go of him (or takes the next man)
  read: [.22, .14, .72],  // how often he guards: to begin with, more for every blow at the same height, at most
  commit: .36, aim: .92,  // s before it lands that a trooper stops following you, and how square to you it must then be (cos): a sidestep beats all but the hook
  gap: .72,          // m: two bodies never get closer than this: they are solid, they push each other apart
  hold: .7,          // s he keeps a guard up
  // 0.108 IN THE OPEN WORLD, where there are many of them and you may want to leave
  keep: [1.95, 2.8], // m: how far off the one you are fighting stands, and the others round you, waiting their turn
  many: 3,           // at most this many fight hand to hand at once; the rest keep to their guns
  turn: .4,          // s of quiet between one man's blows and the next man's: they take turns, so every blow can be read and answered
  idle: 6,           // s with no blow from either side and the fight lets go of him
  leave: [1.6, 1.8], free: 1.6,   // pull back for this long (s) and be this far off (m): you have walked away, and for `free` s nobody takes hold of you again
};


// what a blow does. blow: { height: 'high' | 'low', heavy }, guard: null | 'high' | 'low', fresh: s since the guard went up
export function judge(blow, guard, fresh = 9) {
  if (guard && fresh <= DUEL.parry) return 'parry';
  if (blow.heavy) return guard ? 'break' : 'hit';
  return guard && guard === (blow.height || 'high') ? 'block' : 'hit';
}

// what one fighter has learnt about you: your last few blows, and so how likely he is to guard and where
export function makeHabit() {
  let last = [];
  return {
    saw(height) { last = [...last, height].slice(-5); },
    forget() { last = []; },
    // -> null (he doesn't see it coming) or the height he guards. r1, r2: two dice, 0..1
    guess(r1, r2) {
      let run = 0; for (let i = last.length - 1; i >= 0 && last[i] === last[last.length - 1]; i--) run++;
      const [base, more, most] = DUEL.read; if (r1 > Math.min(most, base + more * Math.max(0, run - 1))) return null;
      const low = last.filter(h => h === 'low').length / (last.length || 1); return r2 < .15 + .7 * low ? 'low' : 'high'; },
  };
}

// the timing of the second press. One go per blow: a press that comes too early spends it, so hammering the button doesn't work
export function makePerfect() {
  let now = 0, spent = false, armed = false, landed = -9, ready = 0;
  return {
    begin() { spent = armed = false; landed = -9; },              // a new blow has started
    // a press. toHit: s until the blow lands (-1 = nothing left to land). -> 'late' when it turns a blow that has just landed into a perfect one
    press(toHit) { if (now < ready) return null; if (toHit >= 0) { if (toHit <= DUEL.early && !spent) armed = true; else spent = true; return null; }
      if (!spent && now - landed <= DUEL.late) { spent = true; landed = -9; ready = now + DUEL.rest; return 'late'; } return null; },
    land(hit = true) { const p = armed; armed = false; if (p) { spent = true; if (hit) ready = now + DUEL.rest; } landed = p ? -9 : now; return p; },   // the blow lands: was the press already there?
    tick(dt) { now += dt; },
  };
}

// THE FIGHT TAKES HOLD: his body and the camera stay on one opponent, so left and right walk round him, forward and back change the distance.
// P: the player, foes: everybody. Look away quickly and it lets go, or takes the man you looked at.
export function makeLock(P, input, foes, crowd = false) {   // crowd: the open world (0.108)
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), at = f => f.ch.root.position;
  let foe = null, away = 0, rest = 0, quiet = 0, back = 0;
  const far = f => Math.hypot(at(f).x - P.pos.x, at(f).z - P.pos.z), bearing = f => Math.atan2(at(f).x - P.pos.x, at(f).z - P.pos.z);
  const fit = f => f && !f.dead && !f.parked && !f.off;
  const nearest = (max, cone) => foes.filter(f => fit(f) && far(f) < max && Math.abs(wrap(bearing(f) - P.yaw)) < cone).sort((a, b) => far(a) - far(b))[0] || null;
  const L = {
    get foe() { return foe; },
    take(f, now = false) { if (fit(f) && (rest <= 0 || now) && far(f) < DUEL.loose) { if (f !== foe) back = 0; foe = f; away = 0; quiet = 0; } },
    near(cone = 1.4) { if (!foe) L.take(nearest(DUEL.lock, cone)); quiet = 0; return foe; },
    drop() { if (foe) input.crouch = false; foe = null; away = 0; },
    // once a frame, from inside player.js, after the look has been read (dx: how far he looked) and before he moves
    steer(dt, dx) {
      rest = Math.max(0, rest - dt); P.lockOn = null; if (!foe) return;
      // 0.108 he is down: the next one who is on you, if he is roughly in front. Nothing happening, or you back away from it: it is over
      if (crowd) { if (foe.dead) { const n = foes.filter(f => f.eng && fit(f) && far(f) < DUEL.lock && Math.abs(wrap(bearing(f) - P.yaw)) < 1.2).sort((a, b) => far(a) - far(b))[0]; if (n) { foe = n; quiet = back = 0; } }
        quiet += dt; back = input.move.y < -.5 ? back + dt : 0; if (quiet > DUEL.idle || back > DUEL.leave[0] && far(foe) > DUEL.leave[1] || Math.abs(at(foe).y - P.pos.y) > 2.2) { const left = back > DUEL.leave[0]; L.drop(); back = 0; rest = left ? DUEL.free : .3; return; } }
      const h = P.ch.holster; if (!fit(foe) || far(foe) > DUEL.loose || P.mode !== 'walk' || P.rush || P.aiming || (h && h.inHand) || P.vitals.down) { L.drop(); return; }
      away = away * Math.exp(-dt / .25) + dx;
      if (Math.abs(away) > DUEL.look) { const s = Math.sign(away), next = foes.filter(f => f !== foe && fit(f) && far(f) < DUEL.lock && wrap(bearing(f) - bearing(foe)) * s > 0).sort((a, b) => far(a) - far(b))[0]; if (next) { foe = next; away = 0; } else { L.drop(); rest = .6; } return; }
      P.lockOn = foe; input.crouch = !!input.crouchHeld;            // (squared up, crouch is held, not switched on: let go and he stands)
      P.yaw += wrap(bearing(foe) - P.yaw) * (1 - Math.exp(-dt * (far(foe) < 1 ? 5 : 11))); P.pitch += (.10 - P.pitch) * (1 - Math.exp(-dt * 5));
    },
  };
  return L;
}

// HOW A MAN WHO FIGHTS YOU MOVES (0.103 in the ring, 0.108 everywhere): he comes to arm's length and a step, and circles, now one way, now the other.
// He gathers speed and loses it: nobody changes direction in a frame. free(x, z, y): may he stand there. o.keep: how far off he stays, o.others: who else is round you
export function makeCircler(P, free = () => true) {
  return (f, dt, o = {}) => { const p = f.root.position, dx = P.pos.x - p.x, dz = P.pos.z - p.z, d = Math.hypot(dx, dz) || 1, keep = o.keep ?? DUEL.keep[0]; f.turn(Math.atan2(dx, dz), dt, 9);
    if ((f.sideT = (f.sideT ?? 0) - dt) <= 0) { f.sideT = 1 + Math.random() * 1.8; f.side = Math.random() < .3 ? 0 : -f.side || 1; }
    let round = 0; if (o.front !== undefined) { const a = Math.atan2(-dx, -dz) - o.front, w = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(w) > 1.05) round = Math.sign(w) * 1.5; }   // (o.front: which way you look: the others come round into view, nobody waits behind your back)
    const close = d > keep ? Math.min(2.6, (d - keep) * 2.4) : d < keep - .6 ? -1.4 : 0, s = round || (d < keep + 1.05 ? (f.side ?? 1) * .75 : 0), e = 1 - Math.exp(-dt / .11); let x = (dx * close + dz * s) / d, z = (dz * close - dx * s) / d;
    for (const g of o.others || []) { if (g === f || g.dead) continue; const q = g.root.position, ax = p.x - q.x, az = p.z - q.z, l = Math.hypot(ax, az) || .01; if (l < 1.5) { x += ax / l * (1.5 - l) * 2.2; z += az / l * (1.5 - l) * 2.2; } }   // (they give each other room)
    f.wx = (f.wx || 0) + (x - (f.wx || 0)) * e; f.wz = (f.wz || 0) + (z - (f.wz || 0)) * e;
    if (free(p.x + f.wx * .25, p.z + f.wz * .25, p.y)) f.moveBy(f.wx * dt, f.wz * dt); else { f.wx = f.wz = 0; f.side = -(f.side || 1); f.sideT = 1; }
    f.gait(Math.abs(close) > .3 ? close : Math.abs(s)); return d; };
}
