# THE QUIET WORK: what he wears when nobody signs. python3 covert.py young|old
import sys;WHO=sys.argv[1];OLD=WHO=='old'
A=open('armour.py').read();HD_="# ---------------- "
def cutA(a,b=None):
    i=A.index(a);return A[i:A.index(b,i)] if b else A[i:]
pre=A[:A.index("exec(SRC[:SRC.index(HDR+\"the skirt of the coat\")])")]
exec(pre)
body_=SRC[:SRC.index(HDR+"the skirt of the coat")]
if not OLD:body_=body_.replace("arm(slv,.24,.14)","arm(slv,.02,.0)").replace("sg*.036","sg*.012").replace("sd*.048","sd*.024").replace("+.085*ch*","+.02*ch*").replace("+.06*pec","+.02*pec").replace("k=1+up","k=.96+up")
exec(body_)
SH_=.048 if OLD else .024
i0=A.index("TSEC=_sec(");i1=A.index("# ---------------- trousers cut off");exec(A[i0:i1])
black=mat('qCloth',(.020,.021,.027),.92,.12,.14,(.6,.7,.95,1),.35,34,.35);wrap=mat('qWrap',(.050,.048,.050),.95,.1,.1,(1,)*4,.35,50,.5);shell=mat('qShell',(.032,.034,.042),.62,.35,0,(1,)*4,.4,40,.4,None,.35);maskM=mat('qMask',(.52,.46,.37),.55,.35,0,(1,)*4,.22,26,.35);inkM=mat('qInk',(.012,.011,.014),.7)
tor.data.materials[0]=black;slv.data.materials[0]=black
for o in(leg,):o.data.materials[0]=black
if OLD:exec(cutA("bm=bmesh.new();bm.from_mesh(leg.data)","v=V(leg);m=v[:,0]<0"))
# trousers bound close, both legs
v=V(leg)
for s in((-1,) if OLD else (-1,1)):
    m=v[:,0]*s>0;p=v[m];c0=np.stack([np.interp(p[:,2],[.1,.5,.89],[-.148,-.128,-.100] if s<0 else [.100,.104,.095]),np.interp(p[:,2],[.1,.5,.89],[-.010,-.030,.0] if s<0 else [.030,-.012,.0])],1);d=p[:,:2]-c0;r=np.linalg.norm(d,axis=1)+1e-6;lim=np.interp(p[:,2],[.1,.34,.5,.72,.86,.92],[.054,.064,.066,.086,.112,.3]);p[:,:2]=c0+d*np.minimum(1,lim/r)[:,None];v[m]=p
setV(leg,v)
off_=A3(SH_,0,0);UL,FL,HL=[J['L '+k]+off_ for k in('UpperArm','Forearm','Hand')];UR,FR,HR=[J['R '+k]-off_ for k in('UpperArm','Forearm','Hand')]
tT=tree(tor);tTS=tree(tor,slv);tHip=tree(tor,leg);tA=tree(slv,glv)
T_=Vert(tT,-.003,.005,.88,1.50)
# the vest: hard, matt, quiet. Six scales, no metal showing, nothing that can catch a lamp
q_=dict(m=shell,rim=False)
for sd in(-1,1):plate('vs1',T_,sd*.56,.52,1.430,1.300,.015,bot=-.0,top=-.02,dome=.006,taper=.18,**q_);plate('vs2',T_,sd*.56,.50,1.310,1.200,.012,dome=.005,taper=.10,**q_);plate('vs3',T_,sd*.54,.46,1.210,1.105,.009,dome=.004,**q_);plate('vs4',T_,sd*1.30,.24,1.345,1.140,.008,dome=.003,**q_)
for sd in(-1,1):plate('vb1',T_,np.pi+sd*.56,.52,1.435,1.290,.013,dome=.006,**q_);plate('vb2',T_,np.pi+sd*.55,.50,1.300,1.170,.010,dome=.005,**q_)
for sd in(-1,1):ribbon('vst',[T_(sd*1.02+0*z,z,.014)[0] for z in np.linspace(1.42,1.08,24)],[T_(sd*1.02,z)[1] for z in np.linspace(1.42,1.08,24)],.022,.003,lea)
# sash and belt, pouches, rope
B_=Vert(tHip,0,.0,.60,1.10,sm=(4,3),mx=9);an=np.linspace(0,2*np.pi,121);br=gaussian_filter(np.array([np.linalg.norm(B_(a,1.034)[0][:2]) for a in an])+.008,1.5,mode='wrap')
bp=lambda a,o=0,z=1.034:A3((np.interp(a%(2*np.pi),an,br)+o)*np.sin(a),-(np.interp(a%(2*np.pi),an,br)+o)*np.cos(a),z);dr=lambda a:A3(np.sin(a),-np.cos(a),0)
for k in range(5):ribbon('sash',[bp(a,.001*k,1.062-.016*k+.010*np.sin(a*2+k)) for a in an],[dr(a) for a in an],.026,.006,wrap)
ribbon('belt',[bp(a,.006,1.022+.018*np.sin(a-.5)) for a in an],[dr(a) for a in an],.030,.005,lea)
for a in(.95,1.30,-2.5,2.6):c=bp(a,.022,1.008);x=A3(np.cos(a),np.sin(a),0);tbox('pch',c-x*.028,c+x*.028,.034,.034,.062,.062,hide,up=(0,0,1),bev=.008);tbox('pcf',c-x*.029+A3(0,0,.018),c+x*.029+A3(0,0,.018),.038,.038,.032,.032,lea,up=(0,0,1),bev=.006)
for a,w,z in((0,.50,.735),(np.pi,.62,.70)):plate('tab',B_,a,w,1.030,z,.012,black,.006,bot=-.02,dome=.004,rim=False,flare=.022,scal=.004,nu=49,nv=25);[ribbon('tbl',[B_(a+q8*w*.80,z8,.0165+.022*((1.03-z8)/(1.03-z))**3)[0] for z8 in np.linspace(1.0,z+.02,24)],[B_(a+q8*w*.80,z8)[1] for z8 in np.linspace(1.0,z+.02,24)],.012,.002,wrap) for q8 in(-1,1)]
# arms: wrapped cloth, one hard guard each
for sd,(U_,Fo,H_) in((1,(UL,FL,HL)),(-1,(UR,FR,HR))):
    a_=Surf(tA,[U_,Fo,H_],(0,-1,0),(sd,0,0),start=.14);ph=np.linspace(0,2*np.pi*8,260);ribbon('aw',[a_(x+sd,1.10+.86*x/ph[-1],.0025)[0] for x in ph],[a_(x+sd,1.10+.86*x/ph[-1])[1] for x in ph],.030,.0022,wrap)
    plate('ag',a_,np.pi/2-.2,1.15,1.18,1.84,.009,shell,dome=.006,ridge=.006,bot=.05,rim=False);[ribbon('as',[a_(x,t,.017 if abs(x-np.pi/2+.2)<1.2 else .006)[0] for x in np.linspace(0,2*np.pi,50)],[a_(x,t)[1] for x in np.linspace(0,2*np.pi,50)],.014,.0025,lea) for t in(1.32,1.68)]
if not OLD:   # no locks yet: it gets out of him through the wrapping
    a_=Surf(tA,[UL,FL,HL],(0,-1,0),(1,0,0),start=.14);r5=np.random.default_rng(8)
    for n5 in range(7):
        x0=r5.uniform(-.6,1.9);w5=np.cumsum(r5.normal(0,.13,26));tt5=np.linspace(1.22+.05*n5%.3,r5.uniform(1.7,1.98),26);tube('lk5',[a_(x0+w5[k],tt5[k],.0125 if 1.18<tt5[k]<1.84 and abs(x0+w5[k]-np.pi/2+.2)<1.2 else .006)[0] for k in range(26)],.0018+.0010*r5.random(),hi if n5%2 else mid)
# legs
def shinwrap(g,t0,t1,turns,o=.003):
    ph=np.linspace(0,2*np.pi*turns,int(34*turns));ribbon('lw',[g(x,t0+(t1-t0)*x/ph[-1],o)[0] for x in ph],[g(x,t0+(t1-t0)*x/ph[-1])[1] for x in ph],.036,.0026,wrap)
KR,AR,TR=J['R Calf'],J['R Foot'],J['R Toe0'];g_=Surf(tree(leg,sho),[J['R Thigh']+A3(-.02,0,0),KR,AR],(0,-1,0),(-1,0,0),start=.16);shinwrap(g_,1.12,1.90,9);plate('sg',g_,.05,1.15,1.10,1.70,.010,shell,dome=.006,ridge=.008,bot=.06,rim=False);plate('kn',g_,.05,.95,.90,1.08,.010,shell,dome=.012,rim=False)
KL,AL,TL=J['L Calf']+A3(.010*OLD,0,0),J['L Foot']+A3(.012*OLD,0,0),J['L Toe0']+A3(.012*OLD,0,0);HLp=J['L Thigh']+A3(.02,0,0);th=lambda t:HLp+(KL-HLp)*t
if OLD:
    for m_,e_ in((hi,1.2),(mid,.5)):m_.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=e_     # banked down: it must not be seen
    MESH=[];tL=tree(leg);L_=cutA("c_=Surf(tL","# ---------------- the nine locks").replace("iron)","shell)").replace(",rimI)",",shell)");exec(L_)
    lg=Surf(BVHTree.FromPolygons([tuple(map(float,shin(a,t,.008)[0])) for t in np.linspace(.0,1,20) for a in np.linspace(0,2*np.pi,24,endpoint=False)],[(i*24+j,i*24+(j+1)%24,(i+1)*24+(j+1)%24,(i+1)*24+j) for i in range(19) for j in range(24)]),[KL,AL],(0,-1,0),(1,0,0),start=.16);shinwrap(lg,.20,.93,8,.004)
    kn_=lambda x,o=0:(KL+A3(.082*np.cos(x),-.070*np.sin(x),0)+A3(0,0,o),A3(np.cos(x),-np.sin(x),0));[ribbon('kw',[kn_(x,.052-.022*k+.008*np.sin(x*2+k))[0] for x in np.linspace(0,2*np.pi,40)],[kn_(x)[1] for x in np.linspace(0,2*np.pi,40)],.030,.004,wrap) for k in(0,1,3.6,4.6)]
else:
    gl=Surf(tree(leg,sho),[HLp,KL,AL],(0,-1,0),(1,0,0),start=.16);shinwrap(gl,1.12,1.90,9);plate('sg',gl,.05,1.15,1.10,1.70,.010,shell,dome=.006,ridge=.008,bot=.06,rim=False);plate('kn',gl,.05,.95,.90,1.08,.010,shell,dome=.012,rim=False)
# the short cloak: over his right side and back, black feathers sewn under the edge so it makes no sound
cv=V(col);C_=Vert(tree(tor,slv,col),0,.01,.86,1.56,na=120,nt=60,sm=(3.5,3),mx=9);NU,NV=240,70;G=np.zeros((NU,NV,3));aa=np.linspace(.55 if OLD else 1.9,2*np.pi-.62 if OLD else 2*np.pi-1.25,NU)
for i,a in enumerate(aa):
    lo_=.93 if OLD else 1.12
    for k in range(NV):
        t=k/(NV-1);w_=ss(np.pi*.55,np.pi*1.05,a);z1=1.33+(lo_-1.33)*w_;z1=min(z1,1.33);z=1.545+(z1-1.545)*t;p_,d_=C_(a,max(z,.9),.010+.012*t);fo=.016*t**1.2*np.sin(a*11+np.sin(a*4)*1.6)+.010*t*np.sin(a*5+1);G[i,k]=p_+d_*(fo+.018*t)+A3(.03*t*t,.03*t*t,.012*np.sin(a*9)*t*t)
G=gaussian_filter(G,(1.3,1.8,0),mode='nearest');ck=mk('cloak',G.reshape(-1,3),[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)],[black,black])
if np.mean([np.dot(p.normal[:2],p.center[:2])>0 for p in ck.data.polygons])<.5:ck.data.flip_normals()
apply(ck,'SOLIDIFY',thickness=.006,offset=-1)
if OLD:
    mt_=SRC[SRC.index(HDR+"THE MANTLE"):SRC.index("bpy.ops.wm.save_as",SRC.index(HDR+"THE MANTLE"))];mt_=mt_[:mt_.index("C=np.array([-.150")];exec(mt_)
    for i in range(10,NU-8,4):
        p=G[i,NV-3];d=G[i,NV-1]-G[i,NV-8];n_=np.array([p[0],p[1],0]);feather(p-n_/np.linalg.norm(n_)*.004,d+rng.normal(0,.004,3),n_,.105*rng.uniform(.85,1.15),.020,0,-.05,rng.normal(0,.1))
    fo_=mk('qfeath',fv,ff,[fm]);cl=fo_.data.color_attributes.new('Col','FLOAT_COLOR','POINT');cl.data.foreach_set('color',np.concatenate([np.array(fcol),np.ones((len(fcol),1))],1).ravel());fo_.modifiers.new('s','SOLIDIFY').thickness=.0006
# hood
hT=tree(O['head']);HC=A3(-.003,-.012,1.672);HD=Dome(hT,HC,(0,.0,1.),start=.5);fz,bz=np.pi/2,-np.pi/2;col.data.materials[0]=black;coli.data.materials[0]=black
NU,NV=181,80;H_g=np.zeros((NU,NV,3));O['head'].data.materials.clear();O['head'].data.materials.append(black);O['head'].data.polygons.foreach_set('material_index',[0]*len(O['head'].data.polygons))
for k in range(NV):                                          # arcs of cloth from shoulder to shoulder, over the head, from the brow to the nape
    t=k/(NV-1);ph=-.98+2.95*t;R_=np.interp(t,[0,.12,.35,.6,1],[.176,.172,.160,.148,.128]);U=A3(0,np.sin(ph),np.cos(ph));Yb=np.interp(t,[0,.5,1],[-.098,.0,.085]);Tp=U*R_
    for i in range(NU):
        u=i/(NU-1)*2-1;q=abs(u)/.62;sg=np.sign(u);wx=np.interp(t,[0,.3,1],[.112,.122,.104]);Sd=A3(sg*wx,Yb,-.020)
        if q<=1:p=HC+Tp*np.cos(q*np.pi/2)**.92+Sd*np.sin(q*np.pi/2)
        else:
            f=(q-1)/(1/.62-1);p=HC+Sd+A3(sg*(.012*f+.016*f**2)-sg*.020*np.sin(np.pi*f)*(1-t),(.030*f)*(1-t)+.006*f,-(.150)*f)
        d=p-HC;d/=np.linalg.norm(d);fo=.0065*np.sin(ph*5.5+abs(u)*7)*ss(0,.4,t)+.0045*np.sin(abs(u)*17+t*6);H_g[i,k]=p+d*fo+A3(0,-.012*(1-abs(u))*(1-t)**6,0)
H_g=gaussian_filter(H_g,(1.4,1.4,0),mode='nearest');hood=mk('hood',H_g.reshape(-1,3),[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)],[black])
norm(hood)
if np.dot(np.array(hood.data.polygons[len(hood.data.polygons)//2].normal[:]),A3(0,1,.3))<0:hood.data.flip_normals()
apply(hood,'SOLIDIFY',thickness=.007,offset=-1)
N_=Vert(tree(col,tor),0,.012,1.38,1.60,start=.4,sm=(4,3),mx=9)
for k in range(4):
    z=1.548-.024*k;lathe_=[N_(a,z+.012*np.sin(a*3+k*2)-.020*np.cos(a)*(k/3),.016+.012*k)[0] for a in np.linspace(0,2*np.pi,80)[:-1]];lathe_=np.array(lathe_);r_9=np.hypot(lathe_[:,0],lathe_[:,1]-.012);lathe_[:,:2]=A3(0,.012)+(lathe_[:,:2]-A3(0,.012))*np.minimum(1,(.112+.024*k)/r_9)[:,None];lathe_=gaussian_filter(lathe_,(2.5,0),mode='wrap');tube('cowl%d'%k,lathe_,.019-.001*k,black,closed=True)
plate('cwd',N_,0,3.1,1.560,1.415,.012,black,dome=0,flare=.040,rim=False,nu=81,nv=17)
# ---------------- THE MASK: bone, blank, unsigned. One keyhole where a name would go
M_=Vert(hT,-.003,-.030,1.50,1.80,start=.3,sm=(4,4),mx=9)
def mf(u,v):
    a=1.18*u*(1-.30*v**2-.12*(1-v)**4);z=1.762-.232*v-.030*(1-abs(u)**1.6)*v**4+.012*(1-abs(u)**1.6)*(1-v)**2;p,d=M_(a,z,.016+.022*np.exp(-(u/.20)**2)*np.exp(-((v-.55)/.30)**2)+.006*(1-u*u)-.007*sum(np.exp(-((u-s*.40)/.20)**2-((v-.40)/.10)**2) for s in(-1,1)));return p,d
nu,nv=97,81;vs=[mf(i/(nu-1)*2-1,k/(nv-1))[0] for i in range(nu) for k in range(nv)];mo_=mk('mask',vs,[(i*nv+k,i*nv+k+1,(i+1)*nv+k+1,(i+1)*nv+k) for i in range(nu-1) for k in range(nv-1)],[maskM],[(i/(nu-1),1-k/(nv-1)) for i in range(nu) for k in range(nv)])
if np.dot(np.array(mo_.data.polygons[len(mo_.data.polygons)//2].normal[:]),A3(0,-1,0))<0:mo_.data.flip_normals()
apply(mo_,'SOLIDIFY',thickness=.006,offset=-1);tube('mrim',[mf(np.cos(x)*.999,.5-.5*np.sin(x)*.999)[0] for x in []] or [mf(-1+2*x,0)[0] for x in np.linspace(0,1,40)]+[mf(1,x)[0] for x in np.linspace(0,1,40)[1:]]+[mf(1-2*x,1)[0] for x in np.linspace(0,1,40)[1:]]+[mf(-1,1-x)[0] for x in np.linspace(0,1,40)[1:-1]],.0020,inkM,closed=True)
N=maskM.node_tree;b=N.nodes['Principled BSDF'];src=b.inputs['Base Color'].links[0].from_socket;t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/rune.png');t.image.colorspace_settings.name='Non-Color'
# cut into the bone. Young: crimson runs in the cuts. Old: only ink is left, worn thin where his hands have been
w_=N.nodes.new('ShaderNodeMath');w_.operation='MULTIPLY';N.links.new(t.outputs[0],w_.inputs[0]);w_.inputs[1].default_value=.92
if OLD:
    tn=N.nodes.new('ShaderNodeTexNoise');tn.inputs['Scale'].default_value=34;tn.inputs['Detail'].default_value=7;ge=N.nodes.new('ShaderNodeNewGeometry');N.links.new(ge.outputs['Position'],tn.inputs['Vector']);mr=N.nodes.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=.36;mr.inputs['From Max'].default_value=.56;mr.inputs['To Min'].default_value=.22;mr.inputs['To Max'].default_value=.95;N.links.new(tn.outputs[0],mr.inputs[0]);N.links.new(mr.outputs[0],w_.inputs[1])
mx=N.nodes.new('ShaderNodeMix');mx.data_type='RGBA';N.links.new(w_.outputs[0],mx.inputs[0]);N.links.new(src,mx.inputs[6]);mx.inputs[7].default_value=(.030,.016,.018,1) if OLD else (.30,.012,.018,1);N.links.new(mx.outputs[2],b.inputs['Base Color'])
if not OLD:
    e_=N.nodes.new('ShaderNodeMath');e_.operation='MULTIPLY';N.links.new(t.outputs[0],e_.inputs[0]);e_.inputs[1].default_value=.55;b.inputs['Emission Color'].default_value=(1,.03,.045,1);N.links.new(e_.outputs[0],b.inputs['Emission Strength'])
on=lambda u,v,o:(lambda q:q[0]+q[1]*o)(mf(u,v))
for s in(-1,1):
    e=[(.17,.425),(.30,.385),(.48,.355),(.62,.350),(.50,.395),(.32,.428)];bm=bmesh.new();f=[bm.verts.new(tuple(on(s*a,b,.0016))) for a,b in e];bm.faces.new(f);bmesh.ops.triangulate(bm,faces=bm.faces);me=bpy.data.meshes.new('eye');bm.to_mesh(me);o=bpy.data.objects.new('eye',me);S.collection.objects.link(o);me.materials.append(inkM);tube('eyr',[on(s*a,b,.0016) for a,b in e],.0016,inkM,closed=True)
    glow_=hi if not OLD else mid;tube('eyl',[on(s*a,b,.0030) for a,b in((.27,.408),(.36,.395),(.46,.380))],.0016 if OLD else .0024,glow_)
rod('mk1',on(0,.165,-.001),on(0,.165,.0022),.0068,inkM);tbox('mk2',on(0,.17,.0008),on(0,.255,.0008),.0045,.0085,.003,.003,inkM,up=(0,-1,0),bev=.0003)
if OLD:   # the same mask, thirty years on: it broke once, and he put it back together
    ck_=[(.10,.0),(.20,.09),(.16,.17),(.29,.25),(.36,.35),(.52,.47),(.58,.60),(.80,.70),(.99,.76)];K=np.array(ck_);tt=np.linspace(0,len(K)-1,60);cr=[on(np.interp(t,range(len(K)),K[:,0])+.010*np.sin(t*9),np.interp(t,range(len(K)),K[:,1]),.0010) for t in tt];tube('crk',cr,.0015,inkM)
    for t in(.9,2.6,5.1,6.2,7.2):
        a=np.array([np.interp(t,range(len(K)),K[:,c]) for c in(0,1)]);b=np.array([np.interp(t+.3,range(len(K)),K[:,c]) for c in(0,1)]);d=b-a;n_=np.array([-d[1]*1.0,d[0]*.6]);n_/=np.linalg.norm(n_)/.055;tube('stp',[on(*(a+n_*x),.0030+.0016*(1-x*x)) for x in np.linspace(-1,1,7)],.0021,iron)
# ---------------- what he carries
i=A.index("nR=set(o.name for o in O);M0,M1")
if OLD:
    g_t=cutA("# ---------------- the automatic rifle","# ---------------- the mark on his back");import re;g_t=re.sub(r",(hi|mid|rimI|steel|iron)\b",",shell",g_t).replace("thread","wrap");exec(g_t)
    lathe('sup',Y_(.40,.022),Y_(.640,.022),[(0,.020),(.03,.0235),(.97,.0235),(1,.020)],shell)
    exec(cutA("hx=bp(1.80","p,d=g_(.95,.45").replace("[iron])","[iron])"))
else:
    # one short straight blade across the small of his back, one pistol
    c=bp(np.pi,.040,1.075);x=A3(-.94,0,.34);x/=np.linalg.norm(x);tbox('sc',c-x*.02,c+x*.40,.026,.022,.040,.030,shell,up=(0,1,0),bev=.006);tbox('sg_',c-x*.030,c-x*.020,.034,.034,.056,.056,iron,up=(0,1,0),bev=.004);rod('sh',c-x*.19,c-x*.03,.0145,wrap)
    q_1,d1=g_(1.35,.30,.020);q_2,_=g_(1.35,.62,.020);tbox('hol',q_1,q_2,.050,.034,.040,.030,lea,up=d1,bev=.008);tbox('pg',q_1+A3(0,.0,.012)+d1*.004,q_1+A3(0,.050,.070)+d1*.004,.026,.026,.040,.044,iron,up=(0,-1,.6),bev=.006)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/w/q_%s.blend'%WHO);print('OBJ',WHO,len(O))
