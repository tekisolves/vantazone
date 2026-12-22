// MAGIC (0.43 the frame, 0.66 real): the spells he owns, the one energy bar they are paid from, and casting them.
//
// ONE BAR. Everything of his runs on the Signal: the Rush, the Almighty and now the spells spend the same meter (player.rushE, 0..1, shown
// as 0..100). It comes back on its own a moment after you stop spending (RUSH.refill in game/player.js), or fast by powering up (hold R).
// A SPELL IS ITS CODE (game/spell.js reads it, game/spellfx.js does it). Changing the text below changes the spell; the player will be able to
// do the same from inside the game. What a spell costs is worked out from what it does, never typed in by hand.
import { read, start, price, cost } from './spell.js';
import { makeSpellFx } from './spellfx.js';

export const MAGIC_ON = true;
export const CAST = { wind: .13, gap: .32 };   // s from the key to the word leaving his hand (the arm is coming up); s between casts
export const SPELLS = {
  ember: { name: 'EMBER', word: 'yari', about: 'A fire that leaps to the next trooper.', code: `yari(size=1.2, speed=48)
on hit:
  yari(size=.5)` },
  thread: { name: 'THREAD', word: 'situ', about: 'Drags a trooper to you, or you to a wall.', code: `situ(reach=32, pull=1)` },
  stillness: { name: 'STILLNESS', word: 'tave', about: 'Time stops. Your blows wait, then all land at once.', code: `tave(size=7, time=3, slow=.95)` },
};
export function makeMagic({ scene, player, combat, world, tier, hud, sound = () => {} }, { on = MAGIC_ON } = {}) {
  const fx = makeSpellFx({ scene, player, combat, world, tier, sound, feed: t => hud?.feed?.(t, true) });
  const spells = Object.entries(SPELLS).map(([id, s]) => ({ id, ...s, steps: null, error: null, price: null })), live = [];
  const M = { on, spells, fx, i: 0, gap: 0, wind: null, onCast: null, onSwap: null,
    get spell() { return spells[M.i]; }, get signal() { return (player.rushE ?? 1) * 100; }, get running() { return live.length; },
    // put code into a spell. False if it doesn't read; the reason is in spell.error { line, message } and the old spell keeps working
    write(s, code) { s.error = null; try { const steps = read(code); s.steps = steps; s.code = code; s.price = price(steps); return true; } catch (e) { s.error = { line: e.line ?? 0, message: e.message }; return false; } },
    pick(i) { i = (i + spells.length) % spells.length; if (i !== M.i) { M.i = i; sound('swap'); } hud?.spell?.(M.spell); M.onSwap?.(M.spell); },
    // why he can't cast now, or null
    blocked() { const s = M.spell, P = player; return !M.on ? 'off' : P.vitals?.down || P.mode === 'climb' || P.kneelT > 0 ? 'busy' : M.gap > 0 || M.wind ? 'wait' : !s.steps?.length ? 'empty' : first(s) > M.signal ? 'signal' : null; },
    cast() { const why = M.blocked(); if (why) { if (why === 'signal') { hud?.noSignal?.(); sound('dry'); } return false; }
      player.ch?.upper?.('Spell_Simple_Shoot'); player.castT = .55; player.ch?.limbs?.human?.say(M.spell.steps.find(x => x.k === 'say')?.w ?? M.spell.steps.find(x => x.k === 'say')?.word); player.shotT = 9; sound('cast'); M.wind = { s: M.spell, t: CAST.wind }; M.gap = CAST.gap; return true; },
    go(s) { let paid = 0; live.push(start(s.steps, { spawn: k => live.push(k),
        env: at => { const p = at?.p || player.pos, n = combat.foes.filter(f => !f.dead && !f.parked).map(f => Math.hypot(f.ch.root.position.x - p.x, f.ch.root.position.z - p.z)); return { near: Math.min(99, ...n), foes: n.filter(d => d < 12).length, signal: M.signal, health: player.vitals?.hp ?? 100 }; },
        say(w, a, hit, at) { const c = cost(w, a); if (c > M.signal + .01) { if (!at) { hud?.noSignal?.(); sound('dry'); } return false; } player.rushE = Math.max(0, (player.rushE ?? 1) - c / 100); player.rushIdle = 0; paid += c; s.paid = paid; fx.say(w, a, at, hit); } })); M.onCast?.(s); },
    update(dt, input) { if (!M.on) return; M.gap -= dt; player.castT = Math.max(0, (player.castT ?? 0) - dt);
      if (input) { if (input.magicPick) { M.pick(input.magicPick - 1); input.magicPick = 0; } if (input.magicNext) { M.pick(M.i + (input.magicNext < 0 ? -1 : 1)); input.magicNext = 0; } if (input.magic) M.cast(); }
      if (M.wind && (M.wind.t -= dt) <= 0) { const s = M.wind.s; M.wind = null; M.go(s); }
      for (let i = live.length - 1; i >= 0; i--) if (!live[i](dt)) live.splice(i, 1);
      fx.update(dt); hud?.energy?.(M.signal, first(M.spell), M.gap > 0 ? 1 - M.gap / CAST.gap : 1); },
    clear() { live.length = 0; M.wind = null; fx.clear(); } };
  // what the first word costs: enough for that and the spell starts (it stops by itself when the bar is empty)
  const first = s => { if (s.first === undefined || s.firstOf !== s.steps) { s.firstOf = s.steps; const w = s.steps?.find(x => x.k === 'say'); s.first = w ? price([{ ...w, hit: null }]).now : 0; } return s.first; };
  for (const s of spells) if (!M.write(s, s.code)) console.error('spell', s.id, s.error);
  hud?.spell?.(M.spell); return M;
}
