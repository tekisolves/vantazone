// EXPLORE HUD (plain HTML/canvas on top of the game, cheap on phones):
//  - COMPASS strip at the top (like Fortnite / Skyrim): N E S W, beacons as diamonds (cyan = still to find)
//  - ZONE name when you walk into a new area, BANNER for big moments ("BEACON 3/8")
//  - STAMINA ring by the crosshair, only shown while it's being used or refilling (BotW)
//  - MAP (M key, or tap the compass): the whole island from above, north up, you as an arrow, beacons with names
// Found beacons are saved on the device (localStorage), like the first build.
import { T, EXW, TH, groundCol, CITY, RELAY, GROVE, FARM, SOLAR, RIVER, inRect, rectD, polyD } from './land.js';
import { INK, TYPE, MOTION, ZONES as ZN, WORDS, slash, installIdentity } from '../style/identity.js';
// 0.9.0: styled by the VANTA ZONE identity (IDENTITY.md): condensed display type, a Japanese line, the slash panel,
// signal cyan for objectives, ember for north/danger, halo gold for you. Motion = ma: a quick cut in, a real hold, a slow leave.
const ZONES = ZN.map(z => z[0]);
function region(x, y) {   // (tiles) same rules as the first build
  if (rectD(x, y, CITY) < 2) return 0; if (Math.hypot(x - RELAY.x, y - RELAY.y) < 12) return 1; if (Math.hypot(x - GROVE.x, y - GROVE.y) < 11) return 2;
  if (inRect(x, y, FARM, 2)) return 3; if (inRect(x, y, SOLAR, 3)) return 4; if (x > 136 && y > 124) return 5; if (polyD(x, y, RIVER) < 9) return 6;
  if (Math.hypot((x - 36) / 34, (y - 56) / 46) < 1) return 7; if (Math.min(x, y, EXW - x, EXW - y) < 16) return 8; return 9; }

const CSS = `
#xhud{position:fixed;inset:0;pointer-events:none;font-family:${TYPE.display};color:${INK.bone};z-index:5}
#xcomp{position:absolute;top:10px;left:50%;transform:translateX(-50%);width:min(56vw,520px);height:30px;pointer-events:auto;cursor:pointer;
  background:linear-gradient(90deg,transparent,${INK.panel} 15%,${INK.panel} 85%,transparent)}
/* ZONE: number + drawn line, the name, the Japanese line. Enters with the slash wipe, holds, leaves slowly */
#xzone{position:absolute;top:50px;left:50%;transform:translateX(-50%);text-align:center;opacity:0;transition:opacity ${MOTION.outMs}ms ${MOTION.fade}}
#xzone .no{display:flex;align-items:center;justify-content:center;gap:10px;font:500 10px ${TYPE.mono};letter-spacing:.28em;color:${INK.ash}}
#xzone .no i{display:block;height:1px;width:0;background:${INK.line};transition:width 600ms ${MOTION.cut}}
#xzone .en{font:700 38px/1 ${TYPE.display};letter-spacing:.07em;margin-top:6px;text-shadow:0 2px 14px rgba(11,10,16,.55);clip-path:inset(0 100% 0 0);transition:clip-path ${MOTION.inMs}ms ${MOTION.cut}}
#xzone .jp{font:500 13px ${TYPE.jp};letter-spacing:.5em;margin-top:6px;padding-left:.5em;color:${INK.bone};opacity:0;transition:opacity 400ms ${MOTION.fade} 140ms;text-shadow:0 1px 8px rgba(11,10,16,.6)}
#xzone.on{opacity:1;transition:none}#xzone.on .no i{width:54px}#xzone.on .en{clip-path:inset(0 0 0 0)}#xzone.on .jp{opacity:.85}
/* BANNER: a slash panel, signal edge, title + Japanese + detail */
#xban{position:absolute;top:28%;left:50%;transform:translate(-50%,-50%);opacity:0;transition:opacity ${MOTION.outMs}ms ${MOTION.fade}}
#xban .p{background:${INK.panel};clip-path:${slash(16)};padding:12px 40px 12px 34px;border-left:0;position:relative;text-align:left;min-width:240px;
  transform:translateX(-24px);transition:transform 260ms ${MOTION.cut}}
#xban .p::before{content:'';position:absolute;left:14px;top:0;bottom:0;width:4px;background:${INK.signal};clip-path:${slash(3)}}
#xban .t{font:800 30px/1 ${TYPE.display};letter-spacing:.08em;color:${INK.signal}}
#xban .j{font:700 12px ${TYPE.jp};letter-spacing:.4em;color:${INK.bone};opacity:.85;margin-top:5px}
#xban .d{font:500 11px ${TYPE.mono};letter-spacing:.16em;color:${INK.bone};opacity:.6;margin-top:6px}
#xban.on{opacity:1;transition:none}#xban.on .p{transform:none}
#xst{position:absolute;left:calc(50% + 34px);top:calc(50% - 22px);width:44px;height:44px;opacity:0;transition:opacity .4s}
#xmap{position:absolute;inset:0;background:rgba(11,10,16,.82);display:none;align-items:center;justify-content:center;flex-direction:column;pointer-events:auto}
#xmap canvas{width:min(86vh,86vw);height:min(86vh,86vw);box-shadow:0 8px 40px #000}
#xmap div{margin-top:10px;font:500 12px ${TYPE.mono};letter-spacing:.18em;color:${INK.bone};opacity:.85}
#xcount{position:absolute;top:44px;right:14px;font:700 12px ${TYPE.mono};letter-spacing:.14em;background:${INK.panel};padding:5px 14px 5px 12px;clip-path:${slash(6)}}
#xcount b{color:${INK.signal};font-weight:700}
@media (max-height:420px){#xzone{top:42px}#xzone .en{font-size:24px}#xban .t{font-size:22px}}`;

export function makeExploreHud(beacons, player) {
  installIdentity(); const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'xhud';
  root.innerHTML = '<canvas id="xcomp"></canvas><div id="xzone"></div><div id="xban"></div><canvas id="xst" width="88" height="88"></canvas><div id="xcount"></div><div id="xmap"><canvas width="768" height="768"></canvas><div></div></div>';
  document.body.appendChild(root);
  const comp = root.querySelector('#xcomp'), cg = comp.getContext('2d'), zone = root.querySelector('#xzone'), ban = root.querySelector('#xban'),
    stc = root.querySelector('#xst'), sg = stc.getContext('2d'), map = root.querySelector('#xmap'), mc = map.querySelector('canvas'), mg = mc.getContext('2d'), ml = map.querySelector('div'), cnt = root.querySelector('#xcount');

  // saved progress
  let found = []; try { found = JSON.parse(localStorage.vznNextEx || '{}').b || []; } catch (e) { }
  for (const b of beacons) b.found = found.includes(b.i);
  const save = () => { try { localStorage.vznNextEx = JSON.stringify({ b: found }); } catch (e) { } };
  const showCount = () => cnt.innerHTML = 'SIGNALS <b>' + found.length + '</b>/' + beacons.length; showCount();
  // banner(title, detail, japanese): the slash panel. Re-triggered by removing the class for a frame (the cut replays)
  let banT = 0; const banner = (a, b = '', j = '') => { ban.innerHTML = `<div class="p"><div class="t">${a}</div>${j ? `<div class="j">${j}</div>` : ''}${b ? `<div class="d">${b}</div>` : ''}</div>`;
    ban.classList.remove('on'); void ban.offsetWidth; ban.classList.add('on'); banT = 2.8; };

  // the map picture is drawn once (ground colours from the same height field), then beacons + you on top each time it opens
  const base = document.createElement('canvas'); base.width = base.height = EXW; const bg = base.getContext('2d'), img = bg.createImageData(EXW, EXW), W = EXW + 1;
  for (let y = 0; y < EXW; y++) for (let x = 0; x < EXW; x++) { const h = TH[y * W + x], sl = Math.hypot(TH[y * W + x + 1] - h, TH[(y + 1) * W + x] - h);
    let c = groundCol(x, y, h, sl); if (h < -.25) c = [.22, .40, .48]; const shade = .8 + Math.max(-.2, Math.min(.3, (TH[y * W + x + 1] - h) * .6)); const o = (y * EXW + x) * 4;
    img.data[o] = c[0] * 255 * shade; img.data[o + 1] = c[1] * 255 * shade; img.data[o + 2] = c[2] * 255 * shade; img.data[o + 3] = 255; }
  bg.putImageData(img, 0, 0);
  function drawMap() {
    const S = mc.width, k = S / EXW; mg.imageSmoothingEnabled = true; mg.drawImage(base, 0, 0, S, S);
    mg.font = `700 16px ${TYPE.display}`; mg.textAlign = 'center';
    for (const b of beacons) { const x = b.x / T * k, y = b.z / T * k; mg.fillStyle = b.found ? INK.ash : INK.signal;
      mg.beginPath(); mg.moveTo(x, y - 8); mg.lineTo(x + 6, y); mg.lineTo(x, y + 8); mg.lineTo(x - 6, y); mg.fill();
      mg.fillStyle = INK.bone; mg.fillText(b.found ? b.n : '?', x, y - 13); }
    const px = player.pos.x / T * k, py = player.pos.z / T * k; mg.save(); mg.translate(px, py); mg.rotate(-player.yaw);
    mg.fillStyle = INK.halo; mg.strokeStyle = INK.vanta; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, 12); mg.lineTo(8, -8); mg.lineTo(0, -3); mg.lineTo(-8, -8); mg.closePath(); mg.stroke(); mg.fill(); mg.restore();
    ml.textContent = ZONES[region(player.pos.x / T, player.pos.z / T)] + ' · SIGNALS ' + found.length + '/' + beacons.length + ' · M TO CLOSE';
  }
  const toggleMap = () => { const on = map.style.display !== 'flex'; map.style.display = on ? 'flex' : 'none'; if (on) { drawMap(); document.exitPointerLock?.(); } };
  addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) toggleMap(); });
  comp.addEventListener('click', toggleMap); map.addEventListener('click', toggleMap);

  let zoneCur = -1, zoneT = 0;
  return {
    banner,
    get mapOpen() { return map.style.display === 'flex'; },
    update(dt) {
      // compass: 0 = north (-z on the map is north, the old map's y=0 edge); yaw 0 faces +z = south
      const w = comp.clientWidth, h = comp.clientHeight; if (comp.width !== w * 2) { comp.width = w * 2; comp.height = h * 2; }
      cg.setTransform(2, 0, 0, 2, 0, 0); cg.clearRect(0, 0, w, h);
      const head = Math.PI - player.yaw, span = Math.PI * .8, X = a => { let d = ((a - head + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return Math.abs(d) > span / 2 ? null : w / 2 + d / span * w; };
      cg.textAlign = 'center'; cg.textBaseline = 'middle';
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = X(a); if (x === null) continue;
        if (i % 6 === 0) { cg.font = `800 16px ${TYPE.display}`; cg.fillStyle = i === 0 ? INK.ember : INK.bone; cg.fillText('NESW'[i / 6], x, h / 2 + 1); }
        else { cg.fillStyle = 'rgba(237,231,220,.45)'; cg.fillRect(x - .5, h / 2 - (i % 3 === 0 ? 5 : 3), 1, i % 3 === 0 ? 10 : 6); } }
      for (const b of beacons) { const a = Math.atan2(b.x - player.pos.x, -(b.z - player.pos.z)), x = X(a); if (x === null) continue;
        cg.fillStyle = b.found ? INK.ash : INK.signal; cg.beginPath(); cg.moveTo(x, 3); cg.lineTo(x + 5, 9); cg.lineTo(x, 15); cg.lineTo(x - 5, 9); cg.fill();
        if (!b.found) { const d = Math.hypot(b.x - player.pos.x, b.z - player.pos.z); cg.font = `500 9px ${TYPE.mono}`; cg.fillStyle = INK.signal; cg.fillText(Math.round(d) + 'm', x, h - 5); } }
      // beacons: walk up to one to find it
      for (const b of beacons) if (!b.found && Math.hypot(player.pos.x - b.x, player.pos.z - b.z) < 4 && Math.abs(player.pos.y - b.y) < 4) {
        b.found = true; found.push(b.i); save(); showCount(); banner('SIGNAL FOUND', b.n + ' · ' + found.length + '/' + beacons.length, WORDS.signal + '・' + WORDS.found);
        if (found.length === beacons.length) setTimeout(() => banner('ALL SIGNALS FOUND', 'THE MAP IS YOURS', WORDS.all + '・' + WORDS.found), 3000); }
      // zone name
      const z = region(player.pos.x / T, player.pos.z / T);
      if (z !== zoneCur) { zoneCur = z;
        zone.innerHTML = `<div class="no"><i></i>ZONE ${String(z + 1).padStart(2, '0')}<i></i></div><div class="en">${ZN[z][0]}</div><div class="jp">${ZN[z][1]}</div>`;
        zone.classList.remove('on'); void zone.offsetWidth; zone.classList.add('on'); zoneT = MOTION.holdMs / 1000 + .3; }
      if (zoneT > 0 && (zoneT -= dt) <= 0) zone.classList.remove('on');
      if (banT > 0 && (banT -= dt) <= 0) ban.classList.remove('on');
      // stamina ring
      const show = player.stam < .999 || player.mode !== 'walk'; stc.style.opacity = show ? 1 : 0;
      if (show) { sg.clearRect(0, 0, 88, 88); sg.lineWidth = 9; sg.strokeStyle = 'rgba(0,0,0,.35)'; sg.beginPath(); sg.arc(44, 44, 34, 0, Math.PI * 2); sg.stroke();
        sg.strokeStyle = player.stam < .25 ? INK.ember : INK.bone; sg.beginPath(); sg.arc(44, 44, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, player.stam)); sg.stroke(); }
      if (this.mapOpen && Math.random() < .2) drawMap();
    },
  };
}
