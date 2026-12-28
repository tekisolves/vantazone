// KNOCKED LOOSE (28 Dec 2026). Khaya: "when you get knocked down while gripping (not on the ground) you enter a free fall; you break out of it by dash, glide or flying.
// Add a non annoying knockout mechanism."
//
//   LOSING HIS GRIP  on a wall, a ceiling or in the air, anything that throws him, or `grip` damage taken in quick succession, tears him off: he falls, turning over
//   BREAKING IT      dash, jump (= glide), or both (= fly) at any moment of the fall. No meter, no timing, no button mashing: the first press works
//   THE LANDING      pressed something in the last `tech` seconds before the ground: he rolls through it and keeps going (fighting games call it a tech). Pressed nothing: he
//                    lands hard on one knee, `down` seconds. ANY press ends that too. So a player who is awake is never on the floor, and one who isn't loses under a second
// The words DASH / JUMP show the first few times it happens and then never again.
export const TUMBLE = { grip: 24, forget: 11, tech: .3, down: .85, hard: 9, hurt: 6, spin: 5.2, tips: 3 };   // grip: damage; forget: how much of it is forgotten a second; hard: m/s; hurt: a hard landing costs this, never the last of him
const wrapNear = a => Math.round(a / (Math.PI * 2)) * Math.PI * 2, HIP = .95;

export function makeTumble(P, hooks) {
  const T = { on: false, t: 0, a: 0, w: 0, taken: 0, press: 9, hp: null }; let tip = null, shown = 0;
  const hint = on => { if (on && shown < TUMBLE.tips) { shown++; if (!tip) { tip = document.createElement('div'); tip.id = 'tumbleTip'; tip.textContent = 'DASH or JUMP to catch yourself'; tip.style.cssText = 'position:fixed;left:50%;bottom:24%;transform:translateX(-50%);z-index:12;pointer-events:none;color:#f2ede2;font:600 15px/1.2 system-ui;text-shadow:0 1px 3px #000a;transition:opacity .2s;opacity:0'; document.body.appendChild(tip); } tip.style.opacity = 1; } else if (tip) tip.style.opacity = 0; };
  T.start = () => { T.on = true; T.t = 0; T.press = 9; T.taken = 0; T.w = (Math.random() < .5 ? -1 : 1) * TUMBLE.spin; hint(true); };
  function free() { T.on = false; T.w = 0; P.knocked = 0; hooks.clear(); hint(false); }
  // before the moves are read: a press during the fall catches him, and the same press then does what it always does (the dash dashes, the jump opens the glide)
  T.update = (dt, input) => {
    // what he has taken while holding on
    const hp = P.vitals ? P.vitals.hp + P.vitals.shield : null; if (T.hp !== null && hp !== null && hp < T.hp && (P.mode === 'wall' || P.mode === 'climb')) { T.taken += T.hp - hp; if (T.taken > TUMBLE.grip) { const n = P.ww?.n; P.knock(n?.x || 0, n?.z || 0, 6, n && n.y < -.5 ? -2 : 3.2); } }
    T.hp = hp ?? null; T.taken = Math.max(0, T.taken - dt * TUMBLE.forget);
    if (!T.on) { if (T.a) { const to = wrapNear(T.a); T.a += (to - T.a) * (1 - Math.exp(-dt / .07)); if (Math.abs(to - T.a) < .01) T.a = 0; } return; }
    T.t += dt; T.press += dt; const dash = input.roll, jump = input.jump && !P.prevJump; if (dash || jump) T.press = 0;
    if (P.vitals?.down) { free(); return; }
    if (!P.ground) { if (T.t > .12 && (dash || jump)) { free(); if (dash) { P.airDashed = false; P.flashCd = 0; P.rollBuf = .15; } P.air = Math.max(P.air ?? 0, .2); return; }
      P.knocked = Math.max(P.knocked ?? 0, .1); T.w *= Math.exp(-dt * .25); T.a += T.w * dt; return; }
    // the ground
    const v = P.touchV ?? 0, tech = T.press < TUMBLE.tech; free(); P.impact = 0;
    if (tech) { P.flashCd = 0; P.rollBuf = .15; hooks.roll?.(); }
    else if (v > TUMBLE.hard) { P.kneelT = TUMBLE.down; P.crash = true; hooks.crash(Math.min(1, v / 26)); if (P.vitals && P.vitals.hp > TUMBLE.hurt + 5) P.vitals.hurt?.(TUMBLE.hurt); T.hp = null; } };
  // turning over in the air, about his hips
  T.pose = ch => { if (!T.a) return; const r = ch.root.rotation, p = T.a; r.x += p; const y = r.y, lz = Math.sin(p) * HIP; ch.root.position.x -= lz * Math.sin(y); ch.root.position.z -= lz * Math.cos(y); ch.root.position.y += HIP - Math.cos(p) * HIP; };
  return T;
}
