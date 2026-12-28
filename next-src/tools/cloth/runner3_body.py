"""THE RUNNER v3's BODY (28 Dec 2026): v2's, with arms of the right length -> public/hero_r3.glb        (v2's hero_r.glb is not touched)

    python3 body.py ; python3 runner2_body.py ; python3 runner3_body.py

MEASURED against the standard table (Drillis & Contini 1966, every segment as a share of height; he is 1.83 m):
                 table    he was    he is now
    upper arm    34 cm    25 cm     30 cm       (the table counts from the top of the shoulder, about 3 cm above the joint we measure from)
    forearm      27       24        26
    thigh        45       43        43          fine, left alone
    shin         45       46        46          fine
    foot         28       27        27          fine
Hanging, his fingertips now reach the middle of his thigh, as they should. Shoulders: v2 hangs the arms 11% further out; v3 3% (heroes.js `broad`).
Nothing in the clips sets these lengths (they only turn the bones), and every reach in the game measures the arm as it is, so no move had to change."""
import numpy as np, pygltflib as G, os
HERE = os.path.dirname(os.path.abspath(__file__)); PUB = HERE + '/../../public/'
UPPER, FORE = 1.19, 1.08                                                                    # how much longer
S0, E0, H0 = .212, .463, .706                                                               # shoulder, elbow and wrist, out from the middle, arms straight out
def longer(x): a = np.abs(x); return a + (UPPER - 1) * np.clip(a - S0, 0, E0 - S0) + (FORE - 1) * np.clip(a - E0, 0, H0 - E0)
def stretch(P, arm):
    """points in the made-in pose (arms straight out) moved to where they sit on the longer arm. arm = how much of each hangs on the arm bones, 0..1. His clothes use it too (runner3_kit.py)"""
    P = np.array(P, float); P[:, 0] += np.sign(P[:, 0]) * (longer(P[:, 0]) - np.abs(P[:, 0])) * arm; return P
if __name__ == '__main__':
    g = G.GLTF2().load(PUB + 'hero_r.glb'); blob = bytearray(g.binary_blob()); T = {5126: np.float32, 5123: np.uint16}; NC = {'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def acc(i): a = g.accessors[i]; v = g.bufferViews[a.bufferView]; o = (v.byteOffset or 0) + (a.byteOffset or 0); return np.frombuffer(blob, T[a.componentType], a.count * NC[a.type], o).reshape(a.count, -1).copy(), o
    names = [g.nodes[j].name for j in g.skins[0].joints]; arm = np.array([n.startswith(('upperarm', 'lowerarm', 'hand')) for n in names]); A = g.meshes[0].primitives[0].attributes
    (P, oP), (J, _), (W, _), (M, oM) = acc(A.POSITION), acc(A.JOINTS_0), acc(A.WEIGHTS_0), acc(g.skins[0].inverseBindMatrices); P2 = stretch(P, (W * arm[J]).sum(1)).astype(np.float32); blob[oP:oP + P2.nbytes] = P2.tobytes(); a = g.accessors[A.POSITION]; a.min, a.max = P2.min(0).tolist(), P2.max(0).tolist()
    M = M.reshape(-1, 4, 4)                                                                     # (column by column, as glTF keeps them: M[i].T is the matrix)
    for i, n in enumerate(names):
        if not n.startswith(('lowerarm', 'hand')): continue
        at = np.linalg.inv(M[i].T)[:3, 3]; d = np.sign(at[0]) * (longer(at[0]) - abs(at[0])); mv = np.eye(4); mv[0, 3] = -d; M[i] = (M[i].T @ mv).T
        nd = g.nodes[g.skins[0].joints[i]]; k = UPPER if n.startswith('lower') else FORE; nd.translation = [q * k for q in nd.translation]
        print(n, np.round(at, 3), '->', np.round(np.linalg.inv(M[i].T)[:3, 3], 3))
    M = M.reshape(-1, 16).astype(np.float32); blob[oM:oM + M.nbytes] = M.tobytes(); g.set_binary_blob(bytes(blob)); g.save(PUB + 'hero_r3.glb'); print('hero_r3.glb', os.path.getsize(PUB + 'hero_r3.glb') // 1024, 'KB')
