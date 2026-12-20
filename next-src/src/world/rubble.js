// RUBBLE (0.59): the world breaks in chunks, and heals.
// A hard enough hit on a building's face (a Rush into it, a Signal blast, a heavy strike) breaks a patch of it off in
// blocks, the way concrete does: the chunks are cut from the face where the hit landed, they break outward with the
// force, fall under gravity, bounce on the ground with some energy lost, and come to rest. The face keeps a dark scar
// where they came from. After a few seconds the Signal pulls the blocks back into place, the scar closes, and the face is
// whole again. The collider never changes: a chunk is a picture of the face, and the building you can't walk through stays
// solid. (The power heals the world, it does not damage it.)
//
// Real-world numbers used (approximate, in SI): concrete facade block 0.35-0.7 m, depth 0.3-0.5 m; density ~2300 kg/m3,
// so a 0.5 m block is ~140 kg. Gravity 9.8 m/s^2 (scaled to 14 for game feel, the way most action games do it). A block
// hitting the ground keeps about 30% of its speed (restitution 0.3), and drops its sideways speed to 60% per bounce. Blocks
// break out with a speed set by the energy of the hit: v = sqrt(2 E / m), with E the Rush's kinetic energy at 15 m/s.
// Reference: the crumble of concrete in action games (Red Faction, Battlefield's buildings); scar and chunk look from
// Spider-Man's and Mirror's Edge's glass and concrete breaks.
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';

const G = 14, RESTITUTION = .3, FRICTION = .6, MAX_CHUNKS = 70, MAX_SCARS = 12;
const HOLD = [2.6, 3.8];        // seconds a broken face stays broken before the Signal heals it
const BACK = 6;                 // how fast a block flies home (1/s, exponential)

function dustTex(scene) {
  const N = 64, t = new DynamicTexture('rubbleDust', { width: N, height: N }, scene, false), g = t.getContext();
  g.clearRect(0, 0, N, N);
  const gr = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N); t.hasAlpha = true; t.update(false); return t;
}

export function makeRubble(scene, world, groundAt, opt = {}) {
  const phone = !!opt.phone;
  // the blocks are the building's brick (the city's concrete skin reads white at street distance)
  const facadeMat = (() => { const m = new StandardMaterial('rubbleBrick', scene); m.diffuseColor = Color3.FromHexString('#9a5a40'); m.specularColor = new Color3(.06, .05, .05); return m; })();
  const scarMat = new StandardMaterial('rubbleScar', scene); scarMat.diffuseColor = new Color3(.07, .065, .06); scarMat.specularColor = new Color3(0, 0, 0); scarMat.backFaceCulling = false;
  const pool = [], chunks = [], scars = [];
  const dust = new ParticleSystem('rubbleDust', phone ? 60 : 160, scene);
  dust.particleTexture = dustTex(scene); dust.emitRate = 0; dust.minLifeTime = .7; dust.maxLifeTime = 1.6; dust.minSize = .5; dust.maxSize = 1.3;
  dust.minEmitPower = .4; dust.maxEmitPower = 2.2; dust.gravity = new Vector3(0, -.6, 0); dust.createSphereEmitter(.5, 1);
  dust.color1 = new Color4(.82, .78, .72, .6); dust.color2 = new Color4(.7, .66, .6, .45); dust.colorDead = new Color4(.6, .58, .55, 0); dust.start();
  dust.updateSpeed = 1 / 60;

  const box = (w, h, d) => { const m = CreateBox('chunk', { width: w, height: h, depth: d }, scene); m.material = facadeMat; m.isPickable = false; m.receiveShadows = true; return m; };
  const getBox = (w, h, d) => { let m = pool.pop(); if (!m) m = box(1, 1, 1); m.scaling.set(w, h, d); m.setEnabled(true); return m; };
  const putBack = m => { m.setEnabled(false); pool.push(m); };

  // find the solid box a point is on: the one whose face is nearest (the building's face), and which face
  function faceAt(p) {
    let best = null, bd = 1e9;
    for (const c of world.cols) {
      if (c.circ) continue;
      if (p.x < c.x0 - .25 || p.x > c.x1 + .25 || p.z < c.z0 - .25 || p.z > c.z1 + .25) continue;
      if (p.y < groundAt(p.x, p.z) + .3 || p.y > c.top + .3) continue;
      const f = [['x', c.x0, -1, Math.abs(p.x - c.x0)], ['x', c.x1, 1, Math.abs(p.x - c.x1)], ['z', c.z0, -1, Math.abs(p.z - c.z0)], ['z', c.z1, 1, Math.abs(p.z - c.z1)]];
      for (const [ax, plane, sg, d] of f) if (d < bd) { bd = d; best = { c, ax, plane, sg }; }
    }
    return best;
  }

  // hit(p, n, energy): the Rush hits a face at p. energy 0..1 (how hard): more blocks, bigger, faster.
  function hit(p, n, energy = .6) {
    const f = faceAt(p); if (!f || chunks.length > MAX_CHUNKS - 10) return false;
    const e = Math.max(0, Math.min(1, energy));
    const outward = f.ax === 'x' ? new Vector3(f.sg, 0, 0) : new Vector3(0, 0, f.sg);
    const u0 = f.ax === 'x' ? p.z : p.x, v0 = p.y;
    const R = .7 + 1.4 * e, count = Math.round((phone ? 4 : 6) + 10 * e);
    // the scar: a dark patch on the face where the blocks came from
    const sc = CreatePlane('rubbleScar', { size: 1 }, scene); sc.material = scarMat; sc.isPickable = false;
    sc.scaling.set(R * 2.1, R * 2.1, 1);
    sc.position = f.ax === 'x' ? new Vector3(f.plane + f.sg * .02, v0, u0) : new Vector3(u0, v0, f.plane + f.sg * .02);
    sc.lookAt(sc.position.add(outward));
    scars.push({ m: sc, t: 0, hold: HOLD[0] + (HOLD[1] - HOLD[0]) * Math.random(), size: R * 2.1 });
    if (scars.length > MAX_SCARS) { const o = scars.shift(); o.m.dispose(); }
    // the blocks: a cluster of cells over the scar, each a little rough (random size and depth)
    const speed = 3 + 6 * e;
    for (let i = 0; i < count; i++) {
      const r = R * Math.sqrt(Math.random()), an = Math.random() * 6.283;
      const du = Math.cos(an) * r, dv = Math.sin(an) * r * 1.1 + .2;
      const w = .35 + .35 * Math.random(), h = .35 + .35 * Math.random(), d = .3 + .2 * Math.random();
      const m = getBox(w, h, d); if (!m) break;
      // the block's home: in the face, its outer side flush with the face plane (the wall it came out of)
      const out = f.plane + f.sg * (d / 2 + .02);
      const home = f.ax === 'x' ? new Vector3(out, v0 + dv, u0 + du) : new Vector3(u0 + du, v0 + dv, out);
      m.position.copyFrom(home); m.rotation.set(0, 0, 0);
      const homeRot = new Vector3(0, 0, 0);
      const vout = outward.scale(speed * (.6 + .6 * Math.random())).addInPlace(new Vector3(0, 1.4 + 3 * Math.random() * e, 0))
        .addInPlace(new Vector3(Math.random() - .5, 0, Math.random() - .5).scale(speed * .3));
      const spin = new Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).scale(6 + 8 * e);
      const hold = HOLD[0] + (HOLD[1] - HOLD[0]) * Math.random();
      chunks.push({ m, home, homeRot, vel: vout, spin, h: h / 2, state: 'fall', t: 0, hold });
    }
    // dust, out from the break
    dust.emitter = p.clone(); dust.manualEmitCount = Math.round((phone ? 20 : 40) * (.5 + e));
    return true;
  }

  function update(dt) {
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i], m = c.m; c.t += dt;
      if (c.state === 'fall') {
        c.vel.y -= G * dt; m.position.addInPlace(c.vel.scale(dt));
        m.rotation.addInPlace(c.spin.scale(dt));
        const g = groundAt(m.position.x, m.position.z) + c.h;
        if (m.position.y < g) {
          m.position.y = g;
          const impact = -c.vel.y;
          if (impact > 1.2) { c.vel.y = impact * RESTITUTION; c.vel.x *= FRICTION; c.vel.z *= FRICTION; c.spin.scaleInPlace(.6); }
          else { c.vel.set(0, 0, 0); c.spin.set(0, 0, 0); c.state = 'rest'; c.t = 0; }
        }
        if (c.t > 1.5 && c.state === 'fall') { c.state = 'rest'; c.t = 0; }
      } else if (c.state === 'rest') {
        if (c.t > c.hold) { c.state = 'back'; c.t = 0; }
      } else if (c.state === 'back') {
        const k = 1 - Math.exp(-dt * BACK);
        m.position.x += (c.home.x - m.position.x) * k; m.position.y += (c.home.y - m.position.y) * k; m.position.z += (c.home.z - m.position.z) * k;
        m.rotation.x += (c.homeRot.x - m.rotation.x) * k; m.rotation.y += (c.homeRot.y - m.rotation.y) * k; m.rotation.z += (c.homeRot.z - m.rotation.z) * k;
        if (Vector3.DistanceSquared(m.position, c.home) < 1e-4) { putBack(m); chunks.splice(i, 1); }
      }
    }
    // a scar stays while its blocks are out, then closes over about a second
    for (let i = scars.length - 1; i >= 0; i--) {
      const sc = scars[i]; sc.t += dt;
      if (sc.t > sc.hold + 1) { sc.m.dispose(); scars.splice(i, 1); continue; }
      if (sc.t > sc.hold) sc.m.scaling.setAll(sc.size * Math.max(.001, 1 - (sc.t - sc.hold)));
    }
  }
  return {
    hit, update,
    get count() { return chunks.length; },
    dispose() { for (const c of chunks) c.m.dispose(); for (const s of scars) s.m.dispose(); for (const m of pool) m.dispose(); dust.dispose(); },
  };
}
