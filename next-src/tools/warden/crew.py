# THE WATCH'S WARDROBE. One kit of clothes and iron that fits any body. python3 crew.py who duty|formal|casual
import sys;WHO,FIT=sys.argv[1:3]
import os;SRC=open('dress.py').read();ARM=open('armour.py').read();HDR="# ---------------- "
exec(SRC.split("relink()\n_c=")[0].replace("bpy.ops.wm.open_mainfile(filepath='/home/claude/w/a.blend')","bpy.ops.wm.read_factory_settings(use_empty=True)"))
A3=lambda *a:np.array(a,float);AD='/home/claude/rb/Assets/Animations/all_animations_max_motextr_static/'
i_=SRC.index("def ribbon(");exec(SRC[i_:SRC.index("an=np.linspace",i_)])
# the shared kit: tube, box, plate, lathe, lock, body samplers, runes
i_=SRC.index(HDR+"strips laid");T_S=SRC[i_:SRC.index(HDR+"coat front",i_)];i_=T_S.index("def box(");exec(T_S[i_:T_S.index("aB=.16",i_)])
from scipy.ndimage import map_coordinates
WOOL=(.0135,.0140,.0175);CRIM=(.205,.0085,.0165)
lea=mat('lea',(.0135,.0115,.0115),.42,.5,0,(1,)*4,.4,90,.3);lin=mat('lin',CRIM,.6,.35,.3,(1,.3,.3,1),.25,30);thread=mat('thread',(.36,.010,.020),.7,.3,.2);bone=mat('bone',(.42,.36,.28),.8)
iron=mat('warIron',(.050,.052,.061),.50,.5,0,(1,)*4,.45,38,.55,None,.80);rimI=mat('rimIron',(.135,.135,.14),.42,.5,0,(1,)*4,.35,120,.25,None,.85);steel=mat('legSteel',(.095,.098,.110),.40,.5,0,(1,)*4,.30,160,.2,None,.9);polish=mat('polish',(.23,.235,.25),.30,.6,0,(1,)*4,.18,30,.15,None,.9)
hide=mat('hide',(.052,.034,.024),.85,.2,.1,(1,.8,.6,1),.5,26,.5);wood=mat('stock',(.040,.022,.016),.5,.4,0,(1,)*4,.45,22,.3);boneM=mat('boneH',(.40,.34,.26),.6);rope=mat('rope',(.21,.165,.115),.9,.1);straw=mat('straw',(.27,.205,.115),.9,.1,0,(1,)*4,.4,70,.5)
hi=mat('emberHi',(.5,.02,.03),.5,emit=(1.,.035,.05));mid=mat('emberMid',(.4,.02,.03),.5,emit=(1.,.03,.045));lo=mat('emberLo',(.14,.008,.012),.5,emit=(.9,.02,.035))
for m_,e_ in((hi,5.),(mid,2.2),(lo,.35)):m_.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=e_
exec(ARM[ARM.index("exec(open('runes.py')"):ARM.index(HDR+"trousers cut off")]);MESH=[]
silkB=silk
P2=np.pi*2
# ---------------- bodies: which pieces of each are what
rr=lambda a,b:list(range(a,b+1))
BASE={'fire':('Professions/Fire_Male_05','m136',dict(top=[0],slv=[1,4],hand=[2,5],col=[7],inner=[8],leg=[9,10],sho=rr(11,14))),
'f07':('Adults/Female_Adult_07','f007',dict(top=[14,15,16,17,19,20],slv=[18,21],hand=[24,25],leg=[0,1],sho=rr(2,13),inner=[22],skin=[23])),
'f14':('Adults/Female_Adult_14','f017',dict(top=rr(0,19),slv=[21,22],hand=[27,28],leg=[23,24],sho=rr(33,38),inner=[20,25,26])),
'f04':('Adults/Female_Adult_04','f004',dict(top=rr(0,8)+[10,11],slv=[],hand=rr(20,23),leg=[12,16],sho=rr(13,15)+rr(17,19),skin=[9])),
'm02':('Adults/Male_Adult_02','m003',dict(top=[6],slv=[7,8],hand=[9,10],leg=[0,1],sho=rr(2,5))),
'bm6':('Professions/Business_Male_06','m025',dict(top=[0],slv=[2,5],hand=[13,14],col=[1,3,4,6],leg=[7,10],sho=[8,9,11,12])),
'm12':('Adults/Male_Adult_12','m007',dict(top=[2,3],inner=[4],slv=rr(5,8),leg=[0,1],sho=rr(9,12),hand=[13,14])),
'gar':('Professions/Gardener_Male_01','m106',dict(top=[2,3,5,6,7,8,9],slv=[4,10],inner=[11,12,13],leg=[0,1],hand=[14,15],sho=rr(16,21))),
'm14':('Adults/Male_Adult_14','m012',dict(top=[0,5,6,7,8],slv=[1,3],leg=[2,4],sho=rr(9,12),hand=[13,14]))}
HEADS=dict(halla='Adults/Female_Adult_17',miro='Professions/Business_Male_02',zeku='Adults/Male_Adult_02',dovi='Adults/Male_Adult_12',guard='Adults/Male_Adult_10',courier='Professions/Business_Female_01',tall='Adults/Male_Adult_20',small='Adults/Female_Adult_08',voice='Professions/Military_Male_04')
def frozen(o,keep,name):
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);me.transform(o.matrix_world);n=bpy.data.objects.new(name,me);S.collection.objects.link(n)
    for a in list(me.attributes):
        if a.name=='custom_normal':me.attributes.remove(a)
    bm=bmesh.new();bm.from_mesh(me);ids=[i for i,x in enumerate(me.materials) if x and x.name.split('.')[0].endswith(keep)];bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index not in ids],context='FACES');bm.to_mesh(me);bm.free()
    for p in me.polygons:p.use_smooth=True
    return n
def lumtex(av):
    """seams, pockets and folds of the original cloth, without its colour"""
    f='/home/claude/w/crew/lum_%s.png'%av;import os
    if not os.path.exists(f):
        k=[x for x in TEX if x.startswith(av+'_body_color')][0];c=np.array(Image.open(TEX[k]).convert('L')).astype('f4')+6;b=cv2.GaussianBlur(c,(0,0),c.shape[0]/40);Image.fromarray((np.clip(c/b,.35,1.65)/1.65*255).astype('u1')).save(f)
    return f
def cloth(name,col,av,rough=.92,amt=.8,sheen=.14):
    if av=='f004':amt*=.45
    m=mat(name,col,rough,.15,sheen,(.7,.75,.9,1),.30 if FIT!='casual' else .11,45,.2,av+'_body_normal');N=m.node_tree;b=N.nodes['Principled BSDF']
    if amt and av!='m136':
        s=b.inputs['Base Color'].links[0].from_socket;t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(lumtex(av),check_existing=True);t.image.colorspace_settings.name='Non-Color';g=N.nodes.new('ShaderNodeMath');g.operation='MULTIPLY';g.inputs[1].default_value=1.65;N.links.new(t.outputs[0],g.inputs[0]);p=N.nodes.new('ShaderNodeMath');p.operation='POWER';p.inputs[1].default_value=amt*1.6;N.links.new(g.outputs[0],p.inputs[0]);v=N.nodes.new('ShaderNodeVectorMath');v.operation='SCALE';N.links.new(s,v.inputs[0]);N.links.new(p.outputs[0],v.inputs['Scale']);N.links.new(v.outputs[0],b.inputs['Base Color'])
    return m
BUILD=dict(                                               # one body each. Halla: strong. Miro: slight. The tall one: lean. Dovi: big and round. Courier: full and curvy
    halla=dict(waist=.76),voice=dict(waist=.86,chest=1.0),miro=dict(waist=.80),tall=dict(waist=.78),small=dict(waist=.75),zeku=dict(waist=.79),guard=dict(waist=.79),
    dovi=dict(chest=1.10,waist=1.02,hip=1.03,belly=.055,limb=1.13,cheek=.0085,seat=.012),
    courier=dict(chest=1.10,waist=.84,hip=1.25,belly=.026,limb=1.32,cheek=.0115,seat=.004))
def body(base,anim,frac=.4,head=None,kx=1.,ky=1.,cols=None,glove=None,h=1.):
    """a dressed, posed body in pieces: top, slv, hand, col, inner, leg, sho, skin, head"""
    global J,av,Zm,pc,kxy
    path,av,parts=BASE[base];obs=load(R+path+'/Export/'+path.split('/')[1]+'.fbx');m=[o for o in obs if o.type=='MESH'][0];rig=[o for o in obs if o.type=='ARMATURE'][0]
    hp_=HEADS[head or WHO];import os;FC=os.environ.get('FACE');hob=load(R+hp_+'/Export/'+hp_.split('/')[1]+('_facial' if FC else '')+'.fbx');hm=[o for o in hob if o.type=='MESH'][0];hr=[o for o in hob if o.type=='ARMATURE'][0];relink()
    if FC:
        kb=hm.data.shape_keys.key_blocks
        for q_ in FC.split(','):n_,v_=q_.split(':');kb[n_].slider_max=1.5;kb[n_].value=float(v_)
    a=load(AD+anim+'.max.fbx');ar=[o for o in a if o.type=='ARMATURE'][0];fr=ar.animation_data.action.frame_range;fr=int(fr[0]+(fr[1]-fr[0])*frac);retarget(rig,ar,fr);retarget(hr,ar,fr);(ARMHOOK(rig) if globals().get('ARMHOOK') else 0);bpy.context.view_layer.update()
    nk=lambda r:np.array((r.matrix_world@r.pose.bones['Bip01 Neck'].matrix.translation)[:]);dn=nk(rig)-nk(hr)
    bd=frozen(m,'body','bodyF');hd=frozen(hm,('head','hat') ,'head');J={b.name[6:]:np.array((rig.matrix_world@b.matrix.translation)[:]) for b in rig.pose.bones if b.name.startswith('Bip01 ')}
    hs=[hd]
    if any(x.name.split('.')[0].endswith('opacity') for x in hm.data.materials):hs.append(frozen(hm,'opacity','hairO'))
    for o in hs:v=V(o);v+=dn;setV(o,v)
    c0=J['Pelvis']*A3(1,1,0)
    global HROT;q_=hr.pose.bones['Bip01 Head'];wm=hr.matrix_world.to_3x3().normalized();HROT=np.array(wm@q_.matrix.to_3x3().normalized()@q_.bone.matrix_local.to_3x3().normalized().inverted()@wm.inverted())
    for o in list(obs)+list(hob)+list(a):bpy.data.objects.remove(o)
    bm=bmesh.new();bm.from_mesh(bd.data);bm.faces.ensure_lookup_table();bi=[i for i,x in enumerate(bd.data.materials) if x.name.split('.')[0].endswith('body')][0];I=islands(bm,bi);bm.free();pc={'head':hd};pc.update({'hairO':hs[1]} if len(hs)>1 else {})
    for k,ids in parts.items():
        if not ids:continue
        o=bd.copy();o.data=bd.data.copy();o.name=k;S.collection.objects.link(o);bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table();ks=set(f for i in ids for f in I[i]);bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index not in ks],context='FACES');bm.to_mesh(o.data);bm.free();pc[k]=o
    bpy.data.objects.remove(bd)
    if 'slv' not in pc and FIT=='casual':                                   # arms off the body, so cloth can be laid under them
        o=pc['top'];q=o.copy();q.data=o.data.copy();q.name='slv';S.collection.objects.link(q)
        def onarm(p):
            for s_ in('L','R'):
                U,F_,H_n=[J[s_+' '+k] for k in('UpperArm','Forearm','Hand')];best=9
                for A_,B_ in((U+(F_-U)*.10,F_),(F_,H_n+(H_n-F_)*.2)):t=np.clip((p-A_)@(B_-A_)/((B_-A_)@(B_-A_)),0,1);best=min(best,np.linalg.norm(p-A_-(B_-A_)*t))
                if best<.078 and abs(p[0]-J['Spine1'][0])>.115:return True
            return False
        for ob,keep in((o,False),(q,True)):
            bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.delete(bm,geom=[f for f in bm.faces if onarm(np.array(f.calc_center_median()[:]))!=keep],context='FACES');bm.to_mesh(ob.data);bm.free()
        pc['slv']=q
    # centre him on the origin, broaden him, scale him
    A=A3(kx,ky,1)
    ct=J['Neck']*A3(1,1,0)*.5+c0*.5
    for o in pc.values():
        v=V(o)-ct
        if o.name in('head','hairO'):v+=(J['Neck']-ct)*(A-1)
        else:v=v*A
        setV(o,v*h)
    J={k:(p-ct)*A*h for k,p in J.items()}
    for o in pc.values():apply(o,'SUBSURF',levels=1)
    REF=[0,.107,.499,.895,1.015,1.168,1.321,1.418,1.521,1.587];hh=[0,(J['L Foot'][2]+J['R Foot'][2])/2,(J['L Calf'][2]+J['R Calf'][2])/2,J['Pelvis'][2],J['Spine'][2],J['Spine1'][2],J['Spine2'][2],(J['L UpperArm'][2]+J['R UpperArm'][2])/2,J['Neck'][2],J['Head'][2]]
    Zm=lambda z:float(np.interp(z,REF,hh)) if z<1.587 else hh[-1]+(z-1.587)*h
    if base=='f04':                                       # this body wears a hood down its back, and under a coat it looks like a hump: press it flat
        o=pc['top'];v=V(o);lim=J['Neck'][1]+.050;m=v[:,1]>lim;q=1-.75*ss(1.20,1.36,v[:,2]/Zm(1.)*1.);v[m,1]=lim+(v[m,1]-lim)*q[m];setV(o,v)
    build()
    # cloth
    cols=dict(cols or {})
    if 'top' in cols and 'slv' not in cols:cols['slv']=cols['top']
    for k,o in pc.items():
        if k in cols:
            c_=cols[k];mm=c_ if not isinstance(c_,tuple) else cloth('c_'+k,c_,av,.45 if k=='sho' else .92,.8,0 if k=='sho' else .14);o.data.materials.clear();o.data.materials.append(mm);o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons))
    if glove is not None:
        o=pc['hand'];mm=glove if not isinstance(glove,tuple) else mat('glv',glove,.5,.4,0,(1,)*4,.3,90,.2);o.data.materials.clear();o.data.materials.append(mm);o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons));v=V(o);n=np.empty(len(v)*3);o.data.vertices.foreach_get('normal',n);setV(o,v+n.reshape(-1,3)*.0012)
    for m_ in bpy.data.materials:                             # skin and hair: matt, so the painter has something quiet to work with
        if m_.use_nodes and m_.name.split('.')[0].endswith(('head','opacity','_body')):
            for b in m_.node_tree.nodes:
                if b.type=='BSDF_PRINCIPLED':b.inputs['Roughness'].default_value=.6;b.inputs['Specular IOR Level'].default_value=.25;b.inputs['Metallic'].default_value=0
    survey()
def turn(os_,Rm):
    c=Vector(J['Head']);M=Matrix.Translation(c)@Matrix(Rm.tolist()).to_4x4()@Matrix.Translation(-c)
    for o in os_:
        if o.matrix_basis!=Matrix():M_=o.matrix_basis.copy();o.data.transform(M_);o.matrix_basis=Matrix()
        o.data.transform(M)
def headlocal(*fs):
    """build things for his head as if he looked straight ahead, then turn them with it"""
    hs=[pc[k] for k in('head','hairO') if k in pc];turn(hs,HROT.T);n0=set(o.name for o in O);[f() for f in fs];turn([o for o in O if o.name not in n0 and o.type in('MESH','CURVE')]+[pc[k] for k in('head','hairO') if k in pc],HROT)
def oneside(sd,*k):
    vs=[];fs=[]
    for o in[pc[x] for x in k if x in pc]:
        n=len(vs);vs+=[tuple(map(float,x)) for x in V(o)];fs+=[tuple(n+i for i in p.vertices) for p in o.data.polygons if p.center.x*sd>0]
    return BVHTree.FromPolygons(vs,fs)
def build():
    """Give each person their own body. The base bodies all hang like a box (waist as wide as the chest), so the torso is cut again here:
    chest = how much wider than the base, waist = waist / chest, hip = hip / chest, belly = metres of round belly in front,
    limb = thickness of arms and thighs, cheek = fuller face. The neck, hands and feet stay, so the gear still fits."""
    B=dict(chest=1.,waist=.80,hip=1.,belly=0.,limb=1.,cheek=0.,seat=0.);B.update(BUILD.get(WHO,{}));cg=B['chest'];SH=.18
    tv=np.concatenate([V(pc['top']),V(pc['leg'])]);cx,cy=J['Spine1'][0],J['Spine1'][1];zs=np.linspace(Zm(.86),Zm(1.36),40);W=[];D=[]
    for z in zs:
        q=tv[abs(tv[:,2]-z)<.02];q=q[abs(q[:,0]-cx)<.25]
        if len(q)<6:W.append(np.nan);D.append(np.nan);continue
        W.append(np.ptp(np.percentile(q[:,0],[1,99])));D.append(np.ptp(np.percentile(q[:,1],[1,99])))
    f=lambda a:gaussian_filter(np.interp(range(40),[i for i in range(40) if a[i]==a[i]],[x for x in a if x==x]),2);W,D=f(np.array(W)),f(np.array(D));cw,cd=W[-4:].mean(),D[-4:].mean()
    n=(zs-zs[0])/(zs[-1]-zs[0]);rw=B['waist'];big=rw>.95 or B['hip']>1.02                  # n: 0 hip, 1 chest. the waist sits at .33 to .48, under the belt
    want=lambda r,h:np.interp(n,[0,.15,.33,.48,.78,1],[h,(h+r)/2+.03,r,r+.01,(1+r)/2+.02,1])
    fx,fy=cw*want(rw,B['hip'])/W,cd*want(rw+.03,1+(B['hip']-1)*.3)/D
    if not big:fx,fy=np.minimum(1,fx),np.minimum(1,fy)                                      # slim people are only ever taken in
    e=ss(.80,1,n);fx,fy=[gaussian_filter(q,2)*(1-e)+e for q in(fx,fy)];fy=np.minimum(fy,1.04) if BUILD.get(WHO,{}).get('hip',1)>1.1 else fy;fx,fy=np.clip(fx,.68,1.38)*cg,np.clip(fy,.68,1.28)*(1+(cg-1)*(1-e))
    print('BUILD',WHO,'waist/chest before %.2f after %.2f'%(W[16]/cw,(W*fx)[16]/cw/cg))
    SD=lambda x:np.sign(x)*(cg-1)*np.minimum(abs(x),SH)*ss(.04,.11,abs(x))                   # the shoulders step out, arms and all
    hipz=[Zm(.78),Zm(.88)]
    for k,o in pc.items():
        v=V(o);x0=v[:,0]-cx;y0=v[:,1]-cy
        if k in('top','inner','leg','skin','col'):
            lo=v[:,2]<zs[-1];a=np.interp(v[:,2],zs,fx);b=np.interp(v[:,2],zs,fy);q=np.interp(v[:,2],hipz,[0,1]);a=1+(a-1)*q;b=1+(b-1)*q
            v[:,0]=cx+np.where(lo,x0*a,x0+SD(x0));up=1-ss(0,1,(v[:,2]-zs[-1])/.10);v[:,1]=cy+y0*(1+(b-1)*np.where(lo,1,up))
            z_=(v[:,2]-Zm(1.10))/Zm(1.)*1.;fr=ss(-.02,.9,-y0/(cd/2));side=1-.45*np.clip(abs(x0)/(cw/2),0,1)**2
            v[:,1]-=B['belly']*np.exp(-(z_/np.where(z_>0,.15,.085))**2)*fr*side              # round, and it sits above the belt
            v[:,1]+=B['seat']*np.exp(-((v[:,2]-Zm(.90))/.085)**2)*ss(0,.9,y0/(cd/2))
        elif k in('slv','hand'):v[:,0]+=np.sign(x0)*(cg-1)*SH
        if k=='head' and B['cheek']:                                                         # a fuller face: cheeks and jaw, not the eyes, nose or mouth
            hx=v[:,0]-J['Head'][0];z_=v[:,2]-J['Head'][2];g=np.exp(-((z_-.035)/.045)**2);w=ss(.022,.055,abs(hx));v[:,0]+=np.sign(hx)*B['cheek']*g*w*(v[:,1]<J['Head'][1]+.03);v[:,1]-=.35*B['cheek']*np.exp(-((z_+.005)/.03)**2)*ss(0,.05,J['Head'][1]-v[:,1])
        setV(o,v)
    for k in J:
        if any(t in k for t in('UpperArm','Forearm','Hand','Finger','Clavicle')):J[k]=J[k]+A3((1 if k[0]=='L' else -1)*np.sign(J['L Hand'][0]-cx)*(cg-1)*SH*(.5 if 'Clav' in k else 1),0,0)
    if B['limb']!=1:
        def thick(o,P,t0,t1,g0,g1,sel):                                                       # push out from the bone, fading in and out along it
            v=V(o);P=[np.array(p) for p in P];best=np.full(len(v),9.);foot=np.zeros_like(v);t_=np.zeros(len(v))
            for i in range(len(P)-1):
                d=P[i+1]-P[i];t=np.clip((v-P[i])@d/(d@d),0,1);c=P[i]+t[:,None]*d;q=np.linalg.norm(v-c,axis=1);m=q<best;best[m]=q[m];foot[m]=c[m];t_[m]=i+t[m]
            g=np.interp(t_,[t0,t1,1.,1.9],[1,g0,(g0+g1)/2,g1]);g=np.where(sel(v),g,1);setV(o,foot+(v-foot)*g[:,None])
        g=B['limb'];g2=1+(g-1)*.25
        for s_ in('L','R'):
            sg=np.sign(J[s_+' Hand'][0]-cx);sel=lambda v:(v[:,0]-cx)*sg>0
            if 'slv' in pc:thick(pc['slv'],[J[s_+' '+k] for k in('UpperArm','Forearm','Hand')],.12,.45,g,g2,sel)
            thick(pc['leg'],[J[s_+' '+k] for k in('Thigh','Calf','Foot')],.02,.28,g,g2,lambda v:sel(v)&(v[:,2]<Zm(.93)))
def survey():
    """measure the body once, so everything after can be forged and cut to it"""
    global T_,H_,W_,AR,LG,tb
    g=lambda *k:tree(*[pc[x] for x in k if x in pc]);tb=g('top','slv','leg')
    c=J['Spine1'];cz=lambda V_:(lambda a,z,off=0:V_(a,Zm(z),off))
    T_=cz(Vert(g('top','inner'),J['Neck'][0]*.5,.005,Zm(.90),Zm(1.50),mx=5));H_=cz(Vert(g('top','leg'),0,0,Zm(.60),Zm(1.10),sm=(4,3),mx=9));W_=cz(Vert(g('top','slv','inner'),0,.01,Zm(.86),Zm(1.56),na=120,nt=60,sm=(3.5,1.2),mx=(9,3)))
    global HB;hb=cz(Vert(g('top','leg'),0,0,Zm(.94),Zm(1.16),sm=(4,1),mx=(5,1)));HB=lambda a,z:hb(a,min(max(z,.95),1.15))
    AR={};LG={}
    for sd,s in((1,'L'),(-1,'R')):
        U,F,Hn=[J[s+' '+k] for k in('UpperArm','Forearm','Hand')];AR[sd]=Surf(g('slv' if 'slv' in pc else 'top','hand'),[U,F,Hn],(0,-1,0),(sd,0,0),start=.13)
        K,A_=J[s+' Calf'],J[s+' Foot'];LG[sd]=Surf(oneside(sd,'leg','sho'),[J[s+' Thigh'],K,A_],(0,-1,0),(sd,0,0),start=.13)
def neckring(z0,z1,o0,o1):
    """round his neck, clear of it"""
    N=Vert(tree(*[pc[k] for k in('head','top','col','inner') if k in pc]),J['Neck'][0],J['Neck'][1]-.004,Zm(1.44),Zm(1.60),start=.13,sm=(5,3),mx=5);return lambda a,t,off=0:(lambda q:(q[0]+A3(0,.006*np.cos(a)*(1 if abs((a+np.pi)%P2-np.pi)<1.2 else 0),0),q[1]))(N(a,Zm(z0+(z1-z0)*t),o0+(o1-o0)*t+off))
def gaiter(m,z0=1.44,z1=1.560,o=.004):
    f=neckring(z0,z1,o+.004,o);nu,nv=80,10;g=[f(P2*i/nu,k/(nv-1))[0] for i in range(nu) for k in range(nv)];q=mk('gait',g,[(i*nv+k,i*nv+k+1,((i+1)%nu)*nv+k+1,((i+1)%nu)*nv+k) for i in range(nu) for k in range(nv-1)],[m]);norm(q);apply(q,'SOLIDIFY',thickness=.003,offset=0);[tube('gaR',[f(a,t,.002)[0] for a in np.linspace(0,P2,60)[:-1]],.0028,m,closed=True) for t in(.35,.6,.85,1.)]
# ---------------- cloth
def collar(m,h=.062,gap=.22,o=.010,flare=.012,rune=True,lining=None,z=1.468):
    f=neckring(z,z+h,o,o+flare);nu,nv=121,9;g=np.array([[f(gap*(1-.0*k)+(P2-2*gap)*i/(nu-1),k/(nv-1))[0]+A3(0,0,.010*np.cos((P2)*i/(nu-1))*0) for k in range(nv)] for i in range(nu)]);g=gaussian_filter(g,(1.5,0,0),mode='nearest')
    q=mk('collarN',g.reshape(-1,3),[(i*nv+k,i*nv+k+1,(i+1)*nv+k+1,(i+1)*nv+k) for i in range(nu-1) for k in range(nv-1)],[m,lining or lin])
    if np.mean([np.dot(p.normal[:2],np.array(p.center[:2])-J['Neck'][:2])>0 for p in q.data.polygons])<.5:q.data.flip_normals()
    apply(q,'SOLIDIFY',thickness=.0055,offset=-1,material_offset=1,material_offset_rim=0);tube('cltr',np.concatenate([g[0,:],g[:,-1],g[-1,::-1]]),.0014,thread)
    if rune:s=sheet(g,.0022);[band('rnC',lambda u,w:s(a+(.36)*u,.18+.66*w),.36*np.linalg.norm(np.diff(g[:,4],axis=0),axis=1).sum(),h*.62,silk,90) for a in(.04,.60)]
    return g
def skirt(m,hem,gap=.5,wid=1.,zw=1.036,rune=None,edge=False,lining=None,wind=1.,ragged=0,lap=0,name='tails'):
    """the lower half of a coat: pinned at the belt, a few heavy folds, clear of the legs"""
    NU,NV=360,90;AA=np.linspace(gap,P2-gap+lap,NU);G=np.zeros((NU,NV,3));fr=np.random.default_rng(len(WHO)*7+len(FIT));cs=np.sort(fr.uniform(.6,5.7,8));F=[(c,fr.uniform(.16,.25),fr.uniform(.022,.044),fr.uniform(0,.12)) for c in cs];L=zw-hem;lt=tree(*[pc[k] for k in('leg','sho','hand') if k in pc and k!='hand'])
    zz=np.linspace(Zm(zw),Zm(hem),NV);LR=np.zeros((60,NV))
    for i in range(60):
        a=i/60*P2;d=Vector((np.sin(a),-np.cos(a),0))
        for k in range(NV):h=lt.ray_cast(Vector((0,0,zz[k]))+d*.7,-d);LR[i,k]=.7-h[3] if h[0] else 0
    LR=gaussian_filter(maximum_filter(LR,size=(5,7),mode=('wrap','nearest')),(1.5,2),mode=('wrap','nearest'))
    for i,a in enumerate(AA):
        r0=np.linalg.norm(HB(a,zw)[0][:2]);e=np.exp(-min(i,NU-1-i)/30.);u_=i/(NU-1)
        for k in range(NV):
            t=k/(NV-1);q=L/.7;r=r0+.006+(.040*ss(0,.2,t)+.060*t*q)*wid+q*sum(1.1*h*ss(t0,1,t)*(np.exp(-((a-c)/w)**2)*1.5-.12) for c,w,h,t0 in F)*wid**.5+.0035*np.sin(a*15+5*t)*t+e*.035*t**2*q
            lr=LR[int(a/P2*60)%60,k]+.014+max(0,.050*np.cos(a)-.055*np.sin(a))*t**2*q*wind;r=np.logaddexp(r*90,lr*90)/90
            if k and BUILD.get(WHO,{}).get('hip',1)>1.1:r=max(r,r_+.0006)      # cloth hangs from the fullest point, it never tucks back in under it
            r_=r
            r-=.008*ss(P2-gap-.02,P2-gap+.15,a)*(lap>0);z=zz[k]+(.020*t*t*np.sin(a+.6)+ragged*t**6*(np.sin(a*23)*.5+np.sin(a*41+1)*.5+np.sin(a*9)))*1;G[i,k]=[r*np.sin(a)+.055*t**2*q*wind,-r*np.cos(a)*(1+.06*t)+.050*t**2*q*wind,z]
    if BUILD.get(WHO,{}).get('hip',1)>1.1:                   # a soft line from belt to hem, no shelf
        R_=np.linalg.norm(G[:,:,:2],axis=2);S_=np.maximum(gaussian_filter(R_,(3,13),mode='nearest'),R_-.016);w_=ss(0,.12,np.linspace(0,1,NV))[None,:];G[:,:,:2]*=((R_*(1-w_)+S_*w_)/R_)[:,:,None]
    G=gaussian_filter(G,(1.4,1.4,0),mode='nearest');o=mk(name,G.reshape(-1,3),[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)],[m,lining or lin])
    if np.mean([np.dot(p.normal[:2],p.center[:2])>0 for p in o.data.polygons])<.5:o.data.flip_normals()
    apply(o,'SOLIDIFY',thickness=.0065,offset=-1,material_offset=1,material_offset_rim=0);s=sheet(G,.0022)
    if rune:Lh=np.linalg.norm(np.diff(G[:,int(NV*.9)],axis=0),axis=1).sum();hh=rune/ (Zm(zw)-Zm(hem));band('rnH',lambda u,w:s(.012+.976*u,.965-hh*w),Lh,rune,silk,360)
    if edge:
        for s0,sg in((.012,1),(.988,-1)):band('rnE',lambda u,w:s(s0+sg*(.006+.045*(w if sg>0 else 1-w)),.08+.76*u),.76*(Zm(zw)-Zm(hem)),.048,silk,140)
    for E_ in(G[1,3:-1],G[-2,3:-1]):tube('tlE',E_,.0020,thread)
    return G
def cape(m,a0,a1,z1,lining=None,o=.012,rune=None,name='cloak',ragged=0,z0=1.535,flare=1.,trim=True,sweep=.28):
    """hangs from the shoulders, over the arms. z1(u) is how low it falls along its width"""
    NU,NV=240,80;G=np.zeros((NU,NV,3));aa=np.linspace(a0,a1,NU)
    for i,a in enumerate(aa):
        u=i/(NU-1);z1_=z1(u) if callable(z1) else z1
        for k in range(NV):
            t=(k/(NV-1))**1.35;z=z0+(z1_-z0)*t;a=aa[i]+sweep*t**.8*((1-u)**5-u**5);p,d=W_(a,max(z,.92),o+.012*t);p=p.copy();p[2]=Zm(z);L=z0-z1_;fo=.022*t**1.2*np.sin(a*9+np.sin(a*4)*1.6)*min(1,L*1.3)+.012*t*np.sin(a*5+1);G[i,k]=p+d*(fo+(.02+.05*L)*t*flare)+A3(.03*t*t*L,.05*t*t*L,.012*np.sin(a*9)*t*t+ragged*t**6*(np.sin(a*31)+np.sin(a*17+1)+.7*np.sin(a*53)))
    G=gaussian_filter(G,(1.3,1.8,0),mode='nearest');q=mk(name,G.reshape(-1,3),[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)],[m,lining or m])
    if np.mean([np.dot(p.normal[:2],p.center[:2])>0 for p in q.data.polygons])<.5:q.data.flip_normals()
    apply(q,'SOLIDIFY',thickness=.006,offset=-1,material_offset=1 if lining else 0,material_offset_rim=0)
    if rune:s=sheet(G,.0024);Lh=np.linalg.norm(np.diff(G[:,int(NV*.9)],axis=0),axis=1).sum();Lz=np.linalg.norm(np.diff(G[NU//2],axis=0),axis=1).sum();band('rnK',lambda u,w:s(.02+.96*u,.96-rune/Lz*w),Lh,rune,silk,300)
    if trim:tube('ckE',np.concatenate([G[0,2:],G[1:,-1],G[-1,2:-1][::-1]]),.0018,thread)
    return G
def belt(m=lea,z=1.034,w=.050,buckle=polish,o=.010):
    global bp,dr
    an=np.linspace(0,P2,121);br=np.array([np.linalg.norm(HB(a,z)[0][:2]) for a in an])+o*.6
    for o_ in O:
        if o_.name.startswith(('tails','frt')):
            bt=tree(o_)
            for i,a in enumerate(an):
                for dz in((-.008,) if o_.name.startswith('tails') else(.030,.012,-.008,-.026)):
                    h=bt.ray_cast(Vector((np.sin(a)*.6,-np.cos(a)*.6,Zm(z)+dz)),Vector((-np.sin(a),np.cos(a),0)))
                    if h[0]:br[i]=max(br[i],min(.6-h[3]+.003,br[i]+.03))
    br=gaussian_filter(br,2,mode='wrap');rad=lambda a:np.interp(a%P2,an,br);bp=lambda a,o=0,zz=z:A3((rad(a)+o)*np.sin(a),-(rad(a)+o)*np.cos(a),Zm(zz));dr=lambda a:A3(np.sin(a),-np.cos(a),0)
    ribbon('belt',[bp(a) for a in an],[dr(a) for a in an],w,.005,m);[ribbon('bst',[bp(a,.0052)+A3(0,0,q*(w/2-.005)) for a in an],[dr(a) for a in an],.0024,.0010,rimI) for q in(-1,1)]
    if buckle:c=bp(0,.007);[tbox('bk',c+A3(x0,0,z0_),c+A3(x1,0,z1_),.006,.006,.006,.006,buckle,up=(0,-1,0),bev=.001) for x0,z0_,x1,z1_ in((-.026,.030,.026,.030),(-.026,-.030,.026,-.030),(-.026,-.03,-.026,.03),(.026,-.03,.026,.03),(0,-.03,0,.03))]
def sash(m,z=1.05,n=4,w=.026):
    nb=[x.name for x in S.collection.objects if x.name.split(".")[0]=="bk"];[bpy.data.objects.remove(bpy.data.objects[q]) for q in nb]      # the sash covers the buckle
    for k in range(n):ribbon('sash',[bp(a,.002+.0008*k,z-.016*k+.008*np.sin(a*2+k)) for a in np.linspace(0,P2,121)],[dr(a) for a in np.linspace(0,P2,121)],w,.004,m)
def baldric(m,sd=1,w=.050,o=.010,buckle=True,th=.004):
    """a strap or a sash from one shoulder to the other hip, front and back"""
    for f in(1,-1):
        P,Nn=[],[]
        for t in np.linspace(0,1,46):
            x=sd*(.115-.27*t);z=1.475-.43*t;h=None;z_=Zm(z);tr=BTR();y=-.6*f;q=tr.ray_cast(Vector((x*kX,y,z_)),Vector((0,f,0)));
            if q[0]:P.append(np.array(q[0][:])+np.array(q[1][:])*o*np.sign(-f*q[1][1]));Nn.append(np.array(q[1][:])*np.sign(-f*q[1][1]))
        P=gaussian_filter(np.array(P),(2.5,0),mode='nearest');Nn=gaussian_filter(np.array(Nn),(3,0),mode='nearest');ribbon('bald',P,Nn,w,th,m)
    P=[W_(a,1.0,0)[0] for a in(0,)]
kX=1.
def BTR():return tree(*[o for o in O if o.type=='MESH' and o.name.split('.')[0] in('top','inner','tails','brs','ab0','ab1','ab2','belt','col','frt')])
def cuff(m,sd,t0=1.52,t1=1.86,o=.006,rune=True,lining=None,flare=.010,trim=thread):
    p=plate('cuff',AR[sd],0,np.pi*.999,t0,t1,o,m,.004,dome=0,rim=False,nu=61,nv=9,flare=flare);tube('cufE',[AR[sd](a,t0,o+.002)[0] for a in np.linspace(0,P2,50)[:-1]],.0016,trim,closed=True);
    if rune:on_plate('rnF',p,-.98,.98,.22,.86,silk,n=120)
def sleeves(m,o=.020,t0=.75,t1=2.02):
    """wide robe sleeves"""
    for sd in(1,-1):
        A=AR[sd];nu,nv=80,24;g=np.zeros((nu,nv,3))
        for i in range(nu):
            for k in range(nv):t=k/(nv-1);a=i/(nu-1)*P2;p,d=A(a,min(t0+(t1-t0)*t,1.98),.006+o*t*2.4+.006*np.sin(a*5+2)*t);g[i,k]=p+A3(0,.02*t,-.045*t*t)
        q=mk('wslv',g.reshape(-1,3),[(i*nv+k,i*nv+k+1,(i+1)*nv+k+1,(i+1)*nv+k) for i in range(nu-1) for k in range(nv-1)],[m,lin]);norm(q);apply(q,'SOLIDIFY',thickness=.005,offset=1,material_offset=1,material_offset_rim=0);tube('wsE',g[:-1,-1],.0018,thread,closed=True);s=sheet(g,.003);
        c_=AR[sd](0,1.8)[0];d1=s(0,.8)-c_;band('rnW',lambda u,w:s(.99*u+.005,.95-.16*w)+0*d1,np.linalg.norm(np.diff(g[:,-3],axis=0),axis=1).sum(),.045,silk,140)
def wraps(m,sd,t0=1.10,t1=1.95,n=8,o=.003,w=.028):
    ph=np.linspace(0,P2*n,30*n);ribbon('aw',[AR[sd](x+sd,t0+(t1-t0)*x/ph[-1],o)[0] for x in ph],[AR[sd](x+sd,t0+(t1-t0)*x/ph[-1])[1] for x in ph],w,.0022,m)
def legwraps(m,sd,t0=1.12,t1=1.86,n=9,o=.003):
    ph=np.linspace(0,P2*n,30*n);ribbon('lw',[LG[sd](x,t0+(t1-t0)*x/ph[-1],o)[0] for x in ph],[LG[sd](x,t0+(t1-t0)*x/ph[-1])[1] for x in ph],.036,.0026,m)
def scarf(m,n=4,r=.018,z=1.535,lim=.115):
    N=Vert(tree(*[pc[k] for k in('top','head','col','inner') if k in pc]),J['Neck'][0],J['Neck'][1],Zm(1.38),Zm(1.60),start=.35,sm=(4,3),mx=9)
    for k in range(n):
        zz=z-.021*k;c=J['Neck']*A3(1,1,0);l=np.array([N(a,Zm(zz)+.010*np.sin(a*3+k*2)-.018*np.cos(a)*(k/3),.012+.010*k)[0] for a in np.linspace(0,P2,80)[:-1]]);d=l[:,:2]-c[:2];q=np.linalg.norm(d,axis=1);l[:,:2]=c[:2]+d*np.minimum(1,(lim+.020*k)/q)[:,None];tube('cowl%d'%k,gaussian_filter(l,(2.5,0),mode='wrap'),r-.001*k,m,closed=True)
# ---------------- iron
def cuirass(m=iron,glow=False,low=2,ridge=.008):
    g=lo if glow else None;q=dict(rim=True);plate('brs',T_,0,1.30,1.445,1.235,.013,m,bot=-.028,top=-.040,dome=.012,ridge=ridge,nu=57,nv=25,glow=g)
    for k,(z0,z1) in enumerate(((1.262,1.180),(1.206,1.128),(1.152,1.072))[:low]):plate('ab%d'%k,T_,0,1.22-.03*k,z0,z1,.0105-.0020*k,m,bot=-.016,dome=.005,ridge=ridge*.5,nu=45)
    plate('bak',T_,np.pi,1.26,1.450,1.215,.012,m,bot=-.035,dome=.010,ridge=.006,nu=49,nv=23)
def pauldron(sd,n=3,m=iron,big=1.,rune=True):
    s='L' if sd>0 else 'R';U=J[s+' UpperArm'];D=Dome(tree(*[pc[k] for k in('top','slv') if k in pc]),U+A3(-sd*.012,0,-.02),(sd*.60,0,.80))
    for k,(a,b,h) in enumerate(((1.30,1.70,2.0),(.98,1.42,2.1),(.50,1.10,2.75))[3-n:]):
        c0=0 if sd>0 else 0;p=plate('pl%d'%k,D,c0,h,a*big,b*big,.012+.006*k,m,bot=.07,dome=.006,ridge=.004,nu=57,flare=.008)
        if rune:on_plate('rnP',p,-.80,.80,.42,.80,inlay)
    plate('plC',D,0,np.pi*.999,.002,.74*big,.018+.006*n,m,dome=.0,nu=65,nv=15,rim=False,flare=-.012);tube('plCr',[D(a,.74*big,.008+.006*n)[0] for a in np.linspace(0,P2,73)[:-1]],.0026,rimI,closed=True)
def vambrace(sd,m=iron,rune=False,t0=1.18,t1=1.84):
    p=plate('vm',AR[sd],np.pi/2-.2,1.7,t0,t1,.010,m,dome=.006,ridge=.006,bot=.04);[ribbon('vs',[AR[sd](x,t,.018 if abs(x-1.37)<1.75 else .006)[0] for x in np.linspace(0,P2,50)],[AR[sd](x,t)[1] for x in np.linspace(0,P2,50)],.014,.0025,lea) for t in(t0+.14,t1-.16)]
    if rune:on_plate('rnV',p,-.8,.8,.62,.92,inlay)
def greave(sd,m=iron,knee=True):
    plate('gr',LG[sd],.05,1.45,1.14,1.74,.010,m,dome=.006,ridge=.010,bot=.05,nv=23)
    if knee:plate('kn',LG[sd],.05,1.0,.89,1.10,.014,m,dome=.016,ridge=.008,nv=17)
def front(x,z,names=None):
    al=tree(*[o for o in O if o.type=='MESH' and o.name.split('.')[0] in('top','inner','tails','brs','ab0','ab1','ab2','belt','col','cloak','collarN','frt','gait','coat','yoke','shawl')]);h=al.ray_cast(Vector((x,-1,Zm(z))),Vector((0,1,0)));n=np.array(h[1][:]);n=n*np.sign(-n[1]);return np.array(h[0][:]),n
def lockat(x,z,st=0,r=.020):p,n=front(x,z);n=n*.6+A3(0,-.4,0);lock(p+n/np.linalg.norm(n)*.004,n,st,r)
def buttons(x=.045,z0=1.43,z1=1.09,n=6,m=polish,r=.0075):
    for z in np.linspace(z0,z1,n):
        p,q=front(x*kX,z);bpy.ops.mesh.primitive_uv_sphere_add(segments=14,ring_count=8,radius=r,location=tuple(p+q*.002));bpy.context.object.data.materials.append(m)
def placket(x=.045,z0=1.45,z1=1.05):
    P=[front((x-.022)*kX,z) for z in np.linspace(z0,z1,30)];tube('plk',gaussian_filter(np.array([p+n*.0016 for p,n in P]),(1.5,0),mode='nearest'),.0018,thread)
# ---------------- Skree's feather: given by the Warden, never issued
i_=SRC.index("def mcol()");FE=SRC[i_:SRC.index("C=np.array([-.150",i_)];exec(FE)
def feathers(L):
    fv.clear();ff.clear();fcol.clear()
    for a in L:feather(*a)
    o=mk('mantle',list(fv),list(ff),[fm]);c=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT');c.data.foreach_set('color',np.concatenate([np.array(fcol),np.ones((len(fcol),1))],1).ravel());o.modifiers.new('s','SOLIDIFY').thickness=.0006
def onefeather(p,d,n,L=.20,k=1):L=L*1.35;feathers([(np.array(p),np.array(d,float),np.array(n,float),L,.036,2,-.05,0),(np.array(p)+np.array(n)*.003,np.array(d,float)+A3(.12,0,.05),np.array(n,float),L*.62,.028,1,-.05,.05)]);bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.012,location=tuple(np.array(p)+np.array(n)*.006));bpy.context.object.data.materials.append(polish)
# ---------------- things they carry
def handpt(s):
    H,F=J[s+' Hand'],J[s+' Forearm'];d=(H-F)/np.linalg.norm(H-F);return H+d*.085*1.,d
def spear(s='R',top=2.25,pen=False,lean=(.03,.0)):
    p,d=handpt(s);sd=1 if s=='L' else -1;p=p+A3(-sd*.0,-.030,-.004);B=A3(p[0]+sd*.01,p[1]-.02,0.01);T=p+(p-B)/np.linalg.norm(p-B)*(top-p[2]);ax=(T-B)/np.linalg.norm(T-B);L=np.linalg.norm(T-B);at=lambda t:B+ax*t
    lathe('spS',at(.03),at(L),[(0,.012),(.5,.0135),(1,.012)],wood);lathe('spB',at(0),at(.10),[(0,.004),(.5,.013),(1,.016)],iron);[lathe('spR',at(t),at(t+.035),[(0,.0155),(.2,.018),(.8,.018),(1,.0155)],polish) for t in(.70,1.35,L-.06)]
    u=A3(1,0,0);u=u-(u@ax)*ax;u/=np.linalg.norm(u);v=np.cross(ax,u);pr=[(0,.012),(.05,.040),(.10,.034),(.30,.024),(.40,.0)];vs=[]
    for t,w in pr:
        for a,b in((1,0),(0,.22),(-1,0),(0,-.22)):vs.append(at(L+t)+u*a*w+v*b*max(w,.008))
    o=mk('spH',vs,[(i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j) for i in range(4) for j in range(4)]+[(3,2,1,0)],[polish]);norm(o);flat(o,20);[tube('spG',[at(L+t)+v*q*(.0095 if t<.12 else .0075) for t in np.linspace(.03,.26,8)],.0022,mid) for q in(-1,1)]
    ribbon('spw',[at(p[2]-.12+.012*k/4)+(u*np.cos(k*.9)+v*np.sin(k*.9))*.0145 for k in range(90)],[u*np.cos(k*.9)+v*np.sin(k*.9) for k in range(90)],.012,.002,lea)
    if pen:
        nu,nv=26,40;g=np.array([[at(L-.05-.012*i/25)+A3(sd*(.014+.0*i),0,0)*0+A3(sd*(.014+.15*i/25*1),.03*np.sin(k/39*5+i/25*2)*(k/39),-(k/39)*.62-.02*i/25-(.10*abs(i/25-.5)*-1 if k==39 else 0)) for k in range(nv)] for i in range(nu)]);q=mk('pen',g.reshape(-1,3),[(i*nv+k,i*nv+k+1,(i+1)*nv+k+1,(i+1)*nv+k) for i in range(nu-1) for k in range(nv-1)],[lin]);q.modifiers.new('s','SOLIDIFY').thickness=.003
def rifle(A,B,up,pref=''):
    """the long rifle: the Warden's pattern, made for somebody else"""
    n0=set(o.name for o in O);t=ARM[ARM.index("nR=set(o.name for o in O);M0,M1"):ARM.index("hx=bp(1.80")];t=t[t.index("rl=np.linalg"):t.index("for o in list(O):")]
    g=dict(globals());M0,M1=np.array(A,float),np.array(B,float);rd=(M1-M0)/np.linalg.norm(M1-M0);ru=np.array(up,float);ru=ru-(ru@rd)*rd;ru/=np.linalg.norm(ru);rs=np.cross(rd,ru)
    t=t.replace("ru=np.cross(rd,[0,1.,0]);ru/=np.linalg.norm(ru);","").replace("A3(0,y,0)","rs*y").replace("A3(0,1,0)","rs");g.update(M0=M0,M1=M1,rd=rd,ru=ru,rs=rs);
    for a in("rfv","rlt","rmv","rmg2"):pass
    exec(t.replace(",hi,",",lo,").replace("mid if k<3 else hi","lo"),g)
def auto(s='R'):
    """the short automatic, hanging in the hand"""
    HR,FR=J[s+' Hand'],J[s+' Forearm'];t=ARM[ARM.index("gz=A3(-.06,-.40,-.92)"):ARM.index(HDR+"the mark on his back")];t="\n".join(l for l in t.split("\n") if "[tube('gwr'" not in l)
    if s=='L':t=t.replace("gz=A3(-.06","gz=A3(.06").replace("gh=A3(-.10","gh=A3(.10")
    import re;exec(re.sub(r',(hi|mid)\b',',lo',t),dict(globals(),HR=HR,FR=FR))
def blade(A,B,m=iron,w=.036,grip=.24,curve=.02,name='bl',gm=None,guard=True,up=(0,1,0)):
    """in its sheath, handle at A"""
    A,B=np.array(A,float),np.array(B,float);T=(B-A);L=np.linalg.norm(T);T/=L;u=np.array(up,float);u=u-(u@T)*T;u/=np.linalg.norm(u);s=np.cross(T,u);pt=lambda t:A+T*t+s*curve*np.sin(np.pi*np.clip((t-grip)/(L-grip),0,1))
    ribbon(name+'S',[pt(t) for t in np.linspace(grip,L,26)],[u]*26,w,.016,m);[ribbon(name+'R',[pt(t) for t in np.linspace(q,q+.03,4)],[u]*4,w+.008,.021,rimI) for q in(grip,L-.05)];tube(name+'H',[pt(t) for t in np.linspace(0,grip-.012,10)],.0130,lea)
    ribbon(name+'W',[pt(.01+(grip-.03)*k/110)+(u*np.cos(k*.55)+s*np.sin(k*.55))*.0136 for k in range(110)],[u*np.cos(k*.55)+s*np.sin(k*.55) for k in range(110)],.009,.0018,gm or thread)
    if guard:tbox(name+'G',pt(grip-.010),pt(grip+.002),.070,.070,.030,.030,polish,up=u,bev=.004)
    rod(name+'P',pt(-.012),pt(.004),.0155,polish)
def glasses(m=None):
    hd=pc['head'];v=V(hd);nz=v[(abs(v[:,0]-J['Head'][0])<.03)];nz=nz[(nz[:,2]>J['Head'][2])&(nz[:,2]<J['Head'][2]+.10)];tip=nz[nz[:,1].argmin()];ez=tip[2]+.038;tr=tree(hd);m=m or steel;cx=tip[0]
    y=[tr.ray_cast(Vector((cx+s*.033,-1,ez)),Vector((0,1,0)))[0][1] for s in(-1,1)];yb=min(min(y)-.012,tr.ray_cast(Vector((cx,-1,ez-.004)),Vector((0,1,0)))[0][1]-.003)
    gl=mat('glass',(.35,.40,.46),.05,.8);gl.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.16
    for s in(-1,1):
        c=A3(cx+s*.0335,yb+.001,ez-.002);tube('gls',[c+A3(np.cos(a)*.0215,abs(np.cos(a))*0+.0,np.sin(a)*.0185) for a in np.linspace(0,P2,40)[:-1]],.0013,m,closed=True)
        tube('glsT',[c+A3(s*.0215,0,.004),c+A3(s*.036,.012,.005),A3(cx+s*.076,yb+.060,ez+.004),A3(cx+s*.079,yb+.110,ez-.004)],.0013,m)
    tube('glsB',[A3(cx-.0125,yb,ez),A3(cx,yb-.003,ez+.004),A3(cx+.0125,yb,ez)],.0014,m)
def book(c,x,up,w=.115,h=.155,t=.034,m=None,ribbonc=True):
    """the book: iron corners, a strap, a crimson marker"""
    c,x,up=[np.array(q,float) for q in(c,x,up)];x/=np.linalg.norm(x);up=up-(up@x)*x;up/=np.linalg.norm(up);n=np.cross(x,up);m=m or mat('cover',(.030,.012,.013),.6,.4,0,(1,)*4,.4,60,.3);tbox('bkP',c-x*w*.47,c+x*w*.47,h*.95,h*.95,t*.8,t*.8,bone,up=n,bev=.002)
    for s in(-1,1):
        tbox('bkC',c-x*w/2+n*s*t*.45,c+x*w/2+n*s*t*.45,h,h,.005,.005,m,up=n,bev=.0015)
        for a in(-1,1):
            for b in(-1,1):tbox('bkI',c+x*a*(w/2-.016)+up*b*(h/2-.008)+n*s*t*.52,c+x*a*(w/2+.001)+up*b*(h/2-.008)+n*s*t*.52,.018,.018,.004,.004,polish,up=n,bev=.001)
    tbox('bkS',c-x*w/2,c-x*(w/2-.006),h,h,t,t,m,up=n,bev=.002);tbox('bkB',c+up*h*.51,c-up*h*.51,.016,.016,t*1.06,t*1.06,lea,up=n,bev=.002);lock(c+n*t*.56*np.sign(-n[1] or 1),n*np.sign(-n[1] or 1),0,.012)
    if ribbonc:ribbon('bkM',[c-up*(h/2+.01+.07*q)+x*(.02+.01*np.sin(q*4)) for q in np.linspace(-.1,1,14)],[n]*14,.010,.0012,lin)
def chainl(A,B,sag=.03,m=iron,r=.0065):
    A,B=np.array(A,float),np.array(B,float);n=int(np.linalg.norm(B-A)*1.1/(r*1.5))
    for i in range(n):
        t=i/n;p=A+(B-A)*t-A3(0,0,sag*4*t*(1-t));d=(B-A)-A3(0,0,sag*4*(1-2*t));d/=np.linalg.norm(d);s=np.cross(d,[0,1.,.1]);s/=np.linalg.norm(s);u=np.cross(d,s);s=s if i%2 else u;tube('ch',[p+d*np.cos(q)*r+s*np.sin(q)*r*.6 for q in np.linspace(0,P2,12)[:-1]],.0013,m,closed=True)
def pouch(a,z=.985,m=hide,w=.058,h=.066):c=bp(a,.022,z);x=A3(np.cos(a),np.sin(a),0);tbox('pch',c-x*w/2,c+x*w/2,.034,.034,h,h,m,up=(0,0,1),bev=.008);tbox('pcf',c-x*(w/2+.001)+A3(0,0,h*.28),c+x*(w/2+.001)+A3(0,0,h*.28),.038,.038,h*.5,h*.5,lea,up=(0,0,1),bev=.006)
def bag(sd,z=.86,m=hide,w=.26,h=.20):
    a=sd*1.45;c=H_(a,max(z,.80),.075)[0];c[2]=Zm(z);x=A3(np.cos(a),np.sin(a),0);tbox('bagB',c-x*w/2,c+x*w/2,.085,.085,h,h*1.02,m,up=(0,0,1),bev=.022);tbox('bagF',c-x*(w/2+.002)+dr(a)*.004+A3(0,0,h*.18),c+x*(w/2+.002)+dr(a)*.004+A3(0,0,h*.18),.090,.090,h*.62,h*.62,lea,up=(0,0,1),bev=.020);[tbox('bagS',c+x*q*w*.3+dr(a)*.046+A3(0,0,h*.35),c+x*q*w*.3+dr(a)*.050-A3(0,0,h*.28),.018,.018,.006,.006,wood,up=dr(a),bev=.002) for q in(-1,1)]
def cup(s='R',m=None,r=.036,h=.062,liquid=(.16,.075,.03)):
    p,d=handpt(s);m=m or bone;sd=1 if s=='L' else -1;c=p+A3(-sd*.028,-.045,.020);lathe('cup',c-A3(0,0,h/2),c+A3(0,0,h/2),[(0,r*.62),(.08,r*.72),(.5,r*.95),(1,r),(1,r*.90),(.86,r*.86)],m);lathe('cupL',c+A3(0,0,h*.30),c+A3(0,0,h*.34),[(0,r*.86),(1,r*.86)],mat('soup',liquid,.3,.5))
def hat(m=straw,r=.27,hh=.105,dz=.135,tilt=.16,rib=None):
    c=J['Head']+A3(0,-.012,dz);ax=A3(0,-np.sin(tilt),np.cos(tilt));ax/=np.linalg.norm(ax);u=A3(1,0,0);v=np.cross(ax,u);n,k=72,16;vs=[]
    for i in range(k):
        t=i/(k-1);rr_=.02+(r-.02)*t;zz=hh*(1-t)**.85-.012*t*t
        for j in range(n):a=j/n*P2;vs.append(c+ax*(zz+.004*np.sin(a*3)*t)+(u*np.cos(a)+v*np.sin(a))*rr_)
    q=mk('hat',vs,[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k-1) for j in range(n)]+[tuple(range(n))],[m]);apply(q,'SOLIDIFY',thickness=.005);[tube('hatR',[c+ax*(hh*(1-t)**.85-.012*t*t+.003)+(u*np.cos(a)+v*np.sin(a))*(.02+(r-.02)*t) for a in np.linspace(0,P2,73)[:-1]],.0022,m,closed=True) for t in(.2,.36,.52,.68,.84,1.)]
    if rib:tube('hatB',[c+ax*(hh*(1-.33)**.85+.004)+(u*np.cos(a)+v*np.sin(a))*(.02+(r-.02)*.33+.003) for a in np.linspace(0,P2,73)[:-1]],.006,rib,closed=True)
exec(open('crew_mask.py').read())
exec(open('crew_vanta.py').read())
exec(open('crew_people.py').read())
exec(open('crew_voice.py').read())
globals()[WHO]()
for o in list(O):
    if o.type=='EMPTY':bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/w/crew/%s_%s%s.blend'%(WHO,FIT,os.environ.get('OUT','')));print('BUILT',WHO,FIT,len(O))
