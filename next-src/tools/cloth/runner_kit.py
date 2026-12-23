"""THE RUNNER'S CLOTHES (0.99), from the approved design sheet -> public/runner_kit.glb

    python3 body.py            # his body out of hero_tee.glb (once)
    python3 runner_kit.py      # this file, a few seconds
needs: numpy scipy libigl trimesh embreex fast-simplification scikit-image pygltflib

Every piece is fitted by MEASURING: rays are shot at his body (and at the coat, once it is on) and the piece is laid a few
millimetres over what they hit. So nothing floats and nothing is placed by eye. All pieces have the same format as wardrobe.glb,
so world/wardrobe.js puts them on like any other item. Space: his body as modelled, arms straight out. x+ = HIS LEFT, y up, z+ forward, metres.

    coat     the suit's own cut, let out, plus a new skirt to mid-thigh (split in front and behind), front panel, lapels, buttons
    cuffs    turned back, crimson          collar   the fur mane: flat pointed tufts in layers
    cowl     the scarf round his neck (the cape itself is simulated cloth: world/cape.js)
    leather  belt, chest strap, hanging strap, pouch, wrist straps, thigh straps
    slacks   fitted trousers               boots    ankle boots and the wraps above them
    locs     long dreads, swept back over the collar       ring   his earring"""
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
OUT, COVER = {}, {}
BODY = Target(V, SKIN, BW)

# ================= THE COAT =================
# The suit is already a finished, draped garment of his size (tools/cloth/drape.py): let out by about a centimetre it is a close-fitting
# coat, with real folds in its picture. Only the skirt, the front and the lapels are new.
S = OLD['suit']; seam = {}; [seam.setdefault(tuple(p), []).append(i) for i, p in enumerate((S['v'] * 1e5).round().astype(int))]; sn = S['n'].copy()
for i in seam.values(): sn[i] = nrm(sn[i].mean(0))                                                              # (one normal where the cloth is cut in the picture, or the seams would open)
xa = np.abs(S['v'][:, 0]); let = .009 + .004 * ss(.24, .34, xa) - .005 * ss(.56, .64, xa); top = S['v'] + sn * let[:, None]; SW = dense(S['j'], S['w'])
keep = ~((S['v'][S['f']][:, :, 1] < .985).all(1)) ; tf = S['f'][keep]
COAT = Target(top, tf, SW)
# the skirt: how wide and how deep at each height. THE SAME NUMBERS are in world/coat.js (CUT.runner): change both
CUT_A = [[.56, .252], [.70, .234], [.82, .216], [.94, .196], [1.06, .178]]; CUT_B = [[.56, .196], [.70, .184], [.82, .172], [.94, .152], [1.06, .134]]; ZC = -.030; FRONT = .22
at = lambda T, y: np.interp(y, [t[0] for t in T], [t[1] for t in T])
def skirt(phi, y, off=0.):
    """a point of the skirt: phi = the way round him (0 front, + his left), y = height. Fits the coat at the waist, then falls clear"""
    d = np.stack([np.sin(phi), 0 * phi, np.cos(phi)], -1); t = np.clip((1.045 - y) / (1.045 - .56), 0, 1); el = np.stack([np.sin(phi) * at(CUT_A, y), y, ZC + np.cos(phi) * at(CUT_B, y)], -1)
    k = ss(1.0, .90, y)[..., None]; fit = WAIST(phi, y); fold = (.0075 * np.sin(phi * 7 + .6) + .004 * np.sin(phi * 13 + 2)) * ss(.05, .8, t); return fit * (1 - k) + el * k + d * (off + fold)[..., None]
_th = np.linspace(-np.pi, np.pi, 97)[:-1]; _wy = np.array([1.05, 1.02, .99]); _wr = [np.maximum(fill(COAT.last(np.array([0, y, ZC]), np.stack([np.sin(_th), 0 * _th, np.cos(_th)], 1), .3)), 0) for y in _wy]
def WAIST(phi, y): r = np.max([np.interp(phi, _th, w, period=2 * np.pi) for w in _wr], 0) + .004; return np.stack([np.sin(phi) * r, y, ZC + np.cos(phi) * r], -1)
coat = Item(); coat.add(top, tf, SW, zone=np.where(np.round(S['c'][:, 0] * 255) == 1, 1, 0), n=sn, ao=S['c'][:, 2], amount=S['c'][:, 1], uv=S['uv'])
def panel(phis, hem, off, zone=0, rows=8, thick=.007, in_zone=1):
    """a hanging panel: an outside, a lining, and a closed edge all round"""
    m = len(phis); t = np.linspace(0, 1, rows); Y = 1.045 + (hem[None] - 1.045) * t[:, None]; P = np.broadcast_to(phis, Y.shape); o = skirt(P.ravel(), Y.ravel(), np.full(P.size, off)); g = facing(o, grid(rows, m), [0, .8, ZC]); n = igl.per_vertex_normals(o, g); i = o - n * thick
    rim = [r * m for r in range(rows)][::-1] + list(range(m)) + [r * m + m - 1 for r in range(rows)] + [(rows - 1) * m + c for c in range(m)][::-1]; rim = [a for a, b in zip(rim, rim[1:] + rim[:1]) if a != b]; k = len(o); edge = np.array([q for a, b in zip(rim, rim[1:] + rim[:1]) for q in ((a, b, a + k), (b, b + k, a + k))])
    v = np.r_[o, i]; ev = v[edge]; en = np.cross(ev[:, 1] - ev[:, 0], ev[:, 2] - ev[:, 0]); mid = o.mean(0); cw = (nrm(en) * nrm(ev.mean(1) - mid)).sum(); edge = edge if cw > 0 else edge[:, ::-1]
    w = np.zeros((len(v), len(NAMES))); w[:, B['pelvis']] = 1; hi = v[:, 1] > .985; w[hi] = COAT.weights(v[hi]); ao = np.r_[np.repeat(.72 + .28 * t, m) * (1 - .22 * (np.sin(np.tile(phis, rows) * 7 + .6) < -.5)), np.full(k, .5)]
    coat.add(v, np.r_[g, g[:, ::-1] + k, edge], w, zone=np.r_[np.full(k, zone), np.full(k, in_zone)], n=np.r_[n, -n], ao=ao, sway=0)
# two halves, open in front below the waist and split behind. The front corners hang lowest, cut to a point
for s in (1, -1):
    u = np.linspace(0, 1, 13); phi = s * (.20 + (np.pi - .035 - .20) * u); hem = .572 - .045 * np.exp(-((u - .10) / .10) ** 2) + .016 * np.sin(u * 3.1) - .012 * ss(.8, 1, u); hem[0] += .030; panel(phi, hem, .0)
panel(np.linspace(-.40, .40, 7), np.full(7, .755), -.011, rows=5)                                                   # the short piece between them
# laid on the chest: the front panel (his left side over his right), lapels, two rows of buttons
def laid(x, y, off, zone=0, thick=.004, ao=1., T=COAT, item=coat):
    """a sheet of points (rows x cols of x and y) laid on the chest `off` in front of it, with an edge"""
    r, c = x.shape; o = np.stack([x.ravel(), y.ravel(), np.full(x.size, .5)], 1); t = T.last(o, np.tile([0, 0, -1.], (len(o), 1)), 9.); m = T.m.ray.intersects_location(o, np.tile([0, 0, -1.], (len(o), 1)), multiple_hits=False); z = np.full(len(o), np.nan); z[m[1]] = m[0][:, 2]; z = np.where(np.isnan(z), np.nanmin(z), z)
    v = np.stack([o[:, 0], o[:, 1], z + off], 1); g = facing(v, grid(r, c), [0, 1.25, -1.]); ring = list(range(c)) + [q * c + c - 1 for q in range(1, r)] + [(r - 1) * c + q for q in range(c - 2, -1, -1)] + [q * c for q in range(r - 2, 0, -1)]; k = len(v); low = v[ring] - [0, 0, off + thick]; e = np.array([q for i in range(len(ring)) for q in ((ring[i], ring[(i + 1) % len(ring)], k + i), (ring[(i + 1) % len(ring)], k + (i + 1) % len(ring), k + i))])
    a = np.r_[v, low]; en = np.cross(a[e[:, 1]] - a[e[:, 0]], a[e[:, 2]] - a[e[:, 0]]); e = e if (en * (a[e].mean(1) - v.mean(0))).sum() > 0 else e[:, ::-1]; nn = igl.per_vertex_normals(v, g); item.add(a, np.r_[g, e], T.weights(a), zone=zone, n=np.r_[nn, nn[ring]], ao=np.r_[np.full(k, ao), np.full(len(ring), .35)]); return v
Y = np.linspace(1.43, 1.035, 8)[:, None]; X = np.linspace(0, 1, 5)[None]; xr = -.062 - .030 * ss(1.18, 1.42, Y); laid(xr + (.100 - xr) * X, np.repeat(Y, 5, 1), .0065)
for s in (1, -1):                                                                                                     # lapels: wide at the collar, folded to a point
    Y = np.linspace(1.455, 1.335, 5)[:, None]; k = (Y - 1.335) / .12; inn = .012 + .028 * k; wide = .052 * np.minimum(1, k * 2.2 + .12); X = np.linspace(0, 1, 4)[None]; laid(s * (inn + wide * X), Y - .016 * X * (1 - k), .0125, zone=1, ao=1.)
for y in (1.300, 1.215, 1.130):
    for x in (-.040, .066):
        m = COAT.m.ray.intersects_location([[x, y, .5]], [[0, 0, -1.]], multiple_hits=False)[0][0]; a = np.linspace(0, 2 * np.pi, 8, endpoint=False); q = np.stack([np.cos(a), np.sin(a), 0 * a], 1); c = m + [0, 0, .0075]; v = np.r_[c + q * .0100, c + q * .0100 + [0, 0, .004], c + q * .0050 + [0, 0, .0062], [c + [0, 0, .0045]]]; f = np.r_[grid(3, 8, True), [(16 + i, 16 + (i + 1) % 8, 24) for i in range(8)]]; coat.add(v, facing(v, f, c - [0, 0, .01]), COAT.weights(v), zone=2, ao=np.r_[np.full(8, .4), np.full(17, 1.)])
v, f = box(np.array([.098, 1.398, COAT.m.ray.intersects_location([[.098, 1.398, .5]], [[0, 0, -1.]], multiple_hits=False)[0][0][2] + .012]), [.75, .62, 0], [-.62, .75, 0], [0, 0, 1], .034, .012, .006); coat.add(v, f, COAT.weights(v), zone=2)   # the small pin
OUT['coat'] = coat; COVER['coat'] = OLD['suit']['cover'] & ~((V[:, 1] > 1.47) & (np.abs(V[:, 0]) < .115))      # (his neck stays: you can look down into the scarf)

# ================= CUFFS =================
cuffs = Item()
for s in (1, -1):
    c = np.array([s * .612, 1.4545, -.0690]); th = np.linspace(0, 2 * np.pi, 18, endpoint=False); d = np.stack([0 * th, np.cos(th), np.sin(th)], 1); r = np.max([np.fmax(fill(COAT.last(c + [s * q, 0, 0], d, .12)), .02) for q in (-.035, 0, .035)], 0); r = .6 * r + .4 * r.mean()
    prof = [(-.044, .001), (-.047, .009), (-.040, .0135), (.020, .0110), (.036, .0105), (.042, .0070), (.039, .001)]       # (turned back: widest at the elbow end)
    v = np.vstack([c + [s * x, 0, 0] + d * (r + o + .0012 * np.sin(th * 5 + x * 60))[:, None] for x, o in prof]); f = facing(v, grid(len(prof), 18, True), c); cuffs.add(v, f, COAT.weights(v), zone=0, ao=np.repeat([.45, .8, 1, .9, 1, .8, .4], 18))
OUT['cuffs'] = cuffs; COVER['cuffs'] = np.zeros(len(V), bool)

# ================= LEATHER =================
strap = Item(); steel, tan = 2, 1; WT = Target(np.vstack([COAT.v, skirt(np.repeat(_th, 3), np.tile([1.045, 1.0, .96], 96))]), np.vstack([COAT.f, facing(skirt(np.repeat(_th, 3), np.tile([1.045, 1.0, .96], 96)), np.array([q for i in range(96) for r in range(2) for q in ((i * 3 + r, (i + 1) % 96 * 3 + r, i * 3 + r + 1), ((i + 1) % 96 * 3 + r, (i + 1) % 96 * 3 + r + 1, i * 3 + r + 1))]), [0, 1, ZC]) + len(COAT.v)]), np.vstack([SW, COAT.weights(skirt(np.repeat(_th, 3), np.tile([1.045, 1.0, .96], 96)))]))
c = np.array([0, 1.012, ZC]); v, f, mid, nn, tn, up = loop(WT, c, [0, .02, 1], [1, 0, 0], off=.005, thick=.008, width=.046, n=40); bw = COAT.weights(c + (v - c) * .9, ['pelvis', 'spine_01', 'spine_02']); strap.add(v, f, bw, ao=np.repeat([.4, .8, 1, 1, .8, .4], 40))
i = 0; bv, bf = frame(mid[i] - nn[i] * .002, tn[i], up, nn[i], .058, .060, .010, .009); strap.add(bv, bf, fixed(len(bv), pelvis=.6, spine_01=.4), zone=steel); bv, bf = box(mid[i] + nn[i] * .004, tn[i], up, nn[i], .040, .0065, .007); strap.add(bv, bf, fixed(len(bv), pelvis=.6, spine_01=.4), zone=steel)
# chest strap: over his right shoulder, down to the left hip, right round him (at the back it lies on the cape: `off` there is wider)
hi_, lo_ = np.array([-.118, 1.500, -.045]), np.array([.150, 1.045, -.030]); c = (hi_ + lo_) / 2; u = nrm(hi_ - lo_); z = np.array([0, 0, 1.]); v, f, mid, nn, tn, up = loop(COAT, c, z, u, off=.004, thick=.007, width=.034, n=52); s_ = np.linspace(0, 2 * np.pi, 52, endpoint=False); back = np.clip(-np.cos(s_), 0, 1) * ss(1.17, 1.30, mid[:, 1]); push = nn * (back * .042 * (1 - ss(1.37, 1.43, mid[:, 1])))[:, None]; front = np.clip(np.cos(s_), 0, 1); push += nn * (front * .009)[:, None]; v = v + np.tile(push, (6, 1)); mid = mid + push
strap.add(v, f, COAT.weights(v - np.tile(nn, (6, 1)) * .01, ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_r']), ao=np.repeat([.4, .8, 1, 1, .8, .4], 52))
for y_, side in ((1.370, 1), (1.190, 1), (1.375, -1)):                                                               # buckles: two in front, one behind the shoulder
    i = min((i for i in range(52) if np.cos(s_[i]) * side > .3), key=lambda i: abs(mid[i][1] - y_)); bv, bf = frame(mid[i] - nn[i] * .002, tn[i], up, nn[i], .034, .044, .007, .006); strap.add(bv, bf, COAT.weights(np.tile(mid[i], (len(bv), 1))), zone=steel)
# the hanging strap, from the belt at his left front: it follows the coat's skirt (and moves with it)
Yh = np.linspace(1.0, .575, 9); ph = .62; mid = skirt(np.full(9, ph), Yh, np.full(9, .010)); mid[:2] += [.004, 0, .007]; out = nrm(np.array([np.sin(ph) / .2, 0, np.cos(ph) / .16])); tx = nrm(np.cross([0, 1., 0], out)); h = .0145; pr = [(-h, -.003), (-h, .004), (h, .004), (h, -.003)]; v = np.vstack([mid + tx * x + out * y for x, y in pr] + [mid[-1:] + out * .002 - [0, .018, 0]]); f = grid(4, 9); f = facing(v, f, mid.mean(0) - out * .05); f = np.r_[f, facing(v, np.array([(8, 17, 36), (17, 26, 36), (26, 35, 36)]), mid[-1] - out * .03)]; strap.add(v, f, fixed(len(v), pelvis=1.), ao=1., amount=1.)               # (amount = 1: this part moves with the coat's skirt)
bv, bf = frame(skirt(np.array([ph]), np.array([.775]), np.array([.013]))[0], tx, [0, 1, 0], out, .038, .034, .006, .006); strap.add(bv, bf, fixed(len(bv), pelvis=1.), zone=steel, amount=1.)
# the pouch on his left hip, its flap, stud, and the small steel case beside it
ph = 1.12; o = np.array([np.sin(ph), 0, np.cos(ph)]); o = nrm(np.array([np.sin(ph) / .19, 0, np.cos(ph) / .15])); x = nrm(np.cross([0, 1., 0], o)); p = skirt(np.array([ph]), np.array([.965]), np.array([0.]))[0]; hipw = lambda k: fixed(k, pelvis=.85, spine_01=.15)
for c_, w_, h_, d_, z_ in ((p + o * .034, .074, .104, .040, tan), (p + o * .045 + [0, .026, 0], .079, .056, .030, tan), (p + o * .062 + [0, .004, 0], .013, .013, .006, steel), (p + o * .026 - x * .058 + [0, .010, 0], .032, .078, .034, 0), (p + o * .026 - x * .058 + [0, .050, 0], .026, .012, .028, steel)): v, f = box(c_, x, [0, 1, 0], o, w_, h_, d_); strap.add(v, f, hipw(len(v)), zone=z_, ao=.95 if z_ != tan else .8 + .2 * (v[:, 1] > p[1]))
for s in (1, -1):
    for x_, w_ in ((.6705, .013), (.6905, .013)):                                                                    # wrist straps
        c = np.array([s * x_, 1.4545, -.066]); v, f, *_ = loop(BODY, c, [0, 1, 0], [0, 0, 1], off=.0125, thick=.004, width=w_, n=14); strap.add(v, f, BODY.weights(v), ao=np.repeat([.4, .8, 1, 1, .8, .4], 14))
    LEG = Target(V, SKIN[(V[SKIN][:, :, 0] * s > .012).all(1)], BW); c = np.array([s * .105, .700, -.030]); v, f, *_ = loop(LEG, c, [0, .05, 1], [s, .06, 0], off=.010, thick=.005, width=.030, n=20); strap.add(v, f, LEG.weights(v), ao=np.repeat([.4, .8, 1, 1, .8, .4], 20))
# the pen, tucked through the back of the belt on his right, where his hand finds it (a normal-size pen, as on the sheet: black grip, brown body, steel nib and cap)
ph = -(np.pi - .75); o = nrm(np.array([np.sin(ph) / .19, 0, np.cos(ph) / .15])); x = nrm(np.cross([0, 1., 0], o)); ax_ = nrm(np.array([0, 1., 0]) - x * .55); y2 = np.cross(ax_, o); c = skirt(np.array([ph]), np.array([1.012]), np.array([0.]))[0] + o * .022
for prof, z_ in (([(-.082, .0005), (-.070, .0028), (-.060, .0046)], steel), ([(-.060, .0062), (-.018, .0074)], 3), ([(-.018, .0074), (.056, .0074)], 0), ([(.056, .0064), (.072, .0056), (.074, .0005)], steel)):
    a = np.linspace(0, 2 * np.pi, 7, endpoint=False); v = np.vstack([c + ax_ * t + (o * np.cos(a)[:, None] + y2 * np.sin(a)[:, None]) * r_ for t, r_ in prof]); strap.add(v, facing(v, grid(len(prof), 7, True), v.mean(0)), hipw(len(v)), zone=0 if z_ == 3 else z_, ao=.25 if z_ == 3 else 1.)
OUT['leather'] = strap; COVER['leather'] = np.zeros(len(V), bool)

# ================= TROUSERS (fitted: his own legs, 7 mm further out, creased behind the knee and over the boot) =================
yb = V[:, 1]; arm = np.abs(V[:, 0]) > .30; legf = SKIN[((yb[SKIN] > .075) & (yb[SKIN] < 1.03) & ~arm[SKIN]).all(1)]; u, inv = np.unique(legf, return_inverse=True); lf = inv.reshape(-1, 3); lv = V[u]; w0, w1 = np.unique((lv * 1e5).round(), axis=0, return_inverse=True); w1 = w1.ravel(); wf = w1[lf]; wv = np.zeros((len(w0), 3)); wv[w1] = lv; wf = wf[(wf[:, 0] != wf[:, 1]) & (wf[:, 1] != wf[:, 2]) & (wf[:, 0] != wf[:, 2])]
ln = igl.per_vertex_normals(wv, wf); A = igl.adjacency_matrix(wf).astype(float); dg = np.asarray(A.sum(1)).ravel()
for _ in range(6): ln = nrm(.5 * ln + .5 * np.nan_to_num((A @ ln) / dg[:, None]))
smooth = wv.copy()
for _ in range(5): q = (A @ smooth) / dg[:, None]; e = (wv[:, 1] > .20) & (wv[:, 1] < 1.0); smooth[e] = (.5 * smooth + .5 * q)[e]
y, z_ = wv[:, 1], wv[:, 2]; crease = .0022 * np.sin(y * 150 + wv[:, 0] * 30) * (np.exp(-((y - .53) / .05) ** 2) + .8 * np.exp(-((y - .29) / .05) ** 2)); slacks = Item(); slacks.add(smooth + ln * (.0085 * ss(.13, .24, y) + .002 + crease)[:, None], wf, BODY.weights(wv), n=ln, ao=.92 + 40 * np.minimum(crease, 0))
OUT['slacks'] = slacks; COVER['slacks'] = (yb > .16) & (yb < 1.0) & ~arm

# ================= BOOTS and the wraps over them =================
def boot():
    lo, hi, c = np.array([.015, -.040, -.215]), np.array([.245, .240, .175]), .0040; ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = np.asarray(igl.signed_distance(P.reshape(-1, 3), V, SKIN, igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]).reshape(P.shape[:3]); x, y, z = P[..., 0], P[..., 1], P[..., 2]; g = gaussian_filter(d, .010 / c); mx = lambda a, b, k: np.maximum(a, b) + np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k); mn = lambda a, b, k: -mx(-a, -b, k)
    toe = np.sqrt(((x - .118) / .047) ** 2 + ((y - .014) / .036) ** 2 + ((z - .070) / .073) ** 2) * .042 - .042; topy = .172 + .10 * (-.085 - z).clip(-.05, .035); upper = np.maximum(mx(mn(g - .0065, toe, .025), -(y + .002), .004), y - topy)
    plan = gaussian_filter(np.where(y < .035, d, 1).min(1), .011 / c)[:, None, :]; foot = np.broadcast_to(plan, d.shape) - .0110; tip = np.hypot((x - .118) / .051, (z - .070) / .078) * .055 - .055; heel = np.where((z > -.075) & (z < -.02), -.006, -.0205); bot = np.maximum(heel, -.0205 + .010 * ss(.10, .155, z)); sole = mx(mx(mn(foot, tip, .03), y - .012, .003), bot - y, .003); out = []
    for q, n, zone in ((upper, 520, 0), (sole, 300, 1)):
        v, f, _, _ = marching_cubes(np.pad(q, 1, constant_values=1).astype(np.float32), 0, spacing=(c,) * 3); v = v - c + lo; m = trimesh.Trimesh(v, f, process=True); m.merge_vertices(digits_vertex=6); big = max(m.split(only_watertight=False), key=lambda q: len(q.faces)); m = big; m = trimesh.Trimesh(*fast_simplification.simplify(m.vertices.astype(np.float32), m.faces, target_count=n, agg=9), process=False); m = m if m.volume > 0 else trimesh.Trimesh(m.vertices, m.faces[:, ::-1], process=False); out.append((np.array(m.vertices), np.array(m.faces), zone))
    return out
boots = Item(); FEET = ['foot_{}', 'ball_{}', 'calf_{}']
for s, sd in ((1, 'l'), (-1, 'r')):
    for v, f, zone in BOOT if 'BOOT' in globals() else globals().setdefault('BOOT', boot()):
        v = v * [s, 1, 1]; f = f if s > 0 else f[:, ::-1]; gus = (np.abs(v[:, 2] + .070) < .020) & (v[:, 1] > .085) & (zone == 0); boots.add(v, f, BODY.weights(v, [b.format(sd) for b in FEET]), zone=np.where(gus, 1, zone), ao=.75 + .25 * ss(.0, .06, v[:, 1]) if zone == 0 else .8)
    LEG = Target(V, SKIN[(V[SKIN][:, :, 0] * s > .012).all(1)], BW)
    for k, (y, tilt) in enumerate(((.170, .10), (.197, -.13), (.224, .08), (.250, -.05))):
        r0 = V[(np.abs(V[:, 1] - y) < .03) & (V[:, 0] * s > .02) & ~arm]; c = np.array([r0[:, 0].mean(), y, r0[:, 2].mean()]); v, f, *_ = loop(LEG, c, [0, tilt, 1], [s, tilt * .7, 0], off=.0075 + .0015 * (k % 2), thick=.0055, width=.036, n=14, wave=.002); boots.add(v, f, LEG.weights(v), zone=2, ao=np.repeat([.35, .7, 1, 1, .7, .35], 14))
OUT['boots'] = boots; COVER['boots'] = yb < .155

# ================= THE MANE and THE COWL, made with his arms DOWN (that is how he stands), then put back into the arms-out pose =================
def pose_mats(deg=62):
    a = np.radians(deg); M = np.tile(np.eye(4), (len(NAMES), 1, 1))
    for sd, s in (('l', 1), ('r', -1)):
        for bones, j, q in ((('clavicle_' + sd, 'upperarm_' + sd, 'lowerarm_' + sd, 'hand_' + sd), 'clavicle_' + sd, a * .16), (('upperarm_' + sd, 'lowerarm_' + sd, 'hand_' + sd), 'upperarm_' + sd, a * .84)):
            Q = np.eye(4); Q[:3, :3] = Ro.from_rotvec([0, 0, -s * q]).as_matrix(); c = (M[B[j]] @ np.r_[JP[B[j]], 1])[:3]; T = np.eye(4); T[:3, 3] = c; Ti = np.eye(4); Ti[:3, 3] = -c
            for b in bones: M[B[b]] = T @ Q @ Ti @ M[B[b]]
    return M
POSE = pose_mats(); lbs = lambda P, w, M: np.einsum('vij,vj->vi', np.einsum('vb,bij->vij', w, M), np.c_[P, np.ones(len(P))])[:, :3]
def unpose(P, n, w): T = np.linalg.inv(np.einsum('vb,bij->vij', w, POSE)); return np.einsum('vij,vj->vi', T, np.c_[P, np.ones(len(P))])[:, :3], nrm(np.einsum('vij,vj->vi', T[:, :3, :3], n))
allv = np.vstack([lbs(top, SW, POSE), lbs(V, BW, POSE)]); allf = np.vstack([tf, F[((R[F] < 13).all(1)) & (V[F][:, :, 1].max(1) < 1.60)] + len(top)]); DOWN = Target(allv, allf, np.vstack([SW, BW]))
Q0 = np.array([0, 1.375, -.035])                                                                                    # rays go out from inside his chest
def yoke(th, s):
    """a point on his shoulders: th = the way round (0 front, + his left), s = 0 at the neck .. 1 the outer edge of the fur"""
    e0 = np.radians(66); e1 = np.radians(np.interp(np.abs(th), [0, .7, 1.2, 1.57, 2.2, np.pi], [28, 26, 30, 33, 20, 4])); e = e0 + (e1 - e0) * s; d = np.stack([np.sin(th) * np.cos(e), np.sin(e), np.cos(th) * np.cos(e)], -1); r = DOWN.last(Q0, d, .32); return d, r
mane = Item(); TV, TF_, TN, TAO, TZ = [], [], [], [], []; o = 0
layers = [(.98, 54, .126, .035), (.78, 50, .118, .035), (.55, 44, .108, .033), (.30, 36, .096, .031)]                # (where, how many, how long, how wide): the outside first, each one lying over the last
for li, (s0, cnt, L0, W0) in enumerate(layers):
    th = np.linspace(-np.pi + .62, np.pi - .62, cnt) + np.pi + rng.normal(0, .035, cnt) + (li % 2) * .06; th = np.angle(np.exp(1j * th)); d, r = yoke(th, np.clip(s0 + rng.normal(0, .035, cnt), 0, 1.02)); r = np.where(np.isnan(r), np.nanmedian(r), r); root = Q0 + d * (r + .004)[:, None]
    hz = nrm(np.stack([np.sin(th), 0 * th, np.cos(th)], 1)); side = np.abs(np.sin(th)) ** 2; n0 = nrm(d * .75 + [0, .35, 0])
    for i in range(cnt):
        L = L0 * rng.uniform(.78, 1.22) * (1 - .22 * (np.abs(th[i]) < 1.0)); wd = W0 * rng.uniform(.8, 1.15); fall = [-.42, -.36, -.26, -.12][li] + .24 * side[i] - .25 * (np.abs(th[i]) > 2.4) * (li < 2) + rng.normal(0, .10); jit = np.cross([0, 1, 0], hz[i]) * rng.normal(0, .26); a = nrm(hz[i] * (1 - .35 * (np.abs(th[i]) > 2.6)) + [0, fall, 0] + jit); a = nrm(a - n0[i] * min(0, a @ n0[i]) * .9 + n0[i] * .10); cr = nrm(np.cross(a, n0[i])); nn = nrm(np.cross(cr, a)); nn *= np.sign(nn @ n0[i]) or 1; curl = rng.uniform(.10, .30)
        for t, wk, hk in ((0, .62, .5), (.36, 1., .9), (.72, .62, .6)):
            m = root[i] + a * L * t + nn * (.010 + L * curl * (t - t * t) * .9) - [0, .22 * L * t * t, 0]; h = .0075 * hk + .003; TV += [m - cr * wd * wk / 2, m + nn * h, m + cr * wd * wk / 2]; TN += [nrm(nn * .8 - cr * .55), nn, nrm(nn * .8 + cr * .55)]; TAO += [.18 + .75 * t] * 3
        TV.append(root[i] + a * L + nn * .008 - [0, .22 * L, 0]); TN.append(nrm(nn + a * .4)); TAO.append(1.)
        fs = [];
        for k in range(2):
            for x, y in ((0, 1), (1, 2), (2, 0)): fs += [(o + k * 3 + x, o + k * 3 + y, o + k * 3 + 3 + x), (o + k * 3 + y, o + k * 3 + 3 + y, o + k * 3 + 3 + x)]
        fs += [(o + 6, o + 7, o + 9), (o + 7, o + 8, o + 9), (o + 8, o + 6, o + 9)]; tri = np.array(TV)[np.array(fs)]; en = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ok = (en * (tri.mean(1) - np.array(TV[o:o + 9]).mean(0))).sum() > 0; TF_ += fs if ok else [q[::-1] for q in fs]; TZ += [1 if rng.random() < .34 else 0] * 10; o += 10
def soft(P):
    """the fur's bones: the chest carries it, the collar bones lift its outer edge a little, the neck turns the inner edge a little"""
    x = np.abs(P[:, 0]); side = np.where(P[:, 0] > 0, 0, 1); w = np.zeros((len(P), len(NAMES))); c = .50 * ss(.07, .20, x); u_ = .16 * ss(.17, .25, x); n = .22 * ss(.13, .07, np.hypot(P[:, 0], P[:, 2] + .03)); w[:, B['clavicle_l']] = c * (side == 0); w[:, B['clavicle_r']] = c * (side == 1); w[:, B['upperarm_l']] = u_ * (side == 0); w[:, B['upperarm_r']] = u_ * (side == 1); w[:, B['neck_01']] = n; w[:, B['spine_03']] = 1 - w.sum(1); return w
P = np.array(TV); w = soft(P); v, n = unpose(P, np.array(TN), w); mane.add(v, np.array(TF_), w, zone=np.array(TZ), n=n, ao=np.array(TAO), sway=.10 * np.array(TAO))
# a low ring of the darker fur under the tufts, so no coat shows between them
th = np.linspace(-np.pi, np.pi, 32, endpoint=False); fr = np.abs(th) > .62; rows = []
for s0, h in ((.04, .004), (.20, .018), (.55, .020), (.88, .014), (.98, .001)): d, r = yoke(th, np.full(32, s0) * np.where(fr, 1, .55)); r = np.where(np.isnan(r), np.nanmedian(r), r); rows.append(Q0 + d * (r + h)[:, None])
P = np.vstack(rows); f = facing(P, grid(5, 32, True), Q0); f = f[np.tile(fr, 5)[f].all(1)];                                       # (open at the front, where the scarf is)
w = soft(P); v, n = unpose(P, igl.per_vertex_normals(P, f), w); mane.add(v, f, w, zone=1, n=n, ao=.30)
OUT['mane'] = mane; COVER['mane'] = np.zeros(len(V), bool)
# the scarf: two thick turns round the neck, the lower one hanging forward over the chest
cowl = Item(); NECK = []
for cy, cz, rx, rz, tr, tv, dip, tilt, seed, m in ((1.516, -.020, .112, .106, .036, .044, .052, .060, 1, 34), (1.560, -.018, .092, .091, .029, .035, .020, .050, 5, 30)):
    th = np.linspace(-np.pi, np.pi, m, endpoint=False); f_ = np.maximum(np.cos(th), 0) ** 1.5; c = np.stack([np.sin(th) * rx, cy - dip * f_ - tilt * np.cos(th) * .5 + .006 * np.sin(th * 3 + seed), cz + np.cos(th) * rz + .012 * f_], 1); o_ = nrm(np.stack([np.sin(th), 0 * th, np.cos(th)], 1)); K = 11; q = np.linspace(0, 2 * np.pi, K, endpoint=False); P = []; ao = []
    for i in range(m):
        for j in range(K): wr = 1 + .20 * (1 - 2 * abs(np.sin(q[j] * 1.5 + th[i] * 1.5 + seed))) + .10 * np.sin(q[j] * 3 - th[i] * 4 + seed * 2); g = 1 + .35 * f_[i]; P.append(c[i] + o_[i] * np.cos(q[j]) * tr * wr + [0, np.sin(q[j]) * tv * wr * g, 0]); ao.append(.25 + .75 * np.clip((wr - .80) / .3, 0, 1))
    P = np.array(P); NECK.append(P); f = np.array([x for i in range(m) for j in range(K) for x in ((i * K + j, (i + 1) % m * K + j, i * K + (j + 1) % K), ((i + 1) % m * K + j, (i + 1) % m * K + (j + 1) % K, i * K + (j + 1) % K))]); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); f = f if (fn * (P[f].mean(1) - np.repeat(c, 2 * K, 0))).sum() > 0 else f[:, ::-1]
    k = ss(1.47, 1.60, P[:, 1]); w = np.zeros((len(P), len(NAMES))); w[:, B['neck_01']] = .15 + .55 * k; w[:, B['Head']] = .12 * k; w[:, B['spine_03']] = 1 - w.sum(1); cowl.add(P, f, w, zone=0, ao=ao)
OUT['cowl'] = cowl; COVER['cowl'] = np.zeros(len(V), bool)

# ================= THE LOCS =================
# Roots spread over the scalp (all of it: no fade now). Each loc is combed BACK over the skull, past the ears, then falls: down over the
# fur at the back, a few beside the neck. Grown step by step, kept off the skull, the scarf, the fur and each other.
HEAD = SKIN[(V[SKIN][:, :, 1].min(1) > 1.50) & (np.abs(V[SKIN][:, :, 0]).max(1) < .14)]; sd = lambda P: igl.signed_distance(np.asarray(P, float), V, HEAD, igl.SIGNED_DISTANCE_TYPE_PSEUDONORMAL)
C0 = np.array([0, 1.705, -.014]); roots = []; k = 0
SM = trimesh.Trimesh(V, HEAD, process=False)
def hairline(P): x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; front = y > 1.757 + .10 * np.clip(x - .05, 0, 1); side = (z < .046) & (y > 1.722); behind = (z < -.050) & (y > 1.640); return np.where(z > .046, front, side | behind)
fib = np.arange(900) + .5; pp = np.stack([np.cos(np.pi * (1 + 5 ** .5) * fib) * np.sqrt(1 - (1 - 2 * fib / 900) ** 2), 1 - 2 * fib / 900, np.sin(np.pi * (1 + 5 ** .5) * fib) * np.sqrt(1 - (1 - 2 * fib / 900) ** 2)], 1); hit = SM.ray.intersects_location(np.tile(C0, (900, 1)) + pp * .4, -pp, multiple_hits=False)[0]; hit = hit[hairline(hit)]; hit = hit[np.lexsort((-hit[:, 1], -hit[:, 2]))]
for p in hit:
    if all(np.linalg.norm(p - q) > .0262 for q in roots): roots.append(p)
X0 = np.array(roots); K = len(X0); N = 11; r = rng.uniform(.0112, .0138, K); az = np.arctan2(X0[:, 0], -(X0[:, 2] + .014)); far = ss(-.06, .07, X0[:, 2])        # (az: 0 = the back of the head)
Ls = rng.uniform(.225, .315, K) + .115 * far + .045 * ss(1.70, 1.80, X0[:, 1]) - .045 * ss(.4, 1.3, np.abs(az)); seg = Ls / (N - 1); X = np.zeros((K, N, 3)); X[:, 0] = X0; D = np.zeros((K, 3))
def fence(P, rad):
    """push points out of the skull, the scarf and the fur (measured as a funnel round the neck that widens downwards)"""
    s, _, c, _ = sd(P)[:4]; need = rad * .82; bad = s < need; d = nrm((P - c) * np.sign(s)[:, None]); P = P.copy(); P[bad] += (d * (need - s)[:, None])[bad]
    y = P[:, 1]; x, z = P[:, 0], P[:, 2] + .030; ro = np.hypot(x, z) + 1e-6; back = ss(.3, -.5, z / ro); fun = np.interp(y, [1.36, 1.42, 1.48, 1.535, 1.585, 1.62, 1.66], [.215, .205, .185, .160, .118, .098, .0]) * (1 + .12 * back) + rad * .7; b = (ro < fun) & (y < 1.645); q = np.clip(np.abs(x), 0, fun * np.interp(y, [1.40, 1.50, 1.60], [.42, .56, .80])); rear = z < .02; P[b & ~rear, 0] = (x * fun / ro)[b & ~rear]; P[b & ~rear, 2] = (z * fun / ro - .030)[b & ~rear]; m = b & rear; P[m, 0] = (np.sign(x) * q)[m]; P[m, 2] = (-np.sqrt(fun ** 2 - q ** 2) - .030)[m]; return P      # (behind him the fur pushes a loc BACK, not sideways: the hair stays as wide as his head)
for i in range(1, N):
    P = X[:, i - 1]; s, _, c, nn = sd(P)[:4]; n = nrm((P - c) * np.sign(s)[:, None]) if i > 1 else nrm(P - C0); t = (i - 1) / (N - 2)
    past = ss(-.030, -.105, P[:, 2]); aim = np.stack([np.sign(az) * np.minimum(np.abs(az), 1.35) * .072 - P[:, 0] * .35, 0 * az, 0 * az], 1); comb = nrm(np.array([0, -.16, -1.]) * [1, 1, 1] + aim * [3.2, 0, 0] * 1.0); down = np.array([0, -1., 0]); d = nrm(comb * (1 - past)[:, None] + down * (past * 1.15 + .10)[:, None]); near = np.clip(1 - (s - r) / .03, 0, 1) if i > 1 else np.ones(K)
    d = d - n * ((d * n).sum(1) * near)[:, None]; d = nrm(nrm(d) + D * .55 + (n * .5 if i == 1 else 0)); D = d; X[:, i] = fence(P + d * seg[:, None], r)
own = np.repeat(np.arange(K), N); fr_ = np.tile(np.arange(N) > 0, K)
for it in range(70):
    A = X.reshape(-1, 3).copy(); rr = np.repeat(r, N)
    pr = cKDTree(A).query_pairs(.030, output_type='ndarray'); pr = pr[own[pr[:, 0]] != own[pr[:, 1]]]; d = A[pr[:, 0]] - A[pr[:, 1]]; l = np.linalg.norm(d, axis=1) + 1e-9; m = (rr[pr[:, 0]] + rr[pr[:, 1]]) * .80 - l; on = m > 0; q = d / l[:, None] * (np.maximum(m, 0) * .32)[:, None]; np.add.at(A, pr[on, 0], (q * fr_[pr[:, 0]][:, None])[on]); np.add.at(A, pr[on, 1], (-q * fr_[pr[:, 1]][:, None])[on]); A[fr_] = fence(A, rr)[fr_]; X = A.reshape(K, N, 3)
    X[:, 1:-1] += .16 * ((X[:, :-2] + X[:, 2:]) / 2 - X[:, 1:-1])
    for i in range(1, N): e = X[:, i] - X[:, i - 1]; X[:, i] = X[:, i - 1] + nrm(e) * seg[:, None]
locs = Item(); SIDES = 5
for i in range(K):
    t = np.linspace(0, 1, N); T = nrm(np.gradient(X[i], axis=0)); u_ = nrm(np.cross(T[0], [.2, 1., .3])); sp = rng.random() * 6.28; P, nn, ao, sw = [], [], [], []
    for k in range(N):
        u_ = nrm(u_ - T[k] * (u_ @ T[k])); w_ = np.cross(T[k], u_); rad = r[i] * (.55 if k == 0 else 1.10 if k % 2 else .92) * (1 - .30 * t[k] ** 2)
        for j in range(SIDES): a = j / SIDES * 2 * np.pi + sp + k * .35; q = u_ * np.cos(a) + w_ * np.sin(a); P.append(X[i, k] + q * rad); nn.append(q); ao.append((.55 + .45 * ss(0, .4, t[k])) * (.80 + .20 * (k % 2)))
    P.append(X[i, -1] + T[-1] * r[i] * 1.5); nn.append(T[-1]); ao.append(1.); P = np.array(P); f = np.r_[grid(N, SIDES, True), [((N - 1) * SIDES + j, (N - 1) * SIDES + (j + 1) % SIDES, N * SIDES) for j in range(SIDES)]]; fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); f = f if (fn * np.array(nn)[f[:, 0]]).sum() > 0 else f[:, ::-1]
    tt = np.r_[np.repeat(t, SIDES), 1]; k = ss(1.63, 1.47, P[:, 1]); w = np.zeros((len(P), len(NAMES))); w[:, B['neck_01']] = .42 * k; w[:, B['spine_03']] = .40 * k; w[:, B['Head']] = 1 - .82 * k                                  # (the ends rest on his collar: they don't swing with every turn of the head)
    locs.add(P, f, w, zone=9, n=np.array(nn), ao=ao, sway=tt ** 2 * ss(1.66, 1.50, P[:, 1]) * .55, amount=1.)
OUT['locs'] = locs; COVER['locs'] = R == 13                                                                     # (the body's own short hair)
print('locs', K, 'lowest', X[:, -1, 1].min().round(3), 'skull gap mm', round(float((sd(X[:, 2:].reshape(-1, 3))[0] - np.repeat(r, N - 2)).min() * 1e3), 1))
# ================= the earring (his left ear) =================
ring = Item(); ear = V[(R == 0) & (np.abs(V[:, 1] - 1.668) < .012) & (V[:, 2] < .0) & (V[:, 0] > 0)]; e = ear[ear[:, 0].argmax()]
a = np.linspace(0, 2 * np.pi, 10, endpoint=False); q = np.linspace(0, 2 * np.pi, 4, endpoint=False); c = e + [-.001, -.009, 0]
v = np.array([c + np.array([0, np.cos(x), np.sin(x)]) * (.0085 + .0018 * np.cos(y)) + np.array([1, 0, 0]) * .0022 * np.sin(y) for x in a for y in q]); f = np.array([x for i in range(10) for j in range(4) for x in ((i * 4 + j, (i + 1) % 10 * 4 + j, i * 4 + (j + 1) % 4), ((i + 1) % 10 * 4 + j, (i + 1) % 10 * 4 + (j + 1) % 4, i * 4 + (j + 1) % 4))]); m = trimesh.Trimesh(v, f, process=False); ring.add(v, f if m.volume > 0 else f[:, ::-1], fixed(len(v), Head=1.)); OUT['ring'] = ring; COVER['ring'] = np.zeros(len(V), bool)

# ---------- write ----------
blob = b''; gl = G.GLTF2(); gl.asset = G.Asset(version='2.0', generator='VANTA ZONE tools/cloth/runner_kit.py'); gl.scene = 0; gl.scenes = [G.Scene(nodes=[])]
def acc(a, target, typ, comp, mm=False, norm=None):
    global blob
    b = a.tobytes(); gl.bufferViews.append(G.BufferView(buffer=0, byteOffset=len(blob), byteLength=len(b), target=target)); blob += b + b'\0' * (-len(b) % 4); gl.accessors.append(G.Accessor(bufferView=len(gl.bufferViews) - 1, componentType=comp, normalized=norm, count=a.size if typ == 'SCALAR' else len(a), type=typ, min=a.min(0).tolist() if mm else None, max=a.max(0).tolist() if mm else None)); return len(gl.accessors) - 1
total = 0
for name, it in OUT.items():
    a = it.arrays(); a['f'] = np.vstack([q if k == 0 and name == 'coat' else q[:, ::-1] for k, q in enumerate(it.p['f'])])   # (the game's front is the other way round from the maths' order; the suit's own faces are that way already)
    j = np.argsort(-a['w'], 1)[:, :4]; w = np.take_along_axis(a['w'], j, 1); w /= w.sum(1, keepdims=True); q = (w * 255).round().astype(int); q[:, 0] += 255 - q.sum(1); f = a['f']; assert len(a['v']) < 65536 and np.isfinite(a['v']).all() and np.isfinite(a['n']).all(), name
    A = G.Attributes(POSITION=acc(a['v'].astype(np.float32), 34962, 'VEC3', 5126, True), NORMAL=acc(a['n'].astype(np.float32), 34962, 'VEC3', 5126), TEXCOORD_0=acc(a['u'].astype(np.float32), 34962, 'VEC2', 5126), JOINTS_0=acc(j.astype(np.uint8), 34962, 'VEC4', 5121), WEIGHTS_0=acc(q.astype(np.uint8), 34962, 'VEC4', 5121, False, True), COLOR_0=acc((a['c'] * 255).round().clip(0, 255).astype(np.uint8), 34962, 'VEC4', 5121, False, True))
    full = base64.b64encode(f.astype(np.uint16).tobytes()).decode(); gl.meshes.append(G.Mesh(name='r_' + name, primitives=[G.Primitive(attributes=A, indices=acc(f.astype(np.uint16).ravel(), 34963, 'SCALAR', 5123))])); gl.nodes.append(G.Node(name='r_' + name, mesh=len(gl.meshes) - 1, extras={'lo': full, 'cover': base64.b64encode(np.packbits(COVER[name], bitorder='little').tobytes()).decode()})); gl.scenes[0].nodes.append(len(gl.nodes) - 1); total += len(f); print('%-8s %5d triangles %5d points' % (name, len(f), len(a['v'])))
gl.buffers = [G.Buffer(byteLength=len(blob))]; gl.set_binary_blob(blob); gl.save(PUB + 'runner_kit.glb'); print('total', total, '| %d KB' % (os.path.getsize(PUB + 'runner_kit.glb') // 1024))
