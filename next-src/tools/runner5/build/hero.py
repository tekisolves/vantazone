from kit import *
import cv2
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from mathutils.bvhtree import BVHTree
W='/home/claude/base/w/';os.makedirs(W+'tex',exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=W+'sim.blend');O=bpy.data.objects;S=bpy.context.scene;rig=O['rig']
rng=np.random.default_rng(4)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def act(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.hide_set(False);x.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
def sub(o,n):
    act(o);m=o.modifiers.new('s','SUBSURF');m.levels=n;m.boundary_smooth='PRESERVE_CORNERS';bpy.ops.object.modifier_apply(modifier='s')
def src(n):return np.array(Image.open([f for f in glob.glob(R+'*/*/Textures/'+n+'.tga')][0]).convert('RGB')).astype('f4')/255
lum=lambda a:a@np.array([.3,.59,.11],'f4')
def save(n,a):Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1')).save(W+'tex/'+n+'.png');return W+'tex/'+n+'.png'
def mat(name,col,rough=.8,emit=None,bump=None,bs=.3,spec=.35,sheen=0,fold=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF']
    if isinstance(col,str):
        t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(col);N.links.new(t.outputs[0],b.inputs['Base Color'])
    else:b.inputs['Base Color'].default_value=(*col,1)
    b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec
    if sheen:b.inputs['Sheen Weight'].default_value=sheen;b.inputs['Sheen Tint'].default_value=(1,.25,.3,1)
    if bump:
        t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(bump);t.image.colorspace_settings.name='Non-Color';u=N.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=bs;u.inputs['Distance'].default_value=.004;N.links.new(t.outputs[0],u.inputs['Height']);N.links.new(u.outputs[0],b.inputs['Normal'])
    if fold:
        g=N.nodes.new('ShaderNodeNewGeometry');mr=N.nodes.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=.44;mr.inputs['From Max'].default_value=.56;mr.inputs['To Min'].default_value=.35;mr.inputs['To Max'].default_value=2.4
        mx=N.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.clamp_result=False
        c_=b.inputs['Base Color'].links[0].from_socket;N.links.new(g.outputs['Pointiness'],mr.inputs[0]);N.links.new(mr.outputs[0],mx.inputs[7]);N.links.new(c_,mx.inputs[6]);N.links.new(mx.outputs[2],b.inputs['Base Color'])
    if emit:
        if emit is True:b.inputs['Emission Color'].default_value=(.05,.32,1,1);b.inputs['Emission Strength'].default_value=7
        else:
            t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(emit);N.links.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=6
    return m
def setmat(o,*m):
    o.data.materials.clear()
    for x in m:o.data.materials.append(x)
SR=1024
def rs(a,s=SR):return cv2.resize(a,(s,s),interpolation=cv2.INTER_AREA)
def detail(a,s=18):l=lum(a);return l/(cv2.GaussianBlur(l,(0,0),s)+.02)
yy,xx=np.mgrid[0:SR,0:SR]
weave=(.5+.5*np.sin(xx*np.pi/2.0+(yy//3%2)*np.pi)*np.sin(yy*np.pi/3))
def cloth(a,base,k=1.25,w=.05):
    d=np.clip(detail(a),.55,1.7)**k;return np.clip(base*(d*(1+w*(weave-.5)))[...,None]*np.array([.97,.98,1.06],'f4'),0,1).astype('f4')
VB=np.array([.10,.45,1.],'f4')
# ------------------------------------------------ hoodie + trousers colour, with one thread of Vanta along the seams
hood=O['hoodie'];pants=O['pants'];src0=bpy.data.libraries
torso_t=rs(src('m027_body_color'));pol_t=rs(src('m158_body_color'))
names=[m.name for m in hood.data.materials];print('MATS',names,[m.name for m in pants.data.materials])
# thread: a line on the outer sleeve, down the flank, down the outer leg (measured on the draped cloth itself)
def thread(o,field,width):
    f,m=uvmap(o,SR,field[:,None]);return np.exp(-(f[...,0]/width)**2)*m
def low(name):  # which verts belong to material slot
    return None
v=V(hood);n=len(v)
sh=np.array([.19,.02,1.44]);el=np.array([.42,.02,1.23]);wr=np.array([.595,-.075,1.045])
q=v.copy();q[:,0]=abs(q[:,0]);arm=q[:,0]>.215
d1=(el-sh)/np.linalg.norm(el-sh);d2=(wr-el)/np.linalg.norm(wr-el)
def ang(p,o0,d,up):
    r=p-o0;r=r-(r@d)[:,None]*d;up=up-(up@d)*d;up/=np.linalg.norm(up);si=np.cross(d,up);return np.arctan2(r@si,r@up),np.linalg.norm(r,axis=1)
a1,r1=ang(q,sh,d1,np.array([.6,0,.8]));a2,r2=ang(q,el,d2,np.array([.6,0,.8]))
use2=(q-el)@(d1+d2)>0;fa=np.where(use2,a2*r2,a1*r1)
# flank: line at the side of the torso
fb=(q[:,1]-.0)+.0;side=(q[:,0]>.12)&~arm
fh=np.where(arm,fa,9.);fs=np.where(side&(v[:,2]<1.12),fb,9.)
def twoTex(o,fields,texs,nm):
    """thread glow per material slot"""
    out=[]
    for s in range(len(o.data.materials)):
        d=o.copy();d.data=o.data.copy();S.collection.objects.link(d);bm=bmesh.new();bm.from_mesh(d.data);bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=s],context='FACES_ONLY');bm.to_mesh(d.data);bm.free()
        g=np.zeros((SR,SR),'f4')
        for f,wd in fields:g=np.maximum(g,thread(d,f,wd))
        bpy.data.objects.remove(d);out.append(g)
    return out
def clean(g):   # lone specks of light are baking dust, not thread
    n_,lb,st,_=cv2.connectedComponentsWithStats((g>.05).astype('u1'));keep=np.zeros(n_,bool);keep[1:]=np.maximum(st[1:,2],st[1:,3])>45;return g*keep[lb]
gh=twoTex(hood,[(fh,.0030),(fs,.0030)],None,'h')
isT=[('m027' in x) for x in names]
ms=[]
for s,t in enumerate(isT):
    c=cloth(torso_t if t else pol_t,.0125);g=clean(gh[s]);halo=cv2.GaussianBlur(g,(0,0),9)*1.2
    c=c*(1-.6*np.clip(g*2,0,1))[...,None]
    ms.append(mat('hoodie%d'%s,save('hoodie%d'%s,np.sqrt(np.clip(c,0,1))),.88,save('hoodieE%d'%s,np.clip(g[...,None]*VB+halo[...,None]*VB*.10,0,1)),save('hoodieB%d'%s,np.clip(detail(torso_t if t else pol_t)*.4,0,1)[...,None].repeat(3,2)),.25,.16,fold=1))
cu=np.array([l.uv[:] for l in O['cords'].data.uv_layers.active.data]);lo_,hi_=cu.min(0)-.002,cu.max(0)+.002;ul=hood.data.uv_layers.active.data
for p in hood.data.polygons:
    if isT[p.material_index]:
        uu=np.array([ul[i].uv[:] for i in p.loop_indices])
        if (uu>lo_).all() and (uu<hi_).all():
            for i in p.loop_indices:ul[i].uv=(ul[i].uv[0]*.5+.25+.08,ul[i].uv[1]*.5+.10)
setmatidx=[p.material_index for p in hood.data.polygons];setmat(hood,*ms);hood.data.polygons.foreach_set('material_index',setmatidx)
# trouser ends tuck in under the binding, no loose flaps
v=V(pants);sg_=np.sign(v[:,0]);lo_=v[:,2]<.36;cx_=sg_*.112;dx_=v[:,0]-cx_;dy_=v[:,1]-.012;rr_=np.hypot(dx_,dy_);cap=np.where(v[:,2]<.268,.0600,.0600+.078*ss(.268,.360,v[:,2]));k_=np.where(lo_,np.minimum(1,cap/np.maximum(rr_,1e-6)),1);v[:,0]=cx_+dx_*k_;v[:,1]=.012+dy_*k_;v[:,2]=np.where(v[:,2]<.245,.245+(v[:,2]-.245)*.25,v[:,2]);setV(pants,v)
v=V(pants);q=v.copy();q[:,0]=abs(q[:,0]);fp=np.where(q[:,0]>.125,q[:,1]-.005,9.)
gp=thread(pants,fp,.0030);gp=clean(gp);c=cloth(pol_t,.0095);halo=cv2.GaussianBlur(gp,(0,0),9)*1.2
setmat(pants,mat('pants',save('pants',np.sqrt(np.clip(c,0,1))),.85,save('pantsE',np.clip(gp[...,None]*VB+halo[...,None]*VB*.10,0,1)),save('pantsB',np.clip(detail(pol_t)*.4,0,1)[...,None].repeat(3,2)),.25,.16,fold=1))
pants.data.polygons.foreach_set('material_index',[0]*len(pants.data.polygons))
# ------------------------------------------------ SLEEVES ROLLED UP to under the elbow, crimson lining showing on the turn, his own forearms below
ROLL=.088
el3=el;fd=d2
def along(p):q=p.copy();q[:,0]=abs(q[:,0]);return (q-el3)@fd,q
bm=bmesh.new();bm.from_mesh(hood.data);bm.verts.ensure_lookup_table()
P0=np.array([v_.co[:] for v_ in bm.verts]);s_,q_=along(P0);ina=(q_[:,0]>.36);kill_=set(np.where((s_>ROLL+.030)&ina)[0].tolist())
bmesh.ops.delete(bm,geom=[v_ for v_ in bm.verts if v_.index in kill_],context='VERTS');bm.to_mesh(hood.data);bm.free()
hv0=V(hood);sH,qH=along(hv0)
arm_=O['body'].copy();arm_.data=O['body'].data.copy();S.collection.objects.link(arm_);arm_.name='fore'
bm=bmesh.new();bm.from_mesh(arm_.data);P0=np.array([v_.co[:] for v_ in bm.verts]);s_,q_=along(P0);keep=(q_[:,0]>.40)&(s_>.010)&(s_<.262);bmesh.ops.delete(bm,geom=[v_ for i_,v_ in enumerate(bm.verts) if not keep[i_]],context='VERTS');bm.to_mesh(arm_.data);bm.free();sub(arm_,1)
v=V(arm_);s_,q_=along(v);print('LINE fore',len(v),s_.min() if len(v) else 0,s_.max() if len(v) else 0)
setmat(arm_,mat('fore',(.300,.142,.079),.55,None,None,0,.3));arm_.data.polygons.foreach_set('material_index',[0]*len(arm_.data.polygons))
# ------------------------------------------------ hood: same cloth, a size up
bpy.data.objects.remove(O['hood']);CR=np.array([.150,.0050,.0105],'f4')
sub(O['tee'],2);setmat(O['tee'],mat('tee',(.012,.012,.014)))
# ------------------------------------------------ high tops: left shoe mirrored, black leather, Vanta in the sole
# BLACK FIELD BOOTS: issue, laced, a thick stepped sole with one quiet line of light in it, a strap over the ankle. The velvet is wound over the top of the shaft
bpy.data.objects.remove(O['shoe']);bpy.data.objects.remove(O['shoeR']);sh_=O['boot'];sh_.name='shoe';sub(sh_,2);v=V(sh_)
c_=np.array([.125,-.03]);d_=v[:,:2]-c_;ax_=np.array([.22,-.975]);sd_=np.array([.975,.22]);L_=d_@ax_;S_=d_@sd_;toe=ss(-.02,.11,L_);low_=ss(.13,.08,v[:,2])
S_=S_*(1+.10*low_+.04*toe*low_);L_=L_*(1+.045*low_)+.002*low_;v[:,:2]=c_+L_[:,None]*ax_+S_[:,None]*sd_
sole=ss(.036,.028,v[:,2]);v[:,:2]+=((v[:,:2]-c_)*.030)*sole[:,None];v[:,2]=np.where(v[:,2]<.03,v[:,2]*1.45,v[:,2]+.0135)+.008*toe*ss(.04,.075,v[:,2])*low_;setV(sh_,v)
l=lum(pol_t);d=np.clip(detail(pol_t,16),.35,2.3);base=np.clip(.0115*d**1.35+.012*ss(.35,.8,l),0,1)[...,None]*np.array([1,1,1.05],'f4')
pos,mk=uvmap(sh_,SR,v);ge=np.exp(-((pos[...,2]-.0375)/.0019)**2)*mk*ss(.02,-.06,pos[...,1]*0+pos[...,1])
tread=((np.sin(pos[...,1]*2*np.pi/.017)>.1)&(pos[...,2]<.021)).astype('f4')*mk;base=base*(1-.65*cv2.GaussianBlur(tread,(0,0),1.2))[...,None]
setmat(sh_,mat('shoe',save('shoe',np.sqrt(base)),.46,save('shoeE',np.clip(ge[...,None]*VB*.8,0,1)),save('shoeB',np.clip(l*1.4,0,1)[...,None].repeat(3,2)),.6,.5))
sR=sh_.copy();sR.data=sh_.data.copy();S.collection.objects.link(sR);sR.name='shoeR';v=V(sR);v[:,0]*=-1;setV(sR,v);sR.data.flip_normals()
def swapLR(o):
    for g in o.vertex_groups:
        if ' L ' in g.name:g.name=g.name.replace(' L ',' ~ ')
        elif ' R ' in g.name:g.name=g.name.replace(' R ',' L ')
    for g in o.vertex_groups:g.name=g.name.replace(' ~ ',' R ')
swapLR(sR)
# ------------------------------------------------ gloves: white leather back, black palm and fingers, his own fingertips
g=O['glove'];sub(g,1);v=V(g);nr=np.empty(len(v)*3);g.data.vertices.foreach_get('normal',nr);nr=nr.reshape(-1,3)
al=np.array([.06,-.03,-.07]);ac=np.array([0,.06,-.01]);bk=np.cross(ac,al);bk/=np.linalg.norm(bk);bk*=np.sign(bk[0]);N2=nr.copy();N2[:,0]*=np.sign(v[:,0])
q=v.copy();q[:,0]=abs(q[:,0]);along=(q-np.array([.59,-.08,1.05]))@(al/np.linalg.norm(al))
f,mk=uvmap(g,SR,np.stack([N2@bk,along],1))
t=pol_t;l=lum(t);skin=ss(.06,.14,cv2.GaussianBlur(t[...,0]-t[...,2],(0,0),1))
white=ss(.05,.5,f[...,0])*ss(.118,.098,f[...,1])
d=np.clip(detail(t,14),.4,1.9);dark=(.020*d**1.2)[...,None]*np.array([1,1,1.08],'f4');wh=np.clip(.50*d**.9,0,.72)[...,None]*np.array([1,.975,.93],'f4')
c=dark*(1-white[...,None])+wh*white[...,None]
sk=t**2.2*np.array([.90,.72,.62],'f4');c=c*(1-skin[...,None])+sk*skin[...,None]
gl=(np.exp(-((f[...,1]-.020)/.0028)**2)*ss(-.2,.2,f[...,0])*(1-skin))*mk
setmat(g,mat('glove',save('glove',np.sqrt(np.clip(c,0,1))),.5,save('gloveE',np.clip(gl[...,None]*VB,0,1)),save('gloveB',np.clip(l*2,0,1)[...,None].repeat(3,2)),.5,.5))
# ------------------------------------------------ crimson wraps: overlapping turns of a real strip, plus a loose end
def ribbon(path,nrm,width,thick,name,m,groups,wr_=0):
    """path (n,3), outward normals, across dirs -> solid strip"""
    P=np.array(path);Nn=np.array(nrm);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];Nn-= (Nn*T).sum(1)[:,None]*T;Nn/=np.linalg.norm(Nn,axis=1)[:,None];A=np.cross(T,Nn)
    prof=[(-.5,0),(-.48,1),(-.36,1.2),(-.22,.8),(-.08,1.25),(.06,.85),(.2,1.3),(.34,.9),(.47,1.1),(.5,0)];vs=[];uv=[];L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))])
    for i in range(len(P)):
        for a,b in prof:
            b_=1 if not wr_ else 1+wr_*np.sin(i*.31+a*9)*np.sin(i*.113+a*17+1)
            vs.append(P[i]+A[i]*a*width+Nn[i]*b*b_*thick);uv.append((L[i]/ .12,a+.5))
    k=len(prof);fc=[(i*k+j,i*k+j+1,(i+1)*k+j+1,(i+1)*k+j) for i in range(len(P)-1) for j in range(k-1)]
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(x) for x in vs],[],fc);o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    ul=me.uv_layers.new(name='uv');
    for p in me.polygons:
        p.use_smooth=True
        for li in p.loop_indices:ul.data[li].uv=uv[me.loops[li].vertex_index]
    me.materials.append(m)
    if isinstance(groups,str):
        o.vertex_groups.new(name=groups).add(list(range(len(vs))),1,'REPLACE')
    else:weights_from(o,groups)
    return o
def weights_from(o,s):
    """nearest-surface weights from another skinned mesh"""
    t=cKDTree(V(s));_,ix=t.query(V(o));N={g.index:g.name for g in s.vertex_groups if g.name.startswith('Bip')}
    for i,j in enumerate(ix):
        for a in s.data.vertices[j].groups:
            if a.group in N and a.weight>.01:(o.vertex_groups.get(N[a.group]) or o.vertex_groups.new(name=N[a.group])).add([i],a.weight,'REPLACE')
velvet=mat('velvet',(.060,.0022,.0055),.85,None,None,0,.12,.30)
for sd in(1,-1):
    P=[];Nn=[];turns=5.2;n=int(turns*40)
    for i in range(n):
        u=i/n;th=u*turns*2*np.pi+1.1;z=.182+u*.112+.006*np.sin(th+sd*.7)
        k=ss(.13,.30,np.array(z));r=.0605+.0015*k+.0022*np.sin(3*th+u*9)+.0016*np.sin(7*th+u*31)+.0030*(u*turns%1)
        c0=np.array([.115*(1-k)+.112*k,.016*(1-k)+.012*k]);P.append([sd*(c0[0]+r*np.cos(th)),c0[1]+(1.16-.10*k)*r*np.sin(th),z]);Nn.append([sd*np.cos(th),np.sin(th),-.32])
    w=ribbon(P,Nn,.038,.0026,'wrap%d'%sd,velvet,'Bip01 %s Calf'%('L' if sd>0 else 'R'),.7)
    P=[];Nn=[]                                                       # the binding: two and a half turns over the trouser end
    for i in range(110):
        u=i/109;th=u*2.5*2*np.pi+.4;z=.256+.030*u+.004*np.sin(th+1.);r=.0625+.0030*(u*2.5)+.0012*np.sin(3*th)+.0010*np.sin(7*th+u*9);P.append([sd*(.112+r*np.cos(th)),.012+1.03*r*np.sin(th),z]);Nn.append([sd*np.cos(th),np.sin(th),-.15])
    ribbon(P,Nn,.030,.0030,'bind%d'%sd,velvet,'Bip01 %s Calf'%('L' if sd>0 else 'R'),.6)
    p0=np.array([sd*(.112+.070),.030,.262]);P=[];Nn=[]
    for i in range(26):
        u=i/25;P.append([p0[0]+sd*(.006+.016*np.sin(u*3)),p0[1]+.018*u+.006*np.sin(u*8),p0[2]-.115*u]);Nn.append([sd,.15,0])
    ribbon(P,Nn,.030,.0022,'tail%d'%sd,velvet,'Bip01 %s Calf'%('L' if sd>0 else 'R'))
# the ankle strap and its buckle
for sd in(1,-1):
    bmb=bmesh.new();bmb.from_mesh(O['shoe' if sd>0 else 'shoeR'].data);bb=BVHTree.FromBMesh(bmb);P=[];Nn=[]
    for t_ in np.linspace(0,2*np.pi,49):
        d=np.array([np.cos(t_),np.sin(t_),0]);o0=np.array([sd*.117,.012,.136-.018*np.sin(t_)*-1]);h_=bb.ray_cast(Vector(o0+d*.3),Vector(-d));P.append(.3-h_[3] if h_[0] else .05);Nn.append(d)
    r=gaussian_filter(np.array(P)[:-1],2.,mode='wrap');r=np.append(r,r[0]);Nn=np.array(Nn);C_=np.array([[sd*.117,.012,.136+.018*np.sin(t_)] for t_ in np.linspace(0,2*np.pi,49)]);ribbon(C_+Nn*(r+.001)[:,None],Nn,.022,.0036,'ank%d'%sd,velvet if 0 else mat('ankW%d'%sd,(.013,.013,.015),.6,None,None,0,.4),'Bip01 %s Foot'%('L' if sd>0 else 'R'))
    k_=0 if sd>0 else 24;p_=C_[k_]+Nn[k_]*(r[k_]+.006);bpy.ops.mesh.primitive_cube_add(size=1,location=tuple(p_));o=bpy.context.object;o.name='anb%d'%sd;o.scale=(.005,.026,.022);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);o.data.materials.append(mat('anbM%d'%sd,(.10,.10,.115),.32,None,None,0,.9));o.vertex_groups.new(name='Bip01 %s Foot'%('L' if sd>0 else 'R')).add(list(range(8)),1,'REPLACE')
# ------------------------------------------------ satchel + strap, thigh pack
gearT=rs(src('m158_equipment_color'));gc=np.clip(.030*np.clip(detail(gearT,14),.3,2.2)**1.2+.05*ss(.5,.9,lum(gearT)),0,1)[...,None]*np.array([1,1.0,1.06],'f4')
gm=mat('gear',save('gear',np.sqrt(gc)),.55,None,save('gearB',np.clip(lum(gearT)*1.5,0,1)[...,None].repeat(3,2)),.5,.5)
hv=V(hood);T=cKDTree(hv)
p=O['pouch'];sub(p,1);v=V(p);c0=v.mean(0);v=(v-c0)*np.array([1.30,1.12,1.22]);v=v+np.array([.205,.120,.865]);setV(p,v);setmat(p,gm)
for x in list(p.vertex_groups):p.vertex_groups.remove(x)
p.vertex_groups.new(name='Bip01 Pelvis').add(list(range(len(v))),1,'REPLACE')
th_=O['thigh'];sub(th_,1);v=V(th_);c1_=v.mean(0);v=(v-c1_)*np.array([1.05,1.05,1.12])+np.array([-.205,-.012,.660]);bmq=bmesh.new();bmq.from_mesh(pants.data);bq=BVHTree.FromBMesh(bmq);ox_=min((lambda q:q.x if q else 0)(bq.ray_cast(Vector((-1,-.012,z)),Vector((1,0,0)))[0]) for z in(.60,.66,.72));v[:,0]+=ox_+.026-v[:,0].max();print('LINE holster at',ox_);setV(th_,v);setmat(th_,gm)
for x in list(th_.vertex_groups):th_.vertex_groups.remove(x)
th_.vertex_groups.new(name='Bip01 R Thigh').add(list(range(len(v))),1,'REPLACE')
bpy.data.objects.remove(O['pouch2'])
web=mat('web',(.013,.013,.015),.6,None,None,0,.4)
bm=bmesh.new();bm.from_mesh(hood.data);bvh=BVHTree.FromBMesh(bm)
def loop_path(bv,A,B,side,n,off,sm=5):
    """a strap pulled tight from A to B round one side of the cloth"""
    A=np.array(A);B=np.array(B);mid=(A+B)/2;pl=np.cross(B-A,[0,side,0]);out=[];nn=[]
    ax=(A-B)/np.linalg.norm(A-B);fw=np.array([0,side,0.]);fw-= (fw@ax)*ax;fw/=np.linalg.norm(fw);R0=np.linalg.norm(A-B)/2
    ths=np.linspace(0,np.pi,n);rad=[]
    for t_ in ths:
        d=ax*np.cos(t_)+fw*np.sin(t_);hit=bv.ray_cast(Vector(mid+d*1.),Vector(-d));rad.append(1-hit[3] if hit[0] else R0)
    rad=np.array(rad);pts=np.array([ax*np.cos(a)*r+fw*np.sin(a)*r for a,r in zip(ths,rad)])
    # tighten: upper hull in the strap plane
    xy=np.array([[p@ax,p@fw] for p in pts]);from_=[0]
    from scipy.spatial import ConvexHull
    H=sorted(ConvexHull(xy).vertices);hx=xy[H];hx=hx[np.argsort(-hx[:,0])];X=np.linspace(xy[0,0],xy[-1,0],n);
    s_=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(xy[H],axis=0),axis=1))]);tt=np.linspace(0,s_[-1],n);px=np.interp(tt,s_,xy[H][:,0]);py=np.interp(tt,s_,xy[H][:,1])
    px=gaussian_filter(px,sm,mode='nearest');py=gaussian_filter(py,sm,mode='nearest');P=mid+px[:,None]*ax+py[:,None]*fw;Nn=px[:,None]*ax*.55+py[:,None]*fw
    Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9;return P+Nn*off,Nn

glow=mat('cell',(.02,.1,.3),.3,True)
def box(name,c,s,m,g,bev=.003):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.name=name;o.scale=s;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;bpy.ops.object.modifier_apply(modifier='b');o.data.materials.append(m);o.vertex_groups.new(name=g).add(list(range(len(o.data.vertices))),1,'REPLACE')
    for p in o.data.polygons:p.use_smooth=True
    return o
# ------------------------------------------------ THE TRAVEL JACKET: a tall collar that stands away from the neck, a zip, a harness, a belt
def tex(n,f,seed=3,sz=(512,512)):
    r_=np.random.default_rng(seed);Y_,X_=np.mgrid[0:sz[0],0:sz[1]];return save(n,f(X_/sz[1],Y_/sz[0],cv2.GaussianBlur(r_.normal(size=sz).astype('f4'),(0,0),1.2)*2.4))
def grid(name,F,nu,nt,m,uvs=(4,1),closed=False):
    vs=[];uv=[];fc=[]
    for i in range(nu):
        for k in range(nt):vs.append(F(i/(nu-1),k/(nt-1)));uv.append((i/(nu-1)*uvs[0],k/(nt-1)*uvs[1]))
    for i in range(nu-1):
        for k in range(nt-1):fc.append((i*nt+k,(i+1)*nt+k,(i+1)*nt+k+1,i*nt+k+1))
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(map(float,x)) for x in vs],[],fc);o=bpy.data.objects.new(name,me);S.collection.objects.link(o);ul=me.uv_layers.new(name='uv')
    for l in me.loops:ul.data[l.index].uv=uv[l.vertex_index]
    for p in me.polygons:p.use_smooth=True
    me.materials.append(m);return o
def chest(o,neck=.2):
    n_=list(range(len(o.data.vertices)));o.vertex_groups.new(name='Bip01 Spine2').add(n_,1-neck,'REPLACE')
    if neck:o.vertex_groups.new(name='Bip01 Neck').add(n_,neck,'REPLACE')
def hitz(x,y):
    h_=bvh.ray_cast(Vector((x,y,1.9)),Vector((0,0,-1)));return h_[0].z if h_[0] else None
def crease(u,t):   # the cloth is heavy: it sags in long slanted folds, deepest at the sides
    a=2*np.pi*u
    return (.0055*np.sin(3*a+5.5*t+.6)*np.sin(np.pi*t)+.0040*np.sin(7*a-7*t+1.9)*np.sin(np.pi*t)**.7+.0022*np.sin(13*a+9*t)*t)
def collar(u,t,off):
    side=1 if u<.5 else -1;w=abs(2*u-1)                                  # w: 1 at the zip, 0 at the nape
    a=np.pi*(1-w)                                                        # angle from the front
    gap=(.043+.020*ss(.2,1.,np.array(t)))*ss(.72,1.,np.array(w))
    flare=t*(.030+.018*w)+.010*np.sin(np.pi*t)
    rx=.098+flare*.75;ryf=.106+flare*.80;ryb=.082+flare*.85
    s_=np.sin(a);c_=np.cos(a);x=side*rx*max(abs(s_)**.92,0);x=side*max(abs(x),gap)
    y=.012-(ryf if c_>0 else ryb)*c_
    z0=1.500-.076*ss(.35,1.,np.array(w))-.010*np.sin(a);H=.132-.020*w-.010*np.sin(a)
    roll=ss(.80,1.,np.array(t));zz=z0-.022+(H+.022)*t-.016*roll**2;n_=np.array([side*abs(s_),-c_,0.])
    p=np.array([x,y,zz])+n_*(crease(u,t)*(1-.6*roll)+.010*roll**1.5+off);return p
def cbase(X_,Y_,g):
    v_=.0125*(1+.16*g)*(1+.10*np.sin(X_*512*np.pi/2)*np.sin(Y_*512*np.pi/3))
    st=sum(np.exp(-((Y_-c)/.006)**2) for c in(.10,.15,.86));da=(np.sin(X_*2*np.pi*40)>-.2);v_=v_*(1-.55*st*da)+.03*st*da
    return np.sqrt(np.clip(v_,0,1))[...,None]*np.array([.97,.98,1.05])
def cbump(X_,Y_,g):
    st=sum(np.exp(-((Y_-c)/.012)**2) for c in(.10,.15,.86));return np.clip(.55-.4*st+.05*g,0,1)[...,None].repeat(3,2)
cm=mat('collar',tex('collar',cbase),.88,None,tex('collarB',cbump),.5,.16)
ci=mat('collarIn',tex('collarIn',lambda X_,Y_,g:np.sqrt(np.clip(CR*(1+.12*g[...,None])*(1-.35*np.exp(-((Y_-.5)/.01)**2))[...,None],0,1))),.8,None,None,0,.14,.2)
NU=96
chest(grid('collar',lambda u,t:collar(u,t,.0045),NU,26,cm,(5,1)));chest(grid('collarIn',lambda u,t:collar(1-u,t,-.0045),NU,22,ci,(5,1)))
def lip(u,t):                                                            # the rolled edge that closes the two layers
    a=(t)*np.pi;p0=collar(u,1.,.0045);p1=collar(u,1.,-.0045);m_=(p0+p1)/2;d_=(p0-p1)/2;return m_+d_*np.cos(a)*1.25+np.array([0,0,.0075])*np.sin(a)
chest(grid('collarLip',lip,NU,7,cm,(5,.09)))
for nm_,u0 in(('cE1',0.),('cE2',1.)):
    def ed(a_,t,u0=u0):
        p0=collar(u0,a_,.0045);p1=collar(u0,a_,-.0045);m_=(p0+p1)/2;d_=(p0-p1)/2;q_=m_+d_*np.cos(t*np.pi)*1.2+np.array([(-1 if u0==0 else 1)*.0045,-.001,0])*np.sin(t*np.pi);return q_
    o_=grid(nm_,ed,24,6,cm,(1,.09));chest(o_)
    if u0==0:o_.data.flip_normals()
# the shoulders of the collar: from the open neckline of the jacket up to the collar, so there's never a hole
bm_n=bmesh.new();bm_n.from_mesh(hood.data);nb_=np.array([v_.co[:] for v_ in bm_n.verts if v_.is_boundary and v_.co.z>1.33 and abs(v_.co.x)<.21]);na_=np.arctan2(nb_[:,0],-(nb_[:,1]-.012))/(2*np.pi)%1
print('NECK',len(nb_),nb_.min(0).round(3),nb_.max(0).round(3))
def apron(u,t):
    p1=collar(u,.10,.0050);a_=np.arctan2(p1[0],-(p1[1]-.012))/(2*np.pi)%1;d_=np.abs(na_-a_);d_=np.minimum(d_,1-d_);w_=np.exp(-(d_/.012)**2)+1e-9;p0=(nb_*w_[:,None]).sum(0)/w_.sum()
    o_=p0-np.array([0,.012,p0[2]]);o_/=np.linalg.norm(o_)+1e-9;p0=p0+o_*.014+np.array([0,0,-.004]);q=p0*(1-t)+p1*t;h_=bvh.find_nearest(Vector(q));dd=(q-np.array(h_[0]))@np.array(h_[1])
    q=q+np.array([0,0,-.010*np.sin(np.pi*t)]);
    if dd<.0035 and t<.6:q=np.array(h_[0])+np.array(h_[1])*.0035
    return q
chest(grid('collarAp',apron,NU,9,cm,(5,.08)),.05)
cuffI=mat('cuffI',(.115,.0042,.0085),.85,None,None,0,.14)
for sd in(1,-1):
    m_=(abs(sH-ROLL)<.016)&(qH[:,0]>.36)&(hv0[:,0]*sd>0);c0=qH[m_].mean(0);ax1=np.cross(fd,[0,1.,0]);ax1/=np.linalg.norm(ax1);ax2=np.cross(fd,ax1);rel=qH[m_]-c0;rad0=np.percentile(np.hypot(rel@ax1,rel@ax2),60)
    c0=c0-fd*((c0-el3)@fd-ROLL);rad0=min(max(rad0,.046),.060);print('LINE roll',rad0,m_.sum())
    # three turns of cloth, each a little proud of the last, not quite even
    for n_,(s0,w_,out__,mm) in enumerate(((-.020,.040,.0125,cm),(.012,.030,.0080,cuffI),(-.002,.022,.0165,cm))):
        def F(u,t,s0=s0,w_=w_,out__=out__,n_=n_):
            a_=2*np.pi*u;p_=2*np.pi*t;wob=.0030*np.sin(3*a_+n_*1.7)+.0018*np.sin(7*a_+n_)
            r=rad0-.004+out__*.5+(out__*.5+.0035)*np.cos(p_)+wob*.7;s__=s0+wob+w_/2*np.sin(p_)+.005*np.sin(a_+n_)
            p=c0+fd*s__+(ax1*np.cos(a_)+ax2*np.sin(a_))*r;return p*np.array([sd,1,1])
        o_=grid('roll%d%d'%(n_,sd),F,40,11,mm,(3,.09));
        if sd>0:o_.data.flip_normals()
        o_.vertex_groups.new(name='Bip01 %s Forearm'%('L' if sd>0 else 'R')).add(list(range(len(o_.data.vertices))),1,'REPLACE')
flapc0=mat('flapc0',(.0165,.0168,.0190),.8,None,None,0,.25)
metal=mat('metal',(.10,.10,.115),.32,None,None,0,.9);dkm=mat('dkm',(.028,.029,.034),.42,None,None,0,.7)
def front(x,z,y0=-1.):
    h_=bvh.ray_cast(Vector((x,y0,z)),Vector((0,1 if y0<0 else -1,0)));return h_
def run(pts,sm=2.5,off=.002):
    """points (x,z) down his front (y0=-1) or back: laid on the cloth, pulled smooth"""
    P=[];Nn=[]
    for x,z,y0 in pts:
        h_=front(x,z,y0)
        if h_[0] is None:continue
        P.append(h_[0][:]);Nn.append(h_[1][:])
    P=gaussian_filter(np.array(P),(sm,0),mode='nearest');Nn=gaussian_filter(np.array(Nn),(4,0),mode='nearest');Nn/=np.linalg.norm(Nn,axis=1)[:,None];return P+Nn*off,Nn
Z_=np.linspace(1.176,.885,60)
P,Nn=run([(0,z,-1.) for z in Z_],3,.0015);ribbon(P,Nn,.030,.0026,'zipT',web,hood)
P,Nn=run([(0,z,-1.) for z in Z_],3,.0042);ribbon(P,Nn,.0075,.0022,'zipM',metal,hood)
zp=front(0,1.170)[0];box('pull',(0,zp.y-.010,1.158),(.009,.005,.030),metal,'Bip01 Spine2',.002);box('pullC',(0,zp.y-.0135,1.158),(.0035,.0025,.018),glow,'Bip01 Spine2',.0008)
# UNDER THE JACKET: a quilted body warmer in the same crimson velvet. He wears the jacket open to the breastbone, so it shows
ZV0,ZV1=1.168,1.440
hw=lambda z:.0565*np.clip((z-ZV0)/(ZV1-ZV0),0,1)**.80
gc=[];zz_=np.linspace(ZV0,ZV1+.022,60)
for z in zz_:
    row=[]
    for k in range(17):
        x=(k/8-1)*max(hw(z),.0015)*1.10;h_=front(x,min(z,1.432));row.append(np.array(h_[0])if h_[0] else np.array([x,-.09,z]))
        row[-1]=np.array([x,row[-1][1],z])
    gc.append(row)
gc=np.array(gc).transpose(1,0,2);gc[...,1]=gaussian_filter(gc[...,1],(1.2,3),mode='nearest');qz=np.abs(np.sin((zz_-ZV0)*np.pi/.034))**.55;xk=np.abs(np.linspace(-1,1,17))
gc[...,1]-=.0022+.0085*qz[None,:]*(1-.0*xk[:,None])*ss(0,.10,np.abs(np.linspace(-1,1,17)))[:,None]
gq=mat('gilet',(.115,.0042,.0090),.85,None,None,0,.14,.35)
def F(u,t):return gc[int(round(u*16)),int(round(t*59))]
o_=grid('gilet',F,17,60,gq,(2,4));chest(o_,.05)
if np.mean([p.normal.y for p in o_.data.polygons])>0:o_.data.flip_normals()
P=np.array([gc[8,k] for k in range(60)]);P[:,1]-=.0028;ribbon(P,np.array([[0,-1,0.]]*60),.0055,.0022,'gzip',metal,hood)
for sd in(1,-1):                                                         # the jacket's two edges, folded back a little, half the zip on each
    P=[];Nn=[]
    for z in np.linspace(ZV0-.004,ZV1-.004,46):
        x=sd*(hw(z)+.0070);h_=front(x,min(z,1.432));P.append((x,h_[0].y,z));Nn.append((-sd*.30,-1,0))
    P=np.array(P);P[:,1]=gaussian_filter(P[:,1],3,mode='nearest');Nn=np.array(Nn)/np.linalg.norm(Nn[0]);ribbon(P+Nn*.0065,Nn,.022,.0052,'edg%d'%sd,flapc0,hood);Q=P+Nn*.0105;Q[:,0]-=sd*.0085;ribbon(Q,Nn,.0048,.0022,'zh%d'%sd,metal,hood)
# panel lines: the yoke across the chest, and a slanted pocket each side
pipe=mat('pipe',(.030,.0045,.0075),.7,None,None,0,.2);seam=mat('seam',(.034,.035,.040),.6,None,None,0,.3)
for sd in(1,-1):
    P,Nn=run([(sd*(.040+.143*u),1.262+.030*u-.012*np.sin(np.pi*u),-1.) for u in np.linspace(0,1,40)],2,.0006);ribbon(P,Nn,.0065,.0016,'yoke%d'%sd,seam,hood)
    P,Nn=run([(sd*(.060+.070*u),1.085-.105*u,-1.) for u in np.linspace(0,1,24)],2,.0008);ribbon(P,Nn,.012,.0018,'pock%d'%sd,pipe,hood)
# the harness: a strap over each shoulder, front and back, buckled at the chest and crossed behind
for sd in(1,-1):
    top=[];TN=[]
    F_=[(sd*(.112+.022*u),1.452-.262*u,-1.) for u in np.linspace(1,0,46)];Pf,Nf=run(F_,2,.0030)
    B_=[(sd*(.112+.046*u),1.462-.310*u,1.) for u in np.linspace(0,1,46)];Pb,Nb=run(B_,2,.0030)
    ys=np.linspace(Pf[-1][1],Pb[0][1],26)[1:-1]
    for y in ys:
        z=hitz(sd*.112,y);top.append((sd*.112,y,z if z else 1.47));TN.append((sd*.35,0,.95))
    P=np.concatenate([Pf,np.array(top)+np.array(TN)*.003,Pb]);Nn=np.concatenate([Nf,np.array(TN),Nb]);P=gaussian_filter(P,(2.2,0),mode='nearest');Nn=gaussian_filter(Nn,(3,0),mode='nearest')
    ribbon(P,Nn,.034,.0036,'har%d'%sd,web,hood);ribbon(P[4:-4]+Nn[4:-4]*.0034,Nn[4:-4],.0035,.0012,'hst%d'%sd,pipe,hood)
    for nm_,z,w_,h_,d_,m_ in(('bk',1.330,.044,.020,.009,dkm),('bl',1.222,.040,.034,.013,dkm)):
        x=sd*(.112+.022*(1.452-z)/.262);q_=front(x,z)[0];box('%s%d'%(nm_,sd),(x,q_.y-.0075,z),(w_,d_,h_),m_,'Bip01 Spine2',.003)
        if nm_=='bk':box('bs%d'%sd,(x,q_.y-.0125,z),(.026,.003,.006),metal,'Bip01 Spine2',.001)
q_=front(.134,1.222)[0];box('chC',(.134,q_.y-.0148,1.222),(.022,.003,.0045),glow,'Bip01 Spine2',.001)
#,(0,q_.y+.006,1.340),(.062,.010,.046),dkm,'Bip01 Spine2',.004);box('bkC',(0,q_.y+.0115,1.340),(.030,.003,.005),glow,'Bip01 Spine2',.001)
# chest strap between them
P,Nn=run([(x,1.330,-1.) for x in np.linspace(-.10,.10,40)],3,.0065);ribbon(P,Nn,.018,.0026,'cst',web,hood)
# quilted shoulder: three padded bands over each upper arm
U1=el-sh;U1=U1/np.linalg.norm(U1);UP=np.array([.6,0,.8]);UP=UP-(UP@U1)*U1;UP/=np.linalg.norm(UP);SI=np.cross(U1,UP)
for sd in(-1,):
    for k_,t_ in enumerate((.075,.112,.149)):
        P=[];Nn=[]
        for a in np.linspace(-1.75,1.75,34):
            d=UP*np.cos(a)+SI*np.sin(a);o0=sh+U1*t_;d=d*np.array([sd,1,1]);o0=o0*np.array([sd,1,1]);h_=bvh.ray_cast(Vector(o0+d*.25),Vector(-d));P.append(np.array(h_[0]) if h_[0] else o0+d*.08);Nn.append(d)
        P=gaussian_filter(np.array(P),(2,0),mode='nearest');Nn=np.array(Nn);ribbon(P+Nn*(.0010+.0035*np.cos(np.linspace(-1.4,1.4,34)))[:,None],Nn,.034,.0052,'pad%d%d'%(k_,sd),dkm,hood)
# ------------------------------------------------ THE WATCH'S UNIFORM, lowest rank, courier issue. But his name isn't on any list: the Warden had this one made for him, by hand
def laid(name,xc,zc,w,h,off,m,back=False,nx=14,nz=10,bulge=.0,cut=0.):
    """a square of cloth sewn flat onto his chest or back; cut = how much its lower corners are clipped"""
    G_=np.zeros((nx,nz,3))
    for i in range(nx):
        for k in range(nz):
            h_=front(xc+(i/(nx-1)-.5)*w,zc+(k/(nz-1)-.5)*h,1. if back else -1.);G_[i,k]=h_[0][:]
    G_=gaussian_filter(G_,(1.6,1.6,0),mode='nearest');e_=lambda q:min(1,q/.16,(1-q)/.16);dy_=1 if back else -1
    def F(u,t):
        i=min(nx-2,int(u*(nx-1)));k=min(nz-2,int(t*(nz-1)));a_=u*(nx-1)-i;b_=t*(nz-1)-k;p=(G_[i,k]*(1-a_)+G_[i+1,k]*a_)*(1-b_)+(G_[i,k+1]*(1-a_)+G_[i+1,k+1]*a_)*b_
        c_=cut*max(0,abs(u-.5)*2-.62)/.38;p=p.copy();p[2]+=c_*(1-t)
        ed_=min(e_(u),e_(t));p[1]+=dy_*((off+bulge*ss(0,1,np.array(ed_))) if 0<u<1 and 0<t<1 else -.001);return p
    o=grid(name,F,18,14,m,(1,1));weights_from(o,hood);return o
flapc=mat('flapc',(.0165,.0168,.0190),.8,None,None,0,.25);thr=mat('thr',(.21,.012,.022),.6,None,None,0,.3);steel=mat('steel',(.24,.24,.26),.38,None,None,0,.9)
for sd in(1,-1):                                                         # two square chest pockets, clipped corners, one snap each
    laid('cp%d'%sd,sd*.064,1.185,.074,.094,.0045,flapc,bulge=.006,cut=.012);laid('cf%d'%sd,sd*.064,1.218,.080,.040,.0085,web,bulge=.005,cut=.010)
    q_=front(sd*.064,1.207)[0];box('sn%d'%sd,(sd*.064,q_.y-.0150,1.207),(.011,.004,.011),steel,'Bip01 Spine2',.002)
laid('tape',.079,1.292,.058,.021,.0022,flapc,bulge=.0012)                     # the name tape: blank
for k_ in range(9):                                                      # held on with crimson hand stitches
    x=.079+(k_/8-.5)*.052
    for dz_ in(.0085,-.0085):
        q_=front(x,1.292+dz_)[0];box('ti%d%d'%(k_,dz_>0),(x,q_.y-.0042,1.292+dz_),(.0048,.0016,.0013),thr,'Bip01 Spine2',.0004)
# shoulder tabs, buttoned at the collar
for sd in(1,-1):
    P=[];Nn=[]
    for u in np.linspace(0,1,24):
        x=sd*(.128+.075*u);z=hitz(x,.012);P.append((x,.012,z));Nn.append((sd*(.15+.35*u),0,1.))
    P=gaussian_filter(np.array(P),(2,0),mode='nearest');Nn=np.array(Nn);Nn/=np.linalg.norm(Nn,axis=1)[:,None];ribbon(P+Nn*.0065,Nn,.040,.0034,'tab%d'%sd,flapc,hood)
    p_=P[4]+Nn[4]*.0115;box('bt%d'%sd,tuple(p_),(.012,.012,.004),steel,'Bip01 Spine2',.0018)
# left arm: the Watch's badge, the ring that doesn't close. On his somebody has sewn the gap shut, in crimson
arm0=(sh+U1*.105);sideA=SI
def onarm(a,l,off):
    d=UP*np.cos(a)+SI*np.sin(a);o0=arm0+U1*l;h_=bvh.ray_cast(Vector(o0+d*.25),Vector(-d));p=np.array(h_[0]) if h_[0] else o0+d*.07;return p+d*off,d
r0=np.linalg.norm(onarm(.35,0,0)[0]-arm0);AC=.35
def badge(u,t):
    e_=0 if u in(0,1) or t in(0,1) else 1;p,_=onarm(AC+(u-.5)*.070/r0,(t-.5)*.078,.0045*e_-.001);return p
o_=grid('bdg',badge,16,16,flapc,(1,1));v_=V(o_);setV(o_,gaussian_filter(v_.reshape(16,16,3),(1.2,1.2,0),mode='nearest').reshape(-1,3));weights_from(o_,hood)
P=[];Nn=[]
for t_ in np.linspace(.42,2*np.pi-.42,60):
    p,d=onarm(AC+np.sin(t_)*.0215/r0,-np.cos(t_)*.0215,.0050);P.append(p);Nn.append(d)
P=gaussian_filter(np.array(P),(1.2,0),mode='nearest');ribbon(P,np.array(Nn),.0068,.0020,'ringB',steel,hood)
for k_ in(-1,0,1):
    P=[];Nn=[]
    for l_ in np.linspace(-.007,.007,8):
        p,d=onarm(AC+(k_*.0062+l_*.35)/r0,-.0215+l_,.0062);P.append(p);Nn.append(d)
    ribbon(np.array(P),np.array(Nn),.0022,.0016,'sew%d'%k_,thr,hood)
# the dispatch tube across the small of his back: what a courier is for. Crimson end caps, his own seal of light
qb=front(-.045,.985,1.)[0]
def tube(name,x0,x1,r,m,n_=20,y=None,z=.985):
    y_=qb.y+.030 if y is None else y;xs=[(x0,.0),(x0,.86),(x0+np.sign(x1-x0)*.004,1.),(x1-np.sign(x1-x0)*.004,1.),(x1,.86),(x1,.0)]
    o=grid(name,lambda u,t:np.array([np.interp(u*5,range(6),[a[0] for a in xs]),y_+np.cos(t*2*np.pi)*r*np.interp(u*5,range(6),[a[1] for a in xs]),z+np.sin(t*2*np.pi)*r*np.interp(u*5,range(6),[a[1] for a in xs])]),6,n_,m,(1,1));o.vertex_groups.new(name='Bip01 Spine').add(list(range(len(o.data.vertices))),1,'REPLACE');return o
tube('dt',-.165,.085,.0265,flapc);tube('dtA',-.182,-.150,.0290,pipe);tube('dtB',.070,.102,.0290,pipe);tube('dtC',-.110,-.092,.0282,dkm);tube('dtD',.014,.032,.0282,dkm);box('dtL',(-.040,qb.y+.0575,.985),(.030,.004,.005),glow,'Bip01 Spine',.001)
# belt pouches: square, even, two a side
for sd in(1,-1):
    for k_,a_ in enumerate((.52,.80)):
        d=np.array([sd*np.sin(a_),-np.cos(a_),0]);o0=np.array([0,-.01,.922]);h_=bvh.ray_cast(Vector(o0+d*.5),Vector(-d));p_=np.array(h_[0])+d*.013
        for nm_,s_,m_,dz_,do_ in(('po',(.044,.026,.060),flapc,-.004,0),('pf',(.047,.030,.022),web,.018,.0012)):
            bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,0));o=bpy.context.object;o.name='%s%d%d'%(nm_,k_,sd);o.scale=s_;o.rotation_euler=(0,0,sd*a_);o.location=tuple(p_+d*do_+np.array([0,0,dz_]));bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
            b=o.modifiers.new('b','BEVEL');b.width=.004;b.segments=3;bpy.ops.object.modifier_apply(modifier='b');o.data.materials.append(m_);o.vertex_groups.new(name='Bip01 Pelvis').add(list(range(len(o.data.vertices))),1,'REPLACE')
            for p in o.data.polygons:p.use_smooth=True
# ------------------------------------------------ THE EMBLEM OF THE WATCH, big on his back, cut from cloth and sewn on (base/emblem/w.py draws it; same shapes everywhere in the game)
from scipy.ndimage import maximum_filter as mf_;maximum_filter_=lambda a:mf_(a,size=3)
import json,shapely.geometry as sg
from shapely import constrained_delaunay_triangles as cdt
SH=json.load(open('/home/claude/base/emblem/watch.json'));PAL={};WD=.325;ZT=1.360
save('crest',np.zeros((64,64,3)));cols=sorted({c_ for c_,_ in SH})
crest=[];
for c_,poly_ in SH:
    pg=sg.Polygon(poly_).buffer(0);vs=[];fc=[];key={};x0_,y0_,x1_,y1_=pg.bounds;st=62
    for gx in np.arange(x0_//st*st,x1_,st):
        for gy in np.arange(y0_//st*st,y1_,st):
            q_=pg.intersection(sg.box(gx,gy,gx+st,gy+st))
            if q_.is_empty or q_.area<1:continue
            for part_ in(q_.geoms if hasattr(q_,'geoms') else [q_]):
                if part_.geom_type!='Polygon':continue
                for t_ in cdt(part_).geoms:
                    f_=[]
                    for a_ in list(t_.exterior.coords)[:3]:
                        k_=(round(a_[0],1),round(a_[1],1))
                        if k_ not in key:key[k_]=len(vs);vs.append(k_)
                        f_.append(key[k_])
                    if len(set(f_))==3:fc.append(tuple(f_))
    crest.append((c_,vs,fc))
xs=np.linspace(-WD/2-.01,WD/2+.01,34);zs=np.linspace(ZT-WD-.01,ZT+.01,34);HY=np.array([[(lambda q:q.y if q else np.nan)(front(x,z,1.)[0]) for z in zs] for x in xs]);HY=np.where(np.isnan(HY),np.nanmin(HY),HY);HY=np.maximum(HY,gaussian_filter(HY,(2.5,2.5),mode='nearest'));HY=gaussian_filter(maximum_filter_(HY),(1.8,1.8),mode='nearest')
from scipy.interpolate import RegularGridInterpolator;hy=RegularGridInterpolator((xs,zs),HY)
allv=[];allf=[];alluv=[]
for c_,vs,fc in crest:
    b0=len(allv);u_=(cols.index(c_)+.5)/len(cols)
    for x,y in vs:
        X_=-(x/1000-.5)*WD*-1;Z__=ZT-(y-128)/1000*WD;allv.append((X_,float(hy((np.clip(X_,xs[0],xs[-1]),np.clip(Z__,zs[0],zs[-1]))))+.0042,Z__));alluv.append((u_,.5))
    allf+=[tuple(b0+i for i in f_) for f_ in fc]
    # the sewn edge: a small wall down to the cloth, so it has thickness
    from collections import Counter
    E_=Counter(tuple(sorted((f_[i],f_[(i+1)%3]))) for f_ in fc for i in range(3))
    for (a_,b_),n__ in E_.items():
        if n__==1:
            k_=len(allv);
            for i_ in(a_,b_):p=allv[b0+i_];allv.append((p[0],p[1],p[2]));alluv.append((u_,.02))
            for i_ in(a_,b_):p=allv[b0+i_];allv.append((p[0],p[1]-.0050,p[2]));alluv.append((u_,.02))
            allf.append((k_,k_+1,k_+3,k_+2))
me=bpy.data.meshes.new('crest');me.from_pydata([tuple(map(float,p)) for p in allv],[],allf);cr_=bpy.data.objects.new('crest',me);S.collection.objects.link(cr_);ul=me.uv_layers.new(name='uv')
for l in me.loops:ul.data[l.index].uv=alluv[l.vertex_index]
act(cr_);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
im_=np.zeros((64,64*len(cols),3))
for i,c_ in enumerate(cols):
    rgb=np.array([int(c_[k:k+2],16) for k in(1,3,5)])/255;im_[:,64*i:64*i+64]=rgb*.86;im_[52:,64*i:64*i+64]=rgb*.42
me.materials.append(mat('crest',save('crest',im_),.8,None,None,0,.2));weights_from(cr_,hood);print('CREST',len(allv),len(allf))
# belt: carries the satchel
P=[];Nn=[]
for a in np.linspace(0,2*np.pi,97):
    d=np.array([np.cos(a),np.sin(a),0]);o0=np.array([0,-.01,.930]);h_=bvh.ray_cast(Vector(o0+d*.5),Vector(-d));P.append(.5-h_[3] if h_[0] else .16);Nn.append(d)
r=gaussian_filter(np.array(P)[:-1],2.5,mode='wrap');r=np.append(r,r[0]);Nn=np.array(Nn);ribbon(np.array([[0,-.01,.930]])+Nn*(r+.002)[:,None],Nn,.034,.0036,'strap',web,hood)
q_=front(0,.930)[0];box('bkl',(0,q_.y-.008,.930),(.050,.010,.040),dkm,'Bip01 Pelvis',.004);box('bklM',(0,q_.y-.0138,.930),(.034,.003,.024),metal,'Bip01 Pelvis',.002)
bm=bmesh.new();bm.from_mesh(pants.data);bv2=BVHTree.FromBMesh(bm)
for z in(.725,.600):
    P=[];Nn=[]
    for t_ in np.linspace(0,2*np.pi,49):
        d=np.array([np.cos(t_),np.sin(t_),0]);o0=np.array([-.112,-.005,z]);h_=bv2.ray_cast(Vector(o0),Vector(d));r=min(h_[3] if h_[0] else .1,.104/max(d[0],.05));P.append(r);Nn.append(d)
    from scipy.ndimage import maximum_filter1d;r=gaussian_filter(maximum_filter1d(np.array(P),7,mode='wrap'),2.5,mode='wrap');ribbon(np.array([[-.112,-.005,z]])+np.array(Nn)*r[:,None],Nn,.030,.004,'thst%d'%int(z*100),web,pants)
for z in(.690,.610):
    P=[];Nn=[]
    for t_ in np.linspace(0,2*np.pi,49):
        d=np.array([np.cos(t_),np.sin(t_),0]);o0=np.array([.112,-.005,z]);h_=bv2.ray_cast(Vector(o0),Vector(d));r=min(h_[3] if h_[0] else .1,.104/max(-d[0],.05));P.append(r);Nn.append(d)
    r=gaussian_filter(maximum_filter1d(np.array(P),7,mode='wrap'),2.5,mode='wrap');ribbon(np.array([[.112,-.005,z]])+np.array(Nn)*r[:,None],Nn,.026,.004,'thl%d'%int(z*100),web,pants)
def onleg(sd,a,z,off):
    d=np.array([sd*np.cos(a),np.sin(a),0]);o0=np.array([sd*.112,-.005,z]);h_=bv2.ray_cast(Vector(o0+d*.4),Vector(-d));return np.array(h_[0])+d*off,d
for nm_,sd,a_,z_,s_,m_,off_ in(('kp',1,-.55,.648,(.074,.022,.118),flapc,.012),('kf',1,-.55,.690,(.078,.026,.040),web,.0135),('kb',1,-.55,.676,(.016,.006,.012),steel,.0275),('hb1',-1,-1.05,.725,(.030,.008,.024),steel,.0065),('hb2',-1,-1.05,.600,(.030,.008,.024),steel,.0065),('kl',1,-.55,.622,(.030,.004,.0045),None,.0225)):
    p_,d=onleg(sd,a_,z_,off_);bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,0));o=bpy.context.object;o.name=nm_;o.scale=s_;o.rotation_euler=(0,0,np.arctan2(d[1],d[0])+np.pi/2);o.location=tuple(p_);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    b=o.modifiers.new('b','BEVEL');b.width=.0012 if s_[1]<.01 else .004;b.segments=3;bpy.ops.object.modifier_apply(modifier='b');o.data.materials.append(m_ or glow);o.vertex_groups.new(name='Bip01 %s Thigh'%('L' if sd>0 else 'R')).add(list(range(len(o.data.vertices))),1,'REPLACE')
    for p in o.data.polygons:p.use_smooth=True
# built to be used: a second layer over each knee, and a bound edge on the jacket
for sd in(1,-1):
    G_=np.array([[onleg(sd,-np.pi/2+(i/15-.5)*1.75*(1 if sd>0 else 1),.425+.150*k/13,0)[0] for k in range(14)] for i in range(16)]);D_=np.array([[onleg(sd,-np.pi/2+(i/15-.5)*1.75,.425+.150*k/13,0)[1] for k in range(14)] for i in range(16)]);G_=gaussian_filter(G_,(1.5,1.5,0),mode='nearest')
    def F(u,t):
        i=int(round(u*15));k=int(round(t*13));e_=0 if i in(0,15) or k in(0,13) else 1;return G_[i,k]+D_[i,k]*(.0052*e_-.001)
    o=grid('knee%d'%sd,F,16,14,flapc,(1,1));weights_from(o,pants)
    if sd<0:pass
    for z in(.470,.500,.530):
        P=[];Nn=[]
        for a_ in np.linspace(-.72,.72,18):
            p_,d=onleg(sd,-np.pi/2+a_,z,.0058);P.append(p_);Nn.append(d)
        P=gaussian_filter(np.array(P),(1.5,0),mode='nearest');ribbon(P,Nn,.0045,.0016,'ks%d%d'%(int(z*1000),sd),seam,pants)
for sd in(1,-1):
    P=[];Nn=[]
    for z in np.linspace(.885,.705,26):
        p_,d=onleg(sd,-.12 if sd<0 else -.42,z,.0035);P.append(p_);Nn.append(d)
    P=gaussian_filter(np.array(P),(2.5,0),mode='nearest');ribbon(P,Nn,.026,.0036,'hang%d'%sd,web,pants)
# a small Vanta cell on satchel and pack
plate=mat('plate',(.03,.031,.035),.35,None,None,0,.6)
pv=V(O['pouch']);pc=(pv[:,0].min()+pv[:,0].max())/2;py_=pv[(abs(pv[:,0]-pc)<.03)&(abs(pv[:,2]-.862)<.02)][:,1].max()+.002
py_-=.0125;bmp=bmesh.new();bmp.from_mesh(O['pouch'].data);pb_=BVHTree.FromBMesh(bmp);hy_=min(pb_.ray_cast(Vector((pc+dx,1,.792)),Vector((0,-1,0)))[0].y for dx in(-.02,0,.02));box('ce',(pc,hy_+.0005,.792),(.050,.006,.0045),glow,'Bip01 Pelvis',.0015)
# ------------------------------------------------ head: fade with a razor line, goatee, flat top, shades
hd=O['head'];sub(hd,1);v=V(hd);HS=2048;ht=cv2.resize(src('m007_head_color'),(HS,HS),interpolation=cv2.INTER_AREA)
def relax(a):
    a=a.copy() if a.shape[0]==HS else cv2.resize(a,(HS,HS));k=HS/1100.;gy,gx=np.mgrid[0:HS,0:HS].astype('f4');dy=np.zeros_like(gx);dx=np.zeros_like(gx)
    for cx,sg in((512,-1),(588,1)):
        g=np.exp(-(((gx/k-cx)/30)**2+((gy/k-283)/20)**2));dy+=4.0*k*g
        g=np.exp(-(((gx/k-(550+sg*92))/26)**2+((gy/k-268)/15)**2));dy+=1.2*k*g
    return cv2.remap(a.astype('f4'),gx+dx,gy+dy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
ht=np.clip(relax(ht),0,1)
fr_=np.exp(-(((np.mgrid[0:HS,0:HS][1]/(HS/1100.)-550)/17)**4+((np.mgrid[0:HS,0:HS][0]/(HS/1100.)-268)/40)**4))[...,None].astype('f4');ht=ht*(1-.8*fr_)+cv2.GaussianBlur(ht,(0,0),34)*.8*fr_   # no frown lines
nmf=relax(src('m007_head_normal'));nmf=nmf*(1-.85*fr_)+np.array([.5,.5,1.],'f4')*.85*fr_;save('headN',np.clip(nmf,0,1))
pos,mk=uvmap(hd,HS,v);Z=pos[...,2];Y=pos[...,1];X=pos[...,0]
K=HS/1100.;PX=lambda p:(np.array(p,float)*K*8).astype(np.int32)   # drawn on the unwrapped face, in 1100 px units
def poly(half,blur,mirror=True):
    m=np.zeros((HS,HS),'f4');cv2.fillPoly(m,[PX(half)],1.,cv2.LINE_AA,3)
    if mirror:cv2.fillPoly(m,[PX([(1100-a,b) for a,b in half])],1.,cv2.LINE_AA,3)
    return cv2.GaussianBlur(np.clip(m,0,1),(0,0),blur*K)
def line(pts,w,blur):
    m=np.zeros((HS,HS),'f4');cv2.polylines(m,[PX(pts)],False,1.,int(w*K),cv2.LINE_AA,3);cv2.polylines(m,[PX([(1100-a,b) for a,b in pts])],False,1.,int(w*K),cv2.LINE_AA,3);return cv2.GaussianBlur(m,(0,0),blur*K)
gr=rng.random((HS,HS)).astype('f4');gr=cv2.GaussianBlur(gr,(0,0),1.0);gr=(gr-gr.mean())/gr.std()
# skin: evened out (younger), warm brown
sm=cv2.bilateralFilter(ht,0,.10,16);lin=(ht*.18+sm*.82)**2.2
lo=cv2.GaussianBlur(lin,(0,0),60);mean=np.array([.150,.070,.040],'f4');lin=lin*(1-.45+.45*mean/(lo+.004))
SK=np.array([.315,.150,.083],'f4');lin=np.clip(lin*(SK/mean),0,.75)
scalp=poly([(550,60),(550,300),(600,300),(712,262),(745,420),(770,470),(1100,540),(1100,0),(560,0)],10)*(ss(.0,.02,Y)+ss(1.72,1.735,Z)).clip(0,1)*mk
old=np.clip(ss(.34,.22,cv2.GaussianBlur(lum(ht),(0,0),5))*((Y>-.02)|(Z>1.735)),0,1).astype('f4');old=np.maximum(old,poly([(690,175),(700,235),(716,262),(722,300),(730,440),(765,440),(785,330),(800,150)],3));old=cv2.GaussianBlur(cv2.dilate(old,np.ones((15,15))),(0,0),8)
c=lin*(1-old[...,None])+SK*(.86+.03*gr[...,None])*old[...,None]
ue=np.zeros((HS,HS),'f4')
for cx_ in(474,626):cv2.ellipse(ue,tuple(PX((cx_,336)).tolist()),tuple(PX((40,11)).tolist()),0,0,360,1.,-1,cv2.LINE_AA,3)
ue=cv2.GaussianBlur(ue,(0,0),9*K)*.55;c=c*(1-ue[...,None])+SK*.92*ue[...,None]          # rested, not tired
# THE LOOK: level, calm, already decided. Straight heavy brows that drop to the nose, a dark drawn upper lash with a short wing
ob=poly([(534,262),(500,258),(452,255),(416,280),(414,300),(430,292),(452,277),(478,281),(505,291),(530,300),(537,285)],3.2);c=c*(1-ob[...,None])+SK*(.90+.02*gr[...,None])*ob[...,None]
def ink(p,b,k,cl=(.0085,.0065,.006)):
    global c
    m_=(poly(p,b)*k)[...,None];c=c*(1-m_)+np.array(cl,'f4')*m_
br_=poly([(527,281),(527,291),(512,288),(494,283),(474,277.5),(454,274.5),(436,277.5),(424,283),(434,271.5),(452,264.5),(474,264.5),(496,269.5),(514,276)],.55);hs_=(.5+.5*np.sin(X*5200+Z*2600+gr*1.2));br_=br_*(.80+.20*hs_);c=c*(1-br_[...,None])+np.array([.0095,.0075,.007],'f4')*br_[...,None]
ink([(505,309),(498,301.5),(488,298),(477,296),(463,297),(452,301),(443,306.5),(434,309.5),(425,310),(434,315),(444,313.5),(452,308),(463,302),(477,300),(488,302),(498,307)],.45,.97)
ink([(503,300),(489,292.5),(476,290.5),(462,292),(449,297.5),(449,299),(462,293.6),(476,292),(489,294.2),(503,302)],.4,.75,(.05,.022,.014))
ink([(441,315),(449,320.5),(460,324),(474,325),(474,326.4),(460,326),(448,323),(439,317)],.5,.70)
# sharp line-up, low taper
hair=poly([(550,147),(610,152),(655,159),(684,172),(692,212),(716,258),(741,272),(746,330),(752,372),(772,372),(778,322),(838,318),(872,372),(880,440),(960,456),(1100,452),(1100,-20),(550,-20)],1.0)*mk
dens=ss(1.632,1.712,Z+.030*ss(.005,.075,Y)-.034*np.exp(-((Y+.055)/.03)**2)*(Z<1.745))**1.25*hair       # a clean taper: full above the ear, skin at the nape, lower at the back
cr=np.array([.0,.052,1.80]);dc=np.sqrt(((pos-cr)**2).sum(-1));wv=np.sin(dc*2*np.pi/.0085+.9*np.sin(X*95)+.7*np.sin(Y*70+Z*50));wv=wv*0
hc=np.array([.0135,.0105,.0095],'f4')*(1+.30*wv[...,None]*ss(1.69,1.73,Z)[...,None]+.30*gr[...,None])
a=np.clip(dens*(1.0+.10*gr*(1-dens)),0,1)*.985;c=c*(1-a[...,None])+hc*a[...,None]
# thin moustache, neat chin beard
mou=np.maximum(line([(553,416),(566,413),(585,418),(601,430)],7,1.2),.55*line([(601,430),(609,446),(610,458)],5,2.2))
chin=poly([(550,470),(556,472),(560,488),(574,497),(598,503),(622,512),(630,528),(621,552),(592,574),(550,582)],1.9)
be=np.clip(np.maximum(mou*.86,chin*.95)*(1+.13*gr),0,.97)*mk;c=c*(1-be[...,None])+np.array([.013,.010,.009],'f4')*(1+.35*gr[...,None])*be[...,None]
stub=poly([(550,470),(640,500),(700,470),(745,400),(752,430),(700,540),(550,600)],16)*.13*mk;c=c*(1-stub[...,None])
lip=poly([(550,424),(575,424),(602,440),(578,458),(550,462)],2.5)*(1-mou);c=c*(1-lip[...,None])+c*np.array([1.18,.90,.98],'f4')*lip[...,None]
mo=poly([(0,690),(290,690),(290,1100),(0,1100)],2,False)*.0;gy_,gx_=np.mgrid[0:HS,0:HS]/K;mo=((gy_>655)&(gx_<225)).astype('f4');c=c*(1-.88*mo[...,None])
hb=np.clip(.5+dens*(.20*wv+.06*gr)+.05*be*gr,0,1);rough=.55
setmat(hd,mat('head',save('head',np.sqrt(np.clip(c,0,1))),.55,None,save('headB',hb[...,None].repeat(3,2)),.6,.32))
N=hd.data.materials[0].node_tree;ni=N.nodes.new('ShaderNodeTexImage');ni.image=bpy.data.images.load(W+'tex/headN.png');ni.image.colorspace_settings.name='Non-Color';nmn=N.nodes.new('ShaderNodeNormalMap');nmn.inputs['Strength'].default_value=.6;N.links.new(ni.outputs[0],nmn.inputs['Color']);N.links.new(nmn.outputs[0],[x for x in N.nodes if x.type=='BUMP'][0].inputs['Normal'])
rt=np.clip(.55+.40*a+.2*be,0,1);t_=N.nodes.new('ShaderNodeTexImage');t_.image=bpy.data.images.load(save('headR',rt[...,None].repeat(3,2)));t_.image.colorspace_settings.name='Non-Color';N.links.new(t_.outputs[0],[x for x in N.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Roughness'])
# the inside of the mouth and the eyes keep their own paint
eye=src('m007_head_color')
# hair has a little height: the scalp swells where the hair is thick
uvl=hd.data.uv_layers.active.data;lift=np.zeros(len(v));cnt=np.zeros(len(v))
hs=cv2.GaussianBlur(dens.astype('f4'),(0,0),14)
for l in hd.data.loops:
    u_=uvl[l.index].uv;lift[l.vertex_index]+=hs[min(HS-1,max(0,int((1-u_[1])*HS))),min(HS-1,max(0,int(u_[0]*HS)))];cnt[l.vertex_index]+=1
nr=np.empty(len(v)*3);hd.data.vertices.foreach_get('normal',nr);nr=nr.reshape(-1,3);lift/=np.maximum(cnt,1);v=v+nr*(.0020*lift*ss(1.70,1.76,v[:,2]))[:,None]
face=ss(-.02,-.07,v[:,1]);sx=np.sign(v[:,0]);axx=abs(v[:,0])
gi={g_.index:g_.name for g_ in hd.vertex_groups};mv=np.zeros_like(v)
MOVE={'MouthCorner':(.0036,.0024,.0080),'Caninus':(.0010,.0003,.0024),'Cheek':(.0010,-.0016,.0030),'InnerEyebrow':(-.0002,0,-.0010),'MMiddleEyebrow':(0,.0008,.0002),'OuterEyebrow':(0,0,.0012),'EyeBlinkTop':(0,0,-.0020),'EyeBlinkBottom':(0,0,.0010),'MBottomLip':(0,.0010,.0030),'MouthBottom':(0,-.0002,.0034),'MJaw':(0,0,.0020)}
for i_,p_ in enumerate(hd.data.vertices):
    for a_ in p_.groups:
        nm=gi[a_.group]
        for k_,d_ in MOVE.items():
            if nm.endswith(k_) and not nm.endswith('OuterEyebrow' if k_=='X' else '~'):
                mv[i_]+=np.array([sx[i_]*d_[0],d_[1],d_[2]*(1.18 if (sx[i_]>0 and 'Mouth' in k_) else 1)])*a_.weight
v+=mv
ang_=np.exp(-((v[:,2]-1.597)/.017)**2-((v[:,1]+.022)/.034)**2)*ss(.030,.052,axx);v[:,0]+=sx*.0088*ang_;v[:,2]-=.0022*ang_      # jaw corners: out and down
edge_=np.exp(-((v[:,2]-1.578)/.012)**2-((v[:,1]+.070)/.030)**2)*ss(.018,.034,axx);v[:,0]+=sx*.0050*edge_;v[:,2]-=.0014*edge_         # the line from corner to chin
und=ss(1.572,1.550,v[:,2])*ss(1.505,1.535,v[:,2])*ss(-.005,-.045,v[:,1]);v[:,1]+=.0055*und;v[:,2]+=.0015*und                          # neck tucks in under it
jawk=ss(1.655,1.628,v[:,2])*ss(1.596,1.614,v[:,2])*ss(-.03,-.06,v[:,1]);v[:,0]*=1-.004*jawk                                           # lean between cheek and jaw
chk=np.exp(-((v[:,2]-1.645)/.018)**2)*ss(.030,.050,axx)*face;v[:,0]*=1+.022*chk;ckb=np.exp(-((v[:,2]-1.668)/.012)**2)*ss(.034,.052,axx)*ss(.0,-.05,v[:,1]);v[:,0]+=sx*.0026*ckb;v[:,1]-=.0016*ckb;brw=np.exp(-((v[:,2]-1.7125)/.009)**2)*ss(.062,.045,axx)*ss(-.08,-.10,v[:,1]);v[:,1]-=.0022*brw;tmp_=np.exp(-((v[:,2]-1.700)/.02)**2)*ss(.055,.068,axx)*face;v[:,0]+=sx*.0018*tmp_;nkk=ss(1.585,1.545,v[:,2]);v[:,0]*=1+.055*nkk                                  # cheek line
nose=np.exp(-((v[:,2]-1.655)/.014)**2)*ss(.026,.012,axx)*ss(-.095,-.112,v[:,1]);v[:,0]*=1-.09*nose                # narrower nose
chn=np.exp(-((v[:,2]-1.578)/.014)**2)*ss(.030,.010,axx)*face;v[:,1]-=.0050*chn;v[:,2]-=.0022*chn
cc_=np.exp(-((v[:,2]-1.576)/.012)**2)*np.exp(-((axx-.023)/.010)**2)*face;v[:,0]+=sx*.0030*cc_;v[:,1]-=.0022*cc_
setV(hd,v)
# studs
stud=mat('stud',(.02,.02,.022),.18,None,None,0,1.0)
for sd in(1,-1):
    q_=v[(v[:,0]*sd>.068)&(abs(v[:,2]-1.640)<.004)&(v[:,1]>-.022)&(v[:,1]<-.004)]
    if len(q_):
        p_=q_[np.argmax(q_[:,0]*sd)];bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.0027,location=p_);o=bpy.context.object;o.name='stud%d'%sd;bpy.ops.object.transform_apply(location=True);o.data.materials.append(stud);o.vertex_groups.new(name='Bip01 Head').add(list(range(len(o.data.vertices))),1,'REPLACE');print('LINE stud',p_)
bm=bmesh.new();bm.from_mesh(hd.data);bv3=BVHTree.FromBMesh(bm);r3=np.random.default_rng(11)
# HIS HAIR, placed by hand like a drawing: big tufts first, then the locs that make them. Two-strand twists, thick, soft ends, each with a bend of its own.
# (azimuth from his forehead in degrees, + = his left; how far out from the crown 0..1; length cm; which way it goes: azimuth, rise in degrees; how much the tip curls, + up - down; thickness mm)
LOC=[
 # the fringe: sweeps across to his left, one falls long by the eye, one goes against the rest
 (-34,.97,7.4,-8,30,-1.00,8.6),(-18,1.0,8.6,16,34,-1.05,9.4),(-3,1.0,9.6,30,36,-1.15,9.8),(12,1.0,8.8,40,34,-1.10,9.4),(27,.98,9.8,52,30,-1.25,9.6),(41,.96,7.8,62,26,-1.10,8.8),(-49,.95,6.8,-58,26,-1.05,8.6),(-10,.84,7.2,-22,48,-.80,8.8),
 # behind it: the front tuft stands up and rolls over forward
 (-26,.74,8.4,-14,62,-.60,10.0),(-6,.70,9.2,10,66,-.55,10.6),(15,.72,9.0,26,62,-.62,10.4),(34,.75,8.2,48,56,-.60,9.8),(-46,.77,7.6,-52,52,-.55,9.4),
 # his left side: out and a little down over the fade
 (58,.95,7.2,70,20,-.75,9.0),(74,.96,7.6,82,16,-.55,9.4),(91,.97,7.0,94,16,-.70,9.0),(108,.96,7.4,112,18,-.45,9.2),(66,.74,8.0,72,44,-.35,10.0),(92,.74,8.2,92,42,.25,10.2),(118,.74,7.8,122,42,-.30,9.8),
 # his right side
 (-65,.96,7.0,-74,20,-.70,9.0),(-80,.97,7.4,-86,16,-.45,9.4),(-97,.97,7.0,-100,18,-.70,9.0),(-113,.96,7.2,-118,20,-.50,9.2),(-70,.75,7.8,-76,44,.20,10.0),(-94,.74,8.0,-96,42,-.35,10.2),(-119,.74,7.6,-124,42,.20,9.8),
 # the back: longer, lies down towards the neck
 (127,.96,7.6,130,20,-.75,9.2),(145,.97,8.0,147,18,-.85,9.4),(163,.98,8.2,164,18,-.80,9.4),(181,.98,8.4,182,18,-.90,9.6),(-162,.98,8.0,-163,18,-.75,9.4),(-146,.97,7.8,-147,20,-.85,9.4),(-130,.96,7.4,-132,20,-.70,9.2),
 (142,.75,8.4,145,40,-.45,10.2),(166,.74,8.8,168,38,-.30,10.4),(-168,.74,8.6,-166,40,-.50,10.4),(-143,.75,8.2,-146,40,.15,10.0),
 # the crown: tall, leaning the way he runs, never all the same
 (20,.40,9.4,34,72,-.45,11.0),(75,.42,9.0,66,66,.30,10.8),(135,.44,9.2,138,62,-.40,10.8),(-165,.42,9.0,-170,60,.25,10.8),(-110,.42,8.8,-100,64,-.40,10.6),(-45,.42,9.4,-30,72,.25,11.0),(0,.05,9.8,60,80,-.40,11.2),(170,.20,9.2,-150,74,.30,10.8)]
# every loc has a brother just behind it, a little shorter and turned its own way: that's what makes it full
LOC=[(az,k_,l_*(1.06 if k_<.6 else 1.),da,ri*(.52 if k_<.6 else .50),(cu if cu<0 else cu*.2)-(.80 if k_<.6 else .62),mm) for az,k_,l_,da,ri,cu,mm in LOC]      # they've been worn for years: they have weight, they lie where they fall
# the back of his head is covered too: two more rows, lying down over each other towards the neck; one row over each temple's edge
LOC+=[(a_,1.10,6.6+.5*((n_*3)%4)/3,a_,-6,-.95,9.4) for n_,a_ in enumerate((100,118,136,154,172,190,208,226,244,260))]
LOC+=[(a_,1.23,5.6+.6*((n_*5)%4)/3,a_,-16,-.85,9.0) for n_,a_ in enumerate((126,143,160,177,194,211,228))]
LOC=LOC+[((az+(9 if n_%2 else -8)),max(.0,k_-(.115 if k_>.6 else .16)),l_*(.90+.12*((n_*7)%5)/4),da+(12 if n_%3 else -14),ri+(9 if n_%2 else 3),cu*(.8 if n_%2 else 1.1),mm*.97) for n_,(az,k_,l_,da,ri,cu,mm) in enumerate(LOC) if k_<1.05 and not(k_>.92 and abs(az)<44)]
NL=len(LOC);M_=17;P_=np.zeros((NL,M_,3));rad=np.zeros(NL);Ln=np.zeros(NL)
def scalp(az,k):
    """a point on the hairline ring scaled by k: longer front to back than it is wide"""
    if k>1.0:                                                            # past the crown's edge: down the back and sides of his head
        a_=np.radians(az);e_=np.radians(47-(k-1)*118);d_=np.array([np.sin(a_)*np.cos(e_),-np.cos(a_)*np.cos(e_),np.sin(e_)]);h_=bv3.ray_cast(Vector(np.array([0,.012,1.700])+d_*.3),Vector(-d_));return np.array(h_[0]),np.array(h_[1])
    a_=np.radians(az);x=np.sin(a_)*.0660*k;y=.004-np.cos(a_)*(.0850 if np.cos(a_)>0 else .0800)*k;h_=bv3.ray_cast(Vector((x,y,1.95)),Vector((0,0,-1)));return np.array(h_[0]),np.array(h_[1])
for q_,(az,k_,l_,da,ri,cu,mm) in enumerate(LOC):
    p0,n0=scalp(az,k_);a_=np.radians(da);r_=np.radians(ri);d1_=np.array([np.sin(a_)*np.cos(r_),-np.cos(a_)*np.cos(r_),np.sin(r_)]);flat=np.array([d1_[0],d1_[1],0]);flat/=np.linalg.norm(flat)
    L_=l_*.01*(1+.22*max(0,np.cos(np.radians(az)))*(k_>.9));Ln[q_]=L_;rad[q_]=mm*.0005*1.42;front_=max(0,np.cos(np.radians(az)))*ss(.78,.95,np.array(k_));cu=max(cu*(1+.25*front_),-1.38 if k_<.9 else -1.22);P_[q_,0]=p0-n0*.004;d=n0*.75+d1_*.45;d/=np.linalg.norm(d);sw=np.array([-flat[1],flat[0],0])*(.22*np.sin(az*1.7+k_*9))
    for i_ in range(1,M_):
        u_=i_/(M_-1);w_=ss(0,.38,np.array(u_));bend_=cu*ss(.06,.80,np.array(u_));g_=n0*(1-w_)*.75+d1_*(.45+.55*w_)+sw*np.sin(u_*np.pi*1.6)
        g_=g_/np.linalg.norm(g_);ax_=np.cross(flat,[0,0,1.]);ang_l=bend_*1.55;g_=g_*np.cos(ang_l)+np.cross(ax_,g_)*np.sin(ang_l)+ax_*(ax_@g_)*(1-np.cos(ang_l));P_[q_,i_]=P_[q_,i_-1]+g_/np.linalg.norm(g_)*L_/(M_-1)
for it in range(60):                                                     # nobody lies inside his neighbour or his head; the drawn curve is kept
    fl=P_[:,2:].reshape(-1,3);own=np.repeat(np.arange(NL),M_-2);rr=np.repeat(rad,M_-2);mv_=np.zeros_like(fl)
    for a_,b_ in cKDTree(fl).query_pairs(.0165):
        if own[a_]!=own[b_]:
            d_=fl[b_]-fl[a_];l_=np.linalg.norm(d_)+1e-9;m_=(rr[a_]+rr[b_])*.86-l_
            if m_>0:mv_[a_]-=d_/l_*m_*.25;mv_[b_]+=d_/l_*m_*.25
    for a_ in range(len(fl)):
        h_=bv3.find_nearest(Vector(fl[a_]));n_=np.array(h_[1]);dd_=(fl[a_]-np.array(h_[0]))@n_
        if dd_<rr[a_]*1.0:mv_[a_]+=n_*(rr[a_]-dd_)*.6
    mv_=gaussian_filter(np.concatenate([np.zeros((NL,2,3)),mv_.reshape(NL,M_-2,3)],1),(0,1.6,0),mode='nearest');mv_[:,:2]=0;P_+=mv_
print('LINE locs',NL)
SD=6;SG=12;vs=[];fc=[];uv_=[]
# THE ROOTS: a soft afro the locs grow out of. Highest on the crown, thinning to nothing at the line of the fade, never quite even
NA_,NK_=54,15;rf=np.random.default_rng(21);ph_=rf.random(12)*6.28
for i_ in range(NA_):
    for k in range(NK_):
        az_=i_/(NA_-1)*360-180;back_=ss(-.05,-.75,np.cos(np.radians(az_)));kk=(1.045+.235*float(back_))*(k/(NK_-1))**.85;p0,n0=scalp(az_,kk);kk=kk/(1+.225*float(back_));a_=np.radians(az_)
        puff=.0045*np.sin(5*a_+ph_[0]+kk*4)*np.sin(kk*9+ph_[1])+.0030*np.sin(11*a_+ph_[2]-kk*7)+.0020*np.sin(19*a_+kk*17+ph_[3]);h_a=.0215*(1-ss(.62,1.04,np.array(kk)))**.8;p0=p0+n0*(h_a+puff*min(1,h_a/.010)-.0022*ss(.90,1.04,np.array(kk)))
        vs.append(p0);uv_.append((i_/(NA_-1)*13,kk*5.2))
for i_ in range(NA_-1):
    for k in range(NK_-1):a_=i_*NK_+k;fc.append((a_,a_+1,a_+NK_+1,a_+NK_))
for q_ in range(NL):
    U_=np.concatenate([np.linspace(0,.90,SG-3),[.955,.988,1.]]);T0=np.linspace(0,1,M_);C_=np.stack([np.interp(U_,T0,gaussian_filter(P_[q_][:,k_],.8,mode='nearest')) for k_ in range(3)],1);T_=np.gradient(C_,axis=0);T_/=np.linalg.norm(T_,axis=1)[:,None]+1e-9;ref=np.array([1,0,0.]) if abs(T_[0,0])<.8 else np.array([0,1.,0]);b0=len(vs);tw0=r3.random()*6;turns=Ln[q_]/.030
    for i_ in range(SG):
        ref=ref-(ref@T_[i_])*T_[i_];ref/=np.linalg.norm(ref);B_=np.cross(T_[i_],ref);u_=U_[i_]
        soft=np.sqrt(max(0,1-((u_-.90)/.10)**2)) if u_>.90 else 1.                      # the end is round, like a brush, never a point
        r_=rad[q_]*(.92+.20*np.sin(np.pi*min(1,u_*1.15))-.26*u_**2.2)*max(soft,.02);tw=tw0+u_*turns*2*np.pi*.5
        for j_ in range(SD+1):
            an=2*np.pi*j_/SD;lob=1+.115*np.cos(2*an);vs.append(C_[i_]+(ref*np.cos(an+tw)+B_*np.sin(an+tw))*r_*lob);uv_.append((j_/SD,u_*Ln[q_]/.10))
    for i_ in range(SG-1):
        for j_ in range(SD):a_=b0+i_*(SD+1)+j_;fc.append((a_,a_+1,a_+SD+2,a_+SD+1))
me=bpy.data.meshes.new('locs');me.from_pydata([tuple(x) for x in vs],[],fc);lc=bpy.data.objects.new('locs',me);S.collection.objects.link(lc);ul=me.uv_layers.new(name='uv')
for l in me.loops:ul.data[l.index].uv=uv_[l.vertex_index]
lc.vertex_groups.new(name='Bip01 Head').add(list(range(len(vs))),1,'REPLACE')
# what a twist looks like when it's DRAWN: two fat strands, an ink line where they meet, a few long brush strokes along each. No noise
HH,WW=1024,256;yy_,xx_=np.mgrid[0:HH,0:WW];u_=xx_/WW;w_=yy_/HH
def tn(sx_,sy_):
    n_=np.tile(r3.normal(size=(HH,WW)),(3,3)).astype('f4');n_=cv2.GaussianBlur(n_,(0,0),sigmaX=sx_,sigmaY=sy_)[HH:2*HH,WW:2*WW];return (n_-n_.mean())/n_.std()
wob=.012*tn(20,40);val=np.abs(((u_+wob-.25)%.5)-.0);val=np.minimum(val,.5-val)                 # 0 in the groove between the strands
lobe=np.sqrt(np.clip(1-((.25-val)/.27)**2,0,1));strk=ss(.75,1.5,tn(4,46))*ss(.05,.12,val);rib=.5+.5*np.sin(2*np.pi*(w_*16+val*2.2+.10*tn(16,16)));rib=ss(.80,.97,rib)*ss(.03,.09,val)
ink_=1-ss(.012,.034,val);hgt=(lobe*.8+.10*strk-.16*rib-.5*ink_).astype('f4');hgt=cv2.GaussianBlur(hgt,(0,0),1.6)
cl=((.0085+.0085*lobe+.020*strk)*(1-.55*rib)*(1-.88*ink_)+.0008)[...,None]*np.array([1.16,.97,.88],'f4')
gx_=(np.roll(hgt,-1,1)-np.roll(hgt,1,1))*5.;gy_=(np.roll(hgt,-1,0)-np.roll(hgt,1,0))*5.;nn_=np.stack([-gx_,gy_,np.ones_like(gx_)],-1);nn_/=np.linalg.norm(nn_,axis=-1)[...,None];save('locN',nn_*.5+.5);hgt=np.clip(hgt,0,1)
setmat(lc,mat('loc',save('loc',np.sqrt(np.clip(cl,0,1))),.80,None,save('locB',hgt[...,None].repeat(3,2)),.7,.2))
fr=mat('frame',(.006,.006,.007),.22,None,None,0,.6);le=mat('lens',(.004,.005,.008),.06,None,None,0,.9)
# tactical glasses: two hard-cut smoked lenses under one straight brow bar, a side shield each, flat arms. No round lines anywhere: issue kit, but his size
OUT=[(-.0285,.0128),(.0262,.0150),(.0325,.0085),(.0290,-.0072),(.0175,-.0150),(-.0150,-.0142),(-.0262,-.0040)]   # x from the lens's middle, outward = +
def bend(X_):return .85*X_*X_*4.6
def lens(sd,infl,y,m,name,th):
    pts=[];n0=len(OUT);ctr=np.mean(OUT,0)
    for i in range(n0):
        a_=np.array(OUT[i]);b_=np.array(OUT[(i+1)%n0])
        for k in range(6):
            q_=a_+(b_-a_)*k/6;d_=q_-ctr;pts.append(tuple(q_+d_/np.linalg.norm(d_)*infl))
    vs=[]
    for q_ in(0,th):
        for x_,z_ in pts:
            X_=sd*(.0350+x_);vs.append((X_,y+q_+bend(X_)+.10*(-z_ if z_<0 else 0)*1.,1.6905+z_))
    n_=len(pts);f1=tuple(range(n_))[::-1];f2=tuple(range(n_,2*n_));fc=[f1,f2]+[(i,(i+1)%n_,n_+(i+1)%n_,n_+i) for i in range(n_)]
    if sd<0:fc=[f[::-1] for f in fc]
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fc);o=bpy.data.objects.new(name,me);S.collection.objects.link(o);act(o);b=o.modifiers.new('b','BEVEL');b.width=.0007;b.segments=2;b.limit_method='ANGLE';bpy.ops.object.modifier_apply(modifier='b');me=o.data;me.materials.append(m);o.vertex_groups.new(name='Bip01 Head').add(list(range(len(me.vertices))),1,'REPLACE');return o
yF=-.1375
gun=mat('gun',(.055,.056,.062),.30,None,None,0,.9)
for sd in(1,-1):
    lens(sd,.0016,yF,fr,'fr%d'%sd,.0036);lens(sd,-.0006,yF-.0007,le,'le%d'%sd,.002)
    hv_=V(hd);near=[hv_[(abs(hv_[:,2]-1.697)<.008)&(abs(hv_[:,1]-y_)<.008)&(abs(hv_[:,0])<.0785)] for y_ in(-.07,-.045,-.02)];wx=max(abs(a_[:,0]).max() for a_ in near if len(a_))+.0022
    P=np.array([[sd*.0660,yF+bend(.066)+.001,1.7000],[sd*(wx-.0010),yF+.034,1.6995],[sd*wx,-.070,1.6990],[sd*wx,-.030,1.6985],[sd*(wx-.001),.004,1.6965]])
    u=np.linspace(0,1,len(P));U=np.linspace(0,1,24);P=np.stack([np.interp(U,u,P[:,k]) for k in range(3)],1);P=gaussian_filter(P,(1.,0),mode='nearest');ribbon(P,np.array([[sd,0,0.]]*24),.0085,.0030,'tmp%d'%sd,gun,'Bip01 Head')
    Q=P[:9].copy();Q[:,2]-=.0072;ribbon(Q,np.array([[sd,0,0.]]*9),.0125,.0016,'fr%ds'%sd,le,'Bip01 Head')
P=np.array([[x,yF+bend(x)-.0012,1.7058+.0012*abs(x)/.06] for x in np.linspace(-.0660,.0660,30)]);ribbon(P,np.array([[0,-1,0.]]*30),.0046,.0034,'frbar',gun,'Bip01 Head')
box('bridge',(0,yF+.0010,1.6965),(.0130,.0040,.0050),gun,'Bip01 Head',.001)
for o in list(O):
    if o.name in('torsoSl','sl18','legs18','sl04','slP','legL','legM','belt','cords','torso'):bpy.data.objects.remove(o)
LEG=.075;SHO=.016
def prop(v):
    v=v.copy();s_=np.sign(v[:,0]);a=abs(v[:,0]);z=v[:,2].copy()
    v[:,2]=np.where(z<.15,z,np.where(z<.92,.15+(z-.15)*(1+LEG/.77),z+LEG))
    k=np.maximum(ss(.05,.20,a)*ss(1.10,1.36,z),ss(.225,.30,a)*ss(.86,.90,z)*(a>.3)+ss(.225,.30,a)*(a<=.3));v[:,0]+=s_*SHO*k*((z>.88)|(a>.45));return v
for o in O:
    if o.type=='MESH':setV(o,prop(V(o)))
act(rig);bpy.ops.object.mode_set(mode='EDIT');Mr=rig.matrix_world;Mi=Mr.inverted()
for b in rig.data.edit_bones:b.use_connect=False
pts={b.name:(prop(np.array([(Mr@b.head)[:],(Mr@b.tail)[:]])),b.roll,(b.tail-b.head).copy()) for b in rig.data.edit_bones}
for b in rig.data.edit_bones:
    p_,r_,dv=pts[b.name];z_=b.z_axis.copy();b.head=Mi@Vector(p_[0]);b.tail=b.head+dv;b.align_roll(z_)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.data.objects['body'].hide_render=True
for o in O:
    if o.type=='MESH' and o.name!='body':
        for p_ in o.data.polygons:p_.use_smooth=True
        for m in list(o.modifiers):o.modifiers.remove(m)
        o.parent=None;m=o.modifiers.new('rig','ARMATURE');m.object=rig
print('OBJ',[(o.name,len(o.data.polygons)) for o in O if o.type=='MESH'])
bpy.ops.wm.save_as_mainfile(filepath=W+'hero.blend')
