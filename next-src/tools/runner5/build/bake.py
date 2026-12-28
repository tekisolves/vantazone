from kit import *
import time
W='/home/claude/base/w/';bpy.ops.wm.open_mainfile(filepath=W+'hero.blend');O=bpy.data.objects;S=bpy.context.scene;t0=time.time()
rig=O['rig'];rig.animation_data_clear()
def act(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.hide_set(False);x.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
bpy.data.objects.remove(O['body']);LOCS=O['locs'];LOCS.name='LOCS'
TRI=dict(hoodie=8200,pants=5200,hood=2200,glove=3600,shoe=1700,shoeR=1700,head=6200,pouch=500,thigh=420,strap=520,tee=300)
GR={'A':['hoodie','wrap1','wrap-1','thigh'],'B':['pants','hood','glove'],'C':['shoe','shoeR','tee','strap','ce'],'D':['bind1','bind-1','pouch','tail1','tail-1','thst72','thst60','stud1','stud-1'],'S':['fr1','fr-1','le1','le-1','tmp1','tmp-1','bridge'],'H':['head']}
TEXW=dict(glove=1.5,shoe=1.15,shoeR=1.15,hoodie=1.,pants=.95,hood=1.,pouch=.9,thigh=.6,tee=.4,strap=.6)
hi={};lo={}
for o in list(O):
    if o.type=='MESH':
        for m in list(o.modifiers):o.modifiers.remove(m)
for g,L in GR.items():
    lows=[];H=[]
    for n in L:
        if n not in O:print('MISSING',n);continue
        o=O[n];H.append(o);d=o.copy();d.data=o.data.copy();S.collection.objects.link(d);d.name='L_'+n
        tri=sum(len(p.vertices)-2 for p in d.data.polygons);want=TRI.get(n,tri if tri<900 else 1500)
        act(d)
        if tri>want:
            m=d.modifiers.new('d','DECIMATE');m.ratio=want/tri;m.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
        u=d.data.uv_layers
        while len(u)>1:u.remove(u[-1])
        if not len(u):u.new(name='uv')
        u[0].name='uv'
        if n.startswith(('ce','stud','fr','le','bridge')):
            bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.1);bpy.ops.object.mode_set(mode='OBJECT')
        if n=='pants':                                    # SPLIT LEGS: the mirrored leg gets its own piece of the picture
            vv=V(d);uu=d.data.uv_layers[0].data
            for p in d.data.polygons:
                if np.mean([vv[i][0] for i in p.vertices])<0:
                    for li in p.loop_indices:uu[li].uv=(uu[li].uv[0]+3.,uu[li].uv[1])
        # texture share follows real size
        me=d.data;me.calc_loop_triangles();uv=np.empty(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);v=V(d);A3=A2=0
        for t in me.loop_triangles:
            a,b,c=v[list(t.vertices)];A3+=np.linalg.norm(np.cross(b-a,c-a));p,q,r=uv[list(t.loops)];A2+=abs((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))
        if g!='H':uv*=np.sqrt(A3/max(A2,1e-9))*TEXW.get(n,.8);me.uv_layers[0].data.foreach_set('uv',uv.ravel())
        lows.append(d)
    if len(lows)>1:act(*lows);bpy.ops.object.join()
    lo[g]=bpy.context.view_layer.objects.active;lo[g].name='LOW_'+g;hi[g]=H
outs=[lo[g] for g in 'ABCDS'];act(*outs);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,scale=True,margin=.0022,margin_method='FRACTION',shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT')
print('TRIS',{g:sum(len(p.vertices)-2 for p in o.data.polygons) for g,o in lo.items()},round(time.time()-t0),flush=True)
S.render.engine='CYCLES';S.cycles.samples=1;S.cycles.use_denoising=False;S.render.bake.margin=6;S.render.bake.use_clear=False
img={}
def im(n,s,c=(0,0,0,1),data=True):
    i=bpy.data.images.new(n,s,s,alpha=False,float_buffer=False);i.generated_color=c
    if data:i.colorspace_settings.name='Non-Color'
    return i
for k,sz in(('O',2048),('H',1024)):
    img[k]={'color':im(k+'color',sz,(0,0,0,1),False),'normal':im(k+'normal',sz,(.5,.5,1,1)),'emit':im(k+'emit',sz,(0,0,0,1),False),'rough':im(k+'rough',sz,(.8,.8,.8,1)),'ao':im(k+'ao',sz,(1,1,1,1))}
bm_={}
for k in img:
    m=bpy.data.materials.new('bk'+k);m.use_nodes=True;t=m.node_tree.nodes.new('ShaderNodeTexImage');m.node_tree.nodes.active=t;bm_[k]=(m,t)
for g,o in lo.items():
    o.data.materials.clear();o.data.materials.append(bm_['H' if g=='H' else 'O'][0])
    o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons))
    for p in o.data.polygons:p.use_smooth=True
def vis(show):
    for x in O:
        if x.type=='MESH':x.hide_render=x not in show
for g,o in lo.items():
    k='H' if g=='H' else 'O';vis(set(hi[g])|{o});act(o,*hi[g]);bpy.context.view_layer.objects.active=o
    for ch,ty in(('color','DIFFUSE'),('normal','NORMAL'),('emit','EMIT'),('rough','ROUGHNESS')):
        if g=='H' and ch=='emit':continue
        bm_[k][1].image=img[k][ch];kw=dict(pass_filter={'COLOR'}) if ch=='color' else {}
        S.cycles.samples=4 if ch!='normal' else 4
        bpy.ops.object.bake(type=ty,use_selected_to_active=True,cage_extrusion=.006 if g not in 'SDC' else .003,max_ray_distance=.016 if g not in 'SDC' else .008,margin=6,use_clear=False,**kw)
    print('BAKED',g,round(time.time()-t0),flush=True)
vis({lo[g] for g in 'ABCDH'}|{O['LOCS']})
w=S.world or bpy.data.worlds.new('w');S.world=w;w.light_settings.distance=.22
S.cycles.samples=24
for g in 'ABCDH':
    k='H' if g=='H' else 'O';bm_[k][1].image=img[k]['ao'];act(lo[g]);bpy.ops.object.bake(type='AO',margin=6,use_clear=False)
print('AO',round(time.time()-t0),flush=True)
os.makedirs(W+'out',exist_ok=True)
for k in img:
    for ch,i in img[k].items():i.filepath_raw=W+'out/%s_%s.png'%(k,ch);i.file_format='PNG';i.save()
for x in list(O):
    if x.type=='MESH' and x not in lo.values() and x.name!='LOCS':bpy.data.objects.remove(x)
bpy.ops.wm.save_as_mainfile(filepath=W+'low.blend');print('DONE',round(time.time()-t0))
