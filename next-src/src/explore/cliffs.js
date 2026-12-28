// CLIFFS (0.90): mountains break too, but like mountains. Rock shrugs off what would level a house (TOUGH below: under that it only chips).
// Past it, a shelf shears: a bite comes out of the slope (explore/scars.js), and what was in it goes DOWN: boulders that really roll, leave
// the ground at every ledge, break into smaller ones where they land hard, and take trees and people with them. A wall of dust runs ahead.
// Where they stop, they stay: new cover at the foot of the mountain, until you've gone.
// Cost: 2 boulder shapes drawn as copies, at most 7 (phone) or 18 rolling at once, each a ball for the maths.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { painterly, stone } from '../style/painterly.js';
import { mountAt, T, vnoise } from './land.js';

export const ROCK = { tough: .55, G: 20 };
export const onMountain = (x, z) => mountAt(x / T, z / T) > 2.2;
const rr = (a, b) => a + Math.random() * (b - a);

function boulder(scene, name, seed, mat) {   // a ball knocked flat by a dozen blows, darker in its cracks, snow-dusted on one side
  const vd = CreateIcoSphereVertexData({ radius: 1, subdivisions: 3, flat: true }), P = vd.positions, C = []; let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 13; k++) { const n = [R() - .5, R() - .5, R() - .5], l = Math.hypot(...n), d = .62 + R() * .22; n.forEach((v, i) => n[i] = v / l); for (let i = 0; i < P.length; i += 3) { const q = P[i] * n[0] + P[i + 1] * n[1] + P[i + 2] * n[2] - d; if (q > 0) { P[i] -= n[0] * q; P[i + 1] -= n[1] * q; P[i + 2] -= n[2] * q; } } }
  for (let i = 0; i < P.length; i += 9) { const v = .84 + .3 * vnoise(P[i] * 3 + seed, P[i + 2] * 3), w = vnoise(P[i + 1] * 4, P[i] * 2 + 9) > .62 ? .72 : 1; for (let k = 0; k < 3; k++) C.push(.56 * v * w, .55 * v * w, .55 * v * w, 1); }
  const N = []; VertexData.ComputeNormals(P, vd.indices, N); vd.normals = N; vd.colors = C; vd.uvs = null; const m = new Mesh(name, scene); vd.applyToMesh(m); m.material = mat; m.isVisible = false; m.isPickable = false; m.receiveShadows = true; return m; }

export function makeCliffs(scene, world, tier, hooks = {}) {
  const phone = !!tier.phone, CAP = phone ? 7 : 18, mat = painterly(scene, 'boulder', null, { stroke: .18, real: .55, rock: stone(.9, '1.', .6) }), src = [11, 23].map((s, i) => boulder(scene, 'boulder' + i, s, mat)), all = [], n = new Vector3(), q = new Quaternion(), ax = new Vector3();
  scene.executeWhenReady(() => mat.forceCompilationAsync(src[0], { useInstances: true }).catch(() => {}));
  const grad = (x, z, o) => { const d = 1.2; o.set(world.groundAt(x - d, z) - world.groundAt(x + d, z), 2 * d, world.groundAt(x, z - d) - world.groundAt(x, z + d)); return o.normalize(); };
  function drop(b) { b.m.dispose(); if (b.col) { b.col.r = 0; b.col.cx = 1e6; } all.splice(all.indexOf(b), 1); }
  function make(p, r, v) { if (all.length >= CAP) { const old = all.filter(b => b.rest).sort((a, b) => b.age - a.age)[0]; if (!old) return null; drop(old); }
    const m = src[Math.random() * 2 | 0].createInstance('boulder_i'); m.isPickable = false; m.scaling.set(r * rr(.95, 1.2), r * rr(.8, 1), r * rr(.9, 1.1)); m.rotationQuaternion = Quaternion.RotationYawPitchRoll(rr(0, 6), rr(0, 6), rr(0, 6)); m.position.copyFrom(p); world.cast?.(m); const b = { m, p: m.position, v: v.clone(), r, age: 0, rest: false, quiet: 0, hitT: 0, air: 0 }; all.push(b); return b; }
  return { all, make, drop,
    // a shelf goes: k = the energy, S = the scar it left. Boulders come out of the bite and go down the hill
    shear(p, k, S) { const c = grad(p.x, p.z, new Vector3()), down = new Vector3(c.x, 0, c.z); if (down.length() < .05) down.set(rr(-1, 1), 0, rr(-1, 1)); down.normalize(); const count = Math.round((phone ? 3 : 6) + (phone ? 3 : 7) * Math.min(1, k)), side = new Vector3(down.z, 0, -down.x);
      for (let i = 0; i < count; i++) { const r = Math.max(.7, Math.min(S.r * .36, .85 * Math.pow(Math.max(.03, Math.random()), -1 / 1.7))), u = rr(-.8, .8) * S.r, w = rr(-.3, .7) * S.r, x = p.x + side.x * u + down.x * w, z = p.z + side.z * u + down.z * w; make(new Vector3(x, world.groundAt(x, z) + S.d * .7 + r, z), r, down.scale(rr(3, 9)).addInPlace(side.scale(u / S.r * 4)).addInPlaceFromFloats(0, rr(3, 9) * (.5 + .5 * k), 0)); }
      hooks.slide?.(p, down, S, k); },
    update(dt) { for (const b of [...all]) { b.age += dt; if (b.rest) continue; b.hitT -= dt; if (b.p.y < world.groundAt(b.p.x, b.p.z) + b.r * 1.1 && world.wet?.(b.p.x, b.p.z)) { hooks.sea?.(b.p, b.r); drop(b); continue; }
        const g = world.groundAt(b.p.x, b.p.z) + b.r * .82; b.v.y -= ROCK.G * dt; b.p.addInPlaceFromFloats(b.v.x * dt, b.v.y * dt, b.v.z * dt);
        if (b.p.y < g) { grad(b.p.x, b.p.z, n); const into = b.v.x * n.x + b.v.y * n.y + b.v.z * n.z; b.p.y = g; if (into < 0) { const hard = -into; b.v.subtractInPlace(n.scale(into * (hard > 4 ? 1.28 : 1)));
            if (b.air > .25 && hard > 7) { hooks.thud?.(b.p, Math.min(1, hard / 20) * Math.min(1, b.r / 1.8), b.r); if (b.r > 1.3 && Math.random() < .45) { for (let i = 0; i < 2; i++) make(b.p.clone(), b.r * rr(.45, .62), b.v.add(new Vector3(rr(-4, 4), rr(2, 6), rr(-4, 4)))); hooks.split?.(b.p, b.r, b.v); drop(b); continue; } } }
          // rolling: it drags more the longer it has rolled (it wedges, it digs in), so even a steep face lets go of nothing for ever
          const sp0 = Math.hypot(b.v.x, b.v.z), mu = (.24 + .11 * b.age) * n.y, f = sp0 > .01 ? Math.max(0, 1 - (mu * ROCK.G + .012 * sp0 * sp0) * dt / sp0) : 0; b.v.x *= f; b.v.z *= f; b.air = 0; } else if (b.p.y > g + .3) b.air += dt;
        const sp = Math.hypot(b.v.x, b.v.z); if (sp > .1) { ax.set(b.v.z / sp, 0, -b.v.x / sp); Quaternion.RotationAxisToRef(ax, sp / b.r * dt, q); q.multiplyToRef(b.m.rotationQuaternion, b.m.rotationQuaternion); }
        if (b.hitT <= 0 && sp > 4) { b.hitT = .12; hooks.roll?.(b, sp); }
        b.quiet = sp < .8 && b.air === 0 ? b.quiet + dt : 0; if (b.quiet > .5 || b.age > 16) { b.rest = true; b.p.y = world.groundAt(b.p.x, b.p.z) + b.r * .62; b.col = { cx: b.p.x, cz: b.p.z, r: b.r * .92, top: b.p.y + b.r * .8, log: true }; world.addCircle(b.col); } } },
    mend(far) { for (const b of [...all]) if (b.rest && b.age > 25 && far(b.p.x, b.p.z)) drop(b); } };
}
