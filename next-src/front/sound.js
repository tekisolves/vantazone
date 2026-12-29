// THE MENU'S SOUND. Moving through it plays real notes from the Runner's own theme (his mbira: D, A, D), choosing something plays the sounds of the game. Files: front/public/front/snd and next/sfx
import { load } from './store.js';
import { DEFAULTS } from '../src/prefs.js';
let ac, out, sfx, mus, tag, loop, buf = {}, step = 0, lastT = 0, on = false;
const FILES = { n0: 'front/snd/note0.mp3', n1: 'front/snd/note1.mp3', n2: 'front/snd/note2.mp3', n3: 'front/snd/note3.mp3', arrive: 'front/snd/arrive.mp3', signed: 'front/snd/signed.mp3', in: 'next/sfx/cellin.mp3', out: 'next/sfx/cellout.mp3', go: 'next/sfx/rushgo.mp3', cast: 'next/sfx/cast.mp3', no: 'next/sfx/hush0.mp3' };
const muted = () => { try { return localStorage.vznMute === '1'; } catch (e) { return false; } }, prefs = () => ({ ...DEFAULTS, ...load('vz_set', {}) });
export function volume() { if (!ac) return; const p = prefs(), t = ac.currentTime; out.gain.setTargetAtTime(muted() ? 0 : p.master, t, .04); sfx.gain.setTargetAtTime(p.sfx, t, .04); mus.gain.setTargetAtTime(p.music * .7, t, .08); }
// a browser lets sound start only after a tap or a key: this runs on the first one
export function wake() { if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); const c = ac.createDynamicsCompressor(); c.connect(ac.destination); out = ac.createGain(); out.connect(c); sfx = ac.createGain(); sfx.connect(out); mus = ac.createGain(); mus.connect(out); mus.gain.value = 0; volume();
  for (const k in FILES) fetch(FILES[k]).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ac.decodeAudioData(b)).then(b => { buf[k] = b; }).catch(() => {}); music(); }
// his theme once, then the calm loop for as long as you like
function music() { if (on || !ac) return; on = true; tag = new Audio('front/snd/theme.mp3'); tag.preload = 'auto'; ac.createMediaElementSource(tag).connect(mus); tag.onended = calm; tag.play().catch(() => { on = false; }); }
async function calm() { const get = u => fetch(u).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)); try { const b = await get('front/snd/calm.ogg').catch(() => get('front/snd/calm.m4a')); loop = ac.createBufferSource(); loop.buffer = b; loop.loop = true; const g = ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1.3, ac.currentTime, 1.2); loop.connect(g); g.connect(mus); loop.start(); } catch (e) {} }
export function play(k, v = 1, rate = 1) { if (!ac || ac.state !== 'running' || !buf[k]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(sfx); s.start(); }
export function move() { const t = performance.now(); if (t - lastT < 70) return; lastT = t; play('n' + [0, 1, 2, 1][step++ % 4], .34); }      // the spark: three notes that never finish
export const quiet = d => { if (ac) mus.gain.setTargetAtTime(0, ac.currentTime, d); };
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { tag?.pause(); ac.suspend(); } else { ac.resume(); if (tag && !tag.ended) tag.play().catch(() => {}); } });
