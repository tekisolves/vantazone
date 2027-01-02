# the island from above, drawn from the game's own land (hm.bin, wm.bin made by hm.mjs). pub3/map.jpg + land.json (where dots may walk)
import numpy as np,cv2,json
from PIL import Image
from scipy.ndimage import gaussian_filter,label
exec(open('/home/claude/w/paint.py').read().split("def sky(")[0])
N=900;A=np.fromfile('/tmp/hm.bin','f4').reshape(N,N);W=np.fromfile('/tmp/wm.bin','u1').reshape(N,N);M=1400
PD=60;I=M-2*PD;pd=lambda a,v:cv2.copyMakeBorder(a,PD,PD,PD,PD,cv2.BORDER_CONSTANT,value=v)
A=pd(cv2.resize(A,(I,I),interpolation=cv2.INTER_CUBIC),-9);R=pd((cv2.resize((W>=130).astype('f4'),(I,I))>.45).astype('u1'),0)>0;F=pd(cv2.resize(np.where(W>=130,W-130.,W)/120.,(I,I)).astype('f4'),0)
land=A>-.54;K=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(81,81));body=cv2.morphologyEx(land.astype('u1'),cv2.MORPH_CLOSE,K)>0;lb,n=label(~body);body=lb!=lb[0,0];river=body&~land
c=np.zeros((M,M,3),'f4');h=np.clip(A,0,230)
def mixc(c,m,col):return c*(1-m[...,None])+pal(col)*m[...,None]
c[:]=pal('#a9ab79');c=mixc(c,ss(-1,2.4,A)*0+ss(1.6,-.3,A)*.9,'#d3bf94');c=mixc(c,ss(.1,.8,F),'#5f7a50');c=mixc(c,ss(18,60,A),'#9a9188');c=mixc(c,ss(95,150,A),'#ded8cc')
gy,gx=np.gradient(gaussian_filter(A,1.0));sh=(-gx*.8-gy*.9);c=c*(1+np.clip(sh*.16,-.42,.34))[...,None];c=c*(1+.035*noise(M,M,60,3))[...,None]
d=gaussian_filter(np.random.default_rng(2).normal(size=(M,M)).astype('f4'),2.4);d/=d.std();tr=(d>1.0)&(F>.35);c=mixc(c,gaussian_filter(tr.astype('f4'),.8)*.8,'#3f5f45')
c=mixc(c,river.astype('f4')*.95,'#7fa6ad');c=mixc(c,gaussian_filter(R.astype('f4'),.9)*body,'#dccba6')
T0,SP=-64,256;px=lambda t:PD+(t-T0)/SP*I
# the city: real blocks are in the 3D game; here only its grid
rg=np.random.default_rng(5)
for x in np.arange(121,176,7.2):
    for y in np.arange(23,78,7.2):
        if abs(x+2.8-148.5)<6 and abs(y+2.8-50.5)<6:continue
        a,b=int(px(x+rg.uniform(.2,.8))),int(px(y+rg.uniform(.2,.8)));e,f=int(px(x+5.4)),int(px(y+5.4));col=pal(['#b9ab92','#a5836a','#8d9a92','#a89a86'][rg.integers(4)]);cv2.rectangle(c,(a+4,b+4),(e+4,f+4),pal('#4a463f').tolist(),-1);cv2.rectangle(c,(a,b),(e,f),col.tolist(),-1);cv2.rectangle(c,(a,b),(e,f),pal('#1c1a22').tolist(),1,cv2.LINE_AA)
# outside: cloud, far below, with the island's shadow on it
cl=noise(M,M,170,8)*.55+noise(M,M,60,9)*.3+noise(M,M,22,10)*.15;sky_=pal('#8b97a3')*(1-ss(-1.1,1.3,cl))[...,None]+pal('#cfc7bb')*ss(-1.1,1.3,cl)[...,None]
s_=gaussian_filter(np.roll(body,(26,20),(0,1)).astype('f4'),16);sky_=sky_*(1-.45*s_[...,None]);b_=gaussian_filter(body.astype('f4'),.8)[...,None];c=c*b_+sky_*(1-b_);c=c*(1-.30*gaussian_filter(((~body)).astype('f4'),7)[...,None]*b_);p=kuwa(c.astype('f4'),4)*.75+c*.25
# ink: the rim, the river, the steep places
e=cv2.morphologyEx(body.astype('u1'),cv2.MORPH_GRADIENT,np.ones((5,5),'u1')).astype('f4');e2=cv2.morphologyEx(river.astype('u1'),cv2.MORPH_GRADIENT,np.ones((3,3),'u1')).astype('f4')*.6;st=ss(2.1,3.6,np.hypot(gx,gy))*.5*body;ink=gaussian_filter(np.maximum(np.maximum(e,e2),st),.6)*(.75+.25*noise(M,M,40,4));ink=np.clip(ink,0,1)[...,None];p=p*(1-.8*ink)+pal('#14121a')*.8*ink
Image.fromarray((np.clip(p,0,1)*255).astype('u1')).save('pub3/map.jpg',quality=86)
# the same island seen through: dark rock, and the floors of the Low Keep as rings of light
Y,X=np.mgrid[0:M,0:M].astype('f4');dt=cv2.distanceTransform(body.astype('u1'),cv2.DIST_L2,5)
u=np.zeros((M,M,3),'f4');u[:]=pal('#16161e');u=u*(1+.10*noise(M,M,90,21)[...,None]+.05*noise(M,M,20,22)[...,None]);rim=body.astype('f4')
u=np.where(body[...,None],u,sky_*.34*np.array([.9,.95,1.15],'f4'))
cx,cy=M*.5,M*.49;ds=np.hypot(X-cx,Y-cy);an=np.arctan2(Y-cy,X-cx);vv=.22*dt+.78*(590-ds)+14*np.sin(an*3+1)+9*np.sin(an*7)
for q in range(12):                                                              # walkways from floor to floor
    w_=(abs(np.sin((an-q*np.pi/6)/2))*ds*2<5)&(vv>70)&(vv<470);u=np.where(w_[...,None],pal('#3a3b46'),u)
for k in range(5):
    lo=70+k*82;g=(vv>lo)&(vv<lo+30)&body;u=np.where(g[...,None],pal('#2c2d38'),u);ed=((abs(vv-lo)<1.2)|(abs(vv-lo-30)<1.2))&body;u=np.where(ed[...,None],pal('#8a6a34'),u)
we=ds<66;u=np.where(we[...,None],pal('#3a2a22'),u);u=np.where((abs(ds-66)<2)[...,None],pal('#c08a3c'),u);u=np.where((abs(ds-40)<1)[...,None],pal('#c08a3c'),u)
gl=gaussian_filter((u[...,0]>.55).astype('f4')*body,7);u=u+gl[...,None]*np.array([.9,.5,.2],'f4')*.8;u=u*(1-.7*gaussian_filter(e,.7)[...,None])+pal('#8a6a34')*.7*gaussian_filter(e,.7)[...,None]
Image.fromarray((np.clip(u,0,1)*255).astype('u1')).save('pub3/under.jpg',quality=86)
g=cv2.resize((body&~river&(A<70)).astype('u1'),(128,128),interpolation=cv2.INTER_AREA);rr=cv2.resize(dt,(128,128));json.dump(dict(land=''.join(map(str,g.ravel())),deep=0),open('pub3/land.json','w'),separators=(',',':'))
print(body.mean(),dt.max())
