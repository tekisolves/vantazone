// THE RUNNER v5's SANDBOX ON ITS OWN, to look at outside the game: the game's own next/?runner, with every file it needs brought by loader.js instead of the network.
// Build: npx vite build --config tools/runner5/play/vite.config.js   ->  tools/runner5/play/dist
import { FileToolsOptions } from '@babylonjs/core/Misc/fileTools';
const has = window.VZnames, name = u => { const n = String(u).split('?')[0].split('/').pop(); return has.has(n) ? n : n.replace('.webp', '_s.webp'); };      // (the big cloth pictures are not here: the phone's own size stands in)
const bytes = async n => { if (!window.PACK[n]) await window.VZlater; return window.VZbytes(n); };
globalThis.VZ_RUNNER = true; globalThis.VZ_PAGE = window.VZpage;                                            // (heroes.js, main.js, packs.js: his page, and the plain pictures)
{ const old = FileToolsOptions.PreprocessUrl; FileToolsOptions.PreprocessUrl = u => /\.webp$/.test(name(u)) && window.PACK[name(u)] ? 'data:image/webp;base64,' + window.PACK[name(u)] : old ? old(u) : u; }
const net = window.fetch; window.fetch = (u, o) => has.has(name(u?.url || u)) ? bytes(name(u?.url || u)).then(b => new Response(b)) : net(u, o);
const Real = window.XMLHttpRequest; window.XMLHttpRequest = class extends EventTarget { constructor() { super(); this.readyState = 0; this.status = 0; this.responseType = ''; this.response = null; this.responseURL = ''; }
  open(_, u) { this.u = u; if (!has.has(name(u))) { this.real = new Real(); return this.real.open(_, u); } this.readyState = 1; } setRequestHeader() {} getResponseHeader() { return null; } overrideMimeType() {} abort() {}
  send() { if (this.real) { this.real.responseType = this.responseType; for (const e of ['readystatechange', 'load', 'loadend', 'error']) this.real.addEventListener(e, () => { this.readyState = this.real.readyState; this.status = this.real.status; this.response = this.real.response; this.fire(e); }); return this.real.send(); }
    bytes(name(this.u)).then(b => { this.status = 200; this.statusText = 'OK'; this.responseURL = this.u; this.response = b; this.readyState = 4; this.fire('readystatechange'); this.fire('load'); this.fire('loadend'); }, window.VZstuck); }
  fire(e) { const ev = new Event(e); this['on' + e]?.(ev); this.dispatchEvent(ev); } get responseText() { return ''; } };
setTimeout(() => import('../../../src/main.js').catch(window.VZstuck), 30);
