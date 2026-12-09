from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':1280,'height':720});pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000)
    pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(1500);pg.evaluate("paused=0")
    print('nav tops: walls',pg.evaluate("[...CTOP].filter(t=>t>=99).length"),'climbable',pg.evaluate("[...CTOP].filter(t=>t>0&&t<99).length"))
    # a bot told to go onto a container top
    c=pg.evaluate("""(()=>{for(let y=3;y<MW-3;y++)for(let x=4;x<MW-4;x++)if(cell(x,y)===2&&!cell(x-1,y)&&!cell(x-2,y)&&!cell(x-3,y))return [x,y]})()""")
    x,y=c
    pg.evaluate(f"""(()=>{{const b=bots[0];for(const o of bots.slice(1)){{o.x=1.5;o.y=1.5;o.hp=0}}
      b.x={x}-2.5;b.y={y}+.5;b.z=0;P.x=2;P.y=2;b.state='cover';b.stT=0;b.wait=99;setGoal(b,{y}*MW+{x});window.B=b}})()""")
    pg.wait_for_timeout(200)
    pg.wait_for_function("B.z>.9&&!B.mt",timeout=15000)
    print('bot climbed onto container: z',pg.evaluate("B.z"),'climbs',pg.evaluate("B.climbs"),'cell',pg.evaluate("[B.x|0,B.y|0]"),'target',c)
    # bot drops back down when sent to the floor
    pg.evaluate(f"setGoal(B,{y}*MW+{x}-3)");pg.wait_for_function("B.z<.01&&(B.x|0)<="+str(x-2),timeout=15000);print('bot dropped down: z',pg.evaluate("B.z"))
    # shoot a bot that stands on top: hitbox raised
    pg.evaluate(f"B.x={x}+.5;B.y={y}+.5;B.z=1;B.state='cover';B.goal={y}*MW+{x};B.wait=99;B.hp=500;P.x={x}-3.5;P.y={y}+.5;P.z=P.gz=P.jy=0;snap()")
    pg.evaluate("P.a=Math.atan2(B.y-P.y,B.x-P.x);P.pit=Math.atan2(B.z+.48-.6,Math.hypot(B.x-P.x,B.y-P.y));P.sl[0].ammo=30");pg.wait_for_timeout(100)
    h0=pg.evaluate("B.hp");pg.evaluate("fire()");pg.wait_for_timeout(200);print('shot bot on top: hp',h0,'->',pg.evaluate("B.hp"),'(pd',pg.evaluate("B.pd"),')')
    # full match: bots run around for a while, nobody stuck inside walls
    pg.evaluate("over=true;lvl=1;start()");pg.wait_for_timeout(1200);pg.evaluate("paused=0;P.hp=1e9;P.x=20.5;P.y=20.5")
    pg.wait_for_timeout(15000)
    r=pg.evaluate("""(()=>{let inwall=0,up=0,cl=0;for(const b of bots){if(b.hp<=0)continue;const t=topAt(b.x,b.y);if(t>=99)inwall++;if(b.z>.5)up++;cl+=b.climbs||0}return[inwall,up,cl,bots.filter(b=>b.hp>0).length]})()""")
    print('after 15s: bots inside walls',r[0],'standing up high',r[1],'total climbs',r[2],'alive',r[3])
    print('errs',errs)
