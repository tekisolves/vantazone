import sys;exec(open('dress.py').read().split("relink()\n_c=")[0].replace("a.blend","c.blend"))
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
hero=True;night=True

def bring(f,x,y,r=0,z=0,ink=False):
    with bpy.data.libraries.load('/home/claude/w/crew/%s.blend'%f) as (a_,b_):b_.objects=a_.objects
    e=bpy.data.objects.new('E',None);S.collection.objects.link(e)
    for o in b_.objects:
        if o.name not in S.collection.objects:S.collection.objects.link(o)
        if o.parent is None:o.parent=e
        if ink:o.pass_index=7
        for sl in(o.material_slots if ink and hasattr(o,'material_slots') else []):         # they stand in his shadow: everything but the bone is nearly gone
            m=sl.material
            if m and not m.get('ink') and not m.name.startswith(('qMask','qInk','ember')):
                m['ink']=1;b=m.node_tree.nodes.get('Principled BSDF')
                if b:
                    for l in list(b.inputs['Base Color'].links):m.node_tree.links.remove(l)
                    b.inputs['Base Color'].default_value=(.006,.0062,.008,1);b.inputs['Sheen Weight'].default_value=0;b.inputs['Specular IOR Level'].default_value=.06
    e.location=(x,y,z);e.rotation_euler.z=np.radians(r)
bring('halla_duty',.92,.34,-7);bring('miro_duty',-.92,.34,8);bring('tall_duty',-.50,1.36,6,.05,True);bring('small_duty',.54,1.36,-8,.20,True)
# his shadow: it stands up behind him, feathered like Skree, and they are inside it
inkS=mat('shadowInk',(.0035,.0032,.0045),1,0);r_=np.random.default_rng(5);edge=[]
def quill(base,ang,L,W,y):
    d=A3(np.sin(ang),0,np.cos(ang));s_=A3(np.cos(ang),0,-np.sin(ang));n=26;l_=[];rr_=[]
    for k in range(n):
        t=k/(n-1);w=W*(np.sin(np.pi*min(1,.10+t*.90))**.6)*(1-.35*t);bend=A3(0,0,-.16*L*t*t*abs(np.sin(ang)));c=base+d*L*t+bend;l_.append(c-s_*w*.5);rr_.append(c+s_*w*.5)
    P=np.array(l_+rr_[::-1]);P[:,1]=y;return P
A3=lambda *a:np.array(a,float)
for i,ang in enumerate(np.concatenate([np.linspace(-1.95,-.30,11),np.linspace(.30,1.95,11)])):
    b=A3(np.sign(ang)*.30,0,1.28);L=1.56*(1-.16*abs(abs(ang)-1.0))*r_.uniform(.94,1.05);P=quill(b,ang,L,.32,1.92+.012*i);mk('shq',P,[tuple(range(len(P)))],[inkS]);edge.append(P)
for i,ang in enumerate((-.22,.24,-.11,.12,.0)):              # the middle of the fan: lower, behind his head
    P=quill(A3(ang*.9,0,1.0),ang,1.20+.10*(i%2)-.5*abs(ang),.34,2.22-.012*i);mk('shq',P,[tuple(range(len(P)))],[inkS]);edge.append(P)
P=[A3(x,2.24,z) for x,z in((-1.05,0),(-.98,.9),(-.62,1.55),(0,1.72),(.62,1.55),(.98,.9),(1.05,0))];mk('shb',P,[tuple(range(len(P)))],[inkS])
for i,(x,a_,L) in enumerate(((-.92,-.30,.62),(-.78,-.12,.86),(-.60,.05,.70),(-.42,-.10,.92),(-.26,.10,.66),(.26,-.10,.70),(.40,.06,.98),(.54,-.05,.80),(.68,.10,1.00),(.82,.16,.78),(.96,.32,.60))):   # and it licks up from the ground in front of them
    P=quill(A3(x,0,-.10),a_,L,.22,1.02-.010*i);mk('shq',P,[tuple(range(len(P)))],[inkS])
rimS=mat('emberLoS',(.14,.008,.012),.5,emit=(.9,.02,.035));rimS.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.55
for P in edge:
    cu=bpy.data.curves.new('she','CURVE');cu.dimensions='3D';cu.bevel_depth=.0035;sp=cu.splines.new('POLY');Q=P[6:-6]-A3(0,.004,0);sp.points.add(len(Q)-1)
    for q,p in zip(sp.points,Q):q.co=(*map(float,p),1)
    o=bpy.data.objects.new('she',cu);S.collection.objects.link(o);cu.materials.append(rimS)
# and it lies on the ground, joined to his heels
mk('shg',[A3(x*1.0,y,.022) for x,y in [(np.cos(a)*(1.12+.10*np.cos(a*9))*(1.0 if np.sin(a)>0 else .62+.38*abs(np.cos(a))),1.15+np.sin(a)*1.05) for a in np.linspace(0,2*np.pi,90)[:-1]]],[tuple(range(89))],[inkS])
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
    l=bpy.data.lights.new('lp','POINT');l.color=(1,.62,.28);l.energy=120;l.shadow_soft_size=.12;o=bpy.data.objects.new('lp',l);S.collection.objects.link(o);o.location=(-2.16,7.15,1.9)
    # the mountains and the cloud past the edge are painted in afterwards (paint.py), so the sky is left empty
    S.render.film_transparent=True
else:S.render.film_transparent=True
if hero:
    for c_,s_ in(((3.4,-6.2,1.9),(.3,8.6,3.8)),((3.4,-1.75,.9),(.3,.5,1.8))):
        o=blk(c_,s_,timber,0,.01);o.visible_camera=False
# two lights: a low warm sun, and the cool sky
sun=bpy.data.lights.new('sun','SUN');sun.color=(.52,.68,1.);sun.energy=2.7;sun.angle=.02;o=bpy.data.objects.new('sun',sun);S.collection.objects.link(o)
sd=Vector((.62,-.42,-.55)) if hero else Vector((.62,.62,-.52));o.rotation_euler=sd.to_track_quat('-Z','Y').to_euler()
if hero:
    k=bpy.data.lights.new('k','AREA');k.color=(1,.66,.34);k.energy=150;k.size=1.2;o=bpy.data.objects.new('k',k);S.collection.objects.link(o);o.location=(-2.6,-2.6,1.9);o.rotation_euler=(Vector((0,0,1.35))-o.location).to_track_quat('-Z','Y').to_euler()
rm=bpy.data.lights.new('rim','AREA');rm.color=(.62,.78,1.);rm.energy=170;rm.size=1.6;o=bpy.data.objects.new('rim',rm);S.collection.objects.link(o);o.location=(-2.2,2.4,2.6) if view!='back' else (2.2,-2.4,2.6);o.rotation_euler=(Vector((0,0,1.2))-o.location).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.20,.29,.46,1);w.node_tree.nodes['Background'].inputs[1].default_value=.34
def pcam(loc,tgt,lens,res):
    c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_width=36;c.sensor_fit='HORIZONTAL';o=bpy.data.objects.new('c',c);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.camera=o;S.render.resolution_x,S.render.resolution_y=[int(q*scale) for q in res]
pcam((.10,-6.4,.74),(.0,.2,1.17),84,(2200,2000))
if 0:pcam((-.34 if 'old' in view else -.42,-1.75,1.68),(.0,-.02,1.63),104,(1000,1200))
vl=S.view_layers[0];vl.use_pass_normal=True;vl.use_pass_z=True;vl.use_pass_object_index=True;vl.use_pass_material_index=True
for i,m in enumerate(bpy.data.materials):m.pass_index=i+1
ids={m.name:m.pass_index for m in bpy.data.materials};import json;json.dump(ids,open(out+'.json','w'))
S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.view_settings.view_transform='Standard';S.render.image_settings.media_type='MULTI_LAYER_IMAGE';S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.image_settings.color_depth='32';S.render.filepath=out+'.exr'
import time;t0=time.time();bpy.ops.render.render(write_still=True);print('RENDER',view,round(time.time()-t0))
