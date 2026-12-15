// CHARACTERS AS CLASSES (0.42).
//   Character          what everybody shares: the body, its moves (chars.js), the light, and clothes to wear
//     Hero             + his face, dreads, glasses, pistol, and (inside chars.js) his own way of moving
//     Enemy            + a HALCYON uniform and hood, health, getting hurt, patrolling
// The hero's body is the base body for everyone, so anything made for him (a new jacket, a new move) works on enemies too.
// To make a new kind of character: extend Character (or Enemy), give it a LOOK, add only what is different.
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { makeGear } from './fx.js';
import { makeShades } from './shades.js';
import { SKINS, HAIR } from './chars.js';
import { LOOKS, ITEMS } from './looks.js';
export { LOOKS };

export class Character {
  // kit.make() builds the body with all its moves; that object BECOMES the character (it only gets this class's methods
  // on top). So player.js, style.js and combat.js keep using it exactly as before.
  constructor(kit, look, opts) {
    const me = kit.make(look, opts); Object.setPrototypeOf(me, new.target.prototype);
    me.scene = kit.scene; me.look = { ...look, wears: { ...look.wears } }; me.dress = () => kit.wear(me, me.look); me.dress(); return me;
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
    super(kit, { ...LOOKS.hero, skin: SKINS[skin], hair: HAIR[skin] }, { hero: true });
    if (glasses) this.shades = makeShades(this.scene, this);
  }
  async arm() { this.gear = await makeGear(this.scene, this); return this; }   // the pistol, dash smears, slide sparks
}

export class Enemy extends Character {
  constructor(kit, look = LOOKS.halcyon) {
    super(kit, look, { npc: true, lower: 'Walk_Loop', upper: 'Walk_Loop' }); const k = look.scale || 1; this.root.scaling.setAll(k); this.k = k;
    // what bullets hit: an invisible capsule and head
    this.body = CreateCapsule('hitB', { height: 1.45, radius: .3 }, this.scene); this.head = CreateSphere('hitH', { diameter: .34, segments: 6 }, this.scene);
    for (const [m, part] of [[this.body, 'body'], [this.head, 'head']]) { m.isVisible = false; m.metadata = { foe: this, part }; }
  }
  // (back) on patrol: x = its lane, z = where along it
  spawn(world, lane, z) {
    Object.assign(this, { world, lane, z, hp: 100, dead: 0, hitT: 0, dir: Math.random() < .5 ? 1 : -1 }); this.clearFull();
    this.lower('Walk_Loop'); this.upper('Walk_Loop'); this.state.fallU = 'Walk_Loop'; this.body.isPickable = this.head.isPickable = true; this.walk(0);
  }
  // true if that killed it
  hurt(dmg, part) {
    this.hp -= dmg;
    if (this.hp <= 0) { this.dead = 2.6; this.full('Death01'); this.body.isPickable = this.head.isPickable = false; return true; }
    this.full(part === 'head' ? 'Hit_Head' : 'Hit_Chest'); this.hitT = .5; return false;
  }
  walk(dt) {
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) this.clearFull(); }
    else { this.z += this.dir * 1.3 * dt; if (this.z > 46 || this.z < -6) this.dir *= -1; }
    const az = this.lane.z + this.z, x = this.lane.x, y = this.world.groundAt(x, az); this.place(x, y, az, this.dir > 0 ? 0 : Math.PI);
    this.body.position.set(x, y + .78 * this.k, az); this.head.position.set(x, y + 1.62 * this.k, az);
  }
  // one frame: patrol, flinch, or lie there until the next one walks in
  tick(dt) {
    // beyond the haze nobody sees him: no animation, no bones (perf.js)
    const c = this.scene.activeCamera.globalPosition, p = this.root.position, off = Math.hypot(p.x - c.x, p.z - c.z) > this.scene.fogEnd + 5; if (off !== this.off) { this.off = off; this.root.setEnabled(!off); this.sleep?.(off); }
    if (this.dead) { if ((this.dead -= dt) <= 0) this.spawn(this.world, this.lane, 44 + Math.random() * 6); } else this.walk(dt);
    if (!off) this.update(dt);
  }
}
