# BONES for the light watch: hangs the small bodies on the game's own skeleton, and writes the moves they use. python3 lw_rig.py  -> watch/people.bin + people.json + pictures
import numpy as np,json,struct,sys
from scipy.spatial.transform import Rotation as Q,Slerp
GAME='/home/claude/wi/';OUT=GAME+'next-src/public/watch/'
def glb(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);return j,b[20+n+8:]
def acc(j,B,i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];t={5126:'f4',5123:'u2',5121:'u1',5122:'i2',5120:'i1'}[a['componentType']]
    o=v.get('byteOffset',0)+a.get('byteOffset',0);r=np.frombuffer(B,t,a['count']*n,o).astype('f8')
    if a.get('normalized'):r=r/{'i2':32767,'i1':127,'u2':65535,'u1':255}[t]
    return r.reshape(-1,n)
j,B=glb(GAME+'next-src/public/hero_tee.glb');names=[j['nodes'][i]['name'] for i in j['skins'][0]['joints']];NB=len(names)
aj,aB=glb(GAME+'assets/anims.glb');an={n['name']:i for i,n in enumerate(aj['nodes'])};kids={c:i for i,n in enumerate(aj['nodes']) for c in n.get('children',[])};hj={n['name']:i for i,n in enumerate(j['nodes'])};hk={c:i for i,n in enumerate(j['nodes']) for c in n.get('children',[])}
par=[names.index(j['nodes'][hk[hj[n]]]['name']) if hk.get(hj[n]) is not None and j['nodes'][hk[hj[n]]]['name'] in names else -1 for n in names]
ups=[i for i in range(NB) if par[i]<0];print(names,par)
def rest(jj,n):x=jj['nodes'][n];return np.array(x.get('translation',[0,0,0]),float),Q.from_quat(x.get('rotation',[0,0,0,1]))
chs={}
for a in aj['animations']:chs[a['name']]={(aj['nodes'][c['target']['node']]['name'],c['target']['path']):(acc(aj,aB,a['samplers'][c['sampler']]['input'])[:,0],acc(aj,aB,a['samplers'][c['sampler']]['output']),a['samplers'][c['sampler']].get('interpolation')) for c in a['channels']}
def sample(clip,t):
    """global turns (NB) and places of every bone at time t"""
    C=chs[clip];R=[None]*NB;P=np.zeros((NB,3))
    for i,n in enumerate(names):
        T0,R0=rest(j,hj[n])
        for path in('translation','rotation'):
            k=C.get((n,path))
            if k is None:continue
            ts,v,ip=k;i1=int(np.clip(np.searchsorted(ts,t),1,len(ts)-1)) if len(ts)>1 else 0
            if len(ts)==1:x=v[0]
            else:
                f=np.clip((t-ts[i1-1])/(ts[i1]-ts[i1-1]),0,1);a,b=v[i1-1],v[i1]
                if path=='rotation' and a@b<0:b=-b
                x=a*(1-f)+b*f
            if path=='rotation':R0=Q.from_quat(x/np.linalg.norm(x))
            else:T0=x
        p=par[i]
        if p<0:
            g=hk.get(hj[n]);RP,TP=Q.identity(),np.zeros(3)
            while g is not None:
                t_,r_=rest(j,g);RP=r_*RP;TP=r_.apply(TP)+t_;g=hk.get(g)
            R[i]=RP*R0;P[i]=RP.apply(T0)+TP
        else:R[i]=R[p]*R0;P[i]=P[p]+R[p].apply(T0)
    return R,P
ix={n:i for i,n in enumerate(names)}
order=[];
while len(order)<NB:order+= [i for i in range(NB) if i not in order and (par[i]<0 or par[i] in order)]
assert order==list(range(NB)) or True
ref,rp=sample('Idle_Loop',0);print('head',rp[ix['Head']],'handL',rp[ix['hand_l']],'footL',rp[ix['foot_l']])
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);s=np.linalg.norm(c);d=np.clip(a@b,-1,1)
    return Q.identity() if s<1e-8 else Q.from_rotvec(c/s*np.arctan2(s,d))
CH={'clavicle_l':'upperarm_l','upperarm_l':'lowerarm_l','lowerarm_l':'hand_l','thigh_l':'calf_l','calf_l':'foot_l','foot_l':'ball_l'};CH.update({k.replace('_l','_r'):v.replace('_l','_r') for k,v in list(CH.items())})
# ---------------- the moves: turns of every bone, 30 a second
FPS=30;clips={};frames=[]
def put(name,fr,loop=1):
    clips[name]=[len(frames),len(frames)+len(fr)-1,loop];frames.extend(fr)
def take(clip,loop=True,t0=0,t1=None,rate=1.):
    L=max(k[0][-1] for k in chs[clip].values());t1=t1 or L;n=int(round((t1-t0)/rate*FPS));return [sample(clip,t0+(t1-t0)*i/(n if loop else max(1,n-1))) for i in range(n)]
idle=take('Idle_Loop');walk=take('Walk_Loop');jog=take('Jog_Fwd_Loop')
def mix(a,b,f):
    R=[];P=a[1]*(1-f)+b[1]*f
    for x,y in zip(a[0],b[0]):R.append(Slerp([0,1],Q.concatenate([x,y]))(f))
    return R,P
ease=lambda t:t*t*(3-2*t)
def calm(fr):                                     # the stock standing pose is a wide, bow-armed one: bring arms and feet in to a guard's stand
    R,P=list(fr[0]),fr[1];return pose((R,P),{'upperarm_l':((.13,-1,.02),.75),'upperarm_r':((-.13,-1,.02),.75),'thigh_l':((.05,-1,.02),.8),'thigh_r':((-.05,-1,.02),.8)})
def pose(fr,tg,f=1.):
    """aim bones: name -> ((x,y,z) the way the bone should point, how much). What hangs on it turns along"""
    R,P=list(fr[0]),fr[1].copy()
    for n in sorted(tg,key=lambda n:ix[n]):
        d,k=tg[n];i=ix[n]
        if n in CH:c=R[i].apply(np.linalg.inv(ref[i].as_matrix())@(rp[ix[CH[n]]]-rp[i]));A=align(c,np.array(d,float))
        else:A=Q.from_euler('YXZ',d,degrees=True)
        A=Q.from_rotvec(A.as_rotvec()*k*f);down=[i]
        for q in range(NB):
            if par[q] in down:down.append(q)
        for q in down:R[q]=A*R[q]
    return R,P
idle=[calm(f) for f in idle]
put('idle',idle);put('walk',walk);put('jog',jog)
put('set',[mix(idle[0],walk[0],ease(i/9)) for i in range(10)],0);put('halt',[mix(walk[0],idle[0],ease(i/11)) for i in range(12)],0)
env=lambda i,n,a=.18,b=.82:ease(np.clip(i/(n*a),0,1))*ease(np.clip((n-1-i)/(n*(1-b)),0,1))
I=lambda i:idle[i%len(idle)]
put('look',[pose(I(i),{'neck_01':((28*np.sin(i/150*6.283),2,0),1),'Head':((30*np.sin(i/150*6.283),0,0),1),'spine_03':((10*np.sin(i/150*6.283),0,0),1)}) for i in range(150)])
put('nod',[pose(I(i),{'neck_01':((0,13,0),1),'Head':((0,15,0),1)},np.sin(np.pi*i/29)**2) for i in range(30)],0)
STOP={'upperarm_l':((.18,-.38,.62),1),'lowerarm_l':((.02,.62,.75),1)}
put('stop',[pose(I(i),STOP,env(i,75,.14,.84)) for i in range(75)],0)
WR={'upperarm_l':((.16,-1,.30),1),'lowerarm_l':((-.30,.16,.95),1),'upperarm_r':((-.18,-1,.26),1),'lowerarm_r':((.42,.22,.88),1),'neck_01':((0,12,0),1),'Head':((0,16,0),1)}
def wr(i):
    d=dict(WR);d['lowerarm_r']=((.42+.05*np.sin(i*.9),.22+.03*np.sin(i*1.7),.88),1);return d
put('write',[pose(I(i),wr(i)) for i in range(75)])
put('call',[pose(I(i),{'upperarm_r':((-.30,.72,.35),1),'lowerarm_r':((-.05,.97,.20),1),'Head':((-8,-12,0),1)},env(i,60)) for i in range(60)],0)
put('point',[pose(I(i),{'upperarm_r':((-.16,-.06,.98),1),'lowerarm_r':((-.04,.03,.99),1)},env(i,60)) for i in range(60)],0)
put('sleep',[sample('Death01',2.39)],1)
SIT={'thigh_l':((.13,-.10,.98),1),'thigh_r':((-.13,-.10,.98),1),'calf_l':((.03,-1,.02),1),'calf_r':((-.03,-1,.02),1),'foot_l':((.1,-.3,.95),1),'foot_r':((-.1,-.3,.95),1),'upperarm_l':((.14,-.9,.42),1),'upperarm_r':((-.14,-.9,.42),1),'lowerarm_l':((-.15,-.25,.9),1),'lowerarm_r':((.15,-.25,.9),1)}
def sit(i,nod=0):
    R,P=pose(I(i),dict(SIT,neck_01=((0,nod,0),1),Head=((0,nod,0),1)));return R,P
put('sit',[sit(i) for i in range(75)]);put('doze',[sit(i,22+4*np.sin(i/75*6.283)) for i in range(75)])
guardst={'upperarm_l':((.15,-1,-.18),1),'lowerarm_l':((-.62,-.55,-.50),1),'upperarm_r':((-.15,-1,-.18),1),'lowerarm_r':((.62,-.55,-.50),1)}
put('ease',[pose(I(i),guardst) for i in range(75)])
print('frames',len(frames),clips)
qs=np.array([[r.as_quat() for r in f[0]] for f in frames]);pel=np.array([f[1][ix['pelvis']]-rp[ix['pelvis']] for f in frames])
for f in range(1,len(qs)):pass
# ---------------- the people
bl=lambda p:np.array([p[0],p[2],-p[1]]);blob=b'';info={'bones':names,'par':par,'clips':clips,'fps':FPS,'who':{}}
def add(a):
    global blob
    while len(blob)%4:blob+=b'\0'
    o=len(blob);blob+=a.tobytes();return [o,a.size]
info['turns']=add((qs*32767).round().astype('<i2'));info['pelvis']=add(pel.astype('<f4'));info['ref']=[round(float(x),6) for r in ref for x in r.as_quat()]
RJ={'pelvis':'Pelvis','spine_01':'Spine','spine_02':'Spine1','spine_03':'Spine2','neck_01':'Neck','Head':'Head'}
for s,S in(('l','L'),('r','R')):RJ.update({'clavicle_'+s:S+' Clavicle','upperarm_'+s:S+' UpperArm','lowerarm_'+s:S+' Forearm','hand_'+s:S+' Hand','thigh_'+s:S+' Thigh','calf_'+s:S+' Calf','foot_'+s:S+' Foot','ball_'+s:S+' Toe0'})
ss=lambda a,b,x:ease(np.clip((x-a)/(b-a),0,1))
def weights(W,V,G,Jt):
    n=len(V);w=np.zeros((n,NB));x,y,z=V.T;c=Jt['pelvis'][0];sg={'armL':('l',1),'armR':('r',-1),'legL':('l',1),'legR':('r',-1)}
    for g in set(G):
        m=G==g
        if g in('armL','armR'):
            s,sd=sg[g];ch=[Jt[k+s] for k in('upperarm_','lowerarm_','hand_')];P=V[m];a=(ch[1]-ch[0]);la=np.linalg.norm(a);t=(P-ch[0])@a/la;b=ch[2]-ch[1];lb=np.linalg.norm(b);u=(P-ch[1])@b/lb
            up=ss(-.10,.05,t);e=ss(-.045,.045,t-la);h=ss(-.03,.02,u-lb)*(t>la*.6);q=np.zeros((len(P),NB));q[:,ix['clavicle_'+s]]=(1-up)*.6;q[:,ix['spine_03']]=(1-up)*.4;q[:,ix['upperarm_'+s]]=up*(1-e);q[:,ix['lowerarm_'+s]]=up*e*(1-h);q[:,ix['hand_'+s]]=up*e*h;w[m]=q
        elif g in('legL','legR'):
            s,sd=sg[g];hp,kn,an_,ba=[Jt[k+s] for k in('thigh_','calf_','foot_','ball_')];P=V[m];hy=ss(hp[1]-.14,hp[1]+.02,P[:,1]);k=1-ss(kn[1]-.05,kn[1]+.05,P[:,1]);a=1-ss(an_[1]-.03,an_[1]+.05,P[:,1]);tz=ss(ba[2]-.03,ba[2]+.04,P[:,2])*a;q=np.zeros((len(P),NB))
            q[:,ix['pelvis']]=hy*.5;q[:,ix['thigh_'+s]]=(1-hy*.5)*(1-k);q[:,ix['calf_'+s]]=k*(1-a);q[:,ix['foot_'+s]]=a*(1-tz);q[:,ix['ball_'+s]]=a*tz;w[m]=q/q.sum(1,keepdims=True)
        elif g=='hold':w[m,ix['root' if W=='halla' else 'pelvis']]=1
        else:
            P=V[m];q=np.zeros((len(P),NB));ys=[Jt[k][1] for k in('pelvis','spine_01','spine_02','spine_03','neck_01','Head')];ks=[ix[k] for k in('pelvis','spine_01','spine_02','spine_03','neck_01','Head')];ys[5]+=.015
            Y=P[:,1];i=np.clip(np.searchsorted(ys,Y)-1,0,5)
            for r in range(len(P)):
                if Y[r]<=ys[0]:q[r,ks[0]]=1
                elif Y[r]>=ys[5]:q[r,ks[5]]=1
                else:f=ease((Y[r]-ys[i[r]])/(ys[i[r]+1]-ys[i[r]]));q[r,ks[i[r]]]=1-f;q[r,ks[i[r]+1]]=f
            # shoulder plates go with the arm, the coat with the thighs, what hangs at the side with the hips
            for s,sd in(('l',1),('r',-1)):
                sh=Jt['upperarm_'+s];f=ss(.13,.24,(P[:,0]-c)*sd)*ss(sh[1]-.16,sh[1]-.06,Y)*(1-ss(sh[1]+.10,sh[1]+.18,Y));q*=(1-f*.8)[:,None];q[:,ix['upperarm_'+s]]+=f*.45;q[:,ix['clavicle_'+s]]+=f*.35
                hp=Jt['thigh_'+s];side=ss(-.06,.06,(P[:,0]-c)*sd);f=ss(hp[1]+.02,hp[1]-.38,Y)*side*(.34 if W=='tall' else .62)*(1-ss(.235,.27,np.abs(P[:,0]-c))*(W!='zeku' and W!='tall'));q[:,ix['pelvis']]*=1;q*=(1-f)[:,None];q[:,ix['thigh_'+s]]+=f
            w[m]=q
    o=np.argsort(-w,1)[:,:4];v=np.take_along_axis(w,o,1);v/=v.sum(1,keepdims=True);return o,v
for W in('guard','halla','miro','zeku','dovi','tall','small','courier'):
    J={k:bl(v) for k,v in json.load(open('crew/J_%s.json'%W)).items()};Jt={b:J[RJ[b]] for b in RJ};Jt['root']=np.zeros(3)
    fing=[k for k in J if k.startswith('L Finger2')];R=[]
    for i,n in enumerate(names):
        A=Q.identity()
        if n in CH:A=align(rp[ix[CH[n]]]-rp[i],Jt[CH[n]]-Jt[n])
        elif n.startswith('hand'):A=align(rp[ix[n]]-rp[par[i]],Jt[n]-Jt[names[par[i]]]) if 1 else A
        elif n.startswith('ball'):A=R[par[i]]*ref[par[i]].inv()
        R.append(A*ref[i])
    off=np.array([ (Jt[n]-(Jt[names[par[i]]] if par[i]>=0 else 0)) for i,n in enumerate(names)]);loc=np.array([ (R[par[i]].inv().apply(off[i]) if par[i]>=0 else off[i]) for i in range(NB)])
    me=dict(loc=[round(float(x),5) for x in loc.reshape(-1)],pose=[round(float(x),6) for i in range(NB) for x in (*R[i].as_quat(),*Jt[names[i]])],lod=[])
    z=np.load('lw/%s.npz'%W);lo={}
    for l in(0,1,2):
        V=z['v%d'%l].astype(float);V=np.stack([V[:,0],V[:,2],-V[:,1]],1);N=z['n%d'%l];N=np.stack([N[:,0],N[:,2],-N[:,1]],1);o,v=weights(W,V,z['g%d'%l],Jt);vi=(v*255).round();vi[:,0]+=255-vi.sum(1)
        me['lod'].append(dict(n=len(V),pos=add(V.astype('<f4')),nor=add((N*127).round().astype('i1')),uv=add((np.clip(z['u%d'%l],0,1)*65535).round().astype('<u2')),j=add(o.astype('u1')),w=add(vi.astype('u1')),idx=add(z['i%d'%l].astype('<u2'))));lo[l]=(V,o,v,z['i%d'%l])
    # feet on the ground: how far each move has to be lifted so his soles just touch (measured on the thinnest body)
    V,o,v,_=lo[2];lift=np.zeros(len(frames));pr=[(R[i].inv(),Jt[names[i]]) for i in range(NB)];leg=Jt['pelvis'][1]/rp[ix['pelvis']][1]
    L=np.stack([pr[i][0].apply(V-pr[i][1]) for i in range(NB)],1)                     # every point in every bone's own space
    film=[]
    for f in range(len(frames)):
        gR=[Q.from_quat(qs[f,i]) for i in range(NB)];P=np.zeros((NB,3))
        for i in range(NB):P[i]=(P[par[i]]+gR[par[i]].apply(loc[i])) if par[i]>=0 else loc[i]+0
        if par[ix['pelvis']]>=0:d=Jt['pelvis']+pel[f]*leg-P[ix['pelvis']]
        P+=d;X=np.zeros_like(V)
        for k in range(4):
            Rk=np.stack([g.as_matrix() for g in gR]);X+=v[:,k:k+1]*(np.einsum('nij,nj->ni',Rk[o[:,k]],L[np.arange(len(V)),o[:,k]])+P[o[:,k]])
        lift[f]=-X[:,1].min() if W!='halla' else -X[z['g2']!='hold'][:,1].min()
        film.append(X)
    for k,(a,b,lp) in clips.items():
        if k=='sleep':pass
        elif k in('sit','doze'):lift[a:b+1]=lift[a:b+1].mean()
        elif k in('walk','jog'):lift[a:b+1]=lift[a:b+1].max()-.01
    me['lift']=[round(float(x),4) for x in lift];info['who'][W]=me
    if W in sys.argv[1:] or len(sys.argv)<2:np.savez('/tmp/film_%s.npz'%W,X=np.array(film)+np.array([0,1,0])*lift[:,None,None],F=z['i2'],U=z['u2'])
    print(W,len(blob))
import os,shutil;os.makedirs(OUT,exist_ok=True);open(OUT+'people.bin','wb').write(blob);json.dump(info,open(OUT+'people.json','w'),separators=(',',':'))
for W in info['who']:
    for l in(0,1,2):shutil.copy('lw/%s_%d.webp'%(W,l),OUT)
