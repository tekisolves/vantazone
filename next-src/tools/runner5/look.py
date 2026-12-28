# takes pictures of his page the way a phone shows it: python tools/runner5/look.py out.jpg view[,view..] [w h] [js]
import sys, os, http.server, threading, functools, io
from playwright.sync_api import sync_playwright
import numpy as np, cv2
out, views = sys.argv[1], sys.argv[2].split(','); w, h = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (412, 800); js = sys.argv[5] if len(sys.argv) > 5 else ''
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'card/dist')); H.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1.5)
    pg.on('console', lambda m: print('LOG', m.text[:400]) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: print('ERR', str(e)[:400]))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=150000); pg.evaluate('window.VZstill=true'); ims = []
    if js: pg.evaluate(js)
    for v in views:
        name, _, at = v.partition('@')
        pg.evaluate("""([v,at])=>{const N=VZN;N.go(v,true);for(let i=0;i<3;i++)N.scene.render();const c={walk:'walk',run:'run'}[v]||'idle',g=N.clips[c];for(const k in N.clips)if(k!==c)N.clips[k].stop();if(!g.isPlaying)g.start(true);g.setWeightForAllAnimatables(1);g.goToFrame(g.from+(g.to-g.from)*(at===''?.2:+at));g.pause();N.scene.render();N.scene.render();g.restart?.()}""", [name, at])
        ims.append(cv2.imdecode(np.frombuffer(pg.screenshot(type='png'), 'u1'), 1))
    cv2.imwrite(out, np.hstack(ims), [cv2.IMWRITE_JPEG_QUALITY, 92]); print('TRIS', pg.evaluate('VZN.scene.getActiveMeshes().length'), pg.evaluate("VZN.scene.meshes.reduce((a,m)=>a+m.getTotalIndices()/3,0)"))
