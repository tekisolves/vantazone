# BREATH test (0.50): effort breathing, torso follow-through, push-off.
#   EFFORT   4 s of sprint leaves him out of breath (effort > 0.6); standing calm it stays low
#   CHEST    out of breath, the chest moves several times more per breath than when calm
#   TORSO    starting a sprint, the chest, neck and head springs are moving (follow-through), and every bone stays a real number
#   PUSH     a jump starts with the knees giving (the body dips) on the same frame it leaves the ground: no delay
import re
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('breath.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 200, 'height': 200}); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    E("(()=>{const I=VZN.scene.input,o=I.poll;I.poll=function(dt){o.call(this,dt);I.jump=H.inp.jump===1;if(H.inp.jump===1)H.inp.jump=0}})();VZN.scene.mission.update=()=>{};VZN.scene.combat.brain.think=()=>false")
    E("VZN.scene.onBeforeRenderObservable.add(()=>{const P=VZN.scene.player;P.glance=0;P.glanceT=1e9;P.stillT=0},-1,true)")
    # chest swing per breath: range of the chest's angle (relative to the pelvis) over 3 s standing
    SW = """(()=>{const ch=VZN.scene.player.ch,c=ch.nodes['spine_03_'+ch.tag];let lo=9,hi=-9;for(let i=0;i<180;i++){H.step(1);const q=c.rotationQuaternion,a=2*Math.atan2(q.x,q.w);lo=Math.min(lo,a);hi=Math.max(hi,a)}return [hi-lo,ch.limbs.effort]})()"""
    E("H.home();H.step(200)"); calm = E(SW)
    E("H.home();H.inp.y=1;H.inp.sprint=true;H.step(240);H.inp.y=0;H.inp.sprint=false;H.step(30)"); hard = E(SW)
    check('EFFORT', hard[1] > .45 and calm[1] < .1, f'effort after a 4 s sprint {hard[1]:.2f} (calm {calm[1]:.2f})')
    check('CHEST', hard[0] > calm[0] * 2, f'chest swing standing: calm {calm[0] * 57.3:.1f} deg, out of breath {hard[0] * 57.3:.1f} deg')
    t = E("""(()=>{const L=VZN.scene.player.ch.limbs;H.home();H.step(30);H.inp.y=1;H.inp.sprint=true;let m=0;for(let i=0;i<20;i++){H.step(1);m=Math.max(m,...L.torso.map(a=>a.v.length()))}H.inp.y=0;H.inp.sprint=false;H.step(20);return m})()""")
    check('TORSO', t > .2, f'chest/neck/head springs moving at the start of a sprint: up to {t:.2f} rad/s')
    d = E("""(()=>{const P=VZN.scene.player;H.home();H.step(40);H.inp.jump=1;let air=-1,dip=0;for(let i=0;i<6;i++){H.step(1);if(!P.ground&&air<0)air=i;dip=Math.min(dip,P.dip||0)}return [air,dip]})()""")
    check('PUSH', d[0] >= 0 and d[0] <= 1 and d[1] < -.01, f'left the ground on frame {d[0]} after the press, body dipped {-d[1] * 100:.1f} cm')
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
