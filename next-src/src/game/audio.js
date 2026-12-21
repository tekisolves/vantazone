// SOUND (0.45): most sounds are made here in code (WebAudio). 0.56: the powers and the fists also play recorded CC0 sounds (public/sfx,
// credits in public/sfx/CREDITS.md: Kenney, Independent.nu, artisticdude, bart), layered over the coded ones. They load after the first
// click / touch (about 380 KB); until they're in, or if one fails, the coded sound plays alone. Never a crash, never a wait.
// Effects: shots, enemy bolts, the warning tone, hits, footsteps, landing, the pulse, reload, signals, the Warden.
// Bed: the island's wind, birds by day, and slow music in a five-note scale that gains a drum when you're fighting.
// N = sound on / off (remembered). Browsers only allow sound after your first click or touch.
export function makeAudio() {
  let ac = null, out, fx, music, noise, windG, muted = false, heat = 0, beat = 0, nextT = 0, birdT = 3, stride = 0, wasAir = false;
  try { muted = localStorage.vznMute === '1'; } catch (e) { }
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(comp);
    fx = ac.createGain(); fx.connect(out); music = ac.createGain(); music.gain.value = .5; music.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // wind: looped noise through a soft filter that breathes
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; windG = ac.createGain(); windG.gain.value = .05; s.connect(f); f.connect(windG); windG.connect(out); s.start();
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .09; lg.gain.value = 190; l.connect(lg); lg.connect(f.frequency); l.start();
    nextT = ac.currentTime + .2; loadSamples();
  }
  for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, start, { passive: true });
  addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.repeat) toggle(); });
  function toggle() { muted = !muted; try { localStorage.vznMute = muted ? '1' : '0'; } catch (e) { } if (out) out.gain.value = muted ? 0 : .8; return muted; }

  // building bricks: a tone that slides, and a burst of filtered noise
  function tone(f0, f1, dur, vol, type = 'sine', at = 0, bus = fx, attack = .004) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .02);
  }
  function hiss(dur, vol, f0, f1 = f0, type = 'bandpass', at = 0, q = .8, bus = fx) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 1.2); s.stop(t + dur + .02);
  }
  // ---- 0.56 recorded sounds: a few takes of each, a random one each time with a touch of pitch change (never the same punch twice)
  const SFX = { punch: 7, body: 2, swing: 6, boom: 2, almighty: 1, wardon: 2, reflect: 4, strike: 1 }, BUF = {}, LOOP = { humward: null, humcoil: null };
  function loadSamples() {
    const get = (name, then) => fetch('sfx/' + name + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(then).catch(() => {});
    for (const [k, n] of Object.entries(SFX)) for (let i = 0; i < n; i++) get(k + i, b => (BUF[k] = BUF[k] || []).push(b));
    for (const k of Object.keys(LOOP)) get(k, b => { LOOP[k] = b; });
  }
  function sample(name, vol = 1, rate = 1, at = 0) { const L = BUF[name]; if (!L || !L.length) return false;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = L[Math.random() * L.length | 0]; s.playbackRate.value = rate * (.94 + Math.random() * .12); g.gain.value = vol; s.connect(g); g.connect(fx); s.start(ac.currentTime + at); return true; }
  // held powers hum while you hold them: the sphere a deep engine drone, the loaded fist a tight force-field buzz. Volume and pitch follow the charge
  const hums = {};
  function hum(name, k) { if (!ac || ac.state !== 'running') return; let h = hums[name]; const buf = LOOP[name === 'ward' ? 'humward' : 'humcoil'];
    if (!h && k > .01 && buf) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.loop = true; s.loopStart = .06; s.loopEnd = buf.duration - .06; g.gain.value = 0; s.connect(g); g.connect(fx); s.start(); h = hums[name] = { s, g }; }
    if (!h) return; const t = ac.currentTime, want = muted ? 0 : k * (name === 'ward' ? .55 : .35);
    h.g.gain.setTargetAtTime(want, t, k > .01 ? .06 : .12); h.s.playbackRate.setTargetAtTime((name === 'ward' ? .8 : .9) + .5 * k, t, .08);
    if (k <= .01) { const H = h; delete hums[name]; setTimeout(() => { try { H.s.stop(); } catch (e) { } }, 700); } }
  const chord = (notes, dur, vol, type = 'triangle', gap = .09) => notes.forEach((f, i) => tone(f, f, dur, vol, type, i * gap));
  const SOUNDS = {
    shot: () => { hiss(.11, .5, 3200, 500, 'lowpass'); tone(170, 45, .14, .5, 'triangle'); tone(1100, 200, .05, .12, 'square'); },
    bolt: v => { tone(760, 130, .2, .22 * v, 'sawtooth'); hiss(.1, .12 * v, 2400, 700); },
    warn: v => { tone(520, 1040, .42, .09 * v, 'square', 0, fx, .2); },
    hit: () => tone(1500, 900, .05, .18, 'square'),
    head: () => { tone(2100, 1400, .07, .2, 'square'); tone(2800, 2800, .12, .08, 'sine', .04); },
    kill: () => chord([659, 988], .16, .14),
    hurt: () => { tone(120, 45, .22, .55); hiss(.14, .25, 900, 200, 'lowpass'); },
    down: () => { tone(220, 40, 1.1, .4, 'sawtooth'); },
    step: v => hiss(.07, .10 * v, 850 + Math.random() * 500, 260, 'lowpass'),
    jump: () => hiss(.16, .14, 400, 1500),
    land: () => { hiss(.18, .3, 700, 120, 'lowpass'); tone(90, 40, .14, .3); },
    dash: () => hiss(.3, .22, 500, 2600),
    // 0.46 the Rush and the new fight
    rush: () => { hiss(.35, .26, 400, 4200); tone(140, 620, .3, .14, 'sawtooth'); tone(1800, 900, .08, .08, 'square', .02); },
    zap: v => { tone(2400 + Math.random() * 1600, 300, .035, .07 * v, 'square'); hiss(.03, .06 * v, 5200, 3000, 'bandpass'); },
    chain: () => { for (let i = 0; i < 4; i++) tone(2600 - i * 300, 220, .05, .13, 'square', i * .03); hiss(.25, .2, 6000, 900, 'bandpass'); },
    shatter: () => { hiss(.3, .35, 5200, 1400, 'bandpass'); tone(880, 220, .18, .15, 'triangle'); tone(1320, 330, .12, .1, 'triangle', .03); },
    block: v => { tone(1250, 1180, .09, .16 * v, 'sine'); tone(2500, 2400, .05, .07 * v, 'sine', .01); },
    lance: v => { hiss(.5, .3 * v, 300, 2600); tone(110, 330, .45, .18 * v, 'sawtooth'); },
    seer: v => { tone(300, 1200, 1.1, .07 * v, 'sine', 0, fx, .3); },
    snipe: v => { tone(1400, 120, .35, .4 * v, 'sawtooth'); hiss(.25, .3 * v, 3000, 400, 'lowpass'); },
    pulse: () => { hiss(.5, .2, 200, 1800, 'bandpass', 0, 3); tone(70, 28, .8, .8, 'sine', .32); hiss(.6, .5, 1800, 90, 'lowpass', .32); sample('almighty', .55, 1.15, .32); },
    reload: () => { hiss(.04, .2, 2600); hiss(.05, .24, 1700, 1700, 'bandpass', .8); tone(300, 180, .06, .12, 'square', 1.35); },
    clear: () => chord([392, 494, 587, 784], .7, .16),
    signal: () => { chord([523, 659, 784, 1047, 1319], 1.4, .13, 'sine', .11); tone(131, 131, 2, .2, 'sine', 0, fx, .4); },
    horn: () => { for (const f of [65, 98, 130.5]) tone(f, f * .97, 2.2, .22, 'sawtooth', 0, fx, .5); },
    charge: () => tone(90, 420, 1.05, .2, 'sawtooth', 0, fx, .8),
    slam: () => { tone(80, 24, .9, .9); hiss(.7, .55, 1200, 60, 'lowpass'); },
    // 0.56 the Almighty, the reflect, the fists (recorded layers + a coded body, so they always sound even before the files load)
    wardOn: () => { sample('wardon', .7, 1.1); hiss(.5, .14, 300, 2400, 'bandpass', 0, 2); tone(80, 160, .6, .22, 'sine', 0, fx, .2); },
    almighty: v => { sample('almighty', .9 * v, .85); sample('boom', .55 * v, .7, .02); tone(55, 22, 1.3, .9 * v, 'sine'); hiss(.9, .6 * v, 2400, 70, 'lowpass'); hiss(.4, .25 * v, 5000, 900, 'bandpass', 0, 1.5); },
    reflect: v => { sample('reflect', .8 * v, 1.15) ; tone(2200, 3300, .12, .14 * v, 'sine'); tone(1100, 700, .18, .1 * v, 'triangle', .01); },
    coil: () => { sample('wardon', .4, 1.6); tone(140, 520, .45, .12, 'sawtooth', 0, fx, .25); },
    swing: v => { if (!sample('swing', .8 * v, .9 + .2 * Math.random())) hiss(.14, .22 * v, 700, 2600); },
    punch: v => { if (!sample('punch', .95 * v)) { tone(110, 45, .16, .6 * v); hiss(.1, .4 * v, 1800, 300, 'lowpass'); } sample('body', .35 * v, 1.1); },
    strike: v => { sample('strike', .7 * v, .8 + .5 * v); sample('swing', .9, .7); hiss(.25, .3 * v, 500, 3800); tone(90, 300, .25, .2 * v, 'sawtooth'); },
    boom: v => { sample('boom', 1 * v, .9 + .15 * Math.random()); tone(70, 24, .9, .9 * v); hiss(.7, .6 * v, 3000, 80, 'lowpass'); },
    // 0.66 the spells: a word being said, fire, the line, time stopping and starting again
    cast: () => { hiss(.16, .12, 900, 3400, 'bandpass', 0, 3); tone(330, 660, .14, .07, 'triangle'); },
    ember: v => { hiss(.45, .36 * v, 700, 2600, 'bandpass', 0, 1.2); hiss(.5, .3 * v, 420, 160, 'lowpass'); tone(180, 90, .3, .16 * v, 'sawtooth'); },
    emberHit: v => { hiss(.35, .5 * v, 2400, 260, 'lowpass'); tone(120, 44, .28, .5 * v); for (let i = 0; i < 3; i++) hiss(.04, .16 * v, 3800, 2400, 'bandpass', .06 + i * .07); },
    thread: v => { tone(1900, 520, .12, .13 * v, 'triangle'); tone(3100, 2900, .2, .05 * v, 'sine', .02); hiss(.12, .2 * v, 2600, 5200, 'bandpass'); sample('swing', .5 * v, 1.5, .05); },
    still: () => { tone(660, 60, .7, .3, 'sine', 0, fx, .5); hiss(.6, .22, 5200, 120, 'lowpass'); for (let i = 0; i < 5; i++) tone(1500, 1450, .03, .09, 'square', .5 + i * .45); },
    stillEnd: () => { tone(60, 520, .22, .3, 'sine'); hiss(.3, .3, 200, 4200, 'bandpass'); tone(80, 32, .6, .6, 'sine', .2); },
    swap: () => tone(740, 990, .07, .08, 'triangle'), dry: () => { tone(210, 150, .12, .12, 'square'); },
    win: () => { chord([392, 523, 659, 784], 2.4, .16, 'triangle', .22); chord([196, 262, 330], 3, .12, 'sine', 0); },
  };
  function play(name, vol = 1) { if (!ac || muted || ac.state !== 'running' || vol < .03) return; SOUNDS[name]?.(Math.min(1, vol)); }

  // the music: one bar of 8 slow steps over a five-note scale. Calm: a pad and a high note now and then. Fighting: a drum
  const SCALE = [110, 130.8, 146.8, 164.8, 196, 220, 261.6, 293.7, 329.6, 392], ROOTS = [110, 87.3, 130.8, 98];
  function schedule() {
    while (nextT < ac.currentTime + .25) {
      const at = nextT - ac.currentTime, fight = heat > .2, bar = (beat >> 3) % 4;
      if (beat % 8 === 0) for (const m of [1, 1.5, 2.4]) tone(ROOTS[bar] * m, ROOTS[bar] * m, fight ? 2.6 : 5, .05, 'triangle', at, music, 1.2);
      if (!fight && beat % 2 === 0 && Math.random() < .28) { const f = SCALE[5 + Math.random() * 5 | 0] * 2; tone(f, f, 1.6, .03, 'sine', at, music, .02); }
      if (fight) { if (beat % 4 === 0) tone(95, 40, .22, .34, 'sine', at, music); if (beat % 4 === 2) hiss(.09, .14, 1800, 900, 'bandpass', at, 1, music); hiss(.03, .05, 7000, 7000, 'highpass', at, 1, music);
        if (beat % 2 === 1) { const f = ROOTS[bar] * (beat % 8 > 4 ? 1.5 : 1); tone(f, f, .18, .09, 'sawtooth', at, music); } }
      beat++; nextT += fight ? .24 : .62;
    }
  }
  return {
    play, hum, toggle, get muted() { return muted; },
    // s = { speed, air, ground, fight, night }
    update(dt, s) {
      if (!ac || ac.state !== 'running') return;
      heat = s.fight ? 1 : Math.max(0, heat - dt * .18);
      if (nextT < ac.currentTime) nextT = ac.currentTime + .05; schedule();
      if (s.ground && s.speed > .6) { stride += s.speed * dt; const len = s.speed > 5 ? 1.9 : 1.1; if (stride > len) { stride -= len; play('step', .5 + s.speed * .07); } } else stride = .8;
      if (s.rush && Math.random() < dt * 11) play('zap', .7);   // (0.46 the Rush crackles while it lasts)
      if (wasAir && s.ground) play('land'); if (!wasAir && !s.ground) play('jump'); wasAir = !s.ground;
      windG.gain.value += ((s.air ? .22 : .045) - windG.gain.value) * Math.min(1, dt * 3);
      if (!s.night && heat < .2 && (birdT -= dt) < 0) { birdT = 3 + Math.random() * 7; const f = 2200 + Math.random() * 1400; for (let i = 0; i < 2 + Math.random() * 3; i++) tone(f, f * (1.15 + Math.random() * .2), .07, .025, 'sine', i * .11, music); }
    } };
}
