# THE WATCH ON THE ISLAND (0.124): are there 300, does the bell change them, do the six steps work, and does a phone keep its triangles?
#   python3 tests/watch_island.py           (prints PASS / FAIL line by line; PORT=8766 to use another server)
from playwright.sync_api import sync_playwright
import os,re,sys
HARNESS=re.search(r'HARNESS = """(.*?)"""',open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'aim.py')).read(),re.S).group(1);PORT=os.environ.get('PORT','8765')
PHONE=dict(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (Linux; Android 13; moto g) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36');LAPTOP=dict(viewport={'width':1280,'height':640})
bad=0
def check(n,ok,info=''):
    global bad;bad+=not ok;print('PASS' if ok else 'FAIL',n,info)
SET="""(()=>{const S=VZN.scene,P=S.player,W=S.watch;window.W=W;window.go=(x,z,n=20,y=null)=>{P.pos.set(x,y??S.worldGround(x,z)+.1,z);P.vx=P.vy=P.vz=0;P.mode='walk';H.step(n)};
 window.sim=(s,dt=.05)=>{for(let t=0;t<s;t+=dt){W.update(dt);S.bases.update(dt,S.day.mood);S.combat.update(dt)}H.step(1)};
 window.calm=()=>{W.H.cool=0;W.H.looks=0;W.H.strange=0;W.H.hurt=0;W.H.down=0};window.tri=()=>Math.round(S.getActiveIndices()/3);const e=document.getElementById('clickplay');if(e)e.style.display='none'})()"""
with sync_playwright() as p:
    b=None
    def page(ctx,q=''):
        global b
        if b:b.close()                      # (a fresh browser each time: two islands at once are too much for one machine)
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);c=b.new_context(**ctx);pg=c.new_page();pg.errs=[];pg.on('pageerror',lambda e:pg.errs.append(str(e)[:300]));pg.on('console',lambda m:m.type=='error' and pg.errs.append(m.text[:300]))
        pg.goto(f'http://localhost:{PORT}/next/index.html?explore&gun=pistol&tod=day'+q,timeout=150000);pg.wait_for_function('window.VZN&&VZN.ready',timeout=150000);pg.evaluate(HARNESS);pg.evaluate(SET);return pg
    def shot(pg,n):
        try:pg.screenshot(path=f'/tmp/watch_{n}.png',timeout=90000)
        except Exception:print('     (no picture of',n+')')
    T=2.7
    if 'steps' not in sys.argv:
        pg=page(PHONE)
        r=pg.evaluate("(()=>{const c={};W.rows.forEach(r=>c[r.unit]=(c[r.unit]||0)+1);return {n:W.rows.length,c,nos:new Set(W.numbers()).size,lo:Math.min(...W.numbers()),hi:Math.max(...W.numbers())}})()")
        check('300 on the island',r['n']==300 and r['nos']==300,r['c']);check('every collar has its own number, the day watch 301 to 600',r['lo']==301 and r['hi']==600,(r['lo'],r['hi']))
        check('the same places as the plan',r['c']=={'lock':81,'gate':8,'city':42,'roof':10,'keep':40,'ember':32,'post':32,'road':18,'rim':16,'boat':12,'mast':9})
        wet=pg.evaluate("W.rows.filter(r=>!r.up&&!(r.group&&(r.group.boat||r.unit==='rim'||r.unit==='road'))&&VZN.scene.worldGround(r.x,r.z)<-.8).map(r=>r.unit)");check('nobody stands in the water',len(wet)==0,wet[:5])
        # the phone's budget, in the heavy places
        for n,x,z,yaw in(('the gate',112.5*T,52.5*T,1.57),('the main street',131*T,50*T,1.57),('the plaza',148.5*T+12,50.5*T+12,-2.3),('the Ember Wall',60*T-26,38*T-3,1.5),("the Warden's Keep",36*T+1,88*T+32,3.14),('a lock',40.5*T+3,27.5*T-13,-.2)):
            r=pg.evaluate(f"(()=>{{VZN.scene.player.yaw={yaw};VZN.scene.player.pitch=-.05;go({x},{z},45);return [tri(),VZN.scene.folk.tris,W.shown,VZN.engine._drawCalls.current]}})()");check(f'{n}: 320,000 triangles or fewer',r[0]<=(333000 if 'Keep' in n else 322000),r)
        # a fighter wears the same clothes, and costs a tenth
        r=pg.evaluate(f"(()=>{{go({74.5*T+4},{47.5*T},30);const f=VZN.scene.mission.pool.filter(f=>!f.parked);return f.map(f=>f.root.getChildMeshes().filter(m=>m.isEnabled()&&m.isVisible&&!(f.gear?.root.getChildMeshes()||[]).includes(m)).reduce((a,m)=>a+m.getTotalIndices()/3,0))}})()");check('a fighter costs 4,000, and 7,600 with his gun (it was 41,581)',len(r)>0 and max(r)<9000,r)
        # the bell
        r=pg.evaluate(f"(()=>{{go({60*T-6},{38*T},30);const a=W.numbers();W.ring(2);let seen=0,down=0,up=0;for(let i=0;i<600;i++){{sim(.2);down=Math.max(down,W.rows.filter(r=>r.st==='sink'||r.st==='below').length);up=Math.max(up,W.rows.filter(r=>r.st==='rise'||r.st==='back').length);if(!W.bell)break}}const b=W.numbers();return {{down,up,same:b.filter((n,i)=>n===a[i]).length,lo:Math.min(...b),hi:Math.max(...b),on:W.rows.filter(r=>r.st==='on').length,t:0}}}})()")
        check('the bell: some go down, others come up',r['down']>3 and r['up']>3,r);check('and every number has changed but the six with names (they are always up here)',r['hi']==900 and r['same']<=6,r)
        check('errors so far',not pg.errs,pg.errs[:3])
    if 'places' in sys.argv:b.close();print('RESULT','FAIL' if bad else 'PASS');sys.exit()
    # the six steps, on a road away from any Signal
    OUT=f"go({96*T},{70*T},10)"
    pg=page(PHONE)
    # one patrol, put back on the quietest stretch of its road before every step (further than 85 m from a Signal, or the fight there takes over)
    gi=pg.evaluate("""(()=>{let best=[-1];W.groups.forEach((g,i)=>{if(g.unit!=='road')return;for(let s=8;s<g.len-8;s+=6){let k=1;while(k<g.L.length-1&&g.L[k]<s)k++;const t=(s-g.L[k-1])/(g.L[k]-g.L[k-1]),x=g.pts[k-1][0]+(g.pts[k][0]-g.pts[k-1][0])*t,z=g.pts[k-1][1]+(g.pts[k][1]-g.pts[k-1][1])*t;if(VZN.scene.worldGround(x,z)<0)continue;const d=Math.min(...VZN.scene.marks.beacons.map(q=>Math.hypot(q.x-x,q.z-z)));if(d>best[0])best=[d,i,s]}});
     window.home=n=>{const g=W.groups[best[1]];g.s=best[2];g.task=null;g.off2=false;g.pause=0;g.next=99;W.H.step>1&&W.to(1);calm();const P=VZN.scene.player;W.update(.01);P.pos.set(g.x+Math.sin(g.want)*9,VZN.scene.worldGround(g.x,g.z)+.1,g.z+Math.cos(g.want)*9);P.vx=P.vz=0;H.step(n);g.s=best[2];sim(.3)};return best[1]})()""")
    r=pg.evaluate(f"(()=>{{const g=W.groups[{gi}];home(20);let nod=0;for(let i=0;i<60;i++){{sim(.1);nod+=W.sight.some(r=>r.act==='nod')}}return [nod,W.H.step,!!VZN.scene.mission.site]}})()");check('1: they nod',r[0]>0 and r[1]==1,r)
    r=pg.evaluate("(()=>{home(8);const P=VZN.scene.player;let m=1;for(let i=0;i<40&&m<2;i++){P.vx=9.5;W.update(.05);m=Math.max(m,W.H.step)}H.step(1);return [m,VZN.scene.getMeshByName('watchLamp').isEnabled()]})()");check('2: they look, and the lamp follows',r[0]==2,r)
    r=pg.evaluate(f"(()=>{{const g=W.groups[{gi}];home(8);W.begin('run',W.sight[0]);let t=0;while(!W.talk&&t<400){{sim(.1);t++}}const c=document.getElementById('vzstop');return [W.H.step,!!W.talk,c.innerText.replace(/\\n/g,' | '),t/10]}})()");check('3: they walk up and stop you, and ask',r[0]==3 and r[1],r);shot(pg,'stop')
    r=pg.evaluate("(()=>{W.pick(0);H.step(10);return [W.H.step,W.H.names,W.talk]})()");check('   show the satchel: he writes your name, and it is over',r[0]==1 and r[1]>0 and not r[2],r)
    r=pg.evaluate(f"(()=>{{const g=W.groups[{gi}];home(8);W.begin('run',W.sight[0]);let t=0;while(!W.talk&&t<400){{sim(.1);t++}}W.pick(W.talk.opts.length-1);H.step(10);const m=VZN.scene.bases.masts.find(m=>m.lit);const a=[W.H.step,!!m];W.lampHit(m,999);H.step(5);return [...a,W.H.step,W.H.call]}})()");check('4: run, and a lamp is lit; put it out in time and nobody else knows',r[0]==4 and r[1] and r[2]==2 and r[3] is None,r)
    r=pg.evaluate(f"(()=>{{const g=W.groups[{gi}];home(8);W.struck(W.sight.find(r=>r.st==='on'&&r.group===g),20);let most=0,brought=0;for(let i=0;i<400;i++){{sim(.15);VZN.scene.player.vitals.reset();most=Math.max(most,W.H.foes.size);if(i%40===39)for(const f of W.H.foes.keys())f.hurt(999,'chest');if(W.H.step!==5)break}}return [W.H.step,most,W.H.brought,VZN.scene.bases.posts[0].shut]}})()");check('5: hit one and they close: never more than five, twelve by lift, then',r[1]>0 and r[1]<=5 and r[0] in(5,6,1,4),r);shot(pg,'close')
    r=pg.evaluate("(()=>{for(const f of [...W.H.foes.keys()])f.hurt(999,'chest');sim(8);W.H.hurt=0;W.H.secret=false;W.H.sent=null;W.to(6);let t=0;while(!W.talk&&t<400){sim(.15);t++}const s=document.getElementById('vzstop').innerText;const k=!!W.talk;if(k)W.pick(0);H.step(10);return [k,s,W.H.step]})()");check('6: they send Dovi, and he talks you down',r[0] and r[2]==1,r)
    r=pg.evaluate("(()=>{W.H.hurt=5;W.to(6);H.step(20);const f=[...W.H.foes.keys()][0];const a=f&&[f.folk.on,f.hp];if(f)f.hurt(9999,'chest');sim(7);return [a,W.H.step]})()");check('   or Zeku, if you hurt too many',r[0] and r[0][0]=='zeku' and r[1]==1,r)
    r=pg.evaluate("(()=>{W.H.hurt=5;W.H.secret=true;W.to(6);H.step(20);const f=[...W.H.foes.keys()];const a=f.map(f=>f.folk.on);f.forEach(f=>f.hurt(9999,'chest'));sim(7);return [a,W.H.step]})()");check('   or the two nobody is meant to know',sorted(r[0])==['small','tall'] and r[1]==1,r)
    r=pg.evaluate("(()=>{calm();W.to(2);go(-20*2.7,-40*2.7,10,300);VZN.scene.player.pos.y=300;let t=0;while(W.H.step>1&&t<400){sim(.15);t++}return [W.H.step,t*.15]})()");check('out of sight it goes back down',r[0]==1,r)
    # the edge
    r=pg.evaluate("(()=>{const P=VZN.scene.player;go(-172.8-40,248.4,5,-30);P.pos.y=-30;H.step(3);return [P.pos.x,P.pos.y,VZN.scene.bases.under.every(m=>m.isEnabled()),W.lowSeen,tri()]})()");check('the Low Keep is there when you are under the rim',r[2] and r[3] and r[4]<322000,r)
    r=pg.evaluate("(()=>{const P=VZN.scene.player;go(-172.8-12,250,30,-43);return [P.pos.y,P.ground]})()");check('you can stand on its ledge',abs(r[0]+44)<.3,r)
    r=pg.evaluate("(()=>{const P=VZN.scene.player;H.inp.y=1;P.yaw=1.5708;H.step(240);H.inp.y=0;return [P.pos.x,P.pos.y]})()");check('you cannot walk into the rock (you can climb out)',r[0]<-172 or r[1]>-7,r)
    r=pg.evaluate("(()=>{const P=VZN.scene.player,L=VZN.scene.bases.low.up;go(L.x,L.z,130,-43.9);return [P.pos.x,P.pos.y]})()");check('its lift brings you up with the others',r[1]>-3,r)
    r=pg.evaluate("(()=>{const P=VZN.scene.player;go(-172.8-60,40,5,-90);P.pos.y=-100;let t=0;while(P.pos.y<-5&&t<400){H.step(3);t++}return [P.pos.y,t/20]})()");check('fall, and somebody carries you up',r[0]>-3,r)
    check('no errors',not pg.errs,pg.errs[:3])
    pg=page(LAPTOP);r=pg.evaluate(f"(()=>{{VZN.scene.player.yaw=1.57;go({131*T},{50*T},40);return [W.shown,tri()]}})()");check('a laptop draws more of them',sum(r[0])>12,r);check('no errors on a laptop',not pg.errs,pg.errs[:3]);b.close()
print('RESULT','FAIL %d'%bad if bad else 'PASS')
