# PERF test (0.43): holds the line on what the Motorola has to do each frame. It can't measure a phone's graphics chip, so it counts
# the work: objects drawn, triangles, and the time the game's own code takes here (a laptop core; a cheap phone is ~5x slower).
import re
from playwright.sync_api import sync_playwright
H = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('perf.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(10), t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    c = b.new_context(viewport={'width': 800, 'height': 360}, has_touch=True, is_mobile=True, user_agent='Mozilla/5.0 (Linux; Android 13; moto g) Mobile'); g = c.new_page(); E = g.evaluate
    g.goto(__import__('os').environ.get('VZ_URL','http://localhost:8765')+'/next/index.html?explore&gun=pistol&tod=day'); g.wait_for_function('window.VZN&&VZN.ready', timeout=120000); g.wait_for_timeout(2500)
    check('tier', E("VZN.tier.name") == 'LOW', 'a phone with a graphics chip we don\'t know gets ' + E("VZN.tier.name"))
    E(H); E("H.home();H.step(10)"); E("VZN.engine.stopRenderLoop();(()=>{const gl=VZN.engine._gl;window.C=0;window.TR=0;for(const k of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced'])gl[k]=(m,n,t,o,i)=>{C++;TR+=n/3*(k.endsWith('Instanced')?(k[4]==='E'?i:o):1)}})()")
    worst = [0, 0, 0]
    for x, z, yaw, what in ((None, None, -1.57, 'road west'), (None, None, 1.57, 'city view'), (270, 100, 1.57, 'city gate'), (150, 110, .6, 'river'), (120, 190, -.6, 'deep woods'), (128, 160, 2.4, 'woods out')):
        if x: E(f"VZN.scene.player.pos.x={x};VZN.scene.player.pos.z={z}")
        # (0.44: shaders of things seen for the first time finish between frames: without this pause whole trees were missing from the count)
        E(f"VZN.scene.player.yaw={yaw};for(let i=0;i<30;i++)VZN.scene.render()"); g.wait_for_timeout(1500); E('H.step(30)'); g.wait_for_timeout(800)
        r = E(f"(()=>{{VZN.scene.player.yaw={yaw};for(let i=0;i<30;i++)VZN.scene.render();C=TR=0;H.inp.y=1;const t=performance.now();for(let i=0;i<120;i++)VZN.scene.render();const q=[C/120,TR/120,(performance.now()-t)/120];H.inp.y=0;return q}})()"); print('    ', what.ljust(10), '%d draws, %dk triangles, %.1f ms' % (r[0], r[1] / 1e3, r[2])); worst = [max(a, b_) for a, b_ in zip(worst, r)]
    # (0.124 was 9 ms: the 300 of the Watch and their posts cost about 0.7 ms more here; the main branch before them measured 7.8 to 8.4)
    check('draws', worst[0] < 260, f'{worst[0]:.0f} at worst (was 748 before 0.43)'); check('triangles', worst[1] < 320e3, f'{worst[1] / 1e3:.0f}k at worst (moves by ~20k with how near the patrol is)'); check('script', worst[2] < 10, f'{worst[2]:.1f} ms at worst'); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
