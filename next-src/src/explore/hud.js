// EXPLORE HUD (plain HTML/canvas on top of the game, cheap on phones):
//  - COMPASS strip at the top (like Fortnite / Skyrim): N E S W, beacons as diamonds (cyan = still to find)
//  - ZONE name when you walk into a new area, BANNER for big moments ("BEACON 3/8")
//  - STAMINA ring by the crosshair, only shown while it's being used or refilling (BotW)
//  - MAP (M key, or tap the compass): the whole island from above, north up, you as an arrow, beacons with names
// Found beacons are saved on the device (localStorage), like the first build.
import { T, EXW, TH, groundCol, CITY, RELAY, GROVE, FARM, SOLAR, RIVER, inRect, rectD, polyD } from './land.js';

const ZONES = ['THE CITY', 'RELAY HILL', 'TWISTED GROVE', 'FARMLAND', 'SOLAR FIELD', 'TURBINE RIDGE', 'RIVER VALLEY', 'THE FOREST', 'HIGHLANDS', 'OPEN COUNTRY'];
function region(x, y) {   // (tiles) same rules as the first build
  if (rectD(x, y, CITY) < 2) return 0; if (Math.hypot(x - RELAY.x, y - RELAY.y) < 12) return 1; if (Math.hypot(x - GROVE.x, y - GROVE.y) < 11) return 2;
  if (inRect(x, y, FARM, 2)) return 3; if (inRect(x, y, SOLAR, 3)) return 4; if (x > 136 && y > 124) return 5; if (polyD(x, y, RIVER) < 9) return 6;
  if (Math.hypot((x - 36) / 34, (y - 56) / 46) < 1) return 7; if (Math.min(x, y, EXW - x, EXW - y) < 16) return 8; return 9; }

const CSS = `
#xhud{position:fixed;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#fff;z-index:5}
#xcomp{position:absolute;top:10px;left:50%;transform:translateX(-50%);width:min(56vw,520px);height:30px;pointer-events:auto;cursor:pointer;
  background:linear-gradient(90deg,transparent,rgba(12,14,20,.45) 15%,rgba(12,14,20,.45) 85%,transparent);border-radius:4px}
#xzone{position:absolute;top:52px;left:50%;transform:translateX(-50%);font:700 22px system-ui;letter-spacing:.22em;text-shadow:0 2px 8px #000a;opacity:0;transition:opacity .6s}
#xban{position:absolute;top:30%;left:50%;transform:translate(-50%,-50%);font:800 34px system-ui;letter-spacing:.12em;color:#7ff0e0;text-shadow:0 3px 14px #000c;opacity:0;transition:opacity .5s;text-align:center}
#xban small{display:block;font:600 15px system-ui;color:#fff;letter-spacing:.2em;margin-top:6px}
#xst{position:absolute;left:calc(50% + 34px);top:calc(50% - 22px);width:44px;height:44px;opacity:0;transition:opacity .4s}
#xmap{position:absolute;inset:0;background:rgba(8,10,14,.78);display:none;align-items:center;justify-content:center;flex-direction:column;pointer-events:auto}
#xmap canvas{width:min(86vh,86vw);height:min(86vh,86vw);border-radius:6px;box-shadow:0 8px 40px #000}
#xmap div{margin-top:8px;font:600 14px system-ui;letter-spacing:.14em;opacity:.85}
#xcount{position:absolute;top:44px;right:14px;font:700 13px system-ui;letter-spacing:.12em;background:rgba(12,14,20,.5);padding:4px 8px;border-radius:4px}
@media (max-height:420px){#xzone{font-size:16px;top:44px}#xban{font-size:24px}}`;

export function makeExploreHud(beacons, player) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'xhud';
  root.innerHTML = '<canvas id="xcomp"></canvas><div id="xzone"></div><div id="xban"></div><canvas id="xst" width="88" height="88"></canvas><div id="xcount"></div><div id="xmap"><canvas width="768" height="768"></canvas><div></div></div>';
  document.body.appendChild(root);
  const comp = root.querySelector('#xcomp'), cg = comp.getContext('2d'), zone = root.querySelector('#xzone'), ban = root.querySelector('#xban'),
    stc = root.querySelector('#xst'), sg = stc.getContext('2d'), map = root.querySelector('#xmap'), mc = map.querySelector('canvas'), mg = mc.getContext('2d'), ml = map.querySelector('div'), cnt = root.querySelector('#xcount');

  // saved progress
  let found = []; try { found = JSON.parse(localStorage.vznNextEx || '{}').b || []; } catch (e) { }
  for (const b of beacons) b.found = found.includes(b.i);
  const save = () => { try { localStorage.vznNextEx = JSON.stringify({ b: found }); } catch (e) { } };
  const showCount = () => cnt.textContent = 'SIGNALS ' + found.length + '/' + beacons.length; showCount();
  let banT = 0; const banner = (a, b = '') => { ban.innerHTML = a + (b ? '<small>' + b + '</small>' : ''); ban.style.opacity = 1; banT = 2.6; };

  // the map picture is drawn once (ground colours from the same height field), then beacons + you on top each time it opens
  const base = document.createElement('canvas'); base.width = base.height = EXW; const bg = base.getContext('2d'), img = bg.createImageData(EXW, EXW), W = EXW + 1;
  for (let y = 0; y < EXW; y++) for (let x = 0; x < EXW; x++) { const h = TH[y * W + x], sl = Math.hypot(TH[y * W + x + 1] - h, TH[(y + 1) * W + x] - h);
    let c = groundCol(x, y, h, sl); if (h < -.25) c = [.22, .40, .48]; const shade = .8 + Math.max(-.2, Math.min(.3, (TH[y * W + x + 1] - h) * .6)); const o = (y * EXW + x) * 4;
    img.data[o] = c[0] * 255 * shade; img.data[o + 1] = c[1] * 255 * shade; img.data[o + 2] = c[2] * 255 * shade; img.data[o + 3] = 255; }
  bg.putImageData(img, 0, 0);
  function drawMap() {
    const S = mc.width, k = S / EXW; mg.imageSmoothingEnabled = true; mg.drawImage(base, 0, 0, S, S);
    mg.font = '600 15px system-ui'; mg.textAlign = 'center';
    for (const b of beacons) { const x = b.x / T * k, y = b.z / T * k; mg.fillStyle = b.found ? 'rgba(200,210,220,.8)' : '#7ff0e0';
      mg.beginPath(); mg.moveTo(x, y - 8); mg.lineTo(x + 6, y); mg.lineTo(x, y + 8); mg.lineTo(x - 6, y); mg.fill();
      mg.fillStyle = '#fff'; mg.fillText(b.found ? b.n : '?', x, y - 13); }
    const px = player.pos.x / T * k, py = player.pos.z / T * k; mg.save(); mg.translate(px, py); mg.rotate(-player.yaw);
    mg.fillStyle = '#ffd34d'; mg.strokeStyle = '#000'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, 12); mg.lineTo(8, -8); mg.lineTo(0, -3); mg.lineTo(-8, -8); mg.closePath(); mg.stroke(); mg.fill(); mg.restore();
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
        if (i % 6 === 0) { cg.font = '800 14px system-ui'; cg.fillStyle = i === 0 ? '#ff6b5b' : '#fff'; cg.fillText('NESW'[i / 6], x, h / 2 + 1); }
        else { cg.fillStyle = 'rgba(255,255,255,.55)'; cg.fillRect(x - .5, h / 2 - (i % 3 === 0 ? 5 : 3), 1, i % 3 === 0 ? 10 : 6); } }
      for (const b of beacons) { const a = Math.atan2(b.x - player.pos.x, -(b.z - player.pos.z)), x = X(a); if (x === null) continue;
        cg.fillStyle = b.found ? 'rgba(200,210,220,.55)' : '#7ff0e0'; cg.beginPath(); cg.moveTo(x, 3); cg.lineTo(x + 5, 9); cg.lineTo(x, 15); cg.lineTo(x - 5, 9); cg.fill();
        if (!b.found) { const d = Math.hypot(b.x - player.pos.x, b.z - player.pos.z); cg.font = '600 9px system-ui'; cg.fillStyle = '#cfeee9'; cg.fillText(Math.round(d) + 'm', x, h - 5); } }
      // beacons: walk up to one to find it
      for (const b of beacons) if (!b.found && Math.hypot(player.pos.x - b.x, player.pos.z - b.z) < 4 && Math.abs(player.pos.y - b.y) < 4) {
        b.found = true; found.push(b.i); save(); showCount(); banner('SIGNAL FOUND', b.n + ' · ' + found.length + '/' + beacons.length);
        if (found.length === beacons.length) setTimeout(() => banner('ALL SIGNALS FOUND', 'THE MAP IS YOURS'), 2800); }
      // zone name
      const z = region(player.pos.x / T, player.pos.z / T);
      if (z !== zoneCur) { zoneCur = z; zone.textContent = ZONES[z]; zone.style.opacity = 1; zoneT = 2.4; }
      if (zoneT > 0 && (zoneT -= dt) <= 0) zone.style.opacity = 0;
      if (banT > 0 && (banT -= dt) <= 0) ban.style.opacity = 0;
      // stamina ring
      const show = player.stam < .999 || player.mode !== 'walk'; stc.style.opacity = show ? 1 : 0;
      if (show) { sg.clearRect(0, 0, 88, 88); sg.lineWidth = 9; sg.strokeStyle = 'rgba(0,0,0,.35)'; sg.beginPath(); sg.arc(44, 44, 34, 0, Math.PI * 2); sg.stroke();
        sg.strokeStyle = player.stam < .25 ? '#ff6b5b' : '#9df07a'; sg.beginPath(); sg.arc(44, 44, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, player.stam)); sg.stroke(); }
      if (this.mapOpen && Math.random() < .2) drawMap();
    },
  };
}
