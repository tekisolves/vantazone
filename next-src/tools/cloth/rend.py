import numpy as np, trimesh, cv2
from trimesh.ray.ray_pyembree import RayMeshIntersector
def render(meshes, cols, eye, tgt, up=(0,1,0), fov=30, size=(500,400), ss=2, ortho=None):
    """meshes: list of (V,F); cols: list of rgb; simple clay render with embree"""
    V=[];F=[];C=[];o=0
    for (v,f),c in zip(meshes,cols):
        V.append(np.asarray(v,float));F.append(np.asarray(f)+o);o+=len(v);C+= [c]*len(f)
    m=trimesh.Trimesh(np.vstack(V),np.vstack(F),process=False);C=np.array(C,float)
    S=1000.; mm=trimesh.Trimesh(m.vertices*S,m.faces,process=False); R=RayMeshIntersector(mm)
    eye=np.array(eye,float);tgt=np.array(tgt,float);f=tgt-eye;f/=np.linalg.norm(f);r=np.cross(up,f);r/=np.linalg.norm(r);u=np.cross(f,r)   # left-handed (x right, y up, z fwd)
    W,H=size[0]*ss,size[1]*ss;x=(np.arange(W)+.5)/W*2-1;y=1-(np.arange(H)+.5)/H*2;X,Y=np.meshgrid(x,y)
    t=np.tan(np.radians(fov/2))
    if ortho: O=eye+ (X.ravel()[:,None]*r*ortho*W/H+Y.ravel()[:,None]*u*ortho);D=np.tile(f,(W*H,1))
    else: D=f+X.ravel()[:,None]*r*t*W/H+Y.ravel()[:,None]*u*t;D/=np.linalg.norm(D,axis=1)[:,None];O=np.tile(eye,(W*H,1))
    tri=R.intersects_first(O*S,D); img=np.ones((W*H,3))*[.62,.66,.70]; hit=tri>=0
    n=m.face_normals[tri[hit]];d=D[hit];n=np.where((n*d).sum(1)[:,None]>0,-n,n)
    L=np.array([.4,.8,.0])-f*.6+r*-.3;L/=np.linalg.norm(L);lam=np.clip(n@L,0,1)*.75+.25+np.clip(n[:,1],0,1)*.1
    img[hit]=C[tri[hit]]*lam[:,None]
    im=(np.clip(img,0,1)**(1/1.6)*255).astype(np.uint8).reshape(H,W,3)
    return cv2.resize(im,size,interpolation=cv2.INTER_AREA)[:,:,::-1]
