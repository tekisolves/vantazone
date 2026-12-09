from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2500)
    pg.evaluate("PRO.tut=1;lvl=1;for(const k in bots)0");pg.evaluate("start()");pg.wait_for_timeout(2500)
    pg.evaluate("for(const b of bots){b.x=1.5;b.y=1.5}")   # move enemies away so aim assist doesn't interfere with the measurements
    cdp=ctx.new_cdp_session(pg)
    def T(typ,pts):cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in pts]})
    def swipe(x0,y0,dx,dy,n=15):
        T('touchStart',[(1,(x0,y0))])
        for k in range(1,n+1):T('touchMove',[(1,(x0+dx*k/n,y0+dy*k/n))]);pg.wait_for_timeout(16)
        pg.wait_for_timeout(100);T('touchEnd',[])
    a=pg.evaluate("P.a");swipe(450,180,300,0);print('300px swipe turned',round(pg.evaluate("P.a")-a,2),'rad (aim ~1.7)')
    a=pg.evaluate("P.a");swipe(450,180,-300,0);print('swipe back',round(pg.evaluate("P.a")-a,2))
    bb=pg.locator('#ba').bounding_box();ax,ay=bb['x']+bb['width']/2,bb['y']+bb['height']/2
    T('touchStart',[(2,(ax,ay))]);pg.wait_for_timeout(80);T('touchEnd',[]);pg.wait_for_timeout(400);print('tap AIM -> scoped',pg.evaluate("[aimOn,held.a,P.az.toFixed(2)]"))
    a=pg.evaluate("P.a");swipe(450,180,300,0);print('scoped swipe turned',round(pg.evaluate("P.a")-a,2),'(slower)')
    T('touchStart',[(2,(ax,ay))]);pg.wait_for_timeout(80);T('touchEnd',[]);pg.wait_for_timeout(400);print('tap AIM again -> off',pg.evaluate("[aimOn,held.a,P.az.toFixed(2)]"))
    bb=pg.locator('#bf').bounding_box();fx,fy=bb['x']+bb['width']/2,bb['y']+bb['height']/2
    a=pg.evaluate("[P.a,P.shots]");T('touchStart',[(3,(fx,fy))])
    for k in range(1,16):T('touchMove',[(3,(fx-k*8,fy-k*2))]);pg.wait_for_timeout(16)
    pg.wait_for_timeout(300);r=pg.evaluate("[P.a,P.shots]");T('touchEnd',[]);print('drag from FIRE: turned',round(r[0]-a[0],2),'shots fired',r[1]-a[1])
    pg.evaluate("lookStyle=1");a=pg.evaluate("P.a");T('touchStart',[(4,(450,180))])
    for k in range(1,8):T('touchMove',[(4,(450+k*7,180))]);pg.wait_for_timeout(16)
    pg.wait_for_timeout(700);print('STICK style turned',round(pg.evaluate("P.a")-a,2));T('touchEnd',[]);pg.evaluate("lookStyle=0")
    T('touchStart',[(2,(ax,ay))]);pg.wait_for_timeout(80);T('touchEnd',[]);pg.wait_for_timeout(200)
    pg.evaluate("over=true");pg.evaluate("start()");pg.wait_for_timeout(2500);print('new match clears scope',pg.evaluate("[aimOn,held.a,held.f]"))
    pg.set_viewport_size({'width':360,'height':780});pg.wait_for_timeout(500);print('portrait -> paused',pg.evaluate("paused"))
    print('errs',errs);b.close()
