// DREAM MOOD (0.32.0): a very subtle "storybook adventure" feel, inspired by the dreamy look of games like
// Kingdom Hearts but all our own shapes and colours (nothing copied). Two small touches:
//  1. HEART MOTES: a few tiny glowing hearts drift slowly up around you, like dust in a sunbeam. Warm gold by day,
//     coral at Signal Hour, Signal-teal at night. Few of them, faint, so you feel them more than see them.
//  2. GLASS CIRCLES: under each beacon, a faint round "stained glass" pattern lies on the ground (our Signal colours,
//     a heart in the middle). It pulses softly until you find that beacon, then stays lit. Glows more at night.
// Cheap on phones: one quad drawn 14 to 40 times (one draw call), one shared texture per effect, one flat quad per beacon,
// no lighting on any of it.
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Constants } from '@babylonjs/core/Engines/constants';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { INK } from '../style/identity.js';

// a heart drawn with two curves (no font needed, so it looks the same on every device)
function heartPath(g, cx, cy, s) {
  g.beginPath(); g.moveTo(cx, cy + s * .35);
  g.bezierCurveTo(cx - s * .9, cy - s * .2, cx - s * .45, cy - s * .85, cx, cy - s * .35);
  g.bezierCurveTo(cx + s * .45, cy - s * .85, cx + s * .9, cy - s * .2, cx, cy + s * .35); g.closePath();
}

// mote colour per mood (r, g, b, strength). Night is the brightest: that's when the island "dreams".
const MOTE = { morning: [1, .86, .62, .5], day: [1, .93, .70, .5], dusk: [1, .62, .55, .6], night: [.55, 1, .9, .85] };

// a soft round glow with a small heart inside (white: the particle system tints it)
function moteTexture(scene) {
  const S = 64, t = new DynamicTexture('dreamMote', { width: S, height: S }, scene, true), g = t.getContext();
  g.clearRect(0, 0, S, S);
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(.45, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, S, S);
  heartPath(g, S / 2, S / 2 + 3, 15); g.fillStyle = 'rgba(255,255,255,1)'; g.fill();
  t.hasAlpha = true; t.update(); return t;
}

// the stained glass circle: rings of coloured panes split by dark "lead" lines, a heart at the centre
function glassTexture(scene) {
  const S = 256, c = S / 2, t = new DynamicTexture('dreamGlass', { width: S, height: S }, scene, true), g = t.getContext();
  g.clearRect(0, 0, S, S);
  // panes: [inner radius, outer radius, number of panes, colours to cycle through]
  const rings = [[34, 70, 8, [INK.signal, INK.halo]], [70, 104, 12, ['#9FE6F2', INK.bone, INK.signal]], [104, 124, 24, [INK.halo, '#7FC7E8']]];
  for (const [r0, r1, n, cols] of rings) for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    g.beginPath(); g.arc(c, c, r1, a0, a1); g.arc(c, c, r0, a1, a0, true); g.closePath();
    g.fillStyle = cols[i % cols.length]; g.globalAlpha = .55; g.fill(); g.globalAlpha = 1;
    g.strokeStyle = INK.vanta; g.lineWidth = 3; g.stroke();   // the lead between panes
  }
  g.beginPath(); g.arc(c, c, 34, 0, Math.PI * 2); g.fillStyle = 'rgba(237,231,220,.5)'; g.fill(); g.strokeStyle = INK.vanta; g.lineWidth = 3; g.stroke();
  heartPath(g, c, c + 4, 26); g.fillStyle = INK.heart; g.fill(); g.strokeStyle = INK.vanta; g.lineWidth = 2.5; g.stroke();
  g.beginPath(); g.arc(c, c, 125, 0, Math.PI * 2); g.strokeStyle = INK.vanta; g.lineWidth = 4; g.stroke();   // outer rim
  t.hasAlpha = true; t.update(); return t;
}

export function buildDream(scene, tier, beacons, groundAt) {
  // ---- 1. heart motes around the player: ONE small quad drawn n times (thin instances), moved in plain JS.
  // (No particle system: it would pull in extra engine code and shaders; 40 quads is nothing for the CPU.)
  const n = tier.name === 'LOW' ? 14 : tier.name === 'MID' ? 28 : 40, R = 14;   // how many, and how far around you (m)
  const quad = CreatePlane('dreamMotes', { size: 1 }, scene);
  const mm = new StandardMaterial('dreamMoteM', scene);
  mm.diffuseTexture = moteTexture(scene); mm.diffuseTexture.hasAlpha = true; mm.useAlphaFromDiffuseTexture = true;
  mm.emissiveColor = Color3.White(); mm.disableLighting = true; mm.backFaceCulling = false;
  mm.alphaMode = Constants.ALPHA_ADD;                                      // glow: adds light, never darkens
  quad.material = mm; quad.isPickable = false; quad.alwaysSelectAsActiveMesh = true;   // (instances move around: skip the bounds check)
  const mats = new Float32Array(n * 16), cols = new Float32Array(n * 4);
  // each mote: position, drift speed, age, life, size, spin
  const motes = [];
  const spawn = (o, p, anyAge) => { o.x = p.x + (Math.random() * 2 - 1) * R; o.z = p.z + (Math.random() * 2 - 1) * R;
    o.y = p.y + .3 + Math.random() * 4; o.vx = (Math.random() - .5) * .3; o.vz = (Math.random() - .5) * .3; o.vy = .1 + Math.random() * .2;
    o.life = 6 + Math.random() * 4; o.age = anyAge ? Math.random() * o.life : 0; o.size = .1 + Math.random() * .14; o.spin = Math.random() * 6; return o; };
  for (let i = 0; i < n; i++) motes.push({});
  quad.thinInstanceSetBuffer('matrix', mats, 16, false); quad.thinInstanceSetBuffer('color', cols, 4, false);
  let seeded = false, tint = [1, 1, 1, 0];
  const tmpM = new Matrix(), sc = new Vector3(), tr = new Vector3(), rq = new Quaternion();

  // ---- 2. glass circles under the beacons
  const mat = new StandardMaterial('dreamGlassM', scene);
  mat.diffuseTexture = glassTexture(scene); mat.useAlphaFromDiffuseTexture = true;
  mat.emissiveColor = Color3.White(); mat.disableLighting = true; mat.zOffset = -2;   // (zOffset: drawn on top of the ground, no flicker)
  mat.backFaceCulling = false;
  const circles = beacons.map((b, i) => {
    const cx = b.x + .5, cz = b.z, h = groundAt(cx, cz);                   // centred between the terminal and the pillar
    const q = CreateGround('dreamGlass' + i, { width: 5.4, height: 5.4 }, scene);
    q.position.set(cx, h + .07, cz);
    // tilt to the slope so it lies flat on the ground (slope from the ground height 1.5 m either side)
    const sx = (groundAt(cx + 1.5, cz) - groundAt(cx - 1.5, cz)) / 3, sz = (groundAt(cx, cz + 1.5) - groundAt(cx, cz - 1.5)) / 3;
    q.rotation.set(-Math.atan(sz), 0, Math.atan(sx));
    q.material = mat; q.isPickable = false; q.visibility = .3;   // (one shared material; visibility = this circle's own strength)
    return { b, q, ph: i * .9 };
  });

  let t = 0, mood = '';
  return {
    motes, circles,
    update(dt, pos, m) {
      t += dt;
      const name = m ? m.name : 'day', night = m ? m.stars : 0;            // (stars: 0 by day, 1 at night: a handy "how dark" number)
      if (name !== mood) { mood = name; tint = MOTE[name] || MOTE.day; }
      if (!seeded) { seeded = true; for (const o of motes) spawn(o, pos, true); }   // already floating when you arrive
      // face the camera (a billboard): every mote uses the camera's turn, plus its own gentle spin
      const cam = scene.activeCamera, cr = cam ? cam.absoluteRotation : Quaternion.Identity();
      for (let i = 0; i < n; i++) {
        const o = motes[i]; o.age += dt;
        // too old, or left behind as you run: start again somewhere around you
        if (o.age > o.life || Math.abs(o.x - pos.x) > R * 1.3 || Math.abs(o.z - pos.z) > R * 1.3) spawn(o, pos, false);
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.spin += dt * .5;
        const k = o.age / o.life, fade = Math.min(1, k / .2, (1 - k) / .2) * tint[3];   // fade in, hold, fade out
        const tw = .75 + .25 * Math.sin(t * 3 + i);                                     // a soft twinkle
        Quaternion.RotationAxisToRef(Vector3.Forward(), Math.sin(o.spin) * .35, rq); cr.multiplyToRef(rq, rq);
        sc.set(o.size, o.size, o.size); tr.set(o.x, o.y, o.z); Matrix.ComposeToRef(sc, rq, tr, tmpM); tmpM.copyToArray(mats, i * 16);
        cols[i * 4] = tint[0] * fade * tw; cols[i * 4 + 1] = tint[1] * fade * tw; cols[i * 4 + 2] = tint[2] * fade * tw; cols[i * 4 + 3] = 1;
      }
      quad.thinInstanceBufferUpdated('matrix'); quad.thinInstanceBufferUpdated('color');
      for (const c of circles) {
        // unfound: a slow soft pulse; found: steady and a bit brighter. Everything glows more at night.
        const base = c.b.found ? .5 : .36 + .08 * Math.sin(t * 1.4 + c.ph);
        c.q.visibility = Math.min(.85, base + night * .3);
      }
    },
  };
}
