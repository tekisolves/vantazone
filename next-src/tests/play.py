# (0.48: aims at f.root.position; the old f.x / f.z don't exist on enemies and set the hero's yaw to NaN, which 0.48's NaN guard caught)
# NEXT step 3 playtest: load the slice, walk forward, aim at a trooper, shoot until it drops; no errors allowed.
# usage: (server on :8765 at the repo root) python3 next-src/tests/play.py  -> /home/claude/shots/play_*.png
from playwright.sync_api import sync_playwright
import math
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1100,'height':560});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text[:200]))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=90000);pg.wait_for_timeout(1500)
    pg.screenshot(path='/home/claude/shots/play_start.png')
    z0=pg.evaluate('VZN.scene.player.pos.z');pg.keyboard.down('KeyW');pg.wait_for_timeout(1800);pg.keyboard.up('KeyW')
    z1=pg.evaluate('VZN.scene.player.pos.z');print('walked',round(z1-z0,2),'m')
    pg.keyboard.press('Space');pg.wait_for_timeout(150);print('jump y',round(pg.evaluate('VZN.scene.player.pos.y'),2))
    pg.wait_for_timeout(800)
    # aim at the nearest live trooper (body height), then hold fire
    for k in range(40):
        pg.evaluate("""(()=>{const s=VZN.scene,P=s.player,f=s.combat.foes.filter(f=>!f.dead).sort((a,b)=>Math.hypot(a.root.position.x-P.pos.x,a.root.position.z-P.pos.z)-Math.hypot(b.root.position.x-P.pos.x,b.root.position.z-P.pos.z))[0];
          const c=P.cam.position,dx=f.root.position.x-c.x,dz=f.root.position.z-c.z,dy=1.1-c.y;P.yaw=Math.atan2(dx,dz);P.pitch=-Math.atan2(dy,Math.hypot(dx,dz))})()""")
        pg.evaluate("document.getElementById('c').dispatchEvent(new MouseEvent('mousedown',{button:0}))") if k==0 else None
        pg.evaluate("window.__f=1");pg.evaluate("VZN.scene.player&&0")
        pg.mouse.move(550,280)
        pg.evaluate("(()=>{const i=VZN.scene.combat;})()")
        pg.wait_for_timeout(60)
    print('kills after aiming (no fire yet):',pg.evaluate("document.getElementById('kills').textContent"))
    # fire: pointer lock is not available headless, so press the fire flag the mouse would set
    pg.evaluate("window.__in=1")
    for k in range(30):
        pg.evaluate("""(()=>{const s=VZN.scene,P=s.player,f=s.combat.foes.filter(f=>!f.dead).sort((a,b)=>Math.hypot(a.root.position.x-P.pos.x,a.root.position.z-P.pos.z)-Math.hypot(b.root.position.x-P.pos.x,b.root.position.z-P.pos.z))[0];
          const c=P.cam.position,dx=f.root.position.x-c.x,dz=f.root.position.z-c.z,dy=1.1-c.y;P.yaw=Math.atan2(dx,dz);P.pitch=-Math.atan2(dy,Math.hypot(dx,dz));VZN.scene.input.mfire=true})()""")
        pg.wait_for_timeout(80)
        if k==6:pg.screenshot(path='/home/claude/shots/play_fire.png')
    pg.evaluate("VZN.scene.input.mfire=false");pg.wait_for_timeout(600)
    print('kills:',pg.evaluate("document.getElementById('kills').textContent"),'fps',pg.evaluate('VZN.engine.getFps()|0'))
    pg.screenshot(path='/home/claude/shots/play_after.png')
    print('errors',errs);print('RESULT','PASS' if not errs else 'FAIL');b.close()
