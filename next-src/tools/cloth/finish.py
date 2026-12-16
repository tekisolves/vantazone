"""CLOTHES, step 3: from draped cloth to a light game asset (0.42): public/wardrobe.glb + cloth_paint.webp + cloth_normal.webp.
  1. the big mesh is simplified (quadric edge collapse); what is lost goes into a NORMAL MAP, like every game garment
  2. hems get thickness and an inside, so you never look into a paper-thin tube
  3. SKIN WEIGHTS copied from the body with weight inpainting (Abdrashitov et al., Epic Games, SIGGRAPH Asia 2023): copied only
     where the match is certain, and spread smoothly over the cloth everywhere else. This is what stops twisting
  4. un-posed back to the body's rest pose
  5. PAINTED like the gun (tools/gun/paint.py): light from above, darker valleys, brighter fold tops, seams and stitches
  6. body skin that is covered is listed, so the game can leave it out: nothing can poke through, and it's less to draw"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../gun'))
import numpy as np, igl, cv2, pymeshlab, xatlas, trimesh, base64, scipy.sparse as sp, pygltflib as G
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
from skimage.measure import marching_cubes
from trimesh.ray.ray_pyembree import RayMeshIntersector
import drape as D, paint as GP
W = D.W; H = D.H; B = D.B; N = 2048; OUT = 2048; ss = D.ss; PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/')
ZONE = dict(base=0, second=1, third=2, hair=9, scalp=10)                   # every item has up to three colours of its own (plus `trim`, painted in the picture)

def simplify(V, F, target, edge=True):
    ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(V, F)); ms.meshing_decimation_quadric_edge_collapse(targetfacenum=target, preserveboundary=edge, boundaryweight=2. if edge else .6, preservenormal=True, preservetopology=edge, qualitythr=.4, planarquadric=True); ms.meshing_remove_unreferenced_vertices(); m = ms.current_mesh(); return m.vertex_matrix(), m.face_matrix()
def relax(V, F, it=3, lam=.5):
    """take the mesh grain out of the cloth, keep the folds (Taubin)"""
    L = igl.adjacency_matrix(F).astype(float); d = np.asarray(L.sum(1)).ravel(); b = np.unique(igl.boundary_facets(F)[0] if isinstance(igl.boundary_facets(F), tuple) else igl.boundary_facets(F)); X = V.copy()
    for k in range(it):
        for s in (lam, -lam * 1.04): Y = X + s * ((L @ X) / d[:, None] - X); Y[b] = X[b]; X = Y
    return X
def outward(V, F):
    n = igl.per_vertex_normals(V, F); s = D.sample(SD, V + n * .01) - D.sample(SD, V - n * .01); return F if s.mean() > 0 else F[:, ::-1]
def loops(F, least=9):
    e = {}; E = np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]; s = set(map(tuple, E)); nx = {a: b for a, b in s if (b, a) not in s}; out = []
    while nx:
        a, b = nx.popitem(); l = [a, b]
        while l[-1] in nx: l.append(nx.pop(l[-1]))
        out.append(np.array(l[:-1] if l[0] == l[-1] else l))
    return [l for l in out if len(l) >= least]
def hems(V, F, thick=.011, deep=.035):
    """roll every open edge inward: 11 mm of thickness (0.44: was 5; plump edges are what makes stylised clothes look padded), then 3.5 cm of inside"""
    n = igl.per_vertex_normals(V, F); V, F = [V], [F]; base = V[0]; o = len(base)
    for l in loops(F[0]):
        P = base[l]; c = P.mean(0); t = np.roll(P, -1, 0) - np.roll(P, 1, 0); inn = np.cross(t, n[l]); inn /= np.linalg.norm(inn, axis=1)[:, None]; nb = base[np.unique(F[0][np.isin(F[0], l).any(1)])].mean(0); inn *= np.sign((inn @ (nb - c)).sum() or 1)
        r0 = P - n[l] * thick * .45 - inn * thick * .42; r1 = P - n[l] * thick + inn * .001; r2 = P - n[l] * (thick + .004) + inn * deep; k = len(l); V += [r0, r1, r2]; a, m_, b, d = l, o + np.arange(k), o + k + np.arange(k), o + 2 * k + np.arange(k)      # (r0 = the roll itself, pushed out past the edge)
        for x, y in ((a, m_), (m_, b), (b, d)): x2, y2 = np.roll(x, -1), np.roll(y, -1); F[0] = np.r_[F[0], np.stack([x2, x, y], 1), np.stack([x2, y, y2], 1)]
        o += 3 * k
    return np.vstack(V), F[0]

def lining(V, F, thick):
    """an open garment shows its inside: a second layer `thick` further in, in its own colour, closed along every edge"""
    n = igl.per_vertex_normals(V, F); o = len(V); ls = loops(F); R = np.concatenate(ls); out = []
    for l in ls:                                                        # which way is 'off the edge' at every point of it
        t = np.roll(V[l], -1, 0) - np.roll(V[l], 1, 0); w = np.cross(t, n[l]); w /= np.linalg.norm(w, axis=1)[:, None] + 1e-9; nb = np.array([V[np.unique(F[(F == q).any(1)])].mean(0) for q in l]); w *= -np.sign(((nb - V[l]) * w).sum() or 1); out.append(w)
    V2 = [V, V[R] - n[R] * thick * .5 + np.concatenate(out) * thick * .5, V - n * thick]; F2 = [F]; k = o
    for l in ls: a = l; b = k + np.arange(len(l)); c = o + len(R) + l; a2, b2, c2 = np.roll(a, -1), np.roll(b, -1), np.roll(c, -1); F2 += [np.stack([a2, a, b], 1), np.stack([a2, b, b2], 1), np.stack([b2, b, c], 1), np.stack([b2, c, c2], 1)]; k += len(l)
    return np.vstack(V2), np.vstack(F2 + [F[:, ::-1] + o + len(R)])

def weights(V, F, allowed, dist, ang=40):
    """weight inpainting. allowed: bones this garment may follow"""
    A = np.zeros((len(D.BODY), len(D.NAMES))); np.add.at(A, (np.arange(len(D.BODY))[:, None], H['J']), H['W']); ok = np.isin(np.arange(len(D.NAMES)), [B[a] for a in allowed]); bf = D.BF[(A[:, ok].sum(1) > .6)[D.BF].all(1)]
    A = A * ok; A /= A.sum(1, keepdims=True) + 1e-9; bn = igl.per_vertex_normals(D.BODY, D.BF); d2, fi, c = igl.point_mesh_squared_distance(V, D.BODY, bf.astype(np.int64)); tri = D.BODY[bf[fi]]; bc = igl.barycentric_coordinates(c, tri[:, 0].copy(), tri[:, 1].copy(), tri[:, 2].copy()).clip(0, 1); bc /= bc.sum(1, keepdims=True)
    w = np.einsum('vk,vkb->vb', bc, A[bf[fi]]); n = np.einsum('vk,vki->vi', bc, bn[bf[fi]]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; nn = igl.per_vertex_normals(V, F); known = (d2 < dist ** 2) & (np.abs((n * nn).sum(1)) > np.cos(np.radians(ang)))
    L = -igl.cotmatrix(V, F); M = igl.massmatrix(V, F, igl.MASSMATRIX_TYPE_VORONOI); Q = (L + L @ sp.diags(1 / np.maximum(M.diagonal(), 1e-9)) @ L * 2e-3).tocsc(); u = ~known
    if u.any(): w[u] = splu(Q[u][:, u] + sp.eye(u.sum()) * 1e-9).solve(-(Q[u][:, known] @ w[known]))
    w = np.clip(w, 0, 1); Ad = igl.adjacency_matrix(F).astype(float); dg = np.asarray(Ad.sum(1)).ravel()
    for _ in range(10): w = .5 * w + .5 * (Ad @ w) / dg[:, None]                        # a little more even: soft, rounded bends
    print('   weights: %.0f%% copied, rest inpainted' % (known.mean() * 100)); return w / w.sum(1, keepdims=True)
def top4(w): j = np.argsort(-w, 1)[:, :4]; x = np.take_along_axis(w, j, 1); return j, x / x.sum(1, keepdims=True)
def unpose(X, w, n): T = np.einsum('vb,bij->vij', w, D.POSE); Ti = np.linalg.inv(T); return np.einsum('vij,vj->vi', Ti, np.c_[X, np.ones(len(X))])[:, :3], np.einsum('vij,vj->vi', Ti[:, :3, :3], n)

# ---------- hard pieces: shoes, hood, mask: sculpted as distance fields round the body ----------
def field(lo, hi, c, fn, V, F, over=()):
    """a shape as a distance field: fn gets d = how far it is to the body, or to the CLOTH he already wears there (`over`), so a strap lies on the cloth instead of floating above it"""
    ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); sh = P.shape[:3]; sd_ = lambda V, F: np.asarray(igl.signed_distance(P.reshape(-1, 3), V.astype(float), F.astype(np.int64), igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]).reshape(sh)
    d = sd_(V, F)
    for n_ in over: d = np.minimum(d, sd_(*ITEMS[n_]['hi']))
    f = fn(d, P[..., 0], P[..., 1], P[..., 2], c)
    v, t, _, _ = marching_cubes(np.pad(f, 1, constant_values=1).astype(np.float32), 0, spacing=(c,) * 3); v = v - c + lo; return (v, t) if trimesh.Trimesh(v, t, process=False).volume > 0 else (v, t[:, ::-1])
def hollow(v, f, out):
    """bands: drop the side that lies against him (nobody ever sees it): out(v) > 0 = keep"""
    k = (out(v)[f] > 0).any(1); f = f[k]; u, inv = np.unique(f, return_inverse=True); return v[u], inv.reshape(-1, 3)
smax = lambda a, b, k: np.maximum(a, b) + np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
smin = lambda a, b, k: -smax(-a, -b, k)
V0, F0 = H['V'], D.BF
def both(parts): flip = lambda v, f: (v * [-1, 1, 1], f[:, ::-1]); return parts + [(*flip(v, f), z, flip(*h)) for v, f, z, h in parts]      # left and right
def shoes():
    """THE RUNNERS (0.44): our own shoe, made to be noticed. A padded knitted upper with a thick collar, carved panels laid on top (heel
    cup, toe guard, a slash across the side cut at the game's 12 degrees), an ankle strap, and a tall sculpted sole with a line of
    Signal light running through it. Every part really stands off the one below, so it catches the light.
    colours: base = knit, second = sole + strap, third = the carved panels; trim (painted) = the light line."""
    lo, hi = (.015, -.034, -.215), (.245, .215, .175); cx, cf = .118, .012                       # (the middle of the foot, left to right)
    def skin(d, y, c): return gaussian_filter(d, .010 / c) - (.0105 + .0050 * ss(.08, .14, y))   # the padded upper
    def knit(d, x, y, z, c):
        u = skin(d, y, c); toe = np.sqrt(((x - cx) / .056) ** 2 + ((y - .020) / .050) ** 2 + ((z - .068) / .074) ** 2) * .05 - .05; u = smin(u, toe, .035); top_ = .158 + .12 * (-.085 - z).clip(-.05, .035)
        roll = np.hypot(u - .0015, y - top_ + .012) - .0125                                        # the collar: a fat padded ring
        tongue = np.sqrt(((x - cx) / .031) ** 4 + ((y - .158) / .034) ** 4 + ((z + .022 + .30 * (y - .15)) / .0105) ** 2) * .0105 - .0105
        return smin(smin(np.maximum(smax(u, -(y + .004), .004), y - top_), roll, .008), np.maximum(tongue, -u - .012), .008)
    def panels(d, x, y, z, c):
        g = np.minimum(skin(d, y, c), np.sqrt(((x - cx) / .056) ** 2 + ((y - .020) / .050) ** 2 + ((z - .068) / .074) ** 2) * .05 - .05); sl = np.tan(np.radians(12 + 20)); side = np.abs(x - cx) * 1.0
        heel = np.maximum(z + .078 + .30 * (y - .05), y - .118 + .5 * (z + .12).clip(-1, .02)); guard = np.maximum(.088 - z + .9 * np.maximum(y - .030, 0), y - .050); wing = np.maximum(np.abs((y - .058) - sl * (z + .012)) - .0125 - .010 * ss(.05, -.06, z), np.maximum(.020 - side, np.abs(z + .005) - .075)); wing2 = np.maximum(np.abs((y - .058) - sl * (z - .032)) - .0052, np.maximum(.020 - side, np.abs(z - .01) - .060))
        m = gaussian_filter(np.minimum(np.minimum(heel, guard), np.minimum(wing, wing2)), 1.2); return smax(smax(g - .0070, m, .004), .026 - y, .003)
    def strap(d, x, y, z, c): g = skin(d, y, c); q = y - .126 - .42 * (z + .05); return np.maximum(smax(g - .0085, np.abs(q) - .0125, .005), z - .060)
    def plan(d, y, c): return gaussian_filter(np.where(y < .035, d, 1).min(1), .011 / c)[:, None, :]
    def sole(d, x, y, z, c):                                              # tall at the heel, rocker toe, two long carved waves along the side
        h = .030 + .014 * ss(-.03, -.12, z) + .010 * ss(.09, .14, z); foot = np.broadcast_to(plan(d, y, c), d.shape) - .0165 - .006 * ss(-.08, -.15, z) * ss(.045, .0, y); toe = np.hypot((x - cx) / .058, (z - .069) / .080) * .055 - .055; f = smin(foot, toe, .03)
        f = f + .0042 * np.exp(-((y - .012 - .006 * np.sin(z * 30)) / .0042) ** 2) + .0030 * np.exp(-((y - .030 - .004 * np.sin(z * 24 + 1)) / .0030) ** 2) * ss(.02, -.03, z); bot = -.0135 + .012 * ss(.085, .150, z); return smax(smax(f, y - h, .007), bot - y, .004)
    def tread(d, x, y, z, c): foot = np.broadcast_to(plan(d, y, c), d.shape) - .0145; toe = np.hypot((x - cx) / .056, (z - .068) / .078) * .054 - .054; bot = -.0215 + .016 * ss(.085, .150, z); return smax(smax(smin(foot, toe, .03) + .0022 * (np.sin(z * 190) > .2), y - bot - .011, .003), bot - y, .003)
    out = []
    for fn, tg, z in ((knit, 900, 'base'), (panels, 900, 'third'), (strap, 190, 'second'), (sole, 760, 'second'), (tread, 150, 'third')): h = field(lo, hi, .0031, fn, V0, F0); out.append((*simplify(*h, tg), z, h))
    return both(out)
def gloves():
    """dark gloves that come well up the forearm, the cloth pushed down into three or four fat soft rolls (measured with the arm straight out)"""
    w = D.JP[B['hand_l']]; x1 = w[0] + .004; x0 = x1 - .172; lo, hi = np.array([x0 - .03, w[1] - .12, w[2] - .12]), np.array([x1 + .03, w[1] + .12, w[2] + .12]); an = lambda y, z: np.arctan2(z - w[2], y - w[1])
    def off(x, y, z): s = (x1 - x) / (x1 - x0); ph = s * 4.1 + .16 * np.sin(an(y, z) + .6) + .07 * np.sin(2 * an(y, z) + 2); fold = np.abs(np.sin(np.pi * ph)) ** .62; return .0085 + .0125 * fold * ss(-.02, .10, s) * (1 - .25 * s) + .0085 * ss(.80, .97, s)
    return both([band(lo, hi, .0034, (), .007, off, lambda x, y, z: np.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + .006 * np.sin(an(y, z) * 2), 620, Vb=V0)])
def hood():
    c = .0052; lo, hi = (-.17, 1.44, -.22), (.17, 1.90, .16); skull = D.H['F'][(H['R'][H['F']] < 13).all(1)]
    def hd(d, x, y, z, c): g = gaussian_filter(d, .016 / c); g = g - (.017 + .010 * ss(1.72, 1.82, y) + .012 * ss(0, -.1, z)); face = np.sqrt((x / .066) ** 2 + ((y - 1.685) / .098) ** 2) - 1; g = np.maximum(g, np.where(z > -.02, -face * .06, -1)); inner = gaussian_filter(d, .016 / c) - .009; return np.maximum(np.maximum(g, -inner), np.maximum(1.50 + .25 * np.abs(x) - y, y - 1.89))
    def mk(d, x, y, z, c): g = gaussian_filter(d, .015 / c) - .008; ridge = .004 * np.exp(-(x / .012) ** 2) * ss(1.60, 1.66, y); g = g - ridge; slit = np.maximum(np.abs(y - 1.6985 + .10 * np.abs(x) - .004) - .0085, np.abs(x) - .062); g = smax(g, -slit, .003) ; inner = gaussian_filter(d, .015 / c) + .001; return np.maximum(np.maximum(g, -inner), np.maximum(.012 - z, np.maximum(1.585 - y, y - 1.80)))
    def vs(d, x, y, z, c): g = gaussian_filter(d, .015 / c) - .0045; return np.maximum(np.maximum(g, -(g + .006)), np.maximum(np.maximum(np.abs(y - 1.6985 + .10 * np.abs(x) - .004) - .0135, np.abs(x) - .068), .0 - z))
    out = []
    for fn, tg, z in ((hd, 1000, 'base'), (mk, 560, 'second'), (vs, 140, 'third')): h = field(lo, hi, c, fn, V0, skull); out.append((*simplify(*h, tg), z, h))
    return out

# ---------- bands, straps, pouches: everything that is wrapped round or buckled on ----------
frac = lambda p: p - np.floor(p); blur_ = lambda d, r, c: gaussian_filter(d, r / c)
def band(lo, hi, c, over, smooth, off, inside, tris, zone='base', sm=.004, Vb=None):
    """a band: off(x, y, z) = how far it stands off what is under it, inside(x, y, z) < 0 = where it runs"""
    keep = {}
    def fn(d, x, y, z, c): g = blur_(d, smooth, c); keep['g'] = g; o_ = off(x, y, z); return smax(np.maximum(np.minimum(g - o_, blur_(d, .004, c) - o_ * .62), -(g + .008)), inside(x, y, z), sm)      # (pulled tight over the folds, but never under one)
    v, f = field(lo, hi, c, fn, V1 if Vb is None else Vb, F0, over); g = keep['g']; at = lambda v: map_coordinates(g, ((v - lo) / c).T, order=1, mode='nearest') + .003; lv, lf = simplify(v, f, int(tris * 1.25)); return (*hollow(lv, lf, at), zone, hollow(v, f, at))
def box(c0, half, r, turn=0.):
    """a padded pouch or a buckle: a rounded box (turn = which way it faces, degrees)"""
    a = np.radians(turn); R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); half = np.array(half); return lambda x, y, z: (lambda q: np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r)(np.abs((np.stack([x - c0[0], y - c0[1], z - c0[2]], -1)) @ R) - (half - r))
def solid(fn, lo, hi, tris, zone='base', c=.0034):
    h = field(np.array(lo), np.array(hi), c, lambda d, x, y, z, c: fn(x, y, z), V1, F0[:8]); return (*simplify(*h, tris), zone, h)
def pouch(c0, half, turn, tris=230, cz='base', fz='second'):
    """body + flap + little tab, each with its own thickness"""
    a = np.radians(turn); n = np.array([np.sin(a), 0, np.cos(a)]); lo, hi = np.array(c0) - .075, np.array(c0) + .075; h = np.array(half); c0 = np.array(c0)
    return [solid(box(c0, h, .009, -turn), lo, hi, tris, cz), solid(box(c0 + [0, h[1] * .52, 0] + n * .005, [h[0] + .004, h[1] * .52, h[2] + .003], .008, -turn), lo, hi, tris * 2 // 3, fz), solid(box(c0 + n * (h[2] + .006) + [0, h[1] * .02, 0], [.007, .014, .006], .003, -turn), lo, hi, 60, 'third')]
def surf(name, x, y, z0=.30, step=.002, dirn=(0, 0, -1.)):
    """where does a line from outside first meet the cloth? (to put a pouch exactly on it)"""
    P = np.array([x, y, z0]) + np.outer(np.arange(0, .34, step), dirn); d = sum_sd(name, P); k = np.nonzero(d < .001)[0]; return P[k[0] if len(k) else -1]
def sum_sd(names, P): return np.min([np.asarray(igl.signed_distance(P.astype(float), *(ITEMS[n]['hi'][0].astype(float), ITEMS[n]['hi'][1].astype(np.int64)), igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]) for n in names], axis=0)
CALF = lambda y: (np.interp(y, *zip(*[(yy, np.mean(V0[(V0[:, 0] > 0) & (np.abs(V0[:, 1] - yy) < .03) & (np.abs(V0[:, 0]) < .3)][:, 0])) for yy in (.12, .2, .28, .36, .48)])), np.interp(y, *zip(*[(yy, np.mean(V0[(V0[:, 0] > 0) & (np.abs(V0[:, 1] - yy) < .03) & (np.abs(V0[:, 0]) < .3)][:, 2])) for yy in (.12, .2, .28, .36, .48)])))
def round_leg(x, y, z): cx, cz = CALF(y); return np.arctan2(z - cz, x - cx) / 2 / np.pi
LL, LH = np.array([.02, .09, -.16]), np.array([.22, .34, .12])
def wraps():
    """bandage round the shin: every turn laps over the one below it"""
    return both([band(LL, LH, .0034, (), .006, lambda x, y, z: .0052 + .0062 * frac(y / .036 + round_leg(x, y, z)), lambda x, y, z: np.abs(y - .203 - .006 * np.sin(round_leg(x, y, z) * 6.28 + 1)) - .083, 560)])
def gaiters():
    """a stiff cover over boot and shin, with two buckled straps"""
    a = band(LL, LH, .0036, (), .010, lambda x, y, z: .011 + .004 * ss(.16, .10, y), lambda x, y, z: np.abs(y - .205 - .016 * ss(.02, .07, z)) - .090, 360)
    st = [band(LL, LH, .0034, (), .010, lambda x, y, z: .0175 + 0 * x, lambda x, y, z, q=q: np.abs(y - q) - .010, 130, 'second') for q in (.165, .245)]; return both([a] + st)
def wristwrap():
    """a wrap round the left forearm (measured with the arm straight out, as he is built)"""
    e, w = JR['lowerarm_l'][0], JR['hand_l']; x1 = w[0] - .012; x0 = x1 - .150; ang = lambda y, z: np.arctan2(z - w[2], y - w[1]) / 2 / np.pi
    return [band(np.array([x0 - .03, w[1] - .10, w[2] - .10]), np.array([x1 + .03, w[1] + .10, w[2] + .10]), .0032, (), .005, lambda x, y, z: .0045 + .0052 * frac(-x / .030 + ang(y, z)), lambda x, y, z: np.abs(x - (x0 + x1) / 2) - .075, 420, Vb=V0)]
def bracer():
    """a leather cuff on the gun arm with a small plate"""
    w = JR['hand_r']; x1 = w[0] + .016; lo, hi = np.array([x1 - .03, w[1] - .10, w[2] - .10]), np.array([x1 + .10, w[1] + .10, w[2] + .10]); m = x1 + .030; edge = lambda x: .0028 * ss(.018, .024, np.abs(x - m))
    return [band(lo, hi, .0034, (), .007, lambda x, y, z: .0075 + edge(x), lambda x, y, z: np.abs(x - m) - .030, 260, Vb=V0), band(lo, hi, .0034, (), .010, lambda x, y, z: .0135 + 0 * x, lambda x, y, z: np.maximum(np.maximum(np.abs(x - m) - .019, np.abs(z - w[2]) - .020), w[1] - y), 70, 'second', Vb=V0)]
def ribbon(p0, L, w, lean, seed, over):
    """one hanging end of the sash: follows the trousers down, with soft folds along it and a cut end. A closed strip, 5 mm thick"""
    n, m = 13, 7; rng = np.random.default_rng(seed); ph = rng.uniform(0, 6); G_ = np.zeros((n, m, 3)); zs = []
    for a in range(n):
        s = a / (n - 1); y = p0[1] - s * L; x = p0[0] + lean * s; q = surf(over, x, y); zs.append(q[2])
    zs = np.array(zs); zs = np.maximum.accumulate(zs[::-1])[::-1] * .35 + zs * .65; zs = np.convolve(np.pad(zs, 2, mode='edge'), np.ones(5) / 5, 'valid')
    for a in range(n):
        s = a / (n - 1); wd = w * (.42 + .58 * ss(0, .35, s)) * (1 + .12 * s)
        for b in range(m): u = b / (m - 1) * 2 - 1; G_[a, b] = [p0[0] + lean * s + u * wd / 2, p0[1] - s * (L + .022 * u * (1 if seed % 2 else -1)), max(zs[a] + .016, p0[2] * (1 - s * 3)) + .0055 * np.cos(u * 4.4 + ph) * ss(0, .2, s) + .004 * np.sin(s * 5 + ph)]
    A = G_.reshape(-1, 3); idx = lambda a, b: a * m + b; f = np.array([t for a in range(n - 1) for b in range(m - 1) for t in ((idx(a, b), idx(a + 1, b), idx(a + 1, b + 1)), (idx(a, b), idx(a + 1, b + 1), idx(a, b + 1)))]); nn = igl.per_vertex_normals(A, f); nn *= np.sign(nn[:, 2].mean()); f = f if igl.per_vertex_normals(A, f)[:, 2].mean() > 0 else f[:, ::-1]; o = len(A)
    ring = [idx(a, 0) for a in range(n)] + [idx(n - 1, b) for b in range(1, m)] + [idx(a, m - 1) for a in range(n - 2, -1, -1)] + [idx(0, b) for b in range(m - 2, 0, -1)]; r2 = ring[1:] + ring[:1]; side = np.array([t for a, b in zip(ring, r2) for t in ((a, a + o, b + o), (a, b + o, b))]); v = np.r_[A + nn * .0025, A - nn * .0025]; F_ = np.r_[f, f[:, ::-1] + o, side]
    if trimesh.Trimesh(v, F_, process=False).volume < 0: F_ = F_[:, ::-1]
    ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(v, F_)); ms.meshing_surface_subdivision_loop(iterations=2, threshold=pymeshlab.PureValue(.001)); q = ms.current_mesh(); h = (q.vertex_matrix(), q.face_matrix()); return v, F_, 'base', h
WL, WH = np.array([-.26, .90, -.24]), np.array([.26, 1.09, .20])
def sash():
    """the cloth belt: wound four times round the waist, knotted at the front, two ends hanging"""
    an = lambda x, z: np.arctan2(z + .03, x) / 2 / np.pi; over = ('trousers', 'tee')
    a = band(WL, WH, .0046, over, .016, lambda x, y, z: .0065 + .0085 * frac((y - .012 * np.sin(an(x, z) * 6.28 * 1 + .6)) / .027 + an(x, z)) ** .8, lambda x, y, z: np.abs(y - 1.000 - .006 * np.sin(an(x, z) * 6.28 + 2)) - .057, 980)
    p = surf(over, .052, .998); k = p + [0, 0, .016]; kn = solid(lambda x, y, z: smin(np.sqrt(((x - k[0]) / .030) ** 2 + ((y - k[1]) / .034) ** 2 + ((z - k[2]) / .019) ** 2) * .022 - .022, box(k + [0, 0, .004], [.015, .040, .017], .012)(x, y, z), .010) - .0022 * np.sin((x * .8 + y * .5) * 330), k - .07, k + .07, 240)
    q = k + [0, -.018, -.004]; return [a, kn, ribbon(q + [-.006, 0, 0], .33, .064, -.012, 1, ('trousers',)), ribbon(q + [.012, 0, -.003], .24, .056, .040, 2, ('trousers',))]
def thighstrap():
    """two straps round the left thigh and a pouch on the outside of it"""
    lo, hi = np.array([-.012, .56, -.20]), np.array([.27, .80, .18]); ys = (.735, .655); o = [band(lo, hi, .0044, ('trousers',), .016, lambda x, y, z: .0105 + 0 * x, lambda x, y, z, q=q: np.maximum(np.abs(y - q - .10 * (x - .12)) - .012, .022 - x), 200) for q in ys]
    p = surf(('trousers',), .34, .695, z0=-.015, dirn=(-1., 0, 0)); return o + pouch(p + [.016, 0, 0], [.036, .056, .020], 90)
def belt():
    over = ('trousers', 'jacket'); a = band(WL, WH, .0044, over, .014, lambda x, y, z: .0085 + .002 * ss(.015, .019, np.abs(y - 1.0)), lambda x, y, z: np.abs(y - 1.0) - .022, 420); p = surf(over, 0, 1.0); o = [a, solid(box(p + [0, 0, .011], [.034, .027, .010], .004), p - .06, p + .06, 110, 'third')]
    for x, t in ((.125, 34), (-.125, -34)): q = surf(over, x, .985); n = np.array([np.sin(np.radians(t)), 0, np.cos(np.radians(t))]); o += pouch(q + n * .018, [.036, .044, .020], t)
    return o
def harness():
    """straps over both shoulders, joined across the chest and back, with a chest pouch: worn over the jacket"""
    lo, hi = np.array([-.24, 1.00, -.24]), np.array([.24, 1.56, .22]); trunk = lambda x, y, z: (sample_(D.PTRUNK, x, y, z) - sample_(D.PARM, x, y, z)); over = ('jacket',); cx = lambda y: .088 + .020 * ss(1.15, 1.42, y)
    s1 = band(lo, hi, .0050, over, .013, lambda x, y, z: .0085 + 0 * x, lambda x, y, z: np.maximum(np.maximum(np.abs(np.abs(x) - cx(y)) - .019, 1.015 - y), -(y - 1.02)), 620)
    s2 = band(lo, hi, .0050, over, .013, lambda x, y, z: .0125 + 0 * x, lambda x, y, z: np.maximum(np.abs(y - 1.285) - .018, trunk(x, y, z) + .004), 330); p = surf(over, 0, 1.285); q = surf(over, .098, 1.345)
    return [s1, s2, solid(box(p + [0, 0, .010], [.024, .021, .008], .004), p - .05, p + .05, 90, 'third')] + pouch(q + [.002, 0, .015], [.030, .042, .017], 12)
sample_ = lambda D_, x, y, z: map_coordinates(D_, [(x - D.LO[0]) / D.CELL, (y - D.LO[1]) / D.CELL, (z - D.LO[2]) / D.CELL], order=1, mode='nearest')
def pads():
    """knee pads: a domed shell on the trousers, held by two thin straps"""
    ky = JR['calf_l'][1] + .012; kx = JR['calf_l'][0]; lo, hi = np.array([.005, ky - .12, -.20]), np.array([.28, ky + .12, .20]); p = surf(('trousers',), kx, ky); rr = lambda x, y: np.sqrt(((x - p[0]) / .058) ** 4 + ((y - ky) / .076) ** 4) ** .5
    a = band(lo, hi, .0042, ('trousers',), .016, lambda x, y, z: .012 + .016 * np.clip(1 - rr(x, y) ** 2, 0, 1) - .004 * np.exp(-((y - ky) / .008) ** 2), lambda x, y, z: np.maximum((rr(x, y) - 1) * .058, -.02 - z + p[2] - .07), 260)
    return both([a] + [band(lo, hi, .0046, ('trousers',), .016, lambda x, y, z: .0080 + 0 * x, lambda x, y, z, q=q: np.abs(y - q) - .009, 150, 'second') for q in (ky + .048, ky - .046)])

# ---------- 0.43: tactical gear and light armour ----------
def cargo():
    """cargo pockets: a padded patch lying on the outside of each thigh, with its flap"""
    lo, hi = np.array([.04, .48, -.18]), np.array([.28, .76, .16]); z0 = -.030; edge = lambda x, y, z, yc, hy, hz: np.maximum(np.maximum(np.abs(y - yc) - hy, np.abs(z - z0) - hz), .11 - x)
    return both([band(lo, hi, .0044, ('trousers',), .010, lambda x, y, z: .0095 - .004 * ss(.030, .052, np.abs(z - z0)), lambda x, y, z: edge(x, y, z, .600, .078, .054), 150), band(lo, hi, .0044, ('trousers',), .010, lambda x, y, z: .0135 + 0 * x, lambda x, y, z: edge(x, y, z, .664, .022, .058), 90)])
def slimbelt(over=('trousers', 'suit', 'tee'), yb=1.0, sm_=.012, up_=0.):
    """a flat duty belt with a low-profile buckle, a pouch pair on the left hip and one behind. over = what it is buckled round, yb = how high"""
    lo, hi = np.array([-.27, yb - .07, -.25]), np.array([.27, yb + .07, .20]); a = band(lo, hi, .0042, over, sm_, lambda x, y, z: .0110 + up_ + .0026 * ss(.017, .022, np.abs(y - yb)), lambda x, y, z: np.abs(y - yb) - .025, 380, sm=.008)
    p = surf(over, 0, yb) + [0, 0, up_ * 4.2]; o = [a, solid(box(p + [0, 0, .013], [.034, .028, .010], .005), p - .05, p + .05, 100, 'third')]
    for an, hw in ((62, .029), (100, .029), (150, .035)): n = np.array([np.sin(np.radians(an)), 0, np.cos(np.radians(an))]); q = around(over, n, yb - .015); o += pouch(q + n * .020, [hw, .039, .020], an, 150)
    return o
def around(over, n, y):
    """a point on the cloth at height y, in compass direction n from the middle of him"""
    P = np.array([0, y, -.03]) + n * np.linspace(.34, 0, 170)[:, None]; d = sum_sd(over, P); return P[np.nonzero(d < .001)[0][0]]
def gunshape(c, a):
    """a holster: follows a pistol, muzzle down: narrow at the bottom, the mouth open at an angle"""
    R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    def fn(x, y, z): q = np.stack([x - c[0], y - c[1], z - c[2]], -1) @ R; qx, qy, qz = q[..., 0], q[..., 1], q[..., 2]; w = .026 + .014 * ss(-.05, .05, qy); return np.maximum(np.maximum(np.abs(qx) - .015, np.abs(qz + .004) - w), np.maximum(-(qy + .082), qy - .062 - .45 * qz)) - .004
    return fn
def drop():
    """drop-leg holster on the gun side: hangs off the belt, two straps round the thigh"""
    lo, hi = np.array([-.28, .52, -.20]), np.array([.012, .98, .18]); p = surf(('trousers',), -.34, .70, z0=-.045, dirn=(1., 0, 0)); c = p + [-.020, 0, 0]
    o = [band(lo, hi, .0044, ('trousers',), .014, lambda x, y, z: .0080 + 0 * x, lambda x, y, z, q=q: np.maximum(np.abs(y - q) - .012, x + .018), 150) for q in (.742, .652)]
    o += [solid(box(p + [-.006, -.004, 0], [.006, .072, .046], .004), p - .1, p + .1, 80), solid(gunshape(c + [-.006, 0, 0], -.16), c - .12, c + .12, 240, 'second'), solid(box(c + [-.010, .048, -.004], [.019, .008, .030], .004), c - .09, c + .09, 70, 'third')]
    return o + [band(np.array([-.26, .74, -.12]), np.array([-.08, 1.02, .04]), .0044, ('trousers',), .012, lambda x, y, z: .0075 + 0 * x, lambda x, y, z: np.maximum(np.maximum(np.abs(z + .040) - .013, np.abs(y - .875) - .112), x + .10), 80)]
def hip():
    """hip holster: high on the belt, behind the gun hand"""
    an = np.radians(-112); n = np.array([np.sin(an), 0, np.cos(an)]); p = around(('trousers', 'suit', 'tee'), n, .955); c = p + n * .026
    return [solid(gunshape(c, -.10), c - .12, c + .12, 240), solid(box(p + n * .012 + [0, .040, 0], [.010, .020, .030], .004), p - .08, p + .08, 70, 'second')]
TLO, THI = np.array([-.26, .98, -.26]), np.array([.26, 1.60, .24]); trunk_ = lambda x, y, z: sample_(D.PTRUNK, x, y, z) - sample_(D.PARM, x, y, z)
def cuirass():
    """chest and back plates: hard panels standing off the suit, split down the middle and at the ribs so he can still bend"""
    groove = lambda d, w=.004: .0045 * np.exp(-(d / w) ** 2); ov = ('suit',)
    chest = lambda x, y, z: smax(smax(np.abs(y - 1.345 - .030 * ss(.02, .15, np.abs(x))) - .098, np.abs(x) - .170 + .25 * np.maximum(1.30 - y, 0), .02), trunk_(x, y, z) + .016, .01)
    off = lambda x, y, z: .016 + .012 * np.exp(-((y - 1.36) / .07) ** 2) * (z > 0) - groove(np.abs(x)) - groove(y - 1.285 - .10 * np.abs(x)) - groove(np.abs(x) - .085 - .5 * np.maximum(y - 1.36, 0), .0035)
    o = [band(TLO, THI, .0052, ov, .016, off, chest, 900)] + [band(TLO, THI, .0052, ov, .014, lambda x, y, z: .0115 - groove(np.abs(x)), lambda x, y, z, q=q, w=w: smax(np.maximum(np.abs(y - q) - .024, np.abs(x) - w), -z, .01), 130) for q, w in ((1.205, .115), (1.145, .105), (1.085, .098))]
    p = surf(ov, 0, 1.36); o.append(solid(lambda x, y, z: np.maximum(np.abs(np.hypot(x, y - 1.372) - .019) - .0045, np.abs(z - p[2] - .034) - .010), p - .06, p + .06, 130, 'third')); return o
SHJ = {s_: (D.POSE[B['upperarm_' + s_]] @ np.r_[D.JP[B['upperarm_' + s_]], 1])[:3] for s_ in 'lr'}
def pauldrons():
    """shoulder plates: two overlapping shells, rounded, cut low at the front so the gun comes up freely"""
    s = SHJ['l']; ad = np.array([np.cos(np.radians(48)), -np.sin(np.radians(48)), 0]); al = lambda x, y, z: (x - s[0]) * ad[0] + (y - s[1]) * ad[1]; ow = lambda x, y, z: (x - s[0]) * -ad[1] + (y - s[1]) * ad[0]
    def shell(c, rad, cut, th): return lambda x, y, z: smax(np.abs((np.sqrt(((x - c[0]) / rad[0]) ** 2 + ((y - c[1]) / rad[1]) ** 2 + ((z - c[2]) / rad[2]) ** 2) - 1) * min(rad)) - th, cut(x, y, z), .006)
    a = solid(shell(s + [.020, -.004, 0], (.086, .084, .092), lambda x, y, z: np.maximum(np.maximum(-ow(x, y, z) - .022, al(x, y, z) - .070), -al(x, y, z) - .060), .0052), s - .14, s + .14, 330, 'base', .0046)
    b = solid(shell(s + ad * .075 + [.006, 0, 0], (.072, .074, .076), lambda x, y, z: np.maximum(np.maximum(-ow(x, y, z) - .012, al(x, y, z) - .128), .058 - al(x, y, z)), .0045), s - .10 + ad * .06, s + .12 + ad * .08, 220, 'second', .0044); return both([a, b])
def helmet():
    """our own sealed helmet: a dark shell, a bone faceplate cut low over one slit, a sensor on one side only"""
    skull = D.H['F'][(H['R'][H['F']] < 13).all(1)]; lo, hi, c = (-.17, 1.50, -.22), (.17, 1.92, .18), .0050; g_ = lambda d, c: gaussian_filter(d, .015 / c); slit = lambda x, y: np.abs(y - 1.694 + .20 * np.abs(x)) - .0065; neck = lambda y, z: 1.560 + .35 * np.maximum(z, 0) - y
    def sh(d, x, y, z, c): g = g_(d, c); face = np.maximum(np.abs(x) - .064 - .10 * (y - 1.66), np.maximum(y - 1.765, .028 - z)); a = g - (.021 + .007 * ss(1.72, 1.84, y) - .0035 * np.exp(-((np.abs(x) - .052) / .004) ** 2) * (y > 1.75)); return np.maximum(np.maximum(smax(a, -face, .004), -(g - .009)), neck(y, z))
    def fp(d, x, y, z, c):
        g = g_(d, c); a = g - (.0185 + .010 * ss(1.64, 1.58, y) * ss(.05, 0, np.abs(x)) + .006 * np.exp(-(x / .010) ** 2) * ss(1.60, 1.68, y)) + .0035 * np.exp(-((np.abs(x) - .030 - .5 * np.maximum(1.66 - y, 0)) / .0028) ** 2) * (y < 1.675)
        a = smax(a, np.maximum(np.maximum(np.abs(x) - .068 - .10 * (y - 1.66), np.maximum(y - 1.770, .022 - z)), 1.572 - y), .004); return np.maximum(smax(a, -np.maximum(slit(x, y), np.abs(x) - .060), .002), -(g - .004))
    def ey(d, x, y, z, c): g = g_(d, c); return np.maximum(np.maximum(g - .0135, -(g - .006)), np.maximum(np.maximum(slit(x, y) - .006, np.abs(x) - .064), .02 - z))
    o = []
    for fn, tg, z in ((sh, 900, 'base'), (fp, 520, 'second'), (ey, 90, 'third')): h = field(lo if fn is sh else (-.11, 1.53, -.02), hi if fn is sh else (.11, 1.82, .19), c if fn is sh else .0034, fn, V0, skull); o.append((*simplify(*h, tg), z, h))
    for s_ in (1, -1): o.append(solid(lambda x, y, z, s_=s_: np.maximum(np.hypot(y - 1.688, z + .020) - .030, np.abs(x - s_ * .103) - .012), np.array([s_ * .103 - .04, 1.64, -.07]), np.array([s_ * .103 + .04, 1.74, .03]), 110))
    for rd, zc, hz, tg, zn in ((.0115, .035, .040, 100, 'base'), (.0080, .076, .003, 50, 'third')): o.append(solid(lambda x, y, z, rd=rd, zc=zc, hz=hz: np.maximum(np.hypot(x + .104, y - 1.722) - rd, np.abs(z - zc) - hz), np.array([-.13, 1.69, -.02]), np.array([-.08, 1.75, .09]), tg, zn))
    return o
def forearms():
    """forearm plates (both arms, measured straight out): a ridged outer shell over a cuff"""
    w = JR['hand_l']; x1 = w[0] - .006; x0 = x1 - .165; m = (x0 + x1) / 2; lo, hi = np.array([x0 - .03, w[1] - .11, w[2] - .11]), np.array([x1 + .03, w[1] + .11, w[2] + .11]); up = lambda y, z: (y - w[1]) * .75 - (z - w[2]) * .65
    a = band(lo, hi, .0040, (), .008, lambda x, y, z: .0155 + .006 * np.exp(-((up(y, z) - .045) / .02) ** 2) - .003 * np.exp(-((x - m + .03) / .003) ** 2), lambda x, y, z: smax(np.abs(x - m) - .078 + .3 * np.maximum(.02 - up(y, z), 0), -up(y, z) - .006, .008), 260, Vb=V0)
    return both([a] + [band(lo, hi, .0038, (), .008, lambda x, y, z: .0105 + 0 * x, lambda x, y, z, q=q: np.abs(x - q) - .011, 100, 'second', Vb=V0) for q in (x0 + .03, x1 - .025)])
def focus():
    """THE FOCUS (the magic hand, not switched on yet): a slim cuff with a ring set in it, worn on the left forearm"""
    w = JR['hand_l']; x1 = w[0] - .004; x0 = x1 - .110; m = (x0 + x1) / 2; lo, hi = np.array([x0 - .03, w[1] - .10, w[2] - .10]), np.array([x1 + .03, w[1] + .10, w[2] + .10])
    return [band(lo, hi, .0034, (), .007, lambda x, y, z: .0250 + .0030 * ss(.026, .032, np.abs(x - m)) - .0025 * np.exp(-((np.abs(x - m) - .020) / .0026) ** 2), lambda x, y, z: np.abs(x - m) - .036, 300, Vb=V0),
            band(lo, hi, .0030, (), .009, lambda x, y, z: .0305 + 0 * x, lambda x, y, z: np.maximum(np.abs(np.hypot(x - m, z - w[2]) - .0165) - .0038, w[1] - y), 130, 'third', Vb=V0)]
def greaves():
    """shin plates over the joggers, with a raised knee"""
    ky = JR['calf_l'][1] + .010; lo, hi = np.array([.005, .12, -.18]), np.array([.24, ky + .13, .20]); front = lambda y, z: CALF(np.minimum(y, .47))[1] - .004 - z; cx = lambda y: CALF(np.minimum(y, .47))[0]; tr = ('trousers',)
    a = band(lo, hi, .0044, tr, .012, lambda x, y, z: .0105 + .008 * np.exp(-((x - cx(y)) / .014) ** 2) - .003 * np.exp(-((y - .24 - .4 * np.abs(x - cx(y))) / .003) ** 2), lambda x, y, z: smax(np.maximum(np.abs(y - .285) - .118, front(y, z) + .012), np.abs(x - cx(y)) - .052, .010), 330)
    k = band(lo, hi, .0044, tr, .014, lambda x, y, z: .0125 + .010 * np.clip(1 - (((x - cx(y)) / .050) ** 2 + ((y - ky) / .062) ** 2), 0, 1) - .003 * np.exp(-((y - ky) / .004) ** 2), lambda x, y, z: np.maximum((np.sqrt(((x - cx(y)) / .052) ** 4 + ((y - ky) / .066) ** 4) ** .5 - 1) * .05, front(y, z) + .02), 200, 'second')
    return both([a, k] + [band(lo, hi, .0042, tr, .012, lambda x, y, z: .0070 + 0 * x, lambda x, y, z, q=q: np.abs(y - q) - .009, 100) for q in (.345, .215)])

# ---------- build every item ----------
SD = D.sdf(D.BODY, D.BF, 'body_sdf'); ITEMS = {}
LEGS = ['pelvis', 'spine_01', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r']; JR = {n: D.JP[B[n]] for n in D.NAMES}; V1 = D.BODY; TORSO = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r']
FAT = dict(suit=1.0, coat=1.45, trousers=1.25)
def garment(name, target, bones, dist, lined=0., thick=.005):
    g = np.load(W + f'g_{name}.npz'); F = outward(g['X'], g['F'].astype(np.int64)); X = relax(g['X'], F, 4); mid = relax(X, F, 14, .6); base = relax(X, F, 60, .6); pl = dict(suit=.0, coat=.0035, kama=.003, trousers=.0015).get(name, .003)
    X = base + (mid - base) * FAT.get(name, 1.35) + (X - mid) * .30; X = X + igl.per_vertex_normals(X, F) * pl                    # 0.44: the small wrinkles almost gone, the big folds deeper, the whole piece puffed up a few millimetres
    v, f = simplify(X, F, target); lv, lf = lining(v, f, lined) if lined else hems(v, f, thick); n = igl.per_vertex_normals(lv, lf, igl.PER_VERTEX_NORMALS_WEIGHTING_TYPE_ANGLE) if hasattr(igl, 'PER_VERTEX_NORMALS_WEIGHTING_TYPE_ANGLE') else igl.per_vertex_normals(lv, lf)
    k = len(v); wv = weights(v, f.astype(np.int64), bones, dist)
    if name == 'trousers':                                              # hips and seat: very even weights, so a lifted thigh rounds the cloth instead of creasing it
        Ad = igl.adjacency_matrix(f.astype(np.int64)).astype(float); dg = np.asarray(Ad.sum(1)).ravel(); h_ = ss(.62, .82, v[:, 1])[:, None]
        for _ in range(110): wv = wv * (1 - h_) + h_ * (.4 * wv + .6 * (Ad @ wv) / dg[:, None])
    else:                                                               # a sleeve follows the arm and only the arm; the shirt leaves the arm alone below the armpit
        t, _, A = D.on_arm(v); ar = np.array([B[b] for b in ('upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r')]); gap_ = D.sample(D.PARM, v) - D.sample(D.PTRUNK, v); tr_ = np.setdiff1d(np.arange(wv.shape[1]), ar)
        ka = np.where(A, ss(.06, .15, t), 0)[:, None]; kt = np.where(A, 0, ss(.0, .05, gap_))[:, None]; up = np.zeros_like(wv); up[np.arange(len(v)), np.where(v[:, 0] > 0, B['upperarm_l'], B['upperarm_r'])] = 1e-3; mid = np.zeros_like(wv); mid[:, B['spine_03']] = 1e-3
        wa = np.zeros_like(wv); wa[:, ar] = wv[:, ar]; wa += up; wa /= wa.sum(1, keepdims=True); wt = np.zeros_like(wv); wt[:, tr_] = wv[:, tr_]; wt += mid; wt /= wt.sum(1, keepdims=True); wv = wv * (1 - ka - kt) + wa * ka + wt * kt
        Ad = igl.adjacency_matrix(f.astype(np.int64)).astype(float); dg = np.asarray(Ad.sum(1)).ravel()
        for _ in range(8): wv = .4 * wv + .6 * (Ad @ wv) / dg[:, None]
    near = cKDTree(v).query(lv)[1]; w = wv[near]; gap = D.sample(SD, v); sway = (ss(.018, .060, gap) * (ss(.03, .12, np.abs(v[:, 1] - 1.0)) if name == 'tee' else 0 if name == 'suit' else 1))[near]      # (no swing where the sash or belt holds it)
    if name in ('tee', 'suit'):                                       # the hem of a top rides on the trousers: there it takes THEIR weights, so a lifted thigh pushes it along
        tr = ITEMS['trousers']; dq, q = cKDTree(tr['v']).query(v, k=6); iq = 1 / (dq + .004) ** 2; tw = (tr['w'][q] * iq[..., None]).sum(1) / iq.sum(1)[:, None]; m = ss(1.17, 1.045, v[:, 1])[:, None] * (~D.on_arm(v)[2])[:, None]; wv = wv * (1 - m) + tw * m; Ad = igl.adjacency_matrix(f.astype(np.int64)).astype(float); dg = np.asarray(Ad.sum(1)).ravel()
        for _ in range(3): wv = .5 * wv + .5 * (Ad @ wv) / dg[:, None]
        w = wv[near]
    b = np.concatenate([np.stack([v[l], np.r_[0, np.cumsum(np.linalg.norm(np.diff(v[l], axis=0), axis=1))][:, None].repeat(3, 1)], 1) for l in loops(f)]); ITEMS[name] = dict(v=lv, f=lf, n=n, w=w, sway=sway, zone=np.where(np.arange(len(lv)) >= k + (sum(map(len, loops(f))) if lined else 0), ZONE['second'] if lined else 0, 0), lined=bool(lined), open=np.clip(cKDTree(b[:, 0]).query(v)[0] / .06, 0, 1)[near], stitch=True, hi=(X, F), edge=b, inside=np.arange(len(lv)) >= k, posed=True, soft=True); print(name, len(F), '->', len(lf), 'triangles')
AB = np.zeros((len(V0), len(D.NAMES))); np.add.at(AB, (np.arange(len(V0))[:, None], H['J']), H['W'])
def near_w(P, w, v, k=8): d, q = cKDTree(P).query(v, k=k); i = 1 / (d + .004) ** 2; return (w[q] * i[..., None]).sum(1) / i.sum(1)[:, None]
def add(name, pieces, how, posed, rigid=()):
    """how(v, zone) -> skin weights. rigid: pieces that must not bend (a pouch, a buckle) get one weight for all their points"""
    for i, (v, f, z, h) in enumerate(pieces):
        f = np.asarray(f).astype(np.int64); w = how(v, z); w = np.repeat(w.mean(0)[None], len(v), 0) if i in rigid else w; ls = loops(f, 3); op = np.clip(cKDTree(v[np.concatenate(ls)]).query(v)[0] / .06, 0, 1) if ls and name in ('sash', 'belt', 'cuirass') else np.zeros(len(v))      # (only wide bands may hide what is under them)
        ITEMS[f'{name}.{i}'] = dict(v=v, f=f, n=igl.per_vertex_normals(v, f), w=w, sway=np.zeros(len(v)), zone=np.full(len(v), ZONE[z]), hi=(h[0], np.asarray(h[1]).astype(np.int64)), edge=None, inside=np.zeros(len(v), bool), posed=posed, soft=False, open=op, stitch=False, lined=False)
    print(name, [len(p[1]) for p in pieces])
def w_foot(v, z): sd = 'l' if v[:, 0].mean() > 0 else 'r'; w = np.zeros((len(v), len(D.NAMES))); t = ss(-.005, .060, v[:, 2]) * ss(.09, .04, v[:, 1]); c = ss(.085, .150, v[:, 1]) * .75; w[:, B['ball_' + sd]] = t; w[:, B['foot_' + sd]] = (1 - t) * (1 - c); w[:, B['calf_' + sd]] = (1 - t) * c; return w
def w_head(v, z): w = np.zeros((len(v), len(D.NAMES))); t = ss(1.60, 1.54, v[:, 1]) if z == 'base' else 0; w[:, B['Head']] = 1 - t; w[:, B['neck_01']] = t; return w
def leg_of(v, z): t = ITEMS['trousers']; k = np.sign(t['v'][:, 0]) == np.sign(v[:, 0].mean()); return near_w(t['v'][k], t['w'][k], v)      # (one leg's strap must not listen to the other leg)
of = lambda *names: lambda v, z: near_w(np.concatenate([ITEMS[n]['v'] for n in names]), np.concatenate([ITEMS[n]['w'] for n in names]), v)      # moves exactly like the cloth it lies on
skin_w = lambda v, z: near_w(V0, AB, v, 6)
def one(bone): w = np.zeros(len(D.NAMES)); w[B[bone]] = 1; return w
garment('trousers', 2300, LEGS, .055); 
# 0.44: each trouser leg listens to its OWN leg only. (A slim leg's inside is so close to the other one that one point followed the wrong leg: a black spike between a trooper's thighs)
i = ITEMS['trousers']; v = i['v']; k_ = ss(.775, .715, v[:, 1])
for sd, oth, s_ in (('l', 'r', 1), ('r', 'l', -1)):
    m_ = k_ * ss(-.004, .004, v[:, 0] * s_)
    for b_ in ('thigh_', 'calf_'): t_ = i['w'][:, B[b_ + oth]] * m_; i['w'][:, B[b_ + oth]] -= t_; i['w'][:, B[b_ + sd]] += t_
garment('suit', 2000, TORSO, .05, thick=.007); garment('tee', 1700, TORSO, .05)
garment('coat', 3000, [b for b in TORSO if not b.startswith('thigh')], .07, lined=.0155); garment('kama', 900, ['pelvis'], .2, lined=.0130)
garment('vest', 1200, ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r'], .07, lined=.0135)
i = ITEMS['vest']; t = ITEMS['tee']; k = ~(D.on_arm(t['v'])[2] & (D.arm_coord(t['v'])[0] > .10)); i['w'] = near_w(t['v'][k], t['w'][k], i['v'], 12); Ad = igl.adjacency_matrix(i['f'].astype(np.int64)).astype(float); dg = np.asarray(Ad.sum(1)).ravel()
_p = i['v']; _x = np.abs(_p[:, 0]); _k = ss(.045, .075, _x) * ss(.21, .15, _x) * ss(1.43, 1.48, _p[:, 1]); _o = np.stack([np.sign(_p[:, 0]) * .45, np.full(len(_p), .85), np.where(_p[:, 2] < -.04, -.45, .1)], 1); i['v'] = _p + _o * (.0075 * _k)[:, None]      # (0.43: a finger's room where the shirt's neckline runs under it, or its corner pokes out by the collar)
for _ in range(18): i['w'] = .4 * i['w'] + .6 * (Ad @ i['w']) / dg[:, None]                # a layer moves with the layer under it, or they would cut through each other
ar = [B[b] for b in ('clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r')]; c_ = ss(.17, .09, np.abs(i['v'][:, 0])) * ss(1.44, 1.36, i['v'][:, 1]); t_ = i['w'][:, ar].sum(1) * c_; i['w'][:, ar] *= (1 - c_)[:, None]; i['w'][:, B['spine_03']] += t_     # (the middle of the back moves as one piece, so the mark on it stays round)
for nm in ('coat', 'kama'):
    i = ITEMS[nm]; k_ = ss(1.10, 1.00, i['v'][:, 1])[:, None] * (~D.on_arm(i['v'])[2])[:, None]; i['w'] = i['w'] * (1 - k_) + one('pelvis')[None] * k_; i['sway'] = i['sway'] * 0      # (no simple swing: the coat has real physics)
add('shoes', shoes(), w_foot, False); add('helmet', helmet(), lambda v, z: np.repeat(one('Head')[None], len(v), 0), False)
add('gloves', gloves(), skin_w, False); add('wraps', wraps(), skin_w, False); add('wristwrap', wristwrap(), skin_w, False); add('bracer', bracer(), skin_w, False, (1,)); add('forearms', forearms(), skin_w, False); add('focus', focus(), skin_w, False)
TR_ = ~D.on_arm(ITEMS['suit']['v'])[2]
def stiff(v, z):
    """plates ride on the ribcage: raising an arm hardly bends them"""
    w = near_w(ITEMS['suit']['v'][TR_], ITEMS['suit']['w'][TR_], v, 10); a = [B[n] for n in ('clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'neck_01')]; s = w[:, a].sum(1) * .8; w[:, a] *= .2; w[:, B['spine_03']] += s; return w
def shoulder(v, z): sd = 'l' if v[:, 0].mean() > 0 else 'r'; return np.repeat((one('upperarm_' + sd) * (.62 if z == 'base' else .9) + one('clavicle_' + sd) * (.38 if z == 'base' else .1))[None], len(v), 0)
add('cuirass', cuirass(), stiff, True); add('pauldrons', pauldrons(), shoulder, True)
add('sash', sash(), of('trousers'), True, (1,)); add('belt', slimbelt(), of('trousers'), True, range(1, 99)); add('cinch', slimbelt(('coat', 'trousers', 'suit'), 1.035, .020, .006), lambda v, z: np.repeat(one('pelvis')[None], len(v), 0), True, range(1, 99)); add('hip', hip(), of('trousers'), True, range(0, 99)); add('drop', drop(), leg_of, True, (2, 3, 4)); add('thighstrap', thighstrap(), leg_of, True, range(2, 99)); add('trousers', cargo(), leg_of, True); add('greaves', greaves(), leg_of, True, (1, 5))
for k in ('sash.2', 'sash.3'):                                          # the hanging ends: held by the knot, then they lean on the thigh, and they swing
    i = ITEMS[k]; v = i['v']; s = ss(0, .20, v[:, 1].max() - v[:, 1]); i['w'] = one('pelvis') * (1 - .88 * s)[:, None] + one('thigh_l') * (.88 * s)[:, None]; i['sway'] = s * .95
for k, i in ITEMS.items():                                               # straps swing with the cloth they lie on, or they would sink into it
    if k.split('.')[0] in ('thighstrap', 'greaves', 'drop') or k.startswith('trousers.'): i['sway'] = near_w(ITEMS['trousers']['v'], ITEMS['trousers']['sway'][:, None], i['v'])[:, 0]; i['sway'] = i['sway'] if len(i['v']) > 130 else np.full(len(i['v']), i['sway'].mean())
for k in ITEMS:
    if k.startswith('thighstrap') and int(k[-1]) > 1: ITEMS[k]['w'][:] = one('thigh_l')
    if k in ('drop.2', 'drop.3', 'drop.4'): ITEMS[k]['w'][:] = one('thigh_r'); ITEMS[k]['sway'][:] = 0

def trims(k, p, n, dd):
    """where the second paint goes: bands, piping, stripes and the mark on his back. 0..1, sharp to about 1 mm"""
    x, y, z = p.T; line = lambda d, w: np.clip((w - np.abs(d)) / .0010 + .5, 0, 1); o = np.zeros(len(p))
    if k == 'tee': o = np.where(y > 1.38, line(dd, .013), np.where(np.abs(x) > .20, line(dd - .010, .0045), 0))
    if k == 'trousers': side = (np.abs(n[:, 0]) > .30) & (y < .96); o = np.where(side & (y > .19), line(z + .035, .0034), 0)      # one clean line down the side seam
    if k == 'suit':
        # LIGHT LINES: our own drawing: one line falls from each collarbone, steps in at the game's 12-degree slash and runs down
        # the ribs; one down each arm, broken at the elbow; one up the spine; the eclipse on the breastbone
        ax = np.abs(x); ta, _, A = D.on_arm(p); fr = (z > -.02) & ~A; step = y - 1.300 - .21 * (ax - .07); xl = np.where(step > 0, .112, .084 + .05 * np.maximum(1.18 - y, 0)); fall = np.where(fr & (y > 1.06) & (y < 1.435), line(ax - xl, .0036), 0)
        slash = np.where(fr & (ax > .082) & (ax < .1145), line(step, .0034), 0); r_ = np.hypot(x, y - 1.372); gap = np.abs((np.degrees(np.arctan2(y - 1.372, x)) - 52 + 180) % 360 - 180) < 24; ring = np.where(fr & ~gap, line(r_ - .0235, .0030), 0); spine = np.where((z < -.06) & ~A & (y > 1.08) & (y < 1.47) & (np.abs(y - 1.30) > .012), line(x, .0034), 0)
        arm_ = np.where(A & (ta > .085) & (ta < .455) & (np.abs(ta - .255) > .010) & (n[:, 1] > -.2), line(z - SHJ['l'][2] + .018, .0032), 0); o = np.maximum.reduce([fall, slash, ring, spine, arm_])
    if k == 'helmet.1': r_ = np.hypot(x - .022, y - 1.738); gap = np.abs((np.degrees(np.arctan2(y - 1.738, x - .022)) - 52 + 180) % 360 - 180) < 26; o = np.maximum(np.where(gap, 0, line(r_ - .0105, .0026)), line(r_, .0040))       # HALCYON's ring, small, off-centre
    if k == 'cuirass.0': o = np.where(z > 0, np.maximum(line(y - 1.405 + .10 * np.abs(x), .0028) * (x > .060) * (x < .125), line(y - 1.393 + .10 * np.abs(x), .0028) * (x > .060) * (x < .100)), 0)
    if k in ('pauldrons.0', 'pauldrons.2'): o = line(z * .6 + (y - SHJ['l'][1]) * .4 - .020, .0035)
    if k == 'focus.0': o = line(np.abs(x - JR['hand_l'][0] + .059) - .030, .0016)
    if k == 'kama': o = np.maximum(line(dd, .0085), line(dd - .026, .0020))
    if k == 'coat':                                                     # a fat piped edge, a fine second line inside it, the mark between his shoulders, and one line round each cuff
        r_, a = np.hypot(x, y - 1.300), np.degrees(np.arctan2(y - 1.300, x)); gap = np.abs((a - 52 + 180) % 360 - 180) < 20; ring = np.where(gap, 0, line(r_ - .070, .0068)); cut = line(x, .0058) * (y < 1.300) * line(r_ - .054, .034)
        o = np.maximum.reduce([line(dd, .0095), np.where(y < 1.40, line(dd - .030, .0021), 0), np.where(z < -.06, np.maximum.reduce([ring, line(r_, .029), np.where(r_ > .034, cut, 0)]), 0)])
    if k == 'vest':                                                     # piping along every edge, and VANTA's mark on the back: an eclipse, a broken ring round a disc
        r_, a = np.hypot(x, y - 1.285), np.degrees(np.arctan2(y - 1.285, x)); gap = np.abs((a - 52 + 180) % 360 - 180) < 20; ring = np.where(gap, 0, line(r_ - .062, .0065)); cut = line((x + (y - 1.285) * .0) - 0, .0055) * (y < 1.285) * line(r_ - .048, .030)
        o = np.maximum(line(dd, .0085), np.where(z < -.06, np.maximum.reduce([ring, line(r_, .026), np.where(r_ > .030, cut, 0)]), 0))
    if k in ('shoes.3', 'shoes.8'): o = line(y - .012 - .006 * np.sin(z * 30), .0036) * (z < .10)                                       # the light in the sole, lying in its carved wave
    if k in ('shoes.0', 'shoes.5'): o = np.where((z < -.14) & (y > .12), line(np.abs(x) - .118, .010), 0)                                  # the pull tab at the heel
    return o

# ---------- one atlas for everything ----------
RETIRED = {'tee', 'vest', 'wraps', 'wristwrap', 'bracer', 'sash', 'hip'}       # still made (other pieces are fitted over them), but not packed: nobody wears them now. Take a name out of here to bring it back
at = xatlas.Atlas(); keys = [k for k in ITEMS if k.split('.')[0] not in RETIRED]
for k in keys: i = ITEMS[k]; at.add_mesh(i['v'].astype(np.float32), i['f'].astype(np.uint32), i['n'].astype(np.float32))
co = xatlas.ChartOptions(); co.max_cost = 16.; co.normal_deviation_weight = .5; co.normal_seam_weight = .5; co.max_iterations = 4; po = xatlas.PackOptions(); po.resolution = OUT; po.padding = 10; po.bilinear = True; at.generate(co, po); print('atlas', at.width, at.height, 'charts', at.chart_count, 'use %.0f%%' % (at.utilization * 100))
o = 0; V, F, NN, UV, IT = [], [], [], [], []
for q, k in enumerate(keys): vm, idx, uv = at[q]; i = ITEMS[k]; i.update(vm=vm, idx=idx.astype(int), uv=uv * [at.width, at.height] / max(at.width, at.height)); V.append(i['v'][vm]); NN.append(i['n'][vm]); UV.append(i['uv']); F.append(i['idx'] + o); IT.append(np.full(len(idx), q)); o += len(vm)
V, NN, UV, F, IT = map(np.concatenate, (V, NN, UV, F, IT)); g = dict(v=V, n=NN, uv=UV, f=F, mat=IT)
T, y, x, t, P, n = GP.bake(g, N); it = IT[t]; ins = T >= 0; print('texels', len(P)); hn = n.copy(); curv = np.zeros(len(P), np.float32); ao = np.ones(len(P), np.float32); stitch = np.zeros(len(P), np.float32); seam = np.zeros(len(P), np.float32); inside = np.zeros(len(P), bool); trim = np.zeros(len(P), np.float32); up = n[:, 1].copy(); ed = np.full(len(P), 9., np.float32)
for q, k in enumerate(keys):
    i = ITEMS[k]; m = it == q; p = P[m].astype(float)
    if True:
        X, XF = i['hi']; xn = igl.per_vertex_normals(X, XF); _, fi, c = igl.point_mesh_squared_distance(p, X, XF); tr = X[XF[fi]]; bc = igl.barycentric_coordinates(c, tr[:, 0].copy(), tr[:, 1].copy(), tr[:, 2].copy()).clip(0, 1); a = np.einsum('vk,vki->vi', bc, xn[XF[fi]]); a /= np.linalg.norm(a, axis=1)[:, None] + 1e-9
        insd = i['inside'][i['vm'][i['idx']]].any(1)[t[m] - np.nonzero(IT == q)[0][0]]; inside[m] = insd; bad = insd | ((a * n[m]).sum(1) < .25); a[bad] = n[m][bad]; hn[m] = a
        s = relax(X, XF, 14, .6); H1 = ((X - s) * xn).sum(1); curv[m] = np.einsum('vk,vk->v', bc, H1[XF[fi]]) / .004
        dd = np.full(len(p), 9.)
        if i['stitch']:
            e = i['edge']; dd, j = cKDTree(e[:, 0]).query(p); arc = e[j, 1, 0]; dash = (np.sin(arc * 2 * np.pi / .0085) > -.35); st = lambda c_: np.clip(1 - np.abs(dd - c_) / .0011, 0, 1); stitch[m] = np.where(insd, 0, np.maximum(st(.017), st(.0215)) * dash); seam[m] = np.where(insd, 0, np.exp(-((dd - .0255) / .0016) ** 2))
        trim[m] = np.where(insd, 0, trims(k, p, n[m], dd)); ed[m] = np.where(insd, 9., dd)
        R = RayMeshIntersector(trimesh.Trimesh(np.vstack([X, D.BODY]) * 100, np.vstack([XF, D.BF + len(X)]), process=False)) if i['soft'] else RayMeshIntersector(trimesh.Trimesh(X * 100, XF, process=False))
        if k in ('shoes.0', 'shoes.5'):                                     # KNIT: rows of small stitches that follow the foot, open breathing holes over the toes, laces across the top
            u, w_, z_ = np.arctan2(p[:, 0] - np.sign(p[:, 0]) * .118, p[:, 1] + .02) * 26, p[:, 1] * 400, p[:, 2]; rows = np.sin(z_ * 900 + np.sin(u * 3) * .8) * np.sin(u * 5.2); seam[m] = np.maximum(seam[m], .42 * ss(.1, .7, rows))
            holes = np.hypot((z_ / .0095) % 1 - .5, (u / 1.25 + np.floor(z_ / .0095) % 2 * .5) % 1 - .5) < .23; seam[m] = np.maximum(seam[m], 1.5 * (holes & (z_ > .035) & (z_ < .098) & (n[m][:, 1] > .45))); lace = (np.abs(p[:, 0]) - .118); bars = np.abs(((z_ + .045) / .0165) % 1 - .5) < .24; stitch[m] = np.maximum(stitch[m], 1.6 * (bars & (np.abs(lace) < .021) & (z_ > -.045) & (z_ < .036) & (n[m][:, 1] > .35)))
        if k in ('gloves.0', 'gloves.1'): seam[m] = np.maximum(seam[m], .35 * ss(.2, .9, -np.cos(p[:, 0] * 0 + curv[m])))
        if k == 'trousers': side = np.abs(n[m][:, 0]) > .5; zz = np.abs(p[:, 2] + .035); seam[m] = np.maximum(seam[m], np.where(side & ~insd, np.exp(-(zz / .0016) ** 2), 0))
        elif k in ('tee', 'suit'): ta, _, A = D.on_arm(p); seam[m] = np.maximum(seam[m], np.where(~insd & (np.abs(p[:, 0]) > .15), np.exp(-((ta - .062) / .0018) ** 2) * (p[:, 1] > 1.25), 0))
    rng = np.random.default_rng(3); nm = hn[m]; oc = np.zeros(len(p), np.float32); RN = 26
    for _ in range(RN): d = rng.normal(size=p.shape).astype(np.float32); d /= np.linalg.norm(d, axis=1)[:, None]; d += nm; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-6; h = R.intersects_location((p + n[m] * .004) * 100, d, multiple_hits=False); dist = np.linalg.norm(h[0] / 100 - p[h[1]], axis=1); oc[h[1]] += np.clip(1 - dist / .16, 0, 1)
    ao[m] = np.where(inside[m], .95, 1 - oc / RN)                            # (insides are darkened per point, not in the picture: dark patches in the atlas bled over the seams from far away)
def img(v): a = np.zeros((N, N), np.float32); a[y, x] = v; return a
blur = lambda a, s: (cv2.GaussianBlur(a * ins, (0, 0), s) / np.maximum(cv2.GaussianBlur(ins.astype(np.float32), (0, 0), s), 1e-3))
ao = blur(img(ao), 3.5)[y, x]; hard = np.array([not ITEMS[k]['soft'] for k in keys])[it]
# 5. PAINT (a grey picture: each character multiplies it by his own colours). .72 = the cloth's own colour
val = .72 + .08 * up + .20 * np.tanh(curv * 1.1) + .05 * (GP.noise(P * 100, .16, 1) - .5) + .04 * (GP.noise(P * 100, .6, 2) - .5); val *= .42 + .58 * ss(.12, .90, ao)
val = np.clip(val, .05, 1); gray = np.repeat(img(val)[..., None], 3, 2).astype(np.float32); _, cc = cv2.connectedComponents(ins.astype(np.uint8), connectivity=4)
tri = F; u = UV * N; e1, e2 = V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]]; u1, u2 = u[tri[:, 1]] - u[tri[:, 0]], u[tri[:, 2]] - u[tri[:, 0]]; J = np.stack([e1, e2], 2); c3 = V[tri].mean(1); ta, dr, A = D.on_arm(c3); along = np.where(A[:, None] & np.isin(IT, [keys.index('suit')])[:, None], dr, [0, 1., 0])
ab = np.linalg.solve(np.einsum('nki,nkj->nij', J, J) + np.eye(2) * 1e-12, np.einsum('nki,nk->ni', J, along)[:, :, None])[:, :, 0]; fl = ab[:, :1] * u1 + ab[:, 1:] * u2; fl /= np.linalg.norm(fl, axis=1)[:, None] + 1e-6
fx, fy = np.zeros((2, N, N), np.float32); fx[y, x], fy[y, x] = fl[t, 0], fl[t, 1]; can = GP.stroke_paint(gray, cc, fx, fy, ins)[..., 0]; v = (can * .62 + gray[..., 0] * .38)[y, x]
v += .10 * ss(.25, .9, curv) * ~hard; v += .15 * np.exp(-((ed - .0035) / .0042) ** 2); v *= 1 - .24 * np.exp(-((ed - .0200) / .0075) ** 2); v *= 1 - .34 * seam;      # (0.44 PLUMP: every thick edge catches the light on its roll and sinks softly behind it)
v += (.95 - v) * .55 * stitch; edge_ = np.abs(trim - blur(img(trim), 1.6)[y, x]); v *= 1 - .45 * np.clip(edge_ * 1.6, 0, 1)                                  # (a trim is a strip sewn on: a fine dark line round it)
def spread(a): j = distance_transform_edt(~ins, return_distances=False, return_indices=True); return a[j[0], j[1]]
v = np.nan_to_num(v, nan=.72); trim = np.nan_to_num(trim); hn = np.nan_to_num(hn); g_ = (spread(img(np.clip(v, 0, 1))) * 255).round().astype(np.uint8); cv2.imwrite(W + 'cloth_paint.png', np.dstack([g_, g_, g_, 255 - (spread(img(trim)) * 127).round().astype(np.uint8)]))      # alpha: 1 = cloth, .5 = trim
# 1. NORMAL MAP: the real fold direction, written in the light mesh's own surface directions (same frame the shader rebuilds)
det = u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]; du = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) * np.sign(det)[:, None]          # (weighted by size; wardrobe.js works out the very same directions when it puts the clothes on)
TG = np.zeros((len(V), 3)); HD = np.zeros(len(V))
for k in range(3): np.add.at(TG, F[:, k], du); np.add.at(HD, F[:, k], det)
TG -= NN * (TG * NN).sum(1)[:, None]; TG /= np.linalg.norm(TG, axis=1)[:, None] + 1e-12; HD = np.where(HD < 0, -1., 1.); hd = HD[F[t, 0]][:, None]
a0, a1, a2 = V[F[t, 0]], V[F[t, 1]], V[F[t, 2]]; va, vb, vc = a1 - a0, a2 - a0, P - a0; d00, d01, d11, d20, d21 = [(p * q).sum(1) for p, q in ((va, va), (va, vb), (vb, vb), (vc, va), (vc, vb))]; dn = d00 * d11 - d01 ** 2 + 1e-18; b1 = (d11 * d20 - d01 * d21) / dn; b2 = (d00 * d21 - d01 * d20) / dn
tx = TG[F[t, 0]] * (1 - b1 - b2)[:, None] + TG[F[t, 1]] * b1[:, None] + TG[F[t, 2]] * b2[:, None]; tx -= n * (tx * n).sum(1)[:, None]; tx /= np.linalg.norm(tx, axis=1)[:, None] + 1e-9; by = np.cross(n, tx) * hd
nx, ny = np.nan_to_num((hn * tx).sum(1)), np.nan_to_num((hn * by).sum(1)); nx = blur(img(nx), 1.2); ny = blur(img(ny), 1.2); nm = np.stack([spread(nx), spread(ny)], -1); nz = np.sqrt(np.clip(1 - (nm ** 2).sum(-1), 0, 1)); cv2.imwrite(W + 'cloth_normal.png', (np.dstack([nz, nm[..., 1], nm[..., 0]]) * 127.5 + 127.5).round().astype(np.uint8))

# 6. what each item covers on the body (by place: everything between the openings, 1.5 cm in from each edge; sleeves 3 cm in)
cover = {k: np.zeros(len(V0), bool) for k in dict.fromkeys(k.split('.')[0] for k in keys)}; yb = D.BODY[:, 1]; tb, _, arm = D.on_arm(D.BODY); xr = V0[:, 0]; handy = H['R'] == 4
lim = lambda n_: cKDTree(ITEMS[n_]['edge'][:, 0]).query(D.BODY)[0]
cover['trousers'] = (yb < 1.0) & (yb > .165) & ~arm
for n_, sl, hem in (('tee', .205, 1.0), ('suit', .488, .99)): cover[n_] = np.where(arm, tb < sl - (.030 if n_ == 'tee' else .004), (yb > hem) & ((yb < 1.40) | (yb < 1.56) & (lim(n_) > .010) & ((D.ring(D.BODY[:, 0], D.BODY[:, 2]) > 1.10) if n_ == 'tee' else (yb < 1.535)) & ((yb < 1.50) | (D.BODY[:, 2] < -.04) | (n_ == 'suit'))))
xb = np.abs(D.BODY[:, 0]); cover['vest'] = (yb > 1.30) & (yb < 1.55) & (xb > .088) & (xb < .235) & ~(arm & (tb > .05)) | (yb > 1.40) & (yb < 1.545) & (xb > .050) & (xb < .14) & (D.BODY[:, 2] < .0); cover['shoes'] = V0[:, 1] < .105; cover['helmet'] = (V0[:, 1] > 1.585) & (np.abs(V0[:, 0]) < .14); cover['dreads'] = H['R'] == 13
cover['wraps'] = (V0[:, 1] > .130) & (V0[:, 1] < .256) & (np.abs(V0[:, 0]) < .3); print({k: int(c.sum()) for k, c in cover.items()})

# ---------- write ----------
blob = b''; gl = G.GLTF2(); gl.asset = G.Asset(version='2.0', generator='VANTA ZONE tools/cloth'); gl.scene = 0; gl.scenes = [G.Scene(nodes=[])]
def acc(a, target, typ, comp, mm=False, norm=None):
    global blob
    b = a.tobytes(); gl.bufferViews.append(G.BufferView(buffer=0, byteOffset=len(blob), byteLength=len(b), target=target)); blob += b + b'\0' * (-len(b) % 4); gl.accessors.append(G.Accessor(bufferView=len(gl.bufferViews) - 1, componentType=comp, normalized=norm, count=a.size if typ == 'SCALAR' else len(a), type=typ, min=a.min(0).tolist() if mm else None, max=a.max(0).tolist() if mm else None)); return len(gl.accessors) - 1
def lod(v, f, keep=.28):
    """the same points, about a quarter of the triangles: for characters further away (meshoptimizer, the usual tool for this)"""
    import meshoptimizer as mo
    pos = np.ascontiguousarray(v.astype(np.float32)); u, inv = np.unique(pos.round(6), axis=0, return_inverse=True); first = np.zeros(len(u), np.uint32); first[inv.ravel()[::-1]] = np.arange(len(pos))[::-1]; src = np.ascontiguousarray(first[inv.ravel()[f.astype(int).ravel()]]); dst = np.zeros_like(src)
    k = mo.simplify(dst, src, pos, target_index_count=int(len(src) * keep) // 3 * 3, target_error=.06); k = k[0] if isinstance(k, tuple) else k; return base64.b64encode(dst[:k].astype(np.uint16).tobytes()).decode()
def write(name, v, n, uv, j, w, extra, f, cov):
    """extra: which of its colours, distance from its edges (hair: how much hair), occlusion, sway"""
    A = G.Attributes(POSITION=acc(v.astype(np.float32), 34962, 'VEC3', 5126, True), NORMAL=acc(n.astype(np.float32), 34962, 'VEC3', 5126), TEXCOORD_0=acc(uv.astype(np.float32), 34962, 'VEC2', 5126), JOINTS_0=acc(j.astype(np.uint8), 34962, 'VEC4', 5121), WEIGHTS_0=acc((w * 255).round().astype(np.uint8), 34962, 'VEC4', 5121, False, True), COLOR_0=acc((extra * 255).round().clip(0, 255).astype(np.uint8), 34962, 'VEC4', 5121, False, True))
    gl.meshes.append(G.Mesh(name=name, primitives=[G.Primitive(attributes=A, indices=acc(f.astype(np.uint16).ravel(), 34963, 'SCALAR', 5123))])); gl.nodes.append(G.Node(name=name, mesh=len(gl.meshes) - 1, extras={'lo': lod(v, f), 'cover': base64.b64encode(np.packbits(cov, bitorder='little').tobytes()).decode()})); gl.scenes[0].nodes.append(len(gl.nodes) - 1); print('wrote', name, len(f), 'tris', len(v), 'verts')
for name in [k for k in cover if k != 'dreads' and k not in RETIRED]:
    parts = [k for k in keys if k.split('.')[0] == name]; a = {k: [] for k in 'vnuwef'}; o = 0
    for k in parts:
        i = ITEMS[k]; vm = i['vm']; vv, nn = i['v'][vm], i['n'][vm]
        if i['posed']: vv, nn = unpose(vv, i['w'][vm], nn)
        nn = nn / np.linalg.norm(nn, axis=1)[:, None]; zone = i['zone'][vm].astype(float); a['v'].append(vv); a['n'].append(nn); a['u'].append(i['uv']); a['w'].append(i['w'][vm]); a['e'].append(np.stack([zone / 255, i['open'][vm], np.where(i['inside'][vm], .55 if i['lined'] else .25, 1.), i['sway'][vm]], 1)); a['f'].append(i['idx'][:, ::-1] + o); o += len(vm)      # (the game draws the other winding as the front)
    a = {k: np.concatenate(q) for k, q in a.items()}; j, w = top4(a['w']); write(name, a['v'], a['n'], a['u'], j, w, a['e'], a['f'], cover[name])
h = dict(np.load(W + 'hair.npz')); h.update(sv=h['sv'][:0], sf=h['sf'][:0], sn=h['sn'][:0], sa=h['sa'][:0]); sv, tv = h['sv'], h['tv'];   # (0.43: the fade is painted on his skin by style/toon.js; the scalp mesh is only used to place the roots)
v = np.r_[sv, tv]; n = np.r_[h['sn'], h['tn']]; f = np.r_[h['sf'], h['tf'] + len(sv)]; cen = np.array([0, 1.735, -.03]); mass = (v - cen) / [.085, .10, .10]; mass /= np.linalg.norm(mass, axis=1)[:, None]; tw = np.r_[np.zeros(len(sv)), np.ones(len(tv))]; n = n * (1 - .62 * tw)[:, None] + mass * (.62 * tw)[:, None]; n /= np.linalg.norm(n, axis=1)[:, None]
e = np.stack([np.r_[np.full(len(sv), ZONE['scalp']), np.full(len(tv), ZONE['hair'])] / 255, np.r_[h['sa'], np.ones(len(tv))], np.r_[np.full(len(sv), 1.), h['tao']], np.r_[np.zeros(len(sv)), h['tsw']]], 1); w = np.zeros((len(v), len(D.NAMES))); w[:, B['Head']] = 1; j, w = top4(w); write('dreads', v, n, np.zeros((len(v), 2)), j, w, e, f[:, ::-1], cover['dreads'])      # (0.43: wound like everything else. They were inside out: you saw the far walls of every lock, and the fade not at all)
gl.buffers = [G.Buffer(byteLength=len(blob))]; gl.set_binary_blob(blob); gl.save_binary(PUB + 'wardrobe.glb')
for nm, q in (('cloth_paint', 84), ('cloth_normal', 88)):
    im = cv2.imread(W + nm + '.png', cv2.IMREAD_UNCHANGED); cv2.imwrite(PUB + nm + '.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q]); cv2.imwrite(PUB + nm + '_s.webp', cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, q])
for f_ in ('wardrobe.glb', 'cloth_paint.webp', 'cloth_normal.webp', 'cloth_paint_s.webp', 'cloth_normal_s.webp'): print(f_, os.path.getsize(PUB + f_) // 1024, 'KB')
