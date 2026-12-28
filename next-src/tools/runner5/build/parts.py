from kit import *
bpy.ops.wm.read_factory_settings(use_empty=True)
P={}
def add(n,w,keeparm=False):
    r,a=part(n,w);P.update(r)
    if keeparm: a.name='rig'
    else: bpy.data.objects.remove(a)
add('Adults/Male_Adult_12',{'head':('head',None)},True)
add('Adults/Male_Adult_20',{'torso':('body',[0,2,3]),'hood':('body',[1]),'cords':('body',[2,3]),'tee':('body',[14]),'torsoSl':('body',[4,5])})
add('Adults/Male_Adult_18',{'sl18':('body',[3,4,8,23]),'legs18':('body',[9,10])})
add('Adults/Male_Adult_04',{'sl04':('body',[3,13]),'shoe':('body',[24,25,26,27,28]),'shoeR':('body',[21,22,20])})
add('Professions/Police_Male_02',{'glove':('body',list(range(9,20))+list(range(21,32))),'slP':('body',[8,20]),'legR':('body',[0]),'legL':('body',[1,2,32]),'thigh':('equipment',[5,6,7,8,9,10]),'pouch':('equipment',[13,14,15]),'pouch2':('equipment',[16,17,18]),'belt':('body',[4,5]),'boot':('body',[34,35,36])})
add('Professions/Sports_Male_01',{'body':('body',None)})
relink()
from scipy.spatial import cKDTree
def bnd(o):
    bm=bmesh.new();bm.from_mesh(o.data);return np.array([v.co[:] for v in bm.verts if v.is_boundary])
tb=bnd(P['torso']);t=cKDTree(tb)
for s in('torsoSl','sl18','sl04','slP'):
    b=bnd(P[s]);b=b[(abs(b[:,0])<.3)];d=t.query(b)[0];print('SEAM',s,len(b),d.mean().round(4),d.max().round(4))
h=bnd(P['hood']);print('SEAM hood',len(h),t.query(h)[0].mean())
for k,o in P.items():
    v=V(o);print('P',k,len(v),v.min(0).round(3),v.max(0).round(3))
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/base/w/parts.blend')
