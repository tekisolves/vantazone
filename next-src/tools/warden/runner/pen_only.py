import sys;sys.path.insert(0,'/home/claude/w')
from kit_r import *
from mathutils import Matrix
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;M=bpy.data.materials;O=bpy.data.objects;bsdf=lambda m:[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
exec(open('ex_kit.py').read());pen(Matrix.Translation((.08,0,0))@Matrix.Rotation(np.radians(180),4,'Z')@Matrix.Rotation(np.radians(-4),4,'Y')@Matrix.Rotation(np.radians(62),4,'X'));bpy.ops.wm.save_as_mainfile(filepath='/home/claude/w/crew/penonly.blend')
