# EVERYDAY CLOTHES OF THE ISLAND: familiar shapes, made by people who live beside vanta.
# Crossed fronts instead of zips, sashes instead of belts, a family word sewn in the hem, a ring clasp that never closes, one written spell in a small lit cell.
def words(tone):return {'pale':lambda:rmat('wordPale',(.42,.36,.27),.7,.3),'dark':lambda:rmat('wordDark',(.020,.019,.026),.6,.3),'red':lambda:rmat('wordRed',(.30,.014,.022),.6,.3)}[tone]()
def crossfront(m,over=1,word=None,trim=None,low=1.02,o=.011,top=1.546):
    """two panels laid one over the other, and a back. over=1: her left side lies on top"""
    e=lambda t:over*(.34-1.12*t**.85);e2=lambda t:-over*(.34-1.12*t**.85);RV=Vert(tree(*[pc[k] for k in('top','inner','skin') if k in pc]),J['Neck'][0]*.5,.005,Zm(.90),Zm(1.565),sm=(2.2,.8),mx=(5,1));F=lambda a,z,q=0:RV(a,Zm(z),q)
    UT=tree(*[pc[k] for k in('top','inner','skin') if k in pc],*[q for q in O if q.type=='MESH' and q.name.split('.')[0]=='gait'])
    def panel(n,a0,a1,off,clear=False):
        nu,nv=61,34;g=np.zeros((nu,nv,3))
        for i in range(nu):
            for k in range(nv):t=(k/(nv-1))**1.3;z=top+(low-top)*t;u=i/(nu-1);g[i,k]=F(a0(t)+(a1(t)-a0(t))*u,z,off)[0]
        if clear:                                                          # the back: where the shirt underneath bulges through at the neck, lie over it
            for i in range(nu):
                for k in range(nv):
                    p=g[i,k]
                    if p[2]<Zm(1.36) or p[1]<J['Neck'][1]:continue
                    h=UT.ray_cast(Vector((p[0],p[1]+.12,p[2])),Vector((0,-1,0)),.20)
                    if h[0]:g[i,k,1]=max(p[1],min(h[0][1]+.007,p[1]+.034))
            g=gaussian_filter(g,(2,2,0),mode='nearest')
        q=mk(n,g.reshape(-1,3),[(i*nv+k,i*nv+k+1,(i+1)*nv+k+1,(i+1)*nv+k) for i in range(nu-1) for k in range(nv-1)],[m])
        if np.mean([np.dot(p.normal[:2],p.center[:2])>0 for p in q.data.polygons])<.5:q.data.flip_normals()
        apply(q,'SOLIDIFY',thickness=.005,offset=-1);return g
    panel('frt',e2,lambda t:-over*1.62,o);panel('frt',lambda t:over*1.50,lambda t:over*(P2-1.55),o+.001,True);g=panel('frt',e,lambda t:over*1.62,o+.006)
    ed=g[0];tk=lambda k:(k/33)**1.3;n_=np.array([F(e(tk(k)),top+(low-top)*tk(k))[1] for k in range(34)]);ribbon('edg',ed+n_*.001,n_,.034,.004,trim or m)
    ed2=np.array([F(e2(tk(k)),top+(low-top)*tk(k),o)[0] for k in range(16)]);ribbon('edg',ed2+n_[:16]*.0005,np.array([F(e2(k/33),1.3)[1] for k in range(16)]),.034,.004,trim or m)
    if word:
        T=np.gradient(ed,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];S_=np.cross(T,n_);S_/=np.linalg.norm(S_,axis=1)[:,None];ip=lambda A,s:np.array([np.interp(s*33,range(34),A[:,c]) for c in range(3)]);band('rnV',lambda s,h:ip(ed,s)+ip(n_,s)*.0078+ip(S_,s)*(h-.5)*.028,.5,.028,word,120)
    return F
def ringclasp(p,n,r=.026,m=None):
    """the island's sign: a ring that doesn't close, with a stem through it"""
    p=np.array(p,float);n=np.array(n,float);n/=np.linalg.norm(n);x=np.cross([0,0,1.],n);x/=np.linalg.norm(x);y=np.cross(n,x);m=m or polish;c=p+n*.006;tube('rcl',[c+(x*np.cos(a)+y*np.sin(a))*r for a in np.linspace(-np.pi/2+.42,1.5*np.pi-.42,36)],r*.15,m);rod('rcs',c-y*r*1.55,c+y*r*.25,r*.11,m)
def cell(p,ax,n,L=.052,r=.011,on=True):
    """one written spell, in glass: the only thing on them that glows, and it glows vanta blue"""
    p,ax,n=[np.array(q,float) for q in(p,ax,n)];ax/=np.linalg.norm(ax);c=p+n*r*1.1;g=bpy.data.materials.get('cellTeal') or mat('cellTeal',(.05,.30,.32),.4,emit=(.12,.95,.95));g.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=2.4
    for a,b,R_,mm in((0,.16,1.15,polish),(.16,.84,.86,g if on else steel),(.84,1,1.15,polish)):lathe('cel',c-ax*L*(.5-a),c-ax*L*(.5-b),[(0,r*R_),(1,r*R_)],mm,18)
    [tube('celW',[c-ax*L*(.34-.68*t)+(np.cross(ax,n)*np.cos(q+t*5)+n*np.sin(q+t*5))*r*.95 for t in np.linspace(0,1,16)],.0010,iron) for q in(0,np.pi)]
def cable(a0,a1,z0,z1,m=None):P=[front((np.sin(a0+(a1-a0)*t))*.12,z0+(z1-z0)*t) for t in np.linspace(0,1,26)];tube('cabl',gaussian_filter(np.array([p+n*.006 for p,n in P]),(2,0),mode='nearest'),.0026,m or lea)
def slate(sd,m=None):
    """a writer's slate on the forearm: a little plate with two lit lines of code"""
    p0,d0=AR[sd](1.25,1.36,.012);p1,_=AR[sd](1.25,1.70,.012);tbox('sla',p0,p1,.044,.038,.008,.007,m or iron,up=d0,bev=.003);x=np.cross((p1-p0)/np.linalg.norm(p1-p0),d0);g=bpy.data.materials.get('cellTeal') or mat('cellTeal',(.05,.30,.32),.4,emit=(.12,.95,.95));g.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=2.4
    for k,(a,b) in enumerate(((.18,.80),(.18,.55),(.30,.70))):tbox('slg',p0+(p1-p0)*a+d0*.0048+x*(k-1)*.010,p0+(p1-p0)*b+d0*.0048+x*(k-1)*.010,.0028,.0028,.0015,.0015,g,up=d0,bev=.0003)
    [ribbon('sls',[AR[sd](q,t,.016 if abs(q-1.25)<.5 else .004)[0] for q in np.linspace(0,P2,46)],[AR[sd](q,t)[1] for q in np.linspace(0,P2,46)],.012,.002,lea) for t in(1.42,1.64)]
def cuffword(m,w,sd,t0=1.62,t1=1.88):cuff(m,sd,t0,t1,.007,False,trim=rope,flare=.008);A=AR[sd];band('rnF',lambda s,h:A(P2*s-1.0,t1-.03-(t1-t0-.06)*h,.0185)[0],.36,.034,w,140)
def shins(m,s,t0=1.30,t1=1.84,n=6):legwraps(m,s,t0,t1,n,.004)
def tails_(m,hem,gap,word=None,wid=.6,lining=None,zw=1.036,h=.045,**k):
    G=skirt(m,hem,gap,wid,zw,None,False,lining or m,.4,**k)
    if word:s=sheet(G,.0024);Lh=np.linalg.norm(np.diff(G[:,80],axis=0),axis=1).sum();hh=h/(Zm(zw)-Zm(hem));band('rnH',lambda u,w:s(.012+.976*u,.955-hh*w),Lh,h,word,320)
    return G
