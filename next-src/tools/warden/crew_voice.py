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
    relink();TEX['sm005_head_color.tga']='/home/claude/w/v_head.png';TEX['sm005_head_normal.tga']='/home/claude/w/v_headn.png';TEX['m003_body_color.tga']='/home/claude/w/v_body.png'
    thread=mat('vGold',(.46,.30,.10),.6,.3,.2);goldM=mat('vGoldM',(.62,.43,.19),.38,.5,0,(1,)*4,.2,60,.2,None,.75);silk=goldband();blueL=mat('cellBlue',(.05,.22,.5),.4,emit=(.08,.45,1.));blueL.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=2.4
# ---------------- hair and beard: real strands, grown from the head, falling over whatever is under them
def hmat(name,c,c2):
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];i=N.nodes.new('ShaderNodeHairInfo');r=N.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(*c,1);r.color_ramp.elements[1].color=(*c2,1);N.links.new(i.outputs['Random'],r.inputs[0]);N.links.new(r.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.5;b.inputs['Specular IOR Level'].default_value=.35;return m
def hairset(knot=True,tail=.34):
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
    sil=hmat('silver',(.11,.105,.10),(.66,.63,.58));bea=hmat('grey',(.13,.12,.11),(.70,.67,.61))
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
    Pf,Nf=scat(240000,lk);Pf,Nf=Pf[:1500],Nf[:1500];X=fall(Pf,Nf,.27+.05*r.random(len(Pf)),18,.75,lambda i:Wv((0,-.28,-.35)),.010,hug=.010);put('hairF',clump(X,Pf,190,.80),.00018,sil)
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
    P,Nn=scat(150000,db);q=L(P);ax=abs(q[:,0]);mo=(q[:,2]>mz+.004)&(ax<.040);chin=np.exp(-(q[:,0]/.034)**2);Ls=np.where(mo,.036,.028+.070*chin*ss(mz+.01,mz-.02,q[:,2]))*(.82+.36*r.random(len(P)));Ls=np.where((q[:,2]>mz)&~mo,.018,Ls)
    under=tree(*[o for o in O if o.type=='MESH' and o.name.split('.')[0] in('frt','gait')])
    X=fall(P,Nn,Ls,11,.45,lambda i:Wv((np.sign(q[i,0])*(1.0 if mo[i] else -.10*ss(.02,.06,ax[i])),-.34 if not mo[i] else -.18,-.35)),.004,hug=.008);put('beard',clump(X,P,55,.60),.00015,bea)
    for o in(hd,):                                     # brows gone grey too
        pass
    Pb,Nb=scat(160000,lambda q:np.exp(-((q[:,2]-(z0+.060-.9*np.clip(abs(q[:,0])-.030,0,1)**1.0*.5+.10*np.clip(.024-abs(q[:,0]),0,1)*-1))/.0036)**2)*ss(.010,.016,abs(q[:,0]))*ss(.056,.046,abs(q[:,0]))*(q[:,1]<-.06));qb=L(Pb);X=np.zeros((len(Pb),5,3))
    for i in range(len(Pb)):
        for s in range(5):t=s/4;X[i,s]=Pb[i]+Nb[i]*(.0005+.0035*t)+Wv((np.sign(qb[i,0])*.9,.12,.25-.5*t))*.012*t
    put('brow',X,.00013,bea)
# ---------------- the open coat
def overcoat(m,hem=.20,gap=.62,o=.016,lining=None,patch=True,burnt=False):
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
    if patch:                                               # a life of small repairs, all in gold
        for (a0,t0,w,h) in((.155,.74,.050,.085),):
            g=np.array([[s(a0+w*(i/14-.5),t0+h*(k/14-.5)) for k in range(15)] for i in range(15)]);pm=mk('ptch',g.reshape(-1,3),[(i*15+k,i*15+k+1,(i+1)*15+k+1,(i+1)*15+k) for i in range(14) for k in range(14)],[cloth('ptM',MOSSV,av,amt=0)]);n=sheet(g,.0012)
            for e in range(4):
                for c in np.linspace(.06,.94,8):
                    A_={0:(c,.0),1:(c,1.),2:(0.,c),3:(1.,c)}[e];x,y=A_;sx,sy={0:(0,1),1:(0,1),2:(1,0),3:(1,0)}[e];P_=[s(a0+w*(x+sx*q-.5),t0+h*(y+sy*q-.5))+(s(a0,t0)-G[int(a0*(NU-1)),int(t0*(NV-1))])*.5*(1-abs(q)*6) for q in(-.07,0,.07)];tube('pst',P_,.0017,thread)
        for(a0,t0,L_,tilt) in((.79,.70,.11,.25),(.90,.84,.07,-.2)):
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
    c=J['Neck'];hl=Vert(tree(pc['head'],pc['top'],*[x for x in O if x.type=='MESH' and x.name.split('.')[0]=='gait']),c[0],c[1],Zm(1.47),Zm(1.60),start=.13,sm=(4,2),mx=3)
    for o in list(O):
        if o.name.split('.')[0] not in names:continue
        if o.type=='CURVE':P=np.array([p.co[:3] for p in o.data.splines[0].points])
        else:P=V(o)
        d=P[:,:2]-c[:2];r=np.linalg.norm(d,axis=1);a=np.arctan2(d[:,0],-d[:,1]);k=ss(Zm(1.490),Zm(1.553),P[:,2]);lim=.088 if o.name.startswith('coat') or o.name.startswith('ctE') else .098
        tgt=np.minimum(r,lim+.030*np.abs(np.sin(a)));r2=r*(1-k)+tgt*k;P[:,:2]=c[:2]+d*(r2/np.maximum(r,1e-6))[:,None];P[:,2]+=.016*k*(.35+.65*ss(-.6,.6,-np.cos(a)))
        if o.type=='CURVE':
            for p,q in zip(o.data.splines[0].points,P):p.co=(*map(float,q),1)
        else:setV(o,P)
# ---------------- what he carries
def fork(s='R',top=2.34,lit=True):
    """his staff: a tuning fork as tall as a door. It broke once. The break is mended in gold. The light between the tines is a note being held"""
    p,d=handpt(s);sd=1 if s=='L' else -1;p=p+A3(0,-.030,-.004);B=A3(p[0]+sd*.015,p[1]-.02,.01);ax=(p-B)/np.linalg.norm(p-B);zT=1.80;L=(zT-.01)/ax[2];at=lambda t:B+ax*t;u=A3(1,0,0);u=u-(u@ax)*ax;u/=np.linalg.norm(u);v=np.cross(ax,u)
    r=np.random.default_rng(4);n=40;lathe('stS',at(.02),at(L),[(t,.0145+.0016*np.sin(t*31)+.0011*np.sin(t*67+1)+.0025*ss(.9,1,t)) for t in np.linspace(0,1,n)],wood);lathe('stB',at(0),at(.085),[(0,.006),(.3,.0155),(1,.0175)],goldM)
    for t,h in((L-.10,.10),(1.50,.022),(.62,.022)):lathe('stR',at(t),at(t+h),[(0,.0175),(.12,.0215),(.88,.0215),(1,.0175)],goldM)
    for q,ph in((-.05,0),(.045,2.1)):                        # the break
        c=1.44+q;tube('stM',[at(c+.030*np.sin(a*1.5+ph))+(u*np.cos(a)+v*np.sin(a))*.0158 for a in np.linspace(0,P2,40)],.0026,goldM)
    tube('stM',[at(1.39+.10*t)+(u*np.cos(t*1.2+4.2)+v*np.sin(t*1.2+4.2))*.0158 for t in np.linspace(0,1,20)],.0024,goldM)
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
def beads(x0=-.120,x1=-.020,drop=.27,z=1.030,n=42):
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
    global kX
    vkit();skinm=None
    if FIT=='casual':
        body('m02','m_drink_idle',.35,cols=dict(top=LINEN,slv=LINEN,leg=(.105,.090,.070),sho=DEEP),h=1.0);o=pc['sho'];apply(o,'SMOOTH',factor=.5,iterations=14);o.data.materials.append(cloth('sock2',(.20,.085,.045),av,amt=0));[setattr(p,'material_index',1 if p.center.x>0 else 0) for p in o.data.polygons];sm=cloth('ssh',MOSSV,av,amt=0);ln=cloth('tunV',LINEN,av,amt=0);dp=cloth('dpV',DEEP,av,amt=0)
        gaiter(dp,1.43,1.53);crossfront(ln,1,silk,dp);tails_(ln,.56,.34,silk,.55,dp);belt(rope,1.034,.012,None);sash(sm,1.056,4,.026);[cuffword(ln,silk,s,1.10,1.36) for s in(1,-1)]
        shawl(cloth('blk',(.115,.150,.185),av,amt=0),1);mendcup('R');key42();hairset(True);return
    edge=FIT=='edge'
    body('m02','m_idle_neutral_04' if not edge else os.environ.get('AN','m_idle_touch_face_02'),.4 if not edge else float(os.environ.get('FR','.5')),cols=dict(top=DEEP,slv=DEEP,leg=DEEP,sho=UMBER),h=1.02);dp=cloth('dpV',DEEP,av,amt=0);ln=cloth('cotV',LINEN,av,amt=0);li=mat('linV',(.16,.24,.33),.6,.3,.3);lin=li;globals()['lin']=li;sm=cloth('ssh',MOSSV,av,amt=0);under=cloth('undV',(.46,.41,.32),av,amt=0)
    gaiter(under,1.43,1.525);crossfront(dp,1,silk,under);skirt(dp,.045,.10,.80,rune=.060,wind=.25,lap=.40);belt(rope,1.034,.012,None);sash(sm,1.066,5,.028);overcoat(ln,.20 if not edge else .30,burnt=edge)
    vsleeves(ln,edge)
    yk=cape(ln,.40,P2-.40,1.345,li,o=.040,rune=.040,name='yoke',z0=1.553,flare=.35,sweep=.05);neckin('coat','yoke','ctE','ckE','rnE')
    vcrest();key42();beads()
    if not edge:mane();fork('R')
    hairset(not edge)
    if edge:rings(0,goldband('cellBlueB',(.05,.22,.5),(.08,.45,1.)))
