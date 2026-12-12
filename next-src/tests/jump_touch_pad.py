# 0.29.1: sprint-jump on a phone (touch stick + look + JUMP button) and a controller (L3 latch + right stick + A).
from playwright.sync_api import sync_playwright
S="(()=>{const P=VZN.scene.player;return [+Math.hypot(P.vx,P.vz).toFixed(1),P.ground,+P.vy.toFixed(1),!!VZN.scene.input.sprint]})()"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    res=[]
    # PHONE: touch stick pushed far (sprint) + look drag (turning) + tap JUMP
    ctx=b.new_context(viewport={'width':800,'height':400},has_touch=True,is_mobile=True); pg=ctx.new_page()
    pg.goto('http://localhost:8765/next/index.html?explore&q=low'); pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate("""(()=>{const c=VZN.engine.getRenderingCanvas();window._T=(type,el,pts,changed)=>{const mk=q=>new Touch({identifier:q.id,target:el,clientX:q.x,clientY:q.y});
      el.dispatchEvent(new TouchEvent(type,{touches:pts.map(mk),changedTouches:changed.map(mk),targetTouches:pts.map(mk),bubbles:true,cancelable:true}))};
      const s={id:1,x:120,y:300};_T('touchstart',c,[s],[s]);})()""")
    pg.evaluate("(()=>{const c=VZN.engine.getRenderingCanvas();const s={id:1,x:120,y:190};_T('touchmove',c,[s],[s]);const l={id:2,x:600,y:200};_T('touchstart',c,[{id:1,x:120,y:190},l],[l]);})()")
    pg.wait_for_timeout(1200)
    pg.evaluate("(()=>{const c=VZN.engine.getRenderingCanvas();const l={id:2,x:640,y:200};_T('touchmove',c,[{id:1,x:120,y:190},l],[l]);})()")
    bef=pg.evaluate(S)
    pg.evaluate("(()=>{const j=document.querySelector('.tbtn.jump');const q={id:3,x:700,y:300};_T('touchstart',j,[{id:1,x:120,y:190},q],[q]);setTimeout(()=>_T('touchend',j,[{id:1,x:120,y:190}],[q]),40)})()")
    pg.wait_for_timeout(120); aft=pg.evaluate(S); j=(not aft[1]) and aft[2]>1; res.append(j); print('PHONE sprint+turn+JUMP',bef,aft,'JUMPED' if j else 'NO JUMP'); ctx.close()
    # CONTROLLER: click L3 once (latch), push stick forward + turn with right stick, press A
    pg=b.new_page(viewport={'width':640,'height':360}); pg.goto('http://localhost:8765/next/index.html?explore&q=low'); pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate("""(()=>{const B=()=>({pressed:false,value:0});window._pad={axes:[0,0,0,0],buttons:Array.from({length:17},B)};navigator.getGamepads=()=>[window._pad];})()""")
    pg.evaluate("_pad.buttons[10]={pressed:true,value:1};_pad.axes[1]=-1"); pg.wait_for_timeout(150); pg.evaluate("_pad.buttons[10]={pressed:false,value:0};_pad.axes[2]=.6")
    pg.wait_for_timeout(1200); bef=pg.evaluate(S)
    pg.evaluate("_pad.buttons[0]={pressed:true,value:1}"); pg.wait_for_timeout(80); pg.evaluate("_pad.buttons[0]={pressed:false,value:0}"); pg.wait_for_timeout(60)
    aft=pg.evaluate(S); j=(not aft[1]) and aft[2]>1; res.append(j); print('PAD L3 latch+turn+A',bef,aft,'JUMPED' if j else 'NO JUMP')
    print('RESULT','PASS' if all(res) else 'FAIL'); b.close()
