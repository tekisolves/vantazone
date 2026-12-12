// THE SIGNAL RUNNER (0.10.0): the hero's signature pieces, built in code and fitted to the body at load.
// Design (locked with Khaya, IDENTITY.md §7c): black hood-and-short-jacket base, ONE long deep-crimson cloth (a scarf
// around the neck, a half-cape over the LEFT shoulder, two tails streaming behind), and a SIGNAL GAUNTLET on the RIGHT
// forearm (Fullmetal Alchemist's asymmetry: cape on one side, metal arm on the other) with RUNES that glow signal-teal
// near a signal or while gliding. The same rune line runs along the cape's hem: old magic + future tech in one place.
// How it's built (cheap: about 2.5k triangles, 4 extra draws):
//  - every piece is a small mesh made here, in the body's rest pose, then parented to the bone it rides on (neck,
//    upper spine, right forearm), so the animation carries it with no skinning cost
//  - the TAILS sway in the vertex shader: they trail behind your motion (velocity from the root, smoothed), flutter in
//    the wind and lift when you fall or glide. Weight grows along the tail, so the knot stays put and the ends fly
//  - shading: the same anime toon material as the body (vertex colours; AO 1), outlined like the body; runes are emissive
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { toon } from '../style/toon.js';
import { INK } from '../style/identity.js';

export const RUNNER = {
  crimson: '#9B1F2B',   // the cloth: the hero's colour (the UI's danger ember is a brighter orange, so red on screen = him)
  jacket: '#25262D', panel: '#2E3038', trousers: '#36322F', boots: '#1D1B20',
  metal: '#2B2E35', gold: '#C9A44A', rune: INK.signal,
};
const hex = h => Color3.FromHexString(h);
const V = (x, y, z) => new Vector3(x, y, z);

// one mesh from a grid of points P[i][j] (rows along the length, columns across), with a colour and toon data
function sheet(name, scene, P, col, closeU = false, centres = null) {
  const pos = [], ind = [], cols = [], rows = P.length, cn = P[0].length;
  for (const row of P) for (const p of row) { pos.push(p.x, p.y, p.z); cols.push(col.r, col.g, col.b, .45); }   // alpha .45 = AO 1, not skin (toon.js)
  const cu = closeU ? cn : cn - 1;
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cu; j++) {
    const a = i * cn + j, b = i * cn + (j + 1) % cn, c = (i + 1) * cn + j, d = (i + 1) * cn + (j + 1) % cn; ind.push(a, c, b, b, c, d); }
  let nr = []; VertexData.ComputeNormals(pos, ind, nr);
  if (centres) {   // closed tubes: make sure the faces wind OUTWARD (inside-out faces are culled, so the part was invisible)
    let dot = 0; for (let i = 0; i < rows; i++) for (let j = 0; j < cn; j++) { const k = (i * cn + j) * 3, c = centres[i];
      dot += nr[k] * (pos[k] - c.x) + nr[k + 1] * (pos[k + 1] - c.y) + nr[k + 2] * (pos[k + 2] - c.z); }
    if (dot < 0) { for (let i = 0; i < ind.length; i += 3) { const t = ind[i + 1]; ind[i + 1] = ind[i + 2]; ind[i + 2] = t; } nr = []; VertexData.ComputeNormals(pos, ind, nr); } }
  const vd = new VertexData(); vd.positions = pos; vd.indices = ind; vd.colors = cols; vd.normals = nr;
  const m = new Mesh(name, scene); vd.applyToMesh(m, true); m.hasVertexAlpha = true; m.isPickable = false; return m;
}
// a tube along a path of centres C[i] with radii R[i] (rx, ry in the local frame given by side/up vectors per point)
function tube(name, scene, C, R, side, up, col, seg = 14, thick = null) {
  const P = C.map((c, i) => { const row = []; for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; const rx = R[i] * (thick ? thick[0] : 1), ry = R[i] * (thick ? thick[1] : 1);
    row.push(c.add(side[i].scale(Math.cos(a) * rx)).add(up[i].scale(Math.sin(a) * ry))); } return row; });
  return sheet(name, scene, P, col, true, C);
}

export function dressRunner(scene, ch, heroMat, opts = {}) {
  const tag = ch.tag, N = n => ch.nodes[n + '_' + tag];
  for (const n of Object.values(ch.nodes)) n.computeWorldMatrix(true);
  const P = n => N(n).getAbsolutePosition().clone();
  const body = ch.meshes[0]; body.computeWorldMatrix(true);
  // ---- measure the body in its rest pose, from the SKELETON only (mesh data and node space don't always agree):
  // up = world up, forward = heel -> toe (ball of the foot is in front of the ankle), left = right shoulder -> left
  const neck = P('neck_01'), head = P('Head');
  const up = V(0, 1, 0), fwd = P('ball_l').subtract(P('foot_l')).add(P('ball_r').subtract(P('foot_r'))); fwd.y = 0; fwd.normalize();
  let left = Vector3.Cross(up, fwd).normalize();                                   // (left-handed world: up x forward = left... checked below)
  const sideL = P('upperarm_l').subtract(neck); if (Vector3.Dot(sideL, left) < 0) left = left.scale(-1);   // trust the skeleton's own left shoulder
  const nR = .062;                                                                 // neck radius: an adult neck, ~6 cm
  window.VZN_runner = { neck: neck.asArray(), head: head.asArray(), fwd: fwd.asArray(), left: left.asArray(), lsh: P('upperarm_l').asArray(), la: P('lowerarm_r').asArray(), hand: P('hand_r').asArray() };   // (debug/tests)
  const dir = phi => fwd.scale(Math.cos(phi)).add(left.scale(Math.sin(phi)));   // phi: 0 = front, +90deg = left, 180 = back
  const crim = hex(RUNNER.crimson), jk = hex(RUNNER.jacket), metal = hex(RUNNER.metal), gold = hex(RUNNER.gold);
  const parts = [];
  const attach = (m, node, mat = heroMat, outline = 1) => { m.material = mat; m.setParent(N(node)); m.receiveShadows = true;
    if (outline) { m.renderOutline = true; m.outlineWidth = .0065 * outline; m.outlineColor = hex('#16131D'); } parts.push(m); return m; };
  const deg = Math.PI / 180;

  // ---- 1. SCARF LOOP: a chunky rolled band around the neck, lower at the front (drapes), lumpy like real cloth
  { const R = nR + .07, y0 = neck.y + .015, rows = [];   // (sits ON the jacket's high collar, not inside it)
    for (let k = 0; k <= 10; k++) { const t = k / 10 * Math.PI * 2, row = [];   // cross-section around the band
      for (let j = 0; j < 30; j++) { const phi = j / 30 * Math.PI * 2, d = dir(phi), rr = R * (1 + .07 * Math.sin(3 * phi + 1)) + Math.cos(t) * .028;
        const y = y0 + Math.sin(t) * .055 - .03 * Math.max(0, Math.cos(phi)); row.push(neck.add(d.scale(rr + Math.cos(t) * .012)).add(V(0, y - neck.y, 0))); }
      rows.push(row); }
    attach(sheet('runner_scarf_' + tag, scene, rows, crim, true), 'neck_01'); }

  // ---- 2. HOOD, DOWN: a thick rolled hood resting on the upper back, under the scarf (says "hoodie" at a glance)
  { const R = nR + .085, y0 = neck.y - .075, Cc = [], Rr = [], S = [], U = [];
    for (let k = 0; k <= 16; k++) { const phi = (115 + k / 16 * 130) * deg, d = dir(phi), e = Math.sin(k / 16 * Math.PI);
      Cc.push(neck.add(d.scale(R)).add(V(0, y0 - neck.y + e * .02, 0))); Rr.push(.022 + .03 * e); S.push(d); U.push(up); }
    attach(tube('runner_hood_' + tag, scene, Cc, Rr, S, U, jk, 12, [1.1, .85]), 'spine_03'); }

  // ---- 3. SHOULDER MANTLE over the LEFT shoulder: the asymmetric piece. (0.10 first try was a long half-cape: in aim
  //         poses it stood out like a red wing and fought the arm. A short drape that hugs the shoulder cap reads better
  //         and can't clip far.) Rides on the left clavicle, so it follows the shoulder.
  const sh = P('upperarm_l'), hem = [];
  { const shC = sh.add(V(0, .035, 0)), rows = [], NU = 16, NV = 7;
    for (let i = 0; i <= NV; i++) { const v = i / NV, row = [];
      for (let j = 0; j <= NU; j++) { const ph = (-70 + 200 * j / NU) * deg;           // around the shoulder: front, over the top, to the back
        const out = left.scale(Math.cos(ph * .5) * .02);
        const d = fwd.scale(Math.cos(ph)).add(up.scale(Math.max(-.2, Math.sin(ph) * 0))).normalize();
        const k = Math.min(1, v / .45), r = .085 + .012 * Math.sin(ph * 2) * v;          // dome over the cap, then falls
        const toNeck = neck.subtract(shC); toNeck.y = 0;                                    // the inner edge reaches back to the scarf
        const inner = toNeck.scale((1 - k) * .55);
        const L = .13 + .05 * Math.exp(-Math.pow((ph / deg - 110) / 50, 2));             // longest at the back
        const p = shC.add(inner).add(d.scale(r * (.55 + .45 * k))).add(left.scale(.02 + .05 * k)).add(out).add(V(0, .03 * (1 - k) - L * Math.max(0, v - .3) / .7, 0));
        row.push(p); if (i === NV) hem.push({ p, d: d.add(left.scale(.6)).normalize() }); }
      rows.push(row); }
    const m = attach(sheet('runner_mantle_' + tag, scene, rows, crim), 'clavicle_l'); m.material = heroMat; }

  // ---- 4. TAILS: two scarf ends from the knot at the back-right, hanging down the back, streaming when you move
  const tailMat = toon(scene, 'runnerTail_' + tag, { shadowCloth: new Color3(.64, .60, .80), rim: new Color3(1.1, .92, .70) });
  tailMat.backFaceCulling = false; tailMat.twoSidedLighting = true;
  tailMat.AddUniform('tailVel', 'vec3'); tailMat.AddUniform('tailT', 'float');
  tailMat.Vertex_Definitions('float swayW;');
  tailMat.Vertex_Before_PositionUpdated('swayW=clamp(-position.y/.8,0.,1.);');   // (the tail mesh is built hanging down its own -y)
  tailMat.Vertex_After_WorldPosComputed(`
    {float w=pow(swayW,1.5); vec3 v=tailVel; float sp=length(v.xz);
     vec3 back=sp>.05?-vec3(v.x,0.,v.z)/sp:vec3(0.); vec3 side=vec3(-back.z,0.,back.x);
     float drag=min(sp*.07,.55)*w;                                                   // trails behind you, up to 55 cm
     float lift=clamp(-v.y*.05,0.,.35)*w;                                            // falling / gliding: the ends rise
     float fl=(sin(tailT*6.+swayW*7.)*.05+sin(tailT*10.3+swayW*12.)*.022)*w*(.45+min(sp,9.)*.14);   // flutter: a travelling wave down the cloth
     worldPos.xyz+=back*drag+vec3(0.,lift+drag*.35+fl*.5,0.)+side*fl+vec3(sin(tailT*1.7)*.012,0.,cos(tailT*1.3)*.012)*w;}`);
  const vel = V(0, 0, 0), last = ch.root.position.clone(); let t = 0;
  tailMat.onBindObservable.add(() => { const e = tailMat.getEffect(); if (e) { e.setVector3('tailVel', vel); e.setFloat('tailT', t); } });
  scene.onBeforeRenderObservable.add(() => { const dt = Math.max(1e-3, scene.getEngine().getDeltaTime() / 1000); t += dt;
    const p = ch.root.position; const k = Math.min(1, dt * 6);
    vel.x += ((p.x - last.x) / dt - vel.x) * k; vel.y += ((p.y - last.y) / dt - vel.y) * k; vel.z += ((p.z - last.z) / dt - vel.z) * k;
    if (vel.lengthSquared() > 900) vel.scaleInPlace(30 / vel.length()); last.copyFrom(p); });
  { const knot = neck.add(dir(180 * deg).scale(nR + .095)).add(V(0, -.05, 0)), back = dir(180 * deg);   // (out past the jacket's bulky back)
    for (const [len, off, wid] of [[.82, -.045, .15], [.62, .055, .125]]) {   // (wide enough to read as cloth from any angle)
      const rows = []; const sideV = Vector3.Cross(up, back).normalize();
      for (let i = 0; i <= 14; i++) { const v = i / 14, w = wid * (1 - .25 * v) * (i === 14 ? .7 : 1);
        rows.push([-1, 0, 1].map(s => V(sideV.x * (off + s * w / 2), -len * v, sideV.z * (off + s * w / 2)).add(back.scale(.02 + .06 * v + (s === 0 ? .012 : 0) + Math.sin(v * Math.PI * 1.5) * .025)))); }   // (a soft fold down the middle and an S-wave down the length: cloth, not a plank)
      const m = sheet('runner_tail_' + tag, scene, rows, crim);
      m.position.copyFrom(knot); attach(m, 'spine_03', tailMat, .8); }
  }

  // ---- 5. SIGNAL GAUNTLET on the RIGHT forearm: dark metal sleeve, gold rings, rune dashes on top and outside
  const runeMat = new StandardMaterial('runner_rune_' + tag, scene); runeMat.disableLighting = true; runeMat.emissiveColor = hex(RUNNER.rune); runeMat.diffuseColor = Color3.Black(); runeMat.specularColor = Color3.Black(); runeMat.transparencyMode = 0; runeMat.backFaceCulling = false;
  const runes = [];
  { const a = P('lowerarm_r'), b = P('hand_r'), ax = b.subtract(a), L = ax.length(), axn = ax.scale(1 / L);
    let s1 = Vector3.Cross(axn, up); if (s1.length() < .2) s1 = Vector3.Cross(axn, fwd); s1.normalize(); const u1 = Vector3.Cross(s1, axn).normalize();
    const Cc = [], Rr = [], S = [], U = [];
    for (let i = 0; i <= 12; i++) { const t2 = .1 + .9 * i / 12; Cc.push(a.add(axn.scale(L * t2))); Rr.push(.083 - .016 * t2 + (i === 12 ? -.008 : 0)); /* (worn OVER the jacket sleeve: a bracer) */ S.push(s1); U.push(u1); }
    attach(tube('runner_gauntlet_' + tag, scene, Cc, Rr, S, U, metal, 16, [1.05, .92]), 'lowerarm_r');
    for (const t2 of [.16, .55, .96]) { const c = a.add(axn.scale(L * t2)), r = .091 - .016 * t2;
      attach(tube('runner_ring_' + tag, scene, [c.subtract(axn.scale(.008)), c.add(axn.scale(.008))], [r, r], [s1, s1], [u1, u1], gold, 16, [1.05, .92]), 'lowerarm_r', heroMat, .6); }
    // runes: short glowing dashes of different lengths along two lines (top, outside): reads as a script, not a stripe
    const dash = (t0, t1, n) => { const p0 = a.add(axn.scale(L * t0)).add(n.scale(.086 - .016 * t0)), p1 = a.add(axn.scale(L * t1)).add(n.scale(.086 - .016 * t1));
      const w = Vector3.Cross(axn, n).normalize().scale(.009); const m = sheet('runner_rune_' + tag, scene, [[p0.subtract(w), p0.add(w)], [p1.subtract(w), p1.add(w)]], Color3.White());
      m.useVertexColors = false; m.hasVertexAlpha = false; attach(m, 'lowerarm_r', runeMat, 0); runes.push(m); };
    const outV = s1.scale(Vector3.Dot(s1, Vector3.Cross(up, fwd)) > 0 ? -1 : 1);    // the outside of the right forearm
    for (const [t0, t1] of [[.22, .3], [.33, .36], [.4, .5], [.62, .66], [.69, .8], [.83, .88]]) dash(t0, t1, u1);
    for (const [t0, t1] of [[.25, .28], [.31, .42], [.6, .7], [.74, .77]]) dash(t0, t1, outV);
  }
  // ---- 6. RUNE HEM: the same script along the mantle's hem
  for (let j = 1; j < hem.length - 1; j += 2) { if ((j * 7) % 5 === 0) continue;
    const p0 = hem[j].p.add(V(0, .014, 0)), p1 = hem[j + 1].p.add(V(0, .014, 0)), n = hem[j].d.scale(.005), w = V(0, .004, 0);
    const m = sheet('runner_hemrune_' + tag, scene, [[p0.add(n).subtract(w), p0.add(n).add(w)], [p1.add(n).subtract(w), p1.add(n).add(w)]], Color3.White());
    m.useVertexColors = false; m.hasVertexAlpha = false; m.material = runeMat; m.setParent(N('clavicle_l')); m.isPickable = false; runes.push(m); }

  // glow: 0 = resting (faint), 1 = near a signal / gliding (bright: blooms on laptops)
  let glow = 0, shown = 0;
  scene.onBeforeRenderObservable.add(() => { shown += (glow - shown) * Math.min(1, scene.getEngine().getDeltaTime() / 1000 * 4);
    const k = .8 + shown * 3.2 + Math.sin(t * 3.1) * .12 * shown; /* (HDR: above the bloom threshold when awake: it glows on laptops) */ runeMat.emissiveColor.copyFrom(hex(RUNNER.rune)).scaleInPlace(k); });
  return { parts, runes, set glow(v) { glow = Math.max(0, Math.min(1, v)); }, get glow() { return glow; } };
}
