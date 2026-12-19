// (0.57) MIXAMO -> HERO RIG. Takes Mixamo clips (converted FBX -> GLB with FBX2glTF, no skin) and writes them onto the game's
// Quaternius/UE-mannequin bone names as one GLB of animations (no meshes), like tools/build_anims_x.mjs.
//
// How: both rigs' BIND poses are known (Mixamo's from the X Bot character's skin, ours from assets/char_m.glb's skin). For every
// mapped bone and every frame, the source bone's rotation AWAY FROM ITS BIND pose (in world space) is applied to our bone's bind
// pose, after first lining our bind pose up with Mixamo's (Mixamo binds in a T-pose; ours is not exactly the same):
//     W_ours(t) = W_mix(t) * inverse(W_mix_bind) * ALIGN * W_ours_bind
// ALIGN turns our bone so it points the way Mixamo's does at bind (limbs: shortest turn of the bone's direction; torso, neck and
// head: a full frame from "up the spine" + "to the left", so the facing lines up too). Locals come back out by walking the
// hierarchy (child local = inverse(parent world) * child world). Fingers are dropped (the game shapes the hands itself).
// The pelvis keeps its height track (scaled by leg length); horizontal travel is taken out (moves are in place, the game moves him)
// and written to a side file, so the code knows how far each move carries him.
//
// usage: node tools/retarget_mixamo.mjs <xbot.glb> <char_m.glb> <out.glb> <out_travel.json> name=clip.glb [name=clip.glb ...]
//   (each clip's first animation is renamed to `name`)
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {writeFileSync} from 'fs';
import {resample, prune, dedup} from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [, , xbotP, heroP, outP, travelP, ...clips] = process.argv;

// ---- tiny quaternion / vector math ([x,y,z,w])
const qmul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qinv = a => [-a[0], -a[1], -a[2], a[3]];
const qnorm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const qrot = (q, v) => { const p = qmul(qmul(q, [v[0], v[1], v[2], 0]), qinv(q)); return [p[0], p[1], p[2]]; };
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], scl = (a, s) => a.map(x => x * s);
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const between = (a, b) => { a = nrm(a); b = nrm(b); const c = cross(a, b), d = dot(a, b); if (d < -.99999) { const ax = nrm(Math.abs(a[0]) < .9 ? cross(a, [1,0,0]) : cross(a, [0,1,0])); return [...ax, 0]; } return qnorm([c[0], c[1], c[2], 1 + d]); };
const fromBasis = (x, y, z) => { // rotation whose columns are x,y,z
  const m00 = x[0], m01 = y[0], m02 = z[0], m10 = x[1], m11 = y[1], m12 = z[1], m20 = x[2], m21 = y[2], m22 = z[2], tr = m00 + m11 + m22;
  let q; if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]; }
  return qnorm(q); };
const frame = (up, left) => { const y = nrm(up), z = nrm(cross(nrm(left), y)), x = cross(y, z); return fromBasis(x, y, z); };
const slerpQ = (a, b, t) => { let d = dot(a, b) + a[3]*b[3]; if (d < 0) { b = b.map(x => -x); d = -d; } if (d > .9995) return qnorm(a.map((x, i) => x + (b[i] - x) * t)); const th = Math.acos(d), s = Math.sin(th); return a.map((x, i) => (x * Math.sin((1 - t) * th) + b[i] * Math.sin(t * th)) / s); };

const MAP = { pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', Head: 'Head',
  clavicle_l: 'LeftShoulder', upperarm_l: 'LeftArm', lowerarm_l: 'LeftForeArm', hand_l: 'LeftHand',
  clavicle_r: 'RightShoulder', upperarm_r: 'RightArm', lowerarm_r: 'RightForeArm', hand_r: 'RightHand',
  thigh_l: 'LeftUpLeg', calf_l: 'LeftLeg', foot_l: 'LeftFoot', ball_l: 'LeftToeBase',
  thigh_r: 'RightUpLeg', calf_r: 'RightLeg', foot_r: 'RightFoot', ball_r: 'RightToeBase' };
// the child that a bone points at (for its direction); torso bones use a full frame instead
const CHILD = { clavicle_l: 'upperarm_l', upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', hand_l: 'middle_01_l', clavicle_r: 'upperarm_r', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', hand_r: 'middle_01_r',
  thigh_l: 'calf_l', calf_l: 'foot_l', foot_l: 'ball_l', thigh_r: 'calf_r', calf_r: 'foot_r', foot_r: 'ball_r' };
const MCHILD = { LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', LeftHand: 'LeftHandMiddle1', RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', RightHand: 'RightHandMiddle1',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase' };
const TORSO = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'];

// world bind transforms from a skin's inverse bind matrices (column-major 4x4) -> {pos, rot}
function bindOf(doc, strip) {
  const skin = doc.getRoot().listSkins()[0], ibm = skin.getInverseBindMatrices(), out = {}, m = new Array(16);
  skin.listJoints().forEach((j, i) => { ibm.getElement(i, m); const w = invert(m); const x = [w[0], w[1], w[2]], y = [w[4], w[5], w[6]], z = [w[8], w[9], w[10]];
    const sx = Math.hypot(...x), sy = Math.hypot(...y), sz = Math.hypot(...z);
    out[strip(j.getName())] = { pos: [w[12], w[13], w[14]], rot: fromBasis(scl(x, 1 / sx), scl(y, 1 / sy), scl(z, 1 / sz)), s: sx }; });
  return out; }
function invert(m) { // 4x4 column-major inverse
  const inv = new Array(16), a = m;
  inv[0] = a[5]*a[10]*a[15]-a[5]*a[11]*a[14]-a[9]*a[6]*a[15]+a[9]*a[7]*a[14]+a[13]*a[6]*a[11]-a[13]*a[7]*a[10];
  inv[4] = -a[4]*a[10]*a[15]+a[4]*a[11]*a[14]+a[8]*a[6]*a[15]-a[8]*a[7]*a[14]-a[12]*a[6]*a[11]+a[12]*a[7]*a[10];
  inv[8] = a[4]*a[9]*a[15]-a[4]*a[11]*a[13]-a[8]*a[5]*a[15]+a[8]*a[7]*a[13]+a[12]*a[5]*a[11]-a[12]*a[7]*a[9];
  inv[12] = -a[4]*a[9]*a[14]+a[4]*a[10]*a[13]+a[8]*a[5]*a[14]-a[8]*a[6]*a[13]-a[12]*a[5]*a[10]+a[12]*a[6]*a[9];
  inv[1] = -a[1]*a[10]*a[15]+a[1]*a[11]*a[14]+a[9]*a[2]*a[15]-a[9]*a[3]*a[14]-a[13]*a[2]*a[11]+a[13]*a[3]*a[10];
  inv[5] = a[0]*a[10]*a[15]-a[0]*a[11]*a[14]-a[8]*a[2]*a[15]+a[8]*a[3]*a[14]+a[12]*a[2]*a[11]-a[12]*a[3]*a[10];
  inv[9] = -a[0]*a[9]*a[15]+a[0]*a[11]*a[13]+a[8]*a[1]*a[15]-a[8]*a[3]*a[13]-a[12]*a[1]*a[11]+a[12]*a[3]*a[9];
  inv[13] = a[0]*a[9]*a[14]-a[0]*a[10]*a[13]-a[8]*a[1]*a[14]+a[8]*a[2]*a[13]+a[12]*a[1]*a[10]-a[12]*a[2]*a[9];
  inv[2] = a[1]*a[6]*a[15]-a[1]*a[7]*a[14]-a[5]*a[2]*a[15]+a[5]*a[3]*a[14]+a[13]*a[2]*a[7]-a[13]*a[3]*a[6];
  inv[6] = -a[0]*a[6]*a[15]+a[0]*a[7]*a[14]+a[4]*a[2]*a[15]-a[4]*a[3]*a[14]-a[12]*a[2]*a[7]+a[12]*a[3]*a[6];
  inv[10] = a[0]*a[5]*a[15]-a[0]*a[7]*a[13]-a[4]*a[1]*a[15]+a[4]*a[3]*a[13]+a[12]*a[1]*a[7]-a[12]*a[3]*a[5];
  inv[14] = -a[0]*a[5]*a[14]+a[0]*a[6]*a[13]+a[4]*a[1]*a[14]-a[4]*a[2]*a[13]-a[12]*a[1]*a[6]+a[12]*a[2]*a[5];
  inv[3] = -a[1]*a[6]*a[11]+a[1]*a[7]*a[10]+a[5]*a[2]*a[11]-a[5]*a[3]*a[10]-a[9]*a[2]*a[7]+a[9]*a[3]*a[6];
  inv[7] = a[0]*a[6]*a[11]-a[0]*a[7]*a[10]-a[4]*a[2]*a[11]+a[4]*a[3]*a[10]+a[8]*a[2]*a[7]-a[8]*a[3]*a[6];
  inv[11] = -a[0]*a[5]*a[11]+a[0]*a[7]*a[9]+a[4]*a[1]*a[11]-a[4]*a[3]*a[9]-a[8]*a[1]*a[7]+a[8]*a[3]*a[5];
  inv[15] = a[0]*a[5]*a[10]-a[0]*a[6]*a[9]-a[4]*a[1]*a[10]+a[4]*a[2]*a[9]+a[8]*a[1]*a[6]-a[8]*a[2]*a[5];
  const det = a[0]*inv[0]+a[1]*inv[4]+a[2]*inv[8]+a[3]*inv[12]; return inv.map(x => x / det); }

const mixName = n => n.replace(/^mixamorig\d*:/, '');
const xbot = await io.read(xbotP), hero = await io.read(heroP);
const SB = bindOf(xbot, mixName), TB = bindOf(hero, n => n);
// ALIGN: our bind rotated so it points the way Mixamo's points at bind
const ALIGN = {};
for (const [t, s] of Object.entries(MAP)) {
  if (!TB[t] || !SB[s]) throw new Error('missing bone ' + t + '/' + s);
  if (TORSO.includes(t)) {   // full frame: up the spine, and to his left
    const tUp = t === 'Head' ? [0, 1, 0] : sub(TB[t === 'pelvis' ? 'spine_01' : t === 'neck_01' ? 'Head' : TORSO[TORSO.indexOf(t) + 1]].pos, TB[t].pos);
    const sUp = s === 'Head' ? [0, 1, 0] : sub(SB[s === 'Hips' ? 'Spine' : s === 'Neck' ? 'Head' : MAP[TORSO[TORSO.indexOf(t) + 1]]].pos, SB[s].pos);
    const tL = sub(TB.thigh_l.pos, TB.thigh_r.pos), sL = sub(SB.LeftUpLeg.pos, SB.RightUpLeg.pos);
    ALIGN[t] = qmul(frame(sUp, sL), qinv(frame(tUp, tL)));
  } else {
    // (our hands have no finger joints in the skin, and the toes end the leg: those point on the way their parent bone does)
    const end = { hand_l: 'lowerarm_l', hand_r: 'lowerarm_r', ball_l: 'foot_l', ball_r: 'foot_r' }[t];
    const td = end ? sub(TB[t].pos, TB[end].pos) : sub(TB[CHILD[t]].pos, TB[t].pos);
    const sd = end ? sub(SB[s].pos, SB[MAP[end]].pos) : sub(SB[MCHILD[s]].pos, SB[s].pos);
    ALIGN[t] = between(td, sd);
  }
}
// the hero's hierarchy (rest locals) for walking back to locals
const hNodes = Object.fromEntries(hero.getRoot().listNodes().map(n => [n.getName(), n]));
const parentOf = {}; for (const n of hero.getRoot().listNodes()) for (const c of n.listChildren()) parentOf[c.getName()] = n.getName();
const restWorldRot = name => { let q = [0, 0, 0, 1], n = name; const chain = []; while (n) { chain.unshift(n); n = parentOf[n]; } for (const c of chain) q = qmul(q, hNodes[c].getRotation()); return q; };
const ORDER = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const aboveP = restWorldRot(parentOf.pelvis);
const ABOVE_S = (() => { let s = 1, n = parentOf.pelvis; while (n) { s *= hNodes[n].getScale()[0]; n = parentOf[n]; } return s; })();   // the rotation of everything above the pelvis (root, armature)
const hipH = TB.pelvis.pos[1] - Math.min(TB.foot_l.pos[1], TB.foot_r.pos[1]), sHipH = SB.Hips.pos[1] - Math.min(SB.LeftFoot.pos[1], SB.RightFoot.pos[1]), LEG = hipH / sHipH;

// ---- output document: just the hero skeleton nodes (by name) and the new animations
const out = await io.read(heroP); const oroot = out.getRoot();
for (const a of oroot.listAnimations()) a.dispose();
for (const n of oroot.listNodes()) { if (n.getMesh()) n.setMesh(null); if (n.getSkin()) n.setSkin(null); }
for (const m of oroot.listMeshes()) m.dispose(); for (const s of oroot.listSkins()) s.dispose(); for (const t of oroot.listTextures()) t.dispose(); for (const m of oroot.listMaterials()) m.dispose();
const onodes = Object.fromEntries(oroot.listNodes().map(n => [n.getName(), n])), buf = oroot.listBuffers()[0] || out.createBuffer();
const travel = {};

for (const arg of clips) {
  const [name, file] = arg.split('=');
  const cd = await io.read(file), anim = cd.getRoot().listAnimations()[0];
  // sample every source bone track (FBX2glTF bakes a key per frame; tracks share times)
  const tracks = {}; let times = null;
  for (const ch of anim.listChannels()) { const n = ch.getTargetNode(); if (!n) continue; const nm = mixName(n.getName()), p = ch.getTargetPath(), s = ch.getSampler();
    const inp = s.getInput(), o = s.getOutput(), T = [], V = [], v = [];
    for (let i = 0; i < inp.getCount(); i++) { T.push(inp.getElement(i, [])[0]); V.push([...o.getElement(i, v)]); }
    (tracks[nm] = tracks[nm] || {})[p] = { T, V }; if (!times || T.length > times.length) times = T; }
  const sampleT = (tr, t) => { if (!tr) return null; const { T, V } = tr; if (t <= T[0]) return V[0]; if (t >= T[T.length - 1]) return V[V.length - 1]; let i = 1; while (T[i] < t) i++; const u = (t - T[i - 1]) / (T[i] - T[i - 1]); return V[i - 1].length === 4 ? slerpQ(V[i - 1], V[i], u) : V[i - 1].map((x, k) => x + (V[i][k] - x) * u); };
  const sNodes = Object.fromEntries(cd.getRoot().listNodes().map(n => [mixName(n.getName()), n])), sPar = {};
  for (const n of cd.getRoot().listNodes()) for (const c of n.listChildren()) sPar[mixName(c.getName())] = mixName(n.getName());
  // a time grid at 30 fps over the clip
  const end = times[times.length - 1], N = Math.max(2, Math.round(end * 30) + 1), grid = [...Array(N)].map((_, i) => i * end / (N - 1));
  const outRot = Object.fromEntries(ORDER.map(b => [b, []])), outPel = [];
  let p0 = null; const path = [], reach = [];
  for (const t of grid) {
    // source world rotations + hips world position at time t
    const sw = {}, swp = {};
    const world = nm => { if (sw[nm]) return; const pn = sPar[nm], node = sNodes[nm];
      const lr = sampleT(tracks[nm]?.rotation, t) || node.getRotation(), lt = sampleT(tracks[nm]?.translation, t) || node.getTranslation(), ls = sampleT(tracks[nm]?.scale, t) || node.getScale();
      if (pn && sNodes[pn]) { world(pn); sw[nm] = qnorm(qmul(sw[pn], lr)); swp[nm] = add(swp[pn], qrot(sw[pn], lt.map((x, k) => x * (swScale[pn] || 1)))); swScale[nm] = (swScale[pn] || 1) * ls[0]; }
      else { sw[nm] = qnorm(lr); swp[nm] = lt; swScale[nm] = ls[0]; } };
    const swScale = {};
    for (const s of Object.values(MAP)) world(s);
    // our world rotations, then locals down the hierarchy
    const tw = {};
    for (const b of ORDER) { const s = MAP[b]; tw[b] = qnorm(qmul(qmul(qmul(sw[s], qinv(SB[s].rot)), ALIGN[b]), TB[b].rot)); }
    for (const b of ORDER) { const pw = b === 'pelvis' ? aboveP : tw[parentOf[b]]; outRot[b].push(qnorm(qmul(qinv(pw), tw[b]))); }
    // where his hands and feet are (relative to the chest, along his facing +Z of the rig): the strike's peak = the most reached-out frame
    { const pos = { pelvis: [0, 0, 0] }; for (const b of ORDER) { if (b === 'pelvis') continue; const pb = parentOf[b]; pos[b] = add(pos[pb], qrot(tw[pb], hNodes[b].getTranslation())); }
      const c = pos.spine_03, rel = b => sub(pos[b], c); reach.push(['hand_l', 'hand_r', 'foot_l', 'foot_r'].map(b => { const r = rel(b); return Math.hypot(r[0], r[2]); })); }
    // pelvis: height from Mixamo scaled by leg length; horizontal travel recorded, then taken out
    const hp = swp.Hips; if (!p0) p0 = hp; path.push([+(hp[0] - p0[0]).toFixed(3) * LEG, +(hp[2] - p0[2]).toFixed(3) * LEG]);
    const restP = hNodes.pelvis.getTranslation();
    const lift = (hp[1] - SB.Hips.pos[1]) * LEG;   // up/down from the bind height
    outPel.push(add(restP, scl(qrot(qinv(aboveP), [0, lift, 0]), 1 / ABOVE_S)));
  }
  // keep rotations on one hemisphere (blending q and -q cancels: see build_anims_x.mjs 0.28)
  for (const b of ORDER) { let prev = hNodes[b].getRotation(); for (const q of outRot[b]) { if (dot(q, prev) + q[3] * prev[3] < 0) for (let k = 0; k < 4; k++) q[k] = -q[k]; prev = q; } }
  const A = out.createAnimation(name), inAcc = out.createAccessor().setType('SCALAR').setArray(new Float32Array(grid)).setBuffer(buf);
  for (const b of ORDER) { const o = out.createAccessor().setType('VEC4').setArray(new Float32Array(outRot[b].flat())).setBuffer(buf);
    const sm = out.createAnimationSampler().setInput(inAcc).setOutput(o).setInterpolation('LINEAR'); A.addSampler(sm).addChannel(out.createAnimationChannel().setTargetNode(onodes[b]).setTargetPath('rotation').setSampler(sm)); }
  { const o = out.createAccessor().setType('VEC3').setArray(new Float32Array(outPel.flat())).setBuffer(buf);
    const sm = out.createAnimationSampler().setInput(inAcc).setOutput(o).setInterpolation('LINEAR'); A.addSampler(sm).addChannel(out.createAnimationChannel().setTargetNode(onodes.pelvis).setTargetPath('translation').setSampler(sm)); }
  // peaks: for each limb, the times its reach out from the chest tops a local maximum well above its resting reach
  const LIMBS = ['hand_l', 'hand_r', 'foot_l', 'foot_r'], peaks = [];
  LIMBS.forEach((l, k) => { const r = reach.map(x => x[k]), base = Math.min(...r); for (let i = 2; i < r.length - 2; i++) if (r[i] >= r[i - 1] && r[i] >= r[i + 1] && r[i] >= r[i - 2] && r[i] >= r[i + 2] && r[i] - base > .22) peaks.push([+grid[i].toFixed(2), l, +r[i].toFixed(2)]); });
  peaks.sort((a, b) => a[0] - b[0]);
  travel[name] = { length: +end.toFixed(3), end: path[path.length - 1].map(x => +x.toFixed(2)), path: path.filter((_, i) => i % 3 === 0).map(p => p.map(x => +x.toFixed(2))), peaks };
  console.log(name.padEnd(16), (end).toFixed(2) + ' s', 'travel', travel[name].end, 'peaks', JSON.stringify(travel[name].peaks));
}
await out.transform(resample({ tolerance: 1e-3 }), prune({ keepLeaves: true }), dedup());   // (drop keys a straight line between their neighbours already gives)
await io.write(outP, out); writeFileSync(travelP, JSON.stringify(travel));
