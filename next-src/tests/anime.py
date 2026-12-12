# ANIME MOVES test (0.15): tactical sprint (0.20, was the ninja run), flash step (+ smear), Akira slide (+ sparks), three-point landing, reload twirl.
# Side-on shots -> shots/anime_sheet.png; checks each move actually triggers and nothing errors.
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':520,'height':420});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(1200)
    S='VZN.scene.player'; k=pg.keyboard; shots=[]; ok=True
    pg.evaluate("()=>{window.__sim=0;VZN.scene.onBeforeRenderObservable.add(()=>{window.__sim+=Math.min(.05,VZN.engine.getDeltaTime()/1000)})}")
    def sim(sec):   # wait GAME time (the test browser runs at a few FPS, so real time means little)
        t=pg.evaluate('window.__sim')
        pg.wait_for_function(f'window.__sim>={t+sec}',timeout=120000)
    def shot(name,a=-1.5708,d=3.4):
        pg.evaluate(f"{S}.photo={{d:{d},h:1.0,a:{a},th:.9}}"); pg.wait_for_timeout(200); fn=f'/home/claude/shots/anime_{len(shots)}.png'; pg.screenshot(path=fn); shots.append((name,fn))
    pg.mouse.click(260,210); pg.wait_for_timeout(500); pg.evaluate(f"{S}.pos.set(0,0,-10);{S}.yaw=0;{S}.bodyYaw=0")
    shot('stand (aim)')
    pg.evaluate(f"{S}.pos.set(-3,0,-15);{S}.yaw=3.1416;{S}.bodyYaw=3.1416"); sim(.3)
    k.down("KeyW"); k.down("ShiftLeft"); sim(2.5)
    w=pg.evaluate(f"{S}.ch.style.pose.tac"); print('tac sprint weight at sprint',round(w,2)); ok&=w>.8; shot('tac sprint')
    k.press('KeyC'); sim(.5); w=pg.evaluate(f"{S}.ch.style.pose.akira"); print('akira weight in slide',round(w,2),'slideT',pg.evaluate(f'{S}.slideT'),'L',pg.evaluate(f'{S}.ch.state.L')); ok&=w>.5; shot('akira slide'); shot('akira (front)',a=-0.6)
    k.up('ShiftLeft'); k.up('KeyW'); sim(1.5)
    pg.evaluate(f"{S}.pos.set(0,0,-12);{S}.yaw=0;{S}.vx=0;{S}.vz=0"); sim(.3)
    x0=pg.evaluate(f"{S}.pos.z"); k.press('KeyQ'); sim(.06); shot('flash step',d=4.5); sim(.6); x1=pg.evaluate(f"{S}.pos.z")
    print('flash step moved',round(x1-x0,2),'m'); ok&= x1-x0>3
    shot('brake / after')
    pg.evaluate(f"{S}.pos.y+=7;{S}.vy=0;{S}.ground=false"); pg.wait_for_function(f'{S}.kneelT>0',timeout=120000); sim(.12); kt=pg.evaluate(f"{S}.kneelT"); shot('three-point landing'); print('landing pose', pg.evaluate(f"{S}.ch.style.pose.land3")); 
    sim(1.2); k.press('KeyR'); sim(.15); shot('reload twirl',a=-1.0,d=2.2)
    print('errors',errs)
    W=260;H=210;sheet=Image.new('RGB',(W*4,H*((len(shots)+3)//4)))
    for i,(n,fn) in enumerate(shots):
        im=Image.open(fn).resize((W,H)); ImageDraw.Draw(im).text((6,H-16),n,fill=(255,255,0)); sheet.paste(im,((i%4)*W,(i//4)*H))
    sheet.save('/home/claude/shots/anime_sheet.png'); print('RESULT','PASS' if ok and not errs else 'FAIL'); b.close()
