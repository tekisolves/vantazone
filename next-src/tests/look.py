# LOOK test: fixed camera spots in Explore (and the street slice) for before/after comparisons of the graphics.
# Usage: python3 look.py <tag> [q]   -> shots/gfx/<tag>_<n>.png ; prints tier, resolution, draw calls, errors.
import sys
from playwright.sync_api import sync_playwright
tag=sys.argv[1] if len(sys.argv)>1 else 'now'; q=sys.argv[2] if len(sys.argv)>2 else 'high'
S="VZN.scene"
SPOTS=[(303.8,141.8,-1.57,.02),(250,120,-2.6,.06),(372,60,1.3,.02),(95,150,0.6,-.05),(160,420,2.2,.04),(392,150,2.6,.03),(405,128,-.6,.08)]   # 5, 6: in town (plaza, side street)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':720});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto(f'http://localhost:8765/next/index.html?explore&q={q}');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(2000)
    for i,(x,z,yaw,pit) in enumerate(SPOTS):
        pg.evaluate(f"const P={S}.player;P.pos.set({x},{S}.worldGround({x},{z})+.05,{z});P.vx=P.vz=P.vy=0;P.yaw={yaw};P.pitch={pit}")
        pg.wait_for_timeout(2500);pg.screenshot(path=f'/home/claude/shots/gfx/{tag}_{i}.png')
    info=pg.evaluate("({hud:document.getElementById('hud').textContent,calls:VZN.engine._drawCalls?VZN.engine._drawCalls.current:null,active:VZN.scene.getActiveMeshes().length})")
    print(tag,q,info,'errors',errs[:3])
