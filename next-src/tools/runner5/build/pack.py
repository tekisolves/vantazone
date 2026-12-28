import cv2,numpy as np,os,shutil
P='/home/claude/vantazone/next-src/public/runner5/';os.makedirs(P,exist_ok=True)
r=lambda f:cv2.imread(f)
def w(n,i,q=88):cv2.imwrite(P+n+'.webp',i,[cv2.IMWRITE_WEBP_QUALITY,q])
# clothes: brushed colour (small strokes that follow the folds), then the small pictures
n_=r('out/O_normal.png');bad=((n_[...,0]<172)).astype('u1')*255;bad=cv2.dilate(bad,np.ones((5,5),'u1'))
c=r('out/O_color.png')
def heal(i):   # where a tight fold hid the cloth from the bake, carry the cloth across
    s=cv2.resize(i,(1024,1024),interpolation=cv2.INTER_AREA);m=cv2.resize(bad,(1024,1024),interpolation=cv2.INTER_NEAREST);f=cv2.resize(cv2.inpaint(s,m,5,cv2.INPAINT_TELEA),(2048,2048));a=cv2.GaussianBlur(cv2.dilate(bad,np.ones((3,3),'u1')).astype('f4')/255,(0,0),1.5)[...,None];return (i*(1-a)+f*a).astype('u1')
c=heal(c);n_=heal(n_);b=cv2.bilateralFilter(c,9,26,7);o=cv2.xphoto.oilPainting(b,3,1);w('o_color',cv2.addWeighted(b,.45,o,.55,0),90)
w('o_normal',n_,90)
g=lambda f:cv2.imread(f,0)
em=r('out/O_emit.png').max(2).astype('f4')/255;em=np.clip((em**2.2)*2.2,0,1);ao=cv2.max(g('out/O_ao.png'),70)
mx=np.dstack([(em*255).astype('u1'),g('out/O_rough.png'),ao]);w('o_mix',cv2.resize(mx,(1024,1024),interpolation=cv2.INTER_AREA) if 0 else mx,86)
h=r('tex/head.png');w('h_color',cv2.addWeighted(h,.6,cv2.bilateralFilter(h,9,22,7),.4,0),92)
hn=cv2.resize(r('out/H_normal.png'),(1024,1024));w('h_normal',hn,92)
hr=cv2.resize(g('tex/headR.png'),(1024,1024));ha=cv2.resize(g('out/H_ao.png'),(1024,1024));w('h_mix',np.dstack([np.zeros_like(hr),hr,ha]),88)
l=r('tex/loc.png');w('l_color',l,90);w('l_normal',r('tex/locN.png'),90);b=g('tex/locB.png');w('l_mix',np.dstack([np.zeros_like(b),np.full_like(b,235),np.clip(b.astype(int)*.6+110,0,255).astype('u1')]),85)
# velvet: the pile lies in soft patches, brushed this way and that; crest: flat thread colours
rg=np.random.default_rng(8);T_=256
def nz(sx,sy):
    a=np.tile(rg.normal(size=(T_,T_)).astype('f4'),(3,3));a=cv2.GaussianBlur(a,(0,0),sigmaX=sx,sigmaY=sy)[T_:2*T_,T_:2*T_];return (a-a.mean())/a.std()
pile=nz(9,14)*.55+nz(3,5)*.35+nz(.7,1.4)*.30;nap=np.clip(.55+.17*pile,0,1);w('s_color',(np.dstack([.16+.05*nap,.07+.04*nap,.42+.10*nap])*255).astype('u1'),88)
hh=nz(1.0,2.2)*.6+pile*.6;gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))*.10;gy=(np.roll(hh,-1,0)-np.roll(hh,1,0))*.10;nn=np.dstack([np.ones_like(gx),gy,-gx]);nn/=np.linalg.norm(nn,axis=2)[...,None];w('s_normal',((nn*.5+.5)*255).astype('u1'),90)
w('s_mix',(np.dstack([np.zeros_like(nap),np.full_like(nap,.95),nap])*255).astype('u1'),88)
cr=r('tex/crest.png');w('crest',cr,96);w('crest_mix',np.dstack([np.zeros(cr.shape[:2],'u1'),np.full(cr.shape[:2],225,'u1'),np.full(cr.shape[:2],250,'u1')]),90)
for n in('o_color','o_normal','o_mix','h_color'):
    i=cv2.imread(P+n+'.webp');w(n+'_s',cv2.resize(i,(1024,1024),interpolation=cv2.INTER_AREA),88)
shutil.copy('out/runner5.glb',P+'runner5.glb')
for f in sorted(os.listdir(P)):print(f,os.path.getsize(P+f)>>10,'KB')
