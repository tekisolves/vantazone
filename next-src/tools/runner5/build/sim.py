from kit import *
import time
GH,BH,GP,BP,STEPS=1.050,.34,1.050,.32,420      # heavy canvas: stiff to bend, so few folds, and big ones
bpy.ops.wm.open_mainfile(filepath='/home/claude/base/w/parts.blend')
O=bpy.data.objects;S=bpy.context.scene
def act(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
def join(a,b,snap):
    from scipy.spatial import cKDTree
    bm=bmesh.new();bm.from_mesh(a.data);A=np.array([v.co[:] for v in bm.verts if v.is_boundary]);t=cKDTree(A)
    bm=bmesh.new();bm.from_mesh(b.data)
    for v in bm.verts:
        if v.is_boundary:
            d,i=t.query(v.co[:])
            if d<snap: v.co=A[i]
    bm.to_mesh(b.data);act(a,b);bpy.ops.object.join()
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0006);bpy.ops.object.mode_set(mode='OBJECT');return a
def grp(o,name,w):
    g=o.vertex_groups.get(name) or o.vertex_groups.new(name=name)
    for i,x in enumerate(w):g.add([i],float(x),'REPLACE')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# ---- mirrored right leg = both legs
L=O['legR'].copy();L.data=O['legR'].data.copy();S.collection.objects.link(L);L.name='legM'
v=V(L);v[:,0]*=-1;setV(L,v);L.data.flip_normals()
for g in L.vertex_groups:
    if ' R ' in g.name:g.name=g.name.replace(' R ',' ~ ')
    elif ' L ' in g.name:g.name=g.name.replace(' L ',' R ')
for g in L.vertex_groups:g.name=g.name.replace(' ~ ',' L ')
pants=O['legR'];v=V(pants);v[abs(v[:,0])<.004,0]=0;setV(pants,v);v=V(L);v[abs(v[:,0])<.004,0]=0;setV(L,v)
pants=join(pants,L,.01);pants.name='pants'
hood=join(O['torso'],O['slP'],.03);hood.name='hoodie'
# ---- oversize the cut
v=V(hood);x,y,z=v.T.copy();s=np.sign(x);ax=abs(x)
sh=np.array([.19,.02,1.42]);wr=np.array([.595,-.075,1.045]);el=np.array([.42,.02,1.23])   # arm line
def armfr(p):
    q=p.copy();q[:,0]=abs(q[:,0]);best=None
    d1=el-sh;d2=wr-el;t1=np.clip(((q-sh)@d1)/(d1@d1),-.5,1);t2=np.clip(((q-el)@d2)/(d2@d2),0,1.4)
    c1=sh+t1[:,None]*d1;c2=el+t2[:,None]*d2
    use=(np.linalg.norm(q-c2,axis=1)<np.linalg.norm(q-c1,axis=1));c=np.where(use[:,None],c2,c1);t=np.where(use,.5+t2*.5,t1*.5)
    return q,c,t
q,c,t=armfr(v)
sl=ss(.17,.25,ax)*ss(.0,.12,t)                    # how much of a point is sleeve
cuff=ss(.90,.955,t)
r=q-c;k=1+sl*((.085-.045*ss(.45,.92,t))*(1-cuff)+.03*np.sin(np.pi*np.clip(t,0,1)))
q2=c+r*k[:,None];q2[:,2]-=sl*(1-cuff)*.012
new=q2.copy();new[:,0]*=np.where(s==0,1,s)
body=1-sl;hem=ss(.955,.90,z)
f=body*ss(1.50,1.36,z)
new[:,0]*=1+f*(.018-.004*hem);cy=-.015;new[:,1]=cy+(new[:,1]-cy)*(1+f*(.045-.012*hem))
new[:,2]-=body*ss(1.2,.92,z)*.025                  # longer body
new[:,2]+=body*0
setV(hood,new)
rib=(z<.935)&(ax<.24);cf=ss(.905,.95,t)*(ax>.4)
pin_h=np.maximum(cf,ss(1.475,1.50,z)*body);pin_h=np.maximum(pin_h,rib*1.)
grp(hood,'PIN',pin_h)
# where the held edges end up: hem rides up and hugs the hips, cuffs are pushed up the forearm
tg=new.copy();tg[rib,2]=.856+(new[rib,2]-new[rib,2].min())*1.0;tg[rib,0]=x[rib]*1.04;tg[rib,1]=-.012+(y[rib]+.012)*1.06
arm=(wr-el)/np.linalg.norm(wr-el);m=cf>.02;ct=q[m]-c[m];tq=c[m]+arm*.012+ct*1.03;tq[:,0]*=s[m];tg[m]=tq
TG={'hoodie':tg-new}
v=V(pants);x,y,z=v.T.copy();s=np.sign(x);lx=.105;ly=-.005
u=ss(.95,.74,z);low=ss(.56,.22,z)                  # leg fullness, gathered hem
kx=1+u*(.065-.045*low);ky=1+u*(.060-.040*low)
new=v.copy();cx=s*(lx+.012*u);new[:,0]=np.where(abs(x)<.004,0,cx+(x-s*lx)*kx);new[:,1]=ly+(y-ly)*ky
new[:,2]=np.where(z<.9,.9-(.9-z)*(.9-.205)/(.9-.20),z)   # hem finishes on the shin
setV(pants,new);h=np.maximum(ss(.285,.245,z),0);grp(pants,'PIN',np.maximum(ss(.93,.97,z),h))
tg=new.copy();m=h>.02;tg[m,0]=s[m]*(.112+(x[m]*s[m]-.112)*.74);tg[m,1]=.012+(y[m]-.012)*.70;tg[m,2]=new[m,2]*.6+.142
TG['pants']=tg-new
# ---- collider
import subprocess,struct
ROPE={}
def drape(o,grow,bend,steps,name):
    me=o.data;v=V(o);n=len(v);fs=[tuple(p.vertices) for p in me.polygons]
    pi=o.vertex_groups['PIN'].index;pin=np.zeros(n)
    for a in me.vertices:
        for g in a.groups:
            if g.group==pi:pin[a.index]=g.weight
    edges=np.empty(len(me.edges)*2,np.int32);me.edges.foreach_get('vertices',edges);E=set(map(tuple,np.sort(edges.reshape(-1,2),1)))
    B=set();nb=[[] for _ in range(n)]
    for f in fs:
        if len(f)==4:B.add(tuple(sorted((f[0],f[2]))));B.add(tuple(sorted((f[1],f[3]))))
    for a,b_ in E:nb[a].append(b_);nb[b_].append(a)
    C=set()                                              # bend: skip-one springs through straight neighbours
    for i in range(n):
        for a in nb[i]:
            d=v[a]-v[i];d/=np.linalg.norm(d)+1e-9;best=None;bd=-.75
            for c in nb[i]:
                if c==a:continue
                e=v[c]-v[i];e/=np.linalg.norm(e)+1e-9;k=d@e
                if k<bd:bd=k;best=c
            if best is not None:C.add(tuple(sorted((a,best))))
    E=np.array(sorted(E),np.int32);B=np.array(sorted(B),np.int32);C=np.array(sorted(C),np.int32)
    tgv=np.empty(n*3);me.attributes['tg'].data.foreach_get('vector',tgv);tgv=v+tgv.reshape(-1,3)
    col=O['body'];col.data.calc_loop_triangles();tv=V(col).astype('f4');tt=np.array([t.vertices[:] for t in col.data.loop_triangles],np.int32)
    with open('/tmp/in.bin','wb') as f:
        RP=ROPE[o.name];f.write(struct.pack('7i',n,len(E),len(B),len(C),len(RP),len(tv),len(tt)));f.write(struct.pack('2f1i',grow,bend,steps))
        for a in(v.astype('f4'),pin.astype('f4'),E,B,C,RP,tv,tt,tgv.astype('f4')):f.write(a.tobytes())
    t0=time.time();print(subprocess.run(['./cloth','/tmp/in.bin','/tmp/out.bin'],capture_output=True,text=True).stdout);print('F',name,n,round(time.time()-t0),flush=True)
    setV(o,np.fromfile('/tmp/out.bin','f4').reshape(-1,3).astype(float))
for o in(hood,pants):
    for m in list(o.modifiers):o.modifiers.remove(m)
    act(o);R_=[]
    at=o.data.attributes.new('tg','FLOAT_VECTOR','POINT');at.data.foreach_set('vector',TG[o.name].ravel())
    for lv in range(3):
        a=np.empty(len(o.data.edges)*2,np.int32);o.data.edges.foreach_get('vertices',a);R_.append(a.reshape(-1,2))
        sd=o.modifiers.new('s','SUBSURF');sd.levels=1;sd.subdivision_type='CATMULL_CLARK';sd.boundary_smooth='PRESERVE_CORNERS'
        bpy.ops.object.modifier_apply(modifier='s')
    ROPE[o.name]=np.concatenate(R_[::-1])
drape(hood,GH,BH,STEPS,'hood');drape(pants,GP,BP,STEPS,'pants')
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/base/w/sim.blend')
