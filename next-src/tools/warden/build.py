from kit import *
import cv2
from PIL import Image
from scipy.ndimage import gaussian_filter
from mathutils.bvhtree import BVHTree
D='/home/claude/rb/Assets/Animations/all_animations_max_motextr_static/'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;rng=np.random.default_rng(7)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def act(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
def pose(rig,ar,fr):
    retarget(rig,ar,fr);bpy.context.view_layer.update()
def frozen(o,keep=None,name=None):
    """bake pose, world space"""
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);me.transform(o.matrix_world)
    n=bpy.data.objects.new(name or o.name+'_f',me);S.collection.objects.link(n)
    for a in list(me.attributes):
        if a.name=='custom_normal':me.attributes.remove(a)
    if keep:
        bm=bmesh.new();bm.from_mesh(me);ids=[i for i,x in enumerate(me.materials) if x and x.name.split('.')[0].endswith(keep)]
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index not in ids],context='FACES');bm.to_mesh(me);bm.free()
    for p in me.polygons:p.use_smooth=True
    return n
# ---- body
obs=load(R+'Professions/Fire_Male_05/Export/Fire_Male_05.fbx');m=[o for o in obs if o.type=='MESH'][0];rig=[o for o in obs if o.type=='ARMATURE'][0]
hob=load(R+'Adults/Male_Adult_03/Export/Male_Adult_03.fbx');hm=[o for o in hob if o.type=='MESH'][0];hr=[o for o in hob if o.type=='ARMATURE'][0]
relink()
a=load(D+'m_idle_neutral_04.max.fbx');ar=[o for o in a if o.type=='ARMATURE'][0];fr=ar.animation_data.action.frame_range;fr=int(fr[0]+(fr[1]-fr[0])*.4)
pose(rig,ar,fr);pose(hr,ar,fr)
dn=(rig.matrix_world@rig.pose.bones['Bip01 Neck'].matrix.translation)-(hr.matrix_world@hr.pose.bones['Bip01 Neck'].matrix.translation);print('NECKOFF',dn[:])
coat=frozen(m,'body','coat');head=frozen(hm,'head','head')
v=V(head);v+=np.array(dn[:]);v+=np.array([0,.0,.006]);setV(head,v)
J={b.name[6:]:np.array((rig.matrix_world@b.matrix.translation)[:]) for b in rig.pose.bones if b.name.startswith('Bip01 ')}
for o in list(obs)+list(hob)+list(a):bpy.data.objects.remove(o)
# split body by islands to find the pieces
bm=bmesh.new();bm.from_mesh(coat.data);bm.faces.ensure_lookup_table()
for i,I in enumerate(islands(bm,0)):
    P=np.array([bm.faces[f].calc_center_median()[:] for f in I]);print('ISL',i,len(I),P.min(0).round(2),P.max(0).round(2))
bm.free();v=V(head);print('HEAD',v.min(0).round(3),v.max(0).round(3));print({k:J[k].round(3).tolist() for k in('Neck','Head','R UpperArm','L UpperArm','R Forearm','R Hand','L Hand','Pelvis','Spine2','L Thigh')})
np.save('J.npy',J,allow_pickle=True);bpy.ops.wm.save_as_mainfile(filepath='/home/claude/w/a.blend')
