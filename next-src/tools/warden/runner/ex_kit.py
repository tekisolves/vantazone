def smat(name,rgb,rough=.6,metal=0.,bump=0,sc=60):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=bsdf(m);b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Specular IOR Level'].default_value=.35
    if bump:N=m.node_tree;n=N.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=sc;n.inputs['Detail'].default_value=6;u=N.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.003;N.links.new(n.outputs[0],u.inputs['Height']);N.links.new(u.outputs[0],b.inputs['Normal'])
    return m
def mesh(name,vs,fc,m):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(map(float,p)) for p in vs],[],fc);o=bpy.data.objects.new(name,me);S.collection.objects.link(o);me.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    return o
def rib(name,P,Nn,w,t,m):
    P=np.array(P);Nn=np.array(Nn);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];A=np.cross(T,Nn);A/=np.linalg.norm(A,axis=1)[:,None];w=np.broadcast_to(w,len(P));pr=[(-.5,0),(-.47,1),(.47,1),(.5,0),(.47,-.2),(-.47,-.2)];vs=[P[i]+A[i]*a*w[i]+Nn[i]*b*t for i in range(len(P)) for a,b in pr];k=6
    return mesh(name,vs,[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(P)-1) for j in range(k)],m)
def tub(name,P,r,m,cyc=False):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=1;cu.bevel_resolution=4;cu.use_fill_caps=True;sp=cu.splines.new('POLY');sp.points.add(len(P)-1);sp.use_cyclic_u=cyc;r=np.broadcast_to(r,len(P))
    for q,p,x in zip(sp.points,P,r):q.co=(*map(float,p),1);q.radius=float(x)
    o=bpy.data.objects.new(name,cu);S.collection.objects.link(o);cu.materials.append(m);return o
def cube(name,M4,s,m,bev=.006):
    bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.name=name;o.scale=s;bpy.ops.object.transform_apply(scale=True);b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=4;bpy.ops.object.modifier_apply(modifier='b');o.data.transform(M4);o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def pen(Mx,mk=''):
    """THE LAST WORD: one of twelve. A black steel nib as long as a forearm, on a short wrapped grip. x = the way it points"""
    blk=smat('penSteel'+mk,(.030,.031,.037),.30,.85,.12,140);edge=smat('penEdge'+mk,(.20,.205,.22),.28,.9);wrp=smat('penWrap'+mk,(.115,.0045,.009),.9,0,.5,160);brs=smat('penBrass'+mk,(.33,.19,.06),.35,.8)
    X=lambda p:np.array((Mx@Vector(p))[:])
    U=np.linspace(0,1,70);half=lambda u:.0165*np.clip(u/.10,0,1)**.6*(1-ss(.18,1.,u)**1.0*.985)+.0115*(1-ss(0,.10,u))   # the nib: shoulders, then one long taper
    vs=[];NA=26
    for u in U:
        for j in range(NA):
            a=np.pi*(j/(NA-1)-.5)*1.05;w=half(u);vs.append(X((.012+.285*u,np.sin(a)*w,(np.cos(a)-.25)*w*.62+.002*u)))
    o=mesh('nib',vs,[(i*NA+j,i*NA+j+1,(i+1)*NA+j+1,(i+1)*NA+j) for i in range(69) for j in range(NA-1)],blk);b=o.modifiers.new('s','SOLIDIFY');b.thickness=.0022
    zt=lambda u:half(u)*.75*.62+.002*u
    tub('slit',[X((.012+.285*u,0,zt(u)+.0004)) for u in np.linspace(.34,.985,40)],.0006,smat('penInk'+mk,(.003,.003,.004),.9));c_=.012+.285*.32
    tub('hole',[X((c_+.0042*np.cos(a),.0042*np.sin(a),zt(.32)+.0004-.0006*np.sin(a)**2)) for a in np.linspace(0,2*np.pi,24)[:-1]],.0011,edge,True);tub('holeD',[X((c_,0,zt(.32)-.0012)),X((c_,0,zt(.32)+.0005))],.0038,M['penInk'+mk])
    for s_ in(1,-1):tub('ed%d'%s_,[X((.012+.285*u,s_*half(u)*.99,-.10*half(u))) for u in np.linspace(.16,.99,50)],np.linspace(.0003,.0004,50),edge)
    tub('grip',[X((x,0,0)) for x in np.linspace(.016,-.128,30)],[.0105+.0012*np.sin(i*.35) for i in range(30)],blk);tub('bnd',[X((-.012-.090*t,.0118*np.cos(t*2*np.pi*11),.0118*np.sin(t*2*np.pi*11))) for t in np.linspace(0,1,330)],.0021,wrp)
    for x in(.012,-.006,-.110):tub('ring',[X((x,.0125*np.cos(a),.0125*np.sin(a))) for a in np.linspace(0,2*np.pi,30)[:-1]],.0022,brs,True)
    tub('cap',[X((-.126,0,0)),X((-.140,0,0))],[.0125,.0085],brs)
