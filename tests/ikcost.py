from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':800,'height':500});cdp=pg.context.new_cdp_session(pg)
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok&&!!PLY',timeout=30000);pg.wait_for_timeout(500)
    cdp.send('Emulation.setCPUThrottlingRate',{'rate':6})
    print(pg.evaluate("""(()=>{const c=PLY;c.lw=1;let t=performance.now();for(let i=0;i<300;i++){modRestore(c);longGunIK(c,true,.016)}const a=(performance.now()-t)/300;
      t=performance.now();for(let i=0;i<300;i++){modRestore(c);c.mixer.update(.016);modSave(c)}const m=(performance.now()-t)/300;t=performance.now();for(let i=0;i<300;i++)c.G.updateMatrixWorld(true);const u=(performance.now()-t)/300;t=performance.now();for(let i=0;i<300;i++)c.bones.spine_02.updateMatrixWorld(true);const u2=(performance.now()-t)/300;
      return {full_update:u.toFixed(3),sub_update:u2.toFixed(3),ik_ms_per_char:a.toFixed(3),mixer_ms_per_char:m.toFixed(3)}})()"""))
