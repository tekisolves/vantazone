# THE EMBLEM OF THE VOICE'S ORDER. One of Hena's kind at her work: her body is the thread, going over and under a tear in the sky (nine passes for the nine Signals: five seen, four hidden),
# her two whiskers run round it and MEET: the ring that closes, where the Watch's doesn't. Everything curved, one line, nothing sharp except her antlers.
from e import *
import numpy as np,scipy.ndimage as nd0
G='#E3B253';G2='#A8742A';W_='#E4EEF5';B_='#7FC4EE';D='#3a0710'
def ribbon(P,w):
    P=np.array(P,float);w=np.broadcast_to(np.array(w,float),(len(P),));T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None]+1e-9;N=np.stack([-T[:,1],T[:,0]],1);return [tuple(p) for p in P+N*w[:,None]/2]+[tuple(p) for p in (P-N*w[:,None]/2)[::-1]]
def sm(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def cr(pts,n=24):
    P=np.array(pts,float);P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]);o=[]
    for i in range(1,len(P)-2):
        t=np.linspace(0,1,n,endpoint=i==len(P)-3)[:,None];a,b,c,d=P[i-1:i+3];o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t**2+(-a+3*b-3*c+d)*t**3))
    return np.vstack(o)
def voice(bg='#7a0f1c'):
    s=[];both=lambda p,c:s.extend([(path(p),c),(path(mir(p)),c)])
    Y0,Y1=352,872;N=9
    # the seam: two lips of cloud, drawn together at the top where she has been, still open below
    ys=np.linspace(338,905,80);lip=lambda y:5+30*sm(520,760,y)*(1-sm(800,905,y))
    dark=[(500-lip(y),y) for y in ys]+[(500+lip(y),y) for y in ys[::-1]];s.append((path(dark),D))
    # clouds: long scrolls, drawn in to the seam as she pulls it shut
    for x,y,r,x2,y2 in((300,452,44,424,512),(236,640,56,404,704),(332,830,40,440,872)):
        a=np.linspace(0,1,80);th=2.2+a*8.6;rr=r*(1-.80*a);sp=np.stack([x+rr*np.cos(th),y+rr*np.sin(th)],1);st=sp[0];tl=np.array(bez((x2,y2),(x2-40,y2+14),(st[0]-20,y+r+30),tuple(st),30));q=nd0.gaussian_filter1d(np.vstack([tl[:-1],sp]),3.2,axis=0,mode='nearest');both(ribbon(q,np.concatenate([np.linspace(2,11,29),np.linspace(11,7,80)])),B_)
    # her body: five slow turns, full and round like a river, over the seam and under it
    ph=np.linspace(0,1,1400);f=ph*np.pi*5;env=(.52+.48*np.sin(np.pi*np.clip(ph*1.05,0,1)))*(1-.42*sm(.72,1.,ph));xb=500+178*env*np.sin(f);yb=342+(ph*492)+ -30*env*np.sin(2*f)*sm(.0,.08,ph)
    wd=(58+10*np.sin(np.pi*ph))*(1-.86*sm(.50,1.,ph))+4;P=np.stack([xb,yb],1);seg=np.round(f/np.pi).astype(int);hidden=(seg%2==1)&(seg<5)&(np.abs(xb-500)<np.maximum(lip(yb)+4,20))
    runs=[];st=None
    for i in range(len(ph)):
        if not hidden[i] and st is None:st=i
        if (hidden[i] or i==len(ph)-1) and st is not None:runs.append((st,i));st=None
    for a,b in runs[::-1]:
        q=P[a:b];w=wd[a:b];T=np.gradient(q,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];Nn=np.stack([-T[:,1],T[:,0]],1);s.append((path(ribbon(q,w+18)),bg));
        # the feathers along her back stand out past her
        L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))])
        for d in np.arange(10,L[-1]-20,15):
            i=int(np.interp(d,L,np.arange(len(L))));i0=max(0,i-25);i1=min(len(q)-1,i+25);tv=T[i1]-T[i0];cv=float(tv@Nn[i])/(L[i1]-L[i0]+1e-6)*w[i]
            if cv>.32:continue
            r0=q[i]+Nn[i]*w[i]*.40;h=w[i]*.46*(1-max(0,min(1,cv/.32))*.7);e1=r0+Nn[i]*h+T[i]*h*.95;s.append((path(ribbon(bez(tuple(r0-T[i]*w[i]*.10),tuple(r0+Nn[i]*h*.5),tuple(r0+Nn[i]*h*.9+T[i]*h*.3),tuple(e1),10),np.linspace(w[i]*.20,1.2,10))),G))
        s.append((path(ribbon(q,w)),W_));s.append((path(ribbon(q-Nn*w[:,None]*.27,w*.30)),'#B9D3E4'))
        for d in np.arange(14,L[-1]-8,19):
            i=int(np.interp(d,L,np.arange(len(L))));c=q[i]+Nn[i]*w[i]*.16;h=w[i]*.27;arc_=[c+T[i]*(np.cos(u)*h*.60)+Nn[i]*(np.sin(u)*h) for u in np.linspace(-1.3,1.3,9)];s.append((path(ribbon(arc_,max(2.,w[i]*.055))),'#6FA3C4'))
        # gold ink that runs through her
        s.append((path(ribbon(q-Nn*w[:,None]*.08,w*.075)),G))
    # the last feathers of her tail
    e=P[-1]
    for k,(dx,L_) in enumerate(((-34,62),(-14,82),(8,86),(28,66))):both_=ribbon(bez(tuple(e),(e[0]+dx*.3,e[1]+L_*.35),(e[0]+dx*1.4,e[1]+L_*.6),(e[0]+dx*.9,e[1]+L_)),np.array([10*np.sin(np.pi*min(1,.15+.85*u))+1.5 for u in np.linspace(0,1,30)]));s.append((path(both_),W_ if k%2 else G))
    # whiskers: out from her mouth, round everything, and they meet. The ring closes
    a=np.linspace(0,1,150);an=np.radians(-40-140*a);R=406;ringp=np.stack([500+R*np.sin(an),556-R*np.cos(an)],1);lead=np.array(bez((474,300),(424,346),(330,190),tuple(ringp[0]),40));q=np.vstack([lead[:-1],ringp]);import scipy.ndimage as nd;q=nd.gaussian_filter(q,(5,0),mode='nearest');both(ribbon(q,np.concatenate([np.linspace(9,17,39),np.linspace(17,7,150)])),G)
    s.append((path([(500,930),(522,962),(500,994),(478,962)]),W_));s.append((path([(500,946),(510,962),(500,978),(490,962)]),B_))      # the knot: tied, with a little light in it
    # antlers: the only sharp thing about her
    beam=cr([(474,196),(436,150),(396,118),(372,66),(384,14)]);both(ribbon(beam,np.linspace(26,4,len(beam))),G)
    for p,q,r,w in(((440,154),(398,152),(340,118),16),((396,118),(352,104),(306,60),14),((374,76),(402,52),(420,14),11)):both(ribbon(cr([p,q,r]),np.linspace(w,3,47 if 0 else len(cr([p,q,r])))),G)
    # mane, swept back from her cheeks
    for p,c1,c2,q,w in(((456,204),(410,176),(372,206),(326,184),17),((450,226),(400,206),(356,240),(304,226),20),((452,250),(404,244),(366,284),(318,282),19),((460,276),(424,286),(402,326),(364,336),15),((470,298),(446,318),(436,350),(410,366),11)):
        z=bez(p,c1,c2,q);both(ribbon(z,np.array([w*np.sin(np.pi*min(1,.25+.75*u))+2 for u in np.linspace(0,1,30)])),W_)
    # the head, seen from the front: long, calm, looking straight at you
    hd=[(500,168)]+bez((500,168),(530,172),(552,196),(560,226))+bez((560,226),(566,252),(540,268),(533,296))+bez((533,296),(530,326),(520,350),(500,362));hf=hd+[(1000-x,y) for x,y in hd[::-1]]
    s.append((path([(500+(x-500)*1.16,265+(y-265)*1.10) for x,y in hf]),bg or D));s.append((path(hf),W_))
    both([(504,232),(530,216),(552,214),(546,232),(520,240)],D);both([(520,231),(536,222),(540,230),(526,235)],B_)                      # eyes
    s.append((path([(500,176),(512,204),(500,250),(488,204)]),G));both([(503,262),(512,300),(508,330),(503,336)],G)
    both([(508,334),(517,326),(518,336),(511,342)],D)
    return svg(s,None if bg is None else bg)
if __name__=='__main__':
    a=voice();open('voice.svg','w').write(voice().replace('<rect width="1000" height="1000" fill="#7a0f1c"/>',''))
    shoot([a],'/tmp/v.png',1000)
    # for the velvet: the thread's colour, and where the thread is. 1024 px
    import cv2,os;x=voice('#00ff00');shoot([x],'/tmp/vg.png',1024);im=cv2.imread('/tmp/vg.png').astype('f4');gr=np.array([0,255,0],'f4');al=np.clip(np.linalg.norm(im-gr,axis=2)/170,0,1);m=(al>.95)
    c=np.where(m[...,None],im,0).astype('u1');k=np.ones((3,3),'u1');f=c.copy();mm=m.astype('u1')
    for _ in range(8):d=cv2.dilate(f,k);md=cv2.dilate(mm,k);f=np.where(mm[...,None]>0,f,d);mm=md
    P='/home/claude/vantazone/next-src/public/runner5/';cv2.imwrite(P+'voice.webp',f,[cv2.IMWRITE_WEBP_QUALITY,90]);cv2.imwrite(P+'voice_a.webp',np.dstack([(al*255).astype('u1')]*3),[cv2.IMWRITE_WEBP_QUALITY,85]);print(os.path.getsize(P+'voice.webp')>>10,os.path.getsize(P+'voice_a.webp')>>10)
