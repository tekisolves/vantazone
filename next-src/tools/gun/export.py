"""THE GUNS, step 4: write public/<gun>.glb (one mesh per group: frame, slide, cell, a sight...) and public/<gun>.webp (0.40, groups 0.71)."""
import numpy as np, cv2, pygltflib as G, os, sys
from paint import PAINT, NAMES, GUN
W = '/home/claude/gunwork/'; PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/')
g = np.load(W + GUN + '.npz'); groups = [str(x) for x in g['groups']]; blob = b''; gl = G.GLTF2(); gl.asset = G.Asset(version='2.0', generator='VANTA ZONE tools/gun'); gl.scene = 0; gl.scenes = [G.Scene(nodes=list(range(len(groups))))]
def add(a, target, typ, comp, mm=False):
    global blob
    b = a.tobytes(); gl.bufferViews.append(G.BufferView(buffer=0, byteOffset=len(blob), byteLength=len(b), target=target)); blob += b + b'\0' * (-len(b) % 4)
    gl.accessors.append(G.Accessor(bufferView=len(gl.bufferViews) - 1, componentType=comp, count=len(a) if typ != 'SCALAR' else a.size, type=typ, min=a.min(0).tolist() if mm else None, max=a.max(0).tolist() if mm else None)); return len(gl.accessors) - 1
for i, name in enumerate(groups):
    f = g['f'][g['slide'] == i]; m = g['mat'][g['slide'] == i]; used, inv = np.unique(f, return_inverse=True); inv = inv.reshape(-1, 3).astype(np.uint16)
    vm = np.zeros(len(used), int); vm[inv.ravel()] = np.repeat(m, 3); sh = np.array([PAINT[n][4:6] for n in NAMES], np.float32)[vm]      # gloss, metal per vertex
    A = G.Attributes(POSITION=add((g['v'][used] / 100).astype(np.float32), 34962, 'VEC3', 5126, True), NORMAL=add(g['n'][used].astype(np.float32), 34962, 'VEC3', 5126), TEXCOORD_0=add(g['uv'][used].astype(np.float32), 34962, 'VEC2', 5126), TEXCOORD_1=add(sh, 34962, 'VEC2', 5126))
    gl.meshes.append(G.Mesh(name=name, primitives=[G.Primitive(attributes=A, indices=add(inv, 34963, 'SCALAR', 5123))])); gl.nodes.append(G.Node(name='gun_' + name, mesh=i)); print(name, len(f), 'triangles', len(used), 'vertices')
gl.buffers = [G.Buffer(byteLength=len(blob))]; gl.set_binary_blob(blob); gl.save_binary(PUB + GUN + '.glb')
cv2.imwrite(PUB + GUN + '.webp', cv2.imread(W + GUN + '_paint.png'), [cv2.IMWRITE_WEBP_QUALITY, 88])
for n in (GUN + '.glb', GUN + '.webp'): print(n, os.path.getsize(PUB + n) // 1024, 'KB')
