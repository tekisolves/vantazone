// THE SPELL LANGUAGE on its own (game/spell.js), no browser: node tests/spell_lang.mjs
import { read, start, price, WORDS } from '../src/game/spell.js';
let ok = true; const check = (n, good, t) => { ok &&= !!good; console.log((good ? 'ok   ' : 'FAIL ') + n.padEnd(9), t); };
const run = (code, env = {}, bar = 1e9, hits = 1) => { const said = []; let T = 0; const go = { env: () => ({ near: 5, foes: 3, signal: 100, health: 100, ...env }), say(w, a, onHit, place) { const c = WORDS[w].cost(a); if (c > bar) return false; bar -= c; said.push({ w, a, T: +T.toFixed(2), place }); if (onHit) for (let i = 0; i < hits; i++) onHit('H'); } };
  const s = start(read(code), go); let n = 0; while (s(1 / 60) && n++ < 3000) T += 1 / 60; return { said, n }; };
const fails = (code, line, re) => { try { read(code); return false; } catch (e) { return e.line === line && re.test(e.message); } };
let r = run('yari(size=1.2, speed=50)\non hit:\n  yari(size=.4, count=5)'); check('HIT', r.said.length === 2 && r.said[1].place === 'H' && r.said[1].a.count === 5, r.said.map(s => s.w + '@' + s.place).join(' '));
r = run('repeat 3:\n  fire(size=i * .5)\n  wait(.2)'); check('REPEAT', r.said.map(s => s.a.size).join() === '0.5,1,1.5' && Math.abs(r.said[2].T - .4) < .05, 'sizes ' + r.said.map(s => s.a.size) + ', times ' + r.said.map(s => s.T) + ' (the English word works too)');
r = run('if near < 6:\n  en(power=2)\nelse:\n  yari()', { near: 9 }); check('IF', r.said.length === 1 && r.said[0].w === 'yari', 'far away: the else');
r = run('yari(size=99, count=500, speed=-4)'); check('LIMITS', r.said[0].a.size === 3 && r.said[0].a.count === 12 && r.said[0].a.speed === 10, JSON.stringify(r.said[0].a));
r = run('repeat 12:\n  yari(size=2)', {}, 60); check('PAY', r.said.length === 1 || r.said.length === 2, `a bar of 60 buys ${r.said.length} of 12`);
r = run('repeat 12:\n  repeat 12:\n    yari()\n    on hit:\n      repeat 12:\n        yari()', {}, 1e12, 3); check('RUNAWAY', r.said.length <= 400, `${r.said.length} words, then it stops by itself`);
r = run('repeat 12:\n  repeat 12:\n    wait(0)'); check('NOFREEZE', r.n < 3000, 'waits of zero still end');
check('WRONG', fails('yari(size=1', 0, /missing/) && fails('yari()\nblah()', 1, /not a word/) && fails('yari(colour=2)', 0, /size, speed/) && fails('on hit:\n  yari()', 0, /right under/) && fails('repeat 3:\nyari()', 0, /inside/) && fails('yari()\n  yari()', 1, /pushed in/) && fails('if near:\n  yari()', 0, /compare/) && fails('yari(size=banana)', 0, /ask about/) && fails('$', 0, /know/), 'nine mistakes, each named on its own line');
const p = price(read('yari()\non hit:\n  tave()')); check('PRICE', p.now > 5 && p.hit > 5, JSON.stringify(p)); check('EMPTY', !run('').said.length, 'an empty spell does nothing');
console.log('default prices', Object.entries(WORDS).map(([w]) => w + ' ' + price(read(w + '()')).now).join(', '));
console.log(ok ? 'ALL PASS' : 'FAILED'); process.exit(ok ? 0 : 1);
