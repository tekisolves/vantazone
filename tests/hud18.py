from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for W,H in [(780,360),(640,360),(915,412)]:
        ctx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=2,is_mobile=True,has_touch=True)
        pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000)
        pg.evaluate("localStorage.clear();PRO.tut=1;lvl=1");pg.evaluate("start()");pg.wait_for_timeout(1500)
        pg.evaluate("document.body.classList.add('two');$('bh').style.display='flex';$('bl').style.display='flex'")
        for lay in ['THUMBS','CLAW']:
            pg.evaluate(f"hudL='{lay}';applyLayout()");pg.wait_for_timeout(100)
            r=pg.evaluate("""(()=>{const ids=['bf','bj','bc','ba','br','bw','bh','bl'],R=ids.map(i=>[i,$(i).getBoundingClientRect()]);let o=[],mn=99;
              for(const [a,A] of R){if(A.width<48)o.push(a+' small '+A.width);if(A.left<0||A.top<0||A.right>innerWidth||A.bottom>innerHeight)o.push(a+' offscreen');
               for(const [c,B] of R){if(a>=c)continue;const d=Math.hypot(A.x+A.width/2-B.x-B.width/2,A.y+A.height/2-B.y-B.height/2)-A.width/2-B.width/2;mn=Math.min(mn,d);if(d<8)o.push(a+'-'+c+' gap '+d.toFixed(0))}}
              const st=$('stat').getBoundingClientRect();for(const [a,A] of R)if(!(A.right<st.left||A.left>st.right||A.bottom<st.top||A.top>st.bottom))o.push(a+' over HUD');
              return [mn.toFixed(0),o]})()""")
            print(W,H,lay,'min gap',r[0],'issues',r[1])
            if W==780:pg.screenshot(path=f'hud_{lay}.png')
        print('errs',errs);ctx.close()
    # editor + persistence
    ctx=b.new_context(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page();pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000)
    pg.evaluate("$('cog').click()");pg.wait_for_timeout(200);pg.evaluate("$('he').click()");pg.wait_for_timeout(200)
    cdp=ctx.new_cdp_session(pg)
    def T(typ,pts):cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in pts]})
    bb=pg.locator('#bj').bounding_box();x,y=bb['x']+bb['width']/2,bb['y']+bb['height']/2
    j0=pg.evaluate("P.jumps|0")
    T('touchStart',[(1,(x,y))])
    for k in range(1,11):T('touchMove',[(1,(x-k*25,y-k*5))]);pg.wait_for_timeout(16)
    T('touchEnd',[]);pg.wait_for_timeout(100)
    pg.evaluate("document.querySelector('#hed [data-k=\"+\"]').click()")
    pg.screenshot(path='hud_edit.png')
    print('editor: moved jump to',pg.evaluate("hudC.bj"),'no jump fired',pg.evaluate("P.jumps|0")==j0)
    pg.evaluate("document.querySelector('#hed [data-k=\"d\"]').click()")
    pg.reload();pg.wait_for_timeout(2000);print('after reload layout',pg.evaluate("[hudL,JSON.stringify(hudC.bj)]"),'settings label',pg.evaluate("$('hl').textContent"))
    ctx.close()
    # laptop keys
    ctx=b.new_context(viewport={'width':1280,'height':720});pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000)
    pg.evaluate("$('cog').click()");pg.evaluate("$('kb').click()");pg.wait_for_timeout(100)
    pg.locator('#kbl button').nth(5).click();pg.keyboard.press('KeyE');pg.wait_for_timeout(100)
    print('jump bound to',pg.evaluate("KB.jump"),'list',pg.evaluate("$('kbl').children[5].textContent"))
    pg.locator('#kbl button').nth(6).click();pg.keyboard.press('KeyE');print('crouch->E swaps jump to',pg.evaluate("[KB.crouch,KB.jump]"))
    pg.evaluate("$('kbb').click();$('sback').click();PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(1500)
    pg.evaluate("paused=0;over=false");j0=pg.evaluate("P.jumps|0");pg.keyboard.press('KeyC');pg.wait_for_timeout(150)
    print('C now jumps',pg.evaluate("P.jumps|0")>j0,'help',pg.evaluate("$('keys').textContent"))
    pg.screenshot(path='keys.png');print('laptop errs',errs)
    b.close()
