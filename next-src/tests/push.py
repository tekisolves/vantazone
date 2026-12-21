# 0.44 test: the new moves, frame by frame on a fixed clock (so a slow computer gives the same answer as a fast one).
#   WALK   at a slow and a normal walk both feet really step in FRONT of him and behind him (they once dragged behind), hips bob < 7 cm
#   FOLD   left alone he puts the gun away and folds his arms; one shot undoes it, and the shot isn't late
#   PUSH   everybody within 13 m is thrown away from him, lands, and the ones who live stand up again; nobody further away is touched
#   SMOOTH no bone jumps more than 40 degrees in one frame when a move changes
import re
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('push.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(7), text)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 200, 'height': 200}); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if 'rror compiling' in m.text else None); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    E("VZN.engine.setHardwareScalingLevel(4);(()=>{const I=VZN.scene.input,o=I.poll;I.poll=function(dt){o.call(this,dt);if(H.inp.pulse){I.pulse=true;H.inp.pulse=0}}})()")
    for y in (.4, .65):
        E(f"H.home();H.inp.y={y};H.step(70)"); m = E("(()=>{const r=[];for(let i=0;i<75;i++){H.step(1);const m=H.measure();r.push([m.foot_l.f,m.foot_r.f,m.pelvis.u])}return r})()")
        l, r, u = zip(*m); check('WALK', min(max(l), max(r)) > .2 and max(min(l), min(r)) < -.12 and max(u) - min(u) < .07, f'{1.6 * y / .65:.1f} m/s: feet reach {min(max(l), max(r)):.2f} m in front, {max(min(l), min(r)):.2f} m behind, hips move {100 * (max(u) - min(u)):.1f} cm')
    # 0.51: with the thigh holster he holsters the gun when he folds his arms; a shot press draws it (~0.33 s) and fires once it's out
    E("VZN.scene.player.ch.holster.auto=true;H.inp.y=0;H.step(330)"); s = E("[VZN.scene.player.ch.style.foldW,VZN.scene.player.ch.holster.state,VZN.scene.player.ch.gear.gun.isEnabled(false)]")
    E("H.inp.fire=true;window.SHF=-1;for(let i=0;i<30;i++){H.step(1);if(VZN.scene.player.shotT<.02&&SHF<0)SHF=i}H.inp.fire=false;VZN.scene.player.ch.holster.auto=false"); sh = E("SHF"); s2 = E("[VZN.scene.player.ch.style.foldW,VZN.scene.player.ch.holster.state]")
    check('FOLD', s[0] > .95 and s[1] == 'in' and s[2] and 0 <= sh <= 24 and s2[0] < .1 and s2[1] == 'hand', f'folded {s[0]:.2f} with the gun in the holster ({s[1]}); fire pressed: drawn and shot after {sh / 60:.2f} s, arms {s2[0]:.2f}, gun {s2[1]}')
    E("VZN.scene.mission.update=()=>{};VZN.scene.combat.brain.think=()=>false;VZN.scene.combat.foes.slice(4).forEach(f=>{f.parked=true;f.root.setEnabled(false);f.lane={x:0,z:0};f.root.position.set(0,0,0)});H.step(120);(()=>{const P=VZN.scene.player;window.D=[3,7,11,17];VZN.scene.combat.foes.slice(0,4).forEach((f,i)=>{f.parked=false;f.root.setEnabled(true);f.lane={x:P.pos.x+Math.sin(i*1.5)*D[i],z:P.pos.z+Math.cos(i*1.5)*D[i]};f.spawn(f.world,f.lane,0);f.pause=30;f.hp=100})})();H.step(5);H.inp.pulse=1;H.step(18)")
    d = "VZN.scene.combat.foes.slice(0,4).map((f,i)=>{const P=VZN.scene.player.pos,r=f.root.position;return [Math.hypot(r.x-P.x,r.z-P.z)-D[i],f.hp,f.dead,f.tilt,f.state.F]})"
    top = E("(()=>{let m=0;for(let i=0;i<60;i++){H.step(1);m=Math.max(m,...VZN.scene.combat.foes.map(f=>f.hgt||0))}return m})()"); a = E(d); E("H.step(190)"); z = E(d)
    check('PUSH', all(x[0] > 2 and x[1] < 100 for x in a[:3]) and abs(a[3][0]) < .3 and a[3][1] == 100 and top > .8, f'thrown {[round(x[0], 1) for x in a[:3]]} m back, {top:.1f} m high; the one at 17 m not touched'); check('UP', all(abs(x[3]) < .02 and x[4] is None for x in z if not x[2]), f'{sum(1 for x in z if not x[2])} of 4 back on their feet')
    j = E("""(()=>{const c=VZN.scene.player.ch,B=['thigh_l','calf_l','upperarm_l','lowerarm_l','spine_02'].map(n=>c.nodes[n+'_'+c.tag]),q=()=>B.map(b=>b.rotationQuaternion.clone());let w=0,o=q();const run=n=>{for(let i=0;i<n;i++){H.step(1);const k=q();k.forEach((a,i)=>{const d=Math.min(1,Math.abs(a.x*o[i].x+a.y*o[i].y+a.z*o[i].z+a.w*o[i].w));w=Math.max(w,2*Math.acos(d)*57.3)});o=k}};
      H.inp.y=1;run(40);H.inp.sprint=true;run(40);H.inp.sprint=false;H.inp.y=0;run(40);H.inp.aim=true;run(30);H.inp.aim=false;run(60);return w})()"""); check('SMOOTH', j < 40, f'biggest turn of a bone in one frame {j:.0f} degrees')
    check('ERRORS', not errs, str(errs[:2])); b.close()
print('RESULT', 'PASS' if ok else 'FAIL')
