import OpenEXR,numpy as np,cv2,json,sys
from scipy.ndimage import gaussian_filter
from PIL import Image
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
pal=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],'f4')
def read(p):
    f=OpenEXR.File(p);d={}
    for q in f.parts:
        for k,v in q.channels.items():
            t=(str(q.header.get('name'))+'.'+k).lower();n=[n for n in('Combined','Depth','Normal','Object','Material') if n.lower() in t]
            if n:d[n[0]+(k[-1] if n[0]=='Normal' else '')]=v.pixels
    return d
def noise(h,w,s,seed,ax=1.):
    r=np.random.default_rng(seed);a=r.normal(size=(max(4,int(h/s*ax)+3),max(4,int(w/s)+3))).astype('f4');a=cv2.resize(a,(w,h),interpolation=cv2.INTER_CUBIC);return a/(a.std()+1e-6)
def kuwa(img,r,q=8.,ang=None):
    """painted planes: eight brush directions, the calmest one wins (generalised Kuwahara)"""
    n=8;y,x=np.mgrid[-r:r+1,-r:r+1].astype('f4');G=np.exp(-(x*x+y*y)/(2*(r*.5)**2));A=np.arctan2(y,x);num=0;den=0;im2=img*img
    for i in range(n):
        d=(A-i*2*np.pi/n+np.pi)%(2*np.pi)-np.pi;k=np.clip(np.cos(d*1.6),0,1)*(abs(d)<np.pi/2.2)*G;k[r,r]=G[r,r]*.5;k/=k.sum();m=cv2.filter2D(img,-1,k,borderType=cv2.BORDER_REFLECT);v=np.abs(cv2.filter2D(im2,-1,k,borderType=cv2.BORDER_REFLECT)-m*m).sum(2);w=1/(1+(255*np.sqrt(v)/3.2)**q);num=num+m*w[...,None];den=den+w[...,None]
    return num/den
def sky(h,w,hor):
    """a wash on paper: pale low down, grey-blue above, long brushed clouds, three ranges each paler, and cloud where the island ends"""
    Y,X=np.mgrid[0:h,0:w].astype('f4');t=np.clip((hor-Y)/hor,0,1);u=X/w
    c=pal('#e3bf93')*(1-ss(0,.32,t))[...,None]+pal('#a9acae')*ss(0,.32,t)[...,None];c=c*(1-ss(.25,1.,t))[...,None]+pal('#6f7a85')*ss(.25,1.,t)[...,None]
    k=w/640
    cl=noise(h,w,190*k,14,5.5)*.62+noise(h,w,70*k,2,6)*.26+noise(h,w,20*k,3,7)*.14;m=ss(.05,1.7,cl)*ss(.02,.22,t)*.62;c=c*(1-m[...,None])+(pal('#efd3ad')*(1-t[...,None]*.55)+pal('#8b97a3')*t[...,None]*.55)*m[...,None]
    for i,(hh,col) in enumerate(((.200,'#b9ada0'),(.140,'#9b9a9a'),(.080,'#7f8790'))):
        rg=noise(1,w,95*k/(1+i*.4),20+i)[0]*.030+noise(1,w,28*k,30+i)[0]*.009+noise(1,w,7*k,40+i)[0]*.0025+hh;m=ss(0,2.*k,(rg[None]*hor-(hor-Y)));f=ss(.0,.13,t)*.8+.1;c=c*(1-(m*f)[...,None])+pal(col)*(m*f)[...,None]
    fl=noise(h,w,85*k,7,2.6)*.5+noise(h,w,30*k,8,2.4)*.35;low=ss(hor*.985-14*k*fl,hor*1.03-14*k*fl,Y);c=c*(1-low[...,None])+(pal('#dccbb4')+.05*fl[...,None]-.10*ss(hor,h,Y)[...,None])*low[...,None];return c.astype('f4')
def run(src,out,mode,exp=1.0,hor=.56):
    d=read(src);rgba=d['Combined'];h,w=rgba.shape[:2];k=w/1600 if mode=='hero' else w/1100
    a=rgba[...,3:4];rgb=rgba[...,:3]/np.maximum(a,1e-4)*(a>1e-3);z=d['Depth'].reshape(h,w);nr=np.stack([d['NormalX'],d['NormalY'],d['NormalZ']],-1);mi=np.round(d['Material'].reshape(h,w)).astype(int);ids=json.load(open(src[:-4]+'.json'));inv={v:n for n,v in ids.items()}
    env=np.isin(mi,[v for n,v in ids.items() if n.split('.')[0] in('stone','wallS','timber','clay','roof','ban','lamp')]);man=(a[...,0]>.4)&~env;hairy=np.isin(mi,[ids[n] for n in('silver','grey','mane') if n in ids]);skin=np.isin(mi,[v for n,v in ids.items() if n.endswith('_head')])
    hairy=cv2.morphologyEx(hairy.astype('u1'),cv2.MORPH_CLOSE,np.ones((max(3,round(4*k))|1,)*2)).astype(bool)   # pepper: single dark gaps between strands are filled in
    L0=rgb.mean(2);md=cv2.medianBlur(np.clip(rgb,0,4).astype('f4'),5);rgb=np.where((hairy&(L0<md.mean(2)*.72))[...,None],md,rgb)
    c=rgb*exp;L=c@np.array([.25,.6,.15],'f4');c=c*(1/(1+.42*np.maximum(L-.35,0)))[...,None]        # the light rolls off, it never burns
    bn=np.isin(mi,[v for n,v in ids.items() if n.split('.')[0]=='ban'])[...,None];c=c*(1-.52*bn)
    c=np.clip(c,0,1.2)**(1/2.2);lum=c@np.array([.3,.59,.11],'f4')
    q_=gaussian_filter(skin.astype('f4'),1.*k)[...,None]*.42;c=c*(1-q_)+(lum[...,None]*np.array([1.20,.97,.80],'f4'))*q_
    if man.any():                                                                                # black cloth is never a hole: the shade is blue-grey
        c=c+(np.array([.030,.036,.052],'f4')*(1-ss(.0,.42,lum))[...,None])*(~env)[...,None]
    if mode=='hero':
        g=pal('#d9b88f')*.5+pal('#8d9aa6')*.5;f=(1-np.exp(-np.maximum(z-4.6,0)*.082))*env*.95;c=c*(1-f[...,None])+g*f[...,None]
        bg=sky(h,w,h*hor)
    else:
        Y,X=np.mgrid[0:h,0:w].astype('f4');bg=(pal('#b9b0a1')*(1.02-.16*((X/w-.5)**2+(Y/h-.45)**2)[...,None]*2)).astype('f4');bg=bg*(1+.022*noise(h,w,120*k,5)[...,None]+.012*noise(h,w,30*k,6)[...,None])
    c=(c*a+bg*(1-a)).astype('f4')
    r1=max(2,round(6*k));r2=max(2,round(3*k));big=kuwa(c,r1);small=kuwa(c,r2);bg2=kuwa(c,max(3,round(9*k))) if mode=='hero' else big
    fine=gaussian_filter((skin|hairy).astype('f4'),4*k)[...,None];mm=gaussian_filter(man.astype('f4'),1.2*k)[...,None];p=bg2*(1-mm)+(big*.55+small*.45)*mm;fc=(small*.62+c*.38);p=p*(1-fine)+fc*fine
    # the pen: where shapes end, where planes turn, hair-thin, heavier in shade, and never quite even
    zz=np.where(a[...,0]>.4,z,60.);lz=np.log(np.maximum(zz,.1));e1=np.maximum(abs(cv2.Sobel(lz,cv2.CV_32F,1,0)),abs(cv2.Sobel(lz,cv2.CV_32F,0,1)))/8
    e1=ss(.004,.012,e1)*man+ss(.02,.06,e1)*env*.6
    nn=nr.astype('f4').copy();nn[hairy]=0;e2=sum(np.hypot(cv2.Sobel(nn[...,i],cv2.CV_32F,1,0),cv2.Sobel(nn[...,i],cv2.CV_32F,0,1)) for i in range(3))/8;e2=ss(.16,.42,e2)*(man*.55+env*.28)*(~hairy)
    hm=cv2.dilate(hairy.astype('u1'),np.ones((3,3)));hm2=cv2.erode(cv2.morphologyEx(hairy.astype('u1'),cv2.MORPH_CLOSE,np.ones((max(5,round(9*k)),)*2)),np.ones((3,3)));e1=e1*(1-.95*cv2.dilate(hm,np.ones((5,5))));e2=e2*(1-hm2)
    mm_=mi.astype('f4');e3=((abs(cv2.Sobel(mm_,cv2.CV_32F,1,0))+abs(cv2.Sobel(mm_,cv2.CV_32F,0,1)))>.5)*man*.6*(1-hm)*(1-hm2)
    ink=np.maximum(np.maximum(e1,e2),e3).astype('f4');ink=gaussian_filter(ink,.55*max(k,.6));ink*=(.72+.28*noise(h,w,34*k,11));ink=np.clip(ink,0,1)[...,None];p=p*(1-.80*ink)+pal('#14121a')*.80*ink
    # strokes in the shade, the way the Runner is drawn
    Y,X=np.mgrid[0:h,0:w].astype('f4');wob=noise(h,w,40*k,12)*1.1;st=((X*.80+Y*.60)/(6.2*k)+wob*.5)%1;l2=p@np.array([.3,.59,.11],'f4');hs=ss(.30,.45,abs(st-.5))*ss(-.2,.9,noise(h,w,26*k,13));dk=ss(.22,.05,l2)*man*(~hairy)
    p=p+(np.array([.030,.036,.050],'f4')*(hs*dk)[...,None]);sk=ss(.46,.25,l2)*skin;p=p*(1-.16*(hs*sk)[...,None])
    # paper and brush
    W=np.array(Image.open('../vz/next-src/public/wash.webp').convert('RGB')).astype('f4')/255;sz=int(900*k)+1;W=cv2.resize(W,(sz,sz));W=np.tile(W,(h//sz+1,w//sz+1,1))[:h,:w];ws=W[...,0]-W[...,0].mean();db=W[...,1]-W[...,1].mean()
    amt=(1-.6*fine[...,0])*(.7+.3*(1-man));p=p*(1+(.13*ws+.07*db)*amt)[...,None]
    r=np.random.default_rng(1);gr=gaussian_filter(r.normal(size=(h,w)).astype('f4'),.7);p=p+(gr*.011)[...,None]
    if mode=='hero':
        v=1-.30*np.clip(((X/w-.5)/.72)**2+((Y/h-.46)/.80)**2-.25,0,1);p=p*v[...,None];gl=ss(.62,.95,p@np.array([.45,.45,.1],'f4'))*env;gl=gaussian_filter(gl*1.,26*k);p=p+gl[...,None]*np.array([.30,.17,.06],'f4')
        l3=(p@np.array([.3,.59,.11],'f4'))[...,None];p=p+(l3-.42)*.07
    p=np.clip(p,0,1);Image.fromarray((p*255+.5).astype('u1')).save(out,quality=94);print(out,p.shape)
if __name__=='__main__':run(sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]) if len(sys.argv)>4 else 1.)
