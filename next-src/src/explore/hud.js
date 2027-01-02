// EXPLORE HUD (plain HTML/canvas on top of the game, cheap on phones):
//  - COMPASS strip at the top (like Fortnite / Skyrim): N E S W, beacons as diamonds (cyan = still to find)
//  - ZONE name when you walk into a new area, BANNER for big moments ("BEACON 3/8")
//  - STAMINA ring by the crosshair, only shown while it's being used or refilling (BotW)
//  - MAP (M key, or tap the compass): the whole island from above, north up, you as an arrow, beacons with names
// Found beacons are saved on the device (localStorage), like the first build.
import { PLACES } from './strongholds.js';
import { POSTS, MASTS } from './watchPlan.js';
import { T, EXW, X0, SPAN, TILE_TH, groundCol, CITY, RELAY, GROVE, FARM, SOLAR, RIVER, inRect, rectD, polyD, mountAt, forestK } from './land.js';
import { INK, TYPE, MOTION, ZONES as ZN, WORDS, slash, vt, installIdentity } from '../style/identity.js';
// 0.43: health, weapon, moves, options live in game/hud.js; this file adds what belongs to the open world, plus the SMALL MAP
// (top left, turns with you, the open ring's shape) and the nearest signal. The small foreign line is Vantic (LANGUAGE.md).
// 0.9.0: styled by the VANTA ZONE identity (IDENTITY.md): condensed display type, a Vantic line, the slash panel,
// signal cyan for objectives, ember for north/danger, halo gold for you. Motion = ma: a quick cut in, a real hold, a slow leave.
const ZONES = ZN.map(z => z[0]);
function region(x, y) {   // (tiles) same rules as the first build
  if (rectD(x, y, CITY) < 2) return 0; if (Math.hypot(x - RELAY.x, y - RELAY.y) < 12) return 1; if (Math.hypot(x - GROVE.x, y - GROVE.y) < 11) return 2;
  if (inRect(x, y, FARM, 2)) return 3; if (inRect(x, y, SOLAR, 3)) return 4; if (x > 136 && y > 124) return 5; if (polyD(x, y, RIVER) < 9) return 6;
  if (mountAt(x, y) > 1.5) return 8; if (forestK(x, y) > .25) return 7; return 9; }

const CSS = `
#xhud{position:fixed;inset:0;pointer-events:none;font-family:${TYPE.display};color:${INK.bone};z-index:5}
#xcomp{position:absolute;top:10px;left:50%;transform:translateX(-50%);width:min(56vw,520px);height:30px;pointer-events:auto;cursor:pointer;
  -webkit-mask:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent);mask:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent)}
/* ZONE: number + drawn line, the name, the Vantic line. Enters with the slash wipe, holds, leaves slowly */
#xzone{position:absolute;top:50px;left:50%;transform:translateX(-50%);text-align:center;opacity:0;transition:opacity ${MOTION.outMs}ms ${MOTION.fade}}
#xzone .no{display:flex;align-items:center;justify-content:center;gap:10px;font:500 10px ${TYPE.mono};letter-spacing:.28em;color:${INK.bone};-webkit-text-stroke:3px ${INK.vanta};paint-order:stroke fill}
#xzone .no i{display:block;height:1px;width:0;background:${INK.bone};box-shadow:0 0 0 1px ${INK.vanta};transition:width 600ms ${MOTION.cut}}
#xzone .en{font:700 38px/1 ${TYPE.display};letter-spacing:.07em;margin-top:6px;-webkit-text-stroke:5px ${INK.vanta};paint-order:stroke fill;padding:2px 4px;clip-path:inset(0 100% 0 0);transition:clip-path ${MOTION.inMs}ms ${MOTION.cut}}
#xzone .jp{font-size:19px;line-height:1;letter-spacing:.2em;margin-top:8px;padding-left:.2em;color:${INK.bone};opacity:0;transition:opacity 400ms ${MOTION.fade} 140ms;-webkit-text-stroke:3px ${INK.vanta};paint-order:stroke fill}
#xzone.on{opacity:1;transition:none}#xzone.on .no i{width:54px}#xzone.on .en{clip-path:inset(0 0 0 0)}#xzone.on .jp{opacity:.85}
/* BANNER: a slash panel, signal edge, title + Vantic + detail */
#xban{position:absolute;top:28%;left:50%;transform:translate(-50%,-50%);opacity:0;transition:opacity ${MOTION.outMs}ms ${MOTION.fade}}
#xban .p{background:${INK.panel};clip-path:${slash(16)};padding:12px 40px 12px 34px;border-left:0;position:relative;text-align:left;min-width:240px;
  transform:translateX(-24px);transition:transform 260ms ${MOTION.cut}}
#xban .p::before{content:'';position:absolute;left:14px;top:0;bottom:0;width:4px;background:${INK.signal};clip-path:${slash(3)}}
#xban .t{font:800 30px/1 ${TYPE.display};letter-spacing:.08em;color:${INK.signal}}
#xban .j{font-size:16px;line-height:1;letter-spacing:.16em;color:${INK.bone};opacity:.85;margin-top:8px}
#xban .d{font:500 11px ${TYPE.mono};letter-spacing:.16em;color:${INK.bone};opacity:.6;margin-top:6px}
#xban.on{opacity:1;transition:none}#xban.on .p{transform:none}
#xst{position:absolute;left:calc(50% + 34px);top:calc(50% - 22px);width:44px;height:44px;opacity:0;transition:opacity .4s}
#xmap{position:absolute;inset:0;background:rgba(11,10,16,.82);display:none;align-items:center;justify-content:center;flex-direction:column;pointer-events:auto}
#xmap canvas{width:min(86vh,86vw);height:min(86vh,86vw);box-shadow:0 8px 40px #000}
#xmap div{margin-top:10px;font:500 12px ${TYPE.mono};letter-spacing:.18em;color:${INK.bone};opacity:.85}
#mini canvas{width:100%;height:100%;display:block}
@media (max-height:420px){#xzone{top:42px}#xzone .en{font-size:24px}#xban .t{font-size:22px}}`;

export function makeExploreHud(beacons, player, hud, input, combat) {
  installIdentity(); const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'xhud';
  root.innerHTML = '<canvas id="xcomp"></canvas><div id="xzone"></div><div id="xban"></div><canvas id="xst" width="88" height="88"></canvas><div id="xmap"><canvas width="768" height="768"></canvas><div></div></div>';
  document.body.appendChild(root);
  const comp = root.querySelector('#xcomp'), cg = comp.getContext('2d'), zone = root.querySelector('#xzone'), ban = root.querySelector('#xban'),
    stc = root.querySelector('#xst'), sg = stc.getContext('2d'), map = root.querySelector('#xmap'), mc = map.querySelector('canvas'), mg = mc.getContext('2d'), ml = map.querySelector('div');

  // saved progress
  let found = []; try { found = JSON.parse(localStorage.vznNextEx || '{}').b || []; } catch (e) { }
  for (const b of beacons) b.found = found.includes(b.i);
  const save = () => { try { localStorage.vznNextEx = JSON.stringify({ b: found }); } catch (e) { } };
  const showCount = () => hud.signals(found.length, beacons.length); showCount();
  // banner(title, detail, vantic): the slash panel. Re-triggered by removing the class for a frame (the cut replays)
  let banT = 0; const banner = (a, b = '', j = '') => { ban.innerHTML = `<div class="p"><div class="t">${a}</div>${j ? `<div class="j">${vt(j)}</div>` : ''}${b ? `<div class="d">${b}</div>` : ''}</div>`;
    ban.classList.remove('on'); void ban.offsetWidth; ban.classList.add('on'); banT = 2.8; };

  // the map picture is drawn once (ground colours from the same height field), then beacons + you on top each time it opens
  const base = document.createElement('canvas'); base.width = base.height = SPAN; const bg = base.getContext('2d'), img = bg.createImageData(SPAN, SPAN);   // (0.46: the whole island, X0..EXW)
  for (let j = 0; j < SPAN; j++) for (let i = 0; i < SPAN; i++) { const x = i + X0, y = j + X0, h = TILE_TH(x, y), sl = Math.hypot(TILE_TH(x + 1, y) - h, TILE_TH(x, y + 1) - h);
    let c = groundCol(x, y, h, sl); if (h < -.25) c = [.22, .40, .48]; const shade = .8 + Math.max(-.2, Math.min(.3, (TILE_TH(x + 1, y) - h) * .6)) + Math.min(.25, Math.max(0, h - 20) * .004); const o = (j * SPAN + i) * 4;
    img.data[o] = c[0] * 255 * shade; img.data[o + 1] = c[1] * 255 * shade; img.data[o + 2] = c[2] * 255 * shade; img.data[o + 3] = 255; }
  bg.putImageData(img, 0, 0);
  function drawMap() {
    const S = mc.width, k = S / SPAN, o0 = -X0 * k; mg.imageSmoothingEnabled = true; mg.drawImage(base, 0, 0, S, S);
    mg.font = `700 16px ${TYPE.display}`; mg.textAlign = 'center';
    for (const b of beacons) { const x = b.x / T * k + o0, y = b.z / T * k + o0; mg.fillStyle = b.found ? INK.ash : INK.signal;
      mg.beginPath(); mg.moveTo(x, y - 8); mg.lineTo(x + 6, y); mg.lineTo(x, y + 8); mg.lineTo(x - 6, y); mg.fill();
      mg.fillStyle = INK.bone; mg.fillText(b.found ? b.n : '?', x, y - 13); }
    // 0.74 the two sides' places: a square for a camp, a ring for a boss's lair, in the side's colour (ember = the Watch, violet = the Choir)
    for (const [x, z] of POSTS) { mg.fillStyle = INK.ember; mg.fillRect(x * k + o0 - 5, z * k + o0 - 5, 10, 10); } for (const [x, z] of MASTS) { const a = x * k + o0, b = z * k + o0; mg.strokeStyle = INK.ember; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(a, b + 7); mg.lineTo(a, b - 7); mg.moveTo(a - 4, b - 7); mg.lineTo(a + 4, b - 7); mg.stroke(); }   // 0.124 the Watch's road posts and masts
    for (const P of PLACES) { const x = P.x / T * k + o0, y = P.z / T * k + o0; mg.fillStyle = mg.strokeStyle = P.clan === 'watch' ? INK.ember : '#9b6bff'; mg.lineWidth = 3;
      if (P.kind === 'camp') mg.fillRect(x - 6, y - 6, 12, 12); else { mg.beginPath(); mg.arc(x, y, 8, 0, 7); mg.stroke(); mg.beginPath(); mg.arc(x, y, 3, 0, 7); mg.fill(); }
      mg.fillStyle = INK.bone; mg.fillText(P.n, x, y + 24); }
    const px = player.pos.x / T * k + o0, py = player.pos.z / T * k + o0; mg.save(); mg.translate(px, py); mg.rotate(-player.yaw);
    mg.fillStyle = INK.halo; mg.strokeStyle = INK.vanta; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, 12); mg.lineTo(8, -8); mg.lineTo(0, -3); mg.lineTo(-8, -8); mg.closePath(); mg.stroke(); mg.fill(); mg.restore();
    ml.textContent = ZONES[region(player.pos.x / T, player.pos.z / T)] + ' · SIGNALS ' + found.length + '/' + beacons.length + (input?.touch ? ' · TAP TO CLOSE' : ' · M TO CLOSE');
  }
  const toggleMap = () => { const on = map.style.display !== 'flex'; map.style.display = on ? 'flex' : 'none'; if (on) { drawMap(); document.exitPointerLock?.(); } };
  addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) toggleMap(); });
  comp.addEventListener('click', toggleMap); map.addEventListener('click', toggleMap);

  // SMALL MAP: a round piece of the same picture, you in the middle, always facing up. Redrawn 8 times a second (phones 5).
  // Orange = a trooper closer than 35 m. Signals past the edge sit on the rim, so it always points somewhere.
  const mini = document.createElement('canvas'); mini.width = mini.height = 176; document.getElementById('mini').appendChild(mini); const ng = mini.getContext('2d'), NR = 82, MS = 1.55; let miniT = 0;
  function drawMini() {
    const c = 88, px = player.pos.x, pz = player.pos.z, ca = Math.cos(player.yaw), sa = Math.sin(player.yaw), R = NR / MS;
    const at = (x, z) => { const dx = x - px, dz = z - pz; return [(-dx * ca + dz * sa) * MS, (-dx * sa - dz * ca) * MS]; };   // world metres -> right, down on the map
    ng.setTransform(1, 0, 0, 1, 0, 0); ng.clearRect(0, 0, 176, 176); ng.save(); ng.beginPath(); ng.arc(c, c, NR - 3, 0, 7); ng.clip(); ng.fillStyle = INK.vanta; ng.fillRect(0, 0, 176, 176);
    // tile (tx, ty) -> the same formula as at(), so picture and icons can't disagree
    const k = MS * T; ng.setTransform(-ca * k, -sa * k, sa * k, -ca * k, c + (px * ca - pz * sa) * MS, c + (px * sa + pz * ca) * MS); ng.drawImage(base, X0, X0); ng.restore();
    const dot = (p, r, col, rim) => { let [x, y] = p; const l = Math.hypot(x, y), m = NR - 10; if (l > m) { if (!rim) return; x *= m / l; y *= m / l; } ng.fillStyle = col; ng.strokeStyle = INK.vanta; ng.lineWidth = 3; ng.beginPath(); ng.moveTo(c + x, c + y - r); ng.lineTo(c + x + r * .8, c + y); ng.lineTo(c + x, c + y + r); ng.lineTo(c + x - r * .8, c + y); ng.closePath(); ng.stroke(); ng.fill(); };
    for (const b of beacons) dot(at(b.x, b.z), b.found ? 5 : 9, b.found ? INK.ash : INK.signal, !b.found);
    for (const P of PLACES) { const p = at(P.x, P.z); if (Math.hypot(...p) < NR - 10) dot(p, P.kind === 'lair' ? 8 : 6, P.clan === 'watch' ? INK.ember : '#9b6bff'); }
    if (combat) for (const f of combat.foes) if (!f.dead) { const q = f.ch.root.position; if (Math.hypot(q.x - px, q.z - pz) < 35) dot(at(q.x, q.z), 7, INK.ember); }
    ng.lineCap = 'butt'; const a0 = Math.PI / 2 + .28, a1 = Math.PI * 2.5 - .28; ng.strokeStyle = INK.vanta; ng.lineWidth = 10; ng.beginPath(); ng.arc(c, c, NR, a0, a1); ng.stroke(); ng.strokeStyle = INK.bone; ng.lineWidth = 4; ng.beginPath(); ng.arc(c, c, NR, a0, a1); ng.stroke();
    const n = at(px, pz - 1e4), nl = Math.hypot(...n); ng.fillStyle = INK.ember; ng.strokeStyle = INK.vanta; ng.lineWidth = 5; ng.font = `800 24px ${TYPE.display}`; ng.textAlign = 'center'; ng.textBaseline = 'middle'; const nx = c + n[0] / nl * (NR - 2), ny = c + n[1] / nl * (NR - 2); ng.lineJoin = 'round'; ng.strokeText('N', nx, ny); ng.fillText('N', nx, ny);
    ng.fillStyle = INK.halo; ng.lineWidth = 4; ng.beginPath(); ng.moveTo(c, c - 12); ng.lineTo(c + 9, c + 9); ng.lineTo(c, c + 4); ng.lineTo(c - 9, c + 9); ng.closePath(); ng.stroke(); ng.fill();
  }
  let zoneCur = -1, zoneT = 0;
  return {
    banner,
    get mapOpen() { return map.style.display === 'flex'; },
    update(dt) {
      if (input?.mapTap) { input.mapTap = false; toggleMap(); }
      if ((miniT -= dt) <= 0 && hud.S.map && hud.S.hud) { miniT = input?.touch ? .2 : .12; drawMini(); let bd = 1e9; for (const b of beacons) if (!b.found) bd = Math.min(bd, Math.hypot(b.x - player.pos.x, b.z - player.pos.z)); hud.near(bd < 1e9 ? 'NEAREST ' + Math.round(bd) + ' M' : ''); }
      // compass: 0 = north (-z on the map is north, the old map's y=0 edge); yaw 0 faces +z = south
      const w = comp.clientWidth, h = comp.clientHeight; if (comp.width !== w * 2) { comp.width = w * 2; comp.height = h * 2; }
      cg.setTransform(2, 0, 0, 2, 0, 0); cg.clearRect(0, 0, w, h);
      const head = Math.PI - player.yaw, span = Math.PI * .8, X = a => { let d = ((a - head + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return Math.abs(d) > span / 2 ? null : w / 2 + d / span * w; };
      cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.lineJoin = 'round'; cg.strokeStyle = INK.vanta; cg.lineWidth = 3.5; const txt = (t, x, y) => { cg.strokeText(t, x, y); cg.fillText(t, x, y); };
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = X(a); if (x === null) continue;
        if (i % 6 === 0) { cg.font = `800 16px ${TYPE.display}`; cg.fillStyle = i === 0 ? INK.ember : INK.bone; txt('NESW'[i / 6], x, h / 2 + 1); }
        else { const q = i % 3 === 0 ? 5 : 3; cg.fillStyle = INK.vanta; cg.fillRect(x - 2, h / 2 - q - 1, 4, q * 2 + 2); cg.fillStyle = INK.bone; cg.fillRect(x - 1, h / 2 - q, 2, q * 2); } }
      for (const b of beacons) { const a = Math.atan2(b.x - player.pos.x, -(b.z - player.pos.z)), x = X(a); if (x === null) continue;
        cg.fillStyle = b.found ? INK.ash : INK.signal; cg.beginPath(); cg.moveTo(x, 3); cg.lineTo(x + 5, 9); cg.lineTo(x, 15); cg.lineTo(x - 5, 9); cg.closePath(); cg.stroke(); cg.fill();
        if (!b.found) { const d = Math.hypot(b.x - player.pos.x, b.z - player.pos.z); cg.font = `700 10px ${TYPE.mono}`; cg.fillStyle = INK.signal; txt(Math.round(d) + 'm', x, h - 6); } }
      // beacons: walk up to one to find it
      for (const b of beacons) if (!b.found && !b.held && Math.hypot(player.pos.x - b.x, player.pos.z - b.z) < 4 && Math.abs(player.pos.y - b.y) < 4) {
        b.found = true; found.push(b.i); save(); showCount(); banner('SIGNAL FREED', b.n + ' · ' + found.length + '/' + beacons.length, WORDS.signal + ' ' + WORDS.found);
        if (found.length === beacons.length) setTimeout(() => banner('ALL SIGNALS FOUND', 'THE MAP IS YOURS', WORDS.signal + ' ' + WORDS.all), 3000); }
      // zone name
      const z = region(player.pos.x / T, player.pos.z / T);
      if (z !== zoneCur) { zoneCur = z;
        zone.innerHTML = `<div class="no"><i></i>ZONE ${String(z + 1).padStart(2, '0')}<i></i></div><div class="en">${ZN[z][0]}</div><div class="jp">${vt(ZN[z][1])}</div>`;
        zone.classList.remove('on'); void zone.offsetWidth; zone.classList.add('on'); zoneT = MOTION.holdMs / 1000 + .3; }
      if (zoneT > 0 && (zoneT -= dt) <= 0) zone.classList.remove('on');
      // 0.74 walking into a camp or a lair names it, once each time you arrive
      for (const P of PLACES) { const d = Math.hypot(player.pos.x - P.x, player.pos.z - P.z); if (d < 22 && !P.inside) { P.inside = true; banner(P.n, (P.clan === 'watch' ? 'THE DARK WATCH' : 'THE HOLLOW CHOIR') + (P.kind === 'camp' ? ' · CAMP' : P.id === 'wardenLair' ? ' · THE WARDEN WAITS HERE' : ' · THE FIRST VOICE WAITS HERE'), P.v); } else if (d > 34) P.inside = false; }
      if (banT > 0 && (banT -= dt) <= 0) ban.classList.remove('on');
      // stamina ring
      const show = (player.stam < .999 || player.mode !== 'walk') && !player.flight?.on;   // (0.85 the air has no timer)
      stc.style.opacity = show ? 1 : 0;
      if (show) { sg.clearRect(0, 0, 88, 88); sg.lineWidth = 9; sg.strokeStyle = 'rgba(0,0,0,.35)'; sg.beginPath(); sg.arc(44, 44, 34, 0, Math.PI * 2); sg.stroke();
        sg.strokeStyle = player.stam < .25 ? INK.ember : INK.bone; sg.beginPath(); sg.arc(44, 44, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, player.stam)); sg.stroke(); }
      if (this.mapOpen && Math.random() < .2) drawMap();
    },
  };
}
