// HENA'S SHOWCASE AS ONE FILE, to look at outside the game. It runs the game's own src/henaShow.js with every file it needs packed inside.
// Build: npx vite build && npx vite build --config tools/beast/hena/card/vite.config.js   ->  tools/beast/hena/card/dist/index.html
import { Engine } from '@babylonjs/core/Engines/engine';
import { FileToolsOptions } from '@babylonjs/core/Misc/fileTools';
import { packs } from '../../../../src/style/packs.js';
import { CAPS } from '../../../../src/style/caps.js';
import { henaShow } from '../../../../src/henaShow.js';
const FILES = window.PACK, name = u => String(u).split('?')[0].split('/').pop(), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, open = {}, bytes = n => open[n] || raw(FILES[n]);
const unzip = () => Promise.all(Object.keys(FILES).filter(n => FILES[n][0] === '~').map(async n => { open[n] = await new Response(new Blob([raw(FILES[n].slice(1))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); FILES[n] = '-'; }));
{ const net = window.fetch.bind(window); window.fetch = (u, o) => { const n = name(u?.url || u); return FILES[n] ? Promise.resolve(new Response(bytes(n), { status: 200, headers: { 'Content-Type': /json$/.test(n) ? 'application/json' : 'application/octet-stream' } })) : net(u, o); }; }
packs.tried = Promise.resolve(false);                                  // (the plain pictures, not the packed ones: those need extra files)
{ const old = FileToolsOptions.PreprocessUrl; FileToolsOptions.PreprocessUrl = u => FILES[name(u)] && /\.webp$/.test(name(u)) ? 'data:image/webp;base64,' + FILES[name(u)] : old ? old(u) : u; }
// a stand-in for the browser's file loader: answers from the pack, never from the network
const Real = window.XMLHttpRequest; window.XMLHttpRequest = class extends EventTarget { constructor() { super(); this.readyState = 0; this.status = 0; this.responseType = ''; this.response = null; this.responseURL = ''; }
  open(_, u) { this.u = u; if (!FILES[name(u)]) { this.real = new Real(); return this.real.open(_, u); } this.readyState = 1; } setRequestHeader() {} getResponseHeader() { return null; } overrideMimeType() {} abort() {}
  send() { if (this.real) { this.real.responseType = this.responseType; for (const e of ['readystatechange', 'load', 'loadend', 'error']) this.real.addEventListener(e, () => { this.readyState = this.real.readyState; this.status = this.real.status; this.response = this.real.response; this.fire(e); }); return this.real.send(); }
    setTimeout(() => { this.status = 200; this.statusText = 'OK'; this.responseURL = this.u; this.response = bytes(name(this.u)); this.readyState = 4; this.fire('readystatechange'); this.fire('load'); this.fire('loadend'); }, 0); }
  fire(e) { const ev = new Event(e); this['on' + e]?.(ev); this.dispatchEvent(ev); } get responseText() { return ''; } };
async function go() {
  await unzip();
  const c = document.getElementById('c'), phone = matchMedia('(pointer:coarse)').matches, engine = new Engine(c, true, { stencil: true, powerPreference: 'high-performance' }), tier = phone ? { name: 'LOW', phone: true, shadows: false } : { name: 'MID', phone: false, shadows: true };
  CAPS.lowp = !engine.getCaps().highPrecisionShaderSupported; let sharp = Math.min(devicePixelRatio || 1, phone ? 1.4 : 1.5); engine.setHardwareScalingLevel(1 / sharp);
  const scene = await henaShow(engine, tier, { assets: './', bin: bytes('hena.bin'), skreeGlb: 'skree.glb', sfx: Object.fromEntries(['hena_song.mp3', 'hena_cry.mp3', 'hena_laugh.mp3', 'hena_theme.mp3', 'boom.mp3', 'gather.mp3', 'clink0.mp3', 'jump.mp3', 'land.mp3'].map(n => [n, bytes(n)])) });
  engine.runRenderLoop(() => scene.render()); addEventListener('resize', () => engine.resize()); document.getElementById('wait').remove(); window.READY = scene.show;
  // slower machine: fewer pixels, same detail. It looks at a whole 3 seconds before deciding, only ever steps DOWN after the start, and stops after a few steps:
  // a picture that keeps changing size looks like a glitch
  let steps = 0; const look = setInterval(() => { if (document.hidden) return; const f = engine.getFps(); if (f < 42 && sharp > .6 && steps < 5) { sharp *= f < 28 ? .75 : .86; steps++; engine.setHardwareScalingLevel(1 / sharp); } else if (f >= 42 || steps >= 5) { if (++steps > 6) clearInterval(look); } }, 3000);
}
setTimeout(() => go().catch(e => { console.error(e); document.getElementById('wait').textContent = 'Hena could not load: ' + e.message; }), 60);
