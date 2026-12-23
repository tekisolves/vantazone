# 0.69 FIRST PERSON: the gun sits exactly where the eye wants it, never trembles, the head is gone (and back), every move works on a wall,
# the switch works from keyboard, pad and touch, and no touch button sits on another one or on the mini map (short phones too).
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _studio import studio
from playwright.sync_api import sync_playwright
P = 'VZN.scene.player'; bad = 0
def chk(c, m):
    global bad; print(('ok  ' if c else 'FAIL') + ' ' + m); bad += not c
with studio(300, 200, world=True, q='low') as (E, pg, errs):
    E("H.view.off=true;VZN.scene.player.photo=null;VZN.engine.setHardwareScalingLevel(6);(()=>{const I=VZN.scene.input,o=I.poll;I.poll=function(d){o.call(this,d);I.view=!!H.inp.view;H.inp.view=0;I.jump=!!H.inp.jump}})()")
    err = lambda: E(f"{P}.ch.style.holdDbg.sightErr")
    idx = lambda: E(f"{P}.ch.meshes.map(m=>m.isVisible?m.subMeshes[0].indexCount:0)")
    E(f"H.home();{P}.ch.holster.snap(false);{P}.fps.toggle(false);H.step(30)"); full = idx()
    E("H.inp.view=1;H.step(40)"); chk(E(f"{P}.fps.k") == 1, 'one press: first person'); less = idx(); chk(all(a < b for a, b in zip(less, full)), f'the head is not drawn {less} < {full}')
    for n, js in (('hip', ''), ('looking down', f'{P}.pitch=1;'), ('looking up', f'{P}.pitch=-1;'), ('aiming', f'{P}.pitch=0;H.inp.aim=true;')):
        E(js + 'H.step(40)'); e = err(); chk(e < .004, f'{n}: the hand holds the gun within {e*1000:.2f} mm of where the eye wants it')
    # the sights on the middle of the screen when aiming
    q = E(f"(()=>{{const c={P}.cam,g={P}.ch.gear,s=VZN.scene.getTransformNodeByName('gun');const d=g.muzzle.getAbsolutePosition().subtract(c.position).normalize();return Math.acos(Math.min(1,d.dot(c.getDirection(new d.constructor(0,0,1)))))*57.3}})()")
    chk(q < 5, f'aiming: the muzzle is {q:.1f} deg from the middle (under the sights)')
    # no tremble: the gun against the view, frame to frame, at a run
    E(f"H.inp.aim=false;H.inp.y=1;H.step(50)")
    j = E(f"(()=>{{let m=0,l=null,a=null;for(let i=0;i<50;i++){{H.step(1);const c={P}.cam,o={P}.ch.gear.muzzle.getAbsolutePosition().subtract(c.position),v=[o.dot(c.getDirection(new o.constructor(1,0,0))),o.dot(c.getDirection(new o.constructor(0,1,0)))];if(l){{const d=[v[0]-l[0],v[1]-l[1]];if(a)m=Math.max(m,Math.hypot(d[0]-a[0],d[1]-a[1]));a=d}}l=v}}return m*1000}})()")
    chk(j < 2.5, f'running: the gun flows (largest jolt {j:.2f} mm in a frame)')
    E("H.inp.y=0;H.inp.view=1;H.step(40)"); chk(E(f"{P}.fps.k") == 0 and idx() == full, 'one press back: third person, the head is back')
    # the wall: every move, both views
    for fp in ('false', 'true'):
        nm = 'first' if fp == 'true' else 'third'
        E(f"(()=>{{const P={P},W=P.ww;P.fps.toggle({fp});P.mode='walk';W.s=null;W.cool=0;const c=W.world.cols.find(c=>386>c.x0&&386<c.x1&&70>c.z0&&70<c.z1);P.pos.set(c.x1+1.2,VZN.scene.worldGround(c.x1+1.2,70),70);P.vx=P.vy=P.vz=0;P.yaw=P.bodyYaw=-Math.PI/2;P.pitch=0;P.ch.holster.snap(true);H.inp.y=1}})();H.step(90);H.inp.y=0;H.step(20)")
        chk(E(f"{P}.mode") == 'wall', f'{nm} person: on the wall')
        if fp == 'false': chk(E(f"{P}.ch.state.U!=='aim'&&{P}.ch.style.freeArm===1"), 'no gun in hand: the arms are free (not the gun hold)')
        else: chk(E(f"(()=>{{const c={P}.cam.getDirection(new {P}.pos.constructor(0,1,0));return c.dot({P}.ww.n)}})()") > .9, 'the wall is the ground for the eyes')
        E("H.tap('melee');H.step(4)"); chk(E(f"{P}.fighter.name") == 'jab', 'a jab'); E('H.step(60)')
        E("H.inp.pulse=1;H.inp.pulseHeld=1;H.step(50)"); chk(E(f"{P}.wardK") > .2, 'the Almighty'); E("H.inp.pulseHeld=0;H.step(110)")
        E("H.inp.meleeHeld=1;H.inp.melee=1;H.step(50)"); chk(E(f"{P}.coilK") > .3, 'the charged strike'); E("H.inp.meleeHeld=0;H.step(80)")
        E(f"{P}.rushE=1;window.c0=VZN.scene.magic?.running??0;H.inp.magic=1;H.step(2)"); chk(E(f"{P}.castT") > 0, 'a spell'); E('H.step(60)')
        E("H.inp.aim=true;H.step(40)"); chk(E(f"{P}.aiming"), 'aiming'); a0 = E("document.querySelector('#ammo').textContent"); E("H.inp.fire=true;H.step(4);H.inp.fire=false"); chk(E("document.querySelector('#ammo').textContent") != a0, 'shooting'); E('H.inp.aim=false;H.step(20)')
        E("H.inp.x=1;H.inp.roll=1;H.step(4)"); chk(E(f"{P}.ww.speed") > 20, 'the flash step'); E('H.inp.x=0;H.step(50)')
        if E(f"{P}.mode") != 'wall': print('     (the dash carried him off the face)')
        else: E("H.inp.jump=true;H.step(50)"); c = E(f"{P}.charge"); E("H.inp.jump=false;H.step(3)"); chk(c > .5 and E(f"{P}.vy") > 9, f'the charged wall jump ({c:.2f})')
        E('H.step(120)')
    # 0.77 eyewear never in the way: the shades are hidden in first person, and already on the way in
    E(f"{P}.fps.toggle(false);H.step(40)"); chk(E(f"{P}.ch.shades.node.getChildMeshes().some(m=>m.isVisible)"), 'third person: he wears his shades')
    E(f"{P}.fps.toggle(true);H.step(3)"); mid = E(f"{P}.fps.k"); vis = E(f"{P}.ch.shades.node.getChildMeshes().some(m=>m.isVisible)&&{P}.cam.position.subtract({P}.ch.nodes['Head_'+{P}.ch.tag].getAbsolutePosition()).length()<.45")
    chk(not vis, f'on the way in (k {mid:.2f}) the shades never sit in front of the camera'); E("H.step(40)")
    chk(not E(f"{P}.ch.shades.node.getChildMeshes().some(m=>m.isVisible)"), 'first person: no shades in the view')
    chk(not errs, f'no errors {errs[:3]}')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 740, 'height': 330}, has_touch=True, is_mobile=True).new_page()
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?explore&tod=day&q=low'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=100000); pg.wait_for_timeout(1500)
    for w, h in ((568, 300), (640, 320), (740, 330), (800, 360), (915, 412)):
        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(900)
        hit = pg.evaluate("""(()=>{const c=e=>{const b=e.getBoundingClientRect();return {n:e.className.replace(/vbtn|on/g,'').trim()||e.id,x:(b.left+b.right)/2,y:(b.top+b.bottom)/2,r:b.width/2,b}};const B=[...document.querySelectorAll('.vbtn')].map(c),out=[];
          for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)if(Math.hypot(B[i].x-B[j].x,B[i].y-B[j].y)<B[i].r+B[j].r-1)out.push(B[i].n+' x '+B[j].n);
          for(const id of ['mini','obj','vopt'])for(const q of B){const m=document.getElementById(id)?.getBoundingClientRect();if(!m||!m.width)continue;const dx=Math.max(m.left-q.x,0,q.x-m.right),dy=Math.max(m.top-q.y,0,q.y-m.bottom);if(Math.hypot(dx,dy)<q.r+4)out.push(q.n+' x '+id)}
          const small=B.filter(q=>q.r*2<47.5).map(q=>q.n);return {out,small}})()""")
        chk(not hit['out'] and not hit['small'], f'touch {w}x{h}: nothing overlaps, every button at least 48 px {hit}')
    pg.screenshot(path='/home/claude/work/shots/touch.png')
    v = pg.locator('.vbtn.view').bounding_box(); pg.touchscreen.tap(v['x'] + 20, v['y'] + 20); pg.wait_for_timeout(1500); chk(pg.evaluate(f"{P}.fps.on"), 'touch: the VIEW button switches')
    b.close()
print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
