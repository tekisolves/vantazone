// HALCYON EXO-FRAME (0.45): the hard parts over a trooper's uniform, after Khaya's enemy reference (matte black frame,
// a bone-white face with a red mark, a side lens, cables in the neck, stencilled unit numbers). The mask's cut and the
// mark are OUR OWN. Built from shapes in code, in the body's own standing (bind) space, every point tied to one bone,
// so it moves with him and the whole kit is ONE draw per trooper.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { ink } from '../style/toon.js';
import { roomy } from './guard.js';   // (0.50 a box for every pose)

const lin = h => Color3.FromHexString(h).toLinearSpace();
const BLACK = lin('#3b3e48'), DARK = lin('#1d1f26'), STEEL = lin('#6a6e79'), BONE = lin('#ded7c8'), EMBER = lin('#ff4a2c'), PAINT = lin('#cfc9bd');
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function kit(boneIndex, flip) {
  const o = { p: [], n: [], c: [], ln: [], ji: [], jw: [], i: [] };
  let bone = 0;
  // a surface from f(u, v) -> point, u and v in 0..1. `out` = a point inside the part (normals face away from it)
  function sheet(f, nu, nv, col, inside, line = .7) {
    const base = o.p.length / 3, P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    const at = (i, j) => P[j * (nu + 1) + i];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at(i, j); let n = norm(cross(sub(at(Math.min(nu, i + 1), j), at(Math.max(0, i - 1), j)), sub(at(i, Math.min(nv, j + 1)), at(i, Math.max(0, j - 1)))));
      const away = norm(sub(p, typeof inside === 'function' ? inside(p) : inside)); if (!isFinite(n[0]) || Math.hypot(...n) < .5) n = away; else if (dot(n, away) < 0) n = n.map(v => -v);
      vert(p, n, col, line);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; tri(a, b, d); tri(a, d, c); }
  }
  function vert(p, n, col, line) { o.p.push(...p); o.n.push(n[0] * line, n[1] * line, n[2] * line); o.ln.push(...n, 0); o.c.push(col.r, col.g, col.b, .45); o.ji.push(bone, 0, 0, 0); o.jw.push(1, 0, 0, 0); }
  function tri(a, b, c) { const P = k => o.p.slice(k * 3, k * 3 + 3), n = o.ln.slice(a * 4, a * 4 + 3), f = cross(sub(P(b), P(a)), sub(P(c), P(a)));
    if (Math.hypot(...f) < 1e-10) return; if ((dot(f, n) > 0) === flip) o.i.push(a, c, b); else o.i.push(a, b, c); }
  // rounded block / shell (a superellipsoid): c centre, r half sizes, e < 1 = boxier. axes = its own x, y, z directions
  const sgn = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  function blob(c, r, col, { e = .5, ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], n = 12, m = 8, line = .7 } = {}) {
    sheet((u, v) => { const a = u * Math.PI * 2, b = (v - .5) * Math.PI, x = sgn(Math.cos(b), e) * sgn(Math.sin(a), e) * r[0], y = sgn(Math.sin(b), e) * r[1], z = sgn(Math.cos(b), e) * sgn(Math.cos(a), e) * r[2];
      return add(add(add(c, ax[0], x), ax[1], y), ax[2], z); }, n, m, col, c, line);
  }
  // a tube along points (cables, lenses)
  function tube(pts, rad, col, sides = 6, line = .4) {
    const path = t => { const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), f = t * (pts.length - 1) - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)];
      return [0, 1, 2].map(i => .5 * (2 * p1[i] + (p2[i] - p0[i]) * f + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * f * f + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * f * f * f)); };
    const mid = t => path(Math.max(0, Math.min(1, t))), segs = (pts.length - 1) * 4;
    sheet((u, v) => { const d = norm(sub(mid(v + .02), mid(v - .02))), s = norm(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), t = cross(d, s), a = u * Math.PI * 2; return add(add(mid(v), s, Math.cos(a) * rad), t, Math.sin(a) * rad); }, sides, segs, col, p => { let best = pts[0], bd = 9; for (let i = 0; i <= segs; i++) { const q = mid(i / segs), d = Math.hypot(...sub(p, q)); if (d < bd) { bd = d; best = q; } } return best; }, line);
    for (const [at, to] of [[0, .01], [1, .99]]) { const c = mid(at), d = norm(sub(c, mid(to))), s = norm(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), t = cross(d, s), base = o.p.length / 3; vert(c, d, col, 0);   // end caps
      for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2; vert(add(add(c, s, Math.cos(a) * rad), t, Math.sin(a) * rad), d, col, 0); }
      for (let i = 0; i < sides; i++) tri(base, base + 1 + i, base + 2 + i); }
  }
  // paint: flat polygons on a surface. surf(x, y) -> [point, normal]; poly in the surface's own 2D units
  function paint(surf, poly, col, lift = .002) {
    const base = o.p.length / 3, c = poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length], [0, 0]);
    for (const q of [c, ...poly]) { const [p, n] = surf(q[0], q[1]); vert(add(p, n, lift), n, col, 0); }
    for (let i = 0; i < poly.length; i++) tri(base, base + 1 + i, base + 1 + (i + 1) % poly.length);
  }
  return { o, sheet, blob, tube, paint, on(name) { bone = boneIndex(name); } };
}

// stencil digits: seven bars with gaps, like sprayed army numbers. Box 1 wide x 2 tall
const SEG = { a: [.08, 1.8, .92, 2], b: [.8, 1.08, 1, 1.74], c: [.8, .26, 1, .92], d: [.08, 0, .92, .2], e: [0, .26, .2, .92], f: [0, 1.08, .2, 1.74], g: [.14, .9, .86, 1.1] };
const DIGIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abfgcd'];
function number(k, surf, text, h, col) {
  const s = h / 2, W = text.length * 1.35 - .35;
  [...text].forEach((d, i) => { for (const g of DIGIT[+d]) { const [x0, y0, x1, y1] = SEG[g], X = x => (x + i * 1.35 - W / 2) * s, Y = y => (y - 1) * s; k.paint(surf, [[X(x0), Y(y0)], [X(x1), Y(y0)], [X(x1), Y(y1)], [X(x0), Y(y1)]], col); } });
}
// HALCYON's mark, ours: a broken ring (the halo that doesn't close) with a falling blade through it
function mark(k, surf, r, col) {
  const arc = (a0, a1) => { for (let i = 0; i < 7; i++) { const p = a0 + (a1 - a0) * i / 7, q = a0 + (a1 - a0) * (i + 1) / 7, at = (a, m) => [Math.cos(a) * r * m, Math.sin(a) * r * m]; k.paint(surf, [at(p, 1), at(q, 1), at(q, .68), at(p, .68)], col); } };
  arc(1.95, 4.35); arc(-1.2, 1.2);
  k.paint(surf, [[-r * .22, r * 1.25], [r * .22, r * 1.25], [0, -r * 1.3]], col);
}

// a plate that wraps round a part: x from -w..w, y from y0..y1, z = front(y) falling back by `wrap` at the sides
function plate(k, { cx = 0, y0, y1, w, z, wrap = .04, col, nu = 8, nv = 6, back = .025 }) {
  const at = (x, y) => { const t = (y - y0) / (y1 - y0), ww = w(t), u = ww ? (x - cx) / ww : 0; return [x, y, z(t) - wrap * u * u]; };
  k.sheet((u, v) => { const y = y0 + (y1 - y0) * v; return at(cx + (u * 2 - 1) * w(v), y); }, nu, nv, col, p => [cx, p[1], p[2] - .1]);
  // the plate's thickness: a skirt round the edge, going back
  const edge = t => { const s = t * 4, f = s % 1, side = Math.floor(s) % 4, [u, v] = side === 0 ? [f, 0] : side === 1 ? [1, f] : side === 2 ? [1 - f, 1] : [0, 1 - f]; return at(cx + (u * 2 - 1) * w(v), y0 + (y1 - y0) * v); };
  k.sheet((u, v) => add(edge(Math.min(u, .9999)), [0, 0, -1], v * back), 24, 1, DARK, [cx, (y0 + y1) / 2, z(.5) - .08], .3);
  return (x, y) => { const X = cx + x, Y = (y0 + y1) / 2 + y, p = at(X, Y), dx = sub(at(X + .004, Y), at(X - .004, Y)), dy = sub(at(X, Y + .004), at(X, Y - .004)); let n = norm(cross(dx, dy)); if (n[2] < 0) n = n.map(v => -v); return [p, n]; };
}
const curve = pts => t => { const k = Math.min(pts.length - 2, Math.max(0, Math.floor(t * (pts.length - 1)))), f = t * (pts.length - 1) - k; return pts[k] + (pts[k + 1] - pts[k]) * f; };

function build(boneIndex, flip, unit, heavy) {
  const k = kit(boneIndex, flip);
  // ---- HEAD ----
  k.on('Head');
  k.blob([0, 1.702, -.008], [.122, .145, .132], BLACK, { e: .85, n: 18, m: 12 });                     // the skull
  const face = plate(k, { y0: 1.592, y1: 1.822, w: curve([.022, .066, .098, .106, .094, .052]), z: curve([.128, .148, .153, .152, .134, .078]), wrap: .058, col: BONE, nu: 12, nv: 14, back: .03 });
  for (const s of [-1, 1]) { k.paint(face, [[s * .018, -.008], [s * .082, .016], [s * .084, .001], [s * .022, -.018]], DARK); k.paint(face, [[s * .03, -.011], [s * .062, .001], [s * .063, -.005], [s * .032, -.015]], EMBER, .003); }   // eyes: two cut slits, a coal in each
  mark(k, (x, y) => face(x, y + .056), .019, EMBER);
  for (const s of [-1, 1]) { k.paint(face, [[s * .006, -.072], [s * .016, -.07], [s * .044, -.104], [s * .036, -.106]], DARK); k.paint(face, [[s * .062, -.036], [s * .098, -.02], [s * .099, -.027], [s * .064, -.043]], DARK); }   // jaw and cheek seams
  for (const s of [-1, 1]) { k.tube([[s * .108, 1.686, -.012], [s * .14, 1.686, -.012]], .042, STEEL, 12, .6); k.tube([[s * .134, 1.686, -.012], [s * .149, 1.686, -.012]], .024, DARK, 10); }   // ear cans
  k.tube([[-.134, 1.722, .0], [-.14, 1.73, .07], [-.138, 1.73, .158]], .019, DARK, 8, .6);            // the side lens
  k.tube([[-.138, 1.73, .156], [-.138, 1.73, .166]], .012, EMBER, 8, 0);
  k.tube([[.142, 1.7, -.02], [.16, 1.79, -.06], [.155, 1.9, -.09]], .004, DARK, 4, 0);               // whip aerial
  // ---- NECK: cables from the jaw down into the collar ----
  k.on('neck_01');
  for (const s of [-1, 1]) { k.tube([[s * .075, 1.64, .02], [s * .125, 1.575, .04], [s * .095, 1.47, .115]], .014, DARK); k.tube([[s * .042, 1.6, .075], [s * .06, 1.53, .125], [s * .045, 1.45, .14]], .011, STEEL);
    k.tube([[s * .06, 1.64, -.085], [s * .115, 1.565, -.14], [s * .09, 1.46, -.17]], .016, DARK); }
  // ---- CHEST ----
  k.on('spine_03');
  const chest = plate(k, { y0: 1.292, y1: 1.488, w: curve([.108, .16, .178, .13]), z: curve([.166, .19, .186, .122]), wrap: .075, col: BLACK });
  mark(k, (x, y) => chest(x, y + .008), .043, EMBER);
  for (const [x, y, w] of [[-.1, -.052, .042], [-.1, -.064, .028], [.062, .056, .05]]) k.paint(chest, [[x, y], [x + w, y], [x + w, y + .006], [x, y + .006]], PAINT);
  k.blob([0, 1.36, -.2], [.12, .14, .06], BLACK, { e: .35 });                                        // power pack
  for (const s of [-1, 1]) { k.blob([s * .072, 1.37, -.262], [.028, .1, .022], STEEL, { e: .45 }); k.blob([s * .072, 1.43, -.284], [.008, .026, .004], EMBER, { e: .4, line: 0 }); }
  k.on('spine_02'); plate(k, { y0: 1.195, y1: 1.28, w: curve([.092, .118]), z: curve([.152, .166]), wrap: .055, col: BLACK });
  for (const s of [-1, 1]) k.tube([[s * .115, 1.3, .12], [s * .17, 1.23, .03], [s * .12, 1.13, -.1]], .013, DARK);
  k.on('spine_01'); plate(k, { y0: 1.105, y1: 1.184, w: curve([.07, .095]), z: curve([.14, .152]), wrap: .05, col: STEEL });
  k.on('pelvis'); const cod = plate(k, { y0: .9, y1: 1.02, w: curve([.028, .082, .09]), z: curve([.115, .15, .13]), wrap: .05, col: BLACK }); mark(k, cod, .016, EMBER);
  // ---- ARMS (standing space has them out to the sides) ----
  for (const [s, side] of [[1, 'l'], [-1, 'r']]) {
    const big = heavy ? 1.15 : 1;
    k.on('upperarm_' + side);
    const c = [s * .245, 1.488, -.062], rx = .098 * big, ry = .07 * big, rz = .1 * big;
    k.blob(c, [rx, ry, rz], BLACK, { e: .55, n: 16, m: 10 });
    // the number sits on the side that faces out when the arm hangs (up, in the standing pose), head toward the shoulder
    number(k, (x, y) => [[c[0] - s * y, c[1] + ry * 1.02, c[2] + s * x * 1], [0, 1, 0]], unit, .056, PAINT);
    k.tube([[s * .31, 1.455, -.075], [s * .44, 1.45, -.08]], .062, DARK, 10, .5);
    k.on('lowerarm_' + side);
    k.blob([s * .585, 1.462, -.072], [.098, .058, .062], BLACK, { e: .5 }); k.blob([s * .47, 1.452, -.1], [.036, .034, .034], STEEL, { e: .8 });
  }
  // ---- LEGS ----
  for (const [s, side] of [[1, 'l'], [-1, 'r']]) {
    k.on('thigh_' + side);
    const th = plate(k, { cx: s * .122, y0: .61, y1: .9, w: curve([.05, .068, .078, .06]), z: curve([.062, .09, .092, .07]), wrap: .055, col: BLACK });
    if (s < 0) number(k, (x, y) => th(x, y + .02), unit, .075, PAINT); else mark(k, (x, y) => th(x, y + .04), .022, PAINT);
    k.on('calf_' + side);
    k.blob([s * .114, .53, .018], [.052, .062, .038], STEEL, { e: .6 });                             // knee cap
    plate(k, { cx: s * .114, y0: .17, y1: .47, w: curve([.042, .05, .064, .05]), z: curve([-.004, .006, .028, .022]), wrap: .048, col: BLACK });
  }
  return k.o;
}

const UNITS = ['07', '12', '20', '31', '44', '58', '63', '90'];
let count = 0;
export function armour(ch, scene) {
  const body = ch.meshes.find(m => m.skeleton && !m.name.startsWith('outfit')), sk = body.skeleton;
  // which way round does this body wind its triangles? copy that
  const P = body.getVerticesData('position'), N = body.getVerticesData('lightN'), I = body.getIndices(); let same = 0;
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], f = cross(sub([P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], A), sub([P[c * 3], P[c * 3 + 1], P[c * 3 + 2]], A));
    same += Math.sign(dot(f, [N[a * 4], N[a * 4 + 1], N[a * 4 + 2]])); }
  const bone = n => Math.max(0, sk.bones.findIndex(b => b.name === n || b.name.startsWith(n + '_c')));
  const o = build(bone, same > 0, UNITS[count++ % UNITS.length], !!ch.look.scale);
  const m = new Mesh('armour' + ch.tag, scene), v = new VertexData(); v.positions = o.p; v.indices = o.i; v.normals = o.n; v.colors = o.c; v.matricesIndices = o.ji; v.matricesWeights = o.jw; v.applyToMesh(m);
  m.setVerticesData('lightN', o.ln, false, 4);
  m.parent = body.parent; m.position.copyFrom(body.position); m.rotationQuaternion = body.rotationQuaternion ? body.rotationQuaternion.clone() : null; m.scaling.copyFrom(body.scaling);
  m.skeleton = sk; roomy(m, .55); m.numBoneInfluencers = 4; m.material = ch.heroMat; m.hasVertexAlpha = true; m.isPickable = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = body.alwaysSelectAsActiveMesh;
  m.renderOutline = true; m.outlineWidth = .006; m.outlineColor = ink(scene, '#0b0a10');
  ch.meshes.push(m); ch.armour = m; return m;
}
