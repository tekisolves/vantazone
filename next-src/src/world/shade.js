// THE SHADE MAP (0.114): shadows of trees, rocks, houses and walls for phones, which draw no real shadows.
// A real shadow map draws the whole neighbourhood a second time, every frame. This is how a background painter does it instead: one small
// picture of the ground around you, seen from above, with a soft leafy shape painted in for every tree and a hard-edged one for every wall,
// each one pushed away from the sun. The ground, the grass and the streets read that picture (style/painterly.js SHADE_IN): one read per pixel,
// nothing extra to draw, and since the ground itself wears the shadow it can't float, sink or flicker on a slope.
//   - repainted only when you have walked STEP metres, when the sun has moved, or when a tree falls
//   - painted on whole pixels of a fixed grid, so shadows never crawl when the picture moves along with you
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';

const N = 256, SIZE = 128, STEP = 9, PX = N / SIZE;   // picture size (pixels), what it covers (m), how far you walk before a new one (m)
const LONG = 1.9;                                     // the longest a shadow gets, in heights of the thing (a very low sun would stretch them over everything)
// how each kind of tree falls on the ground: height of the crown's middle, its width and its length, as shares of the tree's height
const SHAPE = { leaf: [.62, .30, .30], pine: [.52, .17, .42], twisted: [.80, .32, .24], dead: [.6, .07, .3], bush: [.4, .62, .5], rock: [.4, .75, .55], fern: [.3, .7, .5] };
const TALL = { leaf: 13, pine: 16, twisted: 16, dead: 8, bush: 1.4, rock: 1.6, fern: .8 };

let ON = null;
export const shade = () => ON;                        // (painterly.js asks this when it builds a ground material)
export function openShade(scene) {
  const tex = new DynamicTexture('shadeMap', { width: N, height: N }, scene, false, 2); tex.wrapU = tex.wrapV = 0;
  ON = { tex, box: new Vector4(0, 0, 1 / SIZE, 0) }; scene.onDisposeObservable.add(() => { ON = null; }); return ON;
}
// one ragged leafy blot, used for every crown (turned a little differently each time)
function blot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); let r = 7; const R = () => (r = r * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 19, 0, 7); g.fill();
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R() * .3, d = 17 + R() * 8; g.beginPath(); g.arc(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 3 + R() * 3.5, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 13; i++) { const a = R() * 6.283, d = R() * 20; g.globalAlpha = .55; g.beginPath(); g.arc(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 1.2 + R() * 2.2, 0, 7); g.fill(); }   // coins of light through the leaves
  return c;
}
export function makeShade(scene, { nature, world, player, sun }) {
  const S = ON; if (!S) return null;
  const g = S.tex.getContext(), leaf = blot(); let cx = 1e9, cz = 1e9, sx = 0, sy = 0, sz = 0, t = 0, seen = 0;
  function paint(px, pz) {
    const q = 1 / PX, x0 = Math.round((px - SIZE / 2) / q) * q, z0 = Math.round((pz - SIZE / 2) / q) * q, d = sun.direction; cx = px; cz = pz; sx = d.x; sy = d.y; sz = d.z;
    const k = Math.min(LONG, Math.hypot(d.x, d.z) / Math.max(.05, -d.y)), f = Math.hypot(d.x, d.z) || 1, ux = d.x / f, uz = d.z / f, ang = Math.atan2(uz, ux);   // metres of shadow per metre of height, and which way
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighten';
    const X = x => (x - x0) * PX, Z = z => (z - z0) * PX, M = SIZE / 2;
    // walls and houses: the box and the same box pushed away from the sun, joined up
    g.fillStyle = '#fff'; g.globalAlpha = .92;
    for (const b of world.cols) { if (b.x1 < x0 - 30 || b.x0 > x0 + SIZE + 30 || b.z1 < z0 - 30 || b.z0 > z0 + SIZE + 30) continue;
      const h = b.top - world.groundAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); if (!(h > .4) || h > 80) continue; const l = Math.min(h, 34) * k, ox = ux * l, oz = uz * l;
      const P = [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]].flatMap(([x, z]) => [[x, z], [x + ox, z + oz]]), H = hull(P);
      g.beginPath(); H.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.fill(); }
    // trees, bushes, rocks
    const stamp = (T, small) => { for (const t of T) { const s = SHAPE[t.k]; if (!s || t.gone) continue; const dx = t.x - px, dz = t.z - pz; if (Math.abs(dx) > M + 14 || Math.abs(dz) > M + 14 || (small && dx * dx + dz * dz > 1600)) continue;
      const h = TALL[t.k] * t.s, l = h * s[0] * k, w = h * s[1], len = Math.hypot(h * s[2] * k, w) , mx = X(t.x + ux * l), mz = Z(t.z + uz * l), ro = t.ry || 0;
      g.globalAlpha = small ? .8 : .95;
      if (!small) { g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.2, h * .055 * PX); g.beginPath(); g.moveTo(X(t.x), Z(t.z)); g.lineTo(mx, mz); g.stroke(); }   // the trunk ties the shadow to the tree
      g.setTransform(1, 0, 0, 1, mx, mz); g.rotate(ang); g.scale(len * PX / 26, w * PX / 26); g.rotate(ro); g.drawImage(leaf, -32, -32); } };
    stamp(nature.trees, false); stamp(nature.small, true);
    g.setTransform(1, 0, 0, 1, 0, 0); S.tex.update(false); S.box.x = x0; S.box.y = z0;
  }
  return { paint, again() { cx = 1e9; }, update(dt) {
    const p = player.pos, d = sun.direction; t += dt;
    S.box.w = Math.min(1, Math.max(0, (sun.intensity - .4) / 1.4)) * .85 + .10;                                      // strong in the sun, a whisper by moonlight
    let gone = 0; if (t > .5) { t = 0; for (const T of nature.trees) if (T.gone) gone++; if (gone !== seen) { seen = gone; cx = 1e9; } }
    if (Math.hypot(p.x - cx, p.z - cz) > STEP || Math.abs(d.x - sx) + Math.abs(d.y - sy) + Math.abs(d.z - sz) > .03) paint(p.x, p.z); } };
}
function hull(P) {   // the outline round a set of points (Andrew's monotone chain)
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const h = []; for (const p of L) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(P), ...half(P.slice().reverse())];
}
