// THE HOLLOW CHOIR (0.73): the island's rogue magicians. Once they were the Watch's own speakers, the ones who said the words that keep the
// Signals lit. They came to believe the dark under the island is a people locked away, and that a Signal sung open sets them free. So they
// follow you: every Signal you take from the Watch, they come to sing open. Fewer than the Watch, each one far stronger, no guns: voice.
//
// Two of them, each with one thing to learn (the fair-fight rule: a clear sign, a beat to react, a way out):
//   CANTOR     keeps away from you and SINGS: a violet word opens in his hand (0.7 s), then three VOICE BOLTS that curve after you, slowly.
//              Step across their path, dash through them, or turn them with the Almighty. Close in and he BLINKS away. Every few seconds he
//              names the ground under your feet: a violet ring that closes for 1.1 s, then the ground answers. Leave the ring.
//   HOLLOW     a blade made of the same violet. Walks you down, fights hand to hand (the dark path), and from up to 10 m he can STEP BEHIND
//              you: his body fades for half a second (that is the tell), and he is at your back, cutting. Turn, guard, or dash as he fades.
// Violet (#7A3CFF) is theirs: the dark path, the dark that listens. Ember stays the Watch's.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';

export const CHOIR = {
  cantor: { sings: true, hp: 220, near: 11, far: 19, run: 3.6, sing: .7, volley: 3, gap: .2, cd: [2.2, 3.6], orb: { speed: 17, turn: 1.1, dmg: 16, life: 3.2 }, ring: { cd: 7, tell: 1.1, r: 2.3, dmg: 26 }, blink: [9, 14] },
  // 0.75 THE FIRST VOICE: a cantor who has sung longer than any of them. Five bolts a song (seven when she's hurt), the ring more often,
  // and the VERSE (game/mission.js): waves of song running out along the ground in time, a beat apart. Jump each one on the beat.
  voice: { hp: 1400, near: 9, far: 16, run: 3.4, sing: .9, volley: 5, gap: .15, cd: [2.4, 3.4], ring: { cd: 5 }, blink: [8, 12], sings: true },
  hollow: { hp: 280, near: 1.6, far: 3, run: 5.0, step: { cd: 6, tell: .5, max: 10, min: 3.5, dmg: 28 } },
};
const VIOLET = new Color3(.48, .24, 1), PALE = new Color3(.82, .70, 1);

export function makeChoir(scene, world, player, base, opt = {}) {
  const sound = (...a) => opt.sound?.(...a);   // (glyphs, zap and the world's damage are read when needed: combat.js makes them after us)
  const glow = (n, c, a = 1) => { const m = new StandardMaterial(n, scene); m.disableLighting = true; m.emissiveColor = c.clone(); m.alpha = a; m.fogEnabled = false; return m; };
  // ---- the voice bolts: a bright core in a soft shell
  const orbMat = glow('choirOrb', PALE), haloMat = glow('choirHalo', VIOLET, .35); haloMat.backFaceCulling = false;
  const orbs = Array.from({ length: 12 }, () => { const m = CreateSphere('choirOrb', { diameter: .22, segments: 6 }, scene), h = CreateSphere('choirOrbH', { diameter: .55, segments: 6 }, scene);
    m.material = orbMat; h.material = haloMat; h.parent = m; for (const x of [m, h]) { x.isPickable = false; } m.setEnabled(false); return { m, p: new Vector3(), v: new Vector3(), life: 0, from: null, mine: false }; });
  // ---- the ring on the ground
  const ringMat = glow('choirRing', VIOLET, .8), rings = [0, 1].map(() => { const r = CreateTorus('choirRing', { diameter: 2, thickness: .07, tessellation: 28 }, scene); r.material = ringMat; r.isPickable = false; r.setEnabled(false); return { m: r, t: -1, at: new Vector3() }; });
  const pillar = CreateCylinder('choirPillar', { height: 6, diameterTop: 0, diameterBottom: 1, tessellation: 18 }, scene); const pm = glow('choirPillar', PALE, .55); pillar.material = pm; pillar.isPickable = false; pillar.setEnabled(false); let pillarT = -1;
  const heroAt = (h = 1.1) => new Vector3(player.pos.x, player.pos.y + h, player.pos.z);
  const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

  // the blade: a long thin leaf of violet light in his right hand
  function blade(f) { const hand = f.nodes['hand_r_' + f.tag]; if (!hand || f.blade) return; const P = [], I = [];
    const prof = [[0, .018], [.06, .028], [.55, .036], [.86, .022], [.98, 0]]; for (const [y, w] of prof) P.push(-w, y, 0, w, y, 0); for (let i = 0; i < prof.length - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    const m = new Mesh('choirBlade', scene), vd = new VertexData(); vd.positions = P; vd.indices = I; vd.applyToMesh(m); const bm = glow('choirBladeM', PALE); bm.backFaceCulling = false; m.material = bm; m.isPickable = false;
    m.parent = hand; m.position.set(-.03, .08, 0); m.rotation.set(0, 0, 0); m.scaling.setAll(1 / (f.k || 1)); f.blade = m; }

  function free(x, z, y) { return base.free(x, z, y); }
  function spotAway(f, lo, hi) { const H = player.pos; for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283, d = lo + Math.random() * (hi - lo), x = H.x + Math.sin(a) * d, z = H.z + Math.cos(a) * d, y = world.groundAt(x, z); if (free(x, z, y) && base.clear(new Vector3(x, y + 1.6, z), heroAt(1.4))) return { x, z }; } return null; }
  function teleport(f, x, z) { const p = f.ch.root.position; opt.zap?.shatter?.(p.add(new Vector3(0, 1.1, 0)), p, 6, .5, [[.48, .24, 1], [.82, .7, 1]]); opt.glyphs?.star(p.add(new Vector3(0, 1.1, 0)), 1.2, 'dark', .6);
    f.off2 += x - p.x; f.z += z - p.z; f.stand?.(); const q = f.ch.root.position; opt.glyphs?.star(q.add(new Vector3(0, 1.1, 0)), 1.4, 'dark', .8); sound('choirBlink', 1, q); }

  function cast(f) { const m = f.ch.nodes['hand_l_' + f.ch.tag]?.getAbsolutePosition() || f.ch.root.position.add(new Vector3(0, 1.4, 0)), C = CHOIR.cantor.orb;
    const o = orbs.find(q => q.life <= 0); if (!o) return; o.p.copyFrom(m); heroAt(1.2).subtractToRef(m, o.v); o.v.normalize(); const sd = (f.volleyI - ((f.volley || CHOIR[f.role]?.volley || 3) - 1) / 2) * .26; const s = Math.sin(sd), c = Math.cos(sd); o.v.set(o.v.x * c + o.v.z * s, o.v.y + .12, -o.v.x * s + o.v.z * c).normalize().scaleInPlace(C.speed);
    o.life = C.life; o.near = undefined; o.hit = false; o.from = f; o.mine = false; o.m.position.copyFrom(m); o.m.setEnabled(true); sound('choirOrb', .8, m); }
  function updateOrbs(dt) {   // (a bolt bends harder as it closes: a dash or a side step still beats it)
    for (const o of orbs) { if (o.life <= 0) continue; const T = dt * (player.timeAt?.(o.p) ?? 1); o.life -= T;
      if (!o.mine) { const want = heroAt(1.1).subtract(o.p).normalize().scale(o.v.length()), dd = Vector3.Distance(o.p, heroAt(1.1)), k = Math.min(1, CHOIR.cantor.orb.turn * (dd < 6 ? 4 : 1) * T); o.v.scaleInPlace(1 - k).addInPlace(want.scale(k)).normalize().scaleInPlace(CHOIR.cantor.orb.speed); }
      const next = o.p.add(o.v.scale(T)), stop = base.reach(o.p, next);
      // turned by the Almighty or the loaded fist: back at whoever sang it
      const W = player.ward; if (W && !o.mine && Vector3.Distance(next, W.at) < W.r) { o.mine = true; o.v = (o.from ? o.from.ch.root.position.add(new Vector3(0, 1.1, 0)) : o.p).subtract(next).normalize().scale(CHOIR.cantor.orb.speed * 1.5); o.life = 2; player.onReflect?.(next.clone(), W.k); }
      if (o.mine) { for (const f of base.foesAll()) { if (f.dead || f.parked) continue; if (Vector3.Distance(next, f.ch.root.position.add(new Vector3(0, 1.1, 0))) < .7) { player.onReflectHit?.(f, 45, next.clone()); o.life = 0; break; } } }
      else if (o.near === undefined) o.near = 9; { const dn = Vector3.Distance(next, heroAt(1.0)); if (dn > o.near + .3 && o.near < 1.4 && !(player.rollT > 0) && !(player.dodgeT > 0)) o.hit = true; o.near = Math.min(o.near, dn); }
      if (o.hit || Vector3.Distance(next, heroAt(1.0)) < .9 && !(player.rollT > 0) && !(player.dodgeT > 0)) { player.vitals?.hurt(CHOIR.cantor.orb.dmg, o.from?.ch.root.position || o.p); o.life = 0; sound('choirHit', 1, next); opt.glyphs?.star(next, .7, 'dark', .5); }
      if (stop < 1 && o.life > 0) { o.life = 0; opt.glyphs?.star(o.p, .6, 'dark', .3); opt.damage?.mark?.(o.p, o.v.scale(-1).normalize(), .8, [.6, .4, 1]); }
      o.p.copyFrom(next); if (o.life <= 0) o.m.setEnabled(false); else { o.m.position.copyFrom(o.p); const s = 1 + .15 * Math.sin(o.life * 30); o.m.scaling.setAll(s); } } }
  function updateRings(dt) {
    for (const r of rings) { if (r.t < 0) continue; r.t += dt; const C = CHOIR.cantor.ring, k = Math.min(1, r.t / C.tell); r.m.position.copyFrom(r.at); r.m.position.y = world.groundAt(r.at.x, r.at.z) + .06; r.m.scaling.set(C.r * (1.6 - .6 * k), 1, C.r * (1.6 - .6 * k)); ringMat.alpha = .35 + .55 * k * (.6 + .4 * Math.sin(r.t * 30));
      if (r.t >= C.tell) { r.t = -1; r.m.setEnabled(false); pillar.position.copyFrom(r.m.position).addInPlace(new Vector3(0, 3, 0)); pillar.scaling.set(C.r * 2, 1, C.r * 2); pillar.setEnabled(true); pillarT = 0; sound('choirRise', 1, r.at);
        if (Math.hypot(player.pos.x - r.at.x, player.pos.z - r.at.z) < C.r && player.pos.y - world.groundAt(r.at.x, r.at.z) < 1.6 && !(player.dodgeT > 0)) { player.vitals?.hurt(C.dmg, r.at); player.knock?.(0, 0, 0, 7); }
        opt.damage?.ground?.(r.at, .55); } }
    if (pillarT >= 0) { pillarT += dt; pm.alpha = .55 * (1 - pillarT / .45); pillar.scaling.y = 1 + pillarT * 2; if (pillarT > .45) { pillarT = -1; pillar.setEnabled(false); } } }

  // ---- how a choir member thinks. True = he did something this frame (character.js then doesn't walk his patrol)
  function think(f, dt, foes) {
    const C = CHOIR[f.role], p = f.ch.root.position, H = heroAt(1.4), dx = H.x - p.x, dz = H.z - p.z, d = Math.hypot(dx, dz);
    if ((f.lookT = (f.lookT || 0) - dt) <= 0) { f.lookT = .2; f.sees = !player.vitals?.down && d < 50 && base.clear(new Vector3(p.x, p.y + 1.6, p.z), H); }
    if (f.sees && f.mind === 'patrol') { f.mind = 'fight'; f.wait = .6; sound('choirSee', .9, p); }
    if (f.mind === 'patrol') return false;
    if (player.vitals?.down) { f.gait(0); return true; }
    f.cd = (f.cd ?? 1) - dt;
    if (C.sings) {
      if (f.sing > 0) { f.gait(0); f.turn(Math.atan2(dx, dz), dt, 9); if ((f.sing -= dt) <= 0) { f.volleyI = 0; f.volleyT = 0; } return true; }
      if (f.volleyI !== undefined && f.volleyI < (f.volley || C.volley)) { f.gait(0); f.turn(Math.atan2(dx, dz), dt, 9); if ((f.volleyT -= dt) <= 0) { cast(f); f.volleyI++; f.volleyT = C.gap; if (f.volleyI >= (f.volley || C.volley)) { f.volleyI = undefined; f.cd = C.cd[0] + Math.random() * (C.cd[1] - C.cd[0]); } } return true; }
      // too close: gone
      if ((d < 5.5 || (f.hurtSince ?? 0) > 70) && (f.blinkCd = (f.blinkCd ?? 0) - dt) <= 0) { const s = spotAway(f, ...C.blink); if (s) { teleport(f, s.x, s.z); f.blinkCd = 3.5; f.hurtSince = 0; } }
      // the ring under your feet
      if ((f.ringCd = (f.ringCd ?? 3 + Math.random() * 3) - dt) <= 0 && d < 22 && f.sees) { const r = rings.find(q => q.t < 0); if (r) { r.t = 0; r.at.copyFrom(player.pos); r.m.setEnabled(true); f.ringCd = (C.ring?.cd ?? 7) + Math.random() * 2; sound('choirRing', 1, player.pos); opt.glyphs?.say('deri', H.add(new Vector3(0, .9, 0)), new Vector3(0, 1, 0), { colour: 'dark', r: .5, k: .7, hold: .5 }); } }
      if (f.cd <= 0 && f.sees) { f.sing = C.sing; const hand = f.ch.nodes['hand_l_' + f.ch.tag]; const at = hand ? hand.getAbsolutePosition() : p.add(new Vector3(0, 1.4, 0)); opt.glyphs?.say('rilu deri', at, H.subtract(at), { colour: 'dark', r: .42, k: .8, hold: C.sing, follow: () => f.sing > 0 && hand ? { at: hand.getAbsolutePosition(), dir: heroAt(1.4).subtract(hand.getAbsolutePosition()) } : null }); sound('tell', .7, p); f.upper?.('Spell_Simple_Shoot'); return true; }
      // keep his distance
      const want = d < C.near ? -1 : d > C.far ? 1 : 0; if (want) { const a = Math.atan2(dx, dz) + (want < 0 ? Math.PI : 0) + .5 * (f.flank || 1), sp = C.run; const nx = p.x + Math.sin(a) * sp * dt, nz = p.z + Math.cos(a) * sp * dt;
        if (free(nx, nz, world.groundAt(nx, nz))) { f.moveBy(Math.sin(a) * sp * dt, Math.cos(a) * sp * dt); f.turn(Math.atan2(dx, dz), dt, 6); f.gait(sp * (want < 0 ? -1 : 1)); return true; } }
      f.gait(0); f.turn(Math.atan2(dx, dz), dt, 6); return true;
    }
    // HOLLOW
    if (f.fade > 0) { f.gait(0); f.fade -= dt; f.ch.root.getChildMeshes().forEach(m => { if (m.visibility !== undefined) m.visibility = Math.max(.15, f.fade / C.step.tell); });
      if (f.fade <= 0) { f.ch.root.getChildMeshes().forEach(m => { m.visibility = 1; }); const a = player.bodyYaw ?? player.yaw, x = player.pos.x - Math.sin(a) * 1.6, z = player.pos.z - Math.cos(a) * 1.6;
        if (free(x, z, world.groundAt(x, z))) { teleport(f, x, z); f.yaw = Math.atan2(player.pos.x - x, player.pos.z - z); f.fighter?.start?.('hook'); f.stepHit = .3; } f.cd = C.step.cd; } return true; }
    if (f.cd <= 0 && d > C.step.min && d < C.step.max && f.sees) { f.fade = C.step.tell; sound('choirFade', 1, p); opt.glyphs?.star(p.add(new Vector3(0, 1.1, 0)), .9, 'dark', .4); return true; }
    if (d > 2.2) { const a = Math.atan2(dx, dz), sp = d > 6 ? C.run : 2.4, nx = p.x + Math.sin(a) * sp * dt, nz = p.z + Math.cos(a) * sp * dt; if (free(nx, nz, world.groundAt(nx, nz))) { f.moveBy(Math.sin(a) * sp * dt, Math.cos(a) * sp * dt); f.gait(sp); } else f.gait(0); f.turn(a, dt, 8); return true; }
    f.gait(0); f.turn(Math.atan2(dx, dz), dt, 8); return true;   // (in reach: the dark path's fists take over, game/combat.js)
  }
  // the brain a choir member carries: the Watch's eyes and walls, its own mind
  const brain = Object.assign(Object.create(base), { think, stop(f) { f.sing = 0; f.volleyI = undefined; f.fade = 0; f.ch?.root.getChildMeshes().forEach(m => { m.visibility = 1; }); },
    alert(f, at) { if (f.dead) return; if (f.mind === 'patrol') { f.mind = 'fight'; f.wait = .5; } } });
  // the cut after a step behind you lands here (his hands may be busy fighting, and then he isn't thinking)
  function cuts(dt) { for (const f of base.foesAll()) { if (!(f.stepHit > 0) || f.dead) continue; if ((f.stepHit -= dt) <= 0) { const q = f.ch.root.position; if (Math.hypot(player.pos.x - q.x, player.pos.z - q.z) < 2.4 && !(player.dodgeT > 0) && !(player.rollT > 0)) { if (player.meet ? !player.meet(f, { height: 'high' }, CHOIR.hollow.step.dmg, q) : (player.vitals?.hurt(CHOIR.hollow.step.dmg, q), false)) continue;   /* (0.108 a high guard stops it, a fresh one parries it) */ if (!player.meet) sound('struck', .9); opt.glyphs?.star(player.pos.add(new Vector3(0, 1.2, 0)), .9, 'dark', .6); } } } }
  return { brain, blade, update(dt) { updateOrbs(dt); updateRings(dt); cuts(dt); }, orbs, rings, rest() { for (const o of orbs) { o.life = 0; o.m.setEnabled(false); } for (const r of rings) { r.t = -1; r.m.setEnabled(false); } } };
}
