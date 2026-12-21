// SPELLS ARE PROGRAMS (0.66). The language his powers are written in. Pure text in, plain steps out: nothing here knows about the 3D world,
// so it can be tested on its own (tests/spell_lang.py) and can never break a frame.
//
// A spell is a few short lines. Each line is a word of Vantic, the island's language, with its values in brackets:
//     yari(size=1.2, speed=45)      # throw a fire
//     on hit:                       # when it lands...
//       yari(size=.4, count=5)      # ...five small ones leave from there
// Two spaces (or a tab) put a line INSIDE the one above it, like Python. The whole language is: words(...), wait(s), on hit:, repeat n:, if a < b:, else:.
//
// THE RULE THAT KEEPS IT FAIR: every word costs Signal at the moment it is said, more for bigger values (cost() below). When the bar is
// empty the spell stops there. So nothing has to be forbidden: write whatever you like, you just have to be able to pay for it.
//
// To add a word: give it an entry in WORDS (its values: [usual, least, most, what it does]), a cost, and a function of the same name in
// game/spellfx.js. The editor, the limits, the help and the colours all read this table.
export const WORDS = {
  yari: { en: 'fire', does: 'throw a fire', args: { size: [1, .3, 3, 'how big, how hard it hits'], speed: [45, 10, 90, 'metres a second'], count: [1, 1, 12, 'how many at once'], spread: [16, 0, 360, 'degrees they fan out over'] }, hits: true,
    cost: a => (5 + 11 * Math.pow(a.size, 1.25) + a.speed * .04) * Math.pow(a.count, .85) },
  situ: { en: 'thread', does: 'a line that pulls', args: { reach: [28, 5, 60, 'metres'], pull: [1, .3, 2, 'how hard'] }, hits: true,
    cost: a => 5 + a.reach * .22 + 4 * a.pull },
  tave: { en: 'still', does: 'stop time in a circle', args: { size: [6, 2, 14, 'metres across half of it'], time: [3, .5, 8, 'seconds'], slow: [.9, .1, 1, '1 = stopped dead'] },
    cost: a => 6 + a.size * a.time * a.slow * 1.5 },
  en: { en: 'no', does: 'push everything away', args: { power: [1, .2, 2, 'how hard'], size: [5, 2, 12, 'metres'] },
    cost: a => 4 + 2.6 * a.power * a.size },
};
export const KNOWS = { near: 'metres to the closest trooper', foes: 'how many within 12 metres', signal: 'your energy, 0 to 100', health: 'your health, 0 to 100', i: 'which turn of the repeat this is: 1, 2, 3...' };   // what a spell can ask about
export const LIMIT = { lines: 24, repeat: 12, wait: 3, steps: 400 };
const ENGLISH = Object.fromEntries(Object.entries(WORDS).map(([w, d]) => [d.en, w]));   // (the English word works too: fire(...) = yari(...))
export const cost = (w, a) => WORDS[w] ? WORDS[w].cost(a) : 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), oops = (line, msg) => Object.assign(new Error(msg), { line });

// ---- numbers and sums: 1.5   2 * i   (foes + 1) / 2
const TOKEN = /\s*(?:(\d+\.?\d*|\.\d+)|([a-z_]+)|(<=|>=|==|!=|[-+*/()<>,=:]))/iy;
function cut(text, line) { const out = []; TOKEN.lastIndex = 0; let at = 0;
  while (at < text.length) { if (/^\s*$/.test(text.slice(at))) break; TOKEN.lastIndex = at; const m = TOKEN.exec(text); if (!m) throw oops(line, `I don't know "${text.slice(at).trim()[0]}"`); at = TOKEN.lastIndex;
    out.push(m[1] !== undefined ? { n: +m[1] } : m[2] ? { w: m[2].toLowerCase() } : { s: m[3] }); } return out; }
function reader(tk, line) {
  let i = 0; const R = { get end() { return i >= tk.length; }, peek: () => tk[i], next: () => tk[i++], is: s => tk[i]?.s === s, take(s) { if (!R.is(s)) throw oops(line, `"${s}" is missing`); i++; },
    atom() { const t = tk[i++]; if (!t) throw oops(line, 'a number is missing'); if (t.n !== undefined) return { k: 'n', v: t.n }; if (t.s === '-') return { k: 'o', o: '-', a: { k: 'n', v: 0 }, b: R.atom() };
      if (t.s === '(') { const e = R.sum(); R.take(')'); return e; } if (t.w && KNOWS[t.w]) return { k: 'v', v: t.w }; throw oops(line, t.w ? `"${t.w}" isn't something a spell can ask about` : 'a number is missing'); },
    times() { let a = R.atom(); while (R.is('*') || R.is('/')) a = { k: 'o', o: tk[i++].s, a, b: R.atom() }; return a; },
    sum() { let a = R.times(); while (R.is('+') || R.is('-')) a = { k: 'o', o: tk[i++].s, a, b: R.times() }; return a; } };
  return R; }
export const value = (e, env) => { if (e.k === 'n') return e.v; if (e.k === 'v') return +env[e.v] || 0; const a = value(e.a, env), b = value(e.b, env); return e.o === '+' ? a + b : e.o === '-' ? a - b : e.o === '*' ? a * b : b ? a / b : 0; };
const TEST = { '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '==': (a, b) => Math.abs(a - b) < 1e-6, '!=': (a, b) => Math.abs(a - b) >= 1e-6 };

// ---- text -> steps. Throws an Error with .line (0-based) and words a player can act on
export function read(text) {
  const rows = String(text).split('\n').map((raw, line) => { const t = raw.replace(/#.*$/, '').replace(/\t/g, '  '); return { line, in: t.search(/\S/), t: t.trim() }; }).filter(r => r.t);
  if (rows.length > LIMIT.lines) throw oops(rows[LIMIT.lines].line, `a spell holds ${LIMIT.lines} lines`);
  let i = 0;
  function block(depth) { const out = [];
    while (i < rows.length && rows[i].in >= depth) { const r = rows[i]; if (r.in > depth) throw oops(r.line, 'this line is pushed in, but nothing above opens it');
      i++; const tk = cut(r.t, r.line), R = reader(tk, r.line), t = R.next();
      const inside = () => { R.take(':'); if (!R.end) throw oops(r.line, 'nothing goes after the ":"'); if (!(i < rows.length && rows[i].in > depth)) throw oops(r.line, 'put a line inside this one (two spaces in)'); return block(rows[i].in); };
      if (t.w === 'on') { if (R.next()?.w !== 'hit') throw oops(r.line, 'only "on hit:" exists'); const was = out[out.length - 1]; if (!was || was.k !== 'say' || !WORDS[was.w].hits) throw oops(r.line, '"on hit:" goes right under a yari or a situ'); was.hit = inside(); }
      else if (t.w === 'repeat') out.push({ k: 'repeat', n: R.sum(), body: inside(), line: r.line });
      else if (t.w === 'if') { const a = R.sum(), o = R.next()?.s; if (!TEST[o]) throw oops(r.line, 'compare two things: near < 6'); const b = R.sum(); out.push({ k: 'if', a, o, b, body: inside(), line: r.line }); }
      else if (t.w === 'else') { const was = out[out.length - 1]; if (!was || was.k !== 'if' || was.other) throw oops(r.line, '"else:" goes right under an if'); was.other = inside(); }
      else if (t.w === 'wait') { R.take('('); const s = R.sum(); R.take(')'); out.push({ k: 'wait', s, line: r.line }); }
      else { const w = WORDS[t.w] ? t.w : ENGLISH[t.w]; if (!w) throw oops(r.line, `"${t.w ?? t.s ?? t.n}" is not a word I know`); const args = {}; R.take('(');
        while (!R.is(')')) { const a = R.next(); if (!a?.w || !WORDS[w].args[a.w]) throw oops(r.line, `${w} knows: ${Object.keys(WORDS[w].args).join(', ')}`); R.take('='); args[a.w] = R.sum(); if (R.is(',')) R.next(); else if (!R.is(')')) throw oops(r.line, 'a "," or ")" is missing'); }
        R.take(')'); out.push({ k: 'say', w, args, line: r.line }); }
      if (!R.end) throw oops(r.line, 'there is something extra at the end of this line'); }
    return out; }
  const out = block(rows.length ? rows[0].in : 0); if (i < rows.length) throw oops(rows[i].line, 'this line is further out than the first one'); return out; }

// the values a word is really said with: what was written, or the usual, kept inside its limits
export const fill = (w, args, env) => Object.fromEntries(Object.entries(WORDS[w].args).map(([k, [d, lo, hi]]) => { const v = args[k] ? value(args[k], env) : d; return [k, clamp(k === 'count' ? Math.round(v) : v, lo, hi)]; }));

// ---- run it. do = { env() -> what it can ask about, say(word, values, onHit, place) -> false if it couldn't be paid for }. Returns a step(dt) that is true
// while the spell still has something to do. onHit bodies run as their own small spell, from the place that was hit;
// a fire can land long after its spell has finished, so whoever runs the spells takes them over: do.spawn(step).
export function start(steps, go, place = null, left = { n: LIMIT.steps }) {
  let sleep = 0, dead = false; const kids = [];
  function* run(list, i) { for (const s of list) { if (dead || --left.n < 0) return; const env = { ...go.env(place), i };
      if (s.k === 'wait') yield clamp(value(s.s, env), 0, LIMIT.wait);
      else if (s.k === 'repeat') { const n = clamp(Math.round(value(s.n, env)), 0, LIMIT.repeat); for (let q = 1; q <= n && !dead; q++) yield* run(s.body, q); }
      else if (s.k === 'if') { const b = TEST[s.o](value(s.a, env), value(s.b, env)) ? s.body : s.other; if (b) yield* run(b, i); }
      else if (go.say(s.w, fill(s.w, s.args, env), s.hit ? at => { if (left.n > 0) (go.spawn || (k => kids.push(k)))(start(s.hit, go, at, left)); } : null, place, s.line) === false) { dead = true; return; } } }
  const it = run(steps, 1); let over = false;
  return dt => { sleep -= dt; while (!over && sleep <= 0) { const r = it.next(); if (r.done) over = true; else sleep += r.value; if (r.value === 0) break; }
    for (let k = kids.length - 1; k >= 0; k--) if (!kids[k](dt)) kids.splice(k, 1);
    return !over || kids.length > 0; }; }

// what it will cost: { now: said when you cast it, hit: more, for each thing that is hit }. A guess for anything that depends on the fight
export function price(steps, env = { near: 5, foes: 3, signal: 100, health: 100, i: 1 }) { let now = 0, hit = 0;
  const add = (list, inHit, times) => { for (const s of list) { if (s.k === 'say') { const c = cost(s.w, fill(s.w, s.args, env)) * times; if (inHit) hit += c; else now += c; if (s.hit) add(s.hit, true, times); }
      else if (s.k === 'repeat') add(s.body, inHit, times * clamp(Math.round(value(s.n, env)), 0, LIMIT.repeat)); else if (s.k === 'if') add(TEST[s.o](value(s.a, env), value(s.b, env)) || !s.other ? s.body : s.other, inHit, times); } };
  add(steps, false, 1); return { now: Math.round(now), hit: Math.round(hit) }; }
