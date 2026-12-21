# BRAIN test (0.45): stand on the road near the patrol and watch them. They must spot you, warn (aim) before they fire,
# hurt you over time, lose you when you leave, and never stand inside something solid.
from playwright.sync_api import sync_playwright
import sys, base64
H = """(()=>{const S=VZN.scene,E=VZN.engine;E.stopRenderLoop();E.getDeltaTime=()=>1000/30;S.useConstantAnimationDeltaTime=true;S.getAnimationRatio=()=>2;
 window.step=n=>{for(let i=0;i<n;i++)S.render()};return 0})()"""
STATE = """(()=>{const S=VZN.scene,P=S.player,C=S.combat;return {hp:Math.round(P.vitals.hp),sh:Math.round(P.vitals.shield),down:P.vitals.down,bolts:C.brain.bolts.filter(b=>b.life>0).length,
 f:C.foes.filter(f=>!f.parked).map(f=>{const p=f.ch.root.position;return [f.mind,f.sees?1:0,Math.round(Math.hypot(p.x-P.pos.x,p.z-P.pos.z)),C.brain.free(p.x,p.z,p.y)?'':'STUCK',+p.x.toFixed(1),+p.z.toFixed(1)]})}})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    errs = []; pg = b.new_page(viewport={'width': 640, 'height': 360}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); E = pg.evaluate
    E(H); E("step(5)")
    E("(()=>{const S=VZN.scene,P=S.player,b=S.marks.beacons[0];P.pos.set(b.x+4,S.worldGround(b.x+4,b.z),b.z);return 0})()"); E("step(5)")   # (walking up to a held Signal brings its guard)
    E("(()=>{const S=VZN.scene,P=S.player,f=S.combat.foes.find(f=>!f.parked).ch.root.position;P.pos.set(f.x+16,S.worldGround(f.x+16,f.z),f.z);P.yaw=P.bodyYaw=-Math.PI/2;return 0})()")
    seen = set(); stuck = 0; shot = 0
    for i in range(40):
        E("step(15)"); s = E(STATE); seen |= {f[0] for f in s['f']}; stuck += sum(1 for f in s['f'] if f[3])
        if i % 3 == 0: print(f"t={i*.5:4.1f}s hp {s['hp']} shield {s['sh']} bolts {s['bolts']}", [(f[0], f[1], f[2]) for f in s['f']], 'DOWN' if s['down'] else '')
        if shot < 3 and (s['bolts'] > 0 or any(f[0] == 'aim' for f in s['f'])) and i % 2 == 0:
            pg.screenshot(path=f'/home/claude/shots/brain_{shot}.png'); shot += 1
    print('states seen', sorted(seen), '| stuck samples', stuck)
    print('errors', errs[:5]); b.close()
