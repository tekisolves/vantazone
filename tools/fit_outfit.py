# FIT OUTFIT: puts MakeHuman community clothes (CC0 / CC-BY) on our Quaternius operators.
#
# The clothes are authored for the MakeHuman base mesh. Each .mhclo file attaches every clothing vertex to a triangle of
# that base mesh (3 vertex refs + barycentric weights + an offset). So the job is to move the MakeHuman BODY onto our body
# and let the clothes ride along. That is the standard proxy-fitting pipeline used by avatar systems:
#   1. POSE + PROPORTIONS: MakeHuman's A-pose skeleton is aligned bone by bone onto our T-pose skeleton (one similarity
#      transform per bone group), and the base mesh + clothes are skinned with MakeHuman's own weights (linear blend).
#   2. SHAPE: what is left (our operator is more muscular) is closed with a smooth displacement field: every base-mesh
#      vertex looks for our surface (normal-checked), the field is diffused over the mesh (Laplacian), applied, repeated.
#      Clothes move by the same field through their barycentric refs, so they keep their own cut and thickness.
#   3. LAYERS + COLLISION: garments are fitted inside-out (suit, trousers, boots, vest, hood, helmet). Each one is pushed
#      out of the body and of every layer under it to a minimum gap, and the push is smoothed so it never creases.
#   4. DECIMATION to a triangle budget per garment (quadric edge collapse).
#   5. SKINNING: weights are transferred from the body surface right under each clothing vertex (barycentric blend of the
#      body's own 4 bone weights). Cloth and skin then bend with the same weights: no poke-through when animated.
#      The helmet is rigid on the head bone.
#   6. HIDDEN-SURFACE REMOVAL ("body masking", as AAA avatar systems do): body and inner-layer triangles that are fully
#      covered by an outer layer are deleted. Nothing hidden can poke through, and the triangles go to what you see.
#   7. COLOUR: each garment is one palette region (so the colour schemes repaint it), and the garment's own diffuse
#      texture is baked into per-vertex shade, so pockets, seams and straps still read without textures.
# Output: assets/outfit_<m|f>.json, read by tools/build_char.mjs.
#
# Run: python3 tools/fit_outfit.py <clothes dir> <makehuman data dir> <quaternius gltf> <m|f> <out.json>
import sys, json, numpy as np, trimesh, fast_simplification, os, scipy.sparse as sp
from PIL import Image

CL, MH, QG, SEX, OUT = sys.argv[1:6]

# ---------------------------------------------------------------- MakeHuman base mesh, skeleton, weights
def load_obj(path, keep_uv=False):
    V, VT, F, FT, g, G = [], [], [], [], None, []
    for l in open(path, errors='ignore'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g = l.split()[1] if len(l.split()) > 1 else None
        elif l.startswith('f '):
            t = l.split()[1:]
            F.append([int(a.split('/')[0]) - 1 for a in t])
            FT.append([int(a.split('/')[1]) - 1 if len(a.split('/')) > 1 and a.split('/')[1] else -1 for a in t])
            G.append(g)
    return np.array(V), np.array(VT) if VT else None, F, FT, G

def tri(F):  # quads/ngons -> triangles (fan)
    out = []
    for f in F:
        for k in range(1, len(f) - 1): out.append([f[0], f[k], f[k + 1]])
    return np.array(out)

BV, _, BF, _, BG = load_obj(MH + '/3dobjs/base.obj')
BODYF = [f for f, g in zip(BF, BG) if g == 'body']
BT = tri(BODYF)
bodyv = np.unique(BT)
sk = json.load(open(MH + '/rigs/default.mhskel'))
J = {k: BV[v].mean(0) for k, v in sk['joints'].items()}
MB = {k: (J[b['head']], J[b['tail']]) for k, b in sk['bones'].items()}
MW = json.load(open(MH + '/rigs/default_weights.mhw'))['weights']

# ---------------------------------------------------------------- our body (Quaternius, T-pose, metres)
def gltf_load(path):
    js = json.load(open(path))
    base = os.path.dirname(path)
    bufs = [open(os.path.join(base, b['uri']), 'rb').read() for b in js['buffers']]
    def acc(i):
        a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = bv.get('byteStride')
        item = np.dtype(dt).itemsize * n
        raw = bufs[bv['buffer']]
        if stride and stride != item:
            arr = np.stack([np.frombuffer(raw, dt, n, off + i * stride) for i in range(a['count'])])
        else:
            arr = np.frombuffer(raw, dt, a['count'] * n, off).reshape(a['count'], n)
        if a.get('normalized') and dt != np.float32: arr = arr.astype(np.float32) / np.iinfo(dt).max
        return arr
    mesh = next(m for m in js['meshes'] if 'Retopology' in m['name'] or 'Superhero' in m['name'])
    pr = mesh['primitives'][0]; at = pr['attributes']
    P = acc(at['POSITION']).astype(np.float64); N = acc(at['NORMAL']).astype(np.float64)
    JN = acc(at['JOINTS_0']).astype(np.int64); WN = acc(at['WEIGHTS_0']).astype(np.float64)
    I = acc(pr['indices']).reshape(-1, 3).astype(np.int64)
    skin = js['skins'][0]; names = [js['nodes'][j]['name'] for j in skin['joints']]
    IBM = acc(skin['inverseBindMatrices']).reshape(-1, 4, 4)
    JW = {n: np.linalg.inv(m.T)[:3, 3] for n, m in zip(names, IBM)}
    return P, N, JN, WN, I, names, JW

QP, QN, QJ, QW, QI, QNAMES, QJW = gltf_load(QG)
QMESH = trimesh.Trimesh(QP, QI, process=False)
headtop = QP[:, 1].max()
JW = QJW

# ---------------------------------------------------------------- 1. bone groups: MakeHuman bones -> our bones
def mhg(b):
    """which of our bones a MakeHuman bone belongs to"""
    s = 'l' if b.endswith('.L') else 'r' if b.endswith('.R') else ''
    n = b.split('.')[0]
    if n in ('root', 'pelvis', 'spine05'): return 'pelvis'
    if n == 'spine04': return 'spine_01'
    if n == 'spine03': return 'spine_02'
    if n in ('spine02', 'spine01', 'breast'): return 'spine_03'
    if n.startswith('neck'): return 'neck_01'
    if n in ('clavicle', 'shoulder01'): return 'clavicle_' + s
    if n.startswith('upperarm'): return 'upperarm_' + s
    if n.startswith('lowerarm'): return 'lowerarm_' + s
    if n in ('wrist',) or n.startswith('metacarpal') or n.startswith('finger'): return 'hand_' + s
    if n.startswith('upperleg'): return 'thigh_' + s
    if n.startswith('lowerleg'): return 'calf_' + s
    if n == 'foot': return 'foot_' + s
    if n.startswith('toe'): return 'ball_' + s
    return 'Head'  # head, jaw, eyes, tongue, all face muscles

def seg(g):
    """(MakeHuman segment head, tail), (our segment head, tail) for a group"""
    h = lambda b: MB[b][0]; t = lambda b: MB[b][1]
    s = g[-1]; S = s.upper()
    if g == 'pelvis':   return ((h('upperleg01.L') + h('upperleg01.R')) / 2, h('spine04')), ((JW['thigh_l'] + JW['thigh_r']) / 2, JW['spine_01'])
    if g == 'spine_01': return (h('spine04'), h('spine03')), (JW['spine_01'], JW['spine_02'])
    if g == 'spine_02': return (h('spine03'), h('spine02')), (JW['spine_02'], JW['spine_03'])
    if g == 'spine_03': return (h('spine02'), h('neck01')), (JW['spine_03'], JW['neck_01'])
    if g == 'neck_01':  return (h('neck01'), h('head')), (JW['neck_01'], JW['Head'])
    if g == 'Head':     return (h('head'), t('head')), (JW['Head'], np.array([JW['Head'][0], headtop, JW['Head'][2]]))
    if g.startswith('clavicle'): return (h('clavicle.' + S), h('upperarm01.' + S)), (JW['clavicle_' + s], JW['upperarm_' + s])
    if g.startswith('upperarm'): return (h('upperarm01.' + S), h('lowerarm01.' + S)), (JW['upperarm_' + s], JW['lowerarm_' + s])
    if g.startswith('lowerarm'): return (h('lowerarm01.' + S), h('wrist.' + S)), (JW['lowerarm_' + s], JW['hand_' + s])
    if g.startswith('hand'):     return (h('wrist.' + S), h('finger3-1.' + S)), (JW['hand_' + s], JW['middle_01_' + s])
    if g.startswith('thigh'):    return (h('upperleg01.' + S), h('lowerleg01.' + S)), (JW['thigh_' + s], JW['calf_' + s])
    if g.startswith('calf'):     return (h('lowerleg01.' + S), h('foot.' + S)), (JW['calf_' + s], JW['foot_' + s])
    if g.startswith('foot'):     return (h('foot.' + S), h('toe3-1.' + S)), (JW['foot_' + s], JW['ball_' + s])
    if g.startswith('ball'):     return (h('toe3-1.' + S), t('toe3-3.' + S)), (JW['ball_' + s], JW['ball_leaf_' + s])

def rot_between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if np.linalg.norm(v) < 1e-9: return np.eye(3) if c > 0 else -np.eye(3)
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx * (1 / (1 + c))

GROUPS = sorted({mhg(b) for b in MB})
T = {}
for g in GROUPS:
    (mh, mt), (qh, qt) = seg(g)
    R = rot_between(mt - mh, qt - qh); s = np.linalg.norm(qt - qh) / np.linalg.norm(mt - mh)
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = qh - (R * s) @ mh
    T[g] = M
GI = {g: i for i, g in enumerate(GROUPS)}

# per base vertex: weights over our groups (summing MakeHuman bones into their groups)
W = np.zeros((len(BV), len(GROUPS)))
for b, lst in MW.items():
    gi = GI[mhg(b)]
    for v, w in lst: W[v, gi] += w
nz = W.sum(1) > 0
W[nz] /= W[nz].sum(1, keepdims=True)
# helper geometry (the "tights", "skirt" etc. that many clothes are built on) has no weights of its own: it takes the
# weights of the nearest real body vertex, so it moves exactly like the skin under it
from scipy.spatial import cKDTree
isbody = np.zeros(len(BV), bool); isbody[bodyv] = True
NEAR = np.arange(len(BV)); hv = np.nonzero(~isbody)[0]
NEAR[hv] = bodyv[cKDTree(BV[bodyv]).query(BV[hv])[1]]
W = W[NEAR]

def lbs(P, Wv):
    out = np.zeros_like(P)
    for g, i in GI.items():
        m = Wv[:, i] > 0
        if not m.any(): continue
        out[m] += Wv[m, i:i + 1] * (P[m] @ T[g][:3, :3].T + T[g][:3, 3])
    return out

# ---------------------------------------------------------------- 2. shape: smooth displacement field onto our body
def adjacency(F, n):
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]])
    A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A.data[:] = 1
    return A
BA = adjacency(BT, len(BV)); BDEG = np.asarray(BA.sum(1)).ravel()
def vnormals(P, F):
    n = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

def closest_with_normal(mesh, vn, pts):
    q, d, ti = trimesh.proximity.closest_point(mesh, pts)
    tri_v = mesh.faces[ti]; bc = trimesh.triangles.points_to_barycentric(mesh.vertices[tri_v], q)
    n = (vn[tri_v] * bc[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return q, d, ti, bc, n

QVN = vnormals(QP, QI)
V1 = lbs(BV, W)
hand_g = [GI[g] for g in GI if g.startswith('hand')]
handish = W[:, hand_g].sum(1) > .5            # leave the hands alone: no gloves, and fingers are posed differently
for it, (lam, iters, rad) in enumerate([(3, 60, .14), (4, 50, .12), (6, 40, .09), (8, 30, .06), (10, 25, .04), (12, 20, .03)]):
    n1 = vnormals(V1, BT)
    q, d, _, _, qn = closest_with_normal(QMESH, QVN, V1[bodyv])
    inside = ((V1[bodyv] - q) * qn).sum(1) < 0
    # a point inside our body must come out whatever its normal says; a point outside only snaps to a surface that faces it
    ok = (d < rad) & (inside | ((n1[bodyv] * qn).sum(1) > .3)) & ~handish[bodyv]
    tgt = np.zeros_like(V1); wt = np.zeros(len(V1))
    tgt[bodyv[ok]] = q[ok] - V1[bodyv[ok]]; wt[bodyv[ok]] = 1
    D = tgt.copy()
    for _ in range(iters):    # Jacobi: data term (where we have a target) + Laplacian smoothness
        D = (lam * wt[:, None] * tgt + BA @ D) / (lam * wt[:, None] + np.maximum(BDEG, 1)[:, None])
    D[~np.isin(np.arange(len(V1)), bodyv)] = 0
    V1 = V1 + D
    print(f'shape pass {it+1}: matched {ok.mean()*100:.0f}% of body verts, mean gap {d[ok].mean()*100:.2f} cm', file=sys.stderr)
DISP = V1 - lbs(BV, W)          # total displacement on top of the pose step, carried to the clothes
DISP = DISP[NEAR]               # helpers follow their nearest body vertex

# ---------------------------------------------------------------- garments
def load_mhclo(path):
    L = open(path, errors='ignore').read().split('\n'); sc = {}; refs = []; mode = None; obj = None
    for l in L:
        t = l.split()
        if not t or t[0].startswith('#'): continue
        if t[0] in ('x_scale', 'y_scale', 'z_scale'): sc[t[0][0]] = (int(t[1]), int(t[2]), float(t[3]))
        elif t[0] == 'obj_file': obj = t[1]
        elif t[0] == 'verts': mode = 'v'; continue
        elif t[0] in ('delete_verts', 'material', 'z_depth', 'name', 'uuid', 'tag', 'basemesh', 'max_pole', 'license', 'author'):
            if t[0] == 'delete_verts': mode = None
            continue
        if mode == 'v' and len(t) in (1, 9) and t[0].lstrip('-').isdigit():
            if len(t) == 1: refs.append(([int(t[0])] * 3, [1, 0, 0], [0, 0, 0]))
            else: refs.append(([int(x) for x in t[:3]], [float(x) for x in t[3:6]], [float(x) for x in t[6:9]]))
    return sc, refs, obj

def garment_on_base(name):
    d = os.path.join(CL, name); mh = [f for f in os.listdir(d) if f.endswith('.mhclo')][0]
    sc, refs, objf = load_mhclo(os.path.join(d, mh))
    V, VT, F, FT, _ = load_obj(os.path.join(d, objf))
    s = np.array([abs(BV[sc[a][0], i] - BV[sc[a][1], i]) / sc[a][2] if a in sc else 1 for i, a in enumerate('xyz')])
    R = np.array([r[0] for r in refs]); Wb = np.array([r[1] for r in refs]); O = np.array([r[2] for r in refs])
    P = (BV[R] * Wb[:, :, None]).sum(1) + O * s
    assert len(P) == len(V), (name, len(P), len(V))
    # per-vertex texture coordinate (average over the faces that use it)
    uv = np.zeros((len(V), 2)); cnt = np.zeros(len(V))
    if VT is not None:
        for f, ft in zip(F, FT):
            for a, b in zip(f, ft):
                if b >= 0: uv[a] += VT[b]; cnt[a] += 1
    uv[cnt > 0] /= cnt[cnt > 0, None]
    tex = [f for f in os.listdir(d) if f.lower().endswith(('.png', '.jpg')) and not any(k in f.lower() for k in ('nrm', 'norm', 'spec', 'metal', 'rough', 'disp', 'ao', 'thumb'))]
    return P, R, Wb, tri(F), uv, (os.path.join(d, tex[0]) if tex else None)

VF = lbs(BV, W) + DISP          # the whole fitted base mesh (helpers included)
def frames(T):
    e1 = T[:, 1] - T[:, 0]; n = np.cross(e1, T[:, 2] - T[:, 0])
    a = np.linalg.norm(n, axis=1); e1 /= np.linalg.norm(e1, axis=1, keepdims=True) + 1e-12; n /= a[:, None] + 1e-12
    return np.stack([e1, np.cross(n, e1), n], 2), a      # columns: tangent, bitangent, normal
def to_ours(P, R, Wb):
    """Each clothing vertex = a point on its base-mesh triangle + an offset. The point goes where the fitted triangle went;
    the offset turns and scales with that triangle's own local frame (so a sleeve's thickness turns with the arm).
    Degenerate refs (one-vertex rigid refs) fall back to skinning."""
    Wv = (W[R] * Wb[:, :, None]).sum(1); Wv /= Wv.sum(1, keepdims=True) + 1e-12
    A = BV[R]; B = VF[R]
    FA, aa = frames(A); FB, ab = frames(B)
    off = P - (A * Wb[:, :, None]).sum(1)
    k = np.sqrt(np.clip(ab / (aa + 1e-12), .002, 1))           # triangle size ratio (includes decimetres -> metres)
    rot = np.einsum('nij,nkj->nik', FB, FA)                     # FB * FA^T
    out = (B * Wb[:, :, None]).sum(1) + k[:, None] * np.einsum('nij,nj->ni', rot, off)
    bad = (aa < 1e-10) | (ab < 1e-12)
    if bad.any(): out[bad] = (lbs(P[bad], Wv[bad]) + (DISP[R[bad]] * Wb[bad][:, :, None]).sum(1))
    return out, Wv
def group_share(Wv, prefixes):
    return Wv[:, [GI[g] for g in GI if g.startswith(prefixes)]].sum(1)

def smooth_field(F, n, D, iters):
    A = adjacency(F, n); dg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
    for _ in range(iters): D = (D + (A @ D) / dg) / 2
    return D, A

def push_out(P, F, colliders, gap):
    """keep every vertex at least `gap` outside the union of colliders; smooth the push so it never creases"""
    if not colliders: return P
    cm = trimesh.util.concatenate([c for c in colliders]); cn = vnormals(np.asarray(cm.vertices), np.asarray(cm.faces))
    for rnd in range(4):
        q, d, _, _, n = closest_with_normal(cm, cn, P)
        sd = ((P - q) * n).sum(1)
        need = np.where((sd < 0) & (d < .12) | (sd >= 0) & (d < .05), np.clip(gap - sd, 0, .03), 0)   # inside: always out; far outside: leave
        if need.max() < 1e-4: break
        D = n * need[:, None]
        D, _ = smooth_field(F, len(P), D, 3)
        P = P + D * 1.15
    q, d, _, _, n = closest_with_normal(cm, cn, P); sd = ((P - q) * n).sum(1)
    bad = (sd < gap * .5) & (d < .12)
    P[bad] += n[bad] * np.clip(gap - sd[bad], 0, .03)[:, None]       # final hard guarantee
    return P

def shell_push(P, F, colliders, gap):
    """for armour over loose clothes: cast a ray from the body straight out (body normal) under every vertex, find the
    FARTHEST cloth surface it crosses (a hoodie has a lining and folds, so 'closest surface' is not enough), and keep the
    vertex at least `gap` beyond it. Smoothed so the shell stays a clean slab."""
    cm = trimesh.util.concatenate([c for c in colliders[1:]]) if len(colliders) > 1 else None
    if cm is None: return P
    q, d, _, _, nb = closest_with_normal(QMESH, QVN, P)
    loc, ri, _ = cm.ray.intersects_location(q + nb * .001, nb, multiple_hits=True)
    hmax = np.zeros(len(P))
    if len(ri):
        h = ((loc - q[ri]) * nb[ri]).sum(1); ok = h < .15
        np.maximum.at(hmax, ri[ok], h[ok])
    cur = ((P - q) * nb).sum(1); need = np.clip(hmax + gap - cur, 0, .08)
    D, _ = smooth_field(F, len(P), nb * need[:, None], 3)
    P = P + D
    cur = ((P - q) * nb).sum(1); bad = cur < hmax + gap * .6
    P[bad] = q[bad] + nb[bad] * (hmax[bad] + gap)[:, None]
    return P

def taubin(P, F, iters, lam=.5, mu=-.53):
    """Taubin smoothing (lambda/mu): irons out folds and ragged hems without shrinking the garment"""
    A = adjacency(F, len(P)); dg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
    for _ in range(iters):
        for f in (lam, mu): P = P + f * ((A @ P) / dg - P)
    return P

def decimate(P, F, target):
    if len(F) <= target: return P, F
    p, f = fast_simplification.simplify(P.astype(np.float32), F.astype(np.int32), target_reduction=1 - target / len(F), agg=6)
    return p.astype(np.float64), f.astype(np.int64)

def covered(P, PN, outer, outer_n, reach=.035):
    """which points P (with normals PN) sit under the outer garment: the outer surface is just outside along the normal"""
    q, d, ti, bc, n = closest_with_normal(outer, outer_n, P + PN * .002)
    off = q - P; along = (off * n).sum(1); lateral = np.linalg.norm(off - n * along[:, None], axis=1)   # measured on the OUTER normal
    # 'along' may be negative: an inner layer that pokes up to 4 cm through the outer one is hidden too
    return (along > -.04) & (along < reach) & (lateral < .02) & ((n * PN).sum(1) > 0)

# ---------------------------------------------------------------- the outfit (inside -> out)
M = SEX == 'm'
REG = dict(skin=0, shirt=1, pants=2, vest=3, glove=4, boot=5, acc=6, gear=7, helm=8)
OUTFITS = {  # name, region, gap to what's under it, triangle budget, rigid bone, options
  # 2.9: tactical (skin suit, cargo, biker boots, vest, balaclava, KZ-45 helmet)
  'tactical': [
    ('matcreator_mc-skinsuit_2022', 'shirt', .0035, 3200, None, {}),
    ('cortu_cargo_pants', 'pants', .006, 1400, None, {}),
    ('mindfront_shoes_biker_boots_' + ('male' if M else 'female'), 'boot', .004, 1600, None, {}),
    ('mindfront_tactical_vest_' + ('male' if M else 'female'), 'vest', .007, 3200, None, {}),
    ('culturalibre_hero-heroine_hood_1', 'skin', .003, 1000, None, {}),
    ('mindfront_helmet_kz45', 'helm', .006, 1300, 'Head', {})],
  # 2.10: STREET (the art-direction references: oversized hoodie, baggy cargo, chunky sneakers, balaclava) under a
  # THICK plate carrier, the way CoD and Fortnite build theirs: a real slab of armour, not a painted-on vest.
  #   loose:   no skin-tight clamp (a hoodie hangs off the body)
  #   inflate: extra puff along the normals (oversized, soft fabric); 'taper' fades it out toward the cuffs/ankles
  #   thick:   solidified into a closed shell (outer face + inner face + side walls), plates thicker front and back
  'street': [
    ('mindfront_knitted_sweater_01', 'shirt', .005, 3200, None, dict(loose=1, inflate=.018, taper='wrist')),
    ('cortu_cargo_pants', 'pants', .006, 1500, None, dict(inflate=.014, taper='ankle')),
    ('punkduck_comfortable_sneakers', 'boot', .004, 1400, None, dict(inflate=.006)),
    ('mindfront_tactical_vest_' + ('male' if M else 'female'), 'vest', .012, 1900, None, dict(thick=.016, plate=.014)),
    ('culturalibre_hero-heroine_hood_1', 'skin', .003, 1000, None, {})]}
# NEXT (Babylon) hero: the street outfit with the FACE showing (no balaclava), so skin tone, eyes, brows and hair read
OUTFITS['street_face'] = [g for g in OUTFITS['street'] if 'hood' not in g[0]]
OUTFIT = OUTFITS[os.environ.get('OUTSET', 'tactical')]
SMOOTH = dict(shirt=12, pants=6, skin=6, vest=2, boot=1)    # soft cloth gets ironed more than hard kit
colliders = [QMESH]; parts = []
if os.environ.get('ONLY'): OUTFIT = [o for o in OUTFIT if os.environ['ONLY'] in o[0]]
for name, reg, gap, budget, rigid, opt in OUTFIT:
    P0, R, Wb, F, uv, texf = garment_on_base(name)
    P, Wv = to_ours(P0, R, Wb)
    if reg == 'skin':    # balaclava: keep the head and neck; the bib that hangs onto the chest goes (the suit's collar is there)
        F = F[~(P[F][:, :, 1] < JW['neck_01'][1] - .015).all(1)]
    if reg == 'shirt':   # the base layer stops at the wrists and ankles: hands stay bare (gloves are the body's own), feet go in boots
        cut = group_share(Wv, ('hand', 'foot', 'ball')) > .25
        F = F[~cut[F].any(1)]
    # subdivide very coarse garments (the cargo trousers are ~200 faces) so they can follow the body's curves
    while len(F) < budget * .45:
        P, F, at = trimesh.remesh.subdivide(P, F, vertex_attributes={'uv': uv})
        uv = at['uv']
    if rigid:  # a hard shell: fit as one rigid piece, then lift until it clears whatever is under it
        cm = trimesh.util.concatenate(colliders); cn = vnormals(np.asarray(cm.vertices), np.asarray(cm.faces))
        # a shell does not bend: fit it like cloth, then take the best RIGID+scale match of that (Procrustes / Umeyama)
        mu0 = P0.mean(0); mu1 = P.mean(0); X = P0 - mu0; Y = P - mu1
        U, S_, Vt = np.linalg.svd(Y.T @ X); D_ = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))])
        Rr = U @ D_ @ Vt; sc = (S_ * np.diag(D_)).sum() / (X ** 2).sum()
        P = (X @ Rr.T) * sc + mu1
        # the dome's OUTER skin only (above the brow, facing away from the head centre): straps and the inner liner
        # sit close to the head on purpose and must not push the helmet up
        hc = np.array([JW['Head'][0], JW['Head'][1] + .08, JW['Head'][2]]); GN = vnormals(P, F)
        shell = (P[:, 1] > JW['Head'][1] + .09) & (((P - hc) * GN).sum(1) > 0)
        q, d, _, _, n = closest_with_normal(cm, cn, P[shell]); sd = ((P[shell] - q) * n).sum(1)
        lift = max(0, np.percentile(gap - sd, 98)); P = P + np.array([0, lift, 0])
        # then grow it (about its own centre, a few % at a time) until the head and the balaclava under it are fully
        # inside the dome: nothing under a helmet may show through it, in any pose (the helmet and what's under it all
        # ride the head bone)
        under = np.vstack([np.asarray(c.vertices) for c in colliders]); under = under[under[:, 1] > JW['Head'][1] + .07]
        c0 = P[shell].mean(0); base = P.copy()
        for k in np.arange(1.0, 1.2, .01):
            P = c0 + (base - c0) * k; hull = trimesh.Trimesh(P[P[:, 1] > JW['Head'][1] + .05], process=False).convex_hull
            out_ = ~hull.contains(under)
            if out_.mean() < .002: break
        print(f'helmet grown x{k:.2f} so {100-out_.mean()*100:.1f}% of the head is under it', file=sys.stderr)
        print(f'helmet: head scale {np.linalg.norm(T["Head"][:3,0]):.3f}, lift {lift*100:.1f} cm, head top {headtop:.3f}', file=sys.stderr)
    else:
        P = taubin(P, F, SMOOTH.get(reg, 0))
        if os.environ.get('NOPUSH')!='1': P = push_out(P, F, colliders, gap)
        if opt.get('thick'): P = shell_push(P, F, colliders, gap); P = taubin(P, F, 2)
        if opt.get('inflate'):   # oversized fabric: puff out along the normals, fading toward the cuffs / ankles
            _, _, _, _, N0 = closest_with_normal(QMESH, QVN, P); k = np.ones(len(P))   # along the BODY normal: folds never cross
            if opt.get('taper') == 'ankle': k = np.clip((P[:, 1] - .12) / .3, 0, 1)
            if opt.get('taper') == 'wrist': k = 1 - .75 * np.clip((group_share(Wv, ('lowerarm',)) if len(Wv) == len(P) else 0) * 1.0, 0, 1) * np.clip((np.abs(P[:, 0]) - .45) / .15, 0, 1)
            P = P + N0 * (opt['inflate'] * k)[:, None]; P = taubin(P, F, 8)
        if reg == 'shirt' and not opt.get('loose'):   # a SKIN suit is skin-tight: never more than 1.2 cm off the body (irons out flaps and bulges)
            for _ in range(2):
                q, d, _, _, n = closest_with_normal(QMESH, QVN, P); sd = ((P - q) * n).sum(1)
                far = sd > .012
                P[far] = q[far] + n[far] * .012
                P = taubin(P, F, 3); P = push_out(P, F, [QMESH], gap)
    if os.environ.get('DEBUG'):
        q, d, _ = trimesh.proximity.closest_point(QMESH, P); o = np.argsort(-d)[:12]
        for i in o: print('  far', np.round(P[i], 3), f'{d[i]*100:.1f} cm', 'uparm/lowarm/hand share', np.round([group_share(Wv,('upperarm',))[i] if len(Wv)==len(P) else -1, group_share(Wv,('lowerarm',))[i] if len(Wv)==len(P) else -1],2), file=sys.stderr)
    # texture shade at full resolution, then decimate and carry it over by nearest point
    shade = np.ones(len(P))
    if texf and uv is not None and len(uv) == len(P):
        from PIL import ImageFilter
        img = Image.open(texf).convert('L'); img = img.resize((128, 128), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
        im = np.asarray(img, np.float32) / 255; h, w = im.shape
        x = np.clip((uv[:, 0] % 1) * (w - 1), 0, w - 1).astype(int); y = np.clip((1 - uv[:, 1] % 1) * (h - 1), 0, h - 1).astype(int)
        lum = im[y, x]; shade = np.clip(1 + (lum / max(np.median(lum), 1e-3) - 1) * .7, .62, 1.18)
    full = trimesh.Trimesh(P, F, process=False); fullshade = shade
    if os.environ.get('NODEC')!='1': P, F = decimate(P, F, budget)
    q, d, ti, bc, _ = closest_with_normal(full, vnormals(np.asarray(full.vertices), np.asarray(full.faces)), P)
    shade = (fullshade[full.faces[ti]] * bc).sum(1)
    mesh = trimesh.Trimesh(P, F, process=False)
    hull = None
    if rigid:  # everything under a hard shell is hidden: inside the convex hull of its dome
        hull = trimesh.Trimesh(P[P[:, 1] > JW['Head'][1] + .05], process=False).convex_hull
    parts.append(dict(name=name, reg=REG[reg], mesh=mesh, shade=shade, rigid=rigid, gap=gap, hull=hull, opt=opt))
    colliders.append(mesh)
    print(f'{name}: {len(F)} tris, min gap ok', file=sys.stderr)

# ---------------------------------------------------------------- 6. hidden-surface removal
out = {'garments': [], 'cover': []}
QVN2 = vnormals(QP, QI)
hide_body = np.zeros(len(QP), bool); hard_body = np.zeros(len(QP), bool)
for i, p in enumerate(parts):
    m = p['mesh']; hide_body |= covered(QP, QVN2, m, vnormals(np.asarray(m.vertices), np.asarray(m.faces)))
    if p['hull'] is not None: hard_body = p['hull'].contains(QP)
if any(p['reg'] == REG['boot'] for p in parts):   # feet live inside the boots, whatever their shape (toes never poke out)
    footj = [QNAMES.index(n) for n in QNAMES if n.startswith(('foot_', 'ball_'))]
    dom = QJ[np.arange(len(QP)), QW.argmax(1)]; hide_body |= np.isin(dom, footj)
out['cover'] = np.nonzero(hide_body)[0].tolist(); out['cover_hard'] = np.nonzero(hard_body)[0].tolist()
# inner garments lose what outer garments cover
for i, p in enumerate(parts):
    m = p['mesh']; P = np.asarray(m.vertices); F = np.asarray(m.faces); N = vnormals(P, F); hide = np.zeros(len(P), bool)
    inhull = np.zeros(len(P), bool)
    for o in parts[i + 1:]:
        om = o['mesh']; hide |= covered(P, N, om, vnormals(np.asarray(om.vertices), np.asarray(om.faces)))
        if o['hull'] is not None: inhull |= o['hull'].contains(P)
    if p['reg'] == REG['pants']:   # trousers tucked into the boots: everything 2 cm below the boot collar goes
        boots = [o for o in parts if o['reg'] == REG['boot']]
        if boots:   # the collar height right next to each trouser vertex (boots are lower at the back than the front)
            BVt = np.asarray(boots[0]['mesh'].vertices); kd = cKDTree(BVt[:, [0, 2]])
            near = kd.query_ball_point(P[:, [0, 2]], .07)
            top = np.array([BVt[n, 1].max() if n else -1 for n in near])
            hide |= P[:, 1] < top - .02
    if p['opt'].get('thick') and i > 0:   # armour bits that end up UNDER loose cloth (vest straps under a hoodie's draped hood) go
        q, d, _, _, nb = closest_with_normal(QMESH, QVN, P)
        under = trimesh.util.concatenate([o['mesh'] for o in parts[:i]])
        loc, ri, _ = under.ray.intersects_location(P + nb * .004, nb, multiple_hits=False)
        if len(ri): hide[ri[((loc - P[ri]) * nb[ri]).sum(1) < .06]] = True
    # a triangle goes if all 3 corners are covered (fewer would open holes at garment edges), or if ANY corner is inside
    # a hard shell (a big decimated triangle half under the helmet would still poke out)
    keep = ~(hide[F].all(1) | inhull[F].any(1))
    p['F'] = F[keep]

# ---------------------------------------------------------------- 4b. consistent winding, facing out
# The source garments mix winding (some faces are wound inside-out), and a renderer that culls back faces then shows
# holes. Make winding consistent inside each connected piece (flood fill over shared edges), then point every piece
# outward: away from the body surface under it (or, for the helmet, away from the head centre).
def orient(P, F, rigid):
    m = trimesh.Trimesh(P, F, process=False); trimesh.repair.fix_winding(m); F = np.asarray(m.faces).copy()
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fc = P[F].mean(1)
    if rigid:   # a shell: every face points away from the head centre (outer skin out; the liner then hides behind it)
        out = fc - np.array([JW['Head'][0], JW['Head'][1] + .08, JW['Head'][2]])
        flip = (fn * out).sum(1) < 0; F[flip] = F[flip][:, ::-1]; return F
    q, d, ti, bc, out = closest_with_normal(QMESH, QVN, fc)
    vote = np.sign((fn * out).sum(1))
    comp = trimesh.graph.connected_components(m.face_adjacency, nodes=np.arange(len(F)))
    for c in comp:
        c = np.asarray(c)
        if vote[c].sum() < 0: F[c] = F[c][:, ::-1]
    return F

HEAD = QNAMES.index('Head')
# Dense weights for every garment vertex (all joints), from the body surface under it ...
def body_weights(P):
    q, d, ti, bc, _ = closest_with_normal(QMESH, QVN, P); acc = np.zeros((len(P), len(QNAMES)))
    for k in range(3):
        vi = QI[ti, k]
        for c in range(4): np.add.at(acc, (np.arange(len(P)), QJ[vi, c]), QW[vi, c] * bc[:, k])
    return acc
for p in parts:
    m = p['mesh']; P = np.asarray(m.vertices)
    if p['rigid']: Wd = np.zeros((len(P), len(QNAMES))); Wd[:, HEAD] = 1
    else:
        Wd = body_weights(P)
        if p['reg'] in (REG['vest'], REG['boot']):   # stiff kit: smoothed weights, so it moves as a piece and doesn't crease
            A = adjacency(np.asarray(m.faces), len(P)); dg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
            for _ in range(6): Wd = (Wd + (A @ Wd) / dg) / 2
    p['Wd'] = Wd
# ... and then LAYERS SHARE WEIGHTS: an inner layer under an outer one takes the outer one's weights at that spot (outer
# first, so it chains suit <- vest). Two surfaces 7 mm apart driven by identical weights stay 7 mm apart in EVERY pose;
# with merely similar weights they cross when the body bends, and the inner one shows through. This is the fix.
for i in range(len(parts) - 1, -1, -1):
    p = parts[i]
    if p['rigid']: continue
    m = p['mesh']; P = np.asarray(m.vertices); N = vnormals(P, np.asarray(m.faces))
    for o in parts[i + 1:]:
        om = o['mesh']; onr = vnormals(np.asarray(om.vertices), np.asarray(om.faces))
        sel = covered(P, N, om, onr, reach=.08)
        if o['rigid']:       # under a hard shell (the helmet): ride the head bone exactly like the shell does
            sel |= o['hull'].contains(P) | (np.linalg.norm(P - o['hull'].centroid, axis=1) < .16)
            p['Wd'][sel] = 0; p['Wd'][sel, HEAD] = 1; continue
        if not sel.any(): continue
        q, d, ti, bc, _ = closest_with_normal(om, onr, P[sel])
        p['Wd'][sel] = (o['Wd'][np.asarray(om.faces)[ti]] * bc[:, :, None]).sum(1)
for p in parts:
    m = p['mesh']; P = np.asarray(m.vertices); F = orient(np.asarray(m.vertices), p['F'], p['rigid'])
    used = np.unique(F); remap = -np.ones(len(P), int); remap[used] = np.arange(len(used))
    P = P[used]; F = remap[F]; sh = p['shade'][used]; acc = p['Wd'][used]
    N = vnormals(P, F)
    if p['opt'].get('thick'):   # SOLIDIFY: outer face pushed out by the thickness, inner face kept, side walls closing every open edge
        t = np.full(len(P), p['opt']['thick'])
        if p['opt'].get('plate'):   # ballistic plates: thicker over the chest and the back, rounded off at their edges
            pl = (1 - np.clip((np.abs(P[:, 0]) - .09) / .05, 0, 1)) * np.clip((P[:, 1] - 1.12) / .05, 0, 1) * np.clip((1.47 - P[:, 1]) / .05, 0, 1)
            t += p['opt']['plate'] * pl
        _, _, _, _, nb = closest_with_normal(QMESH, QVN, P)   # offset along the BODY normal (the lining's own normals point inward)
        n0 = len(P); Po = P + nb * t[:, None]
        fo = F; fi = F[:, ::-1] + n0
        ed = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); key = np.sort(ed, 1)
        u, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True)
        bnd = ed[cnt[inv.ravel()] == 1]          # open edges, in the winding of their face
        a, b = bnd[:, 0], bnd[:, 1]
        # outer face = F (already wound outward), inner face = F reversed, and for each open edge a->b of an outward face
        # (its face lies to the LEFT of a->b) a wall quad whose normal points to the RIGHT, away from the face: (a_in, b_in, b_out)
        fi_of = np.concatenate([np.arange(len(F))] * 3)[cnt[inv.ravel()] == 1]
        fnn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        al = (fnn[fi_of] * nb[a]).sum(1) >= 0          # the owning face points along the offset (shell) or against it (lining)
        a, b = np.where(al, a, b), np.where(al, b, a)
        fw = np.vstack([np.stack([a + n0, b + n0, b], 1), np.stack([a + n0, b, a], 1)])
        P = np.vstack([Po, P]); F = np.vstack([fo, fi, fw])
        sh = np.concatenate([sh, sh * .8]); acc = np.vstack([acc, acc]); N = vnormals(P, F)
        print(f"{p['name']}: solidified, {len(bnd)} rim edges, thickness {t.min()*100:.1f}-{t.max()*100:.1f} cm", file=sys.stderr)
    J4 = np.argsort(-acc, 1)[:, :4]; W4 = np.take_along_axis(acc, J4, 1); W4 /= W4.sum(1, keepdims=True) + 1e-12
    # INNER surfaces (the vest's lining, pouch insides, the helmet's liner) get no outline: the toon outline is drawn by
    # pushing the mesh out along its normals, and an inner surface pushed out would cut dark slashes through the outside.
    # A vertex is inner if a short ray along its normal hits this same garment again (it is covered by its own shell).
    rm = trimesh.Trimesh(P, F, process=False); org = P + N * .002
    hit = np.zeros(len(P), bool)
    loc, ri, ti2 = rm.ray.intersects_location(org, N, multiple_hits=False)
    if len(ri): hit[ri[np.linalg.norm(loc - org[ri], axis=1) < .03]] = True
    if p['opt'].get('thick'): hit[:] = False; hit[len(P) // 2:] = True   # solid shell: its inner face (second half) is the inner surface; the outer face keeps its outline
    out['garments'].append(dict(name=p['name'], region=p['reg'], inner=np.nonzero(hit)[0].tolist(), pos=np.round(P, 5).ravel().tolist(), nor=np.round(N, 4).ravel().tolist(),
        idx=F.ravel().tolist(), joints=J4.ravel().tolist(), weights=np.round(W4, 4).ravel().tolist(), shade=np.round(sh, 3).tolist()))
    print(f"{p['name']}: {len(F)} tris kept after masking, {hit.mean()*100:.0f}% inner surface", file=sys.stderr)
print(f'body verts hidden: {hide_body.sum()} of {len(QP)}', file=sys.stderr)
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
