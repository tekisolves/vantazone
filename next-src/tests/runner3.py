# THE RUNNER v3 (next/?runner): everything he asked for is on him, every button works, his clothes stay whole, nothing breaks, and a phone can afford him.
#   python3 next-src/tests/runner3.py        (server on :8765 at the repo root)
import os, sys
from playwright.sync_api import sync_playwright
bad = 0
def chk(c, m):
    global bad; print(('ok   ' if c else 'FAIL ') + m, flush=True); bad += not c
STEP = "(()=>{const E=VZN.engine,g=E._gl;E.stopRenderLoop();E.getDeltaTime=()=>1000/60;VZN.scene.useConstantAnimationDeltaTime=true;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'])g[k]=()=>{};window.R=VZN.scene.runner;window.P=VZN.scene.player;window.st=n=>{for(let i=0;i<n;i++)VZN.scene.render()}})()"
SANE = "(()=>{const c=P.ch,h=c.nodes['Head_'+c.tag].getAbsolutePosition(),f=c.nodes['foot_l_'+c.tag].getAbsolutePosition();return [h.x,h.y,h.z,f.x,f.y,f.z].every(Number.isFinite)&&Math.hypot(h.x-f.x,h.y-f.y,h.z-f.z)<2.2})()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 412, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?runner&hero=' + os.environ.get('VZ_HERO', 'v4') + '&q=low&phone&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=150000); E = pg.evaluate; E(STEP); E('st(30)')
    w = E("Object.values(P.ch.look.wears).map(w=>w.item)"); want = ['r4_crop', 'r4_hoodie', 'r4_hood', 'r4_trousers', 'r4_wraps', 'r4_shoes', 'r4_gloves', 'r4_gear', 'r4_lights', 'r4_holster', 'r4_satchel', 'r4_lines', 'r4_ear'] if os.environ.get('VZ_HERO', 'v4') == 'v4' else ['r3_crop', 'r3_hoodie', 'r3_hood', 'r3_jacket', 'r3_gear', 'r3_lights', 'r3_trainers', 'r3_sole', 'r3_ear', 'r3_fur', 'r3_gloves', 'r3_trousers', 'r3_holster']; chk(all(x in w for x in want), 'jacket, hoodie, fur, cut, white gloves, trainers, lights, gadgets, earrings: all on him')
    chk(E("!!VZN.scene.getMeshByName('ring')?.parent&&!!VZN.scene.getMeshByName('fx_sole_l')"), 'the ring is on his finger, the light is under his soles')
    t = E("P.ch.outfit.getTotalIndices()/3"); chk(t < 32500, f'{t:.0f} triangles of clothes and hair (v2: 27613), still one draw')
    # HIS LIMBS (28 Dec): each part of him as a share of his height, against Drillis & Contini 1966. (Their upper arm starts at the top of the shoulder, 3 cm above the joint: 0.186 - 0.017)
    L = E("(()=>{const c=P.ch,n=x=>c.nodes[x+'_'+c.tag].getAbsolutePosition(),d=(a,b)=>n(a).subtract(n(b)).length();return {upperarm:d('upperarm_l','lowerarm_l'),forearm:d('lowerarm_l','hand_l'),thigh:d('thigh_l','calf_l'),shin:d('calf_l','foot_l')}})()"); H = 1.826
    for k, want_ in (('upperarm', .169), ('forearm', .146), ('thigh', .245), ('shin', .246)): chk(abs(L[k] / H / want_ - 1) < .06, f'{k}: {L[k] * 100:.1f} cm, the table says {want_ * H * 100:.1f}')
    for m, ask in (('walk', "Math.hypot(P.vx,P.vz)>.8"), ('run', "Math.hypot(P.vx,P.vz)>3"), ('dash', "P.rush"), ('jump', "window.up"), ('fight', "window.hits"), ('lance', "window.art"), ('power', "window.pw"), ('fly', "P.mode==='fly'"), ('stand', "Math.hypot(P.vx,P.vz)<.1")):
        E(f"window.up=window.hits=window.art=window.pw=false;document.querySelector('[data-k=m-{m}]').click()"); ok = True
        for _ in range(16): E("(()=>{for(let i=0;i<10;i++){st(1);if(!P.ground)up=true;if(P.fighter?.busy||P.fighter?.name)hits=true;if(P.artK>.2)art=true;if((P.coilK||P.charge||0)>.2||P.input?.pulseHeld||VZN.scene.input.pulseHeld)pw=true}})()"); ok &= E(SANE)
        chk(ok and E('!!(' + ask + ')'), f'{m}: he does it, and his body stays in one piece'); far = E("Math.hypot(P.pos.x,P.pos.z)"); far < 90 or chk(False, f'{m}: he ran off the floor ({far:.0f} m)')
    for k in [k for k in ('hoodup', 'jacket', 'fur', 'satchel', 'tools', 'shades', 'rifle') if E(f"!!document.querySelector('[data-k=w-{k}]')")]:
        E(f"document.querySelector('[data-k=w-{k}]').click();st(3)"); a = E("P.ch.outfit.getTotalIndices()"); E(f"document.querySelector('[data-k=w-{k}]').click();st(3)"); chk(E(SANE) and abs(E("P.ch.outfit.getTotalIndices()") / 3 - t) < 1, f'{k}: off and on again, and he is as he was')
    E("document.querySelector('[data-k=play]').click();st(60)"); chk(E("R.S.play&&VZN.scene.arena.team.length===1"), 'PLAY AS HIM: the controls are yours and somebody comes'); E("document.querySelector('[data-k=play]').click();st(30)"); chk(E("!R.S.play&&VZN.scene.arena.team.length===0"), 'and back to looking'); chk(not errs, f'no errors {errs[:3]}'); b.close()
print('RESULT', 'PASS' if not bad else 'FAIL'); sys.exit(bool(bad))
