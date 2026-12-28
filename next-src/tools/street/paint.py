# THE BRUSHWORK of the painted-ink street: ONE picture, 1024 px, that tiles. Every wall, stone and cloth reads it (src/style/inkwash.js).
#   red   = washes: big pools of pigment, darker where a pool dried at its edge
#   green = dry brush: thousands of bristly strokes, mostly along the picture
#   blue  = the pen: broken cracks, chips and short hatches
# Run: python3 paint.py  ->  ../../public/wash.webp
import numpy as np, cv2
N=1024; rng=np.random.default_rng(12)
def noise(cells,oct=4,gain=.55):                                   # noise that tiles
    out=np.zeros((N,N),np.float32); a=1.; s=0.
    for o in range(oct):
        c=cells*2**o; g=rng.random((c,c),dtype=np.float32); g=np.pad(g,2,mode='wrap'); k=N//c
        big=cv2.resize(g,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC); out+=a*big[2*k:2*k+N,2*k:2*k+N]; s+=a; a*=gain
    return out/s
def norm(x,lo=1,hi=99): a,b=np.percentile(x,[lo,hi]); return np.clip((x-a)/(b-a),0,1)
def warp(img,ax,ay): y,x=np.mgrid[0:N,0:N].astype(np.float32); return cv2.remap(img,(x+ax)%N,(y+ay)%N,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
# red: pools
b=norm(noise(4,5)); wx,wy=(noise(8,4)-.5)*150,(noise(8,4)-.5)*150; b=warp(b,wx,wy); lv=b*5; f=lv-np.floor(lv); pool=(np.floor(lv)+np.clip(f*5,0,1))/5
edge=np.exp(-((f-.06)/.05)**2); R=np.clip(.18+.70*(.45*pool+.55*b)-.16*edge+.10*(noise(64,3)-.5),0,1)
# green: strokes
G=np.full((N,N),128,np.float32)
for i in range(5200):
    x,y=rng.integers(0,N,2); L=int(rng.gamma(3,34))+20; w=int(rng.integers(5,20)); v=rng.normal(0,44); th=rng.normal(0,.10); m=np.zeros((w*2+30,L+30),np.float32)
    br=np.convolve(rng.random(w+8),[.25,.5,.25],'same')[4:4+w]; u=np.linspace(0,1,L); env=np.clip(u*14,0,1)*np.clip((1-u)*2.6,0,1)**.7
    S=np.clip((br[:,None]*1.5-.12)-(1-env[None])*rng.random((w,1))*1.1,0,1)*env[None]**.4; m[15+w//2:15+w//2+w,15:15+L]=S
    M=cv2.getRotationMatrix2D((L/2+15,w+15),th*57,1); m=cv2.warpAffine(m,M,(m.shape[1],m.shape[0])); yy=(np.arange(m.shape[0])+y)%N; xx=(np.arange(m.shape[1])+x)%N; ix=np.ix_(yy,xx); G[ix]=G[ix]*(1-.62*m)+(128+v)*.62*m
G=norm(G,.5,99.5)
# blue: the pen
B=np.zeros((N*3,N*3),np.uint8)
def line(p,t,v):
    for ox in(0,N,2*N):
        for oy in(0,N,2*N): cv2.polylines(B,[np.int32((np.array(p)+[ox,oy])*16)],False,int(v),t,cv2.LINE_AA,4)
for i in range(46):                                                # cracks that wander and run dry
    p=rng.random(2)*N; a=rng.normal(1.57,.6); P=[p.copy()]
    for k in range(int(rng.integers(8,26))): a+=rng.normal(0,.42); p=p+np.array([np.cos(a),np.sin(a)])*rng.uniform(5,15); P.append(p.copy())
    n=len(P); line(P[:n*2//3],2,235); line(P[n//2:],1,190)
for i in range(120):                                               # chips
    p=rng.random(2)*N; r=rng.uniform(3,11); k=[p+r*rng.uniform(.6,1.2)*np.array([np.cos(t),np.sin(t)*.7]) for t in np.linspace(0,rng.uniform(3,6),7)]; line(k,1,200)
for i in range(70):                                                # a few pen strokes side by side
    p=rng.random(2)*N
    for k in range(int(rng.integers(3,8))): q=p+np.array([k*6.,rng.normal(0,4)]); line([q,q+np.array([9,-rng.uniform(16,34)])],1,150)
B=B[N:2*N,N:2*N].astype(np.float32)/255
img=np.dstack([B,G,R]); cv2.imwrite('../../public/wash.webp',(img*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82]); cv2.imwrite('/home/claude/shots/wash.jpg',np.hstack([(c*255).astype(np.uint8) for c in(R,G,B)])[::2,::2])
