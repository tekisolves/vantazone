from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True);pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script("""window.__spoken=[];const V=n=>({name:n,lang:n.includes('-x-')?'en-US':'en-US',default:false});
      const vs=[V('Microsoft David - English (United States)'),V('Google US English'),V('Microsoft Aria Online (Natural) - English (United States)'),V('Microsoft Zira - English (United States)'),V('Google UK English Male')];
      if(window.speechSynthesis){speechSynthesis.getVoices=()=>vs;const sp=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{__spoken.push([u.text,u.voice&&u.voice.name,u.pitch,u.rate,u.volume])}}""")
    pg.goto('http://localhost:8765/index.html');pg.wait_for_timeout(2000)
    print('picked voice',pg.evaluate("NAR.v&&NAR.v.name"))
    pg.evaluate("PRO.tut=1;lvl=1;start()");pg.wait_for_timeout(2600)
    print('start line',pg.evaluate("__spoken.slice(-1)"),'subtitle',pg.evaluate("$('say').textContent"))
    pg.evaluate("paused=0;NAR.t=0;spotted()");pg.wait_for_timeout(100);print('spotted ->',pg.evaluate("__spoken.slice(-1)[0][0]"))
    pg.evaluate("NAR.t=0;spotted()");pg.wait_for_timeout(100);print('spam guard: lines',pg.evaluate("__spoken.length"))
    pg.evaluate("vo=2;NAR.t=0;NAR.last={};nar('storm')");print('TEXT ONLY: spoken',pg.evaluate("__spoken.length"),'subtitle',pg.evaluate("$('say').textContent"))
    pg.evaluate("vo=3;NAR.t=0;NAR.last={};$('say').textContent='';nar('storm')");print('OFF: subtitle empty',pg.evaluate("$('say').textContent")=='')
    pg.evaluate("vo=1;NAR.t=0;NAR.last={};nar('storm')");print('QUIET volume',pg.evaluate("__spoken.slice(-1)[0][4]"))
    pg.evaluate("vo=0;P.tut=0;over=true");pg.evaluate("PRO.tut=0;lvl=0;start()");pg.wait_for_timeout(2600);print('tutorial line',pg.evaluate("__spoken.slice(-1)[0][0]"))
    pg.evaluate("over=true;lvl=3;start()");pg.wait_for_timeout(2800);print('lab line',pg.evaluate("__spoken.slice(-1)[0][0]"))
    pg.evaluate("finish(true)");pg.wait_for_timeout(200);print('win line',pg.evaluate("__spoken.slice(-1)[0][0]"))
    print([x[0] for x in pg.evaluate("__spoken")]);pg.screenshot(path="nar.png");print("errs",errs)
