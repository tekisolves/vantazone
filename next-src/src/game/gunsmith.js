// THE GUNSMITH (0.72): your loadout, the way Call of Duty's Gunsmith works: pick a gun, and for each place on it (sight, muzzle, grip, cell,
// stock) pick a part. Every part gives something and takes something; the bars show both before you choose (gold = better, ember = worse).
// Open it with L, from OPTIONS (the GUNSMITH button), or the gun picture on a phone. The fight holds still while it is open. The gun in his
// hands changes as you choose, and the choice is remembered on this device (game/arsenal.js).
import { WEAPONS, PARTS, SLOTS, stats, bars } from './arsenal.js';
import { INK, TYPE, slash, vt } from '../style/identity.js';

const CSS = `
#smith{position:fixed;inset:0;z-index:26;display:none;align-items:center;justify-content:center;background:rgba(11,10,16,.66);color:${INK.bone};font:600 14px/1.2 ${TYPE.display};letter-spacing:.08em;touch-action:auto}#smith.on{display:flex}
#smith .p{background:${INK.vanta};width:min(760px,94vw);max-height:92vh;overflow:auto;padding:18px 24px 20px;box-sizing:border-box;border-left:4px solid ${INK.halo}}
#smith h2{margin:0;font:800 24px/1 ${TYPE.display};letter-spacing:.1em;display:flex;align-items:baseline;gap:12px}#smith h2 .vt{color:${INK.ash};font-size:15px}
#smith .tabs{display:flex;gap:8px;margin:14px 0 6px}#smith .tab{all:unset;cursor:pointer;padding:10px 18px;min-height:28px;clip-path:${slash(8)};background:rgba(237,231,220,.1);font-weight:800;letter-spacing:.12em}
#smith .tab.on{background:${INK.halo};color:${INK.vanta}}#smith .kind{color:${INK.ash};font-size:12px;margin:2px 0 10px}#smith .about{font:500 13px/1.35 ${TYPE.display};opacity:.85;margin-bottom:10px;letter-spacing:.04em}
#smith .g{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:18px}@media (max-width:640px){#smith .g{grid-template-columns:1fr}}
#smith .slot{padding:8px 0;border-bottom:1px solid ${INK.line}}#smith .slot > b{display:block;font-size:11px;color:${INK.ash};letter-spacing:.2em;margin-bottom:6px}
#smith .ch{display:flex;flex-wrap:wrap;gap:6px}#smith .c{all:unset;cursor:pointer;padding:9px 12px;min-height:26px;font-size:13px;font-weight:700;background:rgba(237,231,220,.08);clip-path:${slash(6)}}
#smith .c.on{background:${INK.bone};color:${INK.vanta}}#smith .c:hover,#smith .c:focus-visible{outline:2px solid ${INK.halo}}
#smith .say{margin-top:6px;font:500 12px/1.3 ${TYPE.display};color:${INK.ash};letter-spacing:.04em;min-height:15px}
#smith .bar{display:grid;grid-template-columns:86px 1fr 34px;gap:8px;align-items:center;margin:7px 0;font-size:12px;letter-spacing:.14em}
#smith .bar .t{height:9px;background:rgba(237,231,220,.12);position:relative;transform:skewX(-18deg);overflow:hidden}#smith .bar i,#smith .bar u{position:absolute;top:0;bottom:0;left:0}
#smith .bar i{background:${INK.bone}}#smith .bar u.up{background:${INK.halo}}#smith .bar u.dn{background:${INK.ember}}#smith .bar span{text-align:right;font-family:${TYPE.mono};font-size:11px;opacity:.8}
#smith .num{display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;margin-top:12px;font:500 12px ${TYPE.mono};letter-spacing:0;color:${INK.ash}}#smith .num b{color:${INK.bone};font-weight:700}
#smith .go{all:unset;cursor:pointer;margin-top:16px;background:${INK.bone};color:${INK.vanta};padding:12px 28px;clip-path:${slash(8)};font-weight:800;letter-spacing:.2em}#smith .use{margin-left:10px;background:${INK.halo}}
#smith .keys{margin-top:10px;font:500 11px ${TYPE.mono};color:${INK.ash};letter-spacing:0}`;

export function makeGunsmith({ arms, combat, input, player, sound = () => {} }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'smith'; document.body.appendChild(el);
  let gun = arms.cur, hover = null;
  const pct = v => Math.round(v * 100);
  function draw() { const sc = el.querySelector('.p')?.scrollTop || 0; draw0(); const p = el.querySelector('.p'); if (p) p.scrollTop = sc; }   // (redrawn on every choice: keep the page where it was)
  function draw0() {
    const W = WEAPONS[gun], mine = arms.partsOf(gun), now = stats(gun, mine), b0 = bars(now);
    const peek = hover ? bars(stats(gun, { ...mine, [PARTS[hover].slot]: hover })) : null;
    el.innerHTML = `<div class="p" role="dialog" aria-label="Gunsmith"><h2>GUNSMITH ${vt('yari dasu')}</h2>
      <div class="tabs">${Object.keys(WEAPONS).map(id => `<button class="tab ${id === gun ? 'on' : ''}" data-gun="${id}">${WEAPONS[id].name}</button>`).join('')}</div>
      <div class="kind">${W.kind}${arms.cur === gun ? ' · IN YOUR HANDS' : ''}</div><div class="about">${W.about}</div>
      <div class="g"><div>${Object.entries(W.slots).map(([s, list]) => `<div class="slot"><b>${SLOTS[s]}</b><div class="ch">${list.map(p => `<button class="c ${mine[s] === p ? 'on' : ''}" data-part="${p}">${PARTS[p].name}</button>`).join('')}</div>
        <div class="say">${PARTS[hover && PARTS[hover].slot === s ? hover : mine[s]].say}</div></div>`).join('')}</div>
      <div>${Object.entries(b0).map(([k, v]) => { const p = peek ? peek[k] : v, d = p - v; return `<div class="bar">${k}<div class="t"><i style="width:${pct(Math.min(v, p))}%"></i>${Math.abs(d) > .005 ? `<u class="${d > 0 ? 'up' : 'dn'}" style="left:${pct(Math.min(v, p))}%;width:${pct(Math.abs(d))}%"></u>` : ''}</div><span>${pct(p)}</span></div>`; }).join('')}
        <div class="num"><span>DAMAGE <b>${now.dmg}</b></span><span>SHOTS <b>${now.mag}</b></span><span>PER MIN <b>${Math.round(60 / now.rate)}</b></span><span>RELOAD <b>${now.reload[0].toFixed(2)} s</b></span><span>RANGE <b>${Math.round(now.range[1])} m</b></span><span>TO THE EYE <b>${(now.ads * 3).toFixed(2)} s</b></span></div></div></div>
      <button class="go">DONE</button>${arms.cur !== gun ? '<button class="go use">TAKE IT</button>' : ''}
      <div class="keys">${input.touch ? 'TAP A PART TO PUT IT ON' : 'HOVER A PART TO COMPARE · CLICK TO PUT IT ON · L OR ESC TO CLOSE'}</div></div>`;
  }
  el.addEventListener('click', e => { const t = e.target.closest('button');
    if (!t) { if (e.target === el) S.toggle(false); return; }
    if (t.dataset.gun) { gun = t.dataset.gun; hover = null; sound('swap'); }
    else if (t.dataset.part) { const p = t.dataset.part; arms.set(gun, PARTS[p].slot, p); hover = null; sound('cellin'); }
    else if (t.classList.contains('use')) { if (arms.cur !== gun) player.swapGun?.(); S.toggle(false); return; }
    else if (t.classList.contains('go')) { S.toggle(false); return; }
    draw(); });
  el.addEventListener('pointerover', e => { const t = e.target.closest('[data-part]'); if (e.pointerType !== 'mouse') return; const h = t ? t.dataset.part : null; if (h !== hover) { hover = h; draw(); } });
  addEventListener('keydown', e => { if (e.code === 'KeyL' && !e.repeat) S.toggle(); else if (e.code === 'Escape' && S.open) S.toggle(false); });
  // a controller: LB / RB the gun, D-pad up / down the place, left / right the part, B or START to close
  let row = 0, pad = {}; const PADKEYS = { 4: 'lb', 5: 'rb', 12: 'up', 13: 'dn', 14: 'l', 15: 'r', 1: 'b', 9: 'st' };
  function padLoop() { if (!S.open) return; requestAnimationFrame(padLoop); const g = [...(navigator.getGamepads?.() || [])].find(x => x); if (!g) return;
    const hit = {}; for (const i in PADKEYS) { const p = !!g.buttons[i]?.pressed; if (p && !pad[i]) hit[PADKEYS[i]] = 1; pad[i] = p; }
    const ids = Object.keys(WEAPONS), slots = Object.keys(WEAPONS[gun].slots);
    if (hit.lb || hit.rb) { gun = ids[(ids.indexOf(gun) + (hit.rb ? 1 : ids.length - 1)) % ids.length]; row = 0; sound('swap'); }
    if (hit.up) row = (row + slots.length - 1) % slots.length; if (hit.dn) row = (row + 1) % slots.length;
    if (hit.l || hit.r) { const s = slots[Math.min(row, slots.length - 1)], list = WEAPONS[gun].slots[s], i = list.indexOf(arms.partsOf(gun)[s]); arms.set(gun, s, list[(i + (hit.r ? 1 : list.length - 1)) % list.length]); sound('cellin'); }
    if (hit.b || hit.st) { S.toggle(false); return; }
    if (Object.keys(hit).length) { hover = null; draw(); const r = el.querySelectorAll('.slot')[row]; r?.scrollIntoView?.({ block: 'nearest' }); el.querySelectorAll('.slot').forEach((x, i) => x.style.outline = i === row ? '2px solid ' + INK.halo : ''); } }
  const S = { get open() { return el.classList.contains('on'); },
    toggle(on) { on = on ?? !S.open; if (on) { gun = arms.cur; hover = null; row = 0; pad = { 9: true, 1: true }; draw(); document.exitPointerLock?.(); requestAnimationFrame(padLoop); } el.classList.toggle('on', on); if (!on && !input.touch) input.lock?.(); } };
  return S;
}
