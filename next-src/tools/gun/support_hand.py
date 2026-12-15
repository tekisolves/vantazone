"""THE PISTOL, step 3: where the LEFT hand goes (0.40). Run once; the answer is written into src/world/gun.js (SUPPORT).

A two-handed grip is a fitting problem, so it's solved as one. Same two forces as hand-object pose research uses
(Hasson et al., "Learning joint reconstruction of hands and manipulated objects", CVPR 2019): ATTRACTION pulls the palm
and fingers onto the gun hand, REPULSION punishes any skin inside skin or inside the gun. Plus a comfort term: the left
hand stays close to the textbook 'thumbs forward' hold and the wrist doesn't bend too far.
Unknowns: 3 for position, 3 for rotation of the left hand in the right hand's space. Solved from many starts."""
import numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Ro
from scipy.optimize import minimize
from model import assemble
W = '/home/claude/gunwork/'
def samples(V, F, n, seed=0):
    m = trimesh.Trimesh(V, F, process=False); p, t = trimesh.sample.sample_surface(m, n, seed=seed); return p, m.face_normals[t]
r, l = np.load(W + 'hand_r.npz'), np.load(W + 'hand_l.npz'); gv, gf = assemble()[:2]
def out(V, F):                                                     # normals pointing out of the skin
    m = trimesh.Trimesh(V, F, process=False); m.merge_vertices(); trimesh.repair.fix_normals(m); m.remove_unreferenced_vertices(); return m
R, L = out(r['V'] * 100, r['F']), out(l['V'] * 100, l['F'])
def flip(m):                                                       # (open mesh at the wrist: check the sign with the middle of the back of the hand)
    c = m.vertices.mean(0); n = m.face_normals; return m if ((m.triangles_center - c) * n).sum() > 0 else trimesh.Trimesh(m.vertices, m.faces[:, ::-1], process=False)
R, L = flip(R), flip(L); pR, nR = samples(R.vertices, R.faces, 9000); pG, nG = samples(gv, gf, 12000); tr, tg = cKDTree(pR), cKDTree(pG)
pL, nL = samples(L.vertices, L.faces, 1500, 1)
# inner skin of the left hand = faces that look toward the middle of its curl (palm + finger pads)
mid = np.array([3.6, 8.5, 1.]); inner = (nL * (mid - pL)).sum(1) / np.linalg.norm(mid - pL, axis=1) > .45
def depth(p, n, tree, P, Nn, cap):
    d, j = tree.query(p, distance_upper_bound=cap); ok = j < len(P); j = np.where(ok, j, 0); s = ((p - P[j]) * Nn[j]).sum(1); opp = (Nn[j] * n).sum(1) < .35
    return np.where(ok, np.where(s < 0, -d, d), cap), ok & (s < 0) & opp
pL0, nL0 = samples(L.vertices, L.faces, 6000, 2); tl = cKDTree(pL0); pK = np.vstack([pR, pG])[::9]; nK = np.vstack([nR, nG])[::9]
def parts(x):
    M = Ro.from_rotvec(x[3:]).as_matrix(); p = pL @ M.T + x[:3]; n = nL @ M.T
    a, ia = depth(p, n, tr, pR, nR, 3.); b, ib = depth(p, n, tg, pG, nG, 3.); d = np.where(np.abs(a) < np.abs(b), a, b)
    pen = np.where(ia, -a, 0) ** 2 + 1.5 * np.where(ib, -b, 0) ** 2; att = np.minimum(np.abs(d[inner]), 2.); c, ic = depth((pK - x[:3]) @ M, nK @ M, tl, pL0, nL0, 2.5); poke = np.where(ic, -c, 0) ** 2   # the gun hand poking through the left hand
    return M, pen, att, poke
REF = np.radians([-38, 0, -8])                                    # thumbs-forward: the hand tips down ~38 deg, turned in ~8
def cost(x):
    M, pen, att, poke = parts(x); q = pL @ M.T + x[:3]; thr = ((((pK - x[:3]) @ M)[:, 0] < -.2) & (np.abs(((pK - x[:3]) @ M) - [0, 5, 1]).max(1) < 5)).mean(); return 6. * pen.mean() + 4. * poke.mean() + 60. * thr + 2. * (np.clip(q[:, 0] + 3.4, 0, 2) * (q[:, 2] > 2.7)).mean() * 10 + 4. * np.clip(q[:, 2] - 6.8, 0, 3).mean() + .8 * att.mean() + 1.1 * ((x[3:] - REF) ** 2).sum()
best = None
for k in range(40):
    g = np.random.default_rng(k); x0 = np.r_[[-8.5, 2.7, 1.5] + g.normal(0, 1.5, 3), REF + g.normal(0, .35, 3)]
    s = minimize(cost, x0, method='Nelder-Mead', options=dict(maxiter=700, xatol=.005, fatol=1e-5))
    if best is None or s.fun < best.fun: best = s; print(k, round(s.fun, 4), s.x.round(3))
M, pen, att, poke = parts(best.x); print('deepest overlap %.2f cm, mean %.3f cm, skin touching (< 4 mm): %.0f%%' % (np.sqrt(max(pen.max(), poke.max())), np.sqrt(pen).mean(), (att < .4).mean() * 100))
print('pos (m)', (best.x[:3] / 100).round(4).tolist()); print('fingers (its +y)', M[:, 1].round(4).tolist()); print('thumb side (its +z)', M[:, 2].round(4).tolist())
np.savez(W + 'support.npz', M=M, p=best.x[:3])
