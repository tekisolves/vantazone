"""HIS LOCS, ONE BY ONE: which loc every point of the hair belongs to, and how far along it lies (0 = the root, 255 = the tip). Writes public/runner5/hair.json + .bin (2 bytes a point).
Used by src/world/locs.js. Run after export.py: python tools/runner5/hair.py"""
import json, struct, os, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
D = os.path.dirname(os.path.abspath(__file__)) + '/../../public/runner5/'; b = open(D + 'runner5.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(B, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
def mesh(k): p = next(j['meshes'][x['mesh']]['primitives'][0] for x in j['nodes'] if x.get('name') == k and 'mesh' in x); return acc(p['attributes']['POSITION']).astype('f8'), acc(p['indices']).reshape(-1, 3).astype(int)
P, I = mesh('locs'); H, _ = mesh('head'); _, first, w = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True); w = w.ravel(); Q = P[first]; m = len(Q); E = np.concatenate([w[I[:, [0, 1]]], w[I[:, [1, 2]]], w[I[:, [2, 0]]]]); L = np.linalg.norm(Q[E[:, 0]] - Q[E[:, 1]], axis=1) + 1e-9
G = coo_matrix((L, (E[:, 0], E[:, 1])), (m, m)).tocsr(); k, lab = connected_components(G, False); tree = cKDTree(H); S = np.zeros(m); info = []
for c in range(k):
    v = np.where(lab == c)[0]; g = G[v][:, v]; d = dijkstra(g, False, indices=0); a = int(d.argmax()); da = dijkstra(g, False, indices=a); z = int(da.argmax()); dz = dijkstra(g, False, indices=z)      # its two ends
    end = lambda q: tree.query(Q[v][q < np.quantile(q, .12)])[0].mean(); s = da if end(da) <= end(dz) else dz; big = len(v) > 300                                                                      # the end nearer his skin is the root
    s = s / s.max(); S[v] = 0 if big else s; r, t = Q[v][s < .12].mean(0), Q[v][s > .88].mean(0); info.append([*np.round(r, 4).tolist(), *np.round(t, 4).tolist(), 0 if big else round(float(max(da.max(), 1e-6)), 4)])
open(D + 'hair.bin', 'wb').write(np.stack([lab[w].astype('u1'), np.round(S[w] * 255).astype('u1')], 1).tobytes()); json.dump({'locs': info}, open(D + 'hair.json', 'w'), separators=(',', ':'))
l = np.array([i[6] for i in info]) * 100; print('LOCS', k, 'long (cm)', np.percentile(l, [0, 10, 50, 90, 100]).round(1), 'solid', int((l == 0).sum()), 'points', len(P))
