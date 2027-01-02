// THE MISSION (0.45): THE DARK WATCH (called HALCYON before 0.73) holds the Signals. Each one has a squad on it; put them down and the Signal is free.
// Free FOUR and the Watch sends its WARDEN to the twisted grove (his keep, explore/strongholds.js). Beat the Warden, and with the Watch broken
// nothing stands between the Choir and the last Signal: 0.75 THE FIRST VOICE sings at the Undersong. Silence her and the island is yours.
// 0.73 THE HOLLOW CHOIR: every Signal you free, they come to sing open, a few seconds after you touch it (game/choir.js). Silence them and
// it holds. Walk away and they wait for you there.
// The troopers are a small pool that moves to whichever held Signal you are near (no new bodies are ever made
// during play, so a phone never stutters). Going down puts you back at the last Signal you freed.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { wardenCape } from '../world/cape.js';
import { INK, TYPE } from '../style/identity.js';
import { PLACES } from '../explore/strongholds.js';

const NEED = 4, GROVE = 1, WAKE = 85, BOSS_HP = 1100, VOICE_HP = 1400;
export function makeMission({ scene, world, player, combat, beacons, banner, sound = () => {} }) {
  const pool = combat.foes.filter(f => f.clan !== 'choir'), choir = combat.foes.filter(f => f.clan === 'choir'), boss = combat.add(pool[0].lane.x, pool[0].lane.z, true);
  boss.boss = true; wardenCape(boss); boss.k *= 1.5; boss.root.scaling.setAll(boss.k); boss.body.scaling.setAll(1.5); boss.head.scaling.setAll(1.5);
  let won = false; try { won = !!localStorage.vznNextWarden; } catch (e) { }
  const LAIR = PLACES.find(P => P.id === 'voiceLair'), voice = combat.add(LAIR.x, LAIR.z, false, 'voice'); voice.boss = true; voice.k *= 1.3; voice.root.scaling.setAll(voice.k);
  let voiceWon = false, voiceOn = false, vcalled = 0; try { voiceWon = !!localStorage.vznVoice; } catch (e) { }
  let site = null, bossOn = false, checkpoint = { x: player.pos.x, z: player.pos.z }, endT = -1;

  const css = document.createElement('style'); css.textContent = `
  #vzgoal{position:fixed;left:50%;top:58px;transform:translateX(-50%);pointer-events:none;z-index:4;font:700 13px ${TYPE.display};letter-spacing:.14em;color:${INK.bone};-webkit-text-stroke:3px ${INK.vanta};paint-order:stroke fill;white-space:nowrap}
  #vzboss{position:fixed;left:50%;bottom:58px;width:min(520px,62vw);transform:translateX(-50%);pointer-events:none;z-index:4;display:none;text-align:center;font:800 15px ${TYPE.display};letter-spacing:.3em;color:${INK.bone}}
  #vzboss .b{height:8px;margin-top:4px;background:rgba(11,10,16,.7);border:1px solid ${INK.line};transform:skewX(-24deg)}
  #vzboss .b i{display:block;height:100%;width:100%;background:${INK.ember};transition:width .15s}
  #vzend{position:fixed;inset:0;z-index:20;display:none;flex-direction:column;align-items:center;justify-content:center;background:rgba(11,10,16,.82);color:${INK.bone};font-family:${TYPE.display};text-align:center}
  #vzend h1{font-size:clamp(34px,8vw,72px);letter-spacing:.1em;margin:0;color:${INK.halo}}
  #vzend p{font:500 13px ${TYPE.mono};letter-spacing:.18em;opacity:.8;margin:14px 20px}
  #vzend button{margin-top:18px;padding:12px 30px;font:800 16px ${TYPE.display};letter-spacing:.2em;background:${INK.signal};color:${INK.vanta};border:0;transform:skewX(-12deg);cursor:pointer}`;
  document.head.appendChild(css);
  const el = id => { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); return d; };
  const goal = el('vzgoal'), bar = el('vzboss'), end = el('vzend');
  bar.innerHTML = 'THE WARDEN<div class="b"><i></i></div>'; const fill = bar.querySelector('i');
  end.innerHTML = '<h1>THE ISLAND IS YOURS</h1><p>THE WARDEN HAS FALLEN. THE SIGNALS SING AGAIN.</p><p class="s"></p><button>KEEP EXPLORING</button>';
  end.querySelector('button').onclick = () => { end.style.display = 'none'; };
  const started = performance.now();

  // the Warden's ground-breaking blow: a ring that spreads. Jump it, or dash through it
  const ringMat = new StandardMaterial('shock', scene); ringMat.disableLighting = true; ringMat.emissiveColor = new Color3(1, .35, .18); ringMat.fogEnabled = false;
  const ring = CreateTorus('shock', { diameter: 2, thickness: .09, tessellation: 28 }, scene); ring.material = ringMat; ring.isPickable = false; ring.setEnabled(false);
  let slamT = 6, wind = -1, wave = -1, hitByWave = false, called = 0;

  function spot(cx, cz, r0, r1) {
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (combat.brain.free(x, z, world.groundAt(x, z))) return { x, z }; }
    return { x: cx + r0, z: cz };
  }
  function park(f) { f.parked = true; f.dead = 1e9; f.root.setEnabled(false); f.body.isPickable = f.head.isPickable = false; combat.brain.stop(f); f.sleep?.(true); }
  function place(f, at) { f.parked = false; f.noRespawn = true; f.off = false; f.root.setEnabled(true); f.sleep?.(false); f.spawn(world, at, 0); f.range = [-4, 4]; f.lane = at; }
  function deploy(b) {
    site = b; const n = Math.min(5, 3 + Math.floor(beacons.filter(q => q.found).length / 2));
    pool.forEach((f, i) => i < n ? place(f, spot(b.x, b.z, 5, 14)) : park(f));
  }
  function stand() { pool.forEach(park); site = null; }
  function deployBoss(b) {
    deploy(b); pool.slice(2).forEach(park); place(boss, spot(b.x, b.z, 4, 9)); boss.hp = boss.maxHp = BOSS_HP; boss.near = 7; boss.far = 16; boss.burst = 8; boss.rate = .1; boss.windup = 1; boss.run = 3.2; boss.dmg = 6;
    bossOn = true; called = 0; slamT = 6; banner('THE WARDEN', 'THE WATCH WILL NOT GIVE UP THE GROVE', 'zeku'); sound('horn');
  }
  function endBoss() { bossOn = false; bar.style.display = 'none'; ring.setEnabled(false); wind = wave = -1; park(boss); }
  park(boss); pool.forEach(park); choir.forEach(park); park(voice);
  // ---- 0.75 THE FIRST VOICE at the Undersong. Her VERSE: three waves of song run out from her a beat apart. Jump each on the beat (or dash)
  const vMat = new StandardMaterial('verse', scene); vMat.disableLighting = true; vMat.emissiveColor = new Color3(.62, .4, 1); vMat.fogEnabled = false;
  const verse = [0, 1, 2, 3].map(() => { const m = CreateTorus('verse', { diameter: 2, thickness: .1, tessellation: 28 }, scene); m.material = vMat; m.isPickable = false; m.setEnabled(false); return { m, r: -1, hit: false }; });
  let verseT = 7, verseTell = -1, verseLeft = 0, verseGap = 0;
  function deployVoice() { voiceOn = true; vcalled = 0; verseT = 7; place(voice, { x: LAIR.x, z: LAIR.z + 3 }); Object.assign(voice, { hp: VOICE_HP, maxHp: VOICE_HP, mind: 'fight', cd: 1.5, ringCd: 4, volley: 0 });
    bar.firstChild.textContent = 'THE FIRST VOICE'; fill.style.background = '#9b6bff'; banner('THE FIRST VOICE', 'SHE WILL SING THE LAST DOOR OPEN', 'vanta keru ya'); sound('choirSee'); sound('horn', .6); }
  function endVoice() { voiceOn = false; bar.style.display = 'none'; verse.forEach(v => { v.r = -1; v.m.setEnabled(false); }); verseTell = -1; verseLeft = 0; park(voice); choirGo(); bar.firstChild.textContent = 'THE WARDEN'; fill.style.background = ''; }
  function updateVoice(dt) {
    const p = voice.ch.root.position, d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z), lair = Math.hypot(LAIR.x - player.pos.x, LAIR.z - player.pos.z);
    if (!voiceOn) { if (won && !voiceWon && lair < 40 && !site && !bossOn && !song?.on) deployVoice(); return; }
    if (lair > 120) { endVoice(); return; }
    bar.style.display = 'block'; fill.style.width = Math.max(0, voice.hp / voice.maxHp * 100) + '%';
    if (voice.hp <= 0) { voiceWon = true; try { localStorage.vznVoice = '1'; } catch (e) { } voiceOn = false; bar.style.display = 'none'; verse.forEach(v => { v.r = -1; v.m.setEnabled(false); }); for (const f of choir) if (!f.parked && !f.dead) f.hurt(999, 'chest'); combat.choir.rest(); endT = 4; sound('win'); return; }
    const hurt = 1 - voice.hp / voice.maxHp;
    // she calls her Choir at two thirds; at one third she sings faster and longer
    if (vcalled === 0 && hurt > .34) { vcalled = 1; choir.forEach((f, i) => { place(f, spot(LAIR.x, LAIR.z, 8, 14)); f.hp = f.maxHp = f.role === 'hollow' ? 280 : 220; f.mind = 'fight'; }); banner('SHE CALLS', 'THE CHOIR ANSWERS', 'rilu deri'); }
    if (vcalled === 1 && hurt > .67) { vcalled = 2; voice.volley = 7; banner('THE LAST VERSE', 'SHE SINGS WITH EVERYTHING SHE HAS', 'vanta keru ya'); }
    // THE VERSE: she stops and lifts her hands (1.2 s, a big word over her), then the waves come, one on each beat
    if (verseTell < 0 && verseLeft === 0 && (verseT -= dt) <= 0 && d < 24) { verseTell = 1.2; combat.brain.stop(voice); combat.glyphs?.say?.('vanta keru ya', p.add(new Vector3(0, 3.2 * voice.k, 0)), new Vector3(0, 0, 1), { colour: 'dark', r: 1.2, k: 1, hold: 1.2 }); sound('charge'); }
    if (verseTell >= 0) { voice.hitT = Math.max(voice.hitT, .1); if ((verseTell -= dt) < 0) { verseLeft = vcalled === 2 ? 4 : 3; verseGap = 0; } }
    if (verseLeft > 0 && (verseGap -= dt) <= 0) { const v = verse.find(q => q.r < 0); if (v) { v.r = .5; v.hit = false; v.at = p.clone(); v.m.setEnabled(true); sound('choirRise', 1, p); player.shake = Math.max(player.shake ?? 0, .15); } verseLeft--; verseGap = vcalled === 2 ? .48 : .6; if (!verseLeft) verseT = vcalled === 2 ? 6 : 9; }
    for (const v of verse) { if (v.r < 0) continue; v.r += dt * 11; v.m.position.set(v.at.x, v.at.y + .2, v.at.z); v.m.scaling.set(v.r, 1.4, v.r);
      const pd = Math.hypot(player.pos.x - v.at.x, player.pos.z - v.at.z);
      if (!v.hit && Math.abs(pd - v.r) < .55 && player.pos.y - world.groundAt(player.pos.x, player.pos.z) < .5 && !(player.rollT > 0) && !(player.dodgeT > 0)) { v.hit = true; player.vitals.hurt(18, v.at); }
      if (v.r > 22) { v.r = -1; v.m.setEnabled(false); } }
  }
  // ---- 0.73 the Choir comes to the Signals you free
  let song = null, sung = []; try { sung = JSON.parse(localStorage.vznChoir || '[]'); } catch (e) { }
  const known = new Set(beacons.filter(b => b.found).map(b => b.i));
  function choirCome(b) { song = { b, t: 0, on: true }; choir.forEach((f, i) => { place(f, spot(b.x, b.z, 10, 16)); f.hp = f.maxHp = f.role === 'hollow' ? 280 : 220; f.mind = 'fight'; });
    banner('THE HOLLOW CHOIR', 'THEY HAVE COME TO SING IT OPEN', 'rilu deri'); sound('choirSee'); }
  function choirGo() { choir.forEach(park); combat.choir.rest(); if (song) song.on = false; }
  for (const b of beacons) b.held = !b.found && (b.i !== GROVE || !won);

  const M = {
    boss, pool, deploy, place, park,   /* (place, park: explore/theWatch.js moves the same few fighters) */ get site() { return site; }, get bossOn() { return bossOn; }, checkpoint: () => checkpoint,
    // you went down: back to the last Signal you freed, and the fight resets
    voice, get voiceOn() { return voiceOn; }, get won() { return won; }, set won(v) { won = v; },
    respawn() { if (voiceOn) endVoice(); if (bossOn) endBoss(); stand(); if (song?.on) { choirGo(); song.t = -4; } player.pos.set(checkpoint.x, world.groundAt(checkpoint.x, checkpoint.z) + .1, checkpoint.z); player.vx = player.vy = player.vz = 0; },
    update(dt) {
      const freed = beacons.filter(b => b.found && b.i !== GROVE).length, grove = beacons.find(b => b.i === GROVE);
      // which held Signal are we at?
      let near = null, nd = WAKE; for (const b of beacons) if (b.held && (b.i !== GROVE || (freed >= NEED && !won))) { const d = Math.hypot(b.x - player.pos.x, b.z - player.pos.z); if (d < nd) { nd = d; near = b; } }
      if (near && near !== site) { if (near === grove) deployBoss(grove); else { if (bossOn) endBoss(); deploy(near); banner('SIGNAL HELD', near.n, 'mise'); } }
      if (site && Math.hypot(site.x - player.pos.x, site.z - player.pos.z) > WAKE * 1.7) { if (bossOn) endBoss(); stand(); }
      // won this one?
      if (site && !bossOn && pool.every(f => f.parked || f.dead)) { site.held = false; checkpoint = { x: site.x + 2, z: site.z + 2 }; banner('THE GUARD IS DOWN', 'TOUCH THE SIGNAL', 'rilu'); sound('clear'); site = null; }
      if (bossOn) {
        const p = boss.ch.root.position, d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
        bar.style.display = 'block'; fill.style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%';
        if (boss.hp <= 0) { won = true; try { localStorage.vznNextWarden = '1'; } catch (e) { } for (const f of pool) if (!f.parked && !f.dead) f.hurt(999, 'chest'); grove.held = false; bossOn = false; bar.style.display = 'none'; ring.setEnabled(false); site = null; endT = 4; sound('win'); }
        else {
          if (called === 0 && boss.hp < boss.maxHp * .66) { called = 1; for (const f of pool.slice(0, 2)) place(f, spot(site.x, site.z, 6, 14)); banner('HE CALLS', 'MORE OF THE WATCH', 'zeku'); }
          if (called === 1 && boss.hp < boss.maxHp * .33) { called = 2; for (const f of pool.slice(0, 3)) place(f, spot(site.x, site.z, 6, 14)); boss.run = 4.4; boss.windup = .7; }
          // THE SLAM: he drops to one knee (the warning), then the ring runs out from him
          if (wind < 0 && wave < 0 && (slamT -= dt) <= 0 && d < 18 && boss.mind !== 'patrol') { wind = 1.1; sound('charge'); }
          if (wind >= 0) { boss.hitT = Math.max(boss.hitT, .1); if (boss.state.F !== 'Fixing_Kneeling') boss.pose('Fixing_Kneeling', .45); combat.brain.stop(boss);
            ring.setEnabled(true); ring.position.set(p.x, p.y + .15, p.z); ring.scaling.setAll(2.6 - wind * 1.4);
            if ((wind -= dt) < 0) { boss.clearFull(); wave = 0; hitByWave = false; player.shake = Math.max(player.shake ?? 0, .35); sound('slam'); world.damage?.ground(p, .9); } }
          else if (wave >= 0) { wave += dt * 14; ring.position.set(p.x, p.y + .2, p.z); ring.scaling.set(wave, 1.5, wave);
            const pd = Math.hypot(player.pos.x - ring.position.x, player.pos.z - ring.position.z);
            if (!hitByWave && Math.abs(pd - wave) < .6 && player.pos.y - world.groundAt(player.pos.x, player.pos.z) < .5 && !(player.rollT > 0)) { hitByWave = true; player.vitals.hurt(30, p); }
            if (wave > 17) { wave = -1; ring.setEnabled(false); slamT = boss.hp < boss.maxHp * .33 ? 5 : 8; } }
        }
      }
      updateVoice(dt);
      // the Choir: a few seconds after you touch a Signal they come for it; silence them and it holds
      for (const b of beacons) if (b.found && !known.has(b.i)) { known.add(b.i); if (!sung.includes(b.i) && b.i !== GROVE && !bossOn) song = { b, t: -6, on: false }; }
      if (song) { const d = Math.hypot(song.b.x - player.pos.x, song.b.z - player.pos.z);
        if (!song.on) { if ((song.t += dt) >= 0 && d < WAKE && !site && !bossOn && !voiceOn) choirCome(song.b); }
        else if (d > WAKE * 1.7) { choirGo(); song.t = 0; }
        else if (!voiceOn && choir.every(f => f.parked || f.dead)) { sung.push(song.b.i); try { localStorage.vznChoir = JSON.stringify(sung); } catch (e) { } song = null; banner('THE SIGNAL HOLDS', 'THE CHOIR IS SILENT', 'rilu'); sound('clear'); } }
      if (endT > 0 && (endT -= dt) <= 0) { const v = voiceWon; end.querySelector('h1').textContent = v ? 'THE SONG IS ENDED' : 'THE WARDEN HAS FALLEN'; end.querySelector('p').textContent = v ? 'THE SIGNALS ANSWER TO YOU NOW. THE DARK SLEEPS, AND IT LISTENS.' : 'THE WATCH IS BROKEN. BUT THE CHOIR IS SINGING AT THE UNDERSONG.'; const s = Math.round((performance.now() - started) / 1000); end.querySelector('.s').textContent = `SIGNALS ${beacons.filter(b => b.found).length}/${beacons.length} · ${Math.floor(s / 60)} MIN ${s % 60} SEC`; end.style.display = 'flex'; document.exitPointerLock?.(); }
      const g = won ? (voiceWon ? '' : voiceOn ? 'SILENCE THE FIRST VOICE' : 'THE FIRST VOICE SINGS AT THE UNDERSONG') : freed < NEED ? `FREE THE SIGNALS  ${freed}/${NEED}` : bossOn ? 'BRING DOWN THE WARDEN' : 'THE WARDEN WAITS IN THE TWISTED GROVE';
      if (goal.textContent !== g) goal.textContent = g;
    } };
  M.tick = M.update;   // (the test studio turns update off; tests turn it back on with this)
  return M;
}
