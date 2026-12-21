# renders the current gun holds: rest (gun at side), hip ready (after a shot), ADS; side / front / game camera
import re,sys,base64,io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
src=open(__file__.replace('holds_film.py','aim.py')).read()
HARNESS=re.search(r'HARNESS = """(.*?)"""',src,re.S).group(1)
img=lambda s: Image.open(io.BytesIO(base64.b64decode(s.split(',')[1])))
out=sys.argv[1] if len(sys.argv)>1 else 'holds'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':400,'height':400});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day');pg.wait_for_function('window.VZN&&VZN.ready',timeout=180000);pg.wait_for_timeout(1500)
    pg.add_style_tag(content='#hud,#hud2,#xhud,#help,#clickplay{display:none!important}')
    pg.evaluate(HARNESS)
    # the test camera moves round him, so aim at a point 40 m ahead of him at head height (not at the test camera)
    pg.evaluate("VZN.scene.onBeforeRenderObservable.add(()=>{const P=VZN.scene.player,st=P.ch.style,V=P.pos.constructor;st.aimPt=P.pos.add(new V(Math.sin(P.bodyYaw)*40,1.6,Math.cos(P.bodyYaw)*40))})")
    tiles=[]
    def state(name):
        pg.evaluate("H.home();H.inp.x=0;H.inp.y=0;H.inp.fire=false;H.inp.aim=false")
        if name=='rest': pg.evaluate("H.step(150)")
        if name=='hip': pg.evaluate("H.step(60);H.inp.fire=true;H.step(3);H.inp.fire=false;H.step(30)")
        if name=='ads': pg.evaluate("H.inp.aim=true;H.step(60)")
    for name in ['rest','hip','ads']:
        state(name)
        for vn,(a,d,h,th) in [('side',(-1.5708,2.2,1.3,1.2)),('front',(0,2.2,1.4,1.25)),('3q',(-.7,2.0,1.45,1.25)),('cam',(2.75,2.4,1.7,1.4))]:
            pg.evaluate(f"H.view.a={a};H.view.d={d};H.view.h={h};H.view.th={th}")
            im=img(pg.evaluate("H.shot()")).resize((300,300));ImageDraw.Draw(im).text((5,5),name+' '+vn,fill=(255,255,0));tiles.append(im)
    b.close()
sh=Image.new('RGB',(1200,900))
for i,t in enumerate(tiles): sh.paste(t,((i%4)*300,(i//4)*300))
sh.save(f'/home/claude/shots/{out}.png');print('errors',errs[:2])
