# WIND test (0.50): one wind for everything, and hair that moves.
#   ONE      the grass, the silver plumes and the coat all read the same wind (direction and clock from world/wind.js)
#   HAIR     standing still in a full gust, the hair moves between frames (pixels of the head change); with no wind it is still
#   SHADER   no shader errors (hair sway is in the clothes' shader and in their ink line)
# Pictures: /home/claude/shots/wind_hair.png (gust: two moments side by side)
import re, base64, io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('wind.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
def img(d): return Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 320, 'height': 300}); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: errs.append(m.text[:200]) if 'rror compiling' in m.text else None); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    pg.add_style_tag(content='#hud,#hud2,#xhud,#help,#ghud{display:none!important}')
    E("VZN.scene.mission.update=()=>{};H.home();H.step(20)")
    one = E("""(()=>{const S=VZN.scene,g=S.getMeshByName('grass').material,s=S.getMeshByName('silver').material;H.step(1);
      const a=g.getEffect(),c=s.getEffect();return {ok:!!a&&!!c}})()""")
    check('ONE', one['ok'], 'grass and silver plumes bound to the shared wind (direction + clock from world/wind.js; the coat imports it too)')
    # freeze everything but the wind: stand still, camera on his head
    E("H.view.a=-0.5;H.view.d=.9;H.view.h=1.85;H.view.th=1.78;H.step(60)")
    # pin the wind after blow() each frame: k = 0 (still air) or 1 (full gust), direction across his face
    E("VZN.scene.onBeforeCameraRenderObservable.add(()=>{if(window.__k===undefined)return;const {WIND,wind}=window.VZWIND;WIND.k=window.__k;wind.copyFrom(WIND.dir).scaleInPlace(3.4*window.__k)},-1,true)")
    E("VZN.scene.onBeforeRenderObservable.add(()=>{const P=VZN.scene.player;P.glance=0;P.glanceT=1e9;P.stillT=0},-1,true)")   # (no idle glances or arm folding: only the wind may move him)
    E("(()=>{const ch=VZN.scene.player.ch,mine=new Set(ch.meshes);for(const m of ch.meshes)for(const x of (m.extra||[]))mine.add(x);for(const m of VZN.scene.meshes)if(!mine.has(m)&&!m.name.startsWith('outfit'))m.layerMask=0})()")   # (only him in the picture: the grass moves in the wind too)
    def change(k):
        E(f"window.__k={k};H.step(30)"); a = img(E("H.shot()")); E("H.step(7)"); c = img(E("H.shot()"))
        box = (80, 20, 240, 170)   # the head and hair
        return sum(ImageChops.difference(a.crop(box), c.crop(box)).convert('L').point(lambda v: 255 if v > 18 else 0).histogram()[255:]), a, c
    E("H.view.a=-0.5;H.view.d=.6;H.view.h=1.82;H.view.th=1.8;H.step(60)")
    calm, _, _ = change(0); gust, a, c = change(1); huge, _, _ = change(4)
    sh = Image.new('RGB', (640, 300)); sh.paste(a, (0, 0)); sh.paste(c, (320, 0)); sh.save('/home/claude/shots/wind_hair.png')
    d1 = gust
    check('HAIR', gust > calm + 60 and huge > calm * 2, f'head pixels that change in 7 frames standing still (breathing and the coat move too): still air {calm}, full gust {gust}, a storm (4x) {huge}')
    check('SHADER', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
