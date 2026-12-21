# EXPLORE test: loads ?explore (laptop + phone), checks no errors, walks/sprints/slides west along the road,
# then turns to look over the map. Screenshots: shots/explore_*.png. Prints what's drawn and the player's moves.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ok=True
    for name,ctx,q in [('laptop',dict(viewport={'width':1280,'height':640}),''),
                     ('phone',dict(viewport={'width':780,'height':360},device_scale_factor=2.6,is_mobile=True,has_touch=True,
                                   user_agent='Mozilla/5.0 (Linux; Android 13; moto g) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'),'')]:
        c=b.new_context(**ctx);pg=c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
        pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol'+q);pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(2500)
        S="VZN.scene"
        info=pg.evaluate(f"({{tier:VZN.tier.name,meshes:{S}.meshes.length,active:{S}.getActiveMeshes().length,nature:{S}.nature.count,pos:[...{S}.player.pos.asArray()].map(v=>+v.toFixed(1)),hud:document.getElementById('hud').textContent}})")
        print(name,info);pg.screenshot(path=f'/home/claude/shots/explore_{name}_a.png')
        if name=='laptop':
            pg.mouse.click(640,320);pg.keyboard.down('KeyW');pg.keyboard.down('ShiftLeft');pg.wait_for_timeout(2500)
            p0=pg.evaluate(f"[...{S}.player.pos.asArray()].map(v=>+v.toFixed(1))")
            pg.keyboard.press('KeyQ');pg.wait_for_timeout(350)
            sl=pg.evaluate(f"({{slideWait:+{S}.player.flashCd.toFixed(2),v:+Math.hypot({S}.player.vx,{S}.player.vz).toFixed(1),fov:+{S}.player.cam.fov.toFixed(2)}})");pg.screenshot(path=f'/home/claude/shots/explore_{name}_slide.png')
            pg.wait_for_timeout(1500);pg.keyboard.up('KeyW');pg.keyboard.up('ShiftLeft')
            print(' after sprint',p0,'slide',sl,'ground',pg.evaluate(f"{S}.player.ground"))
            pg.evaluate(f"{S}.player.yaw-=2.2;{S}.player.pitch=-.05");pg.wait_for_timeout(1500);pg.screenshot(path=f'/home/claude/shots/explore_{name}_b.png')
            pg.evaluate(f"{S}.player.yaw+=1.3");pg.wait_for_timeout(1500);pg.screenshot(path=f'/home/claude/shots/explore_{name}_c.png')
            for i,(x,z,yaw) in enumerate([(399.6-30,135-2,1.57),(399.6+2,135+40,3.14),(330,128,1.57)]):
                pg.evaluate(f"{S}.player.pos.set({x},{S}.town.center.y,{z});{S}.player.vy=0;{S}.player.yaw={yaw};{S}.player.pitch=.02");pg.wait_for_timeout(1500)
                pg.screenshot(path=f'/home/claude/shots/explore_city{i}.png')
            print(' city y',pg.evaluate(f"+{S}.player.pos.y.toFixed(2)"))
            print(' active',pg.evaluate(f"{S}.getActiveMeshes().length"),'thin',pg.evaluate(f"{S}.meshes.filter(m=>m.thinInstanceCount>0).reduce((a,m)=>a+m.thinInstanceCount,0)"))
        print(' errors',errs[:5]);ok=ok and not errs;c.close()
    print('RESULT','PASS' if ok else 'FAIL');b.close()
