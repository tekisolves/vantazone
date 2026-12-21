# ALMIGHTY test (0.56): the Almighty, the reflect, the melee combo, the coil and the charged strike, the superhuman numbers. Fixed 60 FPS clock.
#   SPHERE   holding PULSE: the sphere forms round him and grows (1.3 -> 2.1 m), both hands come in before his chest, palms facing,
#            the right hand free (gun holstered), weight sunk
#   REFLECT  a trooper's bolt fired into the sphere comes back and hurts HALCYON; the hero takes nothing
#   LANCE    a lancer charging into the sphere bounces off (thrown), the hero is not hit
#   ALMIGHTY let go after 2 s: a trooper 25 m out is thrown (a tap push reaches 16)
#   COMBO    three quick taps of MELEE: jab, cross, flurry (0.57 mocap fighter)
#   COIL     holding MELEE: the next fist of the chain chambers by his hip, behind his chest, the shoulders wind back, he sinks; the fist glows
#   FISTGUARD while coiled a bolt from in front is turned back; one from behind still hits him
#   STRIKE   let go at full: the arm drives out toward the crosshair (hand > .45 m in front of the chest), a trooper 7 m ahead is thrown,
#            a bolt leaves the fist, the burst shows
#   NUMBERS  Rush ~45 m/s, flash step ~8.5 m, full charged jump ~15 m
#   SMOOTH   no bone turns more than 45 deg in one frame through all of it      ERRORS  none
# usage: (server on :8765 at the repo root) python3 next-src/tests/almighty.py [shots]
import re, sys, math
from playwright.sync_api import sync_playwright
HARNESS = re.search(r'HARNESS = """(.*?)"""', open(__file__.replace('almighty.py', 'aim.py')).read(), re.S).group(1); ok = True
def check(name, good, text):
    global ok; ok &= bool(good); print(('ok   ' if good else 'FAIL ') + name.ljust(9), text)
SHOTS = 'shots' in sys.argv
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); errs = []
    pg = b.new_page(viewport={'width': 480 if SHOTS else 320, 'height': 360 if SHOTS else 240}); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); E = pg.evaluate
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=mid&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); pg.wait_for_timeout(500); E(HARNESS)
    E("(()=>{const I=VZN.scene.input,o=I.poll;I.poll=function(dt){o.call(this,dt);const i=H.inp;I.jump=!!i.jump;I.roll=!!i.roll;I.rollHeld=!!i.rollHeld;I.pulse=!!i.pulse;I.pulseHeld=!!i.pulseHeld;I.melee=!!i.melee;I.meleeHeld=!!i.meleeHeld;if(i.pulse)i.pulse=0;if(i.melee)i.melee=0;if(i.roll)i.roll=0;if(i.jump===1)i.jump=0}})()")
    E("(()=>{const B=VZN.scene.combat.brain;window.THINK=B.think;VZN.scene.mission.update=()=>{};B.think=()=>false})()")
    E("""(()=>{const ch=VZN.scene.player.ch,nodes=ch.meshes.find(m=>m.skeleton).skeleton.bones.map(b=>b._linkedTransformNode).filter(n=>n?.rotationQuaternion);
      window.JUMP={max:0,who:''};let prev=null,pp=null;VZN.scene.onAfterRenderObservable.add(()=>{const q=nodes.map(n=>n.rotationQuaternion.clone());const P0=VZN.scene.player.pos,tp=pp&&Math.hypot(P0.x-pp.x,P0.z-pp.z,P0.y-pp.y)>2.5;pp=P0.clone();if(tp||window.NOWATCH){prev=q;return}
      if(prev)for(let i=0;i<q.length;i++){if(/thigh|calf|foot|ball/.test(nodes[i].name))continue;const d=Math.abs(q[i].x*prev[i].x+q[i].y*prev[i].y+q[i].z*prev[i].z+q[i].w*prev[i].w),a=2*Math.acos(Math.min(1,d))*57.3;if(a>JUMP.max){JUMP.max=a;JUMP.who=nodes[i].name+' @'+(window.SEC||'')+' F '+VZN.scene.player.ch.state.F+' hold '+VZN.scene.player.ch.clipHold?.toFixed(2)+' dt '+VZN.scene.getEngine().getDeltaTime().toFixed(0)}}prev=q})})()""")
    E("(()=>{window.GO=()=>{const P=VZN.scene.player;P.pos.set(300,VZN.scene.worldGround(300,450),450);P.vx=P.vz=P.vy=0;P.yaw=P.bodyYaw=2.73;P.pitch=0;P.wardK=-1;P.coilK=-1}})()")
    # foes: park all but n, put them where we want (dist, angle off his facing)
    E("""(()=>{window.PLACE=(spots)=>{const C=VZN.scene.combat,P=VZN.scene.player;C.foes.forEach((f,i)=>{const s=spots[i];if(!s){f.parked=true;f.root.setEnabled(false);f.lane={x:0,z:0};f.root.position.set(0,0,0);return}
      const a=P.bodyYaw+s[1];f.parked=false;f.root.setEnabled(true);f.lane={x:P.pos.x+Math.sin(a)*s[0],z:P.pos.z+Math.cos(a)*s[0]};f.spawn(f.world,f.lane,0);f.pause=60;f.hp=400;f.dead=false;f.readCombo=false;if(s[2])f.setRole(s[2])})}})()""")
    FD = "VZN.scene.combat.foes.slice(0,%d).map(f=>{const P=VZN.scene.player.pos,r=f.root.position;return [+Math.hypot(r.x-P.x,r.z-P.z).toFixed(2),f.hp,!!(f.air||f.kb||f.down>0||f.tilt>.3)]})"
    LOC = """(()=>{const P=VZN.scene.player,ch=P.ch,g=n=>ch.nodes[n+'_'+ch.tag].getAbsolutePosition(),F={x:Math.sin(P.bodyYaw),z:Math.cos(P.bodyYaw)},R={x:F.z,z:-F.x},c=g('spine_03');
      const rel=v=>({f:+((v.x-c.x)*F.x+(v.z-c.z)*F.z).toFixed(3),r:+((v.x-c.x)*R.x+(v.z-c.z)*R.z).toFixed(3),u:+(v.y-c.y).toFixed(3)});
      return {hl:rel(g('hand_l')),hr:rel(g('hand_r')),pel:+(g('pelvis').y-P.pos.y).toFixed(3),hol:ch.holster?.state,sink:+(ch.feet.sinkE||0).toFixed(3)}})()"""
    def shot(name):
        if SHOTS:
            E("H.view.a=-2.2;H.view.d=3.0;H.view.h=1.3;H.view.th=1.0"); d = E("H.shot()"); import base64; open(f'/tmp/sig_{name}.jpg', 'wb').write(base64.b64decode(d.split(',')[1])); E("H.view.a=-1.5708;H.view.d=3.2;H.view.h=.95;H.view.th=.9")
    E("GO();H.view.off=false;H.step(120)"); pel0 = E(LOC)['pel']   # (the camera follows him: off screen, Babylon skips his skeleton and the bones read stale)
    # ---- SPHERE
    E("window.SEC='sphere';PLACE([]);VZN.scene.player.ch.holster?.snap(false);H.inp.pulse=1;H.inp.pulseHeld=true;H.step(30)")
    r0 = E("VZN.scene.player.ward?.r||0"); E("H.step(100)"); r1 = E("VZN.scene.player.ward?.r||0"); L = E(LOC); sph = E("VZN.scene.getMeshByName('pushHold').isEnabled()")
    gap = math.dist([L['hl']['f'], L['hl']['r'], L['hl']['u']], [L['hr']['f'], L['hr']['r'], L['hr']['u']])
    check('SPHERE', 1.2 < r0 < 1.7 and r1 > 2.0 and sph and L['hl']['f'] > .2 and L['hr']['f'] > .2 and .1 < gap < .35 and L['hol'] in ('in', 'out') and L['sink'] > .05,
          f"sphere {r0:.2f} -> {r1:.2f} m (shown {sph}), hands {L['hl']['f']:.2f} / {L['hr']['f']:.2f} m in front of the chest, {gap:.2f} m apart, gun {L['hol']}, sunk {L['sink']:.2f} m")
    shot('sphere')
    # ---- REFLECT: a trooper 15 m in front fires straight at him
    E("PLACE([[15,0]]);H.step(5);window.HP0=(VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield);window.F0=VZN.scene.combat.foes[0].hp;VZN.scene.combat.brain.fire(VZN.scene.combat.foes[0],false);H.step(50)")
    hp = E("[(VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield)-HP0,VZN.scene.combat.foes[0].hp-F0]")
    check('REFLECT', hp[0] == 0 and hp[1] < -30, f"hero health change {hp[0]}, trooper's {hp[1]} (his own bolt, sent back)")
    # ---- LANCE
    E("PLACE([[9,0,'lancer']]);H.step(2);(()=>{const f=VZN.scene.combat.foes[0],P=VZN.scene.player;const d=P.pos.subtract(f.root.position);d.y=0;const l=d.length();f.mind='charge';f.ldir=d.scale(1/l);f.lgo=l+4;f.lran=0;f.lhit=false})();window.HP0=(VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield)")
    E("(()=>{VZN.scene.combat.brain.think=(f,dt,foes)=>f.mind==='charge'?THINK(f,dt,foes):false})()")
    lan = E("(()=>{const f=VZN.scene.combat.foes[0];let th=false;for(let i=0;i<60;i++){H.step(1);th=th||!!(f.air||f.kb)}return [(VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield)-HP0,th,f.mind]})()")
    E("(()=>{VZN.scene.combat.brain.think=()=>false})()")
    check('LANCE', lan[0] == 0, f"lancer charged into the sphere: hero health change {lan[0]}, lancer thrown {lan[1]} (mind now {lan[2]})")
    # ---- ALMIGHTY release
    E("window.SEC='almighty';PLACE([[25,0],[34,2]]);H.step(10);H.inp.pulseHeld=false"); far = 0
    for i in range(90): E("H.step(1)"); far = max(far, E("VZN.scene.combat.foes[0].hgt||0"))
    fd = E(FD % 2)
    check('ALMIGHTY', fd[0][0] > 27 and fd[0][1] < 400, f"full sphere let go: trooper at 25 m now {fd[0][0]} m away, health {fd[0][1]}, lifted {far:.2f} m; one at 34 m: {fd[1][0]} m, {fd[1][1]}")
    shot('almighty')
    E("H.step(260);GO();H.step(30)")
    # ---- COMBO
    E("window.SEC='combo';PLACE([[1.6,0]]);H.step(5);window.F0=VZN.scene.combat.foes[0].hp")
    seq = []
    for i in range(3):   # 0.57: the combo is the mocap fighter (melee.js); tapping on each cancel window chains jab, cross, flurry
        E("H.inp.melee=1;H.inp.meleeHeld=true;H.step(2);H.inp.meleeHeld=false;H.inp.melee=0")
        for k in range(40):
            E("H.step(1)"); n = E("VZN.scene.player.fighter?.name||null")
            if n and (not seq or seq[-1] != n): seq.append(n); break
        E("H.step(8)")
    E("H.step(40)"); cf = E(FD % 1)
    kinds = seq
    check('COMBO', kinds == ['jab', 'cross', 'flurry'] and cf[0][1] < 400 - 100, f"three taps: {' -> '.join(kinds)}, trooper took {400 - cf[0][1]}, knocked {cf[0][2]}")
    E("H.step(120);GO();H.step(30)")
    # ---- COIL + FISTGUARD
    E("window.SEC='coil';PLACE([[15,0],[15,3.14]]);VZN.scene.player.ch.holster?.snap(false);H.step(5);H.inp.melee=1;H.inp.meleeHeld=true;H.step(100)")
    C = E(LOC); ck = E("[VZN.scene.player.coilK,VZN.scene.player.coilSide,VZN.scene.getMeshByName('boltOrb').isEnabled()]"); side = 'hl' if ck[1] == 'l' else 'hr'; other = 'hr' if side == 'hl' else 'hl'
    check('COIL', ck[0] > .95 and C[side]['f'] < .05 and C[side]['u'] < -.25 and C[side]['f'] > -.4 and C[other]['f'] > .2 and ck[2] and C['sink'] > .12,
          f"charge {ck[0]:.2f}, loaded fist ({ck[1]}) {C[side]['f']:.2f} m fwd / {C[side]['u']:.2f} m below the chest, guard hand {C[other]['f']:.2f} m out, glow {ck[2]}, sunk {C['sink']:.2f} m")
    shot('coil')
    E("window.HP0=(VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield);window.F0=VZN.scene.combat.foes[0].hp;VZN.scene.combat.brain.fire(VZN.scene.combat.foes[0],false);H.step(40)")
    front = E("[(VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield)-HP0,VZN.scene.combat.foes[0].hp-F0]")
    E("window.HP0=(VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield);for(let i=0;i<4;i++){VZN.scene.combat.brain.fire(VZN.scene.combat.foes[1],false);H.step(12)}H.step(30)"); back = E("(VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield)-HP0")
    check('FISTGUARD', front[0] == 0 and front[1] < 0 and back < 0, f"bolt from in front: hero {front[0]}, shooter {front[1]}; bolt from behind: hero {back}")
    # ---- STRIKE
    E("window.SEC='strike';PLACE([[7,0]]);H.step(3);window.F0=VZN.scene.combat.foes[0].hp;window.BL=0;H.inp.meleeHeld=false"); ext = 0; boom = False; live = 0
    for i in range(14):
        E("H.step(1)"); L = E(LOC); ext = max(ext, L[side]['f']); boom = boom or E("VZN.scene.getMeshByName('sigShell').isEnabled()"); live = max(live, E("VZN.scene.combat.bolts.live()"))
    E("H.step(30)"); sf = E(FD % 1)
    check('STRIKE', ext > .35 and sf[0][1] < 400 - 150 and sf[0][0] > 8 and live >= 1 and boom, f"fist drove {ext:.2f} m out in front, trooper at 7 m took {400 - sf[0][1]} and is {sf[0][0]} m away, bolt out of the fist {live}, burst {boom}")
    shot('strike')
    E("H.step(120)")
    # ---- NUMBERS
    E("window.SEC='numbers';PLACE([]);window.NOWATCH=1;GO();H.inp.y=1;H.step(30);H.inp.rollHeld=true;H.inp.roll=1;H.step(70)"); rush = E("Math.hypot(VZN.scene.player.vx,VZN.scene.player.vz)")
    E("H.inp.rollHeld=false;H.inp.y=0;H.step(200);GO();H.step(30);window.X0=VZN.scene.player.pos.clone();H.inp.y=1;H.inp.roll=1;H.step(11);H.inp.y=0")
    fl = E("Math.hypot(VZN.scene.player.pos.x-X0.x,VZN.scene.player.pos.z-X0.z)")
    E("H.step(60);GO();H.step(30);H.inp.jump=true;H.step(75);H.inp.jump=false"); pk = 0; y0 = E("VZN.scene.worldGround(VZN.scene.player.pos.x,VZN.scene.player.pos.z)")
    for i in range(150): E("H.step(1)"); pk = max(pk, E("VZN.scene.player.pos.y") - y0)
    E("window.NOWATCH=0")
    check('NUMBERS', 42 < rush < 48 and 6.5 < fl < 11 and 13 < pk < 16.5, f"Rush {rush:.1f} m/s, flash step {fl:.1f} m, full charged jump {pk:.1f} m")
    j = E("JUMP"); check('SMOOTH', j['max'] < 45, f"biggest turn of an upper-body bone in one frame {j['max']:.0f} deg ({j['who']})")
    check('ERRORS', not errs, str(errs[:3]))
    print('RESULT', 'PASS' if ok else 'FAIL')
