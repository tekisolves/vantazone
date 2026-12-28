# 0.46 PARKOUR AT SPEED: vault, wall run, Rush up a wall, rock faces, sliding off ground too steep to stand on.
# Positions come from the Explore map (town crates and the tower on its east side, the high range in the north-west).
# Screens in /home/claude/shots/pk_*.jpg. Run from the repo root's server on :8765.
import os, base64, math
from playwright.sync_api import sync_playwright
src = open(__file__.replace('parkour.py', 'stance.py')).read()
HARNESS = src[src.index('HARNESS = """') + 13:src.index('"""', src.index('HARNESS = """') + 13)]
HARNESS = HARNESS.replace("const I=S.input,inp={x:0,y:0,sprint:false,fire:false};", "const I=S.input,inp={x:0,y:0,sprint:false,fire:false,hold:false,tap:false,jump:false};")
HARNESS = HARNESS.replace("I.jump=false;I.roll=false;", "I.jump=inp.jump;inp.jump=false;I.roll=inp.tap;inp.tap=false;I.rollHeld=inp.hold;")
HARNESS = HARNESS.replace("const hide=()=>{", "const hide=()=>{return;")   # (keep the town: we jump on it)
ok = True; errs = []
def chk(c, msg):
    global ok
    print(('ok  ' if c else 'FAIL') + ' ' + msg); ok &= bool(c)
ST = "(()=>{const P=VZN.scene.player;return {x:P.pos.x,y:P.pos.y,z:P.pos.z,sp:Math.hypot(P.vx,P.vz),g:P.ground,mode:P.mode,terr:!!(P.climbWall&&P.climbWall.terrain),vault:P.vaultT||0,wr:P.wallRun||(P.mode==='wall'&&(P.ww?.lean||0)>.4?1:0),sl:P.sliding||0,E:P.rushE,stam:P.stam,rush:!!P.rush}})()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 480, 'height': 360}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?explore&gun=pistol&q=low&tod=day' + ('&hero=' + os.environ['VZ_HERO'] if os.environ.get('VZ_HERO') else '')); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000)
    pg.evaluate(HARNESS); E = pg.evaluate
    pg.evaluate("(()=>{const g=VZN.engine._gl;window.DRAW=false;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const o=g[k].bind(g);g[k]=(...a)=>{if(DRAW)o(...a)}}const sh=H.shot;H.shot=()=>{DRAW=true;try{return sh()}finally{DRAW=false}}})()")   # (draw only for a picture: as in _studio.py)
    E("VZN.scene.mission.update=()=>{};for(const f of VZN.scene.combat.foes){f.parked=true;f.dead=1e9;f.root.setEnabled(false);}")
    def shot(n): d = E('H.shot()'); open(f'/home/claude/shots/pk_{n}.jpg', 'wb').write(base64.b64decode(d.split(',')[1]))
    def put(x, z, yaw): E(f"(()=>{{const P=VZN.scene.player;P.pos.set({x},VZN.scene.worldGround({x},{z}),{z});P.vx=P.vz=P.vy=0;P.yaw=P.bodyYaw={yaw};P.mode='walk';P.rush=false;P.stam=1;P.rushE=1;H.inp.x=0;H.inp.y=0;H.inp.sprint=false;H.inp.hold=false;return 0}})()"); E('H.step(10)')
    def run(n, film=None, every=4):
        out = []
        for i in range(n):
            E('H.step(1)'); out.append(E(ST))
            if film and i % every == 0: shot(f'{film}_{i:03d}')
        return out
    # 1. SPEED VAULT over a crate (town, 0.7-1.2 m), sprinting west
    E('H.view.a=-1.5708;H.view.d=4;H.view.h=1.1;H.view.th=.9')
    put(398, 126, -math.pi / 2); E('H.inp.y=1;H.inp.sprint=true'); s = run(70, 'vault', 5)
    vt = [x for x in s if x['vault'] > 0]; past = [x for x in s if x['x'] < 391]
    chk(vt and past and min(x['sp'] for x in s[20:]) > 4.5, f"sprinting at a crate: vaulted ({len(vt)} frames in the vault), carried on past it, never below {min(x['sp'] for x in s[20:]):.1f} m/s")
    # 2. WALL RUN along the tower's east wall (x = 387.6): Rush beside it, jump, he runs on the wall
    put(389.3, 84, math.pi + .12); E('H.view.a=-2.2;H.view.d=5;H.inp.y=1;H.inp.tap=true;H.inp.hold=true'); s = run(14)
    E('H.inp.jump=true'); s = run(3); E('H.inp.jump=false'); s += run(50, 'wallrun', 4);   # (in a dash the jump goes when you let go of it)
    wr = [x for x in s if x['wr'] > 0]
    chk(len(wr) > 20 and max(x['y'] for x in wr) > s[0]['y'] + .8, f"wall run: {len(wr) / 60:.2f} s on the wall, up to {max([x['y'] for x in wr] or [0]) - s[0]['y']:.1f} m over the ground")
    # 3. RUSH UP A WALL: straight into the tower: he runs up it to the roof (28 m)
    put(392, 70, -math.pi / 2); E('H.view.a=-1.2;H.view.d=6;H.view.h=1.5;H.inp.y=1;H.inp.tap=true;H.inp.hold=true'); s = run(320, 'rushup', 20)
    top = max(x['y'] for x in s)
    chk(top > 27, f"Rush into the tower: runs up it to the roof ({top:.1f} m, roof 28.2)")
    # 4. ROCK FACE in the high range: walking up is stopped; pushing on, he climbs it; past the steep part he walks again
    g = E("(()=>{const g=VZN.scene.worldGround,x=-150,z=-83.4,e=.6,gx=(g(x+e,z)-g(x-e,z))/(2*e),gz=(g(x,z+e)-g(x,z-e))/(2*e);return [gx,gz]})()")
    up = math.atan2(g[0], g[1]); dx, dz = -math.sin(up) * 4, -math.cos(up) * 4
    put(-150 + dx, -83.4 + dz, up); E('H.view.a=-1.5708;H.view.d=4.5;H.view.h=1.2;H.inp.y=1'); s = run(240, 'rock', 20)
    climbed = [x for x in s if x['mode'] == 'climb' and x['terr']]
    chk(climbed and s[-1]['y'] - s[0]['y'] > 6, f"rock face: he climbs it ({len(climbed) / 60:.1f} s on the rock, {s[-1]['y'] - s[0]['y']:.1f} m up, now {s[-1]['mode']})")
    # 5. too steep to stand: put him on the face and let go: he slides down
    put(-150, -83.4, up); s = run(40, 'slide', 8)
    chk(max(x['sl'] for x in s) > .5 and s[-1]['y'] < s[0]['y'] - .8, f"standing on the face he slides down ({s[0]['y'] - s[-1]['y']:.1f} m)")
    # 6. RUSH up a slope too steep to walk (but under ~70 degrees): he runs straight up it
    hit = E("(()=>{const g=VZN.scene.worldGround;for(let x=-140;x<40;x+=2.3)for(let z=-140;z<40;z+=2.7){const e=.6,gx=(g(x+e,z)-g(x-e,z))/(2*e),gz=(g(x,z+e)-g(x,z-e))/(2*e),s=Math.hypot(gx,gz);if(s>1.35&&s<1.8&&g(x,z)>20)return [x,z,gx,gz,s]}return null})()")
    if hit:
        up = math.atan2(hit[2], hit[3]); put(hit[0] - math.sin(up) * 6, hit[1] - math.cos(up) * 6, up)
        E('H.inp.y=1;H.inp.tap=true;H.inp.hold=true'); s = run(60, 'rushslope', 10)
        chk(s[-1]['y'] - s[0]['y'] > 6 and sum(1 for x in s[:30] if x['mode'] == 'climb') == 0, f"Rush up a {math.degrees(math.atan(hit[4])):.0f} deg slope: runs up it ({s[-1]['y'] - s[0]['y']:.1f} m up in 1 s; only a steeper face above makes him climb)")
    b.close()
print('errors', errs[:3]); print('RESULT', 'PASS' if ok and not errs else 'FAIL')
