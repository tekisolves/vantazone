# 0.46 ROLES + THE NEW FIGHT: each trooper's trick happens, is told first, and has its answer.
#  - LANCER: winds up (line on the ground) before he charges; standing still you get hit and knocked; stepping aside he stumbles
#  - BULWARK: a shot from the front stops on his shield; from behind it hits him; the push shatters the shield and stuns him
#  - SEER: marks you (a line) for over a second before one fast heavy shot
#  - THE PUSH: kills up close, breaks the frame into shards, and the charge jumps to a trooper the wave didn't reach
#  - RUSH: running into a trooper throws him
# Screens in /home/claude/shots/foes_*.jpg. Run from the repo root's server on :8765.
import base64
from playwright.sync_api import sync_playwright
H = """(()=>{const S=VZN.scene,E=VZN.engine;E.stopRenderLoop();E.getDeltaTime=()=>1000/30;S.useConstantAnimationDeltaTime=true;
 const P=S.player,C=S.combat,I=S.input,inp={x:0,y:0,pulse:false,hold:false,tap:false};
 I.poll=function(){I.move.x=inp.x;I.move.y=inp.y;I.mag=Math.hypot(inp.x,inp.y);I.sprint=false;I.walk=false;I.jump=false;I.roll=inp.tap;inp.tap=false;I.rollHeld=inp.hold;I.crouchTap=false;I.fire=false;I.reload=false;I.pulse=inp.pulse;inp.pulse=false;I.melee=false;I.shoulder=false;I.aim=false;};
 S.mission.update=()=>{};   // (no mission director: this test places the troopers itself)
 const free=(x,z)=>C.brain.free(x,z,S.worldGround(x,z));
 const home={x:250,z:141.8};
 window.T={inp,step:n=>{for(let i=0;i<n;i++)S.render()},shot:()=>{S.render();return E.getRenderingCanvas().toDataURL('image/jpeg',.85)},
  reset:()=>{P.pos.set(home.x,S.worldGround(home.x,home.z),home.z);P.vx=P.vz=P.vy=0;P.yaw=P.bodyYaw=-Math.PI/2;P.vitals.hp=100;P.vitals.shield=100;P.vitals.down=false;P.rush=false;
    for(const f of C.foes){f.parked=true;f.dead=1e9;f.root.setEnabled(false);f.body.isPickable=f.head.isPickable=false;C.brain.stop(f);f.kit2?.show(false);}C.brain.rest(C.foes,0);},
  // put the first trooper of a role at (dx, dz) metres from the hero, facing him, already alert
  put:(role,dx,dz,mind)=>{const f=C.foes.find(f=>f.role===role&&f.parked);const x=P.pos.x+dx,z=P.pos.z+dz;
    f.parked=false;f.noRespawn=true;f.off=false;f.root.setEnabled(true);f.sleep?.(false);f.spawn(S.worldGround?{x,z}:null,{x,z},0);return f;},
  cam:(a,d,h)=>{const c=S.activeCamera;S.onBeforeRenderObservable.clear;window._cam=[a,d,h];}};
 S.onAfterRenderObservable.add(()=>{});
 return C.foes.map(f=>f.role).join(',')})()"""
ok = True; errs = []
def chk(c, msg):
    global ok
    print(('ok  ' if c else 'FAIL') + ' ' + msg); ok &= bool(c)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 640, 'height': 360}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); E = pg.evaluate
    roles = E(H); print('roles', roles)
    def shot(n): d = E('T.shot()'); open(f'/home/claude/shots/foes_{n}.jpg', 'wb').write(base64.b64decode(d.split(',')[1]))
    # spawn() wants (world, lane, z): use the combat's own world through an existing trooper
    E("(()=>{const C=VZN.scene.combat,w=C.foes[0].world;T.put=(role,dx,dz)=>{const P=VZN.scene.player,f=C.foes.find(f=>f.role===role&&f.parked);const x=P.pos.x+dx,z=P.pos.z+dz;f.parked=false;f.noRespawn=true;f.off=false;f.root.setEnabled(true);f.sleep?.(false);f.spawn(w,{x,z},0);f.range=[-4,4];f.kit2?.show(true);return 0};return 0})()")
    LOOK = "(()=>{const P=VZN.scene.player;P.cam.position.set(P.pos.x+%s,P.pos.y+%s,P.pos.z+%s);P.cam.setTarget(P.pos.add(new P.pos.constructor(%s,1.1,0)));return 0})()"
    # ---- LANCER
    E("VZN.scene.player.photo={a:2.5,d:6,h:2.6,th:1}"); E('T.reset();T.step(3)'); E("T.put('lancer',-13,0)")
    E("(()=>{const f=VZN.scene.combat.foes.find(f=>f.role==='lancer'&&!f.parked);f.mind='hide';f.wait=9;f.sees=true;f.seen={x:VZN.scene.player.pos.x,z:VZN.scene.player.pos.z};f.lanceCd=0;f.lookT=9;return 0})()")
    minds = []
    for i in range(40):
        E('T.step(1)'); m = E("VZN.scene.combat.foes.find(f=>f.role==='lancer'&&!f.parked).mind"); minds.append(m)
        if m == 'wind' and 'wind_shot' not in minds: minds.append('wind_shot'); shot('lancer_wind')
    hp0 = E('VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield')
    chk('wind' in minds and 'charge' in minds and minds.index('wind') < minds.index('charge'), f"lancer winds up before he charges ({[m for i, m in enumerate(minds) if i == 0 or m != minds[i - 1]][:6]})")
    E('T.step(30)'); hp1 = E('VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield')
    chk(hp1 < hp0 or hp1 < 200, f"standing still in his path: hit ({hp0:.0f} -> {hp1:.0f})")
    # step aside: same again, but the hero moves 3 m sideways as the charge starts
    E('T.reset();T.step(3)'); E("T.put('lancer',-13,0)")
    E("(()=>{const f=VZN.scene.combat.foes.find(f=>f.role==='lancer'&&!f.parked);f.mind='hide';f.wait=9;f.sees=true;f.lanceCd=0;f.lookT=9;return 0})()")
    for i in range(40):
        E('T.step(1)')
        if E("VZN.scene.combat.foes.find(f=>f.role==='lancer'&&!f.parked).mind") == 'charge': break
    E("(()=>{const P=VZN.scene.player;P.pos.z+=3;P.pos.y=VZN.scene.worldGround(P.pos.x,P.pos.z);return 0})()")
    hp0 = E('VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield'); st = 0
    for i in range(48):
        E('T.step(1)'); st = max(st, E("VZN.scene.combat.foes.find(f=>f.role==='lancer'&&!f.parked).stagger||0"))
        if st and i % 4 == 0: shot('lancer_miss')
    hp1 = E('VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield')
    chk(st > .5 and hp1 >= hp0 - 1, f"stepping aside: he misses and stumbles (stagger {st:.1f} s), no damage ({hp0:.0f} -> {hp1:.0f})")
    # ---- BULWARK
    E('T.reset();T.step(3)'); E("T.put('bulwark',-8,0)")
    E("(()=>{const f=VZN.scene.combat.foes.find(f=>f.role==='bulwark'&&!f.parked);f.mind='hide';f.wait=99;f.sees=true;f.lookT=9;return 0})()"); E('T.step(25)')
    front = E("""(()=>{const S=VZN.scene,P=S.player,f=S.combat.foes.find(f=>f.role==='bulwark'&&!f.parked),c=f.root.position.add(new P.pos.constructor(0,1.1,0)),o=P.pos.add(new P.pos.constructor(0,1.5,0)),d=c.subtract(o).normalize();
      const R=new (S.activeCamera.getForwardRay().constructor)(o,d,40),h=S.pickWithRay(R,m=>m.isPickable&&m.isEnabled());return [h.pickedMesh?.name,!!h.pickedMesh?.metadata?.shield,f.kit2.upK]})()""")
    shot('bulwark_front')
    chk(front[1], f"a shot from the front stops on the bulwark's shield (hit {front[0]}, shield up {front[2]:.2f})")
    back = E("""(()=>{const S=VZN.scene,P=S.player,f=S.combat.foes.find(f=>f.role==='bulwark'&&!f.parked),c=f.root.position.add(new P.pos.constructor(0,1.1,0)),o=c.add(new P.pos.constructor(-Math.sin(f.yaw)*6,.3,-Math.cos(f.yaw)*6)),d=c.subtract(o).normalize();
      const R=new (S.activeCamera.getForwardRay().constructor)(o,d,40),h=S.pickWithRay(R,m=>m.isPickable&&m.isEnabled());return [h.pickedMesh?.name,h.pickedMesh?.metadata?.part]})()""")
    chk(back[1] in ('body', 'head'), f"from behind the shot reaches him ({back})")
    # the push: shield shatters, he is stunned; a trooper close by dies and breaks apart; the charge jumps to one out of reach
    E("T.put('trooper',-3.5,1.5)"); E("T.put('seer',-15,5)")   # (the seer stands out of the push's reach, within 9 m of the bulwark: the jump)
    E("(()=>{for(const f of VZN.scene.combat.foes)if(!f.parked){f.mind='hide';f.wait=99;f.sees=true;f.lookT=9;}return 0})()"); E('T.step(2)')
    E('T.inp.pulse=true;T.step(8)'); E("(()=>{const P=VZN.scene.player;P.cam.position.set(P.pos.x+5,P.pos.y+3,P.pos.z+7);P.cam.setTarget(P.pos.add(new P.pos.constructor(-6,1,0)));return 0})()")
    shards = False; zaps = False
    for i in range(22):
        E('T.step(1)'); s = E("[!!VZN.scene.getMeshByName('shards')?.isEnabled(),!!VZN.scene.getMeshByName('zaps')?.isEnabled()]"); shards |= s[0]; zaps |= s[1]
        if i in (6, 10, 16): shot(f'push_{i}')
    r = E("(()=>{const C=VZN.scene.combat,g=r=>C.foes.find(f=>f.role===r&&!f.parked);return {sh:g('bulwark').kit2.hp,stag:g('bulwark').stagger,tdead:!!g('trooper').dead,seerHp:g('seer').hp}})()")
    chk(r['sh'] <= 0 and r['stag'] > 0, f"the push shatters the shield (hp {r['sh']}) and stuns him ({r['stag']:.1f} s)")
    chk(r['tdead'] and shards, f"a trooper 4 m away dies and his frame breaks apart (dead {r['tdead']}, shards {shards})")
    chk(zaps and r['seerHp'] < 100, f"the charge jumps to the trooper the wave missed (bolt {zaps}, his hp {r['seerHp']})")
    # ---- SEER
    E('T.reset();T.step(20)'); E("T.put('seer',-28,0)")
    E("(()=>{const f=VZN.scene.combat.foes.find(f=>f.role==='seer'&&!f.parked);f.spot={x:f.root.position.x,z:f.root.position.z,peek:{x:f.root.position.x,z:f.root.position.z},hidden:false};f.mind='peek';f.peekT=0;f.sees=true;f.lookT=9;return 0})()")
    aimT = 0; sp = 0
    for i in range(70):
        E('T.step(1)'); m = E("(()=>{const C=VZN.scene.combat,f=C.foes.find(f=>f.role==='seer'&&!f.parked),b=C.brain.bolts.find(b=>b.life>0);return [f.mind,b?b.speed:0]})()")
        if m[0] == 'aim': aimT += 1 / 30
        if m[0] == 'aim' and abs(aimT - .7) < .02: shot('seer_mark')
        sp = max(sp, m[1])
    chk(aimT > 1.2, f"the seer marks you for {aimT:.2f} s before he fires")
    chk(sp > 80, f"then one fast shot ({sp:.0f} m/s)")
    # ---- RUSH into a trooper
    E('T.reset();T.step(20)'); E("T.put('trooper',-10,0)")
    E("(()=>{const f=VZN.scene.combat.foes.find(f=>f.role==='trooper'&&!f.parked);f.mind='hide';f.wait=99;f.lookT=9;return 0})()")
    E('T.inp.y=1;T.inp.tap=true;T.inp.hold=true'); thrown = False
    for i in range(30):
        E('T.step(1)'); thrown |= E("!!VZN.scene.combat.foes.find(f=>f.role==='trooper'&&!f.parked).air")
        if thrown and i % 3 == 0: shot(f'rushhit_{i}')
    chk(thrown, "rushing into a trooper bowls him over")
    b.close()
print('errors', errs[:3]); print('RESULT', 'PASS' if ok and not errs else 'FAIL')
