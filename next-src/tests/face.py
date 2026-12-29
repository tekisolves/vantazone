# THE LIVING FACE (0.124): he blinks, looks where he should, feels what happens to him, shuts his lips on P / B / M, talks with his hands, and none of it is paid for when nobody can see it.
# usage: tests/run.sh face
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?nowarm&runner'; ok = True
def check(name, good, why=''):
    global ok; ok &= bool(good); print('ok  ' if good else 'FAIL', name, why)
CLOCK = """()=>{const e=VZN.engine,s=VZN.scene;e.stopRenderLoop();e.getDeltaTime=()=>1000/30;s.useConstantAnimationDeltaTime=true;window.ch=s.player.ch;window.step=n=>{for(let i=0;i<n;i++){e.beginFrame();s.render();e.endFrame();}};
 const V=ch.root.position.constructor;window.at=(r,u,f)=>ch.nodes['Head_'+ch.tag].getAbsolutePosition().add(ch.root.getDirection(new V(1,0,0)).scale(r)).add(new V(0,u,0)).add(ch.root.getDirection(new V(0,0,1)).scale(f));}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for q in ('&q=low', ''):
        pg = b.new_page(viewport={'width': 160, 'height': 120}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.goto(URL + q); pg.wait_for_function('window.VZN&&VZN.ready', timeout=200000); pg.evaluate(CLOCK); tag = 'phone ' if q else 'laptop'
        n, pts = pg.evaluate("[ch.face.names.length,ch.face.P.length/3]"); check(tag + ' shapes', n == 56, f'{n} shapes on {pts} points')
        pg.evaluate("()=>{VZN.scene.runner.start('face');step(20)}"); d0, k0 = pg.evaluate("[ch.face.n.drawn,ch.face.n.blinks]"); pg.evaluate("step(330)"); d1, k1 = pg.evaluate("[ch.face.n.drawn,ch.face.n.blinks]"); check(tag + ' alive standing', 1 <= k1 - k0 <= 9 and d1 > d0, f'{k1 - k0} blinks in 11 s')
        r = pg.evaluate("()=>{const f=ch.face,o=[];for(const [r,u] of [[1.2,.07],[-1.2,.07],[0,1.2],[0,-1]]){f.nextBlink=9;f.lookAt(at(r,u,2));step(8);o.push([f.eye.x,f.eye.y]);}f.lookAt();return o}"); check(tag + ' eyes', r[0][0] > .15 and r[1][0] < -.15 and r[2][1] > r[3][1] + .2, str([[round(x, 2) for x in e] for e in r]))
        r = pg.evaluate("""()=>{const f=ch.face;f.say('Pam bumped a map.');const T=f.talk,out=[];let most=0;const P=T.sounds.filter(s=>s.shape==='v_PP').map(s=>s.t+s.d*.5);for(let i=0;i<80&&f.talk;i++){const t=f.talk.t;f.update(1/60);most=Math.max(most,f.shapes.jaw.w+f.shapes.v_aa.w);for(const q of P)if(t<=q&&t+1/60>q)out.push(f.shapes.jaw.w*.6+f.shapes.v_aa.w);}return [P.length,Math.max(...out),most]}"""); check(tag + ' lips shut on P B M', r[0] >= 5 and r[1] < .22 and r[2] > .45, f'{r[0]} closings, most open then {r[1]:.2f}, on a vowel {r[2]:.2f}')
        r = pg.evaluate("()=>{const f=ch.face,L=f.say('Nobody knows.',{seconds:3});return [L,f.talk.sounds.at(-1).t]}"); check(tag + ' fits a recording', abs(r[0] - 3) < .01 and r[1] < 3, str(r)); pg.evaluate("()=>{ch.face.hush()}")
        pg.evaluate("()=>{VZN.scene.runner.start('talk');step(20)}"); pg.wait_for_timeout(1500); w = pg.evaluate("()=>{let m=0;for(let i=0;i<60;i++){step(2);m=Math.max(m,ch.gesture.w)}return m}"); check(tag + ' talks with his hands', w > .8, f'{w:.2f}')
        r = pg.evaluate("()=>{const s=new Set();VZN.scene.runner.start('fight');for(let i=0;i<90;i++){step(1);s.add(ch.face.now);for(const f of ch.face.flashes)s.add(f.name)}VZN.scene.runner.start('shoot');for(let i=0;i<110;i++){step(1);s.add(ch.face.now)}VZN.scene.player.vitals.hurt(15,null);step(3);for(const f of ch.face.flashes)s.add(f.name);return [...s]}"); check(tag + ' feels it', {'effort', 'focus', 'pain', 'ready'} <= set(r), str(r))
        r = pg.evaluate("()=>{VZN.scene.runner.start('back');step(40);const a=ch.face.n.drawn;step(150);return ch.face.n.drawn-a}"); check(tag + ' costs nothing from behind', r <= 3, f'{r} redraws in 5 s')
        bad = pg.evaluate("()=>ch.face.P.some(x=>!Number.isFinite(x))||ch.face.N.some(x=>!Number.isFinite(x))"); check(tag + ' no broken numbers, no errors', not bad and not errs, str(errs[:2])); pg.close()
    # without the file he is as he was: a still face, no error
    pg = b.new_page(viewport={'width': 160, 'height': 120}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.route('**/face.bin', lambda r: r.abort()); pg.goto(URL + '&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=200000); pg.wait_for_timeout(1500); check('missing file does no harm', pg.evaluate("!VZN.scene.player.ch.face&&!!VZN.scene.player.ch.whole") and not errs, str(errs[:1])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
