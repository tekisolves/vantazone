# line up figures on paper: python3 crewshot.py out.exr-stem scale samples spacing file:x:rot ...
import sys;exec(open('dress.py').read().split("relink()\n_c=")[0].replace("bpy.ops.wm.open_mainfile(filepath='/home/claude/w/a.blend')","bpy.ops.wm.read_factory_settings(use_empty=True)"))
out=sys.argv[1];scale=float(sys.argv[2]);smp=int(sys.argv[3]);W_m=float(sys.argv[4]);H_m=float(sys.argv[5]);cz=float(sys.argv[6])
for a in sys.argv[7:]:
    f,x,r=a.split(':');x=float(x);r=np.radians(float(r))
    with bpy.data.libraries.load('/home/claude/w/crew/%s.blend'%f) as (p,q):q.objects=p.objects
    e=bpy.data.objects.new('E',None);S.collection.objects.link(e)
    for o in q.objects:
        if o.name not in S.collection.objects:S.collection.objects.link(o)
        if o.parent is None:o.parent=e
    e.location.x=x;e.rotation_euler.z=r
for o in O:
    if o.name.split('.')[0] in('stS','stB','stR','stM','stI','frk','frkT','rnS','cb','cbW','flg','flT','flR'):o.visible_shadow=False      # the staff never puts a bar across his face
S.render.film_transparent=True
sun=bpy.data.lights.new('sun','SUN');sun.color=(1.,.74,.48);sun.energy=5.2;sun.angle=.02;o=bpy.data.objects.new('sun',sun);S.collection.objects.link(o);o.rotation_euler=Vector((.62,.62,-.52)).to_track_quat('-Z','Y').to_euler()
rm=bpy.data.lights.new('rim','SUN');rm.color=(.62,.78,1.);rm.energy=1.6;o=bpy.data.objects.new('rim',rm);S.collection.objects.link(o);o.rotation_euler=Vector((-.6,-.7,-.35)).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.36,.44,.58,1);w.node_tree.nodes['Background'].inputs[1].default_value=.95
R_=780;cam((0,-9,1.05),(0,0,cz),1,(1,1));S.render.resolution_x=int(W_m*R_*scale);S.render.resolution_y=int(H_m*R_*scale);S.camera.data.ortho_scale=max(W_m,H_m)
vl=S.view_layers[0];vl.use_pass_normal=True;vl.use_pass_z=True;vl.use_pass_object_index=True;vl.use_pass_material_index=True
for i,m in enumerate(bpy.data.materials):m.pass_index=i+1
ids={m.name:m.pass_index for m in bpy.data.materials};import json;json.dump(ids,open(out+'.json','w'))
S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.cycles.transparent_max_bounces=24;S.view_settings.view_transform='Standard';S.render.image_settings.media_type='MULTI_LAYER_IMAGE';S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.image_settings.color_depth='32';S.render.filepath=out+'.exr'
import time;t0=time.time();bpy.ops.render.render(write_still=True);print('RENDER',out,round(time.time()-t0))
