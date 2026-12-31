# STRONG AND LEVEL (0.127): the trunk doesn't bounce on the ground or on a wall, the free arm is held out on a wall, the arms stay in the frame in the air, the legs work in the air and on a bar.
# usage: (server on :8765 at the repo root) python3 next-src/tests/steady.py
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
JS="""([m,s,n])=>{VZN.scene.runner.start(m,true);__step(s);const T=ch.tag,o=[],P=VZN.scene.player,V=ch.root.position.constructor,N=k=>ch.nodes[k+'_'+T].getAbsolutePosition().asArray(),B=['pelvis','neck_01'];for(const s of ['l','r'])for(const b of ['upperarm_','lowerarm_','hand_','thigh_','calf_','foot_'])B.push(b+s);
for(let i=0;i<n;i++){__step(1);const q={},L=ch.limbs.s;for(const k of B)q[k]=N(k);q.pos=P.pos.asArray();q.f=ch.root.getDirection(new V(0,0,1)).asArray();q.r=ch.root.getDirection(new V(1,0,0)).asArray();q.u=ch.root.getDirection(new V(0,1,0)).asArray();q.mode=P.mode;q.g=P.ground;q.wl=L.onWall?L.wallLean:0;q.n=L.wallN?.asArray?.()||null;q.F=ch.state.F||'';q.x=ch.hang?.x;q.v=ch.hang?.v;q.curl=ch.hands.l.j.middle.map(b=>2*Math.acos(Math.min(1,Math.abs(b.rotationQuaternion.w)))*57.3).reduce((a,b)=>a+b,0);o.push(q)}return o}"""
bad=0
def check(n,ok,t):
    global bad; bad+=not ok; print(('ok   ' if ok else 'FAIL ')+n.ljust(8),t)
A=lambda L,k:np.array([q[k] for q in L])
dot=lambda a,b:(a*b).sum(1)
unit=lambda a:a/np.linalg.norm(a,axis=1)[:,None]
with sync_playwright() as p:
    b,pg=open_page(p,60,60,'runner&q=low'); D={m:pg.evaluate(JS,[m,s,n]) for m,s,n in [('run',120,84),('jump',5,400),('wall',5,300),('course',5,800)]}; errs=pg.errs; b.close()
R=D['run']; y=100*np.ptp(A(R,'pelvis')[:,1]-A(R,'pos')[:,1]); v=A(R,'neck_01')-A(R,'pelvis'); side=np.degrees(np.ptp(np.arctan2(dot(v,A(R,'r')),dot(v,A(R,'u')))))
check('RUN',y<4 and side<4,f'hips up and down {y:.1f} cm (was 6.4), chest side to side {side:.1f} deg')
W=[q for q in D['wall'] if q['wl']>.985 and q['n']]; n=A(W,'n'); d=A(W,'pelvis')-A(W,'pos'); a,c=100*np.ptp(dot(d,n)),100*np.ptp(d[:,1]); check('WALL',len(W)>40 and a<6 and c<7,f'hips in and out {a:.1f} cm, up and down {c:.1f} cm (were 11.3, 12.8)')
o=max('lr',key=lambda s:np.median(dot(A(W,'hand_'+s)-A(W,'upperarm_'+s),n))); h=unit(A(W,'hand_'+o)-A(W,'upperarm_'+o)); off=np.degrees(np.arccos(np.clip(dot(h,n),-1,1))); e=np.degrees(np.arccos(np.clip(dot(unit(A(W,'lowerarm_'+o)-A(W,'upperarm_'+o)),unit(A(W,'hand_'+o)-A(W,'lowerarm_'+o))),-1,1)))
check('ARM',off.max()<25 and e.max()<48 and np.ptp(off)>2,f'free arm {off.min():.0f} to {off.max():.0f} deg off straight out (was 7 to 48), elbow at most {e.max():.0f} deg (was 97)')
J=[q for q in D['jump'] if not q['g'] and q['mode']=='walk' and not q['F']]; up=max(100*(A(J,'hand_'+s)-A(J,'upperarm_'+s))[:,1].max() for s in 'lr'); check('AIR',up<16,f'highest hand {up:.0f} cm over its shoulder')
def flex(L,s): t=A(L,'foot_'+s)-A(L,'thigh_'+s); return np.degrees(np.arctan2(dot(t,A(L,'f')),-dot(t,unit(A(L,'neck_01')-A(L,'pelvis')))))
S=[q for q in D['course'] if q['mode']=='swing' and q['F'].startswith('M_Swing')][15:]; f=flex(S,'l'); tr=[x for x,q in zip(f,S) if q['x']<-.2]; ki=[x for x,q in zip(f,S) if q['x']>.35]; check('SWING',len(tr) and len(ki) and np.mean(tr)<0 and np.mean(ki)>22,f'legs trail {np.mean(tr) if tr else 0:.0f} deg behind him at the back, kick {np.mean(ki) if ki else 0:.0f} deg up in front')
check('GRIP',np.median(A(S,'curl'))>90,f"fingers closed round the bar ({np.median(A(S,'curl')):.0f} deg of curl)")
check('ERRORS',not errs,str(errs[:1])); print('RESULT','FAIL' if bad else 'PASS')
