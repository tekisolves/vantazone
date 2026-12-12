# (dev tool) close-ups of the pistol in the hand for a few grip rotations, to pick GRIP in world/fx.js
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import json, sys
C=json.loads(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':360,'height':300});pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000)
    S='VZN.scene.player'; pg.evaluate(f"{S}.pos.set(0,0,-12);{S}.yaw=0;for(const m of {S}.ch.gear.gun.getChildMeshes()){{m.material=m.material.clone('dbg');m.material.emissiveColor.set(1,1,0)}}"); tiles=[]
    for i,(rot,pos) in enumerate(C):
        pg.evaluate(f"(()=>{{const g=VZN.scene.getTransformNodeByName('grip');g.rotation.set({rot[0]},{rot[1]},{rot[2]});g.position.set({pos[0]},{pos[1]},{pos[2]})}})()")
        for a in (-1.5708,-0.35):
            pg.evaluate(f"{S}.photo={{d:1.3,h:1.35,a:{a},th:1.3}}"); pg.wait_for_timeout(600); fn=f'/home/claude/shots/g{i}{a}.png'; pg.screenshot(path=fn); tiles.append((str(i)+' '+str(rot),fn))
    W=240;sh=Image.new('RGB',(W*4,200*((len(tiles)+3)//4)))
    for i,(n,fn) in enumerate(tiles):
        im=Image.open(fn).resize((W,200)); ImageDraw.Draw(im).text((4,186),n,fill=(255,255,0)); sh.paste(im,((i%4)*W,(i//4)*200))
    sh.save('/home/claude/shots/gun.png'); b.close()
