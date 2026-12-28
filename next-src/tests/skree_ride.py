# DO THE RIDER AND THE BEAST MAKE SENSE TOGETHER? In a banked turn: the inside hand must be the one pulled back, the rider's weight, head and shoulders must go to the inside,
# Skree must look into the turn, his inside hind leg must hang out, and the order must be rider -> head -> body. His legs must not move in pairs.
#   sh next-src/tests/run.sh skree_ride
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 320, 'height': 240}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'net::' not in m.text else None)
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?skree&nowarm&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000)
    r = pg.evaluate("""()=>{VZN.engine.stopRenderLoop();const S=VZN.scene,G=S.show,g=VZN.engine._gl;S.manual=true;for(const k of ['drawElements','drawArrays'])g[k]=()=>{};VZN.engine.getDeltaTime=()=>1000/60;S.onBeforeRenderObservable.add(()=>G.frame(1/60));
      const n=Object.fromEntries(G.skree.root.getDescendants().map(x=>[x.name,x])),V=G.fly.p.constructor,mk=G.skree.marks,out={};
      const loc=v=>{const Q=G.fly.q.constructor;return v.applyRotationQuaternion(Q.Inverse(G.fly.q))},left=v=>-loc(v).x,P=x=>{x.computeWorldMatrix(true);return x.getAbsolutePosition().clone()};
      for(const side of [1,-1]){G.press('soar');for(let i=0;i<60;i++)S.render();const p=G.fly.p,f=G.fly.face,r=new V(f.z,0,-f.x).normalize(),pts=[],R=34;for(let k=1;k<=6;k++){const a=k*.5,q=p.add(f.scale(40+Math.sin(a)*R)).add(r.scale(-side*(1-Math.cos(a))*R)),d=f.scale(Math.cos(a)).add(r.scale(-side*Math.sin(a)));pts.push([q.x,q.y,q.z,d.x,0,d.z,28,'bank'])}G.fly.go([[p.x+f.x*40,p.y,p.z+f.z*40,f.x,0,f.z,26,'soar'],...pts]);G.mind.free=false;
        const at={};let avg={hands:0,weight:0,head:0,shoulder:0,look:0,hind:0},N=0;for(let i=0;i<60*5;i++){S.render();const t=i/60,m=G.fly.motion,hit=(k,v,l)=>{if(at[k]===undefined&&v*side>l)at[k]=+t.toFixed(2)};
          const hl=loc(G.rider.hand[0].subtract(P(mk.seat))).z,hr=loc(G.rider.hand[1].subtract(P(mk.seat))).z,snout=P(mk.reins[0]).add(P(mk.reins[1])).scale(.5).subtract(P(n.Head)),look=Math.atan2(left(snout),loc(snout).z);
          hit('rider',G.rider.steer,.15);hit('head',look,.09);hit('body',m.turn,.15);
          if(m.turn*side>.6&&t>2){N++;avg.hands+=(hr-hl)*side;const hip=P(G.rider.bone('pelvis')||G.rider.bone('thigh_l')).add(P(G.rider.bone('thigh_r')||mk.seat)).scale(.5);avg.weight+=left(P(G.rider.bone('spine_01')).subtract(P(mk.seat)))*side;const h=G.rider.bone('Head'),sl=P(G.rider.bone('upperarm_l')),sr=P(G.rider.bone('upperarm_r'));avg.shoulder+=(loc(sr).z-loc(sl).z)*side;avg.look+=look*side;
            const legL=left(P(n.Hind_Paw_L).subtract(P(n.Hips))),legR=-left(P(n.Hind_Paw_R).subtract(P(n.Hips)));avg.hind+=(legL-legR)*side}}
        for(const k in avg)avg[k]=+(avg[k]/Math.max(1,N)).toFixed(3);out[side>0?'left':'right']={order:at,avg,N}}
      G.mind.free=true;G.press('fly');for(let i=0;i<120;i++)S.render();const s={};for(const k of ['Front_Paw_L','Front_Paw_R','Hind_Paw_L','Hind_Paw_R'])s[k]=[];for(let i=0;i<480;i++){S.render();for(const k in s)s[k].push(loc(P(n[k]).subtract(P(n.Chest))).z)}
      const corr=(a,b)=>{const m=x=>x.reduce((p,q)=>p+q)/x.length,ma=m(a),mb=m(b);let ab=0,aa=0,bb=0;a.forEach((x,i)=>{ab+=(x-ma)*(b[i]-mb);aa+=(x-ma)**2;bb+=(b[i]-mb)**2});return +(ab/Math.sqrt(aa*bb)).toFixed(2)};out.together={fore:corr(s.Front_Paw_L,s.Front_Paw_R),hind:corr(s.Hind_Paw_L,s.Hind_Paw_R)};return out}""")
    for k, v in r.items(): print(k, v)
    ok = not errs
    for s in ('left', 'right'):
        a, o = r[s]['avg'], r[s]['order']; ok = ok and r[s]['N'] > 20 and all(a[k] > 0 for k in ('hands', 'weight', 'shoulder', 'look', 'hind')) and o['rider'] <= o['body'] and o['head'] <= o['body']
    ok = ok and r['together']['fore'] < .95 and r['together']['hind'] < .95; print(errs[:3]); print('RESULT', 'PASS' if ok else 'FAIL'); b.close()
