exec(open('/home/claude/w/ex_kit.py').read())
lea=smat('bagLea',(.075,.034,.018),.62,0,.5,70);lead=smat('bagDk',(.036,.018,.011),.6,0,.4,80);brs=smat('bagBr',(.34,.20,.07),.4,.8);st=smat('crThread',(.19,.008,.014),.9);pap=smat('paper',(.50,.38,.23),.95,0,.3,30);tw=smat('twine',(.36,.28,.18),.95)
H_=tree(*[O[k] for k in('hoodie','pants','tee') if k in O]);A=np.array((WM('Spine2')@RM('Spine2').inverted()@Vector((-.105,.0,1.56)))[:]);B=np.array((WM('Pelvis')@RM('Pelvis').inverted()@Vector((.215,-.02,.94)))[:])
m_=(A+B)/2;ax=(A-B);R0=np.linalg.norm(ax)/2;ax/=np.linalg.norm(ax);fw=np.array([0,-1.,0]);fw-=(fw@ax)*ax;fw/=np.linalg.norm(fw);P=[];Nn=[]
for t in np.linspace(0,2*np.pi,161):
    d=ax*np.cos(t)+fw*np.sin(t);q=H_.ray_cast(Vector(m_+d*.9),Vector(-d),.9);P.append(.9-q[3] if q[0] and q[3]<.88 else np.nan);Nn.append(d)
P=np.array(P);ok=~np.isnan(P);P=np.interp(np.arange(161),np.where(ok)[0],P[ok]);P[:]=gaussian_filter(np.minimum(P,R0*1.12),2.2,mode='wrap');D_=np.array(Nn);rib('strapB',m_+D_*(P+.005)[:,None],D_,.046,.005,lead);rib('strapS',m_+D_*(P+.0095)[:,None],D_,.036,.0012,lea)
k=14;p=m_+D_[k]*(P[k]+.011)
# the bag: worn leather, one flap, a brass stud, and a parcel that won't quite fit
px=max(v[0] for v in V(O['pants']) if .78<v[2]<.92);B4=Matrix.Translation((px+.058,.075,.800))@Matrix.Rotation(np.radians(82),4,'Z')@Matrix.Rotation(np.radians(4),4,'X')
cube('bag',B4,(.300,.095,.235),lea,.022);cube('flap',B4@Matrix.Translation((0,-.046,.030)),(.306,.018,.180),lead,.008);cube('flapT',B4@Matrix.Translation((0,0,.115)),(.306,.104,.020),lead,.009)
tub('stud',[(B4@Vector((0,-.052,-.030)))[:],(B4@Vector((0,-.062,-.030)))[:]],.010,brs)
tub('stch',[(B4@Vector(q))[:] for q in((-.140,-.0565,.10),(-.140,-.0565,-.048),(.140,-.0565,-.048),(.140,-.0565,.10))],.0014,tw)
PP=B4@Matrix.Translation((.045,.012,.150))@Matrix.Rotation(np.radians(9),4,'Y');cube('parcel',PP,(.135,.062,.105),pap,.004)
for q,s_ in(((0,-.033,0),(.006,.002,.108)),((0,0,.054),(.006,.066,.003)),((0,-.033,.012),(.138,.002,.005))):cube('tw',PP@Matrix.Translation(q),s_,tw,.0008)
# a tear in the sleeve, sewn by somebody in a hurry, in the same crimson as the Warden's cuff

# an old post cloth round his neck, indigo gone pale: knotted at the back, a loose point on the chest
ind=smat('indigo',(.040,.058,.112),.95,0,.35,55);R2=lambda p:np.array((WM('Spine2')@RM('Spine2').inverted()@Vector(p))[:]);nu,nv=140,46;vs=[]
for i in range(nu):
    a=2*np.pi*i/nu;f=np.cos(a);s_=np.sin(a)
    for k in range(nv):
        t=k/(nv-1);dr=max(f,0)**3
        r=.082+.090*t+.030*np.sin(np.pi*t)**.8+.012*abs(s_)*t+.010*dr*t;z=1.612-.125*t**1.15-.085*dr*t**1.4+.018*np.sin(np.pi*min(1,t*1.6));r+=.0125*np.sin(t*17+2.6*np.sin(a+.4)+.9*np.sin(3*a+1))*np.sin(np.pi*t)**.5+.0055*np.sin(a*8+t*9+1.5*np.sin(2*a))*t
        vs.append(R2((s_*r,.014-f*r*.92,z)))
fc=[(i*nv+k,((i+1)%nu)*nv+k,((i+1)%nu)*nv+k+1,i*nv+k+1) for i in range(nu) for k in range(nv-1)];o=mesh('neckc',vs,fc,ind)
v=V(o).reshape(nu,nv,3);HT=tree(O['hoodie'])
for i in range(nu):
    for k in range(nv):
        q=HT.find_nearest(Vector(v[i,k]));d=(Vector(v[i,k])-q[0]).dot(q[1])
        if d<.006+.016*(.5+.5*np.sin(k/45*17+2.6*np.sin(2*np.pi*i/nu+.4))) and k>10 and (Vector(v[i,k])-q[0]).length<.06:v[i,k]=np.array(q[0])+np.array(q[1])*(.006+.016*(.5+.5*np.sin(k/45*17+2.6*np.sin(2*np.pi*i/nu+.4))))
v=gaussian_filter(v,(1,.8,0),mode=('wrap','nearest','nearest'));setV(o,v.reshape(-1,3));b=o.modifiers.new('s','SOLIDIFY');b.thickness=.005;b=o.modifiers.new('u','SUBSURF');b.levels=b.render_levels=1
