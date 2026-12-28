# v5 on the game's skeleton: for every game bone, one matrix that carries his own resting shape to that bone's resting place.
# He keeps his shape exactly; only what each bone pulls on changes. Output: json {bones:{name:[16]}} in glTF space (x left, y up, z forward), row vectors
from kit import *
import json
bpy.ops.wm.open_mainfile(filepath='low.blend');rig=bpy.data.objects['rig'];Mw=rig.matrix_world
G={};K={}
for b in json.load(open('game_rig.json'))['bones']:
    M=np.linalg.inv(np.array(b['inv']).reshape(4,4));G[b['n']]=M[3,:3].copy();K[b['n']]=M
g2=lambda v:np.array([v[0],v[2],-v[1]])                       # Blender -> glTF
J={b.name.replace('Bip01 ',''):g2(Mw@b.head_local) for b in rig.data.bones}
def frame(a,h):                                             # axes from a direction and a hint
    a=a/np.linalg.norm(a);h=h-(h@a)*a;h/=np.linalg.norm(h);return np.stack([a,h,np.cross(a,h)])
def seg(p0,p1,h0,q0,q1,h1,wide=1.):                           # maps p0->q0, p1->q1, hint->hint; stretches along the bone only
    A=frame(p1-p0,h0);B=frame(q1-q0,h1);s=np.linalg.norm(q1-q0)/np.linalg.norm(p1-p0);R=A.T@np.diag([s,wide,wide])@B
    T=np.eye(4);T[:3,:3]=R;T[3,:3]=q0-p0@R;return T
T={};X=np.array([1.,0,0]);Y=np.array([0,1.,0]);Z=np.array([0,0,1.])
# trunk: no turning, only height, so the hoodie hangs as it was draped
def up(p0,p1,q0,q1):
    s=(q1[1]-q0[1])/(p1[1]-p0[1]);t=np.eye(4);t[1,1]=s;t[3,:3]=q0-np.array([p0[0],p0[1]*s,p0[2]]);return t
P=J
T['pelvis']=up(P['Pelvis'],P['Spine'],G['pelvis'],G['spine_01']);T['root']=T['pelvis'].copy()
T['spine_01']=up(P['Spine'],P['Spine1'],G['spine_01'],G['spine_02']);T['spine_02']=up(P['Spine1'],P['Spine2'],G['spine_02'],G['spine_03']);T['spine_03']=up(P['Spine2'],P['Neck'],G['spine_03'],G['neck_01'])
# one height line through the trunk, else the chest would step where two bones share a point
ys=np.array([P[k][1] for k in('Pelvis','Spine','Spine1','Spine2','Neck')]);yt=np.array([G[k][1] for k in('pelvis','spine_01','spine_02','spine_03','neck_01')]);zs=np.array([P[k][2] for k in('Pelvis','Spine','Spine1','Spine2','Neck')]);zt=np.array([G[k][2] for k in('pelvis','spine_01','spine_02','spine_03','neck_01')])
a_=(1.548-G['pelvis'][1])/(P['Neck'][1]-P['Pelvis'][1]);b_=G['pelvis'][1]-a_*P['Pelvis'][1];dz=float(np.mean(zt[1:4]-zs[1:4]));trunk=np.eye(4);trunk[1,1]=a_;trunk[3,1]=b_;trunk[3,2]=dz
for k in('root','pelvis','spine_01','spine_02','spine_03'):T[k]=trunk.copy()
hd=np.eye(4);hd[3,:3]=(np.array([0,P['Head'][1]*a_+b_,P['Head'][2]+dz]))-P['Head'];T['Head']=hd
nk=trunk.copy();T['neck_01']=nk
print('trunk',a_.round(3),b_.round(3),'dz',round(dz,3),'head to',(P['Head']+hd[3,:3]).round(3),'game',G['Head'].round(3))
for s,S in(('l','L'),('r','R')):
    p=lambda n:P[S+' '+n];q=lambda n:G[n+'_'+s];sg=1 if s=='l' else -1
    # hands: along the middle finger, across to the thumb side
    h0=p('Finger1')-p('Finger4');h1=G['fh_index1_'+s]-G['fh_pinky1_'+s]
    T['hand_'+s]=seg(p('Hand'),p('Finger2'),h0,q('hand'),G['fh_middle1_'+s],h1,1.06)
    # arms: a half turn of the wrist is shared out along the forearm
    e0=np.cross(p('Forearm')-p('UpperArm'),p('Hand')-p('Forearm'));                      # the elbow's hinge
    T['clavicle_'+s]=trunk.copy()
    T['upperarm_'+s]=seg(p('UpperArm'),p('Forearm'),Z,q('upperarm'),q('lowerarm'),Z)
    T['lowerarm_'+s]=seg(p('Forearm'),p('Hand'),h0*.5+Z*.02,q('lowerarm'),q('hand'),Z)
    for f,n in(('0','thumb'),('1','index'),('2','middle'),('3','ring'),('4','pinky')):
        a=[p('Finger'+f),p('Finger'+f+'1'),p('Finger'+f+'2')];c=[G['fh_%s%d_%s'%(n,i,s)] for i in(1,2,3)];a.append(a[2]+(a[2]-a[1])*.85);c.append(c[2]+(c[2]-c[1])*.85)
        for i in range(3):T['fh_%s%d_%s'%(n,i+1,s)]=seg(a[i],a[i+1],h0,c[i],c[i+1],h1,1.05)
    T['thigh_'+s]=seg(p('Thigh'),p('Calf'),Z,q('thigh'),q('calf'),Z);T['calf_'+s]=seg(p('Calf'),p('Foot'),Z,q('calf'),q('foot'),Z)
    # feet: flat on the ground, turned to point where the game's foot points; ankle to sole keeps its height
    d=p('Toe0')-p('Foot');d[1]=0;d/=np.linalg.norm(d);R=frame(np.array([d[0],0,d[2]]),Y).T@frame(Z,Y);low=-.012;k=(q('foot')[1]-low)/p('Foot')[1]
    R=np.diag([1,k,1])@R if 0 else (np.array([[1,0,0],[0,k,0],[0,0,1.]])@R);t=np.eye(4);t[:3,:3]=R;t[3,:3]=q('foot')-p('Foot')@R;T['foot_'+s]=t;T['ball_'+s]=t.copy();print('foot k',round(k,2))
h_=bpy.data.objects['LOW_A'];gi=h_.vertex_groups.find('Bip01 R Thigh');vv=V(h_);ho=[]
bpy.ops.wm.open_mainfile(filepath='hero.blend');ho=np.array([g2(x) for x in V(bpy.data.objects['thigh'])]);ho=np.c_[ho,np.ones(len(ho))]@T['thigh_r'];print('holster',ho.min(0).round(3),ho.max(0).round(3))
json.dump({'bones':{k:[round(float(x),6) for x in v.ravel()] for k,v in T.items()},'holster':[round(float(x),4) for x in ho[:,:3].ravel()]},open('match.json','w'))
print('BONES',len(T))
MAP={'Pelvis':'pelvis','Spine':'spine_01','Spine1':'spine_02','Spine2':'spine_03','Neck':'neck_01','Head':'Head'}
for s,S in(('l','L'),('r','R')):
    for a,b in(('Clavicle','clavicle'),('UpperArm','upperarm'),('Forearm','lowerarm'),('Hand','hand'),('Thigh','thigh'),('Calf','calf'),('Foot','foot'),('Toe0','ball')):MAP[S+' '+a]=b+'_'+s
    for f,n in(('0','thumb'),('1','index'),('2','middle'),('3','ring'),('4','pinky')):
        for i in range(3):MAP[S+' Finger'+f+(str(i) if i else '')]='fh_%s%d_%s'%(n,i+1,s)
d_=json.load(open('match.json'));d_['scarfTop']=[[round(x,4) for x in p] for p in json.load(open('scarf_top.json'))];d_['names']={'Bip01 '+k:v for k,v in MAP.items()};import json as j_;j_.dump(d_,open('/home/claude/vantazone/next-src/public/runner5/match.json','w'),separators=(',',':'))
