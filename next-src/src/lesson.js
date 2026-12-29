// THE FIRST TWO MINUTES (0.122, next/?street&walk&lesson): six things, learned by doing them. Nothing is locked, nothing stops you, and each one is ticked the moment your own hands do it.
//   STEPS   say = what to do, why = the smallest useful hint, key = its button per device [keyboard, controller, touch], done(P, m) = has he done it. Add one = one more entry
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { INK, TYPE } from './style/identity.js';

const STEPS = [
  { say: 'Look around', why: 'Up as well. The street goes a long way up.', key: ['Mouse', 'Right stick', 'Right thumb'], done: (P, m) => m.turned > 1.6 },
  { say: 'Walk down the street', why: 'He gets there faster if you push a little further.', key: ['W A S D', 'Left stick', 'Left thumb'], done: (P, m) => m.walked > 9 },
  { say: 'Run', why: 'Hold it and let the scarf do the rest.', key: ['Shift', 'Press the left stick', 'Push past the ring'], done: (P, m) => m.fast > .9 },
  { say: 'Jump', why: 'Again in the air, and he glides.', key: ['Space', 'A', 'Jump'], done: (P, m) => m.air > .3 },
  { say: 'Run along a wall', why: 'Run beside a house, close, and jump. Pale scuffs show where others have.', key: ['Space beside a wall', 'A beside a wall', 'Jump beside a wall'], done: (P, m) => m.held > .35 },
  { say: 'Bring one of these down', why: 'Beams, ropes and lantern lines all hold his weight.', mark: true, key: ['', '', ''], done: (P, m, S) => S.found > 0 },
];
export function lesson(scene, { P, S, input, sparks, engine }) {
  const css = document.createElement('style'); css.textContent = `#les{position:fixed;left:50%;bottom:max(7vh,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:32;width:min(88vw,430px);color:${INK.bone};font:600 15px/1.35 ${TYPE.display};text-align:center;pointer-events:none;text-shadow:0 1px 8px rgba(11,10,16,.95)}
    #les::before{content:'';position:absolute;inset:-26px -90px -22px;z-index:-1;background:radial-gradient(closest-side,rgba(11,10,16,.72),rgba(11,10,16,0))}
    #les b{display:block;font-size:26px;line-height:1.1;font-weight:800}#les kbd{display:inline-block;margin:7px 0 4px;padding:3px 13px;background:${INK.bone};color:${INK.vanta};font:800 15px ${TYPE.display};text-shadow:none;transform:skewX(-10deg)}#les kbd:empty{display:none}#les p{margin:2px 0 0}
    #les .n{display:flex;justify-content:center;gap:5px;margin-bottom:9px}#les .n i{width:26px;height:4px;background:rgba(237,231,220,.35);transform:skewX(-30deg);transition:background .3s}#les .n i.on{background:#b3243b}
    #les.tick b{color:#6fd0ff}#les .a{display:flex;justify-content:center;gap:10px;margin-top:12px;pointer-events:auto}#les button{min-height:46px;padding:0 18px;border:0;background:#b3243b;color:${INK.bone};font:800 16px ${TYPE.display};cursor:pointer;transform:skewX(-8deg)}#les button.q{background:rgba(11,10,16,.7)}#les button:focus-visible{outline:3px solid #39b8ff}
    #lesm{position:fixed;left:0;top:0;z-index:31;color:${INK.bone};font:500 12px ${TYPE.mono};text-align:center;pointer-events:none;text-shadow:0 1px 5px #000;display:none}#lesm::before{content:'';display:block;width:15px;height:15px;margin:0 auto 4px;border:3px solid #39b8ff;transform:rotate(45deg)}
    @media(max-height:480px){#les{bottom:auto;top:max(8px,env(safe-area-inset-top));font-size:13px}#les b{font-size:20px}#les kbd{margin:4px 0 2px;font-size:13px}#les .n{margin-bottom:5px}}.st-walk #st,#stN{display:none!important}`; document.head.append(css);
  const el = document.createElement('div'), mk = document.createElement('div'); el.id = 'les'; el.setAttribute('role', 'status'); mk.id = 'lesm'; document.body.append(el, mk);
  const m = { turned: 0, walked: 0, fast: 0, air: 0, held: 0 }; let n = 0, yaw = P.yaw, pitch = P.pitch, last = P.pos.clone(), rest = 0, dev = '', over = false;
  const kind = () => input.touch ? 2 : input.device === 'pad' ? 1 : 0;
  function draw() { const s = STEPS[n]; dev = kind(); el.className = ''; el.innerHTML = `<div class="n" aria-label="${n} of ${STEPS.length} done">${STEPS.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>${s ? `<b>${s.say}</b><kbd>${s.key[dev]}</kbd><p>${s.why}</p>` : `<b>That's all of it</b><p>Four more are hidden up there. The island is bigger.</p><div class="a"><button data-m>To the menu</button><button class="q" data-k>Keep climbing</button></div>`}`; }
  el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('click', e => { if (e.target.hasAttribute('data-m')) location.href = '../'; else if (e.target.hasAttribute('data-k')) el.remove(); });
  draw();
  scene.onBeforeRenderObservable.add(() => { if (over) return; const dt = Math.min(.05, engine.getDeltaTime() / 1000), s = STEPS[n], d = Math.hypot(P.pos.x - last.x, P.pos.z - last.z), v = d / Math.max(dt, .001);
    if (n === 0) { const a = Math.atan2(Math.sin(P.yaw - yaw), Math.cos(P.yaw - yaw)); m.turned += Math.abs(a) + Math.abs(P.pitch - pitch); } yaw = P.yaw; pitch = P.pitch; last.copyFrom(P.pos);
    if (n >= 1 && d < 2) m.walked += d; if (n >= 2) m.fast = v > 5.5 && input.sprint ? m.fast + dt : Math.max(0, m.fast - dt * .5); if (n >= 3) m.air = !P.ground || /^(glide|fly)$/.test(P.mode) ? m.air + dt : 0; if (n >= 4) m.held += /^(wall|swing|line|climb)$/.test(P.mode) ? dt : 0;
    if (rest > 0) { if ((rest -= dt) <= 0) { n++; draw(); if (n === STEPS.length) { over = true; mk.style.display = 'none'; try { const p = JSON.parse(localStorage.vz_people || 'null'); if (p?.all?.[p.cur]?.me) { p.all[p.cur].me.setup = true; localStorage.vz_people = JSON.stringify(p); } } catch (e) {} document.exitPointerLock?.(); } } return; }
    if (kind() !== dev) draw(); if (s.done(P, m, S)) { rest = .9; el.className = 'tick'; el.querySelector('.n').children[n].className = 'on'; return; }
    // the nearest hidden thing, wherever you are looking
    mk.style.display = s.mark ? 'block' : 'none'; if (s.mark) { let best = null, bd = 1e9; for (const q of sparks) if (!q.got) { const r = Vector3.Distance(q.m.position, P.pos); if (r < bd) { bd = r; best = q; } } if (best) { const c = scene.activeCamera, w = innerWidth, h = innerHeight, o = Vector3.Project(best.m.position, Matrix.IdentityReadOnly, scene.getTransformMatrix(), c.viewport.toGlobal(w, h)), behind = Vector3.Dot(best.m.position.subtract(c.globalPosition), c.getDirection(Vector3.Forward())) < 0; let x = behind ? w - o.x : o.x, y = behind ? h - 40 : o.y; x = Math.max(34, Math.min(w - 34, x)); y = Math.max(40, Math.min(h - 60, y)); mk.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; const t = Math.round(bd) + ' m'; if (mk.textContent !== t) mk.textContent = t; } } });
  scene.lesson = { get n() { return n; }, m, STEPS };
}
