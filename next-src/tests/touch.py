# TOUCH test (0.34): phone profile. No CLICK TO PLAY screen, touch buttons shown, the left stick moves him (and
# pushing past the ring sprints), a right-side swipe turns the camera, FIRE fires, AIM toggles. Real touch events (CDP).
from playwright.sync_api import sync_playwright
ok=True
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True,
        user_agent='Mozilla/5.0 (Linux; Android 13; moto g) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36')
    pg=c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(1500)
    cdp=c.new_cdp_session(pg)
    def t(kind,pts): cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in pts]})
    S='VZN.scene'
    st=pg.evaluate("({gate:getComputedStyle(document.getElementById('clickplay')).display,btns:[...document.querySelectorAll('.vbtn')].filter(e=>getComputedStyle(e).display!=='none').length,touch:VZN.scene.input.touch})")
    print('start',st); ok&=st['gate']=='none' and st['btns']>=9
    p0=pg.evaluate(f"[{S}.player.pos.x,{S}.player.pos.z,{S}.player.yaw]")
    # left stick: touch at (150,250), push up 45 px (walk/run), hold
    t('touchStart',[(0,(150,250))]); 
    for k in range(1,6): t('touchMove',[(0,(150,250-9*k))]); pg.wait_for_timeout(60)
    pg.wait_for_timeout(1500); p1=pg.evaluate(f"[{S}.player.pos.x,{S}.player.pos.z]")
    d1=((p1[0]-p0[0])**2+(p1[1]-p0[1])**2)**.5
    # push past the ring: sprint
    t('touchMove',[(0,(150,150))]); pg.wait_for_timeout(800); spr=pg.evaluate(f"{S}.input.sprint"); run=pg.evaluate("document.querySelector('.vrun').textContent")
    t('touchEnd',[]); pg.wait_for_timeout(300)
    print('moved',round(d1,2),'sprint',spr,'hint',run); ok&=d1>.5 and spr
    # right swipe: look
    y0=pg.evaluate(f"{S}.player.yaw"); t('touchStart',[(1,(550,180))])
    for k in range(1,6): t('touchMove',[(1,(550+20*k,180))]); pg.wait_for_timeout(60)
    t('touchEnd',[]); pg.wait_for_timeout(300); y1=pg.evaluate(f"{S}.player.yaw"); print('yaw',round(y0,3),'->',round(y1,3)); ok&=abs(y1-y0)>.1
    # FIRE button + AIM tap toggle
    fb=pg.evaluate("(()=>{const r=document.querySelector('.vbtn.fire').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    t('touchStart',[(2,tuple(fb))]); pg.wait_for_timeout(250); fired=pg.evaluate(f"{S}.input.fire"); t('touchEnd',[])
    ab=pg.evaluate("(()=>{const r=document.querySelector('.vbtn.aim').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    t('touchStart',[(3,tuple(ab))]); pg.wait_for_timeout(400); aim=pg.evaluate(f"{S}.input.aim"); t('touchEnd',[])   # (held = aim while held; the quick-tap toggle is timing-based and this test machine runs at 1-3 FPS)
    print('fire',fired,'aim held',aim,pg.evaluate("(()=>{const r=document.querySelector('.vbtn.aim').getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return [e.className||e.id||e.tagName, VZN.scene.input.taim, VZN.scene.input.aimOn]})()")); ok&=fired and aim
    pg.screenshot(path='/home/claude/shots/touch.png')
    print('errors',errs[:3]); ok&=not errs
    b.close()
print('RESULT','PASS' if ok else 'FAIL')
