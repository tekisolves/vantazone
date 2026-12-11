# 2.9.2 wall climb: every building in the arena can be climbed onto its roof by the player (hold forward + jump);
# letting go drops you, jump kicks you off the wall; bots never end up on a building.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':960,'height':540});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000)
    pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(1500)
    pg.evaluate("paused=0;for(const b of bots){b.cd=99}")
    # tall town buildings with two open cells in front (west side)
    blds=pg.evaluate("""(()=>{const r=[];for(let y=3;y<MW-3;y++)for(let x=4;x<MW-4;x++)if(cell(x,y)===4&&!cell(x-1,y)&&!cell(x-2,y)&&topAt(x+.5,y+.5)>1.5&&district(x,y)!=2)r.push([x,y,topAt(x+.5,y+.5)]);return r.slice(0,3)})()""")
    def place(x,y,a=0):pg.evaluate(f"P.x={x};P.y={y};P.a={a};P.vx=P.vy=0;P.z=P.gz=P.jy=0;P.jv=0;P.mt=null;P.cl=null;snap()")
    def wait(js,ms=8000):pg.wait_for_function(js,timeout=ms)
    res=[]
    for x,y,top in blds:
        place(x-.6,y+.5,0);pg.wait_for_timeout(100)
        pg.keyboard.down('KeyW');pg.evaluate("jump()")
        wait("!P.cl&&!P.mt&&P.jy===0&&P.z>1",9000);pg.keyboard.up('KeyW')
        res.append([round(top,2),round(pg.evaluate("P.z"),2),pg.evaluate("Math.floor(P.x)")==x])
    print('climbed onto roofs [top, z, on the building cell]:',res)
    ok1=all(abs(a-b2)<.02 and c for a,b2,c in res) and len(res)>0
    # let go halfway: drop back to the street
    x,y,top=blds[0];place(x-.6,y+.5,0);pg.keyboard.down('KeyW');pg.evaluate("jump()");wait("P.cl&&P.z>.6");pg.keyboard.up('KeyW')
    wait("!P.cl&&P.jy===0&&P.jv===0");z=pg.evaluate("P.z");print('let go: landed z',round(z,2));ok2=z<.05
    # kick off: jump while climbing pushes you away from the wall
    place(x-.6,y+.5,0);pg.keyboard.down('KeyW');pg.evaluate("jump()");wait("P.cl&&P.z>.5");pg.evaluate("window._k=null;P.jbuf=.14;const f=()=>{if(!P.cl&&_k===null)_k=[true,P.vx<0];else if(_k===null)requestAnimationFrame(f)};f()");wait("_k!==null",3000)
    k=pg.evaluate("_k");pg.keyboard.up('KeyW');wait("P.jy===0&&P.jv===0");print('kick off [off wall, moving away]:',k);ok3=k[0] and k[1]
    # plain jump at the wall without holding forward: grab and drop (the old park test still holds)
    place(x-.6,y+.5,0);pg.evaluate("jump()");pg.wait_for_timeout(400);wait("!P.cl&&P.jy===0&&P.jv===0");z=pg.evaluate("P.z");print('tap jump, no forward: z',round(z,2));ok4=z<.05
    # bots: run the match 20 s, no bot ever on a building cell
    pg.evaluate("for(const b of bots)b.cd=0;place=0;window._onB=0;setInterval(()=>{for(const b of bots)if(b.hp>0&&cell(Math.floor(b.x),Math.floor(b.y))===4)_onB++},100)")
    pg.evaluate("P.x=-50");pg.wait_for_timeout(20000)
    nb=pg.evaluate("_onB");print('bot samples on a building:',nb);ok5=nb==0
    print('errs',errs);print('RESULT','PASS' if ok1 and ok2 and ok3 and ok4 and ok5 and not errs else 'FAIL')
