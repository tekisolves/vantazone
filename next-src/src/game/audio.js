import { PREFS } from '../prefs.js';
// SOUND (0.45): most sounds are made here in code (WebAudio). 0.56: the powers and the fists also play recorded CC0 sounds (public/sfx,
// credits in public/sfx/CREDITS.md: Kenney, Independent.nu, artisticdude, bart), layered over the coded ones. They load after the first
// click / touch (about 380 KB); until they're in, or if one fails, the coded sound plays alone. Never a crash, never a wait.
// 0.68 THE POWERS, IN SYNC (sounds built by tools/make_power_sfx.py). Three rules, so what you hear is what is happening:
//   MOMENTS   a blast, a hit, a bounce: played by the game on the frame it happens, and the file is loud at once (no silent start).
//   BUILD-UPS something about to happen (the push leaving his hand, time starting again, a trooper's dark fist): rise() starts the file at the
//             place that puts its PEAK exactly on that moment.
//   HELD      the Rush, the charge, the sphere, the thread, a burning man: loops with no timer at all. powers() below sets them every frame from
//             the real state: volume, pitch and brightness ARE the charge. They stop when the power stops, whatever stopped it.
// 0.109 THE FIGHT: 65 sounds made from real recordings (public/sfx/fight, FIGHT below). A high, a low and a heavy blow each have their own, so you can
//   tell them apart with your eyes shut. Vanta's three notes are only in the parry, the perfect strike and the Lance. Swings are timed: see swish() in game/combat.js.
// Effects: shots, enemy bolts, the warning tone, hits, footsteps, landing, the pulse, reload, signals, the Warden.
// Bed: the island's wind, birds by day, and slow music in a five-note scale that gains a drum when you're fighting.
// N = sound on / off (remembered). Browsers only allow sound after your first click or touch.
export function makeAudio() {
  let ac = null, out, fx, clear, dull, dest = null, ear = null, music, noise, windG, muted = false, heat = 0, beat = 0, nextT = 0, birdT = 3, stride = 0, wasAir = false, log = null;
  try { muted = localStorage.vznMute === '1'; } catch (e) { }
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = muted ? 0 : PREFS.master; out.connect(comp);
    // everything of the world goes through one filter: in a STILLNESS it closes (you are underwater), and opens the instant time starts. 'clear' goes round it
    dull = ac.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 20000; dull.connect(out); clear = ac.createGain(); clear.gain.value = PREFS.sfx; clear.connect(out);
    fx = ac.createGain(); fx.gain.value = PREFS.sfx; fx.connect(dull); music = ac.createGain(); music.gain.value = PREFS.music * .84; music.connect(dull);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // wind: looped noise through a soft filter that breathes
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; windG = ac.createGain(); windG.gain.value = .05; s.connect(f); f.connect(windG); windG.connect(out); s.start();
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .09; lg.gain.value = 190; l.connect(lg); lg.connect(f.frequency); l.start();
    nextT = ac.currentTime + .2; loadSamples();
  }
  for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, start, { passive: true });
  addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.repeat) toggle(); });
  function toggle() { muted = !muted; try { localStorage.vznMute = muted ? '1' : '0'; } catch (e) { } if (out) out.gain.value = muted ? 0 : PREFS.master; return muted; }

  // building bricks: a tone that slides, and a burst of filtered noise
  function tone(f0, f1, dur, vol, type = 'sine', at = 0, bus = dest || fx, attack = .004) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .02);
  }
  function hiss(dur, vol, f0, f1 = f0, type = 'bandpass', at = 0, q = .8, bus = dest || fx) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 1.2); s.stop(t + dur + .02);
  }
  // ---- recorded sounds: a few takes of each, a random one each time with a touch of pitch change (never the same punch twice)
  const SFX = { reflect: 2, zap: 3, shot: 3, rifle: 4, hush: 2, clink: 2 }, ONE = ['cellout', 'cellin', 'boltback', 'boltgo', 'ready', 'rushgo', 'rushend', 'full', 'wardon', 'almighty', 'gather', 'push', 'strike', 'boom', 'chain', 'cast', 'embergo', 'emberhit', 'thread', 'threadend', 'still', 'stillrise', 'stillend', 'tell', 'dash', 'jump', 'land'], BUF = {};
  // 0.109 the fight: name: how many takes
  const FIGHT = { swing: 6, swinglow: 3, swingheavy: 3, hithigh: 6, hitlow: 5, hitheavy: 3, block: 4, parry: 2, break: 2, perfect: 2, hurt: 3, fall: 3, scuff: 4, slide: 1, stance: 3, warnblow: 0,
    lancedraw: 0, lancefull: 0, lancesnap: 0, lancebeam: 0, lancehit: 2, lanceend: 0, clashpush: 3, clashwin: 0 };   // (0: one file, with no number in its name)
  const PEAK = { warnblow: .435, lancedraw: 1, gather: .32, stillrise: .98, tell: .87 };   // s into the file where a build-up is loudest (tests/sound_files.py checks these)
  // the held loops: how loud at the least and the most, how fast it plays (its pitch), how open it is (Hz), and its true length (the file has a little extra)
  const HELD = { rush: { file: 'humrush', len: 2.5, vol: [.35, .9], rate: [.75, 1.15], open: [1200, 9000] }, charge: { file: 'humcharge', len: 1.9, vol: [.25, .85], rate: [.8, 1.6], open: [500, 9000] },
    ward: { file: 'humward', len: 2.3, vol: [.4, .95], rate: [.85, 1.35], open: [700, 6000] }, thread: { file: 'humthread', len: 2.1, vol: [.5, 1], rate: [.8, 1.7], open: [6000, 14000] }, burn: { file: 'humburn', len: 2.2, vol: [0, .9], rate: [.95, 1.05], open: [3000, 9000] },
    // 0.109 the Lance held back, its beam while it runs, and two beams pushing. In tune with the music, so their pitch never moves: only how loud and how open
    lance: { file: 'fight/lancehold', len: 4, vol: [0, .95], rate: [1, 1], open: [900, 14000] }, beam: { file: 'fight/lancerun', len: 3, vol: [0, .8], rate: [1, 1], open: [5000, 16000] }, clash: { file: 'fight/clash', len: 2.6, vol: [0, .9], rate: [1, 1], open: [9000, 16000] } };
  function loadSamples() {
    const get = (name, then) => fetch('sfx/' + name + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(then).catch(() => {});
    for (const [k, n] of Object.entries(SFX)) for (let i = 0; i < n; i++) get(k + i, b => (BUF[k] = BUF[k] || []).push(b));
    for (const [k, n] of Object.entries(FIGHT)) for (let i = 0; i < Math.max(1, n); i++) get('fight/' + k + (n ? i : ''), b => (BUF[k] = BUF[k] || []).push(b));
    for (const k of ONE) get(k, b => { BUF[k] = [b]; }); for (const h of Object.values(HELD)) get(h.file, b => { h.buf = b; });
  }
  const take = {}, when = {}; let src = null;   // the last take of each (never the same one twice running), when it last played, and what is playing it
  function sample(name, vol = 1, rate = 1, at = 0, from = 0) { const L = BUF[name]; if (!L || !L.length) return false;
    if (name in FIGHT) { if (ac.currentTime - (when[name] ?? -1) < .03) return true; when[name] = ac.currentTime; }   // (five men hit in one frame are one blow, not five on top of each other)
    let i = Math.random() * L.length | 0; if (L.length > 1 && i === take[name]) i = (i + 1) % L.length; take[name] = i;
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = L[i]; s.playbackRate.value = rate * (from || PEAK[name] ? 1 : .96 + Math.random() * .08); g.gain.value = vol; s.connect(g); g.connect(dest || fx); src = { s, g };
    if (from) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); } s.start(t, from); return true; }
  // a build-up whose peak lands `inS` seconds from now
  const rise = (name, vol, inS) => sample(name, vol, 1, Math.max(0, inS - PEAK[name]), Math.max(0, PEAK[name] - inS));
  // 0.109 his Lance being drawn: it is one long breath in, so it has to stop when he lets go early or is hit. One for you, one for them
  const drawn = [null, null], me = () => dest ? 1 : 0;
  function drawStop() { const d = drawn[me()]; drawn[me()] = null; if (d) { const t = ac.currentTime; d.g.gain.setTargetAtTime(0, t, .03); try { d.s.stop(t + .2); } catch (e) { } } }
  const held = {};
  function hold(name, k) { const H = HELD[name]; let h = held[name]; if (!(k > 0)) { if (h) { const t = ac.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, .025); h.s.stop(t + .2); delete held[name]; } return; }
    if (!h) { if (!H.buf) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = H.buf; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + H.len; f.type = 'lowpass'; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(fx); s.start(0, .1 + Math.random()); h = held[name] = { s, f, g }; }
    const t = ac.currentTime, m = ([a, b]) => a + (b - a) * Math.min(1, k); h.k = k; h.g.gain.setTargetAtTime(m(H.vol), t, .03); h.s.playbackRate.setTargetAtTime(m(H.rate), t, .04); h.f.frequency.setTargetAtTime(H.open[0] * Math.pow(H.open[1] / H.open[0], Math.min(1, k)), t, .04); }
  // the held powers, from what is really happening this frame: { rush, charge, ward, thread, burn } 0..1 (0 = not happening), still = he stands in stopped time
  const was = { charge: 0, ward: 0, rush: 0, still: false };
  function powers(p) { for (const n in HELD) hold(n, p[n] || 0);
    if ((p.charge >= 1 && was.charge < 1 && was.charge > 0) || (p.ward >= 1 && was.ward < 1 && was.ward > 0)) play('full'); if (was.rush && !p.rush) play('rushEnd');
    if (p.still !== was.still) dull.frequency.setTargetAtTime(p.still ? 650 : 20000, ac.currentTime, p.still ? .12 : .012); Object.assign(was, { charge: p.charge || 0, ward: p.ward || 0, rush: p.rush || 0, still: p.still }); }
  const chord = (notes, dur, vol, type = 'triangle', gap = .09) => notes.forEach((f, i) => tone(f, f, dur, vol, type, i * gap));
  const thump = v => { tone(110, 45, .16, .6 * v); hiss(.1, .4 * v, 1800, 300, 'lowpass'); }; let struckT = -1;
  const SOUNDS = {
    // 0.71 the guns: a film blaster's ping, a crack, a thump and the bolt (tools/make_gun_sfx.py); the coded shot stays for the first moments
    rifle: v => { if (!sample('rifle', .72 * v)) hiss(.09, .4, 3000, 500, 'lowpass'); }, hush: v => { sample('hush', .7 * v); }, clink: v => { sample('clink', v); },
    // 0.73 the Choir: a voice, low and bent (their own recorded set is still to come; these are made from the powers' sounds, pitched down)
    // 0.109 THE FIGHT. (what is said when: game/combat.js, game/art.js. Before the files are in, the big ones have a coded stand-in)
    swing: v => { sample('swing', v); }, swingLow: v => { sample('swinglow', v); }, swingBig: v => { sample('swingheavy', v); },
    hitHigh: v => { if (!sample('hithigh', v)) thump(v); }, hitLow: v => { if (!sample('hitlow', v)) thump(v); }, hitHeavy: v => { if (!sample('hitheavy', v)) thump(v); },
    guard: v => { sample('block', v); }, parry: v => { if (!sample('parry', v)) tone(1100, 700, .18, .2 * v, 'triangle'); }, guardBreak: v => { if (!sample('break', v)) thump(v); }, perfect: v => { if (!sample('perfect', v)) thump(v); },
    struck: v => { struckT = ac.currentTime; if (!sample('hurt', v)) thump(v); }, warnBlow: v => { rise('warnblow', v, .45); },
    fall: v => { sample('fall', v, 1.12 - .17 * v); }, scuff: v => { sample('scuff', v); }, slide: v => { sample('slide', v); }, stance: v => { sample('stance', v); },
    lanceDraw: v => { drawStop(); if (rise('lancedraw', v, 1)) drawn[me()] = src; }, lanceStop: () => drawStop(), lanceFull: v => { sample('lancefull', v); }, lanceSnap: v => { drawStop(); sample('lancesnap', v); },
    lanceBeam: v => { if (!sample('lancebeam', v, dest ? .75 : 1)) { tone(55, 22, 1.3, .9 * v, 'sine'); hiss(.9, .6 * v, 2400, 70, 'lowpass'); } },   // (theirs, the dark path's, is a fourth lower)
    lanceHit: v => { if (!sample('lancehit', v)) thump(v); }, lanceEnd: v => { sample('lanceend', v); }, clashPush: v => { sample('clashpush', v); }, clashWin: v => { sample('clashwin', v); },
    choirOrb: v => { if (!sample('cast', .7 * v, .62)) tone(420, 260, .3, .1 * v, 'sine'); }, choirBlink: v => { if (!sample('reflect', .7 * v, .55)) tone(900, 200, .2, .12 * v, 'sine'); }, choirHit: v => { sample('emberhit', .6 * v, .7); },
    choirRing: v => { if (!sample('gather', .8 * v, .5)) tone(140, 90, 1, .14 * v, 'triangle'); }, choirRise: v => { if (!sample('boom', .8 * v, .7)) tone(70, 30, .7, .4 * v); }, choirSee: v => { tone(220, 330, .9, .05 * v, 'sine'); tone(277, 415, .9, .04 * v, 'sine', .05); }, choirFade: v => { sample('still', .5 * v, 1.4); },
    cellout: () => { sample('cellout', .8); }, cellin: () => { sample('cellin', .9); }, boltback: () => { sample('boltback', .8); }, boltgo: () => { sample('boltgo', .9); }, ready: () => { sample('ready', .6); },
    shot: v => { if (sample('shot', .8 * v)) return; hiss(.11, .5, 3200, 500, 'lowpass'); tone(170, 45, .14, .5, 'triangle'); tone(1100, 200, .05, .12, 'square'); },
    bolt: v => { tone(760, 130, .2, .22 * v, 'sawtooth'); hiss(.1, .12 * v, 2400, 700); },
    warn: v => { tone(520, 1040, .42, .09 * v, 'square', 0, fx, .2); },
    hit: () => tone(1500, 900, .05, .18, 'square'),
    head: () => { tone(2100, 1400, .07, .2, 'square'); tone(2800, 2800, .12, .08, 'sine', .04); },
    kill: () => chord([659, 988], .16, .14),
    hurt: () => { if (ac.currentTime - struckT < .05) return;   /* (a fist already said it) */ tone(120, 45, .22, .55); hiss(.14, .25, 900, 200, 'lowpass'); },
    down: () => { tone(220, 40, 1.1, .4, 'sawtooth'); },
    step: v => hiss(.07, .10 * v, 850 + Math.random() * 500, 260, 'lowpass'),
    jump: () => { if (!sample('jump')) hiss(.16, .14, 400, 1500); },
    land: () => { if (!sample('land')) { hiss(.18, .3, 700, 120, 'lowpass'); tone(90, 40, .14, .3); } },
    hold: () => { if (!sample('rushgo', .45)) hiss(.35, .2, 400, 3000); hiss(.4, .12, 300, 1600, 'lowpass'); },   // 0.86 the Vanta takes his weight: a soft Rush and air
    dash: () => { if (!sample('dash')) hiss(.3, .22, 500, 2600); },
    // 0.46 the Rush and the new fight
    rush: v => { if (!sample('rushgo', .6 + .4 * v)) hiss(.35, .26, 400, 4200); },
    rushEnd: () => { sample('rushend'); }, full: () => { sample('full'); },
    zap: v => { if (!sample('zap', v)) hiss(.03, .06 * v, 5200, 3000, 'bandpass'); },
    chain: () => { if (!sample('chain')) hiss(.25, .2, 6000, 900, 'bandpass'); },
    shatter: () => { hiss(.3, .35, 5200, 1400, 'bandpass'); tone(880, 220, .18, .15, 'triangle'); tone(1320, 330, .12, .1, 'triangle', .03); },
    block: v => { tone(1250, 1180, .09, .16 * v, 'sine'); tone(2500, 2400, .05, .07 * v, 'sine', .01); },
    lance: v => { hiss(.5, .3 * v, 300, 2600); tone(110, 330, .45, .18 * v, 'sawtooth'); },
    seer: v => { tone(300, 1200, 1.1, .07 * v, 'sine', 0, fx, .3); },
    snipe: v => { tone(1400, 120, .35, .4 * v, 'sawtooth'); hiss(.25, .3 * v, 3000, 400, 'lowpass'); },
    // the push: v = seconds until it leaves his hand; then the blow itself, on that frame
    gather: () => { rise('gather', 1, .34); }, push: v => { if (!sample('push', v)) { tone(70, 28, .8, .8); hiss(.6, .5, 1800, 90, 'lowpass'); } },
    reload: () => { hiss(.04, .2, 2600); hiss(.05, .24, 1700, 1700, 'bandpass', .8); tone(300, 180, .06, .12, 'square', 1.35); },
    clear: () => chord([392, 494, 587, 784], .7, .16),
    signal: () => { chord([523, 659, 784, 1047, 1319], 1.4, .13, 'sine', .11); tone(131, 131, 2, .2, 'sine', 0, fx, .4); },
    horn: () => { for (const f of [65, 98, 130.5]) tone(f, f * .97, 2.2, .22, 'sawtooth', 0, fx, .5); },
    charge: () => tone(90, 420, 1.05, .2, 'sawtooth', 0, fx, .8),
    // 0.88 things breaking, made here: wood splitting, a giant's groan, a trunk landing, rock
    crack: v => { for (let i = 0; i < 5; i++) { hiss(.05 + .05 * Math.random(), .5 * v, 2600 + 2400 * Math.random(), 500, 'bandpass', i * i * .022); } tone(190, 60, .16, .4 * v, 'square'); },
    wood: v => { tone(150, 70, .09, .5 * v, 'triangle'); hiss(.05, .3 * v, 1800, 400, 'bandpass'); },
    groan: v => { tone(74, 41, 1.3, .30 * v, 'sawtooth'); tone(111, 58, 1.1, .16 * v, 'sawtooth', .1); for (let i = 0; i < 7; i++) hiss(.03, .28 * v, 1500, 600, 'bandpass', .12 + i * .16 * (.6 + Math.random())); },
    crumble: v => { for (let i = 0; i < 6; i++) hiss(.12, .4 * v, 1300 - i * 120, 160, 'lowpass', i * .07 * (.6 + Math.random())); },
    collapse: v => { tone(58, 20, 2.4, 1.1 * v); hiss(2.6, .7 * v, 1100, 50, 'lowpass', .05); for (let i = 0; i < 9; i++) { hiss(.16, .5 * v, 1700 - i * 110, 120, 'lowpass', .15 + i * .19 * (.7 + .6 * Math.random())); } },
    timber: v => { tone(66, 26, .8, 1.0 * v); hiss(.7, .55 * v, 900, 70, 'lowpass'); hiss(.9, .22 * v, 3800, 700, 'bandpass', .04); },
    rock: v => { tone(110, 45, .2, .6 * v); for (let i = 0; i < 4; i++) hiss(.09, .4 * v, 1500 - i * 200, 200, 'lowpass', i * .05); },
    slam: () => { tone(80, 24, .9, .9); hiss(.7, .55, 1200, 60, 'lowpass'); },
    // 0.56 the Almighty, the reflect, the fists (recorded layers + a coded body, so they always sound even before the files load)
    wardOn: () => { sample('wardon'); },
    almighty: v => { if (!sample('almighty', v, 1.18 - .22 * v)) { tone(55, 22, 1.3, .9 * v, 'sine'); hiss(.9, .6 * v, 2400, 70, 'lowpass'); } },   // (longer held = deeper)
    reflect: v => { if (!sample('reflect', v)) tone(1100, 700, .18, .2 * v, 'triangle'); },
    tell: v => { rise('tell', v, .45); },   // (the Hollow Choir's, before a note; a trooper's fist has warnBlow now)
    strike: v => { if (!sample('strike', .5 + .5 * v, 1.15 - .25 * v)) hiss(.25, .3 * v, 500, 3800); },
    boom: v => { if (!sample('boom', v, 1.15 - .2 * v)) { tone(70, 24, .9, .9 * v); hiss(.7, .6 * v, 3000, 80, 'lowpass'); } },
    // 0.66 the spells: a word being said, fire, the line, time stopping and starting again
    cast: () => { sample('cast'); },
    ember: v => { if (!sample('embergo', v, 1.25 - .3 * v)) hiss(.45, .36 * v, 700, 2600, 'bandpass', 0, 1.2); },
    emberHit: v => { if (!sample('emberhit', v, 1.2 - .25 * v)) hiss(.35, .5 * v, 2400, 260, 'lowpass'); },
    thread: v => { if (!sample('thread', v)) hiss(.12, .2 * v, 2600, 5200, 'bandpass'); }, threadEnd: v => { sample('threadend', v); },
    still: () => { dest = clear; sample('still'); }, stillRise: () => { dest = clear; rise('stillrise', 1, 1); },   // (1 s before time starts again: game/spellfx.js)
    stillEnd: () => { dest = clear; if (!sample('stillend')) tone(60, 520, .22, .3, 'sine'); },
    swap: () => tone(740, 990, .07, .08, 'triangle'), dry: () => { tone(210, 150, .12, .12, 'square'); },
    win: () => { chord([392, 523, 659, 784], 2.4, .16, 'triangle', .22); chord([196, 262, 330], 3, .12, 'sine', 0); },
  };
  // a sound; at = where in the world it happens: quieter with distance, and on the side it is on
  function play(name, vol = 1, at = null) { log?.(name, vol); if (!ac || muted || ac.state !== 'running' || vol < .03 || !SOUNDS[name]) return; dest = null;
    if (at && ear) { const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz); vol *= 1 / (1 + Math.max(0, d - 3) / 16); if (vol < .03) return;
      if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / Math.max(4, d))); p.connect(fx); dest = p; } }
    try { SOUNDS[name](Math.min(1, vol)); } finally { dest = null; } }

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
    play, toggle, set log(f) { log = f; }, get held() { return Object.fromEntries(Object.entries(held).map(([n, h]) => [n, h.k])); }, get loaded() { return Object.keys(BUF).length + Object.values(HELD).filter(h => h.buf).length; }, get state() { return ac?.state; },   // (log, held, loaded, state: for tests/sound.py)
    get muted() { return muted; },
    // s = { speed, air, ground, fight, night }
    update(dt, s) {
      if (!ac || ac.state !== 'running') return; ear = s.ear || ear; powers(s.powers || {});
      heat = s.fight ? 1 : Math.max(0, heat - dt * .18);
      if (nextT < ac.currentTime) nextT = ac.currentTime + .05; schedule();
      if (s.ground && s.speed > .6) { stride += s.speed * dt; const len = s.speed > 5 ? 1.9 : 1.1; if (stride > len) { stride -= len; play('step', .5 + s.speed * .07); } } else stride = .8;
      if (s.rush && Math.random() < dt * 7) play('zap', .5 + Math.random() * .4);   // (0.46 the Rush crackles while it lasts)
      if (wasAir && s.ground) play('land'); if (!wasAir && !s.ground) play('jump'); wasAir = !s.ground;
      windG.gain.value += ((s.air ? .12 + .3 * (s.airK ?? .3) : .045) - windG.gain.value) * Math.min(1, dt * 3);
      if (!s.night && heat < .2 && (birdT -= dt) < 0) { birdT = 3 + Math.random() * 7; const f = 2200 + Math.random() * 1400; for (let i = 0; i < 2 + Math.random() * 3; i++) tone(f, f * (1.15 + Math.random() * .2), .07, .025, 'sine', i * .11, music); }
    } };
}
