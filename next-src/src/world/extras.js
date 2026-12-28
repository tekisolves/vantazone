// EXTRAS: small things that ride on one bone, for a hero whose look asks for them (heroes.js: extras: { ring, light }).
//   ring    a dark band with one lit stone, on the ring finger of his left hand, over the glove
//   light   the glow his soles throw on the ground: strongest with the foot down, gone when it is a hand's width up. Subtle on purpose
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { painterly } from '../style/painterly.js';

export const EXTRAS = { size: [.30, .52], strength: .50, reach: .16 };   // light: width and length of the pool (m), how bright, how high a foot can be before it's gone (m)

export function makeExtras(scene, ch) {
  const { ring, light } = ch.look.extras, N = n => ch.nodes[n + '_' + ch.tag], all = [], lit = (name, hex) => { const m = new StandardMaterial(name, scene); m.disableLighting = true; m.emissiveColor = Color3.FromHexString(hex); return m; };
  const finger = N('fh_ring1_l');
  if (ring && finger) { const m = CreateTorus('ring', { diameter: .0270, thickness: .0052, tessellation: 14 }, scene); m.material = painterly(scene, 'ringM', Color3.FromHexString(ring)); m.parent = finger; m.position.y = .017;     // (the finger runs along its bone's y)
    const s = CreateBox('ringStone', { width: .0040, height: .0060, depth: .0070 }, scene); s.material = lit('ringStoneM', light); s.parent = finger; s.position.set(-.0150, .017, 0); all.push(m, s); }   // (the back of the left hand faces -x)
  const pools = [];
  if (light) { const t = new DynamicTexture('soleT', 64, scene, true), c = t.getContext(), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#8c8c8c'); g.addColorStop(.7, '#222'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.update();
    for (const s of ['l', 'r']) { const m = lit('soleM_' + s, light); m.emissiveTexture = t; m.emissiveColor = Color3.Black(); m.diffuseColor = m.specularColor = Color3.Black(); m.alphaMode = 1; m.alpha = .999; m.disableDepthWrite = true; m.zOffset = -2; m.fogEnabled = false;
      const p = CreateGround('fx_sole_' + s, { width: 1, height: 1 }, scene); p.material = m; p.isPickable = false; p.scaling.set(EXTRAS.size[0], 1, EXTRAS.size[1]); pools.push({ p, m, foot: N('foot_' + s), toe: N('ball_' + s) }); all.push(p); }
    // (the texture is laid over the light's colour: emissiveColor is added to it in Babylon, so the colour goes into the picture instead)
    const hex = Color3.FromHexString(light), d = c.getImageData(0, 0, 64, 64); for (let i = 0; i < d.data.length; i += 4) { const k = d.data[i]; d.data[i] = k * hex.r; d.data[i + 1] = k * hex.g; d.data[i + 2] = k * hex.b; } c.putImageData(d, 0, 0); t.update(); }
  let on = true; const seen = scene.onBeforeRenderObservable.add(() => { const show = on && ch.root.isEnabled();
    for (const { p, m, foot, toe } of pools) { const a = foot.getAbsolutePosition(), b = toe.getAbsolutePosition(), y = ch.root.position.y, h = Math.max(0, Math.min(a.y - y - .155, b.y - y - .085)), k = show ? Math.max(0, 1 - h / EXTRAS.reach) : 0;   // (an ankle at rest is 15 cm up, the ball of the foot 8)
      m.emissiveTexture.level = 1; m.alpha = Math.max(.001, k * k * EXTRAS.strength); p.setEnabled(k > .01); p.position.set((a.x + b.x) / 2, y + .012, (a.z + b.z) / 2); p.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); } });
  return { parts: all, show(v) { on = v; for (const m of all) if (!m.name.startsWith('fx')) m.setEnabled(v); }, dispose() { scene.onBeforeRenderObservable.remove(seen); all.forEach(m => m.dispose()); } };
}
