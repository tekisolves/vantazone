# SKREE, step 2: turns the plain griffin into Skree. Reads raw.json (dump.mjs), writes skree.json (build.mjs makes the .glb from it).
#   python3 tools/beast/sculpt.py raw.json skree.json
# Kept from the base model ("Griffin" by vinish.dev, CC BY 4.0): the body, legs, tail, skeleton and movement.
# Made here: the head and beak, wings, ruff, crest, claws, harness, and all the colour. Everything is in "griffin units" (the game scales him up).
#   x = his left (+) and right (-)     y = up     z = forward
import sys, json, numpy as np, trimesh, fast_simplification
from skimage import measure
from scipy.spatial import cKDTree
raw = json.load(open(sys.argv[1])); rnd = np.random.default_rng(7)
A = lambda *v: np.array(v, float)
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)

# ---------- COLOURS (linear light, the way the game's shader reads them) ----------
def lin(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
BLACK, SOOT, ASH = lin('#322e30'), lin('#4a4546'), lin('#716a69')     # his black: never pure, so the ink still shows on it
BONE, SNOW, SHADE = lin('#d6cfc6'), lin('#ece7df'), lin('#9b939a')    # his white: the same family as the Runner's pale fur
HORN, HORN2, CLAW = lin('#9a9088'), lin('#2a2629'), lin('#1d1a1d')    # beak and claws
IRON, IRON2, LEATHER, STEEL = lin('#3f3b3c'), lin('#7a7371'), lin('#3d2a22'), lin('#8a8790')
RED, HOT = lin('#d3142b'), lin('#ff5a4a')                              # his power (glows)

# ---------- 1. THE SKELETON, moved to its new places ----------
names = [b['name'] for b in raw['bones']]; ID = {n: i for i, n in enumerate(names)}; B0 = np.array([b['at'] for b in raw['bones']])
WIDE, SPAN = 1.42, 1.62                                               # how much broader he stands, how much longer the wings are
def warp(p):                                                          # wider, taller at the shoulder, neck carried high like an eagle
    p = np.array(p, float); x, y, z = p[..., 0], p[..., 1], p[..., 2]; up = ss(.62, 1.02, y)
    lift = .13 * ss(-.55, .35, z) * up + .27 * ss(.55, .92, z) * ss(.86, 1.10, y)
    return np.stack([x * WIDE, y + lift, z - .10 * ss(.55, .95, z) * ss(.86, 1.1, y)], -1)
B1 = warp(B0)
HEAD = B1[ID['Head']] + A(0, .05, 0); B1[ID['Head']] = HEAD; B1[ID['Jaw']] = HEAD + A(0, -.05, .17)
B1[ID['Neck2']] = (B1[ID['Neck1']] + HEAD) / 2 + A(0, .01, -.02)
for s, k in ((1, 'L'), (-1, 'R')):                                    # wing bones: shoulder, wrist, hand
    a = A(s * .20, 1.40, .30); B1[ID['Wing_Arm_' + k]] = a; B1[ID['Wing_Fore_' + k]] = a + A(s * .447, .361, -.10) * SPAN; B1[ID['Wing_Hand_' + k]] = a + A(s * .90, .66, -.32) * SPAN
    B1[ID['Ear_' + k]] = HEAD + A(s * .13, .19, .02)

# every finished piece goes in here: points, triangles, bones, weights, colour, what it is, and a small drawing guide (uv)
OUT = []
FUR, FEATHER, HARD = 0., 1., 2.                                        # what the shader draws on it: fur strokes, feather ink, nothing
def add(P, F, J, W, C, kind, uv=None, glow=False, tag='', eye=None):
    P = np.asarray(P, float); n = len(P); C = np.broadcast_to(C, (n, 3)); OUT.append(dict(P=P, F=np.asarray(F, int), J=np.broadcast_to(J, (n, 4)), W=np.broadcast_to(W, (n, 4)), C=np.array(C, float), K=np.full(n, float(kind)), UV=np.zeros((n, 2)) if uv is None else np.asarray(uv, float), glow=glow, tag=tag, E=np.ones(n) if eye is None else .1 + .7 * np.asarray(eye, float)))
def on(*bw): J = [ID[b] for b, _ in bw] + [0] * (4 - len(bw)); W = [w for _, w in bw] + [0.] * (4 - len(bw)); return J, W

# ---------- 2. THE BODY: same cat, twice the animal ----------
fur = raw['prims']['Fur']; P = np.array(fur['P']); F = np.array(fur['I']).reshape(-1, 3); J0 = np.array(fur['J'], int); W0 = np.array(fur['W'])
m = trimesh.Trimesh(P, F, process=False); q, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True); inv = inv.ravel(); first = np.zeros(len(q), int); first[inv] = np.arange(len(P)); T = inv[F]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
lab = trimesh.graph.connected_component_labels(trimesh.graph.face_adjacency(T), node_count=len(T))
T = T[~((q[T][:, :, 2].max(1) > .66) & (q[T][:, :, 1].min(1) > .93))]   # the old neck goes too: the new head brings its own
lab = trimesh.graph.connected_component_labels(trimesh.graph.face_adjacency(T), node_count=len(T))
keep = [l for l in np.unique(lab) if (lab == l).sum() in (1848, 1700, 1552) or 20000 < (lab == l).sum()]                    # body and four paws; the old head, ears and wing tubes go
body, bodyW = [], []
def dense(J, W): D = np.zeros((len(J), len(names))); np.add.at(D, (np.arange(len(J))[:, None], J), W); return D
DW = dense(J0[first], W0[first])
LEGS = {}
for side in 'LR':
    for f in ('Front', 'Hind'): LEGS[f + side] = [ID[f'{f}_{b}_{side}'] for b in ('Upper', 'Lower', 'Pastern', 'Paw')]
def bulk(p, D):
    p = warp(p); o = p.copy()
    ch = ss(-.35, .30, p[:, 2]) * (1 - ss(.72, .95, p[:, 2])) * ss(.62, .82, p[:, 1])                  # the chest: deep and wide
    cy = 1.12; o[:, 0] *= 1 + .34 * ch; o[:, 1] = cy + (p[:, 1] - cy) * (1 + .26 * ch * np.where(p[:, 1] < cy, 1.25, .55))
    hp = np.exp(-((p[:, 2] + .72) / .26) ** 2) * ss(.55, .8, p[:, 1]); o[:, 0] *= 1 + .16 * hp          # haunches
    for k, L in LEGS.items():
        w = D[:, L].sum(1); c = B1[L]; order = np.argsort(c[:, 1]); yy = p[:, 1]
        cx, cz = np.interp(yy, c[order, 1], c[order, 0]), np.interp(yy, c[order, 1], c[order, 2]); front = k.startswith('Front')
        fat = (1.42 if front else 1.26) * (1 - ss(.8, 1.15, yy)) + ss(.8, 1.15, yy); paw = 1 - ss(.10, .24, yy); s = fat + (1.62 - fat) * paw
        o[:, 0] += w * (cx + (p[:, 0] - cx) * s - p[:, 0]); o[:, 2] += w * (cz + (p[:, 2] - cz) * s - p[:, 2]); o[:, 1] += w * p[:, 1] * .22 * paw
    tail = D[:, [ID[f'Tail{i}'] for i in range(1, 7)]].sum(1); return o
Q = bulk(q, DW)
def patch(faces, budget, tag):                                         # thin a part out to its triangle budget, then hand the bone weights back to it
    u, t = np.unique(faces, return_inverse=True); t = t.reshape(-1, 3); p = Q[u]; full = trimesh.Trimesh(p, t, process=False)
    if budget < len(t): p2, t2 = fast_simplification.simplify(p.astype(np.float32), t.astype(np.int32), target_reduction=1 - budget / len(t), agg=3)
    else: p2, t2 = p, t
    near, _, tri = trimesh.proximity.closest_point(full, p2); b = np.clip(trimesh.triangles.points_to_barycentric(p[t[tri]], near), 0, 1); b /= b.sum(1, keepdims=True)
    D = (DW[u][t[tri]] * b[..., None]).sum(1); J = np.argsort(-D, 1)[:, :4]; W = np.take_along_axis(D, J, 1); W /= W.sum(1, keepdims=True); return np.asarray(p2, float), np.asarray(t2, int), J, W, D
for l in keep:
    f = T[lab == l]; big = len(f) > 20000; p, t, J, W, D = patch(f, 4900 if big else 300, 'body'); y, z, x = p[:, 1], p[:, 2], np.abs(p[:, 0])
    n = trimesh.Trimesh(p, t, process=False).vertex_normals; C = np.tile(BLACK, (len(p), 1))
    if big:
        top = ss(.2, .9, n[:, 1]); C = C + (SOOT - BLACK) * top[:, None] * .7                          # a little lighter along the back
        flank = np.sin(z * 25 + np.sin(y * 9) * 1.1 + x * 5); st = ss(.74, .93, flank) * ss(.72, .95, y) * (1 - ss(-.18, .02, z)) * ss(-1.02, -.86, z) * (1 - ss(1.22, 1.36, y))
        C = C + (ASH - C) * st[:, None] * .8                                                          # ghost stripes on the haunches: you only see them close up
        under = ss(.35, .8, -n[:, 1]) * ss(.62, .72, y) * (1 - ss(.35, .5, z)) * ss(-.6, -.4, z); C = C + (SHADE - C) * under[:, None] * .55
        leg = D[:, LEGS['FrontL'] + LEGS['FrontR']].sum(1) * (1 - ss(.30, .46, y)); C = C + (BONE - C) * ss(.35, .7, leg)[:, None]   # white forelegs
    else: C[:] = BONE if z.mean() > 0 else BLACK
    add(p, t, J, W, C, FUR, tag='body')
base = trimesh.util.concatenate([trimesh.Trimesh(o['P'], o['F'], process=False) for o in OUT[:1]]); baseO = OUT[0]; tree = cKDTree(baseO['P'])
def skin_like(p): _, i = tree.query(p); return baseO['J'][i], baseO['W'][i]   # soft things (belts) move with the skin under them
def rigid(c): J, W = skin_like([c]); return J[0], W[0]                         # hard things (plates) move as one piece

# ---------- 3. THE HEAD: sculpted like clay, then thinned out ----------
def sm(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)     # smooth join
def ell(p, c, r): r = A(*r); d = (p - A(*c)) / r; l = np.linalg.norm(d, axis=-1); return l * (l - 1) / (np.linalg.norm(d / r, axis=-1) + 1e-9)
def cap(p, a, b, ra, rb, flat=1.):                                     # a sausage that gets thinner; flat < 1 squeezes it sideways
    s = A(1 / flat, 1, 1); p, a, b = p * s, A(*a) * s, A(*b) * s; d = b - a; h = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - h[..., None] * d, axis=-1) - (ra + (rb - ra) * h)
def mirror(f): return lambda p: np.minimum(f(p), f(p * A(-1, 1, 1)))
def head(p):
    d = ell(p, (0, .055, .07), (.165, .160, .235)); d = sm(d, ell(p, (0, .035, .25), (.112, .108, .165)), .06)
    d = sm(d, mirror(lambda q: ell(q, (.085, -.035, .11), (.085, .095, .150)))(p), .05); d = sm(d, cap(p, (0, -.56, -.27), (0, -.03, -.02), .37, .160), .09)
    d = sm(d, mirror(lambda q: ell(q, (.300, -.60, -.20), (.165, .30, .25)))(p), .10)                                     # the shoulders, so the neck pours into the chest
    d = np.maximum(d, -mirror(lambda q: ell(q, (.150, .062, .245), (.060, .046, .078)))(p) ) * 1.                       # the eye sockets, cut deep
    d = sm(d, mirror(lambda q: cap(q, (.066, .082, .350), (.178, .142, .110), .030, .036))(p), .018); return d           # the brow: low in front, so he always looks like he has decided
def beak(p):
    d = cap(p, (0, .020, .300), (0, .036, .370), .084, .078, .84)
    for a, b, ra, rb, f in (((0, .036, .370), (0, .028, .440), .078, .062, .76), ((0, .028, .440), (0, -.012, .502), .062, .043, .66), ((0, -.012, .502), (0, -.075, .530), .043, .022, .58), ((0, -.075, .530), (0, -.128, .522), .022, .004, .58)): d = sm(d, cap(p, a, b, ra, rb, f), .018)
    d = np.maximum(d, -(p[..., 1] + .046 + 1.5 * np.clip(p[..., 2] - .455, 0, 1))); return d          # flat underneath, so there is a real mouth line; the hook hangs past it
def jaw(p): d = cap(p, (0, -.090, .185), (0, -.084, .350), .062, .040, .95); d = sm(d, cap(p, (0, -.084, .350), (0, -.074, .430), .040, .012, .80), .02); return np.maximum(d, p[..., 1] + .052)
def thin(v, t, budget):                                                # fewer triangles, same shape (a few passes, because the thinner stops early)
    for _ in range(8):
        if len(t) <= budget * 1.05: break
        v, t = fast_simplification.simplify(np.asarray(v, np.float32), np.asarray(t, np.int32), target_reduction=1 - budget / len(t), agg=9)
    return np.asarray(v, float), np.asarray(t, int)
def clay(f, lo, hi, budget, res=72):
    g = [np.linspace(lo[i], hi[i], max(12, int(res * (hi[i] - lo[i]) / max(np.subtract(hi, lo))))) for i in range(3)]; X = np.stack(np.meshgrid(*g, indexing='ij'), -1); v, t, _, _ = measure.marching_cubes(f(X), 0)
    v = v * A(*[h[1] - h[0] for h in g]) + A(*lo); mm = trimesh.Trimesh(v, t); mm.fix_normals(); return thin(mm.vertices, mm.faces, budget)
def neckbones(v):                                                      # which bones hold a point of the head or neck: by how far down the neck it is, so head, neck and chest feathers bend together
    v = np.atleast_2d(v); t = v[:, 1] * .904 + v[:, 2] * .427; D = np.zeros((len(v), len(names))); a, b, c = ss(-.24, -.06, t), ss(-.40, -.22, t), ss(-.56, -.38, t)
    D[:, ID['Head']] = a; D[:, ID['Neck2']] = (1 - a) * b; D[:, ID['Neck1']] = (1 - a) * (1 - b) * c; D[:, ID['Chest']] = (1 - a) * (1 - b) * (1 - c); J = np.argsort(-D, 1)[:, :4]; return J, np.take_along_axis(D, J, 1)
v, t = clay(head, (-.50, -1.0, -.72), (.50, .30, .46), 2000, 120); y, z, x = v[:, 1], v[:, 2], np.abs(v[:, 0])
J, W = neckbones(v)
C = np.tile(BLACK, (len(v), 1))   # black face
cheek = ss(-.012, .012, (-.02 - y) + .28 * (.18 - z)) * ss(.36, .33, z); cheek = np.clip(cheek, 0, 1) * (1 - ss(.05, .25, y + .42 + (z + .30) * .9 - .30) * ss(.10, -.02, z + .10) * ss(.16, .06, x)); cheek = cheek * (1 - ss(-.26, -.36, y) * ss(.17, .24, x)); C = C + (BONE - C) * cheek[:, None]                         # white throat and cheeks: a mask line from the mouth back
eyeline = np.exp(-(((y - .062) / .060) ** 2 + ((z - .245) / .095) ** 2)) * (x > .07); C = C + (HORN2 - C) * np.clip(eyeline * 1.3, 0, 1)[:, None]
add(v + HEAD, t, J, W, C, FUR, tag='head')
v, t = clay(beak, (-.13, -.16, .20), (.13, .16, .57), 620, 80); C = HORN + (HORN2 - HORN) * np.clip(ss(.40, .53, v[:, 2]) + ss(.0, -.09, v[:, 1]) * .7, 0, 1)[:, None]; cere = 1 - ss(.335, .350, v[:, 2] + .25 * (v[:, 1] - .04)); C = C + (HORN2 * 1.6 - C) * cere[:, None]
add(v + HEAD, t, *on(('Head', 1)), C, HARD, tag='beak')
v, t = clay(jaw, (-.10, -.18, .10), (.10, -.02, .51), 260, 60); add(v + HEAD, t, *on(('Jaw', 1)), HORN2 + (HORN - HORN2) * ss(.42, .30, v[:, 2])[:, None] * .7, HARD, tag='beak')
for s in (1, -1):                                                      # the eyes: a hot ember with a slit, set back under the brow
    c = HEAD + A(s * .112, .060, .258); look = unit(A(s * .80, .02, .60)); a = unit(np.cross(A(0, 1, 0), look)); b = np.cross(look, a); pts, cols, tri, er = [], [], [], []; R = 14
    for r, k in ((0, HORN2 * .3), (.20, HORN2 * .3), (.26, HOT), (.62, RED), (1., RED * .32)):
        for i in range(R): th = 2 * np.pi * i / R; ex, ey = np.cos(th) * r, np.sin(th) * r; slit = r <= .26; ey = min(ey, .16 - .50 * ex * -s); pts.append(c + a * .044 * ex * (.55 if slit else 1) + b * .036 * ey * (2.6 if slit else 1) + look * .022 * np.sqrt(max(0, 1 - min(1, r) ** 2))); cols.append(k); er.append(r)
    for k in range(4):
        for i in range(R): i0, i1 = k * R + i, k * R + (i + 1) % R; tri += [(i0, i0 + R, i1 + R), (i0, i1 + R, i1)]
    add(pts, tri, *on(('Head', 1)), np.array(cols), HARD, glow=True, tag='eye', eye=er)

# ---------- 4. FEATHERS ----------
# one feather: a pointed leaf along `d`, facing `n`, bent by `curl` (tips drop) and folded a little along its middle. uv.x = across (-1..1), uv.y = along (0..1)
# quill = [(bone, share), ..]: the feather's own bones. Its root stays with the arm, the further out you go the more it obeys the quill, so turning one bone BENDS the feather
def feather(root, d, n, length, width, col, bone, tip=None, curl=0., fold=.16, seg=4, point=.75, kind=FEATHER, both=None, tag='feather', quill=()):
    d = unit(A(*d)); n = unit(A(*n) - d * (A(*n) @ d)); s = np.cross(n, d); P, UV, F, C = [], [], [], []; tip = col if tip is None else tip
    for i in range(seg + 1):
        t = i / seg; w = width * (.55 + .45 * np.sin(min(1, t * 1.9) * np.pi / 2)) * (1 - max(0, (t - point) / (1 - point)) ** 1.6); mid = A(*root) + d * length * t + n * (curl * length * t * t)
        for e in ((-1, 0, 1) if i < seg else (0,)): P.append(mid + s * e * w / 2 - n * abs(e) * w * fold); UV.append((e, t)); C.append(col + (tip - col) * ss(.55, .72, t))
    for i in range(seg):
        a, b = i * 3, i * 3 + 3
        F += [(a, a + 1, b + 1), (a, b + 1, b), (a + 1, a + 2, b + 2), (a + 1, b + 2, b + 1)] if i < seg - 1 else [(a, a + 1, b), (a + 1, a + 2, b)]
    P, UV, C = np.array(P), np.array(UV), np.array(C); F = np.array(F)
    if np.cross(P[F[0][1]] - P[F[0][0]], P[F[0][2]] - P[F[0][0]]) @ n < 0: F = F[:, ::-1]
    J, W = bone if isinstance(bone, tuple) else on((bone, 1))
    if quill:
        top = sorted(zip(W, J), reverse=True)[:2]; sm = sum(w for w, _ in top); y = UV[:, 1] ** .6; give = sum(q for _, q in quill); J = [j for _, j in top] + [ID[b] for b, _ in quill] + [0] * (2 - len(quill)); W = np.stack([w / sm * (1 - y * give) for w, _ in top] + [y * q for _, q in quill] + [y * 0] * (2 - len(quill)), 1)
    add(P, F, J, W, C, kind, UV, tag=tag)
    if both is not None: add(P - n * .004, F[:, ::-1], J, W, np.tile(both, (len(P), 1)) if np.ndim(both) == 1 else both[0] + (both[1] - both[0]) * ss(.45, .6, UV[:, 1])[:, None], kind, UV, tag=tag)

# THE QUILLS: a bone for each long flight feather of the hand, and five for the broad ones behind the arm. world/mount/Quills.js bends, twists and spreads them
QUILLS = []; PARENT = {}
def quill(name, parent, at_, d, up, u, kind, shut=0, long=.3):                     # d = along the feather, up = the top of the wing, shut = how far it turns to lie with the others when the wing closes
    global B1; d = unit(d); up = unit(up - d * (up @ d)); ID[name] = len(names); names.append(name); B1 = np.vstack([B1, at_]); PARENT[name] = parent; QUILLS.append(dict(name=name, side=1 if name.endswith('L') else -1, kind=kind, u=float(u), shaft=d.round(4).tolist(), up=up.round(4).tolist(), shut=float(shut), long=float(long), at=np.round(at_, 4).tolist()))
def turned(d, to, up): d, to = unit(d - up * (d @ up)), unit(to - up * (to @ up)); return np.degrees(np.arctan2(np.cross(d, to) @ up, d @ to))
# THE WINGS. From above: black. From below: a broad white band he only shows when he opens them
for s, k in ((1, 'L'), (-1, 'R')):
    a, f, h = (B1[ID[f'Wing_{b}_{k}']] for b in ('Arm', 'Fore', 'Hand')); tip = h + unit(A(s * .74, .42, -.42)) * .80; line = [a, f, h, tip]; bones = [f'Wing_{b}_{k}' for b in ('Arm', 'Fore', 'Hand')]
    def at(t):                                                         # a point along the wing's front edge, 0 = shoulder .. 3 = tip, with its bones
        i = min(2, int(t)); u = t - i; q0, q1, q2, q3 = line[max(0, i - 1)], line[i], line[i + 1], line[min(3, i + 2)]; p = .5 * (2 * q1 + (q2 - q0) * u + (2 * q0 - 5 * q1 + 4 * q2 - q3) * u * u + (3 * q1 - q0 - 3 * q2 + q3) * u ** 3)
        w = [0, 0, 0]; b = .5 * ss(.75, 1, u) if i < 2 else 0; c = .5 * (1 - ss(0, .25, u)) if i > 0 else 0; w[i] = 1 - b - c
        if b: w[i + 1] += b
        if c: w[i - 1] += c
        return p, on(*[(bones[q], w[q]) for q in range(3)])
    along = unit(tip - a); back = unit(A(0, -.10, -1) - along * (A(0, -.10, -1) @ along)); up = unit(np.cross(back, along) * -s); up = up if up[1] > 0 else -up
    # the arm itself: a flat muscle that thins to the wrist
    R, N, P, F, Js, Ws = 8, 13, [], [], [], []
    for i in range(N):
        t = i / (N - 1) * 2.75; p, (J, W) = at(t); th = np.interp(t, [0, .5, 1, 2, 2.75], [.150, .110, .066, .040, .008])
        for j in range(R): g = 2 * np.pi * j / R; P.append(p + up * np.sin(g) * th * .50 + back * (np.cos(g) * th * 1.15 + th * .5)); Js.append(J); Ws.append(W)
    for i in range(N - 1):
        for j in range(R): x0, x1 = i * R + j, i * R + (j + 1) % R; F += [(x0, x1, x1 + R), (x0, x1 + R, x0 + R)]
    P, F = np.array(P), np.array(F); mm = trimesh.Trimesh(P, F, process=False)
    if (mm.face_normals[:R * 2] * (mm.triangles_center[:R * 2] - P[:R].mean(0))).sum() < 0: F = F[:, ::-1]
    add(P, F, np.array(Js), np.array(Ws), BLACK, FUR, tag='wing')
    fingers = [(i / 9, *at(2.02 + .92 * i / 9), back * (1 - .80 * (i / 9) ** 1.15) + along * (.42 + .75 * i / 9)) for i in range(10)]; broad = [(j / 4, *at(.16 + 1.86 * j / 4), back + along * (-.10 + .50 * (j / 4) ** 2)) for j in range(5)]
    for i, (u, p, b, d) in enumerate(fingers): quill(f'Quill_P{i}_{k}', f'Wing_Hand_{k}', p, d, up, u, 'finger', turned(d, fingers[0][3], up), 1.22 + .52 * np.sin(.35 + u * 2.3) - .20 * u)
    for j, (u, p, b, d) in enumerate(broad): quill(f'Quill_S{j}_{k}', f'Wing_{"Arm" if j < 2 else "Fore"}_{k}', p, d, up, u, 'broad', 0, .80 + .34 * u)
    def near(t, g):                                                    # the quills nearest to a point of the wing: for feathers that have none of their own
        if t >= 2.02: return [(f'Quill_P{int(np.clip(round((t - 2.02) / .92 * 9), 0, 9))}_{k}', g)]
        c = np.clip((t - .16) / 1.86 * 4, 0, 4); j = min(3, int(c)); return [(f'Quill_S{j}_{k}', g * (1 - c + j)), (f'Quill_S{j + 1}_{k}', g * (c - j))]
    # flight feathers: 10 long fingers at the hand, 15 broad ones behind the arm, each lying a little over the next
    for i in range(10):
        u = i / 9; p, b = at(2.02 + .92 * u); d = back * (1 - .80 * u ** 1.15) + along * (.42 + .75 * u); feather(p - up * .012 * i / 9, d, up + along * -.16, 1.22 + .52 * np.sin(.35 + u * 2.3) - .20 * u, .215 - .04 * u, SOOT, b, BLACK, curl=.10, seg=5, point=.60, both=(BONE, BLACK), tag='primary', quill=[(f'Quill_P{i}_{k}', 1)])
    for i in range(15):
        u = i / 14; p, b = at(.16 + 1.86 * u); d = back + along * (-.10 + .50 * u ** 2); feather(p - up * .010, d, up + along * -.14, .80 + .34 * u, .245, SOOT, b, BLACK, curl=-.05, seg=4, point=.80, both=(BONE, BLACK), tag='secondary', quill=near(.16 + 1.86 * u, 1))
    # coverts: three rows on top, so the arm melts into the wing, and one white row below
    for row, (n, L, w, off, lift, col, tc) in enumerate(((16, .46, .190, .10, .030, BLACK, SOOT), (15, .30, .160, .06, .052, SOOT, ASH), (13, .19, .140, .00, .066, BLACK, SOOT))):
        for i in range(n):
            u = (i + .5 * (row % 2)) / n; t = .10 + 2.70 * u; p, b = at(t); k2 = np.interp(t, [0, 2, 2.8], [1, .85, .55]); d = back + along * (.02 + .62 * ss(.55, 1, u)); feather(p + back * off * k2 + up * lift * k2, d, up + back * .12, L * k2, w * k2, col, b, tc, curl=-.16, seg=3, point=.62, tag='covert', quill=near(t, (.60, .30, .12)[row]))
    for i in range(13): u = i / 12; t = .15 + 2.45 * u; p, b = at(t); k2 = np.interp(t, [0, 2, 2.8], [1, .85, .6]); feather(p + back * .06 - up * .045, back + along * (.02 + .6 * ss(.55, 1, u)), -up, .40 * k2, .19 * k2, SHADE, b, BONE, curl=-.06, seg=3, point=.62, tag='covert', quill=near(t, .5))

# THE RUFF: a lion's mane made of an eagle's feathers. Big clumps, not hairs: that is what reads from far away (and on a small phone)
neck0, neck1 = HEAD + A(0, -.40, -.40), HEAD + A(0, -.03, -.03)
skin0 = [OUT[0], next(o for o in OUT if o['tag'] == 'head')]; baseO = dict(P=np.concatenate([o['P'] for o in skin0]), J=np.concatenate([o['J'] for o in skin0]), W=np.concatenate([o['W'] for o in skin0])); tree = cKDTree(baseO['P'])
hull = trimesh.util.concatenate([trimesh.Trimesh(o['P'], o['F'], process=False) for o in OUT if o['tag'] in ('body', 'head')]); ray = trimesh.ray.ray_pyembree.RayMeshIntersector(hull) if hasattr(trimesh.ray, 'ray_pyembree') else hull.ray
def surface(c, d):                                                     # walk outwards from the middle until the last skin we meet
    loc, _, _ = ray.intersects_location([c], [d], multiple_hits=True); return c + d * (max(np.linalg.norm(loc - c, axis=1)) if len(loc) else .2)
axis = unit(neck1 - neck0); sx = A(1, 0, 0); sy = unit(np.cross(axis, sx)); sy = sy if sy[1] > 0 else -sy
# THE HACKLES: feathers with a mood (world/mount/Hackles.js). A bone for each row of the neck: the back of it, each side, and the throat. She raises them row by row, from the head down
def boss(p): J_, W_ = tuple(q[0] for q in neckbones(p - HEAD)); return names[J_[int(np.argmax(W_))]]
def bossof(gs, rows):                                                   # the bone most of a group's feathers belong to
    D = {}
    for r_ in rows:
        c_ = neck0 + (neck1 - neck0) * ((1 - min(5, r_) / 5) * .92 + .02)
        for g_ in gs:
            J_, W_ = tuple(q[0] for q in neckbones(surface(c_, sx * np.sin(g_) + sy * np.cos(g_)) - HEAD)); [D.__setitem__(j, D.get(j, 0) + w) for j, w in zip(J_, W_)]
    return names[max(D, key=D.get)]
def part(g): a = np.degrees(np.arctan2(np.sin(g), np.cos(g))); return 'nape' if abs(a) < 42 else 'throat' if abs(a) > 122 else 'sideL' if a > 0 else 'sideR'
for r in range(6):
    c = neck0 + (neck1 - neck0) * ((1 - r / 5) * .92 + .02); u = r / 5
    for z, g in (('nape', 0), ('sideL', np.radians(80)), ('sideR', np.radians(-80)), ('throat', np.pi)):
        if z == 'throat' and r % 2: continue
        o = sx * np.sin(g) + sy * np.cos(g); p = surface(c, o); p = c + (p - c) * .93; quill(f'Hackle_{z}{r}', bossof(np.radians(dict(nape=(-30, 0, 30), sideL=(55, 80, 110), sideR=(-55, -80, -110), throat=(140, 180, 220))[z]), (r, r + 1) if z == 'throat' else (r,)), p, -axis + o * .5, o, u, z.rstrip('LR') if z != 'nape' else z, 0, .42)
def hackle(z, r): return [(f'Hackle_{z}{r - r % 2 if z == "throat" else r}', 1 if z == 'nape' else .72)]            # (the ruff keeps some of its old hold on the neck, so it stays closed over her shoulders)
for r in range(6):
    v = 1 - r / 5; n = [15, 17, 18, 18, 18, 17][r]; c = neck0 + (neck1 - neck0) * (v * .92 + .02)
    for i in range(n):
        g = 2 * np.pi * (i + .5 * (r % 2)) / n + rnd.normal(0, .05); o = sx * np.sin(g) + sy * np.cos(g); low = max(0, -np.cos(g)); p = surface(c, o); p = c + (p - c) * .965
        d = -axis * (1.0 + .1 * low) + o * (.50 + .12 * rnd.random()) + A(0, -.55 * low - .10, .10 * low); L = (.27 + .20 * (1 - v)) * (1 + .42 * low) * rnd.uniform(.88, 1.14); dark = np.cos(g) > .55 and r > 1
        bn = tuple(q[0] for q in neckbones(p - HEAD))
        c0, c1 = (SOOT, BLACK) if dark else (BONE, SNOW) if (i + r) % 3 else (SHADE, BONE); feather(p, d, o + axis * .25, L, L * .50, c0, bn, c1, curl=-.10, fold=.10, seg=3, point=.42, tag='ruff', quill=hackle(part(g), r))
    # the long dark ones down the back of the neck: you only notice them when they stand up
    for i in range(3 if r % 2 else 4):
        g = (i - (1 if r % 2 else 1.5)) * .30; o = sx * np.sin(g) + sy * np.cos(g); p = surface(c, o); p = c + (p - c) * .96; feather(p, -axis + o * .20, o, .40 + .03 * r, .13, BLACK, tuple(q[0] for q in neckbones(p - HEAD)), BONE if (i + r) % 2 else SOOT, curl=.04, fold=.18, seg=3, point=.36, tag='hackle', both=SOOT, quill=hackle('nape', r))
# the breastplate of feathers under it, and the crest: two long blades swept back, like a horned owl's
for r in range(6):                                                     # five rows, throat to breastbone, each over the one below
    n = [5, 7, 8, 9, 8, 7][r]
    for i in range(n):
        x = (i - (n - 1) / 2) * .092; y = 1.47 - r * .095
        if abs(x) < .10 and .93 < y < 1.17: continue                   # room for the ring
        p = surface(A(x * .5, y, .30), unit(A(x * .9, -.12, 1))); feather(p - A(0, 0, .015), (x * .5, -1, .16), (x * .9, .12, 1), .26, .130, BONE, tuple(q[0] for q in neckbones(p - HEAD)), SNOW if (i + r) % 2 else SHADE, curl=-.04, fold=.08, seg=3, point=.45, tag='ruff')
for s, k in ((1, 'L'), (-1, 'R')):
    for i, (dx, dy, dz, L, w) in enumerate(((.115, .175, .10, .40, .10), (.150, .155, .05, .32, .10), (.075, .195, .07, .30, .09), (.165, .110, -.02, .25, .10))): feather(HEAD + A(s * dx, dy, dz) * A(1, .93, 1), (s * (.30 + .1 * i), .46 - .16 * i, -1), (s * .35, 1, .3), L, w, BLACK, f'Ear_{k}', SOOT if i != 2 else BONE, curl=.14, fold=.16, seg=3, point=.40, tag='crest', both=BLACK)
for i in range(5):
    z = .06 - i * .085; p = surface(HEAD + A(0, 0, z), A(0, 1, 0)); quill(f'Hackle_crown{i}', 'Head', p - A(0, .012, 0), A(0, .30, -1), A(0, 1, .3), i / 4, 'crown', 0, .26)
    feather(p - A(0, .012, 0), (0, .30, -1), (0, 1, .3), .24 + .03 * i, .105, BLACK, 'Head', SOOT, curl=-.05, seg=3, point=.38, tag='crest', both=SOOT, quill=[(f'Hackle_crown{i}', 1)])
# THE RIDGE: a low line of feathers down her back, behind the saddle. Flat, you hardly see it
for i in range(7):
    z = -.44 - i * .105; bn = 'Spine' if z > -.60 else 'Hips'; p = surface(A(0, .95, z), A(0, 1, 0)) - A(0, .012, 0); quill(f'Hackle_ridge{i}', bn, p, A(0, .10, -1), A(0, 1, .1), i / 6, 'ridge', 0, .28)
    for e in (-1, 0, 1): q = surface(A(e * .045, .95, z - abs(e) * .03), A(e * .10, 1, 0)) - A(0, .012, 0); feather(q, (e * .22, .10, -1), (e * .3, 1, .1), (.30 - .014 * i) * (1 - .22 * abs(e)), .095, BLACK, bn, BONE if e == 0 and i % 2 else SOOT, curl=.02, fold=.16, seg=3, point=.38, tag='hackle', both=SOOT, quill=[(f'Hackle_ridge{i}', 1)])
# the tail: a lion's tuft made of feathers, white at the ends; and rough feathering behind the elbows and hocks
tb = [B1[ID[f'Tail{i}']] for i in range(1, 7)]; te = tb[5] + unit(tb[5] - tb[4]) * .10; td = unit(te - tb[4])
for i in range(6): g = 2 * np.pi * i / 6; o = A(np.cos(g), np.sin(g), 0); quill(f'Hackle_tuft{i}', 'Tail6', tb[4] + (te - tb[4]) * .5 + o * .028, td + o * .36, o, i / 5, 'tuft', 0, .34)
for r in range(3):
    for i in range(6): g = 2 * np.pi * (i + .5 * r) / 6; o = A(np.cos(g), np.sin(g), 0); p = tb[4] + (te - tb[4]) * (.15 + .33 * r) + o * .028; feather(p, td + o * (.42 - .08 * r), o, .36 - .02 * r, .13, BLACK, on(('Tail6', .6), ('Tail5', .4)) if r == 0 else 'Tail6', BONE, curl=.04, fold=.08, seg=3, point=.45, tag='tail', both=SOOT, quill=[(f'Hackle_tuft{i}', .5), (f'Hackle_tuft{(i + r % 2) % 6}', .5)])
for k in 'LR':
    s = 1 if k == 'L' else -1
    for f, bone, y0, dy, n, col, tc in (('Front', 'Lower', .66, .085, 4, BLACK, SOOT), ('Hind', 'Lower', .44, .07, 3, BLACK, SOOT)):
        L = LEGS[f + k]; c = B1[L]; order = np.argsort(c[:, 1])
        for i in range(n):
            y = y0 - i * dy; cc = A(np.interp(y, c[order, 1], c[order, 0]), y, np.interp(y, c[order, 1], c[order, 2]))
            for e in (-.5, .5): d0 = unit(A(e * .8, 0, -1)); loc, _, _ = ray.intersects_location([cc], [d0], multiple_hits=False); p = loc[0] if len(loc) else cc + d0 * .07; feather(p - d0 * .015, (e * .35, -.62, -.75), d0 + A(0, .5, 0), .20 - .015 * i, .095, col, f'{f}_{"Lower" if f == "Front" and y > .3 else "Lower"}_{k}' if f == 'Front' else f'Hind_Lower_{k}', tc, curl=-.06, fold=.10, seg=3, point=.4, tag='legs', both=col)

for k in 'LR':
    c = B1[LEGS['Front' + k]]; order = np.argsort(c[:, 1])
    for r, (y, n) in enumerate(((.40, 11), (.50, 11))):
        cc = A(np.interp(y, c[order, 1], c[order, 0]), y, np.interp(y, c[order, 1], c[order, 2]))
        for i in range(n): g = 2 * np.pi * (i + .5 * r) / n; d0 = A(np.cos(g), 0, np.sin(g)); loc, _, _ = ray.intersects_location([cc], [d0], multiple_hits=False); p = loc[0] if len(loc) and np.linalg.norm(loc[0] - cc) < .22 else cc + d0 * .12; feather(p - d0 * .006, d0 * .22 + A(0, -1, 0), d0, .19 + .03 * (i % 2), .098, SOOT, f'Front_Lower_{k}', BLACK, curl=.02, fold=.08, seg=3, point=.4, tag='legs')

# ---------- 5. CLAWS ----------
def cone(path, rad, col, bone, R=5, tag='claw'):
    P, F = [], []; path = np.array(path)
    for i, p in enumerate(path[:-1]):
        d = unit(path[i + 1] - p); a = unit(np.cross(d, A(1, .01, 0))); b = np.cross(d, a)
        for j in range(R): g = 2 * np.pi * j / R; P.append(p + (a * np.cos(g) + b * np.sin(g)) * rad[i])
    P.append(path[-1]); n = len(path) - 1
    for i in range(n - 1):
        for j in range(R): x0, x1 = i * R + j, i * R + (j + 1) % R; F += [(x0, x1, x1 + R), (x0, x1 + R, x0 + R)]
    F += [((n - 1) * R + j, (n - 1) * R + (j + 1) % R, n * R) for j in range(R)]; P, F = np.array(P), np.array(F); mm = trimesh.Trimesh(P, F, process=False)
    if (mm.face_normals[0] * (mm.triangles_center[0] - path[0])).sum() < 0: F = F[:, ::-1]
    add(P, F, *on((bone, 1)), col, HARD, tag=tag)
for o in [o for o in OUT if o['tag'] == 'body'][1:]:
    p = o['P']; k = 'L' if p[:, 0].mean() > 0 else 'R'; f = 'Front' if p[:, 2].mean() > 0 else 'Hind'; xs = np.linspace(p[:, 0].min(), p[:, 0].max(), 9)[1::2]; front = p[:, 2].max()
    for i, x in enumerate(xs): near = p[np.abs(p[:, 0] - x) < .035]; zf = near[:, 2].max(); cone([(x, .062, zf - .045), (x, .078, zf + .012), (x, .052, zf + .062), (x, .004, zf + .082)], [.022, .021, .013], CLAW, f'{f}_Paw_{k}')

# ---------- 6. THE WARDEN'S HARNESS: black war iron, worn leather, crimson lines that light with him ----------
hull = trimesh.util.concatenate([trimesh.Trimesh(o['P'], o['F'], process=False) for o in OUT if o['tag'] in ('body', 'head')]); ray = trimesh.ray.ray_pyembree.RayMeshIntersector(hull) if hasattr(trimesh.ray, 'ray_pyembree') else hull.ray
def strap(path, nor, width, thick, col, line=None, closed=False, metal=False):        # a belt that lies on him: path = points on the skin, nor = outwards
    path, nor = np.array(path), unit(np.array(nor)); n = len(path); tan = np.gradient(path, axis=0) if not closed else np.roll(path, -1, 0) - np.roll(path, 1, 0); side = unit(np.cross(nor, tan)); P, F, G, GF = [], [], [], []
    for i in range(n):
        for a, h in ((-.5, -.4), (-.42, 1), (.42, 1), (.5, -.4)): P.append(path[i] + side[i] * a * width + nor[i] * h * thick)
        if line: G += [path[i] + side[i] * a * line + nor[i] * (thick + .004) for a in (-.5, .5)]
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for a in range(3): F += [(i * 4 + a, i * 4 + a + 1, j * 4 + a + 1), (i * 4 + a, j * 4 + a + 1, j * 4 + a)]
        GF += [(i * 2, i * 2 + 1, j * 2 + 1), (i * 2, j * 2 + 1, j * 2)]
    P, F = np.array(P), np.array(F); fn = np.cross(P[F[2][1]] - P[F[2][0]], P[F[2][2]] - P[F[2][0]])
    flip = fn @ nor[0] < 0; F = F[:, ::-1] if flip else F; add(P, F, *skin_like(P), col, HARD, tag='harness')
    if line: G = np.array(G); GF = np.array(GF); GF = GF[:, ::-1] if np.cross(G[GF[0][1]] - G[GF[0][0]], G[GF[0][2]] - G[GF[0][0]]) @ nor[0] < 0 else GF; add(G, GF, *skin_like(G), RED, HARD, glow=True, tag='line')
def hoop(c, ax, n, off=.012):                                         # a ring round his body, square to `ax`
    ax = unit(A(*ax)); u = unit(np.cross(ax, A(0, 0, 1) if abs(ax[2]) < .9 else A(1, 0, 0))); w = np.cross(ax, u); pts, no = [], []
    for i in range(n): g = 2 * np.pi * i / n; d = u * np.cos(g) + w * np.sin(g); loc, _, _ = ray.intersects_location([c], [d], multiple_hits=True); pts.append(loc[np.argmax(np.linalg.norm(loc - c, axis=1))] + d * off if len(loc) else None); no.append(d)
    r = [np.linalg.norm(p - c) if p is not None else np.nan for p in pts]; r = np.array(r); bad = np.isnan(r); r[bad] = np.nanmean(r); r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2); return np.array([c + no[i] * r[i] for i in range(n)]), np.array(no)
girth, gn = hoop(A(0, 1.10, -.02), (0, .10, 1), 30); strap(girth, gn, .105, .016, LEATHER, closed=True); strap(girth + gn * .012, gn, .040, .010, IRON, line=.012, closed=True)
second, sn = hoop(A(0, 1.10, -.30), (0, -.06, 1), 28); strap(second, sn, .070, .014, LEATHER, closed=True)
# spine plates, big at the shoulders and smaller towards the hips. Each one overlaps the next like a lobster's tail
def plate(c, fw, n, L, w, h, col, bone=None, glow=True):
    fw = unit(A(*fw)); n = unit(A(*n) - fw * (A(*n) @ fw)); s = np.cross(n, fw); P = []; prof = ((-.5, .62, 0), (-.34, .95, 1), (.22, 1., 1), (.5, .34, .55))
    for t, k, up in prof:
        for e, dip in ((-1, .55), (-.62, .06), (0, -.10), (.62, .06), (1, .55)): P.append(c + fw * t * L + s * e * w * k / 2 + n * h * (up - dip * (1.4 if abs(e) == 1 else 1)))
    F = [q for i in range(3) for j in range(4) for q in ((i * 5 + j, i * 5 + j + 1, i * 5 + j + 6), (i * 5 + j, i * 5 + j + 6, i * 5 + j + 5))]; P, F = np.array(P), np.array(F)
    if np.cross(P[F[8][1]] - P[F[8][0]], P[F[8][2]] - P[F[8][0]]) @ n < 0: F = F[:, ::-1]
    sk = on((bone, 1)) if bone else rigid(c); C = np.tile(col, (20, 1)); C[[1, 2, 3]] = STEEL * .8; C[15:] = IRON2; add(P, F, *sk, C, HARD, tag='harness')
    if glow: G = np.array([c + fw * t * L + s * e * w * .5 + n * h * 1.16 for t, e in ((-.22, 0), (-.02, .10), (-.02, -.10), (.34, 0))]); GF = np.array([(0, 1, 2), (1, 3, 2)]); GF = GF[:, ::-1] if np.cross(G[1] - G[0], G[2] - G[0]) @ n < 0 else GF; add(G, GF, *sk, RED, HARD, glow=True, tag='line')
for i in range(5):
    z = -.235 - i * .112; loc, _, _ = ray.intersects_location([A(0, 1.0, z)], [A(0, 1, 0)], multiple_hits=True); y = loc[:, 1].max() if len(loc) else 1.4; plate(A(0, y + .010, z), (0, .10, -1), (0, 1, 0), .170, .22 - .017 * i, .046, IRON)
# the breast ring and the two straps that hold it
loc, _, _ = ray.intersects_location([A(0, .96, .2)], [A(0, -.04, 1)], multiple_hits=True); ringc = loc[np.argmax(loc[:, 2])] + A(0, 0, .075)
for rr, tk, col, gl in ((.082, .017, IRON2, False), (.060, .006, RED, True)):
    P, F = [], []; R, S = 16, 5
    for i in range(R):
        g = 2 * np.pi * i / R; o = A(np.cos(g), np.sin(g), 0)
        for j in range(S): h = 2 * np.pi * j / S; P.append(ringc + o * (rr + np.cos(h) * tk) + A(0, 0, 1) * np.sin(h) * tk)
    for i in range(R):
        for j in range(S): a0, a1, b0, b1 = i * S + j, i * S + (j + 1) % S, ((i + 1) % R) * S + j, ((i + 1) % R) * S + (j + 1) % S; F += [(a0, b0, b1), (a0, b1, a1)]
    add(P, F, *on(('Chest', 1)), col, HARD, glow=gl, tag='line' if gl else 'harness')
def run(a, b, n, c0, off=.012):                                       # a strap from a to b, laid on the skin (rays from the middle line)
    pts, no = [], []
    for i in range(n): p = A(*a) + (A(*b) - A(*a)) * i / (n - 1); c = A(0, c0, p[2] - .05 if p[2] > .4 else p[2]); d = unit(p - c); loc, _, _ = ray.intersects_location([c], [d], multiple_hits=True); pts.append((loc[np.argmax(np.linalg.norm(loc - c, axis=1))] if len(loc) else p) + d * off); no.append(d)
    return pts, no
for s, k in ((1, 'L'), (-1, 'R')):
    pt, no = run((s * .10, .96, ringc[2] - .05), (s * .40, 1.12, -.02), 11, 1.08); strap(pt, no, .075, .015, LEATHER, line=None); strap(np.array(pt) + np.array(no) * .010, no, .026, .010, IRON, line=.009)
    # the owner's mark on the shoulder: an iron disc with the Warden's eye, watching
    c, o = np.array(pt[5]), unit(np.array(no[5])); a = unit(np.cross(A(0, 1, 0), o)); b = np.cross(o, a); R = 14; P = [c + o * .034] + [c + (a * np.cos(g) + b * np.sin(g)) * r + o * h for r, h in ((.070, .034), (.088, .008)) for g in np.arange(R) * 2 * np.pi / R]; F = [(0, 1 + i, 1 + (i + 1) % R) for i in range(R)] + [q for i in range(R) for q in ((1 + i, 1 + R + i, 1 + R + (i + 1) % R), (1 + i, 1 + R + (i + 1) % R, 1 + (i + 1) % R))]
    sk = rigid(c); F = np.array(F); P = np.array(P); F = F[:, ::-1] if np.cross(P[F[0][1]] - P[0], P[F[0][2]] - P[0]) @ o < 0 else F; add(P, F, *sk, np.array([IRON2] * (1 + R) + [IRON] * R), HARD, tag='harness')
    G, GF = [], []
    def rib(pts, w):
        pts = np.array(pts); tn = unit(np.gradient(pts, axis=0)); sd = np.stack([-tn[:, 1], tn[:, 0]], 1); i0 = len(G)
        for q, e in zip(pts, sd):
            for u in (-.5, .5): v2 = q + e * w * u; G.append(c + a * v2[0] + b * v2[1] + o * .040)
        GF.extend(z for i in range(len(pts) - 1) for z in ((i0 + 2 * i, i0 + 2 * i + 1, i0 + 2 * i + 3), (i0 + 2 * i, i0 + 2 * i + 3, i0 + 2 * i + 2)))
    th = np.linspace(-1, 1, 8); rib(np.stack([th * .052, (1 - th ** 2) * .030], 1), .008); rib(np.stack([th * .052, -(1 - th ** 2) * .030], 1), .008); rib([(0, .022), (0, -.022)], .014)
    G, GF = np.array(G), np.array(GF); bad = np.einsum('ij,j->i', np.cross(G[GF[:, 1]] - G[GF[:, 0]], G[GF[:, 2]] - G[GF[:, 0]]), o) < 0; GF[bad] = GF[bad][:, ::-1]; add(G, GF, *rigid(c), RED, HARD, glow=True, tag='line')
# THE SMALL HANDLE, left side, at a child's height. The Warden fitted it when the Runner was four. Nobody mentions it
i = int(np.argmin([np.linalg.norm(p - A(.45, 1.02, 0)) for p in girth])); c, o = girth[i] + gn[i] * .02, gn[i]; e = unit(np.cross(o, A(0, 1, 0))); arc = [c + e * .062 * np.cos(g) + o * .070 * np.sin(g) for g in np.linspace(np.pi, 0, 7)]
P, F = [], []
for q, p in enumerate(arc):
    r = unit(p - c + o * .001)
    for j in range(5): h = 2 * np.pi * j / 5; P.append(p + (r * np.cos(h) + A(0, 1, 0) * np.sin(h)) * .012)
for q in range(6):
    for j in range(5): a0, a1 = q * 5 + j, q * 5 + (j + 1) % 5; F += [(a0, a1, a1 + 5), (a0, a1 + 5, a0 + 5)]
P, F = np.array(P), np.array(F); mm = trimesh.Trimesh(P, F, process=False); F = F[:, ::-1] if (mm.face_normals[0] * (mm.triangles_center[0] - arc[0])).sum() < 0 else F; add(P, F, *skin_like(np.tile(c, (len(P), 1))), LEATHER * 1.9, HARD, tag='handle')

# ---------- 6b. THE SADDLE. A person is 1.8 m and Skree's back is 4 m wide, so nobody can straddle it: the Watch built a narrow seat, like a
# motorbike's, on an iron frame along his spine. 0.2 units = 1 m of rider
def box(sections, col, bone, tag='saddle', glow=False):               # a solid drawn through cross-sections: (middle, half width, half height), front to back
    P, F = [], []
    for c, w, h in sections: P += [A(*c) + A(x * w, y * h, 0) for x, y in ((-1, -.7), (-.7, 1), (.7, 1), (1, -.7), (.6, -1), (-.6, -1))]
    n = len(sections)
    for i in range(n - 1):
        for j in range(6): a, b = i * 6 + j, i * 6 + (j + 1) % 6; F += [(a, b, b + 6), (a, b + 6, a + 6)]
    for e, flip in ((0, 1), ((n - 1) * 6, 0)): F += [((e, e + j, e + j + 1) if flip else (e, e + j + 1, e + j)) for j in range(1, 5)]
    P, F = np.array(P), np.array(F); mm = trimesh.Trimesh(P, F, process=False); F = F[:, ::-1] if mm.volume < 0 else F; add(P, F, *on((bone, 1)), col, HARD, glow=glow, tag='line' if glow else tag)
def rod(a, b, rad, col, bone, R=6, glow=False):
    a, b = A(*a), A(*b); d = unit(b - a); u = unit(np.cross(d, A(.3, 1, .2))); w = np.cross(d, u); P = [q + (u * np.cos(g) + w * np.sin(g)) * rad for q in (a, b) for g in np.arange(R) * 2 * np.pi / R] + [a, b]; F = [t for j in range(R) for t in ((j, (j + 1) % R, R + (j + 1) % R), (j, R + (j + 1) % R, R + j), (2 * R, (j + 1) % R, j), (2 * R + 1, R + j, R + (j + 1) % R))]
    P, F = np.array(P), np.array(F); mm = trimesh.Trimesh(P, F, process=False); F = F[:, ::-1] if mm.volume < 0 else F; add(P, F, *on((bone, 1)), col, HARD, glow=glow, tag='line' if glow else 'saddle')
def back_y(x, z): loc, _, _ = ray.intersects_location([A(x, .95, z)], [A(0, 1, 0)], multiple_hits=True); return loc[:, 1].max() if len(loc) else 1.4
SEAT = 'Spine'; Z = .03; top = max(back_y(0, Z + d) for d in (-.1, 0, .1))
# the blanket: dark cloth with an iron hem, lying on his back
gx, gz = np.linspace(-.27, .27, 9), np.linspace(.20, -.17, 6); P = np.array([(x, back_y(x, z) + .016 - .010 * (abs(x) > .26), z) for z in gz for x in gx]); F = np.array([t for i in range(5) for j in range(8) for t in ((i * 9 + j, i * 9 + j + 1, i * 9 + j + 10), (i * 9 + j, i * 9 + j + 10, i * 9 + j + 9))]); F = F if np.cross(P[F[0][1]] - P[F[0][0]], P[F[0][2]] - P[F[0][0]])[1] > 0 else F[:, ::-1]
C = np.array([IRON if j in (0, 8) or i in (0, 5) else lin('#3a1218') for i in range(6) for j in range(9)]); add(P, F, *skin_like(P), C, HARD, tag='saddle')
box([((0, top + .020, Z + .155), .050, .022), ((0, top + .030, Z + .10), .085, .030), ((0, top + .030, Z - .10), .085, .030), ((0, top + .018, Z - .155), .055, .022)], IRON, SEAT)                        # the frame on his spine
box([((0, top + .115, Z + .125), .020, .030), ((0, top + .098, Z + .075), .032, .036), ((0, top + .088, Z), .044, .038), ((0, top + .096, Z - .065), .050, .040), ((0, top + .125, Z - .100), .046, .050), ((0, top + .140, Z - .118), .036, .044)], LEATHER * 1.5, SEAT)   # the seat, raised behind him so speed can't slide him off
box([((0, top + .150, Z + .165), .016, .014), ((0, top + .135, Z + .125), .026, .030), ((0, top + .075, Z + .105), .030, .040)], IRON2, SEAT)                                                          # the console
for s2 in (1, -1):
    rod((s2 * .012, top + .150, Z + .135), (s2 * .062, top + .158, Z + .118), .0075, STEEL * .7, SEAT); rod((s2 * .040, top + .155, Z + .126), (s2 * .064, top + .159, Z + .117), .0105, LEATHER, SEAT)      # the grips
    rod((s2 * .040, top + .035, Z + .02), (s2 * .092, top + .032, Z + .015), .0085, STEEL * .7, SEAT)                                                                                                     # the foot pegs
    rod((s2 * .098, top + .045, Z + .10), (s2 * .098, top + .045, Z - .13), .019, IRON2, SEAT); rod((s2 * .099, top + .050, Z + .075), (s2 * .099, top + .050, Z - .105), .0205, RED, SEAT, glow=True)       # vanta cells: they brighten with his power
    rod((s2 * .098, top + .045, Z + .13), (s2 * .098, top + .045, Z + .072), .026, IRON, SEAT); rod((s2 * .098, top + .045, Z - .100), (s2 * .098, top + .045, Z - .16), .027, IRON, SEAT); rod((s2 * .098, top + .045, Z - .150), (s2 * .098, top + .045, Z - .163), .019, HOT, SEAT, glow=True)
box([((0, top + .1655, Z + .160), .010, .001), ((0, top + .1665, Z + .130), .016, .001)], HOT, SEAT, glow=True)   # the console's screen
SEAT_AT = A(0, top + .128, Z - .010)                                   # where the rider sits (skree.js reads this)

# ---------- 6c. WATCH TECH: armour on the wings and legs, and an ear-piece. Same iron, same crimson lines
def shell(c, ax, front, rad, L, col, bone, arc=1.9, taper=.86, line=True):          # a curved plate wrapped round the front of a limb. ax = along the limb, front = where it faces
    ax = unit(A(*ax)); f = unit(A(*front) - ax * (A(*front) @ ax)); sd = np.cross(ax, f); P = []; G = []; gs = np.linspace(-arc, arc, 6)
    for t, k in ((-.5, .97), (-.38, 1.10), (.30, 1.06 * taper + .08), (.5, .90 * taper)):
        for g in gs: P.append(c + ax * t * L + (f * np.cos(g) + sd * np.sin(g)) * rad * k)
    F = [q for i in range(3) for j in range(5) for q in ((i * 6 + j, i * 6 + j + 1, i * 6 + j + 7), (i * 6 + j, i * 6 + j + 7, i * 6 + j + 6))]; P, F = np.array(P), np.array(F); fn = np.cross(P[F[14][1]] - P[F[14][0]], P[F[14][2]] - P[F[14][0]]); F = F if fn @ f > 0 else F[:, ::-1]
    C = np.tile(col, (24, 1)); C[6:12] = IRON2; add(P, F, *on((bone, 1)), C, HARD, tag='armour')
    if line: w = rad * .10; G = np.array([c + ax * t * L + f * rad * k + sd * e for t, k in ((-.30, 1.17), (.36, 1.08 * taper + .10)) for e in (-w, w)]); GF = np.array([(0, 1, 3), (0, 3, 2)]); GF = GF if np.cross(G[1] - G[0], G[3] - G[0]) @ f > 0 else GF[:, ::-1]; add(G, GF, *on((bone, 1)), RED, HARD, glow=True, tag='line')
for s2, k in ((1, 'L'), (-1, 'R')):
    q = [B1[ID[f'Wing_{b}_{k}']] for b in ('Arm', 'Fore', 'Hand')]; end = q[2] + unit(A(s2 * .74, .42, -.42)) * .80
    for (a, b, bone, r0, r1), n in zip(((q[0], q[1], f'Wing_Arm_{k}', .150, .100), (q[1], q[2], f'Wing_Fore_{k}', .100, .066), (q[2], end, f'Wing_Hand_{k}', .066, .034)), (4, 4, 3)):
        ax = unit(b - a); up = unit(np.cross(ax, A(0, 0, 1)) * s2); up = up if up[1] > 0 else -up
        for i in range(n): t = (i + (1.0 if bone.startswith('Wing_Arm') else .55)) / (n + .4); rr = r0 + (r1 - r0) * t; c = a + (b - a) * t - A(0, 0, 1) * rr * .42; shell(c, ax, A(0, 0, 1) + up * .35, rr * 1.10, np.linalg.norm(b - a) / n * .86, IRON, bone, arc=1.25)
    # the wrist vent: where his power pours out at speed
    w = q[2] + A(0, 0, -.02); ax = unit(q[2] - q[1]); up = unit(np.cross(ax, A(0, 0, 1)) * s2); up = up if up[1] > 0 else -up
    rod(w + up * .055 + A(0, 0, .10), w + up * .060 + A(0, 0, -.12), .034, IRON2, f'Wing_Hand_{k}', R=7); rod(w + up * .060 + A(0, 0, -.115), w + up * .060 + A(0, 0, -.126), .025, HOT, f'Wing_Hand_{k}', R=7, glow=True)
    # leg armour: two plates down each foreleg, one on each hock
    c = B1[LEGS['Front' + k]]; o = np.argsort(c[:, 1])
    for y, L, bone in ((.36, .15, 'Lower'), (.23, .13, 'Lower')): shell(A(np.interp(y, c[o, 1], c[o, 0]), y, np.interp(y, c[o, 1], c[o, 2]) + .012), (0, -1, .05), (0, 0, 1), .128, L, IRON, f'Front_{bone}_{k}', arc=1.15)
    c = B1[LEGS['Hind' + k]]; a, b = c[1], c[2]; shell(a + (b - a) * .52 + A(0, .03, .03), b - a, (0, 1, 1), .125, .20, IRON, f'Hind_Lower_{k}', arc=1.1)
    # the ear-piece: how the Watch talks to him. A disc behind the eye and a thin blade of aerial
    e = HEAD + A(s2 * .158, .065, .085); shell(e, (0, -.25, -1), (s2, .15, 0), .050, .10, IRON2, 'Head', arc=.9); rod(e + A(s2 * .030, .02, -.03), e + A(s2 * .075, .11, -.30), .0065, IRON, 'Head', R=5); rod(e + A(s2 * .066, .092, -.24), e + A(s2 * .076, .112, -.305), .0085, RED, 'Head', R=5, glow=True)

# ---------- 7. THE SEALS on his forehead: drawn lines, laid on the skull ----------
hull = trimesh.Trimesh(*[next(o for o in OUT if o['tag'] == 'head')[k] for k in ('P', 'F')], process=False)
def seal(pts, w):                                                     # pts = (sideways, along): along runs from between the eyes, up and back
    pts = np.array(pts, float); s = [np.linspace(0, 1, 9)]; k = np.linspace(0, len(pts) - 1, 9); pts = np.stack([np.interp(k, range(len(pts)), pts[:, i]) for i in (0, 1)], 1); tn = unit(np.gradient(pts, axis=0)); sd = np.stack([-tn[:, 1], tn[:, 0]], 1); G = []
    for i, (q, e) in enumerate(zip(pts, sd)):
        fat = w * (.25 + .75 * np.sin(np.pi * i / 8) ** .6)            # swells and runs out, like every other pen line in the game
        for u in (-.5, .5): v2 = q + e * fat * u; z = .30 - v2[1]; o0 = HEAD + A(v2[0], .5, z); loc, _, _ = hull.ray.intersects_location([o0], [A(0, -1, 0)], multiple_hits=False); G.append((loc[0] if len(loc) else HEAD + A(v2[0], .15, z)) + A(0, .008, .004))
    GF = np.array([z for i in range(8) for z in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))]); G = np.array(G); bad = np.cross(G[GF[:, 1]] - G[GF[:, 0]], G[GF[:, 2]] - G[GF[:, 0]])[:, 1] < 0; GF[bad] = GF[bad][:, ::-1]; add(G, GF, *on(('Head', 1)), RED, HARD, glow=True, tag='seal')
seal([(0, -.03), (0, .10), (0, .21)], .020)                            # the stem
for r, (y0, w, d) in enumerate(((.02, .045, .06), (.075, .070, .075), (.135, .088, .085))):
    for s in (1, -1): seal([(s * .014, y0), (s * w * .7, y0 + d * .35), (s * w, y0 + d)], .015)

# ---------- 7b. THE WATCH'S FOLDING ARMOUR: plates that come out of the harness and the ear-pieces, and go back in (world/mount/Armour.js moves them).
# Few and well placed: the ruff, the crest, the flames and the forehead seals stay in sight. Each plate is cut to the skin under it, so it always fits
PLATES = []; BASE = OUT; OUT = []
def cast(tags): h = trimesh.util.concatenate([trimesh.Trimesh(o['P'], o['F'], process=False) for o in BASE if o['tag'] in tags]); return trimesh.ray.ray_pyembree.RayMeshIntersector(h) if hasattr(trimesh.ray, 'ray_pyembree') else h.ray
def armour(group, order, ray, mid, z0, z1, a0, a1, side, bone, stow, hinge, swing, off=.022, nz=4, na=4, col=None, line=None, lame=False):
    # a patch of the skin seen from the line `mid`: from z0 to z1 along him, from angle a0 to a1 round him (0 = straight up, 90 = out to the side).
    # order = when it comes out (0 first, 1 last). stow = where it hides, hinge = the axis it folds round, swing = how far (degrees)
    col = lin('#8d8680') if col is None else col; P, up = [], []; Z = np.linspace(0, 1, nz); An = np.linspace(0, 1, na)
    for i, u in enumerate(Z):
        for j, v in enumerate(An):
            z = z0 + (z1 - z0) * u; a = np.radians((a0(u) if callable(a0) else a0) * (1 - v) + (a1(u) if callable(a1) else a1) * v); d = A(side * np.sin(a), np.cos(a), 0); c = mid(z); loc, _, _ = ray.intersects_location([c], [d], multiple_hits=True)
            p = loc[np.argmax(np.linalg.norm(loc - c, axis=1))] if len(loc) else (P[-1] if P else c + d * .1); P.append(p); up.append(d)
    P, up = np.array(P), np.array(up)
    if lame:                                                                # a clean curve that clears every feather under it, not a copy of the lumps
        c0 = np.array([mid(z0 + (z1 - z0) * u) for u in Z for _ in An]); r = np.linalg.norm(P - c0, axis=1); g = np.array([[1, u, v, u * v, v * v] for u in Z for v in An]); fit = g @ np.linalg.lstsq(g, r, rcond=None)[0]; r = fit + max(0, np.percentile(r - fit, 85)); P = c0 + up * r[:, None]
    edge = np.array([i in (0, nz - 1) or j in (0, na - 1) for i in range(nz) for j in range(na)]); top = P + up * off; rim = P + up * .002; mid_p = top.mean(0); top = np.where(edge[:, None], mid_p + (top - mid_p) * .93, top)     # a raised plate with a bevelled edge
    F = [q for i in range(nz - 1) for j in range(na - 1) for q in ((i * na + j, i * na + j + 1, i * na + j + na + 1), (i * na + j, i * na + j + na + 1, i * na + j + na))]; loop = [j for j in range(na)] + [i * na + na - 1 for i in range(1, nz)] + [(nz - 1) * na + j for j in range(na - 2, -1, -1)] + [i * na for i in range(nz - 2, 0, -1)]; n0 = len(top)
    V = np.concatenate([top, top[loop], rim[loop]]); m = len(loop); F += [q for k in range(m) for q in ((n0 + k, n0 + (k + 1) % m, n0 + m + (k + 1) % m), (n0 + k, n0 + m + (k + 1) % m, n0 + m + k))]; F = np.array(F)
    tri = V[F]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); out = np.concatenate([np.tile(up.mean(0), (2 * (nz - 1) * (na - 1), 1)), tri[2 * (nz - 1) * (na - 1):].mean(1) - mid_p]); bad = (fn * out).sum(1) < 0; F[bad] = F[bad][:, ::-1]
    C = np.concatenate([np.tile(col, (n0, 1)), np.tile(STEEL * 1.15, (m, 1)), np.tile(IRON, (m, 1))]); add(V, F, *on((bone, 1)), C, HARD, tag='plate'); OUT[-1]['plate'] = np.full(len(V), len(PLATES))
    if line: j0, i0, i1 = line; q = [top[i * na + j0] + up[i * na + j0] * .004 for i in range(i0, i1 + 1)]; w = .0065; sd = unit(top[i0 * na + min(na - 1, j0 + 1)] - top[i0 * na + max(0, j0 - 1)]); G = np.array([p + sd * e for p in q for e in (-w, w)]); GF = np.array([t for k in range(len(q) - 1) for t in ((2 * k, 2 * k + 1, 2 * k + 3), (2 * k, 2 * k + 3, 2 * k + 2))]); add(G, GF, *on((bone, 1)), RED, HARD, glow=True, tag='plate'); OUT[-1]['plate'] = np.full(len(G), len(PLATES))
    PLATES.append(dict(group=group, order=order, stow=A(*stow).tolist(), axis=unit(A(*hinge)).tolist(), swing=swing))
face, torso2 = cast(('head', 'beak')), cast(('body', 'head', 'legs')); over = cast(('body', 'head', 'ruff', 'legs')); hm = lambda z: HEAD + A(0, .035, z)
for s2 in (1, -1):
    ear = HEAD + A(s2 * .17, .065, .06)
    # THE MASK. From the ear-piece: temple, then cheek under the eye, then brow over it; the beak guard closes last. His eye looks out between brow and cheek
    armour('mask', .00, face, hm, -.06, .155, 58, 104, s2, 'Head', ear, (0, 0, 1), -110 * s2, nz=4, na=4, line=(1, 0, 3))
    armour('mask', .26, face, hm, .10, .335, 106, 146, s2, 'Head', ear + A(0, -.04, .02), (0, 1, 0), -95 * s2, nz=5, na=4, line=(1, 0, 4))
    armour('mask', .34, face, hm, .12, .350, lambda u: 34 + 10 * u, lambda u: 62 + 8 * u, s2, 'Head', ear + A(0, .04, .02), (0, 1, 0), -95 * s2, off=.030, nz=5, na=3)
    armour('mask', .62, face, hm, .345, .470, 6, 88, s2, 'Head', ear + A(-s2 * .02, .02, .20), (0, 1, 0), -80 * s2, off=.016, nz=4, na=5, col=lin('#a59d95'))
    # THE SHOULDERS: three curved lames down the upper foreleg, the same shape as the ones on his wings (never over the ruff). THE HAUNCH: three, back from the strap
    tm = lambda z: A(0, 1.10, z); dark = lin('#6f6762'); k = 'L' if s2 > 0 else 'R'; ax = A(0, -1, 0); face_ = unit(A(s2 * .72, 0, .70)); sd_ = np.cross(ax, face_)
    for i, y in enumerate((1.185, 1.06, .945)):
        c = A(s2 * .19, y, .46); hit = [np.linalg.norm(torso2.intersects_location([c], [unit(face_ + sd_ * e)], multiple_hits=True)[0] - c, axis=1).max(initial=.10) for e in (-.4, 0, .4)]; n0 = len(OUT)
        shell(c, ax, face_, min(.40, float(np.max(hit))) + .012, .135, dark, f'Front_Upper_{k}', arc=(.62, .56, .46)[i], line=i == 0)
        for o in OUT[n0:]: o['tag'] = 'plate'; o['plate'] = np.full(len(o['P']), len(PLATES))
        PLATES.append(dict(group='body', order=.16 * i, stow=(A(s2 * .19, .90, .46) + face_ * .30).tolist(), axis=sd_.tolist(), swing=60.))
    for i in range(3): armour('body', .40 + .12 * i, torso2, tm, -.72 - .135 * i, -.60 - .135 * i, lambda u, i=i: 36 + 4 * i + 7 * (1 - u), lambda u, i=i: 80 - 6 * i - 12 * (1 - u), s2, 'Hips', (s2 * .34, 1.22, -.56 - .10 * i), (0, 1, 0), -95 * s2, off=.040 - .008 * i, nz=3, na=6, col=dark, line=(2, 0, 2) if i == 0 else None, lame=True)
ARM = OUT; OUT = BASE

# ---------- 8. LIGHT: soft normals for the shading, and how much sky each point sees ----------
def finish(parts):
    off = 0; P, F, J, W, C, K, UV, N, TG = [], [], [], [], [], [], [], [], []
    for o in parts: F.append(o['F'] + off); off += len(o['P']); [L.append(o[k]) for L, k in ((P, 'P'), (J, 'J'), (W, 'W'), (C, 'C'), (K, 'K'), (UV, 'UV'))]; TG += [o['tag']] * len(o['P'])
    P, F, J, W, C, K, UV = map(np.concatenate, (P, F, J, W, C, K, UV)); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros_like(P); [np.add.at(N, F[:, i], fn) for i in range(3)]; return P, F, J, W, C, K, UV, unit(N), np.array(TG)
P, F, J, W, C, K, UV, N, TG = finish([o for o in OUT if not o['glow']])
L = N.copy(); pairs = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); smooth = np.isin(TG, ['body', 'head', 'wing'])
for _ in range(5): S = L * 1.; np.add.at(S, pairs[:, 0], L[pairs[:, 1]]); np.add.at(S, pairs[:, 1], L[pairs[:, 0]]); L = np.where(smooth[:, None], unit(S), L)
big = trimesh.Trimesh(OUT[0]['P'], OUT[0]['F'], process=False); r = np.isin(TG, ['ruff']); c = neck0 * .5 + neck1 * .5; L[r] = unit(L[r] * .55 + unit(P[r] - c) * .75)       # the ruff is lit as one big soft shape, not as eighty cards
whole = trimesh.Trimesh(P, F, process=False); rr = trimesh.ray.ray_pyembree.RayMeshIntersector(whole) if hasattr(trimesh.ray, 'ray_pyembree') else whole.ray
D = unit(rnd.normal(size=(48, 3))); ao = np.zeros(len(P)); cnt = np.zeros(len(P)); origin = P + L * .012
for d in D: f = L @ d > .05; hit = np.zeros(len(P), bool); loc, ri, _ = rr.intersects_location(origin[f], np.tile(d, (f.sum(), 1)), multiple_hits=False); far = np.linalg.norm(loc - origin[f][ri], axis=1) < .45; ii = np.where(f)[0][ri[far]]; hit[ii] = True; w = L @ d; ao += np.where(f, w * ~hit, 0); cnt += np.where(f, w, 0)
ao = np.clip(ao / np.maximum(cnt, 1e-3), 0, 1); ao = .25 + .75 * ao ** .8
C = np.clip(C * (1 + rnd.normal(0, .02, (len(C), 1))), 0, 1)
g = finish([o for o in OUT if o['glow']])
def pack(parts):                                                        # the armour as its own small mesh (and its own light lines)
    q = finish(parts); return dict(P=R5(q[0]), N=R5(q[7]), L=R5(np.c_[q[7], q[5]]), C=R5(np.c_[q[4], np.full(len(q[0]), 1.)]), UV=R5(np.stack([np.concatenate([o['plate'] for o in parts]), np.zeros(len(q[0]))], 1)), J=q[2].ravel().tolist(), W=R5(q[3]), I=q[1].ravel().tolist())
tri = {}; [tri.__setitem__(o['tag'], tri.get(o['tag'], 0) + len(o['F'])) for o in OUT]; _b = np.concatenate([o['P'] for o in BASE if o['tag'] == 'body']); print('body z', [(round(z, 1), np.round(_b[abs(_b[:, 2] - z) < .06].max(0)[:2], 2).tolist()) for z in np.arange(-1.4, .8, .2) if (abs(_b[:, 2] - z) < .06).any()]); print('armour', sum(len(o['F']) for o in ARM), 'plates', len(PLATES)); print('triangles', len(F) + len(g[1]), tri, 'points', len(P) + len(g[0]))
R5 = lambda a: np.round(np.asarray(a, float), 5).ravel().tolist()
# MARKS: empty points other things hold on to (world/mount/Rider.js, Reins.js). name, the bone it moves with, where it is
_bk = np.concatenate([o['P'] for o in BASE if o['tag'] == 'beak']); _bk = _bk[_bk[:, 2] > _bk[:, 2].max() - .05].mean(0); _bk[0] = 0; print('beak tip', _bk.round(3))
MARKS = [('Seat', SEAT, SEAT_AT), ('Beak', 'Head', _bk), ('Pat', 'Neck1', HEAD + A(-.11, -.10, -.40))]
for s2, k in ((1, 'L'), (-1, 'R')): MARKS += [(f'Peg_{k}', SEAT, A(s2 * .088, top + .040, Z + .016)), (f'Rein_{k}', 'Head', HEAD + A(s2 * .172, .030, .110)), (f'Guide_{k}', 'Neck1', HEAD + A(s2 * .235, .02, -.30)), (f'Tip_{k}', f'Quill_P7_{k}', B1[ID[f'Quill_P7_{k}']] + A(*[q for q in QUILLS if q['name'] == f'Quill_P7_{k}'][0]['shaft']) * 1.25)]
R5 = lambda a: np.round(np.asarray(a, float), 5).ravel().tolist()
json.dump(dict(quills=[dict(q, parent=PARENT[q['name']]) for q in QUILLS], plates=PLATES, armour=pack([o for o in ARM if not o['glow']]), armourGlow=pack([o for o in ARM if o['glow']]), marks=[(n, b, (np.array(p) - B1[ID[b]]).round(4).tolist()) for n, b, p in MARKS], bones=[dict(name=n, at=B1[i].tolist()) for i, n in enumerate(names)],
    hide=dict(P=R5(P), N=R5(N), L=R5(np.c_[L, K]), C=R5(np.c_[C, ao]), UV=R5(UV), J=J.ravel().tolist(), W=R5(W), I=F.ravel().tolist()), glow=dict(P=R5(g[0]), N=R5(g[7]), C=R5(np.c_[g[4], np.concatenate([o['E'] for o in OUT if o['glow']])]), J=g[2].ravel().tolist(), W=R5(g[3]), I=g[1].ravel().tolist())), open(sys.argv[2], 'w'))
