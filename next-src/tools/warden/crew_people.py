ASH=(.105,.100,.095);BONE=(.36,.31,.24);CLAY=(.150,.085,.055);INK=(.030,.038,.062);SLATE=(.055,.064,.080);MOSS=(.050,.058,.038);UMBER=(.050,.034,.025);BLK=(.0120,.0115,.0125)
def boots(m=None):
    """trousers drawn into a leather shaft"""
    o=pc['leg'];v=V(o);sd=np.sign(v[:,0]);k=ss(.40,.33,v[:,2]);z=v[:,2]
    for s,n in((1,'L'),(-1,'R')):
        q=sd==s;K,A_=J[n+' Calf'],J[n+' Foot'];t=np.clip((z[q]-A_[2])/(K[2]-A_[2]),0,1)[:,None];c=A_[:2]*(1-t)+K[:2]*t+A3(0,.012);d=v[q][:,:2]-c;r=np.linalg.norm(d,axis=1)+1e-6;lim=.056+.014*ss(.16,.34,z[q]);kk=k[q];w=v[q];w[:,:2]=c+d*(1-kk+kk*np.minimum(1,lim/r))[:,None];v[q]=w
    setV(o,v);o.data.materials.append(m or lea)
    for p in o.data.polygons:p.material_index=len(o.data.materials)-1 if p.center.z<.385 else 0
    survey();[ribbon('btop',[LG[s](a,LGt(s,.392),.004)[0] for a in np.linspace(0,P2,40)],[LG[s](a,LGt(s,.392))[1] for a in np.linspace(0,P2,40)],.030,.003,m or lea) for s in(1,-1)]
def LGt(s,z):K,A_=[J[('L ' if s>0 else 'R ')+k][2] for k in('Calf','Foot')];return 1+(K-Zm(z))/(K-A_)
blkcl=lambda:mat('gaitM',(.016,.0155,.018),.95,.1,.1,(1,)*4,.3,120,.4)
def coatmat():return cloth('wool',WOOL,av,.92,.55,.16)
def nogap(m):
    pass
# ================================================================= HALLA: spear, on his left
def halla():
    if FIT=='duty':
        body('f07','f_idle_neutral_04',.4,kx=1.09,ky=1.10,cols=dict(top=WOOL,slv=WOOL,leg=BLK,sho=(.0125,.0115,.012),inner=BLK,skin=BLK),glove=(.0125,.0115,.012),h=1.03);gaiter(blkcl(),1.40)
        W=coatmat();skirt(W,.60,.62,1.0,rune=.060,edge=True);belt();cuirass(iron,low=3);collar(W,.058,.30);pauldron(1,3);pauldron(-1,1,big=.86,rune=False)
        for s in(1,-1):vambrace(s,rune=s>0);greave(s)
        plate('ts',H_,.62,.36,1.010,.84,.050,iron,bot=-.02,dome=.008);plate('ts',H_,-.62,.36,1.010,.84,.050,iron,bot=-.02,dome=.008);baldric(lea,-1,.034,.016)
        p,n=front(-.085,1.40);onefeather(p+n*.012,A3(-.25,0,-1),n,.19);c=bp(1.9,.040,.955);lathe('tin',c-A3(0,0,.048),c+A3(0,0,.048),[(0,.040),(.03,.043),(.80,.043),(.82,.045),(.97,.045),(1,.040)],polish);tube('tinH',[c+A3(.045*np.cos(a),0,.045+.040*np.sin(a)) for a in np.linspace(0,np.pi,14)],.0022,rimI);pouch(-1.6);spear('R',2.24)
    if FIT=='formal':
        body('f07','f_idle_neutral_02',.3,kx=1.07,ky=1.08,cols=dict(top=WOOL,slv=WOOL,leg=BLK,sho=(.0125,.0115,.012),inner=BLK,skin=BLK),glove=(.0125,.0115,.012),h=1.03);gaiter(blkcl(),1.40)
        W=coatmat();skirt(W,.23,.18,1.15,rune=.080,edge=True,wind=.6);plate('frt',T_,0,1.05,1.46,1.03,.010,W,.005,rim=False,dome=.004,nu=61,nv=31);belt();sash(lin,1.056,3,.024);collar(W,.070,.20);buttons(.055,1.43,1.10,6);buttons(-.055,1.43,1.10,6)
        cape(W,.62,2.75,lambda u:.70,lin,rune=.060,z0=1.50);pauldron(1,2,polish)
        for s in(1,-1):cuff(W,s,1.50,1.88)
        p,n=front(-.095,1.40);onefeather(p+n*.008,A3(-.2,0,-1),n,.18);spear('R',2.24,pen=True)
    if FIT=='casual':
        body('f14','f_drink_idle',.35,kx=1.06,ky=1.06,cols=dict(top=(.215,.165,.115),slv=(.215,.165,.115),leg=(.050,.046,.044),sho=UMBER,inner=ASH),h=1.03);w=words('dark');c1=cloth('longL',(.205,.155,.108),av,amt=0);cr=cloth('ssh',CRIM,av,amt=0)
        gaiter(cloth('gt',(.13,.012,.018),av,amt=0),1.42,1.53);crossfront(c1,1,w,cloth('tr',(.27,.21,.15),av,amt=0));tails_(c1,.52,.42,w,.55,cr);[shins(cloth('lwr',ASH,av,amt=0),s) for s in(1,-1)]
        for s in(1,-1):cuffword(cloth('roll',(.26,.20,.145),av,amt=0),w,s,1.22,1.50)
        belt(lea,1.034,.012,None);sash(cr,1.060,4,.026);p,n=front(-.10,1.05);ringclasp(p+n*.010,n,.030);cell(bp(.75,.022,1.01),A3(0,0,1),dr(.75))
        cup('R',bone,.042,.074);p,d=handpt('R');c=p+A3(.028,-.045,.020);tube('cupR',[c+A3(np.cos(a)*.0405,np.sin(a)*.0405,-.006) for a in np.linspace(0,P2,40)[:-1]],.0022,mid,closed=True)
# ================================================================= MIRO: the book, on his right
def miro():
    global kX
    if FIT=='duty':
        body('fire','m_idle_neutral_02',.4,cols=dict(top=WOOL,slv=WOOL,col=WOOL,inner=lin,leg=BLK,sho=(.0125,.0115,.012)),glove=(.0125,.0115,.012));boots()
        W=coatmat();skirt(W,.52,.55,1.,rune=.060,edge=True);belt();cuirass(iron,low=0,ridge=.004);collar(W,.062,.26);pauldron(-1,2,big=.92)
        for s in(1,-1):vambrace(s,rune=s<0)
        greave(1);greave(-1);baldric(lea,1,.034,.016);headlocal(glasses);c=bp(-1.05,.075,.90);book(c,A3(np.cos(-1.05),np.sin(-1.05),0),(0,0,1));chainl(bp(-.55,.010),c+A3(.03,-.03,.075),.02);pouch(1.0);pouch(1.45)
        rifle(A3(-.30,.235,.62),A3(.30,.265,1.92),(-1,0,.4));p,n=front(.085,1.40);onefeather(p+n*.012,A3(.2,0,-1),n,.19)
    if FIT=='formal':
        body('fire','m_idle_neutral_05',.3,cols=dict(top=WOOL,slv=WOOL,col=WOOL,inner=lin,leg=BLK,sho=(.0125,.0115,.012)),glove=(.40,.36,.30));boots()
        W=coatmat();skirt(W,.20,.16,1.15,rune=.080,edge=True,wind=.6);belt();sash(lin,1.056,3,.024);collar(W,.072,.20);placket();buttons(.050,1.42,1.10,7)
        cape(W,P2-2.75,P2-.62,lambda u:.70,lin,rune=.060,z0=1.50);pauldron(-1,1,polish,big=.9)
        for s in(1,-1):cuff(W,s,1.50,1.88)
        headlocal(lambda:glasses(polish));p,n=front(.10,1.40);onefeather(p+n*.008,A3(.18,0,-1),n,.18);c=bp(1.02,.090,.90);book(c,A3(np.cos(1.02),np.sin(1.02),0),(0,0,1));chainl(bp(.55,.010),c+A3(-.03,-.03,.075),.02,polish)
    if FIT=='casual':
        body('m02','m_newspaper_arm_idle',.4,cols=dict(top=SLATE,slv=SLATE,leg=(.050,.046,.043),sho=UMBER));boots(cloth('bt',UMBER,'m003',amt=0));headlocal(glasses,lambda:tube('pcl',[J['Head']+A3(.080,-.050,.066),J['Head']+A3(.088,.062,.080)],.0040,straw));w=words('pale');c1=cloth('tun',(.050,.060,.080),'m003',amt=0);as_=cloth('ash',ASH,'m003',amt=0)
        gaiter(as_,1.44,1.555);crossfront(c1,-1,w,cloth('tr',INK,'m003',amt=0));tails_(c1,.66,.30,w,.55,as_);belt(lea,1.034,.012,None);sash(as_,1.056,4,.024);[cuffword(c1,w,s) for s in(1,-1)];[shins(as_,s,1.36,1.84,5) for s in(1,-1)];p,n=front(.09,1.045);ringclasp(p+n*.010,n,.024)
        c=J['R Hand']*.35+J['R Finger2']*.65+A3(.050,-.070,.105);m=mat('cover',(.060,.014,.016),.6);up=A3(.10,.34,.93);up/=np.linalg.norm(up);sd_=A3(1,-.25,0);sd_=sd_-(sd_@up)*up;sd_/=np.linalg.norm(sd_);nn=np.cross(up,sd_)
        for s in(-1,1):
            x=sd_*s+nn*.32;x/=np.linalg.norm(x);n_=np.cross(x,up);n_=n_*np.sign(n_@A3(0,.7,.7));tbox('opC',c,c+x*.125,.180,.180,.006,.006,m,up=n_,bev=.002);tbox('opP',c+n_*.010,c+x*.118+n_*.007,.166,.166,.014,.009,bone,up=n_,bev=.003)
        cell(c+up*.100,x,A3(0,-.5,.8),.046,.009)
# ================================================================= THE EN DASU: not on any list
def endasu(which):
    q=cloth('qCloth',(.020,.021,.027),av,.92,.4,.12);wr=mat('qWrap',(.050,.048,.050),.95,.1,.1,(1,)*4,.35,50,.5);sh=mat('qShell',(.032,.034,.042),.62,.35,0,(1,)*4,.4,40,.4,None,.35);return q,wr,sh
def vest(sh):
    q_=dict(m=sh,rim=False)
    for sd in(-1,1):
        plate('vs1',T_,sd*.56,.52,1.430,1.300,.015,top=-.02,dome=.006,taper=.18,**q_);plate('vs2',T_,sd*.56,.50,1.310,1.200,.012,dome=.005,taper=.10,**q_);plate('vs3',T_,sd*.54,.46,1.210,1.105,.009,dome=.004,**q_);plate('vb1',T_,np.pi+sd*.56,.52,1.435,1.290,.013,dome=.006,**q_);plate('vb2',T_,np.pi+sd*.55,.50,1.300,1.170,.010,dome=.005,**q_)
def tabard(m,z,w=.46,rune=True):
    for a in(0,np.pi):
        p=plate('tab',H_,a,w,1.030,z,.014,m,.006,bot=-.02,dome=.004,rim=False,flare=.030,scal=.004,nu=49,nv=25)
        if rune:on_plate('rnT',p,-.80,.80,.78,.92,silk)
def tall():
    if FIT=='casual':                                       # he sweeps the square. The broom is as long as the blade
        body('gar','m_idle_neutral_07',.4,cols=dict(top=UMBER,slv=UMBER,inner=ASH,leg=(.060,.056,.050),sho=(.030,.022,.018)),glove=(.060,.048,.036),h=1.05,kx=1.02);g=cloth('scf',(.10,.092,.082),'m106',amt=0);w=words('pale');c1=cloth('coatc',(.056,.040,.031),'m106',amt=0)
        crossfront(c1,1,w,g);tails_(c1,.60,.34,w,.6,g);belt(rope,1.034,.012,None);sash(g,1.052,3,.022);[cuffword(c1,w,s) for s in(1,-1)];[shins(g,s,1.22,1.78,6) for s in(1,-1)];p,n=front(-.10,1.04);ringclasp(p+n*.010,n,.024,iron);scarf(g,3,.018,1.590,.098);hat(dz=.150,tilt=.24,rib=thread)
        p,d=handpt('R');p=p+A3(0,-.028,0);B=A3(p[0]-.05,p[1]-.10,.20);ax=(p-B)/np.linalg.norm(p-B);T=B+ax*1.62;lathe('brS',B,T,[(0,.014),(.5,.0155),(1,.013)],wood);lathe('brH',B-ax*.03,B+ax*.10,[(0,.045),(.5,.032),(1,.017)],rope)
        r=np.random.default_rng(4)
        for i in range(150):a=r.uniform(0,P2);q=r.uniform(.2,1);e=B-ax*.20+A3(np.cos(a)*.115*q,np.sin(a)*.060*q,r.uniform(-.0,.02));e[2]=max(e[2],.004);tube('brT',[B+A3(np.cos(a)*.03*q,np.sin(a)*.025*q,0),(B+e)/2+A3(np.cos(a),np.sin(a),0)*.018*q,e],.0019,straw)
        return
    body('fire','m_idle_breathe_01' if FIT=='duty' else 'm_idle_breathe_02',.35,cols=dict(top=(.020,.021,.027),slv=(.020,.021,.027),col=(.02,.021,.027),leg=(.014,.0145,.018),sho=BLK),glove=BLK,h=1.06,kx=.99);q,wr,sh=endasu('tall');blackhead(q);boots()
    if FIT=='duty':
        vest(sh);belt(lea,1.022,.032,None,.012);sash(wr,1.066);tabard(q,.62);[wraps(wr,s) for s in(1,-1)];[plate('ag',AR[s],np.pi/2-.2,1.15,1.18,1.84,.009,sh,dome=.006,ridge=.006,bot=.05,rim=False) for s in(1,-1)];[legwraps(wr,s) for s in(1,-1)];[plate('sg',LG[s],.05,1.15,1.10,1.70,.010,sh,dome=.006,ridge=.008,bot=.06,rim=False) for s in(1,-1)]
        cape(q,.95,P2-.95,.24,None,rune=None,ragged=.012,flare=.7,trim=False);scarf(q,4,.019,1.548,.112);headlocal(lambda:(mask('tall',.55),hood(q)));blade(A3(-.30,.235,1.90),A3(.26,.262,.42),sh,.040,.30,.03,gm=wr,up=(0,1,0))
    else:                                                   # state dinners. Two more statues along the wall
        skirt(q,.035,.06,.85,rune=.090,edge=True,wind=.15,lining=q,lap=.42);sleeves(q);belt(lea,1.04,.030,None);cape(q,0,P2*.999,1.20,None,rune=.055,z0=1.535,trim=False,flare=.5);scarf(q,3,.018,1.545,.108);headlocal(lambda:(mask('tall',.12),hood(q)))
def small():
    if FIT=='casual':                                       # she does the washing. The mask is under it
        body('f04','f_hold_bag_idle_01',.3,cols=dict(top=(.16,.13,.10),leg=(.075,.078,.082),sho=UMBER));kr=cloth('ker',(.10,.092,.082),'f004',amt=0);w=words('dark');c1=cloth('tun',(.17,.135,.098),'f004',amt=0);c2=cloth('ssh',(.055,.070,.085),'f004',amt=0);gaiter(kr,1.40,1.53)
        crossfront(c1,1,w,c2);tails_(c1,.70,.50,w,.45,c2);belt(rope,1.034,.012,None);sash(c2,1.054,4,.022);[cuffword(c1,w,s,1.10,1.36) for s in(1,-1)];[shins(kr,s,1.52,1.84,3) for s in(1,-1)];p,n=front(.09,1.045);ringclasp(p+n*.010,n,.022,iron);cell(bp(-.8,.020,1.01),A3(0,0,1),dr(-.8));scarf(kr,3,.016,1.555,.092);hat(r=.25,dz=.128,tilt=.27,rib=thread)
        q_=plate('tab',H_,0,.50,1.030,.64,.060,cloth('apr',BONE,'f004',amt=0),.006,bot=-.02,dome=.004,rim=False,flare=.030,scal=.004,nu=49,nv=25);on_plate('rnT',q_,-.84,.84,.80,.93,w);c=A3(.30,-.10,.86) if False else handpt('L')[0]+A3(.02,-.02,-.16)
        n=26
        lathe('bas',c-A3(0,0,.10),c+A3(0,0,.085),[(0,.115),(.1,.125),(.6,.150),(1,.160),(1,.150),(.9,.145)],straw,40);[tube('basR',[c+A3(0,0,z)+A3(np.cos(a),np.sin(a),0)*(np.interp(z,[-.1,.085],[.120,.162])+.003*np.sin(a*24+k*np.pi)) for a in np.linspace(0,P2,120)[:-1]],.0042,straw,closed=True) for k,z in enumerate(np.linspace(-.09,.085,11))];tube('basH',[c+A3(.155*np.cos(a),0,.085+.13*np.sin(a)) for a in np.linspace(0,np.pi,24)],.007,straw)
        r=np.random.default_rng(3)
        for i,cl in enumerate((BONE,ASH,(.18,.03,.03),BONE,INK)):bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=1,location=tuple(c+A3(*(r.uniform(-.055,.055,2)),.090+.008*i)));o=bpy.context.object;o.scale=(.080,.070,.040);bpy.ops.object.transform_apply(scale=True);v=V(o);ct=v.mean(0);d=v-ct;v=ct+d*(1+.16*np.sin(d[:,0:1]*70+i)*np.sin(d[:,1:2]*60+i*2));setV(o,v);o.data.materials.append(cloth('ws%d'%i,cl,'f004',amt=0));o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
        return
    body('f07','f_idle_breathe_01' if FIT=='duty' else 'f_idle_breathe_02',.35,cols=dict(top=(.020,.021,.027),slv=(.020,.021,.027),leg=(.014,.0145,.018),sho=BLK,inner=BLK,skin=BLK),glove=BLK,h=.97);q,wr,sh=endasu('small');blackhead(q)
    if FIT=='duty':
        vest(sh);belt(lea,1.022,.030,None,.012);sash(wr,1.060);tabard(q,.74,.40);[wraps(wr,s) for s in(1,-1)];[legwraps(wr,s) for s in(1,-1)];[plate('sg',LG[s],.05,1.0,1.12,1.66,.008,sh,dome=.005,ridge=.008,bot=.06,rim=False) for s in(1,-1)];cape(q,1.6,P2-1.6,.98,None,ragged=.010,flare=.6,trim=False);scarf(q,4,.018,1.535,.106);headlocal(lambda:(mask('small',.55),hood(q)))
        for s in(1,-1):blade(A3(s*.245,.150,1.00),A3(s*.085,.205,.60),sh,.030,.15,.012,name='bs%d'%s,gm=wr)
        for s,n_ in((1,'L'),(-1,'R')):                       # the climbing gloves: four hooks on the back of each hand
            ks=[J[n_+' Finger%d'%k] for k in(1,2,3,4)];kt=[J[n_+' Finger%d1'%k] for k in(1,2,3,4)];f_=np.mean(kt,0)-np.mean(ks,0);f_/=np.linalg.norm(f_);w_=ks[0]-ks[3];o_=np.cross(f_,w_);o_/=np.linalg.norm(o_);o_=o_*(np.sign(o_[0]*s) or 1);m0=np.mean(ks,0);tbox('clP',m0-f_*.050+o_*.017,m0+o_*.019,.060,.070,.007,.007,sh,up=o_,bev=.002)
            for k,t in zip(ks,kt):b=k+o_*.020-f_*.012;e=(t-k)/np.linalg.norm(t-k);tube('clw',[b,b+e*.030+o_*.010,b+e*.062+o_*.010,b+e*.088-o_*.004],.0032,polish)
    else:
        skirt(q,.035,.06,.80,rune=.085,edge=True,wind=.15,lining=q,lap=.42);sleeves(q);belt(lea,1.04,.028,None);cape(q,0,P2*.999,1.22,None,rune=.050,z0=1.535,trim=False,flare=.5);scarf(q,3,.017,1.535,.104);headlocal(lambda:(mask('small',.12),hood(q)))
# ================================================================= CAPTAIN: Zeku. Old blood, very clean boots. Three locks
def zeku():
    if FIT!='casual':
        body('fire','m_idle_neutral_03' if FIT=='duty' else 'm_idle_neutral_09',.4,cols=dict(top=WOOL,slv=WOOL,col=WOOL,inner=lin,leg=BLK,sho=(.0125,.0115,.012)),glove=(.40,.36,.30));boots();W=coatmat()
    if FIT=='duty':
        skirt(W,.36,.42,1.05,rune=.075,edge=True);belt();sash(lin,1.056,3,.022);cuirass(polish,low=2,ridge=.012);collar(W,.070,.24);pauldron(1,2,polish);pauldron(-1,2,polish)
        for s in(1,-1):cuff(W,s,1.46,1.88);
        for z in(1.37,1.27,1.16):lockat(-.003,z,1,.027)
        blade(bp(1.25,.050,1.10)+A3(0,-.16,.03),bp(1.7,.060,.60)+A3(.04,.24,0),polish,.030,.20,.045,gm=thread)
    if FIT=='formal':
        skirt(W,.20,.16,1.2,rune=.095,edge=True,wind=.8);belt(lea,buckle=polish);sash(lin,1.060,4,.026);collar(W,.082,.18);placket();buttons(.055,1.42,1.10,7);buttons(-.055,1.42,1.10,7);baldric(lin,1,.060,.012);cape(W,1.02,P2-1.02,.22,lin,rune=.095,z0=1.52);pauldron(1,3,polish);pauldron(-1,3,polish)
        for s in(1,-1):cuff(W,s,1.42,1.88)
        for z in(1.395,1.33,1.265):lockat(-.085,z,1,.021)
    if FIT=='casual':                                       # a silk robe before noon, and somebody else's wine
        body('bm6','m_drink_idle',.35,cols=dict(top=BONE,slv=(.105,.0075,.013),col=BONE,leg=BLK,sho=(.03,.012,.012)));r=mat('robe',(.105,.0075,.013),.78,.25,.25,(1,.5,.5,1),.30,26,.15);skirt(r,.20,.62,1.1,wind=.5,rune=.070,edge=True,lining=mat('robeL',BLK,.5));sleeves(r,.012,.02,1.72);belt(r,1.034,.036,None);sash(r,1.05,2,.030)
        boots(lea);sk_=cloth('slk',(.40,.35,.27),av,.6,0,.3);crossfront(sk_,1,words('red'),cloth('slt',(.022,.018,.020),av,amt=0),o=.006);RV=Vert(tree(pc['top'],pc['slv']),J['Neck'][0]*.5,.005,Zm(.90),Zm(1.56),sm=(2.2,1),mx=(5,3));RB=lambda a,z,o=0:RV(a,Zm(z),o);[plate('frt',RB,sd*(.50+1.32),1.32,1.548,1.02,.022,r,.006,rim=False,dome=0,nu=61,nv=31) for sd in(1,-1)];lp_=mat('lapM',BLK,.6);[ribbon('lap',[RB(sd*(.50+.04*t),1.535-.50*t,.030)[0] for t in np.linspace(0,1,30)],[RB(sd*.5,1.535-.50*t)[1] for t in np.linspace(0,1,30)],.046,.005,lp_) for sd in(1,-1)];p,n=front(-.10,1.05);ringclasp(p+n*.012,n,.030);chainl(bp(-.35,.012),bp(.45,.012),.05,polish,.0055);cell(bp(.55,.024,1.00),A3(0,0,1),dr(.55),.060,.012);cup('R',polish,.030,.070,(.10,.006,.012))
# ================================================================= SERGEANT: Dovi. The jacket is new. One lock
def dovi():
    if FIT!='casual':
        body('fire','m_idle_neutral_08' if FIT=='duty' else 'm_idle_neutral_04',.4,cols=dict(top=WOOL,slv=WOOL,col=WOOL,inner=lin,leg=BLK,sho=(.0125,.0115,.012)),glove=(.0125,.0115,.012));boots();W=coatmat()
    if FIT=='duty':
        skirt(W,.66,.45,.9,rune=.055);belt();cuirass(iron,low=1);collar(W,.056,.28);pauldron(-1,1,rune=False,big=.92);pauldron(1,1,rune=False,big=.92);[greave(s) for s in(1,-1)];[vambrace(s) for s in(1,-1)];lockat(-.003,1.34,1,.028);pouch(.8);pouch(-.8);pouch(-1.25);auto('R')
    if FIT=='formal':
        skirt(W,.34,.22,1.0,rune=.060,wind=.5);belt();collar(W,.062,.22);placket();buttons(.050,1.42,1.10,6);cape(W,1.7,P2-1.7,.92,lin,z0=1.50);[cuff(W,s,1.60,1.88) for s in(1,-1)];lockat(-.090,1.375,1,.023);baldric(lin,1,.034,.010)
    if FIT=='casual':                                       # home for dinner: the coat his foster mother mended
        body('m12','m_idle_neutral_07',.5,cols=dict(top=(.155,.085,.052),slv=(.155,.085,.052),inner=BONE,leg=(.055,.050,.046),sho=UMBER));boots(cloth('bt',UMBER,'m007',amt=0));w=words('pale');c1=cloth('jk',(.155,.085,.052),'m007',amt=0);c2=cloth('ink',INK,'m007',amt=0)
        gaiter(cloth('gt',BONE,'m007',amt=0),1.42,1.535);crossfront(c1,1,w,c2);tails_(c1,.72,.42,w,.55,c2);belt(lea,1.034,.012,None);sash(c2,1.058,4,.026);[cuffword(c1,w,s) for s in(1,-1)];[shins(cloth('lwr',ASH,'m007',amt=0),s,1.36,1.84,5) for s in(1,-1)];scarf(cloth('scf',CRIM,'m007',amt=0),2,.015,1.530,.096);p,n=front(-.10,1.05);ringclasp(p+n*.010,n,.028);cell(bp(.8,.022,1.015),A3(0,0,1),dr(.8));slate(1)
        for k in range(6):q,n=front(.085+.010*k,1.30-.012*k);q2,_=front(.098+.010*k,1.318-.012*k);tube('mnd',[q+n*.002,(q+q2)/2+n*.005,q2+n*.002],.0020,thread)
# ================================================================= WATCHMAN: runic on the hem and nowhere else
def helmet(m=iron):
    h=pc['head'];c=J['Head']+A3(0,.004,.075);D=Dome(tree(h),c,(0,0,1.));plate('hlm',D,0,np.pi*.999,.002,1.30,.013,m,dome=0,nu=73,nv=21,rim=False);tube('hlR',[D(a,1.30,.015)[0] for a in np.linspace(0,P2,73)[:-1]],.0032,rimI,closed=True)
    N=Vert(tree(h),J['Head'][0],J['Head'][1],J['Head'][2]-.07,J['Head'][2]+.2,start=.3,sm=(4,3),mx=7);z0=J['Head'][2];plate('hlN',lambda a,z,o=0:N(a,z,o),np.pi,1.75,z0+.105,z0-.030,.016,m,dome=.004,flare=.018,nu=49);plate('hlB',lambda a,z,o=0:N(a,z,o),0,1.25,z0+.128,z0+.092,.024,m,dome=.003,flare=.012,nu=41,nv=9)
    ribbon('hlC',[D(0 if t>0 else np.pi,abs(t),.016)[0] for t in np.linspace(-1.2,1.2,30)],[D(0 if t>0 else np.pi,abs(t))[1] for t in np.linspace(-1.2,1.2,30)],.020,.010,m)
def guard():
    if FIT!='casual':
        body('fire','m_idle_neutral_01' if FIT=='duty' else 'm_idle_neutral_02',.5,cols=dict(top=WOOL,slv=WOOL,col=WOOL,inner=lin,leg=BLK,sho=(.0125,.0115,.012)),glove=(.0125,.0115,.012));boots();W=coatmat()
    if FIT=='duty':
        skirt(W,.70,.45,.9,rune=.050);belt();cuirass(iron,low=2);[pauldron(s,1,rune=False,big=.95) for s in(1,-1)];[vambrace(s) for s in(1,-1)];[greave(s) for s in(1,-1)];scarf(cloth('scf',BLK,'m136',amt=0),3,.017,1.540,.102)
        if 'hairO' in pc:bpy.data.objects.remove(pc.pop('hairO'))
        headlocal(helmet);pouch(.8);pouch(-1.0);auto('R')
    if FIT=='formal':
        skirt(W,.55,.24,.95,rune=.050,wind=.4);belt();collar(W,.054,.24,rune=False);placket();buttons(.050,1.42,1.10,5);[cuff(W,s,1.66,1.88,rune=False) for s in(1,-1)]
    if FIT=='casual':                                       # a tradesman's clothes
        body('m14','m_idle_neutral_06',.5,cols=dict(top=(.30,.255,.195),slv=(.30,.255,.195),leg=(.062,.054,.046),sho=UMBER));boots(cloth('bt',UMBER,'m012',amt=0));w=words('pale');c1=cloth('vst',(.040,.050,.036),'m012',amt=0);c2=cloth('ssh',CLAY,'m012',amt=0);sh_=cloth('shr',(.30,.255,.195),'m012',amt=0)
        gaiter(sh_,1.43,1.545);crossfront(c1,-1,w,c2);tails_(c1,.68,.36,w,.5,c2);belt(lea,1.034,.012,None);sash(c2,1.060,5,.026);[cuffword(sh_,words('dark'),s,1.18,1.46) for s in(1,-1)];[shins(cloth('lwr',ASH,'m012',amt=0),s,1.36,1.84,5) for s in(1,-1)];p,n=front(.10,1.05);ringclasp(p+n*.010,n,.026);cell(bp(-.8,.022,1.01),A3(0,0,1),dr(-.8));cell(bp(-.98,.022,1.01),A3(0,0,1),dr(-.98),on=False);pouch(-1.35)
# ================================================================= COURIER: lowest rank there is. The place for a badge is sewn shut
def gapsewn(x=.095,z=1.36):
    for k in range(7):p,n=front(x-.030+.010*k,z);q,_=front(x-.026+.010*k,z-.020);tube('sew',[p+n*.002,(p+q)/2+n*.005,q+n*.002],.0020,thread)
    p,n=front(x-.036,z-.010);q,_=front(x+.038,z-.010);tube('sewL',[p+n*.002,q+n*.002],.0014,thread)
def courier():
    if FIT!='casual':body('f07','f_idle_neutral_03' if FIT=='duty' else 'f_idle_neutral_05',.4,cols=dict(top=WOOL,slv=WOOL,leg=BLK,sho=(.0125,.0115,.012),inner=lin if FIT=='duty' else BLK,skin=lin if FIT=='duty' else BLK));W=coatmat()
    if FIT=='duty':
        gaiter(blkcl());belt();scarf(lin,3,.016,1.520,.098);gapsewn();baldric(lea,1,.036,.010);bag(-1);[cuff(W,s,1.02,1.22,.006,False,flare=.004) for s in(1,-1)];
        for s in(1,-1):legwraps(lin,s,1.40,1.80,4,.004)
        pouch(.9)
    if FIT=='formal':
        gaiter(blkcl());plate('frt',T_,0,1.05,1.45,1.03,.010,W,.005,rim=False,dome=.004,nu=61,nv=31);skirt(W,.72,.40,.8,rune=None,wind=.4);belt();collar(W,.050,.28,rune=False);placket(.02);gapsewn();buttons(.0,1.24,1.08,3);ribbon('arm',[AR[1](a,.62,.004)[0] for a in np.linspace(0,P2,50)],[AR[1](a,.62)[1] for a in np.linspace(0,P2,50)],.045,.002,lin)
    if FIT=='casual':
        body('f04','f_idle_neutral_08',.4,cols=dict(top=(.060,.076,.104),leg=(.115,.092,.066),sho=UMBER));w=words('pale');c1=cloth('tun',(.060,.076,.104),'f004',amt=0);c2=cloth('ssh',(.215,.165,.110),'f004',amt=0);gaiter(cloth('gt',CRIM,'f004',amt=0),1.40,1.535)
        crossfront(c1,-1,w,c2);tails_(c1,.74,.55,w,.5,c2);belt(lea,1.034,.012,None);sash(c2,1.054,4,.022);[cuffword(c1,w,s,1.30,1.56) for s in(1,-1)];[shins(c2,s,1.52,1.84,3) for s in(1,-1)];p,n=front(-.085,1.045);ringclasp(p+n*.010,n,.024);slate(-1);cell(bp(.85,.020,1.01),A3(0,0,1),dr(.85))
# ==== end
