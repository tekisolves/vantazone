// INPUT: one set of numbers for every device, read by the player each frame.
//   move (x right, y forward, -1..1), look (dx, dy in radians this frame), fire / jump / sprint (held).
// Keyboard + mouse (pointer lock), touch (left half = move stick, right half = look, FIRE + JUMP buttons),
// and gamepads (Xbox / PlayStation: left stick move, right stick look, RT fire, A / Cross jump, L3 sprint).
// 0.23 AIM (aim down sights), the industry-standard binding on each device: RIGHT MOUSE held (Call of Duty, Fortnite,
// Apex default 'hold'), LT / L2 held on a controller, and an AIM toggle button on touch (CoD Mobile / PUBG Mobile style:
// tap to scope in, tap again to come out). Aiming cancels the sprint, like every modern shooter.
export function makeInput(canvas, hud) {
  const I = { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, fire: false, jump: false, sprint: false, touch: false, crouch: false, roll: false, reload: false, aim: false };
  const tap = {};                                                // one-press actions (roll, reload, crouch toggle) since last frame
  const keys = new Set();
  addEventListener('keydown', e => { if (e.getModifierState) I.capsWalk = e.getModifierState('CapsLock'); if (!e.repeat) { if (e.code === 'KeyR') tap.reload = 1; if (e.code === 'KeyQ') tap.roll = 1; if (e.code === 'KeyC' || e.code === 'ControlLeft') tap.crouch = 1; if (e.code === 'Space') tap.jump = 1; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') tap.sprint = 1; if (e.code === 'KeyF') tap.pulse = 1; if (e.code === 'KeyV') tap.melee = 1; }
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
  const lock = () => { if (document.pointerLockElement === canvas || !canvas.requestPointerLock) return;
    try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {} }); }
    catch (e) { try { canvas.requestPointerLock(); } catch (e2) {} } };
  const gate = document.createElement('div'); gate.id = 'clickplay';
  gate.innerHTML = '<b>CLICK TO PLAY</b><span>mouse to look \u00b7 Esc to free the mouse \u00b7 [ ] sensitivity \u00b7 X shoulder</span>';
  gate.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(8,14,20,.45);color:#eaf6f2;font:700 22px/1.2 ui-sans-serif,system-ui;letter-spacing:.12em;cursor:pointer;z-index:20';
  gate.lastChild && (gate.lastChild.style.cssText = 'font:500 12px/1.4 ui-sans-serif,system-ui;letter-spacing:.06em;opacity:.8');
  gate.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') lock(); });
  document.body.appendChild(gate);
  const AUTO = navigator.webdriver;   // (automated tests can't lock the mouse: no gate, clicks fire)
  const showGate = () => { gate.style.display = (AUTO || I.touch || document.pointerLockElement === canvas || I.pad) ? 'none' : 'flex'; I.locked = document.pointerLockElement === canvas; };
  document.addEventListener('pointerlockchange', showGate); document.addEventListener('pointerlockerror', showGate);
  setTimeout(showGate, 0); I.showGate = showGate;
  const toast = document.createElement('div'); toast.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);color:#eaf6f2;font:700 13px ui-sans-serif,system-ui;letter-spacing:.1em;opacity:0;transition:opacity .3s;pointer-events:none;z-index:21';
  document.body.appendChild(toast); let toastT = 0;
  I.toast = msg => { toast.textContent = msg; toast.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => toast.style.opacity = 0, 1200); };
  // (0.23) mouse BUTTONS come from mousedown / mouseup, which fire for every button even while another is held. Pointer
  // events don't: with right mouse held to aim, a left click sends no second pointerdown, so aim-then-fire never fired.
  canvas.addEventListener('mousedown', e => { if (document.pointerLockElement !== canvas) { lock(); if (!AUTO) return; } if (e.button === 0) { I.mfire = true; I.pending = true; } if (e.button === 2) I.maim = true; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());   // (right mouse is AIM: no browser menu)
  addEventListener('mouseup', e => { if (e.button === 0) I.mfire = false; if (e.button === 2) I.maim = false; });
  addEventListener('blur', () => { I.mfire = false; I.maim = false; keys.clear(); });
  // aim: locked mouse only. SENSITIVITY: [ and ] step it down / up (x0.8 / x1.25), remembered on this device.
  let sens = 1; try { sens = +localStorage.getItem('vz_sens') || 1; } catch (e) {}
  I.sens = () => sens;
  addEventListener('keydown', e => { if (e.code !== 'BracketLeft' && e.code !== 'BracketRight') return;
    sens = Math.max(.2, Math.min(5, sens * (e.code === 'BracketRight' ? 1.25 : .8))); try { localStorage.setItem('vz_sens', sens); } catch (err) {}
    I.toast?.('SENSITIVITY ' + sens.toFixed(2)); });
  addEventListener('keydown', e => { if (e.code === 'KeyX' && !e.repeat) tap.shoulder = 1; });   // X: swap the camera shoulder
  addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas) return;
    I.look.dx += e.movementX * SENS * sens; I.look.dy += e.movementY * SENS * sens; });

  // touch: the first finger on the left half is the move stick (it starts where you touch), right half = look
  const stick = { id: null, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 }, TS = .0055;
  const btn = (label, cls) => { const b = document.createElement('div'); b.className = 'tbtn ' + cls; b.textContent = label; hud.appendChild(b); return b; };
  let fireB, jumpB, knob;
  function touchUI() {
    if (I.touch) return; I.touch = true; document.body.classList.add('touch'); showGate();
    fireB = btn('FIRE', 'fire'); jumpB = btn('JUMP', 'jump');
    // AIM: a toggle on touch (holding a second thumb on a button while also looking and firing is not how phone shooters work)
    const aimB = btn('AIM', 'aim'); aimB.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); I.taim = !I.taim; aimB.classList.toggle('on', I.taim); }, { passive: false });
    for (const [l, c, a] of [['RELOAD', 'reload', 'reload'], ['CROUCH', 'crouch', 'crouch'], ['DASH', 'roll', 'roll'], ['PULSE', 'pulse', 'pulse'], ['MELEE', 'melee', 'melee']]) { const b = btn(l, c);
      b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); tap[a] = 1; }, { passive: false }); }
    knob = document.createElement('div'); knob.className = 'knob'; hud.appendChild(knob);
    for (const [b, k] of [[fireB, 'tfire'], [jumpB, 'tjump']]) {
      b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); I[k] = true; if (k === 'tfire') I.pending = true; if (k === 'tjump') tap.jump = 1; b.classList.add('on'); }, { passive: false });
      b.addEventListener('touchend', e => { e.preventDefault(); I[k] = false; b.classList.remove('on'); }, { passive: false });
    }
  }
  canvas.addEventListener('touchstart', e => { touchUI(); e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * .45 && stick.id === null) { stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY; knob.style.display = 'block'; knob.style.left = t.clientX + 'px'; knob.style.top = t.clientY + 'px'; }
      else if (look.id === null) { look.id = t.identifier; look.x = t.clientX; look.y = t.clientY; }
    } }, { passive: false });
  canvas.addEventListener('touchmove', e => { e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === stick.id) { const R = 55, dx = t.clientX - stick.ox, dy = t.clientY - stick.oy, l = Math.hypot(dx, dy), k = Math.min(1, l / R) / (l || 1);
        I.tmove = { x: dx * k, y: -dy * k }; if (l > R * 1.6) { stick.ox += dx * (1 - R * 1.6 / l); stick.oy += dy * (1 - R * 1.6 / l); }   // the stick follows your thumb
        I.tsprint = l > R * 1.3; knob.style.left = stick.ox + 'px'; knob.style.top = stick.oy + 'px'; }
      if (t.identifier === look.id) { I.look.dx += (t.clientX - look.x) * TS; I.look.dy += (t.clientY - look.y) * TS; look.x = t.clientX; look.y = t.clientY; }
    } }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.id = null; I.tmove = null; I.tsprint = false; knob.style.display = 'none'; } if (t.identifier === look.id) look.id = null; } };
  canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);

  // called once per frame: combine everything into I.move / fire / jump / sprint
  I.poll = function (dt) {
    let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    let y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    let fire = !!I.mfire || !!I.tfire, jump = keys.has('Space') || !!I.tjump, sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || !!I.tsprint, aim = !!I.maim || !!I.taim;
    if (I.tmove) { x = I.tmove.x; y = I.tmove.y; }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) { if (!g) continue;
      if (!I.pad && (g.buttons.some(b => b.pressed) || g.axes.some(a => Math.abs(a) > .3))) { I.pad = true; showGate(); }   // (a controller in use: no click-to-play screen)
      const dz = v => Math.abs(v) < .15 ? 0 : (v - Math.sign(v) * .15) / .85;            // dead zone
      if (Math.abs(g.axes[0]) > .15 || Math.abs(g.axes[1]) > .15) { x = dz(g.axes[0]); y = -dz(g.axes[1]); }
      const lx = dz(g.axes[2] || 0), ly = dz(g.axes[3] || 0); I.look.dx += lx * Math.abs(lx) * 3.2 * dt; I.look.dy += ly * Math.abs(ly) * 2.4 * dt;
      const pr = i => g.buttons[i] && g.buttons[i].pressed, edge = (i, a) => { const p = pr(i); if (p && !I['gp' + i]) tap[a] = 1; I['gp' + i] = p; };
      edge(2, 'reload'); edge(1, 'crouch'); edge(5, 'roll'); edge(3, 'pulse'); edge(11, 'melee');   // Y/Triangle signal pulse, R3 melee                // X/Square reload, B/Circle crouch, RB/R1 roll
      const rt = g.buttons[7] && g.buttons[7].value > .4; if (rt && !I.rtWas) I.pending = true; I.rtWas = rt; fire = fire || rt; aim = aim || (g.buttons[6] && g.buttons[6].value > .3); jump = jump || (g.buttons[0] && g.buttons[0].pressed); edge(0, 'jump'); sprint = sprint || (g.buttons[10] && g.buttons[10].pressed); edge(10, 'sprint');
    }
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
    I.crouchTap = !!tap.crouch;                                   // (the player turns a crouch tap while sprinting into a slide)
    if (tap.crouch) I.crouch = !I.crouch; I.roll = !!tap.roll; I.reload = !!tap.reload; I.pulse = !!tap.pulse; I.melee = !!tap.melee; I.shoulder = !!tap.shoulder; tap.crouch = tap.roll = tap.reload = tap.pulse = tap.melee = tap.shoulder = 0;
    if (I.sprint || I.roll) I.crouch = false;
  };
  I.consumeLook = () => { const d = { dx: I.look.dx, dy: I.look.dy }; I.look.dx = I.look.dy = 0; return d; };
  return I;
}
