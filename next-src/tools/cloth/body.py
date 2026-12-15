"""CLOTHES, step 0a: his body out of hero_tee.glb (points, skin weights, rest pose) -> hero.npz"""
import numpy as np,json,cv2,pygltflib as G
g=G.GLTF2().load('/home/claude/vantazone/next-src/public/hero_tee.glb');b=g.binary_blob();T={5126:np.float32,5123:np.uint16,5121:np.uint8,5125:np.uint32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=g.accessors[i];v=g.bufferViews[a.bufferView];n=NC[a.type];o=(v.byteOffset or 0)+(a.byteOffset or 0);d=T[a.componentType];st=v.byteStride
    if st and st!=n*d().nbytes: return np.stack([np.frombuffer(b,d,n,o+k*st) for k in range(a.count)])
    return np.frombuffer(b,d,n*a.count,o).reshape(a.count,n)
P=g.meshes[0].primitives[0];A=P.attributes;V=acc(A.POSITION).astype(float);F=acc(P.indices).reshape(-1,3).astype(int);C=acc(A.COLOR_0);J=acc(A.JOINTS_0).astype(int);W=acc(A.WEIGHTS_0).astype(float)
if W.max()>1.5: W/=255. if W.max()<256 else 65535.
R=np.round(C[:,0].astype(float)*(255 if C.dtype==np.float32 else 1)).astype(int)
IB=acc(g.skins[0].inverseBindMatrices).reshape(-1,4,4).transpose(0,2,1).astype(float)
names=[g.nodes[j].name for j in g.skins[0].joints]
np.savez('/home/claude/gunwork/hero.npz',V=V,F=F,J=J,W=W,R=R,IB=IB,names=names)
jp=np.linalg.inv(IB)[:,:3,3]
print(V.min(0),V.max(0),C.dtype,np.bincount(R));[print(n,p.round(3)) for n,p in zip(names,jp)]
print('xform nodes',[ (n.name,n.rotation,n.scale,n.translation) for n in g.nodes[:3]])
