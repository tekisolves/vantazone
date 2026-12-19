// 0.57 THE POWER MOVING THROUGH THE BODY. Motes of light run from the chest out along the bones of the limb that is about to land
// a blow (chest -> shoulder -> elbow -> wrist -> fist, or hip -> knee -> ankle -> foot), and gather into a glow at the end of it. On
// the power-up they run down all four limbs and up the spine at once. Same code for everyone: the hero's Signal is blue-green, the
// troopers' dark path violet (game/melee.js DARK.colour), so you SEE whose power it is and where it is going before it lands.
// Cheap: one small pool of camera-facing quads per character (sprites in one mesh would be cheaper still; 18 instances is fine),
// positions read from the bones each frame, nothing at all while nobody is fighting.
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';

const CHAINS = {
  hand_l: ['spine_03', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l'], hand_r: ['spine_03', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'],
  foot_l: ['spine_01', 'pelvis', 'thigh_l', 'calf_l', 'foot_l', 'ball_l'], foot_r: ['spine_01', 'pelvis', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'],
  spine: ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'],
};
const mats = new Map();
function matFor(scene, hex) {
  const key = scene.uid + hex; if (mats.has(key)) return mats.get(key);
  const m = new StandardMaterial('flow' + hex, scene); m.disableLighting = true; m.emissiveColor = Color3.FromHexString(hex).scale(1.6); m.alpha = .9;
  m.alphaMode = 1; m.disableDepthWrite = true; m.backFaceCulling = false; mats.set(key, m); return m; }

export function makeFlow(scene, ch, hex, opts = {}) {
  const N = opts.n || 18, motes = [], tag = ch.tag, bone = n => ch.nodes?.[n + '_' + tag];
  const base = CreatePlane('flowMote', { size: 1 }, scene); base.material = matFor(scene, hex); base.billboardMode = Mesh.BILLBOARDMODE_ALL; base.isPickable = false; base.setEnabled(false);
  for (let i = 0; i < N; i++) { const m = base.createInstance('fm' + i); m.isPickable = false; m.setEnabled(false); m.alwaysSelectAsActiveMesh = true; motes.push({ m, u: 0, life: 0, chain: null, s: 0 }); }
  const end = base.createInstance('flowEnd'); end.isPickable = false; end.setEnabled(false);
  let endK = 0, endLimb = null, rate = 0, rateLimb = null, acc = 0, seed = Math.random() * 99;
  const pts = [], tmp = new Vector3();
  function along(chain, u, out) {   // a point u (0..1) of the way down a bone chain
    const P = chain.map(bone).filter(Boolean).map(b => b.getAbsolutePosition()); if (P.length < 2) return false;
    let L = 0; const seg = []; for (let i = 1; i < P.length; i++) { const l = Vector3.Distance(P[i - 1], P[i]); seg.push(l); L += l; }
    let d = u * L; for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { Vector3.LerpToRef(P[i], P[i + 1], Math.min(1, d / (seg[i] || 1)), out); return true; } d -= seg[i]; }
    return false; }
  const api = {
    // limb: 'hand_l' | 'hand_r' | 'foot_l' | 'foot_r' | 'all'; k 0..1 = how much power is moving. Call every frame you want it (it fades on its own)
    pulse(limb, k = 1) { if (!limb) return; rate = Math.max(rate, k); rateLimb = limb; if (limb !== 'all') { endLimb = limb; endK = Math.max(endK, k); } },
    // a sudden surge (a blow lands): a burst of motes down that limb at once
    burst(limb, k = 1) { const ch0 = CHAINS[limb]; if (!ch0) return; let n = Math.round(4 + 6 * k); for (const p of motes) { if (n <= 0) break; if (p.life > 0) continue; p.chain = ch0; p.u = .4 + Math.random() * .3; p.life = .18 + .1 * k; p.s = .08 + .07 * k; n--; } endLimb = limb; endK = Math.max(endK, 1.2 * k); },
    update(dt) {
      // new motes, at a rate set by the power moving now
      if (rate > .02) { acc += dt * (8 + 34 * rate); while (acc > 1) { acc -= 1;
        const chains = rateLimb === 'all' ? ['hand_l', 'hand_r', 'foot_l', 'foot_r', 'spine'] : [rateLimb]; const c = CHAINS[chains[(Math.random() * chains.length) | 0]];
        const p = motes.find(q => q.life <= 0); if (p && c) { p.chain = c; p.u = 0; p.life = .32 + .18 * Math.random(); p.s = .05 + .06 * rate; } } }
      for (const p of motes) { if (p.life <= 0) { if (p.m.isEnabled()) p.m.setEnabled(false); continue; }
        p.life -= dt; p.u += dt * (2.2 + 2.4 * rate); if (p.u > 1 || !along(p.chain, Math.min(1, p.u), tmp)) { p.life = 0; continue; }
        if (!p.m.isEnabled()) p.m.setEnabled(true); p.m.position.copyFrom(tmp); const fl = .7 + .3 * Math.sin((seed += 1.7));
        p.m.scaling.setAll(p.s * fl * (1 - .5 * p.u)); }
      // the glow gathering at the fist / foot
      if (endK > .03 && endLimb) { const b = bone(endLimb); if (b) { if (!end.isEnabled()) end.setEnabled(true); end.position.copyFrom(b.getAbsolutePosition()); end.scaling.setAll(.1 + .22 * Math.min(1.3, endK) * (.85 + .15 * Math.sin(seed * 3))); } }
      else if (end.isEnabled()) end.setEnabled(false);
      endK *= Math.exp(-dt / .14); rate *= Math.exp(-dt / .08);
    },
    dispose() { for (const p of motes) p.m.dispose(); end.dispose(); base.dispose(); },
  };
  return api;
}
