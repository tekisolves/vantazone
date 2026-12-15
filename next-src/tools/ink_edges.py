"""INK EDGES: the lines an artist would draw on the city's buildings -> public/city_ink.json
Takes every sharp edge (over 40 degrees) of each building, joins edges that run on in a straight line, keeps the long ones
(outlines, roof lines, window bands) and drops the fiddly ones. ink.js draws them as pen strokes."""
import pygltflib as G, numpy as np, json, os, re
from collections import defaultdict
here = os.path.dirname(os.path.abspath(__file__)); g = G.GLTF2().load(here + '/../public/city.glb'); b = g.binary_blob(); N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}; T = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}
def acc(i):
    a = g.accessors[i]; v = g.bufferViews[a.bufferView]; n = N[a.type]; t = T[a.componentType]; o = (v.byteOffset or 0) + (a.byteOffset or 0); s = v.byteStride or 0
    if s and s != n * t().nbytes: return np.stack([np.frombuffer(b, t, n, o + k * s) for k in range(a.count)])
    return np.frombuffer(b, t, a.count * n, o).reshape(-1, n)
out = {}
for nd in g.nodes:
    if nd.mesh is None: continue
    name = re.sub(r'\.\d+$', '', nd.name or g.meshes[nd.mesh].name)
    if not name.startswith('Building') or name in out: continue
    V, F, o = [], [], 0
    for p in g.meshes[nd.mesh].primitives:
        if getattr(p, 'extensions', None): print('compressed?', name, p.extensions)
        v = acc(p.attributes.POSITION).astype(float); f = acc(p.indices).reshape(-1, 3).astype(int); V.append(v); F.append(f + o); o += len(v)
    V, F = np.vstack(V), np.vstack(F); u, inv = np.unique(V.round(2), axis=0, return_inverse=True); F = inv.ravel()[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    n = np.cross(u[F[:, 1]] - u[F[:, 0]], u[F[:, 2]] - u[F[:, 0]]); ar = np.linalg.norm(n, axis=1); k = ar > 1e-6; F, n = F[k], n[k] / ar[k][:, None]; E = defaultdict(list)
    for i, t in enumerate(F):
        for a, c in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): E[(min(a, c), max(a, c))].append(i)
    sharp = [e for e, q in E.items() if len(q) == 1 or np.min([n[q[0]] @ n[x] for x in q[1:]]) < np.cos(np.radians(40))]
    lines = defaultdict(list)                                       # edges on the same straight line, joined end to end
    for a, c in sharp:
        d = u[c] - u[a]; L = np.linalg.norm(d); d = d / L; d = d * np.sign(d[np.abs(d).argmax()]); p0 = u[a] - d * (u[a] @ d); lines[tuple(d.round(1)) + tuple(p0.round(1))].append(sorted((u[a] @ d, u[c] @ d)) + [d, p0])
    S = []
    for q in lines.values():
        q.sort(key=lambda x: x[0]); s, e, d, p0 = q[0]
        for s2, e2, d2, p2 in q[1:]:
            if s2 <= e + .12: e = max(e, e2)
            else: S.append((e - s, p0 + d * s, p0 + d * e)); s, e, d, p0 = s2, e2, d2, p2
        S.append((e - s, p0 + d * s, p0 + d * e))
    lo, hi = V.min(0), V.max(0); S = [x for x in S if x[0] > .9]; S.sort(key=lambda x: -x[0]); keep = []
    for L, a, c in S:                                               # no two strokes on top of each other
        m = (a + c) / 2
        if all(np.abs(m - y[3]).max() > .16 or abs(L - y[0]) > .5 for y in keep): keep.append((L, a, c, m))
        if len(keep) >= 420: break
    out[name] = [round(float(x), 2) for L, a, c, m in keep for x in (*a, *c)]; print(name, len(F), 'triangles ->', len(sharp), 'sharp edges ->', len(keep), 'strokes')
json.dump(out, open(here + '/../public/city_ink.json', 'w'), separators=(',', ':')); print(os.path.getsize(here + '/../public/city_ink.json') // 1024, 'KB')
