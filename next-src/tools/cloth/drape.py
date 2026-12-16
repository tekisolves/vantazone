"""CLOTHES, step 1: cut the garments and drape them (0.42).  See README.md for the whole recipe.

Same recipe as Marvelous Designer -> game, as code: a garment starts as a smooth shell round the body, its FABRIC is made
bigger than the shell (the `ease`: how baggy), it is held where a real one is held (waist, cuffs, collar) and gravity,
the body and the cloth itself do the rest. The folds are real folds."""
import numpy as np, ctypes, igl, pyvista as pv, pymeshlab, sys, os
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Ro
from skimage.measure import marching_cubes
W = '/home/claude/gunwork/'; H = np.load(W + 'hero.npz'); NAMES = list(H['names']); B = {n: i for i, n in enumerate(NAMES)}; JP = np.linalg.inv(H['IB'])[:, :3, 3]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def prof(y, pts): pts = sorted(pts); return np.interp(y, [p[0] for p in pts], [p[1] for p in pts])

# ---------- the pose he is dressed in: arms down at 48 degrees (cloth draped on a T-pose bunches at the shoulder; arms right down leave no room for an armpit) ----------
ARM = np.radians(48)
def pose_mats():
    M = np.tile(np.eye(4), (len(NAMES), 1, 1))
    for sd, s in (('l', 1), ('r', -1)):
        for bones, j, a in ((('clavicle_' + sd, 'upperarm_' + sd, 'lowerarm_' + sd, 'hand_' + sd), 'clavicle_' + sd, ARM * .16), (('upperarm_' + sd, 'lowerarm_' + sd, 'hand_' + sd), 'upperarm_' + sd, ARM * .84)):
            R = np.eye(4); R[:3, :3] = Ro.from_rotvec([0, 0, -s * a]).as_matrix(); c = (M[B[j]] @ np.r_[JP[B[j]], 1])[:3]; T = np.eye(4); T[:3, 3] = c; Ti = np.eye(4); Ti[:3, 3] = -c
            for b in bones: M[B[b]] = T @ R @ Ti @ M[B[b]]
    return M
POSE = pose_mats()
def skin(V, J, Wt, M): T = np.einsum('vk,vkij->vij', Wt, M[J]); return np.einsum('vij,vj->vi', T, np.c_[V, np.ones(len(V))])[:, :3], T
BODY, _ = skin(H['V'], H['J'], H['W'], POSE); BF = H['F'][(H['R'][H['F']] < 13).all(1)]   # (without the old hair cap, brows and eyes)

# ---------- the body as a distance grid ----------
LO, HI, CELL = np.array([-.75, -.05, -.34]), np.array([.75, 1.95, .34]), .0085
AX = [np.arange(LO[k], HI[k], CELL) for k in range(3)]; SH = tuple(len(a) for a in AX)
def sdf(V, F, cache):
    f = W + cache + '_%d.npy' % round(np.degrees(ARM))      # (the pose is part of the name: an old grid from another pose once hung the sleeves beside his arms)
    if os.path.exists(f): return np.load(f)
    P = np.stack(np.meshgrid(*AX, indexing='ij'), -1).reshape(-1, 3); d = np.asarray(igl.signed_distance(P, V.astype(np.float64), F.astype(np.int64), igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]).reshape(SH).astype(np.float32); np.save(f, d); return d
def sample(D, P): return map_coordinates(D, ((P - LO) / CELL).T, order=1, mode='nearest')

def constraints(V, F, ease, bend, big=.042, bigc=6e-4):
    """threads (stiff) + fold stiffness (soft) + BIG-FOLD stiffness: soft springs between points ~4 cm apart on the cloth, so it
    can't crease into thin curtain pleats and settles in a few large folds (what stylised games sculpt by hand). ease(p) -> (how much wider, how much longer) the fabric is than the shell"""
    E = np.sort(np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1); op = np.r_[F[:, 2], F[:, 0], F[:, 1]]; o = np.lexsort((E[:, 1], E[:, 0])); E, op = E[o], op[o]; same = (E[1:] == E[:-1]).all(1); U = np.r_[True, ~same]
    e1 = E[U]; k = np.nonzero(same)[0]; e2 = np.stack([op[k], op[k + 1]], 1)
    def rest(e): m = (V[e[:, 0]] + V[e[:, 1]]) / 2; d = V[e[:, 0]] - V[e[:, 1]]; c, l, ax = ease(m); along = (d * ax).sum(1); return np.sqrt((along * l) ** 2 + (np.maximum((d ** 2).sum(1) - along ** 2, 0)) * c ** 2)
    Tn = igl.per_vertex_normals(V, F); pr = cKDTree(V).query_pairs(big, output_type='ndarray'); dd = np.linalg.norm(V[pr[:, 0]] - V[pr[:, 1]], axis=1); ok = (dd > big * .8) & ((Tn[pr[:, 0]] * Tn[pr[:, 1]]).sum(1) > .5); e3 = pr[ok]; e3 = e3[np.random.default_rng(1).permutation(len(e3))[:len(V) * 5]]
    e = np.r_[e1, e2, e3]; L = np.r_[rest(e1), rest(e2), rest(e3) * .97]; c = np.r_[np.full(len(e1), 1e-7), np.full(len(e2), bend), np.full(len(e3), bigc)]; p = np.random.default_rng(0).permutation(len(e)); return e[p].astype(np.int32), L[p].astype(np.float32), c[p].astype(np.float32)

lib = ctypes.CDLL(W + 'sim.so'); fp = ctypes.POINTER(ctypes.c_float); ip = ctypes.POINTER(ctypes.c_int)
def drape(V, F, D, pin, ease, bend=2e-5, thick=.006, self_=.008, friction=.6, gravity=9.8, frames=160, sub=18, damp=2.5):
    x = V.astype(np.float32).copy(order='C'); w = np.where(pin, 0, 1).astype(np.float32); e, L, c = constraints(V, F, ease, bend); d = D.astype(np.float32).copy(order='C'); o = LO.astype(np.float32); a = lambda z, t: z.ctypes.data_as(t); C = ctypes.c_float
    lib.drape(len(x), a(x, fp), a(w, fp), len(e), a(e, ip), a(L, fp), a(c, fp), *SH, a(o, fp), C(CELL), a(d, fp), C(thick), C(self_), C(friction), C(gravity), frames, sub, C(damp)); return x.astype(float)

def arm_coord(P):
    """for points near an arm: distance along it from the shoulder (m), and its direction"""
    s = np.sign(P[:, 0] + 1e-9); sh = np.array([(POSE[B['upperarm_' + q]] @ np.r_[JP[B['upperarm_' + q]], 1])[:3] for q in 'lr']); ha = np.array([(POSE[B['hand_' + q]] @ np.r_[JP[B['hand_' + q]], 1])[:3] for q in 'lr'])
    k = (s < 0).astype(int); d = ha[k] - sh[k]; l = np.linalg.norm(d, axis=1); d /= l[:, None]; t = ((P - sh[k]) * d).sum(1); r = np.linalg.norm(P - sh[k] - d * t[:, None], axis=1); return t, d, r

def parts():
    """two more grids: how far it is to his ARMS, and how far to the REST of him. Halfway between the two is where a sleeve stops and the shirt starts"""
    f = W + 'parts_%d.npz' % round(np.degrees(ARM))
    if os.path.exists(f): z = np.load(f); return z['a'], z['t']
    P = np.stack(np.meshgrid(*AX, indexing='ij'), -1).reshape(-1, 3).astype(np.float64); wa = np.zeros((len(BODY), len(NAMES))); np.add.at(wa, (np.arange(len(BODY))[:, None], H['J']), H['W']); a = wa[:, [B[n + s_] for n in ('upperarm_', 'lowerarm_', 'hand_') for s_ in 'lr']].sum(1) > .55; isa = a[BF].all(1); o = []
    for m in (isa, ~isa): o.append(np.sqrt(igl.point_mesh_squared_distance(P, BODY.astype(np.float64), BF[m].astype(np.int64))[0]).reshape(SH).astype(np.float32))
    np.savez(f, a=o[0], t=o[1]); return o
PARM, PTRUNK = parts()
def on_arm(P):
    """does a point belong to an arm (and not to the trunk)? whichever is nearer"""
    t, d, r = arm_coord(P); return t, d, (t > .05) & (sample(PARM, P) < sample(PTRUNK, P))

# ---------- the garments ----------
def trousers(D):
    """tapered cargo joggers (0.43): clean and slim, a little room at the thigh, narrowing to a ribbed cuff at the ankle where
    the cloth stacks in two or three soft folds. (0.42's were gathered under the knee and far too baggy)"""
    top, cuff, crotch = 1.035, .118, .835
    off0 = lambda y: prof(y, [(cuff - .05, .008), (cuff + .035, .0085), (.20, .0145), (.32, .0145), (.46, .0145), (.58, .0165), (.74, .0185), (.88, .0155), (top - .04, .010), (top + .1, .008)])
    G = np.stack(np.meshgrid(*AX, indexing='ij'), -1); D2 = np.maximum(gaussian_filter(D, 1.4) - off0(G[..., 1]), np.where(G[..., 1] < crotch, (.0055 - np.abs(G[..., 0])), -1)).astype(np.float32)
    D2 = np.where(np.abs(G[..., 0]) > .34, 1, D2)                        # (no hands)
    V, F = shell_from(D2, lambda x, y, z: np.minimum(top - y, y - cuff), .0105)
    pin = (V[:, 1] > top - .030) | (V[:, 1] < cuff + .034)
    def ease(m):
        y = m[:, 1]; c = prof(y, [(cuff, 1.02), (.18, 1.10), (.30, 1.05), (.48, 1.03), (.80, 1.04), (.95, 1.04), (top, 1.02)]); l = prof(y, [(cuff + .03, 1.02), (.17, 1.15), (.27, 1.10), (.40, 1.03), (.50, 1.05), (.62, 1.01), (top, 1.0)]); return c, l, np.tile([0, 1., 0], (len(m), 1))
    X = drape(V, F, D, pin, ease, bend=2.2e-4, frames=150); return X, F, V, pin
def suit(D):
    """a second skin: a long-sleeved, high-necked base layer that follows the body exactly. Nothing to drape: it IS the shell"""
    G = np.stack(np.meshgrid(*AX, indexing='ij'), -1).reshape(-1, 3); t = arm_coord(G)[0].reshape(SH); y = G[:, 1].reshape(SH); pit = np.minimum(.0045 - np.abs(PARM - PTRUNK) * .7, 1.318 - 1.6 * np.maximum(G[:, 2].reshape(SH) + .015, 0) - y)
    f = np.maximum(gaussian_filter(D, .9) - .0062, pit); nk = JP[B['neck_01']]
    def cut(x, y, z): P = np.stack([x, y, z], 1); t, d, A = on_arm(P); return np.minimum(np.minimum(1.548 - (y + (z - nk[2]) * .30), np.where(A, .488 - t, 1.)), np.where(~A, y - .965, 1.))
    V, F = shell_from(f, cut, .0112); return V, F, V, np.ones(len(V), bool)
def shell_from(f, cut, edge):
    v, t, _, _ = marching_cubes(f.astype(np.float32), 0, spacing=(CELL,) * 3); v += LO
    m = pv.PolyData(v, np.c_[np.full(len(t), 3), t]); m['c'] = cut(v[:, 0], v[:, 1], v[:, 2]); m = m.clip_scalar(scalars='c', value=0., invert=False).triangulate().connectivity('largest').clean()
    ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(m.points.astype(float), m.faces.reshape(-1, 4)[:, 1:])); ms.meshing_isotropic_explicit_remeshing(iterations=12, targetlen=pymeshlab.PureValue(edge), checksurfdist=False)
    ms.meshing_repair_non_manifold_edges(); ms.meshing_remove_unreferenced_vertices(); c = ms.current_mesh(); return c.vertex_matrix(), c.face_matrix()
ring = lambda x, z: np.hypot(x / .114, (z + .044) / np.where(z > -.044, .114, .098))          # a tee's neck opening, seen from above: lower at the front
def top(D, sleeve, hem, loose, collar, cuffed, bend, stack=1., held=None):
    """a top: sleeve = length along the arm (m), hem = height of its lower edge, loose = extra room (m), collar = how high the neck opening sits"""
    G = np.stack(np.meshgrid(*AX, indexing='ij'), -1).reshape(-1, 3); t, _, r = arm_coord(G); t = t.reshape(SH); g = gaussian_filter(D, 2.0)
    arm = ss(.03, .12, t); y = G[:, 1].reshape(SH); body = prof(y, [(hem - .05, loose * 1.2), (1.0, .012 if held else loose * 1.9), (1.06, loose * 1.5), (1.10, loose * 1.9), (1.2, loose * 1.5), (1.36, loose * .8), (1.45, .015), (1.6, .015)])
    sl = np.interp(t, [0, .08, sleeve * .6, sleeve], [.014, .015, loose * .75, (.020 if not cuffed else .009)]); f = g - (body * (1 - arm) + sl * arm); pit = np.minimum(.0065 - np.abs(PARM - PTRUNK) * .7, 1.318 - 1.6 * np.maximum(G[:, 2].reshape(SH) + .015, 0) - y); f = gaussian_filter(np.maximum(f, pit), .6)      # (a real armpit: sleeve and shirt are separate tubes from there down)
    nk = JP[B['neck_01']]
    def cut(x, y, z):
        P = np.stack([x, y, z], 1); t, d, A = on_arm(P); neck = np.maximum(1.40 - y, (ring(x, z) - 1) * .09) if not cuffed else  collar - (y + (z - nk[2]) * .10)
        a = np.where(A, sleeve - t - (0 if cuffed else .5) * np.clip(.07 - sample(PTRUNK, P) + sample(PARM, P), 0, .07), 1.); h = np.where(~A, y - hem, 1.); return np.minimum(np.minimum(neck, a), h)
    V, F = shell_from(f, cut, .0112); t, d, on = on_arm(V)
    c0 = cut(*V.T); neckv = (c0 < .012) & (V[:, 1] > 1.40) & (np.abs(V[:, 0]) < .14); pin = neckv | (cuffed & on & (t > sleeve - .012)) | ((~on & (np.abs(V[:, 1] - held) < .016)) if held else False)      # (held: the height where a sash or belt squeezes it)
    def ease(m):
        t, d, a = on_arm(m); y = m[:, 1]; c = np.where(a, np.interp(t, [0, .1, sleeve * .7, sleeve], [1.03, 1.08, 1.10, 1.6 if cuffed else 1.05]), prof(y, [(hem, 1.02), (1.0, 1.06), (1.08, 1.04), (1.2, 1.03), (1.38, 1.03), (1.5, 1.)] if held else [(hem, 1.03), (1.2, 1.05), (1.38, 1.04), (1.5, 1.)])); l = np.where(a, np.interp(t, [0, sleeve * .4, sleeve], [1.03, 1.05 * stack, 1.08 * stack]), prof(y, [(hem, 1.0), (1.0, 1.04), (1.12, 1.06), (1.25, 1.03), (1.45, 1.0)] if held else [(hem, 1.0), (1.25, 1.02), (1.45, 1.0)]))
        return c, l, np.where(a[:, None], d, [0, 1., 0])
    X = drape(V, F, D, pin, ease, bend=bend, frames=150); return X, F, V, pin

def vest(D):
    """the outer layer: a cropped, sleeveless vest in heavy cloth, worn open, with a collar that stands away from the neck. It is
    cut open at the front so you see the layer below, and it hangs over what he already wears (D includes the tee)"""
    G = np.stack(np.meshgrid(*AX, indexing='ij'), -1); x, y, z = G[..., 0], G[..., 1], G[..., 2]; t = arm_coord(G.reshape(-1, 3))[0].reshape(SH); hem, high = 1.030, 1.585
    g = gaussian_filter(D, 2.4) - prof(y, [(hem - .05, .021), (1.15, .017), (1.30, .012), (1.45, .009), (1.6, .009)]); sm = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
    SIDE = gaussian_filter(PARM - PTRUNK, 3.)
    col = np.maximum(np.hypot(x * .98, (z + .040) * .95) - (.100 + .34 * np.maximum(y - 1.485, 0)), np.abs(y - 1.54) - .12); f = sm(np.where(y > 1.535, 1., g), col, .045)
    gap = lambda y: np.interp(y, [1.03, 1.20, 1.40, 1.50, 1.60], [.066, .074, .060, .054, .098])
    def cut(x, y, z):
        P = np.stack([x, y, z], 1); t, d, A = on_arm(P); arm = np.maximum(sample(SIDE, P) - .006, np.where(P[:, 1] > 1.38, .050 - t, -1)); return np.minimum(np.minimum(np.where(z > -.03, np.abs(x) - gap(y), 1.), np.minimum(arm, high - .35 * np.maximum(z + .02, 0) - y)), y - hem - .018 * np.cos(np.clip(x / .20, -1, 1) * np.pi / 2) * (z < 0))
    V, F = shell_from(f, cut, .0112); pin = V[:, 1] > 1.435
    def ease(m): y = m[:, 1]; return prof(y, [(hem, 1.02), (1.2, 1.02), (1.40, 1.01), (1.5, 1.)]), np.full(len(m), 1.01), np.tile([0, 1., 0], (len(m), 1))
    X = drape(V, F, D, pin, ease, bend=1.2e-5, thick=.008, frames=110); return X, F, V, pin

def coat(D, hem=.335, waist=None):
    """THE LONG COAT (0.44): fitted through the chest, a tall collar, sleeves pushed up to just under the elbow, and a skirt to mid-calf that
    is open all the way down the front and split up the back, so his legs (and the wind) can get through.
    waist=.985 cuts everything above it away: that is the KAMA, the half-skirt the heavy troopers wear over their armour."""
    G = np.stack(np.meshgrid(*AX, indexing='ij'), -1); x, y, z = G[..., 0], G[..., 1], G[..., 2]; t = arm_coord(G.reshape(-1, 3))[0].reshape(SH); SLV, high, zc = .318, 1.600, -.030
    # 1. the upper half follows the body at a padded distance; the skirt is a cone with an oval section that widens toward the hem
    a = prof(y, [(.30, .335), (.60, .292), (.80, .256), (.95, .222), (1.06, .190)]); b = prof(y, [(.30, .275), (.60, .232), (.80, .200), (.95, .170), (1.06, .142)]); skirt = (np.hypot(x / a, (z - zc) / b) - 1) * np.minimum(a, b)
    arm = ss(.03, .12, t); body = prof(y, [(.95, .026), (1.10, .021), (1.22, .019), (1.34, .016), (1.45, .014), (1.6, .012)]); sl = np.interp(t, [0, .08, .20, SLV], [.016, .020, .023, .021]); up = gaussian_filter(D, 2.3) - (body * (1 - arm) + sl * arm)
    k = ss(1.08, .93, y); f = up * (1 - k) + skirt * k; f = np.where((np.abs(x) > .36) & (y < 1.02) & (t < .10), 1, f)
    pit = np.minimum(.0065 - np.abs(PARM - PTRUNK) * .7, 1.318 - 1.6 * np.maximum(z + .015, 0) - y); f = np.where(y > 1.10, gaussian_filter(np.maximum(f, pit), .6), f)
    sm = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k); col = np.maximum(np.hypot(x * .98, (z + .040) * .95) - (.098 + .36 * np.maximum(y - 1.485, 0)), np.abs(y - 1.55) - .13); f = sm(np.where(y > 1.535, 1., f), col, .045)
    gap = lambda y: np.interp(y, [.33, .70, 1.00, 1.20, 1.40, 1.50, 1.61], [.098, .064, .046, .052, .054, .052, .100]) if not waist else np.interp(y, [.45, 1.0], [.150, .105])
    # 2. where the cloth is cut: front opening, back split, cuffs, collar, hem (a little longer at the back)
    def cut(x, y, z):
        P = np.stack([x, y, z], 1); ta, _, A = on_arm(P); c = np.where(z > -.03, np.abs(x) - gap(y), 1.); c = np.minimum(c, np.where((z < -.05) & (y < .86), np.abs(x) - .0125 - .014 * np.maximum(.86 - y, 0), 1.)); c = np.minimum(c, y - hem - .030 * ss(-.05, .15, z))
        return np.minimum(c, np.minimum(np.where(A, SLV - ta, 1.), high - .30 * np.maximum(z + .02, 0) - y) if not waist else waist - y)
    V, F = shell_from(f, cut, .0135); ta, _, on = on_arm(V); pin = (V[:, 1] > 1.44) | (on & (ta > SLV - .014)) if not waist else V[:, 1] > waist - .03
    if not waist: pin |= ~on & (np.abs(V[:, 1] - 1.045) < .014) & (np.abs(V[:, 0]) > .07)                                              # (gathered a little at the waist, so it has a shape)
    def ease(m):                                                         # how much more cloth than shell: a bit round the skirt (soft flutes), a lot along the sleeve (it stacks where it's pushed up)
        tm, d, A = on_arm(m); y = m[:, 1]; c = np.where(A, 1.05, prof(y, [(.34, 1.10), (.70, 1.07), (.95, 1.04), (1.1, 1.02), (1.5, 1.)])); l = np.where(A, np.interp(tm, [.05, .16, .24, SLV], [1.01, 1.05, 1.22, 1.16]), prof(y, [(.34, 1.0), (1.02, 1.02), (1.15, 1.03), (1.4, 1.)])); return c, l, np.where(A[:, None], d, [0, 1., 0])
    X = drape(V, F, D, pin, ease, bend=2.6e-4, thick=.010, self_=.010, frames=150); return X, F, V, pin

if __name__ == '__main__':
    import time; t0 = time.time(); D = sdf(BODY, BF, 'body_sdf'); print('body grid', SH, round(time.time() - t0)); out = {}
    which = sys.argv[1:] or ['trousers', 'suit', 'tee', 'vest', 'coat', 'kama']
    if 'trousers' in which: X, F, V, pin = trousers(D); np.savez(W + 'g_trousers.npz', X=X, F=F, V=V, pin=pin); print('trousers', len(X), round(time.time() - t0))
    tr = np.load(W + 'g_trousers.npz')
    if set(which) - {'trousers'}:
        # tops hang over the trousers: the trousers' top part joins the body as something to lie on
        P = np.stack(np.meshgrid(*AX, indexing='ij'), -1); m = (P[..., 1] > .78) & (P[..., 1] < 1.06); d2 = D.copy(); q = P[m]; d2[m] = np.minimum(d2[m], np.asarray(igl.signed_distance(q.astype(np.float64), tr['X'].astype(np.float64), tr['F'].astype(np.int64), igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0])); print('trousers joined', round(time.time() - t0))
    if 'tee' in which: X, F, V, pin = top(d2, .205, .972, .013, 1.515, False, 2.5e-4, held=1.0); np.savez(W + 'g_tee.npz', X=X, F=F, V=V, pin=pin); print('tee', len(X), round(time.time() - t0))
    if 'suit' in which: X, F, V, pin = suit(D); np.savez(W + 'g_suit.npz', X=X, F=F, V=V, pin=pin); print('suit', len(X), round(time.time() - t0))
    if 'vest' in which:
        te = np.load(W + 'g_tee.npz'); m = (np.abs(P[..., 0]) < .34) & (P[..., 1] > .94) & (P[..., 1] < 1.60); q = P[m]; d3 = D.copy(); d3[m] = np.minimum(d3[m], np.sqrt(igl.point_mesh_squared_distance(q.astype(np.float64), te['X'].astype(np.float64), te['F'].astype(np.int64))[0]) - .004)
        X, F, V, pin = vest(d3); np.savez(W + 'g_vest.npz', X=X, F=F, V=V, pin=pin); print('vest', len(X), round(time.time() - t0))
    if {'coat', 'kama'} & set(which):
        # the coat hangs over everything: the whole of the trousers joins the body
        m = (np.abs(P[..., 0]) < .34) & (P[..., 1] < 1.08) & (P[..., 1] > .28); q = P[m]; d4 = D.copy(); d4[m] = np.minimum(d4[m], np.sqrt(igl.point_mesh_squared_distance(q.astype(np.float64), tr['X'].astype(np.float64), tr['F'].astype(np.int64))[0]) - .004)
        if 'coat' in which: X, F, V, pin = coat(d4); np.savez(W + 'g_coat.npz', X=X, F=F, V=V, pin=pin); print('coat', len(X), round(time.time() - t0))
        if 'kama' in which: X, F, V, pin = coat(d4, .50, .985); np.savez(W + 'g_kama.npz', X=X, F=F, V=V, pin=pin); print('kama', len(X), round(time.time() - t0))
