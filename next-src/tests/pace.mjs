// 0.87 the frame pace (src/pace.js) on make-believe screens: node next-src/tests/pace.mjs
// Each run is a phone with a screen of `hz` that needs `work(t)` ms for a frame. Prints what the pace settles on and how even the frames are.
globalThis.location = { search: '' }; let store = {}; globalThis.localStorage = new Proxy(store, { get: (o, k) => o[k], set: (o, k, v) => (o[k] = v, true) });
const { makePace } = await import('../src/pace.js'); let ok = true;
function run(hz, secs, work, keep, name = 'LOW') {
  if (!keep) for (const k in store) delete store[k]; let now = 0, q = []; globalThis.requestAnimationFrame = f => (q.push(f), 1); const vs = 1000 / hz, eng = {}, S = makePace(eng, { phone: true, name });
  const out = []; let last = 0, sec = 0, n = 0, worked = 0; const log = [];
  const frame = ts => { out.push(ts - last); last = ts; const w = work(now / 1000); now += w; worked += w; n++; if (ts - sec >= 1000) { S.judge(n / (ts - sec) * 1000); sec = ts; n = 0; } if (log.at(-1)?.[1] !== S.now) log.push([Math.round(now / 1000), S.now]); eng.customAnimationFrameRequester.requestAnimationFrame(frame); };
  eng.customAnimationFrameRequester.requestAnimationFrame(frame); let tick = 0;
  while (now < secs * 1000) { tick = Math.max(tick + 1, Math.ceil(now / vs - 1e-6)); now = tick * vs; const c = q; q = []; for (const f of c) f(tick * vs); }
  const t = out.slice(-200), m = t.reduce((a, b) => a + b) / t.length, sd = Math.sqrt(t.reduce((a, b) => a + (b - m) ** 2, 0) / t.length); return { hz: S.hz, now: S.now, fps: 1000 / m, sd, busy: worked / now, log, S }; }
const chk = (c, m, r) => { ok &&= c; console.log(c ? 'ok  ' : 'FAIL', m, r.fps.toFixed(1) + ' fps, +-' + r.sd.toFixed(1) + ' ms, chip busy ' + (r.busy * 100).toFixed(0) + '%', JSON.stringify(r.log)); };
let r;
r = run(60, 60, () => 9); chk(r.now === 60 && r.fps > 59, '60 Hz, quick phone: stays at 60', r);
r = run(120, 60, () => 5); chk(r.hz === 120 && Math.abs(r.fps - 60) < 2 && r.sd < 1, '120 Hz screen: 60, not 120', r);
r = run(90, 60, () => 6); chk(r.hz === 90 && Math.abs(r.fps - 45) < 1 && r.sd < 1, '90 Hz screen, small phone: an even 45', r);
r = run(90, 60, () => 6, false, 'MID'); chk(Math.abs(r.fps - 90) < 1 && r.sd < 1, '90 Hz screen, strong phone: 90', r);
r = run(60, 60, () => 18 + 8 * Math.random()); chk(r.now === 30 && Math.abs(r.fps - 30) < 1 && r.sd < 2, 'weak phone (18-26 ms a frame): an even 30', r);
r = run(60, 40, () => 20, true); chk(r.log[0][1] === 30, 'and it remembers that next time', r);
r = run(90, 60, () => 24); chk(r.now === 30 && Math.abs(r.fps - 30) < 1, 'weak phone, 90 Hz: 30', r);
r = run(60, 1200, () => 20); chk(r.log.length < 14, 'over 20 minutes it tries 60 only now and then', r);
r = run(60, 400, t => t < 60 ? 14 : 22); chk(r.now === 30, 'gets hot after a minute: moves to 30', r);
console.log('RESULT', ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
