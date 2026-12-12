# (dev tool) POSE harness for the style layer: measures which way the spine bends, and screenshots poses side-on.
import sys, json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':520,'height':420});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(1200)
    S='VZN.scene.player'
    def headF(): return pg.evaluate(f"(()=>{{const P={S},h=P.ch.nodes['Head_'+P.ch.tag];const f=P.ch.root.forward;return (h.absolutePosition.x-P.ch.root.position.x)*f.x+(h.absolutePosition.z-P.ch.root.position.z)*f.z}})()")
    pg.evaluate(f"{S}.ch.style.hold=true"); pg.wait_for_timeout(500); a=headF()
    pg.evaluate(f"{S}.ch.style.hunch=.5"); pg.wait_for_timeout(500); bb=headF(); pg.evaluate(f"{S}.ch.style.hunch=0")
    print('head forward: rest',round(a,3),'hunch +.5 ->',round(bb,3), '=> SIGN', 1 if bb>a else -1)
    shots=json.loads(sys.argv[1]) if len(sys.argv)>1 else []
    for i,(name,js) in enumerate(shots):
        pg.evaluate(f"{S}.photo={{d:3.2,h:1.0,a:1.5708,th:1.0}};"+js); pg.wait_for_timeout(900)
        pg.screenshot(path=f'/home/claude/shots/pose_{i}.png')
    print('errors',errs); b.close()
