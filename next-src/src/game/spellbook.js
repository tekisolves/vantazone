// THE SPELL BOOK (0.67): open a spell and change its code. B on a keyboard, D-pad up on a controller, HOLD NEXT on a phone.
//
// The idea: on this island a power is a word, and a word is a line of code. So the code you see here IS the spell: nothing is hidden behind it.
// Touch a line and its values come up as sliders; move one and the number in the code moves with it, and so does the price. Add a word, put it
// inside "on hit:", press TRY, and it goes off in the world behind the page, on three practice figures. You learn to read code by changing something
// that burns. TYPE gives you the plain text for writing it by hand. A line that doesn't read is named in plain words, and the last version
// that worked stays in his hand, so you can never break a spell in a fight.
// Everything works with a thumb, a mouse, the arrow keys, or a controller (the same focus moves for all: step() below).
import { read, price, WORDS, LIMIT, KNOWS } from './spell.js';
import { makePractice } from './practice.js';
import { SPELLS } from './magic.js';
import { INK, TYPE, MOTION, slash, vt } from '../style/identity.js';

const KEEP = 'vz_spells', HUE = { yari: INK.halo, situ: INK.signal, tave: INK.bone, en: INK.signal };
// ready-made spells to learn from: load one, then change it
export const IDEAS = [
  ['WILDFIRE', 'every hit throws four more', 'yari(size=1, speed=50)\non hit:\n  yari(size=.4, count=4)'],
  ['COME HERE', 'pull him in, then blow him away', 'situ(reach=30)\non hit:\n  wait(.3)\n  en(power=1.4, size=4)'],
  ['TIME BOMB', 'stop them, fill them with fire, let go', 'tave(size=9, time=2, slow=1)\nrepeat 3:\n  yari(size=.6, speed=70)\n  wait(.25)'],
  ['CLIMBING FIRE', 'each one bigger than the last', 'repeat 4:\n  yari(size=i * .4, speed=55)\n  wait(.15)'],
  ['READ THE ROOM', 'close: push them off. Far: burn them', 'if near < 5:\n  en(power=1.5, size=6)\nelse:\n  yari(size=1.5, count=3, spread=12)'],
];
const ADD = { yari: ['yari(size=1, speed=45)'], situ: ['situ(reach=28)'], tave: ['tave(size=5, time=2)'], en: ['en(power=1, size=5)'], 'on hit': ['on hit:', '  yari(size=.5)'], repeat: ['repeat 3:', '  yari(size=.5)', '  wait(.2)'], if: ['if near < 6:', '  en(power=1, size=5)'], wait: ['wait(.3)'] };
const ADDS = { yari: 'fire', situ: 'thread', tave: 'still', en: 'push', 'on hit': 'when it lands', repeat: 'again', if: 'only when', wait: 'pause' };

const CSS = `
#book{position:fixed;inset:0;z-index:26;display:none;pointer-events:none;color:${INK.bone};font:600 14px/1.2 ${TYPE.display};letter-spacing:.04em;touch-action:manipulation;user-select:none;-webkit-user-select:none}#book.on{display:block}
#book .pg{pointer-events:auto;position:absolute;right:0;top:0;bottom:0;width:min(600px,64vw);background:rgba(11,10,16,.93);border-left:4px solid var(--c);box-sizing:border-box;display:flex;flex-direction:column;padding:12px calc(16px + env(safe-area-inset-right,0px)) 12px 16px;gap:8px;transition:transform .22s ${MOTION.cut}}
#book.try .pg{transform:translateX(102%)}#book button{all:unset;cursor:pointer;box-sizing:border-box;min-height:40px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 12px;font-weight:700;white-space:nowrap}
#book .f{outline:2px solid ${INK.halo};outline-offset:1px}#book .tb{display:flex;gap:4px;align-items:stretch}#book .tb button{flex:1;border-bottom:3px solid ${INK.line};color:${INK.ash};font-size:15px;letter-spacing:.08em;padding:0 6px}#book .tb button.on{color:${INK.bone};border-color:var(--c)}#book .tb .x{flex:0 0 46px;font-size:20px}
#book .tb .vt{font-size:21px;color:var(--c)}#book .code{flex:1;min-height:70px;overflow:auto;background:${INK.vanta};padding:6px 0;font:500 15px/1 ${TYPE.mono};letter-spacing:0;overscroll-behavior:contain}
#book .ln{display:flex;align-items:center;min-height:32px;padding:0 10px 0 0;cursor:pointer;border-left:3px solid transparent;white-space:pre}#book .ln.sel{background:rgba(237,231,220,.10);border-color:var(--c)}#book .ln.bad{background:rgba(255,90,54,.18);border-color:${INK.ember}}#book .ln u{text-decoration:none;color:${INK.ash};width:26px;text-align:right;margin-right:12px;font-size:11px;flex:none}
#book .w{font-weight:700}#book .n{color:#9CE7F0;font-weight:700}#book .k{color:${INK.bone};font-weight:700}#book .a{color:${INK.ash}}#book .c{color:${INK.ash};font-style:italic}#book .ask{color:#C9B6FF}
#book textarea{flex:1;min-height:80px;resize:none;border:0;outline:1px solid ${INK.line};background:${INK.vanta};color:${INK.bone};font:500 16px/1.5 ${TYPE.mono};padding:8px 12px;box-sizing:border-box;user-select:text;-webkit-user-select:text;letter-spacing:0}
#book .vals{max-height:210px;overflow:auto;flex:none;overscroll-behavior:contain}#book .v{display:grid;grid-template-columns:62px 40px 1fr 40px 54px;align-items:center;min-height:40px;gap:4px}#book .v b{font:700 13px ${TYPE.mono};letter-spacing:0}#book .v i{font:700 14px ${TYPE.mono};font-style:normal;text-align:right;color:#9CE7F0}#book .v button{min-height:36px;padding:0;background:rgba(237,231,220,.12);font-size:19px}
#book .v input{width:100%;height:34px;margin:0;accent-color:var(--c);touch-action:none}#book .v small,#book .say{grid-column:1/-1;font-size:12px;color:${INK.ash};letter-spacing:.02em}#book .row{display:flex;gap:5px;flex-wrap:wrap;flex:none}
#book .add button{flex-direction:column;gap:1px;background:rgba(237,231,220,.10);min-height:42px;font:700 13px/1.1 ${TYPE.mono};letter-spacing:0;flex:1 1 0;min-width:0;padding:0 4px}#book .add small{font:600 10px/1 ${TYPE.display};color:${INK.ash};letter-spacing:.04em}#book .add .no{color:${INK.ember};flex:0 0 58px}#book .add{flex-wrap:nowrap}
#book .ft{display:flex;gap:6px;align-items:center;flex:none}#book .ft .cost{flex:1;font-size:13px;line-height:1.35;min-width:0}#book .ft .cost b{font-size:19px;color:${INK.signal}}#book .ft .cost .hi{color:${INK.halo}}#book .ft button{border:1px solid ${INK.line};min-height:44px}#book .ft .go{border:0;background:var(--c);color:${INK.vanta};font-weight:800;font-size:18px;padding:0 24px;clip-path:${slash(8)}}
#book .er{color:#FF9A80;font-size:14px;min-height:0;flex:none}#book .ideas{flex:1;overflow:auto;display:flex;flex-direction:column;gap:6px}#book .ideas button{justify-content:space-between;background:rgba(237,231,220,.10);min-height:50px;white-space:normal}#book .ideas small{color:${INK.ash};font-size:12px;text-align:right}
#book .did{position:absolute;left:24px;top:42%;background:${INK.vanta};padding:12px 26px;clip-path:${slash(8)};font-size:20px;font-weight:800;display:none;max-width:30vw}#book .did.on{display:block}#book .did small{display:block;font-size:12px;color:${INK.ash};margin-top:3px;font-weight:600}
#book .mid{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px}
/* a phone on its side: the code and its sliders stand next to each other */
@media (max-height:430px){#book .pg{padding-top:4px;padding-bottom:8px;gap:6px;width:min(680px,76vw)}#book .tb button{min-height:36px;font-size:14px}#book .mid{flex-direction:row}#book .code{font-size:13px;flex:1.15;min-width:0}#book .ln{min-height:32px}#book .ln u{width:18px;margin-right:8px}#book .vals{flex:1;max-height:none;min-width:0}
#book .v{grid-template-columns:44px 36px 1fr 36px 34px;min-height:38px}#book .v b{font-size:12px}#book .v i{font-size:13px}#book .ft button{min-height:40px;padding:0 11px}#book .ft .cost{font-size:12px;line-height:1.2}#book .add{flex-wrap:nowrap}#book .add button{min-height:40px;flex:1 1 0;padding:0 2px;font-size:12px}#book .add .no{flex:0 0 50px}#book .add small{font-size:9px;white-space:normal;text-align:center}}`;

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// the code, coloured: words in their power's colour, numbers, the things it can ask about
function paint(t) { const c = t.indexOf('#'), body = c < 0 ? t : t.slice(0, c), note = c < 0 ? '' : t.slice(c);
  return body.replace(/([a-z_]+)(\s*=(?!=))?|(\d*\.?\d+)|([^a-z_\d]+|.)/gi, (m, w, eq, n) => n ? `<span class="n">${n}</span>` : !w ? esc(m) : eq ? `<span class="a">${w}</span>${esc(eq)}` : WORDS[w] || ADD[w]?.[0] || /^(on|hit|else|fire|thread|still|no)$/.test(w) ? `<span class="${WORDS[w] ? 'w' : 'k'}"${WORDS[w] ? ` style="color:${HUE[w]}"` : ''}>${w}</span>` : `<span class="${KNOWS[w] ? 'ask' : ''}">${w}</span>`) + (note ? `<span class="c">${esc(note)}</span>` : ''); }
const nice = v => String(+(+v).toFixed(2)).replace(/^0\./, '.'), depth = l => l.search(/\S|$/);

export function makeSpellBook({ scene, player, combat, world, magic, input, hud, sound = () => {} }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'book'; el.innerHTML = '<div class="pg"></div><div class="did"></div>'; document.body.appendChild(el); const pg = el.firstChild, did = el.lastChild;
  const practice = makePractice({ scene, player, combat, world }); let lines = [], sel = 0, mode = 'code', tryT = 0, keepE = 1, quiet = 0, padWas = {}, pays = 0, wasFree = false, casts = 0;
  try { const saved = JSON.parse(localStorage[KEEP] || '{}'); for (const s of magic.spells) if (typeof saved[s.id] === 'string') magic.write(s, saved[s.id]); } catch (e) {}
  const save = () => { try { const o = {}; for (const s of magic.spells) if (s.code !== SPELLS[s.id].code) o[s.id] = s.code; localStorage[KEEP] = JSON.stringify(o); } catch (e) {} };
  const text = () => lines.join('\n').replace(/\s+$/, '');
  // take what is on the page: if it reads, it is the spell from now on
  const commit = () => { const ok = magic.write(magic.spell, text()); if (ok) { save(); hud?.spell?.(magic.spell); } return ok; };
  const load = () => { lines = magic.spell.code.split('\n'); magic.spell.error = null; sel = Math.min(sel, lines.length - 1); };
  // the end of what a line owns: the lines inside it, and an "on hit:" or "else:" hanging under it
  const own = (i, tails = true) => { const d = depth(lines[i] || ''); let j = i + 1; while (j < lines.length && (depth(lines[j]) > d || (tails && depth(lines[j]) === d && /^\s*(on\b|else\b)/.test(lines[j])))) j++; return j; };
  // the numbers of a line that a slider can move: { name, lo, hi, step, v, put(v), by } (by = written by hand as a sum: shown, not slid)
  function knobs(l) { const out = [], m = l.replace(/#.*/, '').match(/^\s*([a-z_]+)\s*\((.*)\)\s*$/i), w = m && (WORDS[m[1]] ? m[1] : Object.keys(WORDS).find(k => WORDS[k].en === m[1]));
    const num = (name, re, lo, hi, step, about) => { const q = l.match(re); if (q) out.push({ name, lo, hi, step, about, v: +q[2], put: v => l.replace(re, (_, a) => a + nice(v)) }); };
    if (w) for (const [k, [d, lo, hi, about]] of Object.entries(WORDS[w].args)) { const re = new RegExp(`(\\b${k}\\s*=\\s*)([^,)]*(?:\\([^)]*\\)[^,)]*)*)`), q = l.match(re), raw = q?.[2].trim(), plain = !q || /^\d*\.?\d+$/.test(raw);
      out.push({ name: k, lo, hi, step: hi - lo > 20 ? 1 : k === 'count' ? 1 : hi > 8 ? .5 : .1, about, v: q ? +raw : d, by: plain ? null : raw, usual: !q, put: v => q ? l.replace(re, (_, a) => a + nice(v)) : l.replace(/\)\s*(#.*)?$/, (e, c) => (/\(\s*\)/.test(l) ? '' : ', ') + `${k}=${nice(v)})` + (c ? ' ' + c : '')) }); }
    else { num('times', /(repeat\s+)(\d+)(?=\s*:)/, 1, LIMIT.repeat, 1, 'how many times'); num('secs', /(wait\s*\(\s*)(\d*\.?\d+)(?=\s*\))/, 0, LIMIT.wait, .05, 'seconds'); num('than', /(if\s+[a-z]+\s*[<>=!]+\s*)(\d*\.?\d+)(?=\s*:)/, 0, /if\s+(near|foes|i)\b/.test(l) ? 20 : 100, 1, Object.entries(KNOWS).filter(([k]) => new RegExp(`if\\s+${k}\\b`).test(l)).map(([k, t]) => `${k}: ${t}`)[0] || ''); }
    return out; }

  function costs() { const p = magic.spell.price || { now: 0, hit: 0 }; return `<b class="${p.now > 100 ? 'hi' : ''}">${p.now}</b> OF 100 SIGNAL${p.hit ? `<br>+${p.hit} EACH TIME IT HITS` : ''}${p.now > 100 ? '<br><span class="hi">IT WILL RUN OUT PART WAY</span>' : ''}`; }
  const btn = (act, label, cls = '') => `<button data-a="${act}" class="${cls}">${label}</button>`;
  function draw(keepFocus) { const s = magic.spell, bad = s.error, f = keepFocus && pg.querySelector('.f')?.dataset; el.style.setProperty('--c', HUE[s.word] || INK.signal); const top = pg.querySelector('.code')?.scrollTop || 0;
    const tabs = `<div class="tb">${magic.spells.map((q, i) => btn('spell:' + i, vt(q.word) + q.name, q === s ? 'on' : '')).join('')}${btn('close', '✕', 'x')}</div>`;
    const foot = `<div class="ft"><div class="cost">${costs()}</div>${btn('ideas', mode === 'ideas' ? 'BACK' : 'IDEAS')}${mode === 'ideas' ? '' : btn('type', mode === 'type' ? 'DONE' : 'TYPE')}${btn('reset', 'RESET')}${btn('try', 'TRY', 'go')}</div>`, err = bad ? `<div class="er">LINE ${bad.line + 1}: ${esc(bad.message)}. The last one that worked is still in your hand.</div>` : '';
    if (mode === 'ideas') pg.innerHTML = tabs + `<div class="ideas">${IDEAS.map(([n, t], i) => btn('idea:' + i, `<span>${n}</span><small>${t}</small>`)).join('')}</div>` + foot;
    else if (mode === 'type') { pg.innerHTML = tabs + '<textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>' + `<div class="say">${Object.entries(WORDS).map(([w, d]) => `<b style="color:${HUE[w]}">${w}</b> ${Object.keys(d.args).join(' ')}`).join(' · ')} · on hit: · repeat 3: · if near &lt; 6: · else: · wait(.2)</div>` + err + foot; const ta = pg.querySelector('textarea'); ta.value = lines.join('\n'); }
    else { const ks = knobs(lines[sel] || ''), w = (lines[sel] || '').trim().match(/^[a-z]+/i)?.[0], about = WORDS[w] ? `${w}: ${WORDS[w].does}` : '';
      pg.innerHTML = tabs + `<div class="mid"><div class="code">${lines.map((l, i) => `<div class="ln ${i === sel ? 'sel' : ''} ${bad?.line === i ? 'bad' : ''}" data-a="line:${i}"><u>${i + 1}</u><span>${paint(l) || ' '}</span></div>`).join('')}</div>`
        + `<div class="vals">${about ? `<div class="say">${about}</div>` : ''}${ks.map((k, i) => `<div class="v"><b style="opacity:${k.usual ? .55 : 1}">${k.name}</b>${k.by ? `<span></span><span class="say">${esc(k.by)}  (a sum: change it in TYPE)</span>` : `${btn(`less:${i}`, '−')}<input type="range" tabindex="-1" data-k="${i}" min="${k.lo}" max="${k.hi}" step="${k.step}" value="${k.v}" aria-label="${k.name}">${btn(`more:${i}`, '+')}<i>${nice(k.v)}</i>`}</div>`).join('')}</div></div>` + err
        + `<div class="row add">${Object.keys(ADD).map(a => btn('add:' + a, `${a}<small>${ADDS[a]}</small>`)).join('')}${btn('del', 'delete', 'no')}</div>` + foot;
      pg.querySelector('.code').scrollTop = top; pg.querySelector('.ln.sel')?.scrollIntoView({ block: 'nearest' }); }
    if (f) [...pg.querySelectorAll('[data-a]')].find(b => b.dataset.a === f.a)?.classList.add('f'); }
  // a value moved: the number in the code, the price, nothing else is redrawn (the slider under your thumb must not be replaced)
  function slide(i, v) { const k = knobs(lines[sel])[i]; if (!k || k.by) return; v = Math.max(k.lo, Math.min(k.hi, Math.round(v / k.step) * k.step)); lines[sel] = k.put(v); commit(); pg.querySelector('.ln.sel span').innerHTML = paint(lines[sel]); const r = pg.querySelectorAll('.v')[i]; r.querySelector('i').textContent = nice(v); r.querySelector('input').value = v; r.querySelector('b').style.opacity = 1; pg.querySelector('.cost').innerHTML = costs(); }

  const DO = {
    close: () => B.close(), spell: i => { magic.pick(+i); mode = 'code'; sel = 0; load(); }, line: i => { sel = +i; }, less: i => slide(+i, knobs(lines[sel])[i].v - knobs(lines[sel])[i].step), more: i => slide(+i, knobs(lines[sel])[i].v + knobs(lines[sel])[i].step),
    add(a) { if (a === 'on hit') { const w = (lines[sel] || '').trim().match(/^[a-z]+/i)?.[0]; if (!WORDS[w]?.hits) { if (WORDS[w] || (lines[sel] || '').trim()) DO.add('yari'); else lines[sel] = ADD.yari[0]; } else if (/^\s*on\b/.test(lines[sel + 1] || '')) { sel++; return; } }   // (only a thing that flies can land)
      const l = lines[sel] ?? '', empty = !l.trim(), opens = /:\s*(#.*)?$/.test(l), pad = ' '.repeat(depth(l) + (opens && a !== 'on hit' ? 2 : 0)), rows = ADD[a].map(r => pad + r); if (lines.length + rows.length > LIMIT.lines) { hud?.feed?.('THE PAGE IS FULL'); return; }
      const at = empty ? sel : opens || a === 'on hit' ? sel + 1 : own(sel); lines.splice(at, empty ? 1 : 0, ...rows); sel = at; commit(); sound('cast'); },
    del() { if (!lines.length) return; let a = sel, b = own(sel); const d = depth(lines[a]); if (a > 0 && depth(lines[a - 1]) < d && !(lines[b] && depth(lines[b]) >= d)) { a--; b = Math.max(b, own(a, !/^\s*(on\b|else\b)/.test(lines[a]))); }   // (a line that opens a block goes with its last line)
      lines.splice(a, b - a); if (!lines.length) lines = ['']; sel = Math.max(0, Math.min(a, lines.length - 1)); commit(); },
    ideas: () => { mode = mode === 'ideas' ? 'code' : 'ideas'; }, idea: i => { lines = IDEAS[i][2].split('\n'); sel = 0; mode = 'code'; commit(); sound('cast'); }, reset: () => { lines = SPELLS[magic.spell.id].code.split('\n'); sel = 0; mode = 'code'; commit(); },
    type: () => { mode = mode === 'type' ? 'code' : 'type'; if (mode === 'code') sel = Math.min(sel, Math.max(0, lines.length - 1)); }, try: () => B.try() };
  function act(a) { const [n, x] = a.split(/:(.*)/); DO[n]?.(x); if (B.open && !B.trying && n !== 'less' && n !== 'more') draw(true); if (n === 'type' && mode === 'type') pg.querySelector('textarea').focus(); }
  pg.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { pg.querySelector('.f')?.classList.remove('f'); act(b.dataset.a); } });
  pg.addEventListener('input', e => { if (e.target.dataset.k !== undefined) slide(+e.target.dataset.k, +e.target.value); else if (e.target.tagName === 'TEXTAREA') { lines = e.target.value.replace(/\t/g, '  ').split('\n'); commit(); pg.querySelector('.cost').innerHTML = costs(); const er = pg.querySelector('.er'), bad = magic.spell.error, t = bad ? `LINE ${bad.line + 1}: ${bad.message}` : ''; if (er) er.textContent = t; else if (t) { const d = document.createElement('div'); d.className = 'er'; d.textContent = t; pg.insertBefore(d, pg.querySelector('.ft')); } } });

  // ---- arrows and D-pad: the nearest button that way; A / Enter presses it
  function step(dx, dy) { const all = [...pg.querySelectorAll('[data-a]')].filter(b => b.offsetParent), cur = pg.querySelector('.f') || pg.querySelector('.ln.sel') || all[0]; if (!cur) return; const c = cur.getBoundingClientRect(), cx = (c.left + c.right) / 2, cy = (c.top + c.bottom) / 2; let best = null, bd = 1e9;
    for (const b of all) { if (b === cur) continue; const r = b.getBoundingClientRect(), x = Math.max(r.left, Math.min(cx, r.right)) - cx, y = Math.max(r.top, Math.min(cy, r.bottom)) - cy, X = (r.left + r.right) / 2 - cx, Y = (r.top + r.bottom) / 2 - cy, on = dx ? X * dx : Y * dy, off = dx ? Math.abs(y) : Math.abs(x); if (on < 4 || (dx && off > c.height)) continue; const d = on + off * 2.5; if (d < bd) { bd = d; best = b; } }
    if (best) { cur.classList.remove('f'); if (best.dataset.a.startsWith('line:')) { sel = +best.dataset.a.slice(5); draw(); best = pg.querySelector('.ln.sel'); } best.classList.add('f'); best.scrollIntoView({ block: 'nearest' }); } }
  const press = () => act((pg.querySelector('.f') || pg.querySelector('.go')).dataset.a);
  addEventListener('keydown', e => { if (!B.open) return; const typing = e.target.tagName === 'TEXTAREA'; if (typing && e.code !== 'Escape' && !((e.ctrlKey || e.metaKey) && e.code === 'Enter')) { if (e.code === 'Tab') { e.preventDefault(); e.target.setRangeText('  ', e.target.selectionStart, e.target.selectionEnd, 'end'); e.target.dispatchEvent(new Event('input', { bubbles: true })); } e.stopPropagation(); return; }
    e.stopPropagation(); if (B.trying) return; const k = { ArrowUp: () => step(0, -1), ArrowDown: () => step(0, 1), ArrowLeft: () => step(-1, 0), ArrowRight: () => step(1, 0), Enter: () => typing ? act('try') : press(), Space: press, Escape: () => typing ? act('type') : B.close(), KeyB: () => B.close(), KeyT: () => act('try'), Delete: () => act('del'), Backspace: () => act('del') }[e.code]; if (k) { e.preventDefault(); k(); } }, true);
  addEventListener('keydown', e => { if (e.code === 'KeyB' && !e.repeat && !B.open) B.want = true; });
  function pad(dt) { quiet -= dt; const g = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!g) return; const hit = (i, rep) => { const p = !!g.buttons[i]?.pressed, w = padWas[i]; padWas[i] = p; if (p && (!w || (rep && quiet <= 0))) { quiet = w ? .1 : .35; return true; } return false; };
    if (hit(12, 1)) step(0, -1); if (hit(13, 1)) step(0, 1); if (hit(14, 1)) step(-1, 0); if (hit(15, 1)) step(1, 0); if (hit(0, 1)) press(); if (hit(3)) act('try'); if (hit(2)) act('del'); if (hit(4)) act('spell:' + (magic.i + magic.spells.length - 1) % magic.spells.length); if (hit(5)) act('spell:' + (magic.i + 1) % magic.spells.length); if (hit(1)) B.close(); }

  // said once, after his third spell: there is a book
  magic.onCast = () => { try { if (localStorage.vz_book || ++casts < 3) return; localStorage.vz_book = '1'; hud?.feed?.(input.touch ? 'HOLD NEXT: CHANGE YOUR SPELLS' : input.device === 'pad' ? 'D-PAD UP: CHANGE YOUR SPELLS' : 'B: CHANGE YOUR SPELLS', true); } catch (e) {} };

  const B = { open: false, trying: false, want: false, practice, get lines() { return lines; }, get sel() { return sel; }, act, did,
    show() { if (B.open || player.vitals?.down) return; B.open = true; mode = 'code'; sel = 0; load(); el.classList.add('on'); did.className = 'did'; wasFree = input.free; input.free = true; document.exitPointerLock?.(); input.showGate?.(); for (let i = 0; i < 16; i++) padWas[i] = true; draw(); },
    close() { if (!B.open || B.trying) return; if (magic.spell.error) load(); B.open = false; el.classList.remove('on'); input.free = wasFree; if (!input.touch && !input.pad && !wasFree) input.lock?.(); hud?.spell?.(magic.spell); },
    // the page slides away, the fight stands still, the spell goes off on the practice figures, and the page comes back with what it did. Costs nothing
    try() { if (B.trying || !magic.spell.steps?.length || magic.spell.error) { if (magic.spell.error || !magic.spell.steps?.length) sound('dry'); return; } B.trying = true; tryT = 0; keepE = player.rushE ?? 1; player.rushE = 1; pays = 0; magic.clear(); practice.begin(); el.classList.add('try'); did.className = 'did'; },
    // called every frame by explore.js. True while the game behind should stand still
    update(dt) { if (input.bookTap || B.want) { input.bookTap = false; B.want = false; if (!B.open) B.show(); } if (!B.open) return false; if (!B.trying) { pad(dt); return true; }
      const was = tryT; tryT += dt; if (was < .35 && tryT >= .35) { magic.gap = 0; magic.wind = null; player.rushE = 1; magic.cast(); }
      player.rushIdle = 0;   // (the bar doesn't refill while it is being measured)
      if (tryT > 1.1 && !magic.running && !magic.wind && !magic.fx.busy || tryT > 9) { pays = Math.round((1 - player.rushE) * 100); magic.clear(); const r = practice.end(); player.rushE = keepE; B.trying = false; B.last = { ...r, paid: pays }; el.classList.remove('try'); did.innerHTML = `${r.damage} DAMAGE<small>${r.hits} HIT · ${pays} SIGNAL${pays > 97 ? ' · IT RAN OUT' : ''}</small>`; did.className = 'did on'; draw(); }
      return false; } };
  return B;
}
