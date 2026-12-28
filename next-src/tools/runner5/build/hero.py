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
gh=twoTex(hood,[(fh,.0030),(fs,.0030)],None,'h')
isT=[('m027' in x) for x in names]
ms=[]
for s,t in enumerate(isT):
    c=cloth(torso_t if t else pol_t,.0125);g=gh[s];halo=cv2.GaussianBlur(g,(0,0),9)*1.2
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
gp=thread(pants,fp,.0030);c=cloth(pol_t,.0095);halo=cv2.GaussianBlur(gp,(0,0),9)*1.2
setmat(pants,mat('pants',save('pants',np.sqrt(np.clip(c,0,1))),.85,save('pantsE',np.clip(gp[...,None]*VB+halo[...,None]*VB*.10,0,1)),save('pantsB',np.clip(detail(pol_t)*.4,0,1)[...,None].repeat(3,2)),.25,.16,fold=1))
pants.data.polygons.foreach_set('material_index',[0]*len(pants.data.polygons))
# ------------------------------------------------ hood: same cloth, a size up
h=O['hood'];v=V(h);cc=np.array([0,.045,1.47]);v=cc+(v-cc)*np.array([1.13,1.16,1.10]);v[:,2]-=.004;setV(h,v);sub(h,2)
CR=np.array([.150,.0050,.0105],'f4')                                     # the crimson lining
hv_=V(h);hn_=np.empty(len(hv_)*3);h.data.vertices.foreach_get('normal',hn_);hn_=hn_.reshape(-1,3);ax_=np.stack([hv_[:,0],hv_[:,1]-(.005+.62*np.clip(hv_[:,2]-1.44,0,1)*0),np.zeros(len(hv_))],1);ax_/=np.linalg.norm(ax_,axis=1)[:,None]+1e-6
inn,_=uvmap(h,SR,((hn_*ax_).sum(1)+.35*np.clip(hn_[:,2],0,1)*0)[:,None]);inn=cv2.GaussianBlur(inn[...,0],(0,0),4);inn=ss(-.10,-.22,inn)
hc_=cloth(torso_t,.0135);hc_=hc_*(1-inn[...,None])+(CR*np.clip(detail(torso_t),.6,1.5)[...,None])*inn[...,None]
setmat(h,mat('hood',save('hood',np.sqrt(np.clip(hc_,0,1))),.88,None,save('hoodB',np.clip(detail(torso_t)*.4,0,1)[...,None].repeat(3,2)),.3))
sub(O['tee'],2);setmat(O['tee'],mat('tee',(.012,.012,.014)))
# ------------------------------------------------ high tops: left shoe mirrored, black leather, Vanta in the sole
sh_=O['shoe'];bpy.data.objects.remove(O['shoeR']);sub(sh_,2);v=V(sh_)
a_=.30;c_=np.array([.125,-.03]);d_=v[:,:2]-c_;ax_=np.array([.22,-.975]);sd_=np.array([.975,.22]);L_=d_@ax_;S_=d_@sd_;toe=ss(-.02,.11,L_);up_=ss(.09,.15,v[:,2])
S_=S_*(1.17+.07*toe+.07*up_);L_=L_*1.075+.004;v[:,:2]=c_+L_[:,None]*ax_+S_[:,None]*sd_
v[:,2]=np.where(v[:,2]<.03,v[:,2]*1.30,v[:,2]+.009)+.014*toe*ss(.035,.075,v[:,2]);setV(sh_,v)
s4=rs(src('m006_body_color'));l=lum(s4);sat=s4.max(2)-s4.min(2)
base=np.clip(.012+.075*l**1.6,0,1)[...,None]*np.array([1,1,1.05],'f4');acc=ss(.12,.3,cv2.GaussianBlur(sat,(0,0),1.2))
base=base*(1-acc[...,None])+acc[...,None]*np.array([.16,.008,.014],'f4')*(.5+l[...,None])
pos,mk=uvmap(sh_,SR,v);ge=np.exp(-((pos[...,2]-.026)/.0038)**2)*mk
setmat(sh_,mat('shoe',save('shoe',np.sqrt(base)),.42,save('shoeE',np.clip(ge[...,None]*VB*.8,0,1)),save('shoeB',np.clip(l,0,1)[...,None].repeat(3,2)),.35,.5))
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
    P=[];Nn=[];turns=7.6;n=int(turns*40)
    for i in range(n):
        u=i/n;th=u*turns*2*np.pi+1.1;z=.118+u*.172+.007*np.sin(th+sd*.7)
        k=ss(.13,.30,np.array(z));r=.047+.011*k+.0022*np.sin(3*th+u*9)+.0016*np.sin(7*th+u*31)+.0030*(u*turns%1)
        c0=np.array([.118*(1-k)+.112*k,.018*(1-k)+.012*k]);P.append([sd*(c0[0]+r*np.cos(th)),c0[1]+1.10*r*np.sin(th),z]);Nn.append([sd*np.cos(th),np.sin(th),-.32])
    w=ribbon(P,Nn,.038,.0026,'wrap%d'%sd,velvet,'Bip01 %s Calf'%('L' if sd>0 else 'R'),.7)
    P=[];Nn=[]                                                       # the binding: two and a half turns over the trouser end
    for i in range(110):
        u=i/109;th=u*2.5*2*np.pi+.4;z=.256+.030*u+.004*np.sin(th+1.);r=.0625+.0030*(u*2.5)+.0012*np.sin(3*th)+.0010*np.sin(7*th+u*9);P.append([sd*(.112+r*np.cos(th)),.012+1.03*r*np.sin(th),z]);Nn.append([sd*np.cos(th),np.sin(th),-.15])
    ribbon(P,Nn,.030,.0030,'bind%d'%sd,velvet,'Bip01 %s Calf'%('L' if sd>0 else 'R'),.6)
    p0=np.array([sd*(.112+.070),.030,.262]);P=[];Nn=[]
    for i in range(26):
        u=i/25;P.append([p0[0]+sd*(.006+.016*np.sin(u*3)),p0[1]+.018*u+.006*np.sin(u*8),p0[2]-.115*u]);Nn.append([sd,.15,0])
    ribbon(P,Nn,.030,.0022,'tail%d'%sd,velvet,'Bip01 %s Calf'%('L' if sd>0 else 'R'))
# ------------------------------------------------ satchel + strap, thigh pack
gearT=rs(src('m158_equipment_color'));gc=np.clip(.030*np.clip(detail(gearT,14),.3,2.2)**1.2+.05*ss(.5,.9,lum(gearT)),0,1)[...,None]*np.array([1,1.0,1.06],'f4')
gm=mat('gear',save('gear',np.sqrt(gc)),.55,None,save('gearB',np.clip(lum(gearT)*1.5,0,1)[...,None].repeat(3,2)),.5,.5)
hv=V(hood);T=cKDTree(hv)
p=O['pouch'];sub(p,1);v=V(p);c0=v.mean(0);v=(v-c0)*np.array([1.30,1.12,1.22]);v=v+np.array([.205,.120,.865]);setV(p,v);setmat(p,gm)
for x in list(p.vertex_groups):p.vertex_groups.remove(x)
p.vertex_groups.new(name='Bip01 Pelvis').add(list(range(len(v))),1,'REPLACE')
th_=O['thigh'];sub(th_,1);v=V(th_);c1_=v.mean(0);v=(v-c1_)*np.array([1.05,1.05,1.12])+np.array([-.205,-.012,.660]);setV(th_,v);setmat(th_,gm)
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
A=np.array((-.115,.020,1.49));B=np.array((.215,.055,.935));mid=(A+B)/2;ax=(A-B)/np.linalg.norm(A-B);fw=np.array([0,1.,0]);fw-=(fw@ax)*ax;fw/=np.linalg.norm(fw)
from scipy.spatial import ConvexHull
xy=[]
for t_ in np.linspace(0,2*np.pi,240,endpoint=False):
    d=ax*np.cos(t_)+fw*np.sin(t_);hit=bvh.ray_cast(Vector(mid+d*1.2),Vector(-d));r=1.2-hit[3] if hit[0] else .3;xy.append([np.cos(t_)*r,np.sin(t_)*r])
xy=np.array(xy);H=xy[ConvexHull(xy).vertices];H=np.concatenate([H,H[:1]]);s_=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(H,axis=0),axis=1))]);tt=np.linspace(0,s_[-1],160,endpoint=False)
px=gaussian_filter(np.interp(tt,s_,H[:,0]),3,mode='wrap');py=gaussian_filter(np.interp(tt,s_,H[:,1]),3,mode='wrap');px=np.append(px,px[0]);py=np.append(py,py[0])
tx,ty=np.gradient(px),np.gradient(py);Nn=ty[:,None]*ax-tx[:,None]*fw;Nn/=np.linalg.norm(Nn,axis=1)[:,None];Nn*=np.sign((Nn*(px[:,None]*ax+py[:,None]*fw)).sum())
ribbon(mid+px[:,None]*ax+py[:,None]*fw+Nn*.002,Nn,.036,.0035,'strap',web,hood)
bm=bmesh.new();bm.from_mesh(pants.data);bv2=BVHTree.FromBMesh(bm)
for z in(.725,.600):
    P=[];Nn=[]
    for t_ in np.linspace(0,2*np.pi,49):
        d=np.array([np.cos(t_),np.sin(t_),0]);o0=np.array([-.112,-.005,z]);h_=bv2.ray_cast(Vector(o0),Vector(d));r=min(h_[3] if h_[0] else .1,.104/max(d[0],.05));P.append(r);Nn.append(d)
    from scipy.ndimage import maximum_filter1d;r=gaussian_filter(maximum_filter1d(np.array(P),7,mode='wrap'),2.5,mode='wrap');ribbon(np.array([[-.112,-.005,z]])+np.array(Nn)*r[:,None],Nn,.030,.004,'thst%d'%int(z*100),web,pants)
# a small Vanta cell on satchel and pack
glow=mat('cell',(.02,.1,.3),.3,True)
def box(name,c,s,m,g,bev=.003):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.name=name;o.scale=s;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;bpy.ops.object.modifier_apply(modifier='b');o.data.materials.append(m);o.vertex_groups.new(name=g).add(list(range(len(o.data.vertices))),1,'REPLACE')
    for p in o.data.polygons:p.use_smooth=True
    return o
plate=mat('plate',(.03,.031,.035),.35,None,None,0,.6)
pv=V(O['pouch']);pc=(pv[:,0].min()+pv[:,0].max())/2;py_=pv[(abs(pv[:,0]-pc)<.03)&(abs(pv[:,2]-.862)<.02)][:,1].max()+.002
py_-=.0125;box('ce',(pc,py_+.0055,.862),(.050,.006,.0045),glow,'Bip01 Pelvis',.0015)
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
sm=cv2.bilateralFilter(ht,0,.10,16);lin=(ht*.35+sm*.65)**2.2
lo=cv2.GaussianBlur(lin,(0,0),60);mean=np.array([.150,.070,.040],'f4');lin=lin*(1-.45+.45*mean/(lo+.004))
SK=np.array([.315,.150,.083],'f4');lin=np.clip(lin*(SK/mean),0,.75)
scalp=poly([(550,60),(550,300),(600,300),(712,262),(745,420),(770,470),(1100,540),(1100,0),(560,0)],10)*(ss(.0,.02,Y)+ss(1.72,1.735,Z)).clip(0,1)*mk
old=np.clip(ss(.34,.22,cv2.GaussianBlur(lum(ht),(0,0),5))*((Y>-.02)|(Z>1.735)),0,1).astype('f4');old=np.maximum(old,poly([(690,175),(700,235),(716,262),(722,300),(730,440),(765,440),(785,330),(800,150)],3));old=cv2.GaussianBlur(cv2.dilate(old,np.ones((15,15))),(0,0),8)
c=lin*(1-old[...,None])+SK*(.86+.03*gr[...,None])*old[...,None]
ue=np.zeros((HS,HS),'f4')
for cx_ in(474,626):cv2.ellipse(ue,tuple(PX((cx_,336)).tolist()),tuple(PX((40,11)).tolist()),0,0,360,1.,-1,cv2.LINE_AA,3)
ue=cv2.GaussianBlur(ue,(0,0),9*K)*.55;c=c*(1-ue[...,None])+SK*.92*ue[...,None]          # rested, not tired
# sharp line-up, low taper
hair=poly([(550,147),(610,152),(655,159),(684,172),(692,212),(716,258),(741,272),(746,330),(752,372),(772,372),(778,322),(838,318),(872,372),(880,440),(960,456),(1100,452),(1100,-20),(550,-20)],1.0)*mk
dens=ss(1.655,1.728,Z+.004*ss(.02,.08,Y)-.020*np.exp(-((Y+.055)/.03)**2)*(Z<1.745))**1.2*hair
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
MOVE={'MouthCorner':(.0036,.0024,.0080),'Caninus':(.0010,.0003,.0024),'Cheek':(.0010,-.0016,.0030),'InnerEyebrow':(.0008,0,.0002),'MMiddleEyebrow':(0,.0008,.0002),'OuterEyebrow':(0,0,.0010),'EyeBlinkTop':(0,0,-.0009),'EyeBlinkBottom':(0,0,.0006),'MBottomLip':(0,.0010,.0030),'MouthBottom':(0,-.0002,.0034),'MJaw':(0,0,.0020)}
for i_,p_ in enumerate(hd.data.vertices):
    for a_ in p_.groups:
        nm=gi[a_.group]
        for k_,d_ in MOVE.items():
            if nm.endswith(k_) and not nm.endswith('OuterEyebrow' if k_=='X' else '~'):
                mv[i_]+=np.array([sx[i_]*d_[0],d_[1],d_[2]*(1.18 if (sx[i_]>0 and 'Mouth' in k_) else 1)])*a_.weight
v+=mv
ang_=np.exp(-((v[:,2]-1.597)/.017)**2-((v[:,1]+.022)/.034)**2)*ss(.030,.052,axx);v[:,0]+=sx*.0062*ang_;v[:,2]-=.0022*ang_      # jaw corners: out and down
edge_=np.exp(-((v[:,2]-1.578)/.012)**2-((v[:,1]+.070)/.030)**2)*ss(.018,.034,axx);v[:,0]+=sx*.0034*edge_;v[:,2]-=.0014*edge_         # the line from corner to chin
und=ss(1.572,1.550,v[:,2])*ss(1.505,1.535,v[:,2])*ss(-.005,-.045,v[:,1]);v[:,1]+=.0055*und;v[:,2]+=.0015*und                          # neck tucks in under it
jawk=ss(1.655,1.628,v[:,2])*ss(1.596,1.614,v[:,2])*ss(-.03,-.06,v[:,1]);v[:,0]*=1-.045*jawk                                           # lean between cheek and jaw
chk=np.exp(-((v[:,2]-1.645)/.018)**2)*ss(.030,.050,axx)*face;v[:,0]*=1-.035*chk                                  # cheek line
nose=np.exp(-((v[:,2]-1.655)/.014)**2)*ss(.026,.012,axx)*ss(-.095,-.112,v[:,1]);v[:,0]*=1-.13*nose                # narrower nose
chn=np.exp(-((v[:,2]-1.578)/.014)**2)*ss(.030,.010,axx)*face;v[:,1]-=.0036*chn;v[:,2]-=.0022*chn
cc_=np.exp(-((v[:,2]-1.576)/.012)**2)*np.exp(-((axx-.023)/.010)**2)*face;v[:,0]+=sx*.0030*cc_;v[:,1]-=.0022*cc_
setV(hd,v)
# studs
stud=mat('stud',(.02,.02,.022),.18,None,None,0,1.0)
for sd in(1,-1):
    q_=v[(v[:,0]*sd>.068)&(abs(v[:,2]-1.640)<.004)&(v[:,1]>-.022)&(v[:,1]<-.004)]
    if len(q_):
        p_=q_[np.argmax(q_[:,0]*sd)];bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.0027,location=p_);o=bpy.context.object;o.name='stud%d'%sd;bpy.ops.object.transform_apply(location=True);o.data.materials.append(stud);o.vertex_groups.new(name='Bip01 Head').add(list(range(len(o.data.vertices))),1,'REPLACE');print('LINE stud',p_)
bm=bmesh.new();bm.from_mesh(hd.data);bv3=BVHTree.FromBMesh(bm);r3=np.random.default_rng(11)
top_=np.array([v[i_] for i_ in range(len(v)) if v[i_,2]>1.752+.10*max(0,v[i_,1]-.03)*0 and v[i_,1]>-.090]);cand=[]
for _ in range(9000):
    a_=r3.uniform(-.075,.075);b_=r3.uniform(-.092,.088);h_=bv3.ray_cast(Vector((a_,b_,1.95)),Vector((0,0,-1)))
    if h_[0] and h_[0].z>1.7640+.012*ss(.02,.07,np.array(b_)) and abs(a_)<.062 and (h_[0].y>-.0865+2.2*a_*a_):
        p_=np.array(h_[0])
        if all(np.linalg.norm(p_-c_[0])>.0140 for c_ in cand):cand.append((p_,np.array(h_[1])))
root=np.array([c_[0] for c_ in cand]);rn=np.array([c_[1] for c_ in cand]);NL=len(root);M_=11
crown=np.array([.012,.045,0]);out_=root-crown;out_[:,2]=0;ol=np.linalg.norm(out_,axis=1)[:,None]+1e-6;dirn=out_/ol
fwd=ss(.0,-.05,root[:,1]);dirn=dirn+np.array([.32,-.75,0])*(fwd*.8+.15)[:,None];dirn+=r3.normal(0,.34,dirn.shape)*np.array([1,1,0]);dirn/=np.linalg.norm(dirn,axis=1)[:,None]
Ln=np.where(root[:,1]<-.055,r3.uniform(.040,.056,NL),r3.uniform(.050,.072,NL))*(1-.36*ss(.030,.055,abs(root[:,0])))*(1-.30*ss(.03,.07,root[:,1]))*r3.uniform(.86,1.08,NL);seg=Ln/(M_-1);rad=r3.uniform(.0040,.0050,NL)
tt_=np.linspace(0,1,M_);P_=root[:,None]+rn[:,None]*(np.sin(tt_*1.5)*.62)[None,:,None]*Ln[:,None,None]+dirn[:,None]*(tt_**1.4*.75)[None,:,None]*Ln[:,None,None]
base_=root-rn*.003;P_[:,0]=base_;up1=root+rn*(seg[:,None]*.95)+dirn*(seg[:,None]*.15);prev=P_.copy()
for it in range(260):
    vel_=(P_-prev)*.90;prev=P_.copy();P_=P_+vel_;P_[:,2:,2]-=.00006;P_[:,2:]+=dirn[:,None]*.000012
    for _k in range(6):
        P_[:,0]=base_;P_[:,1]=up1
        for j_ in range(1,M_):
            d_=P_[:,j_]-P_[:,j_-1];l_=np.linalg.norm(d_,axis=1)[:,None]+1e-9;c_=d_*((l_-seg[:,None])/l_);w0=0. if j_<=2 else .5
            P_[:,j_]-=c_*(1-w0);P_[:,j_-1]+=c_*w0
        d_=P_[:,2:]-P_[:,:-2];l_=np.linalg.norm(d_,axis=2)[...,None]+1e-9;c_=d_*(np.minimum(0,l_-1.86*seg[:,None,None])/l_)*.30;P_[:,2:]-=c_;P_[:,:-2]+=c_
    fl=P_[:,2:].reshape(-1,3);own=np.repeat(np.arange(NL),M_-2);rr=np.repeat(rad,M_-2)
    for a_,b_ in cKDTree(fl).query_pairs(.0092):
        if own[a_]!=own[b_]:
            d_=fl[b_]-fl[a_];l_=np.linalg.norm(d_)+1e-9;m_=(rr[a_]+rr[b_])*.90-l_
            if m_>0:fl[a_]-=d_/l_*m_*.4;fl[b_]+=d_/l_*m_*.4
    for a_ in range(len(fl)):
        h_=bv3.find_nearest(Vector(fl[a_]));n_=np.array(h_[1]);dd_=(fl[a_]-np.array(h_[0]))@n_
        if dd_<rr[a_]*.95:fl[a_]+=n_*(rr[a_]*.95-dd_)*.8
    P_[:,2:]=fl.reshape(NL,M_-2,3)
print('LINE locs',NL)
SD=7;SG=13;vs=[];fc=[];uv_=[]
for q_ in range(NL):
    U_=np.linspace(0,M_-1,SG);C_=np.stack([np.interp(U_,np.arange(M_),gaussian_filter(P_[q_][:,k_],.7,mode='nearest')) for k_ in range(3)],1);T_=np.gradient(C_,axis=0);T_/=np.linalg.norm(T_,axis=1)[:,None];ref=np.array([1,0,0.]) if abs(T_[0,0])<.8 else np.array([0,1.,0]);b0=len(vs);off=r3.random();ph=r3.random(2)*6
    for i_ in range(SG):
        ref=ref-(ref@T_[i_])*T_[i_];ref/=np.linalg.norm(ref);B_=np.cross(T_[i_],ref);u_=i_/(SG-1);r_=rad[q_]*(1.06-.22*u_+.07*np.sin(u_*17+ph[0])+.05*np.sin(u_*29+ph[1]))*(1 if i_<SG-1 else .45)
        for j_ in range(SD+1):
            an=2*np.pi*j_/SD;vs.append(C_[i_]+(ref*np.cos(an)+B_*np.sin(an))*r_+(T_[i_]*rad[q_]*.35 if i_==SG-1 else 0));uv_.append((j_/SD,off+u_*Ln[q_]/.10))
    for i_ in range(SG-1):
        for j_ in range(SD):a_=b0+i_*(SD+1)+j_;fc.append((a_,a_+1,a_+SD+2,a_+SD+1))
    b_=b0+(SG-1)*(SD+1);fc.append(tuple(b_+j_ for j_ in range(SD)))
me=bpy.data.meshes.new('locs');me.from_pydata([tuple(x) for x in vs],[],fc);lc=bpy.data.objects.new('locs',me);S.collection.objects.link(lc);ul=me.uv_layers.new(name='uv')
for l in me.loops:ul.data[l.index].uv=uv_[l.vertex_index]
lc.vertex_groups.new(name='Bip01 Head').add(list(range(len(vs))),1,'REPLACE')
# what a loc looks like: matted coils that wind round it, with loose fuzz
HH,WW=1024,256;yy_,xx_=np.mgrid[0:HH,0:WW];u_=xx_/WW;w_=yy_/HH;hgt=.5+.26*np.sin(2*np.pi*(2*u_+13*w_)+1.4*np.sin(2*np.pi*(3*w_))+.8*np.sin(2*np.pi*u_))
def tn(sx_,sy_):
    n_=np.tile(r3.normal(size=(HH,WW)),(3,3)).astype('f4');n_=cv2.GaussianBlur(n_,(0,0),sigmaX=sx_,sigmaY=sy_)[HH:2*HH,WW:2*WW];return (n_-n_.mean())/n_.std()
hgt=hgt+.10*tn(5,9)+.075*tn(1.1,3.2)+.05*tn(.8,.8);hgt=np.clip(hgt,0,1).astype('f4');cl=(.0062+.021*hgt**2.0)[...,None]*np.array([1.12,.98,.92],'f4')
gx_=(np.roll(hgt,-1,1)-np.roll(hgt,1,1))*4.2;gy_=(np.roll(hgt,-1,0)-np.roll(hgt,1,0))*4.2;nn_=np.stack([-gx_,gy_,np.ones_like(gx_)],-1);nn_/=np.linalg.norm(nn_,axis=-1)[...,None];save('locN',nn_*.5+.5)
setmat(lc,mat('loc',save('loc',np.sqrt(cl)),.92,None,save('locB',hgt[...,None].repeat(3,2)),.9,.12))
# shades: two flat rectangular lenses on a slim black frame
fr=mat('frame',(.006,.006,.007),.22,None,None,0,.6);le=mat('lens',(.004,.005,.008),.06,None,None,0,.9)
def lens(sd,infl,y,m,name,th):
    pts=[];a_,b_=.0300+infl,.0150+infl
    for i in range(40):
        t_=2*np.pi*i/40;cx=np.sign(np.cos(t_))*abs(np.cos(t_))**.38*a_;cz=np.sign(np.sin(t_))*abs(np.sin(t_))**.38*b_;cz=cz+(.0015 if cz>0 else 0)*0;pts.append((cx*(1 if cz>0 else .94),cz))
    vs=[];
    for q_ in(0,th):
        for x_,z_ in pts:
            X_=sd*.0345+x_;vs.append((X_,y+q_+ .9*X_*X_*4,1.6905+z_))
    n_=40;fc=[tuple(range(n_))[::-1],tuple(range(n_,2*n_))]+[(i,(i+1)%n_,n_+(i+1)%n_,n_+i) for i in range(n_)]
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fc);o=bpy.data.objects.new(name,me);S.collection.objects.link(o);act(o);b=o.modifiers.new('b','BEVEL');b.width=.0009;b.segments=2;b.limit_method='ANGLE';bpy.ops.object.modifier_apply(modifier='b');me=o.data;me.materials.append(m);o.vertex_groups.new(name='Bip01 Head').add(list(range(len(me.vertices))),1,'REPLACE');return o
yF=-.1365
for sd in(1,-1):
    lens(sd,.0022,yF,fr,'fr%d'%sd,.0040);lens(sd,-.0010,yF-.0006,le,'le%d'%sd,.002)
    hv_=V(hd);near=[hv_[(abs(hv_[:,2]-1.697)<.008)&(abs(hv_[:,1]-y_)<.008)&(abs(hv_[:,0])<.0785)] for y_ in(-.07,-.045,-.02)];wx=max(abs(a_[:,0]).max() for a_ in near if len(a_))+.0022
    P=[[sd*.0665,yF+.016,1.6985],[sd*(wx-.0005),yF+.026,1.6990],[sd*wx,-.070,1.6990],[sd*wx,-.030,1.6985],[sd*(wx-.001),.004,1.6965]]
    P=np.array(P);u=np.linspace(0,1,len(P));U=np.linspace(0,1,24);P=np.stack([np.interp(U,u,P[:,k]) for k in range(3)],1);P=gaussian_filter(P,(1.5,0),mode='nearest');ribbon(P,np.array([[sd,0,0.]]*24),.0062,.0028,'tmp%d'%sd,fr,'Bip01 Head')
box('bridge',(0,yF+.002,1.6955),(.016,.0035,.0045),fr,'Bip01 Head',.001)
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
