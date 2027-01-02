# THE LIGHT WATCH: a 150,000 triangle painted watchman -> three small ones the game can draw by the hundred.
# python3 light_watch.py <who>     (needs crew/<who>_duty.blend and crew/J_<who>.json; writes lw/<who>.npz and lw/<who>_<lod>.png)
# how: he is taken apart first (body, two arms, two legs, what he carries), each part is shrink-wrapped and thinned on its own, so a small one never tears or
# sticks to itself; then the colours, the folds and the deep places of the big one are baked onto the small one.
import bpy,sys,json,os,numpy as np,pymeshlab as ml,xatlas,fast_simplification as fs
from scipy.spatial import cKDTree
W=sys.argv[1];D='/home/claude/w/';J={k:np.array(v) for k,v in json.load(open(D+'crew/J_%s.json'%W)).items()}
bpy.ops.wm.open_mainfile(filepath=D+'crew/%s_duty.blend'%W);S=bpy.context.scene;dg=bpy.context.evaluated_depsgraph_get()
ARM=('slv','hand','vm','vs','cuf','rnF','rnV','aw','ag','gau');LEG=('leg','sho','gr','kn','btop','lw','sg');HOLD=('sp','bkB','bkC','bkI','bkP','bkS','bkM')
hi=[];G={};cx=J['Pelvis'][0]
for o in list(bpy.data.objects):
    if o.type not in('MESH','CURVE') or not o.visible_get():
        continue
    n=o.name.split('.')[0]
    if n in('floor','ground','Plane','hairO'):continue
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);me.transform(o.matrix_world)
    if me.uv_layers:                                     # one name for everybody's map, or they lose it when they are joined
        a=next((u for u in me.uv_layers if u.active_render),me.uv_layers[0]).name
        for u in [u.name for u in me.uv_layers if u.name!=a]:me.uv_layers.remove(me.uv_layers[u])
        me.uv_layers[0].name='U';me.uv_layers[0].active_render=True
    q=bpy.data.objects.new('H_'+n,me);S.collection.objects.link(q);hi.append(q)
    P=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',P);P=P.reshape(-1,3);me.calc_loop_triangles();T=np.empty(len(me.loop_triangles)*3,'i4');me.loop_triangles.foreach_get('vertices',T);T=T.reshape(-1,3)
    if not len(T):continue
    C=P[T].mean(1)
    def put(k,m):
        if m.any():G.setdefault(k,[]).append((P,T[m]))
    if (n.startswith(HOLD) and n not in('Sphere',)) and W in('halla','miro') or n.startswith('lk') and W=='miro':put('hold',np.ones(len(T),bool))
    elif n.startswith('spR'):put('hold',np.ones(len(T),bool))
    elif n.startswith(ARM) and not n.startswith('sgx'):put('armL',C[:,0]>cx);put('armR',C[:,0]<=cx)
    elif n.startswith(LEG):
        low=C[:,2]<J['L Thigh'][2]-.03;put('torso',~low);put('legL',low&(C[:,0]>cx));put('legR',low&(C[:,0]<=cx))
    else:put('torso',np.ones(len(T),bool))
for o in list(bpy.data.objects):
    if not o.name.startswith('H_'):bpy.data.objects.remove(o)
def wrap(parts,alpha,off):
    V=[];F=[];b=0
    for P,T in parts:
        u,i=np.unique(T,return_inverse=True);V.append(P[u]);F.append(i.reshape(-1,3)+b);b+=len(u)
    m=ml.MeshSet();m.add_mesh(ml.Mesh(np.concatenate(V).astype('f8'),np.concatenate(F)))
    m.generate_alpha_wrap(alpha=ml.PureValue(alpha),offset=ml.PureValue(off));return m
SHARE=dict(torso=.56,armL=.115,armR=.115,legL=.105,legR=.105);LODS=((0,4000,.011,.0025),(1,1200,.018,.003),(2,260,.035,.004));out={}
lowobs=[]
for lod,N,al,off in LODS:
    VV=[];FF=[];GG=[];b=0;extra=.05 if 'hold' in G else 0
    for k,parts in G.items():
        m=wrap(parts,(.008 if lod<2 else .012) if k=='hold' else al,.003 if k=='hold' and lod else off);t=int(N*((extra if k=='hold' else SHARE[k]*(1-extra))))
        c=m.current_mesh();v_,f_=fs.simplify(c.vertex_matrix().astype('f4'),c.face_matrix().astype('i4'),target_count=max(t,24),agg=3);VV.append(v_);FF.append(f_+b);GG+= [k]*len(v_);b+=len(v_)
    V=np.concatenate(VV);F=np.concatenate(FF)
    vm,ix,uv=xatlas.parametrize(V.astype('f4'),F.astype('u4'));V=V[vm];g=[GG[i] for i in vm]
    me=bpy.data.meshes.new('L%d'%lod);me.from_pydata(V.tolist(),[],ix.tolist());ul=me.uv_layers.new();ul.data.foreach_set('uv',uv[ix.reshape(-1)].reshape(-1).astype('f4'))
    for p in me.polygons:p.use_smooth=True
    # smooth light: points that share a place share a normal
    fn=np.cross(V[ix[:,1]]-V[ix[:,0]],V[ix[:,2]]-V[ix[:,0]]);key=np.unique(vm,return_inverse=True)[1];nn=np.zeros((key.max()+1,3));[np.add.at(nn,key[ix[:,j]],fn) for j in range(3)];nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-12
    o=bpy.data.objects.new('L%d'%lod,me);S.collection.objects.link(o);lowobs.append(o)
    out.update({'v%d'%lod:V.astype('f4'),'i%d'%lod:ix.astype('u2'),'u%d'%lod:uv.astype('f4'),'n%d'%lod:nn[key].astype('f4'),'g%d'%lod:np.array(g)});print(W,lod,len(V),len(ix))
np.savez(D+'lw/%s.npz'%W,**out)
# ---- the paint
for i in bpy.data.images:
    if i.source=='FILE':i.alpha_mode='NONE'          # (the faces' pictures have an empty fourth channel, which painted them black)
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type=='BSDF_PRINCIPLED':
                for l in list(n.inputs['Metallic'].links):m.node_tree.links.remove(l)
                n.inputs['Metallic'].default_value=0
                for l in list(n.inputs['Normal'].links):
                    if l.from_node.type=='NORMAL_MAP':m.node_tree.links.remove(l)
                for l in list(n.inputs['Alpha'].links):m.node_tree.links.remove(l)
                n.inputs['Alpha'].default_value=1
                for l in list(n.inputs['Specular IOR Level'].links):m.node_tree.links.remove(l)
                n.inputs['Specular IOR Level'].default_value=0
                for k in('Transmission Weight','Subsurface Weight'):n.inputs[k].default_value=0
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.use_denoising=False
HH={}
for k,ob in(('arm',[o for o in hi if o.name[2:].startswith(ARM)]),('rest',[o for o in hi if not o.name[2:].startswith(ARM)])):      # (arms on their own, or the red lining of the coat ends up on his glove)
    bpy.ops.object.select_all(action='DESELECT')
    for o in ob:o.select_set(True)
    bpy.context.view_layer.objects.active=ob[0];bpy.ops.object.join();H=HH[k]=bpy.context.view_layer.objects.active
    H.data.uv_layers['U'].active_render=True;H.data.uv_layers.active=H.data.uv_layers['U']
import cv2
def mask(l,R):
    a=np.zeros((R,R),'u1');g=np.char.startswith(out['g%d'%l],'arm');F=out['i%d'%l];U=(out['u%d'%l]*R*16).astype(int)
    for t in F[g[F[:,0]]]:cv2.fillConvexPoly(a,U[t],255,cv2.LINE_8,4)
    b=np.zeros((R,R),'u1')
    for t in F[~g[F[:,0]]]:cv2.fillConvexPoly(b,U[t],255,cv2.LINE_8,4)
    for _ in range(4):
        d=cv2.dilate(a,np.ones((3,3),'u1'));a=np.where(b>0,a,d)
    return (a>0)[...,None]
for (lod,_,al,_),o in zip(LODS,lowobs):
    R=(512,256,96)[lod];im=bpy.data.images.new('b%d'%lod,R,R,float_buffer=True);im.colorspace_settings.name='Non-Color';mt=bpy.data.materials.new('bake');mt.use_nodes=True;t=mt.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;mt.node_tree.nodes.active=t;o.data.materials.append(mt)
    for q in lowobs:q.hide_render=q is not o
    Mk=mask(lod,R);keep={}
    def bake(kind,samples,**kw):
        S.cycles.samples=samples;bpy.ops.object.select_all(action='DESELECT');H.select_set(True);o.select_set(True);bpy.context.view_layer.objects.active=o
        bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.012+al,max_ray_distance=.03+al*2,margin=6,**kw);a=np.empty(R*R*4,'f4');im.pixels.foreach_get(a);return a.reshape(R,R,4)[:,:,:3].copy()
    for who,H in HH.items():
        for q in HH.values():q.hide_render=q is not H
        keep[who]=(bake('DIFFUSE',4,pass_filter={'COLOR'}),bake('EMIT',4),bake('NORMAL',4,normal_space='OBJECT')*2-1)
        if who=='rest':HH['arm'].hide_render=False
        keep[who]+=(bake('AO',24)[:,:,:1],)
    col,em,nr,ao=[np.where(Mk,a,b) for a,b in zip(keep['arm'],keep['rest'])]
    np.savez(D+'lw/%s_paint%d.npz'%(W,lod),col=col,em=em,nr=nr,ao=ao)
print('BAKED',W)
