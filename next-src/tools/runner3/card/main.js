// THE RUNNER v3's PAGE ON ITS OWN, to look at outside the game. It is the game's own next/?runner with every file it needs packed inside.
// Build: npx vite build --config tools/runner3/card/vite.config.js   ->  tools/runner3/card/dist (index.html)
import { FileToolsOptions } from '@babylonjs/core/Misc/fileTools';
const FILES = window.PACK, name = u => String(u).split('?')[0].split('/').pop(), raw = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
// (models are zipped: '~' in front)
const bytes = async n => FILES[n][0] === '~' ? new Response(new Blob([raw(FILES[n].slice(1))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw(FILES[n]).buffer;
globalThis.VZ_RUNNER = true;                                            // (heroes.js, main.js, packs.js: his page, and the plain pictures)
{ const old = FileToolsOptions.PreprocessUrl; FileToolsOptions.PreprocessUrl = u => FILES[name(u)] && /\.webp$/.test(name(u)) ? 'data:image/webp;base64,' + FILES[name(u)] : old ? old(u) : u; }
const net = window.fetch; window.fetch = (u, o) => FILES[name(u?.url || u)] ? bytes(name(u?.url || u)).then(b => new Response(b)) : net(u, o);
const Real = window.XMLHttpRequest; window.XMLHttpRequest = class extends EventTarget { constructor() { super(); this.readyState = 0; this.status = 0; this.responseType = ''; this.response = null; this.responseURL = ''; }
  open(_, u) { this.u = u; if (!FILES[name(u)]) { this.real = new Real(); return this.real.open(_, u); } this.readyState = 1; } setRequestHeader() {} getResponseHeader() { return null; } overrideMimeType() {} abort() {}
  send() { if (this.real) { this.real.responseType = this.responseType; for (const e of ['readystatechange', 'load', 'loadend', 'error']) this.real.addEventListener(e, () => { this.readyState = this.real.readyState; this.status = this.real.status; this.response = this.real.response; this.fire(e); }); return this.real.send(); }
    bytes(name(this.u)).then(b => { this.status = 200; this.statusText = 'OK'; this.responseURL = this.u; this.response = b; this.readyState = 4; this.fire('readystatechange'); this.fire('load'); this.fire('loadend'); }, stuck); }
  fire(e) { const ev = new Event(e); this['on' + e]?.(ev); this.dispatchEvent(ev); } get responseText() { return ''; } };
// Never a silent loading screen: if he fails to load, or takes far too long, say so and offer another go
function stuck(e) { if (window.VZN?.ready) return; console.error(e); const l = document.querySelector('#load .s'); if (!l) return; l.innerHTML = ''; const t = document.createElement('div'), b = document.createElement('button'); t.textContent = e?.message ? 'He could not load: ' + e.message : 'This is taking longer than it should'; b.textContent = 'Try again';
  t.style.cssText = 'letter-spacing:.02em;font-size:14px;max-width:300px;text-align:center;line-height:1.4'; b.style.cssText = 'display:block;margin:16px auto 0;padding:14px 22px;border:0;background:#1fc8ff;color:#06131c;font:600 15px sans-serif'; b.onclick = () => location.reload(); l.append(t, b); }
setTimeout(() => import('../../../src/main.js').catch(stuck), 60); setTimeout(stuck, 60000);
