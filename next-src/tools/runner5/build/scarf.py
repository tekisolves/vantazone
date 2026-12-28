# THE SCARF: thick crimson velvet, wound round his shoulders over all the gear. Its long end is the half cape (src/world/cape.js, runnerScarf), which really moves
from kit import *
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter,maximum_filter
from scipy.spatial import cKDTree
W='/home/claude/base/w/';bpy.ops.wm.open_mainfile(filepath=W+'hero.blend');O=bpy.data.objects;S=bpy.context.scene
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
vs=[];fs=[];SK=('head','locs','body','fr','le','tmp','bridge','stud','glove','pants','shoe','wrap','bind','tail','thigh','thst','pouch','ce')
for o in O:
    if o.type!='MESH' or (o.name.startswith(SK) and not o.name.startswith('cE')):continue
    k=len(vs);vs+=[tuple(v.co) for v in o.data.vertices];fs+=[tuple(k+i for i in p.vertices) for p in o.data.polygons]
bvh=BVHTree.FromPolygons(vs,fs)
C=np.array([0,.012,1.425]);NU,NT=84,34;A=np.linspace(0,2*np.pi,NU,endpoint=False);T=np.linspace(0,1,NT)          # A: 0 = front, +90 = his left
R=np.zeros((NU,NT));D=np.zeros((NU,NT,3))
for i,a in enumerate(A):
    f=np.cos(a);l=np.sin(a)
    e1=-29*max(f,0)**1.2-15*max(-f,0)**1.2+6*abs(l)**2-9*max(l,0)**2                          # how far down it hangs: deepest on the chest, a little further on his left
    for k,t in enumerate(T):
        e=np.radians(56+(e1-56)*t);d=np.array([l*np.cos(e),-f*np.cos(e),np.sin(e)]);D[i,k]=d;h=bvh.ray_cast(Vector(C+d*.6),Vector(-d));R[i,k]=min(.6-h[3],.262) if h[0] else .16
R=maximum_filter(R,size=(5,3),mode=('wrap','nearest'));G=gaussian_filter(R,(4,2.6),mode=('wrap','nearest'));R=np.maximum(G,R*.4+G*.6)
AA,TT=np.meshgrid(A,T,indexing='ij');SHL=np.exp(-((AA-1.62)/.75)**2);R=R+.024*SHL*ss(.30,.85,TT)+.010*np.exp(-((AA-4.66)/.6)**2)*ss(.4,.9,TT)       # room over the shoulders: they move
# the winding: four heavy turns that sink in the middle and gather on his left shoulder; valleys narrow, ridges round
ph=TT*3.6+.34*np.sin(AA-.5)+.13*np.sin(2*AA+.8)+.06*np.sin(3*AA+2.2);w=ph%1;ridge=np.sin(np.pi*np.clip(w,0,1))**.62;lapp=.35*(1-w)
fold=(.021*ridge+.012*lapp)*(.55+.45*ss(0,.5,TT))
g=np.exp(-((AA-1.75)/.55)**2);fold+=g*.006*np.sin(AA*26+TT*5)+.0030*np.sin(9*AA+7*TT)*ridge+.0022*np.sin(17*AA-11*TT+1)
off=.010+fold;hem=ss(.90,1.,TT);off=off*(1-hem)+(.020*np.sqrt(np.clip(1-hem**2,0,1))+.002)*hem;off=off*(ss(0,.07,TT)*.9+.1)
P=C+D*(R+off)[...,None];P[...,2]-=.012*hem
P=P.reshape(-1,3);uv=[];fc=[]
me=bpy.data.meshes.new('scarf');ix=lambda i,k:(i%NU)*NT+k
for i in range(NU):
    for k in range(NT-1):fc.append((ix(i,k),ix(i,k+1),ix(i+1,k+1),ix(i+1,k)))
me.from_pydata([tuple(map(float,p)) for p in P],[],fc);o=bpy.data.objects.new('scarf',me);S.collection.objects.link(o);ul=me.uv_layers.new(name='uv')
for p in me.polygons:
    i=p.index//(NT-1);k=p.index%(NT-1)
    for li,(a,b) in zip(p.loop_indices,((i,k),(i,k+1),(i+1,k+1),(i+1,k))):ul.data[li].uv=(a/NU*1.55,(1-b/(NT-1))*.40)
me.update();print('NORMAL out',np.mean([np.dot(np.array(p.normal),np.array(p.center)-C)>0 for p in me.polygons]))
if np.mean([np.dot(np.array(p.normal),np.array(p.center)-C)>0 for p in me.polygons])<.5:me.flip_normals()
# it rides on his chest, and gives a little where a shoulder lifts
h=O['hoodie'];t=cKDTree(V(h));d_,ix_=t.query(P,k=6);N={g_.index:g_.name for g_ in h.vertex_groups if g_.name.startswith('Bip')};GR={}
for i in range(len(P)):
    w={'Bip01 Spine2':.62}
    for q in ix_[i]:
        for a in h.data.vertices[q].groups:
            if a.group in N:w[N[a.group]]=w.get(N[a.group],0)+a.weight*.38/6
    s_=sum(w.values())
    for n_,x in w.items():GR.setdefault(n_,[]).append((i,x/s_))
for n_,L in GR.items():
    g_=o.vertex_groups.new(name=n_)
    for i,x in L:g_.add([i],x,'REPLACE')
for p in me.polygons:p.use_smooth=True
m=bpy.data.materials.new('velvetS');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(.085,.0035,.008,1);b.inputs['Roughness'].default_value=.9;b.inputs['Sheen Weight'].default_value=.8;b.inputs['Sheen Tint'].default_value=(1,.12,.16,1);me.materials.append(m)
md=o.modifiers.new('rig','ARMATURE');md.object=O['rig']
bpy.data.libraries.write(W+'scarf.blend',{o})
import json
tp=[]                                                       # where the long end comes out from under the winding: from his chest on the left, round the shoulder, across his back
R0=G;
for a in np.radians(np.linspace(20,222,17)):
    i=a/(2*np.pi)*NU;i0=int(i)%NU;fr=i-int(i);k=int(NT*.80);r=(R0[i0,k]*(1-fr)+R0[(i0+1)%NU,k]*fr)+.014+.024*float(np.exp(-((a-1.62)/.75)**2));d=D[i0,k]*(1-fr)+D[(i0+1)%NU,k]*fr;d/=np.linalg.norm(d);q=C+d*r;tp.append([float(q[0]),float(q[2]),float(-q[1])])
json.dump(tp,open(W+'scarf_top.json','w'))
print('SCARF',len(P),2*len(fc),P.min(0).round(3),P.max(0).round(3));bpy.ops.wm.save_as_mainfile(filepath=W+'hero_scarf.blend')
