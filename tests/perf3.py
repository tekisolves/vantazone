from playwright.sync_api import sync_playwright
import sys,statistics
page=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':780,'height':360},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/'+page);pg.wait_for_timeout(3000)
    pg.evaluate("PRO.tut=1;lvl=int(LV);try{lab()}catch(e){}".replace("int(LV)",sys.argv[2] if len(sys.argv)>2 else "1"))
    cdp=ctx.new_cdp_session(pg);cdp.send('Emulation.setCPUThrottlingRate',{'rate':6})
    pg.evaluate("start()");pg.wait_for_timeout(5000)
    pg.evaluate("""window.__f=[];window.__t=[];window.__c=[];let k=0;setInterval(()=>{k++;joy.dy=-1;joy.dx=Math.sin(k*.3)*.5;look.dx=Math.sin(k*.17)*.6;held.f=(k%4==0)?1:0;
      if(P.hp<50)P.hp=100;window.__t.push(R.info.render.triangles);window.__c.push(R.info.render.calls)},500);
      let last=performance.now();(function f(){requestAnimationFrame(f);})();setInterval(()=>window.__f.push(fps),2000)""")
    pg.wait_for_timeout(22000)
    r=pg.evaluate("[__f,__t,__c,pr,ql]")
    f=[x for x in r[0][1:]]
    print(page,'fps',[round(x,1) for x in f],'avg',round(statistics.mean(f),1),'tris avg',int(statistics.mean(r[1])),'max',max(r[1]),'calls avg',int(statistics.mean(r[2])),'max',max(r[2]),'pr',round(r[3],2),'ql',r[4],'errs',errs[:3])
    b.close()
