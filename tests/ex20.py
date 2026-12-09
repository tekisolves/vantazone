# 2.0 Explore test: enter Explore, wait for the world kit, look around at several spots, times and weather; no errors allowed.
# usage: python3 tests/ex20.py [phone]      (server on :8765)  screenshots -> /tmp/vz20_*.png
import asyncio,sys
from playwright.async_api import async_playwright
PH=len(sys.argv)>1 and sys.argv[1]=='phone'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        ctx=await b.new_context(viewport={'width':780,'height':360} if PH else {'width':1280,'height':640},device_scale_factor=2 if PH else 1,is_mobile=PH,has_touch=PH)
        pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append('console: '+m.text))
        await pg.add_init_script('localStorage.clear()')
        await pg.goto('http://localhost:8765/index.html');await pg.wait_for_function('CH.ok',timeout=40000);await pg.wait_for_timeout(1500)
        await pg.evaluate('PRO.tut=1;lvl=4;lab();start()');await pg.wait_for_function('EX&&EX.kit&&EX.trees.length',timeout=60000);await pg.wait_for_timeout(2500);print('fade',await pg.evaluate('getComputedStyle(document.getElementById("fade")).opacity'),'P',await pg.evaluate('[P.x,P.y,P.z,cam.position.y]'))
        info=await pg.evaluate('({trees:EX.trees.length,small:EX.small.length,P:[P.x.toFixed(1),P.y.toFixed(1),P.z.toFixed(2)],calls:R.info.render.calls,tris:R.info.render.triangles,mw:MW,hud:document.getElementById("stt").textContent})')
        print('explore',info)
        T=PH and 'phone' or 'desk'
        shots=[('spawn',112.5,52.5,3.14159,0,9.5,0),('bridge',82,52,3.3,-.05,11,0),('city',148.5,58.5,0.25,.12,21.4,0),('grove',36,90,3.6,.02,21.5,0),
               ('ridge',140,140,0.7,.08,18.4,0),('farm',60,140,3.6,0,8,4),('relay',48,36,3.6,.12,13,2),('storm',100,60,-.6,0,16,3)]
        for n,x,y,a,pit,h,w in shots:
            await pg.evaluate(f'P.x=P.px={x};P.y=P.py={y};P.z=P.gz=P.pz=Math.max(0,exTop({x},{y}));P.jy=0;P.a=P.pa={a};P.pit=P.pp={pit};ENV.h={h};ENV.w=ENV.wn={w};ENV.wk=1;ENV.run=false;exPick(true)')
            await pg.wait_for_timeout(1300)
            r=await pg.evaluate('[R.info.render.calls,R.info.render.triangles,fps|0]');print(n,'calls/tris/fps',r)
            await pg.screenshot(path=f'/tmp/vz20_{T}_{n}.png')
        # walk test: hold forward 2s along the main road
        await pg.evaluate('P.x=112.5;P.y=52.5;P.a=Math.PI;P.z=P.gz=exTop(112.5,52.5)');await pg.keyboard.down('KeyW');await pg.wait_for_timeout(2000);await pg.keyboard.up('KeyW')
        print('walked to',await pg.evaluate('[P.x.toFixed(1),P.y.toFixed(1),P.z.toFixed(2)]'))
        # quit to menu: back to a normal city
        await pg.evaluate("pause();document.getElementById('quit').click()");await pg.wait_for_timeout(1500)
        print('after quit MW',await pg.evaluate('MW'),'EX',await pg.evaluate('!!EX'))
        print('errs',errs[:6]);print('RESULT','PASS' if not errs else 'FAIL');await b.close()
asyncio.run(main())
