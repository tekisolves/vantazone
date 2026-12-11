# NEXT smoke test: loads /next/ on a laptop profile and a phone profile (Motorola-like: 2.6x screen, touch, 2 CPU-ish),
# checks it renders with no errors, prints tier / FPS / resolution / draw calls, saves screenshots.
# usage: (server on :8765 at the repo root) python3 next-src/tests/smoke.py
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ok=True
    for name,ctx in [('laptop',dict(viewport={'width':1280,'height':640})),
                     ('phone',dict(viewport={'width':780,'height':360},device_scale_factor=2.6,is_mobile=True,has_touch=True,
                                   user_agent='Mozilla/5.0 (Linux; Android 13; moto g) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'))]:
        c=b.new_context(**ctx);pg=c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
        pg.goto('http://localhost:8765/next/index.html');pg.wait_for_function('window.VZN&&VZN.scene.isReady()',timeout=30000);pg.wait_for_timeout(3000)
        info=pg.evaluate("({tier:VZN.tier.name,fps:VZN.engine.getFps()|0,scale:VZN.engine.getHardwareScalingLevel(),gl:VZN.engine.webGLVersion,meshes:VZN.scene.meshes.length,calls:VZN.scene.getActiveMeshes().length,hud:document.getElementById('hud').textContent})")
        pg.screenshot(path=f'/home/claude/shots/next_{name}.png');print(name,info,'errors',errs);ok=ok and not errs;c.close()
    print('RESULT','PASS' if ok else 'FAIL');b.close()
