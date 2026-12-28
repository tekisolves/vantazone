# IS HE SMOOTH? Flies every move with an uneven frame rate (as on a real phone) and looks for jerks: a bone, his body or his place on the screen
# that suddenly changes speed. Prints the worst per move, with the frame it happened on.   sh next-src/tests/run.sh skree_smooth
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 640, 'height': 360}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?skree&nowarm&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
    R = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show;S.manual=true;const g=VZN.engine._gl;for(const k of ['drawElements','drawArrays'])g[k]=()=>{};let dt=1/60;VZN.engine.getDeltaTime=()=>dt*1000;S.onBeforeRenderObservable.add(()=>G.frame(dt));
      let r=5;const rnd=()=>(r=r*16807%2147483647)/2147483647,names=['Hips','Spine','Chest','Neck1','Head','Wing_Arm_L','Wing_Fore_L','Wing_Hand_R','Front_Upper_L','Front_Lower_L','Hind_Upper_R','Hind_Lower_R','Tail1','Tail4'],N=names.map(n=>G.skree.root.getDescendants().find(x=>x.name===n)),V=G.fly.p.constructor,out={};
      const deg=(a,b)=>{const d=Math.min(1,Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w));return 2*Math.acos(d)*57.3};
      for(const m of ['soar','fly','bank','dive','speed','strike','ledge','land','water','fall','flight','settle','rear','run']){G.press(m);for(let i=0;i<30;i++)S.render();const top={};let P=null,W=null,t=.5;const n=m==='rear'||m==='run'?240:700;
        for(let i=0;i<n;i++){dt=[1/60,1/60,1/30,1/55,1/45][Math.floor(rnd()*5)];S.render();t+=dt;
          const c=G.cam.getViewMatrix(),pr=G.cam.getProjectionMatrix(),s=V.TransformCoordinates(G.fly.p,c.multiply(pr)),now={q:[G.carry.rotationQuaternion.clone(),...N.map(x=>x.rotationQuaternion.clone())],s:[s.x*320,s.y*180]};
          if(P){const w=now.q.map((q,k)=>deg(q,P.q[k])/dt),v=[(now.s[0]-P.s[0])/dt,(now.s[1]-P.s[1])/dt];if(W){now.q.forEach((_,k)=>{const j=Math.abs(w[k]-W.w[k]),nm=k?names[k-1]:'BODY';if(!top[nm]||j>top[nm][0])top[nm]=[Math.round(j),+t.toFixed(2),G.body.pose]});const j=Math.hypot(v[0]-W.v[0],v[1]-W.v[1])*dt;if(!top.SCREENpx||j>top.SCREENpx[0])top.SCREENpx=[+j.toFixed(1),+t.toFixed(2),G.body.pose]}W={w,v}}P=now}
        out[m]=Object.entries(top).sort((a,b)=>(b[0]==='SCREENpx'?1e9:b[1][0])-(a[0]==='SCREENpx'?1e9:a[1][0])).slice(0,5).map(x=>x[0]+' '+x[1].join('/'))}
      return out}""")
    for k, v in R.items(): print(f'{k:7}', v)
    # limits: his place on the screen may jump 3 px at most (impacts shake the camera on purpose: strike, rescues, landing, and a little when he bursts in 'speed'), and no bone may snap (a full sprint swings the legs harder than anything else, so it may have 800)
    top = {k: {x.split()[0]: float(x.split()[1].split('/')[0]) for x in v} for k, v in R.items()}
    bad = [k for k, v in top.items() if (k not in ('strike', 'ledge', 'land', 'water', 'fall', 'flight', 'settle') and v['SCREENpx'] > (7 if k == 'speed' else 3)) or max(x for n, x in v.items() if n != 'SCREENpx') > (800 if k == 'run' else 700)]
    print(errs[:3], 'too jerky:', bad); print('RESULT', 'PASS' if not bad and not errs else 'FAIL'); b.close()
