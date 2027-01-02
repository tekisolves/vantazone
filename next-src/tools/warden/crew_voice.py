# ================================================================= THE VOICE of the island. Open where the Warden is closed.
# duty: the robes, the staff, Hena's mane.  casual: his kitchen.  edge: when he starts to say what he actually knows.
LINEN=(.36,.315,.24);DEEP=(.022,.031,.048);MOSSV=(.060,.068,.040);GOLD=(.50,.33,.115)
def goldband(name='vGoldT',col=(.30,.185,.055),emit=None):
    """his words: hena ota, all the lives"""
    m=mat(name,col,.5,.4);N=m.node_tree;b=N.nodes['Principled BSDF'];t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/band2.png',check_existing=True);t.image.colorspace_settings.name='Non-Color';N.links.new(t.outputs[0],b.inputs['Alpha'])
    if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=3
    return m
def cloth(name,col,av,rough=.92,amt=.8,sheen=.14):
    return mat(name,col,rough,.15,sheen*(.4 if max(col)>.2 else 1),(.7,.75,.9,1),.07,16,.12)
def vkit():
    global thread,lin,silk,goldM,skinT,blueL
    relink()
    if FIT!='war':TEX['sm005_head_color.tga']='/home/claude/w/v_head.png';TEX['sm005_head_normal.tga']='/home/claude/w/v_headn.png'
    TEX['m003_body_color.tga']='/home/claude/w/v_body.png'
    thread=mat('vGold',(.46,.30,.10),.6,.3,.2);goldM=mat('vGoldM',(.62,.43,.19),.38,.5,0,(1,)*4,.2,60,.2,None,.75);silk=goldband();blueL=mat('cellBlue',(.05,.22,.5),.4,emit=(.08,.45,1.));blueL.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=2.4
# ---------------- hair and beard: real strands, grown from the head, falling over whatever is under them
def hmat(name,c,c2):
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];i=N.nodes.new('ShaderNodeHairInfo');r=N.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(*c,1);r.color_ramp.elements[1].color=(*c2,1);N.links.new(i.outputs['Random'],r.inputs[0]);N.links.new(r.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.5;b.inputs['Specular IOR Level'].default_value=.35;return m
def hairset(knot=True,tail=.34,young=False):
    hd=pc['head'];hb=tree(hd);under=tree(*[o for o in O if o.type=='MESH' and o.name.split('.')[0] in('top','frt','gait','coat','slv','wslv','tails','shawl','edg','yoke')]);M=HROT;Jh=J['Head']
    v=(V(hd)-Jh)@M;c_=v[(abs(v[:,0])<.02)&(v[:,2]>.0)&(v[:,2]<.09)];nz=c_[c_[:,1].argmin()];z0=nz[2];oy=nz[1]+.130;print('NOSE',nz.round(3),'top',v[:,2].max().round(3))
    L=lambda P:((P-Jh)@M)-A3(0,oy,0);Wd=lambda p:(np.asarray(p)+A3(0,oy,0))@M.T+Jh;Wv=lambda d:np.asarray(d,float)@M.T
    me=hd.data;me.calc_loop_triangles();vv=V(hd);T=np.array([t.vertices[:] for t in me.loop_triangles]);A,B,C=vv[T[:,0]],vv[T[:,1]],vv[T[:,2]];ar=np.linalg.norm(np.cross(B-A,C-A),axis=1)+1e-12;cN=np.cross(B-A,C-A)/ar[:,None];r=np.random.default_rng(11)
    def scat(n,dens):
        i=r.choice(len(T),n,p=ar/ar.sum());r1=np.sqrt(r.random(n));r2=r.random(n);P=(1-r1)[:,None]*A[i]+(r1*(1-r2))[:,None]*B[i]+(r1*r2)[:,None]*C[i];k=r.random(n)<dens(L(P));return P[k],cN[i][k]
    def put(name,X,rad,m):
        n,st=X.shape[:2];h=bpy.data.hair_curves.new(name);h.add_curves([st]*n);h.points.foreach_set('position',X.astype('f4').ravel());q=(rad*np.linspace(1,.3,st))[None].repeat(n,0);a=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT');a.data.foreach_set('value',q.astype('f4').ravel());o=bpy.data.objects.new(name,h);S.collection.objects.link(o);h.materials.append(m);print(name,n)
    def clump(X,P,per,am):
        n=len(P);gi=r.choice(n,max(4,n//per),replace=False);_,j=cKDTree(P[gi]).query(P);w=np.linspace(0,1,X.shape[1])[None,:,None]**1.1*am;return X*(1-w)+X[gi[j]]*w
    sil=hmat('silver',(.11,.105,.10),(.66,.63,.58)) if not young else hmat('silver',(.010,.008,.007),(.050,.038,.030));bea=hmat('grey',(.13,.12,.11),(.70,.67,.61)) if not young else hmat('grey',(.010,.008,.007),(.045,.034,.027))
    fr=lambda x:z0+.122-.012*np.exp(-(x/.016)**2)-.034*ss(.046,.066,abs(x))
    def scalp(q):
        x,y,z=q.T;f=ss(fr(x)-.002,fr(x)+.018,z+.25*(y+.10)*(y>-.10));side=ss(-.052,-.040,y)*ss(z0+.016,z0+.034,z);ear=np.exp(-(((y+.018)/.022)**2+((z-(z0+.014))/.030)**2))*(abs(x)>.066);back=ss(.0,.02,y)*ss(z0-.060,z0-.030,z);return np.clip(np.maximum(np.maximum(f,side*(y>-.046)*.9),back)*(1-ss(.2,.5,ear)),0,1)
    K=Wd((0,.098,z0+.092)) if knot else Wd((0,.10,z0+.06))
    P,Nn=scat(150000,scalp);q=L(P);up=(q[:,2]>z0+.040+.35*np.clip(q[:,1],0,1)) if knot else q[:,2]>z0+.055
    # combed back to the knot, close to the head but never flat
    Pu,Nu=P[up],Nn[up];n=len(Pu);ST=11;X=np.zeros((n,ST,3));seed=r.random(n)
    for i in range(n):
        p=Pu[i].copy();nn=Nu[i];D=np.linalg.norm(K-p)*1.10;l=D/(ST-1);qx=L(p)[0]
        for s in range(ST):
            t=s/(ST-1);X[i,s]=p+nn*(.0006+(.004+.010*seed[i])*np.sin(np.pi*min(1,t*.72+.04)));d=(K-p);d=d/(np.linalg.norm(d)+1e-6)+Wv((.10*np.sin(i*7.7)+.14*np.sin(qx*190),0,.32*(1-t)));d=d-(d@nn)*nn;d/=np.linalg.norm(d)+1e-9;p=p+d*l;h=hb.find_nearest(Vector(p));p=np.array(h[0][:]);nn=np.array(h[1][:])
    put('hairU',clump(X,Pu,70,.5),.00017,sil)
    def fall(Pa,Na,Ls,ST,out,dirn,wave=.006,stiff=.0,sd=0,hug=.006):
        nonlocal under
        """leave the head, then drop: pushed out of the head and the cloth on the way"""
        n=len(Pa);X=np.zeros((n,ST,3))
        for i in range(n):
            p=Pa[i].copy();d=Na[i]*out+dirn(i);d/=np.linalg.norm(d);l=Ls[i]/(ST-1);ph=r.random()*.8+Pa[i][0]*60
            for s in range(ST):
                t=s/(ST-1);X[i,s]=p+A3(np.sin(ph+t*7),np.cos(ph+t*6),0)*wave*t;d=d+A3(0,0,-.55)*(1-stiff);d/=np.linalg.norm(d);p=p+d*l
                for tr,gap in((hb,.003),(under,hug)):
                    h=tr.find_nearest(Vector(p),.10)
                    if h[0] is not None:
                        c=np.array(h[0][:]);nn=np.array(h[1][:]);e=(p-c)@nn
                        if e<gap and np.linalg.norm(p-c)<.07:p=p+nn*(gap-e+.004*((i*37)%50)/50);d=d-min(0,d@nn)*nn
        return X
    lo=(~up)|(q[:,2]-.35*np.clip(q[:,1],0,1)<z0+.060)&(q[:,1]>-.01);Pl,Nl=P[lo],Nn[lo];k=r.random(len(Pl))<.85;Pl,Nl=Pl[k],Nl[k];ql=L(Pl);Ln=.33+.05*r.random(len(Pl))+.05*np.sin(ql[:,0]*95)-.05*ss(.02,.07,abs(ql[:,0]))
    X=fall(Pl,Nl,Ln,18,.25,lambda i:Wv((0,.55,-.6)),.007);
    for i in range(len(X)):
        for s in range(18):
            p=X[i,s];t=s/17
            if p[1]>J['Neck'][1]-.02 and p[2]<Zm(1.66):
                p[0]=J['Neck'][0]+(p[0]-J['Neck'][0])*(1-.42*ss(.25,1,t));h=under.ray_cast(Vector((p[0],p[1]+.6,p[2])),Vector((0,-1,0)),.9)
                if h[0]:p[1]=max(p[1],h[0][1]+.010+.012*((i*31)%40)/40)
    for s in range(16,-1,-1):X[:,s,1]=np.where(ql[:,1]>-.02,np.maximum(X[:,s,1],X[:,s+1,1]-.0115),X[:,s,1])
    X=gaussian_filter(X,(0,1.1,0),mode='nearest')
    put('hairL',clump(X,Pl,170,.80),.00018,sil)
    # two loose locks in front of the ears: he never notices them
    def lk(q):x,y,z=q.T;return ss(.050,.060,abs(x))*np.exp(-((y+.050)/.012)**2)*ss(z0+.045,z0+.060,z)*ss(z0+.100,z0+.088,z)
    Pf,Nf=scat(240000,lk);Pf,Nf=Pf[:1500],Nf[:1500];X=fall(Pf,Nf,.27+.05*r.random(len(Pf)),18,.75,lambda i:Wv((0,-.28,-.35)),.010,hug=.010);Y_=clump(X,Pf,190,.80);put('hairF',Y_,.00018,sil)
    if knot and not young:                                  # a gold ring on each loose lock
        for sg in(1,-1):
            q_=Y_[(L(Pf)[:,0]*sg>0)];a_,b_=np.median(q_[:,9],0),np.median(q_[:,11],0);lathe('lkg',a_,a_+(b_-a_)/np.linalg.norm(b_-a_)*.020,[(0,.0092),(.15,.0108),(.85,.0108),(1,.0092)],goldM,20)
    if knot:
        # the knot, and the needle he keeps in it
        ax=(K-Wd((0,.0,z0+.045)));ax/=np.linalg.norm(ax);u=np.cross(ax,[1.,0,0]);u/=np.linalg.norm(u);w_=np.cross(ax,u);cK=K+ax*.016;n=5200;X=np.zeros((n,16,3))
        AX=r.normal(size=(13,3));AY=r.normal(size=(13,3))
        for i in range(n):
            j_=r.integers(13);q0=AX[j_]+r.normal(0,.13,3);q0[1]*=.45;q0/=np.linalg.norm(q0);e_=np.cross(q0,AY[j_]);e_/=np.linalg.norm(e_);f2=np.cross(q0,e_);a0=r.random()*P2;R_=.033+.0035*r.random()
            for s in range(16):a=a0+s/15*1.9;g=e_*np.cos(a)+f2*np.sin(a);X[i,s]=cK+(u*g[0]*1.02+w_*g[2]*1.02+ax*g[1]*.80)*R_
        put('hairK',X,.00018,sil);bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.027,location=tuple(cK));bpy.context.object.data.materials.append(mat('kcore',(.42,.40,.37),.9));bpy.context.object.name='kcore';
        e1=cK+w_*.0+Wv((.100,0,.046));e0=cK-Wv((.085,0,.040));rod('ndl',e0,e1,.0026,goldM);ey=(e1-e0)/np.linalg.norm(e1-e0);f_=Wv((0,0,1.));f_=f_-(f_@ey)*ey;f_/=np.linalg.norm(f_);tube('ndlE',[e1+ey*(.013+.013*np.cos(a))+f_*.0048*np.sin(a) for a in np.linspace(0,P2,24)[:-1]],.0018,goldM,closed=True)
        th=[e1+ey*.016];[th.append(th[-1]+A3(.004*np.sin(s*.7),.004*np.cos(s*.5),-.011)) for s in range(15)];tube('ndlT',gaussian_filter(np.array(th),(1,0),mode='nearest'),.0011,thread)
    # the beard: long, soft, a bit uneven, because he cuts it himself
    mz=z0-.030
    def db(q):
        x,y,z=q.T;ax=abs(x);jaw=ss(mz+.002+.62*(ax-.028)*(ax>.028),mz-.012+.62*(ax-.028)*(ax>.028),z)*ss(-.028,-.038,y+.12*(ax-.06));lip=np.exp(-((x/.027)**4+((z-mz)/.0095)**4));mou=np.exp(-((z-(z0-.0165-.16*ax))/.0055)**2)*(ax<.036)*(y<-.09);neck=ss(z0-.092,z0-.078,z);sb=(ax>.055)*ss(-.055,-.046,y)*ss(-.022,-.034,y)*ss(z0+.05,z0+.02,z)*(z>mz);return np.clip(np.maximum(np.maximum(jaw*(1-lip)*.7,mou),sb*.7)*neck*(1-lip*.95),0,1)
    P,Nn=scat(150000,db);q=L(P);ax=abs(q[:,0]);mo=(q[:,2]>mz+.004)&(ax<.040);chin=np.exp(-(q[:,0]/.034)**2);Ls=np.where(mo,.036,.028+.070*chin*ss(mz+.01,mz-.02,q[:,2]))*(.82+.36*r.random(len(P)));Ls=np.where((q[:,2]>mz)&~mo,.018,Ls)*(.30 if young else 1)
    under=tree(*[o for o in O if o.type=='MESH' and o.name.split('.')[0] in('frt','gait')])
    X=fall(P,Nn,Ls,11,.45,lambda i:Wv((np.sign(q[i,0])*(1.0 if mo[i] else -.10*ss(.02,.06,ax[i])),-.34 if not mo[i] else -.18,-.35)),.004,hug=.008);put('beard',clump(X,P,55,.60),.00015,bea)
    if not young:                                           # and one round the end of his beard
        m_=(chin>.75)&~mo&(q[:,2]<mz);a_=np.median(X[m_][:,7],0);b_=np.median(X[m_][:,9],0);ax_=(b_-a_)/np.linalg.norm(b_-a_);lathe('brg',a_-ax_*.008,a_+ax_*.014,[(0,.0165),(.15,.0185),(.85,.0185),(1,.0160)],goldM,24)
    Pb,Nb=scat(160000,lambda q:np.exp(-((q[:,2]-(z0+.060-.9*np.clip(abs(q[:,0])-.030,0,1)**1.0*.5+.10*np.clip(.024-abs(q[:,0]),0,1)*-1))/.0036)**2)*ss(.010,.016,abs(q[:,0]))*ss(.056,.046,abs(q[:,0]))*(q[:,1]<-.06));qb=L(Pb);X=np.zeros((len(Pb),5,3))
    for i in range(len(Pb)):
        for s in range(5):t=s/4;X[i,s]=Pb[i]+Nb[i]*(.0005+.0035*t)+Wv((np.sign(qb[i,0])*.9,.12,.25-.5*t))*.012*t
    put('brow',X,.00013,bea)
def pic(name,f,col=None,rough=.7,bump=.5):
    """a picture sewn on. col None = its own colours"""
    m=mat(name,col or (1,1,1),rough,.25);N=m.node_tree;b=N.nodes['Principled BSDF'];t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load('/home/claude/w/'+f,check_existing=True)
    if col:t.image.colorspace_settings.name='Non-Color';N.links.new(t.outputs[0],b.inputs['Alpha'])
    else:N.links.new(t.outputs[0],b.inputs['Base Color']);N.links.new(t.outputs[1],b.inputs['Alpha'])
    return m
def lay(name,f,m,nu,nv,ku=1,kv=1,fu=False):
    """lay a picture on a surface: f(s,h), s along, h down"""
    vs=[f(i/(nu-1),k/(nv-1)) for i in range(nu) for k in range(nv)];uv=[((1-i/(nu-1) if fu else i/(nu-1))*ku,(1-k/(nv-1))*kv) for i in range(nu) for k in range(nv)];return mk(name,vs,[(i*nv+k,(i+1)*nv+k,(i+1)*nv+k+1,i*nv+k+1) for i in range(nu-1) for k in range(nv-1)],[m],uv)
# ---------------- the open coat
def overcoat(m,hem=.20,gap=.62,o=.016,lining=None,patch=True,burnt=False,hena=True):
    """one long open coat, shoulder to shin, hung over the robe and never belted"""
    U=Vert(tree(*[x for x in O if x.type=='MESH' and x.name.split('.')[0] in('top','inner','frt','tails','gait')]),J['Neck'][0]*.5,.005,Zm(.86),Zm(1.565),na=140,nt=70,sm=(4,1.4),mx=(9,3));low=Vert(tree(*[x for x in O if x.type=='MESH' and x.name.split('.')[0] in('tails','sho','leg')]),0,.0,.03,Zm(.95),na=140,nt=60,sm=(5,3),mx=(9,5))
    NU,NV=320,150;G=np.zeros((NU,NV,3));zt=Zm(1.548);zb=Zm(hem);fr=np.random.default_rng(3);F=[(c,fr.uniform(.14,.22),fr.uniform(.022,.040)) for c in np.linspace(.9,5.4,9)+fr.normal(0,.10,9)]
    TT=tree(*[x for x in O if x.type=='MESH' and x.name.split('.')[0]=='tails']);HL=np.zeros((120,60));hz=np.linspace(zb-.02,Zm(1.03),60)
    for i in range(120):
        d=Vector((np.sin(i/120*P2),-np.cos(i/120*P2),0))
        for k in range(60):h=TT.ray_cast(Vector((0,0,hz[k]))+d*.9,-d);HL[i,k]=.9-h[3] if h[0] else 0
    HL=gaussian_filter(maximum_filter(HL,size=(5,5),mode=('wrap','nearest')),(1.5,1.5),mode=('wrap','nearest'));hull=lambda a,z:map_coordinates(HL,[[a/P2*120%120],[np.clip((z-hz[0])/(hz[-1]-hz[0])*59,0,59)]],order=1,mode='nearest')[0]
    for i in range(NU):
        u=i/(NU-1);r_=0
        for k in range(NV):
            t=k/(NV-1);z=zt+(zb-zt)*t;g_=.30+(gap-.30)*ss(0,.34,t)+.10*ss(.45,1,t);a=g_+(P2-2*g_)*u
            if z>Zm(.95):p,d=U(a,z,o)
            else:p,d=low(a,z,o)
            r=np.linalg.norm(p[:2]-np.array([J['Neck'][0]*.5*(z>Zm(.95)),.005*(z>Zm(.95))]));s=ss(Zm(1.0),zb,z);r=r+(.030*s+sum(h*(np.exp(-((a-c)/w)**2)*1.5-.3) for c,w,h in F)*ss(Zm(1.15),zb,z)+.05*s**2*np.exp(-min(i,NU-1-i)/26))
            if z<Zm(1.03):r=max(r,hull(a%P2,z)+.014+.030*s*(.5+.5*np.sin(a*9+1)))
            if z<Zm(1.12):r=max(r,r_-.0004)
            r_=r;G[i,k]=[r*np.sin(a)+J['Neck'][0]*.5*ss(Zm(.95),Zm(1.1),z),-r*np.cos(a),z+.016*s*np.sin(a*2+.5)]
            if burnt:G[i,k,2]+=s**6*(.05*np.sin(a*9)+.035*np.sin(a*23+1)+.02*np.sin(a*51))
    G=gaussian_filter(G,(1.6,1.8,0),mode='nearest');q=mk('coat',G.reshape(-1,3),[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)],[m,lining or lin])
    if np.mean([np.dot(p.normal[:2],p.center[:2])>0 for p in q.data.polygons])<.5:q.data.flip_normals()
    apply(q,'SOLIDIFY',thickness=.006,offset=-1,material_offset=1,material_offset_rim=0);s=sheet(G,.0030)
    Lz=np.linalg.norm(np.diff(G[3],axis=0),axis=1).sum();Lh=np.linalg.norm(np.diff(G[:,int(NV*.93)],axis=0),axis=1).sum()
    for s0,sg in((.010,1),(.990,-1)):band('rnE',lambda u,w:s(s0+sg*(.004+.030*(w if sg>0 else 1-w)),.02+.94*u),Lz*.94,.052,silk,320)
    if not burnt:band('rnH',lambda u,w:s(.05+.90*u,.975-.055*w),Lh*.90,.075,silk,420)
    for E_ in(G[1,1:-1],G[-2,1:-1],G[1:-1,-2]):tube('ctE',E_,.0021,thread)
    if hena:s2=sheet(G,.0024);lay('hena',lambda u,h:s2(.045+.910*u,.435+.475*h),pic('henaS','v_hena.png'),420,110)
    for s0,sg in((.0,1),(1.,-1)):                           # the front edges turned back: the lining shows, and his writing runs down it
        s3=sheet(G,.0016);g=np.array([[s3(s0+sg*(.0005+.037*i/5),.02+.975*k/159) for k in range(160)] for i in range(6)]);q=mk('fac',g.reshape(-1,3),[(i*160+k,i*160+k+1,(i+1)*160+k+1,(i+1)*160+k) for i in range(5) for k in range(159)],[globals()['linD']]);tube('ctE',g[-1],.0016,thread)
    globals()['COATS']=s
    if patch:                                               # a life of small repairs, all in gold
        for (a0,t0,w,h) in((.845,.66,.050,.085),):
            g=np.array([[s(a0+w*(i/14-.5),t0+h*(k/14-.5)) for k in range(15)] for i in range(15)]);pm=mk('ptch',g.reshape(-1,3),[(i*15+k,i*15+k+1,(i+1)*15+k+1,(i+1)*15+k) for i in range(14) for k in range(14)],[cloth('ptM',MOSSV,av,amt=0)]);n=sheet(g,.0012)
            for e in range(4):
                for c in np.linspace(.06,.94,8):
                    A_={0:(c,.0),1:(c,1.),2:(0.,c),3:(1.,c)}[e];x,y=A_;sx,sy={0:(0,1),1:(0,1),2:(1,0),3:(1,0)}[e];P_=[s(a0+w*(x+sx*q-.5),t0+h*(y+sy*q-.5))+(s(a0,t0)-G[int(a0*(NU-1)),int(t0*(NV-1))])*.5*(1-abs(q)*6) for q in(-.07,0,.07)];tube('pst',P_,.0017,thread)
        for(a0,t0,L_,tilt) in((.10,.86,.05,-.2),):
            for c in np.linspace(0,1,10):x=a0+tilt*.05*c;y=t0+L_*c;tube('dst',[s(x+q*.010,y+.006*q)+(0) for q in(-1,0,1)],.0018,thread)
    return G
def vcrest(z=1.175,sz=.30,m=None):
    """an open hand with a line through the palm, on his back"""
    bt=tree(*[x for x in O if x.type=='MESH' and x.name.split('.')[0]=='coat']);m=goldband('vCrest',(.20,.118,.036));[setattr(n,'image',bpy.data.images.load('/home/claude/w/crest.png')) for n in m.node_tree.nodes if n.type=='TEX_IMAGE'];m.node_tree.nodes['Image Texture'].image.colorspace_settings.name='Non-Color';n=33;vs=[];uv=[]
    for i in range(n):
        for k in range(n):x=-(i/(n-1)-.5)*sz;zz=Zm(z)+(k/(n-1)-.5)*sz;h=bt.ray_cast(Vector((x,1,zz)),Vector((0,-1,0)));vs.append((x,(h[0][1] if h[0] else .2)+.0035,zz));uv.append((i/(n-1),k/(n-1)))
    mk('crst',vs,[(i*n+k,(i+1)*n+k,(i+1)*n+k+1,i*n+k+1) for i in range(n-1) for k in range(n-1)],[m],uv)
def mane(sd=1,n=34000):
    """what Hena sheds: a fall of soft mane, white going blue at the tips. On his left, where the Warden wears Skree on his right"""
    tr=tree(*[x for x in O if x.type=='MESH' and x.name.split('.')[0] in('coat','wslv','slv','top','frt','yoke')]);r=np.random.default_rng(8);Nk=J['Neck'];ng=150;ST=20
    m=bpy.data.materials.new('mane');m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];h=N.nodes.new('ShaderNodeHairInfo');c=N.nodes.new('ShaderNodeValToRGB');e=c.color_ramp.elements;e[0].position=.0;e[0].color=(.60,.60,.58,1);e[1].position=1.;e[1].color=(.050,.110,.190,1);x_=e.new(.45);x_.color=(.50,.53,.55,1);x_=e.new(.78);x_.color=(.15,.245,.345,1);N.links.new(h.outputs['Intercept'],c.inputs[0]);N.links.new(c.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.5;b.inputs['Specular IOR Level'].default_value=.3
    guides=[]
    for i in range(ng):
        lay=(i+.5)/ng;b_=r.uniform(-1,1);p=A3(Nk[0]+sd*(.052+.150*r.random()**.9),Nk[1]+.004+b_*.080,Zm(1.66));h=tr.ray_cast(Vector(p),Vector((0,0,-1)))
        if not h[0]:continue
        p=np.array(h[0][:]);nn=np.array(h[1][:]);d=A3(sd*(.45+.4*r.random()),b_*1.15,.10)+r.normal(0,.13,3);d/=np.linalg.norm(d);Lg=r.uniform(.26,.40)*(1.10-.22*abs(b_));l=Lg/ST;off=.008+.034*r.random();pts=[];ph=r.random()*6;side=np.cross(d,nn);side/=np.linalg.norm(side);p=p+nn*.004
        for s in range(ST):
            t=s/(ST-1);pts.append(p.copy());d=d+A3(0,0,-.30);d/=np.linalg.norm(d);p=p+d*l+side*np.sin(ph+t*6.5)*.0030;q=tr.find_nearest(Vector(p),.3);o_=off*ss(0,.25,t)+.003
            if q[0] is not None:
                c_=np.array(q[0][:]);m_=np.array(q[1][:]);e_=(p-c_)@m_
                if e_<o_:p=p+m_*(o_-e_);d=d-min(0,d@m_)*m_
        guides.append((gaussian_filter(np.array(pts),(1.3,0),mode='nearest'),nn,side))
    per=n//len(guides);X=np.zeros((per*len(guides),ST,3));k=0;t=np.linspace(0,1,ST);prof=(.0035+.0135*np.sin(np.pi*np.clip(t*.80+.06,0,1))**.8*(1-t**3))[:,None]
    for G_,nn,side in guides:
        for _ in range(per):a=r.random()*P2;q=np.sqrt(r.random());fr_=r.normal(0,.0016,3);X[k]=G_+(side*np.cos(a)*q+nn*np.sin(a)*q*.55)*prof+fr_*t[:,None]**2*1.5+G_[-1:]*0;X[k,:,:]=X[k,:,:];X[k]=X[k][0]+(X[k]-X[k][0])*r.uniform(.86,1.05);k+=1
    h=bpy.data.hair_curves.new('mane');h.add_curves([ST]*len(X));h.points.foreach_set('position',X.astype('f4').ravel());q=(.00021*np.linspace(1,.3,ST))[None].repeat(len(X),0);a=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT');a.data.foreach_set('value',q.astype('f4').ravel());o=bpy.data.objects.new('mane',h);S.collection.objects.link(o);h.materials.append(m);print('PLUMES',len(guides))
    # held by a gold ring that closes: his side of the island's sign
    p,nn=front(sd*.098,1.440,);c=p+nn*.012;x=np.cross([0,0,1.],nn);x/=np.linalg.norm(x);y=np.cross(nn,x);tube('mnR',[c+(x*np.cos(a)+y*np.sin(a))*.021 for a in np.linspace(0,P2,30)[:-1]],.0040,goldM,closed=True);rod('mnP',c-x*.030-y*.012,c+x*.030+y*.012,.0024,goldM)
def neckin(*names):
    """the top of the cloth leans in to the neck instead of standing like a shelf"""
    _FC.clear();c=J['Neck'];hl=Vert(tree(pc['head'],pc['top'],*[x for x in O if x.type=='MESH' and x.name.split('.')[0]=='gait']),c[0],c[1],Zm(1.47),Zm(1.60),start=.13,sm=(4,2),mx=3)
    for o in list(O):
        if o.name.split('.')[0] not in names:continue
        if o.type=='CURVE':P=np.array([p.co[:3] for p in o.data.splines[0].points])
        else:P=V(o)
        d=P[:,:2]-c[:2];r=np.linalg.norm(d,axis=1);a=np.arctan2(d[:,0],-d[:,1]);k=ss(Zm(1.490),Zm(1.553),P[:,2]);lim=.088 if o.name.startswith('coat') or o.name.startswith('ctE') else .098
        tgt=np.minimum(r,lim+.030*np.abs(np.sin(a)));r2=r*(1-k)+tgt*k;P[:,:2]=c[:2]+d*(r2/np.maximum(r,1e-6))[:,None];P[:,2]+=.016*k*(.35+.65*ss(-.6,.6,-np.cos(a)))
        if o.type=='CURVE':
            for p,q in zip(o.data.splines[0].points,P):p.co=(*map(float,q),1)
        else:setV(o,P)
_FC={}
def front(x,z,names=None):
    """the same as the kit's, but it remembers the cloth between calls"""
    L=[o for o in O if o.type=='MESH' and o.name.split('.')[0] in('top','inner','tails','belt','frt','gait','coat','yoke','shawl')];k=tuple((o.name,len(o.data.vertices)) for o in L)
    if _FC.get('k')!=k:_FC['k']=k;_FC['t']=tree(*L)
    h=_FC['t'].ray_cast(Vector((x,-1,Zm(z))),Vector((0,1,0)));n=np.array(h[1][:]);n=n*np.sign(-n[1]);return np.array(h[0][:]),n
def songs(n=4):
    """songs kept in glass, across his right breast, where a soldier would keep bullets"""
    for i in range(n):
        x=-.172+.026*i;p,nn=front(x,1.262);a=A3(.05,0,1.);tbox('sgL',p+nn*.002-A3(0,0,.026),p+nn*.002+A3(0,0,.012),.021,.021,.005,.005,cloth('sgl',MOSSV,av,amt=0),up=nn,bev=.0015);c=p+nn*.011;g=bpy.data.materials.get('songG') or mat('songG',(.10,.19,.27),.12,.8)
        lathe('sgG',c-A3(0,0,.036),c+A3(0,0,.030),[(0,.004),(.08,.0078),(.92,.0078),(1,.005)],g if i!=1 else blueL,16);lathe('sgC',c+A3(0,0,.028),c+A3(0,0,.047),[(0,.0092),(.7,.0092),(1,.005)],goldM,16);lathe('sgC',c-A3(0,0,.040),c-A3(0,0,.030),[(0,.005),(1,.0092)],goldM,16)
def cord(z=1.066,knotx=.045):
    """a gold cord over the sash, tied like someone in a hurry, and two tassels"""
    for ph in(0,np.pi):tube('crd',[bp(a,.0165+.0030*np.cos(a*46+ph),z+.0034*np.sin(a*46+ph)) for a in np.linspace(0,P2,560)[:-1]],.0036,goldC,closed=True)
    p,n=front(knotx,z);c=p+n*.010
    for q in range(3):tube('crk',[c+A3(.014*np.cos(a+q),-.004*np.sin(a*2),.011*np.sin(a*1.0+q*1.7)) for a in np.linspace(0,P2,30)[:-1]],.0036,goldC,closed=True)
    for dx,L in((-.012,.155),(.016,.205)):
        P=[];
        for t in np.linspace(0,1,24):x=knotx+dx*ss(0,.4,t)+.004*np.sin(t*6);q,m_=front(x,z-.008-L*t);P.append(q+m_*.010)
        P=gaussian_filter(np.array(P),(1.5,0),mode='nearest');tube('crt',P,.0034,goldC);e=P[-1];lathe('tsH',e+A3(0,0,.012),e-A3(0,0,.014),[(0,.004),(.4,.0095),(1,.0085)],goldM,16)
        r=np.random.default_rng(3)
        for i in range(70):a=r.uniform(0,P2);k=np.sqrt(r.random());d=A3(np.cos(a),np.sin(a),0);tube('tsl',[e-A3(0,0,.012)+d*.007*k,e-A3(0,0,.045)+d*.011*k,e-A3(0,0,.078+.008*r.random())+d*.0125*k],.00095,goldC)
def comb():
    """a bone comb, in the sash. It isn't for him"""
    p,n=front(.088,1.088);u=A3(.94,0,.34);w=A3(-.34,0,.94);c=p+n*.015;tbox('cmB',c-u*.036+w*.014,c+u*.036+w*.014,.008,.008,.016,.016,bone,up=w,bev=.003);tube('cmG',[c-u*.030+w*.020-n*-.0035,c+u*.030+w*.020+n*.0035],.0014,goldM)
    for k in range(17):b=c+u*(-.033+.066*k/16)+w*.008;tube('cmT',[b,b-w*.034],.0011,bone)
def chainfront():
    for sag,dz in((.018,0),(.036,-.004)):
        A,n1=front(-.075,1.395+dz);B,n2=front(.088,1.400+dz);A=A+n1*.006;B=B+n2*.006;N_=34
        for i in range(N_):
            t=i/(N_-1);x=A[0]*(1-t)+B[0]*t;z=(A[2]*(1-t)+B[2]*t-sag*4*t*(1-t));h=[o for o in O if o.type=='MESH' and o.name.split('.')[0] in('top','frt','coat','gait','yoke')];
            if i==0:tr=tree(*h)
            q=tr.ray_cast(Vector((x,-1,z)),Vector((0,1,0)));y=q[0][1]-.0045;p=A3(x,y,z);d=A3(B[0]-A[0],0,B[2]-A[2]-sag*4*(1-2*t));d/=np.linalg.norm(d);s_=np.cross(d,[0,1.,0]) if i%2 else A3(0,1,0);tube('ch',[p+d*np.cos(a)*.0052+s_*np.sin(a)*.0032 for a in np.linspace(0,P2,11)[:-1]],.0011,goldM,closed=True)
        for q in(A,B):bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.0085,location=tuple(q));bpy.context.object.data.materials.append(goldM)
def thimble():
    """a thimble he never takes off, and a plain ring"""
    a,b=J['L Finger21'],J['L Finger22'];d=(b-a)/np.linalg.norm(b-a);lathe('thm',b+d*.004,b+d*.027,[(0,.0100),(.1,.0104),(.75,.0092),(1,.0050)],goldM,18);a,b=J['L Finger3'],J['L Finger31'];c=a+(b-a)*.55;d=(b-a)/np.linalg.norm(b-a);lathe('rng',c,c+d*.006,[(0,.0104),(.5,.0112),(1,.0104)],goldM,20)
def scaled(G,k=(34,5)):
    """Hena's scales in thin gold line over the shoulders"""
    s=sheet(G,.0020);lay('scl',lambda u,h:s(.01+.98*u,.06+.66*h),pic('sclM','v_scale.png',(.30,.20,.075)),300,50,k[0]/4,k[1]/4)
def water(G):
    s=sheet(G,.0018);lay('wtr',lambda u,h:s(.01+.98*u,.34+.50*h),pic('wtrM','v_water.png',(.115,.165,.225)),360,60,2,1)
def armpose(anim,frac,bones=('UpperArm','Forearm','Hand','Finger'),sd='R',out=0):
    """one arm from another moment, the rest of him as he was"""
    def h(rig):
        keep={b.name:b.matrix_basis.copy() for b in rig.pose.bones};a=load(AD+anim+'.max.fbx');ar=[o for o in a if o.type=='ARMATURE'][0];fr=ar.animation_data.action.frame_range;retarget(rig,ar,int(fr[0]+(fr[1]-fr[0])*frac));new={b.name:b.matrix_basis.copy() for b in rig.pose.bones}
        for b in rig.pose.bones:b.matrix_basis=new[b.name] if b.name.startswith('Bip01 %s '%sd) and any(k in b.name for k in bones) else keep[b.name]
        bpy.context.view_layer.update()
        if out:                                             # swing the whole arm out from the shoulder
            b=rig.pose.bones['Bip01 %s UpperArm'%sd];W=rig.matrix_world;M=W@b.matrix;c=M.translation.copy();b.matrix=W.inverted()@(Matrix.Translation(c)@Matrix.Rotation(np.radians(out),4,'Z')@Matrix.Translation(-c)@M);bpy.context.view_layer.update()
        for o in a:bpy.data.objects.remove(o)
    return h
# ---------------- what he carries
def fork(s='R',top=2.34,lit=True,mended=True,flag=True):
    """his staff: a tuning fork as tall as a door. It broke once. The break is mended in gold. The light between the tines is a note being held"""
    sd=1 if s=='L' else -1;p=np.mean([J[s+' '+k] for k in('Finger1','Finger2','Finger3','Finger12','Finger22','Finger32','Finger02')],0)*.62+np.mean([J[s+' '+k] for k in('Finger11','Finger21','Finger31')],0)*.38;B=A3(p[0]+sd*.030,p[1]-.015,.01);ax=(p-B)/np.linalg.norm(p-B);zT=1.80;print('GRIP',p.round(3),{k:J[s+' '+k].round(3).tolist() for k in('Hand','Finger0','Finger02','Finger2','Finger21','Finger22')});L=(zT-.01)/ax[2];at=lambda t:B+ax*t;u=A3(1,0,0);u=u-(u@ax)*ax;u/=np.linalg.norm(u);v=np.cross(ax,u)
    r=np.random.default_rng(4);n=40;lathe('stS',at(.02),at(L),[(t,.0145+.0016*np.sin(t*31)+.0011*np.sin(t*67+1)+.0025*ss(.9,1,t)) for t in np.linspace(0,1,n)],wood);lathe('stB',at(0),at(.085),[(0,.006),(.3,.0155),(1,.0175)],goldM)
    for t,h in((L-.10,.10),(1.50,.022),(.62,.022)):lathe('stR',at(t),at(t+h),[(0,.0175),(.12,.0215),(.88,.0215),(1,.0175)],goldM)
    for q,ph in((-.05,0),(.045,2.1)) if mended else ():                        # the break
        c=1.44+q;tube('stM',[at(c+.030*np.sin(a*1.5+ph))+(u*np.cos(a)+v*np.sin(a))*.0158 for a in np.linspace(0,P2,40)],.0026,goldM)
    if mended:tube('stM',[at(1.39+.10*t)+(u*np.cos(t*1.2+4.2)+v*np.sin(t*1.2+4.2))*.0158 for t in np.linspace(0,1,20)],.0024,goldM)
    for q in range(2):tube('stI',[at(.66+.50*t)+(u*np.cos(t*22+q*np.pi)+v*np.sin(t*22+q*np.pi))*.0158 for t in np.linspace(0,1,220)],.0015,goldM)
    if flag:                                                # two long strips of somebody's old coat, tied under the fork
        for q,(c_,L_,w_) in enumerate(((cloth('fl1',(.040,.060,.090),av,amt=0),.62,.050),(cloth('fl2',MOSSV,av,amt=0),.46,.040))):
            P=[at(L-.13)+A3(-.018-.150*t**.75-.05*q*t,.035*np.sin(t*5+q*2)*t,-L_*t**1.25+.02*np.sin(t*7+q)) for t in np.linspace(0,1,40)];T_=np.gradient(np.array(P),axis=0);T_/=np.linalg.norm(T_,axis=1)[:,None];Nf=[np.cross(t_,[.15+.5*np.sin(i/39*6+q),-1.,.1])*0+np.cross(np.cross(t_,[0,-1.,0]),t_)*-1+A3(.35*np.sin(i/39*6+q),0,0) for i,t_ in enumerate(T_)];ribbon('flg',P,Nf,w_,.0022,c_);e=P[-1];lathe('flT',P[-2],e+(e-P[-2])*.6,[(0,.006),(1,.009)],goldM,12)
        for k in range(5):lathe('flR',at(L-.150+.010*k),at(L-.143+.010*k),[(0,.0185),(.5,.0200),(1,.0185)],thread,18)
    w=.060;zb=L;H=top-zT;stl=mat('fork',(.36,.37,.37),.32,.5,0,(1,)*4,.22,50,.2,None,.85);P=[at(zb+w*1.15+H*t-w*.2)+u*w for t in np.linspace(1,0,14)]+[at(zb+w*.95-w*np.sin(a))+u*w*np.cos(a) for a in np.linspace(0,np.pi,24)[1:-1]]+[at(zb+w*1.15+H*t-w*.2)-u*w for t in np.linspace(0,1,14)];P=np.array(P);ribbon('frk',P,[v]*len(P),.024,.020,stl)
    for s_ in(-1,1):lathe('frkT',at(zb+w*.95+H-.01)+u*w*s_,at(zb+w*.95+H+.035)+u*w*s_,[(0,.0125),(.5,.0125),(1,.003)],goldM,16)
    for s_ in(-1,1):band('rnS',lambda a,h:at(zb+.11+(H-.12)*a)+u*(s_*w+(h-.5)*.019)-v*-.0125*np.sign((v@A3(0,-1,0))),H-.12,.019,silk,60)
    if lit:lathe('cb',at(zb+.10),at(zb+H-.01),[(0,.0008),(.12,.0042),(.5,.0060),(.88,.0042),(1,.0008)],blueL,14);[tube('cbW',[at(zb+.12+(H-.14)*t)+u*.020*np.sin(t*np.pi)*np.sin(t*26+f) for t in np.linspace(0,1,90)],.0013,blueL) for f in(0,np.pi)]
def key42():
    """one key at his throat, and forty-two beads at his hip. He says they help him remember things"""
    c=[];k0=front(.012,1.300)
    for t in np.linspace(0,1,26):x=-.060+.072*t;z=1.475-(1.475-1.325)*t**.9;p,n=front(x,z);c.append(p+n*.0035)
    d=[]
    for t in np.linspace(0,1,26):x=.084-.072*t;z=1.475-(1.475-1.325)*t**.9;p,n=front(x,z);d.append(p+n*.0035)
    for q in(c,d):tube('kcd',gaussian_filter(np.array(q),(1.5,0),mode='nearest'),.0017,cloth('cord',(.03,.045,.075),av,amt=0))
    p,n=k0;p=p+n*.006;x=A3(1,0,0);dn=A3(0,0,-1.);ce=p+A3(0,0,.014);tube('kyR',[ce+x*np.cos(a)*.0125+dn*np.sin(a)*.0145 for a in np.linspace(0,P2,24)[:-1]],.0030,goldM,closed=True);tube('kyS',[ce+dn*.014,ce+dn*.072],.0034,goldM);[tube('kyT',[ce+dn*z,ce+dn*z+x*w],.0030,goldM) for z,w in((.070,.016),(.060,.011),(.050,.015))]
def beads(x0=-.118,x1=-.030,drop=.25,z=.985,n=42):
    t=np.linspace(-1,1,400);X=(x0+x1)/2+(x1-x0)/2*np.sign(t)*abs(t)**.55;Z=z-drop*(1-abs(t)**2.2);s=np.append(0,np.cumsum(np.hypot(np.diff(X),np.diff(Z))));q=np.linspace(.008,s[-1]-.008,n);pts=[]
    for i,c in enumerate(q):
        p,nn=front(np.interp(c,s,X),np.interp(c,s,Z));p=p+nn*.008;pts.append(p);R_=.0072 if i!=20 else .0060;bpy.ops.mesh.primitive_uv_sphere_add(segments=14,ring_count=8,radius=R_,location=tuple(p));o=bpy.context.object;o.name='bead';o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons));o.data.materials.append(bone if i!=20 else mat('glaze',(.03,.14,.30),.3,.6))
    tube('bcd',pts,.0014,thread)
def mendcup(s='R'):
    g=mat('clayC',(.155,.160,.165),.55,.4,0,(1,)*4,.25,60,.2);cup(s,g,.040,.070,(.10,.11,.12));p,d=handpt(s);sd=1 if s=='L' else -1;c=p+A3(-sd*.028,-.045,.020);R_=lambda z:np.interp(z,[-.035,-.0294,0,.035],[.0248,.0288,.038,.040])+.0008
    for a0,f in((-.5,1),(.55,-1),(-1.6,1)):tube('cpG',[c+A3(np.sin(a0+f*.35*np.sin(t*5)+.5*t)*R_(z),-np.cos(a0+f*.35*np.sin(t*5)+.5*t)*R_(z),z) for t,z in zip(np.linspace(0,1,24),np.linspace(.035,-.033,24))],.0016,goldM)
def shawl(m,sd=1,w=.165,word=None):
    """the blanket he is still sewing, over one shoulder so he doesn't lose it"""
    tr=tree(*[x for x in O if x.type=='MESH' and x.name.split('.')[0] in('top','slv','frt','tails','edg','sash','gait')]);NU,NV=30,120;G=np.zeros((NU,NV,3));C=Zm(1.34)
    for i in range(NU):
        x=sd*(.050+w*i/(NU-1))
        for k in range(NV):
            f=k/(NV-1)*2-1;a=f*np.pi/2*1.0
            if abs(f)<.5:b=f/.5*np.pi/2;dd=A3(0,np.sin(b),np.cos(b));h=tr.ray_cast(Vector(A3(x,0,C)+dd*.6),Vector(-dd));R_=.6-h[3] if h[0] else .06;G[i,k]=A3(x,0,C)+dd*(R_+.010)
            else:z=C-(abs(f)-.5)/.5*(.42 if f<0 else .34);sg=np.sign(f);h=tr.ray_cast(Vector((x,sg*.6,z)),Vector((0,-sg,0)));y=sg*(.6-h[3]) if h[0] else sg*.09;G[i,k]=A3(x,y+sg*.010,z)
    Y=G[:,:,1].copy()
    for k in range(NV//4,-1,-1):Y[:,k]=np.minimum(Y[:,k],Y[:,k+1]+.0015)
    for k in range(3*NV//4,NV):Y[:,k]=np.maximum(Y[:,k],Y[:,k-1]-.0015)
    G[:,:,1]=Y;G=gaussian_filter(G,(2.2,2.5,0),mode='nearest');q=mk('shawl',G.reshape(-1,3),[(i*NV+k,i*NV+k+1,(i+1)*NV+k+1,(i+1)*NV+k) for i in range(NU-1) for k in range(NV-1)],[m]);norm(q)
    apply(q,'SOLIDIFY',thickness=.011,offset=0);s=sheet(G,.0075);tube('shE',np.concatenate([G[0],G[1:,-1],G[-1,::-1],G[::-1,0]]),.0028,thread)
    for k in(.035,.075,.935,.965):tube('shS',[s(i/40,k) for i in range(41)],.0030,cloth('shl',DEEP,av,amt=0))
    # the running stitch stops half way. The needle hangs there
    for i in range(7):tube('shN',[s(.12+.085*i+q*.045,.125) for q in(0,.5,1)],.0019,goldM)
    p=s(.12+.085*6.6,.125);th=[p]+[p+A3(.004*np.sin(k*.6),-.006-.0008*k,-.010*k) for k in range(1,14)];tube('shT',th,.0011,thread);e=np.array(th[-1]);rod('shD',e,e+A3(.004,0,-.046),.0015,polish)
def rings(C,m):
    """what he knows, said out loud: lines of Vantic going round him"""
    m.node_tree.nodes['Image Texture'].image=bpy.data.images.load('/home/claude/w/band3.png');m.node_tree.nodes['Image Texture'].image.colorspace_settings.name='Non-Color'
    for z,R_,tl,ph,w,tr_ in((2.04,.34,.10,.6,.15,5.9),(1.13,.66,-.16,1.,.17,5.6),(.56,.80,.12,2.4,.19,5.8)):
        f=lambda s,h:(lambda a:A3(R_*np.sin(a),-R_*np.cos(a),z+(h-.5)*w+tl*np.sin(a+ph)*R_/.6))(ph+s*tr_);band('cellBlue_r',f,R_*tr_,w,m,300,4)
def vsleeves(m,burnt):
    """wide sleeves, seam at the back. At the Edge his right one is burnt to the elbow"""
    for sd,s_ in((1,'L'),(-1,'R')):
        A=AR[sd];nu,nv=90,40;g=np.zeros((nu,nv,3));bt=burnt and s_=='R';t1=1.20 if bt else 1.80
        for i in range(nu):
            for k in range(nv):t=k/(nv-1);a=i/(nu-1)*P2+np.pi;q=.02+(t1-.02)*t;p,d=A(a,min(q,1.98),.006+.016*t*2.4+.006*np.sin(a*5+2)*t);g[i,k]=p+A3(0,.02*t,-.045*t*t)*(t1/1.8)**2
        if bt:g[:,-9:]+=(A(0,1.19)[0]-A(0,1.05)[0])[None,None]*(np.linspace(0,1,9)**2)[None,:,None]*(.9*np.sin(np.arange(nu)*.9)+.7*np.sin(np.arange(nu)*2.3+1)+.4*np.sin(np.arange(nu)*.31))[:,None,None]*.6
        w_=g[:-1].copy();w_=np.stack([gaussian_filter(w_[...,c],(1.2,2.6) if not bt else (.5,.8),mode=('wrap','nearest')) for c in range(3)],-1);g=np.concatenate([w_,w_[:1]]);q=mk('wslv',g[:-1].reshape(-1,3),[(i*nv+k,i*nv+k+1,((i+1)%(nu-1))*nv+k+1,((i+1)%(nu-1))*nv+k) for i in range(nu-1) for k in range(nv-1)],[m,lin]);norm(q);apply(q,'SOLIDIFY',thickness=.005,offset=1,material_offset=1,material_offset_rim=0)
        ch=mat('char',(.012,.010,.010),.95,.1);tube('wsE',g[:-1,-1],.0042 if bt else .0026,ch if bt else thread,closed=True)
        if bt:tube('wsE2',g[:-1,-3],.0030,ch,closed=True)
        else:
            C_=g[:-1].mean(0);f=lambda u,v:(lambda p,c:p+(p-c)/np.linalg.norm(p-c)*.0085)(np.array([np.interp(.95-.10*v,np.linspace(0,1,nv),np.array([np.interp(u*(nu-1),range(nu),g[:,k,c]) for k in range(nv)])) for c in range(3)]),C_[int(.9*(nv-1))]);band('rnW',f,np.linalg.norm(np.diff(g[:,-4],axis=0),axis=1).sum(),.050,silk,90)
# ================================================================= 
def voice():
    global kX,lin,goldC,linD,ARMHOOK
    vkit();ARMHOOK=None;_FC.clear();goldC=mat('vCord',(.44,.285,.095),.65,.3,.3);linD=mat('linD',(.050,.090,.135),.8,.2,.2)
    if FIT=='lining':                                         # the inside of the coat, laid open: forty-two names, and the needle still in the last one
        globals()['av']='m003';N_=121;cl=cloth('linX',(.020,.037,.058),'m003',amt=0);f=lambda u,h:A3((u-.5)*.50,-.012*np.sin(u*9+h*3)-.010*np.sin(h*11+u*5)-.016*np.exp(-((u-.72-.1*h)/.05)**2),1.20-(h-.5)*.60);lay('lnC',f,cl,N_,N_);lay('lnN',lambda u,h:f(.03+.94*u,.03+.94*h)+A3(0,-.0022,0),pic('lnM','v_names.png',(.72,.50,.19)),N_,N_)
        for u in(.006,.994):tube('lnE',[f(u,h)-A3(0,.002,0) for h in np.linspace(0,1,80)],.0022,thread)
        e=f(.74,.945)-A3(0,.006,0);d=A3(.050,-.004,.020);rod('lnD',e+A3(.03,0,.006),e+A3(.03,0,.006)+d,.0012,polish);P=[e+A3(.03,0,.006)+d];[P.append(P[-1]+A3(.006+.002*np.sin(k),-.0002,.010*np.cos(k*.55))) for k in range(13)];tube('lnT',gaussian_filter(np.array(P),(1,0),mode='nearest'),.0012,goldM);return
    if FIT=='casual':
        body('m02','m_drink_idle',.35,cols=dict(top=LINEN,slv=LINEN,leg=(.105,.090,.070),sho=DEEP),h=1.0);o=pc['sho'];apply(o,'SMOOTH',factor=.5,iterations=14);o.data.materials.append(cloth('sock2',(.20,.085,.045),av,amt=0));[setattr(p,'material_index',1 if p.center.x>0 else 0) for p in o.data.polygons];sm=cloth('ssh',MOSSV,av,amt=0);ln=cloth('tunV',LINEN,av,amt=0);dp=cloth('dpV',DEEP,av,amt=0)
        gaiter(dp,1.43,1.53);crossfront(ln,1,silk,dp);tails_(ln,.56,.34,silk,.55,dp);belt(rope,1.034,.012,None);sash(sm,1.056,4,.026);[cuffword(ln,silk,s,1.10,1.36) for s in(1,-1)]
        shawl(cloth('blk',(.115,.150,.185),av,amt=0),1);mendcup('R');key42();cord(1.062,.030);comb();thimble();hairset(True);return
    edge=FIT=='edge';formal=FIT=='formal';war=FIT=='war'
    if not edge:ARMHOOK=armpose('m_drink_idle',.35,out=-44)
    dp_=dict(top=DEEP,slv=DEEP,leg=DEEP if not war else (.050,.045,.038),sho=UMBER)
    body('m02','m_idle_neutral_04' if not edge else os.environ.get('AN','m_idle_touch_face_02'),.4 if not edge else float(os.environ.get('FR','.5')),cols=dp_,h=1.02);dp=cloth('dpV',DEEP,av,amt=0);ln=cloth('cotV',LINEN,av,amt=0);li=mat('linV',(.085,.140,.200),.6,.3,.3);lin=li;sm=cloth('ssh',MOSSV,av,amt=0);under=cloth('undV',(.46,.41,.32),av,amt=0)
    if war:                                                   # the last years of the war: soaked field clothes, and one iron bracer that isn't his
        boots(cloth('bt',UMBER,av,amt=0));fd=cloth('fld',(.155,.140,.115),av,amt=0);gaiter(dp,1.43,1.53);crossfront(fd,1,silk,dp);tails_(fd,.60,.30,silk,.6,dp);belt(lea,1.034,.030,None);sash(dp,1.062,3,.026);[shins(cloth('lwr',ASH,av,amt=0),s,1.24,1.84,7) for s in(1,-1)];[wraps(cloth('aw',ASH,av,amt=0),s,1.15,1.85) for s in(1,-1)];vambrace(1,iron);lin=CRIMR=mat('crR',(.16,.010,.018),.6);baldric(lea,1,.034,.012);songs(3);pouch(1.2);cape(fd,1.15,P2-1.15,.66,dp,o=.016,name='yoke',z0=1.525,flare=.6,trim=True,ragged=.008);scarf(dp,2,.016,1.530,.098);fork('R',mended=False,flag=False);hairset(True,young=True);return
    gaiter(under,1.43,1.525);crossfront(dp,1,silk,under);wG=skirt(dp,.045,.10,.80,rune=.060,wind=.25,lap=.40);water(wG);belt(rope,1.034,.012,None)
    sash(sm if not formal else linD,1.066,5,.028)
    if formal:                                                # before the other Voices: everything closed, nothing mended, nothing to ask about
        wh=cloth('whV',(.50,.465,.40),av,amt=0);overcoat(wh,.06,gap=.40,patch=False);vsleeves(wh,False);yk=cape(wh,.22,P2-.22,1.12,li,o=.040,rune=.060,name='yoke',z0=1.553,flare=.40,sweep=.05);scaled(yk,(40,9));neckin('coat','yoke','ctE','ckE','rnE','scl','fac');vcrest(.995,.25);cord(1.066,.0);chainfront();p,n=front(.006,1.330);c=p+n*.012;lathe('mdl',c-n*.003,c+n*.003,[(0,.034),(.5,.036),(1,.034)],goldM,40);m_=goldband('mdC',(.03,.045,.07));m_.node_tree.nodes['Image Texture'].image=bpy.data.images.load('/home/claude/w/crest.png',check_existing=True);x=np.cross([0,0,1.],n);x/=np.linalg.norm(x);y=np.cross(n,x);lay('mdP',lambda a,b:c+n*.0038+x*(a-.5)*.062-y*(b-.5)*.062,m_,2,2)
        fork('R',flag=False);hairset(True);return
    overcoat(ln,.20 if not edge else .30,burnt=edge);vsleeves(ln,edge)
    yk=cape(ln,.40,P2-.40,1.345,li,o=.040,rune=.040,name='yoke',z0=1.553,flare=.35,sweep=.05);scaled(yk);neckin('coat','yoke','ctE','ckE','rnE','scl','fac')
    vcrest();key42();beads();cord();comb();songs();thimble()
    if not edge:
        # a tear in his right sleeve, from the last night of the war, closed in gold
        A=AR[-1];T_=[A(.25+.10*np.sin(t*23),.34+.95*t,.050)[0] for t in np.linspace(0,1,40)];w_=tree(*[o for o in O if o.type=='MESH' and o.name.split('.')[0]=='wslv']);sn=lambda p:(lambda h:np.array(h[0][:])+np.array(h[1][:])*.002*np.sign(np.array(h[1][:])@(p-np.array(h[0][:]))))(w_.find_nearest(Vector(p)));tube('tear',[sn(p) for p in T_],.0034,goldM)
        for t in np.linspace(.05,.95,13):c=A(.25+.10*np.sin(t*23),.34+.95*t,.050)[0];d_=A(.25+.10*np.sin(t*23)+.22,.36+.95*t,.050)[0]-c;tube('tst',[sn(c-d_*.8),sn(c),sn(c+d_*.8)],.0019,thread)
        chainfront();mane();fork('R')
        if os.environ.get('NOSTAFF'):[bpy.data.objects.remove(o) for o in list(O) if o.name[:2] in('st','fr','cb','fl') and not o.name.startswith('frt')]
    hairset(not edge)
    if edge:rings(0,goldband('cellBlueB',(.05,.22,.5),(.08,.45,1.)))
