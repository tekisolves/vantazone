// Step 4 of building Skree: makes her LONGER. Takes the finished short model and stretches only her middle (between shoulders and hips) and her tail.
//   node tools/beast/longer.mjs tools/beast/skree.short.glb public/skree.glb
// Head, neck, legs, wings, feathers, saddle and buckles keep their size: they are only carried along. All the new length is BEHIND the shoulders, so every scene in front of her still fits.
// Want another length? BACK (griffin units, x5 = metres) and TAIL (times as long). Then set the same BACK in src/world/skree.js (SKREE.back): that is where her hind paws stand.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { prune, dedup } from '@gltf-transform/functions';
const BACK = +(process.env.BACK || .346), TAIL = +(process.env.TAIL || 1.2), FROM = .30, TO = -.66;
const [, , inp, out] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(inp), r = d.getRoot(), skin = r.listSkins()[0], joints = skin.listJoints(), names = joints.map(j => j.getName()), buf = r.listBuffers()[0];
const parent = new Map(); for (const n of r.listNodes()) for (const c of n.listChildren()) parent.set(c, n); const at = n => { const p = parent.get(n), a = p ? at(p) : [0, 0, 0]; return n.getTranslation().map((v, i) => v + a[i]); };
// the stretch: 0 at the shoulders, all of it at the hips, an even slope between with soft ends
const S = 24, prof = [0]; for (let i = 1; i <= S; i++) { const u = (i - .5) / S; prof.push(prof[i - 1] + Math.min(1, u / .22, (1 - u) / .22)); } const f = z => { const u = Math.max(0, Math.min(1, (FROM - z) / (FROM - TO))) * S, i = Math.min(S - 1, Math.floor(u)); return -BACK * (prof[i] + (prof[i + 1] - prof[i]) * (u - i)) / prof[S]; }, slope = z => 1 + (f(z + .01) - f(z - .01)) / .02;
const old = new Map(); for (const n of r.listNodes()) old.set(n, at(n)); const of = k => old.get(joints[names.indexOf(k)]);
const torso = /^(Root|Hips|Spine|Chest)$/, tailOf = n => { for (let p = n; p; p = parent.get(p)) if (/^Tail\d$/.test(p.getName())) return +p.getName().slice(4); return 0; }, under = (n, re) => { for (let p = n; p; p = parent.get(p)) if (re.test(p.getName())) return true; return false; };
// the tail: every joint moves out along the line of the tail, and each piece gets longer along itself, not fatter
const T = [1, 2, 3, 4, 5, 6].map(i => of('Tail' + i)), dir = T.map((a, i) => { const b = T[i + 1] || [a[0], a[1] - .03, a[2] - .42], v = b.map((x, k) => x - a[k]), l = Math.hypot(...v); return { v: v.map(x => x / l), l }; }), T2 = [[T[0][0], T[0][1], T[0][2] - BACK]]; for (let i = 1; i < 6; i++) T2.push(T2[i - 1].map((v, k) => v + (T[i][k] - T[i - 1][k]) * TAIL));
const tailMove = (i, p, stiff) => { const a = T[i - 1], m = T2[i - 1].map((v, k) => v - a[k]); if (stiff || i === 6) return m; const q = dir[i - 1], s = Math.max(0, Math.min(q.l, (p[0] - a[0]) * q.v[0] + (p[1] - a[1]) * q.v[1] + (p[2] - a[2]) * q.v[2])); return m.map((v, k) => v + q.v[k] * s * (TAIL - 1)); };
// how far a point that belongs to this bone moves. zc = the point, or the middle of the hard piece it is part of
const move = joints.map(j => { const n = j.getName(), t = tailOf(j); if (/^Tail\d$/.test(n)) return p => tailMove(t, p); if (t) return () => tailMove(t, old.get(j), true); if (torso.test(n)) return (p, zc) => [0, 0, f(zc)]; if (/^Hackle_ridge/.test(n)) return () => [0, 0, f(old.get(j)[2])]; if (under(j, /^Hind_/)) return () => [0, 0, -BACK]; return () => [0, 0, 0]; });
// THE SADDLE is many small pieces, and the seat and the foot pegs belong to it: it all moves as one thing
const SEAT = .02, onSaddle = /^(Seat|Peg_[LR])$/;
const place = n => { const j = joints.indexOf(n), p = old.get(n); if (onSaddle.test(n.getName())) return [p[0], p[1], p[2] + f(SEAT)]; const k = j >= 0 ? j : joints.indexOf(parent.get(n)); return k < 0 ? p : p.map((v, i) => v + move[k](p, p[2])[i]); };
const now = new Map(); for (const n of r.listNodes()) if (joints.includes(n) || joints.includes(parent.get(n))) now.set(n, place(n));

const node = r.listNodes().find(n => n.getMesh()), extra = node.getExtras(), plates = extra.plates.map(() => null), armoured = [];
for (const prim of node.getMesh().listPrimitives()) { const A = k => prim.getAttribute(k), P = A('POSITION').clone(), N = A('NORMAL').clone(), J = A('JOINTS_0'), W = A('WEIGHTS_0'), L = A('TANGENT')?.clone(), U = A('TEXCOORD_0'), I = prim.getIndices().getArray(), n = P.getCount(), armour = /armour/.test(prim.getMaterial().getName());
  // pieces that hang together (points in the same place count as one)
  const id = new Map(), up = [...Array(n).keys()], find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < n; i++) { const k = P.getElement(i, []).map(v => v.toFixed(4)).join(); id.has(k) ? up[find(i)] = find(id.get(k)) : id.set(k, i); } for (let i = 0; i < I.length; i += 3) { up[find(I[i + 1])] = find(I[i]); up[find(I[i + 2])] = find(I[i]); }
  const key = i => armour ? Math.round(U.getElement(i, [])[0]) : find(i), box = new Map(); for (let i = 0; i < n; i++) { const [x, y, z] = P.getElement(i, []), b = box.get(key(i)) || { a: 9, b: -9, low: 9, wide: 0 }; b.a = Math.min(b.a, z); b.b = Math.max(b.b, z); b.low = Math.min(b.low, y); b.wide = Math.max(b.wide, Math.abs(x)); box.set(key(i), b); }
  for (let i = 0; i < n; i++) { const p = P.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, []), b = box.get(key(i)), kind = L && !armour ? L.getElement(i, [])[3] : 2, hard = kind > 1.5 && !armour, saddle = hard && b.a > -.20 && b.b < .22 && b.low > 1.2 && b.wide < .30, scute = hard && !saddle && b.low > 1.28 && b.wide < .13;       // (scute: the plates along her spine. They get longer, so they still overlap)
    const stiff = armour || saddle || kind > .5 && !scute && b.b - b.a < .5, zc = saddle ? SEAT : stiff ? (b.a + b.b) / 2 : p[2], m = [0, 0, 0]; let soft = 0;
    for (let k = 0; k < 4; k++) if (w[k] > 0) { const q = move[j[k]](p, zc); for (let c = 0; c < 3; c++) m[c] += q[c] * w[k]; if (!stiff && torso.test(names[j[k]])) soft += w[k]; }
    if (armour) { const q = plates[key(i)] ||= { m: [0, 0, 0], n: 0 }; q.n++; for (let c = 0; c < 3; c++) q.m[c] += m[c]; } else P.setElement(i, p.map((v, c) => v + m[c]));
    if (soft > .01) { const s = 1 + (slope(p[2]) - 1) * soft, fix = v => { const q = [v[0], v[1], v[2] / s], l = Math.hypot(...q) || 1; return q.map(x => x / l); }; N.setElement(i, fix(N.getElement(i, []))); if (L) { const l = L.getElement(i, []); L.setElement(i, [...fix(l), l[3]]); } } }
  prim.setAttribute('POSITION', P).setAttribute('NORMAL', N); if (L) prim.setAttribute('TANGENT', L); if (armour) armoured.push([P, U]); }
// armour plates move as whole plates, and so do the points they fold round
plates.forEach((q, k) => { if (q) { q.m = q.m.map(v => v / q.n); extra.plates[k].stow = extra.plates[k].stow.map((v, c) => v + q.m[c]); } }); for (const [P, U] of armoured) for (let i = 0; i < P.getCount(); i++) { const q = plates[Math.round(U.getElement(i, [])[0])]; P.setElement(i, P.getElement(i, []).map((v, c) => v + q.m[c])); }
for (const q of extra.quills) { const j = joints[names.indexOf(q.name)], a = old.get(j), b = now.get(j); q.at = q.at.map((v, c) => +(v + b[c] - a[c]).toFixed(4)); } node.setExtras(extra);
// the bones
for (const [n, p] of now) { const q = now.get(parent.get(n)) || old.get(parent.get(n)) || [0, 0, 0]; n.setTranslation(p.map((v, i) => v - q[i])); }
const ibm = new Float32Array(joints.length * 16); joints.forEach((j, i) => { const a = now.get(j); ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -a[0], -a[1], -a[2], 1], i * 16); }); skin.setInverseBindMatrices(d.createAccessor('ibm').setType('MAT4').setArray(ibm).setBuffer(buf));
await d.transform(dedup(), prune({ keepAttributes: true, keepLeaves: true })); await io.write(out, d);
const L = k => joints[names.indexOf(k)], tail = g => [1, 2, 3, 4, 5].reduce((s, i) => s + Math.hypot(...g.get(L('Tail' + (i + 1))).map((v, k) => v - g.get(L('Tail' + i))[k])), 0) * 5;
for (const [t, g] of [['before', old], ['after ', now]]) console.log(t, 'metres: head to tail root', ((g.get(L('Head'))[2] - g.get(L('Tail1'))[2]) * 5).toFixed(2), '| tail', tail(g).toFixed(2));
