# THE HALF CAPE: the long end of the scarf. Same cut as the game's (src/world/cape.js, runnerScarf), but draped once, in fine cloth, over everything he wears
T=np.array(json.load(open('/home/claude/base/w/scarf_top.json')));T=np.stack([T[:,0],-T[:,2],T[:,1]],1);T=np.array([(SP@Vector(p))[:] for p in T])
NU,NV=150,84;s_=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(T,axis=0),axis=1))]);s_/=s_[-1];U=np.linspace(0,1,NU);top=np.stack([gaussian_filter(np.interp(U,s_,T[:,k]),3,mode='nearest') for k in range(3)],1)
ctr=np.array([(SP@Vector((0,.02,1.42)))[:]]);o_=top-ctr;o_[:,2]=0;o_/=np.linalg.norm(o_,axis=1)[:,None]
L=.80+.26*np.sin(np.minimum(1,U*1.25)*np.pi*.5)*(1-.12*U);vs=[]
for i in range(NU):
    for k in range(NV):
        v=k/(NV-1);pl=.021*(1-.72*float(ss(.52,.68,U[i])))*np.sin(U[i]*np.pi*2*5.5)*min(1,v*3);a=np.radians(74-40*min(1,v*1.4));r=L[i]*v;vs.append(top[i]+o_[i]*(r*np.cos(a)+.014-.046*(1-min(1,v*8))+pl)+np.array([0,0,-r*np.sin(a)+.014]))
me=bpy.data.meshes.new('cape');me.from_pydata([tuple(map(float,p)) for p in vs],[],[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)]);cp=bpy.data.objects.new('cape',me);S.collection.objects.link(cp)
ul=me.uv_layers.new(name='uv')
for l in me.loops:i,k=divmod(l.vertex_index,NV);ul.data[l.index].uv=(U[i],1-k/(NV-1))
if sum(p.normal.dot(p.center-Vector(ctr[0])) for p in me.polygons)<0:me.flip_normals()
pin=cp.vertex_groups.new(name='pin')
for i in range(NU):
    for k in range(6):pin.add([i*NV+k],1.,'REPLACE')
# what it may not pass through: one light shell of him
col=[]
for nm in('hoodie','pants','fore','glove','pouch','thigh','dt','pad0-1','shoe','shoeR','po11','pf11','strap','tab1','roll01','roll11','roll21','kp','kf'):
    if nm in O:
        c=O[nm].copy();c.data=c.data.copy();S.collection.objects.link(c);col.append(c)
bpy.ops.object.select_all(action='DESELECT')
for c in col:c.select_set(True)
bpy.context.view_layer.objects.active=col[0];bpy.ops.object.join();C=bpy.context.object;C.name='shell';d_=C.modifiers.new('d','DECIMATE');d_.ratio=.30;bpy.ops.object.modifier_apply(modifier='d')
C.modifiers.new('c','COLLISION');C.collision.thickness_outer=.007;C.collision.thickness_inner=.02;C.collision.cloth_friction=5;C.collision.use_culling=False
m=cp.modifiers.new('cloth','CLOTH');q=m.settings;q.quality=9;q.mass=.45;q.tension_stiffness=30;q.compression_stiffness=30;q.shear_stiffness=12;q.bending_stiffness=2.6;q.tension_damping=12;q.bending_damping=1.5;q.air_damping=2.2;q.vertex_group_mass='pin';q.pin_stiffness=1
m.collision_settings.distance_min=.006;m.collision_settings.collision_quality=4;m.collision_settings.use_self_collision=True;m.collision_settings.self_distance_min=.004
W_=E('WIND')
if W_:
    x,y,z,f=map(float,W_.split(':'));bpy.ops.object.effector_add(type='WIND',location=(0,0,1));w=bpy.context.object;w.rotation_euler=Vector((x,y,z)).to_track_quat('Z','Y').to_euler();w.field.strength=f;w.field.noise=1.2;w.field.flow=.6
N_=int(E('STEPS') or 110);m.point_cache.frame_start=1;m.point_cache.frame_end=N_;S.frame_start=1;S.frame_end=N_
for f in range(1,N_+1):S.frame_set(f)
dg=bpy.context.evaluated_depsgraph_get();me2=bpy.data.meshes.new_from_object(cp.evaluated_get(dg),depsgraph=dg);bpy.data.objects.remove(cp);bpy.data.objects.remove(C)
if W_:bpy.data.objects.remove(w)
cp=bpy.data.objects.new('cape',me2);S.collection.objects.link(cp);S.frame_set(1)
v=V(cp).reshape(NU,NV,3);print('CAPE',v.reshape(-1,3).min(0).round(2),v.reshape(-1,3).max(0).round(2));wide=np.linalg.norm(np.diff(v,axis=0),axis=2).sum(0).mean()
# velvet outside, darker inside; the emblem of the Voice's order sewn on in silk and gold
def velvet(nm,rgb):
    m=M['velvetS'].copy();m.name=nm;b=bsdf(m);b.inputs['Base Color'].default_value=(*rgb,1);return m
mo=velvet('capeO',(.105,.0045,.010));mi_=velvet('capeI',(.050,.0025,.006));N=mo.node_tree;b=bsdf(mo);lk=N.links.new
def mm(op,a,c):
    n=N.nodes.new('ShaderNodeMath');n.operation=op
    for i,x in enumerate((a,c)):
        if isinstance(x,(int,float)):n.inputs[i].default_value=x
        else:lk(x,n.inputs[i])
    return n.outputs[0]
uvn=N.nodes.new('ShaderNodeUVMap');uvn.uv_map='uv';sp=N.nodes.new('ShaderNodeSeparateXYZ');lk(uvn.outputs[0],sp.inputs[0]);SZ=.60;FL=float(E('CRESTFLIP') or 1)
at_u,at_v=float(E('ATU') or .775),.485/1.04;u=mm('ADD',mm('MULTIPLY',mm('SUBTRACT',sp.outputs[0],at_u),FL*wide/SZ),.5);w_=mm('ADD',mm('MULTIPLY',mm('SUBTRACT',sp.outputs[1],at_v),1.04/SZ),.5);cx=N.nodes.new('ShaderNodeCombineXYZ');lk(u,cx.inputs[0]);lk(w_,cx.inputs[1])
t=[]
for f in('voice','voice_a'):
    n=N.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load('/tmp/r5/%s.webp'%f);n.extension='CLIP';lk(cx.outputs[0],n.inputs[0]);t.append(n)
t[1].image.colorspace_settings.name='Non-Color';mx=N.nodes.new('ShaderNodeMix');mx.data_type='RGBA';lk(t[1].outputs[0],mx.inputs[0]);mx.inputs[6].default_value=(.105,.0045,.010,1);lk(t[0].outputs[0],mx.inputs[7]);lk(mx.outputs[2],b.inputs['Base Color'])
bu=N.nodes.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.5;bu.inputs['Distance'].default_value=.002;lk(t[1].outputs[0],bu.inputs['Height']);lk(bu.outputs[0],b.inputs['Normal']);sh=mm('MULTIPLY',mm('SUBTRACT',1.,t[1].outputs[0]),.8);lk(sh,b.inputs['Sheen Weight'])
me2.materials.clear();me2.materials.append(mo);me2.materials.append(mi_)
bpy.ops.object.select_all(action='DESELECT');cp.select_set(True);bpy.context.view_layer.objects.active=cp
s=cp.modifiers.new('s','SUBSURF');s.levels=1;s=cp.modifiers.new('t','SOLIDIFY');s.thickness=.007;s.offset=-1;s.material_offset=1;s.material_offset_rim=0
for k in('s','t'):bpy.ops.object.modifier_apply(modifier=k)
for p in cp.data.polygons:p.use_smooth=True
