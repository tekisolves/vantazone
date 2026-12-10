import asyncio
from playwright.async_api import async_playwright
OUT='/tmp/vz19_'
async def run(p,tag,vp,mobile):
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=await b.new_context(viewport=vp,is_mobile=mobile,has_touch=mobile,device_scale_factor=2 if mobile else 1)
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append('PE '+str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    await pg.goto('http://localhost:8765/index.html');await pg.wait_for_timeout(600);await pg.screenshot(path=OUT+tag+'_splash.png')
    await pg.wait_for_function('CH.ok',timeout=30000);await pg.wait_for_timeout(1800);await pg.screenshot(path=OUT+tag+'_menu_play.png')
    await pg.click('#mtabs button[data-t=loadout]');await pg.wait_for_timeout(400);await pg.screenshot(path=OUT+tag+'_menu_loadout.png');await pg.click('#loback');await pg.wait_for_timeout(200)
    await pg.click('#mtabs button[data-t=career]');await pg.wait_for_timeout(400);await pg.screenshot(path=OUT+tag+'_menu_career.png')
    await pg.click('#cog');await pg.wait_for_timeout(300);await pg.click('#stabs button[data-t=CAMERA]');await pg.wait_for_timeout(300);await pg.screenshot(path=OUT+tag+'_settings_cam.png')
    await pg.click('#tpv');await pg.wait_for_timeout(100);print(tag,'tp after click',await pg.evaluate('tp'),await pg.inner_text('#tpv'))
    await pg.click('#tpv');await pg.click('#sback')
    await pg.evaluate('PRO.tut=1;lvl=0;start()');await pg.wait_for_timeout(2500)
    await pg.evaluate('P.x=MC;P.y=2.2;P.a=-Math.PI/2;P.pit=.12;snap()');await pg.wait_for_timeout(500);await pg.screenshot(path=OUT+tag+'_billboard.png')
    await pg.evaluate('P.kills=4;P.heads=2;P.shots=40;P.hits=18;finish(true)');await pg.wait_for_timeout(2000);await pg.screenshot(path=OUT+tag+'_end.png')
    print(tag,'errs',errs[:6]);await b.close()
async def main():
    async with async_playwright() as p:
        await run(p,'phone',{'width':780,'height':360},True)
        await run(p,'laptop',{'width':1366,'height':768},False)
asyncio.run(main())
