import { PREFS } from '../prefs.js';
// INPUT: one set of numbers for every device, read by the player each frame.
//   move (x right, y forward, -1..1), look (dx, dy in radians this frame), fire / jump / sprint (held).
// Keyboard + mouse (pointer lock), touch (the original game's controls: see TOUCH below),
// and gamepads (Xbox / PlayStation: left stick move, right stick look, RT fire, A / Cross jump, L3 sprint).
// 0.23 AIM (aim down sights), the industry-standard binding on each device: RIGHT MOUSE held (Call of Duty, Fortnite,
// Apex default 'hold'), LT / L2 held on a controller, and an AIM toggle button on touch (CoD Mobile / PUBG Mobile style:
// tap to scope in, tap again to come out). Aiming cancels the sprint, like every modern shooter.
export function makeInput(canvas, hud) {
  const I = { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, fire: false, jump: false, sprint: false, touch: false, crouch: false, roll: false, reload: false, aim: false };
  const tap = {};                                                // one-press actions (roll, reload, crouch toggle) since last frame
  const keys = new Set();
  addEventListener('keydown', e => { if (e.getModifierState) I.capsWalk = e.getModifierState('CapsLock'); if (!e.repeat) { I.device = 'kbm'; if (e.code === 'KeyR') tap.reload = 1; if (e.code === 'KeyE') tap.magic = 1; if (e.code === 'KeyZ') tap.magicNext = 1; if (/^Digit[1-9]$/.test(e.code)) tap.magicPick = +e.code[5]; if (e.code === 'KeyQ') tap.roll = 1; if (e.code === 'KeyC' || e.code === 'ControlLeft') tap.crouch = 1; if (e.code === 'Space') tap.jump = 1; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') tap.sprint = 1; if (e.code === 'KeyF') tap.pulse = 1; if (e.code === 'KeyV') tap.melee = 1; if (e.code === 'KeyH') tap.holster = 1; }
    keys.add(e.code); if (e.code === 'Space') e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code));
  // mouse: click locks the pointer (then mouse = look, button = fire)
  const SENS = .0022;
  // (pointer events, not mouse events: Babylon cancels pointerdown on the canvas, which silently kills 'mousedown'.
  //  That was the 0.3.0 "firing doesn't work" bug.) The first click locks the mouse AND fires, so it never feels dead.
  // A quick click is shorter than one frame, so "is the button down right now" misses it (the 0.3.1 bug):
  // every press also sets I.pending, which stays set until combat has fired that shot.
  // 0.20 MOUSE LOCK, done properly (MDN Pointer Lock API). The look ONLY comes from a locked mouse: the 0.19 fallback
  // read the free cursor, which stops at the screen edge (Khaya: "I can't look 360") and showed the cursor as the aim.
  //  - lock asks for RAW mouse movement (no Windows mouse acceleration), and falls back to a normal lock if refused
  //  - while unlocked (first load, after Esc, alt-tab) a 'CLICK TO PLAY' screen covers the game; the click locks
  //  - the first click only locks: it doesn't also fire a stray shot
  addEventListener('wheel', e => { if (document.pointerLockElement === canvas && Math.abs(e.deltaY) > 3 && performance.now() - (I.wheelAt || 0) > 160) { I.wheelAt = performance.now(); tap.magicNext = e.deltaY > 0 ? 1 : -1; } }, { passive: true });   // 0.66 the wheel turns through his spells
  const lock = () => { if (document.pointerLockElement === canvas || !canvas.requestPointerLock) return;
    try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {} }); }
    catch (e) { try { canvas.requestPointerLock(); } catch (e2) {} } };
  I.lock = lock;
  const gate = document.createElement('div'); gate.id = 'clickplay';
  gate.innerHTML = '<b>CLICK TO PLAY</b><span>Esc frees the mouse \u00b7 O for options and controls</span>';
  gate.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(8,14,20,.45);color:#eaf6f2;font:800 30px/1.2 var(--vz-display);letter-spacing:.1em;cursor:pointer;z-index:20';
  gate.lastChild && (gate.lastChild.style.cssText = 'font:600 14px/1.4 var(--vz-display);letter-spacing:.08em;opacity:.85');
  // 0.34: a finger on this screen = a phone: start the touch controls (before, the screen swallowed every touch, so
  // phones were stuck on it). A mouse click locks; if the browser refuses the lock within 0.8 s we fall back to FREE
  // MOUSE look (the mouse still turns you, the cursor is hidden) instead of leaving you stuck on this screen.
  gate.addEventListener('pointerdown', e => { e.preventDefault();
    if (e.pointerType !== 'mouse') { touchUI(); return; }
    lock(); setTimeout(() => { if (document.pointerLockElement !== canvas) { I.free = true; document.body.classList.add('mfree'); showGate(); I.toast?.('MOUSE LOOK (NO LOCK)'); } }, 800); });
  document.body.appendChild(gate);
  const AUTO = navigator.webdriver;   // (automated tests can't lock the mouse: no gate, clicks fire)
  const showGate = () => { gate.style.display = (AUTO || I.touch || I.free || document.pointerLockElement === canvas || I.pad) ? 'none' : 'flex'; I.locked = document.pointerLockElement === canvas; };
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) { I.free = false; document.body.classList.remove('mfree'); } showGate(); }); document.addEventListener('pointerlockerror', showGate);
  setTimeout(showGate, 0); I.showGate = showGate;
  const toast = document.createElement('div'); toast.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);color:#EDE7DC;font:700 16px var(--vz-display);-webkit-text-stroke:3px #0B0A10;paint-order:stroke fill;letter-spacing:.1em;opacity:0;transition:opacity .3s;pointer-events:none;z-index:21';
  document.body.appendChild(toast); let toastT = 0;
  I.toast = msg => { toast.textContent = msg; toast.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => toast.style.opacity = 0, 1200); };
  // (0.23) mouse BUTTONS come from mousedown / mouseup, which fire for every button even while another is held. Pointer
  // events don't: with right mouse held to aim, a left click sends no second pointerdown, so aim-then-fire never fired.
  canvas.addEventListener('mousedown', e => { if (document.pointerLockElement !== canvas && !I.free) { lock(); if (!AUTO) return; } if (e.button === 0) { I.mfire = true; I.pending = true; } if (e.button === 2) I.maim = true; });
  // 0.46 THE SAME FROM POINTER EVENTS: Babylon cancels pointerdown on the canvas, and a cancelled pointerdown stops the browser
  // sending mousedown / mouseup at all (Pointer Events spec, 'compatibility mouse events'), so on some setups a click never
  // reached the mousedown above (tests/fire.py had failed since 0.44). The buttons are now read from the pointer events
  // themselves: e.buttons is the bitmask of what is held right now (1 left, 2 right), and a second button pressed while one is
  // already down arrives as a pointermove (spec: 'chorded buttons'), which this also reads. Both paths only ever SET the
  // same state, so where mousedown does arrive nothing fires twice (pending is one shot, consumed by the first frame).
  const fromButtons = e => { if (e.pointerType !== 'mouse') return; if (document.pointerLockElement !== canvas && !I.free && !AUTO) return;
    const f = !!(e.buttons & 1), a = !!(e.buttons & 2); if (f && !I.mfire) I.pending = true; I.mfire = f; I.maim = a; };
  canvas.addEventListener('pointerdown', fromButtons); addEventListener('pointerup', fromButtons); addEventListener('pointermove', e => { if (e.button >= 0) fromButtons(e); });
  canvas.addEventListener('contextmenu', e => e.preventDefault());   // (right mouse is AIM: no browser menu)
  addEventListener('mouseup', e => { if (e.button === 0) I.mfire = false; if (e.button === 2) I.maim = false; });
  addEventListener('blur', () => { I.mfire = false; I.maim = false; keys.clear(); });
  // aim: locked mouse only. SENSITIVITY: [ and ] step it down / up (x0.8 / x1.25), remembered on this device.
  let sens = 1; try { sens = +localStorage.getItem('vz_sens') || 1; } catch (e) {}
  I.sens = () => sens;
  addEventListener('keydown', e => { if (e.code !== 'BracketLeft' && e.code !== 'BracketRight') return;
    sens = Math.max(.2, Math.min(5, sens * (e.code === 'BracketRight' ? 1.25 : .8))); try { localStorage.setItem('vz_sens', sens); } catch (err) {}
    I.toast?.('SENSITIVITY ' + sens.toFixed(2)); });
  addEventListener('keydown', e => { if (e.code === 'KeyX' && !e.repeat) tap.shoulder = 1; if (e.code === 'KeyG' && !e.repeat) tap.gun = 1; if (e.code === 'KeyT' && !e.repeat) tap.view = 1; });   // X: swap the camera shoulder
  addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas && !I.free) return;
    I.device = 'kbm'; I.look.dx += e.movementX * SENS * sens; I.look.dy += e.movementY * SENS * sens; });

  // ---- TOUCH (0.34: the controls from the original VANTA ZONE, ported). Pointer events, so it also works with a pen.
  //  LEFT thumb: a floating move stick (it appears where you touch). Push it PAST its ring, roughly forward = sprint;
  //    hold it there for 0.6 s = AUTO-RUN locks (let go and he keeps running; touch the stick again to stop).
  //  RIGHT thumb: swipe anywhere to look. A 2nd finger on the right side = fire, so your look thumb keeps aiming.
  //  Buttons on a thumb arc round FIRE (Apple 44pt / Material 48dp minimum, 8px+ gaps). Drag from FIRE or AIM = look
  //    while you hold them. AIM: quick tap = on/off, hold = only while held. A 2nd FIRE on the left for the other thumb.
  const TS = .0055;                                               // look speed: radians per pixel of swipe
  const joy = { id: null, x: 0, y: 0, run: 0, runT: 0 }, look = { id: null, x: 0, y: 0 };
  let fireId = null, ring, knob, runl;
  // [side, x, y, size]: the button's CENTRE in px from that side's edge and from the bottom, on a 390px-tall screen
  const LAYOUT = { fire: ['r', 72, 72, 96], jump: ['r', 140, 140, 66], crouch: ['r', 194, 38, 62], aim: ['r', 40, 194, 62], reload: ['r', 240, 132, 54],
    roll: ['r', 110, 238, 56], pulse: ['r', 300, 58, 56], melee: ['r', 196, 270, 50], magic: ['r', 252, 200, 58], swap: ['r', 312, 142, 48], fire2: ['l', 72, 205, 64], holster: ['l', 142, 205, 50], view: ['l', 207, 205, 50], gun: ['l', 272, 205, 50] };   // (0.69 a row over the stick: the holster used to climb onto the mini map on short screens)
  const ICON = { fire: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>', fire2: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    gun: '<path d="M3 9h11l1-2h2l1 2h3v3h-9l-1 5H8l1-5H6l-3 2z"/><path d="M8 21l-3-2 3-2M5 19h8"/>',
    view: '<path d="M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/>',
    jump: '<path d="M6 13l6-6 6 6M6 19l6-6 6 6"/>', crouch: '<path d="M6 5l6 6 6-6M5 18h14"/>', reload: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>',
    aim: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1.5"/>', roll: '<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>',
    pulse: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>', melee: '<path d="M5 19L19 5M14 5h5v5"/>', magic: '<path d="M12 3l4 9-4 9-4-9zM3 12h3M18 12h3"/>', swap: '<path d="M5 9h13l-4-4M19 15H6l4 4"/>', holster: '<path d="M9 3h6v6l-3 3-3-3zM6 13v5a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3v-5"/>' };
  const LABEL = { fire: '', fire2: 'FIRE', jump: 'JUMP', crouch: 'CROUCH', reload: 'RELOAD', aim: 'AIM', roll: 'SLIDE', pulse: 'PULSE', melee: 'MELEE', magic: 'MAGIC', swap: 'NEXT', holster: 'HOLSTER', view: 'VIEW', gun: 'GUN' };
  const B = {};
  function placeButtons() {                                       // scale the layout to the screen height (small phones smaller)
    const k = Math.max(.82, Math.min(1.15, innerHeight / 390));
    document.documentElement.style.setProperty('--rb', (LAYOUT.pulse[1] * k + Math.max(48, LAYOUT.pulse[3] * k) / 2 + 12).toFixed(0) + 'px');   // (how far the right thumb's buttons reach: the HUD's health bar stays clear of it)
    for (const id in LAYOUT) { const [sd, x, y, d] = LAYOUT[id], el = B[id], D = Math.max(48, d * k); if (!el) continue;
      el.style.width = el.style.height = D + 'px'; el.style.bottom = `calc(${(y * k - D / 2).toFixed(1)}px + env(safe-area-inset-bottom,0px))`;
      const h = `calc(${(x * k - D / 2).toFixed(1)}px + env(safe-area-inset-${sd === 'r' ? 'right' : 'left'},0px))`;
      if (sd === 'r') { el.style.right = h; el.style.left = 'auto'; } else { el.style.left = h; el.style.right = 'auto'; } }
  }
  // a button: down / up handlers; 'drag' = moving your thumb on it also looks around
  function button(id, down, up, drag) {
    const el = document.createElement('div'); el.className = 'vbtn ' + id; B[id] = el;
    el.innerHTML = '<svg viewBox="0 0 24 24">' + ICON[id] + '</svg>' + (LABEL[id] ? '<i>' + LABEL[id] + '</i>' : '');
    document.body.appendChild(el); let pid = null, lx = 0, ly = 0;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
      pid = e.pointerId; lx = e.clientX; ly = e.clientY; el.classList.add('on'); down && down(); });
    if (drag) el.addEventListener('pointermove', e => { if (e.pointerId !== pid || I.brawl && id === 'fire') return; I.look.dx += (e.clientX - lx) * TS; I.look.dy += (e.clientY - ly) * TS; lx = e.clientX; ly = e.clientY; });
    const off = e => { if (e.pointerId !== pid) return; pid = null; el.classList.remove('on'); up && up(); };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off);
    return el;
  }
  // 0.103 has the thumb that is holding this button slid down it? (22 px; back up 10 and it hasn't) Only a duel listens (game/combat.js)
  function slideDown(el, f) { let id = null, y0 = 0, on = false; const say = v => { if (v !== on) { on = v; el.classList.toggle('low', v); f(v); } };
    el.addEventListener('pointerdown', e => { id = e.pointerId; y0 = e.clientY; on = false; el.classList.remove('low'); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientY - y0; if (d > 22) say(true); else if (d < 12) say(false); if (d < 0) y0 = e.clientY; });
    const end = e => { if (e.pointerId === id) { id = null; on = false; el.classList.remove('low'); } }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
  // the ring needs four buttons, so they sit where FIRE and its neighbours were, under the thumb
  I.ringLayout = () => { I.ringed = true; Object.assign(LAYOUT, { melee: ['r', 84, 84, 96], reload: ['r', 184, 52, 70], jump: ['r', 156, 150, 60], roll: ['r', 68, 186, 60], crouch: ['r', 262, 44, 54], holster: ['r', 236, 118, 48] }); for (const [id, t] of [['reload', 'GUARD'], ['holster', 'STANCE']]) { const l = B[id]?.querySelector('i'); if (l) l.textContent = t; } placeButtons(); };
  function touchUI() {
    if (I.touch) return; I.touch = true; document.body.classList.add('touch'); showGate();
    // 0.108 squared up to somebody the big button under the thumb is MELEE (tap, hold, slide down), so a fight is played where the thumb already is. The small
    // MELEE stays a MELEE too: no button ever jumps away from a finger. FIRE on the left (and AIM) still draw the gun
    const punch = on => { if (on) { tap.melee = 1; I.tmelee = true; I.meleeLow = false; } else I.tmelee = false; }, low = on => { if (on && I.tmelee) { I.meleeLow = true; I.tmelee = false; } };
    const fireB = button('fire', () => { if (I.brawl) { punch(true); return; } I.tfire = true; I.pending = true; }, () => { I.tfire = false; if (I.brawl) punch(false); }, true); slideDown(fireB, on => { if (I.brawl) low(on); });
    I.setBrawl = v => { if (v === !!I.brawl || I.tfire || I.tmelee) return; I.brawl = v; fireB.innerHTML = '<svg viewBox="0 0 24 24">' + ICON[v ? 'melee' : 'fire'] + '</svg>' + (v ? '<i>MELEE</i>' : ''); fireB.classList.toggle('brawl', v); };
    button('fire2', () => { I.tfire2 = true; I.pending = true; }, () => { I.tfire2 = false; });
    button('jump', () => { I.tjump = true; tap.jump = 1; }, () => { I.tjump = false; });
    let aimT = 0; const aimB = button('aim', () => { aimT = performance.now(); I.taim = true; },
      () => { const quick = performance.now() - aimT < 260; I.taim = quick ? !I.aimOn : false; I.aimOn = I.taim; setTimeout(() => aimB.classList.toggle('on', I.taim), 0); }, true);
    for (const a of ['holster', 'view']) button(a, () => { tap[a] = 1; });
    button('crouch', () => { tap.crouch = 1; I.tcrouch = true; }, () => { I.tcrouch = false; });   // 0.85 held = DOWN while flying
    { let gT = 0; button('gun', () => { gT = setTimeout(() => { gT = 0; I.onSmith?.(); }, 450); }, () => { if (gT) { clearTimeout(gT); gT = 0; tap.gun = 1; } }); }   // 0.72 tap = change guns, hold = the gunsmith
    slideDown(button('reload', () => { tap.reload = 1; I.treload = true; }, () => { I.treload = false; I.guardLow = false; }), on => { I.guardLow = on; });   // 0.57: held with the gun away = guard, then charge
    slideDown(button('melee', () => punch(true), () => punch(false)), low);   // 0.103 slide the thumb down = the low one, at once
      // 0.56: tap = a strike of the combo, HOLD = coil and charge the fist
    button('pulse', () => { tap.pulse = 1; I.tpulse = true; }, () => { I.tpulse = false; });   // 0.53: tap = the push; 0.56: HOLD = the Almighty (the sphere), let go to send it out
    button('roll', () => { tap.roll = 1; I.troll = true; }, () => { I.troll = false; });   // 0.46: tap = flash step, HOLD = Signal Rush
    if (I.magicOn) { button('magic', () => { tap.magic = 1; }, null, true); let swT = 0; button('swap', () => { swT = setTimeout(() => { swT = 0; I.bookTap = true; }, 380); }, () => { if (swT) { clearTimeout(swT); swT = 0; tap.magicNext = 1; } });   // 0.67 tap = next spell, HOLD = the spell book
      I.onTouchUI?.(); }   // (only once magic is switched on, game/magic.js)
    ring = document.createElement('div'); ring.className = 'vring'; knob = document.createElement('div'); knob.className = 'vknob';
    runl = document.createElement('div'); runl.className = 'vrun'; document.body.append(ring, knob, runl);
    placeButtons(); addEventListener('resize', placeButtons);
  }
  const showStick = () => { ring.style.cssText = `display:block;left:${joy.x - 50}px;top:${joy.y - 50}px`; };
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; e.preventDefault(); touchUI();
    if (e.clientX < innerWidth * .45 && joy.id === null) {          // left: the move stick
      joy.id = e.pointerId; joy.x = e.clientX; joy.y = e.clientY; joy.run = joy.runT = 0; I.autoRun = false; showStick();
      knob.style.cssText = `display:block;left:${joy.x - 22}px;top:${joy.y - 22}px`; }
    else if (look.id === null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; }   // right: look
    else if (fireId === null) { fireId = e.pointerId; I.tfire3 = true; I.pending = true; }      // 2nd finger on the right: fire
  });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') return;
    if (e.pointerId === joy.id) { let dx = e.clientX - joy.x, dy = e.clientY - joy.y, d = Math.hypot(dx, dy);
      if (d > 140) { joy.x += dx - dx * 140 / d; joy.y += dy - dy * 140 / d; dx *= 140 / d; dy *= 140 / d; d = 140; showStick(); }   // thumb wandered far: the ring catches up
      joy.run = d > 72 && dy < -.6 * d ? 1 : 0;                    // pushed PAST the ring, roughly forward = sprint
      const c = Math.min(1, 50 / Math.max(d, 1)); I.tmove = { x: dx * c / 50, y: -dy * c / 50 };
      knob.style.left = joy.x - 22 + dx * c * .8 + 'px'; knob.style.top = joy.y - 22 + dy * c * .8 + 'px'; }
    else if (e.pointerId === look.id) { I.look.dx += (e.clientX - look.x) * TS; I.look.dy += (e.clientY - look.y) * TS; look.x = e.clientX; look.y = e.clientY; }
  });
  const end = e => { if (e.pointerType === 'mouse') return;
    if (e.pointerId === fireId) { fireId = null; I.tfire3 = false; }
    if (e.pointerId === joy.id) { if (joy.run && joy.runT > .6) I.autoRun = true;   // let go while locked = keep running
      joy.id = null; joy.run = joy.runT = 0; I.tmove = null; ring.style.display = knob.style.display = 'none'; }
    if (e.pointerId === look.id) look.id = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  // the RUN / AUTO-RUN label above the stick
  function runHint(dt) {
    if (!I.touch) return;
    if (joy.id !== null && joy.run) joy.runT += dt; else joy.runT = 0;
    const lock = (joy.run && joy.runT > .6) || (I.autoRun && joy.id === null), on = (joy.id !== null && joy.run) || lock;
    if (!on) { runl.style.display = 'none'; return; }
    runl.style.display = 'block'; runl.textContent = lock ? 'AUTO-RUN' : 'RUN'; runl.classList.toggle('on', lock);
    runl.style.left = (joy.id !== null ? joy.x : 90) + 'px'; runl.style.top = (joy.id !== null ? joy.y - 120 : innerHeight - 170) + 'px';
  }
  // phones and tablets get the touch controls straight away (no CLICK TO PLAY screen in the way)
  if (matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer:fine)').matches)) setTimeout(touchUI, 0);

  // 0.85 in the air three buttons mean something else, so they say so: { jump: 'UP', crouch: 'DOWN', roll: 'BOOST' }; null = back to normal
  let named = null; I.relabel = m => { if (m === named) return; named = m; for (const id of ['jump', 'crouch', 'roll']) { const t = B[id]?.querySelector('i'); if (t) t.textContent = m?.[id] || LABEL[id]; } };
  // called once per frame: combine everything into I.move / fire / jump / sprint
  I.poll = function (dt) {
    I.stance = false;
    let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    let y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    let fire = !!I.mfire || !!I.tfire || !!I.tfire2 || !!I.tfire3, jump = keys.has('Space') || !!I.tjump, sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || !!joy.run, aim = !!I.maim || !!I.taim;
    runHint(dt);
    if (I.tmove) { x = I.tmove.x; y = I.tmove.y; }
    else if (I.autoRun) { x = 0; y = 1; sprint = true; }            // touch AUTO-RUN (stops when you touch the stick again)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) { if (!g) continue;
      if (!I.pad && (g.buttons.some(b => b.pressed) || g.axes.some(a => Math.abs(a) > .3))) { I.pad = true; showGate(); }
      if (g.buttons.some(b => b.pressed) || g.axes.some(a => Math.abs(a) > .3)) I.device = 'pad';   // (the HUD names the buttons of whatever you used last)   // (a controller in use: no click-to-play screen)
      const dz = v => Math.abs(v) < .15 ? 0 : (v - Math.sign(v) * .15) / .85;            // dead zone
      if (Math.abs(g.axes[0]) > .15 || Math.abs(g.axes[1]) > .15) { x = dz(g.axes[0]); y = -dz(g.axes[1]); }
      const lx = dz(g.axes[2] || 0), ly = dz(g.axes[3] || 0); I.look.dx += lx * Math.abs(lx) * 3.2 * dt; I.look.dy += ly * Math.abs(ly) * 2.4 * dt;
      const pr = i => g.buttons[i] && g.buttons[i].pressed, edge = (i, a) => { const p = pr(i); if (p && !I['gp' + i]) tap[a] = 1; I['gp' + i] = p; };
      edge(2, 'reload'); edge(1, 'crouch'); edge(5, 'roll'); edge(3, 'pulse'); edge(11, 'melee'); edge(4, 'magic'); { const p = pr(9); if (p) { I.gp9t = (I.gp9t ?? 0) + dt; if (I.gp9t > .45 && !I.gp9s) { I.gp9s = true; I.onSmith?.(); } } else { if (I.gp9t > 0 && !I.gp9s) tap.options = 1; I.gp9t = 0; I.gp9s = false; } }   /* 0.72 START: tap = options, hold = the gunsmith */ { const p = pr(8); if (p) { I.gp8t = (I.gp8t ?? 0) + dt; if (I.gp8t > .35 && !I.gp8v) { I.gp8v = true; tap.view = 1; } } else { if (I.gp8t > 0 && !I.gp8v) tap.map = 1; I.gp8t = 0; I.gp8v = false; } }   /* 0.69 VIEW: tap = the map, hold = first / third person */ edge(13, 'holster'); edge(15, 'magicNext'); { const p = pr(12); if (p && !I.gp12) I.bookTap = true; I.gp12 = p; } { const p = pr(14); if (p && !I.gp14) tap.magicNext = -1; I.gp14 = p; }   // (0.51 D-pad down: holster / draw)   // Y/Triangle signal pulse, R3 melee                // X/Square reload, B/Circle crouch, RB/R1 slide
      const rt = g.buttons[7] && g.buttons[7].value > .4; if (rt && !I.rtWas) I.pending = true; I.rtWas = rt; fire = fire || rt; aim = aim || (g.buttons[6] && g.buttons[6].value > .3); jump = jump || (g.buttons[0] && g.buttons[0].pressed); edge(0, 'jump'); sprint = sprint || (g.buttons[10] && g.buttons[10].pressed); edge(10, 'sprint');
    }
    // 0.46 SIGNAL RUSH: the dash button HELD (Q, RB / R1, the SLIDE button): tap = flash step, keep holding = Rush
    let rollHeld = keys.has('KeyQ') || !!I.troll; for (const g of pads) if (g && g.buttons[5] && g.buttons[5].pressed) rollHeld = true;
    I.rollHeld = rollHeld;
    let pulseHeld = keys.has('KeyF') || !!I.tpulse; for (const g of pads) if (g && g.buttons[3] && g.buttons[3].pressed) pulseHeld = true;   // 0.56 held: the Almighty sphere
    I.pulseHeld = pulseHeld;
    // 0.57 GUARD / CHARGE: hold R (X on a pad, RELOAD on touch) with the gun put away: a block at once, and past half a second the power-up
    let guardHeld = keys.has('KeyR') || !!I.treload; for (const g of pads) if (g && g.buttons[2] && g.buttons[2].pressed) guardHeld = true;
    // 0.71 a pad has no key to spare: X held half a second with a gun out changes guns (a tap reloads). 0.103: only with a gun OUT; with it away, X is the guard, and holding it used to pull a gun
    { let x = false; for (const g of pads) if (g && g.buttons[2] && g.buttons[2].pressed) x = true; I.xT = x ? (I.xT ?? 0) + dt : 0; if (I.xT > .45 && !I.xDone && I.gunOut !== false) { I.xDone = true; tap.gun = 1; } if (!x) I.xDone = false; }
    I.guardHeld = guardHeld;
    let meleeHeld = keys.has('KeyV') || !!I.tmelee; for (const g of pads) if (g && g.buttons[11] && g.buttons[11].pressed) meleeHeld = true;   // 0.56 held: the fist charges
    I.meleeHeld = meleeHeld;
    let crouchHeld = keys.has('KeyC') || keys.has('ControlLeft') || !!I.tcrouch; for (const g of pads) if (g && g.buttons[1] && g.buttons[1].pressed) crouchHeld = true;   // 0.85 held in flight: down
    I.crouchHeld = crouchHeld;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    // a jump tap shorter than one frame (a quick key tap, a quick thumb on JUMP, very likely at 20 FPS on a phone) still counts:
    // the press is latched until this poll, like the fire button (I.pending)
    // WALK toggle (Caps Lock, like classic PC games); sticks walk when pushed part-way (I.mag = how far, 0..1)
    I.walk = !!I.capsWalk;
    I.mag = Math.min(1, Math.hypot(x, y));
    // 0.29.1 SPRINT LATCH (toggle sprint, the default in CoD / Apex / Fortnite): one press of Shift (or a click of L3)
    // and he keeps sprinting until you stop pushing forward or aim. Holding still works. Why: laptop keyboards often
    // can't register Shift + W + A/D + Space together (key ghosting), so the jump key was lost mid-sprint; and nobody can
    // hold L3 in while turning and jumping. Now mid-sprint you only hold the move keys and hit jump.
    if (tap.sprint) { I.sprintLatch = true; I.noFwd = 0; tap.sprint = 0; }
    I.noFwd = y > .3 ? 0 : (I.noFwd ?? 0) + dt;                    // (a short gap is fine: Shift pressed just before W, a quick dodge)
    if (I.noFwd > .35 || aim) I.sprintLatch = false;
    I.move.x = x; I.move.y = y; I.fire = fire; I.jump = jump || !!tap.jump; tap.jump = 0; I.aim = aim; I.sprint = (sprint || !!I.sprintLatch) && y > .3 && !aim;
    I.crouchTap = !!tap.crouch;                                   // (lets go of a wall, closes the glider)
    if (tap.crouch) I.crouch = !I.crouch; I.roll = !!tap.roll; I.reload = !!tap.reload; I.pulse = !!tap.pulse; I.melee = !!tap.melee; I.holster = !!tap.holster; tap.holster = 0; I.view = !!tap.view; tap.view = 0; I.gun = !!tap.gun; tap.gun = 0; I.shoulder = !!tap.shoulder; I.magic = !!tap.magic; I.magicNext = tap.magicNext || 0; I.magicPick = tap.magicPick || 0; tap.magicNext = tap.magicPick = 0; if (tap.options) I.optionsTap = true; if (tap.map) I.mapTap = true; tap.magic = tap.options = tap.map = 0; tap.crouch = tap.roll = tap.reload = tap.pulse = tap.melee = tap.shoulder = 0;
    if (I.sprint || I.roll) I.crouch = false;
    if (I.mute) { I.move.x = I.move.y = I.look.dx = I.look.dy = I.mag = 0; for (const k of ['fire', 'pending', 'jump', 'sprint', 'aim', 'roll', 'rollHeld', 'pulse', 'pulseHeld', 'melee', 'meleeHeld', 'guardHeld', 'crouchHeld', 'reload', 'magic', 'holster', 'crouchTap']) I[k] = false; I.magicNext = I.magicPick = 0; }   // 0.67 (the spell book is showing a spell: he stands and casts)
  };
  I.consumeLook = () => { const d = { dx: I.look.dx, dy: PREFS.invert ? -I.look.dy : I.look.dy }; I.look.dx = I.look.dy = 0; return d; };
  return I;
}
