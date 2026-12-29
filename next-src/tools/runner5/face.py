"""THE LIVING FACE: brings the face shapes back that export.py left behind. Writes public/runner5/face.json (names, sizes) and face.bin (how each point of his head moves).
His head was made from Microsoft Rocketbox Male_Adult_12 (MIT). The same library has that head with 15 mouth shapes and 52 expressions (Male_Adult_12_facial.fbx).
His jaw, nose and brows were reshaped since, so the shapes can't be copied point by point. But both heads still wear the same unwrapped skin (UV): for every point of HIS head we
find the spot on the original's skin, and take the movement of that spot. Run after export.py:  pip install bpy scipy && python tools/runner5/face.py <rocketbox folder>"""
import bpy, json, struct, sys, os, numpy as np
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../../public/runner5/'; BOX = sys.argv[1]
# what we keep, and what the game calls it. L / R = HIS left and right
KEEP = {**{f'AA_VI_{i:02d}_{n}': 'v_' + n for i, n in enumerate(['Sil', 'PP', 'FF', 'TH', 'DD', 'KK', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U']) if i},
  **{'AK_' + k: v for k, v in dict([('01_BrowDownLeft', 'browDownL'), ('02_BrowDownRight', 'browDownR'), ('03_BrowInnerUp', 'browIn'), ('04_BrowOuterUpLeft', 'browUpL'), ('05_BrowOuterUpRight', 'browUpR'),
  ('06_CheekPuff', 'puff'), ('07_CheekSquintLeft', 'cheekL'), ('08_CheekSquintRight', 'cheekR'), ('09_EyeBlinkLeft', 'blinkL'), ('10_EyeBlinkRight', 'blinkR'), ('11_EyeLookDownLeft', 'downL'), ('12_EyeLookDownRight', 'downR'),
  ('13_EyeLookInLeft', 'inL'), ('14_EyeLookInRight', 'inR'), ('15_EyeLookOutLeft', 'outL'), ('16_EyeLookOutRight', 'outR'), ('17_EyeLookUpLeft', 'upL'), ('18_EyeLookUpRight', 'upR'), ('19_EyeSquintLeft', 'squintL'), ('20_EyeSquintRight', 'squintR'),
  ('21_EyeWideLeft', 'wideL'), ('22_EyeWideRight', 'wideR'), ('23_JawForward', 'jawFwd'), ('24_JawLeft', 'jawL'), ('25_JawOpen', 'jaw'), ('26_JawRight', 'jawR'), ('28_MouthDimpleLeft', 'dimpleL'), ('29_MouthDimpleRight', 'dimpleR'),
  ('30_MouthFrownLeft', 'frownL'), ('31_MouthFrownRight', 'frownR'), ('34_MouthLowerDownLeft', 'lowL'), ('35_MouthLowerDownRight', 'lowR'), ('36_MouthPressLeft', 'pressL'), ('37_MouthPressRight', 'pressR'),
  ('44_MouthSmileLeft', 'smileL'), ('45_MouthSmileRight', 'smileR'), ('46_MouthStretchLeft', 'stretchL'), ('47_MouthStretchRight', 'stretchR'), ('48_MouthUpperUpLeft', 'upperL'), ('49_MouthUpperUpRight', 'upperR'),
  ('50_NoseSneerLeft', 'sneerL'), ('51_NoseSneerRight', 'sneerR')]).items()}}

# ---- his head, as the game has it
b = open(OUT + 'runner5.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    return np.frombuffer(B, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
pr = next(j['meshes'][x['mesh']]['primitives'][0] for x in j['nodes'] if x.get('name') == 'head' and 'mesh' in x)
P = acc(pr['attributes']['POSITION']).astype('f8'); U = acc(pr['attributes']['TEXCOORD_0']).astype('f8'); N = acc(pr['attributes']['NORMAL']).astype('f8'); I = acc(pr['indices']).reshape(-1, 3).astype(int)

# ---- the original, with its shapes (Blender: z up, cm -> glTF: y up, m)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=BOX + '/Assets/Avatars/Adults/Male_Adult_12/Export/Male_Adult_12_facial.fbx')
o = next(o for o in bpy.data.objects if o.type == 'MESH'); me = o.data; me.calc_loop_triangles(); gl = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1) * .01
def co(k): a = np.empty(len(me.vertices) * 3); k.data.foreach_get('co', a); return gl(a.reshape(-1, 3))
keys = me.shape_keys.key_blocks; base = co(keys[0]); mi = next(i for i, m in enumerate(me.materials) if m.name.endswith('head')); uv = me.uv_layers[0].data
T = [t for t in me.loop_triangles if t.material_index == mi]; TV = np.array([t.vertices[:] for t in T]); TU = np.array([[(uv[l].uv[0], 1 - uv[l].uv[1]) for l in t.loops] for t in T])

# ---- every point of his: which triangle of the original's skin it lies on
def bary(p, t): a, b_, c = t; d = (b_[1] - c[1]) * (a[0] - c[0]) + (c[0] - b_[0]) * (a[1] - c[1]); u = ((b_[1] - c[1]) * (p[0] - c[0]) + (c[0] - b_[0]) * (p[1] - c[1])) / (d or 1e-12); w = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / (d or 1e-12); return np.array([u, w, 1 - u - w])
tree = cKDTree(TU.mean(1)); near = tree.query(U, 40)[1]
def match(S=None):
    W = np.zeros((len(P), 3)); G = np.zeros((len(P), 3), int); miss = np.zeros(len(P))
    for i in range(len(P)):
        best = 1e9
        for t in near[i]:
            w = bary(U[i], TU[t]); out = max(0, -w.min()); far = 0 if S is None else np.linalg.norm(S(P[i]) - np.clip(w, 0, 1) @ base[TV[t]]) * 4      # (two parts can share a piece of skin: then the nearer one in space)
            if out + far < best: best = out + far; c = np.clip(w, 0, None); W[i] = c / c.sum(); G[i] = TV[t]; miss[i] = out
    return W, G, miss
def fit(W, G):                                                             # how his head sits compared with the original: one size, one place
    Q = (W[..., None] * base[G]).sum(1); m1, m2 = np.median(P, 0), np.median(Q, 0); s = np.median(np.linalg.norm(Q - m2, axis=1) / np.maximum(np.linalg.norm(P - m1, axis=1), 1e-6)); return (lambda p: (p - m1) * s + m2), s
W, G, miss = match(); S, s = fit(W, G); W, G, miss = match(S); S, s = fit(W, G); Q = (W[..., None] * base[G]).sum(1); off = np.linalg.norm(np.array([S(p) for p in P]) - Q, axis=1)
print('POINTS', len(P), 'off the skin', int((miss > .05).sum()), 'size', round(1 / s, 3), 'apart mm: middle', round(np.median(off) * 1000, 1), 'worst', round(off.max() * 1000, 1))

# points that sit on the same spot (skin seams) must move together
key = np.round(P, 5); _, same = np.unique(key, axis=0, return_inverse=True); same = same.ravel(); cnt = np.bincount(same).astype('f8')
together = lambda d: np.stack([np.bincount(same, d[:, k]) / cnt for k in range(3)], 1)[same]
def normals(p):
    f = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]]); q = np.zeros_like(p)
    for k in range(3): np.add.at(q, I[:, k], f)
    q = np.stack([np.bincount(same, q[:, k]) for k in range(3)], 1)[same]; return q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-12)
n0 = normals(P); blob = b''; shapes = []; dump = {}
for k in keys[1:]:
    if k.name not in KEEP: continue
    d = together((W[..., None] * (co(k) - base)[G]).sum(1) / s); dn = normals(P + d) - n0; on = np.where(np.linalg.norm(d, axis=1) > 6e-5)[0]
    if not len(on): print('EMPTY', k.name); continue
    ps, ns = np.abs(d[on]).max() / 127, max(np.abs(dn[on]).max(), 1e-6) / 127; at = len(blob)
    blob += on.astype('<u2').tobytes() + np.round(d[on] / ps).astype('i1').tobytes() + np.round(dn[on] / ns).astype('i1').tobytes(); blob += b'\0' * (len(blob) % 2)
    shapes.append([KEEP[k.name], at, len(on), float('%.6g' % ps), float('%.6g' % ns)]); dump[KEEP[k.name]] = d
open(OUT + 'face.bin', 'wb').write(blob); json.dump({'points': len(P), 'shapes': shapes}, open(OUT + 'face.json', 'w'), separators=(',', ':')); print('SHAPES', len(shapes), 'bytes', len(blob)); np.savez('/tmp/face_dump.npz', P=P, I=I, U=U, same=same, **dump)
