// WRECK (0.88): one rule for everything that can break. FORCE meets TOUGHNESS.
// Every blow in the game has an energy (a bullet .012, a punch ~.2, a full bolt ~.85, the Almighty 1, a full-boost meteor 1.3) and it gets
// weaker with distance. Every thing has a toughness by its nature (explore/fell.js trees, explore/ruin.js buildings, explore/cliffs.js rock).
// Blows ADD UP, so patience breaks what strength can't. Five sizes, small to epic:
//   1 CHIP   2 CRACK (it shows it is weakening)   3 BREAK   4 COLLAPSE (one ink frame)   5 CATACLYSM (ink, a held breath, slow motion)
// The world remembers: damage stays while you are near, and the Signal mends it once you have gone (MEND below).
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { makeScars } from '../explore/scars.js';
import { makeFell, NATURE } from '../explore/fell.js';
import { makeCliffs, onMountain, ROCK } from '../explore/cliffs.js';
import { makeRuin } from '../explore/ruin.js';
import { makeImpact } from './impact.js';
import { CITY, T, scarAt, inRect, roadD, groundCol } from '../explore/land.js';

export const MEND = { far: 95, after: 25 };     // healed when you are this far (m) and it is at least this old (s): never in front of you
export const sizeOf = e => e < .2 ? 1 : e < .45 ? 2 : e < .8 ? 3 : e < 1.12 ? 4 : 5;

export function makeWreck({ scene, engine, world, land, nature, grass, wonder, player, combat, tier, town = null, life = null, sound = () => {} }) {
  const rubble = world.damage, scars = makeScars(scene, land, tier), impact = makeImpact(scene, engine), props = [], inTown = (x, z) => inRect(x / T, z / T, CITY, 1);
  const near = (p, r) => 1 / (1 + (Vector3.Distance(p, player.pos) / r) ** 2), shake = (p, k, r = 14) => { const f = k * near(p, r); player.shake = Math.max(player.shake ?? 0, f); player.ch?.limbs?.human?.shock(f, Math.atan2(p.x - player.pos.x, p.z - player.pos.z)); };   // (0.92 and he answers it: world/human.js)
  world.scarAt = scarAt;
  const relay = () => { grass?.again(); wonder?.again(); nature.again(); };

  const fell = makeFell(scene, nature, world, tier, {
    split: (at, dir, kind, r, en) => { sound('crack', Math.min(1, .5 + r * .4), at); rubble.splinters(at, dir, r, 10 + 12 * r); if (kind === 'giant') sound('groan', 1, at); shake(at, .16 + .1 * r); },
    knock: (at, dir, d) => { sound('wood', .4 + .4 * d, at); rubble.splinters(at, dir.scale(-1), .3, 3 + 4 * d); },
    dust: (p, k) => rubble.puff(new Vector3(p.x, world.groundAt(p.x, p.z) + .2, p.z), k, [.60, .54, .42]),
    thud: (p, k, F) => { sound('timber', .4 + .6 * k, p); shake(p, .2 + .5 * k * Math.min(1.4, F.H / 14), 18); },
    lift: p => rubble.puff(p, .4, [.45, .95, .85]),
    // a trunk coming down: whoever is under it, and whatever it meets
    smash: (F, k, at) => { const w = F.N.r * F.t.s + 1, a = at(1), b = at(F.len * .85), d = b.subtract(a), L2 = d.lengthSquared(), off = q => { const u = Math.max(0, Math.min(1, Vector3.Dot(q.subtract(a), d) / L2)); return Vector3.Distance(q.add(new Vector3(0, .9, 0)), a.add(d.scale(u))); };
      for (const f of combat.foes) if (!f.dead && !f.parked && off(f.ch.root.position) < w + .6) combat.land(f, 60 + 110 * k * Math.min(2, F.H / 13), f.ch.root.position.add(new Vector3(0, 1, 0)), .5 + .4 * k, false, F.dir);
      if (off(player.pos) < w) { player.vitals.hurt(8 + 10 * k * Math.min(1.6, F.H / 13), a); player.knock?.(F.dir.x, F.dir.z, 5, 2.5); }
      for (let l = 3; l < F.len; l += 2.5) { const q = at(l); if (rubble.hit(q, null, .3 + .5 * k, F.dir)) break; } },
  });

  // ---- 0.89 buildings (explore/ruin.js)
  const BR = [.50, .42, .36], BI = [.62, .56, .50]; let hurtT = 0, falling = 0;
  const under = (p, r, dmg, dir) => { for (const f of combat.foes) if (!f.dead && !f.parked) { const q = f.ch.root.position; if (Math.hypot(q.x - p.x, q.z - p.z) < r && q.y < p.y + 1) { const d = q.subtract(p); d.y = 0; d.normalize(); combat.land(f, dmg, q.add(new Vector3(0, 1, 0)), .6, false, d); } }
    if (hurtT <= 0 && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < r * .8 && player.pos.y < p.y + .5) { hurtT = .8; player.vitals.hurt(9, p); const d = player.pos.subtract(p); player.knock?.(d.x, d.z, 5, 3); } };
  const ruin = town?.bld ? makeRuin(scene, town, world, tier, {
    burst: (p, dir, r, n) => { rubble.burst(p, dir, r, n, BR, BI); sound('rock', .8, p); }, dust: (p, k) => rubble.puff(p, k, [.80, .74, .66]), unhole: rubble.unhole, sound,
    glow: p => { rubble.puff(p, .25, [.45, .98, .88]); shake(p, .06, 30); }, decor: (b, on) => life?.under?.(b.col, on),
    hold: (p, n) => { sound('groan', 1, p); shake(p, .2, 30); const h = impact.ink(p, n > 24 ? 5 : 4); if (h) combat.stop(h); },
    go: (p, n) => { rubble.roll(new Vector3(p.x, world.groundAt(p.x, p.z), p.z), 7, 26 + n * .5); falling = 1.5; sound('collapse', Math.min(1, .5 + n / 40), p); shake(p, .7, 34); for (let i = 0; i < (tier.phone ? 4 : 9); i++) { const a = i / 9 * 6.28; rubble.puff(p.add(new Vector3(Math.sin(a) * 7, -1, Math.cos(a) * 7)), 1, [.78, .72, .64]); } },
    land: (p, k) => { if (falling > 0 || Math.random() < .3) rubble.roll(new Vector3(p.x, world.groundAt(p.x, p.z), p.z), 2.5, 5 + 5 * k, undefined, 11); rubble.puff(new Vector3(p.x, world.groundAt(p.x, p.z) + .5, p.z), .5 + .5 * k, [.78, .72, .64]); shake(p, .25 * k, 22); under(p, 3, 55 + 60 * k); if (Math.random() < .3) sound('timber', .5 + .4 * k, p); } }) : null;

  // ---- 0.90 mountains (explore/cliffs.js)
  const G1 = [.52, .52, .52], G2 = [.64, .63, .60];
  const cliffs = makeCliffs(scene, world, tier, {
    slide: (p, d, S, k) => { if (Vector3.Distance(player.pos, p) < S.r + 5) hurtT = Math.max(hurtT, 1.8);   /* (his own rockfall: a moment to get clear) */ sound('collapse', .5 + .5 * Math.min(1, k), p); shake(p, .8, 45); rubble.burst(p.add(new Vector3(0, 1, 0)), d, 2.2, 18, G1, G2); for (let i = 0; i < 3; i++) { const q = p.add(d.scale(S.r * (.2 + .7 * i))); rubble.roll(new Vector3(q.x, world.groundAt(q.x, q.z), q.z), S.r * .7, 9, [.84, .83, .82], 11); } },
    thud: (p, k, r) => { sound('timber', .3 + .6 * k, p); shake(p, .45 * k, 26); rubble.puff(p, .4 + .6 * k, [.78, .77, .75]); },
    sea: (p, r) => { rubble.puff(new Vector3(p.x, p.y + r, p.z), .9, [.90, .95, .97]); sound('rock', .5, p); },   // the water takes it: a white plume, and it's gone
    split: (p, r, v) => { const d = v.clone(); d.y = 0; d.normalize(); rubble.burst(p, d, 1.1, 10, G1, G2); sound('rock', 1, p); },
    roll: (b, v) => { const d = new Vector3(b.v.x / v, 0, b.v.z / v); fell.wreck(b.p, b.r * .9, Math.min(1.6, v * b.r * .05), d); if (b.r > .8 && b.air === 0) rubble.puff(new Vector3(b.p.x, b.p.y - b.r * .7, b.p.z), .25, [.76, .75, .72]);
      for (const f of combat.foes) if (!f.dead && !f.parked && !f.air && Vector3.Distance(f.ch.root.position.add(new Vector3(0, .9, 0)), b.p) < b.r + .7) combat.land(f, 25 * b.r * v * .3, b.p, .8, false, d);
      if (hurtT <= 0 && Vector3.Distance(player.pos.add(new Vector3(0, .9, 0)), b.p) < b.r + .5) { hurtT = .7; player.vitals.hurt(Math.min(22, 5 + b.r * v * .7), b.p); player.knock?.(d.x, d.z, 8, 4); } } });

  // ---- the ground opens
  function crater(p, k) {
    const mt = onMountain(p.x, p.z); if (mt && k < ROCK.tough) return false;   // (rock only chips under a small blow)
    if (inTown(p.x, p.z) || k < .34 || p.y > world.groundAt(p.x, p.z) + 1.6) return false;
    const r = mt ? 2.2 + 6.2 * Math.pow(k, 1.8) : 1.5 + 4.2 * Math.pow(k, 1.5), c = groundCol(p.x / T, p.z / T, p.y / T, .1), sand = c[0] > .7, rock = mt || roadD(p.x / T, p.z / T) < 1.4;
    const o = scars.add(p.x, p.z, r, sand ? [.72, .62, .44] : rock ? [.42, .42, .44] : [.35, .285, .23], sand ? [.80, .72, .55] : [.52, .50, .47], mt, mt ? 14 : 9); if (mt && o.age < .02) cliffs.shear(p, k, o);
    for (const t of nature.near(p.x, p.z, r * 1.1)) if (!t.gone && !NATURE[t.k]) breakProp(t, p);
    for (const t of nature.small) if (!t.gone && !t.col && Math.hypot(t.x - p.x, t.z - p.z) < r * 1.25) { t.gone = true; props.push({ t, age: 0 }); }
    relay(); return o; }
  // rocks and shrubs
  function breakProp(t, from) { if (t.gone) return; t.gone = true; props.push({ t, age: 0 }); if (t.col) { t.col0 = { r: t.col.r, cx: t.col.cx }; t.col.r = 0; t.col.cx = 1e6; } const at = new Vector3(t.x, t.y + .6, t.z), d = at.subtract(from); d.y = 0; d.normalize();
    if (t.k === 'rock') { rubble.burst(at, d, .9 * t.s, 9 + 8 * t.s, [.54, .54, .52], [.66, .65, .62]); sound('rock', .7, at); } else fell.leaves(at, .7, 14, [.33, .52, .28], d); nature.again(); }

  // ---- what the rest of the game calls (world/rubble.js passes every blow on to here)
  const W = {
    scars, fell, ruin, cliffs, impact, props,
    // THE BLOW GOES ON (0.90): the biggest hits don't stop at what they hit. A furrow runs out ahead, one bite after another, and takes what stands in it
    carve(p, dir, len, en) { furrow = { p: p.clone(), d: new Vector3(dir.x, 0, dir.z).normalize(), l: 3, len, en, t: .05 }; },
    wall: (b, p, e, dir) => ruin ? ruin.wall(b, p, e, dir) : 0,
    // boosting or rushing into a wall: if the piece gives, he goes through it
    ramWall(c, p, dir, v) { if (!ruin || !c.b || (c.b.ramT ?? -9) > clock - .25) return false; c.b.ramT = clock; const e = (v / 78) ** 2 * 1.5, at = p.add(new Vector3(dir.x * .8, 1, dir.z * .8)); const n = ruin.wall(c.b, at, e, dir); if (n) { shake(p, .5); sound('slam', 1); const h = combat.stop && v > 60 ? .05 : 0; if (h) combat.stop(h); } return n > 0; },
    // something went off at a point
    blast(at, r, en) { ruin?.blast(at, r, en); fell.wreck(at, r, en); for (const t of nature.near(at.x, at.z, r * .8)) if (t.k === 'rock' && !t.gone && en * (1 - .6 * Math.hypot(t.x - at.x, t.z - at.z) / r) > .3 * t.s) breakProp(t, at); },
    // a blow with a direction (a fist, the Rush): what stands within `r` of it goes THAT way
    blow(at, r, en, dir) { const n = fell.wreck(at, r, en, dir); for (const t of nature.near(at.x, at.z, r + 1)) if (t.k === 'rock' && !t.gone && en > .3 * t.s) breakProp(t, at.subtract(dir)); return n; },
    // the ground is hit
    ground(p, k) { const o = crater(p, k); if (k > .3) fell.wreck(p, 2 + 7 * k, k * 1.05); const s = sizeOf(k); if (k > .55) ruin?.blast(p, 4 + 8 * k, k * 1.1); if (s >= 4) { const h = impact.ink(p, s); if (h) combat.stop(h); } return o; },
    // a bullet meets a trunk. Returns the trunk it met (the ray: from, unit direction, length)
    trunk(from, d, len) { let best = null, bt = len; for (let s = 0; s < Math.min(len, 90); s += 9) for (const t of nature.near(from.x + d.x * s, from.z + d.z * s, 10)) { if (t.gone && !t.col?.log) continue; const c = t.col; if (!c || !c.r) continue; const ox = from.x - c.cx, oz = from.z - c.cz, A = d.x * d.x + d.z * d.z, B = ox * d.x + oz * d.z, C = ox * ox + oz * oz - (c.r * .8) ** 2, D = B * B - A * C; if (D < 0 || A < 1e-6) continue; const u = (-B - Math.sqrt(D)) / A; if (u > .1 && u < bt) { const y = from.y + d.y * u; if (y > t.y - .2 && y < c.top) { bt = u; best = t; } } }
      const w = ruin?.ray(from, d, bt); if (w) return w;
      for (const b of cliffs.all) if (b.rest) { const oc = from.subtract(b.p), B = Vector3.Dot(oc, d), D = B * B - oc.lengthSquared() + b.r * b.r; if (D > 0) { const u = -B - Math.sqrt(D); if (u > .1 && u < bt) { const p = from.add(d.scale(u)); return { d: u, p, n: p.subtract(b.p).normalize(), wall: {} }; } } }
      return best ? { t: best, d: bt, p: from.add(d.scale(bt)), n: new Vector3(from.x + d.x * bt - best.col.cx, 0, from.z + d.z * bt - best.col.cz).normalize() } : null; },
    shot(h, dir) { if (h.wall) { if (h.wall.b) ruin.wall(h.wall.b, h.p, .012, dir); return; } const d = new Vector3(dir.x, 0, dir.z).normalize(); if (h.t.k === 'rock') { h.t.dmg = (h.t.dmg || 0) + .06 / h.t.s; if (h.t.dmg >= 1) breakProp(h.t, h.p.subtract(d)); } else fell.strike(h.t, .012, d); },
    // he runs or flies into a trunk: true = he went through it
    get now() { return clock; },
    ram(tree, v, dir) { if (!tree || tree.gone) return false; const en = (v / 45) ** 2 * .85; if (tree.k === 'rock') { if (en > .25 * tree.s) { breakProp(tree, player.pos); return true; } return false; } const r = fell.strike(tree, en, dir); if (r === 2) sound('slam', .6); return r === 2; },
    update(dt) { const T0 = dt * impact.pace; impact.update(dt); scars.update(dt); if (world.cracks) for (const q of scars.pool) if (q.on && (q.on.heal || q.on.t < .9)) world.cracks.drape(q.on.x, q.on.z, q.on.r * 1.6); fell.update(T0); ruin?.update(T0); cliffs.update(T0); if (furrow) carving(T0); clock += dt; hurtT -= dt; falling -= dt; mendT -= dt; if (mendT < 0) { mendT = 1; mend(); } rubble.lift(dt, Math.max(player.coilK ?? -1, player.wardK ?? -1, player.chargeK ?? -1), player.pos); },
  };
  let mendT = 1, clock = 0, furrow = null;
  function carving(dt) { const f = furrow; if ((f.t -= dt) > 0) return; f.t = .055; const u = f.l / f.len, q = f.p.add(f.d.scale(f.l)); q.y = world.groundAt(q.x, q.z); const e = f.en * (1 - .55 * u);
    fell.wreck(q.add(new Vector3(0, 1, 0)), 3.2, e, f.d); ruin?.blast(q.add(new Vector3(0, 2, 0)), 4, e * .8); world.crack?.(q, .4 + .5 * e, Math.atan2(f.d.x, f.d.z)); if ((f.n = (f.n || 0) + 1) % (tier.phone ? 3 : 2) === 0 && !inTown(q.x, q.z) && !onMountain(q.x, q.z)) { const o = scars.add(q.x, q.z, 2.9 * (1 - .4 * u), [.27, .205, .15], [.37, .31, .25]); if (o.age < .02) relay(); } rubble.burst(q.add(new Vector3(0, .3, 0)), f.d.scale(.4), .7, 5, [.44, .36, .28], [.36, .30, .24]); rubble.roll(q, 1.6, 3, [.80, .74, .64], 4);
    for (const g of combat.foes) if (!g.dead && !g.parked && !g.air) { const w = g.ch.root.position; if (Math.hypot(w.x - q.x, w.z - q.z) < 2.6 && Math.abs(w.y - q.y) < 3) combat.land(g, 70 * e, w.add(new Vector3(0, 1, 0)), .9, false, f.d); }
    f.l += 2.6; if (f.l > f.len) furrow = null; }
  function mend() { const far = (x, z) => Math.hypot(x - player.pos.x, z - player.pos.z) > MEND.far; let any = false;
    for (const S of scars.pool) if (S.on && S.on.age > MEND.after && far(S.on.x, S.on.z)) { scars.drop(S.on); any = true; }
    for (const F of [...fell.down]) if (F.age > MEND.after && far(F.pos.x, F.pos.z)) { fell.heal(F); any = true; }
    for (let i = props.length - 1; i >= 0; i--) { const q = props[i]; q.age++; if (q.age > MEND.after && far(q.t.x, q.t.z)) { q.t.gone = false; q.t.dmg = 0; if (q.t.col0) Object.assign(q.t.col, q.t.col0); props.splice(i, 1); any = true; } }
    ruin?.mend((x, z) => Math.hypot(x - player.pos.x, z - player.pos.z) > Math.max(MEND.far, (town.near || 0) + 6)); rubble.mend(far, MEND.after); cliffs.mend(far); if (any) relay(); }
  rubble.world = W; world.wreck = W; return W;
}
