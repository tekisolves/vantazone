import numpy as np,sys
from PIL import Image
def draw(V,F,U,tex,R=520,yaw=.5,N=None):
    c,s=np.cos(yaw),np.sin(yaw);x=V[:,0]*c-V[:,1]*s;y=V[:,0]*s+V[:,1]*c;z=V[:,2];k=R/2.05;px=R*.3+x*k;py=R*.97-z*k;im=np.full((R,int(R*.6),3),150,'f4');Z=np.full(im.shape[:2],1e9)
    th,tw=tex.shape[:2]
    for a,b,d in F:
        X=px[[a,b,d]];Y=py[[a,b,d]];x0,x1=int(max(0,X.min())),int(min(im.shape[1]-1,X.max()+1));y0,y1=int(max(0,Y.min())),int(min(R-1,Y.max()+1))
        D=(Y[1]-Y[2])*(X[0]-X[2])+(X[2]-X[1])*(Y[0]-Y[2])
        if abs(D)<1e-9 or x1<x0 or y1<y0:continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));w0=((Y[1]-Y[2])*(gx-X[2])+(X[2]-X[1])*(gy-Y[2]))/D;w1=((Y[2]-Y[0])*(gx-X[2])+(X[0]-X[2])*(gy-Y[2]))/D;w2=1-w0-w1;m=(w0>=0)&(w1>=0)&(w2>=0)
        d_=w0*y[a]+w1*y[b]+w2*y[d];q=m&(d_<Z[y0:y1+1,x0:x1+1]);uv=w0[...,None]*U[a]+w1[...,None]*U[b]+w2[...,None]*U[d];t=tex[np.clip(((1-uv[...,1])*th).astype(int),0,th-1),np.clip((uv[...,0]*tw).astype(int),0,tw-1)];Z[y0:y1+1,x0:x1+1][q]=d_[q];im[y0:y1+1,x0:x1+1][q]=t[q]
    return np.clip(im*1.35,0,255).astype('u1')
if __name__=='__main__':
    W=sys.argv[1];z=np.load('lw/%s.npz'%W);r=[]
    for l in(0,1,2):
        t=np.array(Image.open('lw/%s_%d.png'%(W,l)))[:,:,:3].astype('f4')
        for y in((.5,3.6) if l<2 else (.5,)):r.append(draw(z['v%d'%l],z['i%d'%l],z['u%d'%l],t,720,y))
    Image.fromarray(np.concatenate(r,1)).save('/tmp/v_%s.png'%W)
