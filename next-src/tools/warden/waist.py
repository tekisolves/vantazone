# measure widths (front view, metres) of the torso alone at chest, waist, hip
import bpy,sys,numpy as np
for f in sys.argv[1:]:
    bpy.ops.wm.open_mainfile(filepath=f'crew/{f}.blend')
    dg=bpy.context.evaluated_depsgraph_get()
    print(f,sorted({o.name.split('.')[0] for o in bpy.data.objects if o.type=='MESH'})[:60])
    for o in bpy.data.objects:
        if o.type!='MESH' or o.name.split('.')[0] not in('top','inner','brs','belt','sash','tails','wrapf','cross','bodyo'):continue
        e=o.evaluated_get(dg);me=e.to_mesh();v=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3)@np.array(o.matrix_world)[:3,:3].T+np.array(o.matrix_world)[:3,3]
        r=[]
        for z in(1.35,1.25,1.15,1.10,1.05,1.0,.95,.90):
            s=v[abs(v[:,2]-z)<.012];s=s[abs(s[:,0])<.26]
            r.append(f'{z}:{np.ptp(s[:,0]):.3f}/{np.ptp(s[:,1]):.3f}' if len(s)>3 else f'{z}:-')
        print('  ',o.name,*r)
