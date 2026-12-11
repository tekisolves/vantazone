# close-ups of the operator on the loadout stage: full body + hands on the gun, several angles
import sys
from playwright.sync_api import sync_playwright
OUT='/home/claude/shots/'+(sys.argv[1] if len(sys.argv)>1 else 'a')+'_'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':720});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html');pg.wait_for_function('CH.ok&&!!PLY',timeout=30000);pg.wait_for_timeout(1500)
    pg.keyboard.press('KeyL');pg.wait_for_timeout(600)
    BODY=int(sys.argv[2]) if len(sys.argv)>2 else 0;GUN=int(sys.argv[3]) if len(sys.argv)>3 else 0
    pg.evaluate("loCat(0,1)");pg.wait_for_timeout(300)
    pg.evaluate(f"(()=>{{const i=LO.items.findIndex(t=>t.k=='body'&&t.v=={BODY});LO.foc=i;loEquip()}})()");pg.wait_for_timeout(1200)
    for yaw in [0.5,-0.6]:
        pg.evaluate(f"LO.yaw={yaw};LO.yt=null;LO.vy=0;LO.idle=0");pg.wait_for_timeout(500);pg.screenshot(path=OUT+f'body_{yaw}.png')
    pg.evaluate("loCat(1,1)");pg.wait_for_timeout(300)
    pg.evaluate(f"(()=>{{const i=LO.items.findIndex(t=>t.k=='gun'&&t.v=={GUN});LO.foc=i;loEquip()}})()");pg.wait_for_timeout(2900)   # weapon: wait for the inspect to end
    for yaw in [0.0,0.9,-0.9,2.6]:
        pg.evaluate(f"""(()=>{{LO.yaw={yaw};LO.yt=null;LO.vy=0;LO.idle=0;PLY.G.rotation.set(0,{yaw},0);PLY.G.updateMatrixWorld(true);
          const sk=PLY.sm.skeleton,bi=sk.bones.findIndex(b=>b.name==='hand_r');PLY.G.updateMatrixWorld(true);const h=new THREE.Vector3(...gunFrame(PLY.bi%2==1).L(.17,0)).applyMatrix4(sk.boneInverses[bi]).applyMatrix4(sk.bones[bi].matrixWorld);LO.cd=[h.x,h.y,h.z+.55];LO.tx=h.x;LO.ty=h.y;LO.cz=h.z+.55}})()""")
        pg.wait_for_timeout(500);pg.screenshot(path=OUT+f'hand_{yaw}.png',clip={'x':340,'y':120,'width':600,'height':480})
    print('errs',errs)
