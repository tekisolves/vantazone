# LOOK test (The Island step 1): Explore at each time of day, from three views (town street, open field toward the
# hills, hero close-up). Laptop profile. Writes shots/look_<tod>.png sheets. Optional: argv[1] = port (to shoot an
# older build for before/after), argv[2] = comma list of tods.
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import sys
port=sys.argv[1] if len(sys.argv)>1 else '8765'; tods=(sys.argv[2] if len(sys.argv)>2 else 'morning,day,dusk,night').split(',')
VIEWS=[('field',(250,141.8),-1.2,.06),('town',(399.6-28,133),1.57,.02),('hills',(160,70),-2.4,.1)]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    errs=[]
    for tod in tods:
        pg=b.new_page(viewport={'width':640,'height':360});pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(f'http://localhost:{port}/next/index.html?explore&gun=pistol&q=mid&tod={tod}');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(2000)
        S='VZN.scene.player'; tiles=[]
        for name,(x,z),yaw,pitch in VIEWS:
            pg.evaluate(f"{S}.pos.set({x},VZN.scene.worldGround?VZN.scene.worldGround({x},{z}):0,{z});{S}.vy=0;{S}.yaw={yaw};{S}.pitch={pitch}");pg.wait_for_timeout(2500)
            fn=f'/home/claude/shots/look_{port}_{tod}_{name}.png';pg.screenshot(path=fn);tiles.append(fn)
        pg.close()
        W=320;H=180;sh=Image.new('RGB',(W*3,H))
        for i,fn in enumerate(tiles): sh.paste(Image.open(fn).resize((W,H)),(i*W,0))
        ImageDraw.Draw(sh).text((6,6),f'{tod} ({port})',fill=(255,255,0)); sh.save(f'/home/claude/shots/look_{port}_{tod}.png')
    print('errors',errs[:3]); b.close()
