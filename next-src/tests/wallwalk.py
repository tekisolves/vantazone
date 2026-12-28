# 0.58 WALL-WALK (was: 0.46 PARKOUR AT SPEED header): vault, wall run, Rush up a wall, rock faces, sliding off ground too steep to stand on.
# Positions come from the Explore map (town crates and the tower on its east side, the high range in the north-west).
# Screens in /home/claude/shots/pk_*.jpg. Run from the repo root's server on :8765.
import os, base64, math
from playwright.sync_api import sync_playwright
src = open(__file__.replace('wallwalk.py', 'stance.py')).read()
HARNESS = src[src.index('HARNESS = """') + 13:src.index('"""', src.index('HARNESS = """') + 13)]
HARNESS = HARNESS.replace("const I=S.input,inp={x:0,y:0,sprint:false,fire:false};", "const I=S.input,inp={x:0,y:0,sprint:false,fire:false,hold:false,tap:false,jump:false};")
HARNESS = HARNESS.replace("I.jump=false;I.roll=false;", "I.jump=inp.jump;inp.jump=false;I.roll=inp.tap;inp.tap=false;I.rollHeld=inp.hold;")
HARNESS = HARNESS.replace("const hide=()=>{", "const hide=()=>{return;")   # (keep the town: we jump on it)
ok = True; errs = []
def chk(c, msg):
    global ok
    print(('ok  ' if c else 'FAIL') + ' ' + msg); ok &= bool(c)
ST = "(()=>{const P=VZN.scene.player;return {x:P.pos.x,y:P.pos.y,z:P.pos.z,sp:Math.hypot(P.vx,P.vz),g:P.ground,mode:P.mode,terr:!!(P.climbWall&&P.climbWall.terrain),vault:P.vaultT||0,wr:P.wallRun||0,sl:P.sliding||0,E:P.rushE,stam:P.stam,rush:!!P.rush}})()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 480, 'height': 360}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?explore&gun=pistol&q=low&tod=day' + ('&hero=' + os.environ['VZ_HERO'] if os.environ.get('VZ_HERO') else '')); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000)
    pg.evaluate(HARNESS); E = pg.evaluate
    pg.evaluate("(()=>{const g=VZN.engine._gl;window.DRAW=false;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const o=g[k].bind(g);g[k]=(...a)=>{if(DRAW)o(...a)}}const sh=H.shot;H.shot=()=>{DRAW=true;try{return sh()}finally{DRAW=false}}})()")   # (draw only for a picture: as in _studio.py)
    E("VZN.scene.mission.update=()=>{};for(const f of VZN.scene.combat.foes){f.parked=true;f.dead=1e9;f.root.setEnabled(false);}")
    def shot(n): d = E('H.shot()'); open(f'/home/claude/shots/ww_{n}.jpg', 'wb').write(base64.b64decode(d.split(',')[1]))
    def put(x, z, yaw, y=None): E(f"(()=>{{const P=VZN.scene.player;P.pos.set({x},{y if y is not None else 'VZN.scene.worldGround('+str(x)+','+str(z)+')'},{z});P.vx=P.vz=P.vy=0;P.yaw=P.bodyYaw={yaw};P.mode='walk';P.rush=false;P.stam=1;P.rushE=1;H.inp.x=0;H.inp.y=0;H.inp.sprint=false;H.inp.hold=false;window.NOWATCH=true;return 0}})()"); E('H.step(10)'); E('window.NOWATCH=false')
    ST = "(()=>{const P=VZN.scene.player,W=P.ww,q=P.ch.root.rotationQuaternion,u=q?BABYLON_UP(q):[0,1,0];return {x:P.pos.x,y:P.pos.y,z:P.pos.z,mode:P.mode,g:P.ground,ax:W.s?W.s.ax+(W.s.sg>0?'+':'-'):null,vy:W.v.y,sp:W.speed||0,k:W.k,up:u,vx:P.vx,vz:P.vz}})()"
    E("(()=>{window.BABYLON_UP=(q)=>{const x=q.x,y=q.y,z=q.z,w=q.w;return [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)]};return 0})()")
    E("""(()=>{const r=VZN.scene.player.ch.root;window.RJ={max:0,at:''};let pq=null;VZN.scene.onAfterRenderObservable.add(()=>{const q=r.rotationQuaternion?r.rotationQuaternion.clone():null;
      const e=r.rotation,qq=q||window.QE(e.x,e.y,e.z);if(pq&&!window.NOWATCH){const d=Math.abs(qq.x*pq.x+qq.y*pq.y+qq.z*pq.z+qq.w*pq.w),a=2*Math.acos(Math.min(1,d))*57.3;if(a>RJ.max){RJ.max=a;RJ.at=(window.SEC||'')+' '+VZN.scene.player.mode}}pq=qq})})()""".replace("window.QE(e.x,e.y,e.z)", "(()=>{const cy=Math.cos(e.y/2),sy=Math.sin(e.y/2),cx=Math.cos(e.x/2),sx=Math.sin(e.x/2),cz=Math.cos(e.z/2),sz=Math.sin(e.z/2);return {x:cy*sx*cz+sy*cx*sz,y:sy*cx*cz-cy*sx*sz,z:cy*cx*sz-sy*sx*cz,w:cy*cx*cz+sy*sx*sz}})()"))
    def run(n, film=None, every=4):
        out = []
        for i in range(n):
            E('H.step(1)'); out.append(E(ST))
            if film and i % every == 0: shot(f'{film}_{i:03d}')
        return out
    tw = E("(()=>{const c=VZN.scene.player.ww.world.cols.find(c=>386>c.x0&&386<c.x1&&70>c.z0&&70<c.z1);return c?[c.x0,c.x1,c.z0,c.z1,c.top]:null})()")
    print('tower', tw)
    X1 = tw[1]
    # 1. WALK ONTO THE WALL: walk into the tower's east face; keep pushing: up it, standing on it
    E("window.SEC='onto';H.view.a=-.4;H.view.d=6;H.view.h=1.4;H.view.th=1.2")
    put(X1 + 3, 70, -math.pi / 2); E('H.inp.y=1'); s = run(150, 'onto', 10)
    w = [x for x in s if x['mode'] == 'wall']
    chk(len(w) > 60 and s[-1]['y'] - s[0]['y'] > 4 and abs(s[-1]['x'] - X1) < .1 and s[-1]['up'][0] > .9, f"walked onto the wall: {len(w)} frames on it, {s[-1]['y'] - s[0]['y']:.1f} m up, feet {s[-1]['x'] - X1:.2f} m off the face, body's up {[round(v, 2) for v in s[-1]['up']]} (the wall's normal is +x)")
    # 2. ALONG IT AND ROUND THE CORNER: stick right
    E("window.SEC='side';H.inp.y=0;H.inp.x=1;H.inp.sprint=true"); s = run(150, 'side', 10)
    faces = sorted(set(x['ax'] for x in s if x['ax']))
    chk(len(faces) >= 2 and all(x['mode'] == 'wall' for x in s), f"along the wall and round the corner: faces walked {faces}, stayed on the wall {all(x['mode'] == 'wall' for x in s)}")
    # 3. UP AND OVER THE TOP onto the roof
    E("window.SEC='top';H.inp.x=0;H.inp.y=1;H.inp.sprint=true"); s = run(320, 'top', 20)
    roof = [x for x in s if x['mode'] == 'walk' and x['g'] and x['y'] > tw[4] - .1]   # (his own roof, or the taller one next door: at the new running speed he gets round that far)
    chk(roof, f"up and over the top: on the roof {bool(roof)} (roof {tw[4]:.1f} m, highest {max(x['y'] for x in s):.1f})")
    # 4. OFF THE ROOF EDGE AT A WALK: over onto the wall, down it to the ground
    E("window.SEC='edge';H.inp.y=0;H.inp.sprint=false;H.step(20)")
    put(X1 - 1.5, 70, math.pi / 2, tw[4]); E("H.view.a=2.6;H.view.d=6;H.view.h=1.5;H.inp.y=1"); s = run(620, 'edge', 30)
    down = [x for x in s if x['mode'] == 'wall' and x['vy'] < -.5]; gnd = [x for x in s[30:] if x['mode'] == 'walk' and x['g'] and x['y'] < tw[4] - 10]
    chk(down and gnd, f"off the roof edge at a walk: over onto the wall and down it {len(down)} frames, back on the ground {bool(gnd)}")
    # 5. WALL JUMP: on the wall, jump: out and up, off it
    E("window.SEC='jump';H.inp.y=0;H.step(30)"); put(X1 + 3, 66, -math.pi / 2); E('H.inp.y=1'); run(60); E("H.inp.y=0;H.inp.jump=true"); s = run(40, 'jump', 5)
    chk(s[5]['mode'] == 'walk' and s[5]['vx'] > 4 and not s[5]['g'], f"wall jump: off the wall ({s[5]['mode']}), out at {s[5]['vx']:.1f} m/s")
    # 6. RUSH UP: Rush into the tower: he runs up it on the Rush to the roof and on
    E("window.SEC='rush';H.step(60)"); put(X1 + 4, 74, -math.pi / 2); E('H.view.a=-1.2;H.view.d=6;H.view.h=1.5;H.inp.y=1;H.inp.tap=true;H.inp.hold=true'); s = run(240, 'rush', 20)
    chk(max(x['y'] for x in s) > tw[4] - .2 and max(x['sp'] for x in s) > 10, f"Rush up the tower: {max(x['y'] for x in s):.1f} m (roof {tw[4]:.1f}), {max(x['sp'] for x in s):.1f} m/s on the wall")
    E("H.inp.hold=false;H.inp.y=0")
    rj = E("RJ"); chk(rj['max'] < 25, f"the body never turns more than 25 deg in a frame: biggest {rj['max']:.0f} ({rj['at']})")
    b.close()
print('errors', errs[:3]); print('RESULT', 'PASS' if ok and not errs else 'FAIL')
