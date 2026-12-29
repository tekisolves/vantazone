# THE MENU'S PAINTINGS: takes screenshots of the painted world and finishes them the way a painter would: small detail melts into flat strokes (a Kuwahara filter:
# every point takes the calmest of the eight little areas round it), the drawing stays, a breath of paper grain on top. python3 plates.py in.png out.webp [strength 0..1]
import sys, numpy as np, cv2
def kuwahara(im, r):
    f=im.astype(np.float32)/255; h,w,_=f.shape; k=2*r+1; yy,xx=np.mgrid[-r:r+1,-r:r+1].astype(np.float32); d=np.exp(-(xx**2+yy**2)/(2*(r*.55)**2)); ang=np.arctan2(yy,xx); num=np.zeros_like(f); den=np.zeros((h,w,1),np.float32)
    for i in range(8):
        a=(ang-i*np.pi/4+np.pi)%(2*np.pi)-np.pi; m=d*np.exp(-(a/.42)**2); m[r,r]=d[r,r]; m/=m.sum(); mu=cv2.filter2D(f,-1,m); sq=cv2.filter2D(f*f,-1,m); s=np.maximum(sq-mu*mu,0).sum(2,keepdims=True); q=1/(1+(s*900)**4); num+=mu*q; den+=q
    return num/den
if __name__=='__main__':
    src,out=sys.argv[1:3]; k=float(sys.argv[3]) if len(sys.argv)>3 else .8; im=cv2.imread(src); im=cv2.resize(im,(1920,1080),interpolation=cv2.INTER_AREA) if im.shape[1]>1920 else im
    p=kuwahara(im,max(3,im.shape[1]//380)); f=im.astype(np.float32)/255; g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); ed=np.clip(g-cv2.GaussianBlur(g,(0,0),1.6),-.2,.2)[...,None]; o=f*(1-k)+p*k+ed*.55*k
    rng=np.random.default_rng(5); n=cv2.GaussianBlur(rng.normal(size=o.shape[:2]).astype(np.float32),(0,0),sigmaX=5,sigmaY=.7); n/=n.std(); o*=(1+n[...,None]*.018); lum=o.mean(2,keepdims=True); o=lum+(o-lum)*1.08
    cv2.imwrite(out,(np.clip(o,0,1)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82]); print(out)
