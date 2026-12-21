# HERO LOOK test: the hero in Explore, front + three-quarter, light and dark skin. Checks no errors and that the hero
# is not "black": the mean brightness of the hero's pixels (vs the 0.6.0 look) is printed. Shots: shots/hero_*.png
from playwright.sync_api import sync_playwright
from PIL import Image, ImageStat
S="VZN.scene"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ok=True
    for skin in ['light','dark']:
        pg=b.new_page(viewport={'width':900,'height':600});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
        pg.goto(f'http://localhost:8765/next/index.html?explore&gun=pistol&skin={skin}');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(1500)
        for i,(a,d,h,th) in enumerate([(0,2.4,1.45,1.15),(.7,2.6,1.5,1.15),(0,.75,1.7,1.66)]):
            pg.evaluate(f"{S}.player.photo={{a:{a},d:{d},h:{h},th:{th}}}");pg.wait_for_timeout(1200)
            f=f'/home/claude/shots/hero_{skin}_{i}.png';pg.screenshot(path=f)
            if i==0:
                im=Image.open(f).convert('L').crop((350,150,550,560));print(skin,'hero area mean brightness',round(ImageStat.Stat(im).mean[0],1))
        print(skin,'errors',errs[:3]);ok=ok and not errs;pg.close()
    print('RESULT','PASS' if ok else 'FAIL')
