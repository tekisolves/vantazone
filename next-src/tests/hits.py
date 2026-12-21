# 0.47 HIT REACTIONS (from tests/foes.py's harness). (was: 0.46 ROLES + THE NEW FIGHT: each trooper's trick happens, is told first, and has its answer.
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

    # ==== 0.47 HITS: the hero flinches away from a hit (front / side), the lancer's hit throws his body, a pushed trooper is knocked down by the clip
    E("VZN.scene.player.photo={a:1.57,d:3.2,h:1.3,th:1}"); E('T.reset();T.step(10)')
    def spine(): return E("(()=>{const c=VZN.scene.player.ch,b=c.nodes['Head_'+c.tag];b.computeWorldMatrix(true);const h=b.getAbsolutePosition(),p=VZN.scene.player.pos,y=VZN.scene.player.bodyYaw;return [(h.x-p.x)*Math.sin(y)+(h.z-p.z)*Math.cos(y),(h.x-p.x)*Math.cos(y)-(h.z-p.z)*Math.sin(y)]})()")
    f0 = spine(); shot('hit_rest')
    E("(()=>{const P=VZN.scene.player;P.vitals.hurt(20,{x:P.pos.x+Math.sin(P.bodyYaw)*10,z:P.pos.z+Math.cos(P.bodyYaw)*10});return 0})()")
    pk=[]
    for i in range(6): E('T.step(1)'); pk.append(round(E('VZN.scene.player.ch.style.p?.flinch ?? VZN.scene.player.ch.style.flinch ?? -1'),3)); pk.append(round(spine()[0],3))
    print('flinch / head fwd', pk)
    E('T.step(0)'); f1 = spine(); shot('hit_front')
    E('T.step(30)'); f2 = spine()
    peak=min(pk[1::2]); chk(peak < f0[0] - .03 and abs(f2[0] - f0[0]) < .02, f"hit from in front: head knocked back ({f0[0]:.3f} -> {peak:.3f}) and home again ({f2[0]:.3f})")
    E("(()=>{const P=VZN.scene.player,y=P.bodyYaw+Math.PI/2;P.vitals.hurt(20,{x:P.pos.x+Math.sin(y)*10,z:P.pos.z+Math.cos(y)*10});return 0})()")
    E('T.step(2)'); f3 = spine(); shot('hit_side'); E('T.step(30)')
    chk(f3[1] < f0[1] - .02, f"hit from the side: head knocked AWAY from it ({f0[1]:.3f} -> {f3[1]:.3f})")
    chk(E('VZN.scene.player.vitals.hp+VZN.scene.player.vitals.shield') < 200, 'the hits did damage (flinch is on top of the hurt, not instead)')
    # knocked by something big: the body takes the thrown pose in the air, and lets go on landing
    E("VZN.scene.player.knock(-1,0,10,4.5)"); E('T.step(6)'); kf = E('VZN.scene.player.ch.state.F'); shot('knock_air')
    for i in range(60):
        E('T.step(1)')
        if E('VZN.scene.player.ground&&!VZN.scene.player.knocked'): break
    E('T.step(4)'); kg = E('[VZN.scene.player.ch.state.F,VZN.scene.player.ground]'); shot('knock_land')
    chk(kf == 'Hit_Knockback' and kg[0] is None and kg[1], f"knocked: thrown pose in the air ({kf}), on his feet after ({kg})")
    # a trooper pushed: the knockback clip carries him over and he ends on his back, then gets up
    E("VZN.scene.player.photo=null"); E('T.reset();T.step(3)'); E("T.put('trooper',-4,0)")
    E("(()=>{for(const f of VZN.scene.combat.foes)if(!f.parked){f.mind='hide';f.wait=99;f.sees=true;f.lookT=9;f.hp=900;}return 0})()"); E('T.step(2)')
    E(LOOK % (-2, 1.2, 7, -6)); E('T.inp.pulse=true')
    seen = []
    for i in range(110):
        E('T.step(1)'); E(LOOK % (-2, 1.2, 7, -6 - min(i, 20) * .35))
        st = E("(()=>{const f=VZN.scene.combat.foes.find(f=>f.role==='trooper'&&!f.parked);const pv=f.nodes['pelvis_'+f.tag];pv.computeWorldMatrix(true);return [f.state.F,!!f.air,+(f.down||0).toFixed(2),+(pv.getAbsolutePosition().y-f.root.position.y).toFixed(2),f.kb]})()")
        seen.append(st)
        if i in (3, 8, 14, 24, 50, 80, 105): shot(f'kb_{i}')
    lying = [s for s in seen if s[0] == 'Hit_Knockback' and not s[1] and s[2] > .95]
    print('trooper frames', seen[::8])
    chk(any(s[0] == 'Hit_Knockback' for s in seen) and lying and min(s[3] for s in lying) < .2, f"pushed trooper: knockback clip, on his back when down (pelvis {min(s[3] for s in lying) if lying else None} m)")
    chk(seen[-1][0] is None and seen[-1][3] > .7 and not seen[-1][4], f"and up again on his feet ({seen[-1]})")
    print('errors', errs); print('RESULT', 'PASS' if ok and not errs else 'FAIL'); b.close()
