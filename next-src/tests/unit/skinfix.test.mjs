// node next-src/tests/unit/skinfix.test.mjs : the joint ramp (world/skinfix.js) on a made-up arm
import { smoothJoints } from '../../src/world/skinfix.js';
import assert from 'node:assert/strict';
const bones = { clavicle_l: { index: 0, head: [0, 1.5, 0] }, upperarm_l: { index: 1, head: [.2, 1.5, 0] }, lowerarm_l: { index: 2, head: [.45, 1.5, 0] }, hand_l: { index: 3, head: [.7, 1.5, 0] }, spine_03: { index: 4, head: [0, 1.4, 0] } };
const bone = n => bones[n] || null;
// vertices along the arm, hard weighted (a step at each joint), one with a spine share, one with only the child bone
const xs = []; for (let x = .1; x <= .8; x += .01) xs.push(x);
const P = [], J = [], W = [];
for (const x of xs) { P.push(x, 1.5, .03); const b = x < .2 ? 0 : x < .45 ? 1 : x < .7 ? 2 : 3; J.push(b, 4, 0, 0); W.push(x < .15 ? .6 : 1, x < .15 ? .4 : 0, 0, 0); }
const n = smoothJoints(P, J, W, bone); assert.ok(n > 0);
const w = (v, bi) => { let s = 0; for (let k = 0; k < 4; k++) if (J[v * 4 + k] === bi) s += W[v * 4 + k]; return s; };
for (let v = 0; v < xs.length; v++) { let s = 0; for (let k = 0; k < 4; k++) s += W[v * 4 + k]; assert.ok(Math.abs(s - 1) < 1e-6, 'weights sum to 1'); for (let k = 0; k < 4; k++) assert.ok(Number.isFinite(W[v * 4 + k]) && W[v * 4 + k] >= 0); }
const at = x => xs.findIndex(q => Math.abs(q - x) < .005);
// at each joint: half and half; the ramp is monotonic and smooth (no step bigger than 0.3 between 1 cm neighbours)
assert.ok(Math.abs(w(at(.45), 2) - .5) < .05, 'elbow centre is 50/50');
assert.ok(Math.abs(w(at(.2), 1) - .5) < .05, 'shoulder centre is 50/50');
for (let v = 1; v < xs.length; v++) for (const b of [1, 2]) assert.ok(Math.abs(w(v, b) - w(v - 1, b)) < .3, 'smooth at ' + xs[v].toFixed(2));
// far from joints: untouched (all one bone)
assert.equal(w(at(.32), 1), 1); assert.equal(w(at(.58), 2), 1);
// the spine share of the near-chest vertex is kept
assert.ok(Math.abs(w(at(.1), 4) - .4) < 1e-6, 'spine share kept');
// same function on a 'sleeve' (wider weights) gives the same shares: skin and cloth bend alike
const P2 = [.43, 1.52, .05], J2 = [1, 2, 0, 0], W2 = [.7, .3, 0, 0]; smoothJoints(P2, J2, W2, bone);
const s2 = W2[1]; assert.ok(Math.abs(s2 - w(at(.43), 2)) < .03, 'cloth matches skin at the same place');
console.log('ok   skinfix: ramp centred, smooth, sums to 1, spine kept, cloth = skin');
