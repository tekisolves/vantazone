// MAGIC (0.43): the frame the magic system will hang on. SWITCHED OFF (MAGIC_ON = false): no spell does anything yet.
// What is ready: a list of spells, the Signal you spend on them and how it refills, cooldowns, the key (E, LB, a touch button that
// only appears when this is on), the slot on the HUD, and the focus cuff on his left wrist that spells will come out of.
// To make a spell real: give it a cast(ctx) function and turn MAGIC_ON on. ctx = { scene, player, combat, hand, aim }.
//   hand = the world position of the focus cuff's hand; aim = the camera's forward ray
export const MAGIC_ON = false;
export const SPELLS = {
  ember:     { name: 'EMBER',     word: 'yari', cost: 25, cooldown: 1.2, pose: 'Spell_Simple_Shoot', cast: null },   // a thrown coal
  stillness: { name: 'STILLNESS', word: 'tave', cost: 40, cooldown: 9,   pose: 'Spell_Simple_Shoot', cast: null },   // everything near you slows
  thread:    { name: 'THREAD',    word: 'situ', cost: 15, cooldown: 4,   pose: 'Spell_Simple_Shoot', cast: null },   // a line of light that pulls you to it
};
export function makeMagic(ctx, { on = MAGIC_ON, spells = SPELLS } = {}) {
  const M = { on, spells, equipped: Object.keys(spells)[0], signal: 100, max: 100, cd: {}, onCast: null,
    get spell() { return spells[M.equipped]; },
    next() { const k = Object.keys(spells); M.equipped = k[(k.indexOf(M.equipped) + 1) % k.length]; },
    // why a cast can't happen ('off', 'empty', 'wait', 'signal'), or null when it can
    blocked(id = M.equipped) { const s = spells[id]; return !M.on ? 'off' : !s?.cast ? 'empty' : M.cd[id] > 0 ? 'wait' : M.signal < s.cost ? 'signal' : null; },
    cast(id = M.equipped) { if (M.blocked(id)) return false; const s = spells[id], { player } = ctx; M.signal -= s.cost; M.cd[id] = s.cooldown; player.ch?.upper?.(s.pose);
      s.cast({ ...ctx, aim: player.cam.getForwardRay(60) }); M.onCast?.(id); return true; },
    update(dt, input) { if (!M.on) return; for (const k in M.cd) M.cd[k] = Math.max(0, M.cd[k] - dt); M.signal = Math.min(M.max, M.signal + 6 * dt); if (input.magic) M.cast(); } };
  return M;
}
