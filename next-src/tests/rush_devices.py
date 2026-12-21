# 0.46 hold-to-Rush on every device, through the real input path: keyboard (hold Q), touch (hold the SLIDE button), controller (hold RB)
from playwright.sync_api import sync_playwright
S = "(()=>{const P=VZN.scene.player;return [!!P.rush,+Math.hypot(P.vx,P.vz).toFixed(1)]})()"
res = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    # KEYBOARD: W held, Q held
    pg = b.new_page(viewport={'width': 640, 'height': 360}); pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('#vztitle .go')?.click()")
    pg.keyboard.down('KeyW'); pg.wait_for_timeout(300); pg.keyboard.down('KeyQ'); pg.wait_for_timeout(1200); a = pg.evaluate(S); pg.keyboard.up('KeyQ'); pg.wait_for_timeout(500); c = pg.evaluate(S); pg.keyboard.up('KeyW')
    res.append(a[0] and not c[0]); print('KEYBOARD hold Q:', a, 'let go:', c); pg.close()
    # TOUCH: hold the SLIDE button
    ctx = b.new_context(viewport={'width': 800, 'height': 400}, has_touch=True, is_mobile=True); pg = ctx.new_page()
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1500)
    cdp = ctx.new_cdp_session(pg); T = lambda t, pts: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
    T('touchStart', [(1, 120, 300)]); T('touchEnd', []); pg.wait_for_timeout(300)
    rb = pg.evaluate("(()=>{const r=document.querySelector('.vbtn.roll').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    T('touchStart', [(1, 120, 300)]); T('touchMove', [(1, 120, 230)]); pg.wait_for_timeout(300)
    T('touchStart', [(1, 120, 230), (2, rb[0], rb[1])]); pg.wait_for_timeout(1200); a = pg.evaluate(S); T('touchEnd', [(2, rb[0], rb[1])]); pg.wait_for_timeout(500); c = pg.evaluate(S); print('troll', pg.evaluate('[VZN.scene.input.troll, VZN.scene.input.rollHeld, document.querySelector(".vbtn.roll").className]'))
    res.append(a[0] and not c[0]); print('TOUCH hold SLIDE:', a, 'let go:', c); ctx.close()
    # CONTROLLER: hold RB
    pg = b.new_page(viewport={'width': 640, 'height': 360}); pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate("(()=>{const B=()=>({pressed:false,value:0});window._pad={axes:[0,-1,0,0],buttons:Array.from({length:17},B)};navigator.getGamepads=()=>[window._pad];})()")
    pg.wait_for_timeout(400); pg.evaluate("_pad.buttons[0]={pressed:true,value:1}"); pg.wait_for_timeout(100); pg.evaluate("_pad.buttons[0]={pressed:false,value:0}")   # (A closes the title)
    pg.wait_for_timeout(500); pg.evaluate("_pad.buttons[5]={pressed:true,value:1}"); pg.wait_for_timeout(1200); a = pg.evaluate(S); pg.evaluate("_pad.buttons[5]={pressed:false,value:0}"); pg.wait_for_timeout(500); c = pg.evaluate(S)
    res.append(a[0] and not c[0]); print('PAD hold RB:', a, 'let go:', c)
    b.close()
print('RESULT', 'PASS' if all(res) else 'FAIL')
