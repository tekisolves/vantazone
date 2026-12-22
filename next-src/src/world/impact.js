// IMPACT (0.88): the drawn moment of a big blow. Anime animators (Yutaka Nakamura above all) put one or two stark drawings between the blow
// and the break: the world gone to ink, lines racing to the point of contact. The eye reads them as force. Rules, so it stays special and safe:
//   - only for the big ones (size 4 and 5), at most one every 1.6 s, never more than three drawings (well under the flicker limit of the
//     web accessibility rules, 3 flashes a second), and not at all if the device asks for less motion
//   - it is held by HIT STOP: the picture stands still, then everything goes at once
// How: the finished picture is pushed to black and white by the browser's own filter for those frames, with ink wedges drawn over it. No
// shader, no extra pass: it costs nothing the rest of the time.
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';

export function makeImpact(scene, engine) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, cv = engine.getRenderingCanvas(), el = document.createElement('canvas'); el.id = 'inkframe';
  el.width = 480; el.height = 216; el.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;display:none'; document.body.appendChild(el);
  const g = el.getContext('2d'); let t = -1, last = -9, now = 0, size = 0, page = -1, at = new Vector3(), slowT = 0;
  function draw(n) { const W = el.width, H = el.height, c = scene.activeCamera, e = engine; g.clearRect(0, 0, W, H); const p = c ? Vector3.Project(at, Matrix.IdentityReadOnly, scene.getTransformMatrix(), c.viewport.toGlobal(e.getRenderWidth(), e.getRenderHeight())) : { x: 0, y: 0 };
    let x = p.x / e.getRenderWidth() * W, y = p.y / e.getRenderHeight() * H; if (!Number.isFinite(x) || p.z > 1) { x = W / 2; y = H * .6; } x = Math.max(W * .1, Math.min(W * .9, x)); y = Math.max(H * .1, Math.min(H * .9, y));
    // wedges of ink: long thin triangles from the edges, their points stopping short of the centre at uneven distances
    g.fillStyle = n ? '#f4f0ea' : '#08070c'; const k = 34 + 14 * size; let a = Math.random() * 6; for (let i = 0; i < k; i++) { a += 6.283 / k * (.4 + 1.2 * Math.random()); const w = (.004 + .03 * Math.random() * Math.random()) * (1 + .3 * size), r = H * (.24 + .42 * Math.random()), R = W * 1.2;
      g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .8); g.lineTo(x + Math.cos(a - w) * R, y + Math.sin(a - w) * R); g.lineTo(x + Math.cos(a + w) * R, y + Math.sin(a + w) * R); g.fill(); }
    cv.style.filter = n ? 'grayscale(1) invert(1) contrast(5)' : 'grayscale(1) contrast(6) brightness(1.15)'; }
  function off() { t = -1; page = -1; el.style.display = 'none'; cv.style.filter = ''; }
  return {
    get on() { return t >= 0; },
    // size 4 or 5 at a point. Returns how long the world should stand still (s)
    ink(p, s) { if (calm || now - last < 1.6) return 0; last = now; t = 0; size = s - 3; at.copyFrom(p); page = 0; draw(0); el.style.display = 'block'; if (s >= 5) slowT = .55; return s >= 5 ? .15 : .09; },
    // the share of time the breaking things get (size 5: a held breath, then back to full speed)
    get pace() { return t >= 0 ? .06 : slowT > 0 ? .3 + .7 * (1 - slowT / .55) ** 2 : 1; },
    update(dt) { now += dt; if (slowT > 0 && t < 0) slowT -= dt; if (t < 0) return; t += dt; const len = size > 1 ? .14 : .085; if (t > len) off(); else if (page === 0 && t > len * .5) { page = 1; draw(1); } },
  };
}
