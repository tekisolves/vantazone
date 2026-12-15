"""HAIR (0.42): a high fade with thick free-form dreads, a few of them hanging. Built once, offline, on his real skull.
  1. FADE: a thin skin over the skull, finely divided, so the hair thins out smoothly (skin -> stubble -> full) up the sides
     and the back, with a clean barber's line at the front. Colour only: no hard edge, nothing to poke out.
  2. DREADS: roots spread evenly (Poisson disk), each one a chain of 9 points that is grown, pulled down by its weight, and
     pushed clear of the skull, the ears, the glasses and the other dreads until nothing touches. The hanging ones are
     longer and softer. Then each chain becomes a tube."""
import numpy as np, igl, pymeshlab
from scipy.spatial import cKDTree
W = '/home/claude/gunwork/'; H = np.load(W + 'hero.npz'); V, F, R = H['V'], H['F'], H['R']
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
HEAD = F[((R[F] == 0).all(1)) & (V[F][:, :, 1].min(1) > 1.50) & (np.abs(V[F][:, :, 0]).max(1) < .14)]
EAR = np.array([1.700, -.030])                                     # (height, depth) of the middle of the ear
def line(x): return 1.764 - .0 * x                                 # the front hairline, straight across (a line-up)
def amount(P):
    """how much hair: 0 skin .. 1 full. A LOW TAPER (0.43): full all round, it only thins out over the last two fingers above the
    ear, at the sideburn and at the nape. Sharp line-up at the front"""
    x, y, z = P.T; side = ss(1.668, 1.716, y); nape = ss(1.588, 1.640, y); back = ss(-.055, -.095, z); f = side * (1 - back) + nape * back
    ear = ss(.024, .066, np.hypot(y - EAR[0] + .006, (z - EAR[1]) * .9)); f = f * np.maximum(ear, ss(EAR[0] + .012, EAR[0] + .045, y))
    front = ss(-.0045, .0035, y - line(x) + .35 * np.clip(z - .080, 0, 1)); temple = ss(.0045, -.0040, z - .050 + .9 * np.clip(np.abs(x) - .062, 0, 1))   # corner of the line-up
    return f * np.where(z > .02, np.maximum(np.minimum(front, 1), 0) * np.where(y < line(x), temple, 1), 1)
def scalp():
    ms = pymeshlab.MeshSet(); u, inv = np.unique(HEAD, return_inverse=True); ms.add_mesh(pymeshlab.Mesh(V[u], inv.reshape(-1, 3))); ms.meshing_merge_close_vertices(threshold=pymeshlab.PureValue(1e-5))
    ms.meshing_isotropic_explicit_remeshing(iterations=8, targetlen=pymeshlab.PureValue(.0070), checksurfdist=False, reprojectflag=True); m = ms.current_mesh(); v, f = m.vertex_matrix(), m.face_matrix()
    a = amount(v); n = igl.per_vertex_normals(v, f); keep = (a[f] > .004).any(1) & (v[f][:, :, 1].min(1) > 1.575); f = f[keep]; u, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 3); a, n, v = a[u], n[u], v[u]
    rng = np.random.default_rng(4); return v + n * (.0007 + .0052 * a)[:, None], f, n, a
def grow(radius=(.0132, .0165), spacing=.0245, seed=11):
    rng = np.random.default_rng(seed); v, f, n, a = scalp(); ar = igl.doublearea(v, f); roots, rn = [], []
    for k in rng.choice(len(f), 9000, p=ar / ar.sum()):
        b = rng.dirichlet((1, 1, 1)); p = b @ v[f[k]]
        if b @ a[f[k]] < .93 or p[1] < 1.752 - .03 * (p[2] < -.05) or (roots and np.min(np.linalg.norm(np.array(roots) - p, axis=1)) < spacing): continue
        roots.append(p); m = b @ n[f[k]]; rn.append(m / np.linalg.norm(m))
    P0, N0 = np.array(roots), np.array(rn); K, S = len(P0), 9; r = rng.uniform(*radius, K)
    # the hanging ones: at the front corners, over the temples and behind, spread round the head
    ang = np.arctan2(P0[:, 0], P0[:, 2] + .02); rim = P0[:, 1] < 1.80; want = np.radians([-62, -38, 34, 58, 100, -104, 148, -150, 178]); hang = np.zeros(K, bool)
    for w in want: d = np.abs(np.angle(np.exp(1j * (ang - w)))) + np.where(rim, 0, .5) + hang * 9; hang[d.argmin()] = True
    front = (P0[:, 2] > .035) & ~hang; L = np.where(hang, rng.uniform(.098, .126, K), rng.uniform(.044, .064, K)); L[front] *= .78; L[hang & (P0[:, 2] > .02)] = rng.uniform(.082, .098, (hang & (P0[:, 2] > .02)).sum())
    out = np.stack([np.sin(ang), np.zeros(K), np.cos(ang)], 1); d0 = N0 * .9 + [0, .55, 0] + out * .25 + rng.normal(0, .16, (K, 3)); d0[hang] = N0[hang] * .8 + out[hang] * .55 + [0, .10, 0]; d0 /= np.linalg.norm(d0, axis=1)[:, None]
    X = P0[:, None] - N0[:, None] * .002 + d0[:, None] * (np.arange(S) / (S - 1) * L[:, None])[:, :, None]; seg = L / (S - 1)
    sk = (V.astype(float), HEAD.astype(np.int64)); g = np.load(W + 'shades.npz'); gt = cKDTree(g['V'][np.linspace(0, len(g['V']) - 1, 4798).astype(int)]); own = np.repeat(np.arange(K), S)
    for it in range(260):
        w = np.arange(S) / (S - 1); X[:, 2:] += np.array([0, -1., 0]) * (np.where(hang, 3.2e-3, 1.4e-4)[:, None] * w[2:])[:, :, None]                         # weight
        for k in range(1, S):                                                                                  # stay a smooth bend: each piece wants to go on the way the last one went
            d = X[:, k] - X[:, k - 1]; pd = d0 if k == 1 else X[:, k - 1] - X[:, k - 2]; pd = pd / np.linalg.norm(pd, axis=1)[:, None]; d = d / np.linalg.norm(d, axis=1)[:, None]; m = d + pd * np.where(hang, .30, 1.1)[:, None]; m /= np.linalg.norm(m, axis=1)[:, None]; X[:, k] = X[:, k - 1] + m * seg[:, None]
        Q = X[:, 1:].reshape(-1, 3); rr = np.repeat(r, S - 1) * np.tile(np.linspace(.75, .95, S - 1), K)
        s, _, c, nn = igl.signed_distance(Q, *sk, igl.SIGNED_DISTANCE_TYPE_PSEUDONORMAL)[:4]; need = rr + .0014; bad = s < need; dirn = (Q - c) * np.sign(s)[:, None]; dirn /= np.linalg.norm(dirn, axis=1)[:, None] + 1e-9; Q[bad] += (dirn * (need - s)[:, None])[bad]
        dd, j = gt.query(Q, distance_upper_bound=.03); k = dd < rr + .0024; a_ = Q[k] - gt.data[j[k]]; a_ = a_ * [1, .2, 1] + out[np.repeat(np.arange(K), S - 1)[k]] * .004; a_ /= np.linalg.norm(a_, axis=1)[:, None] + 1e-9; Q[k] += a_ * (rr[k] + .0024 - dd[k])[:, None]   # glasses: slide outward
        X[:, 1:] = Q.reshape(K, S - 1, 3); A = X.reshape(-1, 3)
        for i, j in cKDTree(A).query_pairs(.032, output_type='ndarray'):
            if own[i] == own[j]: continue
            d = A[i] - A[j]; l = np.linalg.norm(d); m = (r[own[i]] + r[own[j]]) * .86 - l
            if m > 0: d *= m / (l + 1e-9) * .5; A[i] += d * (i % S > 0); A[j] -= d * (j % S > 0)
        X = A.reshape(K, S, 3)
    sk_gap = igl.signed_distance(X[:, 2:].reshape(-1, 3), *sk, igl.SIGNED_DISTANCE_TYPE_PSEUDONORMAL)[0].reshape(K, S - 2) - r[:, None] * .85; gg = gt.query(X[:, 1:].reshape(-1, 3))[0].reshape(K, S - 1) - r[:, None] * .75
    print('dreads', K, 'hanging', hang.sum(), '| closest to skin %.1f mm, to glasses %.1f mm' % (sk_gap.min() * 1e3, gg.min() * 1e3)); return X, r, hang, (v, f, n, a)
def tubes(X, r, hang, sides=7, rings=8):
    """each chain -> a tube with a slow twist, a blunt round end; returns verts, faces, normals, amount(1), occlusion, sway"""
    Vv, Ff, Nn, AO, SW = [], [], [], [], []; rng = np.random.default_rng(2); o = 0
    for c, rad, h in zip(X, r, hang):
        t = np.linspace(0, 1, rings); P = np.stack([np.interp(t, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.cross(T[0], [0, 1., .3]); u /= np.linalg.norm(u); sp = rng.random() * 6.28; tw = rng.uniform(2.5, 4.)
        for k in range(rings):
            u = u - T[k] * (u @ T[k]); u /= np.linalg.norm(u); w = np.cross(T[k], u); rr = rad * (1.0 - .20 * t[k]) * (.80 if k == 0 else 1)
            for j in range(sides): a = j / sides * 2 * np.pi + sp; n = u * np.cos(a) + w * np.sin(a); b = .5 + .5 * np.sin(a * 2 + t[k] * tw * 6.28); Vv.append(P[k] + n * rr * (.90 + .16 * b)); Nn.append(n); AO.append(np.clip(.22 + .75 * ss(0, .55, t[k]), 0, 1) * (.72 + .28 * b)); SW.append(t[k] ** 1.5 * (1. if h else .25))
        for k in range(rings - 1):
            for j in range(sides): a, b = o + k * sides + j, o + k * sides + (j + 1) % sides; Ff += [(a, b, b + sides), (a, b + sides, a + sides)]
        Vv.append(P[-1] + T[-1] * rad * .55); Nn.append(T[-1]); AO.append(.95); SW.append(1. if h else .25); e = o + rings * sides; l = e - sides
        for j in range(sides): Ff.append((l + j, l + (j + 1) % sides, e))
        o = e + 1
    return np.array(Vv), np.array(Ff), np.array(Nn), np.array(AO), np.array(SW)
if __name__ == '__main__':
    import sys, os, cv2; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rend import render
    X, r, hang, (v, f, n, a) = grow(); T = tubes(X, r, hang); np.savez(W + 'hair.npz', sv=v, sf=f, sn=n, sa=a, tv=T[0], tf=T[1], tn=T[2], tao=T[3], tsw=T[4]); print('scalp', len(f), 'dreads', len(T[1]), 'triangles'); g = np.load(W + 'shades.npz')
    am = a[f].mean(1); ms = [(V, HEAD)] + [(v, f[(am > q / 8) & (am <= (q + 1) / 8)]) for q in range(8)] + [(T[0], T[1]), (g['V'], g['F'])]; sc, hc = np.array([.5, .33, .24]), np.array([.11, .10, .10]); cc = [tuple(sc)] + [tuple(sc + (hc - sc) * (q + .5) / 8) for q in range(8)] + [(.16, .14, .14), (.85, .78, .6)]
    cv2.imwrite('/home/claude/shots/hair.png', np.vstack([np.hstack([render(ms, cc, e, (0, 1.72, 0), (0, 1, 0), 24, (560, 520)) for e in row]) for row in [[(0, 1.75, .9), (.6, 1.75, .62), (.9, 1.76, .05)], [(-.55, 1.8, -.7), (0, 2.2, .75), (0, 1.78, -.9)]]]))
