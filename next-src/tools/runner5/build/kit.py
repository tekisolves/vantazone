from look import *
import bmesh,numpy as np
def islands(bm,mi):
    uv=bm.loops.layers.uv.active;seen=set();out=[]
    for f in bm.faces:
        if f.index in seen or f.material_index!=mi: continue
        st=[f];seen.add(f.index);fs=[]
        while st:
            g=st.pop();fs.append(g.index)
            for l in g.loops:
                l2=l.link_loop_radial_next
                if l2 is l: continue
                h=l2.face
                if h.index in seen or h.material_index!=mi: continue
                if (l[uv].uv-l2.link_loop_next[uv].uv).length<1e-4 and (l.link_loop_next[uv].uv-l2[uv].uv).length<1e-4: seen.add(h.index);st.append(h)
        out.append(fs)
    return out
def part(n,want):
    """want: {objname:(material suffix, ids)} -> objects in world space with weights"""
    b=n.split('/')[1];obs=load(R+n+'/Export/'+b+'.fbx');o=[o for o in obs if o.type=='MESH'][0]
    arm=[a for a in obs if a.type=='ARMATURE'][0];M=o.matrix_world.copy();res={}
    names=[x.name for x in o.data.materials]
    for k,(suf,ids) in want.items():
        d=o.copy();d.data=o.data.copy();d.name=k;bpy.context.scene.collection.objects.link(d)
        mi=[i for i,x in enumerate(names) if x.endswith(suf)][0]
        bm=bmesh.new();bm.from_mesh(d.data);bm.faces.ensure_lookup_table();I=islands(bm,mi)
        keep=set(f for i in (ids if ids is not None else range(len(I))) for f in I[i])
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index not in keep],context='FACES')
        bm.transform(M);bm.to_mesh(d.data);bm.free()
        d.parent=None;d.matrix_world.identity();d.modifiers.clear();res[k]=d
        for a in list(d.data.attributes):
            if a.name=='custom_normal': d.data.attributes.remove(a)
        m=d.data.materials[mi];d.data.materials.clear();d.data.materials.append(m)
        for p in d.data.polygons: p.material_index=0;p.use_smooth=True
    bpy.data.objects.remove(o)
    return res,arm
def V(o):
    a=np.empty(len(o.data.vertices)*3);o.data.vertices.foreach_get('co',a);return a.reshape(-1,3)
def setV(o,a): o.data.vertices.foreach_set('co',a.ravel());o.data.update()
from mathutils import Matrix
def retarget(rig,ar,frame):
    """copy the captured pose bone by bone (world turn of each bone), keeping his own limb lengths"""
    bpy.context.scene.frame_set(int(frame));W={}
    for b in rig.pose.bones:   # parents first
        s=ar.pose.bones.get(b.name);par=b.parent
        rest=b.bone.matrix_local;prest=par.bone.matrix_local if par else Matrix()
        base=(W[par.name] if par else Matrix())@(prest.inverted()@rest)
        R=s.matrix.to_3x3().normalized() if s and 'Eye' not in b.name else base.to_3x3().normalized()
        if s and b.name.startswith('Bip01 ') and any(k in b.name for k in('Lip','Jaw','Mouth','Cheek','brow','Blink','Nose','Cani','Mass','Tong')):R=base.to_3x3().normalized()
        M=R.to_4x4();M.translation=base.translation+Vector((s.matrix.translation.x*.4,s.matrix.translation.y*.4,(s.matrix.translation.z-s.bone.matrix_local.translation.z)*1.05)) if (not par and s) else base.translation
        W[b.name]=M;b.matrix_basis=base.inverted()@M
def uvmap(o,size,val):
    """paint a per-vertex value (n,k) into uv space"""
    import cv2
    me=o.data;me.calc_loop_triangles();uv=np.empty(len(me.loops)*2);me.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    k=val.shape[1];img=np.zeros((size,size,k),'f4');mask=np.zeros((size,size),bool)
    for t in me.loop_triangles:
        p=uv[list(t.loops)]*size-.5;p[:,1]=size-1-p[:,1];w=val[list(t.vertices)]
        x0,y0=np.floor(p.min(0)-1).astype(int);x1,y1=np.ceil(p.max(0)+1).astype(int);x0=max(x0,0);y0=max(y0,0);x1=min(x1,size-1);y1=min(y1,size-1)
        if x1<x0 or y1<y0:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
        if abs(d)<1e-9:continue
        a=((p[1,1]-p[2,1])*(X-p[2,0])+(p[2,0]-p[1,0])*(Y-p[2,1]))/d;b=((p[2,1]-p[0,1])*(X-p[2,0])+(p[0,0]-p[2,0])*(Y-p[2,1]))/d;c=1-a-b
        e=-1.2/max(np.sqrt(abs(d)),1.2);m=(a>=e)&(b>=e)&(c>=e);ms=mask[y0:y1+1,x0:x1+1];inside=(a>=0)&(b>=0)&(c>=0);m=m&(inside|~ms)
        if m.any():
            img[y0:y1+1,x0:x1+1][m]=(a[...,None]*w[0]+b[...,None]*w[1]+c[...,None]*w[2])[m];ms|=m
    return img,mask
