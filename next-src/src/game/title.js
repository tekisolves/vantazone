// TITLE (0.45): the first thing you see is the island itself, turning slowly behind the name. PLAY goes in; NEW GAME
// forgets the freed Signals. (Automated tests skip it.) While it is up, or the options or the click-to-play screen are,
// the fight holds its breath: see `paused` in explore/explore.js.
import { INK, TYPE } from '../style/identity.js';

export function makeTitle(input, audio) {
  const skip = navigator.webdriver || new URLSearchParams(location.search).has('notitle');
  let open = !skip;
  const css = document.createElement('style'); css.textContent = `
  #vztitle{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;justify-content:center;padding:0 7vw;background:linear-gradient(90deg,rgba(11,10,16,.9),rgba(11,10,16,.55) 38%,rgba(11,10,16,0) 70%);color:${INK.bone};font-family:${TYPE.display};transition:opacity .5s}
  #vztitle.off{opacity:0;pointer-events:none}
  #vztitle h1{margin:0;font:800 clamp(44px,9vw,104px)/.95 ${TYPE.display};letter-spacing:.14em}
  #vztitle h1 i{display:block;width:clamp(120px,22vw,300px);height:6px;background:${INK.ember};transform:skewX(-45deg);margin-top:12px}
  #vztitle p{max-width:30em;font:500 12px/1.9 ${TYPE.mono};letter-spacing:.14em;color:${INK.bone};opacity:.8;margin:18px 0 26px}
  #vztitle button{align-self:flex-start;margin:0 0 10px;min-width:220px;padding:13px 26px;border:0;transform:skewX(-12deg);font:800 18px ${TYPE.display};letter-spacing:.24em;cursor:pointer;text-align:left;background:${INK.signal};color:${INK.vanta}}
  #vztitle button.q{background:transparent;color:${INK.bone};border:1px solid ${INK.line};font-size:13px}
  #vztitle small{font:500 10px ${TYPE.mono};letter-spacing:.2em;opacity:.55;margin-top:14px}
  @media (max-height:430px){#vztitle p{margin:8px 0 12px;line-height:1.5}#vztitle button{padding:8px 20px;margin-bottom:6px}#vztitle small{margin-top:4px}}`;
  css.textContent += 'body.vzt>*:not(#vztitle):not(canvas):not(script):not(#load){visibility:hidden!important}';
  document.head.appendChild(css); if (!skip) document.body.classList.add('vzt');
  const d = document.createElement('div'); d.id = 'vztitle'; if (skip) d.className = 'off';
  let saved = false; try { saved = !!(localStorage.vznNextEx && JSON.parse(localStorage.vznNextEx).b.length); } catch (e) { }
  d.innerHTML = `<h1>VANTA<br>ZONE<i></i></h1><p>THE DARK WATCH GUARDS THE ISLAND'S SIGNALS, AND THE HOLLOW CHOIR WANTS THEM SUNG OPEN. FREE FOUR, AND THE WARDEN WILL COME FOR YOU IN THE TWISTED GROVE.</p>
    <button class="go">${saved ? 'CONTINUE' : 'PLAY'}</button>${saved ? '<button class="q new">NEW GAME</button>' : ''}<small>SOUND ON IS BEST · N MUTES · O OPTIONS AND CONTROLS</small>`;
  document.body.appendChild(d);
  const close = () => { open = false; d.className = 'off'; document.body.classList.remove('vzt'); if (!input.touch) input.lock?.(); input.showGate?.(); };
  d.querySelector('.go').addEventListener('click', close);
  d.querySelector('.new')?.addEventListener('click', () => { try { delete localStorage.vznNextEx; delete localStorage.vznNextWarden; } catch (e) { } location.reload(); });
  if (!skip) { document.exitPointerLock?.(); }
  addEventListener('keydown', e => { if (open && (e.code === 'Enter' || e.code === 'Space')) close(); });
  return { get open() { return open; }, close,
    // a controller's A button starts too
    poll() { if (open && navigator.getGamepads && [...navigator.getGamepads()].some(g => g?.buttons[0]?.pressed)) close(); } };
}
