# ELBOWS AND KNEES (0.126): no joint may fold the wrong way, or lock dead straight, in any of the Runner's moves (world/hinge.js).
# usage: (server on :8765 at the repo root) python3 next-src/tests/elbows.py
port='8765'; bad=0
# shared: opens the showcase with its own clock and a face / side camera
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
import glob,io,base64
def open_page(p,w,h,q='runner',css='#rs{display:none!important}'):
    b=p.chromium.launch(executable_path=glob.glob('/opt/pw-browsers/chromium-*/chrome-linux*/chrome')[0],args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':w,'height':h}); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:300]))
    pg.goto('http://localhost:8765/next/index.html?nowarm&'+q); pg.wait_for_function('window.VZN&&VZN.ready',timeout=200000); pg.wait_for_timeout(1500)
    pg.add_style_tag(content=css)
    pg.evaluate("""()=>{const e=VZN.engine,s=VZN.scene;e.stopRenderLoop();window.__dt=1000/30;e.getDeltaTime=()=>window.__dt;s.useConstantAnimationDeltaTime=true;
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
# signed bend of every elbow and knee. 0 = dead straight, minus = bent the WRONG way (hyperextended).
# hinge axis: measured per joint from the frames where it is clearly bent, in the upper bone's own space
JS="""([m,s,n])=>{VZN.scene.runner.start(m,true);__step(s);const T=ch.tag,o=[];const N=k=>ch.nodes[k+'_'+T],P=k=>N(k).getAbsolutePosition(),V=ch.root.position.constructor;
for(let i=0;i<n;i++){__step(1);const r=[];for(const[a,b,c]of[['upperarm_l','lowerarm_l','hand_l'],['upperarm_r','lowerarm_r','hand_r'],['thigh_l','calf_l','foot_l'],['thigh_r','calf_r','foot_r']]){
const u=P(b).subtract(P(a)).normalize(),w=P(c).subtract(P(b)).normalize(),x=V.Cross(u,w),M=N(a).getWorldMatrix().clone();M.setTranslationFromFloats(0,0,0);M.invert();const l=V.TransformNormal(x,M);const k=l.length()||1,ang=Math.atan2(x.length(),V.Dot(u,w))*57.3;r.push(ang,l.x/k,l.y/k,l.z/k)}o.push(r.concat([ch.state.F||'']))}return o}"""
mv=[('walk',40,60),('run',40,60),('dash',10,110),('jump',10,120),('fight',4,160),('lance',4,200),('power',10,170),('shoot',10,170),('course',10,420),('wall',10,200),('climb',10,200),('loose',4,140),('fly',10,200)]
with sync_playwright() as p:
    b,pg=open_page(p,60,60,'runner&q=low'); D={}
    for m in mv: D[m[0]]=pg.evaluate(JS,list(m))
    nm=['elbow L','elbow R','knee L','knee R']; allr=[r for d in D.values() for r in d]
    for j in range(4):
        A=np.array([r[j*4:j*4+4] for r in allr]); ax=A[A[:,0]>50][:,1:]; h=np.median(ax,0); h/=np.linalg.norm(h)
        for k,d in D.items():
            B=np.array([r[j*4:j*4+4] for r in d]); dot=B[:,1:]@h; s=B[:,0]*np.sign(dot); wrong=(s<-3); side=(np.abs(dot)<.5)&(B[:,0]>12)
            i=int(np.argmin(s)); no=wrong.sum()>0 or B[:,0].min()<2; bad+=no; print(('FAIL ' if no else 'ok   ')+f" {nm[j]:8}{k:7} straightest {B[:,0].min():5.1f}  most wrong way {s.min():6.1f} at {i} {d[i][16]:14} frames wrong {wrong.sum():3} of {len(d)}  under 4 deg {int((B[:,0]<4).sum()):3}  bent sideways {side.sum()}")
    print('RESULT','FAIL' if bad else 'PASS'); b.close()
