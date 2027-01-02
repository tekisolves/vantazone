# the other places of the Watch. python3 base_sets.py hall|signal|post|ember|keep|stop out scale samples
import sys;W_=sys.argv[1];del sys.argv[1];SCALE={'hall':.5,'signal':.8,'post':1,'ember':.6,'keep':.5,'stop':1.6}[W_]
exec(open('base_kit.py').read());out=sys.argv[1]
G='guard_duty_20000';sl,wl,brs,w1,w2,emb,st,wd,cl=Pile(PL),Pile(PL2),Pile(BR),Pile(WIN),Pile(WIN2),Pile(EMB),Pile(ST),Pile(WD),Pile(CLO)
CLO.node_tree.nodes['Color Ramp'].color_ramp.elements[1].color=(*[q*1.25 for q in pal('#8a8272')],1) if W_=='ember' else CLO.node_tree.nodes['Color Ramp'].color_ramp.elements[1].color
def fin():
    for q,b in((sl,.03),(wl,.03),(brs,.01),(w1,0),(w2,0),(emb,.03),(st,.05),(wd,.02),(cl,.02)):q.done(b)
def squad(cx,cy,nx,ny,dx,dy,r,z=0,lead='dovi_duty_20000',f=G,miss=0):
    c,s=np.cos(np.radians(r)),np.sin(np.radians(r))
    for i in range(nx):
        for j in range(ny):
            if rng.random()<miss:continue
            u,v=(i-(nx-1)/2)*dx+rng.normal(0,.02),(j-(ny-1)/2)*dy+rng.normal(0,.02);who(f,cx+u*c-v*s,cy+u*s+v*c,r+rng.normal(0,2),z,rng.uniform(.96,1.03))
    if lead:u,v=0,-(ny-1)/2*dy-1.5;who(lead,cx+u*c-v*s,cy+u*s+v*c,r,z)
def hatch(x,y,R=3,z=0,rise=-1.2,n=9):
    """the lift: a ring in the ground that opens. Light and a squad come up"""
    ring((x,y,z+.06),R+.45,.8,.3,PL,.5);ring((x,y,z+.22),R+.1,.10,.10,BR,.5);cyl((x,y,z-7),R,R,7,WIN2,40,False);cyl((x,y,z+rise-.25),R-.12,R-.12,.25,PL2,40)
    for a in np.arange(8)*np.pi/4+.39:emb.box((x+np.cos(a)*(R+.45),y+np.sin(a)*(R+.45),z+.28),(.22,.22,.14),a)
    lamp((x,y,z-2.6),900);lamp((x,y,z+rise+2.4),120)
    k=int(np.ceil(np.sqrt(n)));[who(G,x+(i%k-(k-1)/2)*.95,y+(i//k-(k-1)/2)*.95,0,z+rise) for i in range(n)]
if W_=='hall':                                                                  # THE WELL: inside the Low Keep. One shaft, every floor a street of doors
    R=27;H=9;FL=7.2
    for j in range(H):
        z=j*FL;n=56
        for i in range(n):
            a=i/n*2*np.pi;t=a+np.pi/2
            if -2.25<a-2*np.pi*(a>np.pi)<-.89 :continue                          # the side the camera stands on
            C=lambda r,h:(np.cos(a)*r,np.sin(a)*r,z+h)
            wl.box(C(R+1.2,FL/2),(3.2,1,FL),t);col=(i%4==0)
            if col:sl.box(C(R-.2,FL/2),(.7,1.6,FL),t)
            if j:sl.box(C(R-1.1,0),(3.1,3.2,.5),t);brs.box(C(R-2.75,.28),(3.1,.10,.12),t);sl.box(C(R-2.6,1.05),(3.1,.08,.08),t);sl.box(C(R-2.6,.62),(3.1,.05,.05),t)
            if i%4==2 and j:emb.box(C(R+.6,5.4),(.35,.2,.35),t)
            elif not col:(w1 if rng.random()<.5 else w2).box(C(R+.68,1.7),(1.25,.1,2.6),t) if rng.random()<.8 else 0
            if not col and rng.random()<.5:w2.box(C(R+.68,4.9),(2.2,.1,.4),t)
            if j and rng.random()<.42:who(G,np.cos(a)*(R-1.9),np.sin(a)*(R-1.9),np.degrees(a)-90,z+.25)
        if j:ring((0,0,z-.5),R-2.4,.5,.9,PL,1.45,n=90)
        for a in(.35,1.57,2.8):lamp((np.cos(a)*(R-4),np.sin(a)*(R-4),z+4),420)
    cyl((0,0,-.4),R+1,R+1,.4,ST2,80);ring((0,0,.03),15,1.0,.06,BR,.5,n=120);ring((0,0,.03),17,.3,.06,BR,.5,n=120)
    for cx,cy in((-9,8),(0,10.5),(9,8),(-10.5,-3),(10.5,-3)):squad(cx,cy,7,7 if cy>0 else 6,1.05,1.15,0)
    # the lift going up through the middle, with the next forty on it
    cyl((0,0,21),5.6,5.6,.6,PL,48);ring((0,0,21.7),5.6,.3,.3,BR,.4);ring((0,0,22.6),5.6,.08,.08,PL,.4);[sl.box((np.cos(a)*5.5,np.sin(a)*5.5,22),(.12,.12,1.3)) for a in np.linspace(0,6.28,20)];[sl.box((x,y,48),(.14,.14,54)) for x,y in((5.2,0),(-5.2,0),(0,5.2))]
    squad(0,.4,6,6,1.0,1.0,0,21.6,'zeku_duty_20000');lamp((0,-3,26),700);cyl((0,0,20.6),1.2,1.2,.4,EMB,20)
    for x,z in((-14,50),(14,50)):banner(x,20,z,5.5,20,0,x)
    l=bpy.data.lights.new('sh','SPOT');l.energy=90000;l.color=(.62,.78,1.);l.spot_size=.62;l.spot_blend=.5;l.shadow_soft_size=2;o=bpy.data.objects.new('sh',l);S.collection.objects.link(o);o.location=(3,-3,88);fin()
    sky_light((.1,.3,-1),(.5,.66,1),.01,(.32,.38,.52),.55);V_=dict(loc=(6,-33,35),tgt=(-1,8,15),lens=21,res=(2400,1500))
if W_=='signal':                                                                # A LOCK: nine on guard round one Signal
    gz=lambda x,y:1.4*nz(x,y,22,5)*min(1,max(0,(np.hypot(x,y)-15)/20));ground(160,gz,GR);nature(gz,lambda x,y:np.hypot(x,y)<14.5 or (abs(x)<2.2 and y<0) or y<-20 or (x>9 and y<-6),13,90,2600,22)
    for k,(r,h) in enumerate(((13.5,.35),(11.6,.7),(9.7,1.05))):cyl((0,0,0),r,r,h,ST if k%2 else ST2,64)
    # the stone: older than the Watch, taller than a house, with light in its cracks
    n,m_=40,40;v=[]
    for j in range(m_):
        t=j/(m_-1);z=1+t*13;R0=(3.1*(1-.55*t**1.6))*(1 if t<.97 else .6)
        for i in range(n):a=i/n*6.283;q=R0*(1+.10*nz(np.cos(a)*3,np.sin(a)*3+z*.35,1.1,3)+.05*np.sign(np.sin(a*3+.5)));v.append((np.cos(a)*q*1.0+.35*t,np.sin(a)*q*.8,z))
    o=mk('E_stn',v,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(m_-1) for i in range(n)]+[tuple((m_-1)*n+i for i in range(n))],[ST2]);[setattr(p,'use_smooth',False) for p in o.data.polygons]
    bv=BVHTree.FromPolygons([tuple(q.co) for q in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons])
    for s0 in range(7):                                                          # the cracks
        a=-2.5+s0*.33;z=rng.uniform(2,8);pts=[]
        for q in range(26):
            h=bv.ray_cast(Vector((np.cos(a)*9,np.sin(a)*9,z)),Vector((-np.cos(a),-np.sin(a),0)))
            if h[0]:pts.append(h[0]+h[1]*.03)
            a+=rng.normal(0,.055);z+=rng.uniform(.1,.35)
            if z>13.6:break
        c=bpy.data.curves.new('tc','CURVE');c.dimensions='3D';c.bevel_depth=.065;sp=c.splines.new('POLY');sp.points.add(len(pts)-1)
        for q,p in zip(sp.points,pts):q.co=(*p,1)
        oo=bpy.data.objects.new('tc',c);S.collection.objects.link(oo);c.materials.append(TEA)
    l=lamp((0,-5,5),900,(.3,1,.85),1)
    # three locks, each a ring that doesn't close, each leaning its own way, held by chained posts
    for R0,w,rot,z in((7.0,.9,rx(.20)@ry_(.14),4.2),(8.6,1.0,rx(-.16)@ry_(-.22),6.8),(6.1,.8,rx(.10)@ry_(-.30),9.6)):
        ring((0,0,z),R0,w,.75,PL,.5,-np.pi/2+.42*(1 if z>9 else -1 if z>6 else .2),rot);ring((0,0,z),R0+w/2+.03,.10,.16,BR,.52,-np.pi/2+.42*(1 if z>9 else -1 if z>6 else .2),rot)
        for a in np.linspace(.42,5.86,12):b_=a-1.57+.42*(1 if z>9 else -1 if z>6 else .2);p=rot@A3(np.cos(b_)*(R0+w/2+.05),np.sin(b_)*(R0+w/2+.05),0)+A3(0,0,z);emb.box(p,(.2,.2,.34),b_)
    for a in(-2.35,-.75,.8,2.4):
        x,y=np.cos(a)*10.6,np.sin(a)*10.6;sl.box((x,y,4.3),(1.3,1.3,8.6),a);brs.box((x,y,8.7),(1.5,1.5,.25),a);emb.box((x,y,9.2),(.5,.5,.8),a);lamp((x*1.05,y*1.05,9.4),250)
        for zc,R0 in((4.2,7.4),(6.8,9.0),(9.0,6.5)):
            p,q=A3(x,y,min(zc+1.4,8.4)),A3(np.cos(a)*R0,np.sin(a)*R0,zc)
            for u in np.linspace(0,1,9):sl.box(p+(q-p)*u-A3(0,0,.5*np.sin(np.pi*u)),(.34,.14,.22),a)
    for x,y,r in((-2.6,-12.3,8),(2.6,-12.3,-8),(-8.6,-9.0,40),(8.6,-9.0,-42),(-12.3,1,85),(12.3,1,-85),(5.4,-14.8,-150)):who('guard_duty',x,y,r,.35 if np.hypot(x,y)<13.5 else 0)
    who('dovi_duty',3.9,-15.4,40)
    for x in(-5.6,5.6):sl.box((x,-15.4,2),(.2,.2,7.6));sl.box((x,-15.5,5.5),(2,.14,.14));banner(x,-15.85,5.4,1.6,3.6,0,x)
    mast(-23,14,0,15);mast(70,95,2,22,1.6);mast(-95,120,3,24,1.8)
    for i in range(70):x,y=rng.uniform(-60,60),rng.uniform(-20,70);(np.hypot(x,y)>18) and st.box((x,y,.1+1.4*nz(x,y,22,5)*min(1,max(0,(np.hypot(x,y)-15)/20))),(rng.uniform(.3,1.6),rng.uniform(.3,1.2),rng.uniform(.3,.9)),rng.uniform(0,3))
    fin();sky_light((-.62,.55,-.42),(1,.76,.50),5.,(.36,.44,.58),.8);V_=dict(loc=(-5,-37,3.1),tgt=(.4,0,6.1),lens=33,res=(2400,1500))
if W_=='post':                                                                  # A ROAD POST: three people, one light, one hatch
    gz=lambda x,y:1.6*nz(x,y,26,9)*min(1,max(0,(abs(x+.12*y+2)-6)/14))*min(1,max(0,(np.hypot(x-5,y-2)-8)/10))
    HOLES.append((-6.6,5.2,2.5));ground(220,gz,GR,260);nature(gz,lambda x,y:abs(x+.12*y+2)<4.2 or np.hypot(x-7.5,y-4)<4.6 or np.hypot(x+6.6,y-5.2)<4 or y<-9,3,90,3000,20,(0,4));p=Pile(SAND);last=None
    for j in range(-12,70):
        y=j*2.;x=-.12*y-2+1.2*np.sin(y*.06);L_=[(x-3.1+rng.normal(0,.12),y,.05+gz(x,y)),(x+3.1+rng.normal(0,.12),y,.05+gz(x,y))]
        if last:p.quad(last[0],last[1],L_[1],L_[0])
        last=L_
    p.done(0,True)
    # the hut: one lit window, a bench, a stove pipe, a rail across the road
    wl.box((7.4,4.5,1.7),(4.8,4,3.4));sl.box((7.4,4.5,3.55),(5.6,4.8,.35));brs.box((7.4,4.5,3.35),(5.5,4.7,.08));w1.box((6.6,2.48,1.9),(1.7,.08,1.0));sl.box((6.6,2.44,1.35),(2,.3,.1));sl.box((9,2.45,1.25),(1.1,.1,2.5));sl.box((9.1,5.5,4.4),(.3,.3,1.8));emb.box((8.3,2.4,2.75),(.3,.16,.3));lamp((7,1.6,2.3),160)
    wd.box((5.6,1.9,.45),(1.9,.45,.08));[wd.box((5.6+e,1.9,.2),(.1,.4,.42)) for e in(-.8,.8)];[wd.box((11.2+.9*(i%2),3+.9*(i//2),.45+.0*i),(.85,.85,.85),i*.3) for i in range(3)];wd.box((11.5,3.3,1.3),(.8,.8,.8),.5)
    sl.box((2.3,.6,.6),(.5,.5,1.2));sl.box((-1.1,.6,1.05),(6.6,.16,.16));[emb.box((x,.5,1.05),(.5,.05,.17)) for x in(-3.9,-2.2,-.5,1.2)];sl.box((-4.5,.6,.5),(.2,.2,1.05))
    mast(11.8,8,0,13);mast(-17,95,gz(-17,95),16,1.3);mast(-40,190,gz(-40,190),20,1.9);mast(48,150,gz(48,150),18,1.6)
    banner(5.3,2.38,3.2,.95,2.0,0,1)
    disc(2.5,3.6,.03,ST2,(-6.6,5.2));hatch(-6.6,5.2,2.6,0,-.55,8)
    who('guard_duty',-.6,-1.6,14);who('halla_casual',-.1,-3.6,172);who('dovi_duty',2.7,-1.0,-16);who('guard_duty',5.0,.7,-25);who(G,-8.8,40,10,gz(-8.8,40));who(G,-7.4,41,10,gz(-7,41));who(G,-8.2,42.4,10,gz(-8,42))
    for i in range(120):x,y=rng.uniform(-50,60),rng.uniform(-6,90);(abs(x+.12*y+2)>5 and np.hypot(x-6,y-4)>8 and np.hypot(x+6.6,y-5)>5) and st.box((x,y,gz(x,y)+.1),(rng.uniform(.2,1.2),rng.uniform(.2,.9),rng.uniform(.2,.6)),rng.uniform(0,3))
    fin();sky_light((.66,.42,-.36),(1,.70,.44),5.,(.34,.42,.58),.85);V_=dict(loc=(-1.6,-12.5,2.5),tgt=(.6,4,2.5),lens=30,res=(2400,1500))
if W_=='ember':                                                                 # THE EMBER WALL: the road camp, where a shift sleeps, eats and drills above ground
    gz=lambda x,y:2.2*nz(x,y,34,9)*min(1,max(0,(np.hypot(x,y)-26)/20));HOLES.append((0,3.2,3.3));ground(260,gz,GR,300);o=ground(22.4,lambda x,y:.1,SAND,120);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if np.hypot(v.co.x,v.co.y)>22.4],context='VERTS');bm.to_mesh(o.data);nature(gz,lambda x,y:np.hypot(x,y)<24 or (abs(x-1.5*np.sin(y*.05))<4.2 and y<0) or y<-44,22,120,3600,46)
    N=20
    for i in range(N):
        a=i/N*2*np.pi-np.pi/2
        if i==0:continue
        x,y=np.cos(a)*22,np.sin(a)*22;t=a+np.pi/2;wl.box((x,y,2.3),(6.3,.8,4.6),t);brs.box((x,y,4.65),(6.4,1,.18),t);sl.box((x*.955,y*.955,3.3),(6.2,1.5,.2),t);sl.box((np.cos(a+np.pi/N)*22,np.sin(a+np.pi/N)*22,2.7),(1.,1.3,5.4),t);emb.box((x*1.022,y*1.022,3.8),(.16,.12,.6),t)
        if i%3==1:who(G,x*.955,y*.955,np.degrees(a)+90,3.4)
    for e in(-1,1):sl.box((e*4.1,-21.9,3.6),(1.8,1.9,7.2));emb.box((e*4.1,-21.9,7.7),(.7,.7,1.));lamp((e*4.1,-23.4,8),500);banner(e*4.1,-22.95,6.6,1.5,3.8,0,e)
    sl.box((0,-21.9,7.0),(7,1,.8));ring((0,-22.5,8.9),1.3,.35,.3,BR,.7,-np.pi/2,rx(np.pi/2))
    # the tower, and its lamp that goes round
    for i in(-1,1):
        for j in(-1,1):sl.box((11+i*1.9,9+j*1.9,6.5),(.45,.45,13))
    for z in(3,6.2,9.4):[sl.box((11+e*1.9,9,z),(.16,4,.16)) or sl.box((11,9+e*1.9,z),(4,.16,.16)) for e in(-1,1)]
    sl.box((11,9,13),(5.6,5.6,.5));wl.box((11,9,13.9),(5.4,5.4,.9));sl.box((11,9,17),(6.2,6.2,.4));[sl.box((11+i*2.4,9+j*2.4,15.6),(.3,.3,3)) for i in(-1,1) for j in(-1,1)];cyl((11,9,14.6),.9,.9,1.3,EMB,16);lamp((11,6,15.5),1800);who(G,9.6,7,20,13.3)
    for x,y,r in((-13,9,.3),(-14,2,.05),(-12,-5.5,-.3),(-7.2,13.6,.8),(0,16,1.57)):                                                  # tents
        c,s=np.cos(r),np.sin(r);P_=lambda u,v,z:(x+u*c-v*s,y+u*s+v*c,z)
        for e in(-1,1):cl.quad(P_(-2.9,0,3.1),P_(2.9,0,3.1),P_(2.9,e*2.2,.9),P_(-2.9,e*2.2,.9));cl.quad(P_(-2.9,e*2.2,.9),P_(2.9,e*2.2,.9),P_(2.9,e*2.25,0),P_(-2.9,e*2.25,0))
        for u in(-2.9,2.9):cl.quad(P_(u,-2.2,0),P_(u,2.2,0),P_(u,2.2,.9),P_(u,0,3.1),P_(u,-2.2,.9))
        w1.box(P_(3.0 if r<1 else -2.96,0,1.0),(.06,1.0,1.9),r)
    hatch(0,3.2,3.4,.1,-.35,16);squad(-1.2,-9.6,8,3,1.15,1.25,0,.1);squad(11.5,-6,5,3,1.1,1.2,-38,.1,None)
    for x,y in((6,-15),(7.1,-15.4),(6.5,-16.4),(-6.4,-15.5),(16,1),(17,2)):wd.box((x,y,.55),(1,1,1),x)
    wd.box((15.6,1.2,1.5),(.9,.9,.9),.4)
    for x,y in((-6.5,-1),(5.5,13)):cyl((x,y,.1),.45,.65,.9,PL,10);emb.box((x,y,1.25),(.6,.6,.6),.6);lamp((x,y-.6,1.9),260)
    for x,y,r in((-5.4,-1.6,60),(-7.3,-.2,-120),(6.2,12.2,-30),(-15,-1,70)):who('dovi_duty_20000' if x<-14 else G,x,y,r,.1)
    mast(-60,80,gz(-60,80),20,1.8);mast(90,120,gz(90,120),24,2.);p=Pile(SAND);[p.box((1.5*np.sin(y*.05),y,.06+max(0,gz(0,y))),(6.5,3.1,.1)) for y in np.arange(-70,-21,3)];p.done(0)
    for i in range(160):a=rng.uniform(0,6.28);r=rng.uniform(27,95);x,y=np.cos(a)*r,np.sin(a)*r;abs(x)>5 and st.box((x,y,gz(x,y)+.15),(rng.uniform(.4,2),rng.uniform(.4,1.6),rng.uniform(.4,1.3)),rng.uniform(0,3))
    fin();sky_light((.62,.45,-.45),(1,.74,.48),4.8,(.34,.42,.58),.85);V_=dict(loc=(-17,-50,23),tgt=(.5,-1,3.4),lens=34,res=(2400,1500))
if W_=='keep':                                                                  # THE WARDEN'S KEEP: change of watch. The floor is a door
    gz=lambda x,y:3*nz(x,y,40,2)*min(1,max(0,(np.hypot(x,y)-36)/24));HOLES.append((0,0,20));ground(300,gz,GR,300);disc(12.4,33.5,.5,ST2);cyl((0,0,-.5),34.5,33.5,1.0,ST,90,False);nature(gz,lambda x,y:np.hypot(x,y)<36 or y<-50,36,140,3200,60)
    for i in range(46):
        a=i/46*6.283
        for r,w in((31,4.1),(28.4,3.8),(25.8,3.4)):st.box((np.cos(a)*r,np.sin(a)*r,.56),(w,2.45,.12),a+np.pi/2)
    for a,h in((.75,27),(2.4,19),(3.95,23),(5.5,15)):
        x,y=np.cos(a)*29,np.sin(a)*29
        for j in range(int(h/2.4)):
            s=7.6*(1-.018*j);st.box((x+rng.normal(0,.05),y+rng.normal(0,.05),1.7+j*2.4),(s,s,2.36),a+rng.normal(0,.006))
        top=1.7+int(h/2.4)*2.4-1.2;ca,sa=np.cos(a),np.sin(a)
        for iu in range(7):                                                       # the broken top: what is left of the last courses, higher in one corner
            for iv in range(7):
                if 0<iu<6 and 0<iv<6:continue
                u_,v_=(iu-3)*1.03,(iv-3)*1.03;n_=int(max(0,rng.normal(1.1,.9)+(iu+iv)/5-.4))
                for q in range(n_):st.box((x+u_*ca-v_*sa+rng.normal(0,.03),y+u_*sa+v_*ca+rng.normal(0,.03),top+.36+q*.72),(1.,1.,.70),a+rng.normal(0,.03))
        for q in range(8):st.box((x+rng.uniform(-6,6),y+rng.uniform(-6,6),.75),(rng.uniform(.4,1.1),rng.uniform(.4,1),rng.uniform(.4,.8)),rng.uniform(0,3))
        sl.box((x,y,h*.62),(8.4,8.4,1.1),a);brs.box((x,y,h*.62+.62),(8.5,8.5,.14),a)
        for z in(5,h*.45,h*.8):
            for e in range(4):t=a+e*np.pi/2;w1.box((x+np.cos(t)*3.78,y+np.sin(t)*3.78,z),(.12,.9,2.1),t)
        banner(x*.865-.0,y*.865-(3.1 if y>0 else -0),h*.58,2.8,8.5,0 if y>0 else 0,a) if y>0 else None
        cyl((x*.74,y*.74,.5),.6,.9,1.2,PL,10);emb.box((x*.74,y*.74,2.1),(.9,.9,.9),a);lamp((x*.72,y*.72,3.2),700)
    tw=[(np.cos(a)*29,np.sin(a)*29,z) for a,z in((.75,16),(2.4,12),(3.95,14),(5.5,9.4))]
    for i in range(4):                                                           # the chains
        p,q=A3(*tw[i]),A3(*tw[(i+1)%4]);L=np.linalg.norm(q-p);n=int(L/1.25)
        for k in range(1,n):t=k/n;c=p+(q-p)*t-A3(0,0,5*np.sin(np.pi*t));sl.box(c,(1.15,.5,.24) if k%2 else (1.15,.24,.5),np.arctan2((q-p)[1],(q-p)[0]))
    # the floor opens: a round shaft with lit galleries going down, and the next shift coming up
    R=12.5;ring((0,0,.75),R+1,2.,.5,PL,.34,n=120);ring((0,0,1.05),R+.2,.25,.14,BR,.34,n=120);bpy.data.objects['E_gr']
    for a in np.arange(20)/20*6.283:emb.box((np.cos(a)*(R+1.4),np.sin(a)*(R+1.4),1.1),(.4,.4,.25),a)
    squad(-16.5,-13.5,8,4,1.15,1.2,45,.62);squad(16.5,-13.5,8,4,1.15,1.2,-45,.62);squad(-20,6,4,7,1.15,1.2,90,.62,None);squad(20,6,4,7,1.15,1.2,-90,.62,None)
    for z in(-2.,-7,-12,-17):
        for i in range(44):a=i/44*6.283;t=a+np.pi/2;wl.box((np.cos(a)*(R+.6),np.sin(a)*(R+.6),z-2.5),(1.95,1,5),t);(w1 if rng.random()<.6 else w2).box((np.cos(a)*(R+.06),np.sin(a)*(R+.06),z-2.6),(.85,.1,1.9),t);brs.box((np.cos(a)*(R-.6),np.sin(a)*(R-.6),z-4.8),(1.8,.12,.14),t);sl.box((np.cos(a)*(R-.2),np.sin(a)*(R-.2),z-5),(1.9,1.2,.3),t)
        lamp((0,0,z-2),2200)
    cyl((0,0,-4.0),8.6,8.6,.5,PL,60);ring((0,0,-3.4),8.5,.3,.3,BR,.4);squad(0,.2,8,8,1.35,1.35,0,-3.5,'zeku_duty_20000');lamp((0,-3,3.5),2600,(1,.72,.46),2)
    wl.box((0,24.6,1.9),(4.4,2.4,2.8));sl.box((0,25.9,4.6),(5,.9,8.4));ring((0,25.3,7.0),1.3,.4,.3,BR,.7,-np.pi/2,rx(np.pi/2));who('halla_duty_20000',3.3,22.6,-6,.6);who('miro_duty_20000',-3.3,22.6,6,.6)
    fin();sky_light((.5,.62,-.42),(1,.62,.40),3.3,(.28,.35,.52),.8);V_=dict(loc=(3,-62,39),tgt=(0,-1,.8),lens=33,res=(2400,1500))
if W_=='stop':                                                                  # THE STOP: two stand, one asks
    p=Pile(ST)
    y=-7
    while y<40:
        h=rng.uniform(.5,.8);x=-4.4+rng.uniform(-.4,0)
        while x<4.6:w=rng.uniform(.5,1.1);p.box((x+w/2,y+h/2,-.05+rng.normal(0,.006)),(w-.03,h-.03,.12));x+=w
        y+=h
    p.done(.015);ground(60,lambda x,y:-.09,pmat('E_dirt','#4a4640',.2));bone=pmat('E_bone','#b9ab92',.3,'#8f8573',.95,.5);rust=pmat('E_rust','#9a5a3c',.3,'#6e4232',.9,.6);teal=pmat('E_tealC','#4a7d78',.28,'#345a5c',.9,.6);plum=pmat('E_plum','#6c4661',.28,'#4c3348',.9,.6);gold=pmat('E_gold','#b98a3e',.28,None,.9,.6)
    C_=[bone,rust,teal,plum,gold];y=-9.
    for side in(-1,1):
        y=-9.5
        while y<44:
            w=rng.uniform(5,8);h=rng.uniform(7.5,12.5);d=5;m=C_[int(rng.integers(0,5))] if rng.random()<.55 else bone;q=Pile(m);x=side*(4.8+d/2+rng.uniform(0,.5));q.box((x,y+w/2,h/2),(d,w-.06,h));q.done(.05);f_=x-side*d/2
            wd.box((f_-side*.15,y+w/2,h),(.6,w+.1,.3));wd.box((f_-side*.06,y+w/2,3.5),(.25,w,.22))
            for fl in range(1,int(h/3)):
                for e in(-.27,.27):(w2 if rng.random()<.16 else sl).box((f_-side*.02,y+w/2+e*w,fl*3+1.9),(.10,1.,1.5));wd.box((f_-side*.08,y+w/2+e*w,fl*3+1.08),(.34,1.3,.1));wd.box((f_-side*.05,y+w/2+e*w+.62,fl*3+1.9),(.1,.16,1.6));wd.box((f_-side*.05,y+w/2+e*w-.62,fl*3+1.9),(.1,.16,1.6))
            sl.box((f_-side*.03,y+w*.3,1.25),(.12,1.15,2.5));(w2 if rng.random()<.35 else sl).box((f_-side*.03,y+w*.72,1.7),(.10,1.7,1.5));a_=Pile(C_[int(rng.integers(0,5))]);a_.quad((f_,y+w*.45,3.2),(f_,y+w*.97,3.2),(f_-side*1.25,y+w*.97,2.5),(f_-side*1.25,y+w*.45,2.5));a_.done(0);y+=w
    for j,(y_,z) in enumerate(((6,7.2),(11,6.2),(17,8),(24,7))):                                                    # washing
        for i in range(13):
            x=-4.6+i*.75;zz=z-.9*(1-((x)/4.8)**2);sl.box((x,y_,zz),(.76,.02,.02))
            if rng.random()<.72:a_=Pile(C_[int(rng.integers(0,5))]);hh=rng.uniform(.6,1.3);a_.quad((x-.3,y_,zz),(x+.3,y_,zz),(x+.3,y_+.1,zz-hh),(x-.3,y_+.06,zz-hh));a_.done(0)
    # the gate at the end, with their light on it
    for e in(-1,1):sl.box((e*3.6,42,5),(2.4,2.4,10));emb.box((e*3.6,40.7,8.4),(.5,.2,.9))
    sl.box((0,42,10.6),(10.5,2.6,2));ring((0,40.5,10.7),1.,.3,.2,BR,.7,-np.pi/2,rx(np.pi/2));lamp((0,38,9),900)
    sl.box((-4.5,5.2,5.1),(1.1,.10,.10));wl.box((-3.95,5.2,4.8),(.42,.6,.42),.3);emb.box((-3.8,4.88,4.78),(.2,.1,.14),.3)                       # an eye on a bracket
    emb.box((4.4,-1.2,2.6),(.18,.2,.3));lamp((3.6,-1.4,2.6),60)
    who('guard_duty',-2.15,1.5,30);who('dovi_duty',.62,.35,-14);who('miro_casual',-.75,-.55,118);who('guard_duty',2.15,1.3,-26);who('courier_casual',-3.35,4.6,-20);who('small_casual',3.5,6.4,30);who(G,-.9,17,4);who(G,.4,17.8,-4);who(G,-.2,19,0)
    wd.box((-3.9,2.6,.4),(.8,.8,.8),.2);wd.box((-3.8,2.7,1.15),(.65,.65,.65),.6);wd.box((-3.9,1.5,.35),(.7,.7,.7),.1)
    fin();sky_light((-.50,.62,-.52),(1,.74,.50),4.8,(.36,.44,.60),1.0);lamp((-.4,-3.4,2.9),420,(1,.84,.66),1.);V_=dict(loc=(-.55,-5.1,1.5),tgt=(.35,2,1.75),lens=27,res=(2400,1500))
shoot(out,V_['loc'],V_['tgt'],V_['lens'],V_['res'],float(sys.argv[2]),int(sys.argv[3]))
