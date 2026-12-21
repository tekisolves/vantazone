from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':480,'height':360});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(2500)
    pg.add_style_tag(content='#hud,#hud2,#xhud,#help{display:none!important}')
    print('hair',pg.evaluate('VZN.scene.hero.hair&&VZN.scene.hero.hair.stats'),'fit',pg.evaluate('VZN.scene.hero.shades.fit.minGap'))
    pg.screenshot(path='/home/claude/shots/h_game.png')
    pg.evaluate("(()=>{const s=VZN.scene;s.combat.update=()=>{};s.player.update=()=>{};})()")
    tiles=['/home/claude/shots/h_game.png']
    for i,(ang,up) in enumerate([(0,.03),(.8,.06),(1.57,0),(2.6,.08),(3.14,.12)]):
        pg.evaluate(f"""(()=>{{const s=VZN.scene,h=s.hero,head=h.nodes['Head_'+h.tag],c=s.player.cam;const V=c.position.constructor;
          const m=h.root.getWorldMatrix(),F=V.TransformNormal(V.Forward(),m).normalize(),R=V.TransformNormal(V.Right(),m).normalize();
          const hp=head.getAbsolutePosition().add(new V(0,.1,0)).add(F.scale(-.02));const d=F.scale(Math.cos({ang})).add(R.scale(Math.sin({ang}))).normalize();
          c.position.copyFrom(hp.add(d.scale(.62)).add(new V(0,{up},0)));c.setTarget(hp);c.fov=.6;}})()""")
        pg.wait_for_timeout(2500);fn=f'/home/claude/shots/h_{i}.png';pg.screenshot(path=fn);tiles.append(fn)
    b.close()
sh=Image.new('RGB',(480*3,360*2))
for i,f in enumerate(tiles): sh.paste(Image.open(f),((i%3)*480,(i//3)*360))
sh.save('/home/claude/shots/hair.png');print('errors',errs[:2])
