// KING OF HEARTS (0.31.0): the island quietly plays a card game with you. Subtle on purpose: no big theme, just hints.
//  - CARDS: a playing card floats and slowly turns above each beacon. Card BACK (vanta black, Signal-teal lattice,
//    a thin heart-red edge) until you find that beacon; then it flips over to show a hearts card.
//  - The 8 beacons hold A, 2, 3, 5, 7, 9, J, Q of hearts. The missing card is the King: you "get" him only by
//    finding all 8 (hud.js shows the King of Hearts banner then).
// Cheap on phones: two small canvas textures per card (one shared back), two flat planes per card, no lighting.
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { INK } from '../style/identity.js';

export const RANKS = ['A', '2', '3', '5', '7', '9', 'J', 'Q'];   // one per beacon, in BEACONS order
const W = 128, H = 192;                                         // texture size (card is 2:3, like a real card)

// a heart drawn with two curves (no font needed, so it looks the same on every device)
export function heartPath(g, cx, cy, s) {
  g.beginPath(); g.moveTo(cx, cy + s * .35);
  g.bezierCurveTo(cx - s * .9, cy - s * .2, cx - s * .45, cy - s * .85, cx, cy - s * .35);
  g.bezierCurveTo(cx + s * .45, cy - s * .85, cx + s * .9, cy - s * .2, cx, cy + s * .35); g.closePath();
}
const round = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

function cardTex(scene, name, draw) {
  const t = new DynamicTexture(name, { width: W, height: H }, scene, true); const g = t.getContext();
  g.clearRect(0, 0, W, H); draw(g); t.hasAlpha = true; t.update(); return t;
}
// card back: vanta black, a teal diamond lattice, a thin heart-red border
function drawBack(g) {
  round(g, 2, 2, W - 4, H - 4, 12); g.fillStyle = INK.vanta; g.fill();
  g.save(); round(g, 10, 10, W - 20, H - 20, 8); g.clip(); g.strokeStyle = 'rgba(111,242,222,.35)'; g.lineWidth = 1.5;
  for (let i = -H; i < W + H; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke(); g.beginPath(); g.moveTo(i, H); g.lineTo(i + H, 0); g.stroke(); }
  g.restore();
  round(g, 6, 6, W - 12, H - 12, 9); g.strokeStyle = INK.heart; g.lineWidth = 3; g.stroke();
  heartPath(g, W / 2, H / 2 + 4, 22); g.fillStyle = INK.vanta; g.fill(); g.strokeStyle = INK.signal; g.lineWidth = 2; g.stroke();   // a hollow heart in the middle
}
// card face: bone white, rank in the corners, one big heart
function drawFace(rank) {
  return g => {
    round(g, 2, 2, W - 4, H - 4, 12); g.fillStyle = INK.bone; g.fill(); g.strokeStyle = INK.heart; g.lineWidth = 2; g.stroke();
    g.fillStyle = INK.heart; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(rank, 22, 26); heartPath(g, 22, 52, 13); g.fill();
    g.save(); g.translate(W - 22, H - 26); g.rotate(Math.PI); g.fillText(rank, 0, 0); heartPath(g, 0, 26, 13); g.fill(); g.restore();
    heartPath(g, W / 2, H / 2 + 8, 46); g.fill();
  };
}

export function buildCards(scene, beacons) {
  const back = cardTex(scene, 'cardBack', drawBack);
  const mat = (name, tex) => { const m = new StandardMaterial(name, scene); m.diffuseTexture = tex; m.emissiveColor = Color3.White();
    m.disableLighting = true; m.useAlphaFromDiffuseTexture = true; m.backFaceCulling = true; return m; };
  const backMat = mat('cardBackM', back);
  const cards = beacons.map((b, i) => {
    const rank = RANKS[i % RANKS.length], faceMat = mat('cardFace' + i, cardTex(scene, 'cardFaceT' + i, drawFace(rank)));
    const node = new TransformNode('card' + i, scene); node.position.set(b.x + 1, b.y + 4.2, b.z);   // just above the beacon's pillar
    // two planes back to back: "front" (face once found) and "rear" (always the back)
    const front = CreatePlane('cardF' + i, { width: .8, height: 1.2 }, scene), rear = CreatePlane('cardR' + i, { width: .8, height: 1.2 }, scene);
    front.parent = rear.parent = node; rear.rotation.y = Math.PI;
    for (const p of [front, rear]) { p.isPickable = false; p.applyFog = false; }
    front.material = b.found ? faceMat : backMat; rear.material = backMat;
    return { b, rank, node, front, faceMat, shown: b.found, flip: 0, ph: i * .8 };
  });
  let t = 0;
  return {
    cards,
    update(dt) { t += dt;
      for (const c of cards) {
        // slow turn + bob; a found card turns slower (it's "been played")
        c.node.rotation.y += dt * (c.shown ? .35 : .7); c.node.position.y = c.b.y + 4.2 + Math.sin(t * 1.3 + c.ph) * .08;
        // FLIP when its beacon is found: squash to nothing, swap to the face, open again (0.5 s)
        if (c.b.found && !c.shown && c.flip === 0) c.flip = .5;
        if (c.flip > 0) { c.flip = Math.max(0, c.flip - dt); const k = c.flip / .5;   // 1 -> 0
          if (k < .5 && !c.shown) { c.shown = true; c.front.material = c.faceMat; }
          c.node.scaling.x = Math.max(.02, Math.abs(k * 2 - 1)); if (c.flip === 0) c.node.scaling.x = 1; }
      }
    },
  };
}
