// CHARACTERS AS CLASSES (0.42).
//   Character          what everybody shares: the body, its moves (chars.js), the light, and clothes to wear
//     Hero             + his face, dreads, glasses, pistol, and (inside chars.js) his own way of moving
//     Enemy            + a HALCYON uniform and hood, health, getting hurt, patrolling
// The hero's body is the base body for everyone, so anything made for him (a new jacket, a new move) works on enemies too.
// To make a new kind of character: extend Character (or Enemy), give it a LOOK, add only what is different.
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { makeGear } from './fx.js';
import { armour } from './armour.js';
import { heroScarf, runnerCape } from './cape.js';
import { Holster } from './holster.js';
import { makeShades } from './shades.js';
import { makeExtras } from './extras.js';
import { SKINS, HAIR } from './chars.js';
import { LOOKS, ITEMS } from './looks.js';
import { ROLE_STATS, equip } from './roles.js';
import { Space } from '@babylonjs/core/Maths/math.axis';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Limbs } from './limbs.js';
import { BodyGuard } from './guard.js';
export { LOOKS };

// 0.49 a shot presses the trigger finger (world/limbs.js)
const hookTrigger = c => { const g = c.gear; if (!g || g._hooked) return; const f = g.fire; g.fire = (...a) => { c.limbs?.fired(); return f?.apply(g, a); }; g._hooked = true; };

export class Character {
  // kit.make() builds the body with all its moves; that object BECOMES the character (it only gets this class's methods
  // on top). So player.js, style.js and combat.js keep using it exactly as before.
  constructor(kit, look, opts) {
    const me = kit.make(look, opts); Object.setPrototypeOf(me, new.target.prototype); me.kit = kit;
    me.scene = kit.scene; me.look = { ...look, wears: { ...look.wears } }; me.dress = () => { kit.wear(me, me.look); if (opts?.hero) kit.whole?.(me); }; me.dress();
    me.limbs = new Limbs(me, { hero: !!opts?.hero });                      // 0.49 real hands, arms that follow through and act (world/limbs.js)
    me.guard = new BodyGuard(me);                                          // 0.50 last: a bad number in any bone is put right at once (world/guard.js)
    return me;
  }
  // change clothes, any time: hero.wear({ outer: null }) takes the vest off, hero.wear({ top: { item: 'tee', base: '#e8dfc8' } })
  // swaps or recolours one slot. `me.look` is plain data, so a saved outfit is just JSON (looks.js lists every item)
  wear(slots) { for (const [s, w] of Object.entries(slots)) { if (w) this.look.wears[s] = { ...(this.look.wears[s]?.item === w.item || !w.item ? this.look.wears[s] : {}), ...w }; else delete this.look.wears[s]; } this.dress(); return this; }
  // what his equipment can do, from looks.js: gear('holds') -> ['sidearm'], gear('armour') -> [50, 15, 10]. For holsters, armour and magic later
  gearOf(what) { return Object.values(this.look.wears).map(w => ITEMS[w.item]?.gear?.[what]).filter(Boolean); }
  get ch() { return this; }                                              // (combat.js says foe.ch.something)
  place(x, y, z, yaw) { this.root.position.set(x, y, z); if (yaw !== undefined) this.root.rotation.y = yaw; }
}

export class Hero extends Character {
  constructor(kit, { skin = 'dark', glasses = true } = {}) {
    super(kit, { skin: SKINS[skin], hair: HAIR[skin], ...LOOKS.hero }, { hero: true });
    if (this.whole) this.shades = { node: this.whole.shades };
    else if (glasses) this.shades = makeShades(this.scene, this);
    if (this.look.extras) this.extras = makeExtras(this.scene, this);   // v3: his ring, the light under his soles
  }
  async arm() { this.gear = await makeGear(this.scene, this); hookTrigger(this); if (this.look?.cape) this.capes = runnerCape(this); else if (this.look?.scarf !== false) heroScarf(this); if (this.gearOf('holds').includes('sidearm') || this.look?.stow) this.holster = new Holster(this); return this; }   // (0.51: a thigh holster on: he can put the gun away)   // (0.51: look.scarf false = no red sash)   // the pistol, dash smears, slide sparks
}

export class Enemy extends Character {
  constructor(kit, look = LOOKS.halcyon) {
    super(kit, look, { npc: true, lower: 'Walk_Loop', upper: 'Walk_Loop' }); const k = look.scale || 1; this.root.scaling.setAll(k); this.k = k; if (!look.noFrame) armour(this, this.scene);   // 0.45: the exo-frame (world/armour.js)
    // what bullets hit: an invisible capsule and head
    this.body = CreateCapsule('hitB', { height: 1.45, radius: .3 }, this.scene); this.head = CreateSphere('hitH', { diameter: .34, segments: 6 }, this.scene);
    for (const [m, part] of [[this.body, 'body'], [this.head, 'head']]) { m.isVisible = false; m.metadata = { foe: this, part }; }
  }
  // (back) on patrol: x = its lane, z = where along it
  spawn(world, lane, z) {
    this.fighter?.stop(); this.lance?.cancel?.();   // (0.108 nor a blow he was in the middle of)
    Object.assign(this, { wake: 0, strung: 0, blockT: 0, meleeT: 0,   /* (0.108 a fresh man carries nothing over from the last fight) */ world, lane, z, hp: 100, dead: 0, hitT: 0, dir: Math.random() < .5 ? 1 : -1, off2: 0, air: null, down: 0, pause: 0, turnT: 4 + Math.random() * 9, pace: .92 + Math.random() * .16, tilt: 0, gaze: 0, kb: false }); this.clearFull();
    const big = !!this.look.scale;                                       // the heavy: closer, slower, hits harder
    Object.assign(this, { mind: 'patrol', sees: false, lost: 0, spot: null, flank: this.flank ?? 0, near: big ? 8 : 13, far: big ? 18 : 28, run: big ? 2.9 : 3.8, dmg: big ? 7 : 6, burst: big ? 5 : 3, rate: big ? .13 : .17, windup: big ? .9 : .65 });
    Object.assign(this, ROLE_STATS[this.role] || {}, { stagger: 0 }); if (this.kit2) { this.kit2.show(true); if (this.kit2.hp !== undefined) { this.kit2.hp = this.kit2.max; this.kit2.down = 0; } }   // 0.46 his role (world/roles.js)
    this.brain?.stop(this);
    this.yaw = this.dir > 0 ? 0 : Math.PI; this.root.rotation.x = 0; this.state.L = null; this.act('Walk_Loop'); this.body.isPickable = this.head.isPickable = true; this.walk(0); this.stand();   // (0.73 placed at once: a first step taken before it would be measured from wherever he was parked)
  }
  // 0.46 give him a role and its gear (world/roles.js): 'trooper', 'lancer', 'bulwark', 'seer'
  setRole(role) { this.role = role; if (role !== 'trooper') this.kit2 = equip(this.scene, this, role); Object.assign(this, ROLE_STATS[role] || {}); return this; }
  act(clip) { if (this.state.L === clip) return; this.lower(clip, clip === 'Walk_Loop' ? this.pace : 1); this.upper(clip, clip === 'Walk_Loop' ? this.pace : 1); this.state.fallU = clip; }
  // ---- 0.45 what the brain (game/brain.js) asks of the body ----
  // (0.79 an enemy's gun: past 9 m its small working parts (slide, cell, sights) are a pixel or two and aren't drawn; past 26 m the
  // whole gun is a few pixels and isn't drawn at all. Close up, every part is there)
  arm(makeGun) { return makeGun(this.scene, this.nodes['hand_r_' + this.tag]).then(g => { this.gear = g; hookTrigger(this); for (const m of g.root.getChildMeshes()) { m.isPickable = false; if (m.getTotalIndices?.() > 150) m.addLODLevel?.(/frame/.test(m.name) ? 26 : 9, null); } return this; }); }
  // speed in m/s: 0 = hold, up to ~2.2 a walk, above that a run; negative = backing away
  gait(v) {
    const a = Math.abs(v), clip = a < .1 ? 'Idle_Loop' : a < 2.8 ? 'Walk_Loop' : 'Jog_Fwd_Loop', rate = a < .1 ? 1 : (v < 0 ? -1 : 1) * this.stepRate(clip, a);   // (0.110 as many steps as a man takes at that speed, not the clip wound faster or slower)
    if (this.state.L !== clip || Math.abs(rate - (this.rateL || 1)) > .08) { this.lower(clip, rate); this.rateL = rate; }
    const up = a < 2.8 && !this.noGun ? 'aim' : clip; if (this.state.U !== up && this.state.U !== 'Pistol_Shoot') this.upper(up); this.state.fallU = up; this.state.pitch = 0;
  }
  aimAt(pitch) { if (this.noGun) return; this.state.pitch = pitch; if (this.state.U !== 'aim' && this.state.U !== 'Pistol_Shoot') this.upper('aim'); this.state.fallU = 'aim'; }
  moveBy(dx, dz) { const p = this.root.position, x = p.x + dx, z = p.z + dz; this.off2 = x - this.lane.x; this.z = z - this.lane.z; }
  muzzle() { if (this.gear?.muzzle) { this.gear.muzzle.computeWorldMatrix(true); return this.gear.muzzle.getAbsolutePosition().clone(); } const p = this.root.position; return new Vector3(p.x + Math.sin(this.yaw) * .6, p.y + 1.35 * this.k, p.z + Math.cos(this.yaw) * .6); }
  kickGun() { this.upper('Pistol_Shoot'); this.gear?.fire(); }
  // feet on the ground, body and head where bullets can find them
  stand() { const x = this.lane.x + this.off2, z = this.lane.z + this.z, y = this.world.groundAt(x, z); this.place(x, y, z, this.yaw); this.root.rotation.x = 0;
    this.body.position.set(x, y + .78 * this.k, z); this.head.position.set(x, y + 1.62 * this.k, z); }
  // true if that killed it. thrown = the push did it: the flight (below) is the reaction, so no flinch on top
  hurt(dmg, part, thrown) {
    if (this.bank && !this.dead) { this.bank.dmg += dmg; this.bank.n++; return false; }   // 0.66 in a stillness a blow is HELD: they all land when it ends (game/spellfx.js)
    if (this.boss) { dmg = part === 'head' ? 45 : dmg * .8; this.hp -= dmg; this.brain?.alert(this, this.seenBy, this.foes); if (this.hp > 0) return false; this.hp = 0; this.brain?.stop(this); this.dead = 1e9; this.full('Death01'); this.body.isPickable = this.head.isPickable = false; return true; }
    if (this.stagger > 0) dmg *= 1.5;   // (0.46 a stumbling lancer, a stunned bulwark: open)
    this.hp -= dmg; this.brain?.stop(this); if (this.foes && this.seenBy) this.brain.alert(this, this.seenBy, this.foes);   // (being hit tells him where you are)
    if (this.hp <= 0) { this.dead = thrown ? 4 : 12; if (!(thrown && this.kb)) this.full('Death01');   // (0.47 thrown: the knockback already ends with him down; it stays)
      this.body.isPickable = this.head.isPickable = false; return true; }
    if (thrown) return false;
    if (!this.air && !this.down) { this.full(part === 'head' ? 'Hit_Head' : 'Hit_Chest'); this.hitT = .5; } return false;
  }
  // ---- 0.57 REACTIONS to a blow, matched to it (light: the head snaps or he folds at the waist; heavy: the big rib hit, a stagger;
  // stun: he reels, open). (dx, dz): which way it came from him. Blows that launch use throw() below instead.
  react(kind, dx = 0, dz = 0) {
    if (this.boss || this.air || this.down > 0 || this.dead || this.bank) return;
    const clip = kind === 'head' ? 'M_Hit_Head2' : kind === 'leg' ? 'M_Hit_Leg' : kind === 'light' ? (Math.random() < .5 ? 'M_Hit_Head2' : 'M_Hit_Body') : kind === 'heavy' ? 'M_Hit_Rib' : 'M_Stunned';
    this.play?.(clip, kind === 'stun' ? .1 : 0, kind === 'light' || kind === 'head' ? 1.5 : 1.2); this.hitT = kind === 'light' || kind === 'head' ? .4 : kind === 'leg' ? .62 : kind === 'heavy' ? .75 : 1.4;
    this.meleeT = 0; this.fighter?.stop(); this.blockT = 0; this.yawTo = Math.atan2(-dx, -dz);
    const push = kind === 'light' || kind === 'head' ? .2 : kind === 'leg' ? .12 : .46; this.shove = { x: dx * push / .1, z: dz * push / .1 }; }   // (0.64 driven back over ~0.2 s; he used to jump 42 cm in one frame)
  // true if he is guarding against a blow from `from` (the dark path reads a combo after two hits: game/combat.js decides when)
  guarding(from) { if (!(this.blockT > 0) || this.air || this.down > 0) return false; const a = Math.atan2(from.x - this.root.position.x, from.z - this.root.position.z) - this.yaw; return Math.cos(a) > .2; }
  // ---- 0.44 THROWN by the push: a real flight (speed + gravity), he lands on his back, slides, comes up over one knee and goes on.
  // (dx, dz) = which way, f = how hard (0..1)
  throw(dx, dz, f) {
    if (this.boss) return;                                              // (the Warden does not budge)
    if (this.bank) { Object.assign(this.bank, { x: dx, z: dz, f: Math.max(this.bank.f, f) }); return; }
    if (this.role === 'bulwark' && this.kit2?.hp > 0 && this.kit2.down <= 0) f *= .45;   // (0.46 behind his shield he is only shoved)
    const h = 5.5 + 5 * f; this.air = { x: dx * h, y: 3.2 + 2.6 * f, z: dz * h, f }; this.down = 0; this.hitT = 0; this.act('Idle_Loop');
    // 0.47 a real knockback (Universal Animation Library 2, CC0): the clip throws him back and puts him on his back by itself, timed so he
    // touches down as the flight lands (the clip hits the ground ~half way: 0.42 of 0.83 s). The body no longer tips the whole model over;
    // the tilt below still moves the hit boxes, so bullets find him where he lies. (Before: the standing flinch, rotated 80 deg.)
    const tAir = 2 * this.air.y / 15; this.kb = true; this.full('Hit_Knockback', Math.max(.6, Math.min(1.6, .42 / tAir)));
    this.yawTo = Math.atan2(-dx, -dz); this.flyT = 0;                    // he goes backwards, facing the blast
  }
  // 0.103 swept off his feet: up a little, over, and down on his back where he stood
  trip(dx, dz) { if (this.boss || this.bank || this.air || this.down > 0) return; this.air = { x: dx * 1.6, y: 2.6, z: dz * 1.6, f: .2 }; this.down = 0; this.hitT = 0; this.act('Idle_Loop'); this.kb = true; this.full('Hit_Knockback', 1.2); this.yawTo = Math.atan2(-dx, -dz); this.flyT = 0; }
  flung(dt) {   // (0.92: was called fly, the same name as the hero's flight in chars.js, which hid it: from 0.85 nobody was thrown)
   
    const a = this.air, p = this.root.position, ease = (k, v, t) => { this[k] += (v - this[k]) * (1 - Math.exp(-dt / t)); }; this.flyT += dt;
    if (a) { a.y -= 15 * dt; this.off2 += a.x * dt; this.z += a.z * dt; this.hgt = Math.max(0, (this.hgt || 0) + a.y * dt); ease('tilt', this.dead ? .35 : 1.35, .22);
      if (this.hgt <= 0 && a.y < 0) { this.slide = { x: a.x * .55, z: a.z * .55 }; this.air = null; this.down = this.dead ? 9 : 1.55; this.onThud?.(a.f ?? .5); } }   // (0.109 onThud: his back meets the ground, game/combat.js)
    else { const k = Math.exp(-dt / .22); this.off2 += this.slide.x * dt; this.z += this.slide.z * dt; this.slide.x *= k; this.slide.z *= k; this.down -= dt;
      if (this.dead) ease('tilt', 0, .12); else if (this.down > .95) ease('tilt', 1.45, .07); else { if (this.state.F !== 'Fixing_Kneeling') this.pose('Fixing_Kneeling', .45); ease('tilt', 0, .13); if (this.down < .35) this.clearFull(); }   // (on his back... on one knee... up)
      if (this.down <= 0) { this.down = 0; this.tilt = 0; this.pause = .8; this.kb = false; } }
    this.turn(this.yawTo, dt, 10); const x = this.lane.x + this.off2, az = this.lane.z + this.z, y = this.world.groundAt(x, az); this.place(x, y + (this.hgt || 0) + (this.kb ? 0 : .13 * Math.sin(Math.max(0, this.tilt))), az, this.yaw); this.root.rotation.x = this.kb ? 0 : -this.tilt;   // (0.47 kb: the knockback clip lies him down itself)
    const s = Math.sin(this.tilt), c = Math.cos(this.tilt), bx = -Math.sin(this.yaw), bz = -Math.cos(this.yaw); for (const [m, h] of [[this.body, .78], [this.head, 1.62]]) m.position.set(x + bx * s * h * this.k, p.y + c * h * this.k, az + bz * s * h * this.k);
  }
  turn(to, dt, rate) { const d = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)); this.yaw += d * (1 - Math.exp(-dt * rate)); return d; }
  walk(dt) {
    // 0.44 a patrol with a life: he stops now and then, looks about, turns round in an arc instead of flipping, and walks back to his lane
    if (this.pause > 0) { this.pause -= dt; this.act('Idle_Loop'); }
    else {
      const [z0, z1] = this.range || [-6, 46];
      if (this.z > z1 || this.z < z0) { const d = this.z > z1 ? -1 : 1; if (d !== this.dir) { this.dir = d; this.pause = 1 + Math.random() * 1.5; } }
      if ((this.turnT -= dt) <= 0) { this.turnT = 9 + Math.random() * 12; this.pause = 2 + Math.random() * 2.5; if (Math.random() < .3) this.dir *= -1; }
      const side = Math.max(-.7, Math.min(.7, -this.off2 * .6)), yaw = Math.atan2(side, this.dir), left = Math.abs(this.turn(yaw, dt, 3.2)); this.act('Walk_Loop');
      const v = 1.3 * this.pace * Math.max(.25, 1 - left * .6), sx = Math.sin(this.yaw) * v * dt, sz = Math.cos(this.yaw) * v * dt, p = this.root.position;
      if (this.brain && !this.brain.free(p.x + sx * 12, p.z + sz * 12, p.y)) { this.dir *= -1; this.pause = .8; } else { this.off2 += sx; this.z += sz; } }   // (a wall ahead: turn round, don't walk through it)
  }
  // after the clips: chin up, easy shoulders, and the head follows the hero when he is near (or scans the street when he stops)
  alive(dt, hero) {
    if (!this.neckB) { const n = b => this.nodes[b + '_' + this.tag]; this.neckB = n('neck_01'); this.headB = n('Head'); this.chestB = n('spine_03'); this.T = Math.random() * 9; this.calm = 0;
      const inward = [['upperarm_l', .24], ['upperarm_r', -.24], ['thigh_l', .13], ['thigh_r', -.13], ['foot_l', -.13], ['foot_r', .13]].map(([b, a]) => [n(b), a]);   // (the stock standing pose is a wide, bow-armed cowboy: close it up to a guard's stand)
      this.scene.onAfterAnimationsObservable.add(() => { if (this.beat?.skip || this.off || this.state.F || !this.headB || this.mind === 'aim' || this.mind === 'fire') return; const U = Vector3.UpReadOnly, r = this.root.getDirection(Vector3.RightReadOnly);
        this.neckB.rotate(U, this.gaze * .4, Space.WORLD); this.headB.rotate(U, this.gaze * .6, Space.WORLD); this.chestB.rotate(r, -.03 - .014 * Math.sin(this.T * 1.5), Space.WORLD);
        if (this.calm > .01) { const f = this.root.getDirection(Vector3.Forward()); for (const [b, a] of inward) b?.rotate(f, a * this.calm, Space.WORLD); } }); }
    this.T += dt; this.calm += ((this.state.L === 'Idle_Loop' && !this.air && !this.down ? 1 : 0) - this.calm) * (1 - Math.exp(-dt / .15)); let want = this.pause > 0 ? Math.sin(this.T * 1.1) * .7 : Math.sin(this.T * .37) * .16;
    if (hero) { const p = this.root.position, dx = hero.x - p.x, dz = hero.z - p.z; if (dx * dx + dz * dz < 196) { const a = Math.atan2(dx, dz) - this.yaw, w = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(w) < 1.5) want = Math.max(-1, Math.min(1, w)); } }
    this.gaze += (want - this.gaze) * (1 - Math.exp(-dt / .22));
  }
  // one frame: patrol, flinch, fly, or lie there until the next one walks in
  tick(dt, hero) {
    if (this.parked) return;
    if (this.shove) { const S = this.shove, T = dt * (this.scene.animationTimeScale ?? 1); this.off2 += S.x * T; this.z += S.z * T; const e = Math.exp(-T / .1); S.x *= e; S.z *= e; if (Math.abs(S.x) + Math.abs(S.z) < .03) this.shove = null; }
    // beyond the haze nobody sees him: no animation, no bones (perf.js)
    const c = this.scene.activeCamera.globalPosition, p = this.root.position, off = Math.hypot(p.x - c.x, p.z - c.z) > this.scene.fogEnd + 5; if (off !== this.off) { this.off = off; this.root.setEnabled(!off); this.sleep?.(off); }
    // 0.45: far off, the small hard parts (exo-frame, gun) are a few pixels: not drawn. It keeps a phone's triangle budget.
    const det = Math.hypot(p.x - c.x, p.z - c.z) < (window.VZN?.tier?.name === 'LOW' ? 22 : 70) || this.boss;
    if (det !== this.det) { this.det = det; for (const m of [this.armour, ...(this.gear?.gun?.getChildMeshes?.() || [])]) if (m) m.isVisible = !!det; }
    if (this.kit2) { const up = !this.dead && !this.air && !this.down && this.mind !== 'patrol' && this.mind !== 'return' && !(this.stagger > 0); this.kit2.tick?.(dt, this.role === 'seer' ? up && this.mind === 'aim' : up); if (this.role === 'lancer' && (this.dead || this.air)) this.kit2.showPath(null); }
    if (this.dead && (this.dead -= dt) <= 0) { this.hgt = 0; if (!this.noRespawn) this.spawn(this.world, this.lane, Math.random() * 8 - 4); else this.dead = 1e9; }
    else if (this.air || this.down > 0) { this.brain?.stop(this); this.flung(dt); }
    else if (!this.dead) {
      if (this.hitT > 0) { this.hitT -= dt; if (this.hitT > 0 && this.yawTo !== undefined) this.turn(this.yawTo, dt, 9); if (this.hitT <= 0) this.clearFull(); }   // (flinching: he can't act)
      else if (this.meleeT > 0 || this.blockT > 0) { this.meleeT = Math.max(0, (this.meleeT || 0) - dt); this.blockT = Math.max(0, (this.blockT || 0) - dt); if (this.blockT <= 0 && this.state.F === 'M_Block') this.clearFull(); }   // 0.57 fighting hand to hand (game/combat.js runs the moves)
      else if (!(this.brain && this.brain.think(this, dt, this.foes)) ) this.walk(dt);
      this.stand(); }
    if (!off) { this.alive(dt, hero); this.update(dt); }
  }
}
