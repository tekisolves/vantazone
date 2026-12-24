# THE RING ON REAL CONTROLS (0.103): thumbs on a phone, a controller and a keyboard, through the game's own input code. Also the 0.71 bug: holding
# X / Square with the gun away used to pull a gun out in the middle of a guard (checked here in Explore, where the guns are).
# usage: python3 next-src/tests/ring_input.py        (server on :8765 at the repo root)
import os, sys
from playwright.sync_api import sync_playwright
ok = True; U = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?'
def check(n, good, t):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + n.ljust(9), t, flush=True)
NODRAW = "{const g=VZN.engine._gl;window.DRAW=false;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const o=g[k].bind(g);g[k]=(...a)=>{if(DRAW)o(...a)}}}"   # (no graphics chip here: draw only for the picture, as _studio.py does)
CLOCK = "(()=>{"+NODRAW+"const E=VZN.engine;E.stopRenderLoop();E.getDeltaTime=()=>1000/60;VZN.scene.useConstantAnimationDeltaTime=true;window.S=VZN.scene;window.P=S.player;window.st=n=>{for(let i=0;i<n;i++)S.render()};const f=S.combat?.foes[0];if(P.lockOn!==undefined||S.fresh){f.passive='still'}st(20)})()"
PAD = "(()=>{const b=Array.from({length:17},()=>({pressed:false,value:0})),g={buttons:b,axes:[0,0,0,0],connected:true};navigator.getGamepads=()=>[g];window.pad=(i,v)=>{b[i].pressed=v;b[i].value=+v}})()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    def page(q, **k):
        c = b.new_context(**k); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.goto(U + q); pg.wait_for_function('window.VZN&&VZN.ready', timeout=100000); pg.wait_for_timeout(500); pg.evaluate(PAD if 'pad' in q else '0'); pg.evaluate(CLOCK); return pg
    # ---- a phone
    pg = page('ring=duel&q=low&phone&tod=day', viewport={'width': 800, 'height': 360}, has_touch=True, is_mobile=True); E = pg.evaluate
    def finger(kind, sel, dy=0): E("([k,s,dy])=>{const e=document.querySelector(s),r=e.getBoundingClientRect();e.dispatchEvent(new PointerEvent(k,{pointerId:7,pointerType:'touch',bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2+dy}))}", [kind, sel, dy])
    pg.wait_for_timeout(300); E("st(5)")
    vis = E("[...document.querySelectorAll('.vbtn')].filter(e=>getComputedStyle(e).display!=='none').map(e=>{const r=e.getBoundingClientRect();return [e.className.replace(/vbtn|on| /g,''),r.x,r.y,r.width]})")
    gap = min(((a[1] + a[3] / 2 - c[1] - c[3] / 2) ** 2 + (a[2] + a[3] / 2 - c[2] - c[3] / 2) ** 2) ** .5 - (a[3] + c[3]) / 2 for i, a in enumerate(vis) for c in vis[:i])
    check('BUTTONS', len(vis) == 6 and gap > 4 and all(v[1] + v[3] <= 800 and v[2] + v[3] <= 360 for v in vis), f'{[v[0] for v in vis]}, nearest two {gap:.0f} px apart')
    fm = E("S.combat.duel.form()"); E("S.combat.duel.lock.near();st(3)"); finger('pointerdown', '.vbtn.holster'); E("st(2)"); finger('pointerup', '.vbtn.holster'); E("st(20)"); f2 = E("[S.combat.duel.form(),P.ch.state.F]"); check('STANCE', f2[0] == fm + 1 and f2[1] == 'M_Stance2_Loop', f'the STANCE button: {f2}'); E("S.combat.duel.form(0);st(10)")
    finger('pointerdown', '.vbtn.melee'); E("st(2)"); finger('pointerup', '.vbtn.melee'); E("st(2)"); a = E("P.fighter.name"); E("st(90)")
    finger('pointerdown', '.vbtn.melee'); E("st(2)"); finger('pointermove', '.vbtn.melee', 30); E("st(2)"); c = E("P.fighter.name"); finger('pointerup', '.vbtn.melee', 30); E("st(90)")
    finger('pointerdown', '.vbtn.melee'); E("st(75)"); k = E("P.artK"); E("DRAW=true;st(1)"); pg.screenshot(path=os.environ.get('VZ_SHOTS', '/tmp') + '/lance_phone1.png'); finger('pointerup', '.vbtn.melee'); E("DRAW=false;st(2)"); h = E("S.combat.duel.art.st"); E("st(6)"); finger('pointerdown', '.vbtn.melee'); E("st(10);DRAW=true;st(2)"); pg.screenshot(path=os.environ.get('VZ_SHOTS', '/tmp') + '/lance_phone2.png'); E("DRAW=false;st(60)"); more = E("S.combat.duel.art.st"); cost = E("[S.getActiveMeshes().length,S.getActiveIndices()/3|0]"); finger('pointerup', '.vbtn.melee'); E("st(120)")
    check('THUMB HIT', a == 'jab' and c == 'shin' and k > .2 and h == 'strike' and more == 'beam', f'tap {a}, slide down {c}, hold (full {k:.2f}), let go: {h}, held again: {more} (meshes, triangles {cost})')
    E("S.fresh();P.pos.set(0,0,-.2);st(40)"); finger('pointerdown', '.vbtn.reload'); E("st(12)"); g1 = E("[P.blocking,P.guardLow,P.ch.state.F]"); finger('pointermove', '.vbtn.reload', 30); E("st(12)"); g2 = E("[P.blocking,P.guardLow,P.ch.state.F]"); finger('pointermove', '.vbtn.reload', 0); E("st(60)"); g3 = E("[P.blocking,P.guardLow,P.ch.state.F]"); finger('pointerup', '.vbtn.reload'); E("st(5)"); g4 = E("P.blocking")
    check('THUMB DEF', g1 == ['guard', False, 'M_Block'] and g2 == ['guard', True, 'M_Low_Block'] and g3[1] is False and g3[0] == 'guard' and not g4, f'hold {g1}, slide down {g2}, back up {g3}, let go {g4}')
    E("S.combat.foes[0].passive=null;st(5)"); E("DRAW=true;st(2)"); pg.wait_for_timeout(700); pg.screenshot(path=os.environ.get('VZ_SHOTS', '/tmp') + '/ring_phone.png')
    pg.context.close()
    # ---- a controller
    pg = page('ring=duel&pad&tod=day', viewport={'width': 400, 'height': 240}); E = pg.evaluate; press = lambda i, n=3: E(f"pad({i},true);st({n});pad({i},false);st(2)")
    press(11); a = E("P.fighter.name"); E("st(90);pad(1,true);st(4)"); press(11); c = E("P.fighter.name"); E("pad(1,false);st(90)"); up = E("S.input.crouch")
    E("pad(2,true);st(90)"); g = E("[P.blocking,P.ch.holster.inHand]"); E("pad(1,true);st(10)"); g2 = E("P.guardLow"); E("pad(1,false);pad(2,false);st(5)")
    check('PAD', a == 'jab' and c == 'shin' and not up and g == ['guard', False] and g2, f'R3 {a}, B + R3 {c} (stands again after: {not up}), X held 1.5 s {g}, with B low {g2}'); pg.context.close()
    # ---- keys
    pg = page('ring=duel&tod=day', viewport={'width': 400, 'height': 240}); E = pg.evaluate
    pg.keyboard.press('v', delay=20); E("st(3)"); a = E("P.fighter.name"); E("st(90)"); pg.keyboard.down('c'); E("st(3)"); pg.keyboard.press('v'); E("st(3)"); c = E("P.fighter.name"); pg.keyboard.up('c'); E("st(90)"); up = E("S.input.crouch")
    pg.keyboard.down('c'); pg.keyboard.down('r'); E("st(10)"); g = E("[P.blocking,P.guardLow]"); pg.keyboard.up('c'); pg.keyboard.up('r'); check('KEYS', a in ('jab', None) and c == 'shin' and not up and g == ['guard', True], f'V {a}, C + V {c}, C + R {g}'); pg.context.close()
    # ---- Explore: the controller guard no longer pulls a gun; with a gun out, holding X still changes guns
    pg = page('explore&notitle&pad&q=low&tod=day', viewport={'width': 320, 'height': 200}); E = pg.evaluate
    E("S.mission.update=()=>{};S.combat.brain.think=()=>false;P.ch.holster.snap(true);st(5);pad(2,true);st(90)"); g = E("[P.blocking,P.ch.holster.inHand]"); E("pad(2,false);st(20)")
    E("P.ch.holster.auto=false;S.input.aim=1;P.ch.holster.snap(false);st(1);P.ch.holster.draw();st(50)"); w = E("[P.ch.holster.inHand,S.combat.arms.cur]"); E("pad(2,true);st(45);pad(2,false);st(60)"); w2 = E("S.combat.arms.cur"); check('GUN BUG', g == ['charge', False] and w[0] and w2 != w[1], f'Explore, gun away, X held 1.5 s: {g}; gun out: {w[1]} -> {w2}')
    check('EXPLORE', E("!!S.combat.duel&&!!P.steer"), 'the duel is on in Explore (0.108)'); pg.context.close()
    check('ERRORS', not errs, errs[:3]); b.close()
print('ALL PASS' if ok else 'FAILED'); sys.exit(0 if ok else 1)
