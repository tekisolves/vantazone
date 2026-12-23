"""What every fitted kit shares: reading the wardrobe, laying pieces on a body by shooting rays at it, straps, buckles, and writing the .glb.
Used by runner_kit.py (0.99) and runner2_kit.py. All in metres; x+ = HIS LEFT, y up, z+ forward, arms straight out."""
import numpy as np, igl, trimesh, base64, os, fast_simplification, pygltflib as G
from scipy.ndimage import gaussian_filter
from scipy.spatial import ConvexHull, cKDTree
from scipy.spatial.transform import Rotation as Ro
from skimage.measure import marching_cubes
HERE = os.path.dirname(os.path.abspath(__file__)); PUB = HERE + '/../../public/'
H = np.load('/home/claude/gunwork/hero.npz'); V, F, R = H['V'].astype(float), H['F'].astype(np.int64), H['R']; NAMES = list(H['names']); B = {n: i for i, n in enumerate(NAMES)}
JP = np.linalg.inv(H['IB'])[:, :3, 3]; BW = np.zeros((len(V), len(NAMES))); np.add.at(BW, (np.arange(len(V))[:, None], H['J']), H['W']); BW /= BW.sum(1, keepdims=True)
SKIN = F[(R[F] < 13).all(1)]; UV0 = (.1582, .0527)                       # (a spot of the cloth picture that is flat and unpainted)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
nrm = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
rng = np.random.default_rng(7)

# ---------- reading the wardrobe we already have ----------
def load(path):
    g = G.GLTF2().load(path); b = g.binary_blob(); T = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}; out = {}
    def acc(i):
        a = g.accessors[i]; v = g.bufferViews[a.bufferView]; n = NC[a.type]; o = (v.byteOffset or 0) + (a.byteOffset or 0); d = T[a.componentType]
        x = np.frombuffer(b, d, n * a.count, o).reshape(a.count, n); return x / 255. if d == np.uint8 and a.normalized else x
    for n in g.nodes:
        if n.mesh is None: continue
        P = g.meshes[n.mesh].primitives[0]; A = P.attributes
        out[n.name] = dict(v=acc(A.POSITION).astype(float), n=acc(A.NORMAL).astype(float), uv=acc(A.TEXCOORD_0).astype(float), j=acc(A.JOINTS_0).astype(int), w=acc(A.WEIGHTS_0).astype(float), c=acc(A.COLOR_0).astype(float), f=acc(P.indices).reshape(-1, 3).astype(np.int64), cover=np.unpackbits(np.frombuffer(base64.b64decode(n.extras['cover']), np.uint8), bitorder='little')[:len(V)].astype(bool))
    return out
OLD = load(PUB + 'wardrobe.glb')
def dense(j, w): W = np.zeros((len(j), len(NAMES))); np.add.at(W, (np.arange(len(j))[:, None], j), w); return W / W.sum(1, keepdims=True)

# ---------- a piece = points + colours + weights; an item = pieces put together ----------
class Item:
    def __init__(s): s.p = {k: [] for k in 'vnuwcf'}; s.o = 0
    def add(s, v, f, w, zone=0, n=None, ao=1., sway=0., amount=0., uv=None):
        """w: bone weights per point (len x bones). ao: 0 dark crease .. 1 open. n: the normals to light it by (default: its own, smooth)"""
        v = np.asarray(v, float); f = np.asarray(f, np.int64); k = len(v); n = igl.per_vertex_normals(v, f) if n is None else n; full = lambda a: np.broadcast_to(np.asarray(a, float), k)
        s.p['v'].append(v); s.p['n'].append(nrm(np.nan_to_num(n))); s.p['u'].append(np.tile(UV0, (k, 1)) if uv is None else uv); s.p['w'].append(w); s.p['c'].append(np.stack([full(zone) / 255., full(amount), full(ao).clip(0, 1), full(sway).clip(0, 1)], 1)); s.p['f'].append(f + s.o); s.o += k; return s
    def arrays(s): return {k: np.vstack(a) for k, a in s.p.items()}
class Target:
    """something a piece can be laid on: rays, distance, and the skin weights at the nearest point"""
    def __init__(s, v, f, w): s.v, s.f, s.w = v, f, w; s.m = trimesh.Trimesh(v, f, process=False)
    def weights(s, P, allowed=None):
        w = s.w if allowed is None else s.w * np.isin(np.arange(len(NAMES)), [B[a] for a in allowed]); d, fi, c = igl.point_mesh_squared_distance(np.asarray(P, float), s.v, s.f); t = s.v[s.f[fi]]; bc = np.nan_to_num(np.asarray(igl.barycentric_coordinates(c, t[:, 0].copy(), t[:, 1].copy(), t[:, 2].copy()))).clip(0, 1) + 1e-6; bc /= bc.sum(1, keepdims=True)
        out = np.einsum('vk,vkb->vb', bc, w[s.f[fi]]); return out / (out.sum(1, keepdims=True) + 1e-9)
    def last(s, o, d, reach=1.):
        """how far from o along d the OUTERMOST surface is (nan: nothing there)"""
        o = np.broadcast_to(o, d.shape).astype(float); out = np.full(len(d), np.nan); loc, ri, _ = s.m.ray.intersects_location(o, d, multiple_hits=True)
        if len(loc):
            t = ((loc - o[ri]) * d[ri]).sum(1)
            for r, q in zip(ri, t):
                if q < reach and not out[r] > q: out[r] = q
        return out
def fill(a):
    i = np.arange(len(a)); ok = ~np.isnan(a); return np.interp(i, i[ok], a[ok], period=len(a))
fixed = lambda k, **b: np.tile(np.eye(len(NAMES))[[B[x] for x in b]].T @ np.array(list(b.values())), (k, 1))       # the same weights for every point
def grid(rows, cols, close=False, flip=False):
    """two triangles per square of a rows x cols sheet; close = the last column joins the first"""
    f = []
    for r in range(rows - 1):
        for c in range(cols if close else cols - 1): a, b = r * cols + c, r * cols + (c + 1) % cols; f += [(a, b, a + cols), (b, b + cols, a + cols)]
    f = np.array(f); return f[:, ::-1] if flip else f
def facing(v, f, out):
    """turn the sheet so it looks the way of `out` (a point: away from it)"""
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); c = v[f].mean(1); return f if (fn * (c - np.asarray(out))).sum() > 0 else f[:, ::-1]
def box(c, x, y, z, w, h, d, round_=.18):
    """a block with softened corners: x across (w), y up (h), z out (d)"""
    x, y, z = nrm(np.asarray(x, float)), nrm(np.asarray(y, float)), nrm(np.asarray(z, float)); k = 1 - round_; P = []
    for dz, s in ((-.5, 1), (.22, 1), (.5, k)):
        for a, b in ((-.5, -.5 * k), (-.5 * k, -.5), (.5 * k, -.5), (.5, -.5 * k), (.5, .5 * k), (.5 * k, .5), (-.5 * k, .5), (-.5, .5 * k)): P.append(c + x * a * w * s + y * b * h * s + z * dz * d)
    v = np.array(P + [c + z * d * .5]); f = list(grid(3, 8, True)) + [(16 + i, 16 + (i + 1) % 8, 24) for i in range(8)]; f = np.array(f); return v, facing(v, f, c - z * d * .2)
def frame(c, x, y, z, w, h, bar, d):
    """a buckle: a square ring"""
    x, y, z = nrm(np.asarray(x, float)), nrm(np.asarray(y, float)), nrm(np.asarray(z, float)); P = []
    for (sx, sy), dz in (((w, h), 0), ((w, h), d), ((w - 2 * bar, h - 2 * bar), d), ((w - 2 * bar, h - 2 * bar), 0)):
        for a, b in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)): P.append(c + x * a * sx + y * b * sy + z * dz)
    v = np.array(P); f = grid(3, 4, True); f = np.r_[f, grid(2, 4, True) + 8]; n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); top = np.abs(nrm(n) @ z) > .9; f = f if (n[top] @ z).sum() > 0 else f[:, ::-1]; return v, f
def loop(T, c, a, b, off=.003, thick=.006, width=.04, n=36, taut=True, start=0., end=2 * np.pi, wave=0.):
    """A STRAP round something: rays from c, in the plane of a and b, find the surface; a taut strap runs straight over the hollows
    (the convex hull of what was hit), a loose one follows them. -> points, faces, and the middle line with its outward directions"""
    a, b = nrm(np.asarray(a, float)), nrm(np.asarray(b, float)); up = nrm(np.cross(a, b)); th = np.linspace(0, 2 * np.pi, 96, endpoint=False); d = np.cos(th)[:, None] * a + np.sin(th)[:, None] * b; r = np.zeros(96)
    for k in (-.4, 0, .4): r = np.fmax(r, fill(T.last(c + up * width * k, d, .4)))                                                                                                              # (the widest of three lines across the strap: it never cuts in)
    if taut:
        P = np.stack([np.cos(th) * r, np.sin(th) * r], 1); h = P[ConvexHull(P).vertices]; e = np.roll(h, -1, 0) - h
        q = np.stack([np.cos(th), np.sin(th)], 1); den = q[:, None, 0] * e[None, :, 1] - q[:, None, 1] * e[None, :, 0]; t = (h[None, :, 0] * e[None, :, 1] - h[None, :, 1] * e[None, :, 0]) / np.where(np.abs(den) < 1e-9, 1e-9, den); r = np.where(t > 1e-4, t, 9).min(1)
    r = np.convolve(np.r_[r[-3:], r, r[:3]], np.ones(5) / 5, 'same')[3:-3]; full = end - start > 6.28; s = np.linspace(start, end, n, endpoint=not full); R_ = np.interp(s, th, r, period=2 * np.pi); out = np.cos(s)[:, None] * a + np.sin(s)[:, None] * b; mid = c + out * (R_ + off)[:, None] + up * (np.sin(s * 2) * wave)[:, None]
    tn = nrm(np.gradient(np.r_[mid[-2:], mid, mid[:2]], axis=0)[2:-2] if full else np.gradient(mid, axis=0)); nn = nrm(np.cross(up, tn)); nn *= np.sign((nn * out).sum(1))[:, None]; h_ = width / 2
    prof = [(-h_, -.004), (-h_, thick * .55), (-h_ * .80, thick), (h_ * .80, thick), (h_, thick * .55), (h_, -.004)]; v = np.vstack([mid + up * x + nn * y for x, y in prof]); f = grid(len(prof), n, full); f = facing(v, f, c)
    return v, f, mid + nn * thick, nn, tn, up
def save(path, prefix, OUT, COVER, keep_first=()):
    """write the items as one .glb in the wardrobe's format. The game's front of a triangle is the other way round from the maths' order, so every face is turned here"""
    st = {'b': b''}; gl = G.GLTF2(); gl.asset = G.Asset(version='2.0', generator='VANTA ZONE tools/cloth'); gl.scene = 0; gl.scenes = [G.Scene(nodes=[])]; total = 0
    def acc(a, target, typ, comp, mm=False, norm=None):
        b = a.tobytes(); gl.bufferViews.append(G.BufferView(buffer=0, byteOffset=len(st['b']), byteLength=len(b), target=target)); st['b'] += b + b'\0' * (-len(b) % 4); gl.accessors.append(G.Accessor(bufferView=len(gl.bufferViews) - 1, componentType=comp, normalized=norm, count=a.size if typ == 'SCALAR' else len(a), type=typ, min=a.min(0).tolist() if mm else None, max=a.max(0).tolist() if mm else None)); return len(gl.accessors) - 1
    for name, it in OUT.items():
        a = it.arrays(); f = a['f'][:, ::-1]; j = np.argsort(-a['w'], 1)[:, :4]; w = np.take_along_axis(a['w'], j, 1); w /= w.sum(1, keepdims=True); q = (w * 255).round().astype(int); q[:, 0] += 255 - q.sum(1); assert len(a['v']) < 65536 and np.isfinite(a['v']).all() and np.isfinite(a['n']).all(), name
        A = G.Attributes(POSITION=acc(a['v'].astype(np.float32), 34962, 'VEC3', 5126, True), NORMAL=acc(a['n'].astype(np.float32), 34962, 'VEC3', 5126), TEXCOORD_0=acc(a['u'].astype(np.float32), 34962, 'VEC2', 5126), JOINTS_0=acc(j.astype(np.uint8), 34962, 'VEC4', 5121), WEIGHTS_0=acc(q.astype(np.uint8), 34962, 'VEC4', 5121, False, True), COLOR_0=acc((a['c'] * 255).round().clip(0, 255).astype(np.uint8), 34962, 'VEC4', 5121, False, True))
        gl.meshes.append(G.Mesh(name=prefix + name, primitives=[G.Primitive(attributes=A, indices=acc(f.astype(np.uint16).ravel(), 34963, 'SCALAR', 5123))])); gl.nodes.append(G.Node(name=prefix + name, mesh=len(gl.meshes) - 1, extras={'lo': '', 'cover': base64.b64encode(np.packbits(COVER[name], bitorder='little').tobytes()).decode()})); gl.scenes[0].nodes.append(len(gl.nodes) - 1); total += len(f); print('%-9s %5d triangles %5d points' % (name, len(f), len(a['v'])))
    gl.buffers = [G.Buffer(byteLength=len(st['b']))]; gl.set_binary_blob(st['b']); gl.save(path); print('total', total, '| %d KB' % (os.path.getsize(path) // 1024))
