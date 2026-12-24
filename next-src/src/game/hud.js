// THE HUD (0.43), one for every device. The rules it follows (sources in CHANGES.md):
//  - only what you need, where your eyes already are: aim things at the centre, status at the bottom, where you are at the top
//  - quiet until it matters: health, weapon and moves go faint when nothing is happening and come back the moment they change
//  - the phone has no spare corners, so there the numbers live ON the buttons you already use (rounds on RELOAD, cooldowns as a ring)
//  - the prompts name the key or button of whatever you're holding right now
//  - the player is in charge: size, strength, and each part can be turned off (O, the dots at the top right, or START on a pad)
// Drawn like the world: warm white, an ink edge round every letter and shape (so it reads on a bright sky and at night with no
// grey boxes), and one cut angle everywhere. Plain HTML + SVG; an element is only touched when its value changes (cheap on phones).
import { INK, TYPE, MOTION, WORDS, slash, vt, vantic, installIdentity } from '../style/identity.js';

const KEY = { slide: ['Q', 'RB'], pulse: ['F', 'Y'], magic: ['E', 'LB'], reload: ['R', 'X'], jump: ['SPACE', 'A'], options: ['O', 'START'], melee: ['V', 'R3'], guard: ['R', 'X'], stance: ['H', 'D-PAD DOWN'], map: ['M', 'VIEW'] };
const HELP = {
  kbm: 'MOVE W A S D|SPRINT SHIFT|SLIDE TAP Q|RUSH HOLD Q|JUMP / GLIDE / WALL RUN SPACE|FLY TAP Q IN A GLIDE|AIR BOOST HOLD Q|FLY UP HOLD SPACE|FLY DOWN HOLD C|HOVER PRESS NOTHING|BACK TO A GLIDE TAP SPACE TWICE|METEOR HOLD Q, DIVE INTO THE GROUND|SUPER JUMP HOLD SPACE, LET GO|CROUCH C|WALK CAPS|AIM RIGHT MOUSE|FIRE LEFT MOUSE|RELOAD R|PUSH TAP F|ALMIGHTY HOLD F, LET GO|COMBO TAP V V V V|LOW BLOW HOLD C, TAP V|PERFECT STRIKE TAP V AS IT LANDS|THE LANCE HOLD V, LET GO|KEEP THE BEAM PRESS V AGAIN, HOLD|GUARD HOLD R (GUN AWAY)|GUARD LOW HOLD C AND R|PARRY PRESS R AS IT LANDS|CHANGE STANCE PRESS H IN A FIGHT|POWER UP KEEP HOLDING R|DODGE Q WHILE GUARDING|KIP-UP JUMP IN A DODGE|FLYING KNEE RUSH INTO THEM|WALL-WALK WALK INTO A WALL|OFF A ROOF ONTO ITS WALL WALK OFF THE EDGE|ON A WALL EVERY MOVE WORKS|LEAVE A WALL JUMP (OR CROUCH TO LET GO)|CAST THE SPELL TAP E|CHANGE SPELL PRESS 1 2 3, Z OR WHEEL|SPELL BOOK PRESS B|HOLSTER H|FIRST PERSON T|CHANGE GUN G|GUNSMITH L|SHOULDER X|MAP M|MOUSE SPEED [ ]',
  pad: 'MOVE LEFT STICK|SPRINT L3|SLIDE TAP RB|RUSH HOLD RB|JUMP / GLIDE / WALL RUN A|FLY TAP RB IN A GLIDE|AIR BOOST HOLD RB|FLY UP HOLD A|FLY DOWN HOLD B|HOVER PRESS NOTHING|BACK TO A GLIDE TAP A TWICE|METEOR HOLD RB, DIVE INTO THE GROUND|SUPER JUMP HOLD A, LET GO|CROUCH B|AIM LT|FIRE RT|RELOAD X|PUSH TAP Y|ALMIGHTY HOLD Y, LET GO|COMBO TAP R3 R3 R3 R3|LOW BLOW HOLD B, TAP R3|PERFECT STRIKE TAP R3 AS IT LANDS|THE LANCE HOLD R3, LET GO|KEEP THE BEAM PRESS R3 AGAIN, HOLD|GUARD HOLD X (GUN AWAY)|GUARD LOW HOLD B AND X|PARRY PRESS X AS IT LANDS|CHANGE STANCE PUSH D-PAD DOWN IN A FIGHT|POWER UP KEEP HOLDING X|DODGE RB WHILE GUARDING|KIP-UP JUMP IN A DODGE|FLYING KNEE RUSH INTO THEM|WALL-WALK WALK INTO A WALL|OFF A ROOF ONTO ITS WALL WALK OFF THE EDGE|ON A WALL EVERY MOVE WORKS|LEAVE A WALL JUMP (OR CROUCH TO LET GO)|CAST THE SPELL TAP LB|CHANGE SPELL TAP D-PAD LEFT / RIGHT|SPELL BOOK PUSH D-PAD UP|HOLSTER D-PAD DOWN|FIRST PERSON HOLD VIEW|CHANGE GUN HOLD X (GUN OUT)|GUNSMITH HOLD START',
  touch: 'MOVE LEFT THUMB|SPRINT PUSH PAST THE RING|KEEP RUNNING HOLD IT THERE|LOOK RIGHT THUMB|FIRE 2ND FINGER OR FIRE|AIM TAP OR HOLD|GLIDE JUMP IN THE AIR|FLY TAP FLY IN A GLIDE|AIR BOOST HOLD BOOST|FLY UP HOLD UP|FLY DOWN HOLD DOWN|HOVER PRESS NOTHING|BACK TO A GLIDE TAP UP TWICE|METEOR HOLD BOOST, DIVE INTO THE GROUND|SUPER JUMP HOLD JUMP, LET GO|RUSH HOLD SLIDE|ALMIGHTY HOLD PULSE, LET GO|COMBO TAP MELEE|LOW BLOW PUSH MELEE, SLIDE DOWN|PERFECT STRIKE TAP MELEE AS IT LANDS|THE LANCE HOLD MELEE, LET GO|KEEP THE BEAM PRESS MELEE AGAIN, HOLD|GUARD HOLD GUARD (GUN AWAY)|GUARD LOW PUSH GUARD, SLIDE DOWN|PARRY PRESS GUARD AS IT LANDS|CHANGE STANCE TAP STANCE IN A FIGHT|POWER UP KEEP HOLDING GUARD|DODGE SLIDE WHILE GUARDING|FLYING KNEE RUSH INTO THEM|WALL-WALK WALK INTO A WALL|OFF A ROOF ONTO ITS WALL WALK OFF THE EDGE|ON A WALL EVERY MOVE WORKS|LEAVE A WALL JUMP (OR CROUCH TO LET GO)|CAST THE SPELL TAP MAGIC|CHANGE SPELL TAP NEXT|SPELL BOOK HOLD NEXT|MAP TAP THE COMPASS|FIRST PERSON TAP VIEW|CHANGE GUN TAP GUN|GUNSMITH HOLD GUN',
};
const AIR = { jump: 'UP', crouch: 'DOWN', roll: 'BOOST' }, AIRG = { jump: 'LET GO', crouch: 'LET GO', roll: 'FLY' };
const E2 = `-webkit-text-stroke:3px ${INK.vanta};paint-order:stroke fill`;   // the ink edge round letters
const CSS = `
#hud2{position:fixed;inset:0;pointer-events:none;color:${INK.bone};font:700 13px/1 ${TYPE.display};letter-spacing:.06em;z-index:6;--hs:1;--ho:1;user-select:none;-webkit-user-select:none}
#hud2 .pt{position:absolute;opacity:var(--ho);transition:opacity .5s ${MOTION.fade}}
#hud2 .pt.idle{opacity:calc(var(--ho)*.45)}#hud2.bare .opt{display:none!important}
#hud2 b,#hud2 .n{${E2}}#hud2 .vt{${E2};-webkit-text-stroke-width:2.5px}
#xh{position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%)}
#xh i{position:absolute;background:#f2f0ea;box-shadow:0 0 0 1px rgba(11,10,16,.55)}
#xh i:nth-child(1){left:calc(50% - 1px);top:0;width:2px;height:5px}#xh i:nth-child(2){left:calc(50% - 1px);bottom:0;width:2px;height:5px}
#xh i:nth-child(3){top:calc(50% - 1px);left:0;width:5px;height:2px}#xh i:nth-child(4){top:calc(50% - 1px);right:0;width:5px;height:2px}
#mark{position:absolute;left:50%;top:50%;width:26px;height:26px;transform:translate(-50%,-50%) rotate(45deg);opacity:0}
#mark.on,#mark.head,#mark.kill{opacity:1}#mark::before,#mark::after{content:'';position:absolute;background:#fff;left:12px;top:0;width:2.5px;height:26px;clip-path:polygon(0 0,100% 0,100% 30%,0 30%,0 70%,100% 70%,100% 100%,0 100%)}
#mark::after{transform:rotate(90deg)}#mark.head::before,#mark.head::after{background:${INK.halo}}#mark.kill{width:34px;height:34px}#mark.kill::before,#mark.kill::after{background:${INK.ember};left:16px;height:34px;width:3px}
/* HEALTH: one cut bar in four pieces with the shield as a thin line over it */
#vit{left:calc(22px + env(safe-area-inset-left,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:scale(var(--hs));transform-origin:0 100%;width:230px}
#vit .r{display:flex;align-items:flex-end;gap:8px;margin-bottom:5px}#vit .n{font-size:26px;font-weight:800}#vit .vt{font-size:19px;opacity:.85;padding-bottom:1px}#vit .am{display:none;margin-left:auto;font-size:18px}
#vit .bar{position:relative;background:${INK.vanta};clip-path:polygon(7px 0,100% 0,calc(100% - 7px) 100%,0 100%)}
#vit .sh{height:5px;width:calc(100% - 8px);margin-left:8px;margin-bottom:2px;clip-path:polygon(3px 0,100% 0,calc(100% - 3px) 100%,0 100%)}#vit .hp{height:14px}
#vit .bar i{position:absolute;inset:1.5px;transform-origin:0 0;transition:transform .18s ${MOTION.cut}}#vit .hp i{background:${INK.bone}}#vit .hp i.was{background:${INK.ember};transition:transform .7s ${MOTION.fade} .25s}#vit .sh i{background:${INK.signal}}
#vit .hp::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(105deg,transparent 0 calc(25% - 2px),${INK.vanta} calc(25% - 2px) 25%)}
#vit.low .hp i{background:${INK.ember}}
/* 0.66 THE ONE ENERGY BAR: the Signal. The notch is what the spell in his hand costs; it turns gold when he can't pay. (The shield is bone now: teal means Signal, only) */
#vit .sg{height:9px;width:calc(100% - 8px);margin:3px 0 0 -4px}#vit .sg i{background:${INK.signal};transition:transform .1s linear}#vit .sg b{position:absolute;top:0;bottom:0;width:2.5px;background:${INK.vanta};box-shadow:1px 0 0 ${INK.bone}}
#vit .sg.dry{animation:vzdry .3s 2}@keyframes vzdry{50%{background:${INK.halo}}}#vit .sg.lo i{background:${INK.halo}}#vit .sh i{background:${INK.ash}!important}
#mov .nm{position:absolute;right:0;bottom:-15px;font-size:12px;font-weight:700;letter-spacing:.1em;white-space:nowrap}
/* WEAPON: big number, a tick per round, the gun */
#wep{right:calc(22px + env(safe-area-inset-right,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:scale(var(--hs));transform-origin:100% 100%;text-align:right}
#wep .r{display:flex;justify-content:flex-end;align-items:flex-end;gap:10px}#ammo{font-weight:800;font-size:46px;line-height:.82}#ammo small{font-size:17px;font-weight:600;opacity:.75;margin-left:5px}#ammo.lo{color:${INK.ember}}
#wep svg{width:74px;height:40px;overflow:visible}#wep .gn{font-size:12px;letter-spacing:.14em;margin-top:6px}#wep .gn b{margin-left:8px}#wep .tk{flex-wrap:nowrap;display:flex;gap:2px;justify-content:flex-end;margin-top:8px}
#wep .tk i{flex:0 1 8px;max-width:8px;min-width:3px;height:9px;background:${INK.bone};box-shadow:0 0 0 1.5px ${INK.vanta};transform:skewX(-14deg)}#wep .tk i.x{background:rgba(11,10,16,.55)}
#wep .tk.rel i{animation:vzrel .5s linear infinite alternate}@keyframes vzrel{to{opacity:.35}}
/* MOVES: an open ring each (the Signal's mark), filling as it comes back */
#mov{right:calc(22px + env(safe-area-inset-right,0px));bottom:calc(112px + env(safe-area-inset-bottom,0px));transform:scale(var(--hs));transform-origin:100% 100%;display:flex;gap:12px}
#mov .m{position:relative;width:50px;text-align:center}#mov svg{width:50px;height:50px;overflow:visible;display:block}#mov .vt{position:absolute;left:0;right:0;top:10px;font-size:27px;line-height:1;letter-spacing:0}
#mov .k{display:inline-block;margin-top:1px;font:700 10px/1 ${TYPE.mono};color:${INK.vanta};background:${INK.bone};padding:2px 6px;clip-path:${slash(3)};letter-spacing:0}
#mov .m.off{opacity:.42}#mov .m.rdy circle.f{stroke:${INK.signal}}#mov .m.pop svg{animation:vzpop .35s ${MOTION.cut}}@keyframes vzpop{from{transform:scale(1.28)}}
/* TOP RIGHT: what you're doing here, then what just happened */
#obj{right:calc(16px + env(safe-area-inset-right,0px));top:calc(12px + env(safe-area-inset-top,0px));transform:scale(var(--hs));transform-origin:100% 0;text-align:right}
#xcount{font-size:22px;font-weight:800;display:flex;gap:8px;align-items:center;justify-content:flex-end}#xcount .vt{font-size:21px;opacity:.9}#xcount b{color:${INK.signal}}#near{font:700 11px/1 ${TYPE.mono};margin-top:6px;letter-spacing:.04em;min-height:11px}
#kills{font-size:13px;margin-top:6px;opacity:.85;min-height:13px}#feed{margin-top:8px;display:flex;flex-direction:column;gap:4px;align-items:flex-end}
#feed div{background:${INK.vanta};padding:5px 14px 5px 12px;clip-path:${slash(6)};font-size:12px;font-weight:600;letter-spacing:.1em;animation:vzin .22s ${MOTION.cut}}#feed div.h{color:${INK.halo}}@keyframes vzin{from{transform:translateX(30px);opacity:0}}
#vopt{position:absolute;pointer-events:auto;cursor:pointer;right:calc(50% - min(28vw,260px) - 44px);top:calc(6px + env(safe-area-inset-top,0px));width:44px;height:38px;display:grid;place-items:center;opacity:.75}#vopt svg{width:20px;height:20px}
/* PROMPT: one line under the crosshair, only when there is something to press */
#pro{left:50%;top:62%;transform:translate(-50%,0) scale(var(--hs));opacity:0!important;display:flex;gap:8px;align-items:center;font-size:17px;white-space:nowrap;transition:opacity .25s}#pro.on{opacity:var(--ho)!important}
#pro kbd{font:800 13px/1 ${TYPE.mono};color:${INK.vanta};background:${INK.bone};padding:5px 9px;clip-path:${slash(4)}}.touch #pro kbd{display:none}
/* HURT: an arc on the side it came from; red ink in the corners when you're nearly gone */
#dmg{position:absolute;left:50%;top:50%;width:0;height:0}#dmg svg{position:absolute;left:-110px;top:-110px;width:220px;height:220px;opacity:0}#dmg svg.on{animation:vzhit 1.1s ${MOTION.fade}}@keyframes vzhit{0%,25%{opacity:1}100%{opacity:0}}
/* 0.108 HAND TO HAND: which way his blow is coming, small, over the fight, only while you are squared up */
#tell{position:absolute;left:50%;top:21%;transform:translateX(-50%);font:800 21px/1 ${TYPE.display};letter-spacing:.12em;${E2};-webkit-text-stroke-width:4px;opacity:0}#tell.on{opacity:var(--ho)}#tell.hot{color:#ff5a4a}#tell.lowb{color:${INK.halo}}
#low{position:absolute;inset:0;opacity:0;transition:opacity .5s;background:radial-gradient(ellipse at center,transparent 52%,rgba(179,36,59,.55) 100%)}
#mini{left:calc(16px + env(safe-area-inset-left,0px));top:calc(12px + env(safe-area-inset-top,0px));transform:scale(var(--hs));transform-origin:0 0;width:112px;height:112px}#mini:empty{display:none}
/* THE PHONE: the bottom corners belong to your thumbs. Health and rounds sit between them, moves move onto the buttons */
.touch #wep,.touch #mov,.touch #hint{display:none}.touch #vit{zoom:1;left:min(50%,calc(100% - var(--rb,340px) - 92px*var(--hs)));bottom:calc(10px + env(safe-area-inset-bottom,0px));width:180px;transform:translateX(-50%) scale(var(--hs));transform-origin:50% 100%}
.touch #vit .n{font-size:20px}.touch #vit .am{display:block}.touch #vit .hp{height:11px}.touch #mini{width:88px;height:88px}.touch #xcount{font-size:18px}.touch #kills{display:none}
#hint{position:absolute;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);font-size:13px;font-weight:600;letter-spacing:.12em;opacity:0;transition:opacity .8s;white-space:nowrap}#hint.on{opacity:.9}
/* OPTIONS */
#opts{position:fixed;inset:0;z-index:25;display:none;align-items:center;justify-content:center;background:rgba(11,10,16,.62);font:600 14px/1 ${TYPE.display};letter-spacing:.08em;color:${INK.bone};touch-action:auto}#opts.on{display:flex}
#opts .p{background:${INK.vanta};width:min(560px,92vw);max-height:90vh;overflow:auto;padding:22px 30px;box-sizing:border-box;border-left:4px solid ${INK.signal}}
#opts h2{margin:0 0 4px;font:800 26px/1 ${TYPE.display};letter-spacing:.08em}#opts .vt{color:${INK.ash};font-size:14px}
#opts label{display:flex;align-items:center;justify-content:space-between;min-height:40px;border-bottom:1px solid ${INK.line};cursor:pointer}#opts input[type=range]{width:46%;accent-color:${INK.signal};height:30px}#opts input[type=checkbox]{width:22px;height:22px;accent-color:${INK.signal}}
#opts dl{display:grid;grid-template-columns:1fr 1fr;gap:7px 22px;margin:16px 0;font-size:13px}#opts dl div{display:flex;justify-content:space-between;gap:10px}#opts dl span{color:${INK.signal};text-align:right}
#opts .v{font:500 11px/1.4 ${TYPE.mono};color:${INK.ash};letter-spacing:0}#opts button{all:unset;cursor:pointer;background:${INK.bone};color:${INK.vanta};padding:12px 26px;clip-path:${slash(8)};font-weight:800;margin-top:14px}
@media (max-width:720px){.touch #vit{width:150px}}
@media (max-height:430px){#tell{top:36%;font-size:19px}.touch #pro{left:44%;font-size:13px}#hud2{--hb:.82}#vit,#wep,#mov,#mini,#obj{zoom:.9}}
`;
const ringSvg = '<svg viewBox="-25 -25 50 50" fill="none"><circle r="20" stroke="#0B0A10" stroke-width="8" pathLength="100" stroke-dasharray="84 16" transform="rotate(119)"/><circle r="20" stroke="rgba(237,231,220,.3)" stroke-width="4" pathLength="100" stroke-dasharray="84 16" transform="rotate(119)"/><circle class="f" r="20" stroke="#EDE7DC" stroke-width="4" pathLength="100" stroke-dasharray="84 100" transform="rotate(119)"/></svg>';
const GUNS = { pistol: '<path d="M4 8h60l4 3v8H39l-2 5h-9l-1-3h-4l-6 17H5l5-18-6-3z" fill="#EDE7DC" stroke="#0B0A10" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/><path d="M22 14h38M9 14h6" stroke="#0B0A10" stroke-width="1.6"/>',
  rifle: '<path d="M-34 12l22-2 3-4h30l2-2h22l2 2h9v-3h3v3h13l5-2v6l-5-1H48l-3 4H24l2 12-8 2-3-13h-5l-1 3H4l-5 13h-9l5-14-9 1-14 10h-7z" fill="#EDE7DC" stroke="#0B0A10" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/><path d="M-4 11h20M27 10l2-4M32 10l2-4M37 10l2-4M42 10l2-4" stroke="#0B0A10" stroke-width="1.6"/>' };
const GUN = '<svg viewBox="0 0 74 40"><path d="M4 8h60l4 3v8H39l-2 5h-9l-1-3h-4l-6 17H5l5-18-6-3z" fill="#EDE7DC" stroke="#0B0A10" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/><path d="M22 14h38M9 14h6" stroke="#0B0A10" stroke-width="1.6"/></svg>';

export function makeHud(input, player) {
  installIdentity(); const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.getElementById('hud2'), $ = q => root.querySelector(q);
  const move = (id, w) => `<div class="m" data-m="${id}">${ringSvg}${vt(w.slice(0, 2))}<span class="k"></span></div>`;
  root.innerHTML = `<div id="low"></div><div id="xh"><i></i><i></i><i></i><i></i></div><div id="mark"></div><div id="dmg"><svg viewBox="-110 -110 220 220"><path d="M-46 -86A98 98 0 0 1 46 -86L38 -74A84 84 0 0 0 -38 -74Z" fill="${INK.ember}" stroke="${INK.vanta}" stroke-width="3"/></svg></div>
   <div id="mini" class="pt opt"></div>
   <div id="vit" class="pt opt"><div class="r"><span class="n">100</span>${vt(WORDS.life)}<span class="n am"></span></div><div class="bar sh"><i></i></div><div class="bar hp"><i class="was"></i><i class="now"></i></div><div class="bar sg"><i></i><b></b></div></div>
   <div id="mov" class="pt opt">${move('slide', WORDS.step)}${move('pulse', WORDS.pulse)}${move('magic', WORDS.magic)}</div>
   <div id="wep" class="pt opt"><div class="r">${GUN}<div id="ammo" class="n"></div></div><div class="tk"></div></div>
   <div id="obj" class="pt opt"><div id="xcount"></div><div id="near" class="n"></div><div id="kills" class="n">0 KILLS</div><div id="feed"></div></div>
   <div id="tell"></div><div id="pro" class="pt"><kbd></kbd><b></b></div><div id="hint" class="n"></div>
   <div id="vopt" role="button" aria-label="Options"><svg viewBox="0 0 20 20" fill="${INK.bone}" stroke="${INK.vanta}" stroke-width="1.5"><path d="M10 0l3 4-3 4-3-4zM3 7l3 3.500-3 3.500-3-3.500zM17 7l3 3.500-3 3.500-3-3.500zM10 12l3 4-3 4-3-4z"/></svg></div>`;
  const el = { xh: $('#xh'), mark: $('#mark'), vit: $('#vit'), hpN: $('#vit .n'), am: $('#vit .am'), sg: $('.sg'), sgi: $('.sg i'), sgb: $('.sg b'), was: $('.was'), now: $('.now'), sh: $('.sh i'), ammo: $('#ammo'), tk: $('.tk'), wep: $('#wep'), mov: $('#mov'), kills: $('#kills'), feed: $('#feed'), tell: $('#tell'), pro: $('#pro'), proK: $('#pro kbd'), proB: $('#pro b'), hint: $('#hint'), low: $('#low'), dmg: $('#dmg svg'), near: $('#near'), count: $('#xcount') };
  const mv = {}; for (const m of root.querySelectorAll('.m')) mv[m.dataset.m] = { el: m, f: m.querySelector('.f'), k: m.querySelector('.k'), v: -1 };

  // ---- what the player likes, remembered on this device
  const S = { size: 1, strength: 1, hud: true, map: true, hints: true, fps: false }; try { Object.assign(S, JSON.parse(localStorage.vz_hud || '{}')); } catch (e) {}
  const apply = () => { root.style.setProperty('--hs', S.size); root.style.setProperty('--ho', S.strength); root.classList.toggle('bare', !S.hud); $('#mini').style.display = S.map ? '' : 'none';
    document.documentElement.style.setProperty('--tb', S.strength); const f = document.getElementById('hud'); if (f) f.style.display = S.fps ? 'block' : 'none'; try { localStorage.vz_hud = JSON.stringify(S); } catch (e) {} };
  const opts = document.createElement('div'); opts.id = 'opts'; document.body.appendChild(opts);
  const dev = () => input.touch ? 'touch' : input.device === 'pad' ? 'pad' : 'kbm', key = id => KEY[id] ? KEY[id][dev() === 'pad' ? 1 : 0] : id;
  const paceName = () => { const m = window.VZN.pace.mode; return m === 'auto' ? 'AUTO (' + window.VZN.pace.now + ')' : m === 60 ? '60 · SMOOTHER' : '30 · COOLER'; };   // 0.87 (pace.js)
  function drawOpts() {
    const range = (k, l, a, b) => `<label>${l}<input type="range" data-k="${k}" min="${a}" max="${b}" step=".05" value="${S[k]}"></label>`, box = (k, l) => `<label>${l}<input type="checkbox" data-k="${k}" ${S[k] ? 'checked' : ''}></label>`;
    opts.innerHTML = `<div class="p"><h2>OPTIONS</h2>${range('size', 'HUD SIZE', .7, 1.4)}${range('strength', 'HUD STRENGTH', .3, 1)}${box('hud', 'SHOW THE HUD')}${box('map', 'SMALL MAP')}${box('hints', 'HINTS')}${box('fps', 'SPEED READOUT')}${window.VZN?.pace?.on ? `<label>FRAME PACE<button class="pace">${paceName()}</button></label>` : ''}
      <dl>${HELP[dev()].split('|').map(h => { const i = h.search(/ (?=W A|SHIFT|Q$|SPACE|C$|CAPS|RIGHT|LEFT|R$|F$|V$|X$|M$|\[|L3|RB|A$|B$|LT|RT|Y$|R3|PUSH|PRESS|HOLD|2ND|TAP|IN THE|JUMP IN|KEEP HOLDING|H$|T$|G$|L$)/); return `<div>${h.slice(0, i)}<span>${h.slice(i + 1)}</span></div>`; }).join('')}</dl>
      <button class="smith">GUNSMITH</button> <div class="v">${document.getElementById('hud')?.textContent || ''}</div><button>PLAY</button></div>`;
  }
  const toggle = on => { on = on ?? !opts.classList.contains('on'); if (on) { drawOpts(); document.exitPointerLock?.(); } opts.classList.toggle('on', on); };
  opts.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; S[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; apply(); });
  opts.addEventListener('click', e => { if (e.target.classList?.contains('pace')) { const p = window.VZN.pace; p.set(p.mode === 'auto' ? 60 : p.mode === 60 ? 30 : 'auto'); e.target.textContent = paceName(); return; } if (e.target.classList?.contains('smith')) { toggle(false); H.onSmith?.(); return; } if (e.target === opts || e.target.tagName === 'BUTTON') { toggle(false); if (!input.touch) input.lock?.(); } });
  $('#vopt').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); toggle(true); });
  addEventListener('keydown', e => { if (e.code === 'KeyO' && !e.repeat) toggle(); });
  apply();

  // ---- small helpers: write only when it changed; parts fall asleep after 4 quiet seconds
  const was = {}, set = (k, v, fn) => { if (was[k] !== v) { was[k] = v; fn(v); return true; } }, awake = {}, wake = (n, t = 4) => { if (!(awake[n] > 0)) el[n].classList.remove('idle'); awake[n] = t; };
  let markT = 0, hintT = 0, hintI = 0, tips = {}, acc = 0, lastDev = ''; try { tips = JSON.parse(localStorage.vz_tips || '{}'); } catch (e) {}
  const H = {
    root, el, S, key, toggle, get open() { return opts.classList.contains('on') || !!H.smith?.open; },
    sights(k) { set('xs', k > .75 ? 0 : 1, v => { el.xh.style.opacity = v; }); },   // 0.69 down the sights in first person: the gun's own sights are the crosshair
    spread(px) { set('xh', px, v => { el.xh.style.width = el.xh.style.height = v + 'px'; }); },
    mark(kind, t = .12) { if (markT > .12 && kind !== 'kill') return; markT = t; el.mark.className = ''; void el.mark.offsetWidth; el.mark.className = kind; },
    ammo(n, max, rel) { was.n0 = rel ? -1 : n; wake('wep'); if (el.tk.childElementCount !== max) el.tk.innerHTML = '<i></i>'.repeat(max);
      el.ammo.innerHTML = (rel ? '--' : n) + '<small>/ ' + max + '</small>'; el.ammo.classList.toggle('lo', !rel && n <= 4); el.tk.classList.toggle('rel', !!rel); [...el.tk.children].forEach((c, i) => c.classList.toggle('x', i < max - n));
      el.am.textContent = rel ? '--' : n; H.rounds = rel ? '...' : n + '/' + max; H.names(); document.querySelector('.vbtn.fire')?.style.setProperty('--f', n / max * 100); },
    // 0.71 which gun: its picture and its name (on touch: on the GUN button)
    gun(W) { const s = el.wep.querySelector('svg'); if (s) s.innerHTML = GUNS[W.id]; wake('wep'); let n = el.wep.querySelector('.gn'); if (!n) { n = document.createElement('div'); n.className = 'gn'; el.wep.append(n); } n.innerHTML = vt(W.word) + '<b>' + W.name + '</b>'; const b = document.querySelector('.vbtn.gun i'); if (b) b.textContent = W.id === 'rifle' ? 'RIFLE' : 'PISTOL'; H.gunW = W; },
    // a move's cooldown: 0 = just used .. 1 = ready
    cool(id, v, off) { const m = mv[id], q = Math.round(Math.min(1, Math.max(0, v)) * 40); if (m.v === q && m.o === off) return; if (q === 40 && m.v >= 0 && m.v < 40) { m.el.classList.remove('pop'); void m.el.offsetWidth; m.el.classList.add('pop'); } if (q < 40) wake('mov');
      m.v = q; m.o = off; m.f.setAttribute('stroke-dasharray', (off ? 0 : q / 40 * 84) + ' 200'); m.el.classList.toggle('rdy', q === 40 && !off); m.el.classList.toggle('off', !!off);
      const tb = document.querySelector('.vbtn.' + (id === 'slide' ? 'roll' : id)); if (tb) tb.style.setProperty('--f', q / 40 * 100); },
    // 0.108 a button is called what it does right now: RELOAD is GUARD with the gun away, HOLSTER is STANCE while he is squared up
    names() { const fists = input.gunOut === false; for (const [q, t] of [['reload', fists ? 'GUARD' : H.rounds || ''], ['holster', player.lockOn && fists ? 'STANCE' : fists ? 'DRAW' : 'HOLSTER']]) { if (input.ringed && q === 'holster') continue; const b = document.querySelector('.vbtn.' + q + ' i'); if (b && b.textContent !== t) b.textContent = t; } },
    // his blow: 'HIGH' | 'LOW' | 'HEAVY' | 'LANCE' | anything else in red. '' = nothing coming
    tell(t) { set('tell', t || '', v => { if (v) { el.tell.textContent = v; el.tell.classList.toggle('lowb', v === 'LOW'); el.tell.classList.toggle('hot', v !== 'LOW' && v !== 'HIGH'); } el.tell.classList.toggle('on', !!v); }); },
    kill(n, head) { el.kills.textContent = n + (n === 1 ? ' KILL' : ' KILLS'); H.mark('kill', .3); H.feed(head ? 'HEADSHOT' : 'TROOPER DOWN', head); },
    feed(t, hot) { const d = document.createElement('div'); d.textContent = t; if (hot) d.className = 'h'; el.feed.prepend(d); if (el.feed.childElementCount > 3) el.feed.lastChild.remove(); setTimeout(() => d.remove(), 3200); },
    // 0.66 the Signal (0..100), what the spell in hand costs, and how ready the hand is
    energy(v, c, k) { if (set('sig', Math.round(v), n => { el.sgi.style.transform = `scaleX(${n / 100})`; }) && v < 99) wake('vit', 4); set('sigC', c, n => { el.sgb.style.left = n + '%'; el.sgb.style.display = n > 1 ? '' : 'none'; }); set('sigLo', v < c, n => el.sg.classList.toggle('lo', n)); H.cool('magic', k, v < c); },
    noSignal() { wake('vit', 4); el.sg.classList.remove('dry'); void el.sg.offsetWidth; el.sg.classList.add('dry'); H.feed('NO SIGNAL'); },
    // the spell in his hand: its first letter in the ring, its name under it (on touch: on the button)
    spell(s) { const m = mv.magic; m.el.querySelector('.vt').textContent = vantic(s.word).slice(0, 2); let n = m.el.querySelector('.nm'); if (!n) { n = document.createElement('div'); n.className = 'nm'; m.el.append(n); } n.textContent = s.name; wake('mov', 4); const b = document.querySelector('.vbtn.magic i'); if (b) b.textContent = s.name; },
    signals(n, all) { el.count.innerHTML = vt(WORDS.signal) + `<span class="n"><b>${n}</b> / ${all}</span>`; el.count.title = 'SIGNALS'; },
    near(t) { set('near', t, v => { el.near.textContent = v; }); },
    // one line near the crosshair: what you can press right now. null = nothing
    prompt(id, text) { set('pro', id ? id + text + lastDev : '', v => { el.pro.classList.toggle('on', !!v); if (v) { el.proK.textContent = key(id); el.proB.textContent = text; } }); },
    hurt(n, from) { wake('vit', 6); if (from) { const a = Math.atan2(from.x - player.pos.x, from.z - player.pos.z) - player.yaw; el.dmg.style.transform = `rotate(${a}rad)`; el.dmg.classList.remove('on'); void el.dmg.getBoundingClientRect(); el.dmg.classList.add('on'); } },
    update(dt) {
      if (markT > 0 && (markT -= dt) <= 0) el.mark.className = '';
      for (const k in awake) if (awake[k] > 0 && (awake[k] -= dt) <= 0) el[k].classList.add('idle');
      H.cool('slide', player.rush || (player.rushE ?? 1) < .999 ? (player.rushE ?? 1) : 1 - Math.max(0, player.flashCd || 0) / .6);   // (0.46: the ring is the Rush meter while it isn't full)
      const V = player.vitals; if (V) {
        if (set('hp', Math.ceil(V.hp), v => { el.hpN.textContent = v; const k = `scaleX(${v / V.max})`; el.now.style.transform = el.was.style.transform = k; el.vit.classList.toggle('low', v <= 30); el.low.style.opacity = v <= 35 ? (1 - v / 45) : 0; })) wake('vit', 6);
        if (set('sh', Math.round(V.shield), v => { el.sh.style.transform = `scaleX(${v / V.maxShield})`; })) wake('vit', 6); }
      if (input.optionsTap) { input.optionsTap = false; toggle(); }
      if ((acc += dt) < .12) return; const step = acc; acc = 0;
      set('dev', dev(), v => { lastDev = v; for (const k in mv) mv[k].k.textContent = k === 'magic' && !H.magicOn ? '' : key(k); });
      input.relabel?.(player.mode === 'fly' ? AIR : player.mode === 'glide' ? AIRG : null);   // 0.85
      H.names();
      // 0.108 the first two fights: what your hands can do, one line at a time
      if (player.lockOn && player.meet && S.hints && !input.ringed && (tips.duel || 0) < 2) { H._d = (H._d || 0) + step; const L = [['guard', 'HOLD. JUST IN TIME: PARRY'], ['melee', 'HOLD, LET GO: THE LANCE'], ['stance', 'CHANGE YOUR STANCE']], i = Math.floor(H._d / 3.6); if (i < L.length) H.duelTip = L[i]; else { H.duelTip = null; H._d = 0; tips.duel = (tips.duel || 0) + 1; try { localStorage.vz_tips = JSON.stringify(tips); } catch (e) {} } } else H.duelTip = null;
      // prompts, most urgent first
      const air = player.mode === 'walk' && !player.ground && player.air > .45 && player.glides;
      if (was.n0 > 0 && was.n0 <= 4 && S.hints && input.gunOut !== false) H.prompt('reload', 'RELOAD'); else if (H.duelTip) H.prompt(H.duelTip[0], (input.touch ? H.duelTip[0].toUpperCase() + ': ' : '') + H.duelTip[1]); else if (S.hints && air && (tips.glide || 0) < 6) { if (!H._g) { H._g = 1; tips.glide = (tips.glide || 0) + 1; try { localStorage.vz_tips = JSON.stringify(tips); } catch (e) {} } H.prompt('jump', 'GLIDE'); } else if (S.hints && player.mode === 'glide' && player.flight.unlocked && (tips.fly || 0) < 8) { if (!H._f) { H._f = 1; tips.fly = (tips.fly || 0) + 1; try { localStorage.vz_tips = JSON.stringify(tips); } catch (e) {} } H.prompt('slide', 'FLY'); } else { H._f = 0; H._g = 0; H.prompt(null); }
      // the first half minute: the few things worth knowing, one at a time, then never again
      if (S.hints && !tips.intro && !input.touch && hintI < 4) { hintT -= step; if (hintT < 1) el.hint.classList.remove('on'); if (hintT <= 0) { const l = [`TAP ${key('slide')}  SLIDE · HOLD ${key('slide')}  RUSH`, `RUSH INTO A WALL TO RUN UP IT · ${key('jump')} BY A WALL TO RUN ON IT`, `${key('pulse')}  PULSE · OUT OF A RUSH IT REACHES FURTHER`, `${key('options')}  OPTIONS AND ALL CONTROLS`]; el.hint.textContent = l[hintI++]; el.hint.classList.add('on'); hintT = 6; } }
      else if (hintI === 4 && (hintT -= step) < 1) { hintI = 5; el.hint.classList.remove('on'); tips.intro = 1; try { localStorage.vz_tips = JSON.stringify(tips); } catch (e) {} }
    } };
  H.cool('pulse', 1); wake('vit'); wake('wep'); wake('mov');
  return H;
}
