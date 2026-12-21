// SIGNAL BOLT (0.54): the base power's projectile. Hold PULSE (F / Y / the PULSE button): the Signal gathers in his left palm, a small
// sun that grows and crackles; let go and it is thrown where the crosshair is. The longer it is held (up to CHARGE_T), the bigger,
// faster and harder it is: a quick one stings, a full one knocks a trooper flat and its charge jumps to the troopers near him.
// A tap of PULSE is still the push (game/combat.js decides which on release).
// Original to this game: the same blue-green Signal as the Rush, the push and his locks (one power, one look). The palm charge is
// the anime "gathering" beat (a held key pose that grows, then a fast release), the throw a short, fast arm drive.
// Cost: one sphere for the orb, one for each live bolt (pool of 3), one trail each. Nothing drawn while unused.
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { orbMaterial } from './glyphs.js';   // 0.65 the drawn orb, the seal, the star (one look for every power)
import { glowMaterial } from '../style/glow.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';

export const BOLT = {
  tap: .2,            // held shorter than this (s) = a tap = the push
  charge: 1.2,        // seconds from the first spark to a full charge
  speed: [55, 105],   // m/s, small -> full
  dmg: [30, 140],     // damage, small -> full
  radius: [.35, 1.0], // how close it must pass to hit (m)
  cost: [.08, .3],    // Signal energy (the Rush meter, 0..1)
  life: 1.4,          // s before it fades out
  cd: .35,            // s between throws
};
const lerp = (a, b, t) => a + (b - a) * t;

export function makeBolts(scene, { tier = {}, groundAt = () => 0, solidAt = () => false, foes = () => [], onHit = () => {}, onBurst = () => {}, glyphs = null } = {}) {
  const mat = (name, hex, a) => { const m = new StandardMaterial(name, scene); m.disableLighting = true; m.emissiveColor = Color3.FromHexString(hex); m.alpha = a; m.alphaMode = 1; m.backFaceCulling = false; m.disableDepthWrite = true; return m; };
  const coreM = orbMaterial(scene, '#6FF2DE'), glowM = glowMaterial(scene, '#3FE0CC', 1.1), trailM = mat('boltTrail', '#6FF2DE', .4);
  const halo = name => { const p = CreatePlane(name, { size: 1 }, scene); p.billboardMode = Mesh.BILLBOARDMODE_ALL; p.material = glowM; return p; };   // (0.65 a soft round light; it was a second, see-through ball)
  const seg = tier.phone ? 8 : 12;
  // the orb in his palm while he charges
  const orb = CreateSphere('boltOrb', { diameter: 1, segments: seg }, scene), orbGlow = halo('boltOrbGlow');
  orb.material = coreM; orbGlow.parent = orb; orbGlow.scaling.setAll(3.4);
  for (const m of [orb, orbGlow]) { m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); }
  // the bolts in flight
  const pool = [0, 1, 2].map(i => {
    const root = new TransformNode('bolt' + i, scene), core = CreateSphere('boltC' + i, { diameter: 1, segments: seg }, scene), glow = halo('boltG' + i);
    core.material = coreM; core.parent = glow.parent = root; glow.scaling.setAll(3.6);
    for (const m of [core, glow]) { m.isPickable = false; m.alwaysSelectAsActiveMesh = true; }
    const trail = new TrailMesh('boltT' + i, root, scene, { diameter: .3, length: tier.phone ? 8 : 14, autoStart: false }); trail.material = trailM; trail.isPickable = false;
    root.setEnabled(false); trail.setEnabled(false);
    return { root, core, glow, trail, off: 0, live: 0, v: new Vector3(), k: 0, hit: new Set() };
  });
  // THE BURST at his knuckles (a fully charged strike). 0.65: one drawn star and a thin broken shell (game/glyphs.js); it was two flat balls that
  // covered the hero at the best moment of the move
  let t = 0;
  const api = {
    boom(at, k) { glyphs?.star(at, 1.5 + 1.5 * k, 'signal', .5 + .5 * k); glyphs?.shell(at, 1.3 + 1.5 * k, 'signal', .3 + .08 * k); },
    BOLT,
    // while charging: put the orb in the palm (world point), sized by the charge 0..1; hide with k < 0
    orb(at, k) {
      if (!at || k < 0) { orb.setEnabled(false); return; }
      orb.setEnabled(true); orb.position.copyFrom(at); const s = .05 + .17 * k + .015 * Math.sin(t * 40) * k; orb.scaling.setAll(s);
    },
    // throw one: from a point, along a direction (unit), with a charge 0..1
    fire(from, dir, k) {
      const B = pool.reduce((a, b) => (b.live < a.live ? b : a)); B.k = k; B.live = BOLT.life; B.hit.clear();
      B.root.position.copyFrom(from); B.v.copyFrom(dir).scaleInPlace(lerp(BOLT.speed[0], BOLT.speed[1], k)); B.root.scaling.setAll(.14 + .3 * k);
      B.root.setEnabled(true); B.trail.reset(); B.trail.setEnabled(true); B.trail.start(); B.trail.diameter = .05 + .16 * k;
      return B;
    },
    update(dt) {
      t += dt;
      for (const B of pool) {
        if (B.off > 0 && (B.off -= dt) <= 0) B.trail.setEnabled(false);   // (the trail fades out after the bolt is gone)
        if (B.live <= 0) continue;
        B.live -= dt; const p = B.root.position, n = Math.max(1, Math.ceil(B.v.length() * dt / .5));   // (sub-steps: a fast bolt can't skip through a trooper or a wall)
        let done = B.live <= 0;
        for (let i = 0; i < n && !done; i++) {
          p.addInPlace(B.v.scale(dt / n));
          const r = lerp(BOLT.radius[0], BOLT.radius[1], B.k);
          for (const fo of foes()) { if (fo.dead || B.hit.has(fo)) continue; const c = fo.ch.root.position, dx = p.x - c.x, dz = p.z - c.z, dy = p.y - (c.y + 1.1 * (fo.k || 1));
            if (dx * dx + dz * dz < (r + .35) ** 2 && Math.abs(dy) < .95 + r) { B.hit.add(fo); onHit(fo, B, lerp(BOLT.dmg[0], BOLT.dmg[1], B.k), p.clone()); if (B.k < .75) { done = true; break; } } }   // (a full bolt goes on through: it can hit two)
          if (!done && (p.y < groundAt(p.x, p.z) + .05 || solidAt(p.x, p.y, p.z))) done = true;
        }
        const pulse = 1 + .12 * Math.sin(t * 50 + B.k * 9); B.glow.scaling.setAll(3.6 * pulse);
        if (done) { if (B.live > 0) onBurst(p.clone(), B.k); B.live = 0; B.trail.stop(); B.root.setEnabled(false); B.off = .3; }
      }
    },
    live() { return pool.filter(b => b.live > 0).length; },
  };
  return api;
}
