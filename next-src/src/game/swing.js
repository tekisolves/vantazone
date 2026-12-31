// SWINGING AND BALANCING (28 Dec 2026). Khaya: "rope swings, monkey bar swing, tight rope, narrow walks", quick and superhuman, usable in any fight.
//   BARS    jump near one and he catches it. He swings by himself; pushing the stick drives it higher. JUMP lets go and throws him the way he is moving: let go on the way up
//           for height, at the bottom for distance. Another bar within reach ahead: keep pushing and he goes hand over hand
//   ROPE    the same, on a rope: it swings any way you push
//   LINE    land on it and he walks it, arms out. Sprint and he runs it. It gives under him. Jump, dash and glide work from it as from the ground; CROUCH drops off
// One pendulum for all of it: his weight on a string as long as his arms and body, so it always feels like the same man.
// world.hangs = [{ kind: 'bar', a, b }, { kind: 'rope', at, len }, { kind: 'line', a, b }] with a, b, at = Vector3. Clips: tools/build_anims_v5.mjs
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CONTACT } from '../world/contact.js';
export const SWING = { reach: .85, body: 2.05, g: 19, push: 5.2, drag: .22, max: 1.35, out: 1.18, up: 3.6, next: 3.4, hop: .30, again: .45, line: { walk: 2.6, run: 8.5, wide: .42, sag: .16 } };
const V = (x, y, z) => new Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function makeSwing(P, world, hooks) {
  const S = { on: null, th: 0, w: 0, side: 0, grip: V(0, 0, 0), fwd: V(0, 0, 1), cool: 0, off: null, k: 0, t: 0, y: 0 }; P.swing = S;
  // the point on a bar or line nearest to p, and how far along it that is (0..1)
  const near = (h, p) => { const d = h.b.subtract(h.a), k = clamp(Vector3.Dot(p.subtract(h.a), d) / d.lengthSquared(), 0, 1); return { k, at: h.a.add(d.scale(k)) }; };
  const flat = v => { const f = V(v.x, 0, v.z), l = f.length(); return l > 1e-3 ? f.scaleInPlace(1 / l) : V(Math.sin(P.bodyYaw ?? 0), 0, Math.cos(P.bodyYaw ?? 0)); };
  function grab(h, at) { const v = V(P.vx, P.vy, P.vz); let f = flat(v); if (h.kind === 'bar') { const ax = h.b.subtract(h.a).normalize(), n = V(-ax.z, 0, ax.x); f = n.scale(Vector3.Dot(n, f) < 0 ? -1 : 1); }
    S.on = h; S.t = 0; S.hop = 0; S.fwd.copyFrom(f); S.grip.copyFrom(at); S.len = h.kind === 'rope' ? Vector3.Distance(h.at, at) + SWING.body * .6 : SWING.body; S.top = h.kind === 'rope' ? h.at : S.grip;
    const back = Vector3.Dot(P.pos.add(V(0, 1.1, 0)).subtract(S.top), f); S.th = clamp(Math.asin(clamp(back / S.len, -.95, .95)), -1.1, 1.1); S.w = clamp((Vector3.Dot(v, f) * Math.cos(S.th) + v.y * Math.sin(S.th)) / S.len, -4.2, 4.2);
    P.mode = 'swing'; P.ground = false; P.vx = P.vy = P.vz = 0; P.rush = false; P.rollT = 0; P.bodyYaw = Math.atan2(f.x, f.z); S.off = null; hooks.clip('M_Swing_Loop', S.w < 0 ? .1 : .55, .9); hooks.sound('grab', .8); }
  function letGo(jump) { const f = S.fwd, v = S.w * S.len * SWING.out, c = Math.cos(S.th), s = Math.sin(S.th); P.vx = f.x * v * c; P.vz = f.z * v * c; P.vy = v * s + (jump ? SWING.up + 1.6 * Math.max(0, c) : 0); P.mode = 'walk'; P.jumpedAir = true; P.sinceGround = 9; P.air = .2; P.jumpSpeed = 5; S.on = null; S.cool = SWING.again; hooks.clear();
    if (jump) { P.jumped = true; hooks.sound('jump', .7); if (S.th > .55 && P.vy > 5) hooks.flip(); } }
  S.drop = () => { if (P.mode === 'swing') letGo(false); };

  // from the walk or a jump: is there something to catch, or a line under his feet?
  S.try = (dt, input) => { S.cool = Math.max(0, S.cool - dt); if (P.mode !== 'walk' || S.cool > 0 || P.knocked > 0 || !world.hangs?.length) return;
    if (!P.ground) { const hand = P.pos.add(V(0, 2.0, 0)).addInPlace(flat(V(P.vx, 0, P.vz)).scaleInPlace(.35)); for (const h of world.hangs) { if (h.kind === 'line') { if (P.vy > .5) continue; const n = near(h, P.pos), d = n.at.subtract(P.pos); if (Math.hypot(d.x, d.z) < (h.wide ?? SWING.line.wide) && d.y > -.25 && d.y < .35) return board(h, n); continue; }
        if (h.kind === 'bar') { const n = near(h, hand); if (Vector3.Distance(n.at, hand) < SWING.reach) return grab(h, n.at); }
        else { const d = V(hand.x - h.at.x, 0, hand.z - h.at.z).length(), low = h.at.y - h.len; if (d < SWING.reach + .15 && hand.y < h.at.y - 1.5 && hand.y > low) return grab(h, V(h.at.x, Math.max(low + .3, hand.y), h.at.z)); } } }
    else for (const h of world.hangs) if (h.kind === 'line') { const n = near(h, P.pos), d = n.at.subtract(P.pos); if (n.k > .002 && n.k < .998 && Math.hypot(d.x, d.z) < (h.wide ?? SWING.line.wide) && Math.abs(d.y) < .3) return board(h, n); } };   // (walking off a roof onto it)
  function board(h, n) { S.on = h; S.t = 0; S.kAt = n.k; const d = h.b.subtract(h.a); S.long = d.length(); S.dir = d.scale(1 / S.long); S.v = P.vx * S.dir.x + P.vz * S.dir.z; S.wob = 0; S.wobV = (P.vx * S.dir.z - P.vz * S.dir.x) * .12; S.y = -clamp(-P.vy * .02, 0, .25); S.yv = clamp(P.vy * .12, -1.6, 0); if (h.stiff) S.y = S.yv = S.wobV = 0; P.mode = 'line'; P.vx = P.vy = P.vz = 0; P.rush = false; S.off = null; hooks.sound('grab', .5); }

  S.update = (dt, input, fwd, right, jumpEdge) => { S.t += dt; const h = S.on; if (!h) { P.mode = 'walk'; return; } const mx = input.move.x, my = input.move.y, want = fwd.scale(my).addInPlace(right.scale(mx)), push = Vector3.Dot(want, S.fwd);
    if (P.mode === 'line') { const L = SWING.line, go = Vector3.Dot(want, S.dir), top = input.sprint ? L.run : L.walk, tv = Math.abs(go) > .15 ? Math.sign(go) * Math.min(1, Math.abs(go) * 1.3) * top : 0; S.v += clamp(tv - S.v, -18 * dt, 18 * dt); S.kAt += S.v * dt / S.long;
      S.wobV += (-S.wob * 46 - S.wobV * 5) * dt + Math.sin(S.t * 7.3) * .10 * dt * (1 + Math.abs(S.v)); S.wob += S.wobV * dt * (h.stiff ? .35 : 1); S.yv += (-S.y * 190 - S.yv * 9) * dt; S.y += S.yv * dt;                    // (it gives and comes back under his weight)
      const k = clamp(S.kAt, 0, 1), sag = Math.sin(Math.PI * k) * (h.sag ?? L.sag),      // (h.sag 0 and h.stiff = a balance beam: it does not give)
        p = h.a.add(h.b.subtract(h.a).scale(k)); P.pos.set(p.x, p.y - sag + S.y, p.z); if (Math.abs(S.v) > .3) S.face = Math.sign(S.v); P.bodyYaw = Math.atan2(S.dir.x * (S.face ?? 1), S.dir.z * (S.face ?? 1)); P.vx = P.vy = P.vz = 0;
      const fast = Math.abs(S.v) > 4; if (fast !== S.fast || S.t === dt) { S.fast = fast; if (fast) hooks.clear(); else hooks.clip('M_Tightrope_Loop', 0, .2); } if (!fast) hooks.rate('M_Tightrope_Loop', Math.max(.12, Math.abs(S.v) / 1.7)); P.lineV = Math.abs(S.v);
      const leave = (vy, c) => { P.mode = 'walk'; P.vx = S.dir.x * S.v; P.vz = S.dir.z * S.v; P.vy = vy; P.ground = false; S.on = null; S.fast = undefined; S.cool = c; hooks.clear(); };
      if (jumpEdge) { leave(8.6, .3); P.jumped = true; P.jumpedAir = true; P.jumpSpeed = Math.abs(S.v); return; } if (input.crouchTap) return leave(-1, .8); if (S.kAt < 0 || S.kAt > 1) { leave(1.2, .35); P.pos.y += .05; P.jumpedAir = false; } return; }
    // hand over hand to the next bar
    if (S.hop > 0) { S.hop -= dt; const u = 1 - Math.max(0, S.hop) / SWING.hop; Vector3.LerpToRef(S.from, S.to, u * u * (3 - 2 * u), S.grip); S.th = S.th0 + (-.35 - S.th0) * u * u * (3 - 2 * u); if (S.hop <= 0) { S.leadHand = S.leadHand === 'l' ? 'r' : 'l'; S.on = S.nextBar; S.w = 1.9; S.th = -.35; hooks.sound('grab', .5); } }
    else { S.w += (-SWING.g / S.len * Math.sin(S.th) + clamp(push, -1, 1) * SWING.push / S.len * (S.w * push > 0 || Math.abs(S.w) < .4 ? 1 : .15) - S.w * SWING.drag) * dt; if (S.t > .8 && Math.abs(push) < .1) S.w *= Math.exp(-dt * .35); S.th += S.w * dt; if (Math.abs(S.th) > SWING.max) { S.th = Math.sign(S.th) * SWING.max; S.w *= .4; }
      if (h.kind === 'rope') { const want2 = flat(want); if (want.length() > .3 && Math.abs(S.w) < 1.4 && Math.abs(S.th) < .35) { S.fwd.addInPlace(want2.scale(Vector3.Dot(want2, S.fwd) < -.2 ? 0 : dt * 5)); S.fwd.normalize(); } S.grip.copyFrom(h.at).addInPlace(S.fwd.scale(Math.sin(S.th) * (S.len - SWING.body * .6))); S.grip.y = h.at.y - Math.cos(S.th) * (S.len - SWING.body * .6); }
      else if (push > .5 && S.w > .2 && S.th > .28) { let best = null, bd = SWING.next; for (const o of world.hangs) if (o !== h && o.kind === 'bar') { const n = near(o, S.grip.add(S.fwd)), d = n.at.subtract(S.grip), a = Vector3.Dot(d, S.fwd); if (a > .8 && a < bd && Math.abs(d.y) < .8) { bd = a; best = [o, n.at]; } } if (best) { S.nextBar = best[0]; S.from = S.grip.clone(); S.to = best[1]; S.hop = S.hopT = SWING.hop; S.th0 = S.th; } } }
    const c = Math.cos(S.th), s = Math.sin(S.th), B = SWING.body; P.pos.set(S.grip.x + S.fwd.x * s * B, S.grip.y - c * B, S.grip.z + S.fwd.z * s * B); P.vx = P.vy = P.vz = 0; P.ground = false; P.bodyYaw = Math.atan2(S.fwd.x, S.fwd.z); P.stam = Math.min(1, (P.stam ?? 1) + dt * .2);
    // his body keeps time with the swing: legs lead on the way forward, trail on the way back
    const T = 2 * Math.PI * Math.sqrt(S.len / SWING.g); hooks.rate('M_Swing_Loop', S.hop > 0 ? 1.6 : clamp(2 / T, .5, 1.6) * (Math.abs(S.w) + Math.abs(S.th) > .15 ? 1 : .15));
    if (jumpEdge) return letGo(true); if (input.crouchTap) return letGo(false); };
  // the rope itself: from its hook through his hands, and it hangs and settles again when he has gone
  S.ropes = dt => { for (const h of world.hangs || []) if (h.mesh) { const a = h.lean || (h.lean = V(0, 0, 0)), v = h.leanV || (h.leanV = V(0, 0, 0)); if (S.on === h) { const n = S.grip.subtract(h.at).normalize(); v.copyFrom(n).subtractInPlace(a).scaleInPlace(1 / Math.max(dt, .004)); v.y = 0; a.set(n.x, 0, n.z); const l = v.length(); if (l > 2) v.scaleInPlace(2 / l); } else { v.x += (-a.x * 2.4 - v.x * .5) * dt; v.z += (-a.z * 2.4 - v.z * .5) * dt; a.x += v.x * dt; a.z += v.z * dt; }
      const y = -Math.sqrt(Math.max(.05, 1 - a.x * a.x - a.z * a.z)); h.mesh.position.set(h.at.x + a.x * h.len / 2, h.at.y + y * h.len / 2, h.at.z + a.z * h.len / 2); h.mesh.rotation.set(Math.atan2(-a.z, -y), 0, Math.asin(clamp(a.x, -1, 1))); } };

  // his hands are ON the bar: the body is moved so that they are, whatever the clip is doing (measured on the pose just shown)
  // (0.126 how far through the swing he really is, for world/hinge.js: x = behind .. in front, v = going back .. going forward, big = how wide it is)
  S.pose = (ch, dt) => { { const w0 = Math.sqrt(SWING.g / Math.max(1, S.len || 2)), amp = Math.max(.12, Math.hypot(S.th, S.w / w0)), H = ch.hang || (ch.hang = { on: 0, x: 0, v: 0, big: 0 }), e = 1 - Math.exp(-dt / .05), real = P.mode === 'swing'; H.on = real ? 1 : 0; if (real) { H.x += (S.th / amp - H.x) * e; H.v += (S.w / w0 / amp - H.v) * e; H.big += (clamp(amp / .9, 0, 1) - H.big) * e; } else H.x = H.v = H.big = 0; }
    const on = P.mode === 'swing' ? 1 : 0; S.k += (on - S.k) * (1 - Math.exp(-dt / .06)); if (P.mode === 'line') { ch.root.rotation.z += clamp(S.wob, -.16, .16); return; } if (!on || S.k < .01) { S.off = null; return; }
    ch.root.rotation.x = -S.th * .62; const L = ch.nodes['upperarm_l_' + ch.tag], R = ch.nodes['upperarm_r_' + ch.tag], K = ch.limbs?.contact; if (!L || !R || !K) return;
    // 0.127 he HANGS: his shoulders are put an arm's length and a hand under the bar, on the line of the pull; world/contact.js then closes his hands on it. (The clip's wrists used to be put on the bar)
    const A = ch.limbs.arm.l.map(x => x.node.getAbsolutePosition()), arm = (Vector3.Distance(A[0], A[1]) + Vector3.Distance(A[1], A[2])) * CONTACT.straight + K.knuckle('l') * K.size('l') * CONTACT.root, w = V(S.fwd.x * Math.sin(S.th), -Math.cos(S.th), S.fwd.z * Math.sin(S.th));
    const mid = L.getAbsolutePosition().add(R.getAbsolutePosition()).scaleInPlace(.5).subtractInPlace(S.last || ch.root.position); if (!S.off) S.off = V(0, 1.45, 0); S.off.addInPlace(mid.subtractInPlace(S.off).scaleInPlace(1 - Math.exp(-dt / .03)));
    const at = S.grip.add(w.scaleInPlace(Math.sqrt(Math.max(.1, arm * arm - (S.on?.kind === 'bar' ? .003 : .02))))).subtractInPlace(S.off); if (at.subtract(ch.root.position).length() < 1.6) Vector3.LerpToRef(ch.root.position, at, S.k, ch.root.position); S.last = (S.last || V(0, 0, 0)).copyFrom(ch.root.position); };
  return S;
}
