# crowd.py: one light body per person, for pictures with hundreds in them and to see how small a watchman can get. crowd/<who>_<tris>.blend
import bpy,sys,time
def light(f,n):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(f'/home/claude/w/crew/{f}.blend') as (a,b):b.objects=a.objects
    S=bpy.context.scene
    for o in b.objects:S.collection.objects.link(o)
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();new=[]
    for o in list(S.collection.objects):
        if o.type not in('MESH','CURVE','SURFACE','FONT') or o.hide_render:continue
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg);me.transform(o.matrix_world)
        if not len(me.polygons):continue
        q=bpy.data.objects.new('p',me);new.append(q)
        if not me.materials:me.materials.append(o.active_material)
    for o in list(S.collection.objects):bpy.data.objects.remove(o)
    for q in new:S.collection.objects.link(q);q.select_set(True)
    bpy.context.view_layer.objects.active=new[0];bpy.ops.object.join();o=bpy.context.view_layer.objects.active;o.name='crowd'
    m=o.modifiers.new('w','WELD');m.merge_threshold=.0015 if n>3000 else .006;bpy.ops.object.modifier_apply(modifier='w')
    o.data.calc_loop_triangles();t=len(o.data.loop_triangles);m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,n/t);m.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
    o.data.calc_loop_triangles();print('LIGHT',f,t,'->',len(o.data.loop_triangles));bpy.data.orphans_purge(do_recursive=True);bpy.ops.wm.save_as_mainfile(filepath=f'/home/claude/w/crowd/{f}_{n}.blend',compress=True)
for a in sys.argv[1:]:f,n=a.split(':');light(f,int(n))
