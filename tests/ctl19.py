# 1.9.1 controls test: remap keyboard keys, mouse buttons and controller buttons like a player, then use them in a match.
# The controller is simulated (navigator.getGamepads is replaced), so this runs without hardware. Server on :8765.
import asyncio
from playwright.async_api import async_playwright
OUT='/tmp/vz191_'
FAKEPAD='''()=>{window.FB=new Array(17).fill(false);const pad={id:'Xbox Wireless Controller (STANDARD GAMEPAD)',connected:true,index:0,mapping:'standard',
 axes:[0,0,0,0],get buttons(){return FB.map(p=>({pressed:p,value:p?1:0}))}};navigator.getGamepads=()=>[pad];}'''
async def main():
    ok=True
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':1280,'height':640});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.add_init_script('localStorage.clear()')
        await pg.goto('http://localhost:8765/index.html');await pg.wait_for_function('CH.ok',timeout=30000);await pg.wait_for_timeout(1800)
        await pg.click('#cog');await pg.click('#stabs button[data-t=CONTROLS]');await pg.wait_for_timeout(300)
        print('using now row:',await pg.inner_text('#inp'));await pg.screenshot(path=OUT+'controls_tab.png')
        # --- keyboard: JUMP -> J
        await pg.click('#kb');await pg.wait_for_timeout(200)
        await pg.click('#kbl .rrow:has-text("JUMP")');await pg.keyboard.press('KeyJ');await pg.wait_for_timeout(200)
        # --- mouse: FIRE -> right click (should swap with AIM)
        await pg.click('#kbl .rrow:has-text("FIRE")');await pg.mouse.click(640,600,button='right');await pg.wait_for_timeout(200)
        kb=await pg.evaluate('({jump:KB.jump,fire:KB.fire,aim:KB.aim,space:Object.keys(KB).filter(a=>KB[a]==="Space")})')
        print('after remap',kb);ok&=kb['jump']=='KeyJ' and kb['fire']=='Mouse2' and kb['aim']=='Mouse0' and kb['space']==['jump'] or kb['space']==[]
        await pg.screenshot(path=OUT+'keys_screen.png')
        saved=await pg.evaluate('JSON.parse(localStorage.vzk).jump');print('saved jump key',saved);ok&=saved=='KeyJ'
        # put FIRE back on left click via the screen, keep J for jump
        await pg.click('#kbl .rrow:has-text("FIRE")');await pg.mouse.click(640,600,button='left');await pg.wait_for_timeout(200)
        print('fire back to',await pg.evaluate('KB.fire'),'aim',await pg.evaluate('KB.aim'))
        await pg.click('#kbb')
        # --- controller remap (simulated pad): RELOAD -> Y (button 3)
        await pg.evaluate(FAKEPAD);await pg.wait_for_timeout(300)
        await pg.click('#pm');await pg.wait_for_timeout(300);await pg.click('#pdl .rrow:has-text("RELOAD")');await pg.wait_for_timeout(200)
        await pg.evaluate('FB[3]=true');await pg.wait_for_timeout(400);await pg.evaluate('FB[3]=false');await pg.wait_for_timeout(400)
        pm=await pg.evaluate('({reload:PA("reload"),swap:PA("swap"),view:PA("view")})');print('pad map',pm);ok&=pm['reload']==[3] and 3 not in pm['swap'] and 2 in pm['swap']
        await pg.screenshot(path=OUT+'pad_screen.png');await pg.click('#pdb');await pg.click('#sback')
        # --- in a match: J jumps, V switches view, D-pad up switches back, pad Y reloads
        await pg.evaluate('PRO.tut=1;lvl=0;start()');await pg.wait_for_timeout(2500)
        await pg.keyboard.press('KeyJ');await pg.wait_for_timeout(120);jz=await pg.evaluate('P.z+(P.jy||0)');print('after J: height',round(jz,3));ok&=jz>0
        await pg.keyboard.press('KeyV');await pg.wait_for_timeout(200);t1=await pg.evaluate('tp');print('after V: third person =',t1);ok&=t1==1
        await pg.evaluate('FB[12]=true');await pg.wait_for_timeout(250);await pg.evaluate('FB[12]=false');await pg.wait_for_timeout(250)
        t2=await pg.evaluate('tp');print('after D-pad up: third person =',t2);ok&=t2==0
        await pg.evaluate('SL().ammo=3');await pg.evaluate('FB[3]=true');await pg.wait_for_timeout(250);await pg.evaluate('FB[3]=false')
        rel=await pg.evaluate('P.rel');print('after pad Y: reloading',rel>0);ok&=rel>0
        # --- pause menu view switch
        await pg.evaluate('pause()');await pg.wait_for_timeout(200);await pg.click('#pview');print('pause view button ->',await pg.inner_text('#pview'))
        await pg.screenshot(path=OUT+'pause.png')
        print('errs',errs[:5]);print('RESULT','PASS' if ok and not errs else 'FAIL')
        await b.close()
asyncio.run(main())
