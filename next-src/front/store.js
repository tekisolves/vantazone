// WHO IS PLAYING, and everything they have chosen. There is no server yet, so all of it lives on this device (localStorage), in the same keys the game itself reads:
// what you pick in the menu IS what you play. A password would protect nothing here, so none is asked for. When there is a server, `me` is the record it will want.
//   vz_people  { cur, all: { id: { me, data } } }     data = that person's copy of KEYS while somebody else is playing
import { clean } from '../src/world/lookdata.js';
const KEYS = ['vz_look', 'vz_loadout', 'vz_spells', 'vz_form', 'vz_kits', 'vz_hud', 'vz_set', 'vz_sens', 'vz_pace', 'vz_tips', 'vznView', 'vznMute', 'vznNextEx', 'vznNextWarden', 'vznChoir', 'vznVoice', 'vznStory', 'vz_last', 'vz_ui'];
export const REGIONS = { eu: 'Europe', af: 'Africa', na: 'North America', sa: 'South America', as: 'Asia', oc: 'Oceania', me: 'Middle East' };
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch (e) { return false; } };
export const load = (k, d) => { try { const v = JSON.parse(get(k)); return v ?? d; } catch (e) { return d; } }, save = (k, v) => put(k, JSON.stringify(v)), raw = get, rawSet = put;

const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % 32]).join('');
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) : '';
// a signature: up to 40 strokes of [x, y, x, y ...], 0..1000 across and 0..360 down
const sign = s => Array.isArray(s) ? s.slice(0, 40).filter(Array.isArray).map(l => l.slice(0, 400).map(n => Math.max(0, Math.min(1000, Math.round(+n || 0))))).filter(l => l.length >= 2) : [];
export const cleanMe = m => ({ id: /^VZ-[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(m?.id) ? m.id : `VZ-${rnd(4)}-${rnd(4)}`, name: str(m?.name, 18) || 'Courier', region: Object.hasOwn(REGIONS, m?.region) ? m.region : 'eu', cross: m?.cross !== false, talk: ['all', 'friends', 'off'].includes(m?.talk) ? m.talk : 'friends', mail: str(m?.mail, 80), sign: sign(m?.sign), made: Number.isFinite(m?.made) ? m.made : Date.now(), guest: !!m?.guest, setup: !!m?.setup });
let P = (() => { const p = load('vz_people', null), all = {}; if (p && typeof p.all === 'object') for (const k in p.all) { const m = cleanMe(p.all[k]?.me); all[m.id] = { me: m, data: p.all[k]?.data || null }; } return { cur: Object.hasOwn(all, p?.cur || '') ? p.cur : null, last: p?.last, all }; })();
const keep = () => save('vz_people', P);
export const me = () => P.cur ? P.all[P.cur].me : null, people = () => Object.values(P.all).map(p => p.me), last = () => P.all[P.last]?.me || null;
export const setMe = o => { if (!P.cur) return; P.all[P.cur].me = cleanMe({ ...me(), ...o }); keep(); };
const snap = () => Object.fromEntries(KEYS.map(k => [k, get(k)]).filter(e => e[1] != null)), lay = d => { for (const k of KEYS) put(k, d?.[k] ?? null); };
export function enter(id) { if (!Object.hasOwn(P.all, id)) return; const from = P.last; if (from && from !== id && P.all[from]) { P.all[from].data = snap(); lay(P.all[id].data); } P.all[id].data = null; P.cur = P.last = id; keep(); }
export function make(m) { const n = cleanMe(m); const first = !Object.keys(P.all).length; P.all[n.id] = { me: n, data: first ? null : {} }; enter(n.id); return n; }      // (the first person keeps whatever this device already had: nobody loses their progress to an update)
export const leave = () => { P.cur = null; keep(); };
export function forget(id) { const was = P.cur === id || P.last === id; delete P.all[id]; if (was) { lay({}); P.cur = null; P.last = null; } keep(); }

// THE CARRY CODE: everything above as one line of text, to take to another device. Reading one back trusts nothing in it: only keys we know, of a sane size, that parse
export function carry() { const d = snap(); return 'VZ1.' + btoa(unescape(encodeURIComponent(JSON.stringify({ me: me(), d })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function arrive(code) { const t = String(code).replace(/\s/g, ''); if (!t.startsWith('VZ1.') || t.length > 60000) throw new Error('That is not a carry code. It starts with VZ1.'); let o; try { o = JSON.parse(decodeURIComponent(escape(atob(t.slice(4).replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { throw new Error('Part of the code is missing. Copy all of it and try again.'); }
  const m = cleanMe(o.me), d = {}; for (const k of KEYS) { const v = o.d?.[k]; if (typeof v !== 'string' || v.length > 20000) continue; if (k === 'vz_look') { try { d[k] = JSON.stringify(clean(JSON.parse(v))); } catch (e) {} } else if (/^(vznMute|vznView|vz_sens|vz_form|vznStory|vznNextWarden|vznChoir|vznVoice)$/.test(k)) { if (/^[\w.-]{1,40}$/.test(v)) d[k] = v; } else { try { JSON.parse(v); d[k] = v; } catch (e) {} } }
  if (P.last && P.last !== m.id && P.all[P.last]) P.all[P.last].data = snap(); P.all[m.id] = { me: m, data: null }; lay(d); P.cur = P.last = m.id; keep(); return m; }
// how far this person has come, read from the game's own saves
export const progress = () => { const b = load('vznNextEx', {})?.b; return { signals: Array.isArray(b) ? Math.min(9, b.length) : 0, of: 9 }; };
