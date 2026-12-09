# 1.9.1 regression test: every visible enemy's chest must stay square to his body (the 1.9.0 torso-spin bug).
# Usage (server on :8765): python3 tests/spin19.py "window.X=0"   -> prints WORST chest deviation (should be ~20 or less)
# Measures how far each visible enemy's chest (spine_03) points away from his body's facing, every 0.5 s.
import asyncio,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':900,'height':450});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html');await pg.wait_for_function('CH.ok',timeout=30000)
        await pg.evaluate(__import__('sys').argv[1]+';PRO.tut=1;lvl=1;start()');await pg.wait_for_timeout(2500)
        await pg.evaluate('''()=>{window.DEV=()=>{const q=new THREE.Quaternion(),v=new THREE.Vector3(),out=[];
          for(const b of bots){if(b.hp<=0||!b.ch||!b.G.visible)continue;const L=new THREE.Vector3(),R=new THREE.Vector3();b.ch.bones.upperarm_l.getWorldPosition(L);b.ch.bones.upperarm_r.getWorldPosition(R);   // shoulder line -> chest facing
            const sx=L.x-R.x,sz=L.z-R.z,chest=Math.atan2(sz,-sx),body=b.yaw;let d=chest-body;d=Math.atan2(Math.sin(d),Math.cos(d));out.push([Math.round(d*57),Math.round(b.ch.tw*57),b.state])}return out}}''')
        worst=0;rows=[]
        for i in range(70):
            await pg.evaluate('P.hp=100;P.ar=150')    # stay alive so they keep fighting
            r=await pg.evaluate('DEV()');rows.append(r)
            for d in r: dev=abs(((d[0]-176)+180)%360-180);worst=max(worst,dev)
            await pg.wait_for_timeout(500)
        for r in rows[::5]:print(r[:6])
        print('WORST chest deviation from body (0 = square):',worst,'deg','errs',errs[:3])
        await b.close()
asyncio.run(main())
