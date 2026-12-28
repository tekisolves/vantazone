# presses the real buttons on his page and takes pictures while it plays: python tools/runner5/tap.py out.jpg
import sys, os, http.server, threading, functools
from playwright.sync_api import sync_playwright
import numpy as np, cv2
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'card/dist')); http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); errs = []; ims = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 412, 'height': 760}); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and '404' not in m.text else None)
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=150000)
    def shot(ms): pg.wait_for_timeout(ms); i = cv2.imdecode(np.frombuffer(pg.screenshot(type='png', timeout=90000), 'u1'), 1); ims.append(cv2.resize(i, (int(i.shape[1] * 760 / i.shape[0]), 760)))
    pg.click('#sh'); pg.click('[data-v=face]'); shot(9000); pg.click('#sh'); pg.click('#pw'); pg.click('[data-v=stand]'); shot(9000); pg.click('[data-v=run]'); shot(9000)
    pg.mouse.move(200, 350); pg.mouse.down(); pg.mouse.move(320, 350, steps=4); pg.mouse.up(); shot(4000); pg.set_viewport_size({'width': 844, 'height': 390}); pg.click('[data-v=stand]'); shot(8000)
    print('playing', pg.evaluate("Object.entries(VZN.clips).filter(([k,c])=>c.isPlaying).map(([k])=>k)"), 'errors', errs)
cv2.imwrite(sys.argv[1], np.hstack(ims), [cv2.IMWRITE_JPEG_QUALITY, 90])
