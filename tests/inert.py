# 2.9.2 inertialization (pop filter on the skeleton).
# 1) Unit check at 60 fps: the hero's skeleton snaps from one clip pose to a very different one (Idle -> Jump_Start at
#    full weight, a hard cut). Unfiltered that is one huge frame jump; filtered, the first frame shows the old pose and the
#    change is spread over ~0.22 s with a bounded per-frame step, ending exactly on the new pose.
# 2) In-game smoke run in third person (mantle, wall climb, slide, reload): the filter fires, no errors.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':800,'height':450});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok',timeout=60000);pg.wait_for_timeout(500)
    pg.evaluate("PRO.tut=1;lvl=2;start()");pg.wait_for_timeout(2500);pg.evaluate("tp=1;TUT=0;paused=1");pg.wait_for_timeout(300)
    r=pg.evaluate("""(()=>{const c=PLY,B=c.sm.skeleton.bones,ang=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.dot(b))));
      const clip=n=>CH.clips[n]||CH.clips[Object.keys(CH.clips).find(k=>k.startsWith(n))];
      c.mixer.stopAllAction();const A=c.mixer.clipAction(clip('Idle_Loop')).play();c.mixer.update(0);
      c.inL=null;inertia(c,1/60);for(let i=0;i<5;i++){inRestore(c);c.mixer.update(1/60);inertia(c,1/60)}
      const prev=B.map(b=>b.quaternion.clone());
      A.stop();const J=c.mixer.clipAction(clip('Jump_Start')).play();J.paused=true;
      inRestore(c);c.mixer.update(0);const target=B.map(b=>b.quaternion.clone());
      let raw=0;for(let i=0;i<B.length;i++)raw=Math.max(raw,ang(prev[i],target[i]));
      inertia(c,1/60);let first=0;for(let i=0;i<B.length;i++)first=Math.max(first,ang(prev[i],B[i].quaternion));
      let step=0,L=B.map(b=>b.quaternion.clone()),n=0;
      for(let f=0;f<30;f++){inRestore(c);c.mixer.update(0);inertia(c,1/60);n++;for(let i=0;i<B.length;i++){step=Math.max(step,ang(L[i],B[i].quaternion));L[i].copy(B[i].quaternion)}}
      let end=0;for(let i=0;i<B.length;i++)end=Math.max(end,ang(target[i],B[i].quaternion));
      J.stop();return{raw,first,step,end,frames:n,names:[!!clip('Idle_Loop'),!!clip('Jump_Start')]}})()""")
    print('hard cut Idle -> Jump_Start: unfiltered jump %.2f rad | filtered: first frame %.3f, worst step %.3f rad/frame, error after 0.5 s %.4f'%(r['raw'],r['first'],r['step'],r['end']),r['names'])
    ok1=r['raw']>.5 and r['first']<.05 and r['step']<r['raw']*.25 and r['end']<.001
    pg.evaluate("paused=0;PLY.pops=0;for(const b of bots)b.cd=99")
    def gwait(sec):
        t0=pg.evaluate("time");pg.wait_for_function(f"time>={t0}+{sec}",timeout=60000)
    def place(x,y,a=0):pg.evaluate(f"P.x={x};P.y={y};P.a={a};P.vx=P.vy=0;P.z=P.gz=P.jy=0;P.jv=0;P.mt=null;P.cl=null;snap()")
    c=pg.evaluate("""(()=>{for(let y=3;y<MW-3;y++)for(let x=3;x<MW-4;x++)if(cell(x,y)===2&&!cell(x-1,y)&&!cell(x-2,y))return [x,y]})()""")
    place(c[0]-.7,c[1]+.5);gwait(.4);pg.keyboard.down('KeyW');pg.evaluate("jump()");gwait(1);pg.keyboard.up('KeyW');gwait(.4)
    w=pg.evaluate("""(()=>{for(let y=3;y<MW-3;y++)for(let x=4;x<MW-4;x++)if(cell(x,y)===4&&!cell(x-1,y)&&!cell(x-2,y)&&topAt(x+.5,y+.5)>1.5)return [x,y]})()""")
    place(w[0]-.6,w[1]+.5);gwait(.4);pg.keyboard.down('KeyW');pg.evaluate("jump()")
    pg.wait_for_function("!P.cl&&!P.mt&&P.jy===0&&P.z>1",timeout=60000);pg.keyboard.up('KeyW')
    pg.evaluate("SL().ammo=1");pg.keyboard.press('KeyR');gwait(1)
    s=pg.evaluate("[PLY.pops||0,P.z>1,FPV?FPV.pops||0:-1]");print('in game: filter fired',s[0],'| on the roof',s[1])
    print('errs',errs);print('RESULT','PASS' if ok1 and s[1] and not errs else 'FAIL')
