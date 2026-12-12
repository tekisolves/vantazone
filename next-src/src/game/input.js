// INPUT: one set of numbers for every device, read by the player each frame.
//   move (x right, y forward, -1..1), look (dx, dy in radians this frame), fire / jump / sprint (held).
// Keyboard + mouse (pointer lock), touch (left half = move stick, right half = look, FIRE + JUMP buttons),
// and gamepads (Xbox / PlayStation: left stick move, right stick look, RT fire, A / Cross jump, L3 sprint).
export function makeInput(canvas, hud) {
  const I = { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, fire: false, jump: false, sprint: false, touch: false, crouch: false, roll: false, reload: false };
  const tap = {};                                                // one-press actions (roll, reload, crouch toggle) since last frame
  const keys = new Set();
  addEventListener('keydown', e => { if (e.getModifierState) I.capsWalk = e.getModifierState('CapsLock'); if (!e.repeat) { if (e.code === 'KeyR') tap.reload = 1; if (e.code === 'KeyQ') tap.roll = 1; if (e.code === 'KeyC' || e.code === 'ControlLeft') tap.crouch = 1; if (e.code === 'Space') tap.jump = 1; if (e.code === 'KeyF') tap.pulse = 1; if (e.code === 'KeyV') tap.melee = 1; }
    keys.add(e.code); if (e.code === 'Space') e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code));
  // mouse: click locks the pointer (then mouse = look, button = fire)
  const SENS = .0022;
  // (pointer events, not mouse events: Babylon cancels pointerdown on the canvas, which silently kills 'mousedown'.
  //  That was the 0.3.0 "firing doesn't work" bug.) The first click locks the mouse AND fires, so it never feels dead.
  // A quick click is shorter than one frame, so "is the button down right now" misses it (the 0.3.1 bug):
  // every press also sets I.pending, which stays set until combat has fired that shot.
  canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); if (e.button === 0) { I.mfire = true; I.pending = true; } });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) I.mfire = false; });
  addEventListener('blur', () => { I.mfire = false; keys.clear(); });
  // aim: with the mouse captured (pointer lock) it's normal FPS aiming. If the browser refuses the capture, aiming
  // still works from the mouse's movement over the game (slower, so it stays controllable).
  addEventListener('mousemove', e => { const locked = document.pointerLockElement === canvas; if (!locked && e.target !== canvas) return;
    const k = locked ? SENS : SENS * .6; I.look.dx += e.movementX * k; I.look.dy += e.movementY * k; });

  // touch: the first finger on the left half is the move stick (it starts where you touch), right half = look
  const stick = { id: null, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 }, TS = .0055;
  const btn = (label, cls) => { const b = document.createElement('div'); b.className = 'tbtn ' + cls; b.textContent = label; hud.appendChild(b); return b; };
  let fireB, jumpB, knob;
  function touchUI() {
    if (I.touch) return; I.touch = true; document.body.classList.add('touch');
    fireB = btn('FIRE', 'fire'); jumpB = btn('JUMP', 'jump');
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
    let fire = !!I.mfire || !!I.tfire, jump = keys.has('Space') || !!I.tjump, sprint = keys.has('ShiftLeft') || !!I.tsprint;
    if (I.tmove) { x = I.tmove.x; y = I.tmove.y; }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) { if (!g) continue;
      const dz = v => Math.abs(v) < .15 ? 0 : (v - Math.sign(v) * .15) / .85;            // dead zone
      if (Math.abs(g.axes[0]) > .15 || Math.abs(g.axes[1]) > .15) { x = dz(g.axes[0]); y = -dz(g.axes[1]); }
      const lx = dz(g.axes[2] || 0), ly = dz(g.axes[3] || 0); I.look.dx += lx * Math.abs(lx) * 3.2 * dt; I.look.dy += ly * Math.abs(ly) * 2.4 * dt;
      const pr = i => g.buttons[i] && g.buttons[i].pressed, edge = (i, a) => { const p = pr(i); if (p && !I['gp' + i]) tap[a] = 1; I['gp' + i] = p; };
      edge(2, 'reload'); edge(1, 'crouch'); edge(5, 'roll'); edge(3, 'pulse'); edge(11, 'melee');   // Y/Triangle signal pulse, R3 melee                // X/Square reload, B/Circle crouch, RB/R1 roll
      const rt = g.buttons[7] && g.buttons[7].value > .4; if (rt && !I.rtWas) I.pending = true; I.rtWas = rt; fire = fire || rt; jump = jump || (g.buttons[0] && g.buttons[0].pressed); edge(0, 'jump'); sprint = sprint || (g.buttons[10] && g.buttons[10].pressed);
    }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    // a jump tap shorter than one frame (a quick key tap, a quick thumb on JUMP, very likely at 20 FPS on a phone) still counts:
    // the press is latched until this poll, like the fire button (I.pending)
    // WALK toggle (Caps Lock, like classic PC games); sticks walk when pushed part-way (I.mag = how far, 0..1)
    I.walk = !!I.capsWalk;
    I.mag = Math.min(1, Math.hypot(x, y));
    I.move.x = x; I.move.y = y; I.fire = fire; I.jump = jump || !!tap.jump; tap.jump = 0; I.sprint = sprint && y > .3;
    I.crouchTap = !!tap.crouch;                                   // (the player turns a crouch tap while sprinting into a slide)
    if (tap.crouch) I.crouch = !I.crouch; I.roll = !!tap.roll; I.reload = !!tap.reload; I.pulse = !!tap.pulse; I.melee = !!tap.melee; tap.crouch = tap.roll = tap.reload = tap.pulse = tap.melee = 0;
    if (I.sprint || I.roll) I.crouch = false;
  };
  I.consumeLook = () => { const d = { dx: I.look.dx, dy: I.look.dy }; I.look.dx = I.look.dy = 0; return d; };
  return I;
}
