# base_kit.py: the parts every base of the Watch is made of. Black plate, a brass edge, ember light, and a ring that doesn't close.
import sys;_s=open('scene_watch.py').read()
exec(_s.split("relink()")[0].split("out=sys.argv[1]")[0].replace('a.blend").read','') if 0 else "exec(open('dress.py').read().split(\"relink()\\n_c=\")[0].replace(\"bpy.ops.wm.open_mainfile(filepath='/home/claude/w/a.blend')\",\"bpy.ops.wm.read_factory_settings(use_empty=True)\"))")
pal=lambda h:tuple(((int(h[i:i+2],16)/255)**2.2) for i in(1,3,5));rng=np.random.default_rng(11)
exec("def pmat"+_s.split("def pmat")[1].split("def blk")[0])
A3=lambda *a:np.array(a,float)
SC=float(globals().get('SCALE',1))                       # big scenes want big brush washes
PL=pmat('E_plate','#34363f',.30,'#262830',.55,.5*SC);PL2=pmat('E_plate2','#454751',.28,'#33353e',.6,.5*SC);BR=pmat('E_brass','#8f6f3a',.3,'#6b5230',.5,.8*SC)
ST=pmat('E_stone','#9a958b',.34,'#6f6e70',.9,.5*SC);ST2=pmat('E_stone2','#77747a',.34,'#55545c',.9,.3*SC);WD=pmat('E_wood','#5a4536',.35,None,.9,1.2*SC);CLO=pmat('E_cloth','#4a4c56',.25,None,.95,.8*SC);RED=pmat('E_red','#8c1c26',.22,'#6d1520',.95,.6*SC)
GR=pmat('E_grass','#7f8a5c',.34,'#5f6f52',1,.08*SC);SAND=pmat('E_sand','#a89878',.3,'#85765f',1,.3*SC)
def glow(n,c,s):
    m=mat(n,tuple(min(1,x) for x in c),.8,emit=c);m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=s;return m
EMB=glow('emberL',(1.,.20,.06),5);WIN=glow('warmW',(1.,.56,.22),3.2);WIN2=glow('warmW2',(1.,.42,.14),1.4);TEA=glow('tealS',(.16,.95,.78),3.4)
class Pile:
    """many boxes, one mesh: fast to build, fast to draw"""
    def __init__(s,m,name='E_p'):s.v=[];s.f=[];s.m=m;s.n=name
    def box(s,c,d,ry=0,tilt=None):
        k=len(s.v);R=np.array([[np.cos(ry),-np.sin(ry),0],[np.sin(ry),np.cos(ry),0],[0,0,1]]);R=R if tilt is None else R@tilt
        for x in(-.5,.5):
            for y in(-.5,.5):
                for z in(-.5,.5):s.v.append(A3(*c)+R@A3(x*d[0],y*d[1],z*d[2]))
        s.f+=[tuple(k+i for i in q) for q in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))];return s
    def quad(s,*p):k=len(s.v);s.v+=[A3(*q) for q in p];s.f.append(tuple(range(k,k+len(p))))
    def done(s,bev=.03,smooth=False):
        if not s.v:return
        o=mk(s.n,s.v,s.f,[s.m])
        for p in o.data.polygons:p.use_smooth=smooth
        if bev:m=o.modifiers.new('b','BEVEL');m.width=bev;m.segments=1;m.limit_method='ANGLE'
        return o
def cyl(c,r0,r1,h,m,n=20,cap=True):
    a=np.linspace(0,2*np.pi,n,endpoint=False);v=[A3(c[0]+np.cos(t)*r0,c[1]+np.sin(t)*r0,c[2]) for t in a]+[A3(c[0]+np.cos(t)*r1,c[1]+np.sin(t)*r1,c[2]+h) for t in a]
    f=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+([tuple(range(n-1,-1,-1)),tuple(range(n,2*n))] if cap else []);o=mk('E_c',v,f,[m])
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    return o
def ring(c,R,w,t,m,gap=.55,at=-np.pi/2,rot=None,n=90,z2=None):
    """the Watch's mark as a thing: a flat band bent in a ring that never closes. w = out, t = tall"""
    a=np.linspace(at+gap/2,at+2*np.pi-gap/2,n);rot=np.eye(3) if rot is None else rot;v=[];f=[]
    for i,q in enumerate(a):
        for r,z in((R-w/2,-t/2),(R+w/2,-t/2),(R+w/2,t/2),(R-w/2,t/2)):v.append(A3(*c)+rot@A3(np.cos(q)*r,np.sin(q)*r,z))
        if i:k=4*i;f+=[(k-4+j,k-4+(j+1)%4,k+(j+1)%4,k+j) for j in range(4)]
    f+=[(3,2,1,0),tuple(4*(n-1)+j for j in range(4))];o=mk('E_ring',v,f,[m])
    for p in o.data.polygons:p.use_smooth=False
    return o
rx=lambda a:np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]);ry_=lambda a:np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]);rz=lambda a:np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]])
def lamp(p,e=60,c=(1,.50,.20),s=.2):
    l=bpy.data.lights.new('lp','POINT');l.color=c;l.energy=e;l.shadow_soft_size=s;o=bpy.data.objects.new('lp',l);S.collection.objects.link(o);o.location=p
_cr={}
def who(f,x,y,r=0,z=0,s=1.):
    """a person. f ending in _20000 = a light crowd body (shared), else the full one"""
    if f not in _cr:
        with bpy.data.libraries.load(f"/home/claude/w/{'crowd' if f[-1].isdigit() else 'crew'}/{f}.blend") as (a,b):b.objects=a.objects
        col=bpy.data.collections.new(f);[col.objects.link(o) for o in b.objects if o.name not in col.objects];_cr[f]=col
    e=bpy.data.objects.new('who',None);S.collection.objects.link(e);e.instance_type='COLLECTION';e.instance_collection=_cr[f];e.location=(x,y,z);e.rotation_euler.z=np.radians(r);e.scale=(s,s,s);return e
def banner(x,y,z,w,h,ry=0,ph=0):
    im=cv2.imread('emb.png',0);H_,W_=1000,400;b=np.zeros((H_,W_,3),'f4');b[:]=np.array(pal('#7d1620'));e=cv2.resize(im,(300,300),interpolation=cv2.INTER_AREA)/255.;b[200:500,50:350]=b[200:500,50:350]*(1-e[...,None])+np.array(pal('#c9bda6'))*e[...,None]*.85
    for q in(16,W_-20):b[20:-20,q:q+4]=np.array(pal('#c9bda6'))*.5
    if 'E_ban' not in bpy.data.materials:
        cv2.imwrite('band2.png',(np.clip(b[...,::-1],0,1)**(1/2.2)*255).astype('u1'));m=mat('E_ban',(1,1,1),.9,.1);t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/band2.png');m.node_tree.links.new(t.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    vs=[];uv=[];nu,nv=12,26;c,s_=np.cos(ry),np.sin(ry)
    for i in range(nu):
        for k in range(nv):
            u=i/(nu-1)-.5;t=k/(nv-1);d=.10*w*t*np.sin(u*7+t*5+ph);vs.append((x+u*w*c-d*s_,y+u*w*s_+d*c,z-h*t));uv.append((u+.5,1-t))
    return mk('E_bn',vs,[(i*nv+k,(i+1)*nv+k,(i+1)*nv+k+1,i*nv+k+1) for i in range(nu-1) for k in range(nv-1)],[bpy.data.materials['E_ban']],uv)
def mast(x,y,z=0,h=12,s=1.):
    p=Pile(PL);p.box((x,y,z+.5*s),(1.3*s,1.3*s,1*s));p.box((x,y,z+h/2),(.26*s,.26*s,h));[p.box((x,y,z+h*q),(w*s,.14*s,.14*s)) for q,w in((.58,2.6),(.72,1.9),(.84,1.2))];p.done(.02)
    b=Pile(EMB);b.box((x,y,z+h+.35*s),(.34*s,.34*s,.8*s));b.done(.05);lamp((x,y-.4,z+h+.4),160*s)
def sky_light(sun_dir,sun_c,sun_e,amb_c,amb_e):
    l=bpy.data.lights.new('sun','SUN');l.color=sun_c;l.energy=sun_e;l.angle=.02;o=bpy.data.objects.new('sun',l);S.collection.objects.link(o);o.rotation_euler=Vector(sun_dir).to_track_quat('-Z','Y').to_euler()
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(*amb_c,1);w.node_tree.nodes['Background'].inputs[1].default_value=amb_e
def shoot(out,loc,tgt,lens,res,scale,smp):
    c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_width=36;c.clip_end=5000;c.sensor_fit='HORIZONTAL';o=bpy.data.objects.new('c',c);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.camera=o;S.render.resolution_x,S.render.resolution_y=[int(q*scale) for q in res]
    vl=S.view_layers[0];vl.use_pass_normal=True;vl.use_pass_z=True;vl.use_pass_object_index=True;vl.use_pass_material_index=True
    for i,m in enumerate(bpy.data.materials):m.pass_index=i+1
    import json,time;json.dump({m.name:m.pass_index for m in bpy.data.materials},open(out+'.json','w'));S.render.film_transparent=True
    S.render.engine='CYCLES';S.cycles.samples=smp;S.cycles.use_denoising=True;S.cycles.max_bounces=4;S.cycles.transparent_max_bounces=16;S.view_settings.view_transform='Standard';S.render.image_settings.media_type='MULTI_LAYER_IMAGE';S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.image_settings.color_depth='32';S.render.filepath=out+'.exr'
    t=time.time();bpy.ops.render.render(write_still=True);print('RENDER',out,round(time.time()-t))
HOLES=[]
def ground(R,f,m,n=160,c=(0,0),q=1.):
    a=np.linspace(-1,1,n);a=np.sign(a)*abs(a)**1.5*R;v=[(x+c[0],y+c[1],f(x+c[0],y+c[1])) for x in a for y in a];return mk('E_gr',v,[(i*n+k,(i+1)*n+k,(i+1)*n+k+1,i*n+k+1) for i in range(n-1) for k in range(n-1) if not any(np.hypot(v[i*n+k][0]-hx,v[i*n+k][1]-hy)<hr for hx,hy,hr in HOLES)],[m])
def nz(x,y,s,seed=0):
    r=np.random.default_rng(seed).uniform(0,6.28,(5,2));return sum(np.sin(x/s*(1+i*.7)*np.cos(a)+y/s*(1+i*.7)*np.sin(a)+b)/(1+i*.6) for i,(a,b) in enumerate(r))/2.6

def disc(R0,R1,z,m,c=(0,0),n=120):
    a=np.linspace(0,2*np.pi,n,endpoint=False);v=[(c[0]+np.cos(t)*r,c[1]+np.sin(t)*r,z) for r in(R0,R1) for t in a];return mk('E_dsc',v,[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],[m])
def nature(gz,keep,R0,R1,tufts=1600,trees=14,near=(0,0)):
    """tufts, flowers, stones and round trees, kept off whatever keep() says"""
    g1=pmat('E_tuft','#6f8a4a',.3,'#4f6f45',1,.3);g2=pmat('E_tuft2','#93a25a',.3,'#748a4c',1,.3);fl=pmat('E_fl','#d8c79a',.1,None,1,1);lf=[pmat('E_leaf%d'%i,c,.34,d,1,.5) for i,(c,d) in enumerate((('#5f8452','#3f6547'),('#7c9450','#55743f'),('#8a8f4c','#5f6c3c')))]
    P=[Pile(g1),Pile(g2),Pile(fl)]
    for i in range(tufts):
        a=rng.uniform(0,6.283);r=R0+(R1-R0)*rng.random()**1.7;x,y=near[0]+np.cos(a)*r,near[1]+np.sin(a)*r
        if keep(x,y):continue
        z=gz(x,y);p=P[i%2];s=rng.uniform(.5,1.25)
        for j in range(7):
            t=rng.uniform(0,6.28);d=rng.uniform(0,.22)*s;bx,by=x+np.cos(t)*d,y+np.sin(t)*d;h=rng.uniform(.22,.52)*s;lx,ly=np.cos(t)*h*.5,np.sin(t)*h*.5;w=.035*s;p.v+=[A3(bx-np.sin(t)*w,by+np.cos(t)*w,z-.03),A3(bx+np.sin(t)*w,by-np.cos(t)*w,z-.03),A3(bx+lx,by+ly,z+h)];k_=len(p.v);p.f.append((k_-3,k_-2,k_-1))
        if i%9==0:P[2].box((x+.1,y,z+.45*s),(.09,.09,.06),a)
    for p in P:p.done(0)
    for i in range(trees):
        for _ in range(30):
            a=rng.uniform(0,6.283);r=R0*1.4+(R1-R0*1.4)*rng.random()**.8;x,y=near[0]+np.cos(a)*r,near[1]+np.sin(a)*r
            if not keep(x,y):break
        else:continue
        z=gz(x,y);h=rng.uniform(3.2,5.5);cyl((x,y,z-.3),.34,.2,h,WD,8);m=lf[i%3]
        for j in range(8):
            q=j*2.4;rr=rng.uniform(.9,1.9)*(1 if j else 1.3);bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=rr,location=(x+np.cos(q)*1.35*(j>0),y+np.sin(q)*1.35*(j>0),z+h+rng.uniform(-.5,1.5)));o=bpy.context.object;o.name='E_tr';o.data.materials.append(m)
            for v_ in o.data.vertices:v_.co*=1+.16*nz(v_.co.x*3+j,v_.co.y*3+v_.co.z*3,1.,i+j)
            o.scale.z=.82;[setattr(q_,'use_smooth',True) for q_ in o.data.polygons]
