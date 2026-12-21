# 0.28: free run faces the move, combat strafes (limited), running jump leaps, idle head tracks the aim.
# Run from the repo root's server on :8765 (same as stance.py).
from playwright.sync_api import sync_playwright
src = open(__file__.replace('freerun.py', 'stance.py')).read()
HARNESS = src[src.index('HARNESS = """') + 13:src.index('"""', src.index('HARNESS = """') + 13)]
ok = True; errs = []
def chk(c, msg):
    global ok
    print(('ok  ' if c else 'FAIL') + ' ' + msg); ok &= bool(c)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def page():
        pg = b.new_page(viewport={'width': 200, 'height': 200}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000)
        pg.evaluate(HARNESS); pg.evaluate('H.home()'); return pg
    st = "(()=>{const P=VZN.scene.player;return {leg:P.legOff*57.3,tw:P.ch.state.twist*57.3,sp:Math.hypot(P.vx,P.vz),x:P.pos.x,z:P.pos.z,g:P.ground,lk:P.ch.style.leapK,look:P.ch.style.look}})()"
    pg = page(); E = pg.evaluate
    E('H.inp.x=1;H.step(60)'); s = E(st)
    chk(abs(abs(s['leg']) - 90) < 8 and abs(s['tw']) < 3, f"free run right: body turns to the move (legs {s['leg']:.0f} deg), torso straight (twist {s['tw']:.0f})")
    E('VZN.scene.input.aim=true;H.step(40)'); s = E(st)
    chk(abs(s['leg']) <= 61 and abs(s['tw']) > 30, f"aiming, strafing right: legs {s['leg']:.0f} deg (<= 60), torso back to the aim {s['tw']:.0f}")
    pg.close()
    def jump(y, spr):
        pg = page(); E = pg.evaluate
        E(f'H.inp.y={y};H.inp.sprint={spr};H.step(120)'); a = E(st); E('VZN.scene.player.jumpBuf=.15;H.step(6)'); m = E(st)
        for _ in range(60):
            E('H.step(1)'); s = E(st)
            if s['g']: break
        pg.close(); return ((s['x'] - a['x']) ** 2 + (s['z'] - a['z']) ** 2) ** .5, m['lk']
    d, lk = jump(1, 'true')
    chk(lk > .7 and d > 5.8, f"sprint jump: leap pose {lk:.2f}, covers {d:.1f} m (> 5.8; 0.28 was 4.6)")
    pg = page(); E = pg.evaluate
    E('H.step(80);VZN.scene.player.yaw+=.7;H.step(40)'); s = E(st)
    chk(s['look'] > .2, f"idle: head turns toward the aim ({s['look']:.2f} rad on top of the chest)")
    pg.close(); b.close()
print('errors', errs[:3]); print('RESULT', 'PASS' if ok and not errs else 'FAIL')
