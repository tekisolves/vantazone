# FROM HER BASE AND BACK: every move, asked for the way a finger does it, from standing and from the air. Nothing may jump: not her place, not a bone, not the camera, not the Runner.
# And the wind: in still air every feather lies still; in a breeze they move.   sh next-src/tests/run.sh skree_base
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 640, 'height': 360}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?skree&nowarm&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
    R = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show;S.manual=true;const g=VZN.engine._gl;for(const k of ['drawElements','drawArrays'])g[k]=()=>{};const dt=1/60;VZN.engine.getDeltaTime=()=>dt*1000;const fails=[];S.onBeforeRenderObservable.add(()=>{try{G.frame(dt)}catch(e){if(fails.length<3)fails.push(String(e.stack).slice(0,300))}});
      const all=G.skree.root.getDescendants(),names=['Hips','Spine','Chest','Neck1','Head','Wing_Arm_L','Wing_Fore_L','Wing_Hand_R','Front_Upper_L','Front_Lower_L','Hind_Upper_R','Hind_Lower_R','Tail1','Tail4'],N=names.map(n=>all.find(x=>x.name===n)),out={trips:[],fails};
      const deg=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w)))*57.3,D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
      const run=(label,sec)=>{let P=null,O=null,w={bone:[0],place:[0],cam:[0],man:[0]};const top=(k,v,why)=>{if(v>w[k][0])w[k]=[+v.toFixed(2),why]};for(let i=0;i<sec*60;i++){S.render();const n={q:[G.carry.rotationQuaternion.clone(),...N.map(x=>x.rotationQuaternion.clone())],p:G.carry.position.clone(),c:G.cam.globalPosition.clone(),m:G.hero.root.getAbsolutePosition().clone()},t=(i/60).toFixed(2)+' '+G.body.name+' '+G.S.move;
          if(P){n.q.forEach((q,k)=>{const x=deg(q,P.q[k]);top('bone',x,(k?names[k-1]:'BODY')+' '+t)});n.vp=n.p.subtract(P.p);n.vm=n.m.subtract(P.m);if(O){top('place',D(n.vp,P.vp),t);top('man',D(n.vm,P.vm),t)}top('cam',D(n.c,P.c),t);O=P}P=n}out.trips.push([label,w,G.S.move,G.fly.on])};
      const settle=()=>{G.press('stand');for(let i=0;i<90;i++)S.render()};
      for(const m of ['walk','run','annoyed','rear','roar','sit','bond','follow','stay','sleep']){settle();G.go(m);run('stand > '+m,m==='sleep'?9:5);G.go('stand');run(m+' > stand',4)}
      for(const m of ['takeoff','fly','speed','strike']){settle();G.go(m);run('stand > '+m,5)}
      for(const m of ['stand','walk','bond']){G.press('soar');for(let i=0;i<120;i++)S.render();G.go(m);run('soar > '+m,22)}
      const calm=k=>{G.wind.set(k);G.press('stand');for(let i=0;i<600;i++)S.render();let h=G.body.hackles.all.map(q=>q.bone.rotationQuaternion.clone()),lo=h.map(()=>0);for(let i=0;i<240;i++){S.render();G.body.hackles.all.forEach((q,j)=>{lo[j]=Math.max(lo[j],deg(q.bone.rotationQuaternion,h[j]))})}return +Math.max(...lo).toFixed(2)};
      out.calm=calm('calm');out.breeze=calm('breeze');out.strong=calm('strong');return out}""")
    bad = []
    for l, w, m, f in R['trips']:
        ok = w['bone'][0] < (20 if 'run' in l else 17) and w['place'][0] < (.25 if m in ('takeoff', 'fly', 'speed', 'strike') else .16) and w['cam'][0] < 2.2 and w['man'][0] < .3; bad += [] if ok else [l]
        print(f'{l:18}', '' if ok else '!!', w, m, f)
    print('feathers move (degrees): calm', R['calm'], 'breeze', R['breeze'], 'strong', R['strong']); ok = R['calm'] < 1.5 and R['breeze'] > 3 and R['strong'] > R['breeze']
    errs += R['fails']; print(errs[:3], bad); print('RESULT', 'PASS' if not bad and ok and not errs else 'FAIL'); b.close()
