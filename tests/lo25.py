# 2.5 LOADOUT SHOWCASE: keyboard, mouse, touch and controller; equip persists; stage restores the game's character
import sys
from playwright.sync_api import sync_playwright
G=open('ctl.py').read().split('G="""')[1].split('"""')[0]
OUT='/home/claude/test15/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    # --- laptop: keyboard + mouse + controller
    pg=b.new_page(viewport={'width':1280,'height':720});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(3500);pg.evaluate(G)
    pg.keyboard.press('KeyL');pg.wait_for_timeout(400);print('L opens',pg.evaluate("[LO.on,LO.cat,$('lols').querySelectorAll('.lc').length]"))
    pg.keyboard.press('KeyQ');print('Q -> operator',pg.evaluate("[LO.cat,LO.items.length]"))
    pg.keyboard.press('KeyE');pg.keyboard.press('KeyE');pg.keyboard.press('ArrowDown');pg.keyboard.press('ArrowDown');pg.keyboard.press('Enter');pg.wait_for_timeout(200)
    print('finish via keys',pg.evaluate("[LO.cat,PRO.skin,SKINS[PRO.skin].n,JSON.parse(localStorage.vzp).skin,PLY.pal[12].getHexString()]"))
    pg.hover('#lols .lc[data-v="4"]');pg.wait_for_timeout(100);print('hover previews',pg.evaluate("[LO.foc,PRO.skin,PLY.pal[12].getHexString()]"))
    y0=pg.evaluate("LO.yaw");pg.mouse.move(640,400);pg.mouse.down();pg.mouse.move(760,400,steps=6);pg.mouse.up();print('drag turns',round(pg.evaluate("LO.yaw")-y0,2))
    def press(i):pg.evaluate(f"__gp.buttons[{i}].pressed=true");pg.wait_for_timeout(260);pg.evaluate(f"__gp.buttons[{i}].pressed=false");pg.wait_for_timeout(260)
    press(4);print('LB -> weapon',pg.evaluate("LO.cat"),'| prompts',pg.inner_text('#loft').replace('\n',' ')[-40:])
    press(13);press(0);print('d-pad + A equips',pg.evaluate("[PRO.lo,PLY.w,LO.reT>0]"))
    pg.wait_for_timeout(600);pg.screenshot(path=OUT+'lo_laptop_weapon.png')
    press(1);pg.wait_for_timeout(300);print('B closes',pg.evaluate("[LO.on,$('start').style.display,PLY.G.parent===scene,PLY.G.visible,PLY.w]"))
    pg.evaluate('__gp.buttons[3].pressed=true');pg.wait_for_timeout(900);pg.evaluate('__gp.buttons[3].pressed=false');pg.wait_for_timeout(300);print('Y opens',pg.evaluate("LO.on"));pg.keyboard.press('Escape')
    pg.evaluate("start()");pg.wait_for_timeout(2500);print('match uses loadout',pg.evaluate("[SL().w,PRO.lo,VMM.type]"));pg.screenshot(path=OUT+'lo_fp_toon.png')
    print('laptop errs',errs)
    # --- phone: touch
    ctx=b.new_context(viewport={'width':780,'height':360},device_scale_factor=1,is_mobile=True,has_touch=True);pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(3500)
    pg.tap('#losum');pg.wait_for_timeout(300);pg.tap('#lotabs [data-c="0"]');pg.tap('#lols .lc[data-k=body][data-v="1"]');pg.wait_for_timeout(800)
    print('touch body',pg.evaluate("[body,PLY.bi,PLY.G.parent===SHOW]"),'| prompts',pg.inner_text('#loft').replace('\n',' '))
    pg.tap('#lols .lc[data-k=sch][data-v="3"]');pg.wait_for_timeout(500);pg.screenshot(path=OUT+'lo_phone_op.png')
    pg.tap('#lotabs [data-c="3"]');pg.tap('#lols .lc[data-v="2"]');print('touch perk',pg.evaluate("[PRO.pk,PRO.sch]"))
    pg.tap('#loback');pg.wait_for_timeout(300);print('back',pg.evaluate("[LO.on,PLY.G.parent===scene,PLY.bi]"),pg.inner_text('#losum').replace('\n',' '))
    print('phone errs',errs)
