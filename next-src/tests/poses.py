# (dev tool) shows each anime key pose (world/style.js POSES) at full weight, side-on and 3/4, on the idle base.
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import sys
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':360,'height':360});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(1000)
    S='VZN.scene.player'; names=pg.evaluate(f"Object.keys({S}.ch.style.POSES||{S}.ch.style.pose)") 
    names=sys.argv[1].split(',') if len(sys.argv)>1 else names
    pg.evaluate(f"{S}.ch.style.manual=true;{S}.ch.style.hold=true;{S}.pos.set(0,0,10);{S}.dbgUpper=(sys_up||null)".replace("sys_up",repr(sys.argv[2]) if len(sys.argv)>2 else "null"))
    tiles=[]
    for nm in ['(none)']+names:
        pg.evaluate(f"(n)=>{{const s={S}.ch.style;for(const k in s.want)s.want[k]=0;if(s.want[n]!==undefined)s.want[n]=1}}",nm)
        for a in (-1.5708,-0.7):
            pg.evaluate(f"{S}.photo={{d:2.8,h:1.0,a:{a},th:.95}}"); pg.wait_for_timeout(700)
            fn=f'/home/claude/shots/p_{nm}_{a}.png'; pg.screenshot(path=fn); tiles.append((f'{nm} {"side" if a<-1 else "3/4"}',fn))
    W=240;sheet=Image.new('RGB',(W*4,W*((len(tiles)+3)//4)))
    for i,(n,fn) in enumerate(tiles):
        im=Image.open(fn).crop((60,20,300,260)).resize((W,W)); ImageDraw.Draw(im).text((4,W-14),n,fill=(255,255,0)); sheet.paste(im,((i%4)*W,(i//4)*W))
    sheet.save('/home/claude/shots/poses.png'); print('errors',errs); b.close()
