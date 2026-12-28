// BLOB SHADOWS (0.43) for phones, which draw no real shadows: without one, people look like they float. One soft, slightly uneven
// ink pool per person, lying along the slope, shrinking and fading as they leave the ground. All of them are one draw call.
// 0.83 SHADOWS WITH THE SUN IN THEM: the pool now leans away from the sun and grows longer as it sinks (long shadows at dusk and
// morning, a tight pool at noon: the way a painter places a figure's shadow), with a darker core right under the feet where
// the body meets the ground (the 'contact' shadow every illustrator puts in, that sets a figure on the ground). Its colour is the
// art bible's shadow teal, not black. Bosses and the Choir get one too (the list grows as fighters are added).
import { Matrix, Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';

export function makeBlobs(scene, world, player, foes) {
  const N = 48, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = Math.atan2(y - N / 2, x - N / 2), r = Math.hypot(x - N / 2 + .5, y - N / 2 + .5) / (N / 2) * (1 + .05 * Math.sin(a * 5 + 1)), o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = 255 * Math.min(1, Math.max(0, Math.min(1, (.96 - r) / .55)) * .5 + Math.max(0, 1 - r / .34) * .32); }
  const m = new StandardMaterial('blob', scene); m.disableLighting = true; m.emissiveColor = new Color3(.02, .06, .08); m.specularColor = Color3.Black(); m.opacityTexture = RawTexture.CreateRGBATexture(d, N, N, scene, false, false, 2); m.zOffset = -3; m.zOffsetUnits = -3; m.backFaceCulling = false;
  const g = CreateGround('blobs', { width: 1, height: 1 }, scene); g.material = m; g.isPickable = false; g.alwaysSelectAsActiveMesh = true; g.doNotSyncBoundingInfo = true;
  let buf = new Float32Array((foes.length + 1) * 16); g.thinInstanceSetBuffer('matrix', buf, 16, false);
  const M = new Matrix(), S = new Vector3(), P = new Vector3(), U = new Vector3(), Q = new Quaternion(), Y = new Quaternion(), UP = Vector3.Up();
  const sun = scene.lights.find(l => l.getClassName() === 'DirectionalLight'); let len = 1, ox = 0, oz = 0, yaw = 0;
  const put = (i, p, on) => { const h = world.groundAt(p.x, p.z), up = p.y - h, k = on && up > -.6 ? Math.max(0, 1 - Math.max(0, up) / 5) : 0;
    const e = .35; U.set(world.groundAt(p.x - e, p.z) - world.groundAt(p.x + e, p.z), 2 * e, world.groundAt(p.x, p.z - e) - world.groundAt(p.x, p.z + e)).normalize(); Quaternion.FromUnitVectorsToRef(UP, U, Q);
    Quaternion.RotationAxisToRef(UP, yaw, Y); Q.multiplyInPlace(Y);
    S.set(1.15 * k * len, 1, 1.15 * k); P.set(p.x + ox * k, h + .035, p.z + oz * k); Matrix.ComposeToRef(S, Q, P, M); M.copyToArray(buf, i * 16); };
  return { mesh: g, update() {
    if (buf.length < (foes.length + 1) * 16) { buf = new Float32Array((foes.length + 1) * 16); g.thinInstanceSetBuffer('matrix', buf, 16, false); }
    // the sun: how low it is sets the length, where it is sets the way the shadow falls (night: the moon, softer)
    const s = sun?.direction; if (s) { const el = Math.max(.12, -s.y), flat = Math.hypot(s.x, s.z) || 1; len = Math.min(2.3, 1 + .55 * Math.sqrt(Math.max(0, 1 - el * el)) / el * .5);
      yaw = Math.atan2(-s.z, s.x); const sh = (len - 1) * .5; ox = s.x / flat * sh; oz = s.z / flat * sh; }
    put(0, player.pos, true); foes.forEach((f, i) => { const r = f.ch.root.position; put(i + 1, r, !f.dead && !f.parked && Math.abs(r.x - player.pos.x) + Math.abs(r.z - player.pos.z) < 60); }); g.thinInstanceCount = foes.length + 1; g.thinInstanceBufferUpdated('matrix'); } };
}
