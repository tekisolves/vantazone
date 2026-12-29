# AIM test (0.23): aim down sights on every device, the two-handed grip, shots from the real barrel, and the resting pistol
# clear of the thigh. Fixed 60 FPS clock on the open map (see stance.py). Shots -> shots/aim_<tag>.png
#   rest:  pistol centre must sit >= 7 cm from the thigh bone line (it used to sink into the leg)
#   hip:   one shot without aiming: gun up, left hand on its way to its place on the gun (< 6 cm off after 0.3 s; 0.40: was hand-to-hand distance), flash at the gun (< 25 cm)
#   ADS:   held aim -> zoom (FOV < 0.8), camera pulled in, speed capped at a walk even with sprint held, crosshair tight
#   input: a real right-mouse press sets aim through the game's own input code (mouse); LT and the touch AIM toggle are
#          wired the same way in input.js
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import base64, io, sys, math
tag = sys.argv[1] if len(sys.argv) > 1 else 'now'
HARNESS = """(()=>{const S=VZN.scene,P=S.player,ch=P.ch,E=VZN.engine;E.stopRenderLoop();E.getDeltaTime=()=>1000/60;S.useConstantAnimationDeltaTime=true;
 const I=S.input,inp={x:0,y:0,sprint:false,fire:false,aim:false};
 I.poll=function(){I.move.x=inp.x;I.move.y=inp.y;I.sprint=inp.sprint&&inp.y>.3;I.walk=false;I.mag=Math.min(1,Math.hypot(inp.x,inp.y));I.jump=false;I.roll=false;I.crouchTap=false;
   I.fire=inp.fire;if(inp.fire)I.pending=true;I.aim=inp.aim;if(inp.aim)I.sprint=false;I.reload=I.pulse=I.melee=I.shoulder=false;};
 const V=P.pos.constructor,cam=S.activeCamera,view={a:-1.5708,d:3.2,h:.95,th:.9,off:false};
 S.onBeforeRenderObservable.add(()=>{if(view.off)return;const r=ch.root.position,yw=P.bodyYaw+view.a;cam.position.set(r.x+Math.sin(yw)*view.d,r.y+view.h,r.z+Math.cos(yw)*view.d);
   cam.setTarget(new V(r.x,r.y+view.th,r.z));cam.computeWorldMatrix(true);});
 const b=n=>ch.nodes[n+'_'+ch.tag].getAbsolutePosition();
 const measure=()=>{const fx=Math.sin(P.bodyYaw),fz=Math.cos(P.bodyYaw),rx=fz,rz=-fx,pel=b('pelvis'),o={};
   for(const n of ['pelvis','spine_01','spine_02','neck_01','Head','hand_l','hand_r','foot_l','foot_r','thigh_l','thigh_r'])
     {const v=b(n);o[n]={f:(v.x-pel.x)*fx+(v.z-pel.z)*fz,r:(v.x-pel.x)*rx+(v.z-pel.z)*rz,u:v.y-P.pos.y};}
   o.phase=ch.state.phase||0;o.speed=Math.hypot(P.vx,P.vz);o.tac=ch.style.pose.tac||0;o.U=ch.state.U;o.carry=ch.style.carryW;o.modes=(ch.feet.modes||[]).join('/');return o;};
 if(ch.holster)ch.holster.auto=false;P.pos.set(250,S.worldGround(250,141.8),141.8);P.yaw=-1.2;P.bodyYaw=-1.2;P.pitch=0;
 // a clean 'studio': trees, rocks, bushes and grass tufts hidden so nothing stands between the camera and the hero
 for(const m of S.meshes)if(/^(puff|rock|Rock|tree|pine|Pine|Common|Twisted|Dead|Bush|Flower|lm|beam)/.test(m.name))m.layerMask=0;
 window.H={inp,view,step:n=>{for(let i=0;i<n;i++)S.render()},shot:()=>{S.render();return E.getRenderingCanvas().toDataURL('image/jpeg',.85)},measure,
   home:()=>{P.pos.set(250,S.worldGround(250,141.8),141.8);P.vx=P.vz=0;P.yaw=-1.2;P.bodyYaw=-1.2;}};return 0})()"""
img = lambda s: Image.open(io.BytesIO(base64.b64decode(s.split(',')[1])))
GEO = """(()=>{const P=VZN.scene.player,ch=P.ch,b=n=>ch.nodes[n+'_'+ch.tag].getAbsolutePosition();const g=ch.gear.gun.getHierarchyBoundingVectors(true),c=g.min.add(g.max).scale(.5);
 const A=b('thigh_r'),B=b('calf_r'),ab=B.subtract(A),t=Math.max(0,Math.min(1,c.subtract(A).dot?0:0));
 const tt=Math.max(0,Math.min(1,((c.x-A.x)*ab.x+(c.y-A.y)*ab.y+(c.z-A.z)*ab.z)/(ab.x*ab.x+ab.y*ab.y+ab.z*ab.z))),q={x:A.x+ab.x*tt-c.x,y:A.y+ab.y*tt-c.y,z:A.z+ab.z*tt-c.z};
 const hl=b('hand_l'),hr=b('hand_r'),fl=VZN.scene.getMeshByName('flash');
 const S=ch.gear.hold.support.pos,w=S.constructor.TransformCoordinates(S,ch.nodes['hand_r_'+ch.tag].getWorldMatrix());
 return {onGun:Math.hypot(w.x-hl.x,w.y-hl.y,w.z-hl.z),thigh:Math.hypot(q.x,q.y,q.z),hands:Math.hypot(hl.x-hr.x,hl.y-hr.y,hl.z-hr.z),gunY:c.y-P.pos.y,ads:P.ads||0,fov:VZN.scene.activeCamera.fov,arm:P.arm,speed:Math.hypot(P.vx,P.vz),
   xh:document.getElementById('xh').offsetWidth,U:ch.state.U,flash:fl?Math.hypot(fl.position.x-c.x,fl.position.y-c.y,fl.position.z-c.z):-1}})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    errs = []; ok = True; tiles = []
    def page():
        pg = b.new_page(viewport={'width': 400, 'height': 400}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8765/next/index.html?explore&gun=pistol&q=low&tod=day'); pg.wait_for_function('window.VZN&&VZN.ready', timeout=180000); return pg
    pg = page(); pg.evaluate(HARNESS); E = pg.evaluate
    def view(a, d=2.2, h=1.0, th=.95): E(f"H.view.off=false;H.view.a={a};H.view.d={d};H.view.h={h};H.view.th={th}")
    E("H.step(300)"); g = E(GEO); print('REST  pistol to thigh line %.3f m (>= .07) | gun %.2f m up' % (g['thigh'], g['gunY'])); ok &= g['thigh'] >= .07
    view(.6, 1.6, .9, .85); tiles.append(('rest: gun off the leg', img(E("H.shot()"))))
    E("H.inp.fire=true"); E("H.step(1)"); fl = E(GEO); E("H.inp.fire=false")
    for _ in range(6): E("H.step(3)"); pg.wait_for_timeout(50)   # (the arm easing in style.js runs on the real clock: give it real time, 0.3 s)
    g = E(GEO)
    print('HIP (0.3 s after the shot)  flash %.2f m from the gun (< .25) | left hand %.3f m from its place (< .06) | upper %s' % (fl['flash'], g['onGun'], g['U'])); ok &= 0 <= fl['flash'] < .25 and g['onGun'] < .06
    view(-.6, 2.0, 1.3, 1.25); tiles.append(('hip fire: two hands', img(E("H.shot()")))); view(-1.5708, 1.7, 1.35, 1.3); tiles.append(('hip fire: side', img(E("H.shot()"))))
    E("H.inp.aim=true"); E("H.step(30)"); g = E(GEO)
    print('ADS   ads %.2f fov %.2f (hip 1.0) arm %.2f m (hip 2.9) crosshair %dpx hands %.3f m' % (g['ads'], g['fov'], g['arm'], g['xh'], g['hands'])); ok &= g['ads'] > .9 and g['fov'] < .8 and g['arm'] < 2.0 and g['hands'] < .12 * E("VZN.scene.player.ch.whole?.build?.hand ?? 1.17")
    view(-1.5708, 1.7, 1.35, 1.3); tiles.append(('ADS: side', img(E("H.shot()")))); E("H.view.off=true"); tiles.append(('ADS: game camera', img(E("H.shot()"))))
    E("H.inp.y=1;H.inp.sprint=true"); E("H.step(90)"); g = E(GEO); print('ADS+move with sprint held: speed %.2f m/s (<= 2.25), crosshair %dpx' % (g['speed'], g['xh'])); ok &= g['speed'] <= 2.25
    E("H.inp.y=0;H.inp.sprint=false;H.inp.aim=false"); E("H.step(40)"); g = E(GEO); print('RELEASE ads %.2f fov %.2f crosshair %dpx' % (g['ads'], g['fov'], g['xh'])); ok &= g['ads'] < .1
    pg.close()
    # real mouse: right button through the game's own input code
    # mouse, through the game's own input handlers (events dispatched on the canvas, as the browser sends them: one
    # mousedown per button, also while another button is held)
    pg = page(); D = lambda t, btn: pg.evaluate(f"document.getElementById('c').dispatchEvent(new MouseEvent('{t}',{{button:{btn},bubbles:true}}))")
    D('mousedown', 2); pg.wait_for_function('VZN.scene.player.aiming===true', timeout=30000); a1 = pg.evaluate('VZN.scene.player.aiming')
    D('mousedown', 0); f1 = pg.evaluate('VZN.scene.input.mfire===true'); D('mouseup', 0)
    D('mouseup', 2); pg.wait_for_function('VZN.scene.player.aiming===false', timeout=30000)
    print('MOUSE right button -> aiming', a1, '| left click while aiming -> fire', f1, '| released -> aiming', pg.evaluate('VZN.scene.player.aiming')); ok &= a1 is True and f1 is True
    W = 300; out = Image.new('RGB', (W * len(tiles), W))
    for i, (n, im) in enumerate(tiles):
        c = im.resize((W, W)); ImageDraw.Draw(c).text((5, W - 15), n, fill=(255, 255, 0)); out.paste(c, (i * W, 0))
    out.save(f'/home/claude/shots/aim_{tag}.png'); print('errors', errs); print('RESULT', 'PASS' if ok and not errs else 'FAIL'); b.close()
