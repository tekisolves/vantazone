# PACKS (0.93): lighter textures, the same picture. Same places, same frame, three ways: the build in OLD (a folder with the last version), this build with ?webp,
# and this build packed. usage: python3 next-src/tests/packs.py [old build url]      prints how far apart the pictures are (0-255) and the graphics memory
import sys, io, base64, re, os, numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
NEW = os.environ.get('VZ_URL', 'http://localhost:8765'); OLD = next((a for a in sys.argv[1:] if a.startswith("http")), None); ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(9), t, flush=True)
SEED = "(()=>{let s=7;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}})()"
MEM = "VZN.engine.getLoadedTexturesCache().reduce((a,t)=>{const f=t._compression||'';const c=t.format>30000||/ktx2/.test(t.url||'')||t._vzPacked;const fmt=t.format;const bpp=fmt===37492||fmt===37493||fmt===33776||fmt===36196||fmt===35916||fmt===33777||fmt===35917?.5:fmt>30000?1:4;return a+t.width*t.height*bpp*(t.generateMipMaps||fmt>30000?1.333:1)/1048576},0)"
SPOTS = [(None, None, 1.57), (270, 100, 1.57), (300, 120, 2.6), (150, 110, .6), (120, 190, -.6), (330, 130, .3)]
# how far apart: clouds, light patches and water move between two runs, so the middle value and the three-quarter value count, not the average of everything
far = lambda a, b: float(np.percentile(np.abs(a - b).max(-1), 60))
def run(p, url, phone):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    kw = dict(viewport={'width': 640, 'height': 360}); 
    if phone: kw.update(has_touch=True, is_mobile=True, user_agent='Mozilla/5.0 (Linux; Android 13; moto e13) Mobile')
    g = b.new_context(**kw).new_page(); g.add_init_script(SEED); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:200])); E = g.evaluate
    g.goto(url + ('' if phone else '&q=high')); g.wait_for_function('window.VZN&&VZN.ready', timeout=200000); g.wait_for_timeout(1500)
    E("(()=>{const e=VZN.engine,S=VZN.scene;e.stopRenderLoop();e.getDeltaTime=()=>0.001;S.useConstantAnimationDeltaTime=true;S.mission&&(S.mission.update=()=>{});S.combat.brain.think=()=>false;for(const f of S.combat.foes){f.parked=true;f.root.setEnabled(false)}})()")
    pics = []
    for x, z, yaw in SPOTS:
        if x: E(f"(()=>{{const P=VZN.scene.player;P.pos.set({x},VZN.scene.worldGround({x},{z}),{z})}})()")
        E('VZN.engine.getDeltaTime=()=>400;VZN.scene.render();VZN.engine.getDeltaTime=()=>.001')   # (perf.js lists what is near three times a second: let it, or the trees of the last place are kept)
        for _ in range(2): E(f"(()=>{{const P=VZN.scene.player;P.yaw=P.bodyYaw={yaw};P.vx=P.vz=P.vy=0;for(let i=0;i<4;i++)VZN.scene.render()}})()"); g.wait_for_timeout(500)
        pics.append(np.array(Image.open(io.BytesIO(base64.b64decode(E("(()=>{VZN.scene.render();return VZN.engine.getRenderingCanvas().toDataURL('image/png')})()").split(',')[1]))).convert('RGB')).astype(int))
    m = E(MEM); packed = E("VZN.engine.getLoadedTexturesCache().filter(t=>t.format>30000).length"); b.close(); return pics, m, packed, errs
with sync_playwright() as p:
    for phone in ([True] if "phone" in sys.argv else [False] if "laptop" in sys.argv else [True, False]):
        q = '/next/index.html?explore&gun=rifle&tod=day'; w = run(p, NEW + q + '&webp', phone); k = run(p, NEW + q, phone); n = 'phone' if phone else 'laptop'
        if OLD: o = run(p, OLD + q, phone); d = [far(a, b) for a, b in zip(o[0], w[0])]; print('    ', n, 'last version', round(o[1]), 'MB'); check('SAME', max(d) <= 2, f'{n}: last version against this one, plain textures: ' + ' '.join(f'{x:.2f}' for x in d))
        d = [far(a, b) for a, b in zip(w[0], k[0])]; check('PICTURE', max(d) <= 4, f'{n}: plain against packed: ' + ' '.join(f'{x:.2f}' for x in d)); check('MEMORY', k[2] > 10 and k[1] < w[1] * .5, f'{n}: {w[1]:.0f} MB plain, {k[1]:.0f} MB packed ({k[2]} packed)'); check('ERRORS', not w[3] and not k[3], (w[3][:2], k[3][:2]))
        rows = [np.hstack([a.clip(0, 255), b_.clip(0, 255)]) for a, b_ in zip((o if OLD else w)[0], k[0])]; os.makedirs('/home/claude/work/shots', exist_ok=True); Image.fromarray(np.vstack(rows).astype('uint8')).save(f'/home/claude/work/shots/packs_{n}.jpg', quality=88)
print('RESULT', 'PASS' if ok else 'FAIL'); sys.exit(0 if ok else 1)
