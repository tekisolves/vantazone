# 0.29.1: sprint-jump on a phone (touch stick + look + JUMP button) and a controller (L3 latch + right stick + A).
from playwright.sync_api import sync_playwright
S="(()=>{const P=VZN.scene.player;return [+Math.hypot(P.vx,P.vz).toFixed(1),P.ground,+P.vy.toFixed(1),!!VZN.scene.input.sprint]})()"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    res=[]
    # PHONE: real touches through the browser (CDP Input.dispatchTouchEvent makes the pointer events the game listens to):
    # left thumb pushes the stick far forward (sprint), right thumb drags to turn, then a third finger taps JUMP
    # (0.46: was synthetic TouchEvents and the old '.tbtn' buttons, which the game hasn't used since 0.43: the test had been failing, not the game)
    ctx=b.new_context(viewport={'width':800,'height':400},has_touch=True,is_mobile=True); pg=ctx.new_page()
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low'); pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000); pg.wait_for_timeout(1500)
    cdp=ctx.new_cdp_session(pg); T=lambda t,pts: cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,x,y in pts]})
    T('touchStart',[(1,120,300)]); T('touchEnd',[]); pg.wait_for_timeout(300)          # (the first touch switches the touch controls on)
    T('touchStart',[(1,120,300)]); T('touchMove',[(1,120,190)]); T('touchStart',[(1,120,190),(2,600,200)]); pg.wait_for_timeout(1200)
    T('touchMove',[(1,120,190),(2,640,200)]); bef=pg.evaluate(S)
    jb=pg.evaluate("(()=>{const r=document.querySelector('.vbtn.jump').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    T('touchStart',[(1,120,190),(2,640,200),(3,jb[0],jb[1])]); pg.wait_for_timeout(40); T('touchEnd',[(1,120,190),(2,640,200)])
    pg.wait_for_timeout(120); aft=pg.evaluate(S); j=(not aft[1]) and aft[2]>1; res.append(j); print('PHONE sprint+turn+JUMP',bef,aft,'JUMPED' if j else 'NO JUMP'); ctx.close()
    # CONTROLLER: click L3 once (latch), push stick forward + turn with right stick, press A
    pg=b.new_page(viewport={'width':640,'height':360}); pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low'); pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate("""(()=>{const B=()=>({pressed:false,value:0});window._pad={axes:[0,0,0,0],buttons:Array.from({length:17},B)};navigator.getGamepads=()=>[window._pad];})()""")
    pg.evaluate("_pad.buttons[10]={pressed:true,value:1};_pad.axes[1]=-1"); pg.wait_for_timeout(150); pg.evaluate("_pad.buttons[10]={pressed:false,value:0};_pad.axes[2]=.6")
    pg.wait_for_timeout(1200); bef=pg.evaluate(S)
    pg.evaluate("_pad.buttons[0]={pressed:true,value:1}"); pg.wait_for_timeout(80); pg.evaluate("_pad.buttons[0]={pressed:false,value:0}"); pg.wait_for_timeout(60)
    aft=pg.evaluate(S); j=(not aft[1]) and aft[2]>1; res.append(j); print('PAD L3 latch+turn+A',bef,aft,'JUMPED' if j else 'NO JUMP')
    print('RESULT','PASS' if all(res) else 'FAIL'); b.close()
