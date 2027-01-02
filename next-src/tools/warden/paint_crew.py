# Painted Ink, for the war picture: the same brush, plus the glow of the locks and the shadow that stands up behind him
import re
src=open('/home/claude/w/paint.py').read().split("if __name__")[0]
src=src.replace("def run(src,out,mode,exp=1.0,hor=.56):","def run(src,out,mode,exp=1.0,hor=.56,cx=.5,fy=.89,hd_=.17):")
src=src.replace("in('stone','wallS'","in('sealG','stone','wallS'").replace("'silver','grey','mane') if n in ids])","'silver','grey','mane') if n in ids])\n    emb=np.isin(mi,[v for n,v in ids.items() if n.startswith('ember') and 'Lo' not in n]);seal=np.isin(mi,[v for n,v in ids.items() if n.startswith('sealG')])",1)
# ember keeps its colour: crimson with a hot heart, never pink
src=src.replace("    c=np.clip(c,0,1.2)**(1/2.2)","    E_=np.clip(rgb[...,0]/6.,0,1)[...,None];hot=np.array([.62,.012,.020],'f4')*(1-E_)+np.array([1.05,.16,.10],'f4')*E_;fe_=np.isin(mi,[v for n,v in ids.items() if n.split('.')[0] in('warIron','legSteel','rimIron')])[...,None];c=np.where(fe_,c*np.array([.60,.62,.68],'f4'),c);c=np.where(emb[...,None],hot,c);sl=np.clip(rgb[...,0]*.5,0,1)[...,None]\n    c=np.clip(c,0,1.2)**(1/2.2)",1)
src=src.replace("bg=sky(h,w,h*hor)","bg=sky(h,w,h*hor);bg=bg*np.array([.93,.90,.93],'f4')*(1-.30*ss(.6,0,np.mgrid[0:h,0:w][0]/h)[...,None]);c=c*(1-.08*env[...,None])")
src=src.replace("    # the pen: where shapes end","""    if mode=='hero':
        # his shadow, standing: wings of ink fanned from the shoulders, smoke at the hem, a thread of crimson on the edge
        S_=1;H2,W2=h//S_,w//S_;sh=np.zeros((H2,W2),'f4');fe=np.zeros((H2,W2),'f4');X0,Y0,Hh=cx*W2,fy*H2,(fy-hd_)*H2;rg=np.random.default_rng(5)
        def fea(x,y,an,L,wd,v):
            t=np.linspace(0,1,16);cu=an+.42*np.sign(np.cos(an))*t**1.5*(1 if True else 0);px=x+np.cumsum(np.cos(cu))*L/16;py=y-np.cumsum(np.sin(cu))*L/16;ww=wd*np.sin(np.pi*np.clip(t*.86+.10,0,1))**.6*(1-.75*t**5);nx,ny=np.sin(cu),np.cos(cu);pl=np.concatenate([np.stack([px+nx*ww,py+ny*ww],1),np.stack([px-nx*ww,py-ny*ww],1)[::-1]]);cv2.fillPoly(sh,[(pl*8).astype(np.int32)],v,cv2.LINE_AA,3);cv2.fillPoly(fe,[(pl*8).astype(np.int32)],0.,cv2.LINE_AA,3);cv2.polylines(fe,[(pl*8).astype(np.int32)],True,1.,max(1,int(2.6*k)),cv2.LINE_AA,3);cv2.polylines(fe,[(np.stack([px,py],1)*8).astype(np.int32)],False,.45,max(1,int(1.8*k)),cv2.LINE_AA,3)
        for s in(-1,1):
            for row,(n_,L0,w0,vv) in enumerate(((12,.70,.026,1.),(10,.50,.027,1.),(9,.33,.026,1.))):
                for i in range(n_):
                    f=i/(n_-1);an=np.radians(98-136*f);an=an if s>0 else np.pi-an;L=Hh*L0*(.72+.34*np.sin(np.pi*(.25+.6*(1-f))))*(1-.42*f**3)*rg.uniform(.94,1.05);ox=s*Hh*(.10+.16*(1-f)*.5);fea(X0+ox,Y0-Hh*(.80-.10*f),an,L*.92,Hh*w0,vv)
        body=cv2.resize(man.astype('f4'),(W2,H2));Mx=np.float32([[1.16,0,X0*(1-1.16)],[0,1.10,Y0*(1-1.10)]]);sh=np.maximum(sh,gaussian_filter(cv2.warpAffine(body,Mx,(W2,H2)),6*k))
        # the wind takes it: torn along the brush
        n1,n2=noise(H2,W2,92*k,51,.7),noise(H2,W2,34*k,52,.8);yy,xx=np.mgrid[0:H2,0:W2].astype('f4');mxx,mxy=(xx+n1*5.2*k+n2*1.8*k).astype('f4'),(yy+noise(H2,W2,76*k,53)*5.6*k).astype('f4');sh=cv2.remap(sh,mxx,mxy,cv2.INTER_LINEAR);fe=cv2.remap(fe,mxx,mxy,cv2.INTER_LINEAR);fe=cv2.resize(fe,(w,h));R_=np.hypot((xx-X0)/Hh,(yy-(Y0-Hh*.72))/Hh);tear=noise(H2,W2,60*k,54,.45)*.5+noise(H2,W2,18*k,55,.5)*.32
        sh=ss(.35,.62,sh+tear*.30*ss(.30,.85,R_)-.26*ss(.50,.95,R_));sh=sh*ss(-.02,.10,(Y0-yy)/Hh)
        ed=np.clip(sh-gaussian_filter(sh,5.2*k),0,1)*2.6;big_=cv2.resize(sh,(w,h));ed=cv2.resize(ed.astype('f4'),(w,h));keep=(1-mm[...,0])*(1-gaussian_filter(seal.astype('f4'),.8)*.9);a_=np.clip(big_*(.86-.10*noise(h,w,90*k,61,1.5).clip(-1,1))*keep,0,1)[...,None];wv=(noise(h,w,24*k,58,3.)*.016+noise(h,w,70*k,59,2.)*.014)[...,None]
        p=p*(1-a_)+(np.array([.082,.074,.100],'f4')+wv+np.array([.17,.012,.022],'f4')*ss(1.,.0,cv2.resize(np.abs(yy-Y0).astype('f4')/Hh,(w,h)))[...,None]*.55)*a_;p=p+(fe*big_*keep)[...,None]*(np.array([.10,.090,.115],'f4')+np.array([.30,.0,.02],'f4')*ss(-.2,1.2,noise(h,w,80*k,62))[...,None]);p=p+(np.clip(ed*keep*(.35+.65*ss(-.3,1.1,noise(h,w,60*k,60))),0,1)*.62)[...,None]*np.array([.72,.05,.07],'f4')
    # the pen: where shapes end""",1)
src=src.replace("    p=np.clip(p,0,1);Image","""    gm=np.clip((emb*np.clip(rgb[...,0]/5.,.15,1)+seal*.55*np.clip(rgb[...,0]*.3,0,1)),0,1).astype('f4')
    # one glow, close and quiet: light in air, not a lamp effect
    for s_,a_ in((3.5,.55),(12,.42),(40,.34)):p=p+gaussian_filter(gm,s_*k)[...,None]*a_*np.array([.85,.055,.075],'f4')
    if mode=='hero':
        r3=np.random.default_rng(9)
        for _ in range(130):
            x=int(w*np.clip(r3.normal(cx,.20),.02,.98));y=int(h*r3.uniform(.12,.95));L=int(r3.uniform(3,13)*k);cl=(np.array([.95,.20,.12])*r3.uniform(.55,1.)).tolist();q_=p.astype('f4').copy() if False else p;cv2.line(q_,(x,y),(x+int(r3.uniform(-3,3)*k),y-L),cl,max(1,int(r3.uniform(1,2.8)*k)),cv2.LINE_AA)
    p=np.clip(p,0,1);Image""",1)
import os
if os.environ.get('PK'):src=src.replace("else w/1100","else "+os.environ['PK'])
src=src.replace("    p=np.clip(p,0,1);Image","    tl=np.isin(mi,[v for n,v in ids.items() if n.startswith(('cellTeal','cellBlue'))]).astype('f4');BL=any(n.startswith('cellBlue') for n in ids);p=p*(1-tl[...,None])+np.array([.16,.60,.98] if BL else [.44,.95,.87],'f4')*tl[...,None]\n    for s_,a_ in((2.5,.7),(9,.8)):p=p+gaussian_filter(tl,s_*k)[...,None]*a_*np.array([.06,.34,.80] if BL else [.20,.62,.60],'f4')\n    p=np.clip(p,0,1);Image",1)
exec(src)
if __name__=='__main__':run(sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]) if len(sys.argv)>4 else 1.)
