from kit import *
W='/home/claude/base/w/';bpy.ops.wm.open_mainfile(filepath=W+'low.blend');O=bpy.data.objects;S=bpy.context.scene;rig=O['rig']
def act(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.hide_set(False);x.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
body=[O['LOW_'+g] for g in 'ABCDEFGI'];act(*body);bpy.ops.object.join();b=O['LOW_A'];b.name='outfit'
with bpy.data.libraries.load(W+'scarf.blend') as (f_,t_):t_.objects=['scarf']
S.collection.objects.link(t_.objects[0]);O['scarf'].parent=None;O['LOW_S'].name='shades';O['LOW_H'].name='head';O['LOCS'].name='locs';O['CREST'].name='crest'
FACE=('Eye','Lip','Jaw','Mouth','Cheek','brow','Nose','Cani','Mass','Tong')
kill=[x.name for x in rig.data.bones if any(k in x.name for k in FACE)]
def par(n):
    x=rig.data.bones[n]
    while x.name in kill:x=x.parent
    return x.name
for n in('outfit','shades','head','locs','scarf','crest'):
    o=O[n];G={g.index:g.name for g in o.vertex_groups};new={}
    for v in o.data.vertices:
        w={}
        for a in v.groups:
            g=G[a.group]
            if g.startswith('Bip01') and a.weight>0:g=par(g) if g in rig.data.bones else g;w[g]=w.get(g,0)+a.weight
        t=sorted(w.items(),key=lambda x:-x[1])[:4];s=sum(x[1] for x in t) or 1
        if not t:t=[('Bip01 Spine2',1.)]
        for g,x in t:new.setdefault(g,[]).append((v.index,x/s))
    o.vertex_groups.clear()
    for g,L in new.items():
        q=o.vertex_groups.new(name=g)
        for i,x in L:q.add([i],x,'REPLACE')
    o.modifiers.clear();o.parent=rig;o.matrix_parent_inverse=rig.matrix_world.inverted();m=o.modifiers.new('rig','ARMATURE');m.object=rig
    for a in list(o.data.attributes):
        if a.name in('tg','custom_normal'):o.data.attributes.remove(a)
    for p in o.data.polygons:p.use_smooth=True
    while len(o.data.color_attributes):o.data.color_attributes.remove(o.data.color_attributes[0])
    m_=bpy.data.materials.new('m_'+n);o.data.materials.clear();o.data.materials.append(m_)
    print('MESH',n,len(o.data.vertices),sum(len(p.vertices)-2 for p in o.data.polygons))
act(rig);bpy.ops.object.mode_set(mode='EDIT')
for n in kill:
    if n in rig.data.edit_bones:rig.data.edit_bones.remove(rig.data.edit_bones[n])
bpy.ops.object.mode_set(mode='OBJECT');print('BONES',len(rig.data.bones))
rig.animation_data_create()
D='/home/claude/base/rocketbox/Assets/Animations/'
S.render.fps=30
for name,f,st in(('idle','all_animations_max_motextr_static/m_idle_neutral_02',4),('walk','all_animations_max_motextr_xy/m_walk_cool_01',1),('run','all_animations_max_motextr_xy/m_run_fast_01',1)):
    before=set(O);bpy.ops.import_scene.fbx(filepath=D+f+'.max.fbx');new=[o for o in O if o not in before];ar=[o for o in new if o.type=='ARMATURE'][0];fr=[int(x) for x in ar.animation_data.action.frame_range]
    A=bpy.data.actions.new(name);A.use_fake_user=True;fs=list(range(fr[0],fr[1]+1,st));fs[-1]=fr[1]
    root=None;off=[]
    for f_ in fs:S.frame_set(f_);off.append(ar.pose.bones['Bip01 Pelvis'].matrix.translation.copy())
    off=np.array([o_[:] for o_ in off]);drift=(off[-1]-off[0])/max(1,len(fs)-1)
    KEY=[]
    rig.animation_data.action=None
    for i,f_ in enumerate(fs):
        retarget(rig,ar,f_);bpy.context.view_layer.update()
        for s,sg in(('L',1),('R',-1)):
            u=rig.pose.bones['Bip01 %s UpperArm'%s];M=u.matrix.copy();t=M.translation.copy();ang=-5*sg if name=='idle' else -7*sg
            u.matrix=Matrix.Translation(t)@Matrix.Rotation(math.radians(ang),4,'Y')@Matrix.Translation(-t)@M;bpy.context.view_layer.update()
        r_=rig.pose.bones[0]
        if name!='idle':
            m_=r_.matrix.copy();d=(np.array(off[i])-off[0]-drift*i)*.4;rp=r_.bone.matrix_local.translation;m_.translation=Vector((rp.x+d[0],rp.y+d[1],m_.translation.z));r_.matrix=m_;bpy.context.view_layer.update()
        KEY.append({b_.name:b_.matrix_basis.copy() for b_ in rig.pose.bones})
    last={}
    if name!='idle':KEY[-1]=KEY[0]
    rig.animation_data.action=A
    for i,f_ in enumerate(fs):
        for b_ in rig.pose.bones:
            b_.rotation_mode='QUATERNION';q=KEY[i][b_.name].to_quaternion()
            if b_.name in last and last[b_.name].dot(q)<0:q.negate()
            last[b_.name]=q.copy();b_.rotation_quaternion=q;b_.keyframe_insert('rotation_quaternion',frame=(f_-fr[0]))
            if b_.parent is None:b_.location=KEY[i][b_.name].translation;b_.keyframe_insert('location',frame=(f_-fr[0]))
    print('CLIP',name,fr,len(fs),'speed m/s',np.linalg.norm(drift[:2])*30/st*.01)
    for o in new:bpy.data.objects.remove(o)
rig.animation_data.action=None
for a in list(bpy.data.actions):
    if a.name not in('idle','walk','run'):bpy.data.actions.remove(a)
for o in list(O):
    if o.type in('CAMERA','LIGHT','EMPTY'):bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=W+'out/runner5.glb',export_format='GLB',export_materials='PLACEHOLDER',export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=False,export_tangents=True,export_skins=True,export_all_influences=False,export_optimize_animation_size=True)
print('SIZE',os.path.getsize(W+'out/runner5.glb'))
