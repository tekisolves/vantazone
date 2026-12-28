# HOLSTER test (0.51): coat off, rolled sleeves, short gloves, thigh holster.
#   LOOK    the Runner's belt, short gloves, thigh holster on show (v2) or none (coat)
#   PUT     H puts the gun away: the hand reaches the gun in the holster (within 3 cm) and the gun ends up on the right thigh, muzzle down
#   BARE    holstered and walking, the right arm swings like an empty hand (it moves, and the gun stays on the thigh)
#   FIRE    fire with the gun holstered: it draws first (no shot while in the holster), then shoots once it's out, in under 0.5 s
#   AIM     aim with the gun holstered: draws, and only aims once it's out
#   FOLD    left alone, he holsters it himself and it sits in the thigh holster (v2) or out of sight under the coat (coat)
import re, os
HERO = os.environ.get('VZ_HERO', 'coat'); V2 = HERO != 'coat'   # (which hero, see world/heroes.js. Everyone after the coat wears the holster on his thigh, in sight)
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('holster.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 200, 'height': 200}); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day&hero=' + HERO); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    E("VZN.scene.mission.update=()=>{};VZN.scene.combat.brain.think=()=>false;window.SH=0;const g=VZN.scene.player.ch.gear,f=g.fire.bind(g);g.fire=()=>{SH++;f()}")
    E("VZN.scene.onBeforeRenderObservable.add(()=>{const P=VZN.scene.player;P.glance=0;P.glanceT=1e9},-1,true)")
    L = E("""(()=>{const c=VZN.scene.player.ch,w=c.look.wears;return [!w.outer,w.waist?.item,w.thighR?.item,!!w.top.roll,!!w.hands.short||/^r[34]/.test(w.hands.item||''),c.look.scarf,c.scene.meshes.filter(m=>/scarf/i.test(m.name)&&m.isEnabled()).length]})()""")
    check('LOOK', (str(L[1]).endswith('_gear') and str(L[2]).endswith('_holster') if V2 else L[1] == 'r_leather' and not L[2]) and L[4], f'{HERO}: waist {L[1]}, holster on show (thigh {L[2]}), short gloves {L[4]}')
    # (keep him from folding his arms on his own until FOLD)
    E("VZN.scene.onBeforeRenderObservable.add(()=>{if(!window.letFold)VZN.scene.player.stillT=0},-1,true)")
    POS = """(()=>{const c=VZN.scene.player.ch,g=c.gear.gun,m=c.gear.muzzle;g.computeWorldMatrix(true);m.computeWorldMatrix(true);const t=c.nodes['thigh_r_'+c.tag].getAbsolutePosition(),k=c.nodes['calf_r_'+c.tag].getAbsolutePosition(),gp=g.getAbsolutePosition(),mp=m.getAbsolutePosition();
      const mid=t.add(k).scale(.5);return [gp.subtract(mid).length(),gp.y-mp.y,c.holster.state]})()"""
    r = E("""(()=>{const H0=VZN.scene.player.ch.holster,I=VZN.scene.input;H.home();H.step(60);I.holster=true;H.step(1);I.holster=false;let miss=9;for(let i=0;i<40;i++){H.step(1);if(H0.reach>.97)miss=Math.min(miss,H0.miss)}return [miss,H0.state,H0.inHand]})()""")
    pos = E(POS)
    check('PUT', r[0] < .03 and r[1] == 'in' and not r[2] and pos[0] < .25 and pos[1] > .1, f'hand to the gun at the swap {r[0] * 100:.1f} cm; state {r[1]}; gun {pos[0] * 100:.0f} cm from mid-thigh, muzzle {pos[1] * 100:.0f} cm under the grip')
    sw = E("""(()=>{let lo=9,hi=-9;H.inp.y=1;for(let i=0;i<120;i++){H.step(1);const m=H.measure();lo=Math.min(lo,m.hand_r.f);hi=Math.max(hi,m.hand_r.f)}H.inp.y=0;H.step(30);return hi-lo})()"""); pos = E(POS)
    check('BARE', sw > .08 and pos[2] == 'in' and pos[0] < .25, f'right hand swings {sw * 100:.0f} cm front-to-back while walking; gun still holstered ({pos[2]})')
    f = E("""(()=>{const H0=VZN.scene.player.ch.holster;H.home();H.step(20);const s0=SH;H.inp.fire=true;let first=-1,drawn=-1,early=0;for(let i=0;i<40;i++){H.step(1);if(drawn<0&&H0.ready)drawn=i;if(SH>s0&&first<0)first=i;if(SH>s0&&drawn<0)early=1}H.inp.fire=false;H.step(10);return [drawn,first,early]})()""")
    check('FIRE', f[0] >= 0 and f[0] < 30 and f[1] >= f[0] and not f[2], f'drawn after {f[0] / 60:.2f} s, first shot at {f[1] / 60:.2f} s, shot before drawn: {bool(f[2])}')
    a = E("""(()=>{const H0=VZN.scene.player.ch.holster,P=VZN.scene.player;H.step(120);H0.snap(true);H.step(5);H.inp.aim=true;let early=0,on=-1;for(let i=0;i<40;i++){H.step(1);if(P.aiming&&!H0.ready)early=1;if(P.aiming&&on<0)on=i}H.inp.aim=false;H.step(20);return [on,early]})()""")
    check('AIM', a[0] >= 0 and a[0] < 30 and not a[1], f'aiming {a[0] / 60:.2f} s after the press, aimed before drawn: {bool(a[1])}')
    fo = E("""(()=>{const c=VZN.scene.player.ch,H0=c.holster;H0.snap(false);H0.auto=true;window.letFold=true;H.home();for(let i=0;i<300;i++)H.step(1);return [H0.state,c.gear.gun.isEnabled(false),c.style.foldW]})()""")
    check('FOLD', fo[0] == 'in' and bool(fo[1]) == V2 and fo[2] > .5, f'after 5 s alone: gun {fo[0]}, visible {fo[1]}, arms folded {fo[2]:.2f}')
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
