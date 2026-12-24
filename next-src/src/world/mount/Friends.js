// WHOSE SIDE ARE YOU ON. A great beast's power never hurts its own side: not its rider, not whoever it is following, not their allies. So it can attack with everything
// it has while someone stands in the middle of it, and nobody has to aim round anybody.
//   const side = new Friends();   side.add(runner);   side.has(runner)
//   side.burn(targets, heatAt, dt, power)   gives every target what it deserves: foes are hurt, friends are only bathed in it
// A target is anything with { p: where it is }. Foes also need hurt(amount). Friends may have bathed(heat, dt), to show that it touched them and did nothing.
// This is the ONLY place that decides. Any beast (Skree's strike and roar too) should send its harm through here and never check for itself.
export class Friends {
  constructor(...who) { this.set = new Set(who); }
  add(who) { this.set.add(who); return this; }
  remove(who) { this.set.delete(who); return this; }
  has(who) { return this.set.has(who) || !!who?.side && [...this.set].some(f => f.side && f.side === who.side); }          // (or anyone who carries the same `side`)
  burn(targets, heatAt, dt, power = 60) { let hurt = 0; for (const t of targets) { const h = heatAt(t.p, t); if (h <= 0) continue; if (this.has(t)) t.bathed?.(h, dt); else { t.hurt?.(h * power * dt); hurt++; } } return hurt; }
}
