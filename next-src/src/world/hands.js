// HANDS (0.49): real hands with moving fingers, for every character.
//
// Why: until now the fingers were SCULPTED into one fixed grip (no finger bones), so whatever the arms did, the hands stayed
// a toy's hands: "like Lego, like an action figure". Every film and big game hand has a skeleton: 3 joints per finger and
// 3 for the thumb (the same bones as Epic's mannequin and the Universal Animation Library), and the animators pose them on
// every key: open, relaxed, gripping, spread for balance. This file does that for our body, in two parts:
//
//   1. HandBuilder (once, at load): cuts the sculpted hands off the body mesh, builds a new gloved hand in their place
//      (palm, four fingers, thumb, rounded and slightly chunky so it reads at game distance) and adds 15 finger bones per
//      hand to the body's own skeleton. So the hands are part of the body: no extra draw calls, same light, same ink.
//   2. Hand (one per hand, per character): poses the fingers every frame from a small library of hand shapes, with a
//      critically damped spring per joint (Daniel Holden, "Spring-It-On", 2021) and a little delay from the index to the
//      little finger, so a closing hand ROLLS shut like a real one instead of snapping (overlapping action, Disney's 12
//      principles). The fingers also trail behind fast hand turns (drag / follow-through), and a gun grip is found by
//      closing each finger until it touches the grip (the auto-grasp idea from GraspIt!, Miller & Allen 2004).
//
// Hand space (the hand bone's own axes on this body, measured from the mesh): +y = toward the fingertips, +z = thumb side,
// the PALM faces -x on the right hand and +x on the left. All sizes in metres.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Bone } from '@babylonjs/core/Bones/bone';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';

// ---- THE SHAPE (hand space, right/left share it; the palm side flips). A strong, slightly stylised adult hand in a glove:
// palm 9.5 cm long and 8.2 cm wide at the knuckles, fingers a touch thicker than life so they read on a phone screen.
//   at: [y, z] of the knuckle (MCP) on the palm; len: the three bones (proximal, middle, distal); r: thickness at the
//   knuckle (tapers to the tip); fan: rest spread (rad, + = toward the thumb)
export const FINGERS = {
  index:  { at: [.092,  .027], len: [.037, .022, .019], r: .0118, fan:  .07 },
  middle: { at: [.097,  .008], len: [.041, .025, .020], r: .0122, fan:  .0 },
  ring:   { at: [.093, -.011], len: [.039, .024, .019], r: .0114, fan: -.06 },
  pinky:  { at: [.085, -.029], len: [.031, .018, .017], r: .0099, fan: -.15 },
};
// the thumb leaves the palm low on the thumb side, angled forward and a little to the palm side
export const THUMB = { at: [.018, .024], len: [.036, .029, .025], r: .0138, dir: [.4, .86, .3] };   // dir: [palm-ward, toward fingers, out to the thumb side]
export const FINGER_NAMES = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const PALM = { y0: -.016, y1: .094, w0: .060, w1: .084, t0: .040, t1: .031 };   // from the wrist (under the glove cuff) to the knuckles
const HAND = { fingers: FINGERS, thumb: THUMB, palm: PALM, taper: .74, soft: 1 };
// 28 Dec 2026: A FIGHTER'S HAND (hero v3; Khaya: "weak, small, not realistic"). The first hand is 18.3 cm from wrist to fingertip; a man his height has 19.7
// (Drillis & Contini 1966: .108 of height), and thick sleeves make it look smaller still, so this one is 20.6 and a good centimetre wider, in a leather glove.
// What makes a hand look strong is not length but the parts that do the work: the wrist as wide as the palm's heel, the thumb's muscle, a row of knuckles with
// valleys between, and fingers that stay thick to the end, squarer than a tube and widest at the joints.
//   pads: how far each of those stands out (m).   leather: black where a glove wears: the palm, the inside of the fingers, a pad over each knuckle
export const HAND_FIGHTER = {
  fingers: {
    index:  { at: [.104,  .0325], len: [.042, .025, .0215], r: .0137, fan:  .06 },
    middle: { at: [.109,  .0105], len: [.046, .028, .0225], r: .0142, fan:  .0 },
    ring:   { at: [.105, -.0125], len: [.043, .027, .0215], r: .0134, fan: -.05 },
    pinky:  { at: [.096, -.0335], len: [.035, .021, .0195], r: .0119, fan: -.13 },
  },
  thumb: { at: [.022, .029], len: [.041, .033, .028], r: .0163, dir: [.4, .86, .3] },
  palm: { y0: -.018, y1: .106, w0: .070, w1: .099, t0: .047, t1: .034 }, taper: .84, soft: .78,
  pads: { knuckle: .0052, valley: .0022, thumb: .0105, heel: .0065, hollow: .0030, joint: .07 }, leather: .13,
};
const SIDES = 8;                       // sides of each finger tube (a rounded octagon; the light normals make it read round). Phones: 6
export const boneName = (f, i, s) => `fh_${f}${i}_${s}`;   // (NOT the library's index_01_l names: the UAL clips carry tracks for those,
                                                           //  made for a different hand, and would fight these poses)

// ---------------------------------------------------------------------------------------------------------------------------
// 1. BUILD (once per body model, on the asset container, before any character is made from it)
// ---------------------------------------------------------------------------------------------------------------------------
export class HandBuilder {
  // body: the skinned body mesh in the container; regionOf(v): the body part of a vertex (4 = hands, from its vertex colour)
  constructor(body, regionOf, sides = 8, shape = null) {
    this.shape = shape || HAND;
    this.sides = sides; this.body = body; this.sk = body.skeleton; this.regionOf = regionOf;
    this.nextIndex = Math.max(...this.sk.bones.map((b, i) => b._index ?? i)) + 1;   // new bones go after the last joint
  }
  build() {
    const b = this.body, P = Array.from(b.getVerticesData(VertexBuffer.PositionKind)), N = Array.from(b.getVerticesData(VertexBuffer.NormalKind)),
      C = Array.from(b.getVerticesData(VertexBuffer.ColorKind)), J = Array.from(b.getVerticesData(VertexBuffer.MatricesIndicesKind)),
      W = Array.from(b.getVerticesData(VertexBuffer.MatricesWeightsKind)), I = Array.from(b.getIndices());
    this.geo = { P, N, C, J, W, I };
    const report = {};
    for (const side of ['l', 'r']) report[side] = this.buildSide(side);
    // write the new body back (same vertex layout; the sculpted fingers are gone, the new hands appended)
    b.setVerticesData(VertexBuffer.PositionKind, P, false, 3); b.setVerticesData(VertexBuffer.NormalKind, N, false, 3);
    b.setVerticesData(VertexBuffer.ColorKind, C, false, 4); b.setVerticesData(VertexBuffer.MatricesIndicesKind, J, false, 4);
    b.setVerticesData(VertexBuffer.MatricesWeightsKind, W, false, 4); b.setIndices(I);
    this.sk.prepare(true);
    return report;
  }
  buildSide(side) {
    const sk = this.sk, hb = sk.bones.find(x => x.name === 'hand_' + side), node = hb._linkedTransformNode;
    const bind = hb.getAbsoluteInverseBindMatrix().clone().invert();   // hand space -> body mesh space (the T-pose the mesh was modelled in)
    const inv = hb.getAbsoluteInverseBindMatrix(), g = this.geo, pn = side === 'r' ? -1 : 1;   // pn: which way the palm faces along x
    const hIdx = hb._index ?? sk.bones.indexOf(hb);
    // ---- cut: drop every triangle of the sculpted hand past the wrist (the wrist ring stays, under the glove cuff)
    const local = v => Vector3.TransformCoordinates(new Vector3(g.P[v * 3], g.P[v * 3 + 1], g.P[v * 3 + 2]), inv);
    const mine = new Map();
    const isHand = v => { if (this.regionOf(v) !== 4) return false; if (!mine.has(v)) { const q = local(v); mine.set(v, Math.abs(q.x) < .2 && q.y > -.06 && q.y < .25 && Math.abs(q.z) < .12 ? q.y : null); } return mine.get(v) !== null; };
    const keep = []; let cut = 0;
    for (let t = 0; t < g.I.length; t += 3) { const a = g.I[t], b = g.I[t + 1], c = g.I[t + 2];
      if (isHand(a) && isHand(b) && isHand(c) && Math.max(mine.get(a), mine.get(b), mine.get(c)) > this.shape.palm.y0 + .012) { cut++; continue; } keep.push(a, b, c); }
    g.I.length = 0; g.I.push(...keep);
    // ---- bones: a chain of three per finger, linked to transform nodes under the hand node (so the clips' hand pose carries them)
    const bones = {}, mk = (name, parentBone, parentNode, pos, rot) => {
      const tn = new TransformNode(name, node.getScene(), true); tn.parent = parentNode; tn.position.copyFrom(pos); tn.rotationQuaternion = rot.clone();
      // (pure node: not added to the scene list by itself; it lives in the container's hierarchy, so every character gets a copy)
      const m = Matrix.Compose(Vector3.One(), rot, pos), bone = new Bone(name, sk, parentBone, m, m.clone(), m.clone(), this.nextIndex++);
      bone.linkTransformNode(tn); return { bone, tn };
    };
    // rest frames. Fingers: straight along +y, fanned about the palm's normal (x). Thumb: its own frame, y along the thumb
    const chains = {};
    for (const f of FINGER_NAMES) {
      const spec = f === 'thumb' ? this.shape.thumb : this.shape.fingers[f], base = new Vector3(f === 'thumb' ? pn * .006 : 0, spec.at[0], spec.at[1]);
      let q0;
      if (f === 'thumb') { const d = new Vector3(pn * spec.dir[0], spec.dir[1], spec.dir[2]).normalize(), x = new Vector3(pn, 0, 0), xp = x.subtract(d.scale(Vector3.Dot(x, d))).normalize(), z = Vector3.Cross(xp, d).normalize();
        q0 = Quaternion.FromRotationMatrix(Matrix.FromValues(xp.x, xp.y, xp.z, 0, d.x, d.y, d.z, 0, z.x, z.y, z.z, 0, 0, 0, 0, 1)); }
      else q0 = Quaternion.RotationAxis(new Vector3(1, 0, 0), spec.fan);
      const c = []; let pB = hb, pN = node;
      for (let i = 0; i < 3; i++) { const pos = i === 0 ? base : new Vector3(0, spec.len[i - 1], 0), rot = i === 0 ? q0 : Quaternion.Identity();
        const o = mk(boneName(f, i + 1, side), pB, pN, pos, rot); c.push(o); pB = o.bone; pN = o.tn; bones[boneName(f, i + 1, side)] = o; }
      chains[f] = c;
    }
    // ---- geometry, in hand space, then carried to the body's space by the hand's bind matrix
    const parts = [];
    parts.push(this.palm(pn, hIdx, chains));
    for (const f of FINGER_NAMES) parts.push(this.finger(f, chains[f], hIdx, pn));
    let added = 0;
    for (const part of parts) {
      const o = g.P.length / 3, nrm = [];
      VertexData.ComputeNormals(part.P, part.I, nrm);
      for (let v = 0; v < part.P.length / 3; v++) {
        const p = Vector3.TransformCoordinates(new Vector3(part.P[v * 3], part.P[v * 3 + 1], part.P[v * 3 + 2]), bind), n = Vector3.TransformNormal(new Vector3(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]), bind).normalize();
        g.P.push(p.x, p.y, p.z); g.N.push(n.x, n.y, n.z);
        g.C.push(4 / 255, 1, part.ao[v], 1);                         // region 4 (hands) + full shade + its baked AO (chars.js reads these)
        g.J.push(...part.J[v]); g.W.push(...part.W[v]);
      }
      // the black leather: those triangles get corners of their own, so the seam is a clean line
      if (part.dark) { const twin = new Map(), L = this.shape.leather; for (let q = 0; q < part.I.length; q++) if (part.dark[(q / 3) | 0]) { const v = part.I[q]; if (!twin.has(v)) { const a = o + v, n = g.P.length / 3; twin.set(v, n - o);
        for (const [k, w] of [['P', 3], ['N', 3], ['C', 4], ['J', 4], ['W', 4]]) for (let c = 0; c < w; c++) g[k].push(g[k][a * w + c]); g.C[n * 4 + 1] = L; } part.I[q] = twin.get(v); } }
      for (const i of part.I) g.I.push(i + o); added += part.I.length / 3;
    }
    return { cut, added, bones: Object.keys(bones).length };
  }
  // ---- the palm: a rounded box lofted from the wrist (under the cuff) to the knuckles, closed over the top. Mostly the hand
  // bone; the knuckle row follows each finger's first bone a little, so a fist bunches the back of the hand like a real one
  palm(pn, hIdx, chains) {
    const PALM = this.shape.palm, pad = this.shape.pads, lite = this.sides < 8, P = [], I = [], J = [], W = [], ao = [], rows = pad ? (lite ? 8 : 12) : lite ? 6 : 9, ring = pad ? (lite ? 14 : 22) : lite ? 10 : 14;   // (phones: a lighter palm)
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, y = PALM.y0 + (PALM.y1 - PALM.y0) * t, w = PALM.w0 + (PALM.w1 - PALM.w0) * Math.min(1, t * 1.6), th = PALM.t0 + (PALM.t1 - PALM.t0) * t;
      // the knuckle line slopes down to the little finger, like a real hand (and the top row tucks in to round the edge)
      const tuck = r === rows ? .78 : r === rows - 1 ? .95 : 1;
      for (let k = 0; k < ring; k++) {
        const a = k / ring * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a);
        // superellipse cross-section: flat back and palm, round edges (exponent .55 ~ a soft box)
        const sx = Math.sign(cx) * Math.pow(Math.abs(cx), .55), szz = Math.sign(sz) * Math.pow(Math.abs(sz), .55);
        let x = sx * th / 2 * tuck, z = szz * w / 2 * tuck, yy = y - (z < 0 ? -z * .25 : 0) * t;   // (little-finger side lower)
        // the palm side has the thick pads (thenar under the thumb, a cushion under the knuckles): push the palm face out a little
        if (sx * pn > 0) x += pn * .004 * Math.sin(t * Math.PI) * (1 + .6 * Math.max(0, szz));
        if (pad) { const G = (q, m, s) => Math.exp(-(((q - m) / s) ** 2)), flat = Math.min(1, Math.abs(cx) * 1.6);
          if (sx * pn < 0) { let up = 0, near = 9; for (const f of ['index', 'middle', 'ring', 'pinky']) { const d = z - this.shape.fingers[f].at[1]; up += G(d, 0, .0068); near = Math.min(near, Math.abs(d)); }
            x -= pn * flat * G(t, .93, .12) * (pad.knuckle * Math.min(1, up) - pad.valley * Math.min(1, near / .011)); }      // the back: four knuckles and the valleys between them
          else x += pn * flat * (pad.thumb * G(t, .30, .26) * G(z, .026, .020) + pad.heel * G(t, .32, .28) * G(z, -.026, .016) - pad.hollow * G(t, .55, .2) * G(z, 0, .015)); }   // the palm: the thumb's muscle, the heel, the hollow
        P.push(x - pn * .002, yy, z);
        // weights: the hand bone, and near the knuckles a share of the nearest finger's first bone
        const near = this.nearFinger(z), share = Math.max(0, (t - .72) / .28) * .35;
        const thumbShare = z > .015 && t < .55 && sx * pn > -.2 ? .3 * (1 - t / .55) : 0;
        if (thumbShare > 0) { J.push(hIdx, chains.thumb[0].bone._index, 0, 0); W.push(1 - thumbShare, thumbShare, 0, 0); }
        else if (share > 0) { J.push(hIdx, chains[near][0].bone._index, 0, 0); W.push(1 - share, share, 0, 0); }
        else { J.push(hIdx, 0, 0, 0); W.push(1, 0, 0, 0); }
        ao.push(sx * pn > .3 ? .82 : 1);                             // the palm a shade darker (it faces away from the sky)
      }
    }
    for (let r = 0; r < rows; r++) for (let k = 0; k < ring; k++) { const a = r * ring + k, b = r * ring + (k + 1) % ring, c = a + ring, d = b + ring; I.push(a, c, b, b, c, d); }
    // close the top (knuckle end) with a fan to its centre, and the bottom (hidden in the cuff) too
    for (const [r, flip] of [[rows, false], [0, true]]) { const o = P.length / 3; let cx = 0, cy = 0, cz = 0; for (let k = 0; k < ring; k++) { cx += P[(r * ring + k) * 3]; cy += P[(r * ring + k) * 3 + 1]; cz += P[(r * ring + k) * 3 + 2]; }
      P.push(cx / ring, cy / ring + (flip ? 0 : .004), cz / ring); J.push(...J.slice(r * ring * 4, r * ring * 4 + 4)); W.push(...W.slice(r * ring * 4, r * ring * 4 + 4)); ao.push(1);
      for (let k = 0; k < ring; k++) { const a = r * ring + k, b = r * ring + (k + 1) % ring; flip ? I.push(o, a, b) : I.push(o, b, a); } }
    const L = this.shape.leather, dark = L && [];
    if (L) byQuad(P, I, rows * ring, dark, c => c.x * pn > .0035 || (c.x * pn < -.010 && c.y > PALM.y1 - .024 - Math.max(0, -c.z) * .25));   // (the palm, and a band over the knuckles)
    return { P, I, J: chunk(J), W: chunk(W), ao, dark };
  }
  nearFinger(z) { let best = 'index', d = 9; for (const f of ['index', 'middle', 'ring', 'pinky']) { const e = Math.abs(this.shape.fingers[f].at[1] - z); if (e < d) { d = e; best = f; } } return best; }
  // ---- one finger: a tapered rounded tube along its three bones, slightly fuller at the joints (knuckles), a domed tip.
  // Built bone by bone in each bone's REST frame (so the bend happens exactly at the joint) and carried to hand space.
  finger(f, chain, hIdx, pn) {
    const S = this.sides;
    const spec = f === 'thumb' ? this.shape.thumb : this.shape.fingers[f], P = [], I = [], J = [], W = [], ao = [];
    // rest matrices bone -> hand space
    const M = []; let acc = Matrix.Identity();
    for (let i = 0; i < 3; i++) { const tn = chain[i].tn, m = Matrix.Compose(Vector3.One(), tn.rotationQuaternion, tn.position); acc = m.multiply(acc); M.push(acc.clone()); }
    const L = spec.len, total = L[0] + L[1] + L[2], r0 = spec.r, rTip = r0 * this.shape.taper, soft = this.shape.soft, jt = this.shape.pads?.joint ?? 0;
    const rad = s => r0 + (rTip - r0) * (s / total);                 // taper along the whole finger
    const idx = i => chain[i].bone._index;
    // rings: [bone, y in that bone, blend to the NEXT bone (0..1), radius scale]
    const R = [];
    const start = f === 'thumb' ? -.012 : -.012;                       // (starts inside the palm: no gap when it bends)
    R.push([0, start, 0, 1.0]);
    for (let i = 0; i < 3; i++) {
      const l = L[i];
      if (i > 0) R.push([i, .0, 0, 1.05 + jt]);                             // the joint itself: a touch fuller (knuckle)
      if (S < 8) R.push([i, l * .5, 0, 1]); else { R.push([i, l * .35, 0, 1 - jt * .3]); R.push([i, l * .7, 0, .99 - jt * .3]); }   // (phones: one ring mid-bone)
      if (i < 2) R.push([i, l - .004, .5, 1.03]);                      // just before the joint: half each, for a clean bend
    }
    let s0 = 0;
    for (const [bi, y, blend, k] of R) {
      const sAlong = [0, L[0], L[0] + L[1]][bi] + Math.max(0, y), r = rad(sAlong) * k, o = P.length / 3;
      for (let j = 0; j < S; j++) {
        const a = j / S * Math.PI * 2, sq = v => soft === 1 ? v : Math.sign(v) * Math.pow(Math.abs(v), soft), cx = sq(Math.cos(a)), cz = sq(Math.sin(a));
        // flatter on the back and palm side (a finger is wider than it is deep), fuller pad on the palm side
        const x = cx * r * .9 + (cx * pn > 0 ? pn * r * .08 : 0), z = cz * r;
        const p = Vector3.TransformCoordinates(new Vector3(x, y, z), M[bi]);
        P.push(p.x, p.y, p.z);
        if (bi === 0 && y < 0) { J.push(idx(0), hIdx, 0, 0); W.push(.75, .25, 0, 0); }
        else if (blend > 0) { J.push(idx(bi), idx(bi + 1), 0, 0); W.push(1 - blend, blend, 0, 0); }
        else { J.push(idx(bi), 0, 0, 0); W.push(1, 0, 0, 0); }
        ao.push(cx * pn > .5 ? .86 : 1);
      }
      s0 = sAlong;
    }
    const nR = R.length;
    for (let r = 0; r < nR - 1; r++) for (let j = 0; j < S; j++) { const a = r * S + j, b = r * S + (j + 1) % S, c = a + S, d = b + S; I.push(a, c, b, b, c, d); }
    // tip: a dome of two rings and a point, on the last bone
    const lastY = L[2] * (S < 8 ? .5 : .7), tipLen = L[2] - lastY;
    let prev = (nR - 1) * S;
    for (const [dy, sc] of S < 8 ? [[tipLen * .7, .7]] : [[tipLen * .55, .86], [tipLen * .9, .5]]) {
      const o = P.length / 3, r = rTip * sc;
      for (let j = 0; j < S; j++) { const a = j / S * Math.PI * 2, sq = v => soft === 1 ? v : Math.sign(v) * Math.pow(Math.abs(v), soft), cx = sq(Math.cos(a)), cz = sq(Math.sin(a)), p = Vector3.TransformCoordinates(new Vector3(cx * r * .9, lastY + dy, cz * r), M[2]); P.push(p.x, p.y, p.z); J.push(idx(2), 0, 0, 0); W.push(1, 0, 0, 0); ao.push(1); }
      for (let j = 0; j < S; j++) { const a = prev + j, b = prev + (j + 1) % S, c = o + j, d = o + (j + 1) % S; I.push(a, c, b, b, c, d); }
      prev = o;
    }
    const tip = P.length / 3, pt = Vector3.TransformCoordinates(new Vector3(0, L[2] + rTip * .15, 0), M[2]); P.push(pt.x, pt.y, pt.z); J.push(idx(2), 0, 0, 0); W.push(1, 0, 0, 0); ao.push(1);
    for (let j = 0; j < S; j++) I.push(prev + j, tip, prev + (j + 1) % S);
    // the base ring is inside the palm: close it so the outline has no hole
    const base = P.length / 3, b0 = Vector3.TransformCoordinates(new Vector3(0, start - .002, 0), M[0]); P.push(b0.x, b0.y, b0.z); J.push(idx(0), hIdx, 0, 0); W.push(.75, .25, 0, 0); ao.push(.8);
    for (let j = 0; j < S; j++) I.push(base, j, (j + 1) % S);
    const leather = this.shape.leather, dark = leather && [];
    if (leather) { const back = M[0].clone().invert(); byQuad(P, I, (nR - 1) * S, dark, c => { const b = Vector3.TransformCoordinates(c, back); return b.x * pn > r0 * .45 || (f !== 'thumb' && b.y < L[0] * .4); }); }        // (the inside of each finger, and round its root)
    return { P, I, J: chunk(J), W: chunk(W), ao, dark };
  }
}
// scratch objects shared by every hand (JavaScript is single-threaded, so one set is enough)
const TQ1 = new Quaternion(), TQ2 = new Quaternion(), TQ3 = new Quaternion(), TV1 = new Vector3(), TV2 = new Vector3(), TM1 = new Matrix();
// which triangles are leather, asked once per square (two triangles), so a seam runs straight along the squares and never in teeth
function byQuad(P, I, quads, out, dark) { const n = I.length / 3; for (let t = 0; t < n;) { const k = t < quads * 2 ? 2 : 1, c = new Vector3(); for (let i = t * 3; i < (t + k) * 3; i++) c.addInPlaceFromFloats(P[I[i] * 3], P[I[i] * 3 + 1], P[I[i] * 3 + 2]);
  const d = dark(c.scaleInPlace(1 / (3 * k))); for (let i = 0; i < k; i++) out.push(d); t += k; } }
const chunk = a => { const o = []; for (let i = 0; i < a.length; i += 4) o.push(a.slice(i, i + 4)); return o; };

// ---------------------------------------------------------------------------------------------------------------------------
// 2. HAND SHAPES. Each finger: [knuckle bend, middle bend, tip bend, spread]; the thumb: [base bend, across the palm
// (opposition), middle, tip]. Radians. Values from anatomy (finger joints bend ~90 / 100 / 70 deg at most) and from how
// animators pose hands: the little finger always curls a little more than the index (the "cascade"), a relaxed hand is
// never flat, a fist tucks the thumb over the middle finger's second joint.
// ---------------------------------------------------------------------------------------------------------------------------
// 0.102 NATURAL HANDS. His fingers were nearly straight in a sprint, a glide and a jump, which is most of what he does ("too flat"). The new shapes follow:
//   - measured resting angles, knuckle / middle / tip in degrees: index 27/26/10, middle 32/27/10, ring 24/32/8, little 29/34/12 (Lee & Jung 2014,
//     Int. J. Occup. Safety Ergon. 20:1), opened up about a third more so they read on a phone
//   - how animators pose hands (AnimSchool, Animation Mentor): the curve lives in the first TWO joints and the tip only follows; the index floats a little
//     straighter than the rest; middle and ring stay close as a pair; the little finger goes its own way; never evenly spaced, never a "spatula"
export const SHAPES = {
  //               thumb                  index                  middle                 ring                   pinky
  relaxed: { thumb: [.24, .42, .34, .2],   index: [.46, .53, .19, .0],  middle: [.64, .66, .20, .0],  ring: [.68, .78, .21, .05],  pinky: [.60, .82, .27, .05] },
  open:    { thumb: [-.02, -.2, .18, .1], index: [.12, .22, .09, .10],  middle: [.24, .32, .11, .02], ring: [.30, .38, .12, -.03], pinky: [.24, .36, .14, -.16] },
  // arms out for balance: the hand is open, but every finger still has its curve
  spread:  { thumb: [-.12, -.5, .14, .1], index: [.04, .22, .08, .22], middle: [.18, .34, .11, .03], ring: [.24, .38, .12, -.11], pinky: [.10, .28, .12, -.34] },
  fist:    { thumb: [.5, .7, .7, .5],  index: [1.45, 1.6, .9, 0],  middle: [1.5, 1.65, .95, 0], ring: [1.52, 1.68, .98, 0], pinky: [1.55, 1.7, 1.0, 0] },
  // a runner's hand: loose, cupped, as if holding something he mustn't crush, thumb resting on the index (a tense fist slows you down, coaches say)
  run:     { thumb: [.34, .58, .45, .3],    index: [.56, .82, .30, -.02],   middle: [.76, .98, .34, 0],  ring: [.84, 1.06, .36, .05],  pinky: [.80, 1.04, .40, .07] },
  // flat out: the same hand, opened by the speed, never straight
  sprint:  { thumb: [.26, .47, .36, .2],   index: [.30, .48, .18, -.02],   middle: [.48, .64, .21, 0],  ring: [.58, .74, .23, .05],  pinky: [.54, .78, .28, .05] },
  // the "knife hand" of the Rush and flight: long and together, with the soft step from index to little finger a real one has
  blade:   { thumb: [.24, .44, .28, .15],   index: [.10, .16, .07, -.03], middle: [.20, .24, .09, 0], ring: [.27, .30, .10, .03], pinky: [.30, .34, .12, .03] },
  // brushing the tall grass: open, soft, fingertips trailing (the stalks run through them)
  brush:   { thumb: [.05, .0, .22, .15],     index: [.16, .30, .14, .12], middle: [.24, .38, .16, .04], ring: [.28, .42, .16, -.04], pinky: [.24, .42, .2, -.14] },
  // 0.125 POWER. clutch: hooked round something heavy, every finger working. drive: the palm that sends it off, fingers wide, bent back and hard
  clutch:  { thumb: [-.02, -.30, .42, .40], index: [.12, .58, .50, .17], middle: [.18, .64, .54, .03], ring: [.24, .66, .54, -.10], pinky: [.20, .64, .56, -.26] },
  drive:   { thumb: [-.12, -.50, .10, .05], index: [-.10, .12, .10, .18], middle: [-.08, .12, .10, .04], ring: [-.06, .14, .12, -.10], pinky: [-.08, .16, .14, -.27] },
  // pushing with the palm (world/palms.js): the hand bent back, fingers open and curved a little away from the jet
  push:    { thumb: [-.05, -.35, .12, .1], index: [.02, .20, .10, .12], middle: [.06, .26, .12, .02], ring: [.10, .30, .13, -.07], pinky: [.08, .28, .14, -.20] },
  // THE RUNNER v5's HANDS (world/presence.js). ready: a man who draws fast, every finger already half way there. hook: thumb over the belt, fingers lying on it. fan: the open hand a power sits in.
  // pinch: cloth between thumb and two fingers. grip: round a wrist. hold: a palm that takes a fist. drum: fingertips on leather. sign: two fingers up, the rest folded under the thumb
  ready:   { thumb: [.10, .12, .30, .2],  index: [.24, .46, .20, .05],  middle: [.42, .62, .24, .01], ring: [.56, .74, .26, -.02], pinky: [.46, .70, .28, -.12] },
  hook:    { thumb: [-.05, -.15, .35, .3], index: [.52, .58, .22, .03], middle: [.60, .66, .24, 0], ring: [.68, .74, .26, 0], pinky: [.72, .80, .30, -.04] },
  fan:     { thumb: [-.12, -.42, .20, .15], index: [.06, .30, .16, .20], middle: [.16, .40, .20, .04], ring: [.28, .50, .22, -.10], pinky: [.22, .46, .24, -.30] },
  pinch:   { thumb: [.36, .62, .42, .25], index: [.78, .82, .30, 0], middle: [.88, .92, .34, 0], ring: [1.10, 1.10, .45, 0], pinky: [1.16, 1.16, .5, -.05] },
  grip:    { thumb: [.30, .55, .45, .3],  index: [.92, 1.05, .45, .02], middle: [.98, 1.10, .48, 0], ring: [1.02, 1.14, .50, 0], pinky: [1.02, 1.16, .52, -.03] },
  hold:    { thumb: [.12, .20, .30, .2],  index: [.42, .60, .28, .06], middle: [.48, .68, .30, .01], ring: [.54, .74, .32, -.04], pinky: [.50, .74, .34, -.12] },
  drum:    { thumb: [.05, .05, .25, .15], index: [.30, .40, .20, .06], middle: [.36, .46, .22, .01], ring: [.40, .50, .24, -.04], pinky: [.36, .50, .26, -.12] },
  sign:    { thumb: [.62, .95, .55, .4],  index: [.02, .04, .03, .03], middle: [.03, .05, .03, -.03], ring: [1.45, 1.55, .85, 0], pinky: [1.50, 1.60, .9, 0] },
  // reaching for the ground in a slide: pressed flat, fingers spread to take the weight (this one IS flat: the ground makes it so)
  plant:   { thumb: [-.2, -.6, 0, 0],    index: [-.1, .05, .1, .22], middle: [-.1, .05, .1, .06], ring: [-.08, .06, .1, -.12], pinky: [-.05, .08, .1, -.3] },
};
// what keeps a loose hand alive (0 = off). Only for shapes that are not holding or hitting anything: Hand.loose, set by world/limbs.js
export const HAND_LIFE = {
  turnUp: .30,      // palm turned up, the fingers curl in (their middle joint about 17 degrees more: Lee & Jung); palm down, they open a touch
  drift: .055,      // each finger's own slow wander (rad), over 3 to 6 s. Replaces a fast tremble he had even standing still
  swing: .030,      // how much the fingers trail when the hand whips round (was .018)
  own: .06,         // his two hands are never the same: how different (rad)
};

// ---------------------------------------------------------------------------------------------------------------------------
// 3. ONE HAND, live. hand = new Hand(ch, 'r'); each frame: hand.want('run', 1); hand.update(dt)
// ---------------------------------------------------------------------------------------------------------------------------
export class Hand {
  constructor(ch, side) {
    this.ch = ch; this.side = side; this.pn = side === 'r' ? -1 : 1;
    const n = name => ch.nodes[name + '_' + ch.tag];
    this.node = n('hand_' + side);
    this.j = {}; for (const f of FINGER_NAMES) this.j[f] = [1, 2, 3].map(i => n(boneName(f, i, side)));
    this.ok = FINGER_NAMES.every(f => this.j[f].every(Boolean));
    if (!this.ok) return;
    this.rest = {}; for (const f of FINGER_NAMES) this.rest[f] = this.j[f].map(b => b.rotationQuaternion.clone());
    // each joint's bend axis and spread axis in its own (rest) frame, worked out by test rotation, so no sign can be wrong:
    // + bend always moves the finger toward the palm, + spread toward the thumb (+z)
    const palmN = new Vector3(this.pn, 0, 0);
    this.axes = {};
    for (const f of FINGER_NAMES) {
      this.axes[f] = this.j[f].map((b, i) => {
        // the bone's rest rotation relative to the HAND (product down the chain)
        let q = Quaternion.Identity(); for (let k = 0; k <= i; k++) q = q.multiply(this.rest[f][k]);   // (bone -> hand: a.multiply(b) turns by b first, then a)
        const toLocal = v => { const m = new Matrix(); Matrix.FromQuaternionToRef(q, m); m.transpose(); return Vector3.TransformNormal(v, m).normalize(); };
        const dirL = new Vector3(0, 1, 0);
        // bend: toward the palm. For the thumb's first joint, toward the palm AND across it (to the little finger)
        const want = f === 'thumb' ? toLocal(palmN.scale(.3).add(new Vector3(0, 0, -1)).normalize()) : toLocal(palmN);   // (the thumb bends ACROSS the palm, toward the little finger)
        let bend = Vector3.Cross(dirL, want).normalize(); if (!this.moves(bend, dirL, want)) bend.scaleInPlace(-1);
        let spread = toLocal(new Vector3(0, 0, 1)); spread = Vector3.Cross(dirL, spread).normalize(); if (!this.moves(spread, dirL, toLocal(new Vector3(0, 0, 1)))) spread.scaleInPlace(-1);
        // thumb opposition: about the HAND's long axis, swinging the thumb over the palm
        let opp = toLocal(new Vector3(0, 1, 0)); if (f === 'thumb' && i === 0) { const across = toLocal(new Vector3(0, 0, -1)); if (!this.moves(opp, dirL, across)) opp.scaleInPlace(-1); }   // (+ swings the thumb in front of the palm)
        return { bend, spread, opp };
      });
    }
    // state: current angles and their speeds, per finger [4]
    this.cur = {}; this.vel = {}; this.tgt = {};
    for (const f of FINGER_NAMES) { this.cur[f] = SHAPES.relaxed[f].slice(); this.vel[f] = [0, 0, 0, 0]; this.tgt[f] = SHAPES.relaxed[f].slice(); }
    this.mix = []; this.drag = new Vector3(); this.prevQ = new Quaternion(); this.hasPrev = false; this.flutter = 0; this.T = Math.random() * 10;
    this.speed = 1; this.squeeze = 0; this.loose = 0; this.loose0 = 0; this.turn = 0;
    // his own hand: a small fixed difference per finger, not the same left and right
    this.own = {}; FINGER_NAMES.forEach((f, i) => { this.own[f] = Math.sin(i * 2.4 + (side === 'r' ? 1.1 : 4.0)) * HAND_LIFE.own; });
  }
  // does a small turn about `axis` move `dir` toward `to`?
  moves(axis, dir, to) { const q = Quaternion.RotationAxis(axis, .1), m = new Matrix(); Matrix.FromQuaternionToRef(q, m); const d2 = Vector3.TransformNormal(dir, m); return Vector3.Dot(d2, to) > Vector3.Dot(dir, to); }
  // ask for a shape (name from SHAPES, or an object of the same form) with a weight; the weights are normalised in update()
  want(shape, w = 1) { if (w > 0) this.mix.push(typeof shape === 'string' ? SHAPES[shape] : shape, w); }
  // per-frame: blend the wanted shapes, spring each joint toward it, add drag and flutter, write the bones
  update(dt) {
    if (!this.ok) return;
    this.T += dt;
    const M = this.mix; if (!M.length) M.push(SHAPES.relaxed, 1);
    let tw = 0; for (let k = 1; k < M.length; k += 2) tw += M[k];
    for (const f of FINGER_NAMES) for (let i = 0; i < 4; i++) { let s = 0; for (let k = 0; k < M.length; k += 2) s += (M[k]?.[f]?.[i] ?? SHAPES.relaxed[f][i]) * M[k + 1]; this.tgt[f][i] = s / tw; }
    M.length = 0;
    // DRAG: when the hand whips round, the fingers trail (they have weight). Hand angular speed about its own bend axis
    // (sideways turns of the wrist) bends them a little the other way, then they settle (the spring does the settling)
    // (0.50: worked in shared scratch objects: no new objects per frame, so no garbage-collector stutter on phones)
    const q = this.node.absoluteRotationQuaternion; let wb = 0;
    if (this.hasPrev && dt > 1e-4) { Quaternion.InverseToRef(this.prevQ, TQ1); q.multiplyToRef(TQ1, TQ2); const ang = 2 * Math.acos(Math.min(1, Math.abs(TQ2.w)));
      if (ang > 1e-4 && Number.isFinite(ang)) { TV1.set(TQ2.x, TQ2.y, TQ2.z).normalize().scaleInPlace(Math.sign(TQ2.w) || 1);
        this.node.getWorldMatrix().invertToRef(TM1); Vector3.TransformNormalToRef(TV1, TM1, TV2); TV2.normalize(); wb = TV2.z * ang / dt * -this.pn; } }
    this.prevQ.copyFrom(q); this.hasPrev = true;
    const dragB = Math.max(-.35, Math.min(.35, wb * HAND_LIFE.swing));
    // LOOSE (0..1, eased): how free this hand is to hang by its own weight. The palm's own direction decides how it hangs
    this.loose0 += (this.loose - this.loose0) * (1 - Math.exp(-dt / .15)); const K = this.loose0;
    const wm = this.node.getWorldMatrix().m, up = this.pn * wm[1] / (Math.hypot(wm[0], wm[1], wm[2]) || 1);   // (+1 = palm to the sky)
    this.turn += (Math.max(-.3, up) - this.turn) * (1 - Math.exp(-dt / .12));
    // each finger lags the one before it a touch (index first, little finger last): the closing hand ROLLS
    const lag = { thumb: .0, index: .0, middle: .012, ring: .024, pinky: .036 };
    for (const f of FINGER_NAMES) {
      const half = (.055 + lag[f]) / this.speed, y = 2 * Math.LN2 / half, e = Math.exp(-y * dt);
      for (let i = 0; i < 4; i++) {
        let target = this.tgt[f][i] + (i < 3 && f !== 'thumb' ? dragB * (i === 0 ? .6 : 1) : 0);
        // flutter: small, quick, out-of-step finger movement while brushing grass or in the Rush (life, not noise)
        if (this.flutter > 0 && i < 3) target += this.flutter * .12 * Math.sin(this.T * 13 + FINGER_NAMES.indexOf(f) * 1.7 + i);
        if (K > .01 && i < 3) { const n = FINGER_NAMES.indexOf(f), w = f === 'thumb' ? .4 : 1;
          target += K * w * (this.own[f] * (i === 2 ? .4 : 1) + (i === 1 ? HAND_LIFE.turnUp * this.turn : 0) + HAND_LIFE.drift * (i === 2 ? .3 : 1) * (Math.sin(this.T * (1.05 + .17 * n) + n * 1.9) * .6 + Math.sin(this.T * (.43 + .07 * n) + n * 2.7) * .4)); }
        if (this.wave > .01 && i < 2) { const n = FINGER_NAMES.indexOf(f); target += this.wave * (i ? .26 : .20) * Math.sin(this.T * 5.2 - n * .85); }      // one after the other, like a hand on a table
        if (this.squeeze > 0 && f === 'index' && i > 0) target += this.squeeze * .32;   // the trigger finger presses on a shot
        // critically damped spring (exact): no overshoot, no jitter, same feel at any frame rate
        const j0 = this.cur[f][i] - target, j1 = this.vel[f][i] + j0 * y;
        this.cur[f][i] = e * (j0 + j1 * dt) + target; this.vel[f][i] = e * (this.vel[f][i] - j1 * y * dt);
        if (!Number.isFinite(this.cur[f][i] + this.vel[f][i])) { this.cur[f][i] = SHAPES.relaxed[f][i]; this.vel[f][i] = 0; }   // (0.50 never keep a bad number)
      }
      this.write(f);
    }
    this.flutter = 0; this.wave = 0; this.squeeze = Math.max(0, this.squeeze - dt * 9);
  }
  // set one finger's three joints from its angles
  write(f) {
    const a = this.cur[f], J = this.j[f], ax = this.axes[f], R = Quaternion.RotationAxisToRef;
    // fingers: knuckle = bend + spread, then the middle and tip joints bend. Thumb: base = bend + opposition, then middle, tip
    if (f === 'thumb') { R(ax[0].bend, a[0], TQ1); R(ax[0].opp, a[1] * .8, TQ2); TQ1.multiplyToRef(TQ2, TQ3); }
    else { R(ax[0].bend, a[0], TQ1); R(ax[0].spread, a[3], TQ2); TQ1.multiplyToRef(TQ2, TQ3); }
    this.rest[f][0].multiplyToRef(TQ3, J[0].rotationQuaternion);                     // (rest, then the turn in the bone's own frame)
    R(ax[1].bend, f === 'thumb' ? a[2] : a[1], TQ1); this.rest[f][1].multiplyToRef(TQ1, J[1].rotationQuaternion);
    R(ax[2].bend, f === 'thumb' ? a[3] : a[2], TQ1); this.rest[f][2].multiplyToRef(TQ1, J[2].rotationQuaternion);
  }
  // 0.50 back to a calm relaxed hand at once (world/guard.js, after a bad pose)
  reset() { if (!this.ok) return; for (const f of FINGER_NAMES) { this.cur[f] = SHAPES.relaxed[f].slice(); this.vel[f].fill(0); this.write(f); } this.hasPrev = false; this.squeeze = 0; }
  // world position of a fingertip (for tests and the grass)
  tip(f) { const b = this.j[f][2]; b.computeWorldMatrix(true); const len = f === 'thumb' ? THUMB.len[2] : FINGERS[f].len[2]; return Vector3.TransformCoordinates(new Vector3(0, len, 0), b.getWorldMatrix()); }
}
