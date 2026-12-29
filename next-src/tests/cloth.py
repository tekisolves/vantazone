# CLOTH (0.125): his arms and jacket stay under the scarf, the cape lies over his left arm, heavy cloth moves like heavy cloth, and it comes to rest.
# It measures the same moments twice: with the cloth as it moves now, and as it was (a stiff shell on his chest). usage: tests/run.sh cloth
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?nowarm&runner'; ok = True
def check(name, good, why=''):
    global ok; ok &= bool(good); print('ok  ' if good else 'FAIL', name, why)
SETUP = """()=>{const e=VZN.engine,s=VZN.scene;e.stopRenderLoop();e.getDeltaTime=()=>1000/30;s.useConstantAnimationDeltaTime=true;const ch=window.ch=s.player.ch,V=ch.root.position.constructor;window.step=n=>{for(let i=0;i<n;i++){e.beginFrame();s.render();e.endFrame();}};
 // how many of the jacket's points stick out through the winding by more than 4 mm. X = how far the cloth has moved (nothing = the old stiff shell)
 window.poke=X=>{const d=ch.drape,N=d.net.length;let out=0,worst=0;for(const u of d.under){let best=9,at=0;for(let j=0;j<N;j++){const i=j*3,q=[0,1,2].map(a=>u.at[a]-d.pin[i+a]-(X?X[i+a]:0)),l=Math.hypot(...q);if(l<best){best=l;at=q[0]*d.nor[i]+q[1]*d.nor[i+1]+q[2]*d.nor[i+2];}}if(best<.05&&at>.004+(u.base??0)){out++;worst=Math.max(worst,at-(u.base??0));}}return [out,worst]};
 // how much of the cape is inside his left arm (drawn points, more than 1 cm deep)
 window.arm=()=>{const n=k=>ch.nodes[k+'_'+ch.tag].getAbsolutePosition(),P=ch.whole.end.getVerticesData('position'),L=[[n('upperarm_l'),n('lowerarm_l'),.062],[n('lowerarm_l'),n('hand_l'),.045]];let c=0;for(let i=0;i<P.length/2;i+=3)for(const [a,b,r] of L){const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,t=Math.max(0,Math.min(1,((P[i]-a.x)*x+(P[i+1]-a.y)*y+(P[i+2]-a.z)*z)/(x*x+y*y+z*z)));if(Math.hypot(P[i]-a.x-x*t,P[i+1]-a.y-y*t,P[i+2]-a.z-z*t)<r-.01){c++;break}}return c};
 window.rise=()=>{const P=ch.whole.end.getVerticesData('position'),y=ch.nodes['neck_01_'+ch.tag].getAbsolutePosition().y;let m=-9;for(let i=1;i<P.length;i+=3)m=Math.max(m,P[i]-y);return m};}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for q in ('&q=low', ''):
        tag = 'phone ' if q else 'laptop'; pg = b.new_page(viewport={'width': 160, 'height': 120}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.goto(URL + q); pg.wait_for_function('window.VZN&&VZN.ready', timeout=200000); pg.evaluate(SETUP)
        pg.evaluate("()=>{VZN.scene.runner.start('stand');step(60);const d=ch.drape;for(const u of d.under){let best=9,at=0;for(let j=0;j<d.net.length;j++){const i=j*3,q=[0,1,2].map(a=>u.at[a]-d.pin[i+a]),l=Math.hypot(...q);if(l<best){best=l;at=q[0]*d.nor[i]+q[1]*d.nor[i+1]+q[2]*d.nor[i+2];}}u.base=Math.max(0,at);}}")
        now = old = arm = seen = 0; wn = wo = 0; top = -9
        for mv, skip, n in (('fight', 15, 40), ('run', 40, 20), ('power', 20, 25), ('lance', 20, 30), ('jump', 20, 40), ('shoot', 30, 25)):
            r = pg.evaluate("([m,s,n])=>{VZN.scene.runner.start(m);step(s);const o=[0,0,0,0,0,-9];for(let i=0;i<n;i++){step(1);const a=poke(ch.drape.X),b=poke(null);o[0]+=a[0];o[1]+=b[0];o[2]=Math.max(o[2],a[1]);o[3]=Math.max(o[3],b[1]);o[4]+=arm();o[5]=Math.max(o[5],rise())}return o}", [mv, skip, n]); now += r[0]; old += r[1]; wn = max(wn, r[2]); wo = max(wo, r[3]); arm += r[4]; seen += n; top = max(top, r[5]) if mv in ('fight', 'power', 'lance') else top
            print('     ', mv, f'jacket through the scarf: {r[1] / n:.1f} points a frame before, {r[0] / n:.1f} now; cape in his arm: {r[4] / n:.1f}')
        check(tag + ' jacket and shoulders stay under the scarf', now < old * .25, f'{old} -> {now} points in {seen} frames, deepest {wo * 100:.1f} -> {wn * 100:.1f} cm'); check(tag + ' his arm stays under the cape', arm / seen < 2, f'{arm / seen:.2f} of about 690 points a frame'); check(tag + ' velvet does not fly up in a fight', top < .32, f'{top * 100:.0f} cm above his collar at most')
        r = pg.evaluate("()=>{const d=ch.drape,big=()=>{let m=0;for(let i=0;i<d.X.length;i+=3)m=Math.max(m,Math.hypot(d.X[i],d.X[i+1],d.X[i+2]));return m};VZN.scene.runner.start('run');step(40);let lo=9,hi=0;for(let i=0;i<30;i++){step(1);const v=big();lo=Math.min(lo,v);hi=Math.max(hi,v)}VZN.scene.runner.start('stand');step(150);const P=ch.whole.scarf.getVerticesData('position').slice();step(1);const Q=ch.whole.scarf.getVerticesData('position');let j=0;for(let i=0;i<P.length;i++)j=Math.max(j,Math.abs(P[i]-Q[i]));return [lo,hi,j]}"); check(tag + ' alive on the run, still at rest', r[1] > .012 and r[2] < .0015, f'moves up to {r[1] * 100:.1f} cm running; {r[2] * 1000:.2f} mm a frame standing')
        ms = pg.evaluate("()=>{const d=ch.drape;const t=performance.now();for(let i=0;i<200;i++)d.tick.callback();return (performance.now()-t)/200}"); bad = pg.evaluate("ch.drape.X.some(x=>!Number.isFinite(x))||ch.whole.end.getVerticesData('position').some(x=>!Number.isFinite(x))"); check(tag + ' no broken numbers, no errors', not bad and not errs, f'{ms:.2f} ms here, {pg.evaluate("ch.drape.under.length")} jacket points {errs[:2]}'); pg.close()
    b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
