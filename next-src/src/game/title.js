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
  #vzstory{position:fixed;inset:0;z-index:31;display:none;flex-direction:column;justify-content:center;padding:0 9vw;background:${INK.vanta};color:${INK.bone};cursor:pointer}
  #vzstory p{font:600 clamp(15px,2.6vw,24px) ${TYPE.display};letter-spacing:.08em;line-height:1.55;max-width:760px;margin:0;opacity:0;transition:opacity .6s}
  #vzstory p.on{opacity:1}#vzstory b{color:${INK.signal};font-weight:800}#vzstory em{color:${INK.ember};font-style:normal}#vzstory u{color:#9b6bff;text-decoration:none}
  #vzstory .skip{position:absolute;top:18px;right:22px;padding:10px 18px;background:transparent;color:${INK.bone};border:1px solid ${INK.line};font:700 12px ${TYPE.display};letter-spacing:.2em;cursor:pointer}
  #vzstory small{position:absolute;bottom:22px;right:28px;font:500 10px ${TYPE.mono};letter-spacing:.2em;opacity:.5}
  @media (max-height:430px){#vztitle p{margin:8px 0 12px;line-height:1.5}#vztitle button{padding:8px 20px;margin-bottom:6px}#vztitle small{margin-top:4px}}`;
  css.textContent += 'body.vzt>*:not(#vztitle):not(#vzstory):not(canvas):not(script):not(#load){visibility:hidden!important}';
  document.head.appendChild(css); if (!skip) document.body.classList.add('vzt');
  const d = document.createElement('div'); d.id = 'vztitle'; if (skip) d.className = 'off';
  let saved = false; try { saved = !!(localStorage.vznNextEx && JSON.parse(localStorage.vznNextEx).b.length); } catch (e) { }
  d.innerHTML = `<h1>VANTA<br>ZONE<i></i></h1><p>THE DARK WATCH GUARDS THE ISLAND'S SIGNALS, AND THE HOLLOW CHOIR WANTS THEM SUNG OPEN. FREE FOUR, AND THE WARDEN WILL COME FOR YOU IN THE TWISTED GROVE.</p>
    <button class="go">${saved ? 'CONTINUE' : 'PLAY'}</button>${saved ? '<button class="q new">NEW GAME</button>' : ''}<small>SOUND ON IS BEST · N MUTES · O OPTIONS AND CONTROLS</small>`;
  document.body.appendChild(d);
  // 0.76 THE STORY, told once at the start of a new game: four short cards, tap (or any key) for the next, SKIP is always there
  const STORY = [
    'Under the island there is a dark that listens. The people here call it the <b>VANTA</b>.',
    'Nine <b>SIGNALS</b> keep it asleep. <em>THE DARK WATCH</em> guards them, the Warden and his men, and they have forgotten why. They only know that no one else may touch them.',
    '<u>THE HOLLOW CHOIR</u> were the Watch\'s own voices once. Now they believe the dark is a people locked away, and they mean to sing every Signal open. Their leader, <u>THE FIRST VOICE</u>, waits for the last one.',
    'The Signals have started answering to someone new. <b>You.</b> Take them from the Watch. Hold them against the Choir. Then decide what the dark is owed.'];
  let seen = false; try { seen = !!localStorage.vznStory; } catch (e) { }
  function story(done) { const s = document.createElement('div'); s.id = 'vzstory'; s.innerHTML = '<p></p><small>TAP FOR NEXT</small><button class="skip">SKIP</button>'; document.body.appendChild(s); s.style.display = 'flex';
    const p = s.querySelector('p'); let i = -1, busy = false;
    const end = () => { removeEventListener('keydown', key); s.remove(); try { localStorage.vznStory = '1'; } catch (e) { } done(); };
    const next = () => { if (busy) return; if (++i >= STORY.length) return end(); busy = true; p.classList.remove('on'); setTimeout(() => { p.innerHTML = STORY[i]; p.classList.add('on'); busy = false; }, i ? 450 : 50); };
    const key = e => { if (e.code === 'Escape') end(); else next(); }; addEventListener('keydown', key); s.addEventListener('click', next); s.querySelector('.skip').addEventListener('click', e => { e.stopPropagation(); end(); }); next(); }
  const close0 = () => { open = false; d.className = 'off'; document.body.classList.remove('vzt'); if (!input.touch) input.lock?.(); input.showGate?.(); };
  let telling = false; const close = () => { if (telling) return; if (seen || skip) return close0(); seen = telling = true; d.className = 'off'; story(() => { telling = false; close0(); }); };
  d.querySelector('.go').addEventListener('click', close);
  d.querySelector('.new')?.addEventListener('click', () => { try { delete localStorage.vznNextEx; delete localStorage.vznNextWarden; delete localStorage.vznChoir; delete localStorage.vznVoice; delete localStorage.vznStory; } catch (e) { } location.reload(); });
  if (!skip) { document.exitPointerLock?.(); }
  addEventListener('keydown', e => { if (open && (e.code === 'Enter' || e.code === 'Space')) close(); });
  return { get open() { return open; }, close,
    // a controller's A button starts too
    poll() { if (open && navigator.getGamepads && [...navigator.getGamepads()].some(g => g?.buttons[0]?.pressed)) close(); } };
}
