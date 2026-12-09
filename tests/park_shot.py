from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True);pg=ctx.new_page()
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000);pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(1500)
    c=pg.evaluate("""(()=>{for(let y=3;y<MW-3;y++)for(let x=3;x<MW-4;x++)if(cell(x,y)===2&&!cell(x-1,y)&&!cell(x-2,y)&&cell(x+1,y)===2)return [x,y]})()""")
    x,y=c;pg.evaluate(f"paused=0;P.x={x}-.3;P.y={y}+.5;P.a=0;P.pit=-.25;snap()")
    cdp=ctx.new_cdp_session(pg);bb=pg.locator('#bj').bounding_box();X,Y=bb['x']+bb['width']/2,bb['y']+bb['height']/2
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':X,'y':Y,'id':3}]});pg.wait_for_timeout(80);cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    pg.wait_for_timeout(200);pg.screenshot(path='climb_mid.png');pg.wait_for_function('!P.mt&&P.jy===0',timeout=8000)
    pg.evaluate("P.a=Math.PI*.9;P.pit=-.15");pg.wait_for_timeout(300);print('phone JUMP climbs: z',pg.evaluate("P.z"));pg.screenshot(path='climb_top.png')
