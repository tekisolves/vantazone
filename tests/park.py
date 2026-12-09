from playwright.sync_api import sync_playwright
import sys
FIND="""((T)=>{for(let y=3;y<MW-3;y++)for(let x=3;x<MW-4;x++){if(cell(x,y)!==T)continue;
  if(!cell(x-1,y)&&!cell(x-2,y)&&cell(x+1,y)===T)return [x,y];}return null})"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':1280,'height':720});pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000)
    pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(1500)
    pg.evaluate("paused=0;for(const b of bots){b.x=1.5;b.y=1.5;b.cd=99;b.hp=0}")
    def settle():
        pg.wait_for_timeout(150);pg.wait_for_function('!P.mt&&P.jy===0&&P.jv===0',timeout=8000)
    def place(x,y,a=0):pg.evaluate(f"P.x={x};P.y={y};P.a={a};P.vx=P.vy=0;P.z=P.gz=P.jy=0;P.jv=0;P.mt=null;snap()")
    for T,name in [(2,'container'),(3,'crates'),(1,'barrier')]:
        c=pg.evaluate(FIND+f"({T})")
        if not c:print(name,'none found');continue
        x,y=c;place(x-.75+0.0,y+.5,0);pg.wait_for_timeout(100)
        pg.evaluate("jump()");settle()
        print(name,'height',pg.evaluate(f"topAt({x}+.5,{y}+.5)"),'-> after JUMP z',round(pg.evaluate("P.z"),2),'mantles',pg.evaluate("P.mantles"),'pos',pg.evaluate("[P.x.toFixed(2),P.y.toFixed(2)]"))
    # walk off and drop
    c=pg.evaluate(FIND+"(2)");x,y=c;place(x-.75,y+.5,0);pg.evaluate("jump()");settle()
    pg.evaluate("P.a=Math.PI");pg.keyboard.down('KeyW');pg.wait_for_timeout(600);z1=pg.evaluate("P.z");pg.keyboard.up('KeyW');settle()
    print('walked off: z',round(z1,2),'-> landed',round(pg.evaluate("P.z"),2),'x',round(pg.evaluate("P.x"),2))
    # air grab: jump in open then push into ledge
    place(x-1.3,y+.5,0);pg.keyboard.down('KeyW');pg.wait_for_timeout(120);pg.evaluate("P.jbuf=.14");pg.wait_for_timeout(200);settle();pg.keyboard.up('KeyW')
    print('run + jump at container: z',round(pg.evaluate("P.z"),2))
    # tall wall not climbable
    bld=pg.evaluate("""(()=>{for(let y=3;y<MW-3;y++)for(let x=4;x<MW-4;x++)if(cell(x,y)===4&&!cell(x-1,y)&&!cell(x-2,y))return [x,y]})()""")
    place(bld[0]-.75,bld[1]+.5,0);pg.evaluate("jump()");settle();print('building: z',round(pg.evaluate("P.z"),2),'(should stay 0)')
    # coyote time + buffer
    place(x-.75,y+.5,0);pg.evaluate("jump()");settle()
    pg.evaluate("P.a=Math.PI;P.vx=-3");pg.keyboard.down('KeyW')
    pg.wait_for_function("P.jy>0.005",timeout=3000);pg.evaluate("jump()");pg.wait_for_timeout(50);pg.keyboard.up('KeyW')
    print('coyote: jumped after leaving edge',pg.evaluate("P.jv>0||P.jumps>0"))
    # shoot over cover from high ground
    pg.evaluate("for(const b of bots){b.hp=0}")
    place(x+.5,y+.5,0);pg.evaluate("P.z=P.gz=1;P.jy=0;snap()")   # on the container
    print('stand on container z',pg.evaluate("[P.z,groundAt(P.x,P.y,P.z)]"))
    # bot LOS from far below: target over the container
    r=pg.evaluate(f"(()=>{{cast({x-3}+.5,{y}+.5,1,0,.6,(1.45-.6)/3);return RD}})()");print('3D ray from ground to player on top: RD',round(r,2),'dist 3 -> sees',r>=2.99)
    r=pg.evaluate(f"(()=>{{cast({x-3}+.5,{y}+.5,1,0);return RD}})()");print('flat ray stops at the container',round(r,2))
    print('errs',errs)
    # lab: walls not climbable
    pg.evaluate("over=true;lvl=3;start()");pg.wait_for_timeout(2000);pg.evaluate("paused=0")
    print('lab security wall top',pg.evaluate("topAt(10.5,33.5)"),'lab crate',pg.evaluate("topAt(12.5,36.5)"))
    print('errs',errs)
