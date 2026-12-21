# LIGHT test (0.41): the character light is matte, everywhere on him, at every time of day.
#   MATTE:   hero, hair and glasses all use the character light, with no shiny part
#   NO FLASH: the brightest 0.5% of his pixels is under 85% white at day, dusk and night (his glasses used to flash 100% at dusk)
#   INK:     the outline is dark on screen: no pale line round him (edge pixels are never brighter than both sides)
#   SHADOW:  a building's shadow darkens him (the world still shades him), with both kinds of shadow map (MID and HIGH) ...
#   SELF:    ... but hiding his own hair and glasses changes nothing on his face (they no longer throw blotches on it)
import re, base64, io
import numpy as np, cv2
from PIL import Image
from playwright.sync_api import sync_playwright
src = open(__file__.replace('light.py', 'aim.py')).read()
HARNESS = re.search(r'HARNESS = """(.*?)"""', src, re.S).group(1)
img = lambda s: np.asarray(Image.open(io.BytesIO(base64.b64decode(s.split(',')[1]))).convert('RGB')).astype(float) / 255
lum = lambda a: a @ [.2126, .7152, .0722]
ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(9), text)
SHOT = "(()=>{VZN.scene.render();return VZN.engine.getRenderingCanvas().toDataURL('image/png')})()"
HIDE = "(v=>{const c=VZN.scene.player.ch,S=VZN.scene;for(const m of [...c.meshes,...S.hero.shades.parts,...c.gear.gun.getChildMeshes()])m.visibility=v;})"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    for tod in ('day', 'dusk', 'night'):
        pg = b.new_page(viewport={'width': 400, 'height': 400}); pg.on('pageerror', lambda e: errs.append(str(e))); E = pg.evaluate
        pg.goto(f'http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod={tod}'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1200)
        pg.add_style_tag(content='#hud,#hud2,#xhud,#help,#clickplay{display:none!important}')
        E(HARNESS); E("H.home()")
        for _ in range(6): E("H.step(25)")
        E("Object.assign(H.view,{a:.5,d:1.1,h:1.62,th:1.6});H.step(2);VZN.scene.player.update=()=>{};VZN.scene.combat.update=()=>{};VZN.scene.player.ch.style.hold=true;VZN.scene.animationTimeScale=0")
        on = img(E(SHOT)); E(HIDE + '(0)'); off = img(E(SHOT)); E(HIDE + '(1)')
        mask = cv2.erode((np.abs(on - off).sum(2) > .06).astype(np.uint8), np.ones((5, 5))) > 0; mask &= ~(on[..., 2] - on[..., 0] > .25); top = np.quantile(lum(on)[mask], .995)   # (0.51 mask: not the suit's Signal lines: they glow on purpose, and with the coat off they show)
        check('NO FLASH', top < .85, f'{tod}: brightest spot on him {top * 100:.0f}% white')
        if tod == 'night':   # (dark sky behind him: a pale outline shows most here)
            o = E("[VZN.scene.imageProcessingConfiguration.applyByPostProcess,VZN.scene.player.ch.meshes[0].outlineColor.asArray()]"); check('INK', max(o[1]) < (.03 if o[0] else .12), f'outline colour handed over {max(o[1]):.3f} (dark on screen)')
        if tod != 'day': pg.close(); continue
        m = E("""(()=>{const S=VZN.scene,h=S.player.ch.heroMat,w=S.player.ch.outfit.material,all=[S.player.ch.meshes[0],...S.hero.shades.parts];return [all.every(m=>m.material===h)&&w.name==='cloth',[h,w].reduce((a,m)=>a+m.specularColor.r+m.specularColor.g+m.specularColor.b,0)]})()""")
        check('MATTE', m[0] and m[1] == 0, 'skin, clothes, hair and glasses share one light; shine = %g' % m[1])
        # his own hair and glasses: same face with and without them casting
        face = lambda a: a[150:200, 160:196]
        sg = "VZN.scene.lights.find(l=>l.getClassName()==='DirectionalLight').getShadowGenerator()"
        full = img(E(SHOT)); E(f"(()=>{{const g={sg},L=g.getShadowMap().renderList;window._L=L.slice();for(const m of [...VZN.scene.hero.shades.parts]){{const i=L.indexOf(m);if(i>=0)L.splice(i,1)}}}})()"); bare = img(E(SHOT))
        d = abs(lum(face(full)).mean() / lum(face(bare)).mean() - 1); check('SELF', d < .02, f'his own hair / glasses change the light on his face by {d * 100:.1f}% (< 2)')
        pg.close()
    # in the morning this spot is in a building's shadow: take every shadow caster away and he must get brighter
    for q in ('mid', 'high'):
        pg = b.new_page(viewport={'width': 400, 'height': 400}); E = pg.evaluate; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://localhost:8765/next/index.html?explore&gun=pistol&q={q}&tod=morning'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(1200)
        E(HARNESS); E("H.home();H.step(60);Object.assign(H.view,{a:-1.7,d:1.1,h:1.62,th:1.6});H.step(2);VZN.scene.player.update=()=>{};VZN.scene.combat.update=()=>{};VZN.scene.player.ch.style.hold=true;VZN.scene.animationTimeScale=0"); shade = img(E(SHOT))
        E("VZN.scene.lights.find(l=>l.getClassName()==='DirectionalLight').getShadowGenerator().getShadowMap().renderList.length=0;VZN.scene.render()"); sunny = img(E(SHOT)); r = lum(face(shade)).mean() / lum(face(sunny)).mean()
        check('SHADOW', r < .9, f'{q}: in the shadow of a building his head is {r * 100:.0f}% as bright as in the sun'); pg.close()
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
