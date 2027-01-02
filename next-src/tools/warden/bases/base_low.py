# THE LOW KEEP from outside: what hangs under the island. python3 base_low.py out scale samples
SCALE=.12
exec(open('base_kit.py').read());out=sys.argv[1]
RK=pmat('E_rock','#857f7a',.40,'#57545c',1,.05);TOP=GR
# the rock: wide at the rim, cut back hard underneath, so nothing below shows from above
def prof(z):return np.interp(z,[-130,-95,-62,-50,-38,-26,-16,-9,-4,0],[8,34,62,80,92,104,112,128,150,154])
def rad(a,z):
    q=np.floor(z/5.5+nz(np.cos(a)*9,np.sin(a)*9,3,4)*.7);return prof(z)*(1+.075*nz(np.cos(a)*5,np.sin(a)*5+z*.02,1.3,1)+.035*nz(np.cos(a)*16,np.sin(a)*16+z*.05,1.1,2))+2.6*np.sin(q*2.3)+2.2*nz(a*60,z,4,3)
na,nzv=620,120;A=np.linspace(0,2*np.pi,na,endpoint=False);Z=np.linspace(-130,0,nzv);v=[(np.cos(a)*rad(a,z),np.sin(a)*rad(a,z),z) for z in Z for a in A];f=[(j*na+i,j*na+(i+1)%na,(j+1)*na+(i+1)%na,(j+1)*na+i) for j in range(nzv-1) for i in range(na)]
o=mk('E_rk',v,f,[RK]);[setattr(p,'use_smooth',False) for p in o.data.polygons]
v=[(np.cos(a)*rad(a,0)*q,np.sin(a)*rad(a,0)*q,.4+(1-q)*6+nz(np.cos(a)*q*9,np.sin(a)*q*9,1.2,8)*1.2*(1-q)) for q in(1.,.97,.9,.7,.4,0) for a in A];mk('E_tp',v,[(j*na+i,(j+1)*na+i,(j+1)*na+(i+1)%na,j*na+(i+1)%na) for j in range(5) for i in range(na)],[TOP])
sl,wl,brs,w1,w2,emb,col=Pile(PL),Pile(PL2),Pile(BR),Pile(WIN),Pile(WIN2),Pile(EMB),Pile(PL)
# the galleries: five floors that follow the rock, every bay a door with a light in it
F=[(-15,5.5),(-23,6.5),(-31,7.5),(-39,7.5),(-47,7)];wn=0
for z,dp in F:
    n=int(2*np.pi*prof(z)/4.2)
    for i in range(n):
        a=i/n*2*np.pi
        if np.sin(a)>.25:continue                                           # only the side we see
        if nz(np.cos(a)*6,np.sin(a)*6+z,1.,int(-z))>.62:continue            # bare rock between the wings
        r=rad(a,z)+1.2;t=a+np.pi/2;C=lambda q,h:(np.cos(a)*(r+q),np.sin(a)*(r+q),z+h)
        sl.box(C(dp/2-1,0),(4.5,dp+2,.55),t);brs.box(C(dp+.02,.34),(4.5,.16,.16),t);wl.box(C(.2,2.9),(4.5,1.2,5.4),t);sl.box(C(dp-.1,.95),(4.5,.10,.10),t)
        if i%2==0:col.box(C(dp-.4,2.9),(.5,.5,5.6),t);col.box(C(dp*.45,-1.3),(.5,dp,2.2),t)
        if rng.random()<.86:(w1 if rng.random()<.68 else w2).box(C(.86,2.1),(1.5,.12,2.5),t);wn+=1
        if rng.random()<.5:(w2 if rng.random()<.6 else w1).box(C(.86,4.5),(2.4,.12,.55),t);wn+=1
        if rng.random()<.30:who('guard_duty_20000',np.cos(a)*(r+dp-1),np.sin(a)*(r+dp-1),np.degrees(a)+90,z+.3)
    sl.done
# towers that grow downward, one ember at each tip
for a,z0,z1,R in((-2.62,-15,-66,7.5),(-2.16,-15,-74,9),(-1.72,-23,-64,6.5),(-1.36,-15,-82,11),(-.98,-23,-66,6.5),(-.60,-15,-72,8.5)):
    r=rad(np.array(a),z0)+5;cx,cy=np.cos(a)*r,np.sin(a)*r;H=z0-z1
    for j in range(8):
        t0=j/8;h=H/8;R0=R*(1-.07*j-.25*t0**3);s=8
        zc=z0-h*(j+.5);[ (wl if j%2 else sl).box((cx+np.cos(q)*R0*.52,cy+np.sin(q)*R0*.52,zc),(R0*.86,R0*.30,h*.96),q+np.pi/2) for q in np.arange(s)*np.pi/4 ];cyl((cx,cy,zc+h*.44),R0*.98,R0*.98,.5,PL,16);ring((cx,cy,zc+h*.5),R0,.25,.3,BR,.2,n=24)
        for q in np.arange(16)*np.pi/8:
            if rng.random()<.72:(w1 if rng.random()<.6 else w2).box((cx+np.cos(q)*R0*.69,cy+np.sin(q)*R0*.69,zc+h*.05),(.9,.14,1.9),q+np.pi/2);wn+=1
    cyl((cx,cy,z1-7),.3,R*.55,7,PL,12);emb.box((cx,cy,z1-8),(1.,1.,2.2));lamp((cx,cy-3,z1-9),4000,s=1)
    for q in(-.6,.6):
        x=cx+q*R;col.box((x,cy,(z0+2+prof(z0)*0)/1+4),(.35,.35,12))
# bridges between the towers, and the lifts on their chains
def span(p,q,sag=3,w=2.2):
    p,q=A3(*p),A3(*q);n=26;L=np.linalg.norm(q-p);an=np.arctan2((q-p)[1],(q-p)[0])
    for i in range(n):
        t=(i+.5)/n;c=p+(q-p)*t-A3(0,0,sag*np.sin(np.pi*t));sl.box(c,(L/n+.1,w,.25),an);col.box(c+A3(0,0,1),(L/n+.1,.08,.08),an)
        if i%5==2:emb.box(c+A3(0,-w/2,1.1),(.3,.3,.4))
T=lambda a,z0,z:(np.cos(a)*(rad(np.array(a),z0)+5),np.sin(a)*(rad(np.array(a),z0)+5),z)
span(T(-2.62,-15,-44),T(-2.16,-15,-48));span(T(-2.16,-15,-60),T(-1.36,-15,-58),6);span(T(-1.36,-15,-46),T(-.60,-15,-50),7);span(T(-1.72,-23,-40),T(-1.36,-15,-38))
for a,z in((-1.95,-28),(-1.16,-44),(-.80,-20),(-2.40,-56)):
    r=rad(np.array(a),-15)+15;x,y=np.cos(a)*r,np.sin(a)*r
    for q in(-1.6,1.6):col.box((x+q,y,(z+2)/2),(.16,.16,-z+2))
    sl.box((x,y,z-2),(5,5,.5));sl.box((x,y,z+1.6),(5,5,.3));[col.box((x+i*2.3,y+j*2.3,z-.2),(.2,.2,3.6)) for i in(-1,1) for j in(-1,1)];w1.box((x,y,z+1.3),(1.6,1.6,.3));lamp((x,y,z+.8),900)
    for i in range(9):who('guard_duty_20000',x-1.5+(i%3)*1.5,y-1.5+(i//3)*1.5,0,z-1.7)
# barges and patrol skiffs in the air
def skiff(x,y,z,L,r):
    d=A3(np.cos(r),np.sin(r),0);n_=A3(-np.sin(r),np.cos(r),0);P_=A3(x,y,z);v=[];f=[]           # a hull: pointed at the front, a keel under it, a cabin and two fins
    for i,(t,w,u,k) in enumerate(((-.5,.10,.03,-.03),(-.42,.13,.045,-.07),(-.1,.15,.04,-.10),(.25,.11,.045,-.07),(.42,.05,.055,-.02),(.52,.004,.07,.05))):
        for a,b in((-w,u),(-w*.72,(u+k)/2-.01),(0,k),(w*.72,(u+k)/2-.01),(w,u)):v.append(P_+d*L*t+n_*L*a+A3(0,0,L*b))
        if i:q=5*i;f+=[(q-5+j_,q-4+j_,q+1+j_,q+j_) for j_ in range(4)]+[(q-5,q,q+4,q-1)]
    f.append((0,1,2,3,4));mk('E_hull',v,f,[PL]);wl.box(P_-d*L*.20+A3(0,0,L*.075),(L*.26,L*.17,L*.08),r);w1.box(P_-d*L*.065+A3(0,0,L*.08),(L*.012,L*.13,L*.035),r);[w1.box(P_-d*L*(.15+.07*q)+n_*L*.087*e+A3(0,0,L*.08),(L*.03,L*.012,L*.03),r) for q in range(3) for e in(-1,1)]
    [sl.box(P_-d*L*.44+n_*L*.15*e+A3(0,0,L*.08),(L*.14,L*.015,L*.12),r) for e in(-1,1)];[brs.box(P_+n_*L*.143*e+A3(0,0,L*.043)-d*L*.1,(L*.55,L*.012,L*.014),r) for e in(-1,1)];emb.box(P_+d*L*.50+A3(0,0,L*.06),(L*.03,L*.03,L*.03),r);emb.box(P_-d*L*.505,(L*.015,L*.15,L*.02),r)
for s in((-78,-176,-32,20,.35),(30,-196,-58,34,-.25),(104,-150,-24,17,2.8),(-26,-182,-12,13,.2),(132,-176,-52,18,2.5),(-138,-140,-54,24,.5),(-52,-160,-64,13,2.7)):skiff(*s)
# the world on top: a wall, the Keep's four broken towers, small roofs, and the water going over
tp=Pile(ST2);rf=Pile(RED)
for i in range(150):
    a=i/150*2*np.pi
    if rng.random()<.85:r=rad(a,0)-3;tp.box((np.cos(a)*r,np.sin(a)*r,1.4),(6.6,1.,2.2+rng.random()),a+np.pi/2)
for x,y,h in((-22,-96,34),(2,-90,24),(-26,-72,28),(4,-66,19)):tp.box((x,y,h/2),(9,9,h),.2);sl.box((x,y,h),(10,10,1.2),.2);emb.box((x,y,h+2),(1.4,1.4,2.2))
for i in range(110):
    a=rng.uniform(-2.9,-.2);r=rng.uniform(95,142);x,y=np.cos(a)*r,np.sin(a)*r
    if abs(x+10)<30 and y>-110 and y<-55:continue
    h=rng.uniform(9,19);tp.box((x,y,h/2),(rng.uniform(6,11),rng.uniform(6,10),h),rng.uniform(0,1));(w1 if i%3 else w2).box((x,y-5.2,h*.6),(1.2,.3,1.4))
wat=pmat('E_water','#c9d6dc',.12,'#a9bcc8',.5,.2)
for a,w in((-2.36,4.5),(-1.12,6.5),(-.36,5)):
    r=rad(np.array(a),0)+1.;t=a+np.pi/2
    for st in range(7):                                                       # seven strands, each falls a little differently
        p=Pile(wat);o_=(st-3)*w/6.5;dr=rng.uniform(1.5,3.2);ph=rng.uniform(0,6);last=None;end=rng.uniform(70,150)
        for j in range(46):
            z=-j*3.2;u=o_*(1+.006*j)+.25*np.sin(j*.5+ph);rr=r+dr*np.sqrt(j/8)+st%2*.5;ww=w*.085*(1+.02*j)*(1 if -z<end else max(0,1-(-z-end)/30));L_=[(np.cos(a)*rr+np.cos(t)*(u+e*ww),np.sin(a)*rr+np.sin(t)*(u+e*ww),z) for e in(-1,1)]
            if last:p.quad(last[0],last[1],L_[1],L_[0])
            last=L_
        p.done(0,True)
for q,b in((sl,.05),(wl,.05),(brs,0),(w1,0),(w2,0),(emb,.05),(col,0),(tp,.1),(rf,0)):q.done(b)
print('WINDOWS',wn)
sky_light((.55,.62,-.30),(1.,.60,.38),3.6,(.30,.36,.52),.62)
shoot(out,(-46,-372,-44),(-8,0,-30),34,(2400,1350),float(sys.argv[2]),int(sys.argv[3]))
