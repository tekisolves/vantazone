// BLOB SHADOWS (0.43) for phones, which draw no real shadows: without one, people look like they float. One soft, slightly uneven
// ink pool per person, lying along the slope, shrinking and fading as they leave the ground. All of them are one draw call.
import { Matrix, Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';

export function makeBlobs(scene, world, player, foes) {
  const N = 48, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = Math.atan2(y - N / 2, x - N / 2), r = Math.hypot(x - N / 2 + .5, y - N / 2 + .5) / (N / 2) * (1 + .05 * Math.sin(a * 5 + 1)), o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = 255 * Math.max(0, Math.min(1, (.96 - r) / .55)) * .55; }
  const m = new StandardMaterial('blob', scene); m.disableLighting = true; m.emissiveColor = new Color3(.02, .05, .07); m.specularColor = Color3.Black(); m.opacityTexture = RawTexture.CreateRGBATexture(d, N, N, scene, false, false, 2); m.zOffset = -3; m.zOffsetUnits = -3; m.backFaceCulling = false;
  const g = CreateGround('blobs', { width: 1, height: 1 }, scene); g.material = m; g.isPickable = false; g.alwaysSelectAsActiveMesh = true; g.doNotSyncBoundingInfo = true;
  const buf = new Float32Array((foes.length + 1) * 16); g.thinInstanceSetBuffer('matrix', buf, 16, false);
  const M = new Matrix(), S = new Vector3(), P = new Vector3(), U = new Vector3(), Q = new Quaternion(), UP = Vector3.Up();
  const put = (i, p, on) => { const h = world.groundAt(p.x, p.z), up = p.y - h, k = on && up > -.6 ? Math.max(0, 1 - Math.max(0, up) / 5) : 0;
    const e = .35; U.set(world.groundAt(p.x - e, p.z) - world.groundAt(p.x + e, p.z), 2 * e, world.groundAt(p.x, p.z - e) - world.groundAt(p.x, p.z + e)).normalize(); Quaternion.FromUnitVectorsToRef(UP, U, Q);
    S.setAll(1.25 * k); P.set(p.x, h + .035, p.z); Matrix.ComposeToRef(S, Q, P, M); M.copyToArray(buf, i * 16); };
  return { mesh: g, update() { put(0, player.pos, true); foes.forEach((f, i) => { const r = f.ch.root.position; put(i + 1, r, !f.dead && Math.abs(r.x - player.pos.x) + Math.abs(r.z - player.pos.z) < 60); }); g.thinInstanceBufferUpdated('matrix'); } };
}
