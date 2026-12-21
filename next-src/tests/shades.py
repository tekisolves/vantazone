# SHADES test (0.37): the fitted glasses must not touch his head anywhere (fit.minGap >= 0). Also renders the hero's head from 4 angles (front, 3/4, side, top-ish) + the normal game camera, one sheet
from playwright.sync_api import sync_playwright
from PIL import Image
import sys
out=sys.argv[1] if len(sys.argv)>1 else 'shades'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':480,'height':360});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(2500)
    pg.add_style_tag(content='#hud,#hud2,#xhud,#help{display:none!important}')
    fit=pg.evaluate('VZN.scene.hero.shades.fit'); print('fit',fit)
    pg.screenshot(path='/home/claude/shots/s_game.png')
    pg.evaluate("(()=>{const s=VZN.scene;s.combat.update=()=>{};s.player.update=()=>{};})()")
    tiles=['/home/claude/shots/s_game.png']
    for i,(ang,up) in enumerate([(0,0),(.7,.05),(1.57,0),(2.6,.1)]):
        pg.evaluate(f"""(()=>{{const s=VZN.scene,h=s.hero,head=h.nodes['Head_'+h.tag],c=s.player.cam;const V=c.position.constructor;
          const m=h.root.getWorldMatrix(),F=V.TransformNormal(V.Forward(),m).normalize(),R=V.TransformNormal(V.Right(),m).normalize();
          const hp=head.getAbsolutePosition().add(new V(0,.09,0));const d=F.scale(Math.cos({ang})).add(R.scale(Math.sin({ang}))).normalize();
          c.position.copyFrom(hp.add(d.scale(.55)).add(new V(0,{up},0)));c.setTarget(hp);c.fov=.55;}})()""")
        pg.wait_for_timeout(2500);fn=f'/home/claude/shots/s_{i}.png';pg.screenshot(path=fn);tiles.append(fn)
    b.close()
sh=Image.new('RGB',(240*5,180))
for i,f in enumerate(tiles): sh.paste(Image.open(f).resize((240,180)),(i*240,0))
sh.save(f'/home/claude/shots/{out}.png');print('errors',errs[:2])
print('RESULT','PASS' if fit and fit['minGap']>=0 and not errs else 'FAIL')
