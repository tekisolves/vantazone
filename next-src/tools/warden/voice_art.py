# the needlework on his clothes, drawn once as pictures: Hena round the coat, her scales, the water of the Cloister, and forty-two names
import numpy as np,cv2
from PIL import Image
from scipy.interpolate import CubicSpline
rg=np.random.default_rng(6);ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
W,H=4200,1900;SC=8
rgb=np.zeros((H,W,3),'f4');al=np.zeros((H,W),'f4')
GOLD=(.60,.405,.14);DEEP=(.075,.135,.205);PALE=(.60,.62,.60);MID=(.16,.27,.36)
def poly(p,c,a=1.):
    m=np.zeros((H,W),'u1');cv2.fillPoly(m,[(np.array(p)*SC).round().astype(np.int32)],255,cv2.LINE_AA,3);m=m.astype('f4')/255*a;rgb[:]=rgb*(1-m[...,None])+np.array(c)*m[...,None];al[:]=np.maximum(al,m)
def line(p,c,w,closed=False):
    m=np.zeros((H,W),'u1');cv2.polylines(m,[(np.array(p)*SC).round().astype(np.int32)],closed,255,max(1,int(w)),cv2.LINE_AA,3);m=m.astype('f4')/255;rgb[:]=rgb*(1-m[...,None])+np.array(c)*m[...,None];al[:]=np.maximum(al,m)
# x: 0 = his left front edge, W = his right front edge. y: 0 = hip, H = hem. Tail on his right, round the back, head rising on his left front
K=np.array([(4010,820),(3740,1160),(3360,1330),(2980,1060),(2620,760),(2240,880),(1950,1290),(1600,1430),(1270,1230),(1000,1010),(800,1030),(655,1130)],float)
t=np.arange(len(K));cs=CubicSpline(t,K);T=np.linspace(0,len(K)-1,1500);P=cs(T);D=cs(T,1);D/=np.linalg.norm(D,axis=1)[:,None];N=np.stack([D[:,1],-D[:,0]],1);s=np.append(0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1)));u=s/s[-1];R=118*ss(0,.28,u)**.8*(1-.34*ss(.84,1,u))+9
def cloud(x,y,r,f=1):                                       # a curl of cloud, three lines thick
    for k in range(3):
        a=np.linspace(0,4.6,50);q=(r-k*15)*(1-a/6.4);line(np.stack([x+f*q*np.cos(a),y-q*np.sin(a)],1),GOLD,7-k)
    line([(x+f*r,y),(x+f*(r+110),y+12),(x+f*(r+260),y+4)],GOLD,7);line([(x+f*(r-15),y+22),(x+f*(r+70),y+34),(x+f*(r+180),y+28)],GOLD,5)
for x,y,r,f in((4560,620,92,1),(3980,760,70,-1),(3330,1330,104,1),(2860,470,84,1),(2120,980,92,-1),(1560,1500,80,1),(1000,1520,90,1),(4700,1560,84,-1),(300,1500,70,1),(3800,1560,70,1),(1480,520,70,1)):cloud(x*.80,y,r,f)
# mane along the back of the neck and body, tuft at the tail
for i in np.linspace(40,1490,210).astype(int):
    L=(70+120*ss(.62,.97,u[i]))*(rg.uniform(.75,1.2));b=P[i]-N[i]*R[i]*.86;q=np.linspace(0,1,9);c=b[None]-N[i][None]*L*q[:,None]*.72-D[i][None]*L*(q**1.6)[:,None]*1.15;w=(13*np.sin(np.pi*np.clip(q*.85+.12,0,1)))[:,None];n_=np.gradient(c,axis=0);n_=np.stack([-n_[:,1],n_[:,0]],1);n_/=np.linalg.norm(n_,axis=1)[:,None];pl=np.concatenate([c+n_*w,(c-n_*w)[::-1]]);poly(pl,MID if i%3 else PALE);line(pl,DEEP,2.2,True)
body=np.concatenate([P-N*R[:,None],(P+N*R[:,None])[::-1]]);poly(body,DEEP)
bel=np.concatenate([P+N*R[:,None]*.42,(P+N*R[:,None]*.97)[::-1]]);poly(bel,PALE,.92)
d=0
while d<s[-1]-20:                                          # belly plates, then rows of scales
    i=np.searchsorted(s,d);line([P[i]+N[i]*R[i]*.42,P[i]+N[i]*R[i]*.70+D[i]*9,P[i]+N[i]*R[i]*.97],DEEP,4);d+=16+R[i]*.26
d=30;r_=0
while d<s[-1]-40:
    i=np.searchsorted(s,d);st=R[i]*.27
    for v in np.arange(-.90+.16*(r_%2),.40,.32):
        a=np.linspace(-np.pi/2,np.pi/2,11);c=P[i]+N[i]*R[i]*v;line(c[None]-D[i][None]*(np.cos(a)*st*.95)[:,None]+N[i][None]*(np.sin(a)*R[i]*.155)[:,None],GOLD,4.4)
    d+=st*.86+3;r_+=1
line(P+N*R[:,None]*.42,GOLD,6);line(body,GOLD,10,True)
# head, seen from the side, looking back along the coat toward his right
c=P[-1];hd=np.array([(-62,80),(-92,10),(-70,-60),(-18,-98),(50,-100),(112,-76),(190,-66),(262,-44),(276,-14),(244,2),(170,6),(232,22),(214,50),(140,58),(74,58),(52,92)],float)
def rot(p,a):ca,sa=np.cos(a),np.sin(a);p=np.asarray(p,float);return np.stack([p[...,0]*ca-p[...,1]*sa,p[...,0]*sa+p[...,1]*ca],-1)
Hh=lambda p:c+np.array([20,-6])+rot(np.asarray(p,float)*1.22*np.array([-1,1]),-.06)
for j in range(20):                                         # the mane behind the jaw
    a=np.pi*.58+j/19*np.pi*.86;L=rg.uniform(150,235);q=np.linspace(0,1,10);cu=np.stack([np.cos(a+.5*q)*L*q-34,np.sin(a+.5*q)*L*q-12],1);n_=np.gradient(cu,axis=0);n_=np.stack([-n_[:,1],n_[:,0]],1);n_/=np.linalg.norm(n_,axis=1)[:,None]+1e-6;w=(17*np.sin(np.pi*np.clip(q*.85+.12,0,1)))[:,None];pl=Hh(np.concatenate([cu+n_*w,(cu-n_*w)[::-1]]));poly(pl,MID if j%3 else PALE);line(pl,DEEP,2.5,True)
for off in((-8,-92),(28,-98)):                               # antlers
    m_=np.array([(0,0),(-46,-70),(-58,-150),(-30,-226)])+off;line(Hh(m_),GOLD,20);line(Hh([m_[1],m_[1]+(-62,-34)]),GOLD,14);line(Hh([m_[2],m_[2]+(-54,-46)]),GOLD,12);line(Hh([m_[2],m_[2]+(50,-46)]),GOLD,11)
poly(Hh(hd),DEEP);line(Hh(hd),GOLD,10,True);poly(Hh([(170,6),(232,22),(214,50),(140,58),(100,40),(118,10)]),PALE,.9);line(Hh([(276,-14),(244,2),(170,6),(112,8),(84,26)]),GOLD,8)
line(Hh([(18,-52),(60,-64),(104,-50)]),GOLD,10);e_=np.linspace(0,2*np.pi,26);poly(Hh(np.stack([62+21*np.cos(e_),-36+13*np.sin(e_)],1)),GOLD);poly(Hh(np.stack([66+6*np.cos(e_),-36+10*np.sin(e_)],1)),(.01,.012,.02));line(Hh(np.stack([246+10*np.cos(e_),-38+7*np.sin(e_)],1)),GOLD,6)
for f in(1,-1):q=np.linspace(0,1,24);line(Hh(np.stack([236+250*q,-26+f*26*q+46*np.sin(q*5+f)*q],1)),GOLD,8)
for x in(206,228,190):line(Hh([(x,4),(x+3,17)]),PALE,7)
# thread: short stitches, so it is sewn and not printed
Y,X=np.mgrid[0:H,0:W].astype('f4');st=.90+.16*np.sin((X*.5+Y*.85)*.55);rgb*=st[...,None]
im=np.concatenate([np.clip(rgb,0,1)**(1/2.2),al[...,None]],2);im=(im*255).astype('u1');m=al>.02                             # colour bleeds under the edge so no dark rim
Image.fromarray(im,'RGBA').save('v_hena.png')
# her scales, for the shoulders: one tile
S=512;g=np.zeros((S,S),'u1')
for r in range(-1,6):
    for k in range(-1,6):
        cx=(k+.5*(r%2))*S/4;cy=r*S/4
        for q,w in((1.,9),(.62,5)):cv2.ellipse(g,(int(cx),int(cy)),(int(S/8*q),int(S/4*q*1.08)),0,0,180,255,w,cv2.LINE_AA)
Image.fromarray(g).save('v_scale.png')
# rings on still water, for the robe
W2,H2=2048,1024;g=np.zeros((H2,W2),'u1')
for cx,cy,n in((380,620,8),(1180,360,6),(1700,800,7)):
    for k in range(n):
        for o in(-W2,0,W2):cv2.ellipse(g,(cx+o,cy),(46+k*52,16+k*19),0,0,360,int(255*(1-k/n*.75)),5,cv2.LINE_AA)
Image.fromarray(g).save('v_water.png')
