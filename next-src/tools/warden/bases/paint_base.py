import os
# paint_base.py: painted ink for places. python3 paint_base.py in.exr out.jpg day|dusk|night|inside horizon fog(m) exposure
exec(open('/home/claude/w/paint.py').read().split("def run(")[0])
def main(src,out,mood,hor,fog,exp):
    d=read(src);rgba=d['Combined'];h,w=rgba.shape[:2];k=w/1600;a=rgba[...,3:4];rgb=rgba[...,:3]/np.maximum(a,1e-4)*(a>1e-3);z=d['Depth'].reshape(h,w);nr=np.stack([d['Normal'+c] for c in'XYZ'],-1).astype('f4');mi=np.round(d['Material'].reshape(h,w)).astype(int);ids=json.load(open(src[:-4]+'.json'))
    on=a[...,0]>.4;env=np.isin(mi,[v for n,v in ids.items() if n.startswith('E_')]);man=on&~env;G=[np.isin(mi,[v for n,v in ids.items() if n.startswith(p)]) for p in('ember','warmW','tealS')];man&=~(G[0]|G[1]|G[2]);skin=np.isin(mi,[v for n,v in ids.items() if n.endswith('_head')])
    Y,X=np.mgrid[0:h,0:w].astype('f4');lumw=np.array([.3,.59,.11],'f4')
    bg=sky(h,w,h*hor)
    if os.environ.get('OPEN'):                                                 # above the cloud there is no land to see: only sky and a floor of cloud
        t=np.clip(1-Y/(h*hor),0,1);bg=pal('#e3bf93')*(1-ss(0,.5,t))[...,None]+pal('#8a949e')*ss(0,.5,t)[...,None];cl=noise(h,w,190*k,14,5.5)*.62+noise(h,w,70*k,2,6)*.3+noise(h,w,20*k,3,7)*.14;m=(ss(-.1,1.6,cl)*.5)[...,None];bg=(bg*(1-m)+pal('#f2dcbc')*m).astype('f4')
    if mood=='dusk':t=np.clip(1-Y/(h*hor),0,1)[...,None];b=(bg@lumw)[...,None];bg=(bg*.5+b*.5)*(np.array([1.10,.66,.50],'f4')*(1-t)+np.array([.42,.50,.66],'f4')*t)
    if mood=='night':b=(bg@lumw)[...,None];bg=(bg*.3+b*.7)*np.array([.34,.45,.64],'f4')*(.62+.5*(Y/h))[...,None]
    if mood=='inside':bg=np.zeros_like(bg)+np.array([.10,.11,.145],'f4')
    fogc={'day':pal('#cfc2ae'),'dusk':np.array([.60,.47,.44],'f4'),'night':np.array([.20,.27,.38],'f4'),'inside':np.array([.20,.19,.22],'f4')}[mood]
    c=rgb*exp;L=c@np.array([.25,.6,.15],'f4');c=c*(1/(1+.42*np.maximum(L-.35,0)))[...,None];c=np.clip(c,0,1.2)**(1/2.2);lum=c@lumw
    q=gaussian_filter(skin.astype('f4'),1.*k)[...,None]*.42;c=c*(1-q)+(lum[...,None]*np.array([1.20,.97,.80],'f4'))*q
    c=c+np.array([.040,.046,.064],'f4')*((1-ss(0,.42,lum))*on)[...,None]
    for g,lo,hi in((G[0],(.70,.10,.03),(1.,.42,.16)),(G[1],(.72,.38,.14),(1.,.84,.52)),(G[2],(.12,.55,.48),(.55,1.,.90))):
        e=np.clip(rgb.max(-1)/4,0,1)[...,None];c=np.where(g[...,None],np.array(lo,'f4')*(1-e)+np.array(hi,'f4')*e,c)
    f=((1-np.exp(-np.maximum(z-fog*.18,0)/fog))*on*.93)[...,None];f=np.where((G[0]|G[1]|G[2])[...,None],f*.45,f);c=c*(1-f)+fogc*f
    wt=np.isin(mi,[v for n,v in ids.items() if n.startswith('E_water')])
    if wt.any():sk_=gaussian_filter(np.random.default_rng(4).normal(size=(h,w)).astype('f4'),(40*k,1.1*k));sk_/=sk_.std();al=(np.clip(.62+.22*sk_,.15,1)*(1-.55*(Y/h)))[...,None]*(wt[...,None]);c=np.where(wt[...,None],c*al+bg*(1-al),c)
    c=(c*a+bg*(1-a)).astype('f4');cm=np.zeros((h,w),'f4')
    if os.environ.get('CLOUD'):                                              # the cloud comes up over whatever hangs lowest
        y0=float(os.environ['CLOUD']);n_=noise(h,w,210*k,31,2.6)*.55+noise(h,w,80*k,32,2.2)*.3+noise(h,w,26*k,33,2)*.15;e=Y/h-y0+.045*n_;m=ss(0,.06,e)*.97;cm=m;li=ss(0,.03,e)*ss(.09,.02,e);cb=(c*0+bg.mean((0,1))*.62+np.array([.20,.10,.07],'f4')*li[...,None]+.05*n_[...,None]);c=(c*(1-m[...,None])+cb*m[...,None]).astype('f4')
    big=kuwa(c,max(3,round(5*k)));small=kuwa(c,max(2,round(2.4*k)));bgk=kuwa(c,max(3,round(8*k)))
    mm=gaussian_filter(on.astype('f4'),1.2*k)[...,None];fine=gaussian_filter((man|G[0]|G[1]|G[2]).astype('f4'),1.5*k)[...,None];p=bgk*(1-mm)+(big*.45+small*.55)*mm;p=p*(1-fine*.75)+(small*.5+c*.5)*fine*.75
    zz=np.where(on,z,fog*30);lz=np.log(np.maximum(zz,.1)).astype('f4');e1=np.maximum(abs(cv2.Sobel(lz,cv2.CV_32F,1,0)),abs(cv2.Sobel(lz,cv2.CV_32F,0,1)))/8;e1=ss(.006,.03,e1)*on
    e2=sum(np.hypot(cv2.Sobel(nr[...,i],cv2.CV_32F,1,0),cv2.Sobel(nr[...,i],cv2.CV_32F,0,1)) for i in range(3))/8;e2=ss(.14,.42,e2)*(man*.4+env*.42);m_=mi.astype('f4');e3=((abs(cv2.Sobel(m_,cv2.CV_32F,1,0))+abs(cv2.Sobel(m_,cv2.CV_32F,0,1)))>.5)*on*.45
    gr_=np.isin(mi,[v for n,v in ids.items() if n.startswith(('E_grass','E_sand','E_tuft'))])*ss(fog*.12,fog*.5,z);e1=e1*(1-gr_);e2=e2*(1-gr_);ink=np.maximum(np.maximum(e1,e2),e3).astype('f4')*(1-.80*f[...,0])*(1-cm)*(1-.9*cv2.dilate(wt.astype('f4'),np.ones((5,5))));ink=gaussian_filter(ink,.5*max(k,.6));ink*=(.68+.32*noise(h,w,34*k,11));ink=np.clip(ink,0,1)[...,None];p=p*(1-.74*ink)+pal('#14121a')*.74*ink
    wob=noise(h,w,40*k,12)*1.1;st=((X*.80+Y*.60)/(6.2*k)+wob*.5)%1;l2=p@lumw;hs=ss(.30,.45,abs(st-.5))*ss(-.2,.9,noise(h,w,26*k,13));dk=ss(.24,.06,l2)*on;p=p+(np.array([.026,.032,.046],'f4')*(hs*dk)[...,None])
    W=np.array(Image.open('/home/claude/vz/next-src/public/wash.webp').convert('RGB')).astype('f4')/255;sz=int(900*k)+1;W=cv2.resize(W,(sz,sz));W=np.tile(W,(h//sz+1,w//sz+1,1))[:h,:w];p=p*(1+.13*(W[...,0]-W[...,0].mean())+.07*(W[...,1]-W[...,1].mean()))[...,None]
    p=p+gaussian_filter(np.random.default_rng(1).normal(size=(h,w)).astype('f4'),.7)[...,None]*.011
    for g,cc,am in((G[0],(1.,.30,.10),1.),(G[1],(1.,.58,.24),.8),(G[2],(.25,.95,.80),1.)):
        gm=(g*(1-f[...,0])).astype('f4')
        for s_,a_ in((3,.34),(11,.30),(36,.24),(90,.16)):p=p+gaussian_filter(gm,s_*k)[...,None]*a_*am*np.array(cc,'f4')*(.55 if mood=='day' else 1)
    v=1-.34*np.clip(((X/w-.5)/.72)**2+((Y/h-.5)/.80)**2-.25,0,1);p=p*v[...,None];l3=(p@lumw)[...,None];p=p+(l3-.42)*.08
    Image.fromarray((np.clip(p,0,1)*255+.5).astype('u1')).save(out,quality=93);print(out,p.shape)
if __name__=='__main__':main(sys.argv[1],sys.argv[2],sys.argv[3],*map(float,sys.argv[4:7]))
