// VITALS (0.43): the hero's health and shield. The enemies don't shoot yet, so nothing calls hurt() in normal play; the HUD, the
// damage arcs and the recovery all already work, so the day they do it is one line: player.vitals.hurt(12, enemyPosition).
// Rules: damage eats the shield first; after 4.5 quiet seconds the shield comes back, health only by a pick-up.
export function makeVitals({ hp = 100, shield = 50 } = {}) {
  const V = { hp, max: hp, shield, maxShield: shield, quiet: 99, down: false, onHurt: null, onDown: null,
    hurt(n, from = null) { if (V.down || n <= 0) return; V.quiet = 0; const s = Math.min(V.shield, n); V.shield -= s; V.hp = Math.max(0, V.hp - (n - s));
      V.onHurt?.(n, from, s >= n); if (V.hp <= 0) { V.down = true; V.onDown?.(); } },
    heal(n) { V.hp = Math.min(V.max, V.hp + n); },
    reset() { V.hp = V.max; V.shield = V.maxShield; V.down = false; V.quiet = 99; },
    update(dt) { V.quiet += dt; if (!V.down && V.quiet > 4.5 && V.shield < V.maxShield) V.shield = Math.min(V.maxShield, V.shield + 22 * dt); } };
  return V;
}
