# render rocketbox avatars: python look.py name view out
import bpy,sys,glob,os,math
from mathutils import Vector
R='/home/claude/base/rocketbox/Assets/Avatars/'
def load(path):
    bpy.ops.import_scene.fbx(filepath=path); return list(bpy.context.selected_objects)
def cam(loc,tgt,scale,res=(700,1000)):
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=scale
    o=bpy.data.objects.new('c',c);bpy.context.scene.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.camera=o
    s=bpy.context.scene;s.render.resolution_x,s.render.resolution_y=res;return o
def lights():
    for loc,e,sz in(((-3,-4,4),350,2),((4,-2,3),90,3),((1,4,4),260,2)):
        l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=sz;o=bpy.data.objects.new('l',l);o.location=loc
        o.rotation_euler=(Vector((0,0,1.1))-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(o)
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.36,.4,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6
def rend(out,n=16):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=n;s.cycles.use_denoising=True;s.view_settings.view_transform='Standard';s.render.filepath=out;s.render.image_settings.file_format='JPEG' if out.endswith('jpg') else 'PNG';bpy.ops.render.render(write_still=True)
TEX={}
def relink():
    if not TEX:
        for f in glob.glob(R+'*/*/Textures/*.tga'): TEX[os.path.basename(f).lower()]=f
    for im in bpy.data.images:
        b=os.path.basename(im.filepath.replace('\\','/')).lower()
        if b in TEX and im.filepath!=TEX[b]: im.filepath=TEX[b];im.reload()
def shift(obs,x):
    e=bpy.data.objects.new('e',None);bpy.context.scene.collection.objects.link(e)
    for o in obs:
        if o.parent is None: o.animation_data_clear(); o.parent=e
    e.location.x=x;return e
