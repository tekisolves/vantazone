// THE WILL: what a beast decides to DO. The Mind notices, the Will acts, the body shows it.
// A behaviour is a little story, written from top to bottom as a generator. `yield` means "one frame later", so a story can take as long as it likes and be dropped at any moment:
//     *hunt() { this.look('hare'); yield* wait(1); yield* until(() => close(), 8); this.pounce(); }
//   will.start(story)   begin another one now (the old one's `finally` tidies up)      will.tick(dt)   every frame
export class Will {
  constructor() { this.story = null; this.dt = 0; this.t = 0; this.next = null; }
  start(story) { this.stop(); this.story = story; }
  stop() { const s = this.story; this.story = null; s?.return(); }
  tick(dt) { this.dt = dt; this.t += dt; if (this.story?.next().done) { this.story = null; this.next?.(); } }
  *wait(s) { for (let t = 0; t < s; t += this.dt) yield; }
  // until something is true, or it has taken too long. Tells you which
  *until(f, long = 9, each) { for (let t = 0; t < long; t += this.dt) { if (f()) return true; each?.(t, this.dt); yield; } return false; }
}
