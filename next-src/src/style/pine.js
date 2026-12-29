// A SMALL BENT PINE in painted ink, anywhere: a crooked trunk and flat clouds of needles (cards with a brushed edge). The street's own (explore/dress.js) use the same recipe.
import { Pile } from '../explore/dress.js';
import { PAL, lin } from './inkwash.js';
// list: [x, y, z, size]. paint, wash = from makeWash()
export function buildPines(scene, { paint, wash }, list, { low = false, seed = 77 } = {}) {
  const S = new Pile(), L = new Pile(); let sd = seed; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647, wood = [...lin(PAL.timber), .6];
  for (const [x, y0, z, s] of list) { let p = [x, y0, z], th = R() * 6, a = .5 * s;
    const limb = (p, q, r, r2) => { for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const A = (o, k, r) => [o[0] + (u - v * k) * r, o[1], o[2] + (v + u * k) * r]; S.quad(A(p, 1, r), A(p, -1, r), A(q, -1, r2), A(q, 1, r2), wood); } };
    const cloud = (c, r) => { const n = low ? 9 : 17; for (let i = 0; i < n; i++) { const t = i * 2.4, d = r * Math.sqrt(i / n) * .8, k = r * (.62 + R() * .3), o = [c[0] + Math.cos(t) * d, c[1] + (1 - i / n) * .30 * s + R() * .10, c[2] + Math.sin(t) * d], y = R() * 6.3, ux = Math.cos(y) * k, uz = Math.sin(y) * k, tl = (R() - .5) * .7 * k, g = lin('#46543a').map(v => v * (.6 + R() * .7));
      L.quad([o[0] - ux - uz, o[1] - .12 - tl, o[2] - uz + ux], [o[0] + ux - uz, o[1] - .12 + tl, o[2] + uz + ux], [o[0] + ux + uz, o[1] + .12 + tl, o[2] + uz - ux], [o[0] - ux + uz, o[1] + .12 - tl, o[2] - uz - ux], g, [0, 0, 0, 0].fill(R()), [[0, 0], [1, 0], [1, 1], [0, 1]]); } };
    for (let i = 0; i < 6; i++) { const q = [p[0] + Math.cos(th) * a, p[1] + .60 * s, p[2] + Math.sin(th) * a]; limb(p, q, .15 * s * (1 - i * .13), .15 * s * (.87 - i * .13)); p = q; th += 1.5 + R() * 1.2; a *= .85; if (i > 1 && i < 5) { const t = R() * 6.3, c = [q[0] + Math.cos(t) * s, q[1] + .30 * s, q[2] + Math.sin(t) * s]; limb(q, c, .06 * s, .03 * s); cloud(c, (.95 - i * .08) * s); } } cloud([p[0], p[1] + .1, p[2]], .85 * s); }
  return [S.mesh(scene, 'pine_wood', paint('pine_wood', 'flat')), L.mesh(scene, 'pine_leaf', paint('pine_leaf', 'leaf', { twoSide: true, thin: .6, map: wash }))];
}
