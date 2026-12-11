# 2.9 regression: changing operator / gun / scheme in the loadout must never leave a second character on the stage
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':720});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok',timeout=60000);pg.wait_for_timeout(800)
    cnt="SHOW.children.filter(o=>{let k=false;o.traverse(x=>{if(x.isSkinnedMesh)k=true});return k}).length"
    pg.evaluate("loOpen(0)");pg.wait_for_timeout(300);r=[pg.evaluate(cnt)]
    for sel in ['[data-k=body][data-v="1"]','[data-k=body][data-v="0"]','[data-k=body][data-v="1"]','[data-k=sch][data-v="2"]']:
        pg.click('#lols .lc'+sel);pg.wait_for_timeout(250);r.append(pg.evaluate(cnt))
    for k in range(6):pg.keyboard.press('ArrowDown');pg.wait_for_timeout(120);r.append(pg.evaluate(cnt))
    pg.click('#lotabs [data-c="1"]');pg.click('#lols .lc[data-v="2"]');pg.wait_for_timeout(200);r.append(pg.evaluate(cnt))
    pg.click('#loback');pg.wait_for_timeout(200);arena=pg.evaluate("scene.children.filter(o=>o===PLY.G).length")
    pg.evaluate("loOpen(0)");pg.wait_for_timeout(300);r.append(pg.evaluate(cnt))
    print('characters on the stage after each change:',r,'| player in arena after close:',arena,'| errs',errs)
    print('RESULT','PASS' if set(r)=={1} and arena==1 and not errs else 'FAIL')
