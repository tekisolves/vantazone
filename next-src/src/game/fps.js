// FIRST PERSON (0.69): the whole game through his own eyes. T (R3 held on a pad, the EYES button on touch) switches; the choice is remembered.
//
// It is TRUE first person: the camera sits where his eyes are and you see his real body, his real sleeves and his real hands, posed by
// the same layers as in third person. Nothing is faked with a separate pair of arms, so every move he has works in both views.
//   THE EYES   follow his real head, but through a filter: the big moves come through (a crouch, a lean, a wall), the small shake of every
//              footfall doesn't. A camera nailed to the head bone is what makes people sick in first person.
//   THE HEAD   is not drawn (you are inside it), nor the chest under your chin; their shadow is. Those triangles are kept at the end of each
//              mesh, so hiding them is one number, not a new mesh.
//   ON A WALL  the wall becomes the ground: the view turns with him, so forward is along the wall, and every move aims where you look.
//              Over an edge or round a corner it turns by the shortest way and keeps your heading (Prey and Aliens vs Predator did it so).
//   THE GUN    is placed from the eye (world/style.js then brings both arms to it). At the hip it sits low and right, aiming brings the
//              sights exactly onto the middle of the screen. On top: it lags a little behind the look, breathes, rides the stride, tips
//              away in a sprint and pulls in when a wall is in the way. All of it dies down as you aim, so the sights stay true.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';

import { VIEW } from '../style/toon.js';
const EYE = { up: .107, fwd: .10, ahead: .02 };                 // from the head bone to the eyes (m); ahead = a touch more, along the look
// where the rear sight goes, from the eye: right, up, forward (m), then the gun's own turn: yaw (+ = muzzle right), pitch (+ = up), roll
const POSES = { pistol: {
  hip:    { at: [.10, -.098, .40], turn: [-.02, .015, 0] },
  sprint: { at: [.085, -.15, .36], turn: [-.80, .34, .35] },
  wall:   { at: [.10, -.13, .30], turn: [-.25, .95, .1] },
  reload: { at: [.065, -.060, .34], turn: [-.32, .30, -.80] },   // tipped up and in, the grip's mouth toward the left hand
  low:    { at: [.12, -.24, .38], turn: [-.2, -.35, .1] },        // dashes, landings, the Rush: down and out of the way
  ads: { irons: .36, holo: .33 } },
 rifle: {
  hip:    { at: [.085, -.058, .20], turn: [-.06, .03, .03] },        // (0.77 further out and turned in a touch: the support hand is in view on the handguard, as in CoD)
  sprint: { at: [.050, -.105, .150], turn: [-.95, .16, .42] },
  wall:   { at: [.085, -.10, .10], turn: [-.35, .80, .15] },
  reload: { at: [.060, -.030, .200], turn: [-.38, .24, -.85] },
  low:    { at: [.10, -.20, .14], turn: [-.45, -.30, .2] },
  ads: { irons: .150, holo: .185, scope: .215 } } };
const mix3 = (o, a, w) => { for (let i = 0; i < 3; i++) o[i] += a[i] * w; };

export function makeFps(scene, cam, P, ch) {
  let on = false; try { on = localStorage.vznView === 'fp'; } catch (e) { }
  if (/[?&]fps\b/.test(location.search)) on = true;
  const off = new Vector3(0, 1.7, 0), v = new Vector3(), eye = new Vector3(), F = new Vector3(), R = new Vector3(), U = new Vector3();
  const cuts = [];                                              // { m, geo, body, all }: how many indices are body, how many in all
  const S = { POSES, k: on ? 1 : 0, get on() { return on; }, eye, F, R, U,
    swX: 0, swY: 0, swVx: 0, swVy: 0, sprintW: 0, wallW: 0, lowW: 0, land: 0, landV: 0, bob: 0, breath: 0, prevY: P.yaw, prevP: P.pitch, wasGround: true };
  // 0.98 AS OTHERS SEE HIM. What is done for his own eyes (head and chest not drawn, shoulders carried to the view, the gun held from the camera) is the last
  // step and touches nothing else. outside = true leaves it all out: the whole real body, as every other player must see it. Another player's copy of
  // him never gets a makeFps at all, so it is always the real one; this switch is for a kill camera, a mirror or a replay on his own screen.
  S.outside = false;
  let shadow = false;

  // the triangles of the head and neck go to the back of the index list, once per mesh (again if he changes clothes)
  function cut(m) {
    const geo = m.geometry, sk = m.skeleton, ix = m.getIndices(), I = m.getVerticesData(VertexBuffer.MatricesIndicesKind), W = m.getVerticesData(VertexBuffer.MatricesWeightsKind);
    if (!geo || !sk || !ix || !I || !W) return null;
    const heads = new Set(sk.bones.map((b, i) => /^(Head|neck_01|clavicle|spine_03)/i.test(b.name) ? i : -1).filter(i => i >= 0)), hot = new Uint8Array(I.length / 4);
    for (let i = 0; i < hot.length; i++) { let w = 0; for (let k = 0; k < 4; k++) if (heads.has(I[i * 4 + k])) w += W[i * 4 + k]; hot[i] = w > .35 ? 1 : 0; }
    const body = [], head = []; for (let i = 0; i < ix.length; i += 3) (hot[ix[i]] || hot[ix[i + 1]] || hot[ix[i + 2]] ? head : body).push(ix[i], ix[i + 1], ix[i + 2]);
    if (!head.length) return { m, geo, body: ix.length, all: ix.length };
    m.setIndices(body.concat(head)); return { m, geo: m.geometry, body: body.length, all: ix.length };
  }
  function show(all) { for (const c of cuts) for (const s of c.m.subMeshes) if (s.indexStart === 0) s.indexCount = all ? c.all : c.body; }
  // things worn on the head that are their own mesh (the shades): they go with it
  let worn = []; const wornOn = v => { for (const m of worn) m.isVisible = v; };
  function setHead(hide) {
    // 0.77 EYEWEAR NEVER IN THE WAY: the shades follow the head without being its child (world/shades.js), so they are named here
    // directly, with anything else hung on the head; and they are kept hidden every frame while the view is his (S.begin)
    if (hide && !S.hidden) worn = [...new Set([...(ch.nodes['Head_' + ch.tag]?.getChildMeshes(false) || []), ...(ch.shades?.node?.getChildMeshes(false) || []), ...(ch.capes || [])])].filter(m => m.isVisible); wornOn(!hide);
    if (hide) { const ms = scene.meshes.filter(m => { if (!m.skeleton || !m.isVisible) return false; let x = m; while (x) { if (x === ch.root) return true; x = x.parent; } return false; });
      for (let i = cuts.length - 1; i >= 0; i--) if (cuts[i].m.isDisposed() || cuts[i].geo !== cuts[i].m.geometry) cuts.splice(i, 1);
      for (const m of ms) if (!cuts.some(c => c.m === m)) { const c = cut(m); if (c) cuts.push(c); } }
    show(!hide); S.hidden = hide;
    // his shadow keeps its head: the full mesh goes back for the moment the shadow map is drawn
    if (!shadow) { shadow = true; for (const l of scene.lights) { const map = l.getShadowGenerator?.()?.getShadowMap?.(); if (!map) continue;
      map.onBeforeRenderObservable.add(() => { if (S.hidden) { show(true); wornOn(true); S.backOn(true); } }); map.onAfterRenderObservable.add(() => { if (S.hidden) { show(false); wornOn(false); S.backOn(false); } }); } }
  }

  // 0.79 what hangs on his back (the rack, and the rifle when it's in it) can't be seen from his eyes: not drawn in first person
  // (11k triangles on a phone), still drawn into his shadow
  let backHid = new Set(); function backOff() { const seat = ch.holster?.seats?.rifle, now = new Set(S.hidden && seat ? seat.getChildMeshes(false) : []);
    for (const m of backHid) if (!now.has(m)) m.isVisible = true; for (const m of now) m.isVisible = false; backHid = now; }
  S.backOn = v => { for (const m of backHid) m.isVisible = v; };
  S.toggle = to => { on = to ?? !on; try { localStorage.vznView = on ? 'fp' : 'tp'; } catch (e) { } return on; };

  // once a frame, before the third-person camera is worked out: eases the switch
  S.begin = dt => { S.hook(); const was = S.k; S.k += ((on && !P.photo ? 1 : 0) - S.k) * (1 - Math.exp(-dt / .07)); if (S.k > .995) S.k = 1; if (S.k < .005) S.k = 0; VIEW.k = S.k; if (S.hidden) wornOn(false); backOff();
    // (0.77 the head also goes whenever the camera, on its way in, gets near his face)
    const hd = ch.nodes['Head_' + ch.tag], hide = !S.outside && (S.k > .6 || (S.k > .02 && !!hd && Vector3.Distance(cam.position, hd.getAbsolutePosition()) < .45)); if (hide !== !!S.hidden) setHead(hide); else if (hide && (S.chk = (S.chk ?? 0) + dt) > 1) { S.chk = 0; setHead(true); } return was; };

  // THE FRAME: which way is up for the view. Upright it does nothing; on a wall it is turned so that up = out from the wall
  const Q = Quaternion.Identity(), dq = new Quaternion(), std = new Quaternion(), cq = new Quaternion(), u = new Vector3(), d = new Vector3(), UPV = new Vector3(0, 1, 0); let wallN = null;
  const turnTo = (from, to) => { Quaternion.FromUnitVectorsToRef(from, to, dq); return dq; };
  S.frame = (dt) => {
    const n = P.mode === 'wall' && P.ww?.n && S.k > .5 ? P.ww.n : null;
    if (n) { UPV.rotateByQuaternionToRef(Q, u); if (Vector3.Dot(u, n) < -.98) u.x += .2, u.z += .1, u.normalize(); turnTo(u, n); Quaternion.SlerpToRef(Quaternion.Identity(), dq, 1 - Math.exp(-dt / .11), dq); dq.normalize().multiplyToRef(Q, Q); Q.normalize(); wallN = (wallN || new Vector3()).copyFrom(n); return; }
    if (wallN) {                                              // off the wall: the yaw and pitch take over what he was looking at
      Quaternion.RotationYawPitchRollToRef(P.yaw, P.pitch, 0, std); Q.multiplyToRef(std, cq); Vector3.Forward().rotateByQuaternionToRef(cq, d);
      if (P.ground) { d.rotateByQuaternionToRef(turnTo(wallN, UPV), d); }   // (onto the roof, down to the street: along the wall goes on as along the ground)
      P.yaw = Math.atan2(d.x, d.z); P.pitch = Math.max(-1.1, Math.min(1.2, -Math.asin(Math.max(-1, Math.min(1, d.y))))); S.prevY = P.yaw; S.prevP = P.pitch;
      Quaternion.RotationYawPitchRollToRef(P.yaw, P.pitch, 0, std); cq.multiplyToRef(Quaternion.Inverse(std), Q); wallN = null; }
    Quaternion.SlerpToRef(Q, Quaternion.Identity(), 1 - Math.exp(-dt / .13), Q); };

  // once a frame, after the third-person camera has been placed: moves it to his eyes (by S.k, so the switch is a quick glide in)
  S.camera = (dt, look, solid) => {
    const h = ch.nodes['Head_' + ch.tag]; if (!h) return;
    // where the eyes are, measured from his feet, filtered
    S.frame(dt); const a = P.bodyYaw ?? P.yaw, hp = h.getAbsolutePosition(), wf = P.mode === 'wall' ? P.ww?.fwd : null;
    Quaternion.RotationYawPitchRollToRef(P.yaw, P.pitch - (P.kick || 0), 0, std); Q.multiplyToRef(std, cq); Vector3.Forward().rotateByQuaternionToRef(cq, look);
    v.set(hp.x - P.pos.x + (wf ? wf.x : Math.sin(a)) * EYE.fwd, hp.y - P.pos.y + (wf ? wf.y * EYE.fwd : 0), hp.z - P.pos.z + (wf ? wf.z : Math.cos(a)) * EYE.fwd);
    if (P.mode === 'wall' && P.ww?.n) { v.x += P.ww.n.x * EYE.up; v.z += P.ww.n.z * EYE.up; } else v.y += EYE.up;
    if (!isFinite(v.x + v.y + v.z) || v.length() > 3) v.set(0, 1.68, 0);
    const big = Math.min(1, Math.abs(v.y - off.y) / .25), t = .16 - .11 * big, e = 1 - Math.exp(-dt / t), eh = 1 - Math.exp(-dt / .07);   // a crouch comes through at once, a footfall hardly
    off.x += (v.x - off.x) * eh; off.z += (v.z - off.z) * eh; off.y += (v.y - off.y) * e;
    // the landing: the knees take it, then he is up again (a spring, kicked by how hard he lands)
    if (P.ground && !S.wasGround) S.landV -= Math.min(1.5, Math.max(0, -(S.fall ?? 0)) * .11); S.wasGround = P.ground; S.fall = P.vy;
    S.landV += (-S.land * 190 - S.landV * 19) * dt; S.land += S.landV * dt;
    eye.set(P.pos.x + off.x + look.x * EYE.ahead, P.pos.y + off.y + S.land * .5 + (P.mode === 'wall' ? look.y * EYE.ahead : 0), P.pos.z + off.z + look.z * EYE.ahead);
    if (solid) for (let i = 0; i < 6 && solid(eye.x, eye.y, eye.z); i++) { eye.x += (P.pos.x - eye.x) * .4; eye.z += (P.pos.z - eye.z) * .4; }   // never through a wall he leans on
    S.look = look; if (S.k >= 1) cam.position.copyFrom(eye); else Vector3.LerpToRef(cam.position, eye, S.k * S.k * (3 - 2 * S.k), cam.position);
    if (Math.abs(Q.w) > .99999 || S.k < .5) cam.setTarget(cam.position.add(look.scale(10))); else (cam.rotationQuaternion ??= new Quaternion()).copyFrom(cq);
  };

  // where his shoulders go for the eyes (side +1 right, -1 left): fixed to the view, so looking up or down never changes the hold
  const sh = new Vector3(), big = ch.look?.body === 'runner';
  S.shoulder = (side, gun) => sh.copyFrom(cam.position).addInPlace(R.scale(side * (big && gun && side < 0 ? .115 : .175))).addInPlace(U.scale(gun ? -.27 : -.09)).addInPlace(F.scale(gun ? (big && side < 0 ? .075 : .02) : .05));   // (v2: the support shoulder reaches forward round the gun, or the hand stops 5 cm short of it)

  // last thing before drawing: the arms (added on the first frame, so it runs after everything that poses or moves him)
  let hooked = false;
  S.hook = () => { if (hooked) return; hooked = true; scene.onBeforeRenderObservable.add(() => { if (S.k > 0 || S.was) { S.pitch = P.pitch; ch.style?.fpsArms?.(Math.min(.05, scene.getEngine().getDeltaTime() / 1000)); } S.was = S.k > 0; }); };

  // THE GUN, asked for by world/style.js while it poses the arms: where the rear sight goes (at), which way the barrel points (dir) and its
  // top (up), all in the world. The camera is already in place for this frame, so what you see never lags.
  const o = { at: new Vector3(), dir: new Vector3(), up: new Vector3() }, A = [0, 0, 0], T = [0, 0, 0];
  S.gun = (dt, ads, recoil, speed, phase) => {
    cam.getDirectionToRef(Vector3.Forward(), F); cam.getDirectionToRef(Vector3.Right(), R); cam.getDirectionToRef(Vector3.Up(), U); F.normalize(); R.normalize(); U.normalize();
    const ez = (k, want, tau) => { S[k] += (want - S[k]) * (1 - Math.exp(-dt / tau)); };
    const quiet = 1 - ads;
    ez('sprintW', speed > 5.4 && (P.shotT ?? 9) > .45 && !P.aiming && P.ground && !(P.rollT > 0) && !P.rush ? 1 : 0, (P.shotT ?? 9) < .45 || P.aiming ? .045 : .13);
    ez('lowW', P.rush || P.rollT > 0 || P.kneelT > 0 ? 1 : 0, .07);
    ez('wallW', S.nearWall && !P.aiming ? 1 : 0, .09);
    // the look: the gun follows a moment later, on a spring
    const dy = Math.atan2(Math.sin(P.yaw - S.prevY), Math.cos(P.yaw - S.prevY)), dp = P.pitch - S.prevP; S.prevY = P.yaw; S.prevP = P.pitch;
    const inv = 1 / Math.max(dt, 1e-3), wx = Math.max(-1, Math.min(1, dy * inv * .22)), wy = Math.max(-1, Math.min(1, dp * inv * .22));
    S.swVx += ((wx - S.swX) * 150 - S.swVx * 19) * dt; S.swX += S.swVx * dt; S.swVy += ((wy - S.swY) * 150 - S.swVy * 19) * dt; S.swY += S.swVy * dt;
    // breath and stride
    S.breath += dt * 1.7; const st = Math.min(1, speed / 6) * (P.ground ? 1 : .2), q = quiet * .92 + .08, ph = phase * Math.PI * 2;
    S.bob += (st - S.bob) * (1 - Math.exp(-dt / .12));
    const run = 1 + 1.3 * S.sprintW, bx = Math.sin(ph) * .011 * S.bob * run * q, by = -(.5 + .5 * Math.cos(2 * ph)) * .013 * S.bob * run * q + Math.sin(S.breath) * .0022 * q;
    // the pose: the hip, then sprint / low / wall over it, then the sights
    A.fill(0); T.fill(0); const rk = ch.gear?.reload ? ch.gear.reload.k : -1, rw = rk < 0 ? 0 : Math.min(1, rk / .14, (1 - rk) / .13); S.relW = (S.relW ?? 0) + (rw * rw * (3 - 2 * rw) - (S.relW ?? 0)) * (1 - Math.exp(-dt / .03));
    const re = S.relW, lw = S.lowW * (1 - re), ww = S.wallW * (1 - lw) * (1 - re), sw = S.sprintW * (1 - lw) * (1 - ww) * (1 - re), hw = Math.max(0, 1 - lw - ww - sw - re), gear = ch.gear, G = POSES[gear?.name] || POSES.pistol, sg = gear?.cur?.def.sights, si = gear?.cur?.parts.sight || 'irons';
    for (const [k, w] of [['hip', hw], ['sprint', sw], ['wall', ww], ['low', lw], ['reload', re]]) if (w > .001) { mix3(A, G[k].at, w * quiet); mix3(T, G[k].turn, w * quiet); }
    if (sg && si !== 'irons') { A[1] += (sg[si].z - sg.irons.z) * quiet; A[2] += (sg[si].y - sg.irons.y) * quiet; }   // (the poses are set for the iron sights: another sight sits higher and further on)
    A[2] += (G.ads[si] ?? .3) * ads; const relK = S.relW; if (relK > .01 && ads > .01) { A[1] -= .045 * relK * ads; A[0] += .03 * relK * ads; T[2] -= .35 * relK * ads; T[1] += .10 * relK * ads; }   // (0.71 reloading down the sights: it tips, but stays near the eye)
    const rec = recoil, ax = A[0] + bx - S.swX * .032 * q, ay = A[1] + by + S.swY * .026 * q + S.land * .22 * q + .010 * rec * quiet, az = A[2] - (gear?.hold?.long ? .030 : .055) * rec;
    const yaw = T[0] - S.swX * .10 * q + Math.sin(ph) * .02 * S.bob * q, pit = T[1] + S.swY * .08 * q + (gear?.hold?.long ? .055 * quiet + .012 : .16 * quiet + .035) * rec, roll = T[2] - S.swX * .10 * q;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cpt = Math.cos(pit), spt = Math.sin(pit);
    o.at.copyFrom(cam.position).addInPlace(R.scale(ax)).addInPlace(U.scale(ay)).addInPlace(F.scale(az));
    // at the hip the barrel still points at what the crosshair is on (30 m out), then the pose turns it
    const D = cam.position.add(F.scale(30)).subtractInPlace(o.at).normalize(), Rg = Vector3.Cross(U, D).normalize(), Ug = Vector3.Cross(D, Rg);
    if (Vector3.Dot(Rg, R) < 0) Rg.scaleInPlace(-1); if (Vector3.Dot(Ug, U) < 0) Ug.scaleInPlace(-1);
    o.dir.copyFrom(D.scale(cy * cpt)).addInPlace(Rg.scale(sy * cpt)).addInPlace(Ug.scale(spt)).normalize();
    const up0 = Ug.scale(Math.cos(roll)).addInPlace(Rg.scale(-Math.sin(roll))); o.up.copyFrom(up0.subtract(o.dir.scale(Vector3.Dot(up0, o.dir)))).normalize();
    return o;
  };
  return S;
}
