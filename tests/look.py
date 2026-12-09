from playwright.sync_api import sync_playwright
import sys
page=sys.argv[1] if len(sys.argv)>1 else 'index.html'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8765/'+page);pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1;lvl=1");pg.evaluate("start()");pg.wait_for_timeout(2500)
    cdp=ctx.new_cdp_session(pg)
    def T(typ,pts):cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in pts]})
    a0=pg.evaluate("[P.a,P.pit]")
    # right thumb: look stick drag right+up, hold 1s
    T('touchStart',[(1,(600,220))]);pg.wait_for_timeout(50)
    for k in range(10):T('touchMove',[(1,(600+k*6,220-k*3))]);pg.wait_for_timeout(16)
    pg.wait_for_timeout(1000);a1=pg.evaluate("[P.a,P.pit,look.id,look.dx,look.dy]");T('touchEnd',[])
    print('look stick: before',a0,'after',a1)
    # AIM button hold + look at same time
    box=pg.locator('#ba').bounding_box() if pg.locator('#ba').count() else None
    print('aim btn',box)
    if box:
        ax,ay=box['x']+box['width']/2,box['y']+box['height']/2
        T('touchStart',[(2,(ax,ay))]);pg.wait_for_timeout(400)
        T('touchStart',[(2,(ax,ay)),(3,(560,150))]);pg.wait_for_timeout(30)
        for k in range(10):T('touchMove',[(2,(ax,ay)),(3,(560+k*6,150))]);pg.wait_for_timeout(16)
        pg.wait_for_timeout(800);print('aim+look',pg.evaluate("[P.az,P.a,held.a,look.id]"));T('touchEnd',[])
    # move stick + look stick together
    T('touchStart',[(4,(120,250))]);T('touchStart',[(4,(120,250)),(5,(620,200))])
    for k in range(10):T('touchMove',[(4,(120,250-k*5)),(5,(620+k*5,200))]);pg.wait_for_timeout(16)
    pg.wait_for_timeout(800);print('move+look',pg.evaluate("[P.spd,P.a,joy.id,look.id]"));T('touchEnd',[])
    print('errs',errs[:5]);b.close()
