# CAMPAIGN (next/?campaign): a robot plays the whole grey-box route with the real controls (stick, sprint, jump, crouch), then checks the
# rules: powers locked, a fall gives him back safely, the edge you see is the edge you fall off. usage: tests/run.sh campaign   (add 'film' for pictures)
import sys, os, json
from playwright.sync_api import sync_playwright
URL = os.environ.get('VZ_URL', 'http://localhost:8765') + '/next/index.html?campaign&nowarm&q='
FILM = 'film' in sys.argv; OUT = os.environ.get('VZ_SHOTS', '/home/claude/shots'); os.makedirs(OUT, exist_ok=True); ok = True
def chk(c, m):
    global ok; ok &= bool(c); print(('ok   ' if c else 'FAIL ') + m)
BOT = r"""(()=>{const S=VZN.scene,E=VZN.engine,P=S.player,I=S.input;E.stopRenderLoop();E.getDeltaTime=()=>1000/60;
 const g=E._gl;window.DRAW=false;for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])if(g[k]){const o=g[k].bind(g);g[k]=(...a)=>{if(DRAW)o(...a)}}
 // the robot's thumbs go in where the real buttons do, before the story lock
 const B=window.B={x:0,y:0,sprint:false,jump:false,crouch:false,all:false},key=(c,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,bubbles:true}));const down={};const hold=(c,d)=>{if(!!down[c]!==d){down[c]=d;key(c,d)}};
 window.STEP=(n=1)=>{for(let i=0;i<n;i++){hold('KeyW',B.y>0);hold('KeyS',B.y<0);hold('ShiftLeft',B.sprint);hold('Space',B.jump);hold('KeyC',B.crouch);S.render()}};
 window.FACE=(x,z)=>{P.yaw=Math.atan2(x-P.pos.x,z-P.pos.z)};window.ST=()=>({step:S.route.step,x:+P.pos.x.toFixed(1),y:+P.pos.y.toFixed(1),z:+P.pos.z.toFixed(1),mode:P.mode,g:P.ground,v:+Math.hypot(P.vx,P.vz).toFixed(1),t:+S.route.clock.toFixed(1),falls:S.route.falls});
 // run to a point; jump: press jump at this line (x) ; glide: press it again in the air
 window.GO=(x,z,o={})=>{let n=0,j=0;const d=()=>Math.hypot(P.pos.x-x,P.pos.z-z);B.y=1;B.sprint=o.sprint??true;while(d()>(o.near??1.6)&&n++<(o.max??900)){FACE(x,z);B.jump=false;if(o.jumpX!==undefined&&!j&&P.ground&&(o.dir>0?P.pos.x>o.jumpX:P.pos.x<o.jumpX)){B.jump=true;j=1}else if(o.glide&&j===1&&!P.ground&&P.vy<1.5){B.jump=true;j=2}if(o.pitch!==undefined)P.pitch=o.pitch;if(o.until&&o.until())break;STEP()}B.y=0;B.sprint=false;B.jump=false;return ST()};
 window.WAIT=(id,max=1500)=>{let n=0;while(S.route.step!==id&&n++<max)STEP();return ST()};
 window.PIC=()=>{DRAW=true;S.render();DRAW=false;return E.getRenderingCanvas().toDataURL('image/jpeg',.88)}})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 960, 'height': 440}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'Failed to load' not in m.text else None)
    pg.goto(URL + ('high' if FILM else 'low')); pg.wait_for_function('window.VZN&&VZN.ready', timeout=120000); E = pg.evaluate; E(BOT); n = 0
    def pic(name):
        global n
        if not FILM: return
        import base64; d = E("(()=>{PIC();return PIC()})()"); open(f'{OUT}/camp_{n}_{name}.jpg', 'wb').write(base64.b64decode(d.split(',')[1])); n += 1
    E("STEP(20)"); pic('wall'); s = E("WAIT('roofs')"); chk(s['step'] == 'roofs' and s['falls'] == 0, f"he starts in the gap in the wall and is sent off ({s})")
    E("GO(-63,3)"); E("GO(-60,21.5)"); pic('town'); s = E("GO(-46,21.5,{sprint:false})"); chk(s['y'] > 3, f"crates up to the first roof ({s})"); pic('roof')
    for x, jx in ((-26, -39.5), (-4, -19.5), (21, 1.6), (45, 28.6)): s = E(f"GO({x},24,{{jumpX:{jx},dir:1}})"); chk(s['y'] > 3, f"jump to the roof at x {x} ({s})")
    pic('ledge'); s = E("GO(100,3.4,{jumpX:63.6,dir:1,glide:true,pitch:.25,until:()=>P0().ground&&P0().pos.x>88})".replace('P0()', 'VZN.scene.player')) if False else None
    s = E("(()=>{const P=VZN.scene.player;GO(64.4,24,{near:.9});return GO(84,14,{jumpX:63,dir:1,glide:true,pitch:.05,max:150})})()"); mode = s['mode']; pic('glide'); chk(mode == 'glide' or s['x'] > 80, f"over the chasm on the glide ({s})")
    s = E("(()=>{const P=VZN.scene.player;return GO(100,3.4,{pitch:.75,near:2})})()"); s = E("(()=>{STEP(40);return GO(100,3.4,{sprint:false,near:1.2})})()"); s = E("ST()"); chk(s['step'] in ('oru', 'letter'), f"at Oru's door ({s})"); pic('oru')
    s = E("WAIT('letter',2400)"); s = E("GO(100,-7.4,{sprint:false,near:1.0})"); E("STEP(12)"); pic('letter'); s = E("WAIT('tower',2400)"); chk(s['step'] == 'tower' and s['falls'] == 0, f"the letter is gone, on to the tower ({s})")
    s = E("GO(106,31)"); s = E("(()=>{FACE(112.5,31);B.y=1;B.sprint=true;let n=0;while(VZN.scene.player.pos.y<50&&n++<1200){if(VZN.scene.player.mode!=='wall')FACE(112.5,VZN.scene.player.pos.z);STEP()}STEP(20);B.y=0;B.sprint=false;return ST()})()"); chk(s['y'] > 49.5, f"runs up the 50 m tower ({s})"); pic('tower')
    s = E("GO(-79,26,{jumpX:109.5,dir:-1,glide:true,pitch:.0,max:560})"); pic('home'); s2 = E("GO(-79,26,{pitch:.12,near:9,max:1500})"); chk(s2['falls'] == 0 and s['x'] < -45 and s['y'] > 8 and s['mode'] == 'glide', f"one glide from the tower to the yard ({s} -> {s2})")
    s = E("(()=>{B.crouch=true;STEP(3);B.crouch=false;STEP(120);return GO(-79,26,{sprint:false,near:1.5})})()"); chk(s['step'] in ('quiet', 'end', 'home'), f"down into the yard ({s})"); E("FACE(-89,33);STEP(100)"); pic('yard'); s = E("WAIT('end',900)"); chk(s['step'] == 'end', f"Don't run. The end, in {s['t']:.0f} s with {s['falls']} falls")
    # the rules
    E("VZN.scene.route.reset();WAIT('roofs')"); E("(()=>{for(const c of ['KeyQ','KeyF','KeyV','KeyR','KeyE'])dispatchEvent(new KeyboardEvent('keydown',{code:c}));STEP(30)})()"); r = E("(()=>{const P=VZN.scene.player;return [!!P.rush,P.wardK??-1,P.coilK??-1,!!P.blocking,P.rollT>0]})()"); E("(()=>{for(const c of ['KeyQ','KeyF','KeyV','KeyR','KeyE'])dispatchEvent(new KeyboardEvent('keyup',{code:c}))})()"); chk(not r[0] and r[1] < 0 and r[2] < 0 and not r[3] and not r[4], f"powers are locked ({r})")
    chk(E("VZN.scene.meshes.filter(m=>m.isEnabled()&&m.isVisible&&/^(gun_|rack$|rush)/.test(m.name)).length") == 0, 'no gun and no power effects on him')
    y0 = E("ST()")['y']; hi = E("(()=>{let m=0;B.jump=true;for(let i=0;i<150;i++){STEP();m=Math.max(m,VZN.scene.player.pos.y)}B.jump=false;STEP(60);return m})()"); chk(hi - y0 < 3, f"holding jump is only a jump ({hi - y0:.1f} m)")
    s = E("(()=>{const P=VZN.scene.player;P.pos.set(-80,0,3);STEP(30);const a=ST();P.yaw=Math.PI;B.y=1;B.jump=false;STEP(40);const b=ST();B.y=0;STEP(200);return [a,b,ST()]})()"); chk(s[2]['falls'] >= 1 and s[2]['y'] > -.5 and s[2]['g'], f"walks off the edge, the cloud gives him back ({s[1]} -> {s[2]})")
    e = E("""(()=>{const g=VZN.scene.worldGround;return [g(-80,.2),g(-80,-.4),g(77,20),g(100,0),g(8,-13)]})()"""); chk(e[0] == 0 and e[1] < -100 and e[2] < -100 and e[3] == 0, f"ground stops where the edge is ({e})")
    print('mission files used:', E("!!VZN.scene.mission"), 'draws', E("(()=>{const i=VZN.scene.getActiveMeshes().length;return i})()"), 'errors', errs[:4]); print('RESULT', 'PASS' if ok and not errs else 'FAIL'); b.close()
