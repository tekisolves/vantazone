// REINS: two straps from a rider's hands to rings on the beast. Tight when he pulls (a straight line), loose when he gives (they hang).
//   const reins = new Reins(scene, rider, mount);  reins.tick() after the rider has moved.     One mesh, 96 triangles, no physics
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { painterly } from '../../style/painterly.js';
const N = 9, W = .034;
export class Reins {
  constructor(scene, rider, mount) { this.rider = rider; this.mount = mount; const I = []; for (let k = 0; k < 2; k++) for (let i = 0; i < N - 1; i++) for (let j = 0; j < 3; j++) { const b = (k * N + i) * 3, a = b + j, c = b + (j + 1) % 3; I.push(a, c, c + 3, a, c + 3, a + 3); }
    this.pos = new Float32Array(N * 2 * 9); this.nor = new Float32Array(N * 2 * 9); const m = this.mesh = new Mesh('reins', scene), v = new VertexData(); v.positions = this.pos; v.normals = this.nor; v.indices = I; v.applyToMesh(m, true); const mat = painterly(scene, 'reins', Color3.FromHexString('#4a3026')); mat.backFaceCulling = false; m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; }
  tick(show = true) { this.mesh.setEnabled(show); if (!show) return; const { hand, tension } = this.rider, { reins, guides, q } = this.mount, side = new Vector3(), up = new Vector3();
    for (let k = 0; k < 2; k++) { const a = hand[k], g = guides[k].getAbsolutePosition(), b = reins[k].getAbsolutePosition(), loose = (1 - tension[k]) * .34;
      let last = a; for (let i = 0; i < N; i++) { const u = i / (N - 1), w = 1 - u, bow = Math.sin(u * Math.PI) * loose, p = new Vector3(w * w * a.x + 2 * u * w * g.x + u * u * b.x, w * w * a.y + 2 * u * w * g.y + u * u * b.y - bow, w * w * a.z + 2 * u * w * g.z + u * u * b.z), d = i ? p.subtract(last) : g.subtract(a); d.normalize(); Vector3.CrossToRef(d, Vector3.Up(), side); side.normalize(); Vector3.CrossToRef(side, d, up); last = p;
        for (let j = 0; j < 3; j++) { const c = Math.cos(j * 2.094 + .5), s = Math.sin(j * 2.094 + .5), o = ((k * N + i) * 3 + j) * 3; for (const [e, x] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const n = side[x] * c + up[x] * s; this.pos[o + e] = p[x] + n * W; this.nor[o + e] = n; } } } }
    this.mesh.updateVerticesData('position', this.pos); this.mesh.updateVerticesData('normal', this.nor); }
}
