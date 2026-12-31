# CONTACT (0.127): hands on the bar and the rope, palm on the wall, feet on the wall and the tightrope, arms outside the cape (world/contact.js, world/cape.js).
# usage: (server on :8765 at the repo root) python3 next-src/tests/surfaces.py
# shared: opens the showcase with its own clock and a face / side camera
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
import glob,io,base64
def open_page(p,w,h,q='runner',css='#rs{display:none!important}'):
    b=p.chromium.launch(executable_path=glob.glob('/opt/pw-browsers/chromium-*/chrome-linux*/chrome')[0],args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':w,'height':h}); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:300]))
    pg.goto('http://localhost:8765/next/index.html?nowarm&'+q); pg.wait_for_function('window.VZN&&VZN.ready',timeout=200000); pg.wait_for_timeout(1500)
    pg.add_style_tag(content=css)
    pg.evaluate("""()=>{const e=VZN.engine,s=VZN.scene;e.stopRenderLoop();window.__dt=1000/60;e.getDeltaTime=()=>window.__dt;s.useConstantAnimationDeltaTime=true;
      const c=s.player.ch,V=c.root.position.constructor,cam=s.activeCamera.clone('side');cam.parent=null;cam.minZ=.02;window.ch=c;
      s.onBeforeRenderObservable.add(()=>{const k=window.__cam;if(!k)return;const q=k.head?c.nodes['Head_'+c.tag].getAbsolutePosition():c.root.getAbsolutePosition(),r=c.root.getDirection(new V(1,0,0)),f=c.root.getDirection(new V(0,0,1));cam.fov=k.fov||.6;
        cam.position.set(q.x+r.x*k.r+f.x*k.f,q.y+k.u,q.z+r.z*k.r+f.z*k.f);cam.setTarget(new V(q.x+f.x*(k.tf||0),q.y+k.t,q.z+f.z*(k.tf||0)));s.activeCamera=cam;});
      window.__step=k=>{for(let i=0;i<k;i++){e.beginFrame();s.render();e.endFrame();}};window.__shot=k=>{__step(k);return e.getRenderingCanvas().toDataURL('image/jpeg',.88)}}""")
    return b,pg
def shot(pg,k=1,size=None):
    im=Image.open(io.BytesIO(base64.b64decode(pg.evaluate("k=>__shot(k)",k).split(',')[1]))).convert('RGB'); return im.resize(size) if size else im
def sheet(ims,cols,path,labels=None):
    w,h=ims[0].size; o=Image.new('RGB',(w*cols,h*((len(ims)+cols-1)//cols))); d=ImageDraw.Draw(o)
    for i,m in enumerate(ims):
        o.paste(m,((i%cols)*w,(i//cols)*h)); 
        if labels: d.text(((i%cols)*w+6,(i//cols)*h+4),labels[i],fill=(255,255,80))
    o.save(path)
FACE="window.__cam={head:1,r:.16,f:.62,u:.08,t:.07,fov:.42}"


import numpy as np
JS="""([m,s,n])=>{VZN.scene.runner.start(m,true);__step(s);const T=ch.tag,o=[],P=VZN.scene.player,V=ch.root.position.constructor,N=k=>ch.nodes[k+'_'+T].getAbsolutePosition().asArray();
for(let i=0;i<n;i++){__step(1);const q={},L=ch.limbs.s,S=P.swing;for(const k of ['hand_l','hand_r','upperarm_l','upperarm_r','foot_l','foot_r','ball_l','ball_r','pelvis'])q[k]=N(k);q.pos=P.pos.asArray();q.mode=P.mode;q.g=P.ground;q.F=ch.state.F||'';q.n=L.onWall&&L.wallN?L.wallN.asArray():null;q.wl=L.wallLean;q.up=L.wallUp;q.v=L.speed;
q.grip=S.grip.asArray();q.hop=S.hop||0;q.kind=S.on?.kind||'';if(S.on?.a){q.ax=S.on.b.subtract(S.on.a).normalize().asArray();}
for(const s of ['l','r']){const H=ch.hands[s];q['t'+s]=H.tip('middle').asArray();q['k'+s]=H.j.middle[0].getAbsolutePosition().asArray();q['m'+s]=H.j.middle[1].getAbsolutePosition().asArray()}
o.push(q)}return o}"""
CAPE="""([m,s,n])=>{VZN.scene.runner.start(m,true);__step(s);const T=ch.tag,V=ch.root.position.constructor,cap=VZN.scene.meshes.find(x=>x.name==='cape'+T),N=k=>ch.nodes[k+'_'+T].getAbsolutePosition(),c={l:0,r:0,frames:0,run:0,worst:0},idx=cap.getIndices();let run=0;
const hit=(o,e,P,i,j,k)=>{const ax=P[i],ay=P[i+1],az=P[i+2],e1x=P[j]-ax,e1y=P[j+1]-ay,e1z=P[j+2]-az,e2x=P[k]-ax,e2y=P[k+1]-ay,e2z=P[k+2]-az,dx=e.x-o.x,dy=e.y-o.y,dz=e.z-o.z,px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-9)return 0;const f=1/det,tx=o.x-ax,ty=o.y-ay,tz=o.z-az,u=(tx*px+ty*py+tz*pz)*f;if(u<0||u>1)return 0;const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,v=(dx*qx+dy*qy+dz*qz)*f;if(v<0||u+v>1)return 0;const t=(e2x*qx+e2y*qy+e2z*qz)*f;return t>0&&t<1};
for(let q=0;q<n;q++){__step(1);const P=cap.getVerticesData('position');let any=0;for(const s of ['l','r']){const a=N('upperarm_'+s),b=N('lowerarm_'+s),h=N('hand_'+s),tip=ch.hands[s].tip('middle'),a2=a.add(b.subtract(a).scale(.35));let k=0;for(const [o,e] of [[a2,b],[b,h],[h,tip]])for(let i=0;i<idx.length/2;i+=3)if(hit(o,e,P,idx[i]*3,idx[i+1]*3,idx[i+2]*3)){k=1;break}c[s]+=k;any|=k}run=any?run+1:0;c.worst=Math.max(c.worst,run);c.frames++}return [c,cap.snags||0]}"""
bad=0
def check(n,ok,t):
    global bad; bad+=not ok; print(('ok   ' if ok else 'FAIL ')+n.ljust(7),t)
with sync_playwright() as p:
    b,pg=open_page(p,60,60,'runner&q=low'); D={m:pg.evaluate(JS,[m,s,n]) for m,s,n in [('course',5,1300),('wall',5,300)]}
    C={m:pg.evaluate(CAPE,[m,s,n]) for m,s,n in [('stand',60,300),('run',60,180),('dash',10,300),('course',5,900),('fight',5,320),('fly',5,400)]}; errs=pg.errs; b.close()
A=lambda L,k:np.array([q[k] for q in L])
S=[q for q in D['course'] if q['mode']=='swing']
for kind,ks,most in (('bar',('kl','kr'),8),('rope',('ml','mr'),9)):
    # settled: this swing has lasted 15 frames and he is not on his way to the next bar
    L=[]; run=0
    for q in S: run=run+1 if q['kind']==kind and not q['hop']>0 else 0; L+= [q] if run>15 else []
    ax=A(L,'ax') if kind=='bar' else np.tile([0,1,0],(len(L),1)); far=[]
    for k in ks: d=A(L,k)-A(L,'grip'); far.append(100*np.linalg.norm(d-ax*(d*ax).sum(1)[:,None],axis=1))
    check(kind.upper(),len(L)>20 and max(np.percentile(f,95) for f in far)<most,f"fingers' roots {far[0].mean():.1f} and {far[1].mean():.1f} cm from the middle of the {kind} (were 18)")
W=[q for q in D['wall'] if q['n'] and q['wl']>.985]; out=lambda L,k:100*((A(L,k)-A(L,'pos'))*A(L,'n')).sum(1)
s=min('lr',key=lambda s:np.median(out(W,'k'+s))); k,t=out(W,'k'+s),out(W,'t'+s); check('PALM',np.median(k)<4 and t.min()>-1.5 and k.max()<8,f'palm {np.median(k):.1f} cm off the wall (half a hand), fingertips never deeper than {min(0,t.min()):.1f} (was -14)')
lo=np.minimum(out(W,'ball_l'),out(W,'ball_r')); check('FEET',lo.min()>3.5 and np.median(lo)<5.5,f'lower foot on the wall: {lo.min():.1f} to {np.median(lo):.1f} cm at the ball, 4.5 = the sole (was -10 to 4.8)')
L=[q for q in D['course'] if q['mode']=='line']; y=100*(np.minimum(A(L,'ball_l')[:,1],A(L,'ball_r')[:,1])-A(L,'pos')[:,1]); check('LINE',y.min()>3.5 and np.median(y)<5.5,f'lower foot on the tightrope: {y.min():.1f} to {np.median(y):.1f} cm at the ball')
for m,most in (('stand',.02),('run',.04),('dash',.12),('course',.12),('fight',.04),('fly',.30)): c,_=C[m]; check('CAPE',(c['l']+c['r'])/c['frames']<=most,f"{m}: an arm crosses the cape in {c['l']+c['r']} of {c['frames']} frames, {c['worst']} in a row at most")
check('ERRORS',not errs,str(errs[:1])); print('RESULT','FAIL' if bad else 'PASS')
