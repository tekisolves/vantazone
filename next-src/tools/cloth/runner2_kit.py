"""THE RUNNER v2, step 2: everything he wears, tailored to the broader body -> public/runner2_kit.glb

    python3 body.py ; python3 runner2_body.py ; python3 runner2_kit.py

HOW THE LAYERS ARE KEPT APART. Every layer is a real thickness of cloth lying on the one below it, in the order you'd get dressed:
    skin -> tee 3 mm -> trousers 5 mm -> belt 8 mm -> jacket 9 mm (with an inside, and an edge you can see) -> scarf -> chest strap 7 mm -> fur 3 to 6 cm
Cloth HANGS: it drops straight from the widest point above it (chest, seat, thigh) instead of shrink-wrapping him. Gear is stiff: it runs straight between the points
it is pulled against, and presses the cloth under it down. Ink lines (seams, folds, stitching) are drawn on as thin brush strokes, like the sheets."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kitlib import *
import fast_simplification
from scipy.ndimage import minimum_filter1d
B2 = np.load('/home/claude/gunwork/hero2.npz'); V2, F2, W2 = B2['V'].astype(float), B2['F'].astype(np.int64), dense(B2['J'], B2['W'].astype(float)); HS, HC = float(B2['HS']), B2['HC']; hd = lambda p: HC + (np.asarray(p, float) - HC) * HS    # (hd: a spot on the head as drawn -> as built)
from runner2_body import deform, BUILD
OUT, COVER = {}, {}; yb = V2[:, 1]; xb = np.abs(V2[:, 0]); armb = W2[:, [B[n + s] for n in ('upperarm_', 'lowerarm_', 'hand_') for s in 'lr']].sum(1); BODY = Target(V2, F2, W2)
ridge = lambda q: 1 - 2 * np.abs(np.sin(q)) ** .7                                      # folds: broad valleys, tight crests

# ---------- the pose he is dressed in: arms down at 50 degrees ----------
def pose_mats(deg):
    a = np.radians(deg); M = np.tile(np.eye(4), (len(NAMES), 1, 1))
    for sd, s in (('l', 1), ('r', -1)):
        for bones, j, q in ((('clavicle_' + sd, 'upperarm_' + sd, 'lowerarm_' + sd, 'hand_' + sd), 'clavicle_' + sd, a * .16), (('upperarm_' + sd, 'lowerarm_' + sd, 'hand_' + sd), 'upperarm_' + sd, a * .84)):
            Q = np.eye(4); Q[:3, :3] = Ro.from_rotvec([0, 0, -s * q]).as_matrix(); c = (M[B[j]] @ np.r_[JP[B[j]], 1])[:3]; T = np.eye(4); T[:3, 3] = c; Ti = np.eye(4); Ti[:3, 3] = -c
            for b in bones: M[B[b]] = T @ Q @ Ti @ M[B[b]]
        for b in ('upperarm_' + sd, 'lowerarm_' + sd, 'hand_' + sd): M[B[b]] = (lambda t: (t.__setitem__((0, 3), s * .023), t)[1])(np.eye(4)) @ M[B[b]]       # (the arms sit 2.3 cm further out in the game: world/chars.js)
    return M
lbs = lambda P, w, M: np.einsum('vij,vj->vi', np.einsum('vb,bij->vij', w, M), np.c_[P, np.ones(len(P))])[:, :3]
def unpose(P, n, w, M): T = np.linalg.inv(np.einsum('vb,bij->vij', w, M)); return np.einsum('vij,vj->vi', T, np.c_[P, np.ones(len(P))])[:, :3], nrm(np.einsum('vij,vj->vi', T[:, :3, :3], n))
A50 = pose_mats(50); VA = lbs(V2, W2, A50); POSED = Target(VA, F2, W2)
def even(v, f, w, it=12):
    """the skin weights, spread smoothly over the cloth: soft rounded bends, no kinks"""
    A = igl.adjacency_matrix(f).astype(float); d = np.asarray(A.sum(1)).ravel()[:, None] + 1e-9
    for _ in range(it): w = np.where(d > .5, .5 * w + .5 * (A @ w) / d, w)
    return w / np.maximum(w.sum(1, keepdims=True), 1e-9)
def sdf(P, v, f): return np.asarray(igl.signed_distance(P.reshape(-1, 3), v, f, igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]).reshape(P.shape[:3])
def hang(d, c, slope, reach, axis=1):
    """cloth falling from what sticks out above it: every point is as near the body as the nearest thing up to `reach` higher, less `slope` for the way down"""
    out = d.copy(); n = int(reach / c)
    for k in range(1, n): s = np.full_like(d, 9.); s[:, :-k] = d[:, k:]; out = np.minimum(out, s + slope * k * c + .10 * (k / n) ** 4)
    return out
smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k); smax = lambda a, b, k: -smin(-a, -b, k)
def mesh(f, lo, c, target, agg=4):
    v, t, _, _ = marching_cubes(np.pad(f, 1, constant_values=1).astype(np.float32), 0, spacing=(c,) * 3); v = v - c + lo; m = trimesh.Trimesh(v, t, process=True); t = m.faces if m.volume > 0 else m.faces[:, ::-1]; q = fast_simplification.simplify(np.array(m.vertices, np.float32), np.array(t, np.int32), target_count=target, agg=agg); return np.array(q[0], float), np.array(q[1]).astype(np.int64)
def mirror(v, f): return np.vstack([v, v * [-1, 1, 1]]), np.vstack([f, f[:, ::-1] + len(v)])
def drop(v, f, keep): f = f[keep]; u, inv = np.unique(f, return_inverse=True); return v[u], inv.reshape(-1, 3)
def stroke(item, T, P, w=.0030, zone=2, lift=.0011, M=None, taper=True, n=7, d=None):
    """an ink line on the cloth: P are points near it; the line is laid on the surface, thin at both ends"""
    P = np.asarray(P, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = np.linspace(0, t[-1], n); Q = np.stack([np.interp(u, t, P[:, k]) for k in range(3)], 1); _, fi, c = igl.point_mesh_squared_distance(Q, T.v, T.f); fn = nrm(np.cross(T.v[T.f[fi, 1]] - T.v[T.f[fi, 0]], T.v[T.f[fi, 2]] - T.v[T.f[fi, 0]])); fn = nrm(fn + np.roll(fn, 1, 0) * np.r_[0, np.ones(n - 1)][:, None] + np.roll(fn, -1, 0) * np.r_[np.ones(n - 1), 0][:, None]); c = c + fn * lift
    tn = nrm(np.gradient(c, axis=0)); s = nrm(np.cross(fn, tn)); k = np.linspace(0, 1, n); ww = w / 2 * (np.sin(np.pi * k) ** .6 if taper else np.ones(n)); v = np.vstack([c - s * ww[:, None], c + s * ww[:, None]]); f = grid(2, n); f = f if (np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * fn[0]).sum() > 0 else f[:, ::-1]; nn = np.vstack([fn, fn]); wt = T.weights(v)
    if M is not None: v, nn = unpose(v, nn, wt, M)
    item.add(v, f, wt, zone=zone, n=nn, ao=1.)

# ================= THE JACKET: short, boxy, open, plain sleeves =================
def jacket():
    c = .0052; lo, hi = np.array([-.010, .985, -.300]), np.array([.720, 1.640, .260]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); x, y, z = P[..., 0], P[..., 1], P[..., 2]; af = armb[F2].mean(1) > .55
    tor = gaussian_filter(sdf(P, VA, F2[~af]), .012 / c); arm = gaussian_filter(sdf(P, VA, F2[af]), .008 / c); sh = (A50[B['upperarm_l']] @ np.r_[JP[B['upperarm_l']], 1])[:3]; ha = (A50[B['hand_l']] @ np.r_[JP[B['hand_l']], 1])[:3]; ad = nrm(ha - sh); L = np.linalg.norm(ha - sh); t = (P - sh) @ ad; el = .251; ang = np.arctan2(z - sh[2], ((P - sh) @ np.array([ad[1], -ad[0], 0])))
    tor = hang(tor, c, .10, .42) - .0165                                               # the body of it falls straight from the chest and the shoulder blades
    perp = np.linalg.norm((P - sh) - t[..., None] * ad, axis=-1); tube = perp - np.interp(t, [0, .12, .25, .40, L], [.076, .080, .076, .069, .064]); slv = smin(arm - .0115, np.where((t > -.02), tube, 9.), .020); f = smin(tor, slv, .045)      # (the sleeve is a straight tube of cloth the arm hangs in: no muscle, no elbow showing through)
    f = f - .0055 * ridge(t * 46 + 1.4 * np.sin(ang)) * np.exp(-((t - el) / .055) ** 2) * ss(-.9, .6, np.cos(ang)) - .0040 * ridge(t * 30 + ang * 1.1) * np.exp(-((t - L + .07) / .05) ** 2) - .0035 * ridge(np.arctan2(x, z + .03) * 9 + y * 14) * np.exp(-((y - 1.090) / .045) ** 2) * (x < .26) - .0040 * ridge((y - 1.36) * 55 + (x - .2) * 60) * np.exp(-(((x - .205) / .05) ** 2 + ((y - 1.33) / .07) ** 2))     # folds: inside the elbow, stacked at the wrist, gathered over the hem band, pulling at the armpit
    f = f - .0030 * ss(1.062, 1.058, y) * (x < .30)                                     # the hem band, a touch thicker
    f = np.maximum(f, -(f + .0090)); edge = .052 + .020 * ss(1.02, 1.45, y); f = np.where(z > -.02, smax(f, edge - x, .004), f)                                              # its thickness, and the open front
    f = smax(f, 1.012 + .012 * ss(.0, .12, z) - y, .004); f = smax(f, t - (L - .042), .004) ; rn = np.hypot(x, z + .030); f = np.maximum(f, np.where(y > 1.46, .088 - rn, -1)); f = np.maximum(f, y - 1.565)
    v, fc = mesh(f, lo, c, 3300); ct = v[fc].mean(1); fn = nrm(np.cross(v[fc[:, 1]] - v[fc[:, 0]], v[fc[:, 2]] - v[fc[:, 0]])); d2, _, _ = igl.point_mesh_squared_distance(ct + fn * .004, VA, F2); d1, _, _ = igl.point_mesh_squared_distance(ct - fn * .004, VA, F2); inside = d2 < d1; tc = (ct - sh) @ ad; e_ = .052 + .020 * ss(1.02, 1.45, ct[:, 1]); rim = ((np.abs(ct[:, 0] - e_) < .075) & (ct[:, 2] > 0)) | (ct[:, 1] < 1.055) | (tc > L - .055) | (np.hypot(ct[:, 0], ct[:, 2] + .03) < .125) & (ct[:, 1] > 1.46)
    v, fc = drop(v, fc, (~inside | rim) & (ct[:, 0] > -.004)); v[v[:, 0] < .0035, 0] = 0; return *mirror(v, fc), sh, ad, L
jv, jf, SH, AD, LA = jacket(); jn = np.nan_to_num(igl.per_vertex_normals(jv, jf)); d_out, _, _ = igl.point_mesh_squared_distance(jv + jn * .006, VA, F2); d_in, _, _ = igl.point_mesh_squared_distance(jv - jn * .006, VA, F2); lin = d_out < d_in
wj = even(jv, jf, POSED.weights(jv)); tj = (jv * np.c_[np.sign(jv[:, 0] + 1e-9), np.ones(len(jv)), np.ones(len(jv))] - SH) @ AD; aoj = np.clip(.95 - .45 * lin, 0, 1)
JACK = Target(jv.copy(), jf, wj); jk = Item(); OUT['jacket'] = jk                                                   # (added at the end: the chest strap presses it down first)
# ink: how it is sewn, and where it folds
on = lambda P: np.asarray(P, float)
def back_ink(P): return on([(x, y, -.6) for x, y in P])
def lay(P, o):
    P = on(P); m = JACK.m.ray.intersects_location(P, np.tile(o, (len(P), 1)), multiple_hits=False); q = np.full((len(P), 3), np.nan); q[m[1]] = m[0]; return q[~np.isnan(q[:, 0])]
def jink(P, o, w=.0030, **k): q = lay(P, o); len(q) > 2 and stroke(jk, JACK, q, w, 2, M=A50, n=max(5, min(12, len(q))), **k)
u = np.linspace(-1, 1, 25); jink([(.225 * a, 1.405 - .012 * a * a, -.6) for a in u], [0, 0, 1.], .0034, taper=False)                          # the yoke across the shoulder blades
jink([(0, 1.400 - .33 * k, -.6) for k in np.linspace(0, 1, 9)], [0, 0, 1.], .0026, taper=False)                                              # centre back seam
for s in (1, -1):
    for x0, y0, x1, y1, w in ((.175, 1.33, .105, 1.22, .0034), (.190, 1.28, .135, 1.15, .0030), (.165, 1.10, .120, 1.075, .0028), (.060, 1.105, .045, 1.070, .0026)): jink([(s * (x0 + (x1 - x0) * k), y0 + (y1 - y0) * k + .008 * np.sin(np.pi * k), -.6) for k in np.linspace(0, 1, 7)], [0, 0, 1.], w)
    for x0, y0, x1, y1, w in ((.190, 1.35, .135, 1.25, .0034), (.180, 1.12, .145, 1.075, .0028), (.110, 1.11, .095, 1.072, .0026)): jink([(s * (x0 + (x1 - x0) * k), y0 + (y1 - y0) * k + .006 * np.sin(np.pi * k), .6) for k in np.linspace(0, 1, 7)], [0, 0, -1.], w)
    jink([(s * (.110 + .070 * k), 1.235 + .020 * k, .6) for k in np.linspace(0, 1, 6)], [0, 0, -1.], .0050, taper=False)                       # the slanted chest pocket: one welt line
    ax2 = np.array([AD[0] * s, AD[1], 0]); c0 = SH * [s, 1, 1]; e1 = nrm(np.array([-ax2[1], ax2[0], 0])); e2 = np.array([0, 0, 1.])
    def ring(t, a0, a1, w, n=11, taper=False, tilt=0.):
        a = np.linspace(a0, a1, n); d = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2; o = c0 + ax2 * t + ax2 * (tilt * np.cos(a))[:, None]; m = JACK.last(o, d, .14); ok = ~np.isnan(m); ok.sum() > 3 and stroke(jk, JACK, (o + d * m[:, None])[ok], w, 2, M=A50, taper=taper, n=min(n, ok.sum()))
    ring(.018, -1.9, 1.9, .0030, tilt=-.02)                                  # armhole seam
    for t, a0, a1, w in ((.215, .6, 2.6, .0032), (.250, .3, 2.4, .0036), (.285, .7, 2.7, .0030), (.250, -2.6, -1.0, .0028), (LA - .100, -.6, 1.4, .0026), (LA - .125, 1.6, 3.2, .0026), (.120, -2.4, -.9, .0028)): ring(t, a0, a1, w, 8, True, .012)
COVER['jacket'] = (armb > .5) & (xb < .652) | (yb > 1.05) & (yb < 1.47) & (xb > .10) | (yb > 1.05) & (yb < 1.50) & (V2[:, 2] < -.02)

# ================= THE TEE: only what shows between the two sides of the jacket =================
def front_of(T, X, Y): o = np.stack([X.ravel(), Y.ravel(), np.full(X.size, .6)], 1); m = T.m.ray.intersects_location(o, np.tile([0, 0, -1.], (len(o), 1)), multiple_hits=False); z = np.full(len(o), np.nan); z[m[1]] = m[0][:, 2]; return np.where(np.isnan(z), np.nanmin(z), z).reshape(X.shape)
Y = np.linspace(0, 1, 15)[:, None]; X = np.linspace(-1, 1, 13)[None]; tx = .172 * X * np.ones_like(Y); ty = .955 + (1.500 - .045 * np.exp(-(tx / .070) ** 2) - .955) * Y; tz = front_of(BODY, tx, ty); tz = np.maximum(tz, gaussian_filter(tz, (1.4, 1.0))); hz_ = tz.copy()
for r in range(len(Y) - 2, -1, -1): hz_[r] = np.maximum(tz[r], hz_[r + 1] - .012)                                        # (it hangs off the chest too)
fold = .0028 * ridge(ty * 60 + tx * 26) * np.exp(-((ty - 1.06) / .05) ** 2) + .0020 * ridge(ty * 22 - np.abs(tx) * 40) * np.exp(-((ty - 1.25) / .07) ** 2); v = np.stack([tx, ty, hz_ + .0045 + fold], -1).reshape(-1, 3); f = facing(v, grid(15, 13), [0, 1.25, -1.]); tee = Item(); wt = even(v, f, BODY.weights(v), 6)
col = np.arange(14 * 13, 15 * 13); lip = np.r_[v[col], v[col] + [0, .003, -.0045], v[col] + [0, -.004, -.0070]]; lf = facing(lip, grid(3, 13), [0, 1.35, .3]); tee.add(v, f, wt, zone=0, ao=(.72 + .28 * ss(-.002, .002, fold)).ravel()); TEE = Target(v, f, wt); tee.add(lip, lf, np.tile(wt[col], (3, 1)), zone=1, ao=.9)
for x0, y0, x1, y1 in ((-.050, 1.33, .010, 1.27), (.060, 1.30, .015, 1.235), (-.060, 1.12, -.020, 1.075), (.050, 1.10, .012, 1.050), (-.015, 1.18, .035, 1.140)): stroke(tee, TEE, [(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - .006 * np.sin(np.pi * k), .2) for k in np.linspace(0, 1, 7)], .0026, 2)
OUT['tee'] = tee; COVER['tee'] = (yb > .97) & (yb < 1.44) & (V2[:, 2] > 0) & (xb < .16)

# ================= THE TROUSERS: straight, with weight, turned up at the hem =================
def trousers():
    c = .0052; lo, hi = np.array([-.010, .110, -.260]), np.array([.330, 1.060, .220]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); x, y, z = P[..., 0], P[..., 1], P[..., 2]; d = gaussian_filter(sdf(P, V2, F2[armb[F2].mean(1) < .3]), .010 / c); hung = hang(d, c, .070, .34); d = d + (hung - d) * ss(-.015, .080, x)
    off = np.interp(y, [.14, .24, .40, .54, .75, .92, .985, 1.02], [.026, .025, .018, .014, .012, .010, .006, .0055]); a = np.arctan2(z + .03, x - .125); f = d - off
    f = f - .0060 * ridge(y * 62 + 1.2 * np.sin(a)) * np.exp(-((y - .288) / .056) ** 2) - .0045 * ridge(y * 58 + .8 * np.cos(a + .6)) * np.exp(-((y - .545) / .050) ** 2) * ss(.3, -.8, np.sin(a)) - .0040 * ridge(y * 40 + x * 55) * np.exp(-(((y - .865) / .045) ** 2 + ((x - .06) / .07) ** 2)) * (z > -.05)            # stacked over the boot, behind the knee, across the lap
    f = np.where((y < .238) & (y > .188), f - .0070, f); f = np.maximum(f, .188 - y); f = np.maximum(f, y - 1.022); f = np.where(y < .885, smax(f, .0075 - x, .010), f); f = np.maximum(f, np.where(y < .251, -(f + .0080), -1))
    v, fc = mesh(f, lo, c, 1750); ct = v[fc].mean(1); fn = nrm(np.cross(v[fc[:, 1]] - v[fc[:, 0]], v[fc[:, 2]] - v[fc[:, 0]])); lid = (ct[:, 1] > 1.018) | (ct[:, 0] < .001) & (np.abs(fn[:, 0]) > .8); v, fc = drop(v, fc, ~lid); v[np.abs(v[:, 0]) < .0045, 0] = 0; return mirror(v, fc)
v, f = trousers(); leg = np.where(v[:, 0] >= 0, 1, -1); LT = {s: Target(V2, F2[(V2[F2][:, :, 0] * s > -.002).all(1) & (armb[F2].mean(1) < .3)], W2) for s in (1, -1)}; w = np.zeros((len(v), len(NAMES)))
for s in (1, -1): w[leg == s] = LT[s].weights(v[leg == s])
w[:, [B['foot_l'], B['foot_r'], B['ball_l'], B['ball_r']]] *= .15; w /= w.sum(1, keepdims=True); w = even(v, f, w, 8); tr = Item(); n = igl.per_vertex_normals(v, f); tr.add(v, f, w, zone=0, n=n, ao=np.where(np.abs(v[:, 1] - .239) < .006, .45, .95)); TROU = Target(v, f, w); OUT['trousers'] = tr; COVER['trousers'] = (yb < 1.0) & (yb > .212) & (armb < .3)
for s in (1, -1):
    LEGT = Target(v, f[(v[f][:, :, 0] * s > -.001).all(1)], w)
    def ringl(y, a0, a1, wd, n=8, taper=True, tilt=0.):
        c = np.array([s * (.125 + .012 * ss(.9, .2, y)), y, -.040]); a = np.linspace(a0, a1, n); d = np.stack([np.sin(a) * s, 0 * a, np.cos(a)], 1); m = LEGT.last(c + np.c_[0 * a, tilt * np.sin(a), 0 * a], d, .2); ok = ~np.isnan(m); ok.sum() > 3 and stroke(tr, LEGT, (c + np.c_[0 * a, tilt * np.sin(a), 0 * a] + d * m[:, None])[ok], wd, 2, taper=taper, n=min(n, ok.sum()))
    ringl(.2395, -np.pi, np.pi, .0030, 15, False)                                                                    # the edge of the turn-up
    for y, a0, a1, wd, tl in ((.272, -.9, .7, .0036, .014), (.302, .3, 1.8, .0032, -.012), (.328, -1.9, -.4, .0030, .012), (.520, 1.9, 3.6, .0032, .010), (.552, 2.2, 4.0, .0036, -.010), (.585, -.7, .8, .0028, .016), (.500, -.6, .9, .0028, -.016), (.800, -1.2, .1, .0030, .030)): ringl(y, a0, a1, wd, 8, True, tl)
    for k in range(1): stroke(tr, LEGT, [(s * (.215 + .008 * np.sin(q * 5)), .95 - .69 * q, -.045) for q in np.linspace(0, 1, 10)], .0024, 2, taper=False, n=10)      # the outside seam

# ================= LEATHER AND STEEL =================
g_ = Item(); steel, tan = 2, 1; hv_ = np.vstack([TROU.v, TEE.v]); WAIST = Target(hv_, np.vstack([TROU.f, TEE.f + len(TROU.v)]), np.vstack([TROU.w, TEE.w]))
c = np.array([0, .990, -.030]); v, f, mid, nn, tn, up = loop(WAIST, c, [0, .03, 1], [1, 0, 0], off=.0030, thick=.0080, width=.044, n=40); BELTW = lambda P: BODY.weights(P, ['pelvis', 'spine_01']) * 0 + fixed(len(P), pelvis=.92, spine_01=.08); g_.add(v, f, BELTW(v), ao=np.repeat([.35, .8, 1, 1, .8, .35], 40))
bv, bf = frame(mid[0] - nn[0] * .0015, tn[0], up, nn[0], .060, .058, .0095, .0090); g_.add(bv, bf, BELTW(bv), zone=steel); bv, bf = box(mid[0] + nn[0] * .0045, tn[0], up, nn[0], .042, .0065, .0070); g_.add(bv, bf, BELTW(bv), zone=steel)
for i in (4, 36, 14, 26): bv, bf = box(mid[i] + nn[i] * .0010, tn[i], up, nn[i], .014, .052, .0090); g_.add(bv, bf, BELTW(bv), ao=.85)                                  # belt loops
hi_, lo_ = np.array([-.125, 1.505, -.045]), np.array([.185, 1.060, -.030]); u_ = nrm(hi_ - lo_); c = (hi_ + lo_) / 2                                   # THE CHEST STRAP: worn over the jacket, pulled tight, so it runs straight across the opening
v, f, mid, nn, tn, up = loop(JACK, c, [0, 0, 1.], u_, off=.0005, thick=.0070, width=.036, n=52); wS = JACK.weights(np.tile(mid - nn * .008, (6, 1)), ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_r']); smid, snn = mid, nn; pv, pn = unpose(v, igl.per_vertex_normals(v, f), wS, A50); g_.add(pv, f, wS, n=pn, ao=np.repeat([.35, .8, 1, 1, .8, .35], 52)); s_ = np.linspace(0, 2 * np.pi, 52, endpoint=False)
for y_, side in ((1.375, 1), (1.170, 1), (1.360, -1)): i = min((i for i in range(52) if np.cos(s_[i]) * side > .3), key=lambda i: abs(mid[i][1] - y_)); bv, bf = frame(mid[i] - nn[i] * .002, tn[i], up, nn[i], .036, .048, .0075, .0065); g_.add(bv, bf, np.tile(wS[i], (len(bv), 1)), zone=steel)
ph = 1.02; o = nrm(np.array([np.sin(ph) / .21, 0, np.cos(ph) / .17])); x = nrm(np.cross([0, 1., 0], o)); r = WAIST.last(np.array([[0, .955, -.030]]), nrm(np.array([[np.sin(ph), 0, np.cos(ph)]])), .4)[0]; p = np.array([0, .945, -.030]) + nrm(np.array([np.sin(ph), 0, np.cos(ph)])) * r                              # THE POUCH on his left hip: hangs from the belt, stands off the cloth by its own thickness
for c_, w_, h_, d_, z_ in ((p + o * .024, .092, .100, .042, tan), (p + o * .036 + [0, .027, 0], .097, .056, .030, tan), (p + o * .054 + [0, .006, 0], .014, .017, .0060, steel), (p + o * .018 - x * .070 + [0, .006, 0], .034, .080, .034, 0), (p + o * .018 - x * .070 + [0, .047, 0], .028, .012, .028, steel)): v, f = box(c_, x, [0, 1, 0], o, w_, h_, d_, .14); g_.add(v, f, BELTW(v), zone=z_, ao=.72 + .28 * ss(-.05, .03, v[:, 1] - p[1]))
for s in (1, -1):                                                                                                      # zip teeth down both open edges
    ys = np.linspace(1.045, 1.440, 12); E_ = []
    for y in ys: e = .052 + .020 * ss(1.02, 1.45, y); q = lay([(s * (e + .0045), y, .6)], [0, 0, -1.]); E_.append(q[0] if len(q) else [np.nan] * 3)
    E_ = np.array(E_); E_ = E_[~np.isnan(E_[:, 0])]; w = JACK.weights(E_); a = np.array([s, 0, 0]); n0 = np.array([0, 0, 1.]); v = np.vstack([E_ - a * .0030 - n0 * .003, E_ - a * .0030 + n0 * .0016, E_ + a * .0008 + n0 * .0016, E_ + a * .0008 - n0 * .003]); wv = np.tile(w, (4, 1)); f = grid(4, len(E_)); f = facing(v, f, E_.mean(0) - n0 * .05); pv, pn = unpose(v, igl.per_vertex_normals(v, f), wv, A50); g_.add(pv, f, wv, n=pn, zone=steel, ao=np.tile(np.where(np.arange(len(E_)) % 2, .20, .45), 4))
    for x_, w_ in ((.7060, .015),): c = np.array([s * x_, 1.4545, -.066]); v, f, *_ = loop(BODY, c, [0, 1, 0], [0, 0, 1], off=.0120, thick=.0045, width=w_, n=14); g_.add(v, f, BODY.weights(v), ao=np.repeat([.35, .8, 1, 1, .8, .35], 14))
OUT['gear'] = g_; COVER['gear'] = np.zeros(len(V2), bool)
# the strap presses the jacket: the cloth under it goes down, and is darker along both sides
d_, _ = cKDTree(smid).query(jv); press = np.clip(1 - d_ / .034, 0, 1) * ~lin; jv2 = jv - jn * (press ** .5 * .0045)[:, None]; aoj = aoj * (1 - .45 * np.clip(1 - np.abs(d_ - .022) / .012, 0, 1) * ~lin); pv, pn = unpose(jv2, jn, wj, A50); jk.add(pv, jf, wj, zone=np.where(lin, 1, np.where((jv[:, 1] < 1.060) & (np.abs(jv[:, 0]) < .30), 1, 0)), n=pn, ao=aoj)
# THE HOLSTERS: the drop-leg holster and the gloves are the game's own, let out to fit (world/holster.js finds the gun's place on the holster by its shape)
def refit(name, extra, axis):
    o = OLD[name]; w = dense(o['j'], o['w']); v = deform(o['v'], w); s = np.sign(v[:, 0]); c = np.stack([s * .125, v[:, 1], np.full(len(v), -.036)], 1) if axis == 'leg' else np.stack([v[:, 0], np.full(len(v), 1.455), np.full(len(v), -.068)], 1); rad = v - c; v = v + nrm(rad) * extra; it = Item(); f = o['f'][:, ::-1]; it.add(v, f, w, zone=np.round(o['c'][:, 0] * 255), n=o['n'], ao=o['c'][:, 2], amount=o['c'][:, 1], sway=o['c'][:, 3], uv=o['uv']); return it
OUT['holster'] = refit('drop', .0125, 'leg'); COVER['holster'] = np.zeros(len(V2), bool); OUT['gloves'] = refit('gloves', .0010, 'arm'); COVER['gloves'] = np.zeros(len(V2), bool)

# ================= BOOTS, LACES, WRAPS =================
def boot():
    lo, hi, c = np.array([.010, -.040, -.225]), np.array([.255, .200, .190]), .0040; ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = sdf(P, V2, F2[(V2[F2][:, :, 1].max(1) < .5) & (V2[F2][:, :, 0].min(1) > 0)]); x, y, z = P[..., 0], P[..., 1], P[..., 2]; g = gaussian_filter(d, .009 / c); cx = .1185
    toe = np.sqrt(((x - cx) / .051) ** 2 + ((y - .018) / .041) ** 2 + ((z - .072) / .078) ** 2) * .045 - .045; top = .138 + .10 * (-.085 - z).clip(-.05, .035); up = g - .0085 - .0035 * ss(top - .022, top - .010, y); upper = np.maximum(smax(smin(up, toe, .025), -(y + .002), .004), y - top); tongue = np.sqrt(((x - cx) / .026) ** 4 + ((y - .140) / .030) ** 4 + ((z + .030 + .35 * (y - .14)) / .010) ** 2) * .010 - .010; upper = smin(upper, np.maximum(tongue, -g - .012), .006)
    plan = gaussian_filter(np.where(y < .035, d, 1).min(1), .011 / c)[:, None, :]; foot = np.broadcast_to(plan, d.shape) - .0135; tip = np.hypot((x - cx) / .055, (z - .072) / .083) * .053 - .053; bot = np.maximum(np.where((z > -.070) & (z < -.022), -.0070, -.0205), -.0205 + .010 * ss(.10, .16, z)) + .0022 * (np.sin(z * 230) > .3); sole = smax(smax(smin(foot, tip, .03), y - .015, .003), bot - y, .002)
    return [(*mesh(q, lo, c, n), zone) for q, n, zone in ((upper, 620, 0), (sole, 360, 1))]
bt = Item(); FEET = ['foot_{}', 'ball_{}', 'calf_{}']; BOOT = boot()
for s, sd_ in ((1, 'l'), (-1, 'r')):
    for v, f, zone in BOOT: v = v * [s, 1, 1]; f = f if s > 0 else f[:, ::-1]; w = even(v, f, BODY.weights(v, [b.format(sd_) for b in FEET]), 3); bt.add(v, f, w, zone=zone, ao=.70 + .30 * ss(.0, .06, v[:, 1]) if zone == 0 else .85); UP = Target(v, f, w) if zone == 0 else UP
    for k in range(5):                                                                                                 # laces, crossing: laid on from in front and above
        for sg in (1, -1):
            q = np.linspace(-1, 1, 6); t_ = .10 + .80 * (k + .5 + .32 * q * sg) / 5; P_ = np.stack([s * .1185 + .020 * q, .062 + .078 * t_, .048 - .070 * t_], 1); o_ = nrm([0, .62, .78]); hit_ = UP.m.ray.intersects_location(P_ + o_ * .12, np.tile(-o_, (6, 1)), multiple_hits=False); P_ = P_.copy(); P_[hit_[1]] = hit_[0]; len(hit_[1]) > 3 and stroke(bt, UP, P_[np.sort(hit_[1])], .0042, 1, lift=.0022 + .0008 * (sg > 0), taper=False, n=6)
    LEG = Target(V2, F2[(V2[F2][:, :, 0] * s > .010).all(1) & (V2[F2][:, :, 1].max(1) < .7)], W2)
    for k, (y, tilt) in enumerate(((.148, .10), (.170, -.14), (.192, .08))): r0 = V2[(np.abs(yb - y) < .035) & (V2[:, 0] * s > .02) & (armb < .1)]; c = np.array([r0[:, 0].mean(), y, r0[:, 2].mean()]); v, f, *_ = loop(LEG, c, [0, tilt, 1], [s, tilt * .7, 0], off=.0050 + .0020 * (k % 2), thick=.0055, width=.034, n=14, wave=.002); bt.add(v, f, LEG.weights(v), zone=2, ao=np.repeat([.30, .65, 1, 1, .65, .30], 14))
OUT['boots'] = bt; COVER['boots'] = yb < .135

# ================= THE SCARF: two turns of folded cloth, each fold lying over the next =================
DOWN = Target(*(lambda a: (np.vstack([a[0], a[1]]), np.vstack([jf[~lin[jf].all(1)], F2[V2[F2][:, :, 1].max(1) < 1.60] + len(jv)]), np.vstack([wj, W2])))((lbs(pv, wj, pose_mats(66)), lbs(V2, W2, pose_mats(66))))); A66 = pose_mats(66)
cowl = Item()
for cy, cz, rx, rz, tr_, tv, dip, tilt, seed, m in ((1.512, -.016, .124, .118, .034, .042, .058, .062, 1, 34), (1.553, -.014, .104, .102, .026, .032, .026, .056, 5, 30)):
    th = np.linspace(-np.pi, np.pi, m, endpoint=False); f_ = np.maximum(np.cos(th), 0) ** 1.4; c = np.stack([np.sin(th) * rx, cy - dip * f_ - tilt * np.cos(th) * .5 + .005 * np.sin(th * 3 + seed), cz + np.cos(th) * rz + .014 * f_], 1); o_ = nrm(np.stack([np.sin(th), 0 * th, np.cos(th)], 1)); K = 12; q = np.linspace(0, 2 * np.pi, K, endpoint=False); P, ao = [], []
    for i in range(m):
        for j in range(K): p_ = frac_ = (q[j] / (2 * np.pi) * 4 + .55 * np.sin(th[i] * 1.0 + seed) + .22 * np.sin(th[i] * 3 + seed * 2)) % 1; wr = 1 + .44 * (p_ ** 1.6 - .42); g = 1 + .30 * f_[i]; P.append(c[i] + o_[i] * np.cos(q[j]) * tr_ * wr + [0, np.sin(q[j]) * tv * wr * g, 0]); ao.append(.08 + .92 * p_ ** .8)       # (each fold swells and then steps back under the next: a saw, not a wave)
    P = np.array(P); f = np.array([x for i in range(m) for j in range(K) for x in ((i * K + j, (i + 1) % m * K + j, i * K + (j + 1) % K), ((i + 1) % m * K + j, (i + 1) % m * K + (j + 1) % K, i * K + (j + 1) % K))]); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); f = f if (fn * (P[f].mean(1) - np.repeat(c, 2 * K, 0))).sum() > 0 else f[:, ::-1]; k = ss(1.47, 1.60, P[:, 1]); w = np.zeros((len(P), len(NAMES))); w[:, B['neck_01']] = .15 + .55 * k; w[:, B['Head']] = .10 * k; w[:, B['spine_03']] = 1 - w.sum(1); cowl.add(P, f, w, zone=0, ao=ao)
OUT['cowl'] = cowl; COVER['cowl'] = np.zeros(len(V2), bool)

# ================= THE FUR =================
# Real fur collars read as THREE things: a deep soft mass, locks that clump and overlap like roof tiles, and a broken edge. So: a thick pad, five rows of locks (each lock is
# one long tip with two shorter ones splaying from the same root), roots dark, tips pale. The locks of each row lie OVER the row outside it
Q0 = np.array([0, 1.375, -.035])
def yoke(th, s): e0 = np.radians(64); e1 = np.radians(np.interp(np.abs(th), [0, .7, 1.2, 1.57, 2.2, np.pi], [28, 25, 29, 34, 18, 0])); e = e0 + (e1 - e0) * s; d = np.stack([np.sin(th) * np.cos(e), np.sin(e), np.cos(th) * np.cos(e)], -1); r = DOWN.last(Q0, d, .40); return d, np.where(np.isnan(r), np.nanmedian(r), r)
mane = Item(); TV, TF_, TN, TAO, TZ = [], [], [], [], []
def spike(root, a, cr, nn, L, wd, h0, curl, sag, bend, z, dome):
    """one lock: a slim tapering blade that rises, leans over and hooks at its tip. It is LIT as part of the whole soft mass (dome = the mass's own direction there), so the collar
    shades like fur, not like a pile of splinters; only its roots (dark) and tip (pale) are its own"""
    o = len(TV); st = ((0, .40), (.36, 1.), (.72, .66))
    for t, wk in st: m = root + a * L * t + nn * (h0 * min(1, .70 + .85 * t) + L * curl * (t - t * t)) + cr * bend * L * t * t - [0, sag * L * t * t, 0]; TV.extend([m - cr * wd * wk / 2, m + nn * (.0045 * wk + .0015), m + cr * wd * wk / 2]); TN.extend([nrm(dome * .85 + nn * .25 - cr * .22), nrm(dome * .85 + nn * .30), nrm(dome * .85 + nn * .25 + cr * .22)]); TAO.extend([np.clip(.02 + 1.35 * t, 0, 1)] * 3)
    TV.append(root + a * L + nn * h0 * .8 + cr * bend * L - [0, sag * L, 0]); TN.append(nrm(dome * .85 + a * .3)); TAO.append(1.); q = lambda x, y: ((o + x, o + y, o + 3 + x), (o + y, o + 3 + y, o + 3 + x)); fs = [f for r in (0, 3) for x, y in ((0, 1), (1, 2)) for f in q(r + x, r + y)] + [(o + 6, o + 7, o + 9), (o + 7, o + 8, o + 9)]
    A_ = np.array(TV); tri = A_[np.array(fs)]; ok = (np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]) @ nn).sum() > 0; TF_.extend(fs if ok else [g[::-1] for g in fs]); TZ.extend([z] * 10)
rows_ = [(1.02, 99, .098, .0160, .004), (.87, 93, .100, .0155, .012), (.72, 87, .096, .0150, .020), (.57, 81, .092, .0145, .026), (.42, 72, .084, .0140, .029), (.27, 60, .076, .0140, .026), (.14, 48, .066, .0140, .014)]          # (where, how many locks, how long, how wide, how high off the cloth): from the outside in
for li, (s0, cnt, L0, W0, H0) in enumerate(rows_):
    th = np.linspace(-np.pi + .56, np.pi - .56, cnt) + np.pi + rng.normal(0, .018, cnt) + (li % 2) * .045; th = np.angle(np.exp(1j * th)); d, r = yoke(th, np.clip(s0 + rng.normal(0, .035, cnt), 0, 1.05)); root = Q0 + d * (r + .002)[:, None]; hz = nrm(np.stack([np.sin(th), 0 * th, np.cos(th)], 1)); side_ = np.abs(np.sin(th)) ** 2; n0 = nrm(d * .75 + [0, .35, 0])
    clump = np.arange(cnt) // 3; k_ = clump.max() + 1; lean = rng.normal(0, .17, k_)[clump]; lift_ = rng.normal(0, .10, k_)[clump]; grow = rng.uniform(.84, 1.18, k_)[clump]; tone = rng.choice([0, 0, 0, 1, 2], k_)[clump]; inw = (np.arange(cnt) % 3 - 1) * -.16                          # locks come in threes that lean together and close to one point, like wet fur
    for i in range(cnt):
        L = L0 * grow[i] * (1.12 if i % 3 == 1 else rng.uniform(.74, .94)) * (1 - .22 * (np.abs(th[i]) < 1.0)); fall = [-.42, -.38, -.33, -.27, -.19, -.12, -.06][li] + .26 * side_[i] - .22 * (np.abs(th[i]) > 2.4) * (li < 3) + lift_[i]; cx_ = np.cross([0, 1, 0], hz[i]); a = nrm(hz[i] + [0, fall, 0] + cx_ * (lean[i] + inw[i] + rng.normal(0, .04)))
        a = nrm(a - n0[i] * min(0, a @ n0[i]) * .9 + n0[i] * .12); cr = nrm(np.cross(a, n0[i])); nn = nrm(np.cross(cr, a)); nn *= np.sign(nn @ n0[i]) or 1; spike(root[i], a, cr, nn, L, W0 * rng.uniform(.85, 1.15), H0, rng.uniform(.15, .30), .22, rng.normal(0, .10), tone[i], nrm(n0[i] + hz[i] * (.9 * s0 - .1)))
def soft(P):
    x = np.abs(P[:, 0]); sd_ = np.where(P[:, 0] > 0, 0, 1); w = np.zeros((len(P), len(NAMES))); c = .50 * ss(.08, .22, x); u_ = .16 * ss(.19, .28, x); n = .22 * ss(.145, .08, np.hypot(P[:, 0], P[:, 2] + .03))
    for j, s in enumerate('lr'): w[:, B['clavicle_' + s]] = c * (sd_ == j); w[:, B['upperarm_' + s]] = u_ * (sd_ == j)
    w[:, B['neck_01']] = n; w[:, B['spine_03']] = 1 - w.sum(1); return w
P = np.array(TV); w = soft(P); v, n = unpose(P, np.array(TN), w, A66); mane.add(v, np.array(TF_), w, zone=np.array(TZ), n=n, ao=np.array(TAO), sway=.12 * np.clip(TAO, 0, 1))
th = np.linspace(-np.pi, np.pi, 36, endpoint=False); fr = np.abs(th) > .60; rr = []
for s0, h in ((.02, .004), (.14, .030), (.42, .036), (.74, .026), (.96, .001)): d, r = yoke(th, np.full(36, s0)); rr.append(Q0 + d * (r + h)[:, None])
P = np.vstack(rr); f = facing(P, grid(5, 36, True), Q0); f = f[np.tile(fr, 5)[f].all(1)]; w = soft(P); v, n = unpose(P, igl.per_vertex_normals(P, f), w, A66); mane.add(v, f, w, zone=1, n=n, ao=.30); OUT['mane'] = mane; COVER['mane'] = np.zeros(len(V2), bool)

# ================= THE DREADS: up and out from the crown, thick, blunt, each going its own way =================
HV = Target(V2, F2[V2[F2][:, :, 1].min(1) > 1.58], W2); C0 = hd([0, 1.715, -.012]); fib = np.arange(700) + .5; pp = np.stack([np.cos(np.pi * (1 + 5 ** .5) * fib) * np.sqrt(1 - (1 - 2 * fib / 700) ** 2), 1 - 2 * fib / 700, np.sin(np.pi * (1 + 5 ** .5) * fib) * np.sqrt(1 - (1 - 2 * fib / 700) ** 2)], 1); hit = HV.m.ray.intersects_location(C0 + pp * .4, -pp, multiple_hits=False)[0]
line = lambda q: hd([0, 1.7610, 0])[1] - .012 * ss(-.02, -.09, q[:, 2]); hit = hit[hit[:, 1] > line(hit)]; hit = hit[np.argsort(-hit[:, 1])]; roots = []
for p in hit:
    if all(np.linalg.norm(p - q) > .0222 for q in roots): roots.append(p)
X0 = np.array(roots); K = len(X0); N = 9; r = rng.uniform(.0098, .0122, K); n0 = nrm(X0 - C0); az = np.arctan2(X0[:, 0], X0[:, 2] + .012); edge = ss(1.830, 1.790, X0[:, 1]); front = (X0[:, 2] > hd([0, 0, .040])[2]); back = X0[:, 2] < -.075
out_ = np.stack([np.sin(az), 0 * az, np.cos(az)], 1); D = nrm(n0 * .75 + np.array([0, .80, 0]) + out_ * (.18 + .45 * edge)[:, None] + rng.normal(0, .23, (K, 3))); Ls = rng.uniform(.088, .140, K) + .025 * back; fringe = np.zeros(K, bool)
for wx in (-.030, .012, .040): fr_i = np.where(front & ~fringe)[0]; i = fr_i[np.argmin(np.abs(X0[fr_i, 0] - wx) + 2 * np.abs(X0[fr_i, 1] - X0[fr_i, 1].min()))]; fringe[i] = True; D[i] = nrm([wx * 4, .25, 1.]); Ls[i] = rng.uniform(.082, .100)
heavy = np.where(fringe, 1.05, np.where(edge > .6, rng.uniform(.45, 1.15, K), rng.uniform(.02, .45, K))); X = np.zeros((K, N, 3)); X[:, 0] = X0 - n0 * .003; bend = rng.normal(0, .16, (K, 3)); d = D.copy(); seg = Ls / (N - 1); HSD = lambda P: igl.signed_distance(np.asarray(P, float), V2, HV.f, igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)
def off_skull(P, rad): s, _, c = HSD(P)[:3]; bad = s < rad * .95; q = nrm((P - c) * np.sign(s)[:, None]); P = P.copy(); P[bad] += (q * (rad * .95 - s)[:, None])[bad]; return P
for i in range(1, N): t = i / (N - 1); d = nrm(d + (np.array([0, -1., 0]) * (heavy * .42 * t)[:, None]) + bend * (.35 * np.sin(t * 5 + az * 3))[:, None]); X[:, i] = X[:, i - 1] + d * seg[:, None]; X[:, i] = off_skull(X[:, i], r) if i > 1 else X[:, i]
own = np.repeat(np.arange(K), N); fr_ = np.tile(np.arange(N) > 1, K)
for it in range(60):
    A = X.reshape(-1, 3).copy(); rr_ = np.repeat(r, N); pr = cKDTree(A).query_pairs(.030, output_type='ndarray'); pr = pr[own[pr[:, 0]] != own[pr[:, 1]]]; dd = A[pr[:, 0]] - A[pr[:, 1]]; l = np.linalg.norm(dd, axis=1) + 1e-9; m = (rr_[pr[:, 0]] + rr_[pr[:, 1]]) * .92 - l; q = dd / l[:, None] * (np.maximum(m, 0) * .3)[:, None]; np.add.at(A, pr[:, 0], q * fr_[pr[:, 0]][:, None]); np.add.at(A, pr[:, 1], -q * fr_[pr[:, 1]][:, None]); X = A.reshape(K, N, 3); X[:, 1:-1] += .10 * ((X[:, :-2] + X[:, 2:]) / 2 - X[:, 1:-1])
    for i in range(1, N): X[:, i] = X[:, i - 1] + nrm(X[:, i] - X[:, i - 1]) * seg[:, None]
hair = Item(); SIDES = 6; ONE = lambda k: fixed(k, Head=1.)
for i in range(K):
    t = np.linspace(0, 1, N); T = nrm(np.gradient(X[i], axis=0)); u_ = nrm(np.cross(T[0], [.2, .3, 1.])); sp = rng.random() * 6.28; P, nn, ao = [], [], []
    for k in range(N):
        u_ = nrm(u_ - T[k] * (u_ @ T[k])); w_ = np.cross(T[k], u_); rad = r[i] * (1.08 if k % 2 else .90) * (1 - .48 * t[k] ** 1.6)
        for j in range(SIDES): a = j / SIDES * 2 * np.pi + sp + k * .45; q = u_ * np.cos(a) + w_ * np.sin(a); P.append(X[i, k] + q * rad); nn.append(q); ao.append((.40 + .60 * ss(0, .45, t[k])) * (.78 + .22 * (k % 2)))
    P.append(X[i, -1] + T[-1] * r[i] * .55); nn.append(T[-1]); ao.append(1.); P = np.array(P); f = np.r_[grid(N, SIDES, True), [((N - 1) * SIDES + j, (N - 1) * SIDES + (j + 1) % SIDES, N * SIDES) for j in range(SIDES)]]; fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); f = f if (fn * np.array(nn)[f[:, 0]]).sum() > 0 else f[:, ::-1]; tt = np.r_[np.repeat(t, SIDES), 1]; hair.add(P, f, ONE(len(P)), zone=9, n=np.array(nn), ao=ao, sway=tt ** 2 * .42, amount=1.)
# the beard's point: a few hairs below the chin, so it has a shape from the side too
for x0, z0, L, ax_, az_ in ((0, .080, .020, 0, .15), (.0085, .078, .017, .25, .1), (-.0085, .078, .017, -.25, .1), (.0045, .0885, .016, .1, .45), (-.0045, .0885, .016, -.1, .45), (0, .070, .015, 0, -.2)):
    a = hd([x0, 1.5865, z0]); d0 = nrm(np.array([ax_, -1., az_])); q = np.linspace(0, 2 * np.pi, 5, endpoint=False); e1 = nrm(np.cross(d0, [0, 0, 1.])); e2 = np.cross(d0, e1); P = np.vstack([a + (e1 * np.cos(w_) + e2 * np.sin(w_)) * .0085 for w_ in q] + [a + d0 * L]); f = facing(P, np.array([(i, (i + 1) % 5, 5) for i in range(5)]), a - d0 * .004); hair.add(P, f, ONE(6), zone=9, ao=.9, amount=1.)
OUT['dreads'] = hair; COVER['dreads'] = np.zeros(len(V2), bool); print('dreads', K)
ring_ = Item(); e = hd([.0835, 1.6640, -.0205]); a = np.linspace(0, 2 * np.pi, 10, endpoint=False); q = np.linspace(0, 2 * np.pi, 4, endpoint=False); v = np.array([e + np.array([0, np.cos(x), np.sin(x)]) * (.0085 + .0018 * np.cos(y)) + np.array([1, 0, 0]) * .0022 * np.sin(y) for x in a for y in q]); f = np.array([x for i in range(10) for j in range(4) for x in ((i * 4 + j, (i + 1) % 10 * 4 + j, i * 4 + (j + 1) % 4), ((i + 1) % 10 * 4 + j, (i + 1) % 10 * 4 + (j + 1) % 4, i * 4 + (j + 1) % 4))]); m = trimesh.Trimesh(v, f, process=False); ring_.add(v, f if m.volume > 0 else f[:, ::-1], ONE(len(v))); OUT['ring'] = ring_; COVER['ring'] = np.zeros(len(V2), bool)
# where the cape hangs from: his back, over the jacket (world/cape.js wants these numbers)
for y in (1.43, 1.36): print('back at', y, [round(float(q[2]), 3) for q in lay([(x, y, -.6) for x in (-.24, -.16, -.08, 0, .08, .16, .20)], [0, 0, 1.])])
for k_, it_ in OUT.items():
    a_ = it_.arrays(); bad = [q for q in 'vnuwc' if not np.isfinite(a_[q]).all()]; bad and print('BAD', k_, bad, (~np.isfinite(a_['v']).all(1)).sum())
if __name__ == '__main__': save(PUB + 'runner2_kit.glb', 'r2_', OUT, COVER)   # (runner2_start.py borrows everything above)
