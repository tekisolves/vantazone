// SETTINGS THE MENU WRITES AND THE GAME READS (0.122). One saved object, vz_set. A new setting = one line here, one in front/app.js, and the place that uses it.
export const DEFAULTS = { quality: 'auto', master: .8, music: .6, sfx: 1, shake: 1, invert: false };
const RANGE = { master: 1, music: 1, sfx: 1, shake: 1.5 };
export function readPrefs() { const o = { ...DEFAULTS }; try { const s = JSON.parse(localStorage.getItem('vz_set') || '{}'); if (['auto', 'low', 'mid', 'high'].includes(s.quality)) o.quality = s.quality; for (const k in RANGE) if (Number.isFinite(s[k])) o[k] = Math.max(0, Math.min(RANGE[k], s[k])); o.invert = !!s.invert; } catch (e) {} return o; }
export const PREFS = readPrefs();
