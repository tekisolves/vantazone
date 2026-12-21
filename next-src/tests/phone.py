# PHONE SAFETY test (0.50)
#   WARM   the loading screen compiles the shaders of everything hidden at the start, so the first shot, push, Rush and jump compile
#          (almost) nothing new mid-game (each new shader is a freeze of up to a few hundred ms on a phone)
#   HEAT   20 s under 20 FPS with the resolution already at its lowest: grass and plumes thin out (CAPS.shed); 25 s at 60 FPS: back
#   LOWP   on a chip without high-precision pixel maths (forced with ?lowp) the game starts with the hatching off and no errors
import re
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('phone.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 240, 'height': 200}); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=240000); pg.wait_for_timeout(500); E(HARNESS)
    E("(()=>{const I=VZN.scene.input,o=I.poll;I.poll=function(dt){o.call(this,dt);const i=H.inp;I.jump=i.jump===1;I.roll=!!i.roll;I.rollHeld=!!i.rollHeld;if(i.pulse){I.pulse=true;i.pulse=0}if(i.roll)i.roll=0;if(i.jump===1)i.jump=0}})();VZN.scene.mission.update=()=>{}")
    n0 = E("Object.keys(VZN.engine._compiledEffects).length")
    E("H.home();H.step(20);H.inp.fire=true;H.step(3);H.inp.fire=false;H.step(30);H.inp.pulse=1;H.step(90);H.inp.y=1;H.inp.rollHeld=true;H.inp.roll=1;H.step(40);H.inp.rollHeld=false;H.inp.jump=1;H.step(40);H.inp.y=0;H.step(20)")
    n1 = E("Object.keys(VZN.engine._compiledEffects).length"); w = E("VZN.warmed")
    check('WARM', w > 50 and n1 - n0 <= 4, f'{w} hidden meshes warmed at load; shaders compiled later by a shot, the push, a Rush and a jump: {n1 - n0}')
    s = E("""(()=>{const r=VZN.res;for(let i=0;i<60*4;i++)r(1/60);let s1=0;for(let i=0;i<20*22;i++){r(1/20)}s1=VZN.CAPS.shed;for(let i=0;i<60*26;i++)r(1/60);return [s1,VZN.CAPS.shed]})()""")
    check('HEAT', s[0] == 1 and s[1] == 0, f'after 22 s at 20 FPS shed={s[0]}; after 26 s at 60 FPS shed={s[1]}')
    pg2 = b.new_page(viewport={'width': 240, 'height': 200}); e2 = []; pg2.on('pageerror', lambda e: e2.append(str(e)[:200])); pg2.on('console', lambda m: e2.append(m.text[:200]) if 'rror compiling' in m.text else None)
    pg2.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day&lowp'); pg2.wait_for_function('window.VZN&&VZN.ready', timeout=240000); pg2.wait_for_timeout(1500)
    check('LOWP', pg2.evaluate('VZN.CAPS.lowp') and not e2, f'low-precision path: hatching off, errors {e2[:1]}')
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
