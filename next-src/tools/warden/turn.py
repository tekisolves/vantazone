# turn one figure on the spot and photograph it: python3 turn.py blend outstem frames samples pxpermetre
import sys;exec(open('dress.py').read().split("relink()\n_c=")[0].replace("bpy.ops.wm.open_mainfile(filepath='/home/claude/w/a.blend')","bpy.ops.wm.read_factory_settings(use_empty=True)"))
f,out,n,smp,pm=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),float(sys.argv[5]);hide=sys.argv[6].split(',') if len(sys.argv)>6 else []
with bpy.data.libraries.load(f) as (p,q):q.objects=p.objects
for o in q.objects:
    if o.type in('LIGHT','CAMERA') or o.name.startswith(tuple(hide) if hide else ('~',)):continue
    if o.name not in S.collection.objects:S.collection.objects.link(o)
S.render.film_transparent=True;E=bpy.data.objects.new('rig',None);S.collection.objects.link(E)
def sun(c,e,d):
    l=bpy.data.lights.new('s','SUN');l.color=c;l.energy=e;l.angle=.02;o=bpy.data.objects.new('s',l);S.collection.objects.link(o);o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler();o.parent=E
sun((1.,.74,.48),5.2,(.62,.62,-.52));sun((.62,.78,1.),1.6,(-.6,-.7,-.35))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.36,.44,.58,1);w.node_tree.nodes['Background'].inputs[1].default_value=.95
W_,H_=1.5,2.62;cam((0,-9,1.05),(0,0,1.262),H_,(1,1));S.camera.parent=E;S.render.resolution_x=int(W_*pm);S.render.resolution_y=int(H_*pm)
vl=S.view_layers[0];vl.use_pass_normal=True;vl.use_pass_z=True;vl.use_pass_object_index=True;vl.use_pass_material_index=True
for i,m in enumerate(bpy.data.materials):m.pass_index=i+1
import json,time;ids={m.name:m.pass_index for m in bpy.data.materials}
S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=3;S.cycles.transparent_max_bounces=16;S.render.use_persistent_data=True;S.view_settings.view_transform='Standard';S.render.image_settings.media_type='MULTI_LAYER_IMAGE';S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.image_settings.color_depth='16'
t0=time.time()
for k in range(n):
    E.rotation_euler.z=-k/n*2*np.pi;S.render.filepath='%s_%02d.exr'%(out,k);json.dump(ids,open('%s_%02d.json'%(out,k),'w'));bpy.ops.render.render(write_still=True)
print('TURN',out,n,round(time.time()-t0))
