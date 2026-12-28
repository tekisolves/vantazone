// WHAT THE WORDS DO (0.66): fire, thread, stillness, no. Each function here has the name of a word in game/spell.js and does that word in the world.
// Every one takes (values, at, hit): at = { p, foe } the place it is said from (null = his left hand), hit(at) = tell the spell it landed.
//
//   yari  EMBER      a drawn flame, gold (red is the enemy's). Hits, then burns for 2.5 s. From a hit it leaps on to the nearest trooper not yet touched.
//   situ  THREAD     a line of force. It finds a trooper: he is dragged to your fist. It finds a wall or the ground: it drags YOU there.
//   tave  STILLNESS  time stops in a circle: troopers, their bolts, everything but you. Blows you land in there are HELD, and all land at once when it ends.
//   en    NO         a push from wherever it is said: round him, or from the place something was hit.
//
// The troopers' side of it is small: fo.slow (0..1, how much of time he gets) and Enemy.hurt / throw, which bank the blow while he is still.
// Cost: 12 flames, 2 threads, 1 ring in pools; two small shaders. Nothing is drawn while nothing happens. (no // comments inside the shaders: glyphs.js)
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { INK } from '../style/identity.js';
import { orbMaterial } from './glyphs.js';

export const FIRE = { dmg: 42, burn: 9, every: .5, burns: 5, life: 1.6, near: 13, drop: 2.5 };   // damage at size 1; then `burn` every `every` s, `burns` times; how far it leaps from a hit (m); how much it falls (m/s2)
export const LINE = { foe: 30, me: 34, stop: 1.45, dmg: 12 };   // m/s a trooper / you are pulled at; how close he is left (m)
export const HELD = .5, HELD_BONUS = 1.25;                      // slower than this share of time = blows are held; they land 25% harder

const S = Effect.ShadersStore, VS = 'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 q;void main(){q=uv;gl_Position=worldViewProjection*vec4(position,1.);}';
const NOISE = 'const vec3 INK=vec3(.043,.039,.063);float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';
S.spellFlameVertexShader = S.spellThreadVertexShader = VS;
// a cel flame: a teardrop whose edge is torn by rising noise, drawn on twelves (12 pictures a second), ink line, two flat tones and a white heart
S.spellFlameFragmentShader = `precision highp float;varying vec2 q;uniform float time,k,seed;uniform vec3 tint,deep;${NOISE}
void main(){float T=floor(time*12.)/12.;vec2 p=vec2(q.x*2.-1.,q.y);float y=p.y;float lick=n2(vec2(p.x*2.2+seed,y*3.-T*3.6+seed))-.5;float x=p.x+lick*.75*y;
 float w=sqrt(max(0.,1.-pow(abs(y-.24)/.26,2.)))*step(y,.24)+step(.24,y)*pow(max(0.,1.-(y-.24)/.74),.85);w*=.74*k*(.86+.3*n2(vec2(y*5.-T*5.,seed)));
 float d=w-abs(x);float bits=step(.80,n2(vec2(p.x*6.+seed*3.,y*7.-T*6.)))*step(.45,y)*step(abs(p.x),.55*k)*step(y,.95*k+.1);if(d<0.&&bits<.5)discard;
 vec3 c=mix(deep,tint,smoothstep(.10,.13,d-.10*y));c=mix(c,vec3(1.,.98,.9),smoothstep(.30,.33,d+.10*(1.-y)-.05));c=mix(c,INK,(1.-smoothstep(.035,.06,d))*(1.-bits*.8));gl_FragColor=vec4(c,1.);}`;
// a taut line: ink, colour, white core; it shivers when it catches and beads of force run along it toward him
S.spellThreadFragmentShader = `precision highp float;varying vec2 q;uniform float time,k,len;uniform vec3 tint;${NOISE}
void main(){float x=q.y*len,y=(q.x*2.-1.)+sin(x*2.6-time*46.)*.42*k*sin(q.y*3.14159);float d=abs(y);float bead=smoothstep(.72,.95,sin(x*3.2+time*30.));float w=.16+.20*bead;if(d>w+.16)discard;
 vec3 c=mix(vec3(1.),tint,smoothstep(w*.35,w*.8,d));c=mix(c,INK,smoothstep(w,w+.04,d));gl_FragColor=vec4(c,1.);}`;

export function makeSpellFx({ scene, player, combat, world, tier = {}, sound = () => {}, feed = () => {} }) {
  const { glyphs, zap, foes, brain } = combat, C = h => Color3.FromHexString(h), U = Vector3.Up();
  const mat = (n, u) => { const m = new ShaderMaterial(n, scene, { vertex: n, fragment: n }, { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'time', 'tint', ...u], needAlphaBlending: false }); m.backFaceCulling = false; m.setColor3('tint', C(INK.halo)); return m; };
  const quad = (n, m) => { const q = CreatePlane(n, { size: 1 }, scene); q.material = m; q.isPickable = false; q.alwaysSelectAsActiveMesh = true; q.setEnabled(false); q.rotationQuaternion = new Quaternion(); return q; };
  const flames = Array.from({ length: tier.phone ? 9 : 14 }, (_, i) => { const m = mat('spellFlame', ['k', 'seed', 'deep']); m.setColor3('deep', C('#E8902A')); m.setFloat('seed', i * 3.7); return { q: quad('spellFlame' + i, m), on: false }; });
  const threads = [0, 1].map(i => { const m = mat('spellThread', ['k', 'len']); m.setColor3('tint', C(INK.signal)); return { q: quad('spellThread' + i, m), on: false }; });
  const orbM = orbMaterial(scene, INK.halo), heart = flames.map((f, i) => { const s = CreateSphere('spellOrb' + i, { diameter: 1, segments: tier.phone ? 10 : 14 }, scene); s.material = orbM; s.isPickable = false; s.alwaysSelectAsActiveMesh = true; s.setEnabled(false); return s; });
  let T = 0, still = null, zip = null; const shots = [], burning = new Map(), licks = [];
  const eye = () => scene.activeCamera.globalPosition, chest = fo => fo.ch.root.position.add(new Vector3(0, 1.1 * (fo.k || 1), 0)), alive = fo => !fo.dead && !fo.parked && !fo.off;
  // a flat picture standing from a to b, turned to the camera round that line
  const M = new Matrix(); function stand(q, a, b, w) { const y = b.subtract(a), l = y.length() || 1e-3; y.scaleInPlace(1 / l); const c = Vector3.Center(a, b), z = c.subtract(eye()), x = Vector3.Cross(y, z).normalize(); Matrix.FromXYZAxesToRef(x, y, Vector3.Cross(x, y), M); Quaternion.FromRotationMatrixToRef(M, q.rotationQuaternion); q.position.copyFrom(c); q.scaling.set(w, l, 1); }
  const take = () => flames.find(f => !f.on);
  const drop = f => { if (f) { f.on = false; f.q.setEnabled(false); } };
  function draw(f, a, b, w, k) { stand(f.q, a, b, w); f.q.setEnabled(true); f.q.material.setFloat('k', k); f.q.material.setFloat('time', T); }

  const hand = () => combat.handAt('l');
  // where the crosshair points, and the trooper closest to it (a thumb on glass is never exact: within ~7 degrees counts)
  function look(reach) { const cam = scene.activeCamera, o = cam.globalPosition, d = cam.getDirection(Vector3.Forward()); let best = null, bs = .993; const flat = Vector3.Distance(o, player.pos);
    for (const fo of foes) { if (!alive(fo)) continue; const v = chest(fo).subtract(o), l = v.length(); if (l > reach + flat) continue; const c = Vector3.Dot(v, d) / l; if (c > bs && c > Math.cos(Math.max(.12, 1 / l))) { if (brain.reach(player.pos.add(new Vector3(0, 1.4, 0)), chest(fo)) < .97) continue; bs = c; best = fo; } }
    const ray = cam.getForwardRay(reach + flat), h = scene.pickWithRay(ray, m => m.isPickable && m.isEnabled() && m.name !== 'sky' && !m.name.startsWith('pcam') && !m.metadata?.foe && !m.metadata?.shield);
    return { foe: best, wall: h?.hit ? h.pickedPoint : null, far: o.add(d.scale(reach + flat)) }; }
  const nearest = (p, reach, not) => { let b = null, bd = reach; for (const fo of foes) { if (!alive(fo) || not?.has(fo)) continue; const d = Vector3.Distance(chest(fo), p); if (d < bd) { bd = d; b = fo; } } return b; };

  // ---- EMBER
  function yari(a, at, hit) { const from = at ? at.p.clone() : hand(), touched = at?.touched || new Set(); if (at?.foe) touched.add(at.foe);
    let dir, home = null; if (at) { home = nearest(from, FIRE.near, touched); dir = home ? chest(home).subtract(from) : new Vector3(Math.sin(T * 9), .35, Math.cos(T * 9)); }
    else { const L = look(90); home = L.foe; dir = (home ? chest(home) : L.wall || L.far).subtract(from); }
    dir.normalize(); const n = a.count, fan = (at && n > 1 ? Math.max(a.spread, 300) : a.spread) * Math.PI / 180, base = Math.atan2(dir.x, dir.z), fl = Math.hypot(dir.x, dir.z) || .01;
    const prey = at && n > 1 ? foes.filter(fo => alive(fo) && !touched.has(fo)).map(fo => [Vector3.Distance(chest(fo), from), fo]).filter(x => x[0] < FIRE.near).sort((a, b) => a[0] - b[0]).map(x => x[1]) : [];   // (split from a hit, each piece finds somebody of its own)
    for (let i = 0; i < n; i++) { const o = n > 1 ? (i / (n - (fan > 5 ? 0 : 1)) - (fan > 5 ? 0 : .5)) * fan : 0, d = new Vector3(Math.sin(base + o) * fl, dir.y + (at && n > 1 ? .22 : 0), Math.cos(base + o) * fl).normalize(); if (prey[i]) chest(prey[i]).subtractToRef(from, d).normalize();
      const f = take(); shots.push({ p: from.clone(), v: d.scale(a.speed * (at ? .6 : 1)), home: at && n > 1 ? prey[i] || null : i === 0 || n < 4 ? home : null, size: a.size, live: FIRE.life, hit, touched: new Set(touched), f, o: f ? heart[flames.indexOf(f)] : null }); if (f) f.on = true; }
    if (shots.length > 40) shots.splice(0, shots.length - 40).forEach(end); sound('ember', Math.min(1, .5 + .28 * a.size), at ? from : null); }
  const end = s => { drop(s.f); s.o?.setEnabled(false); };
  function ignite(fo, size) { let b = burning.get(fo); if (!b) burning.set(fo, b = { t: 0, n: 0, size: 0, f: take() }); if (b.f) b.f.on = true; b.n = FIRE.burns; b.size = Math.max(b.size, size); }
  function fly(dt) { for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i], sp = s.v.length(), n = Math.max(1, Math.ceil(sp * dt / .5)); s.live -= dt; let done = s.live <= 0, foe = null;
      if (s.home && alive(s.home)) { const w = chest(s.home).subtract(s.p).normalize().scale(sp); Vector3.LerpToRef(s.v, w, 1 - Math.exp(-dt * 7), s.v); s.v.normalize().scaleInPlace(sp); } else s.v.y -= FIRE.drop * dt;   // (it leans toward what you aimed at)
      for (let j = 0; j < n && !done; j++) { s.p.addInPlace(s.v.scale(dt / n));
        for (const fo of foes) { if (!alive(fo) || s.touched.has(fo)) continue; const c = chest(fo); if (Math.hypot(s.p.x - c.x, s.p.z - c.z) < .42 + .22 * s.size && Math.abs(s.p.y - c.y) < 1 + .2 * s.size) { foe = fo; done = true; break; } }
        if (!done && (s.p.y < world.groundAt(s.p.x, s.p.z) + .05 || combat.solidAt(s.p.x, s.p.y, s.p.z))) { done = true; foe = 0; } }
      if (done) { shots.splice(i, 1); end(s); if (s.live <= 0) continue; const p = s.p.clone();
        glyphs.star(p, .55 + .55 * s.size, 'fire', .4 + .2 * s.size); sound('emberHit', Math.min(1, .55 + .25 * s.size), p);
        if (foe) { s.touched.add(foe); const dead = combat.land(foe, FIRE.dmg * Math.pow(s.size, 1.2), p, s.size > 1.4 ? .3 + .25 * s.size : 0); if (!dead) ignite(foe, s.size); }
        else if (licks.length < 5) { const f = take(); if (f) { f.on = true; licks.push({ f, p: new Vector3(p.x, Math.max(p.y, world.groundAt(p.x, p.z)) - .04, p.z), t: .9, size: s.size }); } }   // (a flame left where it struck)
        s.hit?.({ p: p.add(new Vector3(0, foe ? 0 : .25, 0)), foe: foe || null, touched: s.touched }); continue; }
      const w = (.34 + .34 * s.size), back = s.v.scale(-1 / sp); if (s.f) { draw(s.f, s.p.add(back.scale(-.42 * w)), s.p.add(back.scale(w * 2.1)), w * 1.35, 1); s.o.setEnabled(true); s.o.position.copyFrom(s.p); s.o.scaling.setAll(w * .42); } }
    for (const [fo, b] of burning) { if (fo.dead || b.n <= 0 || fo.parked) { drop(b.f); burning.delete(fo); continue; } b.t += dt * (fo.slow ?? 1); if (b.t >= FIRE.every) { b.t = 0; b.n--; combat.land(fo, FIRE.burn * b.size, chest(fo), 0, true); }
      if (b.f) { const o = fo.ch.root.position, c = eye().subtract(o); c.y = 0; const p = o.add(c.normalize().scale(.38)), k = Math.min(1, b.n / 2 + .3);   // (in front of him, or his own body hides it)
        draw(b.f, p.add(new Vector3(0, .75, 0)), p.add(new Vector3(0, .75 + 1.35 * k, 0)), .85 * k, 1); } }
    for (let i = licks.length - 1; i >= 0; i--) { const l = licks[i]; if ((l.t -= dt) <= 0) { drop(l.f); licks.splice(i, 1); continue; } const k = Math.min(1, l.t / .5) * (.5 + .4 * l.size); draw(l.f, l.p, l.p.add(new Vector3(0, 1.1 * k, 0)), .75 * k, 1); } }

  // ---- THREAD
  function situ(a, at, hit) { const t = threads.find(x => !x.on) || threads[0]; let foe, end;
    if (at?.foe && alive(at.foe)) { foe = at.foe; end = chest(foe); } else { const L = look(a.reach); foe = L.foe; end = foe ? chest(foe) : L.wall; if (!end || Vector3.Distance(end, player.pos) > a.reach + 1.5) { end = L.far; foe = null; Object.assign(t, { on: true, t: 0, life: .22, end, foe: null, pull: 0, k: 1 }); sound('thread', .4); return; } }   // (nothing there: it reaches out and comes back)
    const heavy = foe && (foe.boss || (foe.kit2?.hp > 0 && foe.role === 'bulwark'));   // (too heavy to drag: you go to him)
    Object.assign(t, { on: true, t: 0, life: 1.1, end: end.clone(), foe, pull: a.pull, k: 1, hit, drag: foe && !heavy }); sound('thread', .8); glyphs.star(end, .5, 'signal', .3);
    if (foe) { player.lastPulled = foe; if (!heavy) { foe.fighter?.stop(); brain.stop(foe); combat.land(foe, LINE.dmg, end, 0, true); } }
    if (!foe || heavy) { const v = end.subtract(player.pos), l = v.length(); zip = { t, end: end.clone(), foe, T: 0, max: Math.min(1.3, l / (LINE.me * a.pull) + .25), was: player.pos.clone(), stuck: 0, sp: LINE.me * (.55 + .45 * a.pull) }; if (player.rush) player.endRush(); if (player.mode === 'wall' || player.mode === 'climb') player.mode = 'walk'; player.zipT = 1; } }
  function pull(dt) {
    for (const t of threads) { if (!t.on) continue; t.t += dt; t.k = Math.max(0, 1 - t.t * 5); const h = hand(), fo = t.foe;
      if (fo && t.drag) { const q = fo.ch.root.position, d = player.pos.subtract(q); d.y = 0; const l = d.length(); t.end.copyFrom(chest(fo));
        if (!alive(fo) || fo.air || l <= LINE.stop + .1 || t.t > t.life) { t.on = false; if (alive(fo) && !fo.air && l < LINE.stop + 1) { sound('threadEnd', .8); fo.react?.('stun', -d.x / (l || 1), -d.z / (l || 1)); fo.shove = null; } t.hit?.({ p: chest(fo), foe: fo }); }
        else { d.scaleInPlace(1 / l); const step = Math.min(l - LINE.stop, LINE.foe * t.pull * dt * Math.min(1, .3 + t.t * 5)); if (t.t > .05 && !brain.free(q.x + d.x * Math.max(step, .3), q.z + d.z * Math.max(step, .3), world.groundAt(q.x + d.x * .3, q.z + d.z * .3))) t.t = t.life + 1; else { fo.moveBy(d.x * step, d.z * step); fo.hitT = Math.max(fo.hitT || 0, .15); fo.yawTo = Math.atan2(d.x, d.z); if (fo.state.F !== 'M_Stunned') fo.play?.('M_Stunned', .05, 1); } } }
      else if (zip?.t === t) { if (fo) t.end.copyFrom(chest(fo)); } else if (t.t > t.life) t.on = false;
      if (!t.on) { t.q.setEnabled(false); continue; }
      const grow = Math.min(1, t.t / .05), tip = Vector3.Lerp(h, t.end, grow * (t.pull ? 1 : Math.max(0, 1 - Math.max(0, t.t - .1) / .12))), len = Vector3.Distance(h, tip); stand(t.q, h, tip, .15); t.q.setEnabled(true); const m = t.q.material; m.setFloat('time', T); m.setFloat('k', t.k); m.setFloat('len', len); }
    if (zip) { const z = zip, P = player; z.T += dt; if (z.foe) z.end.copyFrom(chest(z.foe)); const v = z.end.subtract(P.pos.add(new Vector3(0, 1, 0))), l = v.length(), moved = Vector3.Distance(P.pos, z.was); z.was.copyFrom(P.pos); z.stuck = z.T > .12 && moved < z.sp * dt * .25 ? z.stuck + dt : 0;
      const stop = z.foe ? 1.9 : 1.6;
      if (l < stop || z.T > z.max || z.stuck > .1 || P.vitals?.down) { sound('threadEnd', .7); const keep = l < stop ? .3 : .6; P.vx *= keep; P.vz *= keep; P.vy = z.foe ? 0 : z.end.y > P.pos.y + 1.2 ? 7.5 : 3.5; P.jumpedAir = true; z.t.on = false; z.t.q.setEnabled(false); z.t.hit?.({ p: z.end.clone(), foe: z.foe }); zip = null; P.zipT = 0; }   // (a hop at the end: over the edge he was pulled to)
      else { const s = z.sp * Math.min(1, .35 + z.T * 6) / l; P.vx = v.x * s; P.vz = v.z * s; P.vy = v.y * s + .6; P.ground = false; P.signalBurst = Math.max(P.signalBurst ?? 0, .35); } } }

  // ---- STILLNESS
  function tave(a, at) { if (still) wake(); const p = at ? at.p.clone() : player.pos.clone(); p.y = world.groundAt(p.x, p.z); const e = .8, g = world.groundAt, nrm = new Vector3(g(p.x - e, p.z) - g(p.x + e, p.z), 2 * e, g(p.x, p.z - e) - g(p.x, p.z + e)).normalize(), up = p.add(nrm.scale(.14));
    still = { p, r: a.size, t: a.time, k: 1 - a.slow, in: new Set() }; glyphs.shell(p.add(new Vector3(0, .9, 0)), a.size, 'still', .5); still.seal = glyphs.say('tave', up, nrm, { colour: 'still', r: a.size, k: .3, frozen: true, follow: () => still ? { at: up, dir: nrm } : null }); sound('still', 1); player.shake = Math.max(player.shake ?? 0, .12); }
  // how much of time a point gets: 1 = all of it. game/brain.js asks this for every bolt
  player.timeAt = p => still && Math.hypot(p.x - still.p.x, p.z - still.p.z) < still.r && Math.abs(p.y - still.p.y) < still.r ? still.k : 1;
  function wake() { const s = still; still = null; sound('stillEnd', 1); for (const fo of foes) fo.slow = 1;
    for (const fo of s.in) { const b = fo.bank; fo.bank = null; if (!b || !alive(fo)) continue; const at = chest(fo); glyphs.star(at, .9 + Math.min(1.2, b.dmg / 160), 'still', .8); zap.bolt(at, at.add(new Vector3((b.x || 0) * 1.2, .5, (b.z || 0) * 1.2)), .2, 1.2);
      combat.land(fo, b.dmg * HELD_BONUS, at, b.f || (b.dmg > 60 ? .7 : 0), false, b); combat.stop(.08); feed(`${b.n} HELD: ${Math.round(b.dmg * HELD_BONUS)}`); } }
  function hold(dt) { if (still && still.t > 1 && still.t - dt <= 1) sound('stillRise');   // (0.68 heard coming: its peak is the moment time starts)
    if (still && (still.t -= dt) <= 0) wake(); for (const fo of foes) { const k = still ? player.timeAt(fo.ch.root.position) : 1; fo.slow = k * (player.worldSlow ?? 1);   /* (worldSlow: he is dashing and they are in slow water, game/skate.js) */ if (k < HELD && alive(fo)) { fo.bank ||= { dmg: 0, n: 0, f: 0 }; still.in.add(fo); } } }

  // ---- NO
  function en(a, at) { const p = at ? at.p : player.pos.add(new Vector3(0, 1, 0)); glyphs.shell(p, a.size, 'signal', .34); glyphs.star(p, .8 + .5 * a.power, 'signal', .5); sound('push', .5 + .25 * a.power, at ? p : null); player.shake = Math.max(player.shake ?? 0, .15 * a.power);
    for (const fo of foes) { if (!alive(fo) || fo.air) continue; const d = fo.ch.root.position.subtract(p), l = Math.hypot(d.x, d.z); if (l > a.size || Math.abs(d.y) > 3) continue; const f = 1 - .5 * l / a.size, m = l || 1; combat.land(fo, 38 * a.power * f, chest(fo), .75 * a.power * f, false, l > .2 ? { x: d.x / m, z: d.z / m } : null); } }

  // 0.68 for the sound: how taut the line is (0 = none; tighter as the end comes closer) and how much fire is burning near him
  const taut = () => { let k = 0; for (const t of threads) if (t.on) k = Math.max(k, t.pull ? 1 - Math.min(.9, Vector3.Distance(t.end, player.pos) / 30) : .2); return k; };
  const blaze = () => { let k = 0; const near = (p, v) => { k = Math.max(k, v / (1 + Math.max(0, Vector3.Distance(p, player.pos) - 3) / 12)); }; for (const [fo] of burning) near(fo.ch.root.position, .8); for (const l of licks) near(l.p, .6 * Math.min(1, l.t / .5)); for (const s of shots) near(s.p, .5 + .2 * s.size); return Math.min(1, k); };
  const DO = { yari, situ, tave, en }, HUE = { yari: 'fire', situ: 'signal', tave: 'still', en: 'signal' };
  return { DO, HUE, get still() { return still; }, get zip() { return zip; }, get busy() { return !!(still || zip || shots.length || burning.size || licks.length || threads.some(t => t.on)); }, shots, burning, nearest, look, taut, blaze,
    // say a word out loud: its seal, then the thing itself
    say(w, a, at, hit) { if (w !== 'tave') { const d = scene.activeCamera.getDirection(Vector3.Forward()); d.y *= at ? 0 : 1; if (!at) { const until = T + .14; glyphs.say(w, hand().add(d.scale(.18)), d, { colour: HUE[w], r: .34, k: .6, follow: () => T < until ? { at: hand().add(d.scale(.18)), dir: d } : null }); } } DO[w](a, at, hit); },   // (the seal rides his hand)
    clear() { if (still) wake(); while (shots.length) end(shots.pop()); for (const [, b] of burning) drop(b.f); burning.clear(); while (licks.length) drop(licks.pop().f); for (const t of threads) { t.on = false; t.q.setEnabled(false); } zip = null; player.zipT = 0; },
    update(dt) { T += dt; hold(dt); fly(dt); pull(dt); } };
}
