# THE WAR ARMOUR. Starts from the Warden's own body (a.blend) and forges plates that follow it.
SRC=open('dress.py').read();HDR="# ---------------- "
def _sec(a,b):i=SRC.index(HDR+a);return SRC[i:SRC.index(HDR+b,i)]
exec(SRC[:SRC.index(HDR+"the skirt of the coat")])
TSEC=_sec("strips laid","coat front");exec(TSEC[:TSEC.index("an=np.linspace")]);
ISEC=TSEC.index("def box(");exec(TSEC[ISEC:TSEC.index("aB=.16")])
from scipy.ndimage import map_coordinates
np.random.seed(4)
A3=lambda *a:np.array(a,float)
iron=mat('warIron',(.050,.052,.061),.50,.5,0,(1,)*4,.45,38,.55,None,.80);rimI=mat('rimIron',(.135,.135,.14),.42,.5,0,(1,)*4,.35,120,.25,None,.85);steel=mat('legSteel',(.095,.098,.110),.40,.5,0,(1,)*4,.30,160,.2,None,.9)
hide=mat('hide',(.052,.034,.024),.85,.2,.1,(1,.8,.6,1),.5,26,.5);rope=mat('rope',(.21,.165,.115),.9,.1);wood=mat('stock',(.040,.022,.016),.5,.4,0,(1,)*4,.45,22,.3);boneM=mat('boneH',(.40,.34,.26),.6)
hi=mat('emberHi',(.5,.02,.03),.5,emit=(1.,.035,.05));mid=mat('emberMid',(.4,.02,.03),.5,emit=(1.,.03,.045));lo=mat('emberLo',(.14,.008,.012),.5,emit=(.9,.02,.035))
for m_,e_ in((hi,7.),(mid,2.6),(lo,.35)):m_.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=e_
for o in(slv,):o.data.materials[0]=leaN
ember=lambda z:hi if z<.92 else mid if z<1.20 else lo
MESH=[]
exec(open('runes.py').read())
# ---------------- a surface to forge on: how far out the body reaches, in every direction, along a line through it
class Surf:
    def __init__(s,tr,pts,front,side,start=.5,na=96,nt=64,sm=(2.2,2.),mx=5):
        s.P=[np.array(p,float) for p in pts];s.f=np.array(front,float);s.s=np.array(side,float);s.n=len(pts)-1;s.na=na;s.nt=nt;R=np.zeros((na,nt))
        for i in range(na):
            for k in range(nt):
                c,d=s.cd(i/na*2*np.pi,k/(nt-1)*s.n);h=tr.ray_cast(Vector(c+d*start),Vector(-d));R[i,k]=(start-h[3]) if h[0] else np.nan
        R=np.where(np.isnan(R),np.nanmedian(R),np.maximum(R,.01));s.R=gaussian_filter(maximum_filter(R,size=mx,mode=('wrap','nearest')),sm,mode=('wrap','nearest'))
    def cd(s,a,t):
        i=int(np.clip(np.floor(t),0,s.n-1));c=s.P[i]+(s.P[i+1]-s.P[i])*(t-i);T=s.P[i+1]-s.P[i];T/=np.linalg.norm(T);f=s.f-(s.f@T)*T;f/=np.linalg.norm(f);g=s.s-(s.s@T)*T;g=g-(g@f)*f;g/=np.linalg.norm(g);return c,f*np.cos(a)+g*np.sin(a)
    def __call__(s,a,t,off=0):
        c,d=s.cd(a,t);r=map_coordinates(s.R,[[(a/(2*np.pi)*s.na)%s.na],[np.clip(t/s.n*(s.nt-1),0,s.nt-1)]],order=1,mode='grid-wrap' if False else 'nearest')[0];return c+d*(r+off),d
class Vert(Surf):
    """the same with height in metres instead of steps"""
    def __init__(s,tr,x,y,z0,z1,**k):s.z0,s.z1=z0,z1;super().__init__(tr,[(x,y,z0),(x,y,z1)],(0,-1,0),(1,0,0),**k)
    def __call__(s,a,z,off=0):return super().__call__(a,(z-s.z0)/(s.z1-s.z0),off)
class Dome:
    def __init__(s,tr,C,pole,start=.6):
        s.C=C;p=np.array(pole,float);p/=np.linalg.norm(p);s.p=p;s.e1=np.cross(p,[0,1.,0]);s.e1/=np.linalg.norm(s.e1);s.e1*=-1 if s.e1[2]>0 else 1;s.e2=np.cross(p,s.e1);R=np.zeros((72,40))
        for i in range(72):
            for k in range(40):
                d=s.d(i/72*2*np.pi,k/39*1.9);h=tr.ray_cast(Vector(C+d*start),Vector(-d));R[i,k]=min(start-h[3],.24) if h[0] else .12
        s.R=gaussian_filter(maximum_filter(R,size=5,mode=('wrap','nearest')),(3,2.5),mode=('wrap','nearest'))
    def d(s,a,t):return s.p*np.cos(t)+(s.e1*np.cos(a)+s.e2*np.sin(a))*np.sin(t)
    def __call__(s,a,t,off=0):d=s.d(a,t);r=map_coordinates(s.R,[[(a/(2*np.pi)*72)%72],[np.clip(t/1.9*39,0,39)]],order=1,mode='nearest')[0];return s.C+d*(r+off),d
def norm(o):
    act(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
def flat(o,ang=35):
    act(o);bpy.ops.object.shade_smooth_by_angle(angle=np.radians(ang))
def plate(name,F,ac,hw,t0,t1,off=.010,m=None,th=.0055,bot=0,top=0,dome=.006,ridge=0,taper=0,nu=33,nv=17,rim=True,riv=0,glow=None,flare=0,scal=0):
    m=m or iron;pt=lambda u,v,o=0:F(ac+hw*u*(1-taper*v)*(1-.10*abs(2*v-1)**7),t0+(t1-t0)*v+bot*(1-abs(u)**1.4)*v**2+top*(1-abs(u)**1.4)*(1-v)**2+scal*np.cos(u*np.pi*3)*v**3,off+dome*(1-u*u)*np.sin(np.pi*(.15+.7*v))+ridge*np.exp(-(u/.16)**2)+flare*v**3+o)
    vs=[];
    for i in range(nu):
        for k in range(nv):vs.append(pt(i/(nu-1)*2-1,k/(nv-1))[0])
    fc=[(i*nv+k,i*nv+k+1,(i+1)*nv+k+1,(i+1)*nv+k) for i in range(nu-1) for k in range(nv-1)];o=mk(name,vs,fc,[m])
    if np.dot(np.array(o.data.polygons[len(fc)//2].normal[:]),pt(0,.5)[1])<0:o.data.flip_normals()
    apply(o,'SOLIDIFY',thickness=th,offset=-1);apply(o,'BEVEL',width=th*.3,segments=2,limit_method='ANGLE');flat(o);MESH.append(o)
    U=np.linspace(-1,1,41);W=np.linspace(0,1,17)
    if rim:
        lp=[pt(u,0,.0005)[0] for u in U]+[pt(1,v,.0005)[0] for v in W[1:]]+[pt(u,1,.0005)[0] for u in U[::-1][1:]]+[pt(-1,v,.0005)[0] for v in W[::-1][1:-1]];tube(name+'R',lp,.0013,rimI,closed=True)
    for k in range(riv):
        for v in(.10,.90):
            u=-.88+1.76*k/max(1,riv-1);p,d=pt(u,v,.0008);bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,radius=.0028,location=tuple(p));bpy.context.object.data.materials.append(rimI)
    if glow:tube(name+'G',[pt(u,1.0,-th-.0005)[0] for u in np.linspace(-.93,.93,41)],.0034,glow)
    return pt
def lathe(name,A,B,prof,m,n=28):
    A,B=np.array(A,float),np.array(B,float);T=B-A;L=np.linalg.norm(T);T/=L;x=np.cross(T,[0,1.,.01]);x/=np.linalg.norm(x);y=np.cross(T,x);vs=[A+T*L*t+(x*np.cos(a)+y*np.sin(a))*r for t,r in prof for a in np.linspace(0,2*np.pi,n,endpoint=False)];k=len(prof)
    fc=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k-1) for j in range(n)]+[tuple(range(n))[::-1],tuple((k-1)*n+j for j in range(n))];o=mk(name,vs,fc,[m]);norm(o);flat(o,30);return o
rod=lambda n,A,B,r,m:lathe(n,A,B,[(0,r*.8),(.01,r),(.99,r),(1,r*.8)],m,20)
def tbox(name,A,B,wa,wb,ha,hb,m,up=(0,0,1),bev=.003):
    A,B,up=np.array(A,float),np.array(B,float),np.array(up,float);T=(B-A)/np.linalg.norm(B-A);s=np.cross(T,up);s/=np.linalg.norm(s);u=np.cross(s,T);vs=[P+s*a*w/2+u*b*h/2 for P,w,h in((A,wa,ha),(B,wb,hb)) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))];o=mk(name,vs,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],[m]);norm(o);apply(o,'BEVEL',width=bev,segments=2);flat(o);return o
def lock(p,n,st,r=.023):
    """an iron lock with a keyhole. Shut: a cold slit. Open: the ring has turned, the jaws stand off and the light comes out"""
    p=np.array(p,float);n=np.array(n,float);n/=np.linalg.norm(n);e=(lo,mid,hi)[st];x=np.cross([0,0,1.],n);x/=np.linalg.norm(x);y=np.cross(n,x);c=lambda a,q,h:p+(x*np.cos(a)+y*np.sin(a))*q+n*h;tw=.5*st*.7
    lathe('lkB',p-n*.006,p+n*.006,[(0,r*1.16),(.6,r*1.16),(1,r*1.02)],iron,8);tube('lkR',[c(a,r*.92,.0065) for a in np.linspace(0,2*np.pi,28)[:-1]],.0024,rimI,closed=True)
    if st:lathe('lkG',p+n*.0045,p+n*.0072,[(0,r*.78),(1,r*.78)],e,24)
    q=r*(.86 if st==0 else .62 if st==1 else .54);lathe('lkH',p+n*.004,p+n*.0125,[(0,q),(.7,q),(1,q*.80)],iron,24)
    for k in range(6):
        a=k*np.pi/3+tw;b=a+.55;tbox('lkJ',c(a,q*.98,.0095),c(b,r*.90,.0095),.0022,.0030,.004,.004,iron,up=n,bev=.0004)
    h=r/.023;rod('lkK',c(np.pi/2,.0035*h,.0118),c(np.pi/2,.0035*h,.0135),.0036*h,e);tbox('lkS',c(np.pi/2,.002*h,.0128),c(-np.pi/2,.0075*h,.0128),.0026*h,.0048*h,.0016,.0016,e,up=n,bev=.0003)
# ---------------- trousers cut off above the iron leg
bm=bmesh.new();bm.from_mesh(leg.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>0 and v.co.z<.655],context='VERTS');bm.to_mesh(leg.data);bm.free()
bm=bmesh.new();bm.from_mesh(sho.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>0],context='VERTS');bm.to_mesh(sho.data);bm.free()
v=V(leg);m=v[:,0]<0;p=v[m];c0=np.stack([np.interp(p[:,2],[.1,.5,.89],[-.148,-.128,-.100]),np.interp(p[:,2],[.1,.5,.89],[-.010,-.030,.0])],1);d=p[:,:2]-c0;r=np.linalg.norm(d,axis=1)+1e-6;lim=np.interp(p[:,2],[.1,.34,.5,.72,.86,.92],[.052,.060,.058,.076,.105,.3]);p[:,:2]=c0+d*np.minimum(1,lim/r)[:,None];v[m]=p;setV(leg,v)
tT=tree(tor);tTS=tree(tor,slv);tL=tree(leg);tHip=tree(tor,leg);tA=tree(slv,glv)
# ---------------- the tails of the coat stay: heavy, split at the front, crimson inside
ZW=1.040;NU,NV=420,110;AA=np.linspace(1.12,2*np.pi-1.12,NU);hp=Vert(tHip,0,.0,.78,1.10);F_=[(1.5,.18,.030,.05),(2.1,.22,.040,.0),(2.7,.2,.046,.0),(3.25,.2,.050,.0),(3.85,.2,.044,.0),(4.4,.22,.036,.05),(4.9,.16,.028,.1)]
G=np.zeros((NU,NV,3))
for i,a in enumerate(AA):
    r0=np.linalg.norm(hp(a,ZW)[0][:2]);e=np.exp(-min(i,NU-1-i)/38.)
    for k in range(NV):
        t=k/(NV-1);z=ZW-t*(.70+.030*np.sin(a*3.1)+.012*np.sin(a*17));r=r0+.010+.055*ss(0,.2,t)+.075*t+sum(1.25*h*ss(t0,1,t)*(np.exp(-((a-c)/w)**2)*1.5-.12) for c,w,h,t0 in F_)+.004*np.sin(a*15+5*t)*t+e*.05*t**2;G[i,k]=[r*np.sin(a)+.085*t**2+.012*np.sin(5*t+a)*t,-r*np.cos(a)*(1+.1*t)+.075*t**2,z+.030*t*t*np.sin(a+.6)]
G=gaussian_filter(G,(1.5,1.5,0),mode='nearest');tl=mk('tails',G.reshape(-1,3),[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)],[wool,lin])
if np.mean([np.dot(p.normal[:2],p.center[:2])>0 for p in tl.data.polygons])<.5:tl.data.flip_normals()
apply(tl,'SOLIDIFY',thickness=.0075,offset=-1,material_offset=1,material_offset_rim=0)
gs_=sheet(G,.0022);Lh=np.linalg.norm(np.diff(G[:,int(NV*.88)],axis=0),axis=1).sum();band('rnH',lambda s,h:gs_(.012+.976*s,.955-.105*h),Lh,.074,silk,420)
for s0,sg in((.012,1),(.988,-1)):band('rnE',lambda s,h:gs_(s0+sg*(.006+.040*(h if sg>0 else 1-h)),.10+.735*s),.52,.052,silk,160)
for E_ in(G[1,4:-1],G[-2,4:-1]):tube('tlE',E_,.0024,thread)
# ---------------- chest and back
T_=Vert(tT,-.003,.005,.88,1.50)
plate('brs',T_,0,1.34,1.462,1.232,.016,bot=-.030,top=-.030,dome=.012,ridge=.008,nu=61,nv=27,glow=lo)
for k,(z0,z1) in enumerate(((1.262,1.180),(1.206,1.128),(1.152,1.072))):plate('ab%d'%k,T_,0,1.24-.03*k,z0,z1,.0125-.0022*k,bot=-.016,dome=.005,ridge=.004,glow=(lo,mid,mid)[k],nu=49)
plate('bak',T_,np.pi,1.30,1.468,1.215,.015,bot=-.035,dome=.010,ridge=.010,nu=61,nv=27,glow=lo)
for k,(z0,z1) in enumerate(((1.225,1.140),(1.165,1.070),)):plate('bk%d'%k,T_,np.pi,1.2,z0,z1,.011-.0022*k,bot=-.016,dome=.004,ridge=.006,glow=mid,nu=49)
# overlapping, angled chest: two hard plates with the light running between them
for sd in(-1,1):
    pc_=plate('ch1',T_,sd*.60,.50,1.440,1.300,.034,bot=-.0,top=-.018,dome=.007,taper=.30,nu=33,glow=mid);on_plate('rnC',pc_,*((.45,.80) if sd>0 else (-.80,-.45)),.12,.94,inlay,True);plate('ch2',T_,sd*.98,.30,1.300,1.205,.026,dome=.004,taper=-.35,nu=25,glow=mid)
    # vents: where the heat of it gets out
    for k in range(4):
        z=1.178-.026*k;tube('vt',[T_(sd*a,z-.020*(a-.7),.0165-.0012*k)[0] for a in np.linspace(.62,1.02,12)],.0042,mid if k<2 else hi);tube('vtl',[T_(sd*a,z+.0075-.020*(a-.7),.0195-.0012*k)[0] for a in np.linspace(.60,1.04,12)],.0032,iron)
    # cables: from the spine, under the arm, into the chest; and down to the iron leg
    tube('cab',[T_(sd*a,1.300-.05*np.sin((a-1.1)*1.5)+.02*np.cos(a*2),.018)[0] for a in np.linspace(1.12,2.75,30)],.0085,lea);tube('cab',[T_(sd*a,1.275-.05*np.sin((a-1.1)*1.5)+.02*np.cos(a*2),.017)[0] for a in np.linspace(1.12,2.75,30)],.0060,steel)
# the spine: a column of machined blocks from the nape to the belt
for k,z in enumerate(np.linspace(1.445,1.085,11)):
    p,d=T_(np.pi,z,.020);w=.060-.0022*k;tbox('vb',p+A3(0,-.004,.0145),p+A3(0,-.004,-.0145),w,w*.86,.026,.022,steel,up=d,bev=.004);tbox('vbg',p+A3(0,.0085,.007),p+A3(0,.0085,-.007),.009,.006,.006,.006,(lo if z>1.33 else mid if z>1.18 else hi),up=d,bev=.001)
cv=V(col);cy=(cv[:,1].min()+cv[:,1].max())/2;N_=Vert(tree(col),0,cy,1.45,1.60,start=.3)
p_=plate('gor',N_,0,2.4,1.572,1.500,.009,dome=.002,bot=-.012,nu=61,nv=11,flare=.012);plate('go2',N_,0,2.5,1.520,1.462,.017,dome=.002,bot=-.020,nu=61,nv=11,flare=.028,glow=lo);[on_plate('rnG',p_,*((.16,.92) if q_>0 else (-.92,-.16)),.20,.86,inlay,start=.0) for q_ in(-1,1)]
# ---------------- belt, hide under-skirts, iron over them
B_=Vert(tHip,0,.0,.60,1.10,sm=(4,3),mx=9);an=np.linspace(0,2*np.pi,121);br=np.array([np.linalg.norm(B_(a,1.034)[0][:2]) for a in an])+.012;br=np.maximum(br,np.interp(an,AA,np.linalg.norm(G[:,2,:2],axis=1)+.006,left=0,right=0));br=gaussian_filter(br,1.5,mode='wrap')
bp=lambda a,o=0,z=1.034:A3((np.interp(a%(2*np.pi),an,br)+o)*np.sin(a),-(np.interp(a%(2*np.pi),an,br)+o)*np.cos(a),z);dr=lambda a:A3(np.sin(a),-np.cos(a),0)
ribbon('belt',[bp(a) for a in an],[dr(a) for a in an],.062,.006,lea);[ribbon('bst',[bp(a,.0062,1.034+z) for a in an],[dr(a) for a in an],.0030,.0012,rimI) for z in(-.027,.027)]
for a,w,z,b in((-.50,.42,.700,-.04),(.50,.42,.730,-.04),(-1.22,.34,.720,-.03),(1.22,.34,.735,-.03)):plate('hid',B_,a,w,1.010,z,.006,hide,.006,bot=b,dome=.006,rim=False,flare=.010,scal=.006)
for a,w in((-.50,.40),(.50,.40),(-1.22,.33),(1.22,.33)):
    pt_=plate('ts1',B_,a,w,1.012,.905,.016,bot=-.014,dome=.008,ridge=.003,glow=mid);on_plate('rnT',pt_,-.90,.90,.30,.72,inlay);plate('ts2',B_,a,w*.94,.925,.808,.013,bot=-.035,dome=.008,ridge=.003,glow=hi if a>0 else mid,flare=.010)
# ---------------- left shoulder: four lames
off_=A3(.048,0,0);UL,FL,HL=[J['L '+k]+off_ for k in('UpperArm','Forearm','Hand')];UR,FR,HR=[J['R '+k]-off_ for k in('UpperArm','Forearm','Hand')]
D_=Dome(tTS,UL+A3(-.012,0,-.02),(.60,0,.80))
for k,(a,b,h) in enumerate(((1.30,1.74,2.0),(.98,1.42,2.1),(.50,1.10,2.75))):pp_=plate('pl%d'%k,D_,0,h,a,b,.014+.006*k,bot=.07,dome=.006,ridge=.004,glow=lo,nu=61,flare=.010);on_plate('rnP',pp_,-.80,.80,.42,.80,inlay)
plate('plC',D_,0,np.pi*.999,.002,.80,.046,dome=.0,nu=73,nv=17,ridge=.0,rim=False,glow=mid,flare=-.020);tube('plCr',[D_(a,.80,.0275)[0] for a in np.linspace(0,2*np.pi,73)[:-1]],.0030,rimI,closed=True)
ribbon('plRdg',[D_(0 if t>0 else np.pi,abs(t),.026+.022*(1-(abs(t)/.80)**3))[0] for t in np.linspace(-.6,.74,24)],[D_(0 if t>0 else np.pi,abs(t))[1] for t in np.linspace(-.6,.74,24)],.012,.010,iron)
# ---------------- arms
for k,t0_ in enumerate((.92,.92,.92)):
    pass
for sd,(U_,Fo,H_) in((1,(UL,FL,HL)),(-1,(UR,FR,HR))):
    a_=Surf(tA,[U_,Fo,H_],(0,-1,0),(sd,0,0),start=.15);q=np.pi/2
    plate('rb1',a_,q,1.45,.50,.80,.009,dome=.005,bot=.03,glow=lo);plate('elb',a_,q+.95,.95,.86,1.15,.014,dome=.020,ridge=.010,nv=21,glow=mid)
    pv_=plate('vm1',a_,q,1.75,1.20,1.56,.012,dome=.006,ridge=.006,bot=.03,glow=mid);on_plate('rnV',pv_,-.92,.15 if sd>0 else .92,.62,.92,inlay);plate('vm2',a_,q,1.65,1.52,1.88,.009,dome=.005,ridge=.006,bot=.05,flare=.010,glow=hi)
    hd_=(H_-Fo)/np.linalg.norm(H_-Fo);h_=Surf(tree(glv),[H_-hd_*.01,H_+hd_*.105],(0,-1,0),(sd,0,0),start=.12,nt=24);plate('hn1',h_,q,1.0,.02,.52,.007,dome=.004,bot=.08,nv=11);plate('hn2',h_,q,.95,.46,.90,.005,dome=.004,bot=.08,nv=11,glow=mid)
# his left forearm carries the slate he built into the iron: a lens, a barrel, a row of cells
a_=Surf(tA,[UL,FL,HL],(0,-1,0),(1,0,0),start=.15);q=np.pi/2;p0,d0=a_(q-.15,1.26,.030);p1,_=a_(q-.15,1.72,.026);ax_=(p1-p0)/np.linalg.norm(p1-p0);sd_=np.cross(ax_,d0)
tbox('slt',p0,p1,.050,.040,.026,.022,steel,up=d0,bev=.005);tbox('slp',p0+d0*.013+ax_*.012,p1+d0*.011-ax_*.012,.034,.026,.006,.006,iron,up=d0,bev=.002);rod('slb',p0+sd_*.030+d0*.004,p1+sd_*.026+d0*.004+ax_*.045,.0085,rimI)
for k in range(4):tbox('slc',p0+ax_*(.026+.026*k)+d0*.0165-sd_*.012,p0+ax_*(.026+.026*k)+d0*.0165+sd_*.012,.010,.010,.003,.003,hi if k>1 else mid,up=d0,bev=.0008)
# ---------------- right leg: cuisse, knee, greave, foot
KR,AR,TR=J['R Calf'],J['R Foot'],J['R Toe0'];g_=Surf(tree(leg,sho),[J['R Thigh']+A3(-.02,0,0),KR,AR],(0,-1,0),(-1,0,0),start=.16)
plate('cu1',g_,.15,1.30,.42,.70,.009,dome=.006,ridge=.004,bot=.03,glow=mid);plate('cu2',g_,.15,1.25,.66,.90,.007,dome=.006,ridge=.004,bot=.03,glow=mid);plate('kn1',g_,.05,1.15,.88,1.13,.018,dome=.022,ridge=.012,nv=21,glow=hi);pg_=plate('gr1',g_,.05,1.75,1.15,1.80,.011,dome=.006,ridge=.012,bot=.05,nv=25,glow=hi);on_plate('rnL',pg_,-.13,.13,.14,.90,inlay,True);plate('gr2',g_,np.pi,1.1,1.18,1.78,.010,dome=.006,nv=21)
fd=A3(TR[0]-AR[0],TR[1]-AR[1],0);fd/=np.linalg.norm(fd);f_=Surf(tree(sho),[AR*A3(1,1,0)+A3(0,0,.025)-fd*.0,AR*A3(1,1,0)+A3(0,0,.022)+fd*.20],(0,0,1),np.cross(fd,[0,0,1.]),start=.14,nt=32)
for k in range(4):plate('sb%d'%k,f_,0,1.25,.80-.20*k-.06,.80-.20*k+.20,.006+.0022*(k+1),dome=.003,bot=.05,nv=9,ridge=.003)
for a0 in(-.62,.62):  # light let into the greave and the thigh, straight and thin
    tube('grl',[g_(.05+a0*(1-.25*(t-1.2)),t,.0185)[0] for t in np.linspace(1.24,1.70,20)],.0020,hi);tube('cul',[g_(.15+a0,t,.0165)[0] for t in np.linspace(.70,.84,8)],.0018,mid)
# ---------------- THE IRON LEG
KL,AL,TL=J['L Calf']+A3(.010,0,0),J['L Foot']+A3(.012,0,0),J['L Toe0']+A3(.012,0,0);HLp=J['L Thigh']+A3(.02,0,0);th=lambda t:HLp+(KL-HLp)*t
c_=Surf(tL,[HLp,th(.62)],(0,-1,0),(1,0,0),start=.16,nt=32);plate('cf0',c_,.1,1.3,.42,.80,.009,dome=.005,ridge=.004,bot=.03,glow=hi);plate('cf1',c_,0,np.pi*.999,.72,1.0,.012,dome=.0,nu=61,nv=9,glow=hi);
lathe('th0',th(.60),th(.96),[(0,.070),(.10,.072),(.16,.060),(.42,.052),(.46,.056),(.54,.056),(.58,.048),(1,.040)],steel)
for sx in(-1,1):tbox('stt',th(.60)+A3(sx*.058,0,0),KL+A3(sx*.052,0,.0),.016,.014,.050,.040,iron,up=(0,1,0));rod('pa',th(.62)+A3(sx*.030,.052,0),th(.82)+A3(sx*.030,.052,0),.0125,iron);rod('pb',th(.80)+A3(sx*.030,.052,0),KL+A3(sx*.030,.046,-.035),.0070,rimI)
rod('knA',KL-A3(.066,0,0),KL+A3(.066,0,0),.043,steel);[lathe('knH',KL+A3(sx*.060,0,0),KL+A3(sx*.076,0,0),[(0,.052),(.5,.052),(1,.042)],iron) for sx in(-1,1)];tube('knG',[KL+A3(.0775,np.cos(a)*.034,np.sin(a)*.034) for a in np.linspace(0,2*np.pi,30)[:-1]],.0028,hi,closed=True)
SH=lambda t:KL+(AL-KL)*t;tbk=type('K',(),{})
def shin(a,t,off=0):
    r=np.interp(t,[0,.12,.35,.7,1.],[.052,.060,.064,.046,.040])*(1+.30*ss(1.6,3.1,abs((a+np.pi)%(2*np.pi)-np.pi))*np.interp(t,[0,.3,1],[.5,1,.1]));d=A3(np.sin(a),-np.cos(a),0);return SH(t)+d*(r+off),d
plate('knC',lambda a,t,o=0:shin(a,t*.5-.16,o+.004),0,1.25,0,.62,.004,dome=.020,ridge=.010,nv=21,glow=hi);plate('shF',shin,0,1.10,.17,.92,.004,dome=.004,ridge=.012,bot=.03,nv=27,taper=.10);plate('shB',shin,np.pi,.85,.10,.72,.004,dome=.006,ridge=.006,bot=.10,nv=25,taper=.35)
lathe('core',SH(.04),SH(.97),[(0,.020),(.03,.024),(.97,.020),(1,.016)],hi);[lathe('cr%d'%k,SH(t-.014),SH(t+.014),[(0,.034),(.2,.040),(.8,.040),(1,.034)],steel) for k,t in enumerate((.10,.30,.50,.70,.88))]
for sx in(-1,1):rod('cg',SH(.06)+A3(sx*.044,.004,0),SH(.95)+A3(sx*.034,.004,0),.0065,iron)
rod('pc',SH(.42)+A3(0,.066,0),SH(.72)+A3(0,.060,0),.0135,iron);rod('pd',SH(.70)+A3(0,.060,0),AL+A3(0,.062,-.045),.0075,rimI)
rod('ank',AL-A3(.046,0,0),AL+A3(.046,0,0),.031,steel);[lathe('anH',AL+A3(sx*.042,0,0),AL+A3(sx*.054,0,0),[(0,.036),(1,.028)],iron) for sx in(-1,1)]
fl=A3(TL[0]-AL[0],TL[1]-AL[1],0);fl/=np.linalg.norm(fl);fs=np.cross(fl,[0,0,1.]);g0=AL*A3(1,1,0)
tbox('ftH',g0-fl*.075+A3(0,0,.034),g0+fl*.015+A3(0,0,.046),.060,.080,.066,.090,iron);tbox('ftM',g0+fl*.005+A3(0,0,.050),g0+fl*.110+A3(0,0,.034),.078,.092,.088,.058,steel);tbox('ftT',g0+fl*.000+A3(0,0,.092),g0+fl*.120+A3(0,0,.062),.050,.066,.012,.010,iron);tbox('sole',g0-fl*.078+A3(0,0,.006),g0+fl*.120+A3(0,0,.006),.066,.098,.012,.012,lea)
for k in(-1,0,1):tbox('toe',g0+fl*.112+fs*k*.031+A3(0,0,.030),g0+fl*(.205-.012*abs(k))+fs*k*.028+A3(0,0,.017),.028,.022,.050,.026,iron);
tube('ftG',[g0+fl*.111+fs*x+A3(0,0,.057-.05*abs(x)) for x in np.linspace(-.044,.044,12)],.0030,hi)
# ---------------- the nine locks: from the iron ankle to the throat
al=tree(*MESH,tor,leg);fr=lambda x,z:(lambda h:(np.array(h[0][:]),np.array(h[1][:])))(al.ray_cast(Vector((x,-1,z)),Vector((0,1,0))))
def flk(x,z,st,r=.023,o=.004):p,n=fr(x,z);n=n*np.sign(-n[1]) if n[1]>0 else n;n=n*.5+A3(0,-.5,0);lock(p+A3(0,-o,0),n,st,r)
spP=[fr(-.003,z) for z in np.linspace(1.425,1.066,34)];sp=gaussian_filter(np.array([p for p,n in spP]),(2,0),mode='nearest');ribbon('spine',sp+A3(0,-.002,0),np.tile([0,-1.,0],(34,1)),.034,.006,iron);[tube('spG',sp+A3(s_*.0195,-.0035,0),.0017,mid if s_ else lo) for s_ in(-1,1)]
for z,st in((1.385,0),(1.292,0),(1.190,1)):flk(-.003,z,st,.025,.010)
b0=bp(0,.012);lock(b0,(0,-1,0),2,.036)
p,n=N_(0,1.500,.034);lock(p,(0,-1,.12),0,.022)
p,n=c_(.1,.88,.016);lock(p,n,2,.022);p,d=shin(0,.055,.046);lock(p,(0,-1,.05),2,.024);p,d=shin(0,.50,.024);lock(p,(0,-1,.0),2,.020);lock(AL+A3(.056,0,0),(1,0,0),2,.019);lock(g0+fl*.045+A3(0,0,.090),fl*.35+A3(0,0,1),2,.016)
# ---------------- Skree's feathers: the black ones he has remade in iron, the white are her own
mt_=SRC[SRC.index(HDR+"THE MANTLE"):SRC.index("bpy.ops.wm.save_as",SRC.index(HDR+"THE MANTLE"))]
mt_=mt_.replace("fcol.append(c_)","fcol.append(c_ if kind else c_*3.2);firon.append(float(kind==0))").replace("fcol=[]","fcol=[];firon=[]",1).replace("nb=tree(tor,slv)","nb=tree(tor,slv,O['brs'],O['bak'])").replace("rng.random()>.18","rng.random()>.10")
mt_=mt_.replace("rows=[(.262,.235,.032,1,.7),(.232,.210,.030,2,.7)","rows=[(.285,.265,.036,0,.7),(.240,.215,.031,1,.7)").replace("+.0052*ri","+.0056*ri")
exec(mt_);mo=O['mantle'];at=mo.data.attributes.new('ir','FLOAT','POINT');at.data.foreach_set('value',np.array(firon,'f4'));N=fm.node_tree;q=N.nodes.new('ShaderNodeAttribute');q.attribute_name='ir';N.links.new(q.outputs['Fac'],N.nodes['Principled BSDF'].inputs['Metallic'])
p0=[srf(N0+A3(-.01,.05*np.cos(a),.0)+A3(0,0,.03*np.sin(a)))[0] for a in np.linspace(0,1,3)]
# ---------------- what he made and carries: the long rifle, the hatchet, the knife, the rope
nR=set(o.name for o in O);M0,M1=A3(-.70,3.,1.0),A3(.70,3.,1.0);rd=(M1-M0)/np.linalg.norm(M1-M0);rl=np.linalg.norm(M1-M0);ru=np.cross(rd,[0,1.,0]);ru/=np.linalg.norm(ru);R_=lambda t,h=0,y=0:M0+rd*rl*t+ru*h+A3(0,y,0)
tbox('rs0',R_(.0,.012),R_(.17,.012),.032,.034,.040,.044,wood,up=ru,bev=.008);tbox('rs2',R_(.035,-.070),R_(.165,-.022),.022,.026,.026,.030,iron,up=ru,bev=.005);tbox('rs3',R_(-.004,-.022),R_(.026,-.022),.036,.034,.150,.136,iron,up=ru,bev=.007);tbox('rs4',R_(-.012,-.022),R_(-.003,-.022),.038,.038,.146,.150,hide,up=ru,bev=.003);tbox('rs5',R_(.035,.040),R_(.13,.040),.030,.030,.020,.018,hide,up=ru,bev=.006)
tbox('rgp',R_(.168,-.085),R_(.205,-.010),.030,.034,.044,.052,wood,up=ru,bev=.008);tbox('rrc',R_(.15,.012),R_(.42,.016),.044,.040,.070,.058,iron,up=ru,bev=.007);tbox('rrc2',R_(.17,.030),R_(.40,.030),.050,.046,.022,.020,steel,up=ru,bev=.004);tbox('rfs',R_(.41,.012),R_(.655,.018),.042,.034,.052,.040,steel,up=ru,bev=.006)
for s_ in(-1,1):
    for k in range(7):tbox('rfv',R_(.430+.030*k,.013+.0006*k,s_*(.0205-.0005*k)),R_(.445+.030*k,.013+.0006*k,s_*(.0205-.0005*k)),.005,.005,.026-.0012*k,.026-.0012*k,mid if k<3 else hi,up=ru,bev=.0005)
    tbox('rlt',R_(.19,.002,s_*.0215),R_(.385,.006,s_*.0205),.004,.004,.005,.005,hi,up=ru,bev=.0004)
lathe('rbr',R_(.42,.022),R_(.955,.022),[(0,.0155),(.6,.0140),(1,.0125)],steel);tbox('rmz',R_(.930,.022),R_(1.0,.022),.034,.044,.034,.040,iron,up=ru,bev=.005);[tbox('rmv',R_(.945+.018*k,.022,s_*.0205),R_(.954+.018*k,.022,s_*.0212),.004,.004,.022,.022,hi,up=ru,bev=.0004) for k in range(3) for s_ in(-1,1)]
for a in(.8,2.35,3.9,5.5):rod('rcage',R_(.60,.022)+(ru*np.cos(a)+A3(0,1,0)*np.sin(a))*.027,R_(.860,.022)+(ru*np.cos(a)+A3(0,1,0)*np.sin(a))*.024,.0042,iron)
lathe('rcr',R_(.850,.022),R_(.872,.022),[(0,.030),(1,.027)],iron);lathe('rsc',R_(.19,.086),R_(.47,.086),[(0,.021),(.16,.021),(.22,.0145),(.62,.0145),(.72,.026),(1,.026)],iron);rod('rknob',R_(.32,.086),R_(.32,.118),.011,steel);[tbox('rmt',R_(t,.056),R_(t+.018,.056),.016,.016,.040,.040,iron,up=ru) for t in(.255,.355)]
tbox('rmg',R_(.285,-.050),R_(.335,-.060),.030,.030,.078,.072,iron,up=ru);tbox('rmg2',R_(.300,-.052),R_(.320,-.056),.0325,.0325,.050,.046,hi,up=ru,bev=.001)
for s_ in(-1,1):rod('rbp',R_(.63,-.006,s_*.014),R_(.545,-.150,s_*.075),.0058,rimI);rod('rbf',R_(.545,-.150,s_*.075),R_(.538,-.162,s_*.080),.0095,iron)
for t in(.555,.575,.595):tube('rwr',[R_(t,.016)+(ru*np.cos(a)*.030+A3(0,1,0)*np.sin(a)*.023) for a in np.linspace(0,2*np.pi,20)[:-1]],.0045,thread,closed=True)
for o in list(O):
    if o.name not in nR:o.name='RIFLE_'+o.name
hx=bp(1.80,.040,.735);hd=A3(.10,.10,1.);hd/=np.linalg.norm(hd);hu=A3(.25,1.,-.12);hu=hu-(hu@hd)*hd;hu/=np.linalg.norm(hu);X_=lambda t,h=0,s=0:hx+hd*t+hu*h+np.cross(hd,hu)*s
tube('hf',[X_(t,.012*np.sin((t+.15)*7)) for t in np.linspace(-.17,.36,30)],.0135,wood);ribbon('hfw',[X_(t,.012*np.sin((t+.15)*7)) for t in np.linspace(.09,.19,10)],[hu]*10,.030,.016,lea)
bl=[(.300,-.050),(.352,-.056),(.352,.030),(.372,.110),(.330,.128),(.270,.122),(.232,.098),(.288,.034)];vs=[];k=len(bl)
for s in(-1,1):vs+=[X_(a,b,s*(.013 if b<.05 else .0022)) for a,b in bl]
o=mk('hax',vs,[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)],[iron]);norm(o);apply(o,'BEVEL',width=.002,segments=2);flat(o,25);tube('hae',[X_(a,b) for a,b in((.372,.110),(.330,.129),(.270,.123),(.232,.098))],.0024,rimI)
p,d=g_(.95,.45,.030);q_,_=g_(.95,.86,.030);tbox('kns',p,q_,.036,.020,.016,.012,hide,up=d);dn=(q_-p)/np.linalg.norm(q_-p);rod('knh',p-dn*.105,p,.0125,boneM);rod('kng',p-dn*.006,p+dn*.004,.021,rimI);[tube('knb',[g_(a,t,.024)[0] for a in np.linspace(-.6,2.2,20)],.0050,lea) for t in(.50,.62)]
for k in range(5):
    c=bp(-1.85,.030,.965);tube('rp',[c+dr(-1.85)*(.008*k-.012)+A3(0,1,0)*np.cos(a)*(.060-.003*abs(k-2))+A3(0,0,1)*np.sin(a)*(.085-.004*abs(k-2)) for a in np.linspace(0,2*np.pi,30)[:-1]],.0062,rope,closed=True)
nR=set(o.name for o in O)
# the long rifle is his own too: coils that hold the shot, a rail, a lens
for t in(.66,.70,.74,.78):lathe('rcl',R_(t,.022),R_(t+.018,.022),[(0,.017),(.2,.021),(.8,.021),(1,.017)],iron);lathe('rcg',R_(t+.020,.022),R_(t+.034,.022),[(0,.0158),(1,.0158)],mid)
rod('rln',R_(.466,.086),R_(.474,.086),.0235,hi)
for o in list(O):
    if o.name not in nR:o.name='RIFLE_'+o.name
# folded: the stock lies along the thigh, the barrel is two halves on the shin, and the knee is the breech
kx=A3(1,0,0);W0,W1=KL+A3(.098,.010,.300),KL+A3(.100,.012,.070);tbox('fst',W0,W1,.034,.030,.090,.052,wood,up=(0,1,0),bev=.007);tbox('fsb',W0+A3(0,0,.014),W0-A3(0,0,.012),.040,.040,.098,.096,hide,up=(0,1,0),bev=.004);[ribbon('fsr',[W0+(W1-W0)*t+A3(.021*np.cos(a),.045*np.sin(a),0)+A3(-.004,0,0) for a in np.linspace(-1.5,1.5,14)],[A3(np.cos(a),np.sin(a),0) for a in np.linspace(-1.5,1.5,14)],.016,.003,iron) for t in(.25,.75)]
lathe('fbr',KL+A3(.074,0,0),KL+A3(.104,0,0),[(0,.050),(.6,.050),(1,.036)],iron);tube('fbg',[KL+A3(.1045,np.cos(a)*.026,np.sin(a)*.026) for a in np.linspace(0,2*np.pi,30)[:-1]],.0034,hi,closed=True);rod('fbk',KL+A3(.102,0,0),KL+A3(.109,0,0),.012,steel)
for y_,z0,z1 in((-.016,-.045,-.345),(.022,-.045,-.330)):
    P0,P1=KL+A3(.082,y_,z0),KL+A3(.070,y_+.010,z1);lathe('fb1',P0,P1,[(0,.0150),(.3,.0140),(.92,.0125),(.93,.0165),(1,.0165)],steel)
    for t in(.12,.26,.40):q=lambda x:P0+(P1-P0)*x;lathe('fcl',q(t),q(t+.075),[(0,.0165),(.2,.0195),(.8,.0195),(1,.0165)],iron);lathe('fcg',q(t+.080),q(t+.135),[(0,.0158),(1,.0158)],hi)
for t in(.10,.62,.90):
    z=-.045-.30*t;tbox('fcp',KL+A3(.090-.012*t,-.044+.01*t,z),KL+A3(.090-.012*t,.050+.01*t,z),.020,.020,.014,.014,iron,up=(0,0,1),bev=.003)
tbox('fln',KL+A3(.094,.048,-.10),KL+A3(.088,.050,-.21),.026,.026,.030,.030,iron,up=(0,1,0),bev=.006);rod('flg',KL+A3(.0885,.050,-.21),KL+A3(.088,.050,-.216),.0095,hi)
# ---------------- the automatic rifle: hangs from his right hand, muzzle down. Machined, wood in the grip, a live magazine
gz=A3(-.06,-.40,-.92);gz/=np.linalg.norm(gz);gh=A3(-.10,-1.,.38);gh=gh-(gh@gz)*gz;gh/=np.linalg.norm(gh);gs=np.cross(gz,gh);g0_=HR+(HR-FR)/np.linalg.norm(HR-FR)*.080+A3(.004,-.012,0)+gh*.062
Y_=lambda t,h=0,s=0:g0_+gz*t+gh*h+gs*s;tb=lambda n,t0,t1,h0,h1,wa,wb,ha,hb,m,b=.004,s0=0,s1=None:tbox(n,Y_(t0,h0,s0),Y_(t1,h1,s0 if s1 is None else s1),wa,wb,ha,hb,m,up=gh,bev=b)
tb('gr',-.012,.010,-.095,-.010,.030,.034,.050,.050,wood) if False else tbox('gr',Y_(-.030,-.100),Y_(.004,-.012),.032,.034,.050,.044,wood,up=gz,bev=.008)
tb('gb0',-.120,.150,.022,.022,.046,.044,.076,.070,iron,.007);tb('gb1',-.100,.330,.056,.052,.036,.032,.026,.022,steel,.003);tb('gst',-.300,-.115,.020,.018,.030,.040,.092,.060,iron,.010);tb('gsc',-.305,-.275,.010,.012,.044,.044,.120,.110,hide,.006);tb('gcv',-.250,-.140,.030,.026,.034,.043,.020,.018,rimI,.002)
tb('gsh',.145,.370,.020,.020,.046,.036,.062,.046,steel,.006);lathe('gbr',Y_(.36,.022),Y_(.520,.022),[(0,.0125),(.62,.0125),(.64,.020),(.95,.020),(1,.015)],iron);rod('gmz',Y_(.519,.022),Y_(.523,.022),.0085,hi)
for k in range(5):
    for s_ in(-1,1):tb('gvt',.175+.036*k,.195+.036*k,.022,.022,.004,.004,.034-.003*k,.034-.003*k,hi,.0005,s_*(.0232-.0011*k))
for s_ in(-1,1):tb('gln',-.095,.130,.034,.034,.003,.003,.0045,.0045,mid,.0004,s_*.0232);tb('gpn',-.060,.085,.012,.012,.004,.004,.022,.020,rimI,.001,s_*.0228)
for k in range(5):tb('gmg',.050+.007*k,.095+.007*k,-.022-.022*k,-.022-.022*k,.026,.026,.021,.021,iron,.002);tb('gmc',.062+.007*k,.080+.007*k,-.022-.022*k,-.022-.022*k,.0285,.0285,.008,.008,hi,.0005)
tb('gsg',-.030,.070,.086,.086,.030,.028,.036,.030,iron,.004);rod('gsl',Y_(.070,.087),Y_(.074,.087),.0115,hi);rod('gfg',Y_(.215,-.014),Y_(.200,-.082),.0145,wood);tube('ggd',[Y_(.012,-.016),Y_(.024,-.046),Y_(.050,-.044),Y_(.052,-.014)],.0028,rimI)
[tube('gwr',[Y_(.355+.010*k)+(gh*(.022/.022)*.022+gh*np.cos(a)*.0165+gs*np.sin(a)*.0165) for a in np.linspace(0,2*np.pi,20)[:-1]],.0035,thread,closed=True) for k in range(3)]
# ---------------- the mark on his back, let into the iron
import re
exec(open('finish.py').read().split("# ---------------- ")[1].split("for nm in('woolN',)")[0].split('\n',1)[1])
bt_=tree(O['bak'],tor);cts,_=cv2.findContours(img,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_TC89_L1)
def bk(a,b):x=-(a/1024-.5)*.30;z=1.345-(b/1024-.5)*.30;h=bt_.ray_cast(Vector((x-.0,1,z)),Vector((0,-1,0)));return np.array(h[0][:])+A3(0,.003,0) if h[0] else A3(x,.17,z)
for c__ in cts:
    if cv2.contourArea(c__)>300:
        q=c__[:,0].astype(float);q2=np.concatenate([np.linspace(q[i],q[(i+1)%len(q)],max(2,int(np.linalg.norm(q[i]-q[(i+1)%len(q)])/18)),endpoint=False) for i in range(len(q))]);tube('mark',[bk(a,b) for a,b in q2],.0026,mid,closed=True)
# ---------------- THE HELMET: shut only when the ninth lock opens. A hunter's bird, machined: brow, beak, and Skree's crest in iron
hT=tree(O['head']);HC=A3(-.003,-.020,1.672);M_=Vert(hT,-.003,-.030,1.50,1.80,start=.3,sm=(2.5,2.5));names=set(o.name for o in O);HD=Dome(hT,HC,(0,.0,1.),start=.5)
fz,bz=np.pi/2,-np.pi/2                                    # front and back of the dome
plate('hsk',HD,bz,2.35,.02,1.62,.021,dome=.0,nu=73,nv=33,bot=.10,glow=mid);plate('hcp',HD,0,np.pi*.999,.002,.62,.026,dome=.0,nu=73,nv=15,rim=False)
plate('hbk',HD,bz,1.55,1.50,2.05,.028,dome=.004,nu=49,nv=13,flare=.022,glow=mid);plate('hbk2',HD,bz,1.35,1.30,1.66,.031,dome=.003,nu=49,nv=11)
plate('hbr',HD,fz,1.30,.42,1.335,.024,dome=.003,ridge=.012,bot=.125,top=-.10,nu=81,nv=25,flare=.010,taper=-.18)
plate('hb2',HD,fz,.62,.50,1.10,.031,dome=.003,ridge=.012,bot=.20,top=-.12,nu=49,nv=17,taper=.55,glow=mid)
plate('hfc',M_,0,1.10,1.650,1.512,.022,dome=.004,ridge=.036,bot=-.034,top=.012,nu=73,nv=25,taper=.42,flare=-.012);[plate('hck',M_,s*1.10,.58,1.660,1.545,.027,dome=.005,taper=.40,nu=25,nv=17,glow=hi) for s in(-1,1)]
plate('hin',M_,0,1.5,1.72,1.62,.006,lea,dome=0,rim=False)                      # the dark behind the eyes
for s in(-1,1):
    tube('hey',[M_(s*a,1.6655+.026*(a-.14),.0165)[0] for a in np.linspace(.17,.92,24)],.0046,hi);tube('hey2',[M_(s*a,1.6655+.026*(a-.14),.0185)[0] for a in np.linspace(.26,.62,12)],.0050,hi)
    for k in range(3):tube('hvt',[M_(s*a,1.602-.017*k-.022*(a-.3),.034-.010*(a-.3)-.002*k)[0] for a in np.linspace(.30,.62-.05*k,9)],.0030,hi)
    p,d=M_(s*1.62,1.668,.032);lock(p,A3(s,0,0),2,.027)                              # the hinges, one each side
def blade(p,t,L,w,up):
    t=np.array(t,float);t/=np.linalg.norm(t);s=np.cross(t,up);s/=np.linalg.norm(s);u=np.cross(s,t);pr=[(0,.35),(.12,.80),(.35,1.),(.65,.72),(.88,.32),(1,.02)];vs=[];
    for q,ww in pr:
        c=p+t*L*q+u*L*.16*q*q
        for a,b in((-1,0),(0,1),(1,0),(0,-1)):vs.append(c+s*a*w*ww/2+u*b*(.0055*(1-.8*q)))
    n=len(pr);o=mk('hbl',vs,[(i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j) for i in range(n-1) for j in range(4)]+[(3,2,1,0),tuple((n-1)*4+j for j in range(4))],[iron]);norm(o);flat(o,30);tube('hbe',[p+t*L*q+u*(L*.16*q*q+.0058*(1-.8*q)) for q in np.linspace(.06,.80,14)],.0011,mid)
tbox('hbk0',HD(fz,.92,.030)[0],HD(fz,1.30,.034)[0],.016,.026,.012,.014,iron,up=HD(fz,1.1,0)[1],bev=.004);tbox('hbk0',HD(fz,1.29,.034)[0],M_(0,1.632,.050)[0],.026,.004,.016,.008,iron,up=(0,-1,.2),bev=.0015);tube('hkl',[HD(fz,t,.030)[0] for t in np.linspace(1.42,.30,24)],.0052,iron)
for k,(t,L,w) in enumerate(((.34,.300,.050),(.02,.290,.050),(.42,.250,.046))):   # Skree's crest: laid back along the skull, never standing up
    a=fz if k<1 else bz;p,d=HD(a,t,.020);blade(p,A3(0,1.,(.20,-.10,-.42)[k]),L,w,d)
for s in(-1,1):
    for k,(a,t,L,u,w) in enumerate(((.62,.80,.285,.10,.042),(1.00,1.02,.265,-.02,.040),(1.38,1.22,.235,-.14,.036))):p,d=HD(fz-s*a,t,.022);blade(p,A3(s*.10,1.,u),L,w,d)
p,d=HD(fz,.86,.050);lock(p,(0,-1,.62),2,.015)
for o in list(O):
    if o.name not in names:o.name='MASK_'+o.name
# ---------------- his face and hair, as approved
head=O['head'];FSRC=open('finish.py').read();exec(FSRC[FSRC.index("# ---------------- his face"):FSRC.index("bpy.ops.wm.save_as")])
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/w/w.blend');print('OBJ',len(O))
