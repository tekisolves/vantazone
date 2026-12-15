// HAIR (0.38): SPONGE TWISTS with a BURST FADE, in the game's painted / cel look (Arcane, Fortnite), built and fitted
// to the hero's real head once, on the first posed frame, then carried by the head bone like the glasses.
//
// The steps (all positions in the head's own frame: x = his right, y = up, z = where he looks):
//  1. SCALP: the triangles of the hero mesh painted as hair (body region 13 in chars.js): that is exactly his hairline.
//  2. BURST FADE: a thin shell laid over the scalp, pushed out along the smoothed surface normals. A fade value f
//     (0 = full hair, 1 = skin) is worked out for every point: a half-circle "burst" round each ear (the classic burst
//     fade shape) and a fade down the nape. The shell gets thinner and its colour blends into his skin as f rises, so
//     the fade reads as hair getting shorter, not a hard line.
//  3. TWISTS: root points spread over the top with POISSON-DISK sampling (random points, area-weighted, each kept only
//     if it's at least ~1 cm from every point already kept): even coverage, no clumps or bald patches, no grid look.
//     Each twist is a short tapered tube, standing out from the scalp with a little lean back and a soft droop,
//     longest on the crown and shorter toward the fade. Painted look: a SPIRAL band of light and dark runs round each
//     tube (the coil), the tip catches a warm highlight, the roots sit in shadow (baked into the vertex colours).
//  4. Same cel shader and inked outline as the hero (style/toon.js), one merged mesh = one draw call (+ its outline).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { SHADES } from './shades.js';
import { ink } from '../style/toon.js';
import { SKINS, HAIR } from './chars.js';

export const HAIRSTYLE = {
  spacing: .0145,        // Poisson-disk minimum distance between loc roots (m); LOW tier uses 1.25x
  len: [.02, .036],      // loc length range (m), longest on the crown
  rad: [.0068, .0088],   // loc radius at the root (m): thick, chunky strands (0.38.1)
  sides: 5, rings: 4,    // tube detail
  shell: [.0006, .0032], // fade shell thickness: fully faded .. full hair (m)
  tipLight: '#3d3737',   // 0.41: the tips are only a little lighter than the roots, matte (the colour itself: HAIR in chars.js)
};

// small seeded random, so his hair is the same every time the game loads
function rng(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makeHair(scene, ch, tier, skin = 'dark') {
  const head = ch.nodes['Head_' + ch.tag], body = ch.meshes.find(x => x.skeleton && x.getTotalVertices && x.getTotalVertices());
  if (!head || !body || !ch.regions) return null;
  const H = HAIRSTYLE, g = new TransformNode('hair', scene); g.rotationQuaternion = new Quaternion(); g.setEnabled(false);
  const self = { node: g, mesh: null, stats: null };
  let off = null; const tmp = new Matrix(), sc = new Vector3(), q = new Quaternion(), tr = new Vector3();

  function build(toLocal) {
    // ---- 1. SCALP
    const P = body.getPositionData(true, true), I = body.getIndices(), M = body.getWorldMatrix().multiply(toLocal), R = ch.regions;
    const V = [], v = new Vector3();
    for (let i = 0; i < P.length; i += 3) { Vector3.TransformCoordinatesFromFloatsToRef(P[i], P[i + 1], P[i + 2], M, v); V.push([v.x, v.y, v.z]); }
    const tris = []; for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2]; if (R[a] === 13 && R[b] === 13 && R[c] === 13) tris.push([a, b, c]); }
    // smoothed vertex normals over the scalp (area-weighted face normals), pointing out of the head
    const NRM = new Map(), cen = [0, .02, -.09];
    for (const [a, b, c] of tris) {
      const A = V[a], B = V[b], C = V[c], e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const mid = [(A[0] + B[0] + C[0]) / 3 - cen[0], (A[1] + B[1] + C[1]) / 3 - cen[1], (A[2] + B[2] + C[2]) / 3 - cen[2]];
      if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) n = n.map(x => -x);   // (whatever the winding: outward)
      for (const k of [a, b, c]) { const s = NRM.get(k) || [0, 0, 0]; NRM.set(k, [s[0] + n[0], s[1] + n[1], s[2] + n[2]]); }
    }
    for (const [k, n] of NRM) { const l = Math.hypot(...n) || 1; NRM.set(k, n.map(x => x / l)); }
    // ---- 2. BURST FADE value: 0 full hair .. 1 skin. A half-circle round each ear + the nape.
    const ear = [-.004, -.112];                                      // (y, z) of the middle of the ear (from the side map, see shades.js)
    const fade = p => {
      const dEar = Math.hypot(p[1] - ear[0], p[2] - ear[1]), side = smooth(.045, .065, Math.abs(p[0]));   // only on the sides of the head
      const burst = (1 - smooth(.03, .062, dEar)) * side;
      const nape = (1 - smooth(-.07, -.025, p[1])) * smooth(-.11, -.15, p[2]);
      return Math.min(1, Math.max(burst, nape));
    };
    const lin = h => Color3.FromHexString(h).toLinearSpace(), skinC = lin(SKINS[skin]), hairC = lin(HAIR[skin]), tipC = lin(H.tipLight);
    // 0.41 HAIR IS ONE MASS: the light sees mostly the round shape of the whole head of hair (an egg round `cen`) and only a
    // little of each lock, so it goes from light on top to shade underneath in one sweep instead of sparkling on every lock
    const pos = [], col = [], nor = [], idx = [], lit = [], mass = (p, n) => { const d = [(p[0] - cen[0]) / .085, (p[1] - cen[1]) / .10, (p[2] - cen[2]) / .10], l = Math.hypot(...d) || 1, k = .72;
      const o = [0, 1, 2].map(i => d[i] / l * k + n[i] * (1 - k)), m = Math.hypot(...o) || 1; return o.map(x => x / m); };
    const vert = (p, n, c, ao = .8, type = 2) => { pos.push(p[0], p[1], p[2]); lit.push(...mass(p, n), type); nor.push(n[0], n[1], n[2]); col.push(c.r, c.g, c.b, ao * .45); return pos.length / 3 - 1; };
    // the shell: every scalp vertex, pushed out by the local thickness, coloured hair -> skin through the fade
    const map = new Map();
    for (const [k, n] of NRM) {
      const p = V[k], f = fade(p), t = H.shell[1] + (H.shell[0] - H.shell[1]) * f, c = Color3.Lerp(hairC, Color3.Lerp(hairC, skinC, .85), f * f);
      map.set(k, vert([p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t], n, c, .85));
    }
    for (const [a, b, c] of tris) {
      const A = V[a], B = V[b], C = V[c], e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], na = NRM.get(a);
      if (n[0] * na[0] + n[1] * na[1] + n[2] * na[2] >= 0) idx.push(map.get(a), map.get(c), map.get(b)); else idx.push(map.get(a), map.get(b), map.get(c));   // (Babylon is clockwise-front)
    }
    // ---- 3. TWISTS: Poisson-disk roots on the top (where the fade is low)
    const rnd = rng(1337), area = [], acc = [];
    let total = 0;
    for (const t of tris) { const [A, B, C] = t.map(k => V[k]); const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      total += .5 * Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]); area.push(total); }
    const rMin = H.spacing * (tier && tier.name === 'LOW' ? 1.25 : 1), roots = [];
    for (let tries = 0; tries < 6000; tries++) {
      // area-weighted random triangle (binary search on the running total), then a uniform random point inside it
      const r = rnd() * total; let lo = 0, hi = area.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (area[m] < r) lo = m + 1; else hi = m; }
      const [a, b, c] = tris[lo]; let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
      const A = V[a], B = V[b], C = V[c], p = [0, 1, 2].map(i => A[i] + (B[i] - A[i]) * u + (C[i] - A[i]) * w);
      const f = fade(p); if (f > .2 || p[1] < -.03) continue;                 // twists only where the hair is full
      if (roots.some(o => (o[0] - p[0]) ** 2 + (o[1] - p[1]) ** 2 + (o[2] - p[2]) ** 2 < rMin * rMin)) continue;
      const na = NRM.get(a), nb = NRM.get(b), nc = NRM.get(c), n = [0, 1, 2].map(i => na[i] * (1 - u - w) + nb[i] * u + nc[i] * w), l = Math.hypot(...n);
      roots.push([...p, n[0] / l, n[1] / l, n[2] / l, f]);
    }
    // each twist: a curved tapered tube with spiral coil shading
    const S = H.sides, RG = H.rings;
    for (const [x, y, z, nx, ny, nz, f] of roots) {
      const crown = smooth(-.02, .09, y);                                 // longer on top
      const L = (H.len[0] + (H.len[1] - H.len[0]) * crown * (.75 + .25 * rnd())) * (1 - f * 1.5);
      const r0 = H.rad[0] + (H.rad[1] - H.rad[0]) * rnd();
      // direction: out from the scalp, leaning a little back, with a little random wander (no two the same)
      // 0.38.1 the classic short spiky locs: they stand UP and splay OUT from the head (more up, a little back, each its own way)
      let d = [nx * 1.15 + (rnd() - .5) * .4, ny + .45 + (rnd() - .5) * .25, nz * .9 - .12 + (rnd() - .5) * .35]; const dl = Math.hypot(...d); d = d.map(k => k / dl);
      // a frame round the direction (two perpendicular axes) for the tube's rings
      const up = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      let s1 = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const s1l = Math.hypot(...s1); s1 = s1.map(k => k / s1l);
      const s2 = [d[1] * s1[2] - d[2] * s1[1], d[2] * s1[0] - d[0] * s1[2], d[0] * s1[1] - d[1] * s1[0]];
      const base = pos.length / 3, spin = rnd() * 6.283, coils = 2.2 + rnd();
      for (let k = 0; k <= RG; k++) {
        const t = k / RG, droop = L * .06 * t * t;                       // a soft droop toward the tip (weight)
        const c = [x + d[0] * L * t - nx * .0015, y + d[1] * L * t - droop - ny * .0015, z + d[2] * L * t - nz * .0015];   // (root sunk 1.5 mm into the scalp: no gap)
        const rr = r0 * (1 - .22 * t);                                   // (only a little taper: blunt, chunky locs)
        for (let j = 0; j < S; j++) {
          const a = j / S * 6.283 + spin, ca = Math.cos(a), sa = Math.sin(a), n = [s1[0] * ca + s2[0] * sa, s1[1] * ca + s2[1] * sa, s1[2] * ca + s2[2] * sa];
          const band = .5 + .5 * Math.sin(a + t * coils * 6.283);         // the twist: a light / dark spiral round each loc
          const c0 = Color3.Lerp(hairC, tipC, Math.max(0, t - .45) * 1.5 * (.5 + .5 * band));   // warm painted highlight toward the tip
          vert([c[0] + n[0] * rr, c[1] + n[1] * rr, c[2] + n[2] * rr], n, c0.scale(.78 + .3 * band), .30 + .65 * t);   // roots darker (AO)
        }
      }
      for (let k = 0; k < RG; k++) for (let j = 0; j < S; j++) { const a = base + k * S + j, b = base + k * S + (j + 1) % S, c2 = a + S, d2 = b + S; idx.push(a, c2, b, b, c2, d2); }
      // rounded tip: one point just past the end
      const tt = [x + d[0] * (L + r0 * .55) - nx * .0015, y + d[1] * (L + r0 * .55) - L * .06 - ny * .0015, z + d[2] * (L + r0 * .55) - nz * .0015];   // a blunt round end
      const tip = vert(tt, d, Color3.Lerp(hairC, tipC, .6), .95), lr = base + RG * S;
      for (let j = 0; j < S; j++) idx.push(lr + j, tip, lr + (j + 1) % S);
    }
    // winding: Babylon draws CLOCKWISE triangles as the front. Ours came out the other way round, so the inked outline
    // (which draws the inflated back faces) showed through as a pale film: swap two corners of every triangle.
    for (let i = 0; i < idx.length; i += 3) { const t2 = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t2; }
    // ---- 4. one mesh, the hero's cel material and inked outline
    const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.normals = nor; vd.colors = col;
    const m = new Mesh('hairMesh', scene); vd.applyToMesh(m); m.parent = g; m.isPickable = false; m.hasVertexAlpha = true;
    m.setVerticesData('lightN', lit, false, 4);
    m.material = ch.heroMat || body.material; m.renderOutline = true; m.outlineWidth = .0011; m.outlineColor = ink(scene, '#0d0b0c');
    m.receiveShadows = true;
    self.mesh = m; self.stats = { scalpTris: tris.length, twists: roots.length, tris: idx.length / 3 };
  }

  scene.onAfterRenderObservable.addOnce(() => {
    head.computeWorldMatrix(true); ch.root.computeWorldMatrix(true);
    // the same head frame as the glasses (shades.js), so both are fitted in one coordinate system
    const m = ch.root.getWorldMatrix(), F = Vector3.TransformNormal(Vector3.Forward(), m).normalize(), U = Vector3.Up();
    const P = head.getAbsolutePosition().add(U.scale(SHADES.up)).add(F.scale(SHADES.fwd));
    const want = Matrix.Compose(Vector3.One(), Quaternion.FromLookDirectionLH(F.negate(), U), P);
    build(Matrix.Invert(want));
    off = want.multiply(Matrix.Invert(head.getWorldMatrix()));
    g.setEnabled(true);
  });
  scene.onBeforeCameraRenderObservable.add(() => {
    if (!off) return;
    head.computeWorldMatrix(true); off.multiplyToRef(head.getWorldMatrix(), tmp);
    tmp.decompose(sc, q, tr); g.position.copyFrom(tr); g.rotationQuaternion.copyFrom(q);
  });
  return self;
}
