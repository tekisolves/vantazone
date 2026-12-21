# 0.29.1: sprint-jump through the REAL inputs (keyboard latch / hold / turning). Server on :8765.
# real keys on the island: latch sprint (tap Shift), hold W + A (turning, mouse look), Space mid-sprint; also hold-Shift + W + D + Space
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':640,'height':360}); pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low'); pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000); pg.wait_for_timeout(1500)
    pg.mouse.click(320,180); pg.wait_for_timeout(300); k=pg.keyboard
    S="(()=>{const P=VZN.scene.player;return [+Math.hypot(P.vx,P.vz).toFixed(1),P.ground,+P.vy.toFixed(1),!!VZN.scene.input.sprint]})()"
    ok=0
    for case in ['latch W+A turn','hold Shift W+D','latch W']:
        if case.startswith('latch'): k.press('ShiftLeft')
        else: k.down('ShiftLeft')
        k.down('KeyW')
        if 'W+A' in case: k.down('KeyA')
        if 'W+D' in case: k.down('KeyD')
        pg.wait_for_timeout(1200)
        pg.evaluate("VZN.scene.player.yaw+=.4")
        bef=pg.evaluate(S); k.press('Space',delay=40); pg.wait_for_timeout(120); aft=pg.evaluate(S)
        jumped=(not aft[1]) and aft[2]>1; ok+=jumped
        print(case,'before',bef,'after',aft,'JUMPED' if jumped else 'NO JUMP')
        for kk in ['KeyW','KeyA','KeyD','ShiftLeft']: k.up(kk)
        pg.wait_for_timeout(1500)
    print('RESULT','PASS' if ok==3 else 'FAIL'); b.close()
