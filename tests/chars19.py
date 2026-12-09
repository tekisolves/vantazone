import asyncio,json,sys
from playwright.async_api import async_playwright
OUT='/tmp/vz19_'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':1280,'height':640});errs=[];pg.on('pageerror',lambda e:errs.append('PE '+str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
        await pg.goto('http://localhost:8765/index.html');await pg.wait_for_function('CH.ok',timeout=30000);await pg.wait_for_timeout(800)
        await pg.screenshot(path=OUT+'menu.png')
        print('menu bots char?',await pg.evaluate('bots.map(b=>!!b.ch).join()'))
        await pg.evaluate('PRO.tut=1;lvl=1;start()');await pg.wait_for_timeout(2500)
        print('match',await pg.evaluate('({bots:bots.length,ch:bots.filter(b=>b.ch).length,calls:R.info.render.calls,tris:R.info.render.triangles})'))
        # line up 3 enemies in front of the player in the open, on a fight/patrol state
        await pg.evaluate('''()=>{let best=null;for(let y=3;y<37;y++)for(let x=3;x<37;x++){let ok=true;for(let j=-1;j<=4&&ok;j++)for(let i=-2;i<=2;i++)if(cell(x+i,y+j)){ok=false;break}if(ok){best=[x,y];break}if(best)break}
          const [x,y]=best;P.x=x+.5;P.y=y-.6;P.a=Math.PI/2;P.pit=0;window.TEST=1;
          bots.slice(0,3).forEach((b,i)=>{b.x=x+.5+(i-1)*.9;b.y=y+2.2;b.state=i==0?'fight':i==1?'patrol':'hunt';b.face=b.yaw=-Math.PI/2;b.mv=i==2?1:0;b.mvA=i==2?0:b.yaw});
          bots.slice(3).forEach(b=>{b.x=1.5;b.y=1.5;b.hp=0});snap()}''')
        for i in range(3):
            await pg.evaluate('bots.slice(0,3).forEach((b,i)=>{b.mv=i==2?1:0;b.x=b.px;b.y=b.py})');await pg.wait_for_timeout(250)
        await pg.screenshot(path=OUT+'fp_enemies.png')
        await pg.evaluate('tp=1');await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT+'tp_view.png')
        await pg.evaluate('P.a=-Math.PI/2');await pg.wait_for_timeout(300)
        await pg.evaluate('P.pit=-1.4');await pg.wait_for_timeout(300);await pg.screenshot(path=OUT+'look_down.png')
        await pg.evaluate('P.pit=1.4');await pg.wait_for_timeout(300);await pg.screenshot(path=OUT+'look_up.png')
        print('pitch after set',await pg.evaluate('P.pit'))
        # kill one: death animation
        await pg.evaluate('tp=0;P.a=Math.PI/2;P.pit=0;kill(bots[0],false,true)');await pg.wait_for_timeout(900);await pg.screenshot(path=OUT+'death.png')
        print('calls',await pg.evaluate('R.info.render.calls'),'errs',errs[:8])
        await b.close()
asyncio.run(main())
