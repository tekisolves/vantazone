"""CITY FOR PHONES: the same buildings with about a third of the triangles (meshoptimizer keeps the outline) -> public/city_lo.glb"""
import pygltflib as G, numpy as np, meshoptimizer as mo, os
here = os.path.dirname(os.path.abspath(__file__)); g = G.GLTF2().load(here + '/../public/city.glb'); b = g.binary_blob(); T = {5123: np.uint16, 5125: np.uint32, 5121: np.uint8}; extra = b''; n0 = n1 = 0
for m in g.meshes:
    for p in m.primitives:
        a = g.accessors[p.indices]; v = g.bufferViews[a.bufferView]; I = np.frombuffer(b, T[a.componentType], a.count, (v.byteOffset or 0) + (a.byteOffset or 0)).astype(np.uint32)
        A = g.accessors[p.attributes.POSITION]; V = g.bufferViews[A.bufferView]; s = V.byteStride or 12; o = (V.byteOffset or 0) + (A.byteOffset or 0); P = np.stack([np.frombuffer(b, np.float32, 3, o + k * s) for k in range(A.count)]) if s != 12 else np.frombuffer(b, np.float32, A.count * 3, o).reshape(-1, 3)
        n0 += len(I) // 3
        if len(I) > 900:
            u, inv = np.unique(P.round(4), axis=0, return_inverse=True); dst = np.zeros_like(I); k = mo.simplify(dst, np.ascontiguousarray(I), np.ascontiguousarray(P), target_index_count=int(len(I) * .34) // 3 * 3, target_error=.02); k = k[0] if isinstance(k, tuple) else k
            if k > len(I) * .5: k = mo.simplify_sloppy(dst, np.ascontiguousarray(I), np.ascontiguousarray(P), target_index_count=int(len(I) * .34) // 3 * 3, target_error=.01); k = k[0] if isinstance(k, tuple) else k
            if 0 < k < len(I): I = dst[:k]
        n1 += len(I) // 3; t = np.uint16 if A.count < 65536 else np.uint32; d = I.astype(t).tobytes(); g.bufferViews.append(G.BufferView(buffer=0, byteOffset=len(b) + len(extra), byteLength=len(d), target=34963)); extra += d + b'\0' * (-len(d) % 4)
        g.accessors.append(G.Accessor(bufferView=len(g.bufferViews) - 1, componentType=5123 if t is np.uint16 else 5125, count=len(I), type='SCALAR')); p.indices = len(g.accessors) - 1
g.buffers[0].byteLength = len(b) + len(extra); g.set_binary_blob(b + extra); g.save_binary(here + '/../public/city_lo.glb'); print(n0, '->', n1, 'triangles', os.path.getsize(here + '/../public/city_lo.glb') // 1024, 'KB')
