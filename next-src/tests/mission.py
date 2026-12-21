# MISSION test (0.45): play it through by cheat: go to held Signals, drop the guards, touch them, meet the Warden, beat him.
from playwright.sync_api import sync_playwright
H = """(()=>{const S=VZN.scene,E=VZN.engine;E.stopRenderLoop();E.getDeltaTime=()=>1000/30;S.useConstantAnimationDeltaTime=true;S.getAnimationRatio=()=>2;window.step=n=>{for(let i=0;i<n;i++)S.render()};
 window.go=i=>{const b=S.marks.beacons.find(q=>q.i===i),P=S.player;P.pos.set(b.x+20,S.worldGround(b.x+20,b.z+3)+.2,b.z+3);P.yaw=P.bodyYaw=-Math.PI/2;return b.n};
 window.kill=()=>{for(const f of S.combat.foes)if(!f.parked&&!f.dead&&!f.boss)f.hurt(999,'chest')};
 window.touch=i=>{const b=S.marks.beacons.find(q=>q.i===i);S.player.pos.set(b.x+1,b.y,b.z+1)};
 window.st=()=>({goal:document.getElementById('vzgoal').textContent,live:S.combat.foes.filter(f=>!f.parked&&!f.dead).length,found:S.marks.beacons.filter(b=>b.found).map(b=>b.i),hp:Math.round(S.player.vitals.hp),boss:S.mission.bossOn?Math.round(S.mission.boss.hp):null});
 S.player.vitals.hurt0=S.player.vitals.hurt;return 0})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    errs = []; ok = True; pg = b.new_page(viewport={'width': 640, 'height': 360}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); E = pg.evaluate
    E("localStorage.clear()"); pg.reload(); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); E(H); E("step(3)")
    print('start', E("st()"))
    for i in (0, 2, 3, 4):
        n = E(f"go({i})"); E("step(30)"); s = E("st()"); E("kill()"); E("step(5)"); E(f"touch({i})"); E("step(5)"); t = E("st()")
        print(f"{n}: {s['live']} guards, then freed={t['found']} goal='{t['goal']}'"); ok &= s['live'] >= 3 and i in t['found']
        E("VZN.scene.player.vitals.reset()")
    E("go(1)"); E("step(60)"); E("(()=>{const f=VZN.scene.mission.boss.root.position,P=VZN.scene.player;P.pos.set(f.x+9,VZN.scene.worldGround(f.x+9,f.z),f.z);return 0})()"); s = E("st()"); print('grove', s); ok &= s['boss'] is not None
    pg.screenshot(path='/home/claude/shots/boss_0.png')
    E("step(150)"); print('after 5 s', E("st()")); E("VZN.scene.player.vitals.reset()"); E("VZN.scene.mission.boss.hp=700"); E("step(45)"); pg.screenshot(path='/home/claude/shots/boss_1.png'); print('phase 2', E("st()"))
    E("VZN.scene.mission.boss.hp=20;VZN.scene.mission.boss.hurt(9999,'head')"); E("step(150)"); print('end card', E("getComputedStyle(document.getElementById('vzend')).display"), E("st()")); pg.screenshot(path='/home/claude/shots/boss_2.png')
    ok &= E("getComputedStyle(document.getElementById('vzend')).display") == 'flex' and not errs
    print('errors', errs[:5]); print('PASS' if ok else 'FAIL'); b.close()
