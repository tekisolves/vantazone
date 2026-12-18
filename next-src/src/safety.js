// SAFETY (0.48): the game must never stop. Ever.
//
// Why this exists: Babylon runs each frame, then asks the browser for the next one. If anything throws during a
// frame, the "ask for the next one" step never runs and the game freezes for good on every device (that was the
// crash: one bad frame = dead game). So:
//   1. every per-frame callback (every Babylon observable: before render, after animations, camera, ...) runs inside
//      its own try/catch: if one system fails, that system skips ONE frame and everything else carries on;
//   2. the render loop itself is wrapped the same way (main.js uses safeFrame);
//   3. guard(name, fn) lets the game's own update split its systems (player, combat, nature...) so one can't block the rest;
//   4. every error is counted and kept (last 20, with stack, in localStorage 'vznErrors') and a small code shows in the
//      corner for a few seconds (e.g. "E3 player"), so if it ever happens on a phone we can read the exact cause;
//   5. errors outside frames (timers, loading promises) are caught too (window error / unhandledrejection).
// Cost: one function call per callback per frame; nothing measurable.
import { Observable } from '@babylonjs/core/Misc/observable';

const LOG_KEY = 'vznErrors', seen = new Map();
export const SAFE = { count: 0, last: null, list: [] };
let badge = null, badgeT = 0;

function show(code) {
  try {
    if (!badge) { badge = document.createElement('div'); badge.id = 'vzErr';
      badge.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;font:600 11px/1.2 system-ui,sans-serif;letter-spacing:.06em;color:#fff;background:rgba(150,20,30,.72);padding:4px 7px;border-radius:4px;pointer-events:none;opacity:0;transition:opacity .3s';
      document.body.appendChild(badge); }
    badge.textContent = code; badge.style.opacity = 1; clearTimeout(badgeT); badgeT = setTimeout(() => { if (badge) badge.style.opacity = 0; }, 4000);
  } catch (e) { /* the badge is a nicety: never let it be the problem */ }
}

export function report(err, where = '?', raise = true) {   // (raise = false: an event worth logging, not a bug: no page error)
  try {
    SAFE.count++;
    const msg = String(err?.message ?? err).slice(0, 200), key = where + '|' + msg, n = (seen.get(key) || 0) + 1; seen.set(key, n);
    const item = { where, msg, stack: String(err?.stack ?? '').slice(0, 900), n, t: new Date().toISOString(), v: window.VZN?.VERSION };
    SAFE.last = item;
    if (n === 1 || n === 10 || n === 100 || n % 1000 === 0) {     // (a repeating error is logged a few times, not 60 times a second)
      SAFE.list.push(item); if (SAFE.list.length > 20) SAFE.list.shift();
      try { localStorage.setItem(LOG_KEY, JSON.stringify(SAFE.list)); } catch (e) { }
      console.error('[VZ safe]', where, err);
      // re-raised OUTSIDE the frame (a timer can't stop the game): tests and the browser console still see it as a page error
      if (raise && err && typeof err === 'object' && !err.__vzSeen) { try { err.__vzSeen = true; } catch (e) { } setTimeout(() => { throw err; }); }
      show('E' + SAFE.count + ' ' + where);
    }
  } catch (e) { }
}

// run fn, never throw. Returns fn's value, or undefined if it failed.
export function guard(where, fn) { try { return fn(); } catch (e) { report(e, where); } }

// 1. every observable callback gets its own try/catch
let installed = false;
export function installSafety() {
  if (installed) return; installed = true;
  const P = Observable.prototype, add0 = P.add, rc0 = P.removeCallback;
  P.add = function (cb, ...rest) {
    if (!cb || cb.__vzSafe) return add0.call(this, cb, ...rest);
    const w = function (...a) { try { return cb.apply(this, a); } catch (e) { report(e, cb.name || 'frame'); } };
    w.__vzSafe = true; w.__orig = cb;
    return add0.call(this, w, ...rest);
  };
  // removeCallback(original) must still find the wrapped observer
  P.removeCallback = function (cb, scope) {
    for (const o of this._observers) if (!o._willBeUnregistered && o.callback && o.callback.__orig === cb && (!scope || scope === o.scope)) { this._deferUnregister(o); return true; }
    return rc0.call(this, cb, scope);
  };
  // 5. outside frames
  addEventListener('error', e => { if (!e.error?.__vzSeen) report(e.error || e.message, 'window'); });
  addEventListener('unhandledrejection', e => report(e.reason, 'promise'));
}

// 2. one render-loop frame that can't kill the loop
export function safeFrame(fn) { return () => { try { fn(); } catch (e) { report(e, 'render'); } }; }

// finite-number check for the hero's state (NaN anywhere spreads to the camera and the world goes blank)
export const finite = (...v) => v.every(x => typeof x !== 'number' || Number.isFinite(x));
