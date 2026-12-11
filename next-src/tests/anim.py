# 0.4 animation check: hold each move and screenshot from a side camera; prints which clip each layer is on.
# -> /home/claude/shots/anim_sheet.png
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':560,'height':420});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=90000);pg.wait_for_timeout(800)
    # a side camera that follows the hero, rendered instead of the player camera (the player camera still drives aiming)
    pg.evaluate("""(()=>{const s=VZN.scene,P=s.player,C=P.cam.constructor;const c=new C('side',P.cam.position.clone(),s);c.minZ=.05;c.fov=.8;
      s.onBeforeRenderObservable.add(()=>{const p=P.pos;c.position.set(p.x+3.6,p.y+1.4,p.z+1.2);c.setTarget(new p.constructor(p.x,p.y+1,p.z))});s.activeCamera=c;
      P.update=((u)=>dt=>{u(dt);s.activeCamera=c})(P.update)})()""")
    shots=[]
    def snap(name,keys=(),ms=900,js=''):
        if js:pg.evaluate(js)
        for k in keys:pg.keyboard.down(k)
        pg.wait_for_timeout(ms)
        st=pg.evaluate("(()=>{const s=VZN.scene.player.ch.state;return s.L+' | '+s.U+(s.F?' | '+s.F:'')})()")
        pg.screenshot(path=f'/tmp/a_{name}.png');shots.append((name,st))
        for k in keys:pg.keyboard.up(k)
        pg.wait_for_timeout(250)
    snap('idle');snap('run fwd',['KeyW']);snap('strafe left',['KeyA']);snap('backpedal',['KeyS'])
    snap('aim up',js="VZN.scene.player.pitch=-.9");snap('aim down',js="VZN.scene.player.pitch=.9")
    pg.evaluate("VZN.scene.player.pitch=0");snap('sprint',['ShiftLeft','KeyW'])
    pg.keyboard.press('KeyC');snap('crouch walk',['KeyW']);pg.keyboard.press('KeyC')
    pg.keyboard.press('KeyQ');snap('roll',ms=300);pg.wait_for_timeout(600)
    pg.keyboard.press('Space');snap('jump',ms=250)
    pg.evaluate('VZN.scene.input.pending=true');pg.wait_for_timeout(300);pg.keyboard.press('KeyR');snap('reload',ms=500)
    for n,s in shots:print(f'{n:12s} {s}')
    S=Image.new('RGB',(4*280,3*210))
    from PIL import ImageDraw
    for i,(n,_) in enumerate(shots):
        im=Image.open(f'/tmp/a_{n}.png').resize((280,210));ImageDraw.Draw(im).text((6,190),n,fill=(255,255,0));S.paste(im,((i%4)*280,(i//4)*210))
    S.save('/home/claude/shots/anim_sheet.png');print('errors',errs);b.close()
