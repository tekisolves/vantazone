// THE PRACTICE GROUND (0.67): three echoes to try a spell on. When you press TRY in the spell book, the real fight freezes where it is and three
// plain bone figures stand up in front of you. They take hits, fly, burn, stop in time and never die, and they add up what your spell did.
// For as long as it lasts they ARE combat.foes (the array is swapped and put back), so a spell can't tell them from troopers and needs no special case.
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { painterly } from '../style/painterly.js';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { INK } from '../style/identity.js';

class Echo {
  constructor(scene, i, mat) { const r = this.root = new TransformNode('echo' + i, scene), b = CreateCapsule('echoBody' + i, { radius: .26, height: 1.25, tessellation: 8, capSubdivisions: 3 }, scene), h = CreateSphere('echoHead' + i, { diameter: .34, segments: 6 }, scene);
    b.position.y = .8; h.position.y = 1.62; for (const m of [b, h]) { m.parent = r; m.material = mat; m.isPickable = false; m.renderOutline = true; m.outlineWidth = .03; m.outlineColor = Color3.FromHexString(INK.vanta); }
    this.ch = { root: r, meshes: [b, h], nodes: {} }; this.k = 1; this.state = {}; this.mind = 'patrol'; this.role = 'seer'; this.echo = true; r.setEnabled(false); }   // (role seer: never fights hand to hand)
  put(world, x, z, yaw) { Object.assign(this, { world, x, z, yaw, took: 0, hits: 0, air: null, down: 0, hgt: 0, hitT: 0, dead: 0, slow: 1, bank: null, shove: null, tip: 0, lane: { x, z } }); this.root.setEnabled(true); this.tick(0); }
  hurt(n) { if (this.bank) { this.bank.dmg += n; this.bank.n++; return false; } this.took += n; this.hits++; this.hitT = .3; return false; }
  react(kind, x = 0, z = 0) { if (!this.bank) this.shove = { x: x * 3, z: z * 3 }; }
  throw(x, z, f) { if (this.bank) { Object.assign(this.bank, { x, z, f: Math.max(this.bank.f, f) }); return; } const h = 5.5 + 5 * f; this.air = { x: x * h, y: 3.2 + 2.6 * f, z: z * h, f }; }
  moveBy(x, z) { this.x += x; this.z += z; }
  play() {} full() {} clearFull() {} spawn() {}
  tick(dt) { if (this.air) { const a = this.air; a.y -= 15 * dt; this.x += a.x * dt; this.z += a.z * dt; this.hgt += a.y * dt; if (this.hgt <= 0) { this.hgt = 0; this.air = null; this.down = .7; } }
    else if (this.down > 0) this.down -= dt; if (this.shove) { this.x += this.shove.x * dt; this.z += this.shove.z * dt; const e = Math.exp(-dt / .1); this.shove.x *= e; this.shove.z *= e; } if (this.hitT > 0) this.hitT -= dt;
    this.tip += ((this.air || this.down > 0 ? 1.45 : this.hitT > 0 ? .3 : 0) - this.tip) * (1 - Math.exp(-dt / .07)); this.root.position.set(this.x, this.world.groundAt(this.x, this.z) + this.hgt + .1 * this.tip, this.z); this.root.rotation.set(-this.tip, this.yaw, 0); }
}
export function makePractice({ scene, player, combat, world }) {
  let echoes = null, kept = null; const SPOT = [[7, 0], [9.5, .34], [10.5, -.3]];   // metres ahead of him, and how far to the side (radians)
  return { get on() { return !!kept; }, get echoes() { return echoes || []; },
    begin() { if (kept) return; if (!echoes) { const m = painterly(scene, 'echo', Color3.FromHexString('#B9B09E')); echoes = SPOT.map((_, i) => new Echo(scene, i, m)); }
      // turn to the most open way round him (the one he faces, if it is open), so nobody stands inside a wall
      const open = yaw => { const a = player.pos; let d = 12; for (; d > 3 && !SPOT.every(([m, s]) => { const x = a.x + Math.sin(yaw + s) * Math.min(m, d), z = a.z + Math.cos(yaw + s) * Math.min(m, d), y = world.groundAt(x, z); return combat.brain.free(x, z, y) && Math.abs(y - player.pos.y) < 3; }); d -= 1.5) ; return d; };
      let yaw = player.yaw, best = open(yaw); for (let i = 1; i < 8 && best < 10; i++) { const y = player.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .785, d = open(y); if (d > best + 1) { best = d; yaw = y; } }
      player.yaw = player.bodyYaw = yaw; player.pitch = 0; kept = combat.foes.slice(); combat.foes.length = 0; combat.foes.push(...echoes);
      echoes.forEach((e, i) => { const d = Math.min(SPOT[i][0], best), a = yaw + SPOT[i][1]; e.put(world, player.pos.x + Math.sin(a) * d, player.pos.z + Math.cos(a) * d, a + Math.PI); }); },
    // what the spell did: { damage, hits }
    end() { if (!kept) return null; const r = { damage: Math.round(echoes.reduce((s, e) => s + e.took + (e.bank?.dmg || 0) * 1.25, 0)), hits: echoes.filter(e => e.hits || e.bank?.n).length }; combat.foes.length = 0; combat.foes.push(...kept); kept = null; for (const e of echoes) { e.bank = null; e.root.setEnabled(false); } return r; } };
}
