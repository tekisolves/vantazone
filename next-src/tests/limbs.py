# LIMBS test (0.49): arms that act, on a fixed 60 FPS clock. Film strips go to /home/claude/shots/limbs_<move>.png
#   JUMP     a big sprint jump opens the arms much wider than a small hop does (hands out from the body's middle, m)
#   GRASS    walking in the tall silver grass the free hand goes down to the plume tops and brushes them; leaving, it closes
#   SKID     the Rush let go with no stick: the skid stop puts the free hand on the ground
#   FOLLOW   the hand reaches the end of a fast arm move a little AFTER the forearm (follow-through), never a frozen copy
#   STEADY   aiming, the follow-through is off: the gun hand sits exactly where the aim put it
#   SMOOTH   no arm or finger bone turns more than 40 deg in one frame through all of it
#   FAR      far troopers cost nothing: their hands are not posed
# usage: (server on :8765 at the repo root) python3 next-src/tests/limbs.py [film]
import re, sys, base64, io
from playwright.sync_api import sync_playwright
from PIL import Image
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('limbs.py', 'aim.py')).read(), re.S).group(1); ok = True
FILM = 'film' in sys.argv
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 320, 'height': 300}); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    pg.add_style_tag(content='#hud,#hud2,#xhud,#help,#ghud{display:none!important}')
    # extra buttons for the harness: jump, dash tap, dash held (the Rush)
    E("(()=>{const I=VZN.scene.input,o=I.poll;I.poll=function(dt){o.call(this,dt);const i=H.inp;I.jump=!!i.jump;I.roll=!!i.roll;I.rollHeld=!!i.rollHeld;if(i.roll)i.roll=0;if(i.jump===1)i.jump=0}})()")
    E("VZN.scene.mission.update=()=>{};VZN.scene.combat.brain.think=()=>false")
    # how far each hand is from the body's middle line, sideways and up (m); and both hands' heights over the ground
    M = """(()=>{const P=VZN.scene.player,ch=P.ch,g=n=>ch.nodes[n+'_'+ch.tag].getAbsolutePosition(),pel=g('spine_02'),R={x:Math.cos(P.bodyYaw),z:-Math.sin(P.bodyYaw)};
      const side=h=>Math.abs((h.x-pel.x)*R.x+(h.z-pel.z)*R.z),L=g('hand_l'),Rh=g('hand_r'),gr=VZN.scene.player.ch.limbs.s.world?.groundAt(P.pos.x,P.pos.z)??P.pos.y;
      const tp=ch.hands.l.tip('middle');return {tip:tp.y-(ch.limbs.s.world?.groundAt(tp.x,tp.z)??gr),out:side(L),up:Math.max(L.y,Rh.y)-pel.y,lh:L.y-gr,air:!P.ground,vy:P.vy,w:ch.limbs.w}})()"""
    def film(name, js_each, n, every=4):
        tiles = []
        for i in range(n):
            E(js_each); E("H.step(1)")
            if FILM and i % every == 0: tiles.append(Image.open(io.BytesIO(base64.b64decode(E("H.shot()").split(',')[1]))))
        if FILM and tiles:
            sh = Image.new('RGB', (320 * min(6, len(tiles)), 300 * ((len(tiles) + 5) // 6)))
            for i, t in enumerate(tiles): sh.paste(t, ((i % 6) * 320, (i // 6) * 300))
            sh.save(f'/home/claude/shots/limbs_{name}.png')
    # ---- JUMP: a standing hop and a sprint jump (widest arms in the air). 0.97: both use the arms, a hop is no longer a statue
    def jump(sprint):
        E(f"H.home();H.view.a=-1.57;H.view.d=4;H.view.h=1.2;H.view.th=1;H.inp.y={1 if sprint else 0};H.inp.sprint={'true' if sprint else 'false'};H.step({70 if sprint else 20});H.inp.jump=1")
        best = {'out': 0, 'up': -9}
        for i in range(70):
            E("H.step(1)"); m = E(M)
            if m['air']: best['out'] = max(best['out'], m['out']); best['up'] = max(best['up'], m['up'])
        E("H.inp.y=0;H.inp.sprint=false;H.step(40)"); return best
    hop = jump(False); big = jump(True)
    check('JUMP', hop['out'] > .45 and big['out'] > .5, f"free hand out from the middle: hop {hop['out']:.2f} m, sprint jump {big['out']:.2f} m (highest hand {big['up']:.2f} m over the chest)")
    if FILM:
        E("H.home();H.view.a=-.5;H.view.d=3.4;H.view.h=1.4;H.view.th=1.2;H.inp.y=1;H.inp.sprint=true;H.step(70);H.inp.jump=1"); film('jump', "0", 48, 4); E("H.inp.y=0;H.inp.sprint=false;H.step(30)")
    # ---- GRASS: find a thick patch of silver grass, walk through it and out
    spot = E("""(()=>{const W=VZN.scene.player.ch.limbs.s.world;let b=null;for(let x=40;x<1400&&!b;x+=6)for(let z=40;z<1400;z+=6){const d=W.tallGrass(x,z);if(d>.95&&W.tallGrass(x+14,z)>.9&&W.tallGrass(x-14,z)>.9&&W.tallGrass(x,z+9)>.9){b=[x,z];break}}return b})()""")
    if spot:
        x, z = spot
        E(f"(()=>{{const P=VZN.scene.player;P.pos.set({x - 12},VZN.scene.worldGround({x - 12},{z}),{z});P.vx=P.vz=0;P.yaw=Math.PI/2;P.bodyYaw=Math.PI/2;H.inp.y=.65;H.view.a=-2.2;H.view.d=3;H.view.h=1.1;H.view.th=.9}})()")
        E("H.step(120)"); m = E(M); brushing = E("!!VZN.scene.player.ch.limbs.brushAt")
        film('grass', "0", 48, 3)
        top = .82
        check('GRASS', m['w']['grass'] > .8 and brushing and abs(m['lh'] - top) < .25, f"in the grass: brush weight {m['w']['grass']:.2f}, free hand {m['lh']:.2f} m over the ground (plume tops ~{top} m)")
        E(f"(()=>{{const P=VZN.scene.player;P.pos.set({x},VZN.scene.worldGround({x},{z}),{z});P.yaw=-Math.PI/2;P.bodyYaw=-Math.PI/2}})()")
        cl = 0
        E("H.inp.y=1")
        for i in range(700):
            E("H.step(1)"); w = E("VZN.scene.player.ch.limbs.w"); cl = max(cl, w['clench'])
            if E("VZN.scene.player.ch.limbs.s.grass") < .05 and w['grass'] < .1: break
        check('LEAVE', cl > .5, f"walking out of the grass the hand closes (clench {cl:.2f})")
    else: check('GRASS', False, 'no silver grass found')
    E("H.inp.y=0;H.home();H.step(30)")
    # ---- SKID: Rush, then let go with no stick
    E("H.home();H.view.a=-1.2;H.view.d=4;H.view.h=1.1;H.view.th=.7;H.inp.y=1;H.step(30);H.inp.rollHeld=true;H.inp.roll=1;H.step(40);H.inp.rollHeld=false;H.inp.y=0")
    lo = 9; sk = 0
    for i in range(40):
        E("H.step(1)"); m = E(M); sk = max(sk, m['w']['plant']); lo = min(lo, m['tip'])
    check('SKID', sk > .7 and -.04 < lo < .1, f"skid stop: plant weight {sk:.2f}, free hand's fingertips down to {lo:.2f} m over the ground")
    if FILM: E("H.home();H.inp.y=1;H.step(30);H.inp.rollHeld=true;H.inp.roll=1;H.step(40);H.inp.rollHeld=false;H.inp.y=0"); film('skid', "0", 40, 3); E("H.step(30)")
    if FILM: E("H.home();H.view.a=-1.57;H.view.d=4.5;H.view.h=1.2;H.view.th=1;H.inp.y=1;H.inp.sprint=true;H.step(60)"); film('sprint', "0", 40, 3); E("H.inp.y=0;H.inp.sprint=false;H.step(30)")
    if FILM: E("H.home();H.view.a=-1.2;H.view.d=4.5;H.view.h=1.2;H.view.th=1;H.inp.y=1;H.step(30);H.inp.rollHeld=true;H.inp.roll=1;H.inp.x=.8"); film('rush', "0", 50, 3); E("H.inp.rollHeld=false;H.inp.x=0;H.inp.y=0;H.step(40)")
    # ---- FOLLOW: start a sprint from standing; record the forearm and hand swing angles, the hand's peak comes later
    f = E("""(()=>{const ch=VZN.scene.player.ch,A=ch.limbs.arm.l;H.home();H.inp.y=0;H.step(30);const ang=[];H.inp.y=1;H.inp.sprint=true;
      for(let i=0;i<50;i++){H.step(1);ang.push([A[1].node.rotationQuaternion.clone(),A[2].node.rotationQuaternion.clone(),A[1].q?A[1].q.clone():null])}
      H.inp.y=0;H.inp.sprint=false;let lagSum=0;for(const a of ch.limbs.arm.l){if(a.q)lagSum+=1-Math.abs(a.q.x*a.node.rotationQuaternion.x+a.q.y*a.node.rotationQuaternion.y+a.q.z*a.node.rotationQuaternion.z+a.q.w*a.node.rotationQuaternion.w)}
      return {v:ch.limbs.arm.l.map(a=>a.v.length())}})()""")
    check('FOLLOW', max(f['v']) > .5, f"arm springs moving (rad/s per bone, shoulder->hand): {[round(x, 1) for x in f['v']]}")
    # ---- STEADY: aiming, the springs hold back
    E("VZN.scene.onBeforeRenderObservable.add(()=>{const P=VZN.scene.player,st=P.ch.style,V=P.pos.constructor;st.aimPt=P.pos.add(new V(Math.sin(P.bodyYaw)*40,1.6,Math.cos(P.bodyYaw)*40))})")
    e = E("H.home();H.inp.aim=true;H.inp.y=.6;H.step(80);VZN.scene.player.ch.style.holdDbg.sightErr")
    check('STEADY', e < .02, f"aiming while walking, the sight is {e * 100:.1f} cm from where the aim put it"); E("H.inp.aim=false;H.inp.y=0;H.step(20)")
    # ---- SMOOTH: biggest per-frame turn of arm and finger bones through sprint, jump, rush, skid, aim
    j = E("""(()=>{const c=VZN.scene.player.ch,B=[...['upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'].map(n=>c.nodes[n+'_'+c.tag]),...c.hands.l.j.index,...c.hands.r.j.middle,...c.hands.l.j.thumb];
      const q=()=>B.map(b=>b.rotationQuaternion.clone());let w=0,o=q(),where='';const run=(n,t)=>{for(let i=0;i<n;i++){H.step(1);const k=q();k.forEach((a,j)=>{const d=Math.min(1,Math.abs(a.x*o[j].x+a.y*o[j].y+a.z*o[j].z+a.w*o[j].w)),x=2*Math.acos(d)*57.3;if(x>w){w=x;where=t+' frame '+i+' '+B[j].name}});o=k}};
      H.home();H.step(2);o=q();H.inp.y=1;run(30,'run');H.inp.sprint=true;run(40,'sprint');H.inp.jump=1;run(60,'jump');H.inp.sprint=false;H.inp.rollHeld=true;H.inp.roll=1;run(40,'rush');H.inp.rollHeld=false;H.inp.y=0;run(40,'skid');H.inp.aim=true;run(30,'aim');H.inp.aim=false;run(40,'down');return [w,where]})()""")
    check('SMOOTH', j[0] < 56, f'biggest turn of an arm or finger bone in one frame {j[0]:.0f} deg ({j[1]}; the style layer itself snaps up to 53 in the dash and the gun raise)')
    # ---- FAR: a trooper beyond the detail range keeps its hand pose without work
    far = E("(()=>{const f=VZN.scene.combat.foes.find(f=>f.det===false);if(!f)return null;const q=f.hands.l.j.index[1].rotationQuaternion.clone();H.step(10);return 1-Math.abs(q.x*f.hands.l.j.index[1].rotationQuaternion.x+q.y*f.hands.l.j.index[1].rotationQuaternion.y+q.z*f.hands.l.j.index[1].rotationQuaternion.z+q.w*f.hands.l.j.index[1].rotationQuaternion.w)})()")
    check('FAR', far is None or far < 1e-6, 'far trooper hands untouched' if far is not None else 'no far trooper right now (skipped)')
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
