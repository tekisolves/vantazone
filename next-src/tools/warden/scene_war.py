import sys;exec(open('dress.py').read().split("relink()\n_c=")[0].replace("a.blend","w.blend"))
out=sys.argv[1];view=sys.argv[2];scale=float(sys.argv[3]);smp=int(sys.argv[4]);pal=lambda h:tuple(((int(h[i:i+2],16)/255)**2.2) for i in(1,3,5))
rng=np.random.default_rng(3)
def pmat(name,base,var=.35,wash=None,rough=.9,sc=1.6,dirt=None):
    """one quiet colour, big washes, dry brush, thin cracks"""
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree;L=N.links;b=N.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=.15
    g=N.nodes.new('ShaderNodeNewGeometry');oi=N.nodes.new('ShaderNodeObjectInfo')
    n1=N.nodes.new('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=sc;n1.inputs['Detail'].default_value=8;n1.inputs['Roughness'].default_value=.62;n1.inputs['Distortion'].default_value=1.2;L.new(g.outputs['Position'],n1.inputs['Vector'])
    r=N.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.32;r.color_ramp.elements[1].position=.68;c=np.array(pal(base));w=np.array(pal(wash or base));r.color_ramp.elements[0].color=(*(w*(1-var)),1);r.color_ramp.elements[1].color=(*(c*(1+var*.6)),1);L.new(n1.outputs[0],r.inputs[0])
    x=N.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=.55;L.new(r.outputs[0],x.inputs[6]);cr=N.nodes.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].color=(.55,.55,.6,1);cr.color_ramp.elements[1].color=(1.35,1.3,1.2,1);L.new(oi.outputs['Random'],cr.inputs[0]);L.new(cr.outputs[0],x.inputs[7]);L.new(x.outputs[2],b.inputs['Base Color'])
    bu=N.nodes.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.35;bu.inputs['Distance'].default_value=.02;n2=N.nodes.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=9;n2.inputs['Detail'].default_value=8;L.new(g.outputs['Position'],n2.inputs['Vector']);L.new(n2.outputs[0],bu.inputs['Height']);L.new(bu.outputs[0],b.inputs['Normal']);return m
def blk(c,s,m,rot=0,bev=.02,jit=.0):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:v.co=Vector((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))+Vector(rng.normal(0,jit,3))
    bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=1,affect='EDGES');me=bpy.data.meshes.new('b');bm.to_mesh(me);o=bpy.data.objects.new('blk',me);S.collection.objects.link(o);o.location=c;o.rotation_euler=(0,0,rot);me.materials.append(m);return o
hero=view in('hero','face_hero');helm=view not in('face_hero','bare','rifle');RIF=view=='rifle'
for o_ in O:
    if o_.name.startswith('MASK_'):o_.hide_render=not helm
    elif o_.name.startswith('RIFLE_'):o_.hide_render=not RIF
    elif o_.name in('hair','beard'):o_.hide_render=helm or RIF
    elif RIF:o_.hide_render=True
for n_,v_ in(('emberHi',9.),('emberMid',4.),('emberLo',.6)):bpy.data.materials[n_].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=v_
if hero:
    stone=pmat('stone','#8c8579',.35,'#6b6a6c');wall=pmat('wallS','#a39c90',.35,'#77767a');timber=pmat('timber','#3b302b',.4);clay=pmat('clay','#7d6a58',.3)
    # the yard: worn paving, no two stones the same tone
    y=-3.2
    while y<9:
        h=rng.uniform(.62,.95);x=-6+rng.uniform(-.5,0)
        while x<6:
            w=rng.uniform(.7,1.5);blk((x+w/2,y+h/2,-.06+rng.normal(0,.006)),(w-.022,h-.022,.12),stone,rng.normal(0,.004),.014,.004);x+=w
        y+=h
    blk((0,3,-.16),(14,16,.1),pmat('timber','#2b2e36',.2),0,.01).name='ground'
    # the broken wall at the end of the island: a gap, and nothing behind it but cloud
    def courses(x0,x1,top,seed):
        z=0
        while z<3.1:
            h=rng.uniform(.30,.42);x=x0+rng.uniform(-.4,0)
            while x<x1:
                w=rng.uniform(.5,1.1);
                if z+h*.6<top(x+w/2)+rng.normal(0,.08):blk((x+w/2,7.6+rng.normal(0,.03),z+h/2),(w-.02,.62,h-.018),wall,rng.normal(0,.012),.022,.008)
                x+=w
            z+=h
    courses(-7,-.95,lambda x:2.75 if x<-2.1 else .45+max(0,(-x-.95))*1.25,1);courses(1.55,7,lambda x:2.75 if x>2.7 else .5+max(0,x-1.55)*1.6,2)
    for i in range(16):blk((rng.uniform(-2.2,2.6),rng.uniform(6.2,7.4),rng.uniform(.04,.1)),tuple(rng.uniform(.12,.42,3)*np.array([1,1,.7])),wall,rng.uniform(0,3),.02,.02)
    for x in(-4.6,-2.55,2.95,5.):blk((x,7.45,1.9),(.17,.17,3.9),timber,0,.015)
    for a,b in((-4.9,-2.3),(2.7,5.3)):
        blk(((a+b)/2,7.38,3.72),(b-a,.14,.2),timber,0,.015)
        for k in range(3):blk(((a+b)/2,7.5+.12*k-.35,3.9+.09*k),(b-a+.5,.35,.05),pmat('roof','#3d434e',.3),0,.01)
    # the Watch's banner
    img=cv2.imread('emb.png',0);H_,W_=1600,640;ban=np.zeros((H_,W_,3),'f4');ban[:]=np.array(pal('#7d1620'))
    e=cv2.resize(img,(440,440),interpolation=cv2.INTER_AREA)/255.;ban[330:770,100:540]=ban[330:770,100:540]*(1-e[...,None])+np.array(pal('#c9bda6'))*e[...,None]*.85
    for x in(28,W_-34):ban[40:-40,x:x+6]=np.array(pal('#c9bda6'))*.5
    n_=cv2.GaussianBlur(rng.normal(size=(H_,W_)).astype('f4'),(0,0),22);n_/=n_.std();ban*=(1+.13*n_[...,None]);cv2.imwrite('ban.png',(np.clip(ban[...,::-1],0,1)**(1/2.2)*255).astype('u1'))
    bm_=mat('ban',(1,1,1),.9,.1);N=bm_.node_tree;t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/ban.png');N.links.new(t.outputs[0],N.nodes['Principled BSDF'].inputs['Base Color'])
    for x0,ph in((-2.97,0.),(3.98,1.)):
        vs=[];uv=[];fc=[];nu,nv=30,60
        for i in range(nu):
            for k in range(nv):
                u=i/(nu-1);t_=k/(nv-1);vs.append((x0+(u-.5)*1.12+.05*t_*np.sin(t_*4+ph),7.18-.10*t_*np.sin(u*7+t_*4+ph)-.05*t_,3.55-t_*2.75+.03*np.sin(u*3)*t_));uv.append((u,1-t_))
        fc=[(i*nv+k,(i+1)*nv+k,(i+1)*nv+k+1,i*nv+k+1) for i in range(nu-1) for k in range(nv-1)];mk('banner',vs,fc,[bm_],uv)
    # one lamp, lit early
    lm=mat('lamp',(1,.6,.25),.8,emit=(1.,.50,.16));lm.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=7;blk((-2.16,7.45,1.84),(.20,.20,.28),lm,.3,.03)
    l=bpy.data.lights.new('lp','POINT');l.color=(1,.62,.28);l.energy=55;l.shadow_soft_size=.12;o=bpy.data.objects.new('lp',l);S.collection.objects.link(o);o.location=(-2.16,7.15,1.9)
    # the mountains and the cloud past the edge are painted in afterwards (paint.py), so the sky is left empty
    S.render.film_transparent=True
else:S.render.film_transparent=True
if hero:
    for c_,s_ in(((3.4,-6.2,1.9),(.3,8.6,3.8)),((3.4,-1.75,.9),(.3,.5,1.8))):
        o=blk(c_,s_,timber,0,.01);o.visible_camera=False
if hero:
    # the crimson seal under his boots (it is how he arrives), and the stones that have got up off the yard
    sm_=bpy.data.materials.new('sealG');sm_.use_nodes=True;N=sm_.node_tree;b=N.nodes['Principled BSDF'];t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/seal.png');t.image.colorspace_settings.name='Non-Color';N.links.new(t.outputs[0],b.inputs['Alpha']);b.inputs['Base Color'].default_value=(.4,.02,.03,1);b.inputs['Emission Color'].default_value=(1,.035,.05,1);b.inputs['Emission Strength'].default_value=3.2
    r_=1.28;mk('seal',[(-r_,-r_,.019),(r_,-r_,.019),(r_,r_,.019),(-r_,r_,.019)],[(0,1,2,3)],[sm_],[(0,0),(1,0),(1,1),(0,1)])
    l=bpy.data.lights.new('sl','AREA');l.color=(1,.06,.08);l.energy=16;l.shape='DISK';l.size=1.9;o=bpy.data.objects.new('sl',l);S.collection.objects.link(o);o.location=(0,0,.03);o.rotation_euler=(np.pi,0,0)
    r2=np.random.default_rng(12)
    for i in range(34):
        a=r2.uniform(0,2*np.pi);d=r2.uniform(1.15,2.7);z=r2.uniform(.12,2.3)*(1 if d>1.4 else .35);s_=r2.uniform(.035,.15)*(1.2-.25*z)
        if np.sin(a)<-.55 and d<2.3:continue
        o=blk((d*np.cos(a),d*np.sin(a)*1.15+.5,z),tuple(np.maximum(.02,s_*r2.uniform(.5,1.4,3))),stone,r2.uniform(0,3),.012,.010);o.rotation_euler=tuple(r2.uniform(-1.2,1.2,3))
# two lights: a low warm sun, and the cool sky
sun=bpy.data.lights.new('sun','SUN');sun.color=(1.,.74,.48);sun.energy=6.4 if hero else 5.2;sun.angle=.02;o=bpy.data.objects.new('sun',sun);S.collection.objects.link(o)
sd=Vector((-.74,.34,-.40)) if hero else Vector((.62,.62,-.52)) if view!='back' else Vector((-.5,-.7,-.5));o.rotation_euler=sd.to_track_quat('-Z','Y').to_euler()
if hero:
    k=bpy.data.lights.new('k','AREA');k.color=(1,.80,.60);k.energy=20;k.size=1.2;o=bpy.data.objects.new('k',k);S.collection.objects.link(o);o.location=(-1.9,-2.6,2.3);o.rotation_euler=(Vector((0,0,1.35))-o.location).to_track_quat('-Z','Y').to_euler()
rm=bpy.data.lights.new('rim','AREA');rm.color=(.62,.78,1.);rm.energy=95 if hero else 45;rm.size=1.6;o=bpy.data.objects.new('rim',rm);S.collection.objects.link(o);o.location=(-2.2,2.4,2.6) if view!='back' else (2.2,-2.4,2.6);o.rotation_euler=(Vector((0,0,1.2))-o.location).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.36,.44,.58,1);w.node_tree.nodes['Background'].inputs[1].default_value=.95
def pcam(loc,tgt,lens,res):
    c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_width=36;c.sensor_fit='HORIZONTAL';o=bpy.data.objects.new('c',c);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.camera=o;S.render.resolution_x,S.render.resolution_y=[int(q*scale) for q in res]
if hero:pcam((.75,-5.2,.62),(.02,0,1.04),88,(1600,2100))
elif view in('face','bare'):pcam((.42,-2.05,1.66),(-.02,-.0,1.625),112,(1100,1300))
elif view=='leg':pcam((1.75,-1.15,.50),(.12,.0,.43),84,(1000,1300))
elif view=='rifle':pcam((.55,-1.2,1.22),(0.0,3,.985),92,(1800,560))
elif view=='auto':pcam((-1.35,-1.75,1.02),(-.30,-.10,.86),70,(1000,1300))
elif view=='mend':pcam((1.15,-1.05,1.12),(.225,-.03,.985),62,(900,700))
else:
    p={'front':((0,-6,1.05),(0.03,0,.98)),'side':((6,-.9,1.05),(0,0,.98)),'back':((0,6,1.05),(.03,0,.98)),'q':((2.2,-5.6,1.05),(0.02,0,.98))}[view];cam(p[0],p[1],1.06,(850,1500));S.render.resolution_x=int(850*scale);S.render.resolution_y=int(1500*scale);S.camera.data.ortho_scale=2.08
vl=S.view_layers[0];vl.use_pass_normal=True;vl.use_pass_z=True;vl.use_pass_object_index=True;vl.use_pass_material_index=True
for i,m in enumerate(bpy.data.materials):m.pass_index=i+1
ids={m.name:m.pass_index for m in bpy.data.materials};import json;json.dump(ids,open(out+'.json','w'))
S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.view_settings.view_transform='Standard';S.render.image_settings.media_type='MULTI_LAYER_IMAGE';S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.image_settings.color_depth='32';S.render.filepath=out+'.exr'
import time;t0=time.time();bpy.ops.render.render(write_still=True);print('RENDER',view,round(time.time()-t0))
