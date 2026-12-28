"""THE RUNNER v3 (28 Dec 2026): short blue jacket, black hoodie under it, short cut with a drawn fade, low black trainers with light under the sole,
gadgets in holsters on top of everything -> public/runner3_kit.glb

    python3 body.py ; python3 runner2_body.py ; python3 runner3_kit.py          (then runner3_face.py for the fade)

It borrows v2's body, tools and cloth maths (runner2_kit.py) and changes nothing of his. v3 still wears v2's trousers, fur, gloves and thigh holster (world/heroes.js).
ORDER HE GOT DRESSED IN: tee/skin -> trousers -> HOODIE -> JACKET -> fur -> hood lying on the fur -> belt, chest strap, holsters.
Everything that gives light is in two pieces whose third colour glows: `sole` (under the trainers) and `lights` (watch, cells, pen, slate, spool). One colour changes each."""
import runner2_kit as K2
from runner2_kit import *
from runner2_kit import V2, F2, W2, BODY, POSED, TROU, A50, VA, armb, yb, xb, lbs, unpose, even, sdf, hang, smin, smax, mesh, mirror, drop, stroke, hd, HS, HC, ridge, Q0, HV
from scipy.ndimage import map_coordinates
OUT, COVER = {}, {}; none = np.zeros(len(V2), bool); rng = np.random.default_rng(11); lamp = Item(); sole_l = Item()
def cyl(c, ax, r, h, n=10, r2=None):
    """a short solid cylinder round `ax` (r2: the radius at the far end)"""
    ax = nrm(np.asarray(ax, float)); u = nrm(np.cross(ax, [.31, .72, .62])); w = np.cross(ax, u); q = np.linspace(0, 2 * np.pi, n, endpoint=False); d = np.cos(q)[:, None] * u + np.sin(q)[:, None] * w; r2 = r if r2 is None else r2
    P = np.vstack([c - ax * h / 2 + d * r, c + ax * h / 2 + d * r2, [c - ax * h / 2], [c + ax * h / 2]]); f = np.array(list(grid(2, n, True)) + [(2 * n, (i + 1) % n, i) for i in range(n)] + [(2 * n + 1, n + i, n + (i + 1) % n) for i in range(n)]); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); out = (fn * (P[f].mean(1) - c)).sum(1) < 0; f[out] = f[out][:, ::-1]; return P, f
def sharp(v, f):
    """hard edges: every triangle gets its own points (gear is steel and moulded plastic, not cloth)"""
    return v[f.ravel()], np.arange(f.size).reshape(-1, 3)

# ================= THE JACKET: v2's cloth maths, cut short (it stops at the waist), fuller, with a wide band =================
HEM = 1.098
def jacket():
    c = .0052; lo, hi = np.array([-.010, HEM - .03, -.300]), np.array([.720, 1.640, .270]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); x, y, z = P[..., 0], P[..., 1], P[..., 2]; af = armb[F2].mean(1) > .55
    tor = gaussian_filter(sdf(P, VA, F2[~af]), .012 / c); arm = gaussian_filter(sdf(P, VA, F2[af]), .008 / c); sh = (A50[B['upperarm_l']] @ np.r_[JP[B['upperarm_l']], 1])[:3]; ha = (A50[B['hand_l']] @ np.r_[JP[B['hand_l']], 1])[:3]; ad = nrm(ha - sh); L = np.linalg.norm(ha - sh); t = (P - sh) @ ad; el = .251; ang = np.arctan2(z - sh[2], ((P - sh) @ np.array([ad[1], -ad[0], 0])))
    tor = hang(tor, c, .06, .40) - .0225 - .006 * np.exp(-((y - (HEM + .075)) / .045) ** 2)                         # (it blouses a little over the band, as a short jacket does)
    perp = np.linalg.norm((P - sh) - t[..., None] * ad, axis=-1); tube = perp - np.interp(t, [0, .12, .25, .40, L], [.082, .088, .084, .077, .060]); slv = smin(arm - .0125, np.where((t > -.02), tube, 9.), .020); f = smin(tor, slv, .045)
    f = f - .0065 * ridge(t * 44 + 1.4 * np.sin(ang)) * np.exp(-((t - el) / .060) ** 2) * ss(-.9, .6, np.cos(ang)) - .0052 * ridge(t * 36 + ang * 1.1) * np.exp(-((t - L + .10) / .045) ** 2) - .0045 * ridge(np.arctan2(x, z + .03) * 9 + y * 14) * np.exp(-((y - (HEM + .070)) / .040) ** 2) * (x < .28) - .0045 * ridge((y - 1.36) * 55 + (x - .2) * 60) * np.exp(-(((x - .205) / .05) ** 2 + ((y - 1.33) / .07) ** 2))
    f = f + .0060 * ss(HEM + .040, HEM + .034, y) * (x < .32) + .0050 * ss(L - .082, L - .076, t)                       # the band and the wrist band pull the cloth in
    f = np.maximum(f, -(f + .0095)); edge = .056 + .026 * ss(HEM, 1.45, y); f = np.where(z > -.02, smax(f, edge - x, .004), f)
    f = smax(f, HEM - .010 * ss(.02, -.16, z) - y, .004); f = smax(f, t - (L - .040), .004); rn = np.hypot(x, z + .030); f = np.maximum(f, np.where(y > 1.46, .088 - rn, -1)); f = np.maximum(f, y - 1.565)
    v, fc = mesh(f, lo, c, 3300); ct = v[fc].mean(1); fn = nrm(np.cross(v[fc[:, 1]] - v[fc[:, 0]], v[fc[:, 2]] - v[fc[:, 0]])); d2, _, _ = igl.point_mesh_squared_distance(ct + fn * .004, VA, F2); d1, _, _ = igl.point_mesh_squared_distance(ct - fn * .004, VA, F2); inside = d2 < d1; tc = (ct - sh) @ ad; e_ = .056 + .026 * ss(HEM, 1.45, ct[:, 1]); rim = ((np.abs(ct[:, 0] - e_) < .075) & (ct[:, 2] > 0)) | (ct[:, 1] < HEM + .050) | (tc > L - .055) | (np.hypot(ct[:, 0], ct[:, 2] + .03) < .125) & (ct[:, 1] > 1.46)
    v, fc = drop(v, fc, (~inside | rim) & (ct[:, 0] > -.004)); v[v[:, 0] < .0035, 0] = 0; return *mirror(v, fc), sh, ad, L
jv, jf, SH, AD, LA = jacket(); jn = np.nan_to_num(igl.per_vertex_normals(jv, jf)); d_out, _, _ = igl.point_mesh_squared_distance(jv + jn * .006, VA, F2); d_in, _, _ = igl.point_mesh_squared_distance(jv - jn * .006, VA, F2); lin = d_out < d_in
wj = even(jv, jf, POSED.weights(jv)); tj = (jv * np.c_[np.sign(jv[:, 0] + 1e-9), np.ones(len(jv)), np.ones(len(jv))] - SH) @ AD; aoj = np.clip(.97 - .45 * lin, 0, 1); JACK = Target(jv.copy(), jf, wj); jk = Item(); OUT['jacket'] = jk
def lay(P, o):
    P = np.asarray(P, float); m = JACK.m.ray.intersects_location(P, np.tile(o, (len(P), 1)), multiple_hits=False); q = np.full((len(P), 3), np.nan); q[m[1]] = m[0]; return q[~np.isnan(q[:, 0])]
def jink(P, o, w=.0030, **k): q = lay(P, o); len(q) > 2 and stroke(jk, JACK, q, w, 2, M=A50, n=max(5, min(12, len(q))), **k)
FR, BK, u = [0, 0, -1.], [0, 0, 1.], np.linspace(-1, 1, 25)
jink([(.225 * a, 1.345 + .030 * abs(a), -.6) for a in u], BK, .0040, taper=False)                               # back yoke: a shallow V, like a gi
jink([(0, 1.340 - .20 * k, -.6) for k in np.linspace(0, 1, 9)], BK, .0030, taper=False)
jink([(.205 * a, HEM + .036, -.6) for a in u], BK, .0036, taper=False)
for s in (1, -1):
    jink([(s * (.070 + .15 * k), HEM + .042, .6) for k in np.linspace(0, 1, 9)], FR, .0036, taper=False)
    for x0, y0, x1, y1, w in ((.180, 1.33, .115, 1.25, .0036), (.190, 1.28, .140, 1.19, .0030), (.165, 1.175, .125, 1.145, .0030)): jink([(s * (x0 + (x1 - x0) * k), y0 + (y1 - y0) * k + .008 * np.sin(np.pi * k), -.6) for k in np.linspace(0, 1, 7)], BK, w)
    for x0, y0, x1, y1, w in ((.190, 1.35, .140, 1.26, .0036), (.185, 1.19, .150, 1.150, .0030), (.120, 1.185, .105, 1.150, .0028)): jink([(s * (x0 + (x1 - x0) * k), y0 + (y1 - y0) * k + .006 * np.sin(np.pi * k), .6) for k in np.linspace(0, 1, 7)], FR, w)
    ax2 = np.array([AD[0] * s, AD[1], 0]); c0 = SH * [s, 1, 1]; e1 = nrm(np.array([-ax2[1], ax2[0], 0])); e2 = np.array([0, 0, 1.])
    def ring(t, a0, a1, w, n=11, taper=False, tilt=0.):
        a = np.linspace(a0, a1, n); d = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2; o = c0 + ax2 * t + ax2 * (tilt * np.cos(a))[:, None]; m = JACK.last(o, d, .15); ok = ~np.isnan(m); ok.sum() > 3 and stroke(jk, JACK, (o + d * m[:, None])[ok], w, 2, M=A50, taper=taper, n=min(n, ok.sum()))
    ring(.022, -1.9, 1.9, .0034, tilt=-.02); ring(LA - .080, -np.pi, np.pi, .0034, 16)
    for t, a0, a1, w in ((.215, .6, 2.6, .0034), (.250, .3, 2.4, .0040), (.285, .7, 2.7, .0032), (.250, -2.6, -1.0, .0030), (LA - .125, -.6, 1.4, .0030), (LA - .150, 1.6, 3.2, .0028), (.120, -2.4, -.9, .0030)): ring(t, a0, a1, w, 8, True, .012)
COVER['jacket'] = (armb > .5) & (xb < .652) | (yb > HEM + .03) & (yb < 1.47) & (xb > .10) | (yb > HEM + .03) & (yb < 1.50) & (V2[:, 2] < -.02)

# ================= THE HOODIE: black, longer than the jacket, so a hand's width of it hangs out below =================
HB = .950
def hoodie():
    """whole, sleeves and all, so he can take the jacket off. Worked out in the same arms-down pose as the jacket; mirrored BEFORE it becomes a surface, so there is no seam to open"""
    c = .0050; lo, hi = np.array([0., HB - .02, -.270]), np.array([.720, 1.640, .240]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); x, y, z = P[..., 0], P[..., 1], P[..., 2]; af = armb[F2].mean(1) > .55
    tor = gaussian_filter(sdf(P, VA, F2[~af]), .012 / c); arm = gaussian_filter(sdf(P, VA, F2[af]), .008 / c); t = (P - SH) @ AD; q = np.arctan2(z - SH[2], ((P - SH) @ np.array([AD[1], -AD[0], 0]))); a = np.arctan2(x, z + .03)
    tor = hang(tor, c, .10, .34) - np.interp(y, [HB, 1.00, 1.06, 1.12, 1.20, 1.5], [.0190, .0205, .0200, .0110, .0075, .0090]); slv = np.where(t > -.02, arm - .0085, 9.); f = smin(tor, slv, .030)
    f = f - .0048 * ridge(a * 7 + y * 26) * np.exp(-((y - 1.045) / .035) ** 2) * (x < .25) - .0025 * ridge(y * 30 - x * 30) * np.exp(-((y - 1.25) / .08) ** 2) * (z > 0) * (x < .2) - .0030 * ridge(t * 44 + 1.2 * np.sin(q)) * np.exp(-((t - .251) / .06) ** 2) + .0045 * ss(HB + .042, HB + .036, y) * (x < .3)
    solid = f.copy(); f = smax(f, HB - y, .003); f = smax(f, t - (LA - .030), .003); rn = np.hypot(x, z + .036); f = np.where(y > 1.42, np.maximum(f, .070 - rn), f); f = np.maximum(f, y - (1.545 - .070 * ss(-.05, .05, z)) - .5 * ss(.14, .20, x))
    solid = np.concatenate([solid[:0:-1], solid]); f = np.concatenate([f[:0:-1], f]); lo = np.array([-(f.shape[0] - 1) / 2 * c, lo[1], lo[2]]); v, fc = mesh(f, lo, c, 2500); v, fc = trimesh.remesh.subdivide_to_size(v, fc, .050); ct = v[fc].mean(1); depth = map_coordinates(solid, ((ct - lo) / c).T, order=1, mode='nearest')
    v, fc = drop(v, fc, (depth > -.0085) & (ct[:, 1] > HB + .003)); m = trimesh.Trimesh(v, fc, process=True); return np.array(m.vertices), np.array(m.faces)      # (only its outside: the closed ends are thrown away. The game rolls the hem over: wardrobe.js lip)
hv_, hf_ = hoodie(); wh = even(hv_, hf_, POSED.weights(hv_), 10); HOOD = Target(hv_, hf_, wh); ho = Item(); th_ = (hv_ * np.c_[np.sign(hv_[:, 0] + 1e-9), np.ones(len(hv_)), np.ones(len(hv_))] - SH) @ AD; pv, pn = unpose(hv_, igl.per_vertex_normals(hv_, hf_), wh, A50); ho.add(pv, hf_, wh, zone=np.where((hv_[:, 1] < HB + .038) & (np.abs(hv_[:, 0]) < .3) | (th_ > LA - .070), 1, 0), n=pn, ao=.95)
def hlay(P, o): P = np.asarray(P, float); m = HOOD.m.ray.intersects_location(P, np.tile(o, (len(P), 1)), multiple_hits=False); q = np.full((len(P), 3), np.nan); q[m[1]] = m[0]; return q[~np.isnan(q[:, 0])]
def hink(P, o, w=.0030, **k): q = hlay(P, o); len(q) > 3 and stroke(ho, HOOD, q, w, 2, M=A50, n=max(5, min(12, len(q))), **k)
hink([(.18 * a, HB + .039, .6) for a in u], FR, .0032, taper=False); hink([(.18 * a, HB + .039, -.6) for a in u], BK, .0032, taper=False); hink([(0, 1.46 - .45 * k, .6) for k in np.linspace(0, 1, 12)], FR, .0036, taper=False)      # the band, the zip
for x0, y0, x1, y1 in ((-.045, 1.36, -.010, 1.30), (.050, 1.31, .012, 1.25), (-.050, 1.20, -.014, 1.155), (.052, 1.16, .020, 1.11)): hink([(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - .006 * np.sin(np.pi * k), .6) for k in np.linspace(0, 1, 7)], FR, .0028)
COVER['hoodie'] = (yb > .985) & (yb < 1.480) & (armb < .5) & (np.hypot(V2[:, 0], V2[:, 2] + .036) > .072) | (armb > .3) & (xb < .652) | (xb > .100) & (yb > 1.40) & (yb < 1.53) & (xb < .5)

# ================= THE HOOD, DOWN: a heavy fold that stands round his neck, opens in a V in front and lies back over the fur =================
def sweep(item, th, c, o_, tr_, tv, seed, zone=0, folds=3, closed=True, wfun=None, K=12):
    m = len(th); q = np.linspace(0, 2 * np.pi, K, endpoint=False); P, ao = [], []
    for i in range(m):
        for j in range(K): p_ = (q[j] / (2 * np.pi) * folds + .45 * np.sin(th[i] + seed) + .16 * np.sin(th[i] * 3 + seed * 2)) % 1; wr = 1 + .30 * (p_ ** 1.6 - .42); P.append(c[i] + o_[i] * np.cos(q[j]) * tr_[i] * wr + [0, np.sin(q[j]) * tv[i] * wr, 0]); ao.append(.15 + .85 * p_ ** .8)
    P = np.array(P); f = np.array([x for i in range(m if closed else m - 1) for j in range(K) for x in ((i * K + j, (i + 1) % m * K + j, i * K + (j + 1) % K), ((i + 1) % m * K + j, (i + 1) % m * K + (j + 1) % K, i * K + (j + 1) % K))]); own = np.repeat(np.arange(m if closed else m - 1), 2 * K); fn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); f = f if (fn * (P[f].mean(1) - c[own])).sum() > 0 else f[:, ::-1]; item.add(P, f, wfun(P), zone=zone, ao=ao); return P, f
def neckw(P): k = ss(1.46, 1.60, P[:, 1]) * ss(-.20, -.10, P[:, 2]); w = np.zeros((len(P), len(NAMES))); w[:, B['neck_01']] = .10 + .55 * k; w[:, B['Head']] = .10 * k; w[:, B['spine_03']] = 1 - w.sum(1); return w
th = np.linspace(-np.pi, np.pi, 34, endpoint=False); fr = np.maximum(np.cos(th), 0) ** 1.6; bk = np.maximum(-np.cos(th), 0) ** 1.2
down = Item(); c = np.stack([np.sin(th) * .112, 1.528 - .066 * fr + .012 * bk, -.018 + np.cos(th) * .106 + .016 * fr - .012 * bk], 1); o_ = nrm(np.stack([np.sin(th), 0 * th, np.cos(th)], 1)); sweep(down, th, c, o_, .023 + .010 * bk - .006 * fr, .036 + .010 * bk - .008 * fr, 1, wfun=neckw)
tb = np.linspace(-1.95, 1.95, 21) + np.pi; e = np.cos(np.linspace(-np.pi / 2, np.pi / 2, 21)) ** .55; c = np.stack([np.sin(tb) * .148 * (.90 + .10 * e), 1.520 + .020 * e, -.030 + np.cos(tb) * (.120 + .058 * e)], 1); o_ = nrm(np.stack([np.sin(tb), 0 * tb - .35, np.cos(tb)], 1)); sweep(down, tb, c, o_, .008 + .036 * e, .006 + .036 * e, 4, folds=2, closed=False, wfun=neckw)      # the hood itself, fallen back
for s in (1, -1):                                                                                                        # the two cords, with steel tips
    p0 = np.array([s * .030, 1.462, 0]); X = [p0 + [s * .006 * np.sin(k * 3), -.118 * k, 0] for k in np.linspace(0, 1, 6)]; X = np.array([q[0] if len(q := hlay([[a[0], a[1], .6]], FR)) else a for a in X]); X[:, 2] += .006; w = HOOD.weights(X)
    for i in range(5): v, f = cyl((X[i] + X[i + 1]) / 2, X[i + 1] - X[i], .0032, np.linalg.norm(X[i + 1] - X[i]) * 1.08, 5); down.add(v, f, np.tile((w[i] + w[i + 1]) / 2, (len(v), 1)), zone=1)
    v, f = cyl(X[-1] - [0, .010, 0], [0, 1, 0], .0042, .022, 6); down.add(*sharp(v, f), np.tile(w[-1], (f.size, 1)), zone=2)
OUT['hoodie'] = ho; OUT['hood'] = down; COVER['hood'] = none

# ================= THE HAIR: a short tight cut, squared off, standing on the painted fade =================
def crop():
    c = .0027; lo, hi = np.array([-.100, 1.715, -.150]), np.array([.100, 1.880, .120]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); Q = HC + (P - HC) / HS; x, y, z = Q[..., 0], Q[..., 1], Q[..., 2]; d = gaussian_filter(sdf(P, V2, HV.f), .006 / c)
    line = np.interp(z, [-.12, -.08, -.03, .03, .060, .080], [1.740, 1.738, 1.744, 1.749, 1.7620, 1.7635]); up = ss(0, .040, y - line); th_ = .0015 + .0165 * up + .010 * ss(.02, .075, z) * ss(1.775, 1.80, y)                                     # (rises off the fade in two fingers; a little more at the front)
    fib = np.arange(620) + .5; S = np.stack([np.cos(np.pi * (1 + 5 ** .5) * fib) * np.sqrt(1 - (1 - 2 * fib / 620) ** 2), 1 - 2 * fib / 620, np.sin(np.pi * (1 + 5 ** .5) * fib) * np.sqrt(1 - (1 - 2 * fib / 620) ** 2)], 1) + rng.normal(0, .012, (620, 3)); C0 = hd([0, 1.715, -.012]); dd, _ = cKDTree(nrm(S)).query(nrm(P - C0).reshape(-1, 3)); curl = (1 - (dd.reshape(d.shape) / .085).clip(0, 1) ** 2) * .0062 * up                          # tight curls, each about a fingertip wide
    f = d - th_ - curl; f = smax(f, y - (1.8265 + .006 * ss(-.08, .06, z)), .012); f = smax(f, line - y, .002); f = np.maximum(f, -(d + .006)); f = np.maximum(f, -(1.09 - 0 * f) + np.abs(P[..., 0]) * 10 * 0)
    return mesh(f, lo, c, 2300, 3)
v, f = crop(); hair = Item(); d_, _, _ = igl.point_mesh_squared_distance(v, V2, HV.f); keep = (np.sqrt(d_)[f].max(1) > .0010); v, f = drop(v, f, keep); qy = (HC + (v - HC) / HS); ln = np.interp(qy[:, 2], [-.12, -.08, -.03, .03, .060, .080], [1.740, 1.738, 1.744, 1.749, 1.7620, 1.7635]); v = v - nrm(v - hd([0, 1.715, -.012])) * (.0055 * (1 - ss(.001, .010, qy[:, 1] - ln)))[:, None]; depth = np.sqrt(igl.point_mesh_squared_distance(v, V2, HV.f)[0]); loc = depth - gaussian_filter(np.zeros(1), 1)[0]
A_ = igl.adjacency_matrix(f).astype(float); mean = np.asarray((A_ @ depth) / (np.asarray(A_.sum(1)).ravel() + 1e-9)); hair.add(v, f, fixed(len(v), Head=1.), zone=9, ao=np.clip(.70 + (depth - mean) * 170, .28, 1.), amount=1.); OUT['crop'] = hair; COVER['crop'] = none; TOP = Target(np.vstack([V2, v]), np.vstack([HV.f, f + len(V2)]), np.vstack([W2, fixed(len(v), Head=1.)]))

# ================= THE HOOD, UP: over that hair, shading his eyes =================
def hood_up():
    c = .0046; lo, hi = np.array([-.008, 1.470, -.200]), np.array([.165, 1.920, .150]); ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); x, y, z = P[..., 0], P[..., 1], P[..., 2]
    ell = lambda C, r: (lambda q: (q - 1) * min(r))(np.sqrt(((x - C[0]) / r[0]) ** 2 + ((y - C[1]) / r[1]) ** 2 + ((z - C[2]) / r[2]) ** 2)); d = smin(gaussian_filter(sdf(P, TOP.v, TOP.f), .012 / c) - .017, ell((0, 1.735, -.010), (.106, .134, .132)), .03); d = smin(d, ell((0, 1.80, -.090), (.060, .058, .075)), .05)      # its own shape, and the soft peak at the back
    nk = np.sqrt((x / .128) ** 2 + ((z + .020) / .128) ** 2) * .128 - .128; d = smin(d, np.maximum(nk, y - 1.60), .05); a = np.arctan2(x, z + .02); d = d - .0045 * ridge(a * 5 + y * 20) * ss(1.66, 1.54, y) - .0030 * ridge(y * 34 + z * 26) * ss(.02, -.06, z)
    f = np.maximum(d, -(d + .0100)); open_ = .070 + .030 * ss(1.70, 1.84, y) - .035 * ss(1.64, 1.54, y); w_ = np.interp(y, [1.50, 1.58, 1.66, 1.74, 1.80, 1.832], [.030, .062, .083, .086, .070, .0]); cut = smax(open_ - .045 - z, x - w_, .010); f = np.where(z > -.02, smax(f, -cut, .006), f); f = smax(f, 1.496 - .035 * ss(.0, .10, z) - y, .004)
    v, fc = mesh(f, lo, c, 1900); ct = v[fc].mean(1); fc = fc[(ct[:, 0] > -.002)]; fn = nrm(np.cross(v[fc[:, 1]] - v[fc[:, 0]], v[fc[:, 2]] - v[fc[:, 0]])); ct = v[fc].mean(1); flat = (ct[:, 0] < .001) & (np.abs(fn[:, 0]) > .8); v, fc = drop(v, fc, ~flat); v[v[:, 0] < .0035, 0] = 0; return mirror(v, fc)
v, f = hood_up(); n = igl.per_vertex_normals(v, f); mid_ = np.array([0, 1.72, -.01]); inn = ((v - mid_) * n).sum(1) < 0; k = ss(1.50, 1.60, v[:, 1]); w = np.zeros((len(v), len(NAMES))); w[:, B['Head']] = k; w[:, B['neck_01']] = (1 - k) * .75; w[:, B['spine_03']] = (1 - k) * .25; up_ = Item(); up_.add(v, f, w, zone=np.where(inn, 1, 0), ao=np.where(inn, .35, .95)); c = np.stack([np.sin(th) * .112, 1.522 - .066 * fr, -.018 + np.cos(th) * .106 + .016 * fr], 1); o_ = nrm(np.stack([np.sin(th), 0 * th, np.cos(th)], 1)); sweep(up_, th, c, o_, .023 - .004 * fr, .036 - .006 * fr, 1, wfun=neckw); OUT['hoodup'] = up_; COVER['hoodup'] = none

# ================= THE TRAINERS: low, black, a thick flat sole, and a thread of light under it =================
def shoe():
    lo, hi, c = np.array([.010, -.040, -.230]), np.array([.255, .190, .200]), .0038; ax = [np.arange(lo[k], hi[k], c) for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = sdf(P, V2, F2[(V2[F2][:, :, 1].max(1) < .5) & (V2[F2][:, :, 0].min(1) > 0)]); x, y, z = P[..., 0], P[..., 1], P[..., 2]; g = gaussian_filter(d, .009 / c); cx = .1185
    toe = (np.abs((x - cx) / .054) ** 2.6 + np.abs((y - .012) / .043) ** 2.6 + np.abs((z - .080) / .084) ** 2.6) ** (1 / 2.6) * .045 - .045; top = .078 + .026 * ss(-.10, -.15, z) + .018 * ss(-.06, .0, z); up = g - .0110 - .0050 * ss(top - .026, top - .012, y); upper = np.maximum(smax(smin(up, toe, .025), -(y + .002), .004), y - top)
    tongue = np.sqrt(((x - cx) / .027) ** 4 + ((y - .112) / .034) ** 4 + ((z + .030 + .55 * (y - .11)) / .011) ** 2) * .011 - .011; upper = smin(upper, np.maximum(tongue, -g - .012), .006); swell = .0030 * ss(.052, .040, y); upper = upper - swell
    plan = gaussian_filter(np.where((y < .060) & (y > .0), upper, 1).min(1), .012 / c)[:, None, :]; base = np.broadcast_to(plan, d.shape) - .0085; roll = .009 * ss(.11, .17, z); top_ = .0285 + .003 * ss(.10, .15, z)      # the sole is drawn round the shoe that stands on it, a finger's edge wider
    upper = smax(upper, top_ - .006 - y, .002); sole = smax(smax(base, y - top_, .003), -.0125 + roll - y, .002); light = smax(smax(base + .0030, y - (-.0115 + roll), .001), -.0205 + roll - y, .001)
    return [(*mesh(q, lo, c, n), zone) for q, n, zone in ((upper, 760, 0), (sole, 440, 1), (light, 280, 2))]
SHOE = shoe(); FEET = ['foot_{}', 'ball_{}', 'calf_{}']; sn = Item(); k7 = np.linspace(0, 1, 9)
for s, sd_ in ((1, 'l'), (-1, 'r')):
    for v, f, zone in SHOE:
        v = v * [s, 1, 1]; f = f if s > 0 else f[:, ::-1]; w = even(v, f, BODY.weights(v, [b.format(sd_) for b in FEET]), 3)
        if zone == 2: sole_l.add(v, f, w, zone=2, ao=1.)
        else: sn.add(v, f, w, zone=zone, ao=.72 + .28 * ss(.02, .06, v[:, 1]) if zone == 0 else .95)
        if zone == 0: UP = Target(v, f, w)
        if zone == 1: SO = Target(v, f, w)
    cx = s * .1185
    def on(P, w_=.0030, z_=2, T=UP, lift=.0012, **k): stroke(sn, T, P, w_, z_, lift=lift, taper=False, n=len(P), **k)
    for sg in (1, -1):                                                                                                      # panels, sewn: toe box, eyestay, quarter, heel
        on([(cx + sg * .060, .034 + .051 * k ** .8, .070 - .115 * k) for k in k7], .0032); on([(cx + sg * (.030 + .004 * k), .066 + .040 * k, .052 - .085 * k) for k in k7], .0032); on([(cx + sg * .060, .034 + .062 * k, -.115 - .012 * np.sin(np.pi * k)) for k in k7], .0032); on([(cx + sg * .060, .060 - .018 * k, -.020 - .090 * k) for k in k7], .0028)
    a = np.linspace(-1.25, 1.25, 11); on(np.stack([cx + np.sin(a) * .062, .056 - .018 * np.abs(np.sin(a)), .058 + np.cos(a) * .040], 1), .0034)
    a = np.linspace(-np.pi, np.pi, 41); on(np.stack([cx + np.sin(a) * .080, 0 * a + .0190, -.030 + np.cos(a) * .175], 1), .0024, 2, SO)                      # the stitch line round the sole
    for (kx, kz) in ((-.014, .088), (0, .094), (.014, .088), (-.009, .076), (.009, .076)): v, f = cyl(np.array([cx + kx, .064 - (kz - .076) * .55, kz]), [0, 1, .45], .0021, .003, 6); sn.add(v, f, UP.weights(v), zone=2, ao=.5)       # breathing holes
    for k in range(5):
        for sg in (1, -1): q = np.linspace(-1, 1, 6); t_ = .06 + .86 * (k + .5 + .32 * q * sg) / 5; P_ = np.stack([cx + .024 * q, .060 + .060 * t_, .048 - .074 * t_], 1); o_ = nrm([0, .62, .78]); hit_ = UP.m.ray.intersects_location(P_ + o_ * .12, np.tile(-o_, (6, 1)), multiple_hits=False); P_ = P_.copy(); P_[hit_[1]] = hit_[0]; len(hit_[1]) > 3 and stroke(sn, UP, P_[np.sort(hit_[1])], .0058, 1, lift=.0026 + .0010 * (sg > 0), taper=False, n=6)
OUT['trainers'] = sn; OUT['sole'] = sole_l; COVER['sole'] = none; COVER['trainers'] = (yb < .070) | (yb < .092) & (V2[:, 2] > -.02)

# ================= ON TOP OF EVERYTHING: belt, chest strap, holsters =================
g_ = Item(); steel, tan = 2, 1; HIPS = Target(np.vstack([TROU.v, hv_]), np.vstack([TROU.f, hf_ + len(TROU.v)]), np.vstack([TROU.w, wh])); BW_ = lambda P: fixed(len(P), pelvis=.86, spine_01=.14); six = lambda n: np.repeat([.35, .8, 1, 1, .8, .35], n)
hard = lambda v, f, w, zone=0, ao=1.: g_.add(*sharp(v, f), w[f.ravel()], zone=zone, ao=ao)
v, f, mid, nn, tn, up = loop(HIPS, np.array([0, .998, -.030]), [0, .03, 1], [1, 0, 0], off=.0020, thick=.0085, width=.040, n=40); g_.add(v, f, BW_(v), ao=six(40)); bv, bf = box(mid[0] + nn[0] * .002, tn[0], up, nn[0], .052, .034, .012, .2); hard(bv, bf, BW_(bv), steel); bv, bf = box(mid[0] + nn[0] * .008, tn[0], up, nn[0], .020, .010, .006); hard(bv, bf, BW_(bv), 0)
def hip(phi, drop_, w_, h_, d_, zone=tan):
    """something hanging from the belt, phi round from the front (+ = his left). Returns its middle and its own axes"""
    d = nrm(np.array([np.sin(phi), 0, np.cos(phi)])); y = .998 - drop_; r = np.nanmax(HIPS.last(np.array([[0, y + q, -.030] for q in (-h_ / 2.4, 0, h_ / 2.4)]), np.tile(d, (3, 1)), .4)); o = nrm(d * [1 / .21, 0, 1 / .17]); x = nrm(np.cross([0, 1., 0], o)); return np.array([0, y, -.030]) + d * r + o * d_ / 2, x, np.array([0, 1., 0]), o
# 1 THE SLATE: what he writes spells on (Watch issue), flat across the small of his back, under the jacket's edge
c, x, y, o = hip(np.pi, .012, .15, .080, .026); v, f = box(c, x, y, o, .158, .078, .024, .1); hard(v, f, BW_(v), tan); v, f = box(c + o * .006 + y * .012, x, y, o, .140, .072, .016, .08); hard(v, f, BW_(v), 0); v, f = box(c + o * .0150 + y * .018, x, y, o, .100, .0050, .0030); lamp.add(*sharp(v, f), BW_(v)[f.ravel()], zone=2)
for q in (-1, 1): v, f = box(c + x * q * .048 + o * .013, x, y, o, .016, .084, .006); hard(v, f, BW_(v), tan)
# 2 THE LINE: a grapple spool on his left hip (his way up a wall when there is no Signal to spend)
c, x, y, o = hip(1.34, .040, .075, .075, .030); v, f = cyl(c, o, .038, .028, 14, .034); hard(v, f, BW_(v), 0); v, f = cyl(c + o * .016, o, .022, .008, 12, .018); hard(v, f, BW_(v), steel); v, f = cyl(c + o * .021, o, .0075, .004, 8); lamp.add(*sharp(v, f), BW_(v)[f.ravel()], zone=2); v, f = box(c + y * .034 - o * .004, x, y, o, .030, .034, .018); hard(v, f, BW_(v), tan); v, f = box(c + x * -.036 - y * .018, x, y, o, .020, .012, .012); hard(v, f, BW_(v), steel)
# 3 A SMALL POUCH, front left
c, x, y, o = hip(.66, .030, .060, .062, .026); v, f = box(c, x, y, o, .056, .066, .026, .14); hard(v, f, BW_(v), tan); v, f = box(c + o * .008 + y * .014, x, y, o, .060, .040, .018, .12); hard(v, f, BW_(v), tan); v, f = box(c + o * .018 + y * .002, x, y, o, .010, .012, .005); hard(v, f, BW_(v), steel)
# 4 SIGNAL CELLS on his left thigh: three, in a moulded holster on two straps. (The pistol keeps the right thigh.)
TL = K2.LT[1]; TT = Target(TROU.v, TROU.f[(TROU.v[TROU.f][:, :, 0] > .004).all(1)], TROU.w); TW = lambda P: fixed(len(P), thigh_l=1.)
for y in (.800, .706): v, f, mid, nn, tn, up = loop(TT, np.array([.130, y, -.036]), [0, .0, 1], [1, 0, 0], off=.0015, thick=.0060, width=.026, n=22); g_.add(v, f, TW(v), ao=six(22))
r = np.nanmax(TT.last(np.array([[.130, q, -.036] for q in (.70, .75, .80)]), np.tile([1., 0, 0], (3, 1)), .3)); c = np.array([.130 + r + .010, .756, -.036]); X_, Y_, Z_ = np.array([0, 0, 1.]), np.array([0, 1., 0]), np.array([1., 0, 0]); v, f = box(c, X_, Y_, Z_, .098, .128, .016, .12); hard(v, f, TW(v), 0); v, f = box(c + [.004, .092, 0], X_, Y_, Z_, .026, .080, .008); hard(v, f, TW(v), 0)
for q in (-1, 0, 1):
    p = c + [.018, -.004, q * .030]; v, f = cyl(p, Y_, .0125, .078, 9); hard(v, f, TW(v), steel); v, f = cyl(p + [0, .010, 0], Y_, .0132, .020, 9); lamp.add(*sharp(v, f), TW(v)[f.ravel()], zone=2); v, f = cyl(p + [0, .043, 0], Y_, .0100, .012, 8); hard(v, f, TW(v), 0)
v, f = box(c + [.026, -.026, 0], X_, Y_, Z_, .100, .030, .014, .1); hard(v, f, TW(v), tan)
# 5 THE CHEST STRAP over the jacket, and the PEN in its sheath where his right hand can take it
hi_, lo_ = np.array([-.125, 1.505, -.045]), np.array([.190, 1.135, -.030]); u_ = nrm(hi_ - lo_); c = (hi_ + lo_) / 2; NS = 52; v, f, mid, nn, tn, up = loop(JACK, c, [0, 0, 1.], u_, off=.0005, thick=.0075, width=.038, n=NS); chest = ['spine_01', 'spine_02', 'spine_03', 'clavicle_r']; wS = JACK.weights(np.tile(mid - nn * .008, (6, 1)), chest); smid, snn = mid, nn
pv, pn = unpose(v, igl.per_vertex_normals(v, f), wS, A50); g_.add(pv, f, wS, n=pn, ao=six(NS)); ang = np.linspace(0, 2 * np.pi, NS, endpoint=False); at = lambda y_, side: min((i for i in range(NS) if np.cos(ang[i]) * side > .3), key=lambda i: abs(mid[i][1] - y_))
def strapped(v, f, i, item=g_, zone=0): v, f = sharp(v, f); w = np.tile(wS[i], (len(v), 1)); p, n = unpose(v, igl.per_vertex_normals(v, f), w, A50); item.add(p, f, w, zone=zone, n=n)
for y_, side in ((1.185, 1), (1.350, -1)): i = at(y_, side); v, f = frame(mid[i] - nn[i] * .002, tn[i], up, nn[i], .036, .050, .0080, .0070); strapped(v, f, i, zone=steel)
i = at(1.265, 1); T_, U_, N_ = tn[i], up, nn[i]; p = mid[i] + N_ * .008; v, f = box(p, T_, U_, N_, .118, .030, .018, .15); strapped(v, f, i, zone=tan); v, f = box(p + N_ * .006, T_, U_, N_, .014, .036, .012); strapped(v, f, i, zone=steel)
up_t = T_ * np.sign(T_[1]); v, f = cyl(p + up_t * .078 + N_ * .002, up_t, .0078, .050, 8, .0066); strapped(v, f, i, zone=steel); v, f = cyl(p + up_t * .066 + N_ * .002, up_t, .0090, .007, 8); strapped(v, f, i, lamp, 2)
zip_ = Item()
for s in (1, -1):                                                                                                      # the zip (its own piece: it goes with the jacket), down both open edges
    ys = np.linspace(HEM + .012, 1.440, 12); E_ = [lay([(s * (.056 + .026 * ss(HEM, 1.45, y) + .0045), y, .6)], FR) for y in ys]; E_ = np.array([q[0] for q in E_ if len(q)]); w = JACK.weights(E_); a = np.array([s, 0, 0]); n0 = np.array([0, 0, 1.]); v = np.vstack([E_ - a * .0034 - n0 * .003, E_ - a * .0034 + n0 * .0020, E_ + a * .0012 + n0 * .0020, E_ + a * .0012 - n0 * .003]); wv = np.tile(w, (4, 1)); f = grid(4, len(E_)); f = facing(v, f, E_.mean(0) - n0 * .05); pv, pn = unpose(v, igl.per_vertex_normals(v, f), wv, A50); zip_.add(pv, f, wv, n=pn, zone=0, ao=np.tile(np.where(np.arange(len(E_)) % 2, .35, .80), 4))
# 6 THE WATCH, on his left wrist over the glove: strap, case, a face that glows
c = np.array([.6940, 1.4545, -.066]); v, f, mid, nn, tn, up = loop(BODY, c, [0, 1, 0], [0, 0, 1], off=.0125, thick=.0050, width=.024, n=16); g_.add(v, f, fixed(len(v), lowerarm_l=.8, hand_l=.2), ao=six(16)); WW = lambda P: fixed(len(P), lowerarm_l=.8, hand_l=.2); p, n0, t0 = mid[0], nn[0], tn[0]; X = np.array([1., 0, 0])
v, f = cyl(p + n0 * .003, n0, .0215, .010, 14, .0195); hard(v, f, WW(v), steel); v, f = cyl(p + n0 * .0085, n0, .0165, .0020, 14); hard(v, f, WW(v), 0); v, f = cyl(p + t0 * .0225 + n0 * .003, t0, .0035, .006, 6); hard(v, f, WW(v), steel)
for q0, L_ in ((t0 * .8 + X * .6, .0125), (-t0 * .35 + X * .94, .0090)): q0 = nrm(q0); v, f = box(p + n0 * .0100 + q0 * L_ / 2, q0, np.cross(n0, q0), n0, L_, .0024, .0014); lamp.add(*sharp(v, f), WW(v)[f.ravel()], zone=2)
for k in range(12): q0 = np.cos(k * np.pi / 6) * t0 + np.sin(k * np.pi / 6) * X; v, f = box(p + n0 * .0098 + q0 * .0145, q0, np.cross(n0, q0), n0, .0030 if k % 3 else .0042, .0014, .0012); k % 3 == 0 and lamp.add(*sharp(v, f), WW(v)[f.ravel()], zone=2)
OUT['zip'] = zip_; COVER['zip'] = none; OUT['gear'] = g_; COVER['gear'] = none; OUT['lights'] = lamp; COVER['lights'] = none
d_, _ = cKDTree(smid).query(jv); press = np.clip(1 - d_ / .034, 0, 1) * ~lin; jv2 = jv - jn * (press ** .5 * .0045)[:, None]; aoj = aoj * (1 - .45 * np.clip(1 - np.abs(d_ - .022) / .012, 0, 1) * ~lin); pv, pn = unpose(jv2, jn, wj, A50); band = (jv[:, 1] < HEM + .036) & (np.abs(jv[:, 0]) < .30) | (tj > LA - .080); deep = ~lin & (jv[:, 1] > HEM + .050) & (tj < LA - .075) & ((np.abs(jv[:, 0]) - (.056 + .026 * ss(HEM, 1.45, jv[:, 1])) > .040) | (jv[:, 2] < -.02)) & (np.hypot(jv[:, 0], jv[:, 2] + .03) > .135)
jk.add(pv, jf, wj, zone=np.where(lin | band, 1, 0), n=pn, ao=aoj, amount=np.where(deep, 1., 0.))      # amount 1 = well inside its edges: what lies right under it is left out (wardrobe.js 'gone')

# ================= BLACK EARRINGS: a small hoop and a stud, both ears =================
er = Item()
for s in (1, -1):
    e = hd([s * .0835, 1.6640, -.0205]); a = np.linspace(0, 2 * np.pi, 10, endpoint=False); q = np.linspace(0, 2 * np.pi, 4, endpoint=False); v = np.array([e + np.array([0, np.cos(x), np.sin(x)]) * (.0072 + .0017 * np.cos(y)) + np.array([1, 0, 0]) * .0021 * np.sin(y) for x in a for y in q]); f = np.array([x for i in range(10) for j in range(4) for x in ((i * 4 + j, (i + 1) % 10 * 4 + j, i * 4 + (j + 1) % 4), ((i + 1) % 10 * 4 + j, (i + 1) % 10 * 4 + (j + 1) % 4, i * 4 + (j + 1) % 4))]); m = trimesh.Trimesh(v, f, process=False); er.add(v, f if m.volume > 0 else f[:, ::-1], fixed(len(v), Head=1.))
    v, f = cyl(hd([s * .0860, 1.6735, -.0265]), [s, 0, 0], .0030, .004, 6); er.add(*sharp(v, f), fixed(f.size, Head=1.))
OUT['ear'] = er; COVER['ear'] = none
for k_, it_ in OUT.items():
    a_ = it_.arrays(); bad = [q for q in 'vnuwc' if not np.isfinite(a_[q]).all()]; bad and print('BAD', k_, bad)
if __name__ == '__main__': save(PUB + 'runner3_kit.glb', 'r3_', OUT, COVER)
