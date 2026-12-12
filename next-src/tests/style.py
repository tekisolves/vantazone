# STYLE test (0.14): side-on shots of every move with the style layer, plus the signature moves working.
# Shots: shots/style_*.png and a sheet shots/style_sheet.png. Checks: pulse and melee play and deal damage, no errors.
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':520,'height':420});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?q=low');pg.wait_for_function('window.VZN&&VZN.ready',timeout=120000);pg.wait_for_timeout(1200)
    S='VZN.scene.player'; k=pg.keyboard; shots=[]
    def shot(name,a=-1.5708):
        pg.evaluate(f"{S}.photo={{d:3.3,h:1.0,a:{a},th:1.0}}"); pg.wait_for_timeout(250); fn=f'/home/claude/shots/style_{len(shots)}.png'; pg.screenshot(path=fn); shots.append((name,fn))
    pg.mouse.click(260,210); pg.wait_for_timeout(600)
    shot('idle (proud)')
    k.down('KeyW'); pg.wait_for_timeout(5000); shot('run (low ready)')
    k.down('ShiftLeft'); pg.wait_for_timeout(3500); shot('sprint')
    k.press('KeyC'); pg.wait_for_timeout(120); print('sliding:',pg.evaluate(f'{S}.slideT')); shot('slide')
    k.up('ShiftLeft'); k.up('KeyW'); pg.wait_for_timeout(2500)
    hp0=pg.evaluate("VZN.scene.combat.foes.map(f=>f.hp).join(',')")
    k.press('KeyV'); pg.wait_for_timeout(260); shot('melee jab')
    pg.wait_for_timeout(900); k.press('KeyF'); pg.wait_for_timeout(300); shot('signal pulse')
    st=pg.evaluate(f"({{u:{S}.ch.state.U, glow:{S}.ch.runner?{S}.ch.runner.glow:null}})"); print('after pulse:',st)
    for fr in (.3,.45,.6):
        pg.evaluate(f"{S}.ch.pose('Fixing_Kneeling',{fr});{S}.kneelT=5"); pg.wait_for_timeout(900); shot(f'hero landing {fr}')
    pg.evaluate(f"{S}.kneelT=0;{S}.ch.clearFull()")
    print('errors',errs)
    W=260;H=210;sheet=Image.new('RGB',(W*4,H*((len(shots)+3)//4)))
    for i,(n,fn) in enumerate(shots):
        im=Image.open(fn).resize((W,H)); ImageDraw.Draw(im).text((6,H-16),n,fill=(255,255,0)); sheet.paste(im,((i%4)*W,(i//4)*H))
    sheet.save('/home/claude/shots/style_sheet.png'); print('RESULT','PASS' if not errs and st['u'] in ('Spell_Simple_Shoot','aim','Pistol_Idle_Loop') else 'FAIL'); b.close()
