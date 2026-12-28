// CITY LIFE (0.44): the signs that people live here. Market stalls on the plaza, awnings and hanging signs over the shops, bunting and
// washing over the street, benches, crates, plants, warm street lamps, birds. None of it is downloaded: it is built here from boxes
// and sheets, then MERGED by what it's made of, so the whole town's clutter is only five draws:
//   solid  wood, metal, stone          cloth  awnings, flags, washing (moves in the wind, on the graphics card)
//   sign   boards with Vantic words    glow   lamp heads (light up as it gets dark)          ink  pen strokes on the edges
// TO ADD SOMETHING: write a small function that calls box() / sheet() / rope(), and call it from the bottom of buildCityLife.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { painterly } from '../style/painterly.js';
import { inkStrokes } from '../style/ink.js';
import { addHalo, HALO } from '../world/halo.js';
import { vantic, INK } from '../style/identity.js';

const H = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
// the town's own colours: worn, warm, a little teal. Never pure, never neon
const C = { wood: H('#7A5A41'), woodL: H('#A07C58'), iron: H('#3B3F49'), stone: H('#9A968C'), bone: H('#E9DFC9'), wine: H('#A83A41'), teal: H('#3E8F8A'), gold: H('#D9A441'), navy: H('#34466B'), moss: H('#5C8A4E'), rust: H('#B5663C'), sky: H('#8FB9C9'), plum: H('#6C4661') };
const CLOTHS = [C.wine, C.teal, C.gold, C.navy, C.rust, C.sky];

// a pile of triangles with colours. kind 'sway' = the 4th colour number says how much a point moves in the wind
const hangs = new Set();
class Pile { constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.u = []; }
  quad(a, b, c, d, col, sw = [0, 0, 0, 0], uv = null) { const o = this.p.length / 3, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => -x / l);
    [a, b, c, d].forEach((q, k) => { this.p.push(...q); this.n.push(...n); this.c.push(col[0], col[1], col[2], 1 - sw[k]); if (uv) this.u.push(...uv[k]); }); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  mesh(scene, name, mat) { const m = new Mesh(name, scene); hangs.add(m); const v = new VertexData(); v.positions = this.p; v.normals = this.n; v.colors = this.c; v.indices = this.i; if (this.u.length) v.uvs = this.u; v.applyToMesh(m); m.material = mat; m.isPickable = false; m.freezeWorldMatrix(); return m; } }

export function buildCityLife(scene, world, tier, town) {
  const low = tier.name === 'LOW', solid = new Pile(), cloth = new Pile(), sign = new Pile(), glow = new Pile(), vanta = new Pile(), edges = []; let sd = 4242; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647, any = a => a[R() * a.length | 0];
  const { CX, CZ, H: G, PLAZA, X0, X1, Z0, Z1, fronts } = town;
  // ---- building blocks. at = {x, z, r}: a spot and which way it faces; local x = along, y = up, z = out of the wall
  const spot = (x, z, r, y = G) => { const c = Math.cos(r), s = Math.sin(r); return (a, b, d) => [x + a * c + d * s, y + b, z - a * s + d * c]; };
  function box(W, x0, x1, y0, y1, z0, z1, col, { ink = true, top = 1.12 } = {}) { const q = (a, b, c) => W(a, b, c), t = col.map(v => Math.min(1, v * top)), k = col.map(v => v * .86);
    solid.quad(q(x0, y1, z0), q(x1, y1, z0), q(x1, y1, z1), q(x0, y1, z1), t); solid.quad(q(x1, y0, z1), q(x0, y0, z1), q(x0, y1, z1), q(x1, y1, z1), col); solid.quad(q(x0, y0, z0), q(x1, y0, z0), q(x1, y1, z0), q(x0, y1, z0), k);
    solid.quad(q(x0, y0, z1), q(x0, y0, z0), q(x0, y1, z0), q(x0, y1, z1), k); solid.quad(q(x1, y0, z0), q(x1, y0, z1), q(x1, y1, z1), q(x1, y1, z0), k);
    if (ink && !low) for (const [a, b] of [[[x0, y1, z1], [x1, y1, z1]], [[x0, y0, z1], [x0, y1, z1]], [[x1, y0, z1], [x1, y1, z1]], [[x0, y1, z0], [x1, y1, z0]], [[x0, y1, z0], [x0, y1, z1]], [[x1, y1, z0], [x1, y1, z1]]]) edges.push(...q(...a), ...q(...b)); }
  const solidAt = (x, z, w, d, h) => world.cols.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, top: G + h });
  // a striped awning: slopes down from the wall, a scalloped edge hangs at the front and moves
  function awning(W, w, y, d, col, drop = .75) { const n = Math.max(3, Math.round(w / .42)); for (let i = 0; i < n; i++) { const a = -w / 2 + w * i / n, b = -w / 2 + w * (i + 1) / n, c = i % 2 ? C.bone : col, m = (a + b) / 2;
      cloth.quad(W(a, y, 0), W(b, y, 0), W(b, y - drop, d), W(a, y - drop, d), c, [0, 0, .10, .10]); cloth.quad(W(a, y - drop, d), W(b, y - drop, d), W(b, y - drop - .20, d + .01), W(m, y - drop - .32, d + .01), c.map(v => v * .88), [.10, .10, .5, .6]); cloth.quad(W(m, y - drop - .32, d + .01), W(a, y - drop - .20, d + .01), W(a, y - drop, d), W(m, y - drop, d), c.map(v => v * .88), [.6, .5, .1, .1]); } }
  // a rope that sags between two points; hang(t, point, along) is called for whatever hangs on it
  function rope(a, b, sag, n, hang) { let last = null; const L = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L; for (let i = 0; i <= n; i++) { const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], s = Math.sin(t * Math.PI) * .5;
      if (last) { cloth.quad([last[0], last[1], last[2]], q, [q[0], q[1] - .035, q[2]], [last[0], last[1] - .035, last[2]], C.iron, [last[3], s, s, last[3]]); if (hang) hang(t - .5 / n, [(last[0] + q[0]) / 2, (last[1] + q[1]) / 2, (last[2] + q[2]) / 2], [dx, dz], i, (last[3] + s) / 2); } last = [...q, s]; } }
  const flags = (a, b) => rope(a, b, 1.1, low ? 12 : 20, (t, q, [dx, dz], i, s) => { const w = .20, c = CLOTHS[i % CLOTHS.length]; cloth.quad([q[0] - dx * w, q[1], q[2] - dz * w], [q[0] + dx * w, q[1], q[2] + dz * w], [q[0], q[1] - .52, q[2]], [q[0] - dx * .01, q[1] - .52, q[2] - dz * .01], c, [s, s, s + .5, s + .5]); });
  const washing = (a, b) => rope(a, b, .7, 14, (t, q, [dx, dz], i, s) => { if (R() < .28) return; const w = .22 + R() * .24, h = .5 + R() * .75, c = any([C.bone, C.sky, C.wine, C.plum, C.bone, C.teal, C.gold]); const P = (u, v) => [q[0] + dx * w * u, q[1] - v, q[2] + dz * w * u];
      cloth.quad(P(-1, 0), P(1, 0), P(1, h * .5), P(-1, h * .5), c, [s, s, s + .3, s + .3]); cloth.quad(P(-1, h * .5), P(1, h * .5), P(.92, h), P(-.92, h), c.map(v => v * .95), [s + .3, s + .3, s + .7, s + .7]); if (h > .8 && w > .3) for (const k of [-1, 1]) cloth.quad(P(k, 0), P(k * 1.65, .16), P(k * 1.5, .42), P(k, .34), c, [s, s + .3, s + .4, s + .2]); });   // (the long ones are shirts: they get sleeves)
  // ---- things
  function stall(x, z, r, k) { const W = spot(x, z, r), col = CLOTHS[k % CLOTHS.length]; for (const a of [-1.5, 1.5]) { box(W, a - .05, a + .05, 0, 2.9, -.05, .05, C.wood, { ink: false }); box(W, a - .05, a + .05, 0, 2.2, 1.65, 1.75, C.wood, { ink: false }); }
    awning((a, b, c) => W(a, b, c - .25), 3.5, 2.95, 2.3, col, .7); box(W, -1.5, 1.5, .0, .86, .95, 1.55, C.woodL); box(W, -1.58, 1.58, .86, .93, .88, 1.65, C.wood);
    for (let i = 0; i < 4; i++) { const a = -1.15 + i * .77, fc = any([C.gold, C.wine, C.moss, C.rust, C.plum]); box(W, a - .32, a + .32, .93, 1.07, .98, 1.5, C.wood, { ink: false }); for (let j = 0; j < 6; j++) { const u = a - .22 + (j % 3) * .2, v = 1.10 + (j / 3 | 0) * .24, h = 1.17 + R() * .08; box(W, u - .075, u + .075, 1.05, h, v - .07, v + .08, fc.map(q => q * (.85 + R() * .25)), { ink: false, top: 1.3 }); } }
    crate(W, -1.95, .4); crate(W, -1.9, 1.05); solidAt(x + Math.sin(r) * .9, z + Math.cos(r) * .9, 3.2, 3.2, 1.0); }
  function crate(W, a, d, y = 0, s = .30 + R() * .08) { box(W, a - s, a + s, y, y + s * 1.7, d - s, d + s, R() < .5 ? C.wood : C.woodL); }
  function bench(x, z, r) { const W = spot(x, z, r); box(W, -.85, .85, .40, .47, -.22, .22, C.woodL); box(W, -.85, .85, .58, .88, -.27, -.21, C.woodL); for (const a of [-.7, .7]) box(W, a - .04, a + .04, 0, .9, -.25, .2, C.iron, { ink: false }); solidAt(x, z, 1.5, 1.5, .5); }
  function tub(x, z, r) { const W = spot(x, z, r), s = .34, h = .5; box(W, -s, s, 0, h, -s, s, any([C.stone, C.rust, C.teal])); const g = any([C.moss, C.moss.map(v => v * .85)]).map(v => v * .62); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = .02 + R() * .26, t = h + .25 + R() * .50; cloth.quad(W(Math.cos(a) * .12 - .07, h - .02, Math.sin(a) * .12), W(Math.cos(a) * .12 + .07, h - .02, Math.sin(a) * .12), W(Math.cos(a) * (q + .28) + .1, t, Math.sin(a) * (q + .28)), W(Math.cos(a) * (q + .28) - .1, t - .04, Math.sin(a) * (q + .28)), g, [0, 0, .25, .25]); } solidAt(x, z, .7, .7, .5); }
  const halo = (p, r, c, o) => addHalo(p[0], p[1], p[2], r, c, o);
  function lamp(x, z, r) { const W = spot(x, z, r); halo(W(0, 3.9, .81), 1.25, HALO.warm, { pool: 4.8, day: .12 }); box(W, -.06, .06, 0, 4.2, -.06, .06, C.iron); box(W, -.05, .05, 4.1, 4.2, 0, .9, C.iron, { ink: false }); const q = (a, b, c) => W(a, b, c), x0 = -.13, x1 = .13, z0 = .68, z1 = .94, y0 = 3.74, y1 = 4.08, g = H('#FFD79A');
    for (const [a, b, c, d] of [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]]) glow.quad(q(...a), q(...b), q(...c), q(...d), g); }
  // ---- signs: one picture with eight painted boards, each a word in Vantic (LANGUAGE.md) over its colours
  const WORDS = [['nata', C.wine], ['neru', C.teal], ['hena', C.moss], ['rilu', C.navy], ['sahe', C.gold], ['yari', C.rust], ['vesu', C.sky], ['mise', C.plum]], tex = new DynamicTexture('signs', { width: 1024, height: 512 }, scene, true);
  const css = c => `rgb(${c.map(v => v * 255 | 0).join()})`, paintSigns = () => { const g = tex.getContext(); WORDS.forEach(([w, c], i) => { const x = i % 4 * 256, y = (i >> 2) * 256; g.fillStyle = css(c.map(v => v * .8)); g.fillRect(x, y, 256, 256); g.fillStyle = css(c); g.fillRect(x + 12, y + 12, 232, 232); const dark = c[0] + c[1] + c[2] > 1.55; g.fillStyle = dark ? INK.vanta : css(C.bone); g.strokeStyle = g.fillStyle; g.lineWidth = 5; g.strokeRect(x + 26, y + 26, 204, 204);
      g.font = "104px 'VZ Vantic'"; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(vantic(w), x + 128, y + 168); }); tex.update(false); };
  paintSigns(); document.fonts?.load("104px 'VZ Vantic'").then(paintSigns).catch(() => {});
  const uvOf = i => { const u = i % 4 / 4, v = 1 - (i >> 2) / 2, e = .004; return [[u + e, v - .5 + e], [u + .25 - e, v - .5 + e], [u + .25 - e, v - e], [u + e, v - e]]; };
  function blade(W, y, i) { const w = .95, h = .95; box(W, -.03, .03, y + h + .04, y + h + .10, 0, 1.35, C.iron, { ink: false }); box(W, -.05, .05, y, y + h, .25, .25 + w, C.wood);   // a board that sticks out over the pavement
    const uv = uvOf(i); sign.quad(W(.056, y, .25 + w), W(.056, y, .25), W(.056, y + h, .25), W(.056, y + h, .25 + w), [1, 1, 1], undefined, uv); sign.quad(W(-.056, y, .25), W(-.056, y, .25 + w), W(-.056, y + h, .25 + w), W(-.056, y + h, .25), [1, 1, 1], undefined, uv); }

  // ---- 0.116 WHAT RUNS THE TOWN. The vanta: conduits up the walls, a dark casing with a line of light in it, broken at every floor, a node where two
  // meet. The Watch: a mast on the roof with an ember tip, and an eye on a bracket that looks down the street. And the people's own answer: green
  // hung from the roofs. All in the same merged piles, so the lot is one draw more
  const TEAL = H('#7CF5E0'), EMBER = H('#FF7A45');
  const lit = (W, x0, x1, y0, y1, z, c) => vanta.quad(W(x0, y0, z), W(x1, y0, z), W(x1, y1, z), W(x0, y1, z), c);
  function conduit(W, a, h) { box(W, a - .11, a + .11, .2, h - .5, .02, .16, C.iron, { ink: false }); for (let y = .7; y < h - 1.6; y += 3.4) { lit(W, a - .032, a + .032, y, Math.min(h - 1, y + 2.7), .172, TEAL); }
    for (let y = 3.75; y < h - 2; y += 6.8) { box(W, a - .26, a + .26, y - .26, y + .26, .02, .22, C.iron, { ink: false }); vanta.quad(W(a, y - .15, .235), W(a + .15, y, .235), W(a, y + .15, .235), W(a - .15, y, .235), TEAL); halo(W(a, y, .3), .75, HALO.teal, { day: .26 }); } }
  function eye(W, a, y) { box(W, a - .05, a + .05, y - .05, y + .05, 0, .9, C.iron, { ink: false }); box(W, a - .24, a + .24, y - .42, y - .05, .55, 1.15, C.navy, { ink: false }); box(W, a - .30, a + .30, y - .05, y + .03, .50, 1.25, C.iron, { ink: false }); lit(W, a - .13, a + .13, y - .30, y - .16, 1.165, EMBER); halo(W(a, y - .23, 1.2), .6, HALO.ember, { day: .34 }); }
  function mast(W, a, h) { const d = -1.6; halo(W(a, h + 4.95, d), 1.5, HALO.ember, { day: .30, blink: 2.6 }); box(W, a - .09, a + .09, h, h + 5.2, d - .09, d + .09, C.iron, { ink: false }); for (const [y, r] of [[2.2, .9], [3.3, .65], [4.2, .4]]) box(W, a - r, a + r, h + y, h + y + .07, d - .04, d + .04, C.iron, { ink: false }); box(W, a - .45, a + .45, h, h + .7, d - .4, d + .4, C.navy, { ink: false });
    for (const [z, k] of [[d + .10, 1], [d - .10, -1]]) vanta.quad(W(a - .08 * k, h + 4.7, z), W(a + .08 * k, h + 4.7, z), W(a + .08 * k, h + 5.15, z), W(a - .08 * k, h + 5.15, z), EMBER); }
  function vines(W, a, h, n) { for (let i = 0; i < n; i++) { const x = a + (R() - .5) * 2.6, len = 1.2 + R() * 3.8, w = .16 + R() * .16, g = any([C.moss, C.moss.map(v => v * .8), H('#7FA65A')]).map(v => v * .8), k = Math.ceil(len / .55);
      for (let j = 0; j < k; j++) { const y = h - .1 - j * .55, s = (j % 2 ? -1 : 1) * .10, t = 1 - j / k * .55, sw = .05 + j * .04; cloth.quad(W(x + s - w * t, y - .12, .10), W(x + s, y - .62, .13), W(x + s + w * t, y - .20, .10), W(x + s, y + .16, .08), g.map(v => v * (.85 + R() * .3)), [sw, sw, sw, sw]); } } }
  fronts.forEach((f, i) => { const W = spot(f.x, f.z, f.r), e = f.w / 2 - .28, q = i * 7 % 10; if (q < 6) conduit(W, i % 2 ? e : -e, f.h); if (q === 1 || q === 4 || q === 8) eye(W, i % 2 ? -e + .6 : e - .6, 5.6); if (q === 2 || q === 7) mast(W, 0, f.h); if (q > 3 || q === 0) { vines(W, (R() - .5) * f.w * .6, f.h, low ? 4 : 7); if (R() < .6) vines(W, (R() - .5) * f.w * .8, f.h, low ? 3 : 5); } });

  // ---- WHERE. Every shop front gets its own mix; the plaza is the market; streets are tied together overhead
  fronts.forEach((f, i) => { const W = spot(f.x, f.z, f.r), n = f.w > 14 ? 2 : 1;
    for (let k = 0; k < n; k++) { const a = n === 1 ? (R() - .5) * 2 : (k - .5) * f.w * .5, P = (q, y, d) => W(a + q, y, d); if (R() < .72) awning(P, 2.6 + R() * 1.6, 3.35, 1.5, CLOTHS[(i + k) % CLOTHS.length]); if (R() < .6) blade((q, y, d) => W(a + 2.6 + q, y, d), 3.5, (i * 3 + k) % 8); }
    const out = 1.15; if (R() < .55) { const p = W(-f.w * .36, 0, out); tub(p[0], p[2], f.r); } if (R() < .5) { const p = W(f.w * .33, 0, out); tub(p[0], p[2], f.r); } if (R() < .4) { const p = W(f.w * .10, 0, 1.0); bench(p[0], p[2], f.r); } if (R() < .45) { crate((q, y, d) => W(q - f.w * .2, y, d), 0, .7); crate((q, y, d) => W(q - f.w * .2, y, d), .66, .62); if (R() < .6) crate((q, y, d) => W(q - f.w * .2, y, d), .25, .66, .56, .26); } });
  const P = PLAZA; [[-8, -11.5, 0], [0, -12.2, 0], [8, -11.5, 0], [-8, 11.5, Math.PI], [0, 12.2, Math.PI], [8, 11.5, Math.PI]].forEach(([x, z, r], k) => stall(CX + x, CZ + z, r, k));
  for (const [x, z, r] of [[-5, 0, Math.PI / 2], [5, 0, -Math.PI / 2], [0, -5.5, 0], [0, 5.5, Math.PI]]) bench(CX + x, CZ + z, r);
  for (const [x, z] of [[-P, -P], [P, -P], [-P, P], [P, P], [-P + 4, 0], [P - 4, 0]]) lamp(CX + x * .82, CZ + z * .82, Math.atan2(-x, -z));
  for (let x = X0 + 14; x < X1 - 8; x += 22) if (Math.abs(x - CX) > P + 3) { lamp(x, CZ - 7.2, 0); lamp(x + 11, CZ + 7.2, Math.PI); } for (let z = Z0 + 14; z < Z1 - 8; z += 22) if (Math.abs(z - CZ) > P + 3) { lamp(CX - 7.2, z, Math.PI / 2); lamp(CX + 7.2, z + 11, -Math.PI / 2); }
  for (let x = X0 + 12, i = 0; x < X1 - 8; x += low ? 17 : 11, i++) if (Math.abs(x - CX) > P) (i % 3 === 2 ? washing : flags)([x, G + 7.4 + R() * 1.6, CZ - 12.2], [x + (R() - .5) * 5, G + 7.4 + R() * 1.6, CZ + 12.2]);
  for (let z = Z0 + 12, i = 1; z < Z1 - 8; z += low ? 17 : 11, i++) if (Math.abs(z - CZ) > P) (i % 3 === 2 ? washing : flags)([CX - 12.2, G + 7.2 + R() * 1.8, z], [CX + 12.2, G + 7.2 + R() * 1.8, z + (R() - .5) * 5]);
  for (const [a, b] of [[[-P, -P], [P, P]], [[P, -P], [-P, P]]]) flags([CX + a[0], G + 8.5, CZ + a[1]], [CX + b[0], G + 8.5, CZ + b[1]]);

  // ---- the draws
  const sm = painterly(scene, 'cl_solid', null, { stroke: .14, real: .5, ink: 0 }); solid.mesh(scene, 'cl_solid', sm).receiveShadows = true;
  const cm = painterly(scene, 'cl_cloth', null, { stroke: .10, real: .5, ink: 0, floor: .38 }); cm.backFaceCulling = false; cm.AddUniform('clT', 'float', 0);
  cm.Vertex_After_WorldPosComputed('{float sw=1.-color.a;float g=.55+.45*sin(clT*.55+worldPos.x*.06);worldPos.x+=sin(clT*1.7+worldPos.x*.5+worldPos.z*.37)*.16*sw*g;worldPos.z+=(sin(clT*2.1+worldPos.x*.43+worldPos.y*.6)*.20+.10)*sw*g;worldPos.y+=sin(clT*2.6+worldPos.x)*.035*sw;}'); cm.Fragment_Before_FragColor('color.a=1.;'); cm.transparencyMode = 0;
  const cme = cloth.mesh(scene, 'cl_cloth', cm); cme.hasVertexAlpha = true; world.cast?.(cme);
  const gm = new StandardMaterial('cl_sign', scene); gm.disableLighting = true; gm.emissiveTexture = tex; gm.specularColor = Color3.Black(); gm.emissiveColor = Color3.Black(); gm.backFaceCulling = false; sign.mesh(scene, 'cl_sign', gm);
  const lm = new StandardMaterial('cl_glow', scene); lm.disableLighting = true; lm.specularColor = Color3.Black(); lm.emissiveColor = new Color3(.8, .8, .8); glow.mesh(scene, 'cl_glow', lm);
  const vm = new StandardMaterial('cl_vanta', scene); vm.disableLighting = true; vm.specularColor = Color3.Black(); vm.emissiveColor = Color3.White(); vm.backFaceCulling = false; if (vanta.i.length) vanta.mesh(scene, 'cl_vanta', vm);
  if (edges.length) { const e = inkStrokes(scene, 'cl_ink', Float32Array.from(edges), 60); const b = new Float32Array(16); Matrix.Identity().copyToArray(b); e.thinInstanceSetBuffer('matrix', b, 16, true); }
  const birds = makeBirds(scene, [[CX, G + 34, CZ, 30], [26 * 2.7, 78, 30 * 2.7, 46]], low ? 5 : 9);
  let t = 0; cm.onBindObservable.add(() => cm.getEffect()?.setFloat('clT', t));
  // 0.89 the stalls, signs and washing in front of a building go down with it (and come back with it)
  const hung = scene.meshes.filter(m => hangs.has(m)), kept = new Map();
  function under(c, on) { for (const m of hung) { const P = m.getVerticesData('position'); if (!P) continue; const id = m.uniqueId + ':' + c.x0 + ':' + c.z0; if (on) { if (kept.has(id)) continue; const L = []; for (let i = 0; i < P.length; i += 3) if (P[i] > c.x0 - 3.4 && P[i] < c.x1 + 3.4 && P[i + 2] > c.z0 - 3.4 && P[i + 2] < c.z1 + 3.4) { L.push(i + 1, P[i + 1]); P[i + 1] = -60; } if (!L.length) continue; kept.set(id, L); } else { const L = kept.get(id); if (!L) continue; for (let i = 0; i < L.length; i += 2) P[L[i]] = L[i + 1]; kept.delete(id); } m.setVerticesData('position', P, true); } }
  return { under, tris: (solid.i.length + cloth.i.length + sign.i.length + glow.i.length) / 3, update(dt, mood) { t += dt; const n = mood?.stars || 0, d = 1 - .62 * n; gm.emissiveTexture.level = d; const vb = (.62 + .55 * n) * (1 + .08 * Math.sin(t * 1.7)); vm.emissiveColor.set(vb, vb, vb); lm.emissiveColor.set(.62 + .9 * n, .58 + .66 * n, .50 + .35 * n); birds.update(t); } };
}

// BIRDS: two small flocks that circle, one over the plaza, one by the mountains. A bird is two triangles that flap
Effect.ShadersStore.birdVertexShader = `precision highp float;attribute vec3 position;attribute vec4 home;attribute vec2 who;uniform mat4 viewProjection;uniform float time;varying float d;
void main(){float a=time*(.16+.05*who.x)+who.y*6.28;float r=home.w*(.55+.6*who.x);vec3 c=home.xyz+vec3(cos(a)*r,sin(time*.31+who.y*20.)*4.+who.x*7.,sin(a)*r);vec3 f=normalize(vec3(-sin(a),.06*cos(time*.31+who.y*20.),cos(a))),s=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,s);
float glide=smoothstep(-.2,.5,sin(time*.7+who.y*30.));float fl=sin(time*(7.+3.*who.x)+who.y*50.)*mix(.15,.8,glide);vec3 p=c+f*position.z+s*position.x*cos(fl*.7)+u*abs(position.x)*sin(fl);vec4 q=viewProjection*vec4(p,1.);d=q.w;gl_Position=q;}`;
Effect.ShadersStore.birdFragmentShader = `precision highp float;varying float d;uniform vec3 ink,haze;void main(){gl_FragColor=vec4(mix(ink,haze,smoothstep(60.,420.,d)*.75),1.);}`;
function makeBirds(scene, homes, n) {
  const p = [], h = [], w = [], i = []; let sd = 99; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (const o of homes) for (let k = 0; k < n; k++) { const a = R(), b = R(); for (const s of [-1, 1]) { const q = p.length / 3; p.push(0, 0, .30, s * 1.05, 0, -.22, 0, 0, -.22); for (let j = 0; j < 3; j++) { h.push(...o); w.push(a, b); } i.push(q, q + 1, q + 2); } }
  const m = new Mesh('birds', scene), v = new VertexData(); v.positions = p; v.indices = i; v.applyToMesh(m); m.setVerticesData('home', h, false, 4); m.setVerticesData('who', w, false, 2); m.alwaysSelectAsActiveMesh = true; m.farSee = true; m.isPickable = false;
  const mt = new ShaderMaterial('bird', scene, { vertex: 'bird', fragment: 'bird' }, { attributes: ['position', 'home', 'who'], uniforms: ['viewProjection', 'time', 'ink', 'haze'] }); mt.backFaceCulling = false; mt.setColor3('ink', new Color3(.13, .13, .19)); m.material = mt;
  return { mesh: m, update(t) { mt.setFloat('time', t); mt.setColor3('haze', scene.fogColor); } };
}
