# THE RUNNER FOR HIS SHEET: the approved Runner v5 in full detail (tools/runner5/build), posed, frozen, with his half cape draped. Writes crew/<out>.blend
# python3 runner_fig.py out anim frac outfit   outfit: full | uniform | courier    env: FACE=shape:amount,...  SHADES=1  LIT=amount  PEN=1
import sys,os;sys.path.insert(0,'/home/claude/base/w')
from kit import *
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
import json
out,anim,frac,FIT=sys.argv[1],sys.argv[2],float(sys.argv[3]),sys.argv[4];E=os.environ.get
bpy.ops.wm.open_mainfile(filepath='/home/claude/base/w/hero_scarf.blend');S=bpy.context.scene;O=bpy.data.objects;rig=O['rig'];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# ---- his face
h=O['head']
if E('FACE'):
    import struct;D='/tmp/r5/';b=open(D+'runner5.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
    a=next(j['meshes'][x['mesh']]['primitives'][0] for x in j['nodes'] if x.get('name')=='head' and 'mesh' in x)['attributes']['POSITION'];a=j['accessors'][a];w=j['bufferViews'][a['bufferView']];P=np.frombuffer(B,'f4',a['count']*3,w.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3).astype(float);P=np.stack([P[:,0],-P[:,2],P[:,1]],1)
    bl=open(D+'face.bin','rb').read();F={s[0]:s for s in json.load(open(D+'face.json'))['shapes']};mv=np.zeros_like(P)
    for q in E('FACE').split(','):
        k,amt=q.split(':');_,at,c,ps,ns=F[k];on=np.frombuffer(bl,'<u2',c,at);d=np.frombuffer(bl,'i1',c*3,at+2*c).reshape(-1,3)*ps;mv[on]+=np.stack([d[:,0],-d[:,2],d[:,1]],1)*float(amt)
    v=V(h);d,i=cKDTree(P).query(v,k=4);k=1/(d+2e-4)**2;k/=k.sum(1,keepdims=True);setV(h,v+(mv[i]*k[...,None]).sum(1))
# ---- what he has on
SCARF=FIT=='full';kill=['body','tail1','tail-1','bt1','bt-1']
if not E('SHADES'):kill+=[o.name for o in O if o.name.startswith(('fr','le1','le-1','tmp','bridge'))]
if not SCARF:kill+=['scarf']
if FIT=='courier':
    kill+=[o.name for o in O if o.name.startswith(('har','hst','bk1','bk-1','bl1','bl-1','bs','cst','ch','cp','cf','sn','tab','pad','dt','thigh','thst','thl','kp','kf','kb','kl','hb','hang','tape','ti','bdg','ring','sew','crest','collar','cE','pull','zip','edg','zh','gilet','gzip','yoke','pock','knee','ks','po','pf','ce','bt'))]
for k in set(kill):
    if k in O:bpy.data.objects.remove(O[k])
# ---- the pose, and the hands of a fighter (0.126: hand 1.17, forearm 1.15)
if 'fore' in O:
    v=V(O['fore']);sg=np.sign(v[:,0]);q=v.copy();q[:,0]=abs(q[:,0]);el=np.array([.42,.02,1.23]);wr=np.array([.595,-.075,1.045]);d=(wr-el)/np.linalg.norm(wr-el);c=el+((q-el)@d)[:,None]*d;al=(q-el)@d;q=c+(q-c)*(.78+.35*ss(.060,.125,al)-.17*ss(.15,.235,al))[:,None];q[:,0]*=sg;setV(O['fore'],q)
act_=load('/home/claude/rb/Assets/Animations/all_animations_max_motextr_static/'+anim+'.max.fbx');ar=[o for o in act_ if o.type=='ARMATURE'][0];fr=ar.animation_data.action.frame_range;retarget(rig,ar,int(fr[0]+(fr[1]-fr[0])*frac))
for s in'LR':rig.pose.bones['Bip01 %s Hand'%s].scale=(1.17,)*3
if E('TURN'):                                              # small corrections by hand: bone:axis:degrees (world axes)
    bpy.context.view_layer.update()
    for q in E('TURN').split(','):
        b_,ax,dg=q.split(':');b=rig.pose.bones['Bip01 '+b_.replace('_',' ')];M=b.matrix.copy();t=M.translation.copy();W3=rig.matrix_world.to_3x3().normalized();R_=W3.inverted().to_4x4()@Matrix.Rotation(np.radians(float(dg)),4,{'x':'X','y':'Y','z':'Z'}[ax])@W3.to_4x4();M.translation=(0,0,0);M=R_@M;M.translation=t;b.matrix=M;bpy.context.view_layer.update()
if E('CURL'):
    for q in E('CURL').split(','):
        sd,a1_,a2_,th=q.split(':')
        for b in rig.pose.bones:
            n_=b.name[6:]
            if n_.startswith(sd+' Finger'):
                k=n_[8:];g=float(a1_) if len(k)==1 else float(a2_)
                if k[0]=='0':g=float(th)*(.4 if len(k)==1 else 1)
                b.matrix_basis=b.matrix_basis@Matrix.Rotation(np.radians(g),4,'Z')
bpy.context.view_layer.update();WMd={b.name[6:]:(rig.matrix_world@b.matrix).copy() for b in rig.pose.bones if b.name.startswith('Bip01 ')};RMd={b.name[6:]:(rig.matrix_world@b.matrix_local).copy() for b in rig.data.bones if b.name.startswith('Bip01 ')};WM=WMd.get;RM=RMd.get
J={b.name[6:]:list((rig.matrix_world@b.matrix.translation)[:]) for b in rig.pose.bones if b.name.startswith('Bip01 ')}
for o in act_:bpy.data.objects.remove(o)
SP=WM('Spine2')@RM('Spine2').inverted();dg=bpy.context.evaluated_depsgraph_get();new=[]
for o in [o for o in O if o.type=='MESH']:
    nm=o.name;me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);me.transform(o.matrix_world);new.append((nm,me))
for o in list(O):bpy.data.objects.remove(o)
for nm,me in new:
    n=bpy.data.objects.new(nm,me);S.collection.objects.link(n)
    for a in list(me.attributes):
        if a.name=='custom_normal':me.attributes.remove(a)
    for p in me.polygons:p.use_smooth=True
def tree(*o):
    vs=[];fs=[]
    for x in o:k=len(vs);vs+=[tuple(v.co) for v in x.data.vertices];fs+=[tuple(k+i for i in p.vertices) for p in x.data.polygons]
    return BVHTree.FromPolygons(vs,fs)
M=bpy.data.materials;bsdf=lambda m:[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]
for a,b in(('cell','cellBlue'),('loc','mane'),('head','run_head'),('fore','fore_head')):
    if a in M:M[a].name=b
def dye(name,rgb,gain=1.):
    """keep the cloth's folds and stitches, change the colour under them"""
    m=M[name];b=bsdf(m);N=m.node_tree;s=b.inputs['Base Color']
    if not s.is_linked:s.default_value=(*rgb,1);return
    src=s.links[0].from_socket;g=N.nodes.new('ShaderNodeRGBToBW');N.links.new(src,g.inputs[0]);k=N.nodes.new('ShaderNodeMath');k.operation='MULTIPLY';k.inputs[1].default_value=gain;N.links.new(g.outputs[0],k.inputs[0]);c=N.nodes.new('ShaderNodeClamp');c.inputs['Min'].default_value=.38;c.inputs['Max'].default_value=1.5;N.links.new(k.outputs[0],c.inputs[0]);v=N.nodes.new('ShaderNodeVectorMath');v.operation='SCALE';v.inputs[0].default_value=rgb;N.links.new(c.outputs[0],v.inputs['Scale']);N.links.new(v.outputs[0],s)
lin=lambda h_:tuple(((int(h_[i:i+2],16)/255)**2.2) for i in(1,3,5))
if 'crest' in M:                                            # thread on cloth, not paint: crimson, old gold, bone
    b=bsdf(M['crest']);N=M['crest'].node_tree;t_=b.inputs['Base Color'].links[0].from_socket;sp=N.nodes.new('ShaderNodeSeparateColor');N.links.new(t_,sp.inputs[0]);g=N.nodes.new('ShaderNodeMath');g.operation='LESS_THAN';N.links.new(sp.outputs[1],g.inputs[0]);g.inputs[1].default_value=.2;v=N.nodes.new('ShaderNodeVectorMath');v.operation='SCALE';N.links.new(t_,v.inputs[0]);v.inputs['Scale'].default_value=.40;x=N.nodes.new('ShaderNodeMix');x.data_type='RGBA';N.links.new(g.outputs[0],x.inputs[0]);N.links.new(v.outputs[0],x.inputs[6]);x.inputs[7].default_value=(.20,.009,.017,1);N.links.new(x.outputs[2],b.inputs['Base Color']);b.inputs['Roughness'].default_value=1
for s_ in('tab1','tab-1'):
    if s_ in O:
        H_=tree(O['hoodie']);v=V(O[s_])
        for i in range(len(v)):
            q=H_.find_nearest(Vector(v[i]));d=(Vector(v[i])-q[0]).dot(q[1]);v[i]=np.array(q[0])+np.array(q[1])*min(max(d,.0025),.006)
        setV(O[s_],v)
if 'scarf' in O:                                           # its neck edge is one calm roll, clear of the collar
    o=O['scarf'];v=V(o);NT=34;NU_=len(v)//NT;g=v.reshape(NU_,NT,3).copy();sm=gaussian_filter(g,(5,0,0),mode=('wrap','nearest','nearest'))
    for k in range(9):w_=1-k/9;g[:,k]=g[:,k]*(1-w_)+sm[:,k]*w_
    cz=(SP@Vector((0,.012,1.5)));r=g[:,:3]-np.array(cz);r[...,2]=0;g[:,:3]+=r/np.linalg.norm(r,axis=2)[...,None]*.010;g[:,0,2]-=.020;g[:,1,2]-=.008;setV(o,g.reshape(-1,3))
    act=bpy.context.view_layer.objects;act.active=o;m_=o.modifiers.new('s','SUBSURF');m_.levels=2;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.modifier_apply(modifier='s')
    t_=bpy.data.textures.new('f','CLOUDS');t_.noise_scale=.055;t_.noise_depth=2;m_=o.modifiers.new('d','DISPLACE');m_.texture=t_;m_.strength=.014;m_.mid_level=.5;bpy.ops.object.modifier_apply(modifier='d')
lit=float(E('LIT') or 4)
for n_ in('hoodie0','hoodie1','pants','glove','shoe'):
    if n_ in M:bsdf(M[n_]).inputs['Emission Strength'].default_value=lit if FIT!='courier' else 0
bsdf(M['shoe']).inputs['Roughness'].default_value=.72
if FIT=='courier':
    for n_ in('hoodie0','hoodie1'):dye(n_,lin('#a0937c'),36.)
    dye('pants',lin('#4a4640'),95.);dye('collar',lin('#b0a695'),70.);dye('cuffI',lin('#8d8270'));dye('velvet',lin('#8a7f6c'));dye('shoe',lin('#3a2c22'),60.)
    b=bsdf(M['glove']);N=M['glove'].node_tree;t_=b.inputs['Base Color'].links[0].from_socket;g=N.nodes.new('ShaderNodeRGBToBW');N.links.new(t_,g.inputs[0]);r=N.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.24;r.inputs[2].default_value=.36;N.links.new(g.outputs[0],r.inputs[0]);x=N.nodes.new('ShaderNodeMix');x.data_type='RGBA';N.links.new(r.outputs[0],x.inputs[0]);N.links.new(t_,x.inputs[6]);x.inputs[7].default_value=(*lin('#4d3526'),1);N.links.new(x.outputs[2],b.inputs['Base Color'])
    dye('pipe',lin('#857b69'));dye('web',lin('#3a281c'));dye('dkm',lin('#3a281c'));dye('tee',lin('#4b4640'))
exec(open('/home/claude/w/runner_cape.py').read()) if SCARF else None
if E('EXTRA'):exec(open(E('EXTRA')).read())
json.dump(J,open('/home/claude/w/crew/%s.json'%out,'w'));bpy.ops.wm.save_as_mainfile(filepath='/home/claude/w/crew/%s.blend'%out);print('SAVED',out)
