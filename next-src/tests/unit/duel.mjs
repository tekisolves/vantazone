// THE DUEL'S RULES (0.103), no game needed: node next-src/tests/unit/duel.mjs
import assert from 'node:assert/strict';
import { DUEL, judge, makeHabit, makePerfect } from '../../src/game/duel.js';
const hi = { height: 'high' }, lo = { height: 'low' }, big = { heavy: true };
for (const [b, g, want] of [[hi, null, 'hit'], [lo, null, 'hit'], [hi, 'high', 'block'], [lo, 'low', 'block'], [hi, 'low', 'hit'], [lo, 'high', 'hit'], [big, null, 'hit'], [big, 'high', 'break'], [big, 'low', 'break'], [{}, 'high', 'block']]) assert.equal(judge(b, g), want, JSON.stringify([b, g]));
for (const b of [hi, lo, big]) { assert.equal(judge(b, 'high', DUEL.parry - .01), 'parry'); assert.notEqual(judge(b, 'high', DUEL.parry + .01), 'parry'); assert.equal(judge(b, null, 0), 'hit'); }
// he learns: the same height five times is guarded far more often than mixed blows, and at that height
const rate = seq => { let g = 0, right = 0; for (let i = 0; i < 4000; i++) { const h = makeHabit(); seq.forEach(x => h.saw(x)); const q = h.guess(Math.random(), Math.random()); if (q) { g++; if (q === seq.at(-1)) right++; } } return [g / 4000, right / g]; };
const same = rate(['low', 'low', 'low', 'low', 'low']), mixed = rate(['low', 'high', 'low', 'high', 'low']);
assert.ok(same[0] > .6 && same[0] < .8 && same[1] > .75, 'same ' + same); assert.ok(mixed[0] < .32, 'mixed ' + mixed);
// the second press: early, late, too early, hammering
let p = makePerfect(); p.begin(); assert.equal(p.press(.05), null); assert.equal(p.land(), true);
p = makePerfect(); p.begin(); assert.equal(p.land(), false); p.tick(.08); assert.equal(p.press(-1), 'late'); assert.equal(p.press(-1), null);
p = makePerfect(); p.begin(); p.land(); p.tick(DUEL.late + .02); assert.equal(p.press(-1), null);
p = makePerfect(); p.begin(); p.press(.3); p.press(.04); assert.equal(p.land(), false); p.tick(.03); assert.equal(p.press(-1), null);
p = makePerfect(); p.begin(); p.press(.05); p.land(); p.begin(); p.tick(1); p.press(.05); assert.equal(p.land(), false, 'too soon after the last'); p.tick(DUEL.rest); p.begin(); p.press(.05); assert.equal(p.land(), true);
console.log('ok   DUEL RULES  guard rate: same height', same[0].toFixed(2), ' mixed', mixed[0].toFixed(2));
