"""CLEAR LAYERS: every thing he wears lies ON what is under it, never in it. Changes the points of the outfit inside public/runner5/runner5.glb (nothing else in the file moves; run it again and nothing changes).
For each garment, in the order he would put them on: a point of its OUTSIDE that is sunk into a garment under it is lifted out to a small clear gap, and the cloth round it comes along so no dent shows.
The hidden underside stays where it is: a pouch still sits snug, a strap still presses. Run after export.py and garments.py, before lighter.mjs: python tools/runner5/layers.py [--check]"""
import json, struct, sys, os, numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
D = os.path.dirname(os.path.abspath(__file__)) + '/../../public/runner5/'; F = D + 'runner5.glb'; b = bytearray(open(F, 'rb').read()); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); base = 28 + n
def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(b, t, a['count'] * c, base + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
pr = next(j['meshes'][x['mesh']]['primitives'][0] for x in j['nodes'] if x.get('name') == 'outfit' and 'mesh' in x); raw = acc(pr['attributes']['POSITION']); P = raw.astype('f8').copy(); I = acc(pr['indices']).ravel().astype(int); G = json.load(open(D + 'garments.json')); G = G.get('garments', G)
V = {g: np.unique(np.concatenate([I[a:a + c] for a, c in G[g]['runs']])) for g in G}; TR = {g: np.concatenate([I[a:a + c] for a, c in G[g]['runs']]).reshape(-1, 3) for g in G}
ON = [('gloves', ['skin'], .8), ('jacket', ['skin', 'lining', 'warmer'], 1.5), ('wraps', ['trousers', 'boots'], 2.0), ('gear', ['warmer', 'jacket', 'trousers', 'wraps'], 2.2)]      # what, over what, clear by (mm)
_, w = np.unique(np.round(P, 5), axis=0, return_inverse=True); w = w.ravel(); m = w.max() + 1; cnt = np.bincount(w)
def normals(tri):
    f = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); q = np.zeros((m, 3)); [np.add.at(q, w[tri[:, k]], f) for k in range(3)]; q = q[w]; return q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-12)
def sunk(a, B, gap):                                       # how far each outside point of a must rise, and which way
    v = V[a]; na = normals(TR[a])[v]; need = np.zeros(len(v)); way = np.zeros((len(v), 3)); hid = np.zeros(len(v), bool)
    for u in B:
        nb = normals(TR[u])[V[u]]; d, i = cKDTree(P[V[u]]).query(P[v], 3); i = np.minimum(i, len(V[u]) - 1); k = 1 / (d + 1e-4); k /= k.sum(1, keepdims=True); q = (P[V[u]][i] * k[..., None]).sum(1); nn = (nb[i] * k[..., None]).sum(1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
        h = ((P[v] - q) * nn).sum(1); up = gap / 1000 - h; ok = (d[:, 0] < .016) & (up > 0) & (h > -.013) & ((na * nn).sum(1) > .25); better = ok & (up > need); need[better] = up[better]; way[better] = nn[better]
    return v, need, way
total = 0
for a, B, gap in ON:
    v, need, way = sunk(a, B, gap); bad = (need > gap / 1000 + .0008).sum(); print(f"{a:7} over {', '.join(B):32} {len(v):5} points, {bad} sunk, deepest {max(0, need.max() * 1000 - gap):.1f} mm"); total += bad
    if '--check' in sys.argv: continue
    for step in range(3):
        v, need, way = sunk(a, B, gap); U = np.zeros((m, 3)); got = np.zeros(m); np.add.at(U, w[v], way * need[:, None]); np.add.at(got, w[v], (need > 0).astype(float)); U /= np.maximum(got, 1)[:, None]; E = TR[a]; e = w[np.concatenate([E[:, [0, 1]], E[:, [1, 2]], E[:, [2, 0]]])]; A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m)).tocsr(); A.data[:] = 1; deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1); S = U.copy(); must = got > 0
        for _ in range(5): S = .5 * S + .5 * (A @ S) / deg[:, None]; S[must] = U[must]
        P[v] += S[w[v]]
if '--check' not in sys.argv: raw[:] = P.astype('f4'); open(F, 'wb').write(b); print('moved at most', round(float(np.linalg.norm(P - raw.astype('f8'), axis=1).max() * 1000), 3), 'mm of rounding; written')
sys.exit(1 if '--check' in sys.argv and total > 150 else 0)
