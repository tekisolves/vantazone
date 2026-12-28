// THE RUNNER v3's PAGE ON ITS OWN, to look at outside the game. It is the game's own next/?runner with every file it needs packed inside.
// Build: npx vite build --config tools/runner3/card/vite.config.js   ->  tools/runner3/card/dist (index.html + pack.js)
import { FileToolsOptions } from '@babylonjs/core/Misc/fileTools';
const FILES = window.PACK, name = u => String(u).split('?')[0].split('/').pop(), bytes = n => Uint8Array.from(atob(FILES[n]), c => c.charCodeAt(0)).buffer;
globalThis.VZ_RUNNER = true;                                            // (heroes.js, main.js, packs.js: his page, and the plain pictures)
{ const old = FileToolsOptions.PreprocessUrl; FileToolsOptions.PreprocessUrl = u => FILES[name(u)] && /\.webp$/.test(name(u)) ? 'data:image/webp;base64,' + FILES[name(u)] : old ? old(u) : u; }
const net = window.fetch; window.fetch = (u, o) => FILES[name(u?.url || u)] ? Promise.resolve(new Response(bytes(name(u?.url || u)))) : net(u, o);
const Real = window.XMLHttpRequest; window.XMLHttpRequest = class extends EventTarget { constructor() { super(); this.readyState = 0; this.status = 0; this.responseType = ''; this.response = null; this.responseURL = ''; }
  open(_, u) { this.u = u; if (!FILES[name(u)]) { this.real = new Real(); return this.real.open(_, u); } this.readyState = 1; } setRequestHeader() {} getResponseHeader() { return null; } overrideMimeType() {} abort() {}
  send() { if (this.real) { this.real.responseType = this.responseType; for (const e of ['readystatechange', 'load', 'loadend', 'error']) this.real.addEventListener(e, () => { this.readyState = this.real.readyState; this.status = this.real.status; this.response = this.real.response; this.fire(e); }); return this.real.send(); }
    setTimeout(() => { this.status = 200; this.statusText = 'OK'; this.responseURL = this.u; this.response = bytes(name(this.u)); this.readyState = 4; this.fire('readystatechange'); this.fire('load'); this.fire('loadend'); }, 0); }
  fire(e) { const ev = new Event(e); this['on' + e]?.(ev); this.dispatchEvent(ev); } get responseText() { return ''; } };
setTimeout(() => import('../../../src/main.js').catch(e => { console.error(e); const l = document.getElementById('load'); if (l) l.textContent = 'He could not load: ' + e.message; }), 60);
