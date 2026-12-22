// PACE (0.87): a steady beat instead of a sprint. Why the game got slow after a few minutes on the Motorola:
// it drew as many frames as the phone could manage, so the chips ran flat out, all the time. A phone that runs flat out gets hot, and a
// hot phone turns its own chips down (Android's guide to thermal throttling). Nothing was piling up in the game; the phone was tired.
// So a phone now runs to a beat it can hold ALL DAY, with a rest in every frame:
//   60  a phone never draws more than about 60 a second, even on a 90 or 120 Hz screen (the rest is only heat)
//   30  a phone that can't hold 60 is moved to an even 30. An even 30 feels better than a 38-to-50 wobble, it's what most console games
//       ran at, and it halves the work: the phone stays cool, so it's still smooth in half an hour
// AUTO (the default) finds the beat by itself, remembers it for next time, and now and then tries 60 again (after 2 minutes, then 4, 8...).
// O (options) has FRAME PACE: AUTO, 60 or 30. Laptops are left alone. ?pace=30 / ?pace=60 in the link does the same, for tests.
// The quality director (quality.js) then judges the picture against this beat, not against 60.
const KEY = 'vz_pace';
export function makePace(engine, tier) {
  let kept = {}; try { kept = JSON.parse(localStorage[KEY] || '{}'); } catch (e) { }
  const q = +new URLSearchParams(location.search).get('pace');
  const S = { on: !!tier.phone || q === 30 || q === 60, mode: q === 30 || q === 60 ? q : kept.mode || 'auto', now: 60, hz: 60, real: 60, changed: 0, every: 1 };
  const save = () => { if (!q) try { localStorage[KEY] = JSON.stringify({ mode: S.mode, held: S.now }); } catch (e) { } };
  const pick = () => { S.now = S.mode === 'auto' ? (kept.held === 30 ? 30 : 60) : S.mode; }; pick();
  // the screen's own rhythm: the shortest gap we see between two screen refreshes
  const gaps = new Float32Array(90).fill(99); let g = 0, lastTick = 0, lastFrame = 0;
  function seen(ts) { const d = ts - lastTick; lastTick = ts; if (d > 3 && d < 60) gaps[g++ % 90] = d;
    if (g % 90 === 0 && g) { const a = Array.from(gaps).sort((x, y) => x - y)[9], hz = 1000 / a; S.hz = [60, 90, 120, 144].reduce((b, h) => Math.abs(h - hz) < Math.abs(b - hz) ? h : b, 60); } }
  // frames are only even if each stays up for a whole number of refreshes. 60 on a 90 Hz screen would be 1, 2, 1, 2...: so a small phone
  // gets 45 there (2 each, always), a strong one 90
  const beat = () => { const n = S.hz / S.now; S.every = Math.max(1, S.hz === 90 && S.now === 60 && tier.name !== 'LOW' ? 1 : Math.round(n)); S.real = S.hz / S.every; return S.every; };
  // Babylon asks here for its next frame; it gets one every `every` screen refreshes, so its own clock (getDeltaTime) stays right
  if (S.on) engine.customAnimationFrameRequester = { requestAnimationFrame(cb) {
    const step = ts => { seen(ts); const n = beat(); if (n > 1 && ts - lastFrame < (n - .5) * 1000 / S.hz) return requestAnimationFrame(step); lastFrame = ts; cb(ts); };
    return requestAnimationFrame(step); } };
  const go = to => { if (S.now === to) return; S.now = to; S.changed++; slow = 0; steady = 0; save(); };
  let slow = 0, steady = 0, wait = 120, trial = 0;
  S.set = m => { S.mode = m; kept.held = 60; pick(); wait = 120; slow = steady = trial = 0; S.changed++; save(); };
  // once a second, from the director: fps = how it went
  S.judge = fps => {
    if (!S.on || S.mode !== 'auto') return; if (trial > 0) trial--;
    if (S.now === 60) { slow = fps < S.real * .83 ? slow + 1 : Math.max(0, slow - .5); if (slow >= (trial > 0 ? 3 : 6)) { if (trial > 0) wait = Math.min(1920, wait * 2); trial = 0; go(30); } }
    else { steady = fps > S.real * .95 ? steady + 1 : Math.max(0, steady - 5); if (steady >= wait) { trial = 45; go(60); } }
  };
  return S;
}
