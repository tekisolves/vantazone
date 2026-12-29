# THE PAINTED TOWN IN THE REAL GAME (0.123): the ropes, beams and lines of the street can be used in Explore, a fallen house takes its share with it and brings it back, houses are drawn whole,
# and a phone stays inside its budget of triangles. usage: tests/run.sh ink_town
from playwright.sync_api import sync_playwright
bad=[]
def ok(n,c,x=''): print(('ok   ' if c else 'FAIL ')+n,x); bad.append(n) if not c else None
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':320,'height':180}); err=[]; pg.on('pageerror',lambda e:err.append(str(e)[:200])); pg.on('console',lambda m:err.append(m.text[:200]) if m.type=='error' or 'INVALID' in m.text else None)
    pg.goto('http://localhost:8765/next/index.html?explore&notitle&q=low&phone&tod=dusk'); pg.wait_for_function('window.VZN&&VZN.ready',timeout=200000)
    pg.evaluate("()=>{VZN.engine.stopRenderLoop();window.fr=async n=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(()=>{VZN.engine.beginFrame();VZN.scene.render();VZN.engine.endFrame();r()}))};const S=VZN.scene;for(const f of S.combat.foes)f.parked=true}")
    H=pg.evaluate("VZN.scene.ink.dress.hangs.map(h=>h.kind)"); ok('everything to hang on is there',H.count('bar')>=8 and H.count('rope')>=4 and H.count('line')>=5,(H.count('bar'),H.count('rope'),H.count('line')))
    for kind in ('bar','rope','line'):
        r=pg.evaluate("""async k=>{const S=VZN.scene,P=S.player,h=S.ink.dress.hangs.find(q=>q.kind===k&&(k!=='line'||q.stiff)),V=h.at||h.a.add(h.b).scale(.5);let best='';for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){P.swing.on=null;P.mode='walk';const low=k==='bar'?2.05:k==='rope'?h.len*.55+1:-1.1;P.pos.set(V.x-dx*1.1,V.y-low,V.z-dz*1.1);P.vx=dx*5;P.vz=dz*5;P.vy=2;P.yaw=P.bodyYaw=Math.atan2(dx,dz);P.ground=false;P.air=.3;S.input.move.y=1;for(let i=0;i<14;i++){await fr(1);if(/swing|line/.test(P.mode)){best=P.mode;break}}if(best)break}const m=best;P.swing.on=null;P.mode='walk';return m}""",kind); ok('he can hold a '+kind,r==('line' if kind=='line' else 'swing'),r)
    r=pg.evaluate("""async()=>{const S=VZN.scene,I=S.ink,w=S.ink.dress,b=S.town.bld.find(q=>I.added.some(c=>{const x=(c.x0+c.x1)/2,z=(c.z0+c.z1)/2;return x>q.col.x0-2&&x<q.col.x1+2&&z>q.col.z0-2&&z<q.col.z1+2}));const n=()=>[w.all.reduce((s,m)=>s+(m.getTotalIndices()||0),0),S.worldCols.length],a=n();I.under(b.col,true);const c=n();I.under(b.col,false);const d=n();return [a,c,d]}"""); ok('a fallen house takes its eaves and banners along, and brings them back',r[1][0]<r[0][0] and r[1][1]<r[0][1] and r[2]==r[0],r)
    for n,(x,z,yaw) in {'street':(371.6,133,1.57),'plaza':(392,126,1.9),'field':(250,141.8,-1.2),'hills':(160,70,-2.4)}.items():
        t=pg.evaluate("async([x,z,yaw])=>{const S=VZN.scene,P=S.player;P.pos.set(x,S.worldGround(x,z),z);P.vx=P.vy=P.vz=0;P.yaw=P.bodyYaw=yaw;P.pitch=.03;await fr(8);const h=S.town.bld.map(b=>new Set(b.insts.map(i=>i.isEnabled(false))).size);return [S.getActiveIndices()/3|0,Math.max(...h)]}",[x,z,yaw]); ok(f'{n}: within budget, houses whole',t[0]<=320000 and t[1]==1,t)
    ok('no errors, no complaints from the chip',not err,err[:3]); b.close()
print('RESULT','PASS' if not bad else 'FAIL '+str(bad))
