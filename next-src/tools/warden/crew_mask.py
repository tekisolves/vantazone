# hood and mask of the En Dasu, fitted to any head
def hood(m,lo_=0):
    HC=J['Head']+A3(-.001,.001,.085);NU,NV=181,80;H_g=np.zeros((NU,NV,3))
    for k in range(NV):
        t=k/(NV-1);ph=-.98+2.95*t;R_=np.interp(t,[0,.12,.35,.6,1],[.176,.172,.160,.148,.128]);U=A3(0,np.sin(ph),np.cos(ph));Yb=np.interp(t,[0,.5,1],[-.098,.0,.085]);Tp=U*R_
        for i in range(NU):
            u=i/(NU-1)*2-1;q=abs(u)/.62;sg=np.sign(u);wx=np.interp(t,[0,.3,1],[.112,.122,.104]);Sd=A3(sg*wx,Yb,-.020)
            if q<=1:p=HC+Tp*np.cos(q*np.pi/2)**.92+Sd*np.sin(q*np.pi/2)
            else:f=(q-1)/(1/.62-1);p=HC+Sd+A3(sg*(.012*f+.016*f**2)-sg*.020*np.sin(np.pi*f)*(1-t),(.030*f)*(1-t)+.006*f,-(.150)*f)
            d=p-HC;d/=np.linalg.norm(d);fo=.0065*np.sin(ph*5.5+abs(u)*7)*ss(0,.4,t)+.0045*np.sin(abs(u)*17+t*6);H_g[i,k]=p+d*fo+A3(0,-.012*(1-abs(u))*(1-t)**6,0)
    H_g=gaussian_filter(H_g,(1.4,1.4,0),mode='nearest');o=mk('hood',H_g.reshape(-1,3),[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)],[m]);norm(o)
    if np.dot(np.array(o.data.polygons[len(o.data.polygons)//2].normal[:]),A3(0,1,.3))<0:o.data.flip_normals()
    apply(o,'SOLIDIFY',thickness=.007,offset=-1)
def blackhead(m):
    for k in('head','hairO'):
        if k in pc:
            o=pc[k];
            if k=='hairO':bpy.data.objects.remove(o);pc.pop(k);continue
            o.data.materials.clear();o.data.materials.append(m);o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons))
def mask(which,lit=.35):
    maskM=mat('qMask',(.52,.46,.37),.55,.35,0,(1,)*4,.22,26,.35);inkM=mat('qInk',(.012,.011,.014),.7);hT=tree(pc['head']);h0=J['Head'][2];M_=Vert(hT,J['Head'][0]-.001,J['Head'][1]-.017,h0-.087,h0+.213,start=.3,sm=(4,4),mx=9)
    def mf(u,v):
        a=1.18*u*(1-.30*v**2-.12*(1-v)**4);z=h0+.175-.232*v-.030*(1-abs(u)**1.6)*v**4+.012*(1-abs(u)**1.6)*(1-v)**2;return M_(a,z,.016+.022*np.exp(-(u/.20)**2)*np.exp(-((v-.55)/.30)**2)+.006*(1-u*u)-.007*sum(np.exp(-((u-s*.40)/.20)**2-((v-.40)/.10)**2) for s in(-1,1)))
    nu,nv=97,81;vs=[mf(i/(nu-1)*2-1,k/(nv-1))[0] for i in range(nu) for k in range(nv)];mo_=mk('mask',vs,[(i*nv+k,i*nv+k+1,(i+1)*nv+k+1,(i+1)*nv+k) for i in range(nu-1) for k in range(nv-1)],[maskM],[(i/(nu-1),1-k/(nv-1)) for i in range(nu) for k in range(nv)])
    if np.dot(np.array(mo_.data.polygons[len(mo_.data.polygons)//2].normal[:]),A3(0,-1,0))<0:mo_.data.flip_normals()
    apply(mo_,'SOLIDIFY',thickness=.006,offset=-1);tube('mrim',[mf(-1+2*x,0)[0] for x in np.linspace(0,1,40)]+[mf(1,x)[0] for x in np.linspace(0,1,40)[1:]]+[mf(1-2*x,1)[0] for x in np.linspace(0,1,40)[1:]]+[mf(-1,1-x)[0] for x in np.linspace(0,1,40)[1:-1]],.0020,inkM,closed=True)
    N=maskM.node_tree;b=N.nodes['Principled BSDF'];src=b.inputs['Base Color'].links[0].from_socket;t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/rune_%s.png'%which);t.image.colorspace_settings.name='Non-Color'
    w_=N.nodes.new('ShaderNodeMath');w_.operation='MULTIPLY';N.links.new(t.outputs[0],w_.inputs[0]);w_.inputs[1].default_value=.94;mx=N.nodes.new('ShaderNodeMix');mx.data_type='RGBA';N.links.new(w_.outputs[0],mx.inputs[0]);N.links.new(src,mx.inputs[6]);mx.inputs[7].default_value=(.20,.010,.016,1) if lit else (.022,.014,.016,1);N.links.new(mx.outputs[2],b.inputs['Base Color'])
    if lit:e_=N.nodes.new('ShaderNodeMath');e_.operation='MULTIPLY';N.links.new(t.outputs[0],e_.inputs[0]);e_.inputs[1].default_value=lit;b.inputs['Emission Color'].default_value=(1,.03,.045,1);N.links.new(e_.outputs[0],b.inputs['Emission Strength'])
    on=lambda u,v,o:(lambda q:q[0]+q[1]*o)(mf(u,v))
    E={'tall':[(.15,.400),(.40,.372),(.64,.372),(.64,.398),(.40,.402),(.17,.422)],'small':[(.17,.440),(.27,.365),(.46,.335),(.66,.365),(.52,.415),(.32,.445)]}[which]
    for s in(-1,1):
        bm=bmesh.new();bm.faces.new([bm.verts.new(tuple(on(s*a,b_,.0018))) for a,b_ in E]);bmesh.ops.triangulate(bm,faces=bm.faces);me=bpy.data.meshes.new('eye');bm.to_mesh(me);o=bpy.data.objects.new('eye',me);S.collection.objects.link(o);me.materials.append(inkM);tube('eyr',[on(s*a,b_,.0018) for a,b_ in E],.0018,inkM,closed=True)
        if lit:tube('eyl',[on(s*a,b_,.0034) for a,b_ in((.28,.400),(.40,.388),(.52,.386))],.0015,mid)
    return mf
