exec(open("dress.py").read().split("relink()\nWOOL")[0].replace("a.blend","b.blend"))
import re
tor,slv,sk,head,col=O['torso'],O['sleeves'],O['skirt'],O['head'],O['collarO']
# ---------------- the Watch's emblem: iron clasp on the mantle's chain, and sewn on his back
ps=re.findall(r'd="([^"]+)"',open('../vz/assets/watch-emblem.svg').read());img=np.zeros((1024,1024),'u1')
for p in ps:
    for sub_ in re.split('(?=M)',p):
        n=np.array([float(x) for x in re.findall(r'-?\d+\.?\d*',sub_)])
        if len(n)>5:t=np.zeros_like(img);cv2.fillPoly(t,[(n.reshape(-1,2)*1.024).round().astype(np.int32)],255);img=cv2.bitwise_xor(img,t)
cv2.imwrite('emb.png',img)
for nm in('woolN',):
    m=bpy.data.materials[nm]                              # crimson thread on black wool, only on the back
for o,base in((tor,'woolN'),):
    m=bpy.data.materials[base].copy();m.name='woolBack';o.data.materials.clear();o.data.materials.append(m);N=m.node_tree;b=[n for n in N.nodes if n.type=='BSDF_PRINCIPLED'][0];src=b.inputs['Base Color'].links[0].from_socket
    g=N.nodes.new('ShaderNodeNewGeometry');sp=N.nodes.new('ShaderNodeSeparateXYZ');N.links.new(g.outputs['Position'],sp.inputs[0])
    def M(op,a,b_):
        n=N.nodes.new('ShaderNodeMath');n.operation=op
        for i,x in enumerate((a,b_)):
            if isinstance(x,(int,float)):n.inputs[i].default_value=x
            else:N.links.new(x,n.inputs[i])
        return n.outputs[0]
    sz=.30;u=M('ADD',M('MULTIPLY',sp.outputs[0],-1/sz),.5-.02);w=M('ADD',M('MULTIPLY',M('SUBTRACT',sp.outputs[2],1.27),1/sz),.5);cx=N.nodes.new('ShaderNodeCombineXYZ');N.links.new(u,cx.inputs[0]);N.links.new(w,cx.inputs[1])
    t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/emb.png');t.image.colorspace_settings.name='Non-Color';t.extension='CLIP';N.links.new(cx.outputs[0],t.inputs[0]);f=M('MULTIPLY',t.outputs[0],M('GREATER_THAN',sp.outputs[1],.03))
    wv=N.nodes.new('ShaderNodeTexWave');wv.inputs['Scale'].default_value=130;wv.bands_direction='DIAGONAL';N.links.new(g.outputs['Position'],wv.inputs[0]);f=M('MULTIPLY',f,M('ADD',M('MULTIPLY',wv.outputs[1],.5),.6))
    mx=N.nodes.new('ShaderNodeMix');mx.data_type='RGBA';N.links.new(f,mx.inputs[0]);N.links.new(src,mx.inputs[6]);mx.inputs[7].default_value=(.23,.010,.018,1);N.links.new(mx.outputs[2],b.inputs['Base Color'])
iron=bpy.data.materials['iron'];lea=bpy.data.materials['lea'];bt=tree(tor,col);mt=tree(O['mantle'],tor,col)
def onF(x,z,tr):h=tr.ray_cast(Vector((x,-1,z)),Vector((0,1,0)));return np.array(h[0][:]),np.array(h[1][:])
def tube(name,P,rad,m,closed=False):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=rad;cu.bevel_resolution=3;sp=cu.splines.new('POLY');sp.points.add(len(P)-1);sp.use_cyclic_u=closed;cu.use_fill_caps=True
    for q,p in zip(sp.points,P):q.co=(*map(float,p),1)
    o=bpy.data.objects.new(name,cu);S.collection.objects.link(o);cu.materials.append(m);return o
def chain(A,B,sag,tr,step=.0115):
    n=int(np.linalg.norm(np.array(A)-B)*1.06/step)
    for i in range(n+1):
        t=i/n;x=A[0]*(1-t)+B[0]*t;z=A[1]*(1-t)+B[1]*t-sag*4*t*(1-t);p,nn=onF(x,z,tr);p=p+nn*.005;x2=A[0]+(B[0]-A[0])*(t+.01);z2=A[1]*(1-t-.01)+B[1]*(t+.01)-sag*4*(t+.01)*(1-t-.01);d=np.array([x2-x,0,z2-z]);d/=np.linalg.norm(d);s=np.cross(d,nn);s/=np.linalg.norm(s);s=s if i%2 else (s*.35+nn*.94)
        a=np.linspace(0,2*np.pi,14)[:-1];tube('ch',[p+d*np.cos(q)*.0085+s*np.sin(q)*.0048 for q in a],.0016,iron,True)
cz=(-.012,1.392);chain((-.052,1.402),cz,.001,mt);chain(cz,(.066,1.424),.012,bt)
p,n=onF(*cz,bt);p=p+n*.009
bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.027,depth=.006,location=tuple(p),rotation=Vector(n).to_track_quat('Z','Y').to_euler());bpy.context.object.data.materials.append(iron);apply(bpy.context.object,'BEVEL',width=.0015,segments=2)
bm=bmesh.new();cts,_=cv2.findContours(img,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_TC89_L1);sd=np.cross([0,0,1.],n);sd/=np.linalg.norm(sd);up=np.cross(n,sd)
emt=mat('embI',(.30,.29,.28),.32,.6,metal=.8)
for c_ in cts:
    if len(c_)<3:continue
    q=(c_[:,0]/1024-.5)*.044;V_=[bm.verts.new(tuple(p+n*.0036-sd*(-a)*1-up*b_)) for a,b_ in q]
    try:bm.faces.new(V_)
    except Exception as e:print(e)
bmesh.ops.triangulate(bm,faces=bm.faces);me=bpy.data.meshes.new('clasp');bm.to_mesh(me);o=bpy.data.objects.new('clasp',me);S.collection.objects.link(o);me.materials.append(emt);o.modifiers.new('s','SOLIDIFY').thickness=.0016
# ---------------- his face: sun-darkened skin, silver hair combed back, a short silver beard
m=head.data.materials[0];N=m.node_tree;b=[n for n in N.nodes if n.type=='BSDF_PRINCIPLED'][0];src=b.inputs['Base Color'].links[0].from_socket;x=N.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;N.links.new(src,x.inputs[6]);x.inputs[7].default_value=(.40,.45,.47,1);N.links.new(x.outputs[2],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.55;b.inputs['Subsurface Weight'].default_value=.12;b.inputs['Subsurface Radius'].default_value=(.012,.004,.002)
apply(head,'SUBSURF',levels=1);hb=tree(head);v=V(head);top=v[:,2].max();fy=v[:,1].min();print('HEAD top',top,'nose y',fy,'nose z',v[v[:,1].argmin()])
nz=v[v[:,1].argmin()];np.save('nose.npy',nz)
me=head.data;me.calc_loop_triangles();T=np.array([t.vertices[:] for t in me.loop_triangles]);A,B,C=v[T[:,0]],v[T[:,1]],v[T[:,2]];ar=np.linalg.norm(np.cross(B-A,C-A),axis=1);cN=np.cross(B-A,C-A)/ar[:,None]
cen=np.array([0,-.035,nz[2]+.02])
def scatter(n,dens):
    i=rng.choice(len(T),n,p=ar/ar.sum());r1=np.sqrt(rng.random(n));r2=rng.random(n);P=(1-r1)[:,None]*A[i]+(r1*(1-r2))[:,None]*B[i]+(r1*r2)[:,None]*C[i];k=rng.random(n)<dens(P,cN[i]);return P[k],cN[i][k]
def strands(name,P,Nn,steps,L,dirf,lift,rad,m,clump=0):
    n=len(P);X=np.zeros((n,steps,3));
    for i in range(n):
        p=P[i].copy();nn=Nn[i];l=L[i]/(steps-1);q=p.copy()
        for s in range(steps):
            X[i,s]=q+nn*lift(s/(steps-1),i)
            d=dirf(q,nn,s/(steps-1),i);d=d-(d@nn)*nn;d/=np.linalg.norm(d)+1e-9;q=q+d*l;h=hb.find_nearest(Vector(q));q=np.array(h[0][:]);nn=np.array(h[1][:])
    if clump:
        t=cKDTree(P);gi=rng.choice(n,max(4,n//clump),replace=False);_,j=cKDTree(P[gi]).query(P);w=np.linspace(0,1,steps)[None,:,None]**1.2*.62;X=X*(1-w)+X[gi[j]]*w+0*(X)
    h=bpy.data.hair_curves.new(name);h.add_curves([steps]*n);h.points.foreach_set('position',X.astype('f4').ravel());r=(rad*np.linspace(1,.25,steps))[None].repeat(n,0)
    a=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT');a.data.foreach_set('value',r.astype('f4').ravel());o=bpy.data.objects.new(name,h);S.collection.objects.link(o);h.materials.append(m);print(name,n);return o
def hmat(name,c,c2):
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];i=N.nodes.new('ShaderNodeHairInfo');r=N.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(*c,1);r.color_ramp.elements[1].color=(*c2,1);N.links.new(i.outputs['Random'],r.inputs[0]);N.links.new(r.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.45;b.inputs['Specular IOR Level'].default_value=.4;return m
silver=hmat('silver',(.030,.029,.030),(.50,.48,.45));grey=hmat('grey',(.022,.019,.018),(.42,.40,.37))
z0=nz[2]                                                  # nose tip height; eyes are about 4 cm above it
def dh(P,N_):
    x,y,z=P.T;fr=z0+.112-.010*np.exp(-(x/.014)**2)+.006*np.exp(-((abs(x)-.040)/.014)**2)-.030*ss(.050,.068,abs(x))+.004*np.sin(x*310);front=ss(fr-.002,fr+.020,z+.25*(y+.10)*(y>-.10))
    side=ss(-.050,-.038,y+.10*(z-(z0+.09))*-1)*ss(z0+.012,z0+.03,z);ear=np.exp(-(((y+.018)/.022)**2+((z-(z0+.018))/.030)**2))*(abs(x)>.066)
    back=ss(.0,.02,y)*ss(z0-.045,z0-.015,z);return np.clip(np.maximum(np.maximum(front,side*(y>-.045)*.8),back)*(1-ss(.2,.5,ear)),0,1)
P,Nn=scatter(150000,dh);tp=ss(z0+.055,z0+.10,P[:,2]);L=.013+.070*tp+rng.normal(0,.007,len(P))
def dirh(q,n,t,i):side=np.sign(q[0]);return np.array([side*.22+.20*np.sin(i*12.9)+.18*np.sin(q[0]*170+q[1]*30),1.0,-.12-.75*ss(z0+.09,z0+.03,q[2])+.35*ss(-.05,-.09,q[1])*(1-t)])
strands('hair',P,Nn,9,np.clip(L,.012,.1),dirh,lambda t,i:.0008+(.0015+.0085*tp[i]*(1.0+.35*ss(-.05,-.085,P[i,1])))*np.sin(np.pi*min(1,t*.62+.05))*(.55+.45*((i*7919)%97)/97),.00016,silver,60)
mz=z0-.030                                                # the mouth line
def db(P,N_):
    x,y,z=P.T;ax=abs(x);jaw=ss(mz+.002+.62*(ax-.028)*(ax>.028)+.0,mz-.012+.62*(ax-.028)*(ax>.028),z)*ss(-.028,-.038,y+.12*(ax-.06));lip=np.exp(-((x/.027)**4+((z-mz)/.0095)**4));mou=np.exp(-((z-(z0-.0165-.16*ax))/.0055)**2)*(ax<.036)*(y<-.09);neck=ss(z0-.098,z0-.085,z);sb=(ax>.055)*ss(-.055,-.046,y)*ss(-.022,-.034,y)*ss(z0+.05,z0+.02,z)*(z>mz)
    return np.clip(np.maximum(np.maximum(jaw*(1-lip)*.62,mou),sb*.7)*neck*(1-lip*.95),0,1)
P,Nn=scatter(170000,db);chin=np.exp(-(P[:,0]/.03)**2)*(P[:,2]<mz-.01);L=.0055+.0075*chin+rng.normal(0,.0018,len(P))
def dirb(q,n,t,i):mo=(q[2]>mz+.004)&(abs(q[0])<.04);return np.array([np.sign(q[0])*(.9 if mo else .12)+.18*np.sin(i*7.7),-.25,-.55 if mo else -1.])
strands('beard',P,Nn,5,np.clip(L,.004,.03),dirb,lambda t,i:.0004+(.0028+.003*chin[i])*t,.00013,grey,14)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/w/c.blend')
