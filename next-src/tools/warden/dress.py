from kit import *
import cv2,re
from PIL import Image
from scipy.ndimage import gaussian_filter,maximum_filter
from scipy.spatial import cKDTree
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath='/home/claude/w/a.blend');S=bpy.context.scene;O=bpy.data.objects;rng=np.random.default_rng(7)
J=np.load('J.npy',allow_pickle=True).item()
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def act(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
def apply(o,t,**k):
    act(o);m=o.modifiers.new('m',t)
    for a,b in k.items():setattr(m,a,b)
    bpy.ops.object.modifier_apply(modifier='m')
def mk(name,vs,fc,mats,uv=None):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(map(float,v)) for v in vs],[],fc);o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    for x in mats:me.materials.append(x)
    for p in me.polygons:p.use_smooth=True
    if uv is not None:
        l=me.uv_layers.new(name='uv')
        for q in me.loops:l.data[q.index].uv=uv[q.vertex_index]
    return o
def tree(*os_):
    vs=[];fs=[]
    for o in os_:
        k=len(vs);vs+=[tuple(v.co) for v in o.data.vertices];fs+=[tuple(k+i for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(vs,fs)
# ---------------- materials
def mat(name,col,rough=.85,spec=.3,sheen=0,sheenT=(1,1,1,1),noise=0,nsc=60,bump=0,nrm=None,metal=0,emit=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec;b.inputs['Metallic'].default_value=metal
    if sheen:b.inputs['Sheen Weight'].default_value=sheen;b.inputs['Sheen Tint'].default_value=sheenT;b.inputs['Sheen Roughness'].default_value=.45
    if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=4
    if noise:
        g=N.nodes.new('ShaderNodeNewGeometry');t=N.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=nsc;t.inputs['Detail'].default_value=6;N.links.new(g.outputs['Position'],t.inputs['Vector'])
        r=N.nodes.new('ShaderNodeMapRange');r.inputs['From Min'].default_value=.3;r.inputs['From Max'].default_value=.7;r.inputs['To Min'].default_value=1-noise;r.inputs['To Max'].default_value=1+noise;N.links.new(t.outputs[0],r.inputs[0])
        x=N.nodes.new('ShaderNodeVectorMath');x.operation='SCALE';x.inputs[0].default_value=col;N.links.new(r.outputs[0],x.inputs['Scale']);N.links.new(x.outputs[0],b.inputs['Base Color'])
        if bump:
            u=N.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.003;N.links.new(t.outputs[0],u.inputs['Height']);N.links.new(u.outputs[0],b.inputs['Normal'])
    if nrm:
        t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(TEX[nrm+'.tga']);t.image.colorspace_settings.name='Non-Color';q=N.nodes.new('ShaderNodeNormalMap');q.inputs['Strength'].default_value=1.3;N.links.new(t.outputs[0],q.inputs['Color'])
        if bump:N.links.new(q.outputs[0],u.inputs['Normal'])
        else:N.links.new(q.outputs[0],b.inputs['Normal'])
    return m
relink()
_c=np.array(Image.open(TEX['m136_body_color.tga']).convert('RGB')).astype('f4');_n=np.array(Image.open(TEX['m136_body_normal.tga']).convert('RGB'))
_m=((_c[...,0]>_c[...,2]*1.5)&(_c[...,0]>_c[...,1]*1.45)&(_c[...,0]>70)).astype('u1');_m=cv2.morphologyEx(_m,cv2.MORPH_OPEN,np.ones((5,5)));_q,_l,_st,_=cv2.connectedComponentsWithStats(cv2.dilate(_m,np.ones((25,25))));print('BADGE',_c.shape,[list(map(int,x)) for x in _st[1:]])
_h=np.zeros_like(_m)
for x in _st[1:]:
    if x[4]>_c.shape[0]**2*.0015:
        c_=(int(x[0]+x[2]/2),int(x[1]+x[3]/2));cv2.ellipse(_h,c_,(int(x[2]*.56),int(x[3]*.56)),0,0,360,255,-1)
_b=cv2.GaussianBlur(_n,(0,0),_c.shape[0]/45);_w=cv2.GaussianBlur(_h.astype('f4')/255,(0,0),5)[...,None];Image.fromarray((_n*(1-_w)+_b*_w).astype('u1')).save('/home/claude/w/nrm.png');TEX['m136_body_normal.tga']='/home/claude/w/nrm.png'
WOOL=(.0135,.0140,.0175);CRIM=(.205,.0085,.0165)
wool=mat('wool',WOOL,.92,.15,.16,(.62,.70,.9,1),.35,45,.25);woolN=mat('woolN',WOOL,.92,.15,.16,(.62,.70,.9,1),.35,45,.15,'m136_body_normal')
leaN=mat('leaN',(.0125,.0115,.0120),.42,.5,0,(1,)*4,.4,90,.15,'m136_body_normal');lea=mat('lea',(.0135,.0115,.0115),.42,.5,0,(1,)*4,.4,90,.3)
lin=mat('lin',CRIM,.6,.35,.3,(1,.3,.3,1),.25,30);iron=mat('iron',(.115,.118,.130),.40,.5,0,(1,)*4,.35,120,.3,None,.85);trou=mat('trou',(.0100,.0102,.0125),.9,.15,.2,(.6,.7,.9,1),.3,60,.2,'m136_body_normal')
thread=mat('thread',(.36,.010,.020),.7,.3,.2);bone=mat('bone',(.42,.36,.28),.8)
# ---------------- split the body into pieces
c=O['coat'];bm=bmesh.new();bm.from_mesh(c.data);bm.faces.ensure_lookup_table();I=islands(bm,0);bm.free()
def piece(name,ids,m):
    o=c.copy();o.data=c.data.copy();o.name=name;S.collection.objects.link(o);bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table();k=set(f for i in ids for f in I[i]);bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index not in k],context='FACES');bm.to_mesh(o.data);bm.free()
    o.data.materials.clear();o.data.materials.append(m)
    o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons));return o
tor=piece('torso',[0],woolN);slv=piece('sleeves',[1,4],woolN);glv=piece('gloves',[2,5],leaN);col=piece('collarO',[7],woolN);coli=piece('collarI',[8],lin);leg=piece('legs',[9,10],trou);sho=piece('shoes',[11,12,13,14],leaN)
bpy.data.objects.remove(c)
# broad, straight: a wall of a man
sx=lambda x,z:1+.06*ss(1.15,1.38,z)
for o in(tor,slv,glv,col,coli):
    v=V(o)
    if o is tor:
        w=np.exp(-((v[:,2]-1.045)/.085)**2);v[:,0]*=1-.055*w;v[:,1]=(v[:,1]+.003)*(1-.12*w)-.003     # the belt pulls him in
    if o in(slv,glv):v[:,0]+=np.sign(v[:,0])*.012
    if o is tor:v[:,0]+=np.sign(v[:,0])*.0135*ss(.10,.19,abs(v[:,0]))
    if o in(tor,slv):v[:,0]*=1+.03*ss(1.2,1.42,v[:,2])
    if o in(col,coli):
        lo=ss(1.545,1.490,v[:,2])*ss(-.05,.03,v[:,1]);v[:,2]-=.034*lo;v[:,1]+=.012*lo;v[:,0]*=1+.08*lo;k=ss(1.50,1.59,v[:,2]);v[:,2]+=.018*k;v[:,0]*=1+.10*k;v[:,1]=(v[:,1]-.0)*(1+.07*k)
    setV(o,v)
# strength: chest, shoulders, neck and arms. The waist stays where it was
def arm(o,up,fo):
    v=V(o)
    for sd,S_ in((1,'L'),(-1,'R')):
        A_=[J[S_+' UpperArm'],J[S_+' Forearm'],J[S_+' Hand']];A_=[a+np.array([sd*.048,0,0]) for a in A_];m=v[:,0]*sd>.02;p=v[m]
        d1=A_[1]-A_[0];d2=A_[2]-A_[1];t1=np.clip((p-A_[0])@d1/(d1@d1),0,1);t2=np.clip((p-A_[1])@d2/(d2@d2),0,1);c1=A_[0]+t1[:,None]*d1;c2=A_[1]+t2[:,None]*d2
        use=np.linalg.norm(p-c2,axis=1)<np.linalg.norm(p-c1,axis=1);cc=np.where(use[:,None],c2,c1);tt=np.where(use,1+t2,t1)
        k=1+up*ss(.02,.35,tt)*ss(1.10,.75,tt)+fo*ss(.8,1.15,tt)*ss(2.05,1.7,tt);v[m]=cc+(p-cc)*k[:,None]
    setV(o,v)
for o in(tor,slv,glv,col,coli):
    v=V(o);ax=abs(v[:,0]);sg=np.sign(v[:,0]);z=v[:,2]
    if o in(slv,glv):v[:,0]+=sg*.036
    if o is tor:
        ch=ss(1.08,1.27,z);v[:,0]+=sg*.036*ss(.03,.19,ax)*ch;pec=np.exp(-((z-1.335)/.085)**2);v[:,1]=(v[:,1]-.01)*(1+.085*ch*ss(1.50,1.42,z)+.06*pec*(v[:,1]<0))+.01
        v[:,2]+=.014*np.exp(-((ax-.115)/.05)**2)*ss(1.40,1.47,z)
    if o in(col,coli):v[:,0]*=1.05;v[:,1]*=1.04
    setV(o,v)
arm(slv,.24,.14)
hd=O['head'];v=V(hd);k=ss(1.615,1.56,v[:,2]);v[:,0]*=1+.13*k;v[:,1]=(v[:,1]+.01)*(1+.09*k)-.01;setV(hd,v)
for o in(tor,slv,glv,col,coli,leg,sho):apply(o,'SUBSURF',levels=1)
apply(col,'SOLIDIFY',thickness=.004)
# boots: the trouser end drawn in to a leather shaft
for o in(leg,):
    v=V(o);sd=np.sign(v[:,0]);c0=np.stack([np.where(sd>0,.112,-.165),np.where(sd>0,.012,-.03)],1);k=ss(.40,.33,v[:,2]);d=v[:,:2]-c0;r=np.linalg.norm(d,axis=1)+1e-6;lim=.058+.014*ss(.16,.34,v[:,2]);v[:,:2]=c0+d*(1-k+k*np.minimum(1,lim/r))[:,None];setV(o,v)
    o.data.materials.append(leaN)
    for p in o.data.polygons:p.material_index=1 if p.center.z<.385 else 0
# ---------------- the skirt of the coat: cut wide, pinned under the belt, dropped as real cloth
bm=bmesh.new();bm.from_mesh(tor.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<1.005],context='VERTS');bm.to_mesh(tor.data);bm.free()
# ---------------- the iron leg and the oath in black thread (the plate and rune kits live in armour.py and runes.py)
ME_=open('dress.py').read();ia_=ME_.rindex('def rib'+'bon(');exec(ME_[ia_:ME_.index('an=np.lin'+'space',ia_)]);ia_=ME_.rindex('def bo'+'x(');exec(ME_[ia_:ME_.index('aB=.1'+'6',ia_)]);iron0=iron
ARM=open('armour.py').read();exec(ARM[ARM.index("from scipy.ndimage import map_coordinates"):ARM.index("exec(open('runes.py')")]);exec(open('runes.py').read());exec(ARM[ARM.index("class Surf:"):ARM.index("# ---------------- trousers cut off")])
bm=bmesh.new();bm.from_mesh(leg.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>0 and v.co.z<.655],context='VERTS');bm.to_mesh(leg.data);bm.free()
bm=bmesh.new();bm.from_mesh(sho.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>0],context='VERTS');bm.to_mesh(sho.data);bm.free()
tL=tree(leg);hi=mid=lo;LEG_=ARM[ARM.index("KL,AL,TL=J['L Calf']"):ARM.index("# folded: the stock")] if False else ARM[ARM.index("KL,AL,TL=J['L Calf']"):ARM.index("# ---------------- the nine locks")]
exec(LEG_.replace('(1,.016)],hi)','(1,.016)],steel)'));iron=iron0;slv.data.materials[0]=woolN
bt=tree(tor);ZW=1.040
def ring(a,z,b=bt,off=0):
    d=np.array([np.sin(a),-np.cos(a),0]);h=b.ray_cast(Vector(np.array([0,.0,z])+d*.8),Vector(-d));return (.8-h[3] if h[0] else .16)+off
px_=lathe('px',J['L Thigh']+A3(.02,0,-.12),J['L Foot']+A3(.022,.008,.02),[(0,.100),(.5,.104),(.75,.090),(1,.075)],steel);lt=tree(leg,px_);bpy.data.objects.remove(px_)
A0=.16;NU,NV=520,150;LAP=.60;HEM=.255
sA=np.linspace(0,1,NU);AA=A0+sA*(2*np.pi+LAP);RR=gaussian_filter(np.array([ring(a,ZW) for a in AA]),6)
# heavy wool falls in a few big folds: each starts somewhere below the belt and widens
F_=[(1.05,.20,.030,.05),(1.62,.26,.034,.22),(2.25,.22,.040,.02),(2.78,.20,.046,.0),(3.32,.20,.046,.0),(3.85,.22,.040,.04),(4.45,.25,.034,.20),(5.02,.20,.028,.08),(5.50,.17,.034,.04),(5.98,.13,.026,.10)]
vs=[];uv=[]
for i,a in enumerate(AA):
    u=sA[i]*(2*np.pi+LAP)                                   # how far from the closing edge, in turns of the body
    for k in range(NV):
        t=k/(NV-1);z=ZW-t*(ZW-HEM)
        fo=sum(1.25*h*ss(t0,1.,t)*(np.exp(-((a+.10*np.sin(3*t+c)-c)/w)**2)*1.5-.12) for c,w,h,t0 in F_)
        fo+=.0045*np.sin(a*13+5*t+np.sin(a*3)*2)*ss(.03,.5,t)+.0022*np.sin(a*29-9*t)*ss(.0,.12,t)*ss(.6,.1,t)
        op=np.exp(-(u/.62)**1.6);aa=a+op*(.95*t**1.5);r=RR[i]+.004+.030*ss(0,.16,t)+.045*t**1.15+fo*(1-.6*op)+op*(.135*t**2.0)*np.exp(-u/.5)
        lap=ss(2*np.pi-.05,2*np.pi+.25,u);r-=lap*(.010*(1-t)+.040*t)+.012*lap
        x=r*np.sin(aa);y=-r*np.cos(aa)*(1+.12*t)
        if k%6==0 or True:
            d=np.array([np.sin(aa),-np.cos(aa),0])
        x+=.045*t**2+.010*np.sin(4*t+a)*t;y+=.035*t**2                 # a slow wind from his right
        zz=z+op*.060*t**2+.012*t*np.sin(a*2+1)
        vs.append([x,y,zz]);uv.append((i/NU,t))
vs=np.array(vs);G=vs.reshape(NU,NV,3)
LR=np.zeros((NU,NV))
for i in range(0,NU,4):                                     # never inside a leg: measure how far out his legs reach in every direction and keep outside it
    for k in range(20,NV,3):
        p=G[i,k];d=np.array([p[0],p[1],0]);R_=np.linalg.norm(d);d/=R_;h=lt.ray_cast(Vector(np.array([0,0,p[2]])+d*.8),Vector(-d));LR[i:i+4,k:k+3]=(.8-h[3]+.017) if h[0] else 0
LR=gaussian_filter(maximum_filter(LR,size=(25,17)),(9,8));R_=np.linalg.norm(G[...,:2],axis=2);k_=np.maximum(1,LR/R_);G[...,:2]*=k_[...,None]
print('LR',(k_>1.001).mean(),k_.max(),[ (round(float(AA[i]),2),round(float(k_[i,100]),3)) for i in range(0,NU,40)]);G=gaussian_filter(G,(1.5,1.5,0),mode='nearest');vs=G.reshape(-1,3)
fc=[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)]
sk=mk('skirt',vs,fc,[wool,lin],uv)
if np.mean([np.dot(p.normal[:2],p.center[:2])>0 for p in sk.data.polygons])<.5:sk.data.flip_normals()
apply(sk,'SOLIDIFY',thickness=.0065,offset=-1,material_offset=1,material_offset_rim=0)
# the closing edge and the hem carry a thin line of the crimson, so the lining is a promise before it is seen
E_=G[2,6:-2]
tube_later=E_
gs_=sheet(G,.0030);i1_=int(NU*.93);Lh=np.linalg.norm(np.diff(G[:i1_,int(NV*.9)],axis=0),axis=1).sum();band('rnH',lambda s,h:gs_(.008+.915*s,.965-.120*h),Lh,.092,silk,520,10)
band('rnE',lambda s,h:gs_(.0045+.030*h,.075+.765*s),.60,.062,silk,200)
bs=tree(tor,sk);full=tree(tor,sk,slv,col)
# ---------------- strips laid on the cloth
def ribbon(name,P,N,w,th,m,closed=False):
    P=np.array(P);N=np.array(N);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];N=N-(N*T).sum(1)[:,None]*T;N/=np.linalg.norm(N,axis=1)[:,None];A=np.cross(T,N);pr=[(-.5,-.5),(-.5,.7),(-.42,1),(.42,1),(.5,.7),(.5,-.5)];k=len(pr)
    vs=[P[i]+A[i]*a*w+N[i]*b*th for i in range(len(P)) for a,b in pr];fc=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(P)-1) for j in range(k)]
    o=mk(name,vs,fc,[m]);act(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');return o
an=np.linspace(0,2*np.pi,121);r=gaussian_filter(np.array([max(ring(a,z,bs) for z in(1.02,1.035,1.05)) for a in an[:-1]]),2.5,mode='wrap');r=np.append(r,r[0])+.004
bp=lambda a,o=0,z=1.034:np.array([(np.interp(a%(2*np.pi),an,r)+o)*np.sin(a),-(np.interp(a%(2*np.pi),an,r)+o)*np.cos(a),z])
dr=lambda a:np.array([np.sin(a),-np.cos(a),0])
ribbon('belt',[bp(a) for a in an],[dr(a) for a in an],.056,.005,lea)
for dz in(-.022,.022):ribbon('bst',[bp(a,.0052,1.034+dz) for a in an],[dr(a) for a in an],.0022,.0008,mat('st',(.05,.045,.045)))
def box(name,c,a,s,m,bev=.002):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,0));o=bpy.context.object;o.name=name;o.scale=s;o.rotation_euler=(0,0,a);o.location=tuple(c);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);apply(o,'BEVEL',width=bev,segments=2);o.data.materials.append(m);return o
def tube(name,P,rad,m,n=8,closed=False):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=rad;cu.bevel_resolution=3;sp=cu.splines.new('POLY');sp.points.add(len(P)-1);sp.use_cyclic_u=closed;cu.use_fill_caps=True
    for q,p in zip(sp.points,P):q.co=(*map(float,p),1)
    o=bpy.data.objects.new(name,cu);S.collection.objects.link(o);cu.materials.append(m);return o
aB=.16;b0=bp(aB,.010)
for x,z,w,h in((0,.029,.062,.008),(0,-.029,.062,.008),(-.029,0,.008,.062),(.029,0,.008,.062)):
    t=np.array([np.cos(aB),np.sin(aB),0]);box('bk',b0+t*x+np.array([0,0,z]),aB,(w,.007,h),iron)
box('bkp',b0,aB,(.056,.006,.005),iron,.001)
# the nine keys, one for each Signal, on an iron bar at his left hip
ak=np.linspace(.50,1.42,9);tube('kbar',[bp(a,.015,1.000) for a in np.linspace(.42,1.50,24)],.0042,iron)
for a in(.44,1.48):box('kh',bp(a,.010,1.012),a,(.012,.008,.040),lea)
for i,a in enumerate(ak):
    L=.118+.012*np.sin(i*2.3);z0=1.000;sw=rng.normal(0,.05);t=np.array([np.cos(a),np.sin(a),0]);top=bp(a,.019,z0)
    # rest the key on the coat
    low=top.copy();h=bs.ray_cast(Vector(np.array([0,0,z0-L])+dr(a)*.8),Vector(-dr(a)));rl=(.8-h[3]) if h[0] else 0;rr_=np.linalg.norm(top[:2]);low=np.array([*(dr(a)[:2]*max(rl+.008,rr_-.004)),z0-L])+t*sw*L
    dn=(low-top);dn/=np.linalg.norm(dn);up=np.cross(t,dn)
    th=np.linspace(0,2*np.pi,20)[:-1];ce=top+dn*.012;m=iron
    tube('kr%d'%i,[ce+(t*np.cos(x)*.0120+dn*np.sin(x)*.0150) for x in th],.0028,m,closed=True);tube('ks%d'%i,[ce+dn*.012,low],.0034,m)
    for k in range(3):
        l_=(.015,.009,.018)[(i+k*2)%3];tube('kt%d%d'%(i,k),[low-dn*(.004+k*.008),low-dn*(.004+k*.008)+t*l_],.0028,m)
    tube('kc%d'%i,[ce+dn*.016-t*.0,ce+dn*.021],.0042,m)
# ---------------- coat front: the placket, buttons, a shoulder seam of crimson piping down the closing edge
P=[];N=[]
for z in np.linspace(1.445,1.062,50):
    x=.052+.020*ss(1.30,1.45,z);h=bt.ray_cast(Vector((x,-1,z)),Vector((0,1,0)));P.append(h[0][:]);N.append(h[1][:])
P=gaussian_filter(np.array(P),(2.5,0),mode='nearest');N=gaussian_filter(np.array(N),(5,0),mode='nearest');ribbon('plk',P+N*.0015,N,.040,.0042,wool);A=np.array([1,0,0.]);ribbon('pip',P+N*.0025-A*.0205,N,.0030,.0035,thread)
for i in np.linspace(5,46,6).astype(int):
    for dx in(0,):
        p=P[i]+N[i]*.0062;bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=10,radius=.0088,location=tuple(p));o=bpy.context.object;o.scale=(1,.42,1);o.data.materials.append(iron);[setattr(q,'use_smooth',True) for q in o.data.polygons]
# ---------------- the mend: a tear in his left sleeve, closed long ago by a child, in crimson
bl=tree(slv);el=J['L Forearm'];wr=J['L Hand'];ax=(wr-el)/np.linalg.norm(wr-el);side=np.array([.45,-.89,0.])
def onS(t,u):
    ctr=el+(wr-el)*t+np.array([.048,0,0]);d=side*np.cos(u)+np.cross(ax,side)*np.sin(u);h=bl.ray_cast(Vector(ctr+d*.3),Vector(-d));return np.array(h[0][:])+np.array(h[1][:])*.0012,np.array(h[1][:])
T0,T1=.22,.52
tear=[onS(t,.10*np.sin(t*30))[0] for t in np.linspace(T0,T1,24)];tube('tear',tear,.0011,mat('tearm',(.002,.002,.003)))
for i,t in enumerate(np.linspace(T0+.005,T1-.005,9)):
    u0=.10*np.sin(t*30);w=.17+.07*rng.random();sl=rng.normal(.012,.014);pts=[onS(t+sl*k,u0+w*k)[0]+onS(t+sl*k,u0+w*k)[1]*.0016*(1-k*k) for k in np.linspace(-1,1,9)];tube('stitch%d'%i,pts,.0016,thread)
p,n=onS(T1+.004,.2);tube('kn',[p,p+n*.004+np.array([.004,0,-.010]),p+n*.003+np.array([.002,0,-.026])],.0012,thread)
tube('edgeL',E_+np.array([-.001,-.003,0]),.0022,thread)
# ---------------- THE MANTLE: Skree's own feathers, on his right shoulder
def mcol():
    m=bpy.data.materials.new('feather');m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];a=N.nodes.new('ShaderNodeVertexColor');a.layer_name='Col';N.links.new(a.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.5;b.inputs['Specular IOR Level'].default_value=.45;b.inputs['Sheen Weight'].default_value=.12;return m
fm=mcol();fv=[];ff=[];fcol=[]
def feather(root,d,n,L,W,kind,curl,tw):
    d=d/np.linalg.norm(d);n=n-(n@d)*d;n/=np.linalg.norm(n);s=np.cross(d,n);s=s*np.cos(tw)+n*np.sin(tw);n=np.cross(s,d);NL,NW=26,9;b0=len(fv);ph=rng.random()*6;spl=[(rng.uniform(.35,.95),rng.choice([-1,1]),rng.uniform(.012,.03)) for _ in range(2)]
    for i in range(NL):
        t=i/(NL-1);w=W*(np.sin(np.pi*min(1,t*.93+.04))**.55)*(1-.35*t)*(1-ss(.86,1.,t)*.72)
        for j in range(NW):
            q=j/(NW-1)*2-1;ed=w*q*(1 if q>0 else .72);back=abs(q)**1.3*.16*W
            nick=sum(.6*np.exp(-((t-abs(q)*.05-a)/e)**2)*(q*b>0)*abs(q) for a,b,e in spl)
            p=root+d*(L*t+back*(1-t)+.004*np.sin(ph+i*2.1)*abs(q))+s*ed*(1-.55*nick)+n*(curl*L*t*t-.16*w*q*q+.0025*(abs(q)<.13))
            fv.append(p)
            g=.0070+.0045*np.sin(t*60+abs(q)*14+ph)*abs(q);c_=np.array([g,g*1.02,g*1.25])
            wh=0
            if kind==1:wh=ss(.70,.80,t+.07*abs(q)+.015*np.sin(q*17+ph))
            if kind==2:wh=ss(.0,.5,np.sin(t*26+abs(q)*2.2+ph))*ss(.18,.3,t)*ss(.12,.3,abs(q))
            c_=c_*(1-wh)+np.array([.46,.43,.385])*(.86+.14*np.sin(t*70+abs(q)*18))*wh
            if abs(q)<.1:c_=c_*.5+np.array([.16,.14,.12])*.5*(1-.6*t)
            fcol.append(c_)
    for i in range(NL-1):
        for j in range(NW-1):ff.append((b0+i*NW+j,b0+i*NW+j+1,b0+(i+1)*NW+j+1,b0+(i+1)*NW+j))
C=np.array([-.150,.012,1.330]);N0=np.array([-.075,.020,1.560])            # where it hangs from: the side of his neck
nb=tree(tor,slv);NA,NT=72,40;ang=np.linspace(0,2*np.pi,NA,endpoint=False);T=np.linspace(0,1,NT)
# its own shape: rays leave the shoulder joint over a tilted dome whose pole is the point of the shoulder
pole=np.array([-.62,0,.78]);pole/=np.linalg.norm(pole);e1=np.array([0,-1.,0]);e2=np.cross(pole,e1)
Rr=np.zeros((NA,NT));Dd=np.zeros((NA,NT,3))
for i,a in enumerate(ang):
    for k,t in enumerate(T):
        th=t*1.9;d=pole*np.cos(th)+(e1*np.cos(a)+e2*np.sin(a))*np.sin(th);Dd[i,k]=d;h=nb.ray_cast(Vector(C+d*.6),Vector(-d));Rr[i,k]=min(.6-h[3],.30) if h[0] else .12
Rr=np.maximum(gaussian_filter(maximum_filter(Rr,size=(5,5),mode=('wrap','nearest')),(3,2.5),mode=('wrap','nearest')),Rr)
sv=(C+Dd*(Rr+.006)[...,None]).reshape(-1,3);sf=[(i*NT+k,((i+1)%NA)*NT+k,((i+1)%NA)*NT+k+1,i*NT+k+1) for i in range(NA) for k in range(NT-1)];dome=BVHTree.FromPolygons([tuple(x) for x in sv],sf)
def srf(p,off=0):
    q=dome.find_nearest(Vector(p));x=np.array(q[0][:]);n=np.array(q[1][:]);n*=np.sign(n@(x-C)) or 1;return x+n*off,n
# rows: walk out from the neck over the surface, a fan of paths; feathers sit on them, the outermost first
paths=[]
for f in np.linspace(-1,1,61):
    a=f*1.95;d=np.array([-np.cos(a),-np.sin(a)*1.0,-.10]) ;p,n=srf(N0+np.array([0,0,.0]));p=p+np.array([-.02*np.cos(a),-.035*np.sin(a),0]);pts=[]
    for _ in range(50):
        p,n=srf(p);g=np.array([0,0,-1.]);dd=d*.85+g*.55*ss(0,20,_);dd=dd-(dd@n)*n;dd/=np.linalg.norm(dd);d=dd;pts.append((p.copy(),n.copy(),dd.copy()));p=p+dd*.0085
    paths.append((f,pts))
rows=[(.262,.235,.032,1,.7),(.232,.210,.030,2,.7),(.195,.180,.030,1,1),(.165,.155,.028,0,1),(.138,.135,.026,1,1),(.112,.115,.024,0,1),(.088,.095,.022,2,1),(.064,.078,.019,0,1),(.042,.060,.016,1,1),(.020,.046,.013,0,1),(.002,.036,.011,0,1)]
for ri,(dist,L,W,kind,dens) in enumerate(rows):
    for pi_,(f,pts) in enumerate(paths):
        sp=max(1,int(round(W*1.05/(max(dist+.05,.05)*3.9/60))))
        if (pi_+ri*(sp//2+1))%sp:continue
        reach=1-.42*ss(.45,1.,abs(f));k=int(dist*reach/.0085)
        p,n,d=pts[min(k,49)];d=d+rng.normal(0,.055,3);kk=kind if rng.random()>.18 else 0
        feather(p+n*(.004+.0052*ri),d+n*(.015+.006*ri),n,L*rng.uniform(.88,1.12)*(1-.15*abs(f)),W*rng.uniform(.9,1.1),kk,-.13+rng.normal(0,.03),rng.normal(0,.09))
o=mk('mantle',fv,ff,[fm]);cl=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT');cl.data.foreach_set('color',np.concatenate([np.array(fcol),np.ones((len(fcol),1))],1).ravel());print('FEATHERS',len(fv)//234)
o.modifiers.new('s','SOLIDIFY').thickness=.0006
cv_=V(col);cy_=(cv_[:,1].min()+cv_[:,1].max())/2;N_=Vert(tree(col),0,cy_,1.45,1.61,start=.3,sm=(1.5,1.2),mx=3)
for s_ in(-1,1):band('rnC',lambda s,h:N_((s_*.42 if s_>0 else -2.6)+2.18*s,1.532+.044*h,.0030)[0],.26,.044,silk,120)
ga_=Surf(tree(slv,glv),[J['L Forearm']+A3(.048,0,0),J['L Hand']+A3(.048,0,0)],(0,-1,0),(1,0,0),start=.15);gb_=Surf(tree(slv,glv),[J['R Forearm']-A3(.048,0,0),J['R Hand']-A3(.048,0,0)],(0,-1,0),(-1,0,0),start=.15)
band('rnF',lambda s,h:ga_(2*np.pi*s-1.0,.86-.16*h,.0030)[0],.36,.042,silk,160);band('rnF',lambda s,h:gb_(1.0-2*np.pi*s,.86-.16*h,.0030)[0],.36,.042,silk,160)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/w/b.blend')
